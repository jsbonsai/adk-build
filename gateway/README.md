# ADK.Build Backend Services - The Brain of AI Agent Deployment

**🎉 PLATFORM STATUS: FULLY OPERATIONAL WITH MCP TOOL INTEGRATION (2025-08-26)**

### Recent Major Achievements (Epics 52-108)
- **Epics 52-58**: Fixed authentication, session management, and model configuration
- **Epic 101**: Implemented configurable model selection (gemini-2.5-flash, gemini-1.5-pro-latest)
- **Epic 102**: Integrated multi-tool MCP (Model Context Protocol) support
- **Epic 105**: Implemented canonical synchronous tool definition pattern
- **Epic 107**: Applied errlog=None workaround for MCPToolset pickle serialization
- **Epic 108**: Implemented transport-specific MCP connection parameters (HTTP/SSE/STDIO)

### Validated Functionality
- ✅ End-to-end agent generation with dynamic MCP tool integration
- ✅ Support for HTTP, SSE, and STDIO MCP transports
- ✅ Successful deployment to Vertex AI with external tool capabilities
- ✅ Agents can interact with external services (Google Sheets via Composio, etc.)
- ✅ Clerk JWT authentication working across all services
- ✅ Session management using SDK's canonical patterns
- ✅ Real-time streaming responses with FunctionCall/FunctionResponse support
- ✅ User-specific agent isolation and listing
- ✅ Persistent conversation sessions with tool memory

## 🚀 Vision: Making AI Agent Deployment as Simple as "git push"

ADK.Build is transforming how developers deploy AI agents. Just as Vercel revolutionized web deployment by eliminating server management, ADK.Build eliminates the complexity of AI infrastructure. Our microservices are the engine that powers this vision.

**The Magic**: A developer writes an AI agent in Python, clicks "Deploy", and within 60 seconds has a production-ready, scalable API endpoint backed by Google's Vertex AI.

## 🏛️ Architecture: CQRS & The Backend-for-Frontend (BFF)

### What is CQRS?
CQRS (Command Query Responsibility Segregation) is an architectural pattern that separates read and write operations into different services. Think of it like a restaurant:
- **Commands** (writes): The kitchen takes orders and prepares food
- **Queries** (reads): The waiter checks order status and serves food
- They work independently but coordinate through a shared system (order tickets)

### Why CQRS for ADK.Build?
1. **Scalability**: Each service scales independently based on its workload
2. **Resilience**: If deployment is slow, it doesn't affect agent invocation
3. **Optimization**: Each service is optimized for its specific task
4. **Simplicity**: Each service has a single, clear responsibility

### The Backend-for-Frontend (BFF) Pattern
We use a Backend-for-Frontend service that acts as a secure intermediary for our user interface. The Next.js frontend application serves as both the UI and the authenticated gateway to our backend services.

## 📍 Current Deployment URLs (Production)

| Service | URL | Latest Revision | Status |
|---------|-----|-----------------|--------|
| **GeneratorService** | `https://generator-service-47iouyjtvq-uc.a.run.app` | generator-service-00042-qsx | ✅ Live |
| **DeploymentService** | `https://deployment-service-40102739311.us-central1.run.app` | deployment-service-00022-5kg | ✅ Live |
| **ProxyService** | `https://proxy-service-40102739311.us-central1.run.app` | proxy-service-00033-dbk | ✅ Live |
| **BuildWorker** | `https://build-worker-40102739311.us-central1.run.app` | build-worker-00021-dhc | ✅ Live |

## 🎭 The Four Core Services

| Service Name             | Repository Path                      | Description                                                                                                                  |
| ------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| **`GeneratorService`**   | `services/generator_service`         | **The Factory.** Creates ADK agent packages and prepares them for deployment by uploading them to GCS.                       |
| **`DeploymentService`**  | `services/deployment_service`        | **The Order Desk.** Receives deployment requests, creates a record in Firestore, and enqueues a task for the `BuildWorker`. |
| **`BuildWorker`**        | `services/build_worker`              | **The Kitchen.** An asynchronous, event-driven worker that picks up tasks and executes the complex agent deployment to Vertex AI. |
| **`ProxyService`**       | `services/proxy_service`             | **The Waiter.** The real-time query proxy. It resolves agent names to live Vertex AI endpoints and streams responses back. |

### Service Responsibilities

#### 1. GeneratorService 📦
**Role**: The Package Creator with MCP Tool Integration
- **What it does**: Takes agent specifications and dynamically generates deployable packages with external tool capabilities
- **Real-world analogy**: Like a Swiss Army knife factory that assembles custom multi-tools based on your needs
- **Key responsibilities**:
  - Generate agent Python code with canonical synchronous pattern
  - Inject MCP tool integrations (HTTP, SSE, STDIO transports)
  - Apply transport-specific connection parameters (StreamableHTTPConnectionParams, SseConnectionParams, StdioConnectionParams)
  - Include errlog=None workaround for pickle serialization
  - Generate requirements.txt with ADK dependencies
  - Upload package to Cloud Storage

#### 2. DeploymentService 🚀
**Role**: The Deployment Orchestrator
- **What it does**: Accepts deployment requests and manages the deployment lifecycle
- **Real-world analogy**: Like a construction foreman who takes your blueprint and coordinates the builders
- **Key responsibilities**:
  - Validate deployment requests
  - Create deployment records in Firestore
  - Queue build jobs to Cloud Tasks
  - Track deployment status
  - Handle deployment callbacks

#### 3. BuildWorker 🔨
**Role**: The Heavy Lifter
- **What it does**: Performs the actual deployment to Vertex AI
- **Real-world analogy**: Like the construction crew that actually builds your house
- **Key responsibilities**:
  - Process jobs from Cloud Tasks queue
  - Download agent packages from Storage
  - **The "Magic" AdkApp Injection**: Wraps user's agent with ADK framework
  - Deploy to Vertex AI using `agent_engines.create()`
  - Update deployment status in Firestore
  - Handle retries and error recovery

#### 4. ProxyService 🔄
**Role**: The Traffic Director
- **What it does**: Routes requests to deployed agents on Vertex AI
- **Real-world analogy**: Like a smart receptionist who knows where everyone sits and directs visitors
- **Key responsibilities**:
  - Resolve agent URLs to Vertex AI endpoints
  - Handle REST, SSE, and WebSocket protocols
  - Stream responses from agents
  - Collect usage metrics

## 🔄 How They Work Together: The Deployment Journey

```mermaid
sequenceDiagram
    participant User
    participant Frontend as Frontend (Next.js)
    participant Generator as GeneratorService
    participant Deploy as DeploymentService
    participant Queue as Cloud Tasks
    participant Worker as BuildWorker
    participant Firestore as Firestore
    participant Vertex as Vertex AI
    participant Proxy as ProxyService

    Note over User,Proxy: 1. Agent Generation Phase
    User->>Frontend: Submit agent config + MCP servers
    Frontend->>Generator: POST /api/v1/agents/generate
    Generator->>Generator: Generate with MCP tools (HTTP/SSE/STDIO)
    Generator->>Generator: Apply transport-specific params
    Generator->>GCS: Upload package
    Generator-->>Frontend: Return package URL
    Frontend-->>User: "Package ready with tools!"

    Note over User,Proxy: 2. Deployment Phase
    User->>Frontend: Request deployment
    Frontend->>Deploy: POST /api/v1/deploy
    Deploy->>Firestore: Create deployment record
    Deploy->>Queue: Enqueue build task
    Deploy-->>Frontend: "Deployment queued"
    Frontend-->>User: "Building..."

    Note over Queue,Vertex: 3. Build Phase (Async)
    Queue->>Worker: Trigger build
    Worker->>GCS: Download package
    Worker->>Worker: Inject AdkApp wrapper
    Worker->>Vertex: Deploy agent
    Vertex-->>Worker: Return engine_id
    Worker->>Firestore: Update status & engine_id
    
    Note over User,Proxy: 4. Invocation Phase (with MCP Tools)
    User->>Frontend: Invoke agent.adk.build/user/my-agent
    Frontend->>Proxy: Forward request
    Proxy->>Firestore: Resolve agent_name to engine_id
    Proxy->>Vertex: Stream to agent
    Note over Vertex: Agent may call MCP tools
    Vertex->>External: Call MCP server (if needed)
    External-->>Vertex: Tool response
    Vertex-->>Proxy: Stream response + FunctionCall/Response
    Proxy-->>Frontend: Stream response
    Frontend-->>User: Display results with tool actions
```

## 🔐 Authentication Model: From IAP to Application-Level Auth

### Current State (MVP)
The platform currently operates with **public endpoints** and **minimal authentication** to facilitate rapid development and testing. All backend services are publicly accessible with temporary pass-through middleware.

### Migration Path to Clerk
We are transitioning to **Clerk** for both user authentication and service-to-service communication:

1. **User Authentication**: Clerk handles user sign-up, sign-in, and session management
2. **Service Authentication**: Backend services will validate Clerk JWTs
3. **Frontend Integration**: Next.js frontend uses Clerk's React components and hooks

### How Clerk Authentication Will Work

1. **User logs in via Clerk** in the frontend
2. **Frontend gets Clerk session token** for the authenticated user
3. **Frontend includes token** in all backend API calls
4. **Backend services validate token** with Clerk's API
5. **Services trust validated requests** and process them

```typescript
// Frontend (Next.js with Clerk)
import { useAuth } from '@clerk/nextjs'

const { getToken } = useAuth()
const token = await getToken()

fetch('https://api.adk.build/generator/generate', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
})
```

```python
# Backend (FastAPI with Clerk)
from clerk_backend_api import Clerk

clerk = Clerk(bearer_auth=os.getenv("CLERK_SECRET_KEY"))

@app.middleware("http")
async def verify_clerk_token(request: Request, call_next):
    auth = request.headers.get("Authorization")
    if auth and auth.startswith("Bearer "):
        token = auth.split(" ")[1]
        try:
            session = clerk.sessions.verify_token(token)
            request.state.user_id = session.user_id
            return await call_next(request)
        except:
            return JSONResponse(status_code=401)
    return JSONResponse(status_code=401)
```

## 🗂️ Project Structure

```
adk-build-gateway/
├── services/
│   ├── generator_service/      # ADK package generator
│   │   ├── app/
│   │   │   ├── main.py        # FastAPI application
│   │   │   ├── routes/        # API endpoints
│   │   │   ├── services/      # Business logic
│   │   │   └── config.py      # Configuration
│   │   ├── Dockerfile
│   │   └── requirements.txt
│   │
│   ├── deployment_service/     # Deployment orchestrator
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── models/        # Data models
│   │   │   └── config.py
│   │   ├── Dockerfile
│   │   └── requirements.txt
│   │
│   ├── build_worker/          # Async deployment worker
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── vertex_deployer.py
│   │   │   └── config.py
│   │   ├── Dockerfile
│   │   └── requirements.txt
│   │
│   └── proxy_service/         # Agent request proxy
│       ├── app/
│       │   ├── main.py
│       │   ├── proxy_handler.py
│       │   └── config.py
│       ├── Dockerfile
│       └── requirements.txt
│
├── shared/                    # Shared utilities
│   ├── auth/                 # Authentication helpers (being updated for Clerk)
│   ├── models/               # Shared data models
│   └── utils/                # Common utilities
│
└── scripts/                   # Deployment and utility scripts
    ├── deploy-all.sh         # Deploy all services
    └── test-e2e.sh           # End-to-end testing
```

## 🚀 Quick Start

### Prerequisites
- Google Cloud SDK (`gcloud`)
- Docker
- Python 3.11+
- Node.js 18+ (for frontend)
- A Google Cloud project with billing enabled

### Local Development Setup

1. **Clone the repository**:
```bash
git clone https://github.com/your-org/adk-build-gateway.git
cd adk-build-gateway
```

2. **Set up environment variables**:
```bash
# Copy the example env file
cp .env.example .env

# Edit .env with your values:
PROJECT_ID=your-gcp-project
REGION=us-central1
CLERK_SECRET_KEY=your-clerk-secret  # Will be needed once Clerk is integrated
```

3. **Install dependencies for a service**:
```bash
cd services/generator_service
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

4. **Run a service locally**:
```bash
# From services/generator_service directory
uvicorn app.main:app --reload --port 8000
```

5. **Test the service**:
```bash
# Health check
curl http://localhost:8000/health

# Should return: {"status": "ok"}
```

### Deploying to Cloud Run

Each service can be deployed independently using `gcloud run deploy`:

```bash
# Deploy a service from its directory
cd services/generator_service

gcloud run deploy generator-service \
  --source . \
  --region us-central1 \
  --project your-project-id \
  --allow-unauthenticated  # Currently public, will change with Clerk
```

Or use the convenience script to deploy all services:

```bash
./scripts/deploy-all.sh
```

## 📡 Comprehensive API Documentation

### GeneratorService API
**Base URL**: `https://generator-service-40102739311.us-central1.run.app`

#### `POST /api/v1/agents/generate`
Generates an ADK agent package with MCP tool integration.

**Request Headers**:
```json
{
  "Authorization": "Bearer <CLERK_JWT_TOKEN>",
  "Content-Type": "application/json"
}
```

**Request Body**:
```json
{
  "owner_id": "user_123",
  "agent_name": "my-agent",
  "system_prompt": "You are a helpful assistant",
  "model": "gemini-2.5-flash",  // or "gemini-1.5-pro-latest"
  "mcp_servers": [  // Optional: MCP tool configurations
    {
      "transport": "http",  // Use StreamableHTTPConnectionParams
      "url": "https://mcp.composio.dev/composio/server/..."
    },
    {
      "transport": "sse",  // Use SseConnectionParams
      "url": "https://sse-server.example.com/mcp"
    },
    {
      "transport": "stdio",  // Use StdioConnectionParams
      "command": "npx @modelcontextprotocol/server-filesystem /tmp"
    }
  ]
}
```

**Response** (200 OK):
```json
{
  "status": "success",
  "gcs_uri": "gs://adk-build-agents/user_xxx/my-agent/package.tar.gz",
  "deployment_id": "dep_abc123"
}
```

### DeploymentService API
**Base URL**: `https://deployment-service-40102739311.us-central1.run.app`

#### `POST /api/v1/deploy`
Initiates agent deployment to Vertex AI.

**Request Body**:
```json
{
  "deployment_id": "dep_abc123",
  "gcs_source_uri": "gs://adk-build-agents/user_xxx/my-agent/package.tar.gz",
  "agent_name": "my-agent",
  "owner_id": "user_31iCE9oF9f4VeN8M2p4t54y4jtG"
}
```

**Response** (200 OK):
```json
{
  "status": "PENDING",
  "deployment_id": "dep_abc123",
  "message": "Deployment queued for processing"
}
```

#### `GET /api/v1/deployments/{deployment_id}`
Check deployment status.

**Response** (200 OK):
```json
{
  "deployment_id": "dep_abc123",
  "status": "COMPLETED",
  "engine_id": "7895518232268767232",
  "vertex_resource_name": "projects/40102739311/locations/us-central1/reasoningEngines/7895518232268767232"
}
```

### ProxyService API
**Base URL**: `https://proxy-service-40102739311.us-central1.run.app`

#### `GET /api/v1/agents`
Lists all agents owned by the authenticated user.

**Request Headers**:
```json
{
  "Authorization": "Bearer <CLERK_JWT_TOKEN>"
}
```

**Response** (200 OK):
```json
{
  "agents": [
    {
      "agent_id": "my-agent",
      "agent_name": "my-agent",
      "owner_id": "user_31iCE9oF9f4VeN8M2p4t54y4jtG",
      "engine_id": "7895518232268767232",
      "status": "COMPLETED",
      "created_at": "2025-08-25T21:05:54.971Z",
      "updated_at": "2025-08-25T21:14:24.493Z"
    }
  ]
}
```

#### `POST /{owner_id}/{agent_name}/query`
Query an agent (non-streaming).

**Request Body**:
```json
{
  "input": "Hello, how are you?"
}
```

**Response** (200 OK):
```json
{
  "parts": [
    {
      "text": "I'm doing well, thank you! How can I help you today?"
    }
  ]
}
```

#### `POST /{owner_id}/{agent_name}/streamQuery`
Query an agent with streaming response (Server-Sent Events).

**Request Body**:
```json
{
  "input": "Write a haiku about clouds"
}
```

**Response** (200 OK, text/event-stream):
```
data: {"content": {"parts": [{"text": "Soft white pillows drift"}]}}
data: {"content": {"parts": [{"text": "\nAcross the endless blue sky"}]}}
data: {"content": {"parts": [{"text": "\nRain's gentle promise"}]}}
```

### BuildWorker API
**Base URL**: `https://build-worker-40102739311.us-central1.run.app`

#### `POST /process-build`
Internal endpoint called by Cloud Tasks to process agent deployments.

**Request Body**:
```json
{
  "deployment_id": "dep_abc123",
  "gcs_source_uri": "gs://adk-build-agents/user_xxx/my-agent/package.tar.gz"
}
```

## 🧪 Testing

### Unit Tests
```bash
cd services/generator_service
pytest tests/
```

### Integration Tests
```bash
# Test service interactions
python tests/integration/test_deployment_flow.py
```

### End-to-End Tests
```bash
# Deploy test agent and invoke it
./scripts/test-e2e.sh
```

## 🔧 Configuration

Each service uses environment variables for configuration. Key variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `PROJECT_ID` | GCP project ID | Required |
| `REGION` | GCP region | us-central1 |
| `PORT` | Service port | 8080 |
| `LOG_LEVEL` | Logging level | INFO |
| `FIRESTORE_DATABASE` | Firestore database | (default) |
| `CLERK_SECRET_KEY` | Clerk API secret (future) | Required for auth |

## 📊 Monitoring & Logging

### Viewing Logs
```bash
# View logs for a specific service
gcloud logging read "resource.type=cloud_run_revision \
  AND resource.labels.service_name=generator-service" \
  --limit=50 \
  --format=json

# Stream logs in real-time
gcloud alpha logging tail "resource.labels.service_name=generator-service"
```

### Metrics
Services expose metrics through Cloud Monitoring:
- Request count and latency
- Error rates
- Memory and CPU usage
- Custom business metrics

## 📖 Lessons Learned (2025-08-25 Debug Marathon)

After an extensive debugging session that spanned multiple epics, we discovered:

1. **Model Name is Critical**: The model MUST be `gemini-2.0-flash-exp`, not `gemini-1.5-flash-001`
2. **Payload Structure Matters**: Messages must follow `google.genai.types.Content` format
3. **Keywords are Specific**: Use `session_id` not `session` in payloads
4. **Errors Hide in Threads**: Background thread exceptions don't always surface to main responses
5. **Simple Solutions**: After checking auth, IAM, networking, the issue was a string constant

## 🐛 Troubleshooting

### Common Issues and Solutions

#### Service returns 404
**Cause**: Service not deployed or ingress misconfigured
**Solution**: 
```bash
# Check if service exists
gcloud run services list --region=us-central1

# Check ingress settings
gcloud run services describe [service-name] --region=us-central1
```

#### "Permission denied" errors
**Cause**: Service account missing required permissions
**Solution**:
```bash
# Grant necessary roles
gcloud projects add-iam-policy-binding [PROJECT_ID] \
  --member="serviceAccount:[SERVICE_ACCOUNT]" \
  --role="roles/[REQUIRED_ROLE]"
```

#### Deployment fails with timeout
**Cause**: Vertex AI deployment can take 3-5 minutes
**Solution**: Increase Cloud Run timeout:
```bash
gcloud run services update build-worker \
  --timeout=600 \
  --region=us-central1
```

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes** and add tests
4. **Run tests**: `pytest tests/`
5. **Commit changes**: `git commit -m 'Add amazing feature'`
6. **Push to branch**: `git push origin feature/amazing-feature`
7. **Open a Pull Request**

### Code Style
- Python: Follow PEP 8, use Black formatter
- Use type hints for all function signatures
- Add docstrings to all public functions
- Keep functions small and focused

## 📈 Performance Considerations

### Service-Specific Optimizations

**GeneratorService**:
- Caches MCP tool definitions
- Parallel uploads to GCS
- Streaming response for large packages

**DeploymentService**:
- Firestore indexes for fast queries
- Batch processing for multiple deployments
- Exponential backoff for retries

**BuildWorker**:
- Concurrent processing up to CPU limits
- Reuses Vertex AI clients
- Implements circuit breaker pattern

**ProxyService**:
- Connection pooling for Vertex AI
- Response streaming to minimize memory
- LRU cache for agent name resolution

## 🔒 Security Best Practices

1. **Authentication**: Migrating to Clerk for centralized auth
2. **Authorization**: Role-based access control (RBAC) planned
3. **Secrets Management**: Using Google Secret Manager
4. **Network Security**: Services communicate over HTTPS
5. **Input Validation**: All inputs sanitized and validated
6. **Audit Logging**: All actions logged with user context

## 🚦 Deployment Pipeline

### Current State
Manual deployment using `gcloud run deploy` from local machines.

### Future State (Planned)
```yaml
# Cloud Build pipeline
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-t', 'IMAGE_URL', '.']
  
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', 'IMAGE_URL']
  
  - name: 'gcr.io/cloud-builders/gcloud'
    args: ['run', 'deploy', 'SERVICE_NAME', '--image', 'IMAGE_URL']
```

## 🏆 Architectural Milestones and Lessons Learned

### MCP Integration Journey

The implementation of Model Context Protocol (MCP) tool support was a multi-epic journey that required solving several critical technical challenges:

#### Key Victories

1. **Pickle Serialization Bug (Epic 107)**
   - **Problem**: MCPToolset objects couldn't be pickled during Vertex AI deployment (`TypeError: cannot pickle 'TextIOWrapper' instances`)
   - **Solution**: Added `errlog=None` parameter to all MCPToolset instantiations
   - **Lesson**: Community workarounds can be invaluable for SDK limitations

2. **405 Method Not Allowed Error (Epic 108)**
   - **Problem**: HTTP MCP servers were rejecting connections when using SseConnectionParams
   - **Solution**: Implemented transport-specific connection parameters:
     - HTTP → `StreamableHTTPConnectionParams`
     - SSE → `SseConnectionParams`
     - STDIO → `StdioConnectionParams`
   - **Lesson**: Always match the connection client to the server's expected protocol

3. **Tool Blindness Issue (Epic 105)**
   - **Problem**: Deployed agents weren't aware of their MCP tools despite successful deployment
   - **Solution**: Implemented canonical synchronous pattern with module-level tool instantiation
   - **Lesson**: Vertex AI requires tools to be statically analyzable at module level

4. **Deferred Initialization Pattern (Epic 103)**
   - **Problem**: Initial class-based approach with tools in `__init__` caused serialization issues
   - **Solution**: Moved to direct module-level instantiation without wrapper classes
   - **Lesson**: Simpler patterns often work better with complex deployment pipelines

### Architectural Patterns That Work

#### The Canonical Agent Pattern
```python
# ✅ GOOD: Module-level, synchronous, declarative
mcp_tool = MCPToolset(
    connection_params=StreamableHTTPConnectionParams(url="..."),
    errlog=None
)
root_agent = Agent(
    model="gemini-2.5-flash",
    name="agent_name",
    instruction="...",
    tools=[mcp_tool]
)

# ❌ BAD: Class-based, deferred, complex
class MyAgent(Agent):
    def __init__(self):
        # Tools created here are hard to serialize
        pass
```

### Future Considerations

- **MCP Server Discovery**: Consider implementing a registry of available MCP servers
- **Tool Validation**: Add pre-deployment validation to ensure tools are reachable
- **Error Recovery**: Implement graceful degradation when MCP servers are unavailable
- **Performance**: Monitor and optimize MCP tool call latency

## 📚 Additional Resources

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Vertex AI Agent Builder](https://cloud.google.com/vertex-ai/docs/agents/agent-builder)
- [Clerk Documentation](https://clerk.com/docs)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [CQRS Pattern Explained](https://martinfowler.com/bliki/CQRS.html)

## 📝 License

This project is proprietary and confidential.

---

**Built with ❤️ by the ADK.Build Team**