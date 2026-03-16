"""
HelloWorld Service - Minimal FastAPI service for CI/CD validation
"""
from fastapi import FastAPI
from fastapi.responses import JSONResponse

app = FastAPI(
    title="HelloWorld Service",
    description="Minimal service for CI/CD pipeline validation",
    version="1.0.0"
)


@app.get("/")
async def root() -> JSONResponse:
    """Root endpoint that returns a simple greeting."""
    return JSONResponse(content={"message": "Hello, World!"})


@app.get("/health")
async def health_check() -> JSONResponse:
    """Health check endpoint for service monitoring."""
    return JSONResponse(content={"status": "healthy"})