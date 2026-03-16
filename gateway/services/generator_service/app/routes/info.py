"""Info routes."""
from fastapi import APIRouter
from typing import Dict, Any

from ..config import settings


router = APIRouter(prefix="/api/v1/info", tags=["info"])


@router.get(
    "/capabilities",
    summary="Get generator capabilities",
    description="Get information about what this generator can do"
)
async def get_capabilities() -> Dict[str, Any]:
    """Get generator capabilities."""
    return {
        "adk_versions": ["1.11.0"],
        "agent_types": ["standalone", "worker", "coordinator"],
        "export_formats": settings.allowed_export_formats,
        "mcp_transports": ["http", "stdio", "sse"],
        "features": {
            "a2a_communication": True,
            "mcp_integration": True,
            "docker_support": True,
            "memory_persistence": True,
            "custom_tools": True
        }
    }


@router.get(
    "/templates",
    summary="List available templates",
    description="Get list of available agent templates"
)
async def list_templates() -> Dict[str, Any]:
    """List available templates."""
    return {
        "adk_versions": {
            "1.11.0": {
                "templates": ["standalone", "worker", "coordinator"],
                "features": ["mcp", "a2a", "docker", "memory"]
            }
        }
    }