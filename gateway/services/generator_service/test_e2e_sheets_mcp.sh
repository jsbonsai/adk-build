#!/bin/bash
# End-to-end test: Generate an agent with Google Sheets MCP

echo "============================================================"
echo "E2E TEST: Google Sheets MCP Agent Generation"
echo "============================================================"
echo ""

# Service URL
SERVICE_URL="https://generator-service-47iouyjtvq-uc.a.run.app"

# Test data
OWNER_ID="test_user_e2e"
AGENT_NAME="sheets-assistant-e2e"

# Create the request JSON with Google Sheets MCP
cat > sheets_agent_request.json << EOF
{
  "owner_id": "${OWNER_ID}",
  "agent_name": "${AGENT_NAME}",
  "system_prompt": "You are a helpful assistant that can interact with Google Sheets. Help users read, write, and analyze spreadsheet data. When asked about sheets, use your tools to access the data.",
  "model": "gemini-2.5-flash",
  "mcp_servers": [
    {
      "transport": "http",
      "url": "https://mcp.composio.dev/composio/server/4d2c04ed-6414-4da2-9793-4a977db97a81/mcp?useComposioHelperActions=true"
    }
  ]
}
EOF

echo "📋 Request Details:"
echo "  - Agent Name: ${AGENT_NAME}"
echo "  - Model: gemini-2.5-flash"
echo "  - MCP Server: Google Sheets (Composio)"
echo ""

echo "🚀 Sending request to GeneratorService..."
echo ""

# Make the API call
response=$(curl -X POST "${SERVICE_URL}/api/v1/agents/generate" \
  -H "Content-Type: application/json" \
  -d @sheets_agent_request.json \
  2>/dev/null)

echo "📦 Response from GeneratorService:"
echo "${response}" | python -m json.tool

# Extract deployment_id and gcs_source_uri
deployment_id=$(echo "${response}" | python -c "import sys, json; print(json.load(sys.stdin).get('deployment_id', ''))" 2>/dev/null)
gcs_uri=$(echo "${response}" | python -c "import sys, json; print(json.load(sys.stdin).get('gcs_source_uri', ''))" 2>/dev/null)

if [ -n "${deployment_id}" ]; then
    echo ""
    echo "✅ Agent package generated successfully!"
    echo "  - Deployment ID: ${deployment_id}"
    echo "  - GCS URI: ${gcs_uri}"
    
    # Download and examine the package
    if [ -n "${gcs_uri}" ]; then
        echo ""
        echo "📥 Downloading package to examine generated code..."
        gsutil cp "${gcs_uri}" "${deployment_id}.tar.gz" 2>/dev/null
        
        if [ -f "${deployment_id}.tar.gz" ]; then
            echo "📦 Extracting package..."
            tar -xzf "${deployment_id}.tar.gz"
            
            echo ""
            echo "📄 Generated agent.py:"
            echo "----------------------------------------"
            if [ -f "agent.py" ]; then
                cat agent.py
            else
                echo "⚠️  agent.py not found in package"
            fi
            echo "----------------------------------------"
            
            # Cleanup
            rm -f "${deployment_id}.tar.gz" agent.py cloud_deploy.py requirements.txt 2>/dev/null
        else
            echo "⚠️  Could not download package"
        fi
    fi
    
    echo ""
    echo "📋 Next Steps:"
    echo "1. Deploy this agent using DeploymentService"
    echo "2. Query the deployed agent about Google Sheets"
    echo "3. Test queries like 'What is the most recent Google Sheet?'"
else
    echo ""
    echo "❌ Failed to generate agent package"
fi

# Cleanup request file
rm -f sheets_agent_request.json