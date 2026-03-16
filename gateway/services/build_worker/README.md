# Build Worker

> The Heavy Lifter - Deploys agents to Vertex AI with AdkApp wrapping

## 🔨 Overview

The Build Worker is the critical service that performs the actual deployment of agents to Vertex AI. It processes asynchronous jobs from Cloud Tasks, downloads agent packages, adds the AdkApp wrapper (maintaining separation from user code), and deploys to Vertex AI Agent Engine.

**Service URL**: `https://build-worker-40102739311.us-central1.run.app`  
**Latest Revision**: `build-worker-00021-dhc`  
**Status**: ✅ Production  
**Latest Success**: Multiple agents deployed with `gemini-2.5-flash` model

## 🎯 Responsibilities

- Process deployment tasks from Cloud Tasks queue
- Download agent packages from Google Cloud Storage
- Add AdkApp wrapper for Vertex AI deployment (deployment-time only)
- Deploy to Vertex AI Agent Engine using `agent_engines.create()`
- Update Firestore with deployment results
- Create agent records for routing
- Handle retries and error recovery

## 🏗️ Architecture

```
Cloud Tasks → Download Package → Import Agent → Add AdkApp Wrapper → Deploy to Vertex AI → Update Records
                    ↓                                                          ↓
                   GCS                                                    Engine ID
```

### The Critical Separation

The Build Worker maintains our core architectural principle:
- **User's Code**: Pure ADK agent (downloadable, portable)
- **Our Addition**: AdkApp wrapper (added only during deployment)

## 🚀 API Endpoints

### Process Build (Cloud Tasks Only)
```http
POST /process-build
Content-Type: application/json
X-CloudTasks-TaskName: {task-name}

{
  "deployment_id": "dep_11f02302e91b",
  "gcs_source_uri": "gs://adk-build-agents/user_31.../dep_11f02302e91b.tar.gz"
}

Response (Success):
{
  "status": "success",
  "deployment_id": "dep_11f02302e91b",
  "engine_id": "7964338864074522624",
  "message": "Agent haikubot deployed successfully"
}

Response (Failure):
{
  "detail": "Deployment failed: {error_message}"
}
```

### Health Check
```http
GET /health

Response:
{
  "status": "ok",
  "service": "build-worker",
  "version": "1.0.0"
}
```

## 💻 Local Development

### Prerequisites
- Python 3.11+
- Google Cloud SDK
- Vertex AI API enabled
- Service account with proper permissions

### Setup

```bash
# Navigate to service directory
cd services/build_worker

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -e .

# Set environment variables
export GCP_PROJECT_ID=adk-build-prod
export VERTEX_AI_LOCATION=us-central1
export STAGING_BUCKET=gs://adk-build-staging
export SKIP_AUTH=true  # For local testing
export ENVIRONMENT=development
```

### Run Locally

```bash
# Start the service
uvicorn app.main:app --reload --port 8002

# Test endpoint
curl http://localhost:8002/health
```

## 🌐 Deployment

### Deploy to Cloud Run

```bash
# Build and deploy
gcloud builds submit --config=cloudbuild.yaml

# Or manual deployment
gcloud run deploy build-worker \
  --source . \
  --region us-central1 \
  --service-account build-worker@adk-build-prod.iam.gserviceaccount.com \
  --no-allow-unauthenticated \
  --timeout 900 \
  --memory 2Gi \
  --set-env-vars GCP_PROJECT_ID=adk-build-prod,VERTEX_AI_LOCATION=us-central1,STAGING_BUCKET=gs://adk-build-staging
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GCP_PROJECT_ID` | Google Cloud project ID | - | Yes |
| `VERTEX_AI_LOCATION` | Vertex AI region | `us-central1` | Yes |
| `STAGING_BUCKET` | Staging bucket for Vertex AI | - | Yes |
| `SKIP_AUTH` | Skip authentication (testing) | `false` | No |
| `ENVIRONMENT` | Environment | `development` | No |
| `LOG_LEVEL` | Logging level | `INFO` | No |

### IAM Permissions

The service account needs:
- `roles/storage.admin` for GCS access
- `roles/datastore.user` for Firestore
- `roles/aiplatform.user` for Vertex AI deployment

### Critical: Staging Bucket Setup

```bash
# Create staging bucket (MUST be in same region as Vertex AI)
gcloud storage buckets create gs://adk-build-staging \
  --location=us-central1 \
  --uniform-bucket-level-access

# Grant permissions
gcloud storage buckets add-iam-policy-binding gs://adk-build-staging \
  --member="serviceAccount:build-worker@adk-build-prod.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"
```

## 📝 Code Structure

```
build_worker/
├── app/
│   ├── main.py           # FastAPI application
│   ├── config.py         # Configuration management
│   ├── clerk_auth.py     # Authentication middleware
│   ├── models.py         # Pydantic models
│   ├── services/
│   │   ├── gcs_handler.py     # GCS download operations
│   │   ├── vertex_deployer.py # Vertex AI deployment
│   │   └── firestore_ops.py   # Firestore updates
│   └── utils/
│       └── package_utils.py   # Package extraction
├── tests/
│   ├── test_deployment.py
│   └── test_wrapper.py
├── Dockerfile
├── cloudbuild.yaml
├── pyproject.toml
└── requirements.txt
```

## 🔑 Key Implementation Details

### The Critical Deployment Logic (Fixed)

```python
import importlib.util
import sys
from vertexai.preview.reasoning_engines import AdkApp
from vertexai import agent_engines

async def process_build(payload: BuildTaskPayload):
    """The heart of the deployment system."""
    
    # 1. Download and extract package
    with tempfile.TemporaryDirectory() as temp_dir:
        agent_dir = await download_and_extract_package(
            payload.gcs_source_uri, 
            temp_dir
        )
        
        # 2. Set up import context
        sys.path.insert(0, str(agent_dir))
        
        try:
            # 3. Import agent module dynamically
            agent_module_path = agent_dir / "agent.py"
            spec = importlib.util.spec_from_file_location(
                "agent_module", 
                agent_module_path
            )
            agent_module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(agent_module)
            
            # 4. Get the pure agent
            root_agent = agent_module.root_agent
            
            # 5. Create AdkApp wrapper (deployment-specific)
            adk_app = AdkApp(
                agent=root_agent,
                enable_tracing=True
            )
            
            # 6. Deploy to Vertex AI (Direct Instance Approach)
            remote_agent = agent_engines.create(
                adk_app,  # Pass AdkApp instance directly
                requirements=[
                    "google-adk>=1.10.0",
                    "google-cloud-aiplatform[agent_engines,adk]",
                    "cloudpickle==3.1.1"
                ],
                display_name=agent_name,
                description=f"ADK agent: {agent_name}"
            )
            
            # 7. Extract engine ID
            engine_id = remote_agent.resource_name.split("/")[-1]
            
            # 8. Update records
            await update_deployment_status(
                deployment_id, 
                "COMPLETED",
                {"engine_id": engine_id}
            )
            
        finally:
            # Clean up Python path
            sys.path.remove(str(agent_dir))
```

### Package Download and Extraction

```python
async def download_and_extract_package(gcs_uri: str, temp_dir: Path) -> Path:
    """Download and extract agent package from GCS."""
    
    # Parse GCS URI
    bucket_name, blob_path = gcs_uri[5:].split("/", 1)
    
    # Download from GCS
    bucket = storage_client.bucket(bucket_name)
    blob = bucket.blob(blob_path)
    
    local_file = temp_dir / "package.tar.gz"
    blob.download_to_filename(str(local_file))
    
    # Extract (files should be at root level)
    extract_dir = temp_dir / "agent"
    extract_dir.mkdir()
    
    with tarfile.open(local_file, "r:gz") as tar:
        tar.extractall(extract_dir)
    
    return extract_dir
```

### Agent Record Creation

```python
async def create_agent_record(
    owner_id: str,
    agent_name: str, 
    engine_id: str,
    deployment_id: str
):
    """Create agent record for routing."""
    
    agent_id = f"{owner_id}_{agent_name}"
    
    await db.collection("agents").document(agent_id).set({
        "owner_id": owner_id,
        "base_name": agent_name,
        "full_name": agent_name,
        "engine_id": engine_id,
        "deployment_id": deployment_id,
        "status": "ACTIVE",
        "url": f"agent.adk.build/{owner_id}/{agent_name}",
        "created_at": firestore.SERVER_TIMESTAMP
    })
```

## 🧪 Testing

```bash
# Run unit tests
pytest tests/

# Test deployment locally (requires GCP auth)
python tests/test_local_deployment.py

# Test wrapper creation
python tests/test_wrapper.py
```

### Manual Testing

```python
# Test script for direct invocation
import requests
import google.auth

credentials, project = google.auth.default()
auth_req = google.auth.transport.requests.Request()
credentials.refresh(auth_req)

response = requests.post(
    "https://build-worker-47iouyjtvq-uc.a.run.app/process-build",
    headers={"Authorization": f"Bearer {credentials.token}"},
    json={
        "deployment_id": "dep_test",
        "gcs_source_uri": "gs://adk-build-agents/test/package.tar.gz"
    }
)
```

## 📊 Monitoring

### Logs

```bash
# View logs
gcloud run services logs read build-worker --region=us-central1

# Stream logs during deployment
gcloud run services logs tail build-worker --region=us-central1

# View specific deployment
gcloud logging read "resource.labels.service_name=build-worker AND textPayload:dep_11f02302e91b"
```

### Metrics

- Deployment success rate
- Average deployment time
- Vertex AI API latency
- Memory usage during deployment
- Queue processing rate

### Debugging Deployments

```bash
# Check Firestore status
gcloud firestore documents get deployments/dep_11f02302e91b

# Check Vertex AI engines
gcloud ai reasoning-engines list --location=us-central1

# Check Cloud Tasks retry status
gcloud tasks describe {task-name} --queue=adk-deployment-queue --location=us-central1
```

## 🐛 Common Issues and Solutions

### Issue: "agent_engine has none of the following callable methods"
**Cause**: Wrong object type passed to `agent_engines.create()`  
**Solution**: Pass AdkApp instance directly, not pickled or as path

### Issue: "Please provide a staging_bucket"
**Cause**: Vertex AI requires staging bucket  
**Solution**: Add `staging_bucket` parameter to `vertexai.init()`

### Issue: Package structure error
**Cause**: Files nested in subdirectory  
**Solution**: Ensure tar.gz has files at root level

### Issue: Import context broken
**Cause**: Agent module not in Python path  
**Solution**: Use `importlib.util` with proper path setup

### Issue: Permission denied on GCS
**Cause**: Missing storage permissions  
**Solution**: Grant `storage.admin` role to service account

## 🔒 Security

- Cloud Tasks OIDC authentication
- No public access (Cloud Tasks only)
- Service account with minimal permissions
- Temporary file cleanup after deployment
- Input validation on all payloads

## 🚦 Future Enhancements

- [ ] Parallel deployments
- [ ] Deployment caching
- [ ] Incremental updates
- [ ] Blue-green deployments
- [ ] Custom runtime configurations
- [ ] Multi-region deployment
- [ ] Deployment health checks

## 📚 References

- [Vertex AI Agent Engine Documentation](https://cloud.google.com/vertex-ai/docs/agents)
- [AdkApp API Reference](https://cloud.google.com/vertex-ai/docs/agents/adk)
- [Cloud Tasks Integration](https://cloud.google.com/tasks/docs)

---

**Service maintained by the ADK.Build Platform Team**  
**Last successful deployment**: haikubot (2025-08-24)