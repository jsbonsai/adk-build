# Defines the public-facing Next.js frontend service (BFF).

resource "google_cloud_run_v2_service" "frontend" {
  project  = var.project_id
  location = var.region
  name     = "adk-build-frontend"

  template {
    containers {
      image = "us-central1-docker.pkg.dev/${var.project_id}/adk-build-frontend/adk-build-frontend:latest"
      ports {
        container_port = 3000
      }
    }
  }
}

# This grants public access, which is required for a service protected by IAP,
# as it allows the unauthenticated user to be redirected to the Google Sign-In page.
# This is safe because IAP is the true security gate on the Load Balancer's backend service.
resource "google_cloud_run_v2_service_iam_member" "frontend_public_invoker" {
  project  = google_cloud_run_v2_service.frontend.project
  location = google_cloud_run_v2_service.frontend.location
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}