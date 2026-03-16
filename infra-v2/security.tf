# ============================================================================
# SECURITY & INTEROPERABILITY COMPONENTS
# ============================================================================

# ----------------------------------------------------------------------------
# Cloud Armor Security Policy (DDoS Protection & WAF)
# ----------------------------------------------------------------------------
resource "google_compute_security_policy" "main" {
  count       = var.enable_security_policy ? 1 : 0
  name        = "${var.environment}-security-policy"
  description = "Cloud Armor security policy with DDoS protection and rate limiting"

  # Default rule - allow traffic
  rule {
    action   = "allow"
    priority = 2147483647
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    description = "Default allow rule"
  }

  # Rate limiting rule - prevent abuse
  rule {
    action   = "rate_based_ban"
    priority = 1000
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    rate_limit_options {
      conform_action = "allow"
      exceed_action  = "deny(429)"
      rate_limit_threshold {
        count        = 100
        interval_sec = 60
      }
      ban_duration_sec = 600  # Ban for 10 minutes
    }
    description = "Rate limiting - 100 requests per minute"
  }

  # Block known bad IPs (example)
  rule {
    action   = "deny(403)"
    priority = 100
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["45.159.248.0/24", "45.159.249.0/24"]  # Example bad IP ranges
      }
    }
    description = "Block known malicious IPs"
  }

  # Adaptive Protection (auto-learning DDoS protection)
  adaptive_protection_config {
    layer_7_ddos_defense_config {
      enable = true
    }
  }
}

# ----------------------------------------------------------------------------
# Artifact Registry Repositories
# ----------------------------------------------------------------------------
resource "google_artifact_registry_repository" "gateway" {
  count         = var.environment == "production" ? 1 : 0
  location      = var.region
  repository_id = "adk-build-gateway"
  description   = "Docker repository for backend services"
  format        = "DOCKER"
  
  cleanup_policy_dry_run = false
  cleanup_policies {
    id     = "keep-recent-versions"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  labels = var.labels
}

resource "google_artifact_registry_repository" "frontend" {
  count         = var.environment == "production" ? 1 : 0
  location      = var.region
  repository_id = "adk-build-frontend"
  description   = "Docker repository for frontend application"
  format        = "DOCKER"
  
  cleanup_policy_dry_run = false
  cleanup_policies {
    id     = "keep-recent-versions"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  labels = var.labels
}

# ----------------------------------------------------------------------------
# Storage Buckets for Backups and Artifacts
# ----------------------------------------------------------------------------
resource "google_storage_bucket" "backups" {
  name          = "${var.project_id}-backups-${var.environment}"
  location      = var.region
  force_destroy = var.environment != "production"
  
  uniform_bucket_level_access = true
  
  versioning {
    enabled = true
  }
  
  lifecycle_rule {
    condition {
      age = var.environment == "production" ? 90 : 7  # Keep backups longer in prod
    }
    action {
      type = "Delete"
    }
  }

  labels = var.labels
}

# ----------------------------------------------------------------------------
# Secret Manager for API Keys (placeholder for future use)
# ----------------------------------------------------------------------------
resource "google_secret_manager_secret" "api_keys" {
  count     = var.environment == "production" ? 1 : 0
  secret_id = "adk-api-keys"
  
  replication {
    auto {}
  }

  labels = var.labels
}

# ----------------------------------------------------------------------------
# Monitoring & Alerting
# ----------------------------------------------------------------------------
resource "google_monitoring_uptime_check_config" "frontend" {
  count        = var.environment == "production" ? 1 : 0
  display_name = "Frontend Uptime Check"
  timeout      = "10s"
  period       = "60s"  # Check every minute

  http_check {
    path         = "/"
    port         = "443"
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = var.domain_names.main
    }
  }

  selected_regions = ["USA"]
}

resource "google_monitoring_alert_policy" "high_latency" {
  count        = var.environment == "production" ? 1 : 0
  display_name = "High Latency Alert"
  combiner     = "OR"
  
  conditions {
    display_name = "Response latency > 2s"
    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND metric.type = \"run.googleapis.com/request_latencies\""
      duration        = "60s"
      comparison      = "COMPARISON_GT"
      threshold_value = 2000  # 2 seconds in milliseconds
      
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_PERCENTILE_95"
      }
    }
  }

  notification_channels = []  # Add your notification channels here

  documentation {
    content   = "The 95th percentile latency has exceeded 2 seconds."
    mime_type = "text/markdown"
  }
}

# Note: Cloud Tasks IAM binding is already in main.tf

# ----------------------------------------------------------------------------
# API Gateway for Rate Limiting (Optional - Requires OpenAPI spec)
# ----------------------------------------------------------------------------
# NOTE: API Gateway is disabled by default. To enable:
# 1. Set enable_api_gateway = true
# 2. Create templates/openapi.yaml.tpl with your API specification
# This provides advanced rate limiting and API key management capabilities