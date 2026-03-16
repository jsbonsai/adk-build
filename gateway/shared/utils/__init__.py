"""Shared utilities for ADK.Build platform."""

from .gcp import (
    get_project_id,
    get_region,
    get_firestore_client,
    get_storage_client,
    get_tasks_client,
    get_queue_path,
)

__all__ = [
    "get_project_id",
    "get_region",
    "get_firestore_client",
    "get_storage_client",
    "get_tasks_client",
    "get_queue_path",
]