"""Test Harness Agent - Simple Weather/Time Agent with ADK Wrapper"""

from datetime import datetime
from typing import Optional
import random
import os

# Set ADK version environment variable to bypass version check
os.environ["ADK_VERSION"] = "1.0.0"

from vertexai.preview.reasoning_engines import AdkApp


class WeatherTimeAgent:
    """A simple agent that provides weather and time information."""
    
    def __init__(self, name: str = "Weather & Time Assistant"):
        self.name = name
        self.weather_conditions = ["sunny", "cloudy", "rainy", "partly cloudy", "foggy"]
    
    def get_current_time(self, timezone: Optional[str] = None) -> str:
        """Get the current time.
        
        Args:
            timezone: Optional timezone string (not implemented, uses system time)
            
        Returns:
            Current time as a formatted string
        """
        current_time = datetime.now()
        return f"The current time is {current_time.strftime('%I:%M %p on %B %d, %Y')}"
    
    def get_weather(self, location: str = "current location") -> str:
        """Get simulated weather information.
        
        Args:
            location: Location to get weather for (simulated)
            
        Returns:
            Simulated weather information
        """
        # This is a mock implementation for testing
        condition = random.choice(self.weather_conditions)
        temperature = random.randint(60, 85)
        return f"The weather in {location} is currently {condition} with a temperature of {temperature}°F"
    
    def chat(self, message: str) -> str:
        """Main chat interface for the agent.
        
        Args:
            message: User's input message
            
        Returns:
            Agent's response
        """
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
agent = WeatherTimeAgent(name="Test Harness Weather Bot")

# Wrap the agent with AdkApp for Vertex AI deployment
app = AdkApp(agent=agent)