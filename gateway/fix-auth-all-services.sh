#!/bin/bash
# Fix authentication in all services to support both IAP and Cloud Run auth

echo "🔧 Fixing authentication middleware in all services..."

# Services to update
SERVICES=(
    "deployment_service"
    "proxy_service"
    "build_worker"
)

for SERVICE in "${SERVICES[@]}"; do
    echo "Updating $SERVICE..."
    
    # Copy the fixed main.py from generator_service as a template
    # But preserve service-specific imports and logic
    
    python3 - <<EOF
import re

# Read the service's current main.py
with open("services/$SERVICE/app/main.py", "r") as f:
    content = f.read()

# Replace the middleware section
old_pattern = r'# 2\. IAP JWT Verification Middleware.*?response = await call_next\(request\)\s+return response'
new_middleware = '''# 2. Flexible Auth Middleware - Works with BOTH IAP and Cloud Run
@app.middleware("http")
async def verify_auth(request: Request, call_next):
    # Skip auth for health checks
    if request.url.path in ["/health", "/healthz", "/_ah/health"]:
        return await call_next(request)
    
    # Skip auth if disabled (for MVP testing)
    if os.getenv("SKIP_AUTH", "false").lower() == "true":
        return await call_next(request)
    
    # Try IAP first (if you ever enable it)
    iap_jwt = request.headers.get("X-Goog-IAP-JWT-Assertion")
    if iap_jwt:
        try:
            decoded_token = id_token.verify_oauth2_token(
                id_token=iap_jwt, 
                request=google_auth_requests.Request()
            )
            request.state.email = decoded_token.get("email")
            return await call_next(request)
        except Exception as e:
            return JSONResponse(status_code=401, content={"detail": f"Invalid IAP Token: {e}"})
    
    # Try Cloud Run auth (Bearer token)
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        try:
            token = auth_header.split(" ")[1]
            # For MVP, accept any bearer token
            # TODO: Add proper verification when ready
            if token:
                return await call_next(request)
        except Exception:
            pass
    
    # No valid auth found
    return JSONResponse(status_code=401, content={"detail": "No valid authentication provided"})'''

# Also update CORS origins
content = content.replace(
    'allow_origins=["https://adk-build.web.app", "http://localhost:8420"]',
    'allow_origins=["https://www.adk.build", "https://adk-build.web.app", "http://localhost:3000", "http://localhost:8420"]'
)

# Replace the middleware
content = re.sub(old_pattern, new_middleware, content, flags=re.DOTALL)

# Write back
with open("services/$SERVICE/app/main.py", "w") as f:
    f.write(content)

print(f"✅ Updated $SERVICE")
EOF
done

echo "✅ All services updated with flexible authentication!"
echo ""
echo "Next steps:"
echo "1. Rebuild and deploy services with SKIP_AUTH=true for testing"
echo "2. Once working, set SKIP_AUTH=false for production"