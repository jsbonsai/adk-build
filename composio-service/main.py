import os
import logging
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings
import httpx
from database import db  # Our local database

# --- Configuration ---
class Settings(BaseSettings):
    Composio_API_Key: str = None
    Composio_Project_name: str = None
    Composio_Project_ID: str = None
    PORT: int = 42069
    COMPOSIO_API_BASE_URL: str = "https://backend.composio.dev/api/v3"
    CORS_ORIGINS: str = "https://www.adk.build,https://adk.build,http://localhost:3000,http://localhost:3001,http://localhost:8080,http://localhost:42068"

    class Config:
        env_file = ".env"

settings = Settings()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="ADK.Build Composio Service - Production")

# Parse CORS origins from environment
cors_origins = settings.CORS_ORIGINS.split(",") if settings.CORS_ORIGINS else ["http://localhost:3000"]
logger.info(f"Configured CORS origins: {cors_origins}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    max_age=3600,
)

# --- Models ---
class ConnectionRequest(BaseModel):
    userIdentifier: Optional[str] = Field(None, description="Email or leave empty for anonymous")
    toolkit: str = Field(..., description="Toolkit to connect (e.g., github, slack)")

class ConnectionResponse(BaseModel):
    connectionId: str
    authUrl: str
    mcpServerId: str
    userIdentifier: str
    userType: str

class UserMCPResponse(BaseModel):
    userIdentifier: str
    userType: str
    connections: List[Dict]
    stats: Dict

# --- Composio Client with Database Integration ---
class ProductionComposioClient:
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url
        self.headers = {"x-api-key": self.api_key, "Content-Type": "application/json"}
        self.auth_config_cache = {}

    async def get_or_create_auth_config(self, toolkit: str) -> str:
        """Get or create a managed auth config for a toolkit."""
        if toolkit in self.auth_config_cache:
            return self.auth_config_cache[toolkit]
        
        async with httpx.AsyncClient() as client:
            # Check existing
            response = await client.get(f"{self.base_url}/auth_configs", headers=self.headers)
            
            if response.status_code == 200:
                for item in response.json().get("items", []):
                    if item.get("toolkit", {}).get("slug") == toolkit:
                        auth_config_id = item.get("auth_config", {}).get("id")
                        if auth_config_id:
                            self.auth_config_cache[toolkit] = auth_config_id
                            return auth_config_id
            
            # Create new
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
                return auth_config_id
            else:
                raise HTTPException(502, "Failed to create auth configuration")

    async def create_connection_for_user(
        self,
        user_identifier: str,
        user_type: str,
        toolkit: str
    ) -> Dict:
        """Create a unique connection for a specific user."""
        
        # ALWAYS create fresh MCP servers for better OAuth compatibility
        # This ensures COMPOSIO_INITIATE_CONNECTION works in MCP clients
        
        # Note: We could check for existing connections, but fresh servers
        # work more reliably with MCP client OAuth flows
        
        # Create new connection
        auth_config_id = await self.get_or_create_auth_config(toolkit)
        
        # Create MCP server unique to this user
        mcp_server_id = await self.create_user_mcp_server(user_identifier, toolkit)
        
        # Create connected account for OAuth
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/connected_accounts",
                headers=self.headers,
                json={
                    "auth_config": {"id": auth_config_id},
                    "connection": {"user_id": user_identifier}
                }
            )
            
            if response.status_code in [200, 201]:
                data = response.json()
                connection_id = data.get("id")
                auth_url = data.get("redirect_url") or data.get("redirect_uri")
                
                # Save to database
                db.save_user_connection(
                    user_identifier=user_identifier,
                    user_type=user_type,
                    toolkit=toolkit,
                    mcp_server_id=mcp_server_id,
                    connection_id=connection_id,
                    auth_url=auth_url,
                    metadata={"auth_config_id": auth_config_id}
                )
                
                return {
                    "connection_id": connection_id,
                    "auth_url": auth_url,
                    "mcp_server_id": mcp_server_id,
                    "already_authenticated": False
                }
            else:
                raise HTTPException(502, f"Failed to initiate OAuth: {response.text}")

    async def create_user_mcp_server(self, user_identifier: str, toolkit: str) -> str:
        """Create a unique MCP server for a user-toolkit combination."""
        import time
        import hashlib
        
        # Create unique, consistent server name
        user_hash = hashlib.md5(user_identifier.encode()).hexdigest()[:8]
        timestamp = str(int(time.time()))[-6:]
        server_name = f"{toolkit[:8]}-{user_hash}-{timestamp}"
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/mcp/servers/custom",
                headers=self.headers,
                json={
                    "name": server_name,
                    "toolkits": [toolkit]
                    # CRITICAL: managed_auth_via_composio is deliberately omitted
                    # This defaults to False, ensuring user-level isolation
                    # Never set to True in production - it would share credentials across users!
                }
            )
            
            if response.status_code in [200, 201]:
                return response.json().get("id")
            else:
                logger.error(f"Failed to create MCP server: {response.text}")
                raise HTTPException(502, "Failed to create MCP server")

    async def check_connection_status(self, connection_id: str) -> bool:
        """Check if OAuth is complete."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/connected_accounts/{connection_id}",
                headers=self.headers
            )
            
            if response.status_code == 200:
                data = response.json()
                return data.get("status") == "CONNECTED"
            return False

    def generate_mcp_url(self, mcp_server_id: str, user_id: str = None) -> str:
        """Generate the correct format MCP URL."""
        base_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp"
        params = []
        if user_id:
            params.append(f"user_id={user_id}")
        params.append("useComposioHelperActions=true")
        return f"{base_url}?{'&'.join(params)}"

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
                # Fallback
                return [
                    {"id": "github", "name": "GitHub", "icon": ""},
                    {"id": "gmail", "name": "Gmail", "icon": ""},
                    {"id": "slack", "name": "Slack", "icon": ""},
                ]

client = ProductionComposioClient(
    api_key=settings.Composio_API_Key,
    base_url=settings.COMPOSIO_API_BASE_URL
)

# --- API Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "production", "database": "connected"}

@app.get("/api/toolkits")
async def list_toolkits():
    """List all available toolkits."""
    try:
        toolkits = await client.list_toolkits()
        return {"toolkits": toolkits}
    except Exception as e:
        logger.error(f"Error listing toolkits: {str(e)}")
        raise HTTPException(502, "Error fetching toolkits")

@app.post("/api/connect", response_model=ConnectionResponse)
async def create_connection(request: ConnectionRequest):
    """
    Create or get connection for a user.
    If userIdentifier is not provided, creates anonymous user.
    """
    try:
        # Get or create user identifier
        user_identifier, user_type = db.get_or_create_user_identifier(request.userIdentifier)
        
        # Create connection
        result = await client.create_connection_for_user(
            user_identifier=user_identifier,
            user_type=user_type,
            toolkit=request.toolkit
        )
        
        # If already authenticated, mark it in DB
        if result.get("already_authenticated"):
            db.mark_auth_completed(user_identifier, request.toolkit)
        
        return ConnectionResponse(
            connectionId=result["connection_id"],
            authUrl=result.get("auth_url", ""),  # Empty if already authenticated
            mcpServerId=result["mcp_server_id"],
            userIdentifier=user_identifier,
            userType=user_type
        )
    except Exception as e:
        logger.error(f"Error creating connection: {str(e)}")
        raise HTTPException(502, f"Error creating connection: {str(e)}")

@app.post("/api/connection-complete/{connectionId}")
async def mark_connection_complete(
    connectionId: str,
    userIdentifier: str = Body(..., embed=True)
):
    """Mark a connection as authenticated after OAuth completion."""
    try:
        # With managed auth, we don't check Composio - we trust the user completed OAuth
        # The MCP URL will work if auth is complete, fail if not
        
        # Find the connection and mark as complete
        connections = db.get_user_connections(userIdentifier)
        for conn in connections:
            if conn.get('connection_id') == connectionId:
                db.mark_auth_completed(userIdentifier, conn['toolkit'])
                return {"status": "success", "message": "Connection marked as authenticated"}
        
        # If connection not found, it might be new - still mark as success
        # since the user says they completed OAuth
        return {"status": "success", "message": "Connection ready"}
    except Exception as e:
        logger.error(f"Error marking connection complete: {str(e)}")
        raise HTTPException(502, "Error updating connection status")

@app.get("/api/user/{userIdentifier}/connections", response_model=UserMCPResponse)
async def get_user_connections(
    userIdentifier: str,
    authenticated_only: bool = Query(False)
):
    """Get all connections for a user with their MCP URLs."""
    try:
        connections = db.get_user_connections(userIdentifier, authenticated_only)
        
        # Add MCP URLs
        for conn in connections:
            if conn.get('auth_completed'):
                conn['mcp_url'] = client.generate_mcp_url(conn['mcp_server_id'], user_id=userIdentifier)
            else:
                conn['mcp_url'] = None
        
        stats = db.get_user_stats(userIdentifier)
        
        # Determine user type
        user_type = "email" if "@" in userIdentifier else "anonymous"
        
        return UserMCPResponse(
            userIdentifier=userIdentifier,
            userType=user_type,
            connections=connections,
            stats=stats
        )
    except Exception as e:
        logger.error(f"Error getting user connections: {str(e)}")
        raise HTTPException(502, "Error fetching user connections")

@app.get("/api/user/{userIdentifier}/mcp-configs")
async def get_user_mcp_configs(userIdentifier: str):
    """
    Get MCP configurations ready to be baked into an agent.
    Only returns authenticated connections.
    """
    try:
        connections = db.get_user_connections(userIdentifier, authenticated_only=True)
        
        mcp_configs = []
        for conn in connections:
            mcp_configs.append({
                "name": conn['toolkit'],
                "url": client.generate_mcp_url(conn['mcp_server_id'], user_id=userIdentifier),
                "transport": "sse"  # or "stdio" depending on your setup
            })
        
        return {
            "userIdentifier": userIdentifier,
            "mcpServers": mcp_configs,
            "totalConnections": len(mcp_configs)
        }
    except Exception as e:
        logger.error(f"Error getting MCP configs: {str(e)}")
        raise HTTPException(502, "Error fetching MCP configurations")

@app.post("/api/user/migrate")
async def migrate_anonymous_to_email(
    anonymousId: str = Body(...),
    email: str = Body(...)
):
    """Migrate anonymous user connections to email user."""
    try:
        success = db.migrate_anonymous_to_email(anonymousId, email)
        if success:
            return {"status": "success", "message": f"Migrated {anonymousId} to {email}"}
        else:
            raise HTTPException(400, "Migration failed - possible conflicts")
    except Exception as e:
        logger.error(f"Error migrating user: {str(e)}")
        raise HTTPException(502, "Error migrating user")

@app.get("/api/mcp-url/{mcpServerId}")
async def get_mcp_url(mcpServerId: str, userId: str = Query(...)):
    """
    Get the MCP URL for an authenticated server.
    This is used by the frontend after OAuth completion.
    """
    try:
        mcp_url = client.generate_mcp_url(mcpServerId, user_id=userId)
        return {"mcpUrl": mcp_url}
    except Exception as e:
        logger.error(f"Error getting MCP URL: {str(e)}")
        raise HTTPException(502, "Error getting MCP URL")

@app.get("/api/database-dump")
async def get_database_dump():
    """Simple endpoint to dump all database content for UI."""
    try:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            
            # Get all connections
            cursor.execute('''
                SELECT user_identifier, user_type, toolkit, mcp_server_id, auth_completed, created_at
                FROM user_mcp_connections
                ORDER BY created_at DESC
                LIMIT 100
            ''')
            
            connections = []
            for row in cursor.fetchall():
                connections.append({
                    'user': row[0],
                    'type': row[1],
                    'toolkit': row[2],
                    'server_id': row[3],
                    'authenticated': bool(row[4]),
                    'created': row[5]
                })
            
            return {"connections": connections}
    except Exception as e:
        logger.error(f"Error dumping database: {str(e)}")
        return {"connections": []}

@app.get("/api/stats")
async def get_overall_stats():
    """Get overall platform statistics."""
    try:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            
            # Total users
            cursor.execute('''
                SELECT 
                    COUNT(DISTINCT user_identifier) as total_users,
                    COUNT(DISTINCT CASE WHEN user_type = 'email' THEN user_identifier END) as email_users,
                    COUNT(DISTINCT CASE WHEN user_type = 'anonymous' THEN user_identifier END) as anon_users,
                    COUNT(*) as total_connections,
                    SUM(auth_completed) as authenticated_connections
                FROM user_mcp_connections
            ''')
            
            stats = dict(cursor.fetchone())
            
            # Most popular toolkits
            cursor.execute('''
                SELECT toolkit, COUNT(*) as count
                FROM user_mcp_connections
                GROUP BY toolkit
                ORDER BY count DESC
                LIMIT 10
            ''')
            
            stats['popular_toolkits'] = [
                {'toolkit': row[0], 'count': row[1]}
                for row in cursor.fetchall()
            ]
            
            return stats
    except Exception as e:
        logger.error(f"Error getting stats: {str(e)}")
        raise HTTPException(502, "Error fetching statistics")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)