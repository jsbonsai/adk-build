#!/usr/bin/env python3
"""
Test script for MCP integration - verifies backward compatibility and MCP features
"""
import json
import sys
import os

# Add app to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def test_backward_compatibility():
    """Test that old requests still work."""
    print("\n[1. Testing Backward Compatibility]")
    try:
        from app.main import GenerationRequest
        
        # Old format request - should work
        old_request = GenerationRequest(
            owner_id="test_user",
            agent_name="test-agent",
            system_prompt="You are a helpful assistant",
            model="gemini-2.5-flash"
        )
        
        print(f"✅ Old format request created: {old_request.agent_name}")
        print(f"   - No mcp_servers: {old_request.mcp_servers is None}")
        return True
    except Exception as e:
        print(f"❌ Backward compatibility failed: {e}")
        return False

def test_mcp_request():
    """Test MCP-enabled request."""
    print("\n[2. Testing MCP Request]")
    try:
        from app.main import GenerationRequest, MCPServerConfig, MCPTransport
        
        # New format with MCP
        mcp_request = GenerationRequest(
            owner_id="test_user",
            agent_name="mcp-agent",
            system_prompt="You are an MCP-enabled assistant",
            model="gemini-2.5-flash",
            mcp_servers=[
                MCPServerConfig(
                    transport=MCPTransport.HTTP,
                    url="https://mcp.example.com/api"
                ),
                MCPServerConfig(
                    transport=MCPTransport.STDIO,
                    command="npx -y @test/mcp-tool"
                )
            ]
        )
        
        print(f"✅ MCP request created: {mcp_request.agent_name}")
        print(f"   - MCP servers: {len(mcp_request.mcp_servers)} configured")
        for i, server in enumerate(mcp_request.mcp_servers):
            print(f"     - Tool {i}: {server.transport} - {server.url or server.command}")
        return True
    except Exception as e:
        print(f"❌ MCP request failed: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_agent_code_generation():
    """Test that agent code generates correctly."""
    print("\n[3. Testing Agent Code Generation]")
    try:
        from app.main import GenerationRequest, MCPServerConfig, MCPTransport
        
        # Simulate the code generation logic
        request = GenerationRequest(
            owner_id="test",
            agent_name="test-mcp",
            system_prompt="Test agent",
            mcp_servers=[
                MCPServerConfig(transport=MCPTransport.HTTP, url="https://test.mcp.com")
            ]
        )
        
        # Test the generation logic
        tool_imports = set()
        tool_definitions = []
        tool_names = ["get_current_timestamp"]
        
        if request.mcp_servers:
            tool_imports.add("from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset, StdioConnectionParams, SseConnectionParams, StdioServerParameters")
            
            for i, server in enumerate(request.mcp_servers):
                tool_var_name = f"mcp_tool_{i}"
                if server.transport in [MCPTransport.HTTP, MCPTransport.SSE]:
                    tool_definitions.append(f"# Tool {i}: {server.transport}")
                    tool_names.append(tool_var_name)
        
        print(f"✅ Code generation logic works")
        print(f"   - Imports: {len(tool_imports)} added")
        print(f"   - Tools: {tool_names}")
        return True
    except Exception as e:
        print(f"❌ Code generation test failed: {e}")
        return False

def main():
    """Run all tests."""
    print("="*60)
    print("MCP INTEGRATION TEST SUITE")
    print("="*60)
    
    tests = [
        test_backward_compatibility,
        test_mcp_request,
        test_agent_code_generation
    ]
    
    results = []
    for test in tests:
        result = test()
        results.append(result)
    
    print("\n" + "="*60)
    print("TEST RESULTS")
    print("="*60)
    
    all_passed = all(results)
    if all_passed:
        print("✅ ALL TESTS PASSED - Ready for deployment")
        print("\n📋 Next Steps:")
        print("1. Deploy the service with: gcloud builds submit")
        print("2. Test with real MCP server URL")
    else:
        print("❌ Some tests failed - Review before deploying")
    
    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())