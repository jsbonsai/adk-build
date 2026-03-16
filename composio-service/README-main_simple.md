# Composio MCP Service - Simple Implementation

## Overview

This is a streamlined FastAPI microservice that enables seamless integration between your platform and Composio's 250+ SaaS tools through the Model Context Protocol (MCP). The service leverages Composio's **managed authentication** to eliminate the need for manual OAuth app setup, providing instant access to 82+ pre-configured integrations.

## Architecture Philosophy

### The "Managed Auth" Approach
Unlike traditional OAuth implementations where you need to:
- Register OAuth apps with each provider (GitHub, Google, Slack, etc.)
- Manage client IDs and secrets
- Handle OAuth callbacks
- Store refresh tokens

This service uses **Composio's managed authentication** where:
- Composio handles all OAuth app registrations
- No client secrets to manage
- Automatic token refresh
- Zero configuration required

### How It Works

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant ComposioService
    participant Composio API
    participant SaaS Tool (e.g., GitHub)

    User->>Frontend: Selects a tool to connect
    Frontend->>ComposioService: GET /api/toolkits
    ComposioService->>Composio API: Fetch managed toolkits
    Composio API-->>ComposioService: List of 82+ tools
    ComposioService-->>Frontend: Available tools
    
    User->>Frontend: Clicks "Connect GitHub"
    Frontend->>ComposioService: POST /api/connect
    Note over ComposioService: Creates MCP server with<br/>managed_auth_via_composio=true
    ComposioService->>Composio API: Create custom MCP server
    Composio API-->>ComposioService: Server ID + Auth URL
    ComposioService-->>Frontend: Returns auth URL
    
    Frontend->>User: Opens auth URL in new window
    User->>Composio API: Visits auth URL
    Composio API->>SaaS Tool: Redirects to OAuth
    User->>SaaS Tool: Authorizes access
    SaaS Tool-->>Composio API: OAuth callback
    Composio API-->>User: Success page
    
    Frontend->>ComposioService: GET /api/mcp-url/{id}
    ComposioService->>Composio API: Generate MCP URL
    Composio API-->>ComposioService: MCP endpoint URL
    ComposioService-->>Frontend: MCP URL ready for agents
```

## API Endpoints

### 1. List Available Toolkits

**Endpoint:** `GET /api/toolkits`

**Description:** Returns all SaaS tools that support Composio's managed authentication. No setup required - these are ready to use immediately.

**Response:**
```json
{
  "toolkits": [
    {
      "id": "github",
      "name": "GitHub",
      "icon": ""
    },
    {
      "id": "gmail",
      "name": "Gmail",
      "icon": ""
    },
    {
      "id": "slack",
      "name": "Slack",
      "icon": ""
    }
    // ... 79+ more tools
  ]
}
```

**Usage in Microservices:**
```python
# In your UI service
async def get_available_integrations():
    response = await httpx.get("http://composio-service:42069/api/toolkits")
    return response.json()["toolkits"]
```

### 2. Create Connection (Initiate OAuth)

**Endpoint:** `POST /api/connect`

**Description:** Creates an MCP server for the specified toolkit and returns an authentication URL. This single endpoint handles both server creation and OAuth initiation.

**Request Body:**
```json
{
  "userId": "user_123",  // Your internal user ID
  "toolkit": "github"    // Toolkit ID from /api/toolkits
}
```

**Response:**
```json
{
  "mcpServerId": "923601f7-73cc-4cf4-8366-c7ce1db7b11c",
  "authUrl": "https://mcp.composio.dev/composio/server/923601f7-73cc-4cf4-8366-c7ce1db7b11c?include_composio_helper_actions=true&user_id=user_123"
}
```

**Key Insight:** The `authUrl` is dual-purpose:
- **First visit:** Shows OAuth consent screen
- **After auth:** Functions as MCP endpoint

**Usage in Microservices:**
```python
# In your integration service
async def connect_user_to_tool(user_id: str, tool: str):
    response = await httpx.post(
        "http://composio-service:42069/api/connect",
        json={"userId": user_id, "toolkit": tool}
    )
    data = response.json()
    
    # Store the MCP server ID for future reference
    await store_user_connection(
        user_id=user_id,
        tool=tool,
        mcp_server_id=data["mcpServerId"]
    )
    
    # Return auth URL for frontend to open
    return data["authUrl"]
```

### 3. Get MCP URL

**Endpoint:** `GET /api/mcp-url/{mcpServerId}?userId={userId}`

**Description:** Returns the MCP URL for an authenticated server. This is the same URL as the auth URL but confirms it's ready for agent use.

**Parameters:**
- `mcpServerId` (path): The server ID from `/api/connect`
- `userId` (query): The user ID who owns this connection

**Response:**
```json
{
  "mcpUrl": "https://mcp.composio.dev/composio/server/923601f7-73cc-4cf4-8366-c7ce1db7b11c?include_composio_helper_actions=true&user_id=user_123"
}
```

**Usage in Microservices:**
```python
# In your agent/generator service
async def get_user_mcp_endpoints(user_id: str):
    connections = await get_user_connections(user_id)
    mcp_urls = []
    
    for conn in connections:
        response = await httpx.get(
            f"http://composio-service:42069/api/mcp-url/{conn['mcp_server_id']}",
            params={"userId": user_id}
        )
        mcp_urls.append({
            "tool": conn["tool"],
            "url": response.json()["mcpUrl"]
        })
    
    return mcp_urls
```

## Integration Patterns

### Pattern 1: User Dashboard Integration
```python
# List available integrations
@app.get("/integrations/available")
async def list_integrations():
    composio_response = await httpx.get("http://composio-service:42069/api/toolkits")
    user_connections = await get_user_connections(current_user.id)
    
    tools = composio_response.json()["toolkits"]
    for tool in tools:
        tool["connected"] = tool["id"] in user_connections
    
    return tools

# Connect new integration
@app.post("/integrations/connect/{toolkit}")
async def connect_integration(toolkit: str, current_user: User):
    response = await httpx.post(
        "http://composio-service:42069/api/connect",
        json={"userId": current_user.id, "toolkit": toolkit}
    )
    
    # Save connection info
    await save_connection(
        user_id=current_user.id,
        toolkit=toolkit,
        mcp_server_id=response.json()["mcpServerId"]
    )
    
    return response.json()
```

### Pattern 2: Agent Configuration
```python
# Get all MCP endpoints for agent initialization
@app.get("/agents/{agent_id}/mcp-endpoints")
async def get_agent_mcp_endpoints(agent_id: str):
    agent = await get_agent(agent_id)
    user_id = agent.owner_id
    
    # Get user's connected tools
    connections = await get_user_connections(user_id)
    
    mcp_configs = []
    for conn in connections:
        response = await httpx.get(
            f"http://composio-service:42069/api/mcp-url/{conn['mcp_server_id']}",
            params={"userId": user_id}
        )
        
        mcp_configs.append({
            "name": conn["toolkit"],
            "url": response.json()["mcpUrl"],
            "transport": "sse"  # Server-Sent Events
        })
    
    return {"mcp_servers": mcp_configs}
```

### Pattern 3: Webhook/Callback Handling
Since Composio manages OAuth, you don't need callback endpoints. However, you can poll for connection status:

```python
# Check if user completed OAuth
@app.get("/integrations/{toolkit}/status")
async def check_integration_status(toolkit: str, current_user: User):
    connection = await get_user_connection(current_user.id, toolkit)
    
    if not connection:
        return {"status": "not_initiated"}
    
    # Try to use the MCP URL to verify it's working
    response = await httpx.get(
        f"http://composio-service:42069/api/mcp-url/{connection['mcp_server_id']}",
        params={"userId": current_user.id}
    )
    
    if response.status_code == 200:
        return {"status": "connected", "mcpUrl": response.json()["mcpUrl"]}
    else:
        return {"status": "pending_auth"}
```

## Environment Configuration

### Required Environment Variables
```bash
# .env file
Composio_API_Key=your_composio_api_key_here
PORT=42069  # Service port
COMPOSIO_API_BASE_URL=https://backend.composio.dev/api/v3
```

### Docker Deployment
```yaml
# docker-compose.yml
services:
  composio-service:
    build: .
    ports:
      - "42069:42069"
    environment:
      - Composio_API_Key=${COMPOSIO_API_KEY}
    networks:
      - microservices-network
```

## Security Considerations

### API Key Protection
- The Composio API key is **never** exposed to frontend
- All requests proxy through this service
- API key stored securely in environment variables

### User Isolation
- Each user gets their own MCP server instance
- User ID embedded in MCP URLs
- Connections are user-scoped

### Network Security
```python
# Recommended: Add authentication to service endpoints
from fastapi import Depends, HTTPException, Header

async def verify_internal_service(x_service_token: str = Header(...)):
    if x_service_token != os.getenv("INTERNAL_SERVICE_TOKEN"):
        raise HTTPException(status_code=403, detail="Invalid service token")

@app.post("/api/connect", dependencies=[Depends(verify_internal_service)])
async def create_connection(request: ConnectionRequest):
    # ... endpoint logic
```

## Rate Limiting & Performance

### Caching Strategy
```python
# Add caching for toolkit list (changes rarely)
from functools import lru_cache
from datetime import datetime, timedelta

@lru_cache(maxsize=1)
def get_cached_toolkits():
    return client.list_toolkits()

# Refresh cache every hour
@app.on_event("startup")
async def setup_cache_refresh():
    while True:
        await asyncio.sleep(3600)  # 1 hour
        get_cached_toolkits.cache_clear()
```

### Connection Pooling
The service uses `httpx.AsyncClient` for efficient connection pooling to Composio API.

## Monitoring & Observability

### Health Check
```python
# Kubernetes/Docker health check
@app.get("/health")
async def health():
    try:
        # Verify Composio API connectivity
        await client.list_toolkits()
        return {"status": "healthy", "service": "composio-connector"}
    except:
        return {"status": "unhealthy"}, 503
```

### Logging
```python
import structlog

logger = structlog.get_logger()

@app.post("/api/connect")
async def create_connection(request: ConnectionRequest):
    logger.info("creating_connection", user_id=request.userId, toolkit=request.toolkit)
    # ... rest of logic
```

## Troubleshooting

### Common Issues

1. **"Failed to create MCP server"**
   - Check API key is valid
   - Verify toolkit ID exists in `/api/toolkits`

2. **Auth URL not working**
   - Ensure user completes OAuth flow
   - Check if toolkit requires custom auth setup

3. **MCP URL returns 404**
   - User hasn't completed authentication
   - Server was deleted

### Debug Mode
```python
# Enable debug logging
logging.basicConfig(level=logging.DEBUG)

# Log all Composio API calls
@app.middleware("http")
async def log_requests(request: Request, call_next):
    if "composio" in str(request.url):
        logger.debug(f"Composio API: {request.method} {request.url}")
    return await call_next(request)
```

## Migration from Custom Auth

If migrating from custom OAuth apps to managed auth:

```python
# Migration script
async def migrate_to_managed_auth(user_id: str, toolkit: str):
    # 1. Create new managed MCP server
    response = await create_connection(user_id, toolkit)
    
    # 2. Store new server ID
    await update_user_connection(
        user_id=user_id,
        toolkit=toolkit,
        mcp_server_id=response["mcpServerId"],
        auth_type="managed"
    )
    
    # 3. User needs to re-authenticate
    return response["authUrl"]
```

## Best Practices

1. **Always use managed auth for development** - Switch to custom only if needed for production
2. **Cache toolkit list** - It changes infrequently
3. **Store MCP server IDs** - Avoid recreating servers for same user/toolkit
4. **Implement retry logic** - For transient Composio API failures
5. **Monitor auth completions** - Track which users complete OAuth flow

## Summary

This service provides a **zero-configuration** bridge to 250+ SaaS integrations through just 3 endpoints. By leveraging Composio's managed authentication, you can offer your users instant access to their favorite tools without the complexity of managing OAuth applications, tokens, or callbacks.

The service is stateless, scalable, and designed to fit seamlessly into a microservices architecture, making it the ideal solution for platforms that need to provide AI agents with access to external tools and services.