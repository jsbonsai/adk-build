#!/usr/bin/env python3
"""
Find the correct endpoint for OAuth initiation
"""
import httpx
import json
import os

API_KEY = os.getenv("Composio_API_Key", "ak_iHGXYA15Qeo9CFP8haVj")
BASE_URL = "https://backend.composio.dev"
headers = {"x-api-key": API_KEY, "Content-Type": "application/json"}

endpoints_to_try = [
    # Based on research
    ("POST", "/api/v3/connected-accounts", {"user_id": "test", "auth_config_id": "github"}),
    ("POST", "/api/v3/connectedAccounts", {"user_id": "test", "auth_config_id": "github"}),
    ("POST", "/api/v3/connected_accounts", {"user_id": "test", "toolkit": "github"}),
    
    # Variations
    ("POST", "/api/v2/connected-accounts", {"user_id": "test", "toolkit": "github"}),
    ("POST", "/api/v1/connected-accounts", {"user_id": "test", "toolkit": "github"}),
    
    # Auth endpoints
    ("POST", "/api/v3/auth/initiate", {"user_id": "test", "toolkit": "github"}),
    ("POST", "/api/v3/oauth/initiate", {"user_id": "test", "toolkit": "github"}),
    
    # Connection endpoints
    ("POST", "/api/v3/connections", {"user_id": "test", "toolkit": "github"}),
    ("POST", "/api/v3/integrations", {"user_id": "test", "toolkit": "github"}),
]

print("Searching for OAuth initiation endpoint...\n")

for method, endpoint, payload in endpoints_to_try:
    try:
        url = BASE_URL + endpoint
        if method == "POST":
            response = httpx.post(url, headers=headers, json=payload, timeout=5)
        else:
            response = httpx.get(url, headers=headers, timeout=5)
        
        print(f"{method} {endpoint}: {response.status_code}")
        
        if response.status_code not in [404, 405]:
            print(f"  → FOUND! Response:")
            try:
                print(f"  {json.dumps(response.json(), indent=2)[:500]}")
            except:
                print(f"  {response.text[:500]}")
            print()
    except Exception as e:
        print(f"{method} {endpoint}: ERROR - {str(e)}")

print("\n\nTrying to find auth config endpoints...")

auth_config_endpoints = [
    ("GET", "/api/v3/auth-configs", {}),
    ("GET", "/api/v3/authConfigs", {}),
    ("GET", "/api/v3/auth_configs", {}),
    ("POST", "/api/v3/auth-configs", {"toolkit": {"slug": "github"}, "auth_config": {"type": "use_composio_managed_auth"}}),
]

for method, endpoint, payload in auth_config_endpoints:
    try:
        url = BASE_URL + endpoint
        if method == "POST":
            response = httpx.post(url, headers=headers, json=payload, timeout=5)
        else:
            response = httpx.get(url, headers=headers, timeout=5)
        
        print(f"{method} {endpoint}: {response.status_code}")
        
        if response.status_code not in [404, 405]:
            print(f"  → FOUND!")
            if response.status_code == 200:
                try:
                    data = response.json()
                    if 'items' in data:
                        print(f"  Found {len(data['items'])} items")
                except:
                    pass
    except Exception as e:
        print(f"{method} {endpoint}: ERROR - {str(e)}")