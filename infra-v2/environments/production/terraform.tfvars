# Production Environment Configuration
environment = "production"
project_id  = "adk-build-prod"

# Production domains
domain_names = {
  main  = "www.adk.build"
  api   = "api.adk.build"
  agent = "agent.adk.build"
}

# IAP configuration for production
enable_iap = true
iap_allowed_users = [
  "YOUR_EMAIL@DOMAIN.COM",
  "YOUR_EMAIL@DOMAIN.COM"
]

# Production service configuration
cloud_run_services = {
  frontend = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 1  # Reduced for quota
    max_instances    = 2  # Reduced to stay within quota
    timeout_seconds  = 60
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      NODE_ENV = "production"
      NEXT_PUBLIC_API_URL = "https://api.adk.build"
    }
  }
  generator-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/generator-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 0
    max_instances    = 2  # Reduced to stay within quota
    timeout_seconds  = 60
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "production"
    }
  }
  deployment-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/deployment-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 0
    max_instances    = 2  # Reduced to stay within quota
    timeout_seconds  = 60
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "production"
    }
  }
  build-worker = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/build-worker:latest"
    cpu              = "2"
    memory           = "2Gi"
    min_instances    = 0
    max_instances    = 2  # Reduced to stay within quota
    timeout_seconds  = 600
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "production"
      VERTEX_AI_LOCATION = "us-central1"
    }
  }
  proxy-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/proxy-service:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 1  # Reduced for quota
    max_instances    = 2  # Reduced to stay within quota
    timeout_seconds  = 300
    ingress          = "internal-and-cloud-load-balancing"
    allow_public     = false
    environment_vars = {
      ENV = "production"
    }
  }
}

labels = {
  environment = "production"
  managed_by  = "terraform"
  repository  = "adk-build-infra-v2"
  team        = "platform"
}