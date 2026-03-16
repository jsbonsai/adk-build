# Defines the four private, backend microservices for the ADK.Build platform.

resource "google_cloud_run_v2_service" "generator_service" {
  project  = var.project_id
  location = var.region
  name     = "generator-service"

  template {
    service_account = google_service_account.generator_service.email
    containers {
      image = "us-central1-docker.pkg.dev/${var.project_id}/adk-build-gateway/generator-service:latest"
    }
  }
}

resource "google_cloud_run_v2_service" "deployment_service" {
  project  = var.project_id
  location = var.region
  name     = "deployment-service"

  template {
    service_account = google_service_account.deployment_service.email
    containers {
      image = "us-central1-docker.pkg.dev/${var.project_id}/adk-build-gateway/deployment-service:latest"
    }
  }
}

resource "google_cloud_run_v2_service" "build_worker" {
  project  = var.project_id
  location = var.region
  name     = "build-worker"

  template {
    service_account = google_service_account.build_worker.email
    containers {
      image = "us-central1-docker.pkg.dev/${var.project_id}/adk-build-gateway/build-worker:latest"
    }
  }
}

resource "google_cloud_run_v2_service" "proxy_service" {
  project  = var.project_id
  location = var.region
  name     = "proxy-service"

  template {
    service_account = google_service_account.proxy_service.email
    containers {
      image = "us-central1-docker.pkg.dev/${var.project_id}/adk-build-gateway/proxy-service:latest"
    }
  }
}