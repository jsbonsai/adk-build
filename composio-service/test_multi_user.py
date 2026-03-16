#!/usr/bin/env python3
"""
Multi-user testing script for Composio MCP Integration
Creates properly isolated MCP servers for different users and toolkits
"""

import asyncio
import httpx
import json
from datetime import datetime
from typing import Dict, List

# Configuration
SERVICE_URL = "http://localhost:42069"  # Change to production URL if needed
# SERVICE_URL = "https://composio-service-40102739311.us-central1.run.app"

# Test users - each should have completely separate MCP servers
TEST_USERS = [
    {"email": "test.user.1@example.com", "toolkits": ["googledocs", "googlesheets", "slack"]},
    {"email": "test.user.2@example.com", "toolkits": ["googledocs", "googlecalendar"]},
    {"email": "test.user.3@example.com", "toolkits": ["linear", "github"]},
]

class ComposioTestSuite:
    def __init__(self, base_url: str = SERVICE_URL):
        self.base_url = base_url
        self.results = []
        
    async def create_connection_for_user(self, email: str, toolkit: str) -> Dict:
        """Create a properly isolated connection for a user-toolkit pair."""
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Step 1: Create connection (this creates a unique MCP server)
            print(f"\n📝 Creating {toolkit} connection for {email}...")
            
            response = await client.post(
                f"{self.base_url}/api/connect",
                json={
                    "userIdentifier": email,
                    "toolkit": toolkit
                }
            )
            
            if response.status_code not in [200, 201]:
                print(f"❌ Failed to create connection: {response.text}")
                return None
                
            connection = response.json()
            
            # Step 2: Get the MCP URL with proper user_id
            mcp_response = await client.get(
                f"{self.base_url}/api/mcp-url/{connection['mcpServerId']}",
                params={"userId": email}
            )
            
            if mcp_response.status_code != 200:
                print(f"❌ Failed to get MCP URL: {mcp_response.text}")
                return None
                
            mcp_data = mcp_response.json()
            
            result = {
                "email": email,
                "toolkit": toolkit,
                "connection_id": connection["connectionId"],
                "mcp_server_id": connection["mcpServerId"],
                "auth_url": connection.get("authUrl", ""),
                "mcp_url": mcp_data["mcpUrl"],
                "timestamp": datetime.now().isoformat()
            }
            
            print(f"✅ Created {toolkit} for {email}")
            print(f"   MCP Server ID: {result['mcp_server_id']}")
            print(f"   MCP URL: {result['mcp_url']}")
            
            if result['auth_url']:
                print(f"   🔐 OAuth Required: {result['auth_url']}")
            else:
                print(f"   ✓ Already authenticated")
                
            return result
    
    async def test_all_users(self):
        """Test all user-toolkit combinations."""
        print("="*80)
        print("COMPOSIO MCP MULTI-USER TEST SUITE")
        print("="*80)
        print(f"Service URL: {self.base_url}")
        print(f"Test Users: {len(TEST_USERS)}")
        print("="*80)
        
        for user in TEST_USERS:
            email = user["email"]
            print(f"\n👤 Testing user: {email}")
            print("-"*40)
            
            for toolkit in user["toolkits"]:
                result = await self.create_connection_for_user(email, toolkit)
                if result:
                    self.results.append(result)
                await asyncio.sleep(1)  # Rate limiting
        
        # Save results
        self.save_results()
        self.print_summary()
    
    def save_results(self):
        """Save test results to file."""
        filename = f"test_results_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        with open(filename, 'w') as f:
            json.dump(self.results, f, indent=2)
        print(f"\n💾 Results saved to: {filename}")
    
    def print_summary(self):
        """Print test summary with OAuth URLs grouped by user."""
        print("\n" + "="*80)
        print("TEST SUMMARY - OAUTH URLS TO COMPLETE")
        print("="*80)
        
        # Group by user
        users = {}
        for result in self.results:
            email = result['email']
            if email not in users:
                users[email] = []
            users[email].append(result)
        
        for email, connections in users.items():
            print(f"\n👤 {email}")
            print("-"*40)
            
            # OAuth URLs
            oauth_needed = [c for c in connections if c['auth_url']]
            if oauth_needed:
                print("🔐 Complete OAuth for:")
                for conn in oauth_needed:
                    print(f"   {conn['toolkit']}: {conn['auth_url']}")
            
            # MCP URLs
            print("\n📋 MCP URLs (use after OAuth):")
            for conn in connections:
                print(f"   {conn['toolkit']}:")
                print(f"   {conn['mcp_url']}")
                print()
        
        print("="*80)
        print("IMPORTANT NOTES:")
        print("="*80)
        print("1. Each user has UNIQUE MCP servers (check the IDs - all different)")
        print("2. Complete OAuth with the SAME email used to create the connection")
        print("3. The user_id in the URL MUST match the email used for OAuth")
        print("4. Each MCP server is isolated - no credential sharing")
        print("="*80)

async def main():
    """Run the test suite."""
    tester = ComposioTestSuite()
    await tester.test_all_users()

if __name__ == "__main__":
    print("Starting Composio Multi-User Test Suite...")
    asyncio.run(main())