# Defines Artifact Registry repositories for our container images.

resource "google_artifact_registry_repository" "adk_build_gateway" {
  location      = var.region
  repository_id = "adk-build-gateway"
  description   = "Docker repository for ADK Build backend services"
  format        = "DOCKER"
  project       = var.project_id
}

resource "google_artifact_registry_repository" "adk_build_frontend" {
  location      = var.region
  repository_id = "adk-build-frontend"
  description   = "Docker repository for ADK Build frontend application"
  format        = "DOCKER"
  project       = var.project_id
}