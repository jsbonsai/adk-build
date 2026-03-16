"""Test configuration that uses local paths instead of /app."""
import os
from pathlib import Path
import tempfile

# Create a temporary directory for testing
TEST_DIR = Path(tempfile.mkdtemp(prefix="adk_gen_test_"))

# Override the settings to use test directories
os.environ["GENERATED_AGENTS_DIR"] = str(TEST_DIR / "generated_agents")
os.environ["TEMPLATES_DIR"] = str(Path(__file__).parent / "app" / "templates")
os.environ["TEMP_DIR"] = str(TEST_DIR / "temp")

print(f"Test directories created at: {TEST_DIR}")

# Now import the config after setting environment variables
from app.config import settings

# Override the directory paths
settings.generated_agents_dir = TEST_DIR / "generated_agents"
settings.temp_dir = TEST_DIR / "temp"
settings.templates_dir = Path(__file__).parent / "app" / "templates"

# Create the directories
settings.generated_agents_dir.mkdir(parents=True, exist_ok=True)
settings.temp_dir.mkdir(parents=True, exist_ok=True)

print("Test configuration loaded successfully")