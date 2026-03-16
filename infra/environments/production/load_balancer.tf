# Defines the Global Load Balancer, Unified SSL Certificate, and routing rules.

resource "google_compute_global_address" "ingress_ip" {
  project = var.project_id
  name    = "adk-build-prod-ip"
}

resource "google_compute_managed_ssl_certificate" "adk_build_unified_cert" {
  name = "adk-build-unified-cert"
  managed {
    domains = ["www.adk.build", "api.adk.build", "agent.adk.build"]
  }
}

# --- NEGs (Connectors to Cloud Run) ---

resource "google_compute_region_network_endpoint_group" "frontend_neg" {
  name                  = "adk-build-frontend-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  cloud_run {
    service = google_cloud_run_v2_service.frontend.name
  }
}

resource "google_compute_region_network_endpoint_group" "adk_generator_neg" {
  name                  = "adk-generator-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  cloud_run {
    service = google_cloud_run_v2_service.generator_service.name
  }
}

resource "google_compute_region_network_endpoint_group" "adk_deployment_neg" {
  name                  = "adk-deployment-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  cloud_run {
    service = google_cloud_run_v2_service.deployment_service.name
  }
}

resource "google_compute_region_network_endpoint_group" "adk_proxy_neg" {
  name                  = "adk-proxy-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  cloud_run {
    service = google_cloud_run_v2_service.proxy_service.name
  }
}

# --- Backend Services (LB Configuration with IAP enabled) ---

resource "google_compute_backend_service" "frontend_backend" {
  name                  = "adk-build-frontend-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  enable_cdn            = false # Incompatible with IAP
  backend {
    group = google_compute_region_network_endpoint_group.frontend_neg.id
  }
  iap {
    oauth2_client_id     = google_iap_client.adk_build_iap_client.client_id
    oauth2_client_secret = google_iap_client.adk_build_iap_client.secret
  }
}

resource "google_compute_backend_service" "generator_backend" {
  name                  = "adk-generator-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  backend {
    group = google_compute_region_network_endpoint_group.adk_generator_neg.id
  }
  iap {
    oauth2_client_id     = google_iap_client.adk_build_iap_client.client_id
    oauth2_client_secret = google_iap_client.adk_build_iap_client.secret
  }
}

resource "google_compute_backend_service" "deployment_backend" {
  name                  = "adk-deployment-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  backend {
    group = google_compute_region_network_endpoint_group.adk_deployment_neg.id
  }
  iap {
    oauth2_client_id     = google_iap_client.adk_build_iap_client.client_id
    oauth2_client_secret = google_iap_client.adk_build_iap_client.secret
  }
}

resource "google_compute_backend_service" "proxy_backend" {
  name                  = "adk-proxy-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  backend {
    group = google_compute_region_network_endpoint_group.adk_proxy_neg.id
  }
  iap {
    oauth2_client_id     = google_iap_client.adk_build_iap_client.client_id
    oauth2_client_secret = google_iap_client.adk_build_iap_client.secret
  }
}

# --- Routing ---

resource "google_compute_url_map" "ingress_map" {
  name = "adk-build-ingress-map"

  # A default service is required, even if all traffic is handled by host rules.
  # We will point it to the frontend as a safe default.
  default_service = google_compute_backend_service.frontend_backend.id

  host_rule {
    hosts        = ["www.adk.build"]
    path_matcher = "frontend-matcher"
  }
  host_rule {
    hosts        = ["api.adk.build"]
    path_matcher = "api-matcher"
  }
  host_rule {
    hosts        = ["agent.adk.build"]
    path_matcher = "agent-matcher"
  }
  
  path_matcher {
    name            = "frontend-matcher"
    default_service = google_compute_backend_service.frontend_backend.id
  }
  path_matcher {
    name            = "api-matcher"
    default_service = google_compute_backend_service.generator_backend.id
    path_rule {
      paths   = ["/api/v1/deploy"]
      service = google_compute_backend_service.deployment_backend.id
    }
  }
  path_matcher {
    name            = "agent-matcher"
    default_service = google_compute_backend_service.proxy_backend.id
  }
}

resource "google_compute_target_https_proxy" "ingress_proxy" {
  name             = "adk-build-prod-https-proxy"
  url_map          = google_compute_url_map.ingress_map.id
  ssl_certificates = [google_compute_managed_ssl_certificate.adk_build_unified_cert.id]
}

resource "google_compute_global_forwarding_rule" "ingress_rule" {
  name                  = "adk-build-ingress-forwarding-rule"
  target                = google_compute_target_https_proxy.ingress_proxy.id
  ip_address            = google_compute_global_address.ingress_ip.address
  port_range            = "443"
  load_balancing_scheme = "EXTERNAL_MANAGED"
}