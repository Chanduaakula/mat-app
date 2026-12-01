import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.store import store as shared_store


@pytest.fixture(autouse=True)
def fresh_store():
    """Every test starts with an empty in-memory store."""
    shared_store.reset()
    yield shared_store
    shared_store.reset()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def second_client() -> TestClient:
    """A second, independent client (stands in for a second browser)."""
    return TestClient(app)
