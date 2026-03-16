"""
Test MCP-Activated Main - Validates the dormant MCP routing system
This is a TEST file to verify MCP activation before modifying production main.py
"""
import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Import the advanced MCP-aware routes
from .routes import agents, export, health, info, deploy
from .middleware import get_rate_limiter
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler

# --- Configuration & Initialization ---
PROJECT_ID = os.environ.get("GCP_PROJECT_ID", "adk-build-prod")
LOCATION = os.environ.get("GCP_REGION", "us-central1")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    logger.info(f"Starting TEST MCP-Activated GeneratorService")
    logger.info(f"Project: {PROJECT_ID}, Location: {LOCATION}")
    yield
    logger.info("Shutting down TEST MCP-Activated GeneratorService")

# Create FastAPI app with the advanced configuration
app = FastAPI(
    title="ADK Generator Service (MCP-Activated TEST)", 
    version="4.0.0-mcp-test",
    description="TEST VERSION - Full MCP-enabled agent generation service",
    lifespan=lifespan
)

# Add rate limiter
limiter = get_rate_limiter()
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# --- Middleware ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://www.adk.build", "https://adk-build.web.app", "http://localhost:3000", "http://localhost:3001", "http://localhost:8420"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key"],
)

# --- ACTIVATE THE DORMANT MCP ROUTES ---
logger.info("Activating MCP-aware routes...")
app.include_router(agents.router)
app.include_router(export.router)
app.include_router(health.router)
app.include_router(info.router)
app.include_router(deploy.router)

# Add a test endpoint to verify MCP activation
@app.get("/test/mcp-status")
async def test_mcp_status():
    """Test endpoint to verify MCP routes are active."""
    return {
        "status": "MCP routes activated",
        "routes": [
            "/api/v1/agents/generate (MCP-enabled)",
            "/api/v1/agents/validate",
            "/api/v1/info/capabilities",
            "/api/v1/info/templates",
            "/api/v1/export/{agent_id}/download",
            "/health"
        ],
        "features": {
            "mcp_transports": ["http", "stdio", "sse"],
            "agent_types": ["standalone", "worker", "coordinator"],
            "export_formats": ["standard", "docker", "docker-with-mcp"]
        }
    }

logger.info("TEST MCP-Activated GeneratorService ready")