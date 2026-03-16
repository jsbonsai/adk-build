import os
import logging
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pydantic_settings import BaseSettings
import httpx
from enum import Enum

# --- Configuration ---
class Settings(BaseSettings):
    Composio_API_Key: str = None
    Composio_Project_name: str = None
    Composio_Project_ID: str = None
    PORT: int = 42069
    COMPOSIO_API_BASE_URL: str = "https://backend.composio.dev/api/v3"
    USE_MANAGED_AUTH: bool = True  # Use Composio's managed OAuth by default

    class Config:
        env_file = ".env"

settings = Settings()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="ADK.Build Composio Service V2")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, lock this down to your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models ---
class AuthType(str, Enum):
    MANAGED = "use_composio_managed_auth"
    CUSTOM = "use_custom_auth"

class Toolkit(BaseModel):
    id: str
    name: str
    icon: Optional[str] = None
    auth_schemes: Optional[List[str]] = None
    composio_managed_auth_available: bool = False

class ToolkitListResponse(BaseModel):
    toolkits: List[Toolkit]

class ConnectionInitRequest(BaseModel):
    userId: str
    toolkit: str  # toolkit slug like "github", "slack"

class ConnectionInitResponse(BaseModel):
    connectionId: str
    redirectUrl: str
    mcpServerId: Optional[str] = None

class ConnectionStatusResponse(BaseModel):
    connectionId: str
    status: str  # "pending", "connected", "error"
    connected: bool

class McpUrlResponse(BaseModel):
    mcpUrl: str

class AuthConfigResponse(BaseModel):
    authConfigId: str
    toolkit: str
    type: str

# --- API Client for Composio ---
class ComposioClient:
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url
        self.headers = {"x-api-key": self.api_key, "Content-Type": "application/json"}
        self.auth_config_cache = {}  # Cache auth configs by toolkit

    async def list_all_toolkits(self) -> List[Dict]:
        """Fetches all available toolkits from Composio."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/toolkits",
                headers=self.headers,
                params={"limit": 250}
            )
            if response.status_code == 404:
                # Fallback to MCP servers if toolkits endpoint not available
                return await self.get_toolkits_from_mcp_servers()
            response.raise_for_status()
            data = response.json()
            
            toolkits = []
            for item in data.get("items", []):
                toolkit = {
                    "id": item.get("slug", item.get("id")),
                    "name": item.get("name", item.get("slug", "").title()),
                    "icon": item.get("icon", ""),
                    "auth_schemes": item.get("auth_schemes", []),
                    "composio_managed_auth_available": bool(
                        item.get("composio_managed_auth_schemes", [])
                    )
                }
                toolkits.append(toolkit)
            return toolkits

    async def get_toolkits_from_mcp_servers(self) -> List[Dict]:
        """Fallback: Get toolkits from existing MCP servers."""
        all_toolkits = {}
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/mcp/servers",
                headers=self.headers,
                params={"limit": 100}
            )
            response.raise_for_status()
            data = response.json()
            for server in data.get("items", []):
                for i, toolkit_id in enumerate(server.get("toolkits", [])):
                    if toolkit_id not in all_toolkits:
                        all_toolkits[toolkit_id] = {
                            "id": toolkit_id,
                            "name": toolkit_id.replace("-", " ").title(),
                            "icon": list(server.get("toolkit_icons", {}).values())[i] 
                                    if server.get("toolkit_icons") else "",
                            "composio_managed_auth_available": True
                        }
            return list(all_toolkits.values())

    async def get_or_create_auth_config(self, toolkit: str) -> str:
        """Gets existing or creates new auth config for a toolkit."""
        # Check cache first
        if toolkit in self.auth_config_cache:
            return self.auth_config_cache[toolkit]
        
        # Try to list existing auth configs
        async with httpx.AsyncClient() as client:
            # First, check if we already have an auth config for this toolkit
            list_response = await client.get(
                f"{self.base_url}/auth-configs",
                headers=self.headers,
                params={"toolkit": toolkit}
            )
            
            if list_response.status_code == 200:
                configs = list_response.json().get("items", [])
                for config in configs:
                    if config.get("toolkit", {}).get("slug") == toolkit:
                        auth_config_id = config.get("id")
                        self.auth_config_cache[toolkit] = auth_config_id
                        return auth_config_id
            
            # Create new auth config with managed auth
            if settings.USE_MANAGED_AUTH:
                payload = {
                    "toolkit": {"slug": toolkit},
                    "auth_config": {
                        "type": AuthType.MANAGED,
                        "name": f"{toolkit.title()} Managed Auth"
                    }
                }
            else:
                # For custom auth, you'd need to provide credentials
                # This is a placeholder - implement based on your needs
                payload = {
                    "toolkit": {"slug": toolkit},
                    "auth_config": {
                        "type": AuthType.CUSTOM,
                        "auth_scheme": "OAUTH2",
                        "credentials": {},  # Add your OAuth credentials here
                        "name": f"{toolkit.title()} Custom Auth"
                    }
                }
            
            create_response = await client.post(
                f"{self.base_url}/auth-configs",
                headers=self.headers,
                json=payload
            )
            
            if create_response.status_code in [200, 201]:
                data = create_response.json()
                auth_config_id = data.get("id")
                self.auth_config_cache[toolkit] = auth_config_id
                return auth_config_id
            else:
                logger.error(f"Failed to create auth config: {create_response.text}")
                raise HTTPException(
                    status_code=502,
                    detail=f"Failed to create auth config for {toolkit}"
                )

    async def initiate_connection(self, user_id: str, toolkit: str) -> Dict:
        """Initiates OAuth connection for a user with a specific toolkit."""
        # Get or create auth config for this toolkit
        auth_config_id = await self.get_or_create_auth_config(toolkit)
        
        # Create MCP server for this user and toolkit
        mcp_server = await self.create_custom_mcp_server(user_id, [toolkit])
        
        # Initiate connected account (OAuth flow)
        payload = {
            "user_id": user_id,
            "auth_config_id": auth_config_id
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/connected-accounts",
                headers=self.headers,
                json=payload
            )
            
            if response.status_code in [200, 201]:
                data = response.json()
                return {
                    "connection_id": data.get("id"),
                    "redirect_url": data.get("redirect_url"),
                    "mcp_server_id": mcp_server.get("id")
                }
            else:
                logger.error(f"Failed to initiate connection: {response.text}")
                raise HTTPException(
                    status_code=502,
                    detail="Failed to initiate OAuth connection"
                )

    async def check_connection_status(self, connection_id: str) -> Dict:
        """Checks the status of a connected account."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/connected-accounts/{connection_id}",
                headers=self.headers
            )
            
            if response.status_code == 200:
                data = response.json()
                status = data.get("status", "pending")
                return {
                    "connection_id": connection_id,
                    "status": status,
                    "connected": status == "connected"
                }
            else:
                return {
                    "connection_id": connection_id,
                    "status": "pending",
                    "connected": False
                }

    async def create_custom_mcp_server(self, user_id: str, toolkits: List[str]) -> Dict:
        """Creates a custom MCP server for a specific user and set of tools."""
        clean_user_id = user_id.replace("_", "-")
        payload = {
            "name": f"ADK-{clean_user_id}-{'-'.join(toolkits)}",
            "toolkits": toolkits,
        }
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/mcp/servers/custom",
                headers=self.headers,
                json=payload
            )
            response.raise_for_status()
            return response.json()

    async def generate_mcp_url(self, mcp_server_id: str, user_id: str) -> str:
        """Generates the final MCP URL for a user."""
        payload = {
            "mcp_server_id": mcp_server_id,
            "user_ids": [user_id],
            "managed_auth_by_composio": True
        }
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/mcp/servers/generate",
                headers=self.headers,
                json=payload
            )
            response.raise_for_status()
            data = response.json()
            # Return URL with helper actions
            return next(
                (url for url in data.get("user_ids_url", []) 
                 if "include_composio_helper_actions=true" in url),
                data.get("mcp_url", "")
            )

client = ComposioClient(api_key=settings.Composio_API_Key, base_url=settings.COMPOSIO_API_BASE_URL)

# --- API Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "2.0"}

@app.get("/api/v2/toolkits", response_model=ToolkitListResponse)
async def list_all_available_toolkits():
    """Lists ALL available toolkits from Composio (250+)."""
    try:
        toolkits = await client.list_all_toolkits()
        return {"toolkits": toolkits}
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error fetching toolkits from Composio.")

@app.post("/api/v2/connect", response_model=ConnectionInitResponse)
async def initiate_oauth_connection(request: ConnectionInitRequest):
    """Initiates OAuth connection for a user with a specific toolkit."""
    try:
        result = await client.initiate_connection(request.userId, request.toolkit)
        return ConnectionInitResponse(
            connectionId=result["connection_id"],
            redirectUrl=result["redirect_url"],
            mcpServerId=result.get("mcp_server_id")
        )
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error initiating connection.")

@app.get("/api/v2/connection-status/{connectionId}", response_model=ConnectionStatusResponse)
async def check_connection_status(connectionId: str):
    """Checks if OAuth connection is complete."""
    try:
        status = await client.check_connection_status(connectionId)
        return ConnectionStatusResponse(**status)
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error checking connection status.")

@app.get("/api/v2/mcp-url/{mcpServerId}", response_model=McpUrlResponse)
async def get_mcp_url(mcpServerId: str, userId: str = Query(...)):
    """Gets the final MCP URL after successful authentication."""
    try:
        mcp_url = await client.generate_mcp_url(mcpServerId, userId)
        return McpUrlResponse(mcpUrl=mcp_url)
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error generating MCP URL.")

@app.get("/api/v2/auth-config/{toolkit}", response_model=AuthConfigResponse)
async def get_auth_config(toolkit: str):
    """Gets or creates auth config for a toolkit."""
    try:
        auth_config_id = await client.get_or_create_auth_config(toolkit)
        return AuthConfigResponse(
            authConfigId=auth_config_id,
            toolkit=toolkit,
            type="managed" if settings.USE_MANAGED_AUTH else "custom"
        )
    except Exception as e:
        logger.error(f"Error with auth config: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Error managing auth config for {toolkit}")

# --- Legacy V1 Endpoints (for backward compatibility) ---

@app.get("/api/v1/toolkits")
async def list_toolkits_v1():
    """Legacy endpoint - redirects to v2."""
    return await list_all_available_toolkits()

@app.post("/api/v1/connect")
async def create_connection_v1(request: ConnectionInitRequest):
    """Legacy endpoint - redirects to v2."""
    return await initiate_oauth_connection(request)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)