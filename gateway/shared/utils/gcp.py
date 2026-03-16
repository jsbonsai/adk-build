"""GCP utilities for ADK.Build platform."""

import os
from typing import Optional
from google.cloud import firestore, storage, tasks_v2
import google.auth


def get_project_id() -> str:
    """Get the current GCP project ID."""
    project_id = os.environ.get("GCP_PROJECT_ID")
    if not project_id:
        _, project_id = google.auth.default()
    return project_id


def get_region() -> str:
    """Get the GCP region."""
    return os.environ.get("GCP_REGION", "us-central1")


def get_firestore_client() -> firestore.AsyncClient:
    """Get an async Firestore client."""
    return firestore.AsyncClient(project=get_project_id())


def get_storage_client() -> storage.Client:
    """Get a GCS storage client."""
    return storage.Client(project=get_project_id())


def get_tasks_client() -> tasks_v2.CloudTasksClient:
    """Get a Cloud Tasks client."""
    return tasks_v2.CloudTasksClient()


def get_queue_path(queue_name: str) -> str:
    """Get the full queue path for Cloud Tasks."""
    client = get_tasks_client()
    return client.queue_path(
        project=get_project_id(),
        location=get_region(),
        queue=queue_name
    )