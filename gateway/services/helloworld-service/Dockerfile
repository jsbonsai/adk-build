# Use Python 3.13 slim image to match project requirements
FROM python:3.13-slim

# Set working directory
WORKDIR /app

# Copy dependency files and install dependencies
COPY pyproject.toml ./
RUN pip install --no-cache-dir --upgrade pip setuptools wheel && \
    pip install --no-cache-dir -e .

# Copy application code
COPY app/ ./app/

# Expose port 8000
EXPOSE 8000

# Run the application with uvicorn
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]