# Generator Service API Schema

## Current Implementation (Simplified API)

### Endpoint: `POST /api/v1/agents/generate`

**What the Backend Expects:**
```json
{
  "owner_id": "clerk_user_id",     // From Clerk auth
  "agent_name": "my-weather-bot",  // Lowercase, hyphens allowed
  "system_prompt": "You are a helpful weather assistant that provides accurate weather information."
}
```

**What the Backend Returns:**
```json
{
  "deployment_id": "dep_abc123def456",
  "status": "CREATED",
  "message": "Agent package created successfully",
  "owner_id": "clerk_user_id",
  "agent_name": "my-weather-bot",
  "system_prompt": "...",
  "created_at": "2025-08-24T02:00:00Z"
}
```

## What's Currently Missing/Hardcoded:

### 1. **Model Selection** (Currently hardcoded to `gemini-1.5-flash`)
```python
# Future schema should include:
{
  "model": "gemini-1.5-pro" | "gemini-1.5-flash" | "gemini-1.0-pro"
}
```

### 2. **Tool Integration** (Currently empty array)
```python
# Future schema should include:
{
  "tools": [
    "web_search",
    "calculator",
    "code_interpreter",
    "mcp_github",
    "mcp_slack"
  ]
}
```

### 3. **Advanced Configuration** (Not implemented)
```python
# Future schema should include:
{
  "config": {
    "temperature": 0.7,
    "max_tokens": 2048,
    "top_p": 0.9,
    "top_k": 40
  }
}
```

### 4. **Source Code Import** (Currently template only)
```python
# Future schema should include:
{
  "source_type": "template" | "github" | "upload",
  "source_url": "https://github.com/user/repo",
  "source_branch": "main"
}
```

## Frontend UI Mapping

### Current UI Fields → Backend Mapping:
1. **Agent Name** → `agent_name` ✅
2. **System Prompt** → `system_prompt` ✅
3. **Owner** → `owner_id` (from Clerk) ✅

### UI Fields That Need Backend Support:
1. **Model Selection Dropdown** → Needs `model` field
2. **Tools/Capabilities Checkboxes** → Needs `tools` array
3. **Temperature Slider** → Needs `config.temperature`
4. **GitHub Import** → Needs `source_type` and `source_url`

## Next Steps for Generator Integration:

### Phase 1: Basic Generation (Working Now!)
```typescript
// Frontend can already do this:
const response = await fetch('/api/v1/agents/generate', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${clerkToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    owner_id: user.id,
    agent_name: formData.name,
    system_prompt: formData.prompt
  })
});
```

### Phase 2: Add Model Selection (Quick Win - 1 hour)
Backend needs to:
1. Accept `model` parameter
2. Pass it through to agent creation
3. Validate against allowed models

### Phase 3: Add Tool Integration (Important - 2-4 hours)
Backend needs to:
1. Accept `tools` array
2. Map tool names to MCP integrations
3. Inject tool configurations into agent code
4. Add tool dependencies to requirements

### Phase 4: Advanced Config (Nice to have - 2 hours)
Backend needs to:
1. Accept config object
2. Validate parameters
3. Apply to agent initialization

## Testing the Current Implementation:

```bash
# Get a Clerk token from the browser console:
# await window.Clerk.session.getToken()

TOKEN="your_clerk_token_here"

# Test generation
curl -X POST https://generator-service-40102739311.us-central1.run.app/api/v1/agents/generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "owner_id": "user_123",
    "agent_name": "test-bot",
    "system_prompt": "You are a helpful assistant"
  }'
```

## Generator UI Compatibility Check:

✅ **Working Now:**
- Basic agent creation with name and prompt
- Clerk authentication flow
- Deployment ID tracking

🔧 **Needs Backend Work:**
- Model selection (1 hour)
- Tool/capability selection (2-4 hours)
- GitHub import (4 hours)
- Advanced configuration (2 hours)

🎯 **Recommended Priority:**
1. **Model selection** - Quick win, high impact
2. **Basic tools** - At least web_search and calculator
3. **Temperature control** - Simple but useful
4. **GitHub import** - Can wait for v2