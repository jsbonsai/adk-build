"""BuildWorker - Processes agent builds from Cloud Tasks queue."""
# MVP Final Release Deployment
from fastapi import FastAPI, Request, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import os
import json
import logging
import tempfile
import tarfile
import zipfile
import shutil
import time
import asyncio
import subprocess
from pathlib import Path
from typing import Optional, Dict, Any, List
from datetime import datetime

from pydantic import BaseModel
from google.cloud import firestore, storage
from google.api_core import exceptions as gcp_exceptions
import google.auth
import vertexai
from vertexai import agent_engines
from vertexai.preview.reasoning_engines import AdkApp
from google.oauth2 import id_token
from google.auth.transport import requests as google_auth_requests

# Import Clerk authentication from local module
from .clerk_auth import clerk_auth_middleware

from .config import config

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = FastAPI(title="ADK.Build Build Worker", version="1.0.0")

# --- Definitive Middleware Implementation ---

# 1. CORS Middleware (runs first)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://www.adk.build", "https://adk-build.web.app", "http://localhost:3000", "http://localhost:3001", "http://localhost:8420"], # Allow both Firebase and local
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "x-api-key", "Authorization"],
)

# 2. Clerk Authentication Middleware
@app.middleware("http")
async def auth_middleware(request: Request, call_next):
    # Skip auth for health checks and Cloud Tasks endpoints
    if request.url.path in ["/health", "/process-build"]:
        return await call_next(request)
    return await clerk_auth_middleware(request, call_next)

# Validate configuration on startup
config.validate()

# Initialize GCP clients
db = firestore.AsyncClient()
storage_client = storage.Client()

# Initialize Vertex AI
PROJECT_ID = config.GCP_PROJECT_ID
LOCATION = config.VERTEX_AI_LOCATION
STAGING_BUCKET = "gs://adk-build-staging"  # Staging bucket for Vertex AI deployments
vertexai.init(project=PROJECT_ID, location=LOCATION, staging_bucket=STAGING_BUCKET)


class BuildTaskPayload(BaseModel):
    """Cloud Tasks payload for build worker."""
    deployment_id: str
    gcs_source_uri: str
    owner_id: str  # <-- ADD THIS LINE
    agent_name: str  # <-- ADD THIS LINE


# --- Service-Specific Endpoints ---

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok"}


@app.post("/process-build")
async def process_build(payload: BuildTaskPayload, background_tasks: BackgroundTasks):
    """
    Process a build task from Cloud Tasks queue.
    This is the core logic for deploying an agent to Vertex AI.
    
    CANONICAL DEPLOYMENT PATTERN:
    1. Download agent source from GCS
    2. Inject AdkApp wrapper
    3. Build Python wheel package (.whl)
    4. Deploy using agent_engines.create() with wheel in both requirements and extra_packages
    """
    deployment_id = payload.deployment_id
    gcs_source_uri = payload.gcs_source_uri
    
    logger.info(f"Starting build process for deployment {deployment_id}")
    logger.info(f"GCS source URI: {gcs_source_uri}")
    
    try:
        # 1. Update status to BUILDING
        logger.info(f"Updating deployment {deployment_id} status to BUILDING")
        await update_deployment_status(
            deployment_id, 
            "BUILDING",
            {"updated_at": firestore.SERVER_TIMESTAMP}
        )
        
        # 2. Download and extract agent package from GCS
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_path = Path(temp_dir)
            agent_dir = await download_and_extract_package(gcs_source_uri, temp_path)
            
            # 3. Read agent metadata
            metadata = await read_agent_metadata(agent_dir)
            # Use values from payload instead of metadata
            agent_name = payload.agent_name
            owner_id = payload.owner_id
            
            # 4. Create app.py with AdkApp wrapper
            app_file = await create_adk_app_wrapper(agent_dir, metadata)
            
            # 5. Skip wheel building - use direct deployment like working examples
            logger.info("Using simplified deployment pattern (no wheel building)")
            
            # 6. Prepare minimal requirements
            requirements = [
                "google-cloud-aiplatform[adk,agent_engines]>=1.88.0",  # The critical SDK package with all extras
                "google-adk>=1.10.0",
                "cloudpickle==3.0.0"  # Pinning this version is crucial for serialization compatibility
            ]
            
            # Add any additional requirements from requirements.txt
            req_file = agent_dir / "requirements.txt"
            if req_file.exists():
                with open(req_file, "r") as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith("#"):
                            requirements.append(line)
            
            logger.info(f"Requirements for deployment: {requirements}")
            
            # 8. Import agent module and create AdkApp wrapper
            # Based on Tier 2 research: Direct instance approach with proper import context
            logger.info("Setting up import context for agent module")
            
            import importlib.util
            import os
            original_cwd = os.getcwd()
            
            # Add agent directory to Python path for imports
            import sys
            sys.path.insert(0, str(agent_dir))
            
            try:
                # Import the agent module dynamically
                logger.info(f"Importing agent module from {agent_dir}")
                agent_module_path = agent_dir / "agent.py"
                
                if not agent_module_path.exists():
                    raise ValueError(f"No agent.py found in package at {agent_dir}")
                
                # Use importlib to load the module properly
                spec = importlib.util.spec_from_file_location("agent_module", agent_module_path)
                agent_module = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(agent_module)
                
                # Get the root_agent from the module
                if hasattr(agent_module, 'root_agent'):
                    root_agent = agent_module.root_agent
                    logger.info(f"Successfully loaded root_agent: {type(root_agent)}")
                elif hasattr(agent_module, 'agent'):
                    root_agent = agent_module.agent
                    logger.info(f"Successfully loaded agent: {type(root_agent)}")
                else:
                    raise ValueError("No 'root_agent' or 'agent' found in agent.py")
                
                # 9. Create AdkApp wrapper (deployment-specific, not part of user's code)
                logger.info("Creating AdkApp wrapper for deployment")
                from vertexai.preview.reasoning_engines import AdkApp
                
                adk_app = AdkApp(
                    agent=root_agent,
                    enable_tracing=True,  # Enable for better debugging
                )
                logger.info(f"Created AdkApp instance: {type(adk_app)}")
                
                # Verify AdkApp has required methods
                required_methods = ['query', 'async_query', 'stream_query', 'async_stream_query']
                for method in required_methods:
                    if not hasattr(adk_app, method):
                        logger.warning(f"AdkApp missing method: {method}")
                
                # 10. Deploy to Vertex AI using agent_engines.create()
                logger.info(f"Deploying agent {agent_name} to Vertex AI")
                
                # Update status to DEPLOYING
                logger.info(f"Updating deployment {deployment_id} status to DEPLOYING")
                await update_deployment_status(
                    deployment_id,
                    "DEPLOYING",
                    {"updated_at": firestore.SERVER_TIMESTAMP}
                )
                
                # Deploy using direct AdkApp instance (Tier 2 approach)
                logger.info("Calling agent_engines.create() with AdkApp instance")
                logger.info(f"Display name: {agent_name}")
                logger.info(f"Requirements: {requirements}")
                
                # Direct instance deployment - proven pattern from research
                remote_agent = agent_engines.create(
                    adk_app,  # Pass AdkApp instance directly (not pickled, not as string)
                    requirements=requirements,
                    display_name=f"{agent_name}",
                    description=metadata.get("description", f"ADK agent: {agent_name}"),
                )
                
                logger.info("agent_engines.create() call completed successfully")
                
            finally:
                # Clean up Python path
                sys.path.remove(str(agent_dir))
                logger.info("Cleaned up Python path")
            
            # Extract the engine ID from the resource name
            engine_id = remote_agent.resource_name.split("/")[-1]
            logger.info(f"Vertex AI deployment successful. Engine ID: {engine_id}")
            logger.info(f"Resource name: {remote_agent.resource_name}")
            
            # 9. Update Firestore with success status and engine_id
            logger.info(f"Updating deployment {deployment_id} status to COMPLETED")
            await update_deployment_status(
                deployment_id,
                "COMPLETED",
                {
                    "engine_id": engine_id,
                    "updated_at": firestore.SERVER_TIMESTAMP,
                    "agent_name": agent_name,
                    "owner_id": owner_id,
                    "vertex_resource_name": remote_agent.resource_name,
                }
            )
            
            # 10. Create or update agent record
            logger.info(f"Creating agent record for {agent_name}")
            await create_agent_record(
                owner_id=owner_id,
                agent_name=agent_name,
                engine_id=engine_id,
                deployment_id=deployment_id,
                metadata=metadata
            )
            
            logger.info(f"Successfully deployed agent {agent_name} with engine_id: {engine_id}")
            
            return {
                "status": "success",
                "deployment_id": deployment_id,
                "engine_id": engine_id,
                "message": f"Agent {agent_name} deployed successfully"
            }
            
    except Exception as e:
        # Update status to FAILED with error message
        error_message = str(e)
        logger.error(f"Deployment failed for {deployment_id}: {error_message}")
        logger.exception("Full exception trace:")
        
        await update_deployment_status(
            deployment_id,
            "FAILED",
            {
                "error_message": error_message,
                "updated_at": firestore.SERVER_TIMESTAMP,
            }
        )
        
        # Return error response (Cloud Tasks will retry based on configuration)
        raise HTTPException(status_code=500, detail=error_message)


async def update_deployment_status(deployment_id: str, status: str, additional_fields: Dict = None):
    """Update deployment status in Firestore."""
    deployment_ref = db.collection("deployments").document(deployment_id)
    update_data = {"status": status}
    if additional_fields:
        update_data.update(additional_fields)
    await deployment_ref.update(update_data)


async def download_and_extract_package(gcs_uri: str, temp_dir: Path) -> Path:
    """Download and extract agent package from GCS."""
    logger.info(f"Downloading package from GCS: {gcs_uri}")
    
    # Parse GCS URI (format: gs://bucket/path/to/file.tar.gz or gs://bucket/path/to/file.zip)
    if not gcs_uri.startswith("gs://"):
        logger.error(f"Invalid GCS URI format: {gcs_uri}")
        raise ValueError(f"Invalid GCS URI: {gcs_uri}")
    
    parts = gcs_uri[5:].split("/", 1)
    if len(parts) != 2:
        logger.error(f"Cannot parse GCS URI: {gcs_uri}")
        raise ValueError(f"Invalid GCS URI format: {gcs_uri}")
    
    bucket_name, blob_path = parts
    logger.info(f"Bucket: {bucket_name}, Blob: {blob_path}")
    
    # Download from GCS
    try:
        bucket = storage_client.bucket(bucket_name)
        blob = bucket.blob(blob_path)
        
        # Check if blob exists
        if not blob.exists():
            logger.error(f"Blob not found in GCS: {gcs_uri}")
            raise ValueError(f"File not found in GCS: {gcs_uri}")
        
        # Determine file extension from blob path
        if blob_path.endswith(".tar.gz"):
            local_file = temp_dir / "agent_package.tar.gz"
        elif blob_path.endswith(".zip"):
            local_file = temp_dir / "agent_package.zip"
        else:
            # Default to tar.gz if no clear extension
            local_file = temp_dir / "agent_package.tar.gz"
        
        logger.info(f"Downloading to local file: {local_file}")
        blob.download_to_filename(str(local_file))
        logger.info(f"Download complete. File size: {local_file.stat().st_size} bytes")
        
    except Exception as e:
        logger.error(f"Failed to download from GCS: {str(e)}")
        raise ValueError(f"Failed to download from GCS: {str(e)}")
    
    # Extract the package
    extract_dir = temp_dir / "agent"
    extract_dir.mkdir(exist_ok=True)
    
    logger.info(f"Extracting package to: {extract_dir}")
    
    try:
        if local_file.suffix == ".gz" and local_file.stem.endswith(".tar"):
            logger.info("Extracting tar.gz archive")
            with tarfile.open(local_file, "r:gz") as tar:
                tar.extractall(extract_dir)
                logger.info(f"Extracted {len(tar.getnames())} files")
        elif local_file.suffix == ".zip":
            logger.info("Extracting zip archive")
            with zipfile.ZipFile(local_file, "r") as zip_ref:
                zip_ref.extractall(extract_dir)
                logger.info(f"Extracted {len(zip_ref.namelist())} files")
        else:
            logger.error(f"Unsupported archive format: {local_file.name}")
            raise ValueError(f"Unsupported archive format: {local_file.name}")
            
    except Exception as e:
        logger.error(f"Failed to extract package: {str(e)}")
        raise ValueError(f"Failed to extract package: {str(e)}")
    
    logger.info(f"Package extracted successfully to {extract_dir}")
    return extract_dir


async def read_agent_metadata(agent_dir: Path) -> Dict[str, Any]:
    """Read agent metadata from package."""
    metadata_file = agent_dir / "metadata.json"
    if metadata_file.exists():
        with open(metadata_file, "r") as f:
            return json.load(f)
    
    # Fallback to package.json if metadata.json doesn't exist
    package_file = agent_dir / "package.json"
    if package_file.exists():
        with open(package_file, "r") as f:
            return json.load(f)
    
    # Return default metadata if no metadata file found
    return {
        "name": "unnamed-agent",
        "version": "1.0.0",
        "description": "ADK Agent"
    }


async def create_adk_app_wrapper(agent_dir: Path, metadata: Dict[str, Any]) -> Path:
    """
    Create or verify the app.py file that imports the AdkApp from cloud_deploy.py.
    
    The GeneratorService now creates cloud_deploy.py with the AdkApp wrapper already configured.
    This function simply creates an app.py that imports from cloud_deploy.py for deployment.
    """
    app_file = agent_dir / "app.py"
    
    # Check for cloud_deploy.py (created by GeneratorService)
    cloud_deploy_file = agent_dir / "cloud_deploy.py"
    
    if cloud_deploy_file.exists():
        # Standard structure - import app from cloud_deploy.py
        logger.info(f"Found cloud_deploy.py at {cloud_deploy_file}, importing pre-configured AdkApp")
        
        app_content = '''"""Auto-generated app.py to import AdkApp from cloud_deploy module."""

# Import the pre-configured AdkApp instance from cloud_deploy
from cloud_deploy import app

# Export for Vertex AI deployment
__all__ = ["app"]
'''
    else:
        # Fallback for packages without cloud_deploy.py (legacy or manual packages)
        logger.warning("No cloud_deploy.py found, checking for legacy structure")
        
        # Check if agent.py exists
        agent_file = agent_dir / "agent.py"
        if agent_file.exists():
            with open(agent_file, "r") as f:
                agent_content = f.read()
            
            # Check if agent.py already has an AdkApp instance
            if "app = AdkApp" in agent_content:
                logger.info("Found agent.py with AdkApp instance, importing it directly")
                app_content = '''"""Auto-generated app.py to import AdkApp from agent module."""

# Import the pre-configured app from agent.py
from agent import app

# Export for Vertex AI deployment
__all__ = ["app"]
'''
            else:
                # Create AdkApp wrapper for legacy agent
                logger.info("Legacy agent.py found, creating AdkApp wrapper")
                
                # Detect the agent variable name
                if "root_agent =" in agent_content:
                    agent_var = "root_agent"
                elif "agent =" in agent_content and "Agent(" in agent_content:
                    agent_var = "agent"
                else:
                    agent_var = metadata.get("agent_var", "agent")
                
                app_content = f'''"""Auto-generated ADK App wrapper for deployment to Vertex AI."""

from vertexai.preview.reasoning_engines import AdkApp

# Import the user's agent instance
from agent import {agent_var}

# Wrap with AdkApp for Vertex AI deployment
app = AdkApp(agent={agent_var})

# Export for Vertex AI
__all__ = ["app"]
'''
        else:
            # No recognized structure - error
            raise ValueError(
                "No cloud_deploy.py or agent.py found in package. "
                "The package must contain either cloud_deploy.py (standard) or agent.py (legacy)."
            )
    
    # Write the app.py file
    with open(app_file, "w") as f:
        f.write(app_content)
    
    logger.info(f"Created app.py at {app_file}")
    return app_file


async def prepare_requirements(agent_dir: Path) -> List[str]:
    """Prepare the list of requirements for the agent."""
    requirements = []
    
    # Read requirements.txt if it exists
    req_file = agent_dir / "requirements.txt"
    if req_file.exists():
        with open(req_file, "r") as f:
            requirements = [line.strip() for line in f if line.strip() and not line.startswith("#")]
    
    # Ensure core ADK dependencies are included
    core_deps = [
        "google-cloud-aiplatform>=1.38.0",
        "vertexai",
        "fastapi",
        "pydantic>=2.0.0",
    ]
    
    for dep in core_deps:
        # Check if dependency is already in requirements (simple check)
        dep_name = dep.split(">=")[0].split("==")[0]
        if not any(dep_name in req for req in requirements):
            requirements.append(dep)
    
    return requirements


async def create_pyproject_toml(agent_dir: Path, metadata: Dict[str, Any]) -> Path:
    """
    Create a pyproject.toml file for the agent package to enable wheel building.
    """
    pyproject_file = agent_dir / "pyproject.toml"
    
    agent_name = metadata.get("name", "unnamed-agent")
    agent_version = metadata.get("version", "0.1.0")
    agent_description = metadata.get("description", f"ADK Agent: {agent_name}")
    
    # Read existing requirements
    requirements = await prepare_requirements(agent_dir)
    
    # Format requirements for pyproject.toml
    requirements_str = ",\n    ".join([f'"{req}"' for req in requirements])
    
    pyproject_content = f'''[build-system]
requires = ["setuptools>=70.0", "wheel"]
build-backend = "setuptools.build_meta"

[project]
name = "{agent_name.replace(" ", "-").lower()}"
version = "{agent_version}"
description = "{agent_description}"
requires-python = ">=3.10"
license = {{text = "MIT"}}

dependencies = [
    {requirements_str}
]

[tool.setuptools.packages.find]
where = ["."]
include = ["*"]
exclude = ["tests*", "*.pyc", "__pycache__"]
'''
    
    with open(pyproject_file, "w") as f:
        f.write(pyproject_content)
    
    logger.info(f"Created pyproject.toml at {pyproject_file}")
    return pyproject_file


async def build_wheel_package(agent_dir: Path, metadata: Dict[str, Any]) -> Path:
    """
    Build a Python wheel package from the agent source code.
    This follows the canonical deployment pattern.
    """
    logger.info(f"Building wheel package for agent in {agent_dir}")
    
    # Ensure pyproject.toml exists
    pyproject_file = agent_dir / "pyproject.toml"
    if not pyproject_file.exists():
        logger.info("Creating pyproject.toml for agent package")
        await create_pyproject_toml(agent_dir, metadata)
    
    # Ensure __init__.py exists in the agent directory for proper packaging
    init_file = agent_dir / "__init__.py"
    if not init_file.exists():
        with open(init_file, "w") as f:
            f.write('"""Agent package."""\n')
    
    # Run the build command to create wheel
    try:
        logger.info("Running python -m build to create wheel package")
        result = subprocess.run(
            ["python", "-m", "build", "--wheel", "--outdir", "dist"],
            cwd=agent_dir,
            capture_output=True,
            text=True,
            check=False
        )
        
        if result.returncode != 0:
            # Fallback to pip wheel if build module is not available
            logger.warning(f"python -m build failed: {result.stderr}")
            logger.info("Attempting fallback with pip wheel")
            
            # Create dist directory
            dist_dir = agent_dir / "dist"
            dist_dir.mkdir(exist_ok=True)
            
            result = subprocess.run(
                ["pip", "wheel", ".", "--wheel-dir", "dist", "--no-deps"],
                cwd=agent_dir,
                capture_output=True,
                text=True,
                check=True
            )
        
        logger.info(f"Build output: {result.stdout}")
        if result.stderr:
            logger.warning(f"Build warnings: {result.stderr}")
        
        # Find the generated wheel file
        dist_dir = agent_dir / "dist"
        wheel_files = list(dist_dir.glob("*.whl"))
        
        if not wheel_files:
            raise ValueError("No wheel file was generated during build")
        
        wheel_file = wheel_files[0]  # Take the first (and should be only) wheel file
        logger.info(f"Successfully built wheel package: {wheel_file}")
        
        return wheel_file
        
    except subprocess.CalledProcessError as e:
        logger.error(f"Failed to build wheel package: {e.stderr}")
        raise ValueError(f"Failed to build wheel package: {e.stderr}")
    except Exception as e:
        logger.error(f"Unexpected error building wheel package: {str(e)}")
        raise ValueError(f"Failed to build wheel package: {str(e)}")


async def create_agent_record(
    owner_id: str,
    agent_name: str,
    engine_id: str,
    deployment_id: str,
    metadata: Dict[str, Any]
):
    """Create or update agent record in Firestore."""
    # Check for existing agents with same name to determine suffix
    agents_ref = db.collection("agents")
    
    # Query for agents with same owner and base name
    existing_agents = []
    async for doc in agents_ref.where("owner_id", "==", owner_id).where("base_name", "==", agent_name).stream():
        existing_agents.append(doc.to_dict())
    
    # Determine suffix
    suffix = ""
    if existing_agents:
        # Find the highest suffix number
        max_suffix = 0
        for agent in existing_agents:
            agent_suffix = agent.get("suffix", "")
            if agent_suffix:
                try:
                    suffix_num = int(agent_suffix.replace("-", ""))
                    max_suffix = max(max_suffix, suffix_num)
                except ValueError:
                    pass
        suffix = f"-{max_suffix + 1}"
    
    # Create the full agent name with suffix
    full_agent_name = f"{agent_name}{suffix}"
    
    # Create agent document
    agent_id = f"{owner_id}_{full_agent_name}"
    agent_ref = db.collection("agents").document(agent_id)
    
    await agent_ref.set({
        "owner_id": owner_id,
        "base_name": agent_name,
        "full_name": full_agent_name,
        "suffix": suffix,
        "engine_id": engine_id,
        "deployment_id": deployment_id,
        "status": "ACTIVE",
        "created_at": firestore.SERVER_TIMESTAMP,
        "updated_at": firestore.SERVER_TIMESTAMP,
        "metadata": metadata,
        "url": f"agent.adk.build/{owner_id}/{full_agent_name}",
    })
    
    print(f"Created agent record: {agent_id} with URL: agent.adk.build/{owner_id}/{full_agent_name}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)# Trigger CI/CD v2