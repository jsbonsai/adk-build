# Development Environment Configuration
environment = "dev"
project_id  = "adk-build-prod"  # Using same project for now

# Development domains (you can set up subdomains later)
domain_names = {
  main  = "dev.adk.build"
  api   = "api-dev.adk.build"
  agent = "agent-dev.adk.build"
}

# IAP configuration for dev (optional, can be disabled)
enable_iap = false
iap_allowed_users = [
  "YOUR_EMAIL@DOMAIN.COM",
  "YOUR_EMAIL@DOMAIN.COM"
]

# Development service configuration (minimal resources)
cloud_run_services = {
  frontend = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest"
    cpu              = "0.5"
    memory           = "256Mi"
    min_instances    = 0
    max_instances    = 1
    timeout_seconds  = 60
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      NODE_ENV = "development"
      NEXT_PUBLIC_API_URL = "https://api-dev.adk.build"
    }
  }
  generator-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/generator-service:latest"
    cpu              = "0.5"
    memory           = "256Mi"
    min_instances    = 0
    max_instances    = 1
    timeout_seconds  = 60
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      ENV = "development"
    }
  }
  deployment-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/deployment-service:latest"
    cpu              = "0.5"
    memory           = "256Mi"
    min_instances    = 0
    max_instances    = 1
    timeout_seconds  = 60
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      ENV = "development"
    }
  }
  build-worker = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/build-worker:latest"
    cpu              = "1"
    memory           = "512Mi"
    min_instances    = 0
    max_instances    = 1
    timeout_seconds  = 600
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      ENV = "development"
      VERTEX_AI_LOCATION = "us-central1"
    }
  }
  proxy-service = {
    image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/proxy-service:latest"
    cpu              = "0.5"
    memory           = "256Mi"
    min_instances    = 0
    max_instances    = 1
    timeout_seconds  = 300
    ingress          = "all"
    allow_public     = true
    environment_vars = {
      ENV = "development"
    }
  }
}

labels = {
  environment = "dev"
  managed_by  = "terraform"
  repository  = "adk-build-infra-v2"
  team        = "platform"
}