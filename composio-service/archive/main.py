import os
import logging
from typing import List, Dict
from fastapi import FastAPI, HTTPException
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

app = FastAPI(title="ADK.Build Composio Service")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, lock this down to your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models ---
class Toolkit(BaseModel):
    id: str
    name: str
    icon: str

class ToolkitListResponse(BaseModel):
    toolkits: List[Toolkit]

class ConnectionRequest(BaseModel):
    userId: str
    toolkits: List[str]

class ConnectionResponse(BaseModel):
    mcpServerId: str
    authUrl: str

class McpUrlResponse(BaseModel):
    mcpUrl: str

class PendingResponse(BaseModel):
    status: str

# --- API Client for Composio ---
class ComposioClient:
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url
        self.headers = {"x-api-key": self.api_key, "Content-Type": "application/json"}

    async def get_available_toolkits(self) -> List[Dict]:
        """Fetches all unique toolkits from all available MCP servers."""
        all_toolkits = {}
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{self.base_url}/mcp/servers", headers=self.headers, params={"limit": 100})
            response.raise_for_status()
            data = response.json()
            for server in data.get("items", []):
                for i, toolkit_id in enumerate(server.get("toolkits", [])):
                    if toolkit_id not in all_toolkits:
                        all_toolkits[toolkit_id] = {
                            "id": toolkit_id,
                            "name": toolkit_id.replace("-", " ").title(),
                            "icon": list(server.get("toolkit_icons", {}).values())[i] if server.get("toolkit_icons") else ""
                        }
            return list(all_toolkits.values())

    async def create_custom_mcp_server(self, user_id: str, toolkits: List[str]) -> Dict:
        """Creates a custom MCP server for a specific user and set of tools."""
        # Clean user_id to comply with Composio naming rules (letters, numbers, spaces, hyphens only)
        clean_user_id = user_id.replace("_", "-")
        payload = {
            "name": f"ADK-Build-{clean_user_id}-{'-'.join(toolkits)}",
            "toolkits": toolkits,
        }
        async with httpx.AsyncClient() as client:
            response = await client.post(f"{self.base_url}/mcp/servers/custom", headers=self.headers, json=payload)
            response.raise_for_status()
            return response.json()

    async def generate_user_specific_mcp_url(self, mcp_server_id: str, user_id: str) -> str:
        """Generates the final, usable MCP URL for a user."""
        payload = {
            "mcp_server_id": mcp_server_id,
            "user_ids": [user_id],
            "managed_auth_by_composio": True # Critical for the auth helper flow
        }
        async with httpx.AsyncClient() as client:
            response = await client.post(f"{self.base_url}/mcp/servers/generate", headers=self.headers, json=payload)
            response.raise_for_status()
            data = response.json()
            # We want the URL that includes the auth helper actions
            return next((url for url in data.get("user_ids_url", []) if "include_composio_helper_actions=true" in url), data["mcp_url"])


client = ComposioClient(api_key=settings.Composio_API_Key, base_url=settings.COMPOSIO_API_BASE_URL)

# --- API Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.get("/api/v1/toolkits", response_model=ToolkitListResponse)
async def list_toolkits():
    try:
        toolkits = await client.get_available_toolkits()
        return {"toolkits": toolkits}
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error fetching toolkits from Composio.")

@app.post("/api/v1/connect", response_model=ConnectionResponse)
async def create_connection(request: ConnectionRequest):
    try:
        server_data = await client.create_custom_mcp_server(request.userId, request.toolkits)
        mcp_server_id = server_data["id"]
        
        # The 'generate' endpoint gives us the URL with the necessary helper actions for auth
        final_mcp_url = await client.generate_user_specific_mcp_url(mcp_server_id, request.userId)

        return ConnectionResponse(mcpServerId=mcp_server_id, authUrl=final_mcp_url)
    except httpx.HTTPStatusError as e:
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error creating connection with Composio.")

@app.get("/api/v1/mcp-url/{mcpServerId}", response_model=McpUrlResponse, status_code=200, responses={202: {"model": PendingResponse}})
async def get_final_mcp_url(mcpServerId: str, userId: str):
    # This endpoint is for the frontend to confirm the connection is ready after the user returns from the OAuth flow.
    # In a real scenario, we might check the connection status. For the POC, we assume success and generate the URL.
    try:
        final_mcp_url = await client.generate_user_specific_mcp_url(mcpServerId, userId)
        return McpUrlResponse(mcpUrl=final_mcp_url)
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
             return PendingResponse(status="pending_authentication")
        logger.error(f"Composio API error: {e.response.text}")
        raise HTTPException(status_code=502, detail="Error generating final MCP URL.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)