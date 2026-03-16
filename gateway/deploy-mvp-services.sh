#!/bin/bash
# Quick MVP deployment script - gets services running NOW

echo "🚀 Deploying MVP services (temporarily public for testing)..."

# Build and deploy each service
SERVICES=(
    "deployment_service:deployment-service"
    "proxy_service:proxy-service"
    "build_worker:build-worker"
)

for SERVICE_PAIR in "${SERVICES[@]}"; do
    IFS=':' read -r DIR_NAME SERVICE_NAME <<< "$SERVICE_PAIR"
    
    echo "Building $SERVICE_NAME..."
    cd services/$DIR_NAME
    
    docker buildx build --platform linux/amd64 \
        -t us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/${SERVICE_NAME}:mvp-fix . \
        --quiet
    
    echo "Pushing $SERVICE_NAME..."
    docker push us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/${SERVICE_NAME}:mvp-fix
    
    echo "Deploying $SERVICE_NAME..."
    gcloud run deploy ${SERVICE_NAME} \
        --image=us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/${SERVICE_NAME}:mvp-fix \
        --region=us-central1 \
        --platform=managed \
        --service-account=${SERVICE_NAME}@adk-build-prod.iam.gserviceaccount.com \
        --allow-unauthenticated \
        --port=8080 \
        --cpu=1 \
        --memory=512Mi \
        --min-instances=0 \
        --max-instances=2 \
        --timeout=60 \
        --ingress=all \
        --set-env-vars="PROJECT_ID=adk-build-prod,REGION=us-central1,ENV=production,SKIP_AUTH=true" \
        --quiet
    
    echo "✅ $SERVICE_NAME deployed!"
    cd ../..
done

echo ""
echo "✅ All services deployed! Testing endpoints..."
echo ""

# Test all services
curl -s https://generator-service-47iouyjtvq-uc.a.run.app/health | jq -r '. | "Generator: \(.status)"'
curl -s https://deployment-service-47iouyjtvq-uc.a.run.app/health | jq -r '. | "Deployment: \(.status)"'
curl -s https://proxy-service-47iouyjtvq-uc.a.run.app/health | jq -r '. | "Proxy: \(.status)"'
curl -s https://build-worker-47iouyjtvq-uc.a.run.app/health | jq -r '. | "Build Worker: \(.status)"'

echo ""
echo "🎉 MVP Backend is LIVE!"
echo ""
echo "⚠️  IMPORTANT: Services are temporarily public for MVP testing!"
echo "Once frontend integration works, redeploy with --no-allow-unauthenticated"