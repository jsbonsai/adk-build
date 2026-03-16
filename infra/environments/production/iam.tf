# Defines all Service Accounts and IAM bindings for the platform.

data "google_project" "project" {}

# --- Service Accounts ---

resource "google_service_account" "generator_service" {
  project      = var.project_id
  account_id   = "generator-service"
  display_name = "ADK Build Generator Service"
}

resource "google_service_account" "deployment_service" {
  project      = var.project_id
  account_id   = "deployment-service"
  display_name = "ADK Build Deployment Service"
}

resource "google_service_account" "build_worker" {
  project      = var.project_id
  account_id   = "build-worker"
  display_name = "ADK Build Worker Service"
}

resource "google_service_account" "proxy_service" {
  project      = var.project_id
  account_id   = "proxy-service"
  display_name = "ADK Build Proxy Service"
}

# --- IAP Configuration ---

resource "google_iap_brand" "adk_build_brand" {
  project           = var.project_id
  support_email     = "user:${var.iap_support_email}"
  application_title = "ADK.Build Platform"
}

resource "google_iap_client" "adk_build_iap_client" {
  display_name = "ADK.Build IAP Client"
  brand        = google_iap_brand.adk_build_brand.name
}

# --- IAP Permissions ---

# Grant the IAP service agent the permission to invoke ALL our private microservices.
resource "google_cloud_run_v2_service_iam_member" "generator_iap_invoker" {
  project  = google_cloud_run_v2_service.generator_service.project
  location = google_cloud_run_v2_service.generator_service.location
  name     = google_cloud_run_v2_service.generator_service.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.project.number}@gcp-sa-iap.iam.gserviceaccount.com"
}

resource "google_cloud_run_v2_service_iam_member" "deployment_iap_invoker" {
  project  = google_cloud_run_v2_service.deployment_service.project
  location = google_cloud_run_v2_service.deployment_service.location
  name     = google_cloud_run_v2_service.deployment_service.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.project.number}@gcp-sa-iap.iam.gserviceaccount.com"
}

resource "google_cloud_run_v2_service_iam_member" "build_worker_iap_invoker" {
  project  = google_cloud_run_v2_service.build_worker.project
  location = google_cloud_run_v2_service.build_worker.location
  name     = google_cloud_run_v2_service.build_worker.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.project.number}@gcp-sa-iap.iam.gserviceaccount.com"
}

resource "google_cloud_run_v2_service_iam_member" "proxy_iap_invoker" {
  project  = google_cloud_run_v2_service.proxy_service.project
  location = google_cloud_run_v2_service.proxy_service.location
  name     = google_cloud_run_v2_service.proxy_service.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.project.number}@gcp-sa-iap.iam.gserviceaccount.com"
}