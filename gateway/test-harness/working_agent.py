"""Working Test Agent with proper query method"""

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


class TestAgent:
    """Agent class with query method for Vertex AI deployment."""
    
    def __init__(self):
        self.name = "Test Harness Agent"
        self.conditions = ["sunny", "cloudy", "rainy", "partly cloudy"]
    
    def query(self, input: str) -> str:
        """
        Main query method required by Vertex AI.
        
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
            condition = random.choice(self.conditions)
            temp = random.randint(60, 85)
            return f"Weather: {condition}, {temp}°F"
        
        elif "hello" in input_lower or "hi" in input_lower:
            return f"Hello! I'm {self.name}. I can tell you the time or weather. Just ask!"
        
        else:
            return "I can help with time and weather. Try asking 'What time is it?' or 'What's the weather?'"


# Create agent instance
agent = TestAgent()


if __name__ == "__main__":
    print(f"Deploying to project: {PROJECT_ID}, location: {LOCATION}")
    print("Using official vertexai.agent_engines.create() API...")
    print("Agent has query method:", hasattr(agent, 'query'))
    
    try:
        # Deploy using the official API
        remote_agent = agent_engines.create(
            agent,  # Pass the agent object with query method
            requirements=[],
            display_name="Test Harness Working Agent",
            description="Working test agent with query method"
        )
        
        # Extract engine ID
        engine_id = remote_agent.resource_name.split('/')[-1]
        
        print(f"\n✅ SUCCESS! Deployed with engine_id: {engine_id}")
        print(f"Full resource: {remote_agent.resource_name}")
        
        # Save engine ID
        with open("engine_id.txt", "w") as f:
            f.write(engine_id)
        print(f"Saved engine_id to engine_id.txt")
        
        # Test the agent
        print("\nTesting deployed agent...")
        try:
            response = remote_agent.query(input="Hello! What can you do?")
            print(f"Test response: {response}")
        except Exception as test_error:
            print(f"Test note: {test_error}")
            print("(Initial queries may fail while engine initializes)")
        
    except Exception as e:
        print(f"\n❌ Failed: {e}")
        import traceback
        traceback.print_exc()