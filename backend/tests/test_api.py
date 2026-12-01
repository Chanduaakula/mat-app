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


# ---------------------------------------------------------------------------
# User Story 2: meeting creation (POST /api/meetings)
# ---------------------------------------------------------------------------

import pytest  # noqa: E402

VALID = {"title": "Project Discussion", "date": "2026-09-10", "attendees": ["Sheba", "Rahul", "John"]}


def test_create_meeting_returns_201_with_detail(client):
    response = client.post("/api/meetings", json=VALID)
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Project Discussion"
    assert body["date"] == "2026-09-10"
    assert body["attendees"] == ["Sheba", "Rahul", "John"]
    assert body["task_count"] == 0
    assert body["tasks"] == []
    assert body["id"]


def test_created_meeting_appears_in_the_calendar_list_for_everyone(client, second_client):
    client.post("/api/meetings", json=VALID)
    assert [m["title"] for m in second_client.get("/api/meetings").json()] == ["Project Discussion"]


@pytest.mark.parametrize("title", [None, "", "   ", "\t\n"])
def test_missing_or_blank_title_is_rejected(client, title):
    body = {k: v for k, v in VALID.items() if k != "title"}
    if title is not None:
        body["title"] = title
    response = client.post("/api/meetings", json=body)
    assert response.status_code == 422
    assert response.json()["field"] == "title"
    assert "required" in response.json()["detail"].lower()
    assert client.get("/api/meetings").json() == []


@pytest.mark.parametrize(
    "bad_date",
    [
        None,
        "",
        "   ",
        "2026-02-30",  # not a real calendar date
        "2026-13-01",
        "2026-09-10T00:00:00",  # date-time, not date-only
        "2026-09-10T00:00:00Z",
        "2026-09-10 00:00:00",
        "10/09/2026",
        "2026-9-10",
        20260910,
    ],
)
def test_missing_invalid_or_datetime_date_is_rejected(client, bad_date):
    body = {k: v for k, v in VALID.items() if k != "date"}
    if bad_date is not None:
        body["date"] = bad_date
    response = client.post("/api/meetings", json=body)
    assert response.status_code == 422, bad_date
    assert response.json()["field"] == "date"
    assert client.get("/api/meetings").json() == []


@pytest.mark.parametrize("meeting_date", ["2020-01-01", "2026-12-01", "2099-12-31"])
def test_past_present_and_future_dates_are_accepted(client, meeting_date):
    response = client.post("/api/meetings", json={**VALID, "date": meeting_date})
    assert response.status_code == 201
    assert response.json()["date"] == meeting_date


def test_attendees_are_optional(client):
    no_key = {k: v for k, v in VALID.items() if k != "attendees"}
    assert client.post("/api/meetings", json=no_key).json()["attendees"] == []
    assert client.post("/api/meetings", json={**VALID, "attendees": []}).json()["attendees"] == []


def test_blank_attendee_names_are_rejected(client):
    for names in (["Sheba", ""], ["Sheba", "   "]):
        response = client.post("/api/meetings", json={**VALID, "attendees": names})
        assert response.status_code == 422
        assert response.json()["field"] == "attendees"
    assert client.get("/api/meetings").json() == []


def test_exact_duplicate_attendees_collapse_to_one_keeping_first_position(client):
    response = client.post("/api/meetings", json={**VALID, "attendees": ["Sheba", "Rahul", "Sheba"]})
    assert response.json()["attendees"] == ["Sheba", "Rahul"]


def test_text_is_stored_exactly_as_typed(client):
    body = {"title": "  Project  Discussion ", "date": "2026-09-10", "attendees": ["rahul", "Rahul", " Rahul"]}
    created = client.post("/api/meetings", json=body).json()
    assert created["title"] == "  Project  Discussion "
    assert created["attendees"] == ["rahul", "Rahul", " Rahul"]  # no case-folding, no trimming


def test_validation_errors_use_the_detail_and_field_shape(client):
    response = client.post("/api/meetings", json={"date": "2026-09-10"})
    assert response.status_code == 422
    assert response.json() == {"detail": "Title is required", "field": "title"}
