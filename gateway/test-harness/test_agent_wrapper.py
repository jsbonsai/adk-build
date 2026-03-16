"""Test ADK Wrapper Agent for Vertex AI"""

import os
import sys
from datetime import datetime
import random
from typing import Optional

# Set the ADK version environment variable before importing
os.environ["ADK_VERSION"] = "1.0.0"

# Patch the get_adk_version function before importing AdkApp
import vertexai.preview.reasoning_engines.templates.adk as adk_module

def patched_get_adk_version():
    """Return a valid ADK version to bypass the version check."""
    return "1.0.0"

# Replace the function
adk_module.get_adk_version = patched_get_adk_version

# Now import AdkApp
from vertexai.preview.reasoning_engines import AdkApp


class TestHarnessAgent:
    """Test harness agent with weather and time capabilities."""
    
    def __init__(self):
        self.name = "Test Harness Weather Bot"
        self.weather_conditions = ["sunny", "cloudy", "rainy", "partly cloudy", "foggy"]
    
    def get_current_time(self, timezone: Optional[str] = None) -> str:
        """Get the current time."""
        current_time = datetime.now()
        return f"The current time is {current_time.strftime('%I:%M %p on %B %d, %Y')}"
    
    def get_weather(self, location: str = "your location") -> str:
        """Get simulated weather information."""
        condition = random.choice(self.weather_conditions)
        temperature = random.randint(60, 85)
        return f"The weather in {location} is currently {condition} with a temperature of {temperature}°F"
    
    def chat(self, message: str) -> str:
        """Main chat interface for the agent."""
        message_lower = message.lower()
        
        if "time" in message_lower:
            return self.get_current_time()
        elif "weather" in message_lower:
            # Extract location if mentioned
            if "in " in message_lower:
                parts = message.split("in ")
                if len(parts) > 1:
                    location = parts[1].strip().rstrip("?.")
                    return self.get_weather(location)
            return self.get_weather()
        elif "hello" in message_lower or "hi" in message_lower:
            return f"Hello! I'm {self.name}. I can help you with weather and time information. Just ask!"
        else:
            return (f"I'm {self.name}, and I can help you with:\n"
                   "- Current time (ask 'What time is it?')\n"
                   "- Weather information (ask 'What's the weather?')\n"
                   "Try asking me about the weather or time!")


# Create the agent instance
agent = TestHarnessAgent()

# Wrap with AdkApp
app = AdkApp(agent=agent)