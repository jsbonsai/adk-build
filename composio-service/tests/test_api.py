import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock
import sys
import os

# Add parent directory to path to import main
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Mock the settings before importing the app
with patch.dict(os.environ, {"COMPOSIO_API_KEY": "test_api_key"}):
    from main import app

client = TestClient(app)


def test_health_check():
    """Test the health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@patch("main.client.get_available_toolkits")
async def test_list_toolkits(mock_get_toolkits):
    """Test listing available toolkits."""
    mock_get_toolkits.return_value = [
        {"id": "github", "name": "GitHub", "icon": "https://example.com/github.png"},
        {"id": "slack", "name": "Slack", "icon": "https://example.com/slack.png"}
    ]
    
    response = client.get("/api/v1/toolkits")
    assert response.status_code == 200
    data = response.json()
    assert "toolkits" in data
    assert len(data["toolkits"]) == 2
    assert data["toolkits"][0]["id"] == "github"


@patch("main.client.create_custom_mcp_server")
@patch("main.client.generate_user_specific_mcp_url")
async def test_create_connection(mock_generate_url, mock_create_server):
    """Test creating a new connection."""
    mock_create_server.return_value = {"id": "test-server-123"}
    mock_generate_url.return_value = "https://mcp.composio.dev/auth?token=xyz"
    
    response = client.post("/api/v1/connect", json={
        "userId": "user_123",
        "toolkits": ["github", "slack"]
    })
    
    assert response.status_code == 200
    data = response.json()
    assert "mcpServerId" in data
    assert "authUrl" in data
    assert data["mcpServerId"] == "test-server-123"
    assert data["authUrl"] == "https://mcp.composio.dev/auth?token=xyz"


@patch("main.client.generate_user_specific_mcp_url")
async def test_get_final_mcp_url(mock_generate_url):
    """Test getting the final MCP URL after authentication."""
    mock_generate_url.return_value = "https://mcp.composio.dev/final?user=123"
    
    response = client.get("/api/v1/mcp-url/server-123?userId=user_123")
    
    assert response.status_code == 200
    data = response.json()
    assert "mcpUrl" in data
    assert data["mcpUrl"] == "https://mcp.composio.dev/final?user=123"


def test_connection_request_validation():
    """Test that invalid connection requests are rejected."""
    response = client.post("/api/v1/connect", json={
        "userId": "user_123"
        # Missing toolkits field
    })
    assert response.status_code == 422  # Unprocessable Entity