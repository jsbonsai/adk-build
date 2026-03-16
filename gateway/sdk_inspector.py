import os
import vertexai
from vertexai import agent_engines
import inspect

# --- Configuration ---
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
# This is the engine_id for 'haiku_peaceful_thoughts' from the last successful test
ENGINE_ID = "7172127542122381312" 

print("--- Vertex AI SDK Inspector ---")
print(f"Project: {PROJECT_ID}, Location: {LOCATION}")
print(f"Target Engine ID: {ENGINE_ID}")

try:
    # --- Initialization ---
    print("\n[1] Initializing Vertex AI SDK...")
    vertexai.init(project=PROJECT_ID, location=LOCATION)
    print("SDK Initialized successfully.")

    # --- Get the Agent Engine Object ---
    print(f"\n[2] Calling agent_engines.get('{ENGINE_ID}')...")
    agent_engine_object = agent_engines.get(ENGINE_ID)
    print("Successfully retrieved object from SDK.")
    
    # --- Introspection ---
    print("\n[3] Analyzing the retrieved object...")
    print(f"  - Object Type: {type(agent_engine_object)}")
    
    print("\n  - Public Attributes and Methods (dir()):")
    for attr in dir(agent_engine_object):
        if not attr.startswith('_'):
            print(f"    - {attr}")
    
    print("\n  - Inspecting 'query' method (if it exists)...")
    if hasattr(agent_engine_object, 'query'):
        print("    ✅ '.query()' method FOUND.")
        print(f"    - Signature: {inspect.signature(agent_engine_object.query)}")
    else:
        print("    ❌ '.query()' method NOT FOUND.")

    print("\n  - Inspecting 'stream_query' method (if it exists)...")
    if hasattr(agent_engine_object, 'stream_query'):
        print("    ✅ '.stream_query()' method FOUND.")
        print(f"    - Signature: {inspect.signature(agent_engine_object.stream_query)}")
    else:
        print("    ❌ '.stream_query()' method NOT FOUND.")

    print("\n  - Inspecting if the object is callable (agent(...))...")
    if callable(agent_engine_object):
        print("    ✅ Object IS callable.")
        try:
            print(f"    - Signature: {inspect.signature(agent_engine_object)}")
        except TypeError:
            print("    - Could not get signature for callable object (might be a C extension).")
    else:
        print("    ❌ Object IS NOT callable.")

    print("\n--- Inspection Complete ---")

except Exception as e:
    print(f"\n--- AN ERROR OCCURRED ---")
    print(f"Error Type: {type(e)}")
    print(f"Error Details: {e}")
    import traceback
    traceback.print_exc()