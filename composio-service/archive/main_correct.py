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
    Composio_Project_name: str = None
    Composio_Project_ID: str = None
    PORT: int = 42069
    COMPOSIO_API_BASE_URL: str = "https://backend.composio.dev/api/v3"

    class Config:
        env_file = ".env"

settings = Settings()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="ADK.Build Composio Service - Correct OAuth Flow")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Models ---
class ConnectionRequest(BaseModel):
    userId: str
    toolkit: str

class ConnectionResponse(BaseModel):
    connectionId: str
    authUrl: str
    mcpServerId: Optional[str] = None

# --- Composio Client ---
class ComposioClient:
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url
        self.headers = {"x-api-key": self.api_key, "Content-Type": "application/json"}
        self.auth_config_cache = {}  # Cache auth configs by toolkit
        self.user_servers = {}  # Cache MCP servers by user-toolkit

    async def get_or_create_auth_config(self, toolkit: str) -> str:
        """Get or create a managed auth config for a toolkit."""
        if toolkit in self.auth_config_cache:
            return self.auth_config_cache[toolkit]
        
        async with httpx.AsyncClient() as client:
            # Check if auth config exists
            response = await client.get(
                f"{self.base_url}/auth_configs",
                headers=self.headers
            )
            
            if response.status_code == 200:
                for item in response.json().get("items", []):
                    if item.get("toolkit", {}).get("slug") == toolkit:
                        auth_config_id = item.get("auth_config", {}).get("id")
                        if auth_config_id:
                            self.auth_config_cache[toolkit] = auth_config_id
                            logger.info(f"Found existing auth config for {toolkit}: {auth_config_id}")
                            return auth_config_id
            
            # Create new managed auth config
            logger.info(f"Creating new managed auth config for {toolkit}")
            response = await client.post(
                f"{self.base_url}/auth_configs",
                headers=self.headers,
                json={
                    "toolkit": {"slug": toolkit},
                    "auth_config": {
                        "type": "use_composio_managed_auth",
                        "name": f"{toolkit.title()} Managed Auth"
                    }
                }
            )
            
            if response.status_code in [200, 201]:
                auth_config_id = response.json().get("auth_config", {}).get("id")
                self.auth_config_cache[toolkit] = auth_config_id
                logger.info(f"Created auth config for {toolkit}: {auth_config_id}")
                return auth_config_id
            else:
                logger.error(f"Failed to create auth config: {response.text}")
                raise HTTPException(502, "Failed to create auth configuration")

    async def create_connection(self, user_id: str, toolkit: str) -> Dict:
        """Create a connected account and get OAuth URL."""
        # Get or create auth config
        auth_config_id = await self.get_or_create_auth_config(toolkit)
        
        # Create connected account (initiates OAuth)
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/connected_accounts",
                headers=self.headers,
                json={
                    "auth_config": {"id": auth_config_id},
                    "connection": {"user_id": user_id}
                }
            )
            
            if response.status_code in [200, 201]:
                data = response.json()
                
                # Also create MCP server for later use
                mcp_server_id = await self.create_mcp_server(user_id, toolkit)
                
                return {
                    "connection_id": data.get("id"),
                    "auth_url": data.get("redirect_url") or data.get("redirect_uri"),
                    "mcp_server_id": mcp_server_id
                }
            else:
                logger.error(f"Failed to create connection: {response.text}")
                raise HTTPException(502, "Failed to initiate OAuth connection")

    async def create_mcp_server(self, user_id: str, toolkit: str) -> str:
        """Create or get MCP server for user-toolkit combo."""
        key = f"{user_id}-{toolkit}"
        if key in self.user_servers:
            return self.user_servers[key]
        
        # Check for existing server
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/mcp/servers",
                headers=self.headers,
                params={"limit": 100}
            )
            
            if response.status_code == 200:
                clean_user_id = user_id.replace("_", "-")
                for server in response.json().get("items", []):
                    if toolkit in server.get("toolkits", []) and \
                       clean_user_id in server.get("name", ""):
                        server_id = server.get("id")
                        self.user_servers[key] = server_id
                        return server_id
            
            # Create new server
            import time
            timestamp = str(int(time.time()))[-6:]
            server_name = f"{toolkit[:10]}-{user_id.replace('_', '-')[:10]}-{timestamp}"
            
            response = await client.post(
                f"{self.base_url}/mcp/servers/custom",
                headers=self.headers,
                json={
                    "name": server_name,
                    "toolkits": [toolkit],
                    "managed_auth_via_composio": True
                }
            )
            
            if response.status_code in [200, 201]:
                server_id = response.json().get("id")
                self.user_servers[key] = server_id
                return server_id
            else:
                logger.error(f"Failed to create MCP server: {response.text}")
                return None

    async def get_connection_status(self, connection_id: str) -> Dict:
        """Check if OAuth is complete."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/connected_accounts/{connection_id}",
                headers=self.headers
            )
            
            if response.status_code == 200:
                data = response.json()
                return {
                    "id": connection_id,
                    "status": data.get("status"),
                    "connected": data.get("status") == "CONNECTED"
                }
            else:
                return {"id": connection_id, "status": "UNKNOWN", "connected": False}

    async def get_mcp_url(self, mcp_server_id: str, user_id: str) -> str:
        """Generate MCP URL for authenticated server."""
        # Format the URL like Composio dashboard does
        # Pattern: https://mcp.composio.dev/composio/server/{id}/mcp?useComposioHelperActions=true
        mcp_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp?useComposioHelperActions=true"
        
        logger.info(f"Generated MCP URL: {mcp_url}")
        return mcp_url

    async def list_toolkits(self) -> List[Dict]:
        """List available toolkits with managed auth."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/toolkits",
                headers=self.headers,
                params={"limit": 250}
            )
            
            if response.status_code == 200:
                toolkits = []
                for item in response.json().get("items", []):
                    if item.get("composio_managed_auth_schemes", []):
                        toolkits.append({
                            "id": item.get("slug"),
                            "name": item.get("name", item.get("slug", "").title()),
                            "icon": item.get("icon", "")
                        })
                return toolkits
            else:
                # Fallback list
                return [
                    {"id": "github", "name": "GitHub", "icon": ""},
                    {"id": "gmail", "name": "Gmail", "icon": ""},
                    {"id": "slack", "name": "Slack", "icon": ""},
                ]

client = ComposioClient(api_key=settings.Composio_API_Key, base_url=settings.COMPOSIO_API_BASE_URL)

# --- API Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "correct-oauth"}

@app.get("/api/toolkits")
async def list_toolkits():
    """List all available toolkits with managed auth."""
    try:
        toolkits = await client.list_toolkits()
        return {"toolkits": toolkits}
    except Exception as e:
        logger.error(f"Error listing toolkits: {str(e)}")
        raise HTTPException(502, "Error fetching toolkits")

@app.post("/api/connect", response_model=ConnectionResponse)
async def create_connection(request: ConnectionRequest):
    """
    Initiate OAuth connection for a user.
    Returns a proper OAuth URL that can be opened in a browser.
    """
    try:
        result = await client.create_connection(request.userId, request.toolkit)
        return ConnectionResponse(
            connectionId=result["connection_id"],
            authUrl=result["auth_url"],
            mcpServerId=result.get("mcp_server_id")
        )
    except Exception as e:
        logger.error(f"Error creating connection: {str(e)}")
        raise HTTPException(502, f"Error creating connection: {str(e)}")

@app.get("/api/connection-status/{connectionId}")
async def check_connection_status(connectionId: str):
    """Check if OAuth is complete."""
    try:
        status = await client.get_connection_status(connectionId)
        return status
    except Exception as e:
        logger.error(f"Error checking status: {str(e)}")
        raise HTTPException(502, "Error checking connection status")

@app.get("/api/mcp-url/{mcpServerId}")
async def get_mcp_url(mcpServerId: str, userId: str = Query(...)):
    """
    Get the MCP URL after OAuth is complete.
    This URL is for MCP clients, not browsers.
    """
    try:
        mcp_url = await client.get_mcp_url(mcpServerId, userId)
        return {"mcpUrl": mcp_url}
    except Exception as e:
        logger.error(f"Error getting MCP URL: {str(e)}")
        raise HTTPException(502, "Error getting MCP URL")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)