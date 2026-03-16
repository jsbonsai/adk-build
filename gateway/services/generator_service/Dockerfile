# Use Python 3.13 slim image to match project requirements
FROM python:3.13-slim

# Set working directory
WORKDIR /app

# Copy dependency files and install dependencies
COPY pyproject.toml ./
RUN pip install --no-cache-dir --upgrade pip setuptools wheel && \
    pip install --no-cache-dir -e .

# Copy application code (includes templates)
COPY app/ ./app/

# Create directories for generated agents and temp files
RUN mkdir -p /app/generated_agents /tmp/adk_generator

# Expose port 8080 (Cloud Run default)
EXPOSE 8080

# Set PORT environment variable for Cloud Run
ENV PORT=8080

# Run the application with uvicorn on port 8080
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]