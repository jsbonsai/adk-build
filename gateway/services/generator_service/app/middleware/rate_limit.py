"""Rate limiting middleware."""
from slowapi import Limiter
from slowapi.util import get_remote_address
from ..config import settings


def get_rate_limiter() -> Limiter:
    """Create and configure rate limiter."""
    return Limiter(
        key_func=get_remote_address,
        default_limits=[f"{settings.rate_limit_per_minute}/minute"]
    )