"""
Clerk Authentication Middleware for ADK.Build Backend Services

This module provides JWT validation for Clerk tokens across all backend services.
"""

import os
import logging
from typing import Optional
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
import jwt
from jwt import PyJWKClient
from clerk_backend_api import Clerk
from clerk_backend_api.models import errors

# Configure logging
logger = logging.getLogger(__name__)

# Initialize Clerk client
CLERK_SECRET_KEY = os.getenv("CLERK_SECRET_KEY", "sk_test_ljIS9PnwtUpcV0898Ky4SMNSfKDbI2aMfgSHvsPdV3")
CLERK_PUBLISHABLE_KEY = os.getenv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_YWJvdmUtY293YmlyZC00OC5jbGVyay5hY2NvdW50cy5kZXYk")

# Initialize Clerk SDK
clerk = Clerk(bearer_auth=CLERK_SECRET_KEY)

# Clerk's JWKS URL for token verification
# Extract the domain from the publishable key
clerk_domain = CLERK_PUBLISHABLE_KEY.split("_")[-1].replace("$", "")
CLERK_JWKS_URL = f"https://{clerk_domain}/.well-known/jwks.json"

# Initialize JWKS client for token verification
jwks_client = PyJWKClient(CLERK_JWKS_URL)


def extract_token_from_header(auth_header: Optional[str]) -> Optional[str]:
    """Extract JWT token from Authorization header."""
    if not auth_header:
        return None
    
    if auth_header.startswith("Bearer "):
        return auth_header[7:]
    
    return None


async def verify_clerk_token(token: str) -> dict:
    """
    Verify a Clerk JWT token and return the decoded payload.
    
    Args:
        token: The JWT token to verify
        
    Returns:
        Decoded token payload containing user information
        
    Raises:
        HTTPException: If token is invalid or verification fails
    """
    try:
        # Get the signing key from Clerk's JWKS
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        
        # Decode and verify the token
        decoded_token = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            # Clerk tokens include azp (authorized party) instead of aud
            options={"verify_aud": False}
        )
        
        # Verify the token is not expired and has required claims
        if "sub" not in decoded_token:
            raise HTTPException(status_code=401, detail="Invalid token: missing subject")
        
        return decoded_token
        
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError as e:
        logger.error(f"Invalid token: {str(e)}")
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")
    except Exception as e:
        logger.error(f"Token verification failed: {str(e)}")
        raise HTTPException(status_code=401, detail="Token verification failed")


async def verify_session_with_clerk(token: str) -> Optional[dict]:
    """
    Verify a session token with Clerk's backend API.
    
    This is an alternative verification method that uses Clerk's API
    instead of local JWT verification.
    """
    try:
        # Try to verify the session with Clerk
        # Note: This requires the session ID, which we extract from the token
        decoded = jwt.decode(token, options={"verify_signature": False})
        session_id = decoded.get("sid")
        
        if session_id:
            session = clerk.sessions.get(session_id=session_id)
            if session and session.status == "active":
                return {
                    "user_id": session.user_id,
                    "session_id": session.id,
                    "email": None  # Would need to fetch user details separately
                }
    except Exception as e:
        logger.error(f"Clerk API verification failed: {str(e)}")
    
    return None


async def clerk_auth_middleware(request: Request, call_next):
    """
    FastAPI middleware for Clerk authentication.
    
    This middleware:
    1. Skips auth for health check endpoints
    2. Extracts JWT token from Authorization header
    3. Verifies the token with Clerk
    4. Adds user info to request state
    5. Returns 401 if authentication fails
    """
    # Skip auth for health checks and internal endpoints
    skip_paths = ["/health", "/healthz", "/_ah/health", "/docs", "/openapi.json", "/favicon.ico"]
    if request.url.path in skip_paths:
        return await call_next(request)
    
    # Allow OPTIONS requests for CORS
    if request.method == "OPTIONS":
        return await call_next(request)
    
    # Skip auth if explicitly disabled (for testing)
    if os.getenv("SKIP_AUTH", "false").lower() == "true":
        logger.info("Auth skipped due to SKIP_AUTH=true")
        return await call_next(request)
    
    # Extract token from Authorization header
    auth_header = request.headers.get("Authorization")
    token = extract_token_from_header(auth_header)
    
    if not token:
        logger.warning(f"No token provided for {request.url.path}")
        return JSONResponse(
            status_code=401,
            content={"detail": "Authorization token required"}
        )
    
    try:
        # Verify the token
        decoded_token = await verify_clerk_token(token)
        
        # Add user information to request state
        request.state.user_id = decoded_token.get("sub")
        request.state.session_id = decoded_token.get("sid")
        request.state.email = decoded_token.get("email")
        
        logger.info(f"Authenticated user {request.state.user_id} for {request.url.path}")
        
        # Continue processing the request
        response = await call_next(request)
        return response
        
    except HTTPException as e:
        return JSONResponse(
            status_code=e.status_code,
            content={"detail": e.detail}
        )
    except Exception as e:
        logger.error(f"Unexpected auth error: {str(e)}")
        return JSONResponse(
            status_code=500,
            content={"detail": "Authentication error"}
        )


def get_current_user_id(request: Request) -> str:
    """
    Helper function to get the current user ID from request state.
    
    This should be used in route handlers after the middleware has run.
    """
    if not hasattr(request.state, "user_id"):
        raise HTTPException(status_code=401, detail="User not authenticated")
    return request.state.user_id


def get_current_session_id(request: Request) -> str:
    """
    Helper function to get the current session ID from request state.
    """
    if not hasattr(request.state, "session_id"):
        raise HTTPException(status_code=401, detail="Session not found")
    return request.state.session_id