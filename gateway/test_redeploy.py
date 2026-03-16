#!/usr/bin/env python3
"""
Test redeploying a simple agent to verify query methods work
"""

import tempfile
import os
from pathlib import Path

# Create a test agent directory
test_dir = Path("/tmp/test_agent_redeploy")
test_dir.mkdir(exist_ok=True)

# Create agent.py with correct syntax
agent_code = '''from google.adk.agents import Agent

root_agent = Agent(
    model="gemini-2.0-flash",
    name="test_query_methods",
    instruction="You are a helpful assistant. Always respond concisely.",
    tools=[]
)

print("Agent created successfully")
'''

agent_file = test_dir / "agent.py"
agent_file.write_text(agent_code)

print("Test agent created at:", test_dir)
print("\nAgent code:")
print(agent_code)

# Now test local import
print("\n" + "="*60)
print("Testing local import...")
import sys
sys.path.insert(0, str(test_dir))

try:
    import agent
    print("✅ Agent imported successfully")
    print(f"   Agent name: {agent.root_agent.name}")
    print(f"   Agent model: {agent.root_agent.model}")
except Exception as e:
    print(f"❌ Import failed: {e}")
    import traceback
    traceback.print_exc()

# Test AdkApp wrapper
print("\n" + "="*60)
print("Testing AdkApp wrapper...")

try:
    import vertexai
    from vertexai.preview.reasoning_engines import AdkApp
    
    vertexai.init(project="adk-build-prod", location="us-central1")
    
    # Create AdkApp with the agent
    adk_app = AdkApp(
        agent=agent.root_agent,
        enable_tracing=True
    )
    print("✅ AdkApp created successfully")
    
    # Check methods on AdkApp BEFORE deployment
    print("\nMethods on AdkApp object:")
    methods = [m for m in dir(adk_app) if not m.startswith('_') and callable(getattr(adk_app, m))]
    for method in sorted(methods):
        if 'query' in method or 'session' in method:
            print(f"   - {method}")
    
    # Test if we can call query locally
    print("\nTesting local query...")
    try:
        # Try different methods
        if hasattr(adk_app, 'query'):
            print("   ✅ adk_app.query exists")
        else:
            print("   ❌ adk_app.query NOT found")
            
        if hasattr(adk_app, 'stream_query'):
            print("   ✅ adk_app.stream_query exists")
        else:
            print("   ❌ adk_app.stream_query NOT found")
            
    except Exception as e:
        print(f"   Error: {e}")
        
except Exception as e:
    print(f"❌ AdkApp creation failed: {e}")
    import traceback
    traceback.print_exc()

print("\n" + "="*60)
print("DIAGNOSIS COMPLETE")
print("\nTo deploy this test agent, run:")
print(f"cd {test_dir}")
print("Then use the build-worker to package and deploy")