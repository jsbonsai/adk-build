import os
import vertexai
from vertexai import agent_engines
import logging

# --- Configuration ---
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
# This is the engine_id for 'haiku_peaceful_thoughts'
ENGINE_ID = "REDACTED_ENGINE_ID" 

# --- Setup ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

print("--- Direct Agent Interrogation Script ---")
print(f"Project: {PROJECT_ID}, Location: {LOCATION}")
print(f"Target Engine ID: {ENGINE_ID}")

try:
    # --- Initialization ---
    print("\n[1] Initializing Vertex AI SDK...")
    vertexai.init(project=PROJECT_ID, location=LOCATION)
    print("SDK Initialized successfully.")

    # --- Get the Agent Engine Object ---
    print(f"\n[2] Getting agent engine object for ID: {ENGINE_ID}...")
    agent = agent_engines.get(ENGINE_ID)
    print(f"Successfully retrieved agent object. Type: {type(agent)}")

    # --- Prepare Query ---
    session_id = "test-session-12345" # A simple, non-formatted session ID
    prompt = "Declare our victory."
    
    request_data = {
        "session": session_id,
        "input": prompt
    }
    
    print(f"\n[3] Preparing to query agent with:")
    print(f"  - Session ID: '{session_id}'")
    print(f"  - Input: '{prompt}'")

    # --- Execute Synchronous Query (Simulated) ---
    print("\n[4] Executing query by consuming the stream...")
    
    # We know from previous research that only stream_query exists.
    # We will consume the stream to simulate a synchronous call.
    stream = agent.stream_query(**request_data)
    
    all_chunks = []
    print("  - Receiving chunks from stream:")
    for chunk in stream:
        print(f"    - Chunk received: {chunk}")
        all_chunks.append(chunk)

    if not all_chunks:
         print("  - ❌ CRITICAL FAILURE: The stream returned no chunks.")
    else:
         print(f"  - ✅ Stream finished. Total chunks received: {len(all_chunks)}")

    print("\n--- Interrogation Complete ---")

except Exception as e:
    print(f"\n--- ❌ AN ERROR OCCURRED ---")
    logger.error("Script failed with an exception.", exc_info=True)