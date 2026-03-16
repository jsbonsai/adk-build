#!/bin/bash
# Test the deployed GeneratorService with deferred initialization

echo "============================================================"
echo "DEFERRED INITIALIZATION DEPLOYMENT TEST"
echo "============================================================"
echo ""
echo "Service: https://generator-service-47iouyjtvq-uc.a.run.app"
echo "Revision: generator-service-00039-94h"
echo ""

# Create test request
cat > deferred_test.json << EOF
{
  "owner_id": "test_deferred",
  "agent_name": "sheets-agent-deferred",
  "system_prompt": "You are a Google Sheets assistant with MCP tools.",
  "model": "gemini-2.5-flash",
  "mcp_servers": [
    {
      "transport": "http",
      "url": "https://mcp.composio.dev/composio/server/4d2c04ed-6414-4da2-9793-4a977db97a81/mcp?useComposioHelperActions=true"
    }
  ]
}
EOF

echo "🚀 Sending request to test deferred initialization..."
response=$(curl -X POST "https://generator-service-47iouyjtvq-uc.a.run.app/api/v1/agents/generate" \
  -H "Content-Type: application/json" \
  -d @deferred_test.json \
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
        echo "📥 Downloading to verify deferred initialization pattern..."
        gsutil cp "${gcs_uri}" "${deployment_id}.tar.gz" 2>/dev/null
        
        if [ -f "${deployment_id}.tar.gz" ]; then
            tar -xzf "${deployment_id}.tar.gz"
            
            echo ""
            echo "🔍 Checking for deferred initialization patterns:"
            echo "----------------------------------------"
            
            # Check for class pattern
            if grep -q "class ADKBuildAgent(Agent):" agent.py 2>/dev/null; then
                echo "✅ Found: class ADKBuildAgent(Agent)"
            else
                echo "❌ Missing: class ADKBuildAgent(Agent)"
            fi
            
            # Check for __init__ method
            if grep -q "def __init__(self):" agent.py 2>/dev/null; then
                echo "✅ Found: def __init__(self)"
            else
                echo "❌ Missing: def __init__(self)"
            fi
            
            # Check for runtime instantiation
            if grep -q "root_agent = ADKBuildAgent()" agent.py 2>/dev/null; then
                echo "✅ Found: root_agent = ADKBuildAgent()"
            else
                echo "❌ Missing: root_agent = ADKBuildAgent()"
            fi
            
            # Check for super().__init__ call
            if grep -q "super().__init__(" agent.py 2>/dev/null; then
                echo "✅ Found: super().__init__("
            else
                echo "❌ Missing: super().__init__("
            fi
            
            echo "----------------------------------------"
            echo ""
            echo "📄 Generated agent.py (first 50 lines):"
            echo "----------------------------------------"
            head -n 50 agent.py 2>/dev/null
            echo "----------------------------------------"
            
            # Cleanup
            rm -f "${deployment_id}.tar.gz" agent.py cloud_deploy.py requirements.txt 2>/dev/null
        fi
    fi
fi

# Cleanup
rm -f deferred_test.json

echo ""
echo "🎯 The deferred initialization fix is now deployed!"
echo "Next step: Re-deploy agent dep_58f0e4344d33 to verify pickle error is resolved"