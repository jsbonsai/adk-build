# ADK.Build Infrastructure v2 - Main Configuration
# This is the root module that orchestrates all infrastructure components

locals {
  project_id     = var.project_id
  project_number = var.project_number
  region         = var.region
  environment    = var.environment

  # Environment-specific prefixes
  resource_prefix = var.environment == "production" ? "" : "${var.environment}-"

  # Common labels for all resources
  common_labels = merge(
    var.labels,
    {
      environment = var.environment
      created_by  = "terraform"
      version     = "v2"
    }
  )
}

# Configure providers
provider "google" {
  project = local.project_id
  region  = local.region
}

provider "google-beta" {
  project = local.project_id
  region  = local.region
}

# Enable required APIs
resource "google_project_service" "required_apis" {
  for_each = toset([
    "compute.googleapis.com",
    "run.googleapis.com",
    "iap.googleapis.com",
    "cloudtasks.googleapis.com",
    "firestore.googleapis.com",
    "secretmanager.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "iam.googleapis.com",
    "serviceusage.googleapis.com",
    "certificatemanager.googleapis.com",
    "networksecurity.googleapis.com",
  ])

  project = local.project_id
  service = each.key

  disable_on_destroy = false
}

# ============================================================================
# PHASE 1: NETWORKING & LOAD BALANCER
# ============================================================================

# Reserve static IP for load balancer
resource "google_compute_global_address" "main" {
  name         = "${local.resource_prefix}adk-build-lb-ip"
  project      = local.project_id
  address_type = "EXTERNAL"
  ip_version   = "IPV4"
  labels       = local.common_labels
}

# Managed SSL certificate for all domains
resource "google_compute_managed_ssl_certificate" "main" {
  name    = "${local.resource_prefix}adk-build-unified-cert"
  project = local.project_id

  managed {
    domains = [
      var.domain_names.main,
      var.domain_names.api,
      var.domain_names.agent
    ]
  }
}

# ============================================================================
# PHASE 2: SERVICE ACCOUNTS & IAM
# ============================================================================

# Service account for each Cloud Run service
resource "google_service_account" "cloud_run_services" {
  for_each = var.cloud_run_services

  account_id   = "${local.resource_prefix}${each.key}-sa"
  display_name = "Service account for ${each.key}"
  project      = local.project_id
}

# IAM roles for service accounts
resource "google_project_iam_member" "cloud_run_sa_roles" {
  for_each = {
    # Frontend needs to generate OIDC tokens
    "frontend-token-creator" = {
      service = "frontend"
      role    = "roles/iam.serviceAccountTokenCreator"
    }
    # BuildWorker needs Vertex AI access
    "build-worker-vertex" = {
      service = "build-worker"
      role    = "roles/aiplatform.user"
    }
    # DeploymentService needs Cloud Tasks access
    "deployment-tasks" = {
      service = "deployment-service"
      role    = "roles/cloudtasks.enqueuer"
    }
    # All services need Firestore access
    "frontend-firestore" = {
      service = "frontend"
      role    = "roles/datastore.user"
    }
    "generator-firestore" = {
      service = "generator-service"
      role    = "roles/datastore.user"
    }
    "deployment-firestore" = {
      service = "deployment-service"
      role    = "roles/datastore.user"
    }
    "proxy-firestore" = {
      service = "proxy-service"
      role    = "roles/datastore.user"
    }
    "build-worker-firestore" = {
      service = "build-worker"
      role    = "roles/datastore.user"
    }
  }

  project = local.project_id
  role    = each.value.role
  member  = "serviceAccount:${google_service_account.cloud_run_services[each.value.service].email}"
}

# ============================================================================
# PHASE 3: CLOUD RUN SERVICES
# ============================================================================

# Deploy Cloud Run services
resource "google_cloud_run_v2_service" "services" {
  for_each = var.cloud_run_services

  name     = "${local.resource_prefix}${each.key}"
  location = local.region
  project  = local.project_id

  # CRITICAL: All services now use public ingress (MVP strategy)
  ingress = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.cloud_run_services[each.key].email

    scaling {
      min_instance_count = each.value.min_instances
      max_instance_count = each.value.max_instances
    }

    timeout = "${each.value.timeout_seconds}s"

    containers {
      image = each.value.image

      resources {
        limits = {
          cpu    = each.value.cpu
          memory = each.value.memory
        }
      }

      dynamic "env" {
        for_each = merge(
          each.value.environment_vars,
          {
            PROJECT_ID     = local.project_id
            PROJECT_NUMBER = local.project_number
            REGION         = local.region
            ENVIRONMENT    = local.environment
            SERVICE_NAME   = each.key
          }
        )
        content {
          name  = env.key
          value = env.value
        }
      }
    }
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  labels = local.common_labels

  depends_on = [
    google_project_service.required_apis["run.googleapis.com"]
  ]
}

# Configure IAM for Cloud Run services
resource "google_cloud_run_v2_service_iam_member" "invokers" {
  for_each = {
    for service_name, config in var.cloud_run_services :
    service_name => config
    if config.allow_public
  }

  project  = google_cloud_run_v2_service.services[each.key].project
  location = google_cloud_run_v2_service.services[each.key].location
  name     = google_cloud_run_v2_service.services[each.key].name

  role   = "roles/run.invoker"
  member = "allUsers"
}

# ============================================================================
# PHASE 4: BACKEND SERVICES & NEGS
# ============================================================================

# Serverless NEGs for Cloud Run services
resource "google_compute_region_network_endpoint_group" "cloud_run_negs" {
  for_each = var.cloud_run_services

  name                  = "${local.resource_prefix}${each.key}-neg"
  network_endpoint_type = "SERVERLESS"
  region                = local.region
  project               = local.project_id

  cloud_run {
    service = google_cloud_run_v2_service.services[each.key].name
  }
}

# Backend services for each NEG
resource "google_compute_backend_service" "services" {
  for_each = var.cloud_run_services

  name                  = "${local.resource_prefix}${each.key}-backend"
  project               = local.project_id
  protocol              = "HTTPS"
  load_balancing_scheme = "EXTERNAL_MANAGED"

  backend {
    group = google_compute_region_network_endpoint_group.cloud_run_negs[each.key].id
  }

  # Custom request headers for CORS (applied to API services)
  custom_request_headers = each.key != "frontend" ? [
    "Access-Control-Allow-Origin: https://www.adk.build",
    "Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH",
    "Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With",
    "Access-Control-Max-Age: 3600"
  ] : []

  # IAP removed - using public endpoints with application-level auth for MVP

  # Security Policy (Cloud Armor) attachment - only on non-frontend services
  security_policy = var.enable_security_policy && each.key != "frontend" ? google_compute_security_policy.main[0].id : null

  depends_on = [
    google_project_service.required_apis["compute.googleapis.com"]
  ]
}

# ============================================================================
# PHASE 5: URL MAP & ROUTING
# ============================================================================

# URL map for routing
resource "google_compute_url_map" "main" {
  name            = "${local.resource_prefix}adk-build-url-map"
  project         = local.project_id
  default_service = google_compute_backend_service.services["frontend"].id

  # Host rule for www.adk.build
  host_rule {
    hosts        = [var.domain_names.main]
    path_matcher = "frontend-paths"
  }

  # Host rule for api.adk.build
  host_rule {
    hosts        = [var.domain_names.api]
    path_matcher = "api-paths"
  }

  # Host rule for agent.adk.build
  host_rule {
    hosts        = [var.domain_names.agent]
    path_matcher = "agent-paths"
  }

  # Path matcher for frontend
  path_matcher {
    name            = "frontend-paths"
    default_service = google_compute_backend_service.services["frontend"].id
  }

  # Path matcher for API services
  path_matcher {
    name            = "api-paths"
    default_service = google_compute_backend_service.services["generator-service"].id

    path_rule {
      paths   = ["/generator", "/generator/*"]
      service = google_compute_backend_service.services["generator-service"].id
    }

    path_rule {
      paths   = ["/deployment", "/deployment/*", "/deploy", "/deploy/*"]
      service = google_compute_backend_service.services["deployment-service"].id
    }
  }

  # Path matcher for agent proxy
  path_matcher {
    name            = "agent-paths"
    default_service = google_compute_backend_service.services["proxy-service"].id
  }
}

# HTTPS target proxy
resource "google_compute_target_https_proxy" "main" {
  name    = "${local.resource_prefix}adk-build-https-proxy"
  project = local.project_id
  url_map = google_compute_url_map.main.id

  ssl_certificates = [
    google_compute_managed_ssl_certificate.main.id
  ]
}

# Global forwarding rule
resource "google_compute_global_forwarding_rule" "main" {
  name                  = "${local.resource_prefix}adk-build-https-rule"
  project               = local.project_id
  ip_protocol           = "TCP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  port_range            = "443"
  target                = google_compute_target_https_proxy.main.id
  ip_address            = google_compute_global_address.main.id
  labels                = local.common_labels
}

# HTTP to HTTPS redirect
resource "google_compute_url_map" "http_redirect" {
  name    = "${local.resource_prefix}adk-build-http-redirect"
  project = local.project_id

  default_url_redirect {
    strip_query            = false
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    https_redirect         = true
  }
}

resource "google_compute_target_http_proxy" "http_redirect" {
  name    = "${local.resource_prefix}adk-build-http-redirect-proxy"
  project = local.project_id
  url_map = google_compute_url_map.http_redirect.id
}

resource "google_compute_global_forwarding_rule" "http_redirect" {
  name                  = "${local.resource_prefix}adk-build-http-redirect-rule"
  project               = local.project_id
  ip_protocol           = "TCP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  port_range            = "80"
  target                = google_compute_target_http_proxy.http_redirect.id
  ip_address            = google_compute_global_address.main.id
  labels                = local.common_labels
}

# ============================================================================
# PHASE 6: IAP CONFIGURATION
# ============================================================================

# NOTE: We use Google-managed OAuth clients (modern best practice)
# No need to create google_iap_brand or google_iap_client resources

# IAP resources removed - using public endpoints with application-level auth for MVP

# ============================================================================
# PHASE 7: CLOUD TASKS
# ============================================================================

# Service account for Cloud Tasks to invoke Cloud Run
resource "google_service_account" "cloud_tasks_invoker" {
  count = var.enable_cloud_tasks ? 1 : 0

  account_id   = "${local.resource_prefix}cloud-tasks-invoker"
  display_name = "Cloud Tasks Invoker for BuildWorker"
  project      = local.project_id
}

# Grant Cloud Tasks invoker permission to invoke BuildWorker
resource "google_cloud_run_service_iam_member" "cloud_tasks_invoker" {
  count = var.enable_cloud_tasks ? 1 : 0

  project  = google_cloud_run_v2_service.services["build-worker"].project
  location = google_cloud_run_v2_service.services["build-worker"].location
  service  = google_cloud_run_v2_service.services["build-worker"].name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.cloud_tasks_invoker[0].email}"
}

resource "google_cloud_tasks_queue" "deployment_queue" {
  count = var.enable_cloud_tasks ? 1 : 0

  name     = "${local.resource_prefix}deployment-queue"
  location = local.region
  project  = local.project_id

  rate_limits {
    max_dispatches_per_second = 10
    max_concurrent_dispatches = 100
  }

  retry_config {
    max_attempts       = 5
    max_retry_duration = "3600s"
    min_backoff        = "10s"
    max_backoff        = "300s"
    max_doublings      = 3
  }

  depends_on = [
    google_project_service.required_apis["cloudtasks.googleapis.com"]
  ]
}

# ============================================================================
# PHASE 8: FIRESTORE
# ============================================================================

# Firestore is already created at project level, just ensure it's configured
# Note: Firestore database data source doesn't exist in provider
# The database is expected to be pre-created at project level
# data "google_firestore_database" "main" {
#   project     = local.project_id
#   database_id = "(default)"
# }

# ============================================================================
# OUTPUTS
# ============================================================================

output "load_balancer_ip" {
  value       = google_compute_global_address.main.address
  description = "The static IP address of the load balancer"
}

output "frontend_url" {
  value       = "https://${var.domain_names.main}"
  description = "The frontend URL"
}

output "api_url" {
  value       = "https://${var.domain_names.api}"
  description = "The API URL"
}

output "agent_url" {
  value       = "https://${var.domain_names.agent}"
  description = "The agent proxy URL"
}

output "cloud_run_urls" {
  value = {
    for name, service in google_cloud_run_v2_service.services :
    name => service.uri
  }
  description = "Direct Cloud Run URLs for each service"
}