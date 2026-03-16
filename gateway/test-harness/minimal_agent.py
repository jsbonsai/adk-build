"""Minimal Test Agent following Vertex AI documentation exactly"""

import vertexai
from vertexai import agent_engines
from datetime import datetime
import random

# Initialize Vertex AI
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
STAGING_BUCKET = "gs://adk-build-staging"

vertexai.init(
    project=PROJECT_ID,
    location=LOCATION,
    staging_bucket=STAGING_BUCKET
)


def agent_function(input: str) -> str:
    """
    A simple agent function that responds to queries.
    
    Args:
        input: The user's query string
        
    Returns:
        The agent's response string
    """
    input_lower = input.lower()
    
    # Handle different query types
    if "time" in input_lower:
        current_time = datetime.now()
        return f"Current time: {current_time.strftime('%I:%M %p on %B %d, %Y')}"
    
    elif "weather" in input_lower:
        conditions = ["sunny", "cloudy", "rainy", "partly cloudy"]
        condition = random.choice(conditions)
        temp = random.randint(60, 85)
        return f"Weather: {condition}, {temp}°F"
    
    elif "hello" in input_lower or "hi" in input_lower:
        return "Hello! I can tell you the time or weather. Just ask!"
    
    else:
        return "I can help with time and weather. Try asking 'What time is it?' or 'What's the weather?'"


if __name__ == "__main__":
    print(f"Deploying to project: {PROJECT_ID}, location: {LOCATION}")
    print("Using official vertexai.agent_engines.create() API...")
    
    try:
        # Deploy using the official API
        remote_agent = agent_engines.create(
            agent_function,
            requirements=[],
            display_name="Test Harness Minimal Agent",
            description="Minimal test agent for validation"
        )
        
        # Extract engine ID
        engine_id = remote_agent.resource_name.split('/')[-1]
        
        print(f"\n✅ SUCCESS! Deployed with engine_id: {engine_id}")
        print(f"Full resource: {remote_agent.resource_name}")
        
        # Save engine ID
        with open("engine_id.txt", "w") as f:
            f.write(engine_id)
        
        # Test the agent
        print("\nTesting agent...")
        response = remote_agent.query(input="What time is it?")
        print(f"Response: {response}")
        
    except Exception as e:
        print(f"\n❌ Failed: {e}")
        import traceback
        traceback.print_exc()