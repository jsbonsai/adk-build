"""Create Firestore record to map agent URL to engine ID"""

from google.cloud import firestore
from datetime import datetime
import os

# Initialize Firestore client
PROJECT_ID = "adk-build-prod"
db = firestore.Client(project=PROJECT_ID)

# Read the engine ID from file
with open("engine_id.txt", "r") as f:
    engine_id = f.read().strip()

print(f"Creating Firestore record for engine_id: {engine_id}")

# Agent details
owner_id = "test-harness-owner"
agent_name = "canonical-test-agent"
agent_url = f"agent.adk.build/{owner_id}/{agent_name}"

# Create the Firestore document
# Collection: agents
# Document ID: {owner_id}/{agent_name}
doc_ref = db.collection("agents").document(f"{owner_id}_{agent_name}")

# Document data
agent_data = {
    "engine_id": engine_id,
    "owner_id": owner_id,
    "agent_name": agent_name,
    "agent_url": agent_url,
    "display_name": "Test Harness Canonical Test Agent",
    "description": "Test harness agent for ADK.Build platform validation",
    "status": "DEPLOYED",
    "created_at": firestore.SERVER_TIMESTAMP,
    "updated_at": firestore.SERVER_TIMESTAMP,
    "deployment_metadata": {
        "project": PROJECT_ID,
        "location": "us-central1",
        "resource_name": f"projects/40102739311/locations/us-central1/reasoningEngines/{engine_id}",
        "deployed_via": "vertexai.agent_engines.create()",
        "deployment_timestamp": datetime.utcnow().isoformat()
    }
}

try:
    # Create or update the document
    doc_ref.set(agent_data)
    print(f"✅ Successfully created Firestore record!")
    print(f"   Collection: agents")
    print(f"   Document ID: {owner_id}_{agent_name}")
    print(f"   Agent URL: {agent_url}")
    print(f"   Engine ID: {engine_id}")
    
    # Verify by reading back
    doc = doc_ref.get()
    if doc.exists:
        print(f"\n📋 Verified record exists with data:")
        data = doc.to_dict()
        for key, value in data.items():
            if key != "deployment_metadata":
                print(f"   {key}: {value}")
    
except Exception as e:
    print(f"❌ Failed to create Firestore record: {e}")
    import traceback
    traceback.print_exc()