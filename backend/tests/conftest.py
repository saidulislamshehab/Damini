import pytest

from app.middleware import reset_rate_limiter


@pytest.fixture(autouse=True)
def reset_rate_limiter_between_tests():
    """Ensure sliding-window rate-limiter state is isolated per test."""
    reset_rate_limiter()
    yield
    reset_rate_limiter()
