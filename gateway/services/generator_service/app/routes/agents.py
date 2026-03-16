"""Agent generation routes."""
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Request
from typing import List

from ..config import settings
from ..middleware import verify_api_key, get_rate_limiter
from ..schemas.agents import (
    AgentGenerationRequest,
    AgentGenerationResponse,
    AgentValidationRequest,
    AgentValidationResponse
)
from ..services import GeneratorService, ExportService


router = APIRouter(prefix="/api/v1/agents", tags=["agents"])
limiter = get_rate_limiter()


@router.get(
    "/",
    summary="List generated agents",
    description="List all generated agents in the system."
)
async def list_agents(
    api_key: str = Depends(verify_api_key)
) -> List[dict]:
    """List all generated agents."""
    try:
        agents = []
        
        # Scan generated_agents directory
        if settings.generated_agents_dir.exists():
            for agent_dir in settings.generated_agents_dir.iterdir():
                if agent_dir.is_dir() and not agent_dir.name.startswith('.'):
                    # Look for generation metadata
                    metadata_file = agent_dir / "generation-metadata.json"
                    if metadata_file.exists():
                        import json
                        with open(metadata_file) as f:
                            metadata = json.load(f)
                            agents.append({
                                "agent_id": metadata.get("agent_id", agent_dir.name),
                                "name": metadata.get("name", agent_dir.name),
                                "type": metadata.get("type", "unknown"),
                                "generated_at": metadata.get("generated_at", "unknown"),
                                "export_format": metadata.get("export_format", "standard")
                            })
        
        # Sort by generation time (newest first)
        agents.sort(key=lambda x: x.get("generated_at", ""), reverse=True)
        
        return agents
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list agents: {str(e)}"
        )


@router.post(
    "/generate",
    response_model=AgentGenerationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a new ADK agent"
)
@limiter.limit(f"{settings.rate_limit_per_minute}/minute")
async def generate_agent(
    agent_request: AgentGenerationRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    api_key: str = Depends(verify_api_key)
) -> AgentGenerationResponse:
    """Generate a new ADK agent."""
    try:
        # Validate configuration first
        generator = GeneratorService()
        is_valid, errors, warnings = await generator.validate_config(agent_request)
        
        if not is_valid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error": "Invalid configuration",
                    "errors": errors,
                    "warnings": warnings
                }
            )
        
        # Generate agent
        response, output_dir = await generator.generate_agent(agent_request)
        
        # Add warnings if any
        response.warnings = warnings
        
        # Schedule cleanup of old exports
        export_service = ExportService()
        background_tasks.add_task(export_service.cleanup_old_exports)
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate agent: {str(e)}"
        )


@router.post(
    "/validate",
    response_model=AgentValidationResponse,
    summary="Validate agent configuration"
)
async def validate_agent_config(
    request: AgentValidationRequest,
    api_key: str = Depends(verify_api_key)
) -> AgentValidationResponse:
    """Validate agent configuration."""
    try:
        generator = GeneratorService()
        is_valid, errors, warnings = await generator.validate_config(request.config)
        
        # Add suggestions
        suggestions = []
        if request.config.type == "coordinator" and not request.config.workers:
            suggestions.append("Consider adding worker agents to leverage coordinator capabilities")
        
        if not request.config.mcp_server and request.config.type == "worker":
            suggestions.append("Worker agents typically benefit from MCP tool integration")
        
        return AgentValidationResponse(
            valid=is_valid,
            errors=errors,
            warnings=warnings,
            suggestions=suggestions
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to validate configuration: {str(e)}"
        )