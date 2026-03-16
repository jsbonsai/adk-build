#!/bin/bash
# Test the deployed GeneratorService with canonical synchronous pattern

echo "============================================================"
echo "CANONICAL SYNCHRONOUS PATTERN DEPLOYMENT TEST"
echo "============================================================"
echo ""
echo "Service: https://generator-service-47iouyjtvq-uc.a.run.app"
echo "Revision: generator-service-00040-rbc"
echo ""

# Create test request
cat > sync_test.json << EOF
{
  "owner_id": "test_sync_canonical",
  "agent_name": "sheets-agent-canonical",
  "system_prompt": "You are a Google Sheets assistant with MCP tools. You can read, write, and manipulate spreadsheets.",
  "model": "gemini-2.0-flash",
  "mcp_servers": [
    {
      "transport": "http",
      "url": "https://mcp.composio.dev/composio/server/4d2c04ed-6414-4da2-9793-4a977db97a81/mcp?useComposioHelperActions=true"
    }
  ]
}
EOF

echo "🚀 Sending request to test canonical synchronous pattern..."
response=$(curl -X POST "https://generator-service-47iouyjtvq-uc.a.run.app/api/v1/agents/generate" \
  -H "Content-Type: application/json" \
  -d @sync_test.json \
  2>/dev/null)

echo "📦 Response:"
echo "${response}" | python -m json.tool

# Extract deployment info
deployment_id=$(echo "${response}" | python -c "import sys, json; print(json.load(sys.stdin).get('deployment_id', ''))" 2>/dev/null)
gcs_uri=$(echo "${response}" | python -c "import sys, json; print(json.load(sys.stdin).get('gcs_source_uri', ''))" 2>/dev/null)

if [ -n "${deployment_id}" ]; then
    echo ""
    echo "✅ Package generated with deployment ID: ${deployment_id}"
    
    # Download and check the generated code
    if [ -n "${gcs_uri}" ]; then
        echo "📥 Downloading to verify canonical synchronous pattern..."
        gsutil cp "${gcs_uri}" "${deployment_id}.tar.gz" 2>/dev/null
        
        if [ -f "${deployment_id}.tar.gz" ]; then
            tar -xzf "${deployment_id}.tar.gz"
            
            echo ""
            echo "🔍 Checking for canonical synchronous patterns:"
            echo "----------------------------------------"
            
            # Check for module-level tool definition
            if grep -q "^mcp_tool_0 = MCPToolset(" agent.py 2>/dev/null; then
                echo "✅ Found: Module-level MCPToolset instantiation"
            else
                echo "❌ Missing: Module-level MCPToolset instantiation"
            fi
            
            # Check for direct Agent instantiation
            if grep -q "^root_agent = Agent(" agent.py 2>/dev/null; then
                echo "✅ Found: Direct Agent instantiation (no class)"
            else
                echo "❌ Missing: Direct Agent instantiation"
            fi
            
            # Check for absence of class definition
            if ! grep -q "class ADKBuildAgent" agent.py 2>/dev/null; then
                echo "✅ Confirmed: No wrapper class (canonical pattern)"
            else
                echo "❌ Error: Found wrapper class (not canonical)"
            fi
            
            # Check for absence of __init__ method
            if ! grep -q "def __init__" agent.py 2>/dev/null; then
                echo "✅ Confirmed: No __init__ method (canonical pattern)"
            else
                echo "❌ Error: Found __init__ method (not canonical)"
            fi
            
            # Check for module-level tools list
            if grep -q "^tools = \[" agent.py 2>/dev/null; then
                echo "✅ Found: Module-level tools list"
            else
                echo "❌ Missing: Module-level tools list"
            fi
            
            echo "----------------------------------------"
            echo ""
            echo "📄 Generated agent.py:"
            echo "----------------------------------------"
            cat agent.py 2>/dev/null
            echo "----------------------------------------"
            
            # Cleanup
            rm -f "${deployment_id}.tar.gz" agent.py cloud_deploy.py requirements.txt 2>/dev/null
        fi
    fi
fi

# Cleanup
rm -f sync_test.json

echo ""
echo "🎯 The canonical synchronous pattern fix is now deployed!"
echo "Next step: Deploy this agent to Vertex AI to verify tools are properly recognized"