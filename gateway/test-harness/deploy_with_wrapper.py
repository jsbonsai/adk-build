"""Deploy Test Harness Agent with ADK Wrapper to Vertex AI"""

import vertexai
from vertexai import agent_engines
import sys
import os

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Initialize Vertex AI
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
STAGING_BUCKET = "gs://adk-build-staging"

vertexai.init(
    project=PROJECT_ID, 
    location=LOCATION,
    staging_bucket=STAGING_BUCKET
)

print(f"Initializing Vertex AI with project: {PROJECT_ID}, location: {LOCATION}")

# Import the wrapped app
from test_agent_wrapper import app

print("Loaded Test Harness Agent with ADK wrapper")

# Define requirements for the agent
requirements = [
    "google-cloud-aiplatform>=1.74.0",
]

# Deploy using the OFFICIAL agent_engines.create() API
print("\n🚀 Deploying wrapped agent to Vertex AI Agent Engine...")
print("Using OFFICIAL vertexai.agent_engines.create() API")
print("This deployment will create a Vertex AI Reasoning Engine with ADK support...")

try:
    # Create the agent engine using the MANDATORY official API
    remote_agent = agent_engines.create(
        app,  # Pass the ADK-wrapped app
        requirements=requirements,
        display_name="Test Harness ADK Agent",
        description="Test harness agent with ADK wrapper for ADK.Build platform validation"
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
    try:
        test_response = remote_agent.query(input="Hello! What can you help me with?")
        print(f"Test query response: {test_response}")
    except Exception as test_error:
        print(f"Test query note: {test_error}")
        print("(Initial test queries may fail while the engine initializes)")
    
    print(f"\n📋 Deployment Summary:")
    print(f"- Engine ID: {engine_id}")
    print(f"- Project: {PROJECT_ID}")
    print(f"- Location: {LOCATION}")
    print(f"- Display Name: Test Harness ADK Agent")
    print(f"- Status: DEPLOYED")
    
except Exception as e:
    print(f"\n❌ Deployment failed: {str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)