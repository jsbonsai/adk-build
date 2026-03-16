# Proxy Service

> The Traffic Director - Routes requests to deployed agents on Vertex AI

## 🔄 Overview

The Proxy Service is the runtime gateway for deployed agents. It resolves user-friendly URLs to Vertex AI engine IDs, handles authentication, and streams responses between users and their deployed agents. It supports REST, Server-Sent Events (SSE), and WebSocket protocols.

**Service URL**: `https://proxy-service-40102739311.us-central1.run.app`  
**Latest Revision**: `proxy-service-00033-dbk`  
**Status**: ✅ Production (Fully operational with Clerk auth & SDK sessions as of 2025-08-26)

## 🎯 Responsibilities

- Resolve agent URLs (e.g., `agent.adk.build/user/agent-name`) to Vertex AI endpoints
- Route requests to deployed agents
- Handle authentication and authorization
- Stream responses from agents
- Support multiple protocols (REST, SSE, WebSocket)
- Collect usage metrics and analytics
- Manage rate limiting per user

## 🏗️ Architecture

```
User Request → Resolve Agent Name → Connect to Vertex AI → Stream Response
                      ↓
                  Firestore
                (Agent Registry)
```

### URL Resolution

```
agent.adk.build/john/research-bot
        ↓
Firestore lookup: john_research-bot
        ↓
Engine ID: 7964338864074522624
        ↓
Vertex AI: projects/adk-build-prod/locations/us-central1/reasoningEngines/7964338864074522624
```

## 🚀 API Endpoints

### List User's Agents
```http
GET /api/v1/agents
Authorization: Bearer <CLERK_JWT_TOKEN>

Response:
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

### Query Agent (REST)
```http
POST /{owner_id}/{agent_name}/query
Authorization: Bearer <CLERK_JWT_TOKEN>
Content-Type: application/json

{
  "input": "Tell me about clouds"
}

Response:
{
  "parts": [
    {
      "text": "Clouds drift softly,\nWhite cotton across blue sky,\nNature's gentle art."
    }
  ]
}
```

### Stream Agent Response (SSE)
```http
POST /{owner_id}/{agent_name}/streamQuery
Authorization: Bearer <CLERK_JWT_TOKEN>
Content-Type: application/json

{
  "input": "Tell me about clouds"
}

Response (SSE Stream):
data: {"type": "start", "session_id": "session_abc"}

data: {"type": "chunk", "text": "Clouds drift"}

data: {"type": "chunk", "text": " softly,\n"}

data: {"type": "end", "total_tokens": 15}
```

### WebSocket Connection (Planned)
```javascript
ws://proxy-service.run.app/agents/{owner_id}/{agent_name}/ws

// Send
{
  "type": "message",
  "content": "Tell me about clouds"
}

// Receive
{
  "type": "response",
  "content": "Clouds drift softly..."
}
```

### List Available Agents
```http
GET /agents?owner_id={owner_id}
Authorization: Bearer {token}

Response:
{
  "agents": [
    {
      "name": "haikubot",
      "full_name": "haikubot",
      "url": "agent.adk.build/user_123/haikubot",
      "status": "ACTIVE",
      "created_at": "2025-08-24T08:59:00Z"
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
  "service": "proxy-service",
  "version": "1.0.0"
}
```

## 💻 Local Development

### Prerequisites
- Python 3.11+
- Google Cloud SDK
- Vertex AI API access
- Service account credentials

### Setup

```bash
# Navigate to service directory
cd services/proxy_service

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -e .

# Set environment variables
export GCP_PROJECT_ID=adk-build-prod
export VERTEX_AI_LOCATION=us-central1
export ENVIRONMENT=development
```

### Run Locally

```bash
# Start the service
uvicorn app.main:app --reload --port 8003

# Test endpoint
curl http://localhost:8003/health
```

## 🌐 Deployment

### Deploy to Cloud Run

```bash
# Build and deploy
gcloud builds submit --config=cloudbuild.yaml

# Or manual deployment
gcloud run deploy proxy-service \
  --source . \
  --region us-central1 \
  --service-account proxy-service-sa@adk-build-prod.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --set-env-vars GCP_PROJECT_ID=adk-build-prod,VERTEX_AI_LOCATION=us-central1
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GCP_PROJECT_ID` | Google Cloud project ID | - | Yes |
| `VERTEX_AI_LOCATION` | Vertex AI region | `us-central1` | Yes |
| `CACHE_TTL` | Agent resolution cache TTL | `300` | No |
| `MAX_CONNECTIONS` | Max concurrent Vertex connections | `100` | No |
| `ENVIRONMENT` | Environment | `development` | No |
| `LOG_LEVEL` | Logging level | `INFO` | No |

### IAM Permissions

The service account needs:
- `roles/datastore.user` for Firestore agent lookup
- `roles/aiplatform.user` for Vertex AI access

## 🔐 Authentication & Session Management

### Clerk JWT Authentication (Epic 52)
All endpoints except `/health` require Clerk JWT authentication:

```python
# Middleware validates Clerk JWT tokens
@app.middleware("http")
async def auth_middleware(request: Request, call_next):
    return await clerk_auth_middleware(request, call_next)
```

The middleware:
1. Extracts Bearer token from Authorization header
2. Validates token with Clerk's JWKS
3. Populates `request.state.user_id` from token's `sub` claim
4. Returns 401 if token is missing/invalid/expired

### Canonical SDK Session Management (Epics 56-57)
Sessions are created using Vertex AI SDK's native session management:

```python
async def get_or_create_session(user_id: str, owner_id: str, agent_name: str) -> str:
    # Check Firestore for existing session
    session_doc_id = f"{user_id}_{owner_id}_{agent_name}"
    doc = await session_ref.get()
    
    if doc.exists:
        return doc.to_dict().get("sessionResourceName")
    
    # Create new session via SDK
    agent = agent_engines.get(engine_id)
    session_info = agent.create_session(user_id=user_id)
    
    # CRITICAL: Access the 'id' key from returned dictionary
    new_session_resource_name = session_info['id']  # Epic 57 fix
    
    # Store for future use
    await session_ref.set({
        "sessionResourceName": new_session_resource_name,
        "createdAt": firestore.SERVER_TIMESTAMP
    })
    
    return new_session_resource_name
```

**Key Discoveries**:
- SDK's `create_session()` returns a dictionary, not an object
- Session ID is in the `'id'` key: `session_info['id']`
- The SDK handles the full GCP resource path internally
- Never manually construct session paths (causes duplicate path errors)

## 📝 Code Structure

```
proxy_service/
├── app/
│   ├── main.py           # FastAPI application
│   ├── config.py         # Configuration management
│   ├── models.py         # Pydantic models
│   ├── auth.py           # Authentication middleware
│   ├── routes/
│   │   ├── agents.py     # Agent endpoints
│   │   └── streaming.py  # SSE/WebSocket handlers
│   ├── services/
│   │   ├── agent_resolver.py  # Name to engine_id resolution
│   │   ├── vertex_client.py   # Vertex AI connection
│   │   └── metrics.py         # Usage tracking
│   └── utils/
│       ├── cache.py      # LRU cache for resolutions
│       └── streaming.py  # Stream helpers
├── tests/
│   ├── test_resolver.py
│   └── test_streaming.py
├── Dockerfile
├── cloudbuild.yaml
├── pyproject.toml
└── requirements.txt
```

## ⚠️ CRITICAL: Payload Structure

**IMPORTANT FIX (2025-08-25)**: The message payload MUST match the `google.genai.types.Content` structure:
```python
# CORRECT payload structure:
{
    "message": {
        "role": "user",
        "parts": [{"text": "user's input"}]
    },
    "session_id": session_id,  # Note: "session_id" not "session"
    "user_id": user_id
}
```

## 🔑 Key Implementation Details

### Agent Resolution

```python
from google.cloud import firestore

async def resolve_agent_to_engine(owner_id: str, agent_name: str) -> str:
    """Resolve agent name to Vertex AI engine ID."""
    
    # Check cache first
    cache_key = f"{owner_id}_{agent_name}"
    if cached := cache.get(cache_key):
        return cached
    
    # Lookup in Firestore
    db = firestore.AsyncClient()
    agent_ref = db.collection("agents").document(cache_key)
    agent_doc = await agent_ref.get()
    
    if not agent_doc.exists:
        raise HTTPException(404, f"Agent not found: {agent_name}")
    
    agent_data = agent_doc.to_dict()
    if agent_data["status"] != "ACTIVE":
        raise HTTPException(503, f"Agent not available: {agent_name}")
    
    engine_id = agent_data["engine_id"]
    
    # Cache for future requests
    cache.set(cache_key, engine_id, ttl=300)
    
    return engine_id
```

### Vertex AI Connection

```python
from vertexai import agent_engines

async def query_agent(engine_id: str, message: str, user_id: str):
    """Query a deployed agent on Vertex AI."""
    
    # Construct resource name
    resource_name = (
        f"projects/{PROJECT_ID}/locations/{LOCATION}/"
        f"reasoningEngines/{engine_id}"
    )
    
    # Connect to agent
    remote_agent = agent_engines.AgentEngine(
        resource_name=resource_name
    )
    
    # Query the agent
    response = await remote_agent.async_query(
        user_id=user_id,
        message=message
    )
    
    return response
```

### Streaming Response (SSE)

```python
from fastapi import Response
from fastapi.responses import StreamingResponse
import asyncio

async def stream_agent_response(engine_id: str, message: str):
    """Stream agent response using Server-Sent Events."""
    
    async def generate():
        # Connect to agent
        remote_agent = get_agent_connection(engine_id)
        
        # Start streaming
        async for chunk in remote_agent.async_stream_query(message=message):
            # Format as SSE
            yield f"data: {json.dumps({'type': 'chunk', 'text': chunk})}\n\n"
            await asyncio.sleep(0.01)  # Small delay for smooth streaming
        
        # Send completion
        yield f"data: {json.dumps({'type': 'end'})}\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"  # Disable nginx buffering
        }
    )
```

### Usage Metrics Collection

```python
async def track_usage(
    user_id: str,
    agent_id: str,
    engine_id: str,
    tokens_used: int,
    response_time_ms: int
):
    """Track agent usage for analytics and billing."""
    
    usage_record = {
        "user_id": user_id,
        "agent_id": agent_id,
        "engine_id": engine_id,
        "tokens_used": tokens_used,
        "response_time_ms": response_time_ms,
        "timestamp": firestore.SERVER_TIMESTAMP
    }
    
    # Write to Firestore
    await db.collection("usage").add(usage_record)
    
    # Send to monitoring (future)
    # await send_to_monitoring(usage_record)
```

## 🧪 Testing

```bash
# Run unit tests
pytest tests/

# Test agent resolution
python tests/test_resolver.py

# Test streaming
python tests/test_streaming.py

# Load testing
locust -f tests/load_test.py --host=https://proxy-service-47iouyjtvq-uc.a.run.app
```

### Manual Testing

```bash
# Test agent query
curl -X POST https://proxy-service-47iouyjtvq-uc.a.run.app/agents/unknown/unnamed-agent/query \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello"}'

# Test SSE streaming
curl -N https://proxy-service-47iouyjtvq-uc.a.run.app/agents/unknown/unnamed-agent/stream?message=Hello
```

## 📊 Monitoring

### Logs

```bash
# View logs
gcloud run services logs read proxy-service --region=us-central1

# Stream logs
gcloud run services logs tail proxy-service --region=us-central1

# View specific agent queries
gcloud logging read "resource.labels.service_name=proxy-service AND textPayload:engine_id"
```

### Metrics

- Request rate per agent
- Response time percentiles
- Cache hit rate
- Vertex AI API latency
- Concurrent connections
- Token usage per user

### Custom Dashboards (Planned)

- Agent popularity
- User activity patterns
- Error rates by agent
- Cost attribution

## 🐛 Common Issues

### Issue: Agent not found
**Symptom**: 404 error when querying agent  
**Solution**: Check agent exists in Firestore agents collection

### Issue: Authentication required
**Symptom**: 401 error  
**Solution**: Include valid Clerk JWT token in Authorization header

### Issue: Vertex AI connection timeout
**Symptom**: 504 Gateway Timeout  
**Solution**: Increase Cloud Run timeout, check Vertex AI quotas

### Issue: Streaming not working
**Symptom**: Response comes all at once  
**Solution**: Disable proxy buffering, use SSE format

## 🔒 Security

- Clerk JWT authentication (in progress)
- Per-user rate limiting (planned)
- Input sanitization
- Agent access control (planned)
- Usage quotas (planned)

## 🚦 Future Enhancements

- [ ] WebSocket support
- [ ] Response caching
- [ ] Multi-region routing
- [ ] Custom domains
- [ ] API key authentication
- [ ] Usage-based billing
- [ ] Agent versioning support
- [ ] A/B testing framework
- [ ] Response transformation
- [ ] Webhook integrations

## 📚 References

- [Vertex AI Agent Query API](https://cloud.google.com/vertex-ai/docs/agents/query)
- [FastAPI Streaming](https://fastapi.tiangolo.com/advanced/streaming/)
- [Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)

---

**Service maintained by the ADK.Build Platform Team**  
**Status**: Beta - Authentication integration in progress