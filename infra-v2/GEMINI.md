# GEMINI.md: Your AI Assistant for the ADK.Build Infrastructure

This document provides a comprehensive overview of the ADK.Build infrastructure project, designed to be used as a primary context source for Gemini.

## Project Overview

This is a Terraform project responsible for defining, deploying, and managing the Google Cloud Platform (GCP) infrastructure for the **ADK.Build** platform. The infrastructure hosts a frontend application and a suite of backend microservices.

The project enforces a strict, multi-environment strategy to ensure stability and reliability, with separate infrastructure for `development`, `staging`, and `production`.

### Key Technologies

*   **Terraform**: Used to define and manage infrastructure as code.
*   **Google Cloud Platform (GCP)**: The target cloud environment.

### Architecture

The infrastructure is designed with a focus on security and scalability:

*   **Environments**: The project is divided into three distinct environments, each with its own Terraform workspace and GCP resources:
    *   `dev`: For rapid iteration and testing.
    *   `staging`: For production-like validation.
    *   `production`: The live customer-facing environment.
*   **Load Balancing**: A **Global HTTPS Load Balancer** acts as the single entry point for all user traffic.
*   **Security**: Backend services are protected by **Identity-Aware Proxy (IAP)**, ensuring a Zero Trust security model.
*   **Compute**: Services are deployed as serverless containers using **Google Cloud Run**.
*   **State Management**: Terraform state is securely stored in separate Google Cloud Storage buckets with locking enabled for each environment.

## Repository Structure

The repository is organized to separate concerns and promote reusability:

```
adk-build-infra-v2/
├── environments/
│   ├── dev/
│   │   ├── terraform.tfvars
│   │   └── backend.tf
│   ├── staging/
│   │   ├── terraform.tfvars
│   │   └── backend.tf
│   └── production/
│       ├── terraform.tfvars
│       └── backend.tf
├── modules/
│   ├── backend-services/
│   ├── cloud-run-service/
│   └── ... (other reusable modules)
├── main.tf
├── security.tf
├── variables.tf
├── versions.tf
└── README.md
```

### Key Files

| File | Purpose |
| :--- | :--- |
| `main.tf` | Defines the core infrastructure resources, including Cloud Run services and the load balancer. |
| `security.tf` | Configures security components like IAP, Cloud Armor, and monitoring. |
| `variables.tf` | Declares input variables for configuring the infrastructure. |
| `environments/` | Contains environment-specific variable definitions (`.tfvars`) and backend configurations. |
| `modules/` | Contains reusable Terraform modules for creating resources like Cloud Run services. |

## Deployment Workflow

The project follows a strict Git-based workflow to promote safety and collaboration. Changes are promoted through branches corresponding to the environments.

1.  **Development (`develop` branch)**:
    *   Make changes and test them in the `dev` workspace.
    *   Run `terraform plan` and `terraform apply` manually.

2.  **Staging (`staging` branch)**:
    *   Create a pull request from `develop` to `staging`.
    *   Upon merge, changes are automatically applied to the `staging` environment.

3.  **Production (`main` branch)**:
    *   Create a pull request from `staging` to `main`.
    *   Requires manual review and approval before a manual `terraform apply`.

### Key Commands

*   **Select Workspace**: `terraform workspace select <dev|staging|production>`
*   **Plan Changes**: `terraform plan -out=<env>.tfplan`
*   **Apply Changes**: `terraform apply <env>.tfplan`

## Development Conventions

*   **Branching**: All work must be done in feature branches off of `develop`. Direct commits to `staging` or `main` are prohibited.
*   **Code Style**: Use `terraform fmt` to ensure consistent formatting.
*   **Validation**: Use `terraform validate`, `tflint`, and `tfsec` for automated checks before committing.
*   **Pull Requests**: All pull requests must be reviewed and approved before merging. Production deployments require CTO approval.
