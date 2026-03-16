terraform {
  backend "gcs" {
    bucket  = "adk-build-prod-tfstate-bd7529e2"
    prefix  = "terraform/state/production"
  }
}