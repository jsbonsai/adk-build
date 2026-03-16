import os
import json
import uuid
import logging
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from google.cloud import firestore
import vertexai
from vertexai import agent_engines
from .clerk_auth import clerk_auth_middleware

# --- Configuration & Initialization ---
PROJECT_ID = os.environ.get("GCP_PROJECT_ID", "adk-build-prod")
LOCATION = os.environ.get("GCP_REGION", "us-central1")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Initializing Vertex AI SDK for project='{PROJECT_ID}', location='{LOCATION}'")
    vertexai.init(project=PROJECT_ID, location=LOCATION)
    yield
    logger.info("ProxyService shutdown.")

app = FastAPI(title="ADK Proxy Service", version="3.0.0-gold", lifespan=lifespan)
db = firestore.AsyncClient()

# --- Middleware ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://www.adk.build", "https://adk-build.web.app", "http://localhost:3000", "http://localhost:3001", "http://localhost:8420"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def auth_middleware(request: Request, call_next):
    """
    This middleware activates Clerk JWT validation for all relevant endpoints.
    It populates request.state.user_id, which is essential for the application's logic.
    """
    return await clerk_auth_middleware(request, call_next)

# --- Helper Functions ---
async def get_engine_id_from_firestore(owner_id: str, agent_name: str) -> str:
    doc_id = f"{owner_id}_{agent_name}"
    doc_ref = db.collection("agents").document(doc_id)
    doc = await doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail=f"Agent '{agent_name}' not found.")
    return doc.to_dict().get("engine_id")

async def get_or_create_session(user_id: str, owner_id: str, agent_name: str) -> str:
    """
    Gets a valid session resource name for a user and agent.
    If a valid session exists in our Firestore store, it's returned.
    Otherwise, a new one is created via the SDK and its full resource name is stored.
    This is the canonical "get or create" pattern.
    """
    session_doc_id = f"{user_id}_{owner_id}_{agent_name}"
    session_ref = db.collection("agent_sessions").document(session_doc_id)
    
    # 1. GET: Attempt to retrieve the existing session from Firestore
    doc = await session_ref.get()
    if doc.exists:
        session_resource_name = doc.to_dict().get("sessionResourceName")
        if session_resource_name:
            logger.info(f"Found existing session for user '{user_id}': {session_resource_name}")
            # Optional: Add validation here to check if the session is still valid on the backend.
            return session_resource_name

    logger.info(f"No active session found for user '{user_id}'. Creating a new one...")
    
    # 2. CREATE: If not found, create a new session using the SDK
    try:
        engine_id = await get_engine_id_from_firestore(owner_id, agent_name)
        agent = agent_engines.get(engine_id)
        
        # The SDK's create_session method returns a dictionary with the full resource name.
        session_info = agent.create_session(user_id=user_id)
        
        # The session resource name is in the 'id' key of the returned dictionary.
        new_session_resource_name = session_info['id'] 
        
        logger.info(f"Successfully created new session. Resource Name: {new_session_resource_name}")

        # 3. SAVE: Persist the new session's full resource name for future use
        await session_ref.set({
            "sessionResourceName": new_session_resource_name,
            "createdAt": firestore.SERVER_TIMESTAMP
        })
        
        return new_session_resource_name
    except Exception as e:
        logger.error(f"Failed to get or create session for agent '{agent_name}': {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to create or retrieve agent session.")

# --- API Endpoints ---
@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.post("/{owner_id}/{agent_name_with_suffix}/query")
async def proxy_query(request: Request, owner_id: str, agent_name_with_suffix: str):
    # Get the authenticated user_id from request.state (populated by Clerk middleware)
    user_id = request.state.user_id 
    try:
        # This now returns the full, correct resource name from the SDK
        session_id = await get_or_create_session(user_id, owner_id, agent_name_with_suffix)
        
        engine_id = await get_engine_id_from_firestore(owner_id, agent_name_with_suffix)
        agent = agent_engines.get(engine_id)
        request_data = await request.json()

        # Construct the canonical payload that the SDK expects.
        # It must match the structure of a google.genai.types.Content object.
        sdk_payload = {
            "message": {
                "role": "user",
                "parts": [
                    {"text": request_data.get("input", "")}
                ]
            },
            "session_id": session_id,  # Use the session ID directly from the helper
            "user_id": user_id
        }

        stream = agent.stream_query(**sdk_payload)
        full_response = {}
        for chunk in stream:
            if isinstance(chunk, dict) and chunk.get('parts'):
                full_response = chunk
        
        return JSONResponse(content=full_response)

    except Exception as e:
        logger.error(f"Error in proxy_query for agent '{agent_name_with_suffix}': {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to query agent.")
        
@app.get("/api/v1/agents")
async def list_agents(request: Request):
    """
    Lists all agents owned by the currently authenticated user.
    """
    # Get the authenticated user_id from request.state (populated by Clerk middleware)
    user_id = request.state.user_id 
    
    logger.info(f"Fetching agents for owner_id: {user_id}")
    
    try:
        agents_ref = db.collection("agents").where("owner_id", "==", user_id)
        agents_stream = agents_ref.stream()
        
        agent_list = []
        async for agent in agents_stream:
            agent_data = agent.to_dict()
            # Convert Firestore timestamps to ISO strings for JSON serialization
            if 'created_at' in agent_data and agent_data['created_at']:
                agent_data['created_at'] = agent_data['created_at'].isoformat()
            if 'updated_at' in agent_data and agent_data['updated_at']:
                agent_data['updated_at'] = agent_data['updated_at'].isoformat()
            agent_list.append(agent_data)
        
        return JSONResponse(content={"agents": agent_list})
    except Exception as e:
        logger.error(f"Error fetching agents for user '{user_id}': {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to fetch agents.")

@app.post("/{owner_id}/{agent_name}/streamQuery")
async def proxy_stream_query(request: Request, owner_id: str, agent_name: str):
    """
    Receives a query, forwards it to the specified agent's stream_query method,
    and streams the response back as a text/event-stream.
    """
    # Get the authenticated user_id from request.state (populated by Clerk middleware)
    user_id = request.state.user_id 
    
    try:
        # This now returns the full, correct resource name from the SDK
        session_id = await get_or_create_session(user_id, owner_id, agent_name)
        
        engine_id = await get_engine_id_from_firestore(owner_id, agent_name)
        agent = agent_engines.get(engine_id)
        request_data = await request.json()

        sdk_payload = {
            "message": {
                "role": "user",
                "parts": [
                    {"text": request_data.get("input", "")}
                ]
            },
            "session_id": session_id,  # Use the session ID directly from the helper
            "user_id": user_id
        }
        
        logger.info(f"Initiating stream query for agent '{agent_name}' with session '{session_id}'")

        async def event_generator():
            try:
                stream = agent.stream_query(**sdk_payload)
                for chunk in stream:
                    # The SDK yields dictionaries; we format them as SSE data events.
                    yield f"data: {json.dumps(chunk)}\n\n"
                    await asyncio.sleep(0.01) # Small delay to ensure chunks are sent separately
            except Exception as e:
                logger.error(f"Error during agent stream for '{agent_name}': {e}", exc_info=True)
                error_event = {"error": "An error occurred during streaming."}
                yield f"data: {json.dumps(error_event)}\n\n"

        return StreamingResponse(event_generator(), media_type="text/event-stream")

    except Exception as e:
        logger.error(f"Error in proxy_stream_query for agent '{agent_name}': {e}", exc_info=True)
        # For non-streaming errors (e.g., agent not found), raise HTTPException.
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail="Failed to initiate agent stream.")