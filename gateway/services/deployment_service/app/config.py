"""Configuration for DeploymentService."""

import os
from typing import Optional


class Config:
    """Service configuration."""
    
    # GCP Configuration
    GCP_PROJECT_ID: str = os.environ.get("GCP_PROJECT_ID", "adk-build-prod")
    GCP_REGION: str = os.environ.get("GCP_REGION", "us-central1")
    
    # Cloud Tasks Configuration
    TASK_QUEUE: str = os.environ.get("TASK_QUEUE", "adk-deployment-queue")
    BUILD_WORKER_URL: str = os.environ.get(
        "BUILD_WORKER_URL",
        "https://build-worker-xxxxx.run.app"  # Will be replaced with actual URL
    )
    WORKER_SERVICE_ACCOUNT_EMAIL: str = os.environ.get(
        "WORKER_SERVICE_ACCOUNT_EMAIL",
        f"build-worker-sa@{GCP_PROJECT_ID}.iam.gserviceaccount.com"
    )
    
    # Service Configuration
    PORT: int = int(os.environ.get("PORT", "8080"))
    DEBUG: bool = os.environ.get("DEBUG", "false").lower() == "true"
    
    @classmethod
    def validate(cls):
        """Validate required configuration."""
        required = [
            "GCP_PROJECT_ID",
            "BUILD_WORKER_URL",
            "WORKER_SERVICE_ACCOUNT_EMAIL"
        ]
        
        missing = []
        for var in required:
            if not getattr(cls, var, None):
                missing.append(var)
        
        if missing:
            raise ValueError(f"Missing required configuration: {', '.join(missing)}")


config = Config()