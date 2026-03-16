#!/usr/bin/env python3
"""
Test script to validate the wheel building functionality for the BuildWorker.
This test creates a simple agent package and tests the wheel build process.
"""

import asyncio
import tempfile
import shutil
from pathlib import Path
import json
import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import (
    create_pyproject_toml,
    build_wheel_package,
    create_adk_app_wrapper,
    read_agent_metadata
)


async def create_test_agent_package(temp_dir: Path) -> Path:
    """Create a test agent package structure."""
    agent_dir = temp_dir / "test_agent"
    agent_dir.mkdir(exist_ok=True)
    
    # Create agent.py
    agent_code = '''"""Test Agent for ADK.Build platform."""

class TestAgent:
    """A simple test agent."""
    
    def __init__(self):
        self.name = "Test Agent"
        self.version = "1.0.0"
    
    def query(self, input: str) -> str:
        """Process a query."""
        return f"Test Agent Response: {input}"

# Create an instance
agent = TestAgent()
'''
    
    with open(agent_dir / "agent.py", "w") as f:
        f.write(agent_code)
    
    # Create metadata.json
    metadata = {
        "name": "test-agent",
        "version": "1.0.0",
        "description": "Test agent for wheel build validation",
        "owner_id": "test-user",
        "entry_point": "agent",
        "agent_class": "agent"
    }
    
    with open(agent_dir / "metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)
    
    # Create requirements.txt
    requirements = [
        "pydantic>=2.0.0",
        "fastapi>=0.104.0"
    ]
    
    with open(agent_dir / "requirements.txt", "w") as f:
        f.write("\n".join(requirements))
    
    return agent_dir


async def test_wheel_build():
    """Test the wheel building process."""
    print("=" * 60)
    print("Testing Canonical Wheel Build Process")
    print("=" * 60)
    
    with tempfile.TemporaryDirectory() as temp_dir:
        temp_path = Path(temp_dir)
        
        # Step 1: Create test agent package
        print("\n1. Creating test agent package...")
        agent_dir = await create_test_agent_package(temp_path)
        print(f"   Created agent package at: {agent_dir}")
        
        # Step 2: Read metadata
        print("\n2. Reading agent metadata...")
        metadata = await read_agent_metadata(agent_dir)
        print(f"   Agent name: {metadata['name']}")
        print(f"   Version: {metadata['version']}")
        print(f"   Description: {metadata['description']}")
        
        # Step 3: Create AdkApp wrapper
        print("\n3. Creating AdkApp wrapper...")
        app_file = await create_adk_app_wrapper(agent_dir, metadata)
        print(f"   Created app.py at: {app_file}")
        
        # Read and display the generated app.py
        with open(app_file, "r") as f:
            app_content = f.read()
        print("\n   Generated app.py content:")
        for line in app_content.split("\n"):
            print(f"   {line}")
        
        # Step 4: Create pyproject.toml
        print("\n4. Creating pyproject.toml...")
        pyproject_file = await create_pyproject_toml(agent_dir, metadata)
        print(f"   Created pyproject.toml at: {pyproject_file}")
        
        # Read and display the generated pyproject.toml
        with open(pyproject_file, "r") as f:
            pyproject_content = f.read()
        print("\n   Generated pyproject.toml content:")
        for line in pyproject_content.split("\n")[:20]:  # Show first 20 lines
            print(f"   {line}")
        
        # Step 5: Build wheel package
        print("\n5. Building wheel package...")
        try:
            wheel_file = await build_wheel_package(agent_dir, metadata)
            print(f"   ✅ Successfully built wheel: {wheel_file}")
            print(f"   Wheel filename: {wheel_file.name}")
            print(f"   Wheel size: {wheel_file.stat().st_size} bytes")
            
            # List contents of dist directory
            dist_dir = agent_dir / "dist"
            if dist_dir.exists():
                print("\n   Contents of dist directory:")
                for file in dist_dir.iterdir():
                    print(f"   - {file.name} ({file.stat().st_size} bytes)")
            
            print("\n" + "=" * 60)
            print("✅ CANONICAL WHEEL BUILD TEST PASSED")
            print("=" * 60)
            
        except Exception as e:
            print(f"\n   ❌ Failed to build wheel: {str(e)}")
            print("\n" + "=" * 60)
            print("❌ WHEEL BUILD TEST FAILED")
            print("=" * 60)
            raise


if __name__ == "__main__":
    # Set up minimal logging
    import logging
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    
    # Run the test
    asyncio.run(test_wheel_build())