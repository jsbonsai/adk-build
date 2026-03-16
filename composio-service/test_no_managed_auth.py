import httpx
import asyncio
import os
from dotenv import load_dotenv

load_dotenv()

async def create_mcp_server_no_managed_auth():
    api_key = os.getenv("Composio_API_Key")
    headers = {"x-api-key": api_key, "Content-Type": "application/json"}
    
    async with httpx.AsyncClient() as client:
        # Create WITHOUT managed_auth_via_composio
        response = await client.post(
            "https://backend.composio.dev/api/v3/mcp/servers/custom",
            headers=headers,
            json={
                "name": f"test-no-managed-auth",
                "toolkits": ["linear"],
                "managed_auth_via_composio": False  # KEY DIFFERENCE!
            }
        )
        
        if response.status_code in [200, 201]:
            server_id = response.json().get("id")
            print(f"Created MCP server WITHOUT managed auth: {server_id}")
            print(f"MCP URL: https://mcp.composio.dev/composio/server/{server_id}/mcp")
            return server_id
        else:
            print(f"Failed: {response.text}")

asyncio.run(create_mcp_server_no_managed_auth())
