"""Shared deployment models for ADK.Build platform."""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field
from datetime import datetime


class DeploymentStatus(str, Enum):
    """Deployment status enumeration."""
    PENDING = "PENDING"
    BUILDING = "BUILDING"
    DEPLOYING = "DEPLOYING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class DeployRequest(BaseModel):
    """Deployment request model."""
    owner_id: str = Field(..., description="Owner identifier")
    agent_id: str = Field(..., description="Agent identifier")
    gcs_source_uri: str = Field(..., description="GCS URI to agent package")


class DeploymentResponse(BaseModel):
    """Deployment response model."""
    deployment_id: str = Field(..., description="Unique deployment identifier")
    status: DeploymentStatus = Field(..., description="Current deployment status")
    message: str = Field(..., description="User-friendly status message")
    status_check_url: str = Field(..., description="URL to check deployment status")


class DeploymentRecord(BaseModel):
    """Firestore deployment record model."""
    deployment_id: str
    owner_id: str
    agent_id: str
    status: DeploymentStatus
    created_at: datetime
    updated_at: Optional[datetime] = None
    engine_id: Optional[str] = None
    error_message: Optional[str] = None
    gcs_source_uri: Optional[str] = None
    agent_name: Optional[str] = None


class BuildTaskPayload(BaseModel):
    """Cloud Tasks payload for build worker."""
    deployment_id: str = Field(..., description="Deployment identifier")
    gcs_source_uri: str = Field(..., description="GCS URI to agent package")
    owner_id: Optional[str] = None
    agent_id: Optional[str] = None