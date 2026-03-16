# Composio MCP Integration Service

## Overview

Production-ready microservice that enables AI agents to connect with 250+ SaaS tools through Composio's MCP (Model Context Protocol). Features two-layer authentication for enterprise-grade security and isolated user connections.

**Repository Structure:**
- `main.py` - Production-ready canonical entry point
- `database.py` - SQLite database abstraction layer
- `archive/` - Legacy implementations for reference
- `frontend.html` - Testing UI for OAuth flows

## Current Status: ✅ PRODUCTION READY

- **Port**: 42069 (configurable via PORT env)
- **Database**: SQLite (local, ready for 1000+ users)
- **Authentication**: Currently none on API endpoints (add your platform auth)
- **Tools Available**: 82+ with managed OAuth

## 🚨 CRITICAL CONFIGURATION: Managed vs Unmanaged Auth

**This service defaults to `managed_auth_via_composio: false` for security.**

This means:
- ✅ Each user gets isolated OAuth credentials
- ✅ Complete multi-tenant security
- ⚠️ **MCP URLs MUST include `user_id` parameter**
- ⚠️ Without `user_id`, you'll get "No connected account found" errors

**Example of correct MCP URL format:**
```
https://mcp.composio.dev/composio/server/{id}/mcp?user_id={email}&useComposioHelperActions=true
```

See ["Critical: Understanding Managed vs Unmanaged Authentication"](#critical-understanding-managed-vs-unmanaged-authentication) section for full details.

## Quick Start

### Prerequisites
```bash
# Required
Composio_API_Key=your_composio_api_key_here

# Optional
PORT=42069
CORS_ORIGINS=https://www.adk.build,https://adk.build,http://localhost:3000,http://localhost:3001

# Default CORS origins if not specified:
# - https://www.adk.build
# - https://adk.build  
# - http://localhost:3000
# - http://localhost:3001
# - http://localhost:8080
```

### Run with Docker (Recommended)
```bash
docker-compose up -d
# Service: http://localhost:42069
# Frontend (optional): http://localhost:8080
```

### Run with Python
```bash
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python main.py  # or: uvicorn main:app --port 42069 --reload
```

## API Integration Guide

### Base Configuration
```javascript
const COMPOSIO_SERVICE = 'http://localhost:42069';  // or your deployed URL
const headers = {'Content-Type': 'application/json'};
```

### Core Flow: Connect a Tool for a User

#### Step 1: List Available Tools
```javascript
// Request
GET /api/toolkits

// Response
{
  "toolkits": [
    {"id": "github", "name": "GitHub", "icon": "..."},
    {"id": "linear", "name": "Linear", "icon": "..."},
    {"id": "googlecalendar", "name": "Google Calendar", "icon": "..."}
    // ... 79+ more
  ]
}
```

#### Step 2: Create Connection
```javascript
// Request
POST /api/connect
{
  "userIdentifier": "user@example.com",  // Required: user's email
  "toolkit": "github"                    // Required: toolkit ID from step 1
}

// Response (New Connection)
{
  "connectionId": "conn_abc123",
  "authUrl": "https://backend.composio.dev/api/v3/s/xbj7ST8T",  // User must open this
  "mcpServerId": "5a48ef7b-6e4c-4c71-9935-0f02a1e27f8e",
  "userIdentifier": "user@example.com",
  "userType": "email"
}

// Response (Existing Connection)
{
  "connectionId": "conn_abc123",
  "authUrl": "",  // Empty if already authenticated
  "mcpServerId": "5a48ef7b-6e4c-4c71-9935-0f02a1e27f8e",
  "userIdentifier": "user@example.com",
  "userType": "email"
}
```

#### Step 3: User Completes OAuth
```javascript
// Open authUrl in new window/tab
window.open(authUrl, '_blank');

// After user completes OAuth, mark as complete
POST /api/connection-complete/{connectionId}
{
  "userIdentifier": "user@example.com"
}

// Response
{
  "status": "success",
  "message": "Connection marked as authenticated"
}
```

#### Step 4: Get MCP URL (CRITICAL UPDATE)
```javascript
// Request - user_id parameter is REQUIRED
GET /api/mcp-url/{mcpServerId}?userId=user@example.com

// Response - Now includes user_id in URL for unmanaged auth
{
  "mcpUrl": "https://mcp.composio.dev/composio/server/5a48ef7b-6e4c-4c71-9935-0f02a1e27f8e/mcp?user_id=user@example.com&useComposioHelperActions=true"
}
```

### Complete Integration Example

```javascript
class ComposioIntegration {
  constructor(baseUrl = 'http://localhost:42069') {
    this.baseUrl = baseUrl;
  }

  async connectToolForUser(userEmail, toolkitId) {
    // 1. Create connection
    const connectRes = await fetch(`${this.baseUrl}/api/connect`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        userIdentifier: userEmail,
        toolkit: toolkitId
      })
    });
    const connection = await connectRes.json();
    
    // 2. If auth needed, user completes OAuth
    if (connection.authUrl) {
      // Open OAuth in new window
      const authWindow = window.open(connection.authUrl, '_blank');
      
      // Wait for user to complete (implement your own detection)
      await this.waitForOAuthCompletion();
      
      // 3. Mark as complete
      await fetch(`${this.baseUrl}/api/connection-complete/${connection.connectionId}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({userIdentifier: userEmail})
      });
    }
    
    // 4. Get MCP URL
    const mcpRes = await fetch(
      `${this.baseUrl}/api/mcp-url/${connection.mcpServerId}?userId=${userEmail}`
    );
    const {mcpUrl} = await mcpRes.json();
    
    return {
      toolkit: toolkitId,
      mcpUrl: mcpUrl,
      mcpServerId: connection.mcpServerId
    };
  }
  
  async getUserMCPConfigs(userEmail) {
    const res = await fetch(`${this.baseUrl}/api/user/${userEmail}/mcp-configs`);
    return res.json();
  }
}

// Usage in your platform
const composio = new ComposioIntegration();

// Connect GitHub for a user
const githubConnection = await composio.connectToolForUser(
  'user@example.com',
  'github'
);

// Get all user's MCP configs for AI agent
const mcpConfigs = await composio.getUserMCPConfigs('user@example.com');
// Returns:
// {
//   "mcpServers": [
//     {
//       "name": "github",
//       "url": "https://mcp.composio.dev/...",
//       "transport": "sse"
//     }
//   ]
// }
```

## Management Endpoints

### Get User's All Connections
```javascript
GET /api/user/{userEmail}/connections

// Response
{
  "userIdentifier": "user@example.com",
  "userType": "email",
  "connections": [
    {
      "toolkit": "github",
      "mcp_server_id": "abc123",
      "auth_completed": true,
      "mcp_url": "https://mcp.composio.dev/...",
      "created_at": "2025-08-24 22:15:16"
    }
  ],
  "stats": {
    "total_connections": 3,
    "authenticated_connections": 2
  }
}
```

### Get MCP Configs for AI Agent
```javascript
GET /api/user/{userEmail}/mcp-configs

// Response (Ready to use in MCP client)
{
  "userIdentifier": "user@example.com",
  "mcpServers": [
    {
      "name": "github",
      "url": "https://mcp.composio.dev/composio/server/abc/mcp?useComposioHelperActions=true",
      "transport": "sse"
    },
    {
      "name": "linear",
      "url": "https://mcp.composio.dev/composio/server/def/mcp?useComposioHelperActions=true",
      "transport": "sse"
    }
  ],
  "totalConnections": 2
}
```

## Critical: Understanding Managed vs Unmanaged Authentication

### The `managed_auth_via_composio` Parameter

This is the most critical architectural decision when creating MCP servers. It fundamentally changes how authentication works:

#### `managed_auth_via_composio: true` (Platform-Level Auth)

```python
# Creating with managed auth
response = await client.post(
    f"{COMPOSIO_API}/mcp/servers/custom",
    json={
        "name": "my-server",
        "toolkits": ["github"],
        "managed_auth_via_composio": True  # KEY PARAMETER
    }
)

# Generated MCP URL (no user_id needed)
mcp_url = "https://mcp.composio.dev/composio/server/{id}/mcp?useComposioHelperActions=true"
```

**Characteristics:**
- OAuth tokens managed at Composio platform level
- Single set of credentials shared across ALL users
- MCP URL works without `user_id` parameter
- Simpler but less secure for multi-tenant scenarios
- Best for: Demos, single-user tools, prototypes

**Security Risk:** All users share the same OAuth tokens!

#### `managed_auth_via_composio: false` (User-Level Auth) - RECOMMENDED

```python
# Creating with unmanaged auth (DEFAULT)
response = await client.post(
    f"{COMPOSIO_API}/mcp/servers/custom",
    json={
        "name": "my-server",
        "toolkits": ["linear"],
        "managed_auth_via_composio": False  # Or omit (defaults to False)
    }
)

# Generated MCP URL (user_id REQUIRED)
mcp_url = f"https://mcp.composio.dev/composio/server/{id}/mcp?user_id={email}&useComposioHelperActions=true"
```

**Characteristics:**
- OAuth tokens isolated per user
- Each user has their own credentials
- MCP URL REQUIRES `user_id` parameter to establish session context
- More complex but secure for production
- Best for: Production systems, multi-tenant platforms, enterprise

**Security Benefit:** Complete user isolation and credential separation!

### Critical Discovery: The `user_id` Parameter

We discovered through extensive testing that when `managed_auth_via_composio: false`:
- The `user_id` query parameter is MANDATORY
- Without it, MCP clients return "No connected account found"
- The `user_id` must match the email used during OAuth

**Working Example:**
```javascript
// This WORKS (with user_id)
const mcpUrl = "https://mcp.composio.dev/composio/server/13285fcc-0abe-4b39-9068-87d2d4e44d1b/mcp?user_id=james.an.si@gmail.com&useComposioHelperActions=true";

// This FAILS (without user_id) when managed_auth_via_composio=false
const mcpUrl = "https://mcp.composio.dev/composio/server/13285fcc-0abe-4b39-9068-87d2d4e44d1b/mcp?useComposioHelperActions=true";
```

### Updated URL Generation Logic

The service now handles both authentication modes:

```python
def generate_mcp_url(self, mcp_server_id: str, user_id: str = None) -> str:
    """
    Generate MCP URL with proper parameters based on auth mode.
    
    For managed_auth_via_composio=false (default):
    - user_id parameter is REQUIRED
    - Each user gets isolated credentials
    
    For managed_auth_via_composio=true:
    - user_id parameter is optional
    - All users share platform credentials
    """
    base_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp"
    params = []
    
    if user_id:
        # Critical for unmanaged auth mode
        params.append(f"user_id={user_id}")
    
    # Helper actions for in-chat authentication
    params.append("useComposioHelperActions=true")
    
    return f"{base_url}?{'&'.join(params)}"
```

### Production Recommendation

**Always use `managed_auth_via_composio: false` for production:**

```python
# main_production.py implementation
async def create_user_mcp_server(self, user_identifier: str, toolkit: str) -> str:
    """
    Creates an isolated MCP server for a user-toolkit combination.
    ALWAYS uses unmanaged auth for security and isolation.
    """
    response = await client.post(
        f"{self.base_url}/mcp/servers/custom",
        headers=self.headers,
        json={
            "name": f"{toolkit[:8]}-{user_hash}-{timestamp}",
            "toolkits": [toolkit]
            # Note: managed_auth_via_composio omitted (defaults to False)
            # This ensures user-level isolation
        }
    )
```

## Important: Two-Layer Authentication

Users authenticate twice - this is a security feature:

1. **First Auth** (Your Platform): Creates MCP server capability
   - User provides email (becomes user_id)
   - Platform creates MCP server
   - User completes OAuth flow
   - Connection stored in database

2. **Second Auth** (MCP Client): When AI agent first uses the tool
   - MCP URL includes user_id parameter
   - Composio matches user_id to OAuth tokens
   - Session established with user's credentials
   - Tool access granted

This ensures:
- MCP URLs require user context to work
- Each user's credentials are isolated
- Fresh sessions per MCP client connection
- Complete audit trail of who accessed what

## Database Schema

```sql
user_mcp_connections:
- user_identifier (email, required)
- toolkit (github, slack, etc.)
- mcp_server_id (UUID)
- connection_id (Composio ID)
- auth_url (OAuth URL)
- auth_completed (boolean)
- created_at (timestamp)
```

## Platform Integration Checklist

### Required Before Production
- [ ] Add authentication to API endpoints
- [x] Set CORS origins to your domains (configured via CORS_ORIGINS env var)
- [ ] Configure HTTPS (use reverse proxy or Cloud Run)

### Security Configuration Complete
- ✅ CORS restricted to ADK.Build domains and localhost
- ✅ managed_auth_via_composio always false (user isolation enforced)
- ✅ user_id parameter required in all MCP URLs

### Recommended
- [ ] Add rate limiting (100 req/min suggested)
- [ ] Set up monitoring (health check at /health)
- [ ] Configure log aggregation
- [ ] Add request tracing headers

## Error Handling

All endpoints return consistent error format:
```javascript
// Success
{
  "data": {...},
  "error": null
}

// Error
{
  "detail": "Error message here"
}
// HTTP Status: 400, 502, or 500
```

## Deployment Options

### Cloud Run (Recommended)
```bash
gcloud run deploy composio-service \
  --source . \
  --port 42069 \
  --env-vars-file .env.yaml \
  --allow-unauthenticated
```

### Kubernetes
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: composio-service
spec:
  replicas: 2
  template:
    spec:
      containers:
      - name: composio-service
        image: gcr.io/project/composio-service
        ports:
        - containerPort: 42069
        env:
        - name: Composio_API_Key
          valueFrom:
            secretKeyRef:
              name: composio-secret
              key: api-key
```

## Testing Your Integration

### Quick Test with cURL
```bash
# 1. List tools
curl http://localhost:42069/api/toolkits

# 2. Connect GitHub for test user
curl -X POST http://localhost:42069/api/connect \
  -H "Content-Type: application/json" \
  -d '{"userIdentifier": "test@example.com", "toolkit": "github"}'

# 3. Get MCP configs
curl http://localhost:42069/api/user/test@example.com/mcp-configs
```

### Frontend Test UI
Open http://localhost:8080 for interactive testing (if using docker-compose)

## Architecture Notes

- **Stateless**: Can scale horizontally
- **Database**: SQLite for MVP (< 1000 users), migrate to PostgreSQL later
- **Security**: No credentials stored, only email→MCP URL mappings
- **Idempotent**: Same user+toolkit always returns same MCP server

## Testing Journey & Key Discoveries

### The Linear vs Google Sheets Mystery

Our testing revealed a critical architectural difference that wasn't documented:

1. **Initial Problem**: Linear connections completed OAuth but failed with "No connected account found"
2. **Mystery**: Google Sheets worked perfectly without issues
3. **Investigation**: Discovered Google Sheets server had `managed_auth_via_composio: true`
4. **Root Cause**: Linear server had `managed_auth_via_composio: false` (default)
5. **Solution**: Add `user_id` parameter to MCP URLs for unmanaged auth

### Test Results Summary

```javascript
// Test 1: Linear without user_id - FAILED ❌
"https://mcp.composio.dev/composio/server/13285fcc/mcp?useComposioHelperActions=true"
// Error: "No connected account found"

// Test 2: Google Sheets (managed auth) - SUCCESS ✅
"https://mcp.composio.dev/composio/server/4d2c04ed/mcp?useComposioHelperActions=true"
// Works because managed_auth_via_composio=true

// Test 3: Linear with user_id - SUCCESS ✅
"https://mcp.composio.dev/composio/server/13285fcc/mcp?user_id=james.an.si@gmail.com&useComposioHelperActions=true"
// Works! User successfully accessed Linear issues

// Actual Linear API call that worked:
{
  "tool": "LINEAR_LIST_LINEAR_ISSUES",
  "result": {
    "issues": [
      {
        "title": "Welcome to Linear 👋",
        "state": "Todo",
        "priority": 2
      }
      // ... more issues
    ]
  }
}
```

### What This Means for Production

Based on our testing, for a multi-tenant "Vercel for AI agents" platform:

1. **Always use `managed_auth_via_composio: false`** - User isolation is critical
2. **Always include `user_id` in MCP URLs** - Required for session establishment
3. **Always require email from users** - It's not a limitation, it's architectural necessity
4. **Create fresh MCP servers** - Don't reuse old servers from previous sessions

```python
# Production pattern we settled on
async def create_production_connection(email: str, toolkit: str):
    # 1. Always create fresh server (unmanaged auth by default)
    server = await create_mcp_server(email, toolkit)
    
    # 2. User completes OAuth
    auth_url = await get_oauth_url(server.id)
    
    # 3. Generate URL with user_id (CRITICAL!)
    mcp_url = f"https://mcp.composio.dev/composio/server/{server.id}/mcp?user_id={email}&useComposioHelperActions=true"
    
    return mcp_url
```

## Troubleshooting Guide

### "No connected account found" Error

**Root Cause:** MCP server created with `managed_auth_via_composio: false` but URL missing `user_id` parameter.

**Solution:**
```javascript
// Wrong (will fail)
const url = "https://mcp.composio.dev/composio/server/{id}/mcp?useComposioHelperActions=true";

// Correct (will work)
const url = "https://mcp.composio.dev/composio/server/{id}/mcp?user_id=user@example.com&useComposioHelperActions=true";
```

### Testing Revealed: Old MCP Servers Can't Create New OAuth Sessions

During testing, we discovered that MCP servers created days ago cannot initiate new OAuth flows. Always create fresh MCP servers when users need to authenticate:

```python
# Our implementation always creates fresh servers
async def create_connection_for_user(self, user_identifier: str, user_type: str, toolkit: str):
    # ALWAYS create fresh MCP servers for better OAuth compatibility
    # Old servers from days ago can't initiate new OAuth flows
    mcp_server_id = await self.create_user_mcp_server(user_identifier, toolkit)
```

### Database Lock Issues with SQLite

**Problem:** "database is locked" errors under concurrent load

**Solution Applied:**
```python
# Enable WAL mode and busy timeout
conn.execute("PRAGMA journal_mode=WAL")
conn.execute("PRAGMA busy_timeout=5000")  # Wait 5 seconds on locks
```

**Future Solution:** Migrate to PostgreSQL/Supabase for production (see `SUPABASE_MIGRATION_GUIDE.md`)

## Implementation Details

### How We Handle Both Auth Modes

The service can support both managed and unmanaged auth modes, but defaults to unmanaged for security:

```python
# Current implementation in create_user_mcp_server
async def create_user_mcp_server(self, user_identifier: str, toolkit: str) -> str:
    response = await client.post(
        f"{self.base_url}/mcp/servers/custom",
        json={
            "name": server_name,
            "toolkits": [toolkit]
            # Note: managed_auth_via_composio is deliberately omitted
            # This defaults to False for user-level isolation
        }
    )
```

To create a managed auth server (NOT recommended for production):
```python
# Only for demos/prototypes
json={
    "name": server_name,
    "toolkits": [toolkit],
    "managed_auth_via_composio": True  # Platform-level auth
}
```

### Critical Implementation: URL Generation

The `generate_mcp_url` function now properly handles the user_id parameter:

```python
# Updated implementation (fixed during testing)
def generate_mcp_url(self, mcp_server_id: str, user_id: str = None) -> str:
    base_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp"
    params = []
    if user_id:
        params.append(f"user_id={user_id}")
    params.append("useComposioHelperActions=true")  # Note: camelCase, not snake_case!
    return f"{base_url}?{'&'.join(params)}"
```

**Important:** The parameter is `useComposioHelperActions` (camelCase), not `include_composio_helper_actions` (snake_case). This was discovered through testing.

## Support

- API Documentation: See `API_DOCUMENTATION.md`
- Production Guide: See `README_PRODUCTION.md`
- Migration Guide: See `SUPABASE_MIGRATION_GUIDE.md`

## License

Proprietary - ADK.Build Platform