variable "project_id" {
  description = "The GCP project ID"
  type        = string
  default     = "adk-build-prod"
}

variable "project_number" {
  description = "The GCP project number"
  type        = string
  default     = "40102739311"
}

variable "region" {
  description = "The default GCP region"
  type        = string
  default     = "us-central1"
}

variable "environment" {
  description = "Environment name (dev, staging, production)"
  type        = string
  validation {
    condition     = contains(["dev", "staging", "production"], var.environment)
    error_message = "Environment must be dev, staging, or production"
  }
}

variable "domain_names" {
  description = "Domain names for the platform"
  type = object({
    main  = string
    api   = string
    agent = string
  })
  default = {
    main  = "www.adk.build"
    api   = "api.adk.build"
    agent = "agent.adk.build"
  }
}

# IAP variables removed - using public endpoints with application-level auth for MVP

variable "cloud_run_services" {
  description = "Configuration for Cloud Run services"
  type = map(object({
    image            = string
    cpu              = string
    memory           = string
    min_instances    = number
    max_instances    = number
    timeout_seconds  = number
    ingress          = string
    allow_public     = bool
    environment_vars = map(string)
  }))
  default = {
    frontend = {
      image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest"
      cpu              = "1"
      memory           = "512Mi"
      min_instances    = 1
      max_instances    = 100
      timeout_seconds  = 60
      ingress          = "all"
      allow_public     = true
      environment_vars = {}
    }
    generator-service = {
      image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/generator-service:latest"
      cpu              = "1"
      memory           = "1Gi"
      min_instances    = 0
      max_instances    = 50
      timeout_seconds  = 60
      ingress          = "internal-and-cloud-load-balancing"
      allow_public     = false
      environment_vars = {}
    }
    deployment-service = {
      image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/deployment-service:latest"
      cpu              = "1"
      memory           = "512Mi"
      min_instances    = 0
      max_instances    = 50
      timeout_seconds  = 60
      ingress          = "internal-and-cloud-load-balancing"
      allow_public     = false
      environment_vars = {}
    }
    build-worker = {
      image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/build-worker:latest"
      cpu              = "2"
      memory           = "4Gi"
      min_instances    = 0
      max_instances    = 20
      timeout_seconds  = 600
      ingress          = "internal-and-cloud-load-balancing"
      allow_public     = false
      environment_vars = {}
    }
    proxy-service = {
      image            = "us-central1-docker.pkg.dev/adk-build-prod/adk-build-gateway/proxy-service:latest"
      cpu              = "1"
      memory           = "1Gi"
      min_instances    = 1
      max_instances    = 100
      timeout_seconds  = 300
      ingress          = "internal-and-cloud-load-balancing"
      allow_public     = false
      environment_vars = {}
    }
  }
}

variable "enable_cloud_tasks" {
  description = "Enable Cloud Tasks for async processing"
  type        = bool
  default     = true
}

variable "enable_firestore" {
  description = "Enable Firestore database"
  type        = bool
  default     = true
}

variable "labels" {
  description = "Labels to apply to all resources"
  type        = map(string)
  default = {
    managed_by = "terraform"
    repository = "adk-build-infra-v2"
  }
}

variable "enable_security_policy" {
  description = "Whether to enable Cloud Armor security policy"
  type        = bool
  default     = false  # Disabled due to quota limitations
}

variable "enable_api_gateway" {
  description = "Whether to enable API Gateway for rate limiting"
  type        = bool
  default     = false
}