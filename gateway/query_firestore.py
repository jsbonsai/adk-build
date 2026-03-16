#!/usr/bin/env python3
"""Query Firestore for deployment document."""

from google.cloud import firestore
import json

# Initialize Firestore client
db = firestore.Client(project="adk-build-prod")

# Get the document
doc_ref = db.collection("deployments").document("dep_5ec957345159")
doc = doc_ref.get()

if doc.exists:
    data = doc.to_dict()
    print("Full document data:")
    print(json.dumps(data, indent=2, default=str))
    print("\n" + "="*50)
    print("GCS Source URI:", data.get("gcs_source_uri", "NOT FOUND"))
else:
    print("Document not found!")