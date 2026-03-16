"""Simple Test Harness Agent for Vertex AI"""

def query(input: str) -> str:
    """Simple agent query function that Vertex AI can use directly.
    
    Args:
        input: User's input message
        
    Returns:
        Agent's response
    """
    message_lower = input.lower()
    
    if "time" in message_lower:
        from datetime import datetime
        current_time = datetime.now()
        return f"The current time is {current_time.strftime('%I:%M %p on %B %d, %Y')}"
    
    elif "weather" in message_lower:
        import random
        conditions = ["sunny", "cloudy", "rainy", "partly cloudy", "foggy"]
        condition = random.choice(conditions)
        temperature = random.randint(60, 85)
        
        location = "your location"
        if "in " in message_lower:
            parts = input.split("in ")
            if len(parts) > 1:
                location = parts[1].strip().rstrip("?.")
        
        return f"The weather in {location} is currently {condition} with a temperature of {temperature}°F"
    
    elif "hello" in message_lower or "hi" in message_lower:
        return "Hello! I'm the Test Harness Weather Bot. I can help you with weather and time information. Just ask!"
    
    else:
        return ("I'm the Test Harness Weather Bot, and I can help you with:\n"
               "- Current time (ask 'What time is it?')\n"
               "- Weather information (ask 'What's the weather?')\n"
               "Try asking me about the weather or time!")