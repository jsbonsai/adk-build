# Generator Service

> The Factory - Creates ADK agent packages with dynamic MCP tool integration

## 📦 Overview

The Generator Service is responsible for creating deployable ADK agent packages with full MCP (Model Context Protocol) tool support. It generates **pure ADK code with external tool capabilities** using the canonical synchronous pattern, enabling agents to interact with external services like Google Sheets, databases, and file systems.

**Service URL**: `https://generator-service-47iouyjtvq-uc.a.run.app`  
**Latest Revision**: `generator-service-00042-qsx`  
**Status**: ✅ Production (MCP Integration Complete: 2025-08-26)

## 🎯 Responsibilities

- Accept agent configurations with MCP server specifications
- Generate ADK agent Python code with canonical synchronous pattern
- Inject MCP tool integrations with transport-specific connection parameters
- Apply errlog=None workaround for pickle serialization
- Create tar.gz packages with proper structure
- Upload packages to Google Cloud Storage
- Create deployment records in Firestore
- Return package URLs for download

## 🏗️ Architecture

```
User Request → Generate Agent Code → Package Files → Upload to GCS → Create Record → Return URL
```

### Package Structure

The service creates tar.gz packages with files at **root level** (critical for deployment):

```
dep_xxxxx.tar.gz
├── agent.py          # ADK agent with MCP tools (canonical pattern)
├── cloud_deploy.py   # AdkApp wrapper for Vertex AI
└── requirements.txt  # ADK and dependencies
```

## 🚀 API Endpoints

### Generate Agent
```http
POST /api/v1/agents/generate
Authorization: Bearer <CLERK_JWT_TOKEN>
Content-Type: application/json

{
  "owner_id": "user_123",
  "agent_name": "haikubot",
  "system_prompt": "You are a haiku bot that responds only in haikus.",
  "model": "gemini-2.5-flash",  // Optional: "gemini-1.5-pro-latest"
  "mcp_servers": [  // Optional: MCP tool configurations
    {
      "transport": "http",
      "url": "https://mcp.composio.dev/composio/server/..."
    },
    {
      "transport": "sse",
      "url": "https://sse-server.example.com/mcp"
    },
    {
      "transport": "stdio",
      "command": "npx @modelcontextprotocol/server-filesystem /tmp"
    }
  ]
}

Response:
{
  "deployment_id": "dep_11f02302e91b",
  "gcs_uri": "gs://adk-build-agents/user_31.../dep_11f02302e91b.tar.gz",
  "download_url": "https://storage.googleapis.com/...",
  "status": "GENERATED"
}
```

### List Templates
```http
GET /api/v1/templates

Response:
{
  "templates": [
    {
      "id": "basic",
      "name": "Basic Agent",
      "description": "Simple conversational agent"
    },
    {
      "id": "research",
      "name": "Research Agent",
      "description": "Agent with web search and analysis tools"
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
  "service": "generator-service",
  "version": "1.0.0"
}
```

## 💻 Local Development

### Prerequisites
- Python 3.11+
- Google Cloud SDK
- Service account credentials

### Setup

```bash
# Navigate to service directory
cd services/generator_service

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -e .

# Set environment variables
export GCP_PROJECT_ID=adk-build-prod
export GCS_BUCKET=adk-build-agents
export ENVIRONMENT=development
```

### Run Locally

```bash
# Start the service
uvicorn app.main:app --reload --port 8000

# Test endpoint
curl http://localhost:8000/health
```

## 🌐 Deployment

### Deploy to Cloud Run

```bash
# Build and deploy
gcloud builds submit --config=cloudbuild.yaml

# Or manual deployment
gcloud run deploy generator-service \
  --source . \
  --region us-central1 \
  --service-account generator-service-sa@adk-build-prod.iam.gserviceaccount.com \
  --set-env-vars GCP_PROJECT_ID=adk-build-prod,GCS_BUCKET=adk-build-agents
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GCP_PROJECT_ID` | Google Cloud project ID | - | Yes |
| `GCS_BUCKET` | Storage bucket for packages | `adk-build-agents` | Yes |
| `ENVIRONMENT` | Environment (development/staging/production) | `development` | No |
| `LOG_LEVEL` | Logging level | `INFO` | No |
| `PORT` | Service port | `8080` | No |

### IAM Permissions

The service account needs:
- `roles/storage.objectAdmin` on the GCS bucket
- `roles/datastore.user` for Firestore access

## 📝 Code Structure

```
generator_service/
├── app/
│   ├── main.py           # FastAPI application
│   ├── config.py         # Configuration management
│   ├── models.py         # Pydantic models
│   ├── routes/
│   │   └── generate.py   # Generation endpoints
│   ├── services/
│   │   ├── agent_generator.py  # Agent code generation
│   │   ├── packager.py        # Package creation
│   │   └── storage.py         # GCS operations
│   └── templates/        # Agent templates
├── tests/
│   ├── test_generator.py
│   └── test_packager.py
├── Dockerfile
├── cloudbuild.yaml
├── pyproject.toml
└── requirements.txt
```

## ⚠️ CRITICAL: Model Configuration

**CRITICAL FIX (Epic 58, 2025-08-26)**: The model MUST be `gemini-2.5-flash`. Previous model configurations caused critical failures:
- ❌ `gemini-1.5-flash-001` - Returns 404 NOT_FOUND (model doesn't exist)
- ❌ `gemini-2.0-flash-exp` - Deprecated/experimental model
- ✅ `gemini-2.5-flash` - The officially supported production model

Using incorrect model names causes agents to deploy successfully but fail at runtime with empty responses or 404 errors. This was the root cause of a major production issue that required multiple debugging epics (52-58) to fully resolve.

## 🔑 Key Implementation Details

### Agent Generation

```python
def generate_agent_code(config: dict) -> str:
    """Generate pure ADK agent code."""
    return f'''
from google.adk.agents import Agent

root_agent = Agent(
    name="{config['name']}",
    model="{config.get('model', 'gemini-2.5-flash')}",  # Must use gemini-2.5-flash
    system_message="""{config['system_message']}""",
    tools={config.get('tools', [])}
)
'''
```

### Package Creation (Critical Fix)

```python
def create_package(agent_code: str, deployment_id: str) -> Path:
    """Create tar.gz with files at root level."""
    with tempfile.TemporaryDirectory() as temp_dir:
        agent_dir = Path(temp_dir) / "agent"
        agent_dir.mkdir()
        
        # Write files
        (agent_dir / "agent.py").write_text(agent_code)
        (agent_dir / "requirements.txt").write_text("google-adk>=1.10.0\n")
        
        # Create tar.gz with files at ROOT
        package_path = Path(temp_dir) / f"{deployment_id}.tar.gz"
        with tarfile.open(package_path, "w:gz") as tar:
            for file in agent_dir.iterdir():
                # Use arcname to put files at root, not in subdirectory
                tar.add(file, arcname=file.name)
        
        return package_path
```

## 🧪 Testing

```bash
# Run unit tests
pytest tests/

# Run with coverage
pytest --cov=app tests/

# Test generation endpoint
python tests/test_e2e.py
```

## 📊 Monitoring

### Logs

```bash
# View logs
gcloud run services logs read generator-service --region=us-central1

# Stream logs
gcloud run services logs tail generator-service --region=us-central1
```

### Metrics

- Request count and latency
- Package generation time
- GCS upload duration
- Error rates

## 🐛 Common Issues

### Issue: Package structure error
**Symptom**: Build worker fails with "No agent.py found"  
**Solution**: Ensure files are at root level in tar.gz, not in subdirectory

### Issue: GCS permission denied
**Symptom**: 403 error when uploading package  
**Solution**: Grant `storage.objectAdmin` role to service account

### Issue: Firestore write failed
**Symptom**: Cannot create deployment record  
**Solution**: Grant `datastore.user` role to service account

## 🔒 Security

- No authentication required (currently public)
- Input validation on all endpoints
- Sanitization of user-provided code
- Rate limiting (planned)

## 🔧 MCP Integration Patterns

### Transport-Specific Connection Parameters

The service automatically selects the correct connection client based on transport:

```python
# HTTP Transport → StreamableHTTPConnectionParams
mcp_tool = MCPToolset(
    connection_params=StreamableHTTPConnectionParams(url="https://..."),
    errlog=None  # Critical workaround
)

# SSE Transport → SseConnectionParams  
mcp_tool = MCPToolset(
    connection_params=SseConnectionParams(url="https://..."),
    errlog=None
)

# STDIO Transport → StdioConnectionParams
mcp_tool = MCPToolset(
    connection_params=StdioConnectionParams(
        server_params=StdioServerParameters(command='...', args=[...])
    ),
    errlog=None
)
```

### Canonical Synchronous Pattern

All generated agents follow this pattern for Vertex AI compatibility:

```python
# Tools defined at module level (statically analyzable)
mcp_tool_0 = MCPToolset(...)

# Direct agent instantiation (no wrapper classes)
root_agent = Agent(
    model="gemini-2.5-flash",
    name="agent_name",
    instruction="...",
    tools=[get_current_timestamp, mcp_tool_0]
)
```

## 🚦 Future Enhancements

- [x] MCP tool integration (Complete!)
- [x] Transport-specific connection parameters (Complete!)
- [ ] Template marketplace
- [ ] MCP server discovery registry
- [ ] Version control for agents
- [ ] Collaborative editing
- [ ] Import from GitHub

---

**Service maintained by the ADK.Build Platform Team**