"""Authentication middleware."""
from fastapi import Header, HTTPException, status
from typing import Optional
from ..config import settings


async def verify_api_key(
    x_api_key: Optional[str] = Header(None, alias="x-api-key")
) -> str:
    """Verify API key from header."""
    # Skip auth if disabled or when running behind API Gateway
    # API Gateway handles auth, so we trust requests that reach us
    if settings.disable_auth or settings.trust_api_gateway:
        return "gateway-authenticated"
    
    if not x_api_key:
        # Also check with capital X-API-Key
        x_api_key = Header(None, alias="X-API-Key")
    
    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key required",
            headers={"x-api-key": "API key required"},
        )
    
    # Simple API key check - in production, use database lookup
    if x_api_key != settings.master_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )
    
    return x_api_key