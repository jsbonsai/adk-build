"""Deploy Test Harness Agent to Vertex AI Agent Engine"""

import vertexai
from vertexai import agent_engines
from vertexai.preview.reasoning_engines import AdkApp
import sys
import os

# Add current directory to path to import main.py
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Initialize Vertex AI
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"

vertexai.init(project=PROJECT_ID, location=LOCATION)

print(f"Initializing Vertex AI with project: {PROJECT_ID}, location: {LOCATION}")

# Import the app from main.py
from main import app, agent

print("Loaded Test Harness Weather Bot agent")

# Define requirements for the agent
requirements = [
    "google-cloud-aiplatform",
]

# Deploy using the official agent_engines.create() API
print("\nDeploying agent to Vertex AI Agent Engine...")
print("This may take a few minutes...")

try:
    # Create the agent engine using the MANDATORY API
    remote_agent = agent_engines.create(
        app,
        requirements=requirements,
        display_name="Test Harness Canonical Agent",
        description="Test harness agent for ADK.Build platform validation"
    )
    
    # Extract the engine ID from the resource name
    # Format: projects/{project}/locations/{location}/reasoningEngines/{engine_id}
    engine_id = remote_agent.resource_name.split('/')[-1]
    
    print(f"\n✅ Deployment successful!")
    print(f"Engine ID: {engine_id}")
    print(f"Full resource name: {remote_agent.resource_name}")
    
    # Save engine ID to file for reference
    with open("engine_id.txt", "w") as f:
        f.write(engine_id)
    print(f"\nEngine ID saved to engine_id.txt")
    
    # Test the deployed agent
    print("\n🧪 Testing deployed agent...")
    test_response = remote_agent.query(input="What's the weather?")
    print(f"Test query response: {test_response}")
    
except Exception as e:
    print(f"\n❌ Deployment failed: {str(e)}")
    sys.exit(1)