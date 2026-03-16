"""Export routes."""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from pathlib import Path

from ..config import settings
from ..middleware import verify_api_key
from ..services import ExportService


router = APIRouter(prefix="/api/v1/export", tags=["export"])


@router.get(
    "/{agent_id}/download",
    summary="Download generated agent",
    description="Download the generated agent as a ZIP file"
)
async def download_agent(
    agent_id: str,
    api_key: str = Depends(verify_api_key)
) -> FileResponse:
    """Download generated agent package."""
    try:
        export_service = ExportService()
        zip_path = await export_service.create_export(agent_id)
        
        if not zip_path or not zip_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Agent package not found"
            )
        
        return FileResponse(
            path=str(zip_path),
            media_type="application/zip",
            filename=f"{agent_id}.zip"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to export agent: {str(e)}"
        )