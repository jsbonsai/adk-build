"""Deployment preparation routes."""
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional

from ..config import settings
from ..middleware import verify_api_key
from ..services import ExportService

# Configure structured logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/deploy", tags=["deploy"])


class PrepareDeploymentRequest(BaseModel):
    """Request to prepare a deployment."""
    agent_id: str
    owner_id: Optional[str] = None


class PrepareDeploymentResponse(BaseModel):
    """Response from deployment preparation."""
    success: bool
    deployment_id: str
    gcs_source_uri: str
    message: str


@router.post(
    "/prepare",
    response_model=PrepareDeploymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Prepare agent for deployment",
    description="Package agent, upload to GCS, and create deployment record"
)
async def prepare_deployment(
    request: PrepareDeploymentRequest,
    api_key: str = Depends(verify_api_key)
) -> PrepareDeploymentResponse:
    """Prepare an agent for deployment by uploading to GCS and creating deployment record."""
    try:
        logger.info(f"Preparing deployment for agent {request.agent_id}")
        
        export_service = ExportService()
        
        # Create package, upload to GCS, and create deployment record
        gcs_uri, deployment_id = await export_service.create_and_upload_package(
            agent_id=request.agent_id,
            owner_id=request.owner_id
        )
        
        logger.info(f"Successfully prepared deployment {deployment_id} for agent {request.agent_id}")
        
        return PrepareDeploymentResponse(
            success=True,
            deployment_id=deployment_id,
            gcs_source_uri=gcs_uri,
            message=f"Agent {request.agent_id} prepared for deployment. Use deployment_id to initiate deployment."
        )
        
    except ValueError as e:
        logger.error(f"Agent not found: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Failed to prepare deployment: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to prepare deployment: {str(e)}"
        )