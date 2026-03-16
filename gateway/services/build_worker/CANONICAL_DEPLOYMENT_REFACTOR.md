# BuildWorker Canonical Deployment Pattern Refactoring

## Overview
The BuildWorker has been refactored to follow the canonical deployment pattern for Vertex AI Agent Engine, which requires building a Python wheel package (.whl) and passing it to both `requirements` and `extra_packages` parameters.

## Key Changes

### 1. Added Wheel Building Capability
- **New Function**: `build_wheel_package()` - Builds a Python wheel from agent source
- **New Function**: `create_pyproject_toml()` - Generates pyproject.toml for wheel building
- **Updated**: Added `subprocess` import for running build commands

### 2. Modified Deployment Flow
The deployment process now follows these steps:
1. Download agent source from GCS
2. Read agent metadata
3. **Create AdkApp wrapper** (app.py injection)
4. **Build Python wheel package** (.whl file)
5. Deploy using `agent_engines.create()` with wheel

### 3. Canonical Deployment Call
```python
remote_agent = agent_engines.create(
    adk_app,
    requirements=[str(deployment_wheel)],      # Pass wheel file path
    extra_packages=[str(deployment_wheel)],    # CANONICAL: Also pass to extra_packages
    display_name=f"{owner_id}-{agent_name}",
    description=metadata.get("description", f"ADK agent: {agent_name}"),
)
```

### 4. Package Structure Requirements
Agents must now have (or will have generated):
- `pyproject.toml` - Package configuration for wheel building
- `__init__.py` - Required for proper Python packaging
- `app.py` - AdkApp wrapper (auto-generated)
- `metadata.json` or `package.json` - Agent metadata

### 5. Docker Updates
- Added build tools to runtime stage (gcc, python3-dev)
- Ensured `build`, `setuptools`, and `wheel` packages are available
- Runtime container can now build wheels during deployment

### 6. Dependencies Added
- `build>=1.0.0` - Python build tool
- `setuptools>=70.0` - Package building backend
- `wheel>=0.42.0` - Wheel package format support

## Testing
A test script `test_wheel_build.py` has been created to validate:
- Agent package creation
- Pyproject.toml generation
- Wheel building process
- AdkApp wrapper injection

## Benefits
1. **Proper Package Management**: Agents are now properly packaged as Python wheels
2. **Dependency Isolation**: Wheel packages include all agent code and dependencies
3. **Canonical Compliance**: Follows the official Vertex AI deployment pattern
4. **Improved Reliability**: Better handling of complex agent dependencies

## Migration Notes
- Existing agents will automatically have `pyproject.toml` generated if missing
- The wheel building process is transparent to end users
- No changes required to agent code or metadata format

## Files Modified
- `/services/build_worker/app/main.py` - Core refactoring
- `/services/build_worker/requirements.txt` - Added build dependencies
- `/services/build_worker/Dockerfile` - Added runtime build tools
- `/services/build_worker/test_wheel_build.py` - Test script (new)

## Deployment Command Reference
```bash
# Deploy the updated BuildWorker
gcloud run deploy build-worker \
  --source ./services/build_worker \
  --region us-central1 \
  --project adk-build-prod \
  --no-allow-unauthenticated \
  --service-account build-worker@adk-build-prod.iam.gserviceaccount.com
```