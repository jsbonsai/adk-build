import os
import logging
import uuid
import tarfile
import tempfile
from datetime import datetime
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict
from enum import Enum
from google.cloud import firestore, storage

# --- Configuration & Initialization ---
# Allowed models and default configuration
ALLOWED_MODELS = {"gemini-2.5-flash", "gemini-1.5-pro-latest"}
DEFAULT_MODEL = "gemini-2.5-flash"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = FastAPI(title="ADK Generator Service", version="3.0.0-gold")

# --- Middleware ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://www.adk.build", "https://adk-build.web.app", "http://localhost:3000", "http://localhost:3001", "http://localhost:8420"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
# NOTE: Clerk auth middleware will be added here in a future epic.

# --- Pydantic Models ---
# MCP Configuration Models (Reference: app/schemas/agents.py)
class MCPTransport(str, Enum):
    """MCP transport type."""
    HTTP = "http"
    STDIO = "stdio"
    SSE = "sse"

class MCPServerConfig(BaseModel):
    """MCP server configuration."""
    transport: MCPTransport
    url: Optional[str] = None  # For HTTP/SSE transports
    command: Optional[str] = None  # For STDIO transport
    # Note: headers/api_key omitted for this epic

class GenerationRequest(BaseModel):
    owner_id: str
    agent_name: str
    system_prompt: str
    model: Optional[str] = None  # Optional model selection
    mcp_servers: Optional[List[MCPServerConfig]] = None  # MCP multi-tool support

class GenerationResponse(BaseModel):
    deployment_id: str
    status: str
    message: str
    gcs_source_uri: str

# --- API Endpoints ---
@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.post("/api/v1/agents/generate", response_model=GenerationResponse)
async def generate_agent_package(request: GenerationRequest):
    deployment_id = f"dep_{uuid.uuid4().hex[:12]}"
    logger.info(f"Generating agent '{request.agent_name}' for owner '{request.owner_id}'")

    try:
        storage_client = storage.Client()
        db = firestore.Client()

        # --- Canonical Agent Generation Logic ---
        sanitized_agent_name = request.agent_name.replace("-", "_")
        
        # Validate the incoming model
        agent_model = request.model
        if agent_model and agent_model not in ALLOWED_MODELS:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid model '{agent_model}'. Allowed models are: {list(ALLOWED_MODELS)}"
            )
        
        # Use the provided model or the default
        final_agent_model = agent_model or DEFAULT_MODEL

        # --- Dynamic Tool Generation Logic for MCP (Deferred Initialization) ---
        tool_imports = set()
        tool_definitions = []
        tool_names = ["get_current_timestamp"]  # Always include the default tool

        if request.mcp_servers:
            # Add MCP toolset imports
            tool_imports.add("from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset, StdioConnectionParams, SseConnectionParams, StdioServerParameters, StreamableHTTPConnectionParams")
            
            for i, server in enumerate(request.mcp_servers):
                tool_var_name = f"mcp_tool_{i}"
                connection_params_str = ""  # Build this string dynamically based on transport
                
                if server.transport == MCPTransport.HTTP:
                    # HTTP transport uses StreamableHTTPConnectionParams
                    connection_params_str = f'StreamableHTTPConnectionParams(url="{server.url}")'
                
                elif server.transport == MCPTransport.SSE:
                    # SSE transport uses SseConnectionParams
                    connection_params_str = f'SseConnectionParams(url="{server.url}")'
                
                elif server.transport == MCPTransport.STDIO:
                    # STDIO transport uses StdioConnectionParams with server parameters
                    command_parts = server.command.split() if server.command else []
                    command = command_parts[0] if command_parts else ""
                    args = command_parts[1:] if len(command_parts) > 1 else []
                    connection_params_str = f"""StdioConnectionParams(
    server_params=StdioServerParameters(
        command='{command}',
        args={args}
    )
)"""
                
                # Generate tool definition with appropriate connection params
                if connection_params_str:
                    tool_definitions.append(f"""# MCP Tool {i}: {server.transport} transport
{tool_var_name} = MCPToolset(
    connection_params={connection_params_str},
    errlog=None  # CRITICAL BUG WORKAROUND for pickle serialization
)""")
                    tool_names.append(tool_var_name)

        # REVISED: Assemble the final agent.py code with Canonical Synchronous Pattern
        final_tool_imports = "\n".join(list(tool_imports))
        # Tool definitions will now be at module level, not indented
        final_tool_definitions = "\n".join(tool_definitions) if tool_definitions else ""
        
        agent_code = f'''
# agent.py - Generated by ADK.Build using Canonical Synchronous Pattern
from google.adk.agents import Agent
{final_tool_imports}
import datetime

def get_current_timestamp() -> str:
    """A default tool to ensure the agent is executable on Vertex AI."""
    return f"The current server time is: {{datetime.datetime.now().isoformat()}}"

# --- Tool Definitions (Instantiated at Module Level) ---
{final_tool_definitions}

# Collect all tools into a single list
tools = [{', '.join(tool_names)}]

# The agent instance MUST be named 'root_agent' for ADK compatibility.
# This is the simple, declarative pattern required for deployment.
root_agent = Agent(
    model="{final_agent_model}",
    name="{sanitized_agent_name}",
    instruction="""{request.system_prompt}""",
    tools=tools
)
'''
        with tempfile.TemporaryDirectory() as temp_dir:
            agent_dir = Path(temp_dir)
            (agent_dir / "agent.py").write_text(agent_code.strip())

            # Create the mandatory AdkApp wrapper
            cloud_deploy_code = '''
# cloud_deploy.py - Generated by ADK.Build
from vertexai.preview.reasoning_engines import AdkApp
from agent import root_agent

app = AdkApp(agent=root_agent)
'''
            (agent_dir / "cloud_deploy.py").write_text(cloud_deploy_code.strip())
            
            # Create the canonical requirements file
            requirements_content = """
google-cloud-aiplatform[adk,agent_engines]>=1.88.0
google-adk>=1.10.0
cloudpickle==3.0.0
"""
            (agent_dir / "requirements.txt").write_text(requirements_content.strip())
            
            # Package the artifact
            package_path = Path(temp_dir) / f"{deployment_id}.tar.gz"
            with tarfile.open(package_path, "w:gz") as tar:
                tar.add(agent_dir / "agent.py", arcname="agent.py")
                tar.add(agent_dir / "cloud_deploy.py", arcname="cloud_deploy.py")
                tar.add(agent_dir / "requirements.txt", arcname="requirements.txt")
            
            # Upload to GCS
            bucket_name = "adk-build-agents"
            gcs_path = f"{request.owner_id}/{request.agent_name}/{deployment_id}.tar.gz"
            blob = storage_client.bucket(bucket_name).blob(gcs_path)
            blob.upload_from_filename(str(package_path))
            gcs_uri = f"gs://{bucket_name}/{gcs_path}"
            logger.info(f"Successfully uploaded package to {gcs_uri}")

            # Store initial record in Firestore
            db.collection("deployments").document(deployment_id).set({
                "deployment_id": deployment_id,
                "owner_id": request.owner_id,
                "agent_id": request.agent_name,
                "gcs_source_uri": gcs_uri,
                "status": "GENERATED",
                "created_at": firestore.SERVER_TIMESTAMP,
                "system_prompt": request.system_prompt,
            })

        return GenerationResponse(
            deployment_id=deployment_id,
            status="success",
            message="Agent package generated successfully",
            gcs_source_uri=gcs_uri
        )
    except Exception as e:
        logger.error(f"Generation failed for '{request.agent_name}': {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Generation failed due to an internal error.")