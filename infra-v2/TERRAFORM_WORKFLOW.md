# Terraform Workflow Guide - Branch & Environment Management

## 🎯 How Terraform Works with Git Branches

### The Connection:
- **Git Branches** = Code versions (develop, staging, main)
- **Terraform Workspaces** = Infrastructure environments (dev, staging, production)
- **Backend State** = Separate state files for each environment

## 📋 Quick Reference

| Git Branch | Terraform Workspace | Environment | Backend State Path | Purpose |
|------------|-------------------|-------------|-------------------|---------|
| `develop` | `dev` | Development | `terraform/state/v2/dev` | Testing new features |
| `staging` | `staging` | Staging | `terraform/state/v2/staging` | Pre-production validation |
| `main` | `production` | Production | `terraform/state/v2/production` | Live infrastructure |

## 🔄 Complete Workflow Example

### 1️⃣ Starting New Development Work

```bash
# Switch to develop branch
git checkout develop
git pull origin develop

# Select dev workspace
terraform workspace select dev || terraform workspace new dev

# Plan changes using dev environment config
terraform plan -var-file=environments/dev/terraform.tfvars

# Apply to dev environment
terraform apply -var-file=environments/dev/terraform.tfvars

# Commit your code changes
git add .
git commit -m "feat: add new load balancer rule"
git push origin develop
```

### 2️⃣ Promoting to Staging

```bash
# Create PR from develop to staging (via GitHub UI or CLI)
gh pr create --base staging --head develop --title "Deploy to staging: New LB rule"

# After PR is merged, switch to staging
git checkout staging
git pull origin staging

# Select staging workspace
terraform workspace select staging || terraform workspace new staging

# Apply to staging environment
terraform plan -var-file=environments/staging/terraform.tfvars
terraform apply -var-file=environments/staging/terraform.tfvars

# Test in staging environment
# If issues found, fix in develop branch and repeat
```

### 3️⃣ Deploying to Production

```bash
# Create PR from staging to main (requires approval)
gh pr create --base main --head staging --title "PROD DEPLOY: New LB rule"

# After approval and merge
git checkout main
git pull origin main

# Select production workspace
terraform workspace select production || terraform workspace new production

# CAREFUL: Production deployment
terraform plan -var-file=environments/production/terraform.tfvars -out=prod.tfplan

# Review plan with team
# Apply the reviewed plan
terraform apply prod.tfplan
```

## 🔐 Migrating Current Local State to Remote (One-Time Setup)

Since you already have infrastructure deployed with local state, here's how to migrate:

```bash
# 1. First, backup your current state
cp terraform.tfstate terraform.tfstate.backup-$(date +%Y%m%d)

# 2. Initialize with the new backend
terraform init -backend-config=environments/production/backend.tf

# When prompted, type 'yes' to migrate state to GCS

# 3. Verify state was migrated
terraform state list

# 4. Remove local state file (now it's in GCS)
rm terraform.tfstate*
```

## 🌿 Working with Different Environments

### Checking Current Environment
```bash
# See current workspace
terraform workspace show

# List all workspaces
terraform workspace list

# See current git branch
git branch --show-current
```

### Switching Environments
```bash
# Switch to dev
git checkout develop
terraform workspace select dev
terraform apply -var-file=environments/dev/terraform.tfvars

# Switch to staging
git checkout staging
terraform workspace select staging
terraform apply -var-file=environments/staging/terraform.tfvars

# Switch to production
git checkout main
terraform workspace select production
terraform apply -var-file=environments/production/terraform.tfvars
```

## 🚨 Important Safety Rules

### ✅ DO:
- Always match git branch with terraform workspace
- Always use the correct var-file for the environment
- Always run `terraform plan` before `apply`
- Always backup state before major changes
- Always test in dev → staging → production

### ❌ DON'T:
- Don't use production workspace on develop branch
- Don't apply without reviewing the plan
- Don't skip environments (always go dev → staging → prod)
- Don't manually edit state files
- Don't ignore Terraform warnings

## 🔍 State Management Commands

### Viewing State
```bash
# List resources in current workspace
terraform state list

# Show specific resource
terraform state show google_compute_global_address.main

# Pull state to view (don't edit!)
terraform state pull > state-view.json
```

### Workspace Management
```bash
# Create new workspace
terraform workspace new feature-test

# Delete workspace (must switch away first)
terraform workspace select dev
terraform workspace delete feature-test
```

## 🆘 Troubleshooting

### State Lock Issues
```bash
# If state is locked (someone else is running terraform)
terraform force-unlock <LOCK_ID>
```

### State Conflicts
```bash
# Refresh state from actual infrastructure
terraform refresh -var-file=environments/production/terraform.tfvars

# Reimport a resource if needed
terraform import <resource_type>.<name> <resource_id>
```

### Rolling Back
```bash
# Option 1: Revert code and reapply
git revert <commit>
terraform apply -var-file=environments/production/terraform.tfvars

# Option 2: Use previous state (DANGEROUS)
terraform state pull > current.tfstate
# Edit carefully
terraform state push fixed.tfstate
```

## 📊 Current Status

### Production State Migration Status: ⏳ PENDING
- Current: Local state file
- Target: GCS backend (gs://adk-build-prod-tfstate-bd7529e2)
- Action: Run migration commands above after DNS is working

### Environment Setup: ✅ READY
- Dev environment: Configured
- Staging environment: Configured  
- Production environment: Configured

### Branch Protection: 🔄 TODO
Set up on GitHub:
- develop → staging: Require 1 approval
- staging → main: Require 2 approvals
- main: Protect from direct pushes

## 💡 Pro Tips

1. **Branch Naming**: Feature branches from develop: `feature/add-firewall-rule`
2. **Commit Messages**: Use conventional commits: `feat:`, `fix:`, `docs:`
3. **Plan Files**: Save production plans: `terraform plan -out=prod-$(date +%Y%m%d).tfplan`
4. **State Backups**: Before risky operations: `terraform state pull > backup.tfstate`
5. **Workspace Naming**: Match environment names exactly

## 🔗 Quick Commands Cheatsheet

```bash
# Dev deployment
git checkout develop && terraform workspace select dev && terraform apply -var-file=environments/dev/terraform.tfvars

# Staging deployment  
git checkout staging && terraform workspace select staging && terraform apply -var-file=environments/staging/terraform.tfvars

# Production deployment (BE CAREFUL!)
git checkout main && terraform workspace select production && terraform apply -var-file=environments/production/terraform.tfvars
```

Remember: **The git branch is for CODE versioning, Terraform workspace is for INFRASTRUCTURE separation!**