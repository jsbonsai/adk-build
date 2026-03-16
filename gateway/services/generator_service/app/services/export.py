"""Export service."""
import zipfile
import tarfile
import logging
from pathlib import Path
from datetime import datetime, timedelta
from typing import Optional, Tuple
from google.cloud import storage
from google.cloud import firestore
import uuid

from ..config import settings

# Configure structured logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ExportService:
    """Service for exporting generated agents."""
    
    def __init__(self):
        """Initialize export service with GCP clients."""
        self.storage_client = storage.Client()
        self.firestore_client = firestore.AsyncClient()
        self.bucket_name = "adk-build-packages"
        
    async def create_export(self, agent_id: str) -> Optional[Path]:
        """Create a ZIP export of the agent."""
        # Extract agent name from agent_id
        agent_name = "_".join(agent_id.split("_")[:-2])
        agent_dir = settings.generated_agents_dir / agent_name
        
        if not agent_dir.exists():
            return None
            
        # Create ZIP file
        zip_path = settings.temp_dir / f"{agent_id}.zip"
        
        with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
            for file_path in agent_dir.rglob('*'):
                if file_path.is_file():
                    arcname = file_path.relative_to(agent_dir.parent)
                    zipf.write(file_path, arcname)
        
        return zip_path
    
    async def create_and_upload_package(self, agent_id: str, owner_id: str = None) -> Tuple[str, str]:
        """
        Create a package and upload it to GCS.
        Returns: (gcs_uri, deployment_id)
        """
        logger.info(f"Creating and uploading package for agent {agent_id}")
        
        # Extract agent name from agent_id
        agent_name = "_".join(agent_id.split("_")[:-2])
        agent_dir = settings.generated_agents_dir / agent_name
        
        if not agent_dir.exists():
            raise ValueError(f"Agent directory not found: {agent_dir}")
        
        # Create tar.gz package (BuildWorker expects tar.gz)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        package_name = f"{agent_id}_{timestamp}.tar.gz"
        package_path = settings.temp_dir / package_name
        
        logger.info(f"Creating tar.gz package at {package_path}")
        
        # Create tar.gz archive
        with tarfile.open(package_path, 'w:gz') as tar:
            for file_path in agent_dir.rglob('*'):
                if file_path.is_file():
                    arcname = file_path.relative_to(agent_dir.parent)
                    tar.add(file_path, arcname=arcname)
                    logger.debug(f"Added {arcname} to package")
        
        # Upload to GCS
        gcs_path = f"agents/{owner_id or 'unknown'}/{agent_name}/{package_name}"
        gcs_uri = f"gs://{self.bucket_name}/{gcs_path}"
        
        logger.info(f"Uploading package to GCS: {gcs_uri}")
        
        try:
            bucket = self.storage_client.bucket(self.bucket_name)
            blob = bucket.blob(gcs_path)
            blob.upload_from_filename(str(package_path))
            
            logger.info(f"Successfully uploaded package to {gcs_uri}")
        except Exception as e:
            logger.error(f"Failed to upload to GCS: {str(e)}")
            raise
        
        # Create deployment record in Firestore
        deployment_id = str(uuid.uuid4())
        
        logger.info(f"Creating deployment record {deployment_id} with gcs_source_uri: {gcs_uri}")
        
        deployment_data = {
            "deployment_id": deployment_id,
            "agent_id": agent_id,
            "owner_id": owner_id or "unknown",
            "gcs_source_uri": gcs_uri,
            "status": "CREATED",
            "created_at": firestore.SERVER_TIMESTAMP,
            "updated_at": firestore.SERVER_TIMESTAMP,
        }
        
        deployment_ref = self.firestore_client.collection("deployments").document(deployment_id)
        await deployment_ref.set(deployment_data)
        
        logger.info(f"Created deployment record: {deployment_id}")
        
        # Clean up local package file
        try:
            package_path.unlink()
        except:
            pass
        
        return gcs_uri, deployment_id
    
    async def cleanup_old_exports(self):
        """Clean up old export files."""
        # Clean up ZIP files older than 1 hour
        cutoff_time = datetime.now() - timedelta(hours=1)
        
        if settings.temp_dir.exists():
            for zip_file in settings.temp_dir.glob("*.zip"):
                if zip_file.stat().st_mtime < cutoff_time.timestamp():
                    zip_file.unlink()
            
            # Also clean up tar.gz files
            for tar_file in settings.temp_dir.glob("*.tar.gz"):
                if tar_file.stat().st_mtime < cutoff_time.timestamp():
                    tar_file.unlink()