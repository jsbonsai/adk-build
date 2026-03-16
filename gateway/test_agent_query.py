#!/usr/bin/env python3
"""Test direct agent query to debug the issue"""

import vertexai
from vertexai import agent_engines
import json

PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
ENGINE_ID = "7172127542122381312"

print("Testing direct agent query...")
vertexai.init(project=PROJECT_ID, location=LOCATION)

agent = agent_engines.get(ENGINE_ID)
print(f"Got agent: {agent.resource_name}")

# First, create a session
session = agent.create_session(user_id="test_user")
session_id = session.get("id")
print(f"Created session: {session_id}")

# Try different query formats
test_queries = [
    # Format 1: What the proxy is sending
    {
        "input": "Tell me about our success.",
        "session": session_id
    },
    # Format 2: Standard format
    {
        "user_id": "test_user",
        "session_id": session_id,
        "message": "Tell me about our success."
    },
    # Format 3: Simple message
    {
        "message": "Tell me about our success."
    }
]

for i, query in enumerate(test_queries, 1):
    print(f"\n--- Test {i}: {list(query.keys())} ---")
    try:
        chunks = []
        for chunk in agent.stream_query(**query):
            chunks.append(chunk)
            if len(chunks) == 1:
                print(f"First chunk type: {type(chunk)}")
                if isinstance(chunk, dict):
                    print(f"Keys: {list(chunk.keys())[:5]}")
        print(f"Success! Got {len(chunks)} chunks")
    except Exception as e:
        print(f"Failed: {e}")
        
# Clean up
agent.delete_session(user_id="test_user", session_id=session_id)
print("\nSession deleted.")