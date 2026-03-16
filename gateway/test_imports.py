#!/usr/bin/env python3
"""Test script to verify the agent_engines imports work correctly."""

def test_imports():
    """Test that all required imports work."""
    print("Testing imports...")
    
    try:
        import vertexai
        print("✓ vertexai imported successfully")
    except ImportError as e:
        print(f"✗ Failed to import vertexai: {e}")
        return False
    
    try:
        from vertexai import agent_engines
        print("✓ vertexai.agent_engines imported successfully")
    except ImportError as e:
        print(f"✗ Failed to import vertexai.agent_engines: {e}")
        return False
    
    try:
        from google.cloud import firestore
        print("✓ google.cloud.firestore imported successfully")
    except ImportError as e:
        print(f"✗ Failed to import google.cloud.firestore: {e}")
        return False
    
    try:
        from google.api_core import exceptions as google_exceptions
        print("✓ google.api_core.exceptions imported successfully")
    except ImportError as e:
        print(f"✗ Failed to import google.api_core.exceptions: {e}")
        return False
    
    print("\nAll imports successful! The ProxyService should work correctly.")
    print("\nKey functions available:")
    print("- vertexai.init(): Initialize the Vertex AI SDK")
    print("- agent_engines.get(): Get a deployed agent by engine ID")
    print("- agent_engines.create(): Create a new agent deployment")
    return True

if __name__ == "__main__":
    success = test_imports()
    exit(0 if success else 1)