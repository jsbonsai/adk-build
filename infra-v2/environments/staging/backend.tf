# Staging backend configuration
# This stores the Terraform state for the staging environment
terraform {
  backend "gcs" {
    bucket  = "adk-build-tfstate-prod"  # Using same bucket with different prefix
    prefix  = "terraform/state/v2/staging"
  }
}