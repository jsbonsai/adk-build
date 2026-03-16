#!/bin/bash
set -e

echo "Deploying all services with updated CORS configuration..."

# Deploy Generator Service
echo "Deploying Generator Service..."
gcloud run deploy generator-service \
  --source ./services/generator_service \
  --region us-central1 \
  --project adk-build-prod \
  --no-allow-unauthenticated \
  --service-account generator-service@adk-build-prod.iam.gserviceaccount.com \
  --update-env-vars="ALLOWED_ORIGINS=https://adk-build.web.app;http://localhost:5000;http://localhost:8080"

# Deploy Deployment Service
echo "Deploying Deployment Service..."
gcloud run deploy deployment-service \
  --source ./services/deployment_service \
  --region us-central1 \
  --project adk-build-prod \
  --no-allow-unauthenticated \
  --service-account deployment-service@adk-build-prod.iam.gserviceaccount.com \
  --update-env-vars="ALLOWED_ORIGINS=https://adk-build.web.app;http://localhost:5000;http://localhost:8080,GCP_PROJECT_ID=adk-build-prod,GCP_REGION=us-central1,CLOUD_TASKS_QUEUE=deployment-queue,BUILD_WORKER_URL=https://build-worker-40102739311.us-central1.run.app"

# Deploy Proxy Service
echo "Deploying Proxy Service..."
gcloud run deploy proxy-service \
  --source ./services/proxy_service \
  --region us-central1 \
  --project adk-build-prod \
  --no-allow-unauthenticated \
  --service-account proxy-service@adk-build-prod.iam.gserviceaccount.com \
  --update-env-vars="ALLOWED_ORIGINS=https://adk-build.web.app;http://localhost:5000;http://localhost:8080,GCP_PROJECT_ID=adk-build-prod,GCP_REGION=us-central1"

echo "All services deployed successfully!"