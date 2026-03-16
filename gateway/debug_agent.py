#!/usr/bin/env python3
"""Debug agent to see actual responses"""

import vertexai
from vertexai import agent_engines
import json

PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
ENGINE_ID = "REDACTED_ENGINE_ID"

print("Debugging agent responses...")
vertexai.init(project=PROJECT_ID, location=LOCATION)

agent = agent_engines.get(ENGINE_ID)
print(f"Got agent: {agent.resource_name}")

# Create a fresh session
session = agent.create_session(user_id="debug_user")
session_id = session.get("id")
print(f"Created session: {session_id}")

# Try the exact parameters the proxy is using
query_params = {
    "user_id": "unknown",  # This is what the proxy uses due to SKIP_AUTH
    "session_id": session_id,
    "message": "Tell me about our success."
}

print(f"\nQuerying with params: {query_params}")
print("-" * 50)

chunks_received = []
try:
    for chunk in agent.stream_query(**query_params):
        chunks_received.append(chunk)
        print(f"Chunk {len(chunks_received)}: type={type(chunk)}")
        
        # Analyze the chunk
        if isinstance(chunk, dict):
            print(f"  Keys: {list(chunk.keys())}")
            if 'output' in chunk:
                print(f"  Output: {chunk['output']}")
            if 'content' in chunk:
                print(f"  Content: {chunk['content']}")
        elif isinstance(chunk, str):
            print(f"  String: {chunk[:100]}")
        else:
            print(f"  Other: {str(chunk)[:100]}")
            
except Exception as e:
    print(f"Error: {e}")

if not chunks_received:
    print("\n⚠️  NO CHUNKS RECEIVED - Agent returned nothing")
else:
    print(f"\n✅ Received {len(chunks_received)} chunks total")
    
# Try without session_id to see if that helps
print("\n" + "=" * 50)
print("Testing without session_id...")
try:
    simple_query = {
        "user_id": "debug_user",
        "message": "Hello, please respond with a haiku."
    }
    print(f"Query: {simple_query}")
    
    chunks = []
    for chunk in agent.stream_query(**simple_query):
        chunks.append(chunk)
        if len(chunks) == 1:
            print(f"First chunk: {chunk}")
    print(f"Got {len(chunks)} chunks")
except Exception as e:
    print(f"Error: {e}")

# Clean up
try:
    agent.delete_session(user_id="debug_user", session_id=session_id)
    print("\nSession deleted.")
except:
    pass