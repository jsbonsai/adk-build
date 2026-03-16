# ====================================================================
# Global Application Load Balancer Configuration
# ====================================================================
# This file configures the Global External Application Load Balancer
# that serves as the single entry point for both API Gateway domains:
# - api.adk.build → Platform API Gateway
# - agent.adk.build → Agents API Gateway
# ====================================================================

# --------------------------------------------------------------------
# SSL Certificates (Managed by Google)
# --------------------------------------------------------------------

# SSL Certificate for api.adk.build
resource "google_compute_managed_ssl_certificate" "api_cert" {
  name = "adk-build-api-cert"
  
  managed {
    domains = ["api.adk.build"]
  }
}

# SSL Certificate for agent.adk.build
resource "google_compute_managed_ssl_certificate" "agent_cert" {
  name = "adk-build-agent-cert"
  
  managed {
    domains = ["agent.adk.build"]
  }
}

# --------------------------------------------------------------------
# Reserved Static IP Address
# --------------------------------------------------------------------

resource "google_compute_global_address" "lb_ip" {
  name         = "adk-build-prod-lb-ip"
  address_type = "EXTERNAL"
  ip_version   = "IPV4"
}

# --------------------------------------------------------------------
# Backend Services (Serverless NEGs for API Gateways)
# --------------------------------------------------------------------

# Backend Service for Platform API Gateway
resource "google_compute_backend_service" "platform_api_backend" {
  name                  = "adk-build-platform-api-backend"
  protocol              = "HTTPS"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  
  backend {
    group = google_compute_region_network_endpoint_group.platform_api_neg.id
  }
  
  depends_on = [google_compute_region_network_endpoint_group.platform_api_neg]
}

# Backend Service for Agents API Gateway
resource "google_compute_backend_service" "agents_api_backend" {
  name                  = "adk-build-agents-api-backend"
  protocol              = "HTTPS"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  
  backend {
    group = google_compute_region_network_endpoint_group.agents_api_neg.id
  }
  
  depends_on = [google_compute_region_network_endpoint_group.agents_api_neg]
}

# --------------------------------------------------------------------
# Serverless Network Endpoint Groups (NEGs)
# --------------------------------------------------------------------

# NEG for Platform API Gateway
resource "google_compute_region_network_endpoint_group" "platform_api_neg" {
  name                  = "adk-build-platform-api-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  
  api_gateway {
    api = google_api_gateway_api.platform_api.api_id
  }
  
  depends_on = [google_api_gateway_gateway.platform_gateway]
}

# NEG for Agents API Gateway
resource "google_compute_region_network_endpoint_group" "agents_api_neg" {
  name                  = "adk-build-agents-api-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  
  api_gateway {
    api = google_api_gateway_api.agents_api.api_id
  }
  
  depends_on = [google_api_gateway_gateway.agents_gateway]
}

# --------------------------------------------------------------------
# URL Map (Host-based Routing)
# --------------------------------------------------------------------

resource "google_compute_url_map" "lb_url_map" {
  name            = "adk-build-prod-url-map"
  default_service = google_compute_backend_service.platform_api_backend.id
  
  # Route api.adk.build to Platform API Gateway
  host_rule {
    hosts        = ["api.adk.build"]
    path_matcher = "platform-api-paths"
  }
  
  path_matcher {
    name            = "platform-api-paths"
    default_service = google_compute_backend_service.platform_api_backend.id
  }
  
  # Route agent.adk.build to Agents API Gateway
  host_rule {
    hosts        = ["agent.adk.build"]
    path_matcher = "agents-api-paths"
  }
  
  path_matcher {
    name            = "agents-api-paths"
    default_service = google_compute_backend_service.agents_api_backend.id
  }
}

# --------------------------------------------------------------------
# HTTPS Proxy (CRITICAL: Multi-domain SSL Configuration)
# --------------------------------------------------------------------

resource "google_compute_target_https_proxy" "lb_https_proxy" {
  name    = "adk-build-prod-https-proxy"
  url_map = google_compute_url_map.lb_url_map.id
  
  # CRITICAL FIX: Explicitly list both SSL certificates as an array
  # This ensures both api.adk.build and agent.adk.build domains
  # are properly covered by SSL certificates
  ssl_certificates = [
    google_compute_managed_ssl_certificate.api_cert.id,
    google_compute_managed_ssl_certificate.agent_cert.id
  ]
}

# --------------------------------------------------------------------
# Global Forwarding Rule (Load Balancer Frontend)
# --------------------------------------------------------------------

resource "google_compute_global_forwarding_rule" "lb_forwarding_rule" {
  name                  = "adk-build-prod-https-lb"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  ip_protocol           = "TCP"
  port_range            = "443"
  target                = google_compute_target_https_proxy.lb_https_proxy.id
  ip_address            = google_compute_global_address.lb_ip.id
}

# --------------------------------------------------------------------
# HTTP to HTTPS Redirect
# --------------------------------------------------------------------

# URL map for HTTP redirect
resource "google_compute_url_map" "http_redirect" {
  name = "adk-build-http-redirect"
  
  default_url_redirect {
    https_redirect         = true
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    strip_query            = false
  }
}

# HTTP proxy for redirect
resource "google_compute_target_http_proxy" "http_redirect_proxy" {
  name    = "adk-build-http-redirect-proxy"
  url_map = google_compute_url_map.http_redirect.id
}

# HTTP forwarding rule for redirect
resource "google_compute_global_forwarding_rule" "http_redirect_rule" {
  name                  = "adk-build-http-redirect-lb"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  ip_protocol           = "TCP"
  port_range            = "80"
  target                = google_compute_target_http_proxy.http_redirect_proxy.id
  ip_address            = google_compute_global_address.lb_ip.id
}

# --------------------------------------------------------------------
# Outputs
# --------------------------------------------------------------------

output "load_balancer_ip" {
  value       = google_compute_global_address.lb_ip.address
  description = "The static IP address of the load balancer"
}

output "load_balancer_dns_instructions" {
  value = <<-EOT
    Configure your DNS records as follows:
    
    api.adk.build    → A record → ${google_compute_global_address.lb_ip.address}
    agent.adk.build  → A record → ${google_compute_global_address.lb_ip.address}
    
    SSL certificates will be automatically provisioned once DNS propagates.
  EOT
  description = "Instructions for configuring DNS records"
}