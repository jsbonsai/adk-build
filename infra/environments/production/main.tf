# ====================================================================
# Main Terraform Configuration
# ====================================================================

terraform {
  required_version = ">= 1.0"
  
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
  }
}

# --------------------------------------------------------------------
# Provider Configuration
# --------------------------------------------------------------------

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

# --------------------------------------------------------------------
# Enable Required GCP APIs
# --------------------------------------------------------------------

resource "google_project_service" "required_apis" {
  for_each = toset([
    "run.googleapis.com",
    "compute.googleapis.com",
    "iam.googleapis.com",
    "cloudtasks.googleapis.com",
    "firestore.googleapis.com",
    "secretmanager.googleapis.com",
    "cloudbuild.googleapis.com",
    "artifactregistry.googleapis.com",
    "aiplatform.googleapis.com",
    "apigateway.googleapis.com",
    "servicecontrol.googleapis.com",
    "servicemanagement.googleapis.com",
    "storage.googleapis.com",
    "cloudscheduler.googleapis.com",
    "pubsub.googleapis.com",
    "iap.googleapis.com"
  ])
  
  service            = each.key
  disable_on_destroy = false
}

# --------------------------------------------------------------------
# Cloud Run Services (Modules)
# --------------------------------------------------------------------

# Note: The `depends_on` blocks referencing the artifact registry have been removed,
# as Terraform can now correctly infer the dependency from the container image URL.

# Generator Service
module "generator_service" {
  source = "../../modules/cloud_run_service"
  
  service_name          = "generator-service"
  project_id            = var.project_id
  location              = var.region
  container_image       = "gcr.io/google-samples/hello-app:1.0" # Placeholder image
  service_account_email = google_service_account.generator_service.email
  min_instances         = var.generator_service_min_instances
  max_instances         = var.generator_service_max_instances
  cpu_limit             = "1"
  memory_limit          = "512Mi"
  
  env_vars = {
    GCP_PROJECT_ID       = var.project_id,
    GCP_REGION           = var.region
  }
  
  invoker_members = []
}

# Deployment Service
module "deployment_service" {
  source = "../../modules/cloud_run_service"
  
  service_name          = "deployment-service"
  project_id            = var.project_id
  location              = var.region
  container_image       = "gcr.io/google-samples/hello-app:1.0" # Placeholder image
  service_account_email = google_service_account.deployment_service.email
  min_instances         = var.deployment_service_min_instances
  max_instances         = var.deployment_service_max_instances
  cpu_limit             = "1"
  memory_limit          = "512Mi"
  
  env_vars = {
    GCP_PROJECT_ID                = var.project_id,
    GCP_REGION                    = var.region
  }
  
  invoker_members = []
}

# Build Worker
module "build_worker" {
  source = "../../modules/cloud_run_service"
  
  service_name          = "build-worker"
  project_id            = var.project_id
  location              = var.region
  container_image       = "gcr.io/google-samples/hello-app:1.0" # Placeholder image
  service_account_email = google_service_account.build_worker.email
  min_instances         = 0
  max_instances         = var.build_worker_max_instances
  cpu_limit             = "2"
  memory_limit          = "2Gi"
  
  env_vars = {
    GCP_PROJECT_ID       = var.project_id,
    GCP_REGION           = var.region
  }
  
  invoker_members = [
    "serviceAccount:${google_service_account.build_worker.email}"
  ]
}

# Proxy Service
module "proxy_service" {
  source = "../../modules/cloud_run_service"
  
  service_name          = "proxy-service"
  project_id            = var.project_id
  location              = var.region
  container_image       = "gcr.io/google-samples/hello-app:1.0" # Placeholder image
  service_account_email = google_service_account.proxy_service.email
  min_instances         = var.proxy_service_min_instances
  max_instances         = var.proxy_service_max_instances
  cpu_limit             = "1"
  memory_limit          = "512Mi"
  
  env_vars = {
    GCP_PROJECT_ID  = var.project_id,
    GCP_REGION      = var.region
  }
  
  invoker_members = []
}

# --------------------------------------------------------------------
# Cloud Tasks to Cloud Run IAM Binding
# --------------------------------------------------------------------

# Allow Cloud Tasks to invoke Build Worker
resource "google_cloud_run_service_iam_member" "tasks_invoke_build_worker" {
  project  = var.project_id
  location = var.region
  service  = module.build_worker.service_name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.build_worker.email}"
}