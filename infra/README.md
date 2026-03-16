# ADK.Build Infrastructure - The Single Source of Truth

## Project Overview

This repository contains the **complete and authoritative Terraform Infrastructure as Code (IaC) definition** for the ADK.Build platform. Every GCP resource—from the global load balancer to the smallest IAM binding—is declared, versioned, and managed here. Manual changes to the production environment ("click-ops") are strictly forbidden.

## Live Architecture (As-Built)

The platform operates on a secure, scalable, and serverless-first model.

**Diagram:**
```
                           +---------------------------------+
                           |         Public Internet         |
                           +---------------------------------+
                                           | (HTTPS)
   +---------------------------------------+---------------------------------------+
   | DNS: www.adk.build                    | DNS: api.adk.build & agent.adk.build  |
   +---------------------------------------+---------------------------------------+
                                           |
              +----------------------------v-----------------------------+
              |  Google Cloud Global External HTTPS Load Balancer        |
              |  (Single Static IP, Unified Multi-Domain SSL Certificate)|
              +----------------------------|-----------------------------+
                                           |
              +----------------------------v-----------------------------+
              |  Identity-Aware Proxy (IAP) - AUTHENTICATION LAYER       |
              |  (Validates Google Identity & enforces IAM policies)     |
              +----------------------------|-----------------------------+
                                           |
+--------------------------------v------------------------------------+--------------------------------v-------------------------------------+
| Backend Service: "adk-build-frontend-backend"                      | Backend Services for API & Agents                                   |
+--------------------------------|------------------------------------+--------------------------------|-------------------------------------+
                                 |                                                                     |
                         +-------v--------+                                       +--------------------v--------------------+
                         | Serverless NEG |                                       | Serverless NEGs for each microservice |
                         +-------|--------+                                       +--------------------|--------------------+
                                 |                                                                     |
                         +-------v--------+                                       +--------------------v--------------------+
                         | Public Cloud Run|                                      | Private Cloud Run Microservices       |
                         | (adk-build-frontend) |                                 | (Generator, Deployment, BuildWorker, Proxy) |
                         +----------------+                                       +---------------------------------------+
```

### Core Components & The "Why"

| Component | Role & Configuration | Strategic Rationale ("The Why") |
| --------- | -------------------- | -------------------------------- |
| **Global HTTPS Load Balancer** | Single static IP serving `www`, `api`, and `agent` subdomains. Uses a single, unified, multi-domain (SAN) Google-managed SSL certificate. | **Simplicity & Reliability:** A single entry point simplifies DNS and security. The unified SAN certificate is the canonical solution to prevent SNI-related SSL errors. |
| **Identity-Aware Proxy (IAP)** | Secures all backend services. Enforces authentication via Google accounts and authorizes access based on IAM roles (`roles/iap.httpsResourceAccessor`). | **Zero-Trust Security:** The definitive, cost-effective solution for our `constraints/run.allowedIngress` policy. It provides robust, identity-based security at the edge, before traffic ever reaches our code. |
| **Private Cloud Run Services** | Our four backend microservices (`Generator`, `Deployment`, `BuildWorker`, `Proxy`) deployed as private services with ingress restricted to IAP. | **Security & Scalability:** Making services private creates a secure perimeter. The IAP service agent (`...gcp-sa-iap...`) is the *only* principal with `run.invoker` permission. |
| **Public Cloud Run Service (BFF)** | Our Next.js frontend (`adk-build-frontend`). Deployed as a public service, as it is the user-facing website. | **The Right Tool for the Job:** A public Cloud Run service is the correct target for a user-facing application protected by IAP. It allows IAP to handle the initial unauthenticated redirect to Google's sign-in page. |

## Repository Structure

The repository uses a clear, environment-focused layout:

```
adk-build-infra/
└── environments/
    └── production/
        ├── backend.tf              # Remote state configuration (GCS)
        ├── frontend.tf             # Defines the Next.js frontend service & its backend connection
        ├── iap.tf                  # IAP Brand and OAuth Client configuration
        ├── iam.tf                  # All IAM service accounts and bindings
        ├── load_balancer.tf        # The Global LB, URL Map, and SSL certificate
        ├── platform_services.tf    # The four private backend Cloud Run services
        ├── main.tf                 # Core provider configuration
        └── variables.tf            # Input variables
```

## Operational Guide

### Prerequisites

Before managing the infrastructure, ensure you have:

1. **Google Cloud SDK** installed and updated:
   ```bash
   gcloud version  # Should be >= 450.0.0
   ```

2. **Terraform** installed:
   ```bash
   terraform version  # Should be >= 1.5.0
   ```

3. **Proper IAM permissions** in the GCP project:
   - `roles/editor` (or equivalent granular permissions)
   - `roles/iam.serviceAccountAdmin`
   - `roles/storage.admin`
   - `roles/resourcemanager.projectIamAdmin`

### Step-by-Step Infrastructure Management

#### Step 1: Authentication and Project Setup

```bash
# Authenticate with Google Cloud (opens browser for authentication)
gcloud auth application-default login

# Set the active project
gcloud config set project adk-build-prod

# Verify you're working with the correct project
gcloud config get-value project
# Expected output: adk-build-prod
```

#### Step 2: Navigate to the Environment Directory

```bash
# Navigate to the production environment
cd environments/production

# Verify you're in the correct directory
pwd
# Should show: .../adk-build-infra/environments/production
```

#### Step 3: Initialize Terraform Backend

```bash
# Initialize Terraform - this MUST be run before any other Terraform commands
terraform init

# Expected output should include:
# - "Initializing the backend..."
# - "Successfully configured the backend "gcs"!"
# - "Terraform has been successfully initialized!"
```

#### Step 4: Preview Infrastructure Changes

**CRITICAL**: Always review changes before applying them. This is non-negotiable for production.

```bash
# Generate and review the execution plan
terraform plan

# Save the plan for later application (recommended for production)
terraform plan -out=production.tfplan

# Review the saved plan in detail
terraform show production.tfplan
```

#### Step 5: Apply Infrastructure Changes

After thoroughly reviewing the plan:

```bash
# Interactive apply (will show plan again and ask for confirmation)
terraform apply

# Apply a saved plan (recommended - skips the planning phase)
terraform apply production.tfplan

# Auto-approve (DANGEROUS - only for automation/CI)
terraform apply -auto-approve
```

#### Step 6: Verify Deployment

```bash
# Get outputs from the deployment
terraform output

# Show current state
terraform show

# List all resources in state
terraform state list

# Verify resources exist in GCP
gcloud run services list --region=us-central1
```

## State Management

### Remote State Configuration

The Terraform state is stored remotely in a Google Cloud Storage bucket with the following characteristics:

- **Bucket**: Configured in `backend.tf`
- **Location**: `us-central1` (same region as the infrastructure)
- **Versioning**: Enabled (maintains history of all state changes)
- **Encryption**: Google-managed encryption keys
- **Access**: Restricted to authorized service accounts and users only
- **Locking**: Prevents concurrent modifications through GCS-native locking

### State Management Best Practices

```bash
# NEVER commit state files to Git
# Ensure these are in .gitignore:
# *.tfstate
# *.tfstate.*
# .terraform/

# Create manual state backup before major changes
terraform state pull > backup-$(date +%Y%m%d-%H%M%S).tfstate

# Validate state consistency
terraform validate
terraform state list
```

## Security and Compliance

### Security Controls

1. **State Encryption**: All state files are encrypted at rest in GCS
2. **Access Control**: State bucket has strict IAM policies
3. **Identity-Aware Proxy (IAP)**: Enforces zero-trust, identity-based authentication for all incoming requests
4. **Network Security**: All backend services are private by default
5. **Service Accounts**: Each service has its own service account with minimal permissions
6. **Secret Management**: Sensitive values use Secret Manager, never stored in state
7. **Audit Logging**: All Terraform operations are logged to Cloud Audit Logs

### Compliance Requirements

- All changes must go through pull request review
- Production applies require approval from authorized team members
- Infrastructure changes are tracked in Git history
- State access is logged and audited

## Troubleshooting Guide

### Common Issues and Solutions

#### Issue: "Error acquiring the state lock"

```bash
# Solution: Force unlock (use carefully)
terraform force-unlock <LOCK_ID>
# The LOCK_ID is shown in the error message
```

#### Issue: "Resource already exists"

```bash
# Solution: Import the existing resource
terraform import [resource_address] [resource_id]

# Example:
terraform import google_cloud_run_service.frontend \
  projects/adk-build-prod/locations/us-central1/services/adk-build-frontend
```

#### Issue: Drift detected between state and reality

```bash
# Solution 1: Accept reality (update state to match actual resources)
terraform refresh

# Solution 2: Enforce desired state (update resources to match Terraform)
terraform apply
```

## CI/CD Integration

Infrastructure changes should follow this pipeline:

1. **Development Branch**:
   ```bash
   git checkout -b feature/update-service-config
   # Make changes
   terraform fmt  # Format code
   terraform validate  # Validate syntax
   ```

2. **Pull Request**:
   - Automated `terraform plan` runs
   - Required reviews from infrastructure team
   - All checks must pass

3. **Merge to Main**:
   - Triggers automated deployment
   - Runs `terraform apply` with saved plan
   - Posts results to monitoring

## Contributing

### Making Infrastructure Changes

1. Create feature branch from `main`
2. Make changes in appropriate files
3. Run `terraform fmt` to format code
4. Run `terraform validate` to check syntax
5. Run `terraform plan` to verify changes
6. Create PR with plan output
7. Get reviews from team
8. Merge to trigger deployment

### Code Standards

- Use consistent naming conventions
- Add comments for complex logic
- Group related resources
- Follow Terraform best practices
- Keep configurations DRY (Don't Repeat Yourself)

## Support and Contact

For issues or questions:

1. Check this README and Terraform documentation
2. Review [Google Cloud Terraform Provider Documentation](https://registry.terraform.io/providers/hashicorp/google/latest/docs)
3. Search existing issues in the repository
4. Contact the Platform Team

## License

Proprietary - ADK.Build Platform. All rights reserved.

---

**Remember**: This repository is the **SINGLE SOURCE OF TRUTH** for all infrastructure. Every change here directly affects the entire platform. Treat it with the respect and care it deserves.