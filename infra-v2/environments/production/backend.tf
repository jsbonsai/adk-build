terraform {
  backend "gcs" {
    bucket  = "adk-build-prod-tfstate-bd7529e2"  # Existing bucket
    prefix  = "terraform/state/v2/production"
  }
}