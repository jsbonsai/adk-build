import os
import vertexai
from vertexai import agent_engines
import logging
import uuid

# --- Configuration ---
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
# This is the engine_id for 'haiku_peaceful_thoughts'
ENGINE_ID = "7172127542122381312" 

# --- Setup ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

print("--- Canonical Query Validator ---")

try:
    # --- Initialization ---
    print("\n[1] Initializing Vertex AI SDK...")
    vertexai.init(project=PROJECT_ID, location=LOCATION)
    print("SDK Initialized successfully.")

    # --- Get Agent and Session ---
    print(f"\n[2] Getting agent engine '{ENGINE_ID}'...")
    agent = agent_engines.get(ENGINE_ID)
    
    user_id = f"validator-user-{uuid.uuid4().hex[:6]}"
    print(f"Creating a new session for user '{user_id}'...")
    session_info = agent.create_session(user_id=user_id)
    session_id = session_info["id"]
    print(f"Session '{session_id}' created successfully.")

    # --- Test Scenarios ---
    prompt = "Declare our victory."
    
    test_payloads = {
        "test_1_simple_string": {
            "message": prompt,
            "session_id": session_id,
            "user_id": user_id,
        },
        "test_2_message_text_dict": {
            "message": {"text": prompt},
            "session_id": session_id,
            "user_id": user_id,
        },
        "test_3_full_message_object": {
             "new_message": {
                "role": "user",
                "parts": [{"text": prompt}]
             },
             "session_id": session_id,
             "user_id": user_id,
        },
         "test_4_input_parameter": {
            "input": prompt,
            "session_id": session_id,
            "user_id": user_id,
        }
    }

    successful_payload = None

    for test_name, payload in test_payloads.items():
        print(f"\n--- [RUNNING TEST] {test_name} ---")
        print(f"Payload: {payload}")
        try:
            stream = agent.stream_query(**payload)
            
            all_chunks = []
            print("  - Receiving chunks from stream:")
            for chunk in stream:
                print(f"    - Chunk received: {chunk}")
                all_chunks.append(chunk)

            if all_chunks:
                print(f"  - ✅ SUCCESS! Stream returned {len(all_chunks)} chunks.")
                successful_payload = payload
                break # Stop on first success
            else:
                print("  - ❌ FAILED: The stream returned no chunks.")

        except Exception as e:
            print(f"  - ❌ FAILED with exception: {e}")
    
    print("\n--- Validation Complete ---")
    if successful_payload:
        print("\n✅ ✅ ✅ SUCCESS! A working payload was found! ✅ ✅ ✅")
        print("\nCanonical Payload Structure:")
        print(successful_payload)
    else:
        print("\n❌ ❌ ❌ FAILURE: No working payload was found. ❌ ❌ ❌")

except Exception as e:
    print(f"\n--- ❌ SCRIPT FAILED WITH CRITICAL ERROR ---")
    logger.error("Script failed with an exception.", exc_info=True)