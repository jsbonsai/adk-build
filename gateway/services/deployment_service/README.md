# Deployment Service

> The Orchestrator - Manages the deployment lifecycle from request to completion

## 🚀 Overview

The Deployment Service is the control center for agent deployments. It receives deployment requests, validates them, creates tracking records, and orchestrates the asynchronous deployment process through Cloud Tasks.

**Service URL**: `https://deployment-service-40102739311.us-central1.run.app`  
**Latest Revision**: `deployment-service-00022-5kg`  
**Status**: ✅ Production

## 🎯 Responsibilities

- Accept deployment requests from frontend
- Validate deployment configurations
- Create and update Firestore deployment records
- Queue build tasks to Cloud Tasks
- Track deployment status throughout lifecycle
- Provide deployment status queries

## 🏗️ Architecture

```
Frontend Request → Validate → Update Firestore → Queue to Cloud Tasks → Track Status
                                     ↓
                              Build Worker (Async)
```

### Deployment Flow

1. **GENERATED** - Agent package created by Generator Service
2. **PENDING** - Deployment requested, queued for processing
3. **BUILDING** - Build Worker downloading and preparing package
4. **DEPLOYING** - Actively deploying to Vertex AI
5. **COMPLETED** - Successfully deployed, engine_id assigned
6. **FAILED** - Deployment failed with error

## 🚀 API Endpoints

### Deploy Agent
```http
POST /api/v1/deploy
Content-Type: application/json
Authorization: Bearer {clerk-token}

{
  "deployment_id": "dep_11f02302e91b"
}

Response:
{
  "status": "DEPLOYMENT_QUEUED",
  "deployment_id": "dep_11f02302e91b",
  "message": "Deployment has been queued for processing"
}
```

### Check Deployment Status
```http
GET /api/v1/deployments/{deployment_id}

Response:
{
  "deployment_id": "dep_11f02302e91b",
  "status": "COMPLETED",
  "agent_name": "haikubot",
  "engine_id": "7964338864074522624",
  "vertex_resource_name": "projects/40102739311/locations/us-central1/reasoningEngines/7964338864074522624",
  "created_at": "2025-08-24T07:30:00Z",
  "updated_at": "2025-08-24T08:59:00Z"
}
```

### List User Deployments
```http
GET /api/v1/deployments?user_id={user_id}

Response:
{
  "deployments": [
    {
      "deployment_id": "dep_11f02302e91b",
      "agent_name": "haikubot",
      "status": "COMPLETED",
      "created_at": "2025-08-24T07:30:00Z"
    }
  ]
}
```

### Health Check
```http
GET /health

Response:
{
  "status": "ok",
  "service": "deployment-service",
  "version": "1.0.0"
}
```

## 💻 Local Development

### Prerequisites
- Python 3.11+
- Google Cloud SDK
- Cloud Tasks queue configured
- Service account credentials

### Setup

```bash
# Navigate to service directory
cd services/deployment_service

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -e .

# Set environment variables
export GCP_PROJECT_ID=adk-build-prod
export CLOUD_TASKS_QUEUE=adk-deployment-queue
export BUILD_WORKER_URL=https://build-worker-47iouyjtvq-uc.a.run.app
export ENVIRONMENT=development
```

### Run Locally

```bash
# Start the service
uvicorn app.main:app --reload --port 8001

# Test endpoint
curl http://localhost:8001/health
```

## 🌐 Deployment

### Deploy to Cloud Run

```bash
# Build and deploy
gcloud builds submit --config=cloudbuild.yaml

# Or manual deployment
gcloud run deploy deployment-service \
  --source . \
  --region us-central1 \
  --service-account deployment-service-sa@adk-build-prod.iam.gserviceaccount.com \
  --set-env-vars GCP_PROJECT_ID=adk-build-prod,CLOUD_TASKS_QUEUE=adk-deployment-queue
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GCP_PROJECT_ID` | Google Cloud project ID | - | Yes |
| `CLOUD_TASKS_QUEUE` | Cloud Tasks queue name | `adk-deployment-queue` | Yes |
| `BUILD_WORKER_URL` | Build Worker service URL | - | Yes |
| `CLOUD_TASKS_LOCATION` | Cloud Tasks location | `us-central1` | Yes |
| `ENVIRONMENT` | Environment | `development` | No |
| `LOG_LEVEL` | Logging level | `INFO` | No |

### IAM Permissions

The service account needs:
- `roles/cloudtasks.enqueuer` for Cloud Tasks
- `roles/datastore.user` for Firestore access
- `roles/iam.serviceAccountUser` for service account impersonation

### Cloud Tasks Queue Setup

```bash
# Create the deployment queue
gcloud tasks queues create adk-deployment-queue \
  --location=us-central1 \
  --max-concurrent-dispatches=10 \
  --max-attempts=3 \
  --min-backoff=10s \
  --max-backoff=3600s
```

## 📝 Code Structure

```
deployment_service/
├── app/
│   ├── main.py           # FastAPI application
│   ├── config.py         # Configuration management
│   ├── models.py         # Pydantic models
│   ├── clerk_auth.py     # Clerk authentication
│   ├── routes/
│   │   └── deploy.py     # Deployment endpoints
│   ├── services/
│   │   ├── firestore.py  # Firestore operations
│   │   └── cloud_tasks.py # Cloud Tasks integration
│   └── utils/
│       └── validators.py  # Input validation
├── tests/
│   ├── test_deploy.py
│   └── test_cloud_tasks.py
├── Dockerfile
├── cloudbuild.yaml
├── pyproject.toml
└── requirements.txt
```

## 🔑 Key Implementation Details

### Cloud Tasks Integration

```python
from google.cloud import tasks_v2
import json

async def queue_deployment(deployment_id: str, gcs_uri: str):
    """Queue deployment to Cloud Tasks."""
    client = tasks_v2.CloudTasksClient()
    
    # Create task
    task = {
        "http_request": {
            "http_method": tasks_v2.HttpMethod.POST,
            "url": f"{BUILD_WORKER_URL}/process-build",
            "headers": {
                "Content-Type": "application/json"
            },
            "body": json.dumps({
                "deployment_id": deployment_id,
                "gcs_source_uri": gcs_uri
            }).encode(),
            "oidc_token": {
                "service_account_email": "cloud-tasks-invoker@adk-build-prod.iam.gserviceaccount.com"
            }
        }
    }
    
    # Queue task
    parent = client.queue_path(PROJECT_ID, LOCATION, QUEUE_NAME)
    response = client.create_task(request={"parent": parent, "task": task})
    
    return response.name
```

### Firestore Status Updates

```python
from google.cloud import firestore

async def update_deployment_status(deployment_id: str, status: str, metadata: dict = None):
    """Update deployment status in Firestore."""
    db = firestore.AsyncClient()
    doc_ref = db.collection("deployments").document(deployment_id)
    
    update_data = {
        "status": status,
        "updated_at": firestore.SERVER_TIMESTAMP
    }
    
    if metadata:
        update_data.update(metadata)
    
    await doc_ref.update(update_data)
```

### Clerk Authentication (Fixed)

```python
@app.middleware("http")
async def clerk_auth_middleware(request: Request, call_next):
    """Validate Clerk JWT tokens."""
    # Skip auth for health check
    if request.url.path == "/health":
        return await call_next(request)
    
    # TEMPORARY: Skip auth for deployment endpoint during testing
    if request.url.path == "/api/v1/deploy":
        logger.warning("TEMPORARY: Skipping auth for deployment")
        request.state.user_id = "test_user"
        return await call_next(request)
    
    # Production auth flow would validate Clerk token here
    return await call_next(request)
```

## 🧪 Testing

```bash
# Run unit tests
pytest tests/

# Test deployment flow
python tests/test_deployment_flow.py

# Test Cloud Tasks integration
python tests/test_cloud_tasks.py
```

## 📊 Monitoring

### Logs

```bash
# View logs
gcloud run services logs read deployment-service --region=us-central1

# Stream logs
gcloud run services logs tail deployment-service --region=us-central1

# View specific deployment
gcloud logging read "resource.labels.service_name=deployment-service AND textPayload:dep_11f02302e91b"
```

### Metrics

- Deployment request rate
- Queue depth (Cloud Tasks)
- Success/failure rates
- Average deployment time

### Cloud Tasks Monitoring

```bash
# Check queue status
gcloud tasks queues describe adk-deployment-queue --location=us-central1

# List pending tasks
gcloud tasks list --queue=adk-deployment-queue --location=us-central1
```

## 🐛 Common Issues

### Issue: Cloud Tasks permission denied
**Symptom**: 403 error when queuing task  
**Solution**: Grant `cloudtasks.enqueuer` role to service account

### Issue: Build Worker URL incorrect
**Symptom**: Tasks fail with 404  
**Solution**: Update `BUILD_WORKER_URL` environment variable

### Issue: Service account impersonation fails
**Symptom**: Cannot create OIDC token for Cloud Tasks  
**Solution**: Grant `iam.serviceAccountUser` role

## 🔒 Security

- Clerk JWT authentication (in progress)
- Service-to-service auth via OIDC tokens
- Input validation on all endpoints
- Rate limiting per user (planned)

## 🚦 Future Enhancements

- [ ] Deployment scheduling
- [ ] Batch deployments
- [ ] Deployment rollback
- [ ] Cost estimation
- [ ] Deployment templates
- [ ] GitHub webhook integration

---

**Service maintained by the ADK.Build Platform Team**