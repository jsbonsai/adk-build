"""API Configuration for ADK Generator."""
import os
from typing import Optional
from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """API Settings."""
    
    # API Configuration
    api_title: str = "ADK Agent Generator API"
    api_version: str = "1.0.0"
    api_description: str = """
## ADK Agent Generator API

Generate production-ready Google ADK agents with MCP (Model Context Protocol) and A2A (Agent-to-Agent) support.

### Key Features
- 🤖 **Agent Types**: Standalone, Worker, and Coordinator agents
- 🔧 **MCP Integration**: HTTP APIs (Composio), CLI tools (Context7), SSE servers (OpenMemory)
- 🚀 **Export Options**: Standard Python package or Docker containers
- 🔗 **A2A Communication**: Built-in agent-to-agent delegation support
- 📦 **Complete Package**: Includes setup scripts, documentation, and configuration

### Quick Start
1. Get an API key (use `test-api-key-change-in-production` for testing)
2. Choose an agent type and MCP server
3. Generate your agent with one API call
4. Download and deploy

### Popular Use Cases
- **Memory Assistant**: AI with persistent memory using Context7
- **Notion Integration**: Workspace management via Composio MCP
- **Multi-Agent Systems**: Coordinators managing specialized workers
- **Task Automation**: Calendar, email, and task management

### Rate Limits
- 5 requests per minute per API key
- Contact support for higher limits
    """
    
    # Server Configuration
    host: str = "0.0.0.0"
    port: int = 8000
    debug: bool = False
    
    # API Keys (for authentication)
    api_key_header_name: str = "X-API-Key"
    master_api_key: Optional[str] = os.getenv("GENERATOR_API_KEY", "test-api-key-change-in-production")
    disable_auth: bool = os.getenv("DISABLE_AUTH", "false").lower() == "true"
    trust_api_gateway: bool = os.getenv("TRUST_API_GATEWAY", "true").lower() == "true"
    
    # Rate Limiting
    rate_limit_per_minute: int = 5
    
    # File Storage
    generated_agents_dir: Path = Path("/app") / "generated_agents"
    templates_dir: Path = Path("/app") / "app" / "templates"
    temp_dir: Path = Path("/tmp/adk_generator")
    
    # Cache Configuration
    enable_cache: bool = True
    cache_ttl_seconds: int = 3600  # 1 hour
    
    # Export Configuration
    max_export_size_mb: int = 100
    allowed_export_formats: list[str] = ["standard", "docker", "docker-with-mcp"]
    
    # Generator Settings
    default_adk_version: str = "1.11.0"
    default_agent_port_start: int = 9400
    a2a_port_offset: int = 1000
    
    # MCP Test Servers (from user input)
    test_mcp_servers: dict = {
        "http": {
            "notion": "https://mcp.composio.dev/composio/server/202abf14-4e28-45f8-96bd-2e83ce2ebf01/mcp?include_composio_helper_actions=true",
            "calendar": "https://mcp.composio.dev/composio/server/63680d2a-818e-498e-870f-9de49b717ad5/mcp?useComposioHelperActions=true"
        },
        "stdio": {
            "context7": "npx -y @upstash/context7-mcp"
        },
        "sse": {
            "openmemory": "http://localhost:8765/mcp/openmemory/sse/mac"
        }
    }
    
    # Platform deployment settings (optional)
    platform_url: Optional[str] = os.getenv("PLATFORM_URL")
    platform_api_key: Optional[str] = os.getenv("PLATFORM_API_KEY")
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "allow"  # Allow extra fields for flexibility


# Create global settings instance
settings = Settings()


# Ensure directories exist
settings.generated_agents_dir.mkdir(parents=True, exist_ok=True)
settings.temp_dir.mkdir(parents=True, exist_ok=True)