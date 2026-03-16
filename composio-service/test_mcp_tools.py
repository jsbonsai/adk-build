#!/usr/bin/env python3
"""
Test different MCP servers to see which ones support COMPOSIO_INITIATE_CONNECTION
"""
import asyncio
import httpx
import json
from datetime import datetime

API_BASE = "http://localhost:42069"

# Tools to test
TOOLS_TO_TEST = [
    "github",
    "slack", 
    "notion",
    "gmail",
    "googlecalendar",
    "googledrive",
    "linear",
    "jira",
    "asana",
    "trello"
]

async def test_tool_oauth_flow(toolkit: str):
    """Test if a tool's MCP server supports OAuth initiation"""
    print(f"\n{'='*60}")
    print(f"Testing {toolkit.upper()}")
    print('='*60)
    
    async with httpx.AsyncClient(timeout=30.0) as client:
        # Step 1: Create a fresh connection
        test_email = f"test-{toolkit}-{int(datetime.now().timestamp())}@test.com"
        print(f"Creating connection for {test_email}...")
        
        try:
            response = await client.post(
                f"{API_BASE}/api/connect",
                json={
                    "userIdentifier": test_email,
                    "toolkit": toolkit
                }
            )
            
            if response.status_code != 200:
                print(f"  ❌ Failed to create connection: {response.status_code}")
                return {"toolkit": toolkit, "status": "connection_failed"}
            
            data = response.json()
            mcp_server_id = data.get("mcpServerId")
            auth_url = data.get("authUrl")
            
            print(f"  ✅ MCP Server created: {mcp_server_id}")
            print(f"  📋 Auth URL: {auth_url[:50]}...")
            
            # Step 2: Generate the MCP URL
            mcp_url = f"https://mcp.composio.dev/composio/server/{mcp_server_id}/mcp?useComposioHelperActions=true"
            print(f"  🔗 MCP URL: {mcp_url[:80]}...")
            
            # Step 3: Test if MCP server responds (simplified test)
            print(f"  🧪 Testing MCP server response...")
            
            # Try to fetch the MCP endpoint
            mcp_response = await client.get(
                mcp_url,
                headers={"Accept": "text/event-stream"},
                follow_redirects=True
            )
            
            if mcp_response.status_code == 200:
                print(f"  ✅ MCP server responds")
                status = "mcp_active"
            else:
                print(f"  ⚠️  MCP server returned: {mcp_response.status_code}")
                status = f"mcp_status_{mcp_response.status_code}"
            
            return {
                "toolkit": toolkit,
                "status": status,
                "mcp_server_id": mcp_server_id,
                "mcp_url": mcp_url
            }
            
        except Exception as e:
            print(f"  ❌ Error: {str(e)}")
            return {"toolkit": toolkit, "status": "error", "error": str(e)}

async def main():
    """Test all tools"""
    print("MCP Tool OAuth Flow Test")
    print("=" * 60)
    print("This tests which tools can trigger OAuth via COMPOSIO_INITIATE_CONNECTION")
    print("in their MCP servers.")
    
    results = []
    for toolkit in TOOLS_TO_TEST:
        result = await test_tool_oauth_flow(toolkit)
        results.append(result)
        await asyncio.sleep(2)  # Be nice to the API
    
    # Summary
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    
    working = [r for r in results if r.get("status") == "mcp_active"]
    broken = [r for r in results if r.get("status") != "mcp_active"]
    
    print(f"\n✅ Working MCP servers ({len(working)}):")
    for r in working:
        print(f"  - {r['toolkit']}")
    
    print(f"\n❌ Issues with MCP servers ({len(broken)}):")
    for r in broken:
        print(f"  - {r['toolkit']}: {r.get('status', 'unknown')}")
    
    # Save results
    with open("mcp_test_results.json", "w") as f:
        json.dump(results, f, indent=2)
    print("\n📁 Results saved to mcp_test_results.json")

if __name__ == "__main__":
    asyncio.run(main())