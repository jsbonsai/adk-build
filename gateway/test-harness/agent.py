"""Test Harness Agent - Properly Structured for Vertex AI"""

from datetime import datetime
from typing import Optional
import random


class WeatherTimeAgent:
    """A simple agent that provides weather and time information."""
    
    def __init__(self):
        self.name = "Test Harness Weather Bot"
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
    
    def query(self, input: str) -> str:
        """Main query interface for the agent.
        
        Args:
            input: User's input message
            
        Returns:
            Agent's response
        """
        message_lower = input.lower()
        
        if "time" in message_lower:
            return self.get_current_time()
        elif "weather" in message_lower:
            # Extract location if mentioned
            if "in " in message_lower:
                parts = input.split("in ")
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


# Create a global agent instance that will be used by Vertex AI
agent = WeatherTimeAgent()