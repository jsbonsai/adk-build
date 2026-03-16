resource "google_cloud_run_v2_service" "default" {
  name     = var.service_name
  project  = var.project_id
  location = var.location

  template {
    service_account = var.service_account_email
    containers {
      image = var.container_image
      
      # Environment variables (optional)
      dynamic "env" {
        for_each = var.env_vars
        content {
          name  = env.key
          value = env.value
        }
      }
      
      # Resource limits
      resources {
        limits = {
          cpu    = var.cpu_limit
          memory = var.memory_limit
        }
      }
    }
    
    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }
    
    # VPC connector for private resources (optional)
    dynamic "vpc_access" {
      for_each = var.vpc_connector != null ? [1] : []
      content {
        connector = var.vpc_connector
        egress    = var.vpc_egress
      }
    }
  }
  
  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }
}

# IAM policy to make the service private, only allowing specific invokers
data "google_iam_policy" "no_auth" {
  binding {
    role    = "roles/run.invoker"
    members = var.invoker_members
  }
}

resource "google_cloud_run_v2_service_iam_policy" "no_auth_policy" {
  project     = google_cloud_run_v2_service.default.project
  location    = google_cloud_run_v2_service.default.location
  name        = google_cloud_run_v2_service.default.name
  policy_data = data.google_iam_policy.no_auth.policy_data
}