import os
import logging
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pydantic_settings import BaseSettings
import httpx

# --- Configuration ---
class Settings(BaseSettings):
    Composio_API_Key: str = None
    Composio_Project_name: str = None  # Add these to avoid validation errors
    Composio_Project_ID: str = None
    PORT: int = 42069
    COMPOSIO_API_BASE_URL: str = "https://backend.composio.dev/api/v3"

    class Config:
        env_file = ".env"

settings = Settings()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="ADK.Build Composio Service - Simple")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins like ["http://localhost:42068"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models ---
class Toolkit(BaseModel):
    id: str
    name: str
    icon: Optional[str] = None

class ConnectionRequest(BaseModel):
    userId: str
    toolkit: str  # single toolkit like "github"

class ConnectionResponse(BaseModel):
    mcpServerId: str
    authUrl: str

# --- Simple Composio Client ---
class SimpleComposioClient:
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url
        self.headers = {"x-api-key": self.api_key, "Content-Type": "application/json"}

    async def find_existing_server(self, user_id: str, toolkit: str) -> Optional[Dict]:
        """Check if a server already exists for this user/toolkit combo."""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}/mcp/servers",
                    headers=self.headers,
                    params={"limit": 100}
                )
                
                if response.status_code == 200:
                    data = response.json()
                    clean_user_id = user_id.replace("_", "-")
                    
                    for server in data.get("items", []):
                        # Check if this server matches our user and toolkit
                        if toolkit in server.get("toolkits", []) and \
                           (clean_user_id in server.get("name", "") or \
                            user_id in server.get("name", "")):
                            return server
        except Exception as e:
            logger.debug(f"Error checking existing servers: {e}")
        
        return None
    
    async def get_server_urls(self, server_id: str, user_id: str) -> Dict:
        """Get auth and MCP URLs for an existing server."""
        mcp_url = await self.get_mcp_url(server_id, user_id)
        return {
            "mcp_server_id": server_id,
            "auth_url": mcp_url  # Same URL works for both auth and MCP
        }
    
    async def list_toolkits(self) -> List[Dict]:
        """List all available toolkits."""
        async with httpx.AsyncClient() as client:
            # Try the toolkits endpoint first
            response = await client.get(
                f"{self.base_url}/toolkits",
                headers=self.headers,
                params={"limit": 250}
            )
            
            if response.status_code == 200:
                data = response.json()
                toolkits = []
                for item in data.get("items", []):
                    # Only include toolkits with managed auth available
                    if item.get("composio_managed_auth_schemes", []):
                        toolkits.append({
                            "id": item.get("slug", item.get("id")),
                            "name": item.get("name", item.get("slug", "").title()),
                            "icon": item.get("icon", "")
                        })
                return toolkits
            else:
                # Fallback to hardcoded popular ones we know work
                return [
                    {"id": "github", "name": "GitHub", "icon": ""},
                    {"id": "gmail", "name": "Gmail", "icon": ""},
                    {"id": "slack", "name": "Slack", "icon": ""},
                    {"id": "notion", "name": "Notion", "icon": ""},
                    {"id": "linear", "name": "Linear", "icon": ""},
                    {"id": "jira", "name": "Jira", "icon": ""},
                ]

    async def create_connection(self, user_id: str, toolkit: str) -> Dict:
        """
        Creates an MCP server and returns the auth URL.
        This uses Composio's managed auth - no auth config needed!
        """
        # First, try to find existing server for this user/toolkit combo
        existing_server = await self.find_existing_server(user_id, toolkit)
        if existing_server:
            # Use existing server instead of creating duplicate
            return await self.get_server_urls(existing_server["id"], user_id)
        
        # Step 1: Create a custom MCP server for this toolkit
        clean_user_id = user_id.replace("_", "-")
        # Ensure name is under 30 chars and unique (add timestamp)
        import time
        timestamp = str(int(time.time()))[-6:]  # Last 6 digits of timestamp
        server_name = f"{toolkit[:10]}-{clean_user_id[:10]}-{timestamp}"
        
        payload = {
            "name": server_name,
            "toolkits": [toolkit],
            "managed_auth_via_composio": True  # This is the key!
        }
        
        async with httpx.AsyncClient() as client:
            # Create the MCP server
            response = await client.post(
                f"{self.base_url}/mcp/servers/custom",
                headers=self.headers,
                json=payload
            )
            
            if response.status_code not in [200, 201]:
                logger.error(f"Failed to create MCP server: {response.text}")
                raise HTTPException(status_code=502, detail="Failed to create MCP server")
            
            server_data = response.json()
            mcp_server_id = server_data["id"]
            
            # Step 2: Generate the MCP URL which should include auth flow
            generate_payload = {
                "mcp_server_id": mcp_server_id,
                "user_ids": [user_id],
                "managed_auth_by_composio": True  # Let Composio handle auth
            }
            
            response = await client.post(
                f"{self.base_url}/mcp/servers/generate",
                headers=self.headers,
                json=generate_payload
            )
            
            if response.status_code not in [200, 201]:
                logger.error(f"Failed to generate URL: {response.text}")
                raise HTTPException(status_code=502, detail="Failed to generate auth URL")
            
            data = response.json()
            
            # The generated URL should work as both auth and final MCP URL
            # When user first visits, it prompts for OAuth
            # After auth, same URL works as MCP endpoint
            auth_url = data.get("mcp_url", "")
            
            # Check for user-specific URLs
            if data.get("user_ids_url"):
                for url in data["user_ids_url"]:
                    if "composio_helper_actions=true" in url or user_id in url:
                        auth_url = url
                        break
            
            return {
                "mcp_server_id": mcp_server_id,
                "auth_url": auth_url
            }

    async def get_mcp_url(self, mcp_server_id: str, user_id: str) -> str:
        """Get the MCP URL (same as auth URL after authentication)."""
        # Use the correct URL format that works in MCP clients
        # Pattern from Composio dashboard: .../server/{id}/mcp?useComposioHelperActions=true
        mcp_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp?useComposioHelperActions=true"
        return mcp_url

client = SimpleComposioClient(api_key=settings.Composio_API_Key, base_url=settings.COMPOSIO_API_BASE_URL)

# --- API Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "simple"}

@app.get("/api/toolkits")
async def list_toolkits():
    """List all available toolkits with Composio managed auth."""
    try:
        toolkits = await client.list_toolkits()
        return {"toolkits": toolkits}
    except Exception as e:
        logger.error(f"Error listing toolkits: {str(e)}")
        raise HTTPException(status_code=502, detail="Error fetching toolkits")

@app.post("/api/connect", response_model=ConnectionResponse)
async def create_connection(request: ConnectionRequest):
    """
    Create MCP server and get auth URL.
    The user should open this URL to authenticate.
    After auth, the same URL becomes the MCP endpoint.
    """
    try:
        result = await client.create_connection(request.userId, request.toolkit)
        return ConnectionResponse(
            mcpServerId=result["mcp_server_id"],
            authUrl=result["auth_url"]
        )
    except Exception as e:
        logger.error(f"Error creating connection: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Error creating connection: {str(e)}")

@app.get("/api/mcp-url/{mcpServerId}")
async def get_mcp_url(mcpServerId: str, userId: str = Query(...)):
    """
    Get the MCP URL for an authenticated server.
    This returns the same URL as the auth URL, but after authentication
    it will work as an MCP endpoint.
    """
    try:
        mcp_url = await client.get_mcp_url(mcpServerId, userId)
        return {"mcpUrl": mcp_url}
    except Exception as e:
        logger.error(f"Error getting MCP URL: {str(e)}")
        raise HTTPException(status_code=502, detail="Error getting MCP URL")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)