# Staging Environment Configuration
environment = "staging"
project_id  = "adk-build-prod"  # Using same project for now

# Staging domains
domain_names = {
  main  = "staging.adk.build"
  api   = "api-staging.adk.build"
  agent = "agent-staging.adk.build"
}

# IAP configuration for staging
enable_iap = true
iap_allowed_users = [
  "YOUR_EMAIL@DOMAIN.COM",
  "YOUR_EMAIL@DOMAIN.COM"
]

# Staging service configuration (moderate resources)
cloud_run_services = {
  frontend = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 1
    max_instances    = 2
    timeout_seconds  = 60
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      NODE_ENV = "staging"
      NEXT_PUBLIC_API_URL = "https://api-staging.adk.build"
    }
  }
  generator-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/generator-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 0
    max_instances    = 2
    timeout_seconds  = 60
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "staging"
    }
  }
  deployment-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/deployment-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 0
    max_instances    = 2
    timeout_seconds  = 60
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "staging"
    }
  }
  build-worker = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/build-worker:latest"
    cpu              = "2"
    memory           = "2Gi"
    min_instances    = 0
    max_instances    = 2
    timeout_seconds  = 600
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "staging"
      VERTEX_AI_LOCATION = "us-central1"
    }
  }
  proxy-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/proxy-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 1
    max_instances    = 2
    timeout_seconds  = 300
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "staging"
    }
  }
}

labels = {
  environment = "staging"
  managed_by  = "terraform"
  repository  = "adk-build-infra-v2"
  team        = "platform"
}