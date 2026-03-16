#!/usr/bin/env python3
"""
Direct test of Vertex AI Agent Engine endpoints
Testing both :query and :streamQuery endpoints with various patterns
"""

import requests
import json
import subprocess
from typing import Dict, Any

# Agent details
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"
ENGINE_ID = "7172127542122381312"  # haiku_peaceful_thoughts

# Endpoint URLs
QUERY_URL = f"https://{LOCATION}-aiplatform.googleapis.com/v1/projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{ENGINE_ID}:query"
STREAM_URL = f"https://{LOCATION}-aiplatform.googleapis.com/v1/projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{ENGINE_ID}:streamQuery?alt=sse"

def get_auth_token() -> str:
    """Get GCP auth token"""
    result = subprocess.run(['gcloud', 'auth', 'print-access-token'], 
                          capture_output=True, text=True)
    return result.stdout.strip()

def test_query_endpoint(token: str):
    """Test the synchronous :query endpoint with various patterns"""
    print("\n" + "="*60)
    print("TESTING :query ENDPOINT")
    print("="*60)
    
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    # Test 1: Create a session
    print("\n1. Creating a session...")
    session_payload = {
        "class_method": "create_session",
        "input": {
            "user_id": "test_direct_user"
        }
    }
    
    try:
        response = requests.post(QUERY_URL, headers=headers, json=session_payload)
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            session_data = response.json()
            print(f"   Response: {json.dumps(session_data, indent=2)[:200]}")
            session_id = session_data.get('output', {}).get('id')
            print(f"   Session ID: {session_id}")
        else:
            print(f"   Error: {response.text[:300]}")
            session_id = None
    except Exception as e:
        print(f"   Exception: {e}")
        session_id = None
    
    # Test 2: Try sync_query method (from documentation)
    if session_id:
        print("\n2. Testing sync_query method...")
        query_payload = {
            "class_method": "sync_query",
            "input": {
                "user_id": "test_direct_user",
                "session_id": session_id,
                "message": "Please respond with a haiku about success"
            }
        }
        
        try:
            response = requests.post(QUERY_URL, headers=headers, json=query_payload)
            print(f"   Status: {response.status_code}")
            if response.status_code == 200:
                print(f"   Response: {json.dumps(response.json(), indent=2)[:300]}")
            else:
                print(f"   Error: {response.text[:300]}")
        except Exception as e:
            print(f"   Exception: {e}")
    
    # Test 3: Try async_query method
    if session_id:
        print("\n3. Testing async_query method...")
        query_payload = {
            "class_method": "async_query",
            "input": {
                "user_id": "test_direct_user",
                "session_id": session_id,
                "message": "Hello"
            }
        }
        
        try:
            response = requests.post(QUERY_URL, headers=headers, json=query_payload)
            print(f"   Status: {response.status_code}")
            if response.status_code == 200:
                print(f"   Response: {json.dumps(response.json(), indent=2)[:300]}")
            else:
                print(f"   Error: {response.text[:300]}")
        except Exception as e:
            print(f"   Exception: {e}")
    
    # Test 4: Alternative payload formats from docs
    print("\n4. Testing alternative query format...")
    alt_payload = {
        "session_id": session_id or "test_session",
        "query": "Write a haiku",
        "context": {}
    }
    
    try:
        response = requests.post(QUERY_URL, headers=headers, json=alt_payload)
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            print(f"   Response: {json.dumps(response.json(), indent=2)[:300]}")
        else:
            print(f"   Error: {response.text[:300]}")
    except Exception as e:
        print(f"   Exception: {e}")
    
    # Clean up session
    if session_id:
        print("\n5. Deleting session...")
        delete_payload = {
            "class_method": "delete_session",
            "input": {
                "user_id": "test_direct_user",
                "session_id": session_id
            }
        }
        try:
            response = requests.post(QUERY_URL, headers=headers, json=delete_payload)
            print(f"   Status: {response.status_code}")
        except:
            pass
    
    return session_id

def test_stream_endpoint(token: str, session_id: str = None):
    """Test the streaming :streamQuery endpoint"""
    print("\n" + "="*60)
    print("TESTING :streamQuery ENDPOINT")
    print("="*60)
    
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    # Create a new session if needed
    if not session_id:
        print("\nCreating session for streaming test...")
        session_payload = {
            "class_method": "create_session",
            "input": {"user_id": "stream_test_user"}
        }
        response = requests.post(QUERY_URL, headers=headers, json=session_payload)
        if response.status_code == 200:
            session_id = response.json().get('output', {}).get('id')
            print(f"   Session created: {session_id}")
    
    # Test 1: async_stream_query method
    print("\n1. Testing async_stream_query...")
    stream_payload = {
        "class_method": "async_stream_query",
        "input": {
            "user_id": "stream_test_user",
            "session_id": session_id,
            "message": "Write a haiku about peaceful thoughts"
        }
    }
    
    try:
        response = requests.post(STREAM_URL, headers=headers, json=stream_payload, stream=True)
        print(f"   Status: {response.status_code}")
        
        if response.status_code == 200:
            print("   Receiving SSE stream...")
            event_count = 0
            for line in response.iter_lines():
                if line:
                    line_str = line.decode('utf-8')
                    event_count += 1
                    print(f"   Event {event_count}: {line_str[:100]}")
                    if event_count >= 5:  # Limit output for readability
                        print("   ... (more events)")
                        break
        else:
            print(f"   Error: {response.text[:300]}")
    except Exception as e:
        print(f"   Exception: {e}")
    
    # Test 2: Alternative stream format
    print("\n2. Testing alternative stream format...")
    alt_stream_payload = {
        "session_id": session_id,
        "query": "Tell me about success",
        "context": {}
    }
    
    try:
        response = requests.post(STREAM_URL, headers=headers, json=alt_stream_payload, stream=True)
        print(f"   Status: {response.status_code}")
        
        if response.status_code == 200:
            print("   Receiving stream...")
            for i, line in enumerate(response.iter_lines()):
                if i < 3 and line:
                    print(f"   Line {i+1}: {line.decode('utf-8')[:100]}")
        else:
            print(f"   Error: {response.text[:300]}")
    except Exception as e:
        print(f"   Exception: {e}")

def main():
    print("DIRECT VERTEX AI AGENT ENGINE TEST")
    print(f"Agent: haiku_peaceful_thoughts (ID: {ENGINE_ID})")
    
    # Get auth token
    print("\nGetting auth token...")
    token = get_auth_token()
    print(f"Token obtained: {token[:20]}...")
    
    # Test query endpoint
    session_id = test_query_endpoint(token)
    
    # Test stream endpoint
    test_stream_endpoint(token, session_id)
    
    print("\n" + "="*60)
    print("TEST COMPLETE")
    print("="*60)

if __name__ == "__main__":
    main()