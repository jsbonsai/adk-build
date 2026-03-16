variable "project_id" {
  description = "GCP project ID"
  type        = string
  default     = "adk-build-prod"
}

variable "region" {
  description = "Default GCP region"
  type        = string
  default     = "us-central1"
}

# Deployment Service configuration
variable "deployment_service_min_instances" {
  description = "Minimum instances for Deployment Service"
  type        = number
  default     = 1
}

variable "deployment_service_max_instances" {
  description = "Maximum instances for Deployment Service"
  type        = number
  default     = 10
}

# Build Worker configuration
variable "build_worker_max_instances" {
  description = "Maximum instances for Build Worker"
  type        = number
  default     = 5
}

# Proxy Service configuration
variable "proxy_service_min_instances" {
  description = "Minimum instances for Proxy Service"
  type        = number
  default     = 1
}

variable "proxy_service_max_instances" {
  description = "Maximum instances for Proxy Service"
  type        = number
  default     = 20
}

# Generator Service configuration
variable "generator_service_min_instances" {
  description = "Minimum instances for Generator Service"
  type        = number
  default     = 0
}

variable "generator_service_max_instances" {
  description = "Maximum instances for Generator Service"
  type        = number
  default     = 10
}

variable "iap_support_email" {
  description = "The support email address for the IAP OAuth consent screen."
  type        = string
  default     = "js@xhelp.ai" # Or your preferred support email
}