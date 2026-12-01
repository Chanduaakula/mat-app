"""API tests. Foundation tests (T013); story tests are added per phase."""

import asyncio
import json
from datetime import date

from fastapi.exceptions import RequestValidationError

from app.main import _validation_error

ALLOWED = "http://localhost:5173"


def _handle(errors):
    response = asyncio.run(_validation_error(None, RequestValidationError(errors)))
    return response.status_code, json.loads(response.body)


def test_validation_error_handler_uses_detail_and_field_shape():
    status, body = _handle([{"type": "missing", "loc": ("body", "title"), "msg": "x", "input": {}}])
    assert status == 422
    assert body == {"detail": "Title is required", "field": "title"}


def test_validation_error_handler_reports_forbidden_extra_field():
    status, body = _handle(
        [{"type": "extra_forbidden", "loc": ("body", "title"), "msg": "x", "input": "a"}]
    )
    assert status == 422
    assert body["detail"] == "Only the status of a task can be changed"
    assert body["field"] == "title"


def test_health_returns_ok(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_route_returns_404(client):
    assert client.get("/nope").status_code == 404


def test_cors_allows_local_dev_origin(client):
    response = client.get("/health", headers={"Origin": ALLOWED})
    assert response.headers["access-control-allow-origin"] == ALLOWED


def test_cors_preflight_allows_post_and_patch_with_json_header(client):
    for method in ("POST", "PATCH"):
        response = client.options(
            "/api/meetings",
            headers={
                "Origin": ALLOWED,
                "Access-Control-Request-Method": method,
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert response.status_code == 200, method
        assert response.headers["access-control-allow-origin"] == ALLOWED
        assert method in response.headers["access-control-allow-methods"]
        assert "content-type" in response.headers["access-control-allow-headers"].lower()


def test_cors_unlisted_origin_gets_no_allow_origin_header(client):
    response = client.options(
        "/api/meetings",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert "access-control-allow-origin" not in response.headers
    plain = client.get("/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in plain.headers


# ---------------------------------------------------------------------------
# User Story 2: shared calendar (GET /api/meetings without a filter)
# ---------------------------------------------------------------------------


def test_calendar_list_is_empty_when_no_meetings(client):
    response = client.get("/api/meetings")
    assert response.status_code == 200
    assert response.json() == []


def test_calendar_list_orders_by_date_then_creation_and_has_task_count(client, fresh_store):
    fresh_store.create_meeting("Later", date(2026, 10, 1), ["A"])
    fresh_store.create_meeting("Same day first", date(2026, 9, 10), [])
    fresh_store.create_meeting("Same day second", date(2026, 9, 10), ["Sheba", "Rahul"])

    body = client.get("/api/meetings").json()

    assert [m["title"] for m in body] == ["Same day first", "Same day second", "Later"]
    assert body[1]["date"] == "2026-09-10"
    assert body[1]["attendees"] == ["Sheba", "Rahul"]
    assert body[1]["task_count"] == 0
    assert set(body[0]) == {"id", "title", "date", "attendees", "task_count"}


def test_calendar_list_is_shared_between_clients(client, second_client, fresh_store):
    fresh_store.create_meeting("Project Discussion", date(2026, 9, 10), ["Sheba"])
    first = client.get("/api/meetings").json()
    second = second_client.get("/api/meetings").json()
    assert first == second
    assert first[0]["title"] == "Project Discussion"
