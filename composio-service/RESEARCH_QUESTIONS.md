# Composio MCP Integration - Research Questions

## Critical Questions for Research Agent

### 1. OAuth Flow Generation
**Question:** How do we generate the correct OAuth authentication URL for a user to connect their GitHub account to a Composio MCP server?

**Context:** After creating a custom MCP server via `/api/v3/mcp/servers/custom`, we need to get an OAuth URL for the user to authenticate with GitHub. Currently, we're calling `/api/v3/mcp/servers/generate` but this seems to return an MCP URL, not an OAuth URL.

**What we need:**
- The correct API endpoint to generate OAuth URLs
- Required parameters for OAuth URL generation
- How to associate the OAuth flow with our custom MCP server

### 2. Connection/Integration Flow
**Question:** What is the correct API flow for creating a user connection/integration with a specific app (e.g., GitHub)?

**Looking for:**
- Does Composio have a `/connections` or `/integrations` endpoint?
- How do we initiate an OAuth flow for a specific app?
- How do we tie a connection to a specific user and MCP server?

### 3. Authentication State Check
**Question:** How do we check if a user has completed OAuth authentication for a specific MCP server?

**Need to know:**
- Is there an endpoint to check connection status?
- How do we know when OAuth is complete?
- What endpoint gives us the final MCP URL after successful auth?

### 4. Complete Working Example
**Question:** Can you find a complete working example or documentation showing:
1. Creating an MCP server
2. Getting the OAuth URL for user authentication
3. Checking authentication status
4. Getting the final MCP server URL

### 5. API Endpoints Clarification
**Question:** What are the correct Composio API v3 endpoints for:
- Creating connections/integrations
- Generating OAuth URLs
- Checking connection status
- Getting authenticated MCP URLs

## Specific API Endpoints to Research

Please check if these endpoints exist and how to use them:
- `POST /api/v3/connections` or `/api/v3/integrations`
- `GET /api/v3/connections/{id}/auth-url`
- `GET /api/v3/connections/{id}/status`
- Any endpoint that generates OAuth URLs

## Example Responses We Need

### Step 1: OAuth/Redirect URL (for user authentication)
We need a redirect URL that takes users to authenticate, something like:
```
https://github.com/login/oauth/authorize?client_id=xxx&redirect_uri=https://app.composio.dev/callback&state=xxx
```
OR
```
https://app.composio.dev/oauth/authorize?app=github&server_id=xxx
```

### Step 2: Final MCP URL (after successful authentication)
After the user completes OAuth, we need to get the final working MCP URL:
```
https://mcp.composio.dev/composio/server/{id}/mcp?useComposioHelperActions=true
```

**Key Point:** We need BOTH URLs - first for authentication, then the MCP URL after auth is complete.

## Additional Context

The Composio dashboard flow is:
1. Add an app (e.g., GitHub)
2. Create a server for it
3. Authenticate (OAuth flow)
4. Get final MCP server URL

We need to replicate this programmatically via API.