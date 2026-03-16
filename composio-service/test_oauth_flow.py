#!/usr/bin/env python3
"""
Test script to verify OAuth flow for Linear and Google Calendar
"""
import asyncio
import httpx
import json
from typing import Dict, Optional

API_BASE = "http://localhost:42069"

async def test_toolkit_connection(toolkit: str, user_email: Optional[str] = None):
    """Test connection flow for a specific toolkit"""
    print(f"\n{'='*50}")
    print(f"Testing {toolkit} connection...")
    print(f"User: {user_email if user_email else 'Anonymous'}")
    print('='*50)
    
    async with httpx.AsyncClient() as client:
        # Step 1: Initiate connection
        print(f"\n1. Initiating connection...")
        response = await client.post(
            f"{API_BASE}/api/connect",
            json={
                "userIdentifier": user_email,
                "toolkit": toolkit
            }
        )
        
        if response.status_code != 200:
            print(f"   ❌ Failed to initiate: {response.text}")
            return False
            
        data = response.json()
        connection_id = data.get("connectionId")
        auth_url = data.get("authUrl")
        mcp_server_id = data.get("mcpServerId")
        user_identifier = data.get("userIdentifier")
        
        print(f"   ✅ Connection created")
        print(f"   - Connection ID: {connection_id}")
        print(f"   - MCP Server ID: {mcp_server_id}")
        print(f"   - User: {user_identifier}")
        
        if auth_url:
            print(f"\n2. OAuth Required")
            print(f"   Auth URL: {auth_url}")
            print(f"\n   ⚠️  Please complete OAuth in browser, then press Enter...")
            input()
            
            # Mark as complete
            print(f"\n3. Marking connection as complete...")
            response = await client.post(
                f"{API_BASE}/api/connection-complete/{connection_id}",
                json={"userIdentifier": user_identifier}
            )
            
            if response.status_code == 200:
                result = response.json()
                if result.get("status") == "success":
                    print(f"   ✅ Connection authenticated")
                else:
                    print(f"   ⏳ OAuth pending: {result.get('message')}")
            else:
                print(f"   ❌ Failed to mark complete: {response.text}")
        else:
            print(f"\n2. Already authenticated - no OAuth needed")
        
        # Step 4: Get MCP URL
        print(f"\n4. Getting MCP URL...")
        response = await client.get(
            f"{API_BASE}/api/mcp-url/{mcp_server_id}",
            params={"userId": user_identifier}
        )
        
        if response.status_code == 200:
            mcp_url = response.json().get("mcpUrl")
            print(f"   ✅ MCP URL: {mcp_url}")
            return True
        else:
            print(f"   ❌ Failed to get MCP URL: {response.text}")
            return False

async def test_user_connections(user_email: str):
    """Test getting all connections for a user"""
    print(f"\n{'='*50}")
    print(f"Getting connections for {user_email}")
    print('='*50)
    
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{API_BASE}/api/user/{user_email}/mcp-configs"
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"\nFound {data['totalConnections']} authenticated connections:")
            for server in data['mcpServers']:
                print(f"  - {server['name']}: {server['url']}")
        else:
            print(f"Failed to get connections: {response.text}")

async def main():
    """Run tests"""
    print("Composio OAuth Flow Test")
    print("========================")
    
    # Test toolkits that were reported as failing
    test_email = "test@example.com"
    
    # Test Linear
    success = await test_toolkit_connection("linear", test_email)
    if success:
        print("\n✅ Linear connection test passed")
    else:
        print("\n❌ Linear connection test failed")
    
    # Test Google Calendar
    success = await test_toolkit_connection("googlecalendar", test_email)
    if success:
        print("\n✅ Google Calendar connection test passed")
    else:
        print("\n❌ Google Calendar connection test failed")
    
    # Show all connections
    await test_user_connections(test_email)

if __name__ == "__main__":
    asyncio.run(main())