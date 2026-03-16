# ADK.Build Infrastructure v2 - The Phoenix Rising 🔥

## Mission Statement
This is the **authoritative, golden source** for ADK.Build's GCP infrastructure. Built from lessons learned, with strict safeguards to prevent the chaos of v1.

## 🛡️ The Three-Branch Shield Strategy

We use a **three-branch protection model** to ensure infrastructure changes are tested and reviewed before reaching production:

```mermaid
graph LR
    develop --> staging
    staging --> main
    
    develop[develop<br/>Experimentation]
    staging[staging<br/>Validation]
    main[main<br/>Production]
```

### Branch Responsibilities

| Branch | Purpose | Terraform Workspace | GCP Resources | Deployment Method |
|--------|---------|-------------------|---------------|-------------------|
| **develop** | Rapid iteration, testing new features | `dev` | Prefixed with `dev-` | Manual `terraform apply` |
| **staging** | Production-like validation | `staging` | Prefixed with `staging-` | PR from develop → Auto-apply |
| **main** | Production infrastructure | `production` | Production resources | PR from staging → Manual approval |

### The Golden Rules 🏆

1. **NEVER commit directly to `main`** - Not even for "quick fixes"
2. **NEVER skip staging** - Every change must be validated
3. **ALWAYS run `terraform plan` before ANY apply**
4. **ALWAYS save plan files** for production applies
5. **NEVER use `terraform apply -auto-approve` in production**

## 🚀 Deployment Workflow

### Step 1: Development (develop branch)
```bash
git checkout develop
# Make your changes
terraform workspace select dev
terraform plan -out=dev.tfplan
terraform apply dev.tfplan
# Test thoroughly
git add .
git commit -m "feat(lb): add path-based routing"
git push origin develop
```

### Step 2: Staging Validation (staging branch)
```bash
# Create PR: develop → staging
gh pr create --base staging --head develop \
  --title "Deploy: Load balancer improvements" \
  --body "Tested in dev environment"

# After review and merge:
git checkout staging
git pull origin staging
terraform workspace select staging
terraform plan -out=staging.tfplan
# Review plan carefully
terraform apply staging.tfplan
# Run smoke tests
```

### Step 3: Production Deployment (main branch)
```bash
# Create PR: staging → main
gh pr create --base main --head staging \
  --title "PROD: Load balancer improvements" \
  --body "Validated in staging for 24 hours"

# After approval and merge:
git checkout main
git pull origin main
terraform workspace select production
terraform plan -out=production.tfplan
# MANDATORY: Team review of plan
terraform apply production.tfplan
# Monitor metrics for 30 minutes
```

## 🏗️ Repository Structure

```
adk-build-infra-v2/
├── environments/
│   ├── dev/
│   │   ├── terraform.tfvars      # Dev-specific variables
│   │   └── backend.tf            # Dev state backend
│   ├── staging/
│   │   ├── terraform.tfvars      # Staging-specific variables
│   │   └── backend.tf            # Staging state backend
│   └── production/
│       ├── terraform.tfvars      # Production variables
│       └── backend.tf            # Production state backend (ready)
├── main.tf                       # Core infrastructure (483 lines)
├── security.tf                   # Security & monitoring components
├── variables.tf                  # Input variables
├── outputs.tf                    # Output values  
├── DEPLOYMENT_CHECKLIST.md       # Step-by-step deployment guide
├── TERRAFORM_WORKFLOW.md         # Branch & workspace management
└── README.md                     # This file
```

### Key Infrastructure Files

| File | Purpose | Key Components |
|------|---------|----------------|
| **main.tf** | Core infrastructure | Cloud Run services, Load Balancer, NEGs, public endpoints |
| **security.tf** | Security layer | Cloud Armor, Monitoring, Artifact Registry, Backups |
| **variables.tf** | Configuration | Service definitions, environment settings |
| **DEPLOYMENT_CHECKLIST.md** | Deployment guide | Phased approach to avoid issues |
| **TERRAFORM_WORKFLOW.md** | Git/Terraform guide | Branch strategy and workspace usage |

## 🔐 Security Architecture

### Current Authentication Model (MVP)
The platform has **pivoted from IAP to public endpoints** with application-level authentication:

1. **Public Ingress**: All Cloud Run services configured with `INGRESS_TRAFFIC_ALL`
2. **Temporary Auth**: Services use pass-through middleware for MVP testing
3. **Future State**: Clerk JWT validation will be implemented at the application layer

### Service Communication
- **Frontend → Backend**: Direct HTTPS calls to Cloud Run URLs
- **Service → Service**: Using service account authentication
- **User Authentication**: Migrating to Clerk for centralized auth management

### State Locking
Each environment has its own state bucket with locking enabled:
- `gs://adk-build-tfstate-dev-{hash}`
- `gs://adk-build-tfstate-staging-{hash}`
- `gs://adk-build-tfstate-prod-{hash}`

### Required Reviews
- **develop → staging**: 1 reviewer required
- **staging → main**: 2 reviewers required + CTO approval

### Automated Checks (via Cloud Build)
1. `terraform fmt -check` - Code formatting
2. `terraform validate` - Syntax validation
3. `terraform plan` - Change preview
4. `tflint` - Best practices linting
5. `tfsec` - Security scanning

## 🚨 Emergency Procedures

### Rolling Back Production
```bash
# Option 1: Revert via Git
git checkout main
git revert HEAD --no-edit
git push origin main
terraform apply

# Option 2: State rollback (DANGEROUS)
terraform state pull > backup.tfstate
# Edit state file carefully
terraform state push backup.tfstate
```

### Break Glass Access
In case of emergency, CTO can bypass branch protection:
```bash
# Must be documented in incident report
git checkout main
# Make emergency fix
terraform apply -target=google_compute_firewall_rule.emergency
# Create retroactive PR for audit trail
```

## 📊 Monitoring Infrastructure Changes

All Terraform operations are logged to:
- **Cloud Logging**: `resource.type="terraform"`
- **Slack**: #infra-changes channel
- **Audit Trail**: Cloud Audit Logs

## 🎯 Current Deployment Status (Production - adk-build-prod)

**Last Updated**: December 24, 2024  
**Deployment Method**: Terraform Apply  
**Authentication Model**: Public endpoints (no IAP)

### Phase 1: Foundation ✅ COMPLETE
- ✅ Repository structure configured
- ✅ Terraform workspace: `production` active
- ✅ State backend: Configured for GCS
- ✅ Core modules defined in main.tf
- ✅ Environment variables: `environments/production/terraform.tfvars`

### Phase 2: Core Infrastructure ✅ COMPLETE
- ✅ **GCP APIs Enabled** (10 APIs activated)
  - compute, run, iam, firestore, cloudtasks, secretmanager
  - certificatemanager, networksecurity, serviceusage, cloudresourcemanager
  - Note: iap.googleapis.com removed (no longer used)
- ✅ **Service Accounts Created** (5 accounts with IAM roles)
  - frontend-sa (datastore.user, iam.serviceAccountTokenCreator)
  - generator-service-sa (datastore.user)
  - deployment-service-sa (datastore.user, cloudtasks.enqueuer)
  - build-worker-sa (datastore.user, aiplatform.user)
  - proxy-service-sa (datastore.user)

### Phase 3: Cloud Run Services ✅ COMPLETE
All services deployed with **public ingress** (`INGRESS_TRAFFIC_ALL`):
- ✅ **frontend** - https://frontend-47iouyjtvq-uc.a.run.app
- ✅ **generator-service** - https://generator-service-40102739311.us-central1.run.app
- ✅ **deployment-service** - https://deployment-service-40102739311.us-central1.run.app
- ✅ **build-worker** - https://build-worker-40102739311.us-central1.run.app
- ✅ **proxy-service** - https://proxy-service-40102739311.us-central1.run.app

### Phase 4: Load Balancer & Networking ✅ COMPLETE
- ✅ **Global IP Address**: `34.49.195.237` (adk-build-lb-ip)
- ✅ **SSL Certificate**: adk-build-unified-cert (ACTIVE)
  - Domains: www.adk.build, api.adk.build, agent.adk.build
- ✅ **Network Endpoint Groups (NEGs)**: All 5 services configured
- ✅ **Backend Services**: All 5 created with CORS headers
- ✅ **URL Maps**: Path-based routing configured
- ✅ **DNS Configuration**: All domains point to load balancer IP

### Phase 5: Authentication & Security 🔄 MIGRATING
- ❌ **IAP Configuration**: REMOVED (no longer used)
- ✅ **Public Endpoints**: All services accessible via HTTPS
- 🔄 **Clerk Integration**: In progress (application-level auth)
- ✅ **Service Accounts**: Configured for service-to-service communication

### Phase 6: Supporting Services ✅ COMPLETE
- ✅ **Cloud Tasks Queue**: deployment-queue configured
- ✅ **Firestore**: Using existing (default) database
- ✅ **Secret Manager**: API enabled for secrets management
- ✅ **Artifact Registry**: Docker repositories configured
- ✅ **Cloud Storage**: Backup bucket with retention policies
- ✅ **Monitoring & Alerting**: Uptime checks and latency alerts

## 📊 Resource Inventory

### Compute Resources
| Service | CPU | Memory | Min/Max Instances | Ingress | Status |
|---------|-----|--------|-------------------|---------|--------|
| frontend | 1 | 512Mi | 1/2 | Public | ✅ Running |
| generator-service | 1 | 512Mi | 0/2 | Public | ✅ Running |
| deployment-service | 1 | 512Mi | 0/2 | Public | ✅ Running |
| build-worker | 2 | 2Gi | 0/2 | Public | ✅ Running |
| proxy-service | 1 | 512Mi | 1/2 | Public | ✅ Running |

### Network Resources
| Resource | Name | Value/Status |
|----------|------|--------------|
| Global IP | adk-build-lb-ip | 34.49.195.237 ✅ |
| SSL Certificate | adk-build-unified-cert | ACTIVE ✅ |
| Load Balancer | adk-build-url-map | Configured ✅ |
| HTTP Redirect | adk-build-http-redirect | Active ✅ |
| CORS Headers | API Services | Configured ✅ |

## 🔄 Migration from IAP to Clerk

### What Changed
1. **Removed IAP**: All IAP configuration removed from Terraform
2. **Public Endpoints**: Services now use `INGRESS_TRAFFIC_ALL`
3. **Application Auth**: Authentication moved to application layer

### Migration Timeline
- ✅ **Phase 1**: Remove IAP from infrastructure (COMPLETE)
- ✅ **Phase 2**: Deploy services with public endpoints (COMPLETE)
- 🔄 **Phase 3**: Implement Clerk authentication (IN PROGRESS)
- ⏳ **Phase 4**: Enable Clerk validation in all services (PENDING)

## 🌍 Multi-Environment Architecture

### Environment Strategy
| Environment | Load Balancer | DNS Required | Access Method | Auth Model |
|-------------|--------------|--------------|---------------|------------|
| **Production** | ✅ Yes | ✅ Yes (*.adk.build) | Via Load Balancer | Clerk (planned) |
| **Staging** | ❌ No | ❌ No | Direct Cloud Run URLs | Basic auth |
| **Dev** | ❌ No | ❌ No | Direct Cloud Run URLs | No auth |

### Why No Load Balancer for Dev/Staging?
- **Cost Efficiency**: Load balancers cost ~$25/month each
- **Simplicity**: Direct Cloud Run URLs work perfectly for testing
- **Resource Isolation**: Service names are prefixed (dev-frontend, staging-frontend)
- **Quick Iteration**: No DNS/SSL certificate waiting

### Accessing Non-Production Environments
```bash
# Dev environment (direct Cloud Run URLs)
https://dev-frontend-[hash]-uc.a.run.app
https://dev-generator-service-[hash]-uc.a.run.app

# Staging environment (direct Cloud Run URLs)  
https://staging-frontend-[hash]-uc.a.run.app
https://staging-generator-service-[hash]-uc.a.run.app

# Production (via Load Balancer)
https://www.adk.build
https://api.adk.build
```

## 🐛 Known Issues & Resolutions

| Issue | Status | Resolution |
|-------|--------|------------|
| **IAP Removal** | ✅ Complete | Successfully migrated to public endpoints |
| **Authentication** | 🔄 In Progress | Implementing Clerk for user auth |
| **CORS Configuration** | ✅ Resolved | Headers configured in backend services |
| **SSL Certificates** | ✅ Active | All domains verified and active |

## 💡 Lessons from v1 Failure

1. **State drift kills** - Always reconcile state before changes
2. **Test in staging** - Production is not a testing ground
3. **Document everything** - Future you will thank present you
4. **Branch protection works** - Saved us from many disasters
5. **Incremental > Big Bang** - Small changes are easier to debug
6. **IAP complexity** - Application-level auth can be simpler and more flexible

## 🤝 Contributing

1. Clone the repository
2. Create feature branch from `develop`
3. Make changes with clear commits
4. Test in dev environment
5. Create PR with detailed description
6. Wait for reviews
7. Celebrate successful deployment! 🎉

## 📞 Support

- **Slack**: #adk-build-infra
- **On-Call**: Check PagerDuty schedule
- **Runbook**: See `/docs/runbook.md`
- **Break Glass**: Contact CTO directly

---

**Remember**: Every `terraform apply` in production is a commitment to our users. Treat it with the respect it deserves.

*"Move fast and break things" does not apply to infrastructure. Move deliberately and build things that last."*