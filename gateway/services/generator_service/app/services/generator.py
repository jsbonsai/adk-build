"""Generator service."""
import os
import json
import shutil
from pathlib import Path
from datetime import datetime
from typing import Tuple, List, Optional
from jinja2 import Environment, FileSystemLoader

from ..config import settings
from ..schemas.agents import AgentGenerationRequest, AgentGenerationResponse


class GeneratorService:
    """Service for generating ADK agents."""
    
    def __init__(self):
        """Initialize generator service."""
        self.templates_dir = settings.templates_dir
        self.output_dir = settings.generated_agents_dir
        
    async def validate_config(self, request: AgentGenerationRequest) -> Tuple[bool, List[str], List[str]]:
        """Validate agent configuration."""
        errors = []
        warnings = []
        
        # Validate name
        if len(request.name) < 3:
            errors.append("Agent name must be at least 3 characters")
        if len(request.name) > 50:
            errors.append("Agent name must be less than 50 characters")
            
        # Validate type-specific requirements
        if request.type == "coordinator" and not request.workers:
            warnings.append("Coordinator without workers will have limited functionality")
            
        if request.type == "worker" and not request.mcp_server:
            warnings.append("Worker agents typically benefit from MCP tool integration")
            
        # Validate port
        if request.port and (request.port < 1024 or request.port > 65535):
            errors.append("Port must be between 1024 and 65535")
            
        is_valid = len(errors) == 0
        return is_valid, errors, warnings
    
    async def generate_agent(self, request: AgentGenerationRequest) -> Tuple[AgentGenerationResponse, Path]:
        """Generate an ADK agent."""
        # Create timestamp
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        agent_id = f"{request.name}_{timestamp}"
        
        # Create output directory
        agent_dir = self.output_dir / request.name
        agent_dir.mkdir(parents=True, exist_ok=True)
        
        # Generate files (simplified for now)
        file_count = await self._generate_files(agent_dir, request)
        
        # Create metadata
        metadata = {
            "agent_id": agent_id,
            "name": request.name,
            "type": request.type.value,
            "generated_at": datetime.now().isoformat(),
            "export_format": request.export_format.value,
            "port": request.port or settings.default_agent_port_start,
            "a2a_port": (request.port or settings.default_agent_port_start) + settings.a2a_port_offset
        }
        
        # Save metadata
        metadata_file = agent_dir / "generation-metadata.json"
        with open(metadata_file, "w") as f:
            json.dump(metadata, f, indent=2)
        
        # Create response
        response = AgentGenerationResponse(
            success=True,
            agent_id=agent_id,
            metadata=metadata,
            file_count=file_count,
            download_url=f"/api/v1/export/{agent_id}/download",
            message=f"Agent '{request.name}' generated successfully"
        )
        
        return response, agent_dir
    
    async def _generate_files(self, output_dir: Path, request: AgentGenerationRequest) -> int:
        """Generate agent files."""
        file_count = 0
        
        # Create basic structure
        agent_module_dir = output_dir / request.name
        agent_module_dir.mkdir(exist_ok=True)
        
        # Create __init__.py
        init_file = agent_module_dir / "__init__.py"
        init_file.write_text(f'"""Generated {request.name} agent."""\n')
        file_count += 1
        
        # Create agent.py with the canonical Agent structure
        agent_file = agent_module_dir / "agent.py"
        agent_content = self._generate_agent_code(request)
        agent_file.write_text(agent_content)
        file_count += 1
        
        # Create cloud_deploy.py with AdkApp wrapper for cloud deployment
        cloud_deploy_file = agent_module_dir / "cloud_deploy.py"
        cloud_deploy_content = self._generate_cloud_deploy_code(request)
        cloud_deploy_file.write_text(cloud_deploy_content)
        file_count += 1
        
        # Create __main__.py for local execution with adk run
        main_file = agent_module_dir / "__main__.py"
        main_content = f"""\"\"\"Main entry point for local execution.\"\"\"
from .agent import root_agent

if __name__ == "__main__":
    # For local execution with 'adk run'
    print(f"Starting {request.name} agent locally...")
    # The ADK runtime will handle the agent when run with 'adk run'
    pass
"""
        main_file.write_text(main_content)
        file_count += 1
        
        # Create requirements.txt
        req_file = output_dir / "requirements.txt"
        requirements = [
            "google-adk>=1.0.0",
            "google-genai>=1.0.0",
            "google-cloud-aiplatform>=2.0.0",
            "vertexai>=1.0.0"
        ]
        if request.mcp_server:
            requirements.append("mcp>=0.1.0")
        req_file.write_text("\n".join(requirements))
        file_count += 1
        
        # Create README.md
        readme_file = output_dir / "README.md"
        readme_content = f"""# {request.name.title().replace('_', ' ')} Agent

Generated by ADK.Build Platform

## Structure

- `agent.py` - The main agent definition (compatible with local ADK runtime)
- `cloud_deploy.py` - Cloud deployment wrapper using AdkApp
- `requirements.txt` - Python dependencies

## Local Development

Run locally with ADK:
```bash
adk run {request.name}
```

## Cloud Deployment

This agent is ready for deployment to Vertex AI via the ADK.Build platform.

## Configuration

- Type: {request.type.value}
- Model: gemini-1.5-flash (configurable)
{f"- MCP Server: {request.mcp_server.transport.value if request.mcp_server else 'None'}" if request.mcp_server else ""}
"""
        readme_file.write_text(readme_content)
        file_count += 1
        
        # Create setup.py
        setup_file = output_dir / "setup.py"
        setup_content = f"""from setuptools import setup, find_packages

setup(
    name="{request.name}",
    version="1.0.0",
    packages=find_packages(),
    install_requires=[
        "google-adk>=1.0.0",
        "google-genai>=1.0.0", 
        "google-cloud-aiplatform>=2.0.0",
        "vertexai>=1.0.0"
    ],
    python_requires=">=3.11",
)
"""
        setup_file.write_text(setup_content)
        file_count += 1
        
        return file_count
    
    def _generate_agent_code(self, request: AgentGenerationRequest) -> str:
        """Generate agent Python code with canonical Agent structure."""
        # Build tools list if any are configured
        tools_section = ""
        if request.custom_tools:
            tools_section = f"""
# Custom tools configuration
tools = {request.custom_tools}
"""
        elif request.mcp_server:
            tools_section = """
# MCP server tools will be configured at runtime
tools = []
"""
        else:
            tools_section = """
# No tools configured
tools = []
"""
        
        # Use the prompt from request, or provide a default
        instruction = request.prompt or f"You are {request.name}, a helpful AI assistant."
        
        # Determine the model based on agent type and request
        # Use model from request if provided, otherwise use defaults
        if hasattr(request, 'model') and request.model:
            model = request.model
        else:
            # Default models - using gemini-2.0-flash as default
            model = "gemini-2.0-flash"
            if request.type == "coordinator":
                model = "gemini-2.0-flash"  # Use same model for now until we verify Pro works
        
        code = f'''"""
{request.name.title().replace('_', ' ')} Agent

Generated by ADK.Build Platform
Type: {request.type.value}
Description: {request.description or 'Generated ADK agent'}
"""

from google.adk.agents import Agent
{tools_section}

# Create the canonical Agent instance
# This structure is compatible with both local 'adk run' and cloud deployment
# Sanitize agent name: replace hyphens with underscores for ADK compatibility
root_agent = Agent(
    model="{model}",
    name="{request.name.replace('-', '_')}",
    instruction="""{instruction}""",
    tools=tools
)

# For debugging and local testing
if __name__ == "__main__":
    print(f"Agent '{request.name.replace('-', '_')}' initialized")
    print(f"Type: {request.type.value}")
    print(f"Model: {model}")
    print(f"Tools: {{len(tools)}} configured")
'''
        return code
    
    def _generate_cloud_deploy_code(self, request: AgentGenerationRequest) -> str:
        """Generate cloud deployment wrapper with AdkApp."""
        code = f'''"""
Cloud deployment wrapper for {request.name} agent.

This file contains the AdkApp wrapper required for Vertex AI deployment.
The BuildWorker will use this 'app' object when deploying to Vertex AI.
"""

from vertexai.preview.reasoning_engines import AdkApp
from .agent import root_agent

# Create the AdkApp wrapper for cloud deployment
# This is what the BuildWorker will look for and deploy
app = AdkApp(agent=root_agent)

# Optional: Add deployment-specific configuration
app.config = {{
    "deployment_type": "vertex_ai",
    "agent_type": "{request.type.value}",
    "enable_a2a": {str(request.enable_a2a).lower()},
    "enable_memory": {str(request.enable_memory).lower()}
}}

if __name__ == "__main__":
    print(f"Cloud deployment wrapper for '{request.name}' ready")
    print("Deploy this agent using the ADK.Build platform")
'''
        return code