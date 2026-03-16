#!/usr/bin/env python3
"""Test script to verify services can be imported and initialized."""

import sys
from pathlib import Path

# Add services to path
sys.path.insert(0, str(Path(__file__).parent))


def test_deployment_service():
    """Test DeploymentService import."""
    try:
        from services.deployment_service.app import main
        print("✓ DeploymentService imported successfully")
        print(f"  - App title: {main.app.title}")
        print(f"  - Version: {main.app.version}")
        
        # Check endpoints
        routes = [route.path for route in main.app.routes]
        print(f"  - Endpoints: {routes}")
        
        return True
    except Exception as e:
        print(f"✗ DeploymentService import failed: {e}")
        return False


def test_build_worker():
    """Test BuildWorker import."""
    try:
        from services.build_worker.app import main
        print("✓ BuildWorker imported successfully")
        print(f"  - App title: {main.app.title}")
        print(f"  - Version: {main.app.version}")
        
        # Check endpoints
        routes = [route.path for route in main.app.routes]
        print(f"  - Endpoints: {routes}")
        
        return True
    except Exception as e:
        print(f"✗ BuildWorker import failed: {e}")
        return False


def test_shared_models():
    """Test shared models import."""
    try:
        from shared import models
        print("✓ Shared models imported successfully")
        print(f"  - Available models: {models.__all__}")
        return True
    except Exception as e:
        print(f"✗ Shared models import failed: {e}")
        return False


def test_shared_utils():
    """Test shared utils import."""
    try:
        from shared import utils
        print("✓ Shared utils imported successfully")
        print(f"  - Available utils: {utils.__all__}")
        return True
    except Exception as e:
        print(f"✗ Shared utils import failed: {e}")
        return False


def main():
    """Run all tests."""
    print("Testing ADK.Build Gateway Services\n")
    print("=" * 50)
    
    tests = [
        test_shared_models,
        test_shared_utils,
        test_deployment_service,
        test_build_worker,
    ]
    
    results = []
    for test in tests:
        results.append(test())
        print()
    
    print("=" * 50)
    passed = sum(results)
    total = len(results)
    
    if passed == total:
        print(f"✓ All tests passed ({passed}/{total})")
        return 0
    else:
        print(f"✗ Some tests failed ({passed}/{total} passed)")
        return 1


if __name__ == "__main__":
    sys.exit(main())