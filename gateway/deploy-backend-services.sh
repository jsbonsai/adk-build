#!/bin/bash
# Deploy all backend services to Cloud Run with the actual application code
# This script builds Docker images and deploys them to Cloud Run

set -e  # Exit on error

PROJECT_ID="adk-build-prod"
REGION="us-central1"
REGISTRY="us-central1-docker.pkg.dev/${PROJECT_ID}/adk-build-gateway"

echo "🚀 Starting deployment of backend services to Cloud Run..."
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Function to build and deploy a service
deploy_service() {
    local SERVICE_NAME=$1
    local SERVICE_DIR=$2
    local SERVICE_ACCOUNT=$3
    
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📦 Building and deploying $SERVICE_NAME..."
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Navigate to service directory
    cd "$SERVICE_DIR"
    
    # Build the Docker image locally and push to Artifact Registry
    echo "🔨 Building Docker image..."
    docker build -t "${REGISTRY}/${SERVICE_NAME}:latest" .
    
    echo "📤 Pushing to Artifact Registry..."
    docker push "${REGISTRY}/${SERVICE_NAME}:latest"
    
    # Deploy to Cloud Run
    echo "🚀 Deploying to Cloud Run..."
    gcloud run deploy "${SERVICE_NAME}" \
        --image="${REGISTRY}/${SERVICE_NAME}:latest" \
        --region="${REGION}" \
        --platform=managed \
        --service-account="${SERVICE_ACCOUNT}@${PROJECT_ID}.iam.gserviceaccount.com" \
        --no-allow-unauthenticated \
        --ingress=internal-and-cloud-load-balancing \
        --port=8000 \
        --cpu=1 \
        --memory=512Mi \
        --min-instances=0 \
        --max-instances=2 \
        --timeout=60 \
        --set-env-vars="PROJECT_ID=${PROJECT_ID},REGION=${REGION},ENV=production"
    
    echo "✅ $SERVICE_NAME deployed successfully!"
    echo ""
    
    # Return to root directory
    cd - > /dev/null
}

# Make sure we're in the right directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Configure Docker to use gcloud for authentication
echo "🔐 Configuring Docker authentication..."
gcloud auth configure-docker ${REGION}-docker.pkg.dev --quiet

# Deploy each service
echo ""
echo "Starting service deployments..."
echo ""

# Generator Service
deploy_service "generator-service" "services/generator_service" "generator-service-sa"

# Deployment Service  
deploy_service "deployment-service" "services/deployment_service" "deployment-service-sa"

# Build Worker
deploy_service "build-worker" "services/build_worker" "build-worker-sa"

# Proxy Service
deploy_service "proxy-service" "services/proxy_service" "proxy-service-sa"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 All services deployed successfully!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Service URLs:"
echo "- Generator: https://generator-service-47iouyjtvq-uc.a.run.app"
echo "- Deployment: https://deployment-service-47iouyjtvq-uc.a.run.app"
echo "- Build Worker: https://build-worker-47iouyjtvq-uc.a.run.app"
echo "- Proxy: https://proxy-service-47iouyjtvq-uc.a.run.app"
echo ""
echo "Test the services at: https://www.adk.build/test-backend"