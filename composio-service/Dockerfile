# Use official Python runtime as base image
FROM python:3.11-slim

# Set working directory in container
WORKDIR /app

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code and database module
COPY main_production.py main.py
COPY database.py .

# Create directory for database
RUN mkdir -p /app/data

# Expose the port the app runs on
EXPOSE 42069

# Command to run the application
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "42069"]