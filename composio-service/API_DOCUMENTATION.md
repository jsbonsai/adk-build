# API Documentation - Composio MCP Service

## Base URL
```
http://localhost:42069
```

## Authentication
Currently no authentication required. For production, implement API key or JWT authentication.

## Endpoints

### 🟢 Health Check

#### `GET /health`
Check service status.

**Response:**
```json
{
  "status": "ok",
  "version": "production",
  "database": "connected"
}
```

---

### 🔧 Tool Management

#### `GET /api/toolkits`
List all available tools with managed authentication.

**Response:**
```json
{
  "toolkits": [
    {
      "id": "github",
      "name": "GitHub",
      "icon": "url_to_icon"
    },
    {
      "id": "linear",
      "name": "Linear",
      "icon": "url_to_icon"
    }
    // ... 80+ more tools
  ]
}
```

**Available Tools (82 total):**
- **Development**: GitHub, GitLab, Bitbucket, Jira, Linear
- **Communication**: Slack, Discord, Gmail, Outlook
- **Productivity**: Notion, Todoist, Asana, Trello
- **Calendar**: Google Calendar, Outlook Calendar
- **Storage**: Google Drive, Dropbox, OneDrive
- **Social**: Twitter, LinkedIn
- **And many more...**

---

### 🔗 Connection Management

#### `POST /api/connect`
Create a new connection for a user and toolkit.

**Request Body:**
```json
{
  "userIdentifier": "user@example.com",  // Optional - null for anonymous
  "toolkit": "github"                    // Required - toolkit ID
}
```

**Response:**
```json
{
  "connectionId": "conn_abc123",
  "authUrl": "https://backend.composio.dev/api/v3/s/xbj7ST8T",
  "mcpServerId": "5a48ef7b-6e4c-4c71-9935-0f02a1e27f8e",
  "userIdentifier": "user@example.com",
  "userType": "email"  // or "anonymous"
}
```

**Flow:**
1. If user already has authenticated connection, returns existing
2. If connection exists but not authenticated, returns auth URL
3. If new, creates MCP server and returns auth URL

---

#### `POST /api/connection-complete/{connectionId}`
Mark a connection as authenticated after OAuth completion.

**URL Parameters:**
- `connectionId`: The connection ID from `/api/connect`

**Request Body:**
```json
{
  "userIdentifier": "user@example.com"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Connection marked as authenticated"
}
```

---

#### `GET /api/mcp-url/{mcpServerId}`
Get the MCP URL for an authenticated server.

**URL Parameters:**
- `mcpServerId`: The MCP server ID from `/api/connect`

**Query Parameters:**
- `userId`: User identifier (email or anonymous ID)

**Response:**
```json
{
  "mcpUrl": "https://mcp.composio.dev/composio/server/5a48ef7b-6e4c-4c71-9935-0f02a1e27f8e/mcp?useComposioHelperActions=true"
}
```

---

### 👤 User Management

#### `GET /api/user/{userIdentifier}/connections`
Get all connections for a specific user.

**URL Parameters:**
- `userIdentifier`: Email or anonymous user ID

**Query Parameters:**
- `authenticated_only`: Boolean (default: false) - Only return authenticated connections

**Response:**
```json
{
  "userIdentifier": "user@example.com",
  "userType": "email",
  "connections": [
    {
      "id": 1,
      "toolkit": "github",
      "mcp_server_id": "abc123",
      "auth_completed": true,
      "mcp_url": "https://mcp.composio.dev/...",
      "created_at": "2025-08-24 22:15:16"
    }
  ],
  "stats": {
    "total_connections": 3,
    "authenticated_connections": 2,
    "toolkits": [
      {"toolkit": "github", "authenticated": true},
      {"toolkit": "slack", "authenticated": false}
    ]
  }
}
```

---

#### `GET /api/user/{userIdentifier}/mcp-configs`
Get MCP configurations ready for agent integration.

**URL Parameters:**
- `userIdentifier`: Email or anonymous user ID

**Response:**
```json
{
  "userIdentifier": "user@example.com",
  "mcpServers": [
    {
      "name": "github",
      "url": "https://mcp.composio.dev/composio/server/abc123/mcp?useComposioHelperActions=true",
      "transport": "sse"
    },
    {
      "name": "slack",
      "url": "https://mcp.composio.dev/composio/server/def456/mcp?useComposioHelperActions=true",
      "transport": "sse"
    }
  ],
  "totalConnections": 2
}
```

**Usage in AI Agent:**
```javascript
// Use these configs directly in your MCP client
const mcpClient = new MCPClient(mcpServers);
```

---

#### `POST /api/user/migrate`
Migrate anonymous user connections to email user.

**Request Body:**
```json
{
  "anonymousId": "anon_dcaf5a50208b",
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Migrated anon_dcaf5a50208b to user@example.com"
}
```

**Notes:**
- Handles conflicts if email user already has same toolkits
- Only migrates non-conflicting connections

---

### 📊 Analytics & Admin

#### `GET /api/database-dump`
Get a dump of all database connections (limited to 100).

**Response:**
```json
{
  "connections": [
    {
      "user": "user@example.com",
      "type": "email",
      "toolkit": "github",
      "server_id": "abc123...",
      "authenticated": true,
      "created": "2025-08-24 22:15:16"
    }
  ]
}
```

---

#### `GET /api/stats`
Get platform-wide statistics.

**Response:**
```json
{
  "total_users": 42,
  "email_users": 30,
  "anon_users": 12,
  "total_connections": 156,
  "authenticated_connections": 120,
  "popular_toolkits": [
    {"toolkit": "github", "count": 35},
    {"toolkit": "slack", "count": 28},
    {"toolkit": "linear", "count": 22}
  ]
}
```

---

## Error Responses

All endpoints may return these error codes:

### 400 Bad Request
```json
{
  "detail": "Invalid request parameters"
}
```

### 502 Bad Gateway
```json
{
  "detail": "Error communicating with Composio API"
}
```

### 500 Internal Server Error
```json
{
  "detail": "Internal server error"
}
```

---

## Rate Limiting

Currently no rate limiting. For production, consider:
- 100 requests/minute per IP
- 1000 requests/hour per user

---

## Webhooks (Future)

Planned webhook events:
- `connection.created`
- `connection.authenticated`
- `connection.failed`
- `user.migrated`

---

## Example Integration

### JavaScript/TypeScript
```javascript
class ComposioMCPClient {
  constructor(apiUrl = 'http://localhost:42069') {
    this.apiUrl = apiUrl;
  }

  async connectTool(userEmail, toolkit) {
    // 1. Create connection
    const connectRes = await fetch(`${this.apiUrl}/api/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userIdentifier: userEmail,
        toolkit: toolkit
      })
    });
    
    const connection = await connectRes.json();
    
    // 2. User completes OAuth
    window.open(connection.authUrl, '_blank');
    
    // 3. Wait and mark complete
    await new Promise(r => setTimeout(r, 5000));
    
    await fetch(`${this.apiUrl}/api/connection-complete/${connection.connectionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userIdentifier: userEmail
      })
    });
    
    // 4. Get MCP URL
    const mcpRes = await fetch(
      `${this.apiUrl}/api/mcp-url/${connection.mcpServerId}?userId=${userEmail}`
    );
    
    const { mcpUrl } = await mcpRes.json();
    return mcpUrl;
  }

  async getUserMCPServers(userEmail) {
    const res = await fetch(`${this.apiUrl}/api/user/${userEmail}/mcp-configs`);
    const data = await res.json();
    return data.mcpServers;
  }
}

// Usage
const client = new ComposioMCPClient();
const mcpUrl = await client.connectTool('user@example.com', 'github');
console.log('MCP URL:', mcpUrl);
```

### Python
```python
import httpx
import asyncio

class ComposioMCPClient:
    def __init__(self, api_url='http://localhost:42069'):
        self.api_url = api_url

    async def connect_tool(self, user_email, toolkit):
        async with httpx.AsyncClient() as client:
            # 1. Create connection
            connect_res = await client.post(
                f'{self.api_url}/api/connect',
                json={
                    'userIdentifier': user_email,
                    'toolkit': toolkit
                }
            )
            connection = connect_res.json()
            
            # 2. User completes OAuth (open in browser)
            print(f"Open this URL: {connection['authUrl']}")
            input("Press Enter after completing OAuth...")
            
            # 3. Mark complete
            await client.post(
                f"{self.api_url}/api/connection-complete/{connection['connectionId']}",
                json={'userIdentifier': user_email}
            )
            
            # 4. Get MCP URL
            mcp_res = await client.get(
                f"{self.api_url}/api/mcp-url/{connection['mcpServerId']}",
                params={'userId': user_email}
            )
            
            return mcp_res.json()['mcpUrl']

# Usage
async def main():
    client = ComposioMCPClient()
    mcp_url = await client.connect_tool('user@example.com', 'github')
    print(f'MCP URL: {mcp_url}')

asyncio.run(main())
```

---

## Testing with cURL

### Quick Test Flow
```bash
# 1. List tools
curl http://localhost:42069/api/toolkits

# 2. Create connection
curl -X POST http://localhost:42069/api/connect \
  -H "Content-Type: application/json" \
  -d '{"userIdentifier": "test@example.com", "toolkit": "github"}'

# 3. Complete OAuth (after doing it in browser)
curl -X POST http://localhost:42069/api/connection-complete/CONNECTION_ID \
  -H "Content-Type: application/json" \
  -d '{"userIdentifier": "test@example.com"}'

# 4. Get MCP URL
curl "http://localhost:42069/api/mcp-url/MCP_SERVER_ID?userId=test@example.com"

# 5. View all connections
curl http://localhost:42069/api/user/test@example.com/mcp-configs
```

---

## Notes

1. **User Types**: 
   - Email users: Persistent connections
   - Anonymous users: Temporary, auto-cleaned after 30 days

2. **MCP URL Format**: Always follows pattern:
   ```
   https://mcp.composio.dev/composio/server/{server_id}/mcp?useComposioHelperActions=true
   ```

3. **OAuth Flow**: Managed entirely by Composio - no tokens stored locally

4. **Isolation**: Each user-toolkit combination gets a unique MCP server