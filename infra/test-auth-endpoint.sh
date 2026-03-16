#!/bin/bash
# First authenticated end-to-end test for api.adk.build health endpoint

# Generate fresh OIDC token
echo "Generating fresh OIDC token..."
IAP_TOKEN=$(gcloud auth print-identity-token)

# Execute verbose curl command to health endpoint
echo "Testing authenticated request to api.adk.build/health..."
curl -v -s -S https://api.adk.build/health \
  -H "Authorization: Bearer ${IAP_TOKEN}"

echo ""
echo "Expected response: HTTP/2 200 with {\"status\":\"ok\"}"