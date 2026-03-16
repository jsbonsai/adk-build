"""ADK App wrapper for the Test Harness Agent"""

import os
import sys

# Ensure we can import the agent
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import the agent
from agent import agent

# Create the AdkApp instance
# This is the pattern required for deployment
def create_app():
    """Factory function to create the app for Vertex AI deployment."""
    try:
        # Try to import AdkApp if available
        from vertexai.preview.reasoning_engines import AdkApp
        return AdkApp(agent=agent)
    except ImportError:
        # Fallback to direct agent if AdkApp not available
        return agent


# Create the app instance
app = create_app()