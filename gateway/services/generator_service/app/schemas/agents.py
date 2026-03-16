"""Agent schemas."""
from pydantic import BaseModel, Field, validator
from typing import Optional, List, Dict, Any
from enum import Enum


class AgentType(str, Enum):
    """Agent type enumeration."""
    STANDALONE = "standalone"
    WORKER = "worker"
    COORDINATOR = "coordinator"


class ExportFormat(str, Enum):
    """Export format enumeration."""
    STANDARD = "standard"
    DOCKER = "docker"
    DOCKER_WITH_MCP = "docker-with-mcp"


class MCPTransport(str, Enum):
    """MCP transport type."""
    HTTP = "http"
    STDIO = "stdio"
    SSE = "sse"


class WorkerConfig(BaseModel):
    """Worker agent configuration."""
    name: str = Field(..., description="Worker agent name")
    type: str = Field(..., description="Worker type (e.g., 'calendar', 'notion')")
    mcp_server: Optional[str] = Field(None, description="MCP server URL for the worker")
    port: Optional[int] = Field(None, description="Port for the worker service")


class MCPServerConfig(BaseModel):
    """MCP server configuration."""
    transport: MCPTransport = Field(..., description="Transport type")
    url: Optional[str] = Field(None, description="Server URL (for HTTP/SSE)")
    command: Optional[str] = Field(None, description="Command to run (for stdio)")
    headers: Optional[Dict[str, str]] = Field(None, description="HTTP headers")
    api_key: Optional[str] = Field(None, description="API key for authentication")


class AgentGenerationRequest(BaseModel):
    """Agent generation request."""
    name: str = Field(..., description="Agent name (lowercase, alphanumeric, underscores)")
    type: AgentType = Field(..., description="Agent type")
    description: Optional[str] = Field(None, description="Agent description")
    prompt: Optional[str] = Field(None, description="Custom agent prompt")
    model: Optional[str] = Field(None, description="Model to use (e.g., gemini-2.0-flash, gemini-1.5-pro-002)")
    export_format: ExportFormat = Field(ExportFormat.STANDARD, description="Export format")
    port: Optional[int] = Field(None, description="Agent service port", ge=1024, le=65535)
    
    # MCP configuration
    mcp_server: Optional[MCPServerConfig] = Field(None, description="MCP server configuration")
    
    # Coordinator-specific
    workers: Optional[List[WorkerConfig]] = Field(None, description="Worker configurations (for coordinators)")
    
    # Advanced options
    enable_a2a: bool = Field(True, description="Enable A2A communication")
    enable_memory: bool = Field(False, description="Enable memory persistence")
    custom_tools: Optional[List[Dict[str, Any]]] = Field(None, description="Custom tool definitions")
    
    @validator('name')
    def validate_name(cls, v):
        """Validate agent name."""
        import re
        if not re.match(r'^[a-z][a-z0-9_]*$', v):
            raise ValueError("Name must be lowercase, start with letter, contain only alphanumeric and underscores")
        return v


class AgentGenerationResponse(BaseModel):
    """Agent generation response."""
    success: bool
    agent_id: str
    metadata: Dict[str, Any]
    file_count: int
    download_url: str
    warnings: Optional[List[str]] = None
    message: Optional[str] = None


class AgentValidationRequest(BaseModel):
    """Agent validation request."""
    config: AgentGenerationRequest


class AgentValidationResponse(BaseModel):
    """Agent validation response."""
    valid: bool
    errors: List[str]
    warnings: List[str]
    suggestions: Optional[List[str]] = None