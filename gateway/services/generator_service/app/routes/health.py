"""Health check routes."""
from fastapi import APIRouter

from ..config import settings
from ..schemas.common import HealthResponse


router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Check if the API is running"
)
async def health_check() -> HealthResponse:
    """Health check endpoint."""
    return HealthResponse(
        status="healthy",
        version=settings.api_version,
        generator_version="1.0.0",
        adk_versions_supported=["1.11.0"]
    )


@router.get(
    "/api/v1/health",
    response_model=HealthResponse,
    summary="Versioned health check",
    description="Check if the API is running (versioned endpoint)"
)
async def versioned_health_check() -> HealthResponse:
    """Versioned health check endpoint."""
    return await health_check()