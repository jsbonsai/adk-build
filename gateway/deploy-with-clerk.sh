#!/bin/bash
# Deploy all services with Clerk authentication enabled

echo "🔐 Deploying all services with Clerk authentication..."
echo ""

# Clerk credentials (from your development environment)
CLERK_SECRET_KEY="sk_test_ljIS9PnwtUpcV0898Ky4SMNSfKDbI2aMfgSHvsPdV3"
CLERK_PUBLISHABLE_KEY="pk_test_YWJvdmUtY293YmlyZC00OC5jbGVyay5hY2NvdW50cy5kZXYk"

# Services to deploy
SERVICES=(
    "generator_service:generator-service"
    "deployment_service:deployment-service"
    "proxy_service:proxy-service"
    "build_worker:build-worker"
)

# Deploy each service
for SERVICE_PAIR in "${SERVICES[@]}"; do
    IFS=':' read -r DIR_NAME SERVICE_NAME <<< "$SERVICE_PAIR"
    
    echo "📦 Building and deploying $SERVICE_NAME..."
    echo "  Directory: services/$DIR_NAME"
    
    cd services/$DIR_NAME
    
    # Deploy with gcloud run deploy from source
    gcloud run deploy ${SERVICE_NAME} \
        --source . \
        --region us-central1 \
        --project adk-build-prod \
        --service-account ${SERVICE_NAME}-sa@adk-build-prod.iam.gserviceaccount.com \
        --allow-unauthenticated \
        --set-env-vars="CLERK_SECRET_KEY=${CLERK_SECRET_KEY},NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${CLERK_PUBLISHABLE_KEY},PROJECT_ID=adk-build-prod,REGION=us-central1,ENV=production,SKIP_AUTH=false" \
        --cpu=1 \
        --memory=512Mi \
        --min-instances=0 \
        --max-instances=2 \
        --timeout=60 \
        --quiet
    
    if [ $? -eq 0 ]; then
        echo "✅ $SERVICE_NAME deployed successfully with Clerk auth!"
    else
        echo "❌ Failed to deploy $SERVICE_NAME"
        exit 1
    fi
    
    cd ../..
    echo ""
done

echo "🎉 All services deployed with Clerk authentication!"
echo ""
echo "Testing health endpoints (these should still work without auth):"
echo ""

# Test health endpoints
curl -s https://generator-service-40102739311.us-central1.run.app/health | jq -c '. + {service: "generator-service"}'
curl -s https://deployment-service-40102739311.us-central1.run.app/health | jq -c '. + {service: "deployment-service"}'
curl -s https://proxy-service-40102739311.us-central1.run.app/health | jq -c '. + {service: "proxy-service"}'
curl -s https://build-worker-40102739311.us-central1.run.app/health | jq -c '. + {service: "build-worker"}'

echo ""
echo "⚠️  IMPORTANT: Services now require valid Clerk tokens for all non-health endpoints!"
echo "Make sure your frontend is passing Authorization headers with Clerk JWTs."