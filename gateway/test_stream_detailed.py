#!/usr/bin/env python3
"""
Detailed test of the streaming endpoint to see actual responses
"""

import requests
import json
import subprocess

PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
ENGINE_ID = "7172127542122381312"

QUERY_URL = f"https://{LOCATION}-aiplatform.googleapis.com/v1/projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{ENGINE_ID}:query"
STREAM_URL = f"https://{LOCATION}-aiplatform.googleapis.com/v1/projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{ENGINE_ID}:streamQuery?alt=sse"

def get_auth_token() -> str:
    result = subprocess.run(['gcloud', 'auth', 'print-access-token'], 
                          capture_output=True, text=True)
    return result.stdout.strip()

print("DETAILED STREAMING TEST")
print("="*60)

token = get_auth_token()
headers = {
    "Authorization": f"Bearer {token}",
    "Content-Type": "application/json"
}

# Step 1: Create a session
print("\n1. Creating session...")
session_payload = {
    "class_method": "create_session",
    "input": {"user_id": "detailed_test"}
}

response = requests.post(QUERY_URL, headers=headers, json=session_payload)
session_data = response.json()
session_id = session_data.get('output', {}).get('id')
print(f"   Session ID: {session_id}")

# Step 2: Stream query with detailed output
print("\n2. Streaming query...")
stream_payload = {
    "class_method": "async_stream_query",
    "input": {
        "user_id": "detailed_test",
        "session_id": session_id,
        "message": "Write a haiku about peace"
    }
}

print(f"   Payload: {json.dumps(stream_payload, indent=2)}")
print("\n   Full SSE Response:")
print("-"*50)

try:
    response = requests.post(STREAM_URL, headers=headers, json=stream_payload, stream=True)
    print(f"   Status Code: {response.status_code}")
    print(f"   Headers: {dict(response.headers)}")
    print("\n   Event Stream:")
    
    all_events = []
    for line in response.iter_lines():
        if line:
            line_str = line.decode('utf-8')
            print(f"   RAW: {line_str}")
            
            # Parse SSE format
            if line_str.startswith('data: '):
                try:
                    data = json.loads(line_str[6:])
                    all_events.append(data)
                    print(f"   PARSED: {json.dumps(data, indent=2)[:500]}")
                except json.JSONDecodeError:
                    print(f"   PARSE ERROR: Could not parse as JSON")
            elif line_str.startswith('event: '):
                print(f"   EVENT TYPE: {line_str[7:]}")
    
    print(f"\n   Total events received: {len(all_events)}")
    
    # Analyze events
    if all_events:
        print("\n   Event Analysis:")
        for i, event in enumerate(all_events):
            print(f"   Event {i+1}: Keys = {list(event.keys())}")
            if 'content' in event:
                print(f"      Content: {event['content']}")
            if 'parts' in event:
                print(f"      Parts: {event['parts']}")
            if 'output' in event:
                print(f"      Output: {event['output']}")
                
except Exception as e:
    print(f"   Error: {e}")
    import traceback
    traceback.print_exc()

# Step 3: Try listing available methods
print("\n3. Checking available methods...")
list_methods_payload = {
    "class_method": "list_methods",  # Try to discover methods
    "input": {}
}

response = requests.post(QUERY_URL, headers=headers, json=list_methods_payload)
print(f"   Status: {response.status_code}")
if response.status_code != 200:
    error_text = response.text
    # Try to extract available methods from error
    if "Available methods are:" in error_text:
        import re
        match = re.search(r"Available methods are: \[(.*?)\]", error_text)
        if match:
            methods = match.group(1).replace("'", "").split(", ")
            print("\n   AVAILABLE METHODS:")
            for method in methods:
                print(f"      - {method}")

# Clean up
print("\n4. Deleting session...")
delete_payload = {
    "class_method": "delete_session",
    "input": {
        "user_id": "detailed_test",
        "session_id": session_id
    }
}
requests.post(QUERY_URL, headers=headers, json=delete_payload)
print("   Session deleted")

print("\n" + "="*60)
print("TEST COMPLETE")