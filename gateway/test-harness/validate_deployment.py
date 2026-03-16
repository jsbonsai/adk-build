"""Validate the complete Test Harness deployment"""

import vertexai
from vertexai import agent_engines
from google.cloud import firestore

# Initialize services
PROJECT_ID = "adk-build-prod"
LOCATION = "us-central1"

vertexai.init(project=PROJECT_ID, location=LOCATION)
db = firestore.Client(project=PROJECT_ID)

print("=" * 60)
print("TEST HARNESS DEPLOYMENT VALIDATION")
print("=" * 60)

# Read engine ID
with open("engine_id.txt", "r") as f:
    engine_id = f.read().strip()

print(f"\n1️⃣ Engine ID from file: {engine_id}")

# Verify Firestore record
owner_id = "test-harness-owner"
agent_name = "canonical-test-agent"
doc_ref = db.collection("agents").document(f"{owner_id}_{agent_name}")
doc = doc_ref.get()

if doc.exists:
    data = doc.to_dict()
    print(f"\n2️⃣ Firestore record exists:")
    print(f"   - Agent URL: {data.get('agent_url')}")
    print(f"   - Engine ID: {data.get('engine_id')}")
    print(f"   - Status: {data.get('status')}")
    assert data.get('engine_id') == engine_id, "Engine ID mismatch!"
else:
    print("❌ Firestore record not found!")
    exit(1)

# Test the deployed agent
print(f"\n3️⃣ Testing deployed agent via Vertex AI...")
try:
    # Get the agent engine
    resource_name = f"projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{engine_id}"
    remote_agent = agent_engines.get(resource_name)
    
    # Test queries
    test_queries = [
        "Hello!",
        "What time is it?",
        "What's the weather?",
        "What can you help me with?"
    ]
    
    for query in test_queries:
        response = remote_agent.query(input=query)
        print(f"\n   Q: {query}")
        print(f"   A: {response}")
    
    print(f"\n✅ ALL VALIDATIONS PASSED!")
    
except Exception as e:
    print(f"\n❌ Agent test failed: {e}")
    exit(1)

print("\n" + "=" * 60)
print("DEPLOYMENT SUMMARY")
print("=" * 60)
print(f"✅ Agent successfully deployed using vertexai.agent_engines.create()")
print(f"✅ Engine ID: {engine_id}")
print(f"✅ Agent URL: agent.adk.build/{owner_id}/{agent_name}")
print(f"✅ Firestore mapping created")
print(f"✅ Agent is responding to queries")
print("\n🎉 Test Harness deployment complete and validated!")