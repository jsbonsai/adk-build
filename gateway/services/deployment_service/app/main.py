from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import os
from pydantic import BaseModel
from google.cloud import tasks_v2, firestore
import json
import logging

# Import Clerk authentication from local module
from .clerk_auth import clerk_auth_middleware

from .config import config

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = FastAPI()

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
    # TEMPORARY: Skip auth for /api/v1/deploy endpoint to test
    if request.url.path == "/api/v1/deploy":
        logger.warning("TEMPORARY: Skipping auth for deployment endpoint")
        request.state.user_id = "user_31iCE9oF9f4VeN8M2p4t54y4jtG"  # Hardcode for testing
        return await call_next(request)
    return await clerk_auth_middleware(request, call_next)

# Validate configuration on startup
config.validate()

# Initialize GCP clients - lazy loading to avoid startup issues
db = None
tasks_client = None

def get_db():
    global db
    if db is None:
        db = firestore.AsyncClient(project=config.GCP_PROJECT_ID)
    return db

def get_tasks_client():
    global tasks_client
    if tasks_client is None:
        tasks_client = tasks_v2.CloudTasksClient()
    return tasks_client

# Use configuration from config module
PROJECT_ID = config.GCP_PROJECT_ID
LOCATION = config.GCP_REGION
TASK_QUEUE = config.TASK_QUEUE
BUILD_WORKER_URL = config.BUILD_WORKER_URL
WORKER_SA_EMAIL = config.WORKER_SERVICE_ACCOUNT_EMAIL


class DeployRequest(BaseModel):
    """Deployment request model - only requires deployment_id."""
    deployment_id: str


# --- Service-Specific Endpoints ---

@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/v1/deploy", status_code=202)
async def deploy_agent(deploy_req: DeployRequest):
    """
    Initiate agent deployment process.
    Looks up the deployment record from Firestore and enqueues a Cloud Task for async processing.
    """
    deployment_id = deploy_req.deployment_id
    logger.info(f"Received deployment request for deployment_id: {deployment_id}")
    
    # 1. Retrieve the deployment record from Firestore
    logger.info(f"Fetching deployment record from Firestore: {deployment_id}")
    db_client = get_db()
    deployment_ref = db_client.collection("deployments").document(deployment_id)
    doc = await deployment_ref.get()
    
    if not doc.exists:
        logger.error(f"Deployment record not found: {deployment_id}")
        raise HTTPException(status_code=404, detail=f"Deployment {deployment_id} not found")
    
    deployment_data = doc.to_dict()
    logger.info(f"Retrieved deployment data for {deployment_id}")
    
    # Extract required fields from the deployment record
    owner_id = deployment_data.get("owner_id")
    agent_id = deployment_data.get("agent_id")
    gcs_source_uri = deployment_data.get("gcs_source_uri")
    
    logger.info(f"Deployment details - Owner: {owner_id}, Agent: {agent_id}, GCS URI: {gcs_source_uri}")
    
    # Validate that all required fields are present
    if not all([owner_id, agent_id, gcs_source_uri]):
        missing_fields = []
        if not owner_id:
            missing_fields.append("owner_id")
        if not agent_id:
            missing_fields.append("agent_id")
        if not gcs_source_uri:
            missing_fields.append("gcs_source_uri")
        logger.error(f"Missing required fields for deployment {deployment_id}: {missing_fields}")
        raise HTTPException(
            status_code=422, 
            detail=f"Deployment record missing required fields: {', '.join(missing_fields)}"
        )
    
    # 2. Update the deployment status to PENDING (if not already)
    if deployment_data.get("status") != "PENDING":
        logger.info(f"Updating deployment {deployment_id} status to PENDING")
        await deployment_ref.update({
            "status": "PENDING",
            "updated_at": firestore.SERVER_TIMESTAMP,
        })

    # 3. Construct and enqueue Cloud Task with complete information
    tasks_client = get_tasks_client()
    parent = tasks_client.queue_path(PROJECT_ID, LOCATION, TASK_QUEUE)
    task_payload = {
        "deployment_id": deployment_id,
        "gcs_source_uri": gcs_source_uri,
        "owner_id": owner_id,  # <-- ADD THIS LINE
        "agent_name": agent_id  # <-- ADD THIS LINE (agent_id from Firestore is the agent_name)
    }
    
    logger.info(f"Creating Cloud Task for deployment {deployment_id}")
    logger.info(f"Task payload: {json.dumps(task_payload)}")
    
    task = {
        "http_request": {
            "http_method": tasks_v2.HttpMethod.POST,
            "url": f"{BUILD_WORKER_URL}/process-build",
            "oidc_token": {"service_account_email": WORKER_SA_EMAIL},
            "headers": {"Content-type": "application/json"},
            "body": json.dumps(task_payload).encode(),
        }
    }

    tasks_client.create_task(parent=parent, task=task)
    logger.info(f"Successfully queued deployment task for {deployment_id}")
    
    return {
        "deployment_id": deployment_id,
        "status": "PENDING",
        "message": "Deployment has been queued for processing.",
        "status_check_url": f"/api/v1/deployments/{deployment_id}"
    }


@app.get("/api/v1/deployments/{deployment_id}")
async def get_deployment_status(deployment_id: str):
    """
    Get the status of a deployment.
    """
    db_client = get_db()
    deployment_ref = db_client.collection("deployments").document(deployment_id)
    doc = await deployment_ref.get()
    
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Deployment not found")
    
    deployment = doc.to_dict()
    status = deployment.get("status", "UNKNOWN")
    
    # Map status to user-facing message
    status_messages = {
        "PENDING": "Your deployment is in the queue.",
        "BUILDING": "Building your agent's container...",
        "DEPLOYING": "Deploying to the agent cloud...",
        "COMPLETED": "Success! Your agent is live.",
        "FAILED": "Something went wrong. Please check the logs."
    }
    
    return {
        "deployment_id": deployment_id,
        "status": status,
        "message": status_messages.get(status, "Unknown status"),
        "engine_id": deployment.get("engine_id"),
        "created_at": deployment.get("created_at"),
        "updated_at": deployment.get("updated_at"),
        "error_message": deployment.get("error_message") if status == "FAILED" else None
    }