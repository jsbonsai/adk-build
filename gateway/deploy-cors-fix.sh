#!/bin/bash
echo "🚀 Deploying all services with CORS fix for localhost:3001..."

deploy_service() {
    local service=$1
    echo "📦 Deploying $service..."
    cd services/${service//-/_}
    gcloud run deploy $service \
        --source . \
        --region us-central1 \
        --allow-unauthenticated \
        --project=adk-build-prod \
        --quiet &
}

# Deploy all services in parallel
deploy_service generator-service
deploy_service deployment-service  
deploy_service proxy-service
deploy_service build-worker

# Wait for all deployments to complete
wait
echo "✅ All services deployed with CORS fix!"
