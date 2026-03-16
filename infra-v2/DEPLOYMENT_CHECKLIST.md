# 🚀 ADK.Build Infrastructure v2 - Deployment Checklist

## Pre-Deployment Verification

### ✅ Phase 0: Prerequisites
- [ ] Verify GCP authentication: `gcloud auth list`
- [ ] Confirm project: `gcloud config get-value project` (should be `adk-build-prod`)
- [ ] Check existing resources won't conflict:
  ```bash
  gcloud compute addresses list --global
  gcloud compute ssl-certificates list
  gcloud compute backend-services list --global
  ```

### ✅ Phase 1: Initialize Terraform
```bash
cd /Users/mac/Dev/adk-build-prod-MONO/ADK-BUILD-PROD-WORKSPACE/adk-build-infra-v2
terraform init
terraform workspace new production || terraform workspace select production
```

### ✅ Phase 2: Validate Configuration
```bash
# Format check
terraform fmt -check

# Validate syntax
terraform validate

# Generate plan
terraform plan -var-file=environments/production/terraform.tfvars -out=production.tfplan
```

## 🎯 Deployment Steps

### Step 1: Enable APIs First (Separate Apply)
```bash
# Apply only API enablement first
terraform apply -target=google_project_service.required_apis -var-file=environments/production/terraform.tfvars
# Wait 2-3 minutes for APIs to propagate
```

### Step 2: Create Service Accounts & IAM
```bash
terraform apply \
  -target=google_service_account.cloud_run_services \
  -target=google_project_iam_member.cloud_run_sa_roles \
  -var-file=environments/production/terraform.tfvars
```

### Step 3: Deploy Cloud Run Services
```bash
# Deploy services one by one to avoid quota issues
terraform apply -target=google_cloud_run_v2_service.services[\"frontend\"] -var-file=environments/production/terraform.tfvars
terraform apply -target=google_cloud_run_v2_service.services[\"generator-service\"] -var-file=environments/production/terraform.tfvars
terraform apply -target=google_cloud_run_v2_service.services[\"deployment-service\"] -var-file=environments/production/terraform.tfvars
terraform apply -target=google_cloud_run_v2_service.services[\"build-worker\"] -var-file=environments/production/terraform.tfvars
terraform apply -target=google_cloud_run_v2_service.services[\"proxy-service\"] -var-file=environments/production/terraform.tfvars
```

### Step 4: Create Load Balancer Infrastructure
```bash
# Reserve IP and create SSL cert
terraform apply \
  -target=google_compute_global_address.main \
  -target=google_compute_managed_ssl_certificate.main \
  -var-file=environments/production/terraform.tfvars

# Note the IP address for DNS configuration
terraform output load_balancer_ip
```

### Step 5: Configure DNS (Manual)
**CRITICAL**: Update DNS records before proceeding
- [ ] Set A record for `www.adk.build` → Load balancer IP
- [ ] Set A record for `api.adk.build` → Load balancer IP  
- [ ] Set A record for `agent.adk.build` → Load balancer IP
- [ ] Wait for DNS propagation (use `nslookup` to verify)

### Step 6: Create Backend Services & NEGs
```bash
terraform apply \
  -target=google_compute_region_network_endpoint_group.cloud_run_negs \
  -target=google_compute_backend_service.services \
  -var-file=environments/production/terraform.tfvars
```

### Step 7: Setup IAP (if needed)
```bash
terraform apply \
  -target=google_iap_brand.main \
  -target=google_iap_client.main \
  -target=google_iap_web_backend_service_iam_member.iap_users \
  -var-file=environments/production/terraform.tfvars
```

### Step 8: Create URL Map & Load Balancer
```bash
terraform apply \
  -target=google_compute_url_map.main \
  -target=google_compute_target_https_proxy.main \
  -target=google_compute_global_forwarding_rule.main \
  -target=google_compute_url_map.http_redirect \
  -target=google_compute_target_http_proxy.http_redirect \
  -target=google_compute_global_forwarding_rule.http_redirect \
  -var-file=environments/production/terraform.tfvars
```

### Step 9: Deploy Supporting Services
```bash
terraform apply \
  -target=google_cloud_tasks_queue.deployment_queue \
  -var-file=environments/production/terraform.tfvars
```

### Step 10: Final Complete Apply
```bash
# Now run full apply to ensure everything is in sync
terraform apply -var-file=environments/production/terraform.tfvars
```

## 🧪 Post-Deployment Testing

### Test 1: DNS Resolution
```bash
nslookup www.adk.build
nslookup api.adk.build
nslookup agent.adk.build
# All should resolve to the load balancer IP
```

### Test 2: SSL Certificate Status
```bash
# Check certificate provisioning (can take up to 60 minutes)
gcloud compute ssl-certificates describe adk-build-unified-cert
# Look for: "status: ACTIVE"
```

### Test 3: HTTP to HTTPS Redirect
```bash
curl -I http://www.adk.build
# Should return 301 redirect to https://
```

### Test 4: Frontend Accessibility
```bash
curl -I https://www.adk.build
# Should return 200 OK (after SSL cert is active)
```

### Test 5: API Endpoints
```bash
# Test API endpoints (will return 403 if IAP is enabled and you're not authenticated)
curl -I https://api.adk.build/generator
curl -I https://api.adk.build/deployment
```

### Test 6: Cloud Run Direct Access
```bash
# Verify services are running
gcloud run services list --region=us-central1
```

## 🚨 Rollback Procedure

If something goes wrong:

### Option 1: Targeted Destroy
```bash
# Destroy only the problematic resource
terraform destroy -target=<resource_name> -var-file=environments/production/terraform.tfvars
```

### Option 2: Full Rollback
```bash
# Save current state
terraform state pull > backup-$(date +%Y%m%d-%H%M%S).tfstate

# Destroy everything (CAREFUL!)
terraform destroy -var-file=environments/production/terraform.tfvars
```

## 📊 Monitoring After Deployment

1. **SSL Certificate**: Monitor at Console > Network Services > Load Balancing > Certificates
2. **Load Balancer Health**: Console > Network Services > Load Balancing
3. **Cloud Run Metrics**: Console > Cloud Run > [Service] > Metrics
4. **Error Logs**: 
   ```bash
   gcloud logging read "severity>=ERROR" --limit=50
   ```

## ⏱️ Expected Timelines

- API enablement: 2-3 minutes
- Cloud Run deployment: 1-2 minutes per service
- Load balancer creation: 5-10 minutes
- SSL certificate provisioning: 15-60 minutes (Google-managed)
- DNS propagation: 5-30 minutes (depends on TTL)
- **Total time to fully operational**: 30-90 minutes

## 🎉 Success Criteria

- [ ] `https://www.adk.build` loads without SSL errors
- [ ] All Cloud Run services show as "Ready" 
- [ ] SSL certificate shows "ACTIVE" status
- [ ] HTTP automatically redirects to HTTPS
- [ ] No errors in Cloud Logging
- [ ] Load balancer shows healthy backends

## 📝 Notes

- The SSL certificate can take up to 60 minutes to become active
- During SSL provisioning, you may see SSL errors - this is normal
- If IAP is enabled, you'll need to be on the allowed users list to access services
- The frontend service should be publicly accessible even with IAP enabled

---

Once all success criteria are met, the infrastructure is ready for application deployment! 🚀