#!/bin/bash
# Test sheety-victory agent with HTTP transport

echo "============================================================"
echo "SHEETY-VICTORY AGENT TEST - HTTP TRANSPORT"
echo "============================================================"
echo ""
echo "Service: https://generator-service-47iouyjtvq-uc.a.run.app"
echo "Revision: generator-service-00042-qsx"
echo ""

# Create test request with HTTP transport for Composio
cat > sheety_victory.json << EOF
{
  "owner_id": "test_sheety_victory",
  "agent_name": "sheety-victory",
  "system_prompt": "You are a Google Sheets assistant that can read, write, and manipulate spreadsheets. When a user asks you to interact with a sheet, use your MCP tools to help them.",
  "model": "gemini-2.5-flash",
  "mcp_servers": [
    {
      "transport": "http",
      "url": "https://mcp.composio.dev/composio/server/4d2c04ed-6414-4da2-9793-4a977db97a81/mcp?useComposioHelperActions=true"
    }
  ]
}
EOF

echo "🚀 Generating sheety-victory agent with HTTP transport..."
response=$(curl -X POST "https://generator-service-47iouyjtvq-uc.a.run.app/api/v1/agents/generate" \
  -H "Content-Type: application/json" \
  -d @sheety_victory.json \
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
        echo "📥 Downloading to verify HTTP transport configuration..."
        cd /tmp && rm -rf sheety_victory_test && mkdir sheety_victory_test && cd sheety_victory_test
        gsutil cp "${gcs_uri}" test.tar.gz 2>/dev/null
        tar -xzf test.tar.gz 2>/dev/null
        
        echo ""
        echo "🔍 Checking for critical patterns:"
        echo "----------------------------------------"
        
        # Check for HTTP transport with StreamableHTTPConnectionParams
        if grep -q "StreamableHTTPConnectionParams" agent.py 2>/dev/null; then
            echo "✅ StreamableHTTPConnectionParams found (correct for HTTP)"
        else
            echo "❌ Missing: StreamableHTTPConnectionParams"
        fi
        
        # Check it's NOT using SSE params for HTTP
        if grep -q "connection_params=SseConnectionParams" agent.py 2>/dev/null; then
            echo "❌ ERROR: Using SseConnectionParams for HTTP transport!"
        else
            echo "✅ Not using SseConnectionParams (correct)"
        fi
        
        # Check for errlog=None workaround
        if grep -q "errlog=None" agent.py 2>/dev/null; then
            echo "✅ errlog=None workaround present"
        fi
        
        # Check for module-level instantiation
        if grep -q "^mcp_tool_0 = MCPToolset(" agent.py 2>/dev/null; then
            echo "✅ Module-level MCPToolset instantiation"
        fi
        
        echo "----------------------------------------"
        echo ""
        echo "📄 Generated MCPToolset configuration:"
        echo "----------------------------------------"
        grep -A 4 "mcp_tool_0 = MCPToolset(" agent.py 2>/dev/null || echo "Not found"
        echo "----------------------------------------"
        
        echo ""
        echo "📋 Full agent.py content:"
        echo "----------------------------------------"
        cat agent.py 2>/dev/null
        echo "----------------------------------------"
        
        echo ""
        echo "💡 Next Steps:"
        echo "1. Deploy this agent to Vertex AI using the BuildWorker"
        echo "2. Test that it can successfully connect to Composio"
        echo "3. Verify it can interact with Google Sheets without 405 errors"
    fi
fi

echo ""
echo "🎯 Summary:"
echo "The sheety-victory agent has been generated with HTTP transport."
echo "It should now use StreamableHTTPConnectionParams instead of SseConnectionParams,"
echo "which will fix the 405 Method Not Allowed error when connecting to Composio."