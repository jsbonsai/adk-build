"""Configuration for BuildWorker."""

import os


class Config:
    """Service configuration."""
    
    # GCP Configuration
    GCP_PROJECT_ID: str = os.environ.get("GCP_PROJECT_ID", "adk-build-prod")
    GCP_REGION: str = os.environ.get("GCP_REGION", "us-central1")
    
    # Vertex AI Configuration
    VERTEX_AI_LOCATION: str = os.environ.get("VERTEX_AI_LOCATION", "us-central1")
    
    # Service Configuration
    PORT: int = int(os.environ.get("PORT", "8080"))
    DEBUG: bool = os.environ.get("DEBUG", "false").lower() == "true"
    
    # Build Configuration
    MAX_BUILD_TIMEOUT: int = int(os.environ.get("MAX_BUILD_TIMEOUT", "3600"))  # 1 hour
    TEMP_DIR: str = os.environ.get("TEMP_DIR", "/tmp")
    
    @classmethod
    def validate(cls):
        """Validate required configuration."""
        required = [
            "GCP_PROJECT_ID",
        ]
        
        missing = []
        for var in required:
            if not getattr(cls, var, None):
                missing.append(var)
        
        if missing:
            raise ValueError(f"Missing required configuration: {', '.join(missing)}")


config = Config()