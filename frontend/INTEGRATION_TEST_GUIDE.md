# Frontend-Backend Integration Test Guide

**Date**: January 15, 2025  
**Status**: Ready for integration testing with ngrok

## Prerequisites

1. Backend running on port 8080 (simple_gateway.py)
2. Frontend running on port 3000 (npm run dev)
3. ngrok installed and running

## Step 1: Configure Environment

Update your `.env.local` file:

```env
# Your ngrok URL (example)
AGENT_GENERATOR_URL=https://abc123.ngrok-free.app

# API Key (if using API Gateway in production)
# ADK_API_KEY=your-api-key

# Enable mock data for comparison
USE_MOCK_DATA=false
```

## Step 2: Start Services

### Terminal 1: Backend
```bash
cd generator
python simple_gateway.py
```

### Terminal 2: ngrok
```bash
ngrok http 8080
```
Copy the HTTPS URL and update `AGENT_GENERATOR_URL` in `.env.local`

### Terminal 3: Frontend
```bash
cd adk-build-frontend
npm run dev
```

## Step 3: Test Agent Creation

1. **Navigate to Agents Page**
   - Go to http://localhost:3000/dashboard/agents
   - Click "Create Agent"

2. **Fill Agent Details**
   ```
   Name: test-agent
   Description: My test agent
   Model: gemini-2.0-flash
   System Prompt: You are a helpful assistant
   ```

3. **Create Agent**
   - Click "Generate Agent"
   - Watch console for deployment_id

4. **Expected Response**
   ```json
   {
     "success": true,
     "agent": {
       "id": "test-agent",
       "name": "test-agent",
       "displayName": "test-agent",
       "status": "deploying",
       "deploymentId": "deploy-abc123..."
     },
     "deployment": {
       "id": "deploy-abc123...",
       "status": "pending",
       "message": "Deployment started..."
     }
   }
   ```

## Step 4: Monitor Deployment Status

The frontend will automatically poll for status every 5 seconds.

1. **Check Network Tab**
   - Look for requests to `/api/agents/[deploymentId]/deployment-status`
   - These should hit `/platform/deploy/{deployment_id}/status`

2. **Expected Status Progression**
   - `pending` → `deploying` → `completed`
   - Total time: 3-5 minutes

3. **Completion Response**
   ```json
   {
     "deploymentId": "deploy-abc123...",
     "status": "completed",
     "agentName": "test-agent",
     "engineId": "2532562306861105152",
     "agentUrl": "https://agents.adk.build/agents/test-agent"
   }
   ```

## Step 5: Test Agent Listing

1. **Refresh Agents Page**
   - Should show your deployed agent
   - Status should be "active"
   - Endpoint should be visible

2. **Expected Response from Backend**
   ```json
   {
     "agents": [
       {
         "id": "test-agent",
         "name": "test-agent",
         "displayName": "Test Agent",
         "description": "My test agent",
         "status": "active",
         "endpoint": "https://agents.adk.build/agents/test-agent",
         "model": "gemini-2.0-flash",
         "created": "2025-01-15T10:00:00Z",
         "lastDeployed": "2025-01-15T10:05:00Z"
       }
     ]
   }
   ```

## Step 6: Test Agent Query

1. **Click on Agent**
   - Navigate to agent detail or chat page
   - Send a test query

2. **Test Query**
   ```
   Message: "Hello, how are you?"
   ```

3. **Expected Response**
   ```json
   {
     "response": "I'm doing well, thank you! How can I help you today?",
     "metadata": {
       "agentId": "test-agent",
       "organizationId": "org_123",
       "queryLength": 19,
       "responseLength": 45
     }
   }
   ```

## Step 7: Test Name Collision

1. **Create Another Agent with Same Name**
   ```
   Name: test-agent
   Description: Another test agent
   ```

2. **Expected Behavior**
   - Backend returns `test-agent_abc123` (with random suffix)
   - Frontend shows agent with collision-handled name
   - Console logs name change

## Troubleshooting

### CORS Errors
- Check backend is running on port 8080
- Verify ngrok URL is correct in `.env.local`
- Check browser console for specific CORS headers

### 404 Errors
- Verify endpoints match backend routes:
  - `/platform/deploy` for creation
  - `/platform/deploy/{id}/status` for status
  - `/platform/agents?owner_id={id}` for listing
  - `/agents/{name}?owner_id={id}` for queries

### Authentication Errors
- Ensure you're logged in with Clerk
- Check organization is selected
- Verify `orgId` is being passed in requests

### Timeout Errors
- Agent deployment takes 3-5 minutes
- Frontend has 5-minute timeout configured
- Check backend logs for deployment progress

## Success Criteria

✅ Agent creation returns deployment_id  
✅ Status polling works with deployment_id  
✅ Agent list shows enhanced format  
✅ Agent queries work with new endpoint  
✅ Name collisions are handled gracefully  
✅ No CORS errors  
✅ All requests authenticated properly  

## Next Steps

Once all tests pass:

1. **Deploy Frontend to Vercel**
   ```bash
   vercel --prod
   ```

2. **Update Production Environment**
   - Set `AGENT_GENERATOR_URL=https://agents.adk.build`
   - Add production `ADK_API_KEY`
   - Configure custom domain

3. **Test Production Flow**
   - Same tests but with production URLs
   - Verify multi-tenant isolation
   - Check performance and timeouts