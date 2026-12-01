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


# ---------------------------------------------------------------------------
# User Story 3: meeting details and tasks
# ---------------------------------------------------------------------------


def _meeting(client, attendees=("Sheba", "Rahul", "John"), title="Project Discussion"):
    body = {"title": title, "date": "2026-09-10", "attendees": list(attendees)}
    return client.post("/api/meetings", json=body).json()


def _task(client, meeting_id, title="Prepare presentation", assignee="Rahul"):
    return client.post(
        f"/api/meetings/{meeting_id}/tasks", json={"title": title, "assignee": assignee}
    )


def test_get_meeting_returns_details_with_tasks_in_creation_order(client):
    meeting = _meeting(client)
    _task(client, meeting["id"], "Prepare presentation", "Rahul")
    _task(client, meeting["id"], "Design document", "Sheba")
    _task(client, meeting["id"], "Review presentation", "John")

    response = client.get(f"/api/meetings/{meeting['id']}")

    assert response.status_code == 200
    body = response.json()
    assert (body["title"], body["date"]) == ("Project Discussion", "2026-09-10")
    assert body["attendees"] == ["Sheba", "Rahul", "John"]
    assert body["task_count"] == 3
    assert [t["title"] for t in body["tasks"]] == [
        "Prepare presentation",
        "Design document",
        "Review presentation",
    ]
    assert set(body["tasks"][0]) == {"id", "meeting_id", "title", "assignee", "status"}


def test_get_unknown_meeting_returns_404(client):
    response = client.get("/api/meetings/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {"detail": "Meeting not found", "field": None}


def test_create_task_returns_201_with_status_todo(client):
    meeting = _meeting(client)
    response = _task(client, meeting["id"])
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Prepare presentation"
    assert body["assignee"] == "Rahul"
    assert body["status"] == "todo"
    assert body["meeting_id"] == meeting["id"]
    assert body["id"]


@pytest.mark.parametrize("title", ["", "   ", None])
def test_task_title_is_required(client, title):
    meeting = _meeting(client)
    body = {"assignee": "Rahul"}
    if title is not None:
        body["title"] = title
    response = client.post(f"/api/meetings/{meeting['id']}/tasks", json=body)
    assert response.status_code == 422
    assert response.json()["field"] == "title"
    assert client.get(f"/api/meetings/{meeting['id']}").json()["tasks"] == []


@pytest.mark.parametrize("assignee", ["", "   ", None])
def test_task_assignee_is_required(client, assignee):
    meeting = _meeting(client)
    body = {"title": "Do it"}
    if assignee is not None:
        body["assignee"] = assignee
    response = client.post(f"/api/meetings/{meeting['id']}/tasks", json=body)
    assert response.status_code == 422
    assert response.json()["field"] == "assignee"


@pytest.mark.parametrize("assignee", ["Priya", "rahul", "RAHUL", " Rahul", "Rahul "])
def test_assignee_must_exactly_match_an_attendee(client, assignee):
    meeting = _meeting(client)
    response = _task(client, meeting["id"], assignee=assignee)
    assert response.status_code == 422
    assert response.json()["field"] == "assignee"
    assert "attendee" in response.json()["detail"].lower()
    assert client.get(f"/api/meetings/{meeting['id']}").json()["tasks"] == []


def test_meeting_without_attendees_cannot_receive_tasks(client):
    meeting = _meeting(client, attendees=())
    response = _task(client, meeting["id"], assignee="Rahul")
    assert response.status_code == 422
    assert "no attendees" in response.json()["detail"].lower()


def test_task_for_unknown_meeting_returns_404(client):
    response = _task(client, "does-not-exist")
    assert response.status_code == 404


def test_any_caller_can_add_tasks_to_any_meeting(client, second_client):
    meeting = _meeting(client)
    # a different client (another user) adds a task; no identity is involved
    assert _task(second_client, meeting["id"], "From someone else", "Sheba").status_code == 201
    assert client.get(f"/api/meetings/{meeting['id']}").json()["task_count"] == 1


def test_task_counts_appear_in_the_meeting_list(client):
    meeting = _meeting(client)
    _task(client, meeting["id"])
    _task(client, meeting["id"], "Design document", "Sheba")
    assert client.get("/api/meetings").json()[0]["task_count"] == 2


def test_tasks_of_different_meetings_are_not_mixed(client):
    first = _meeting(client, title="One")
    second = _meeting(client, title="Two")
    _task(client, first["id"], "A")
    assert client.get(f"/api/meetings/{second['id']}").json()["tasks"] == []


def test_two_threads_adding_tasks_at_once_both_succeed(client, fresh_store):
    from concurrent.futures import ThreadPoolExecutor

    meeting = _meeting(client)

    def add(i):
        return fresh_store.create_task(meeting["id"], f"Task {i}", "Rahul").id

    with ThreadPoolExecutor(max_workers=8) as pool:
        ids = list(pool.map(add, range(40)))

    assert len(set(ids)) == 40
    assert client.get(f"/api/meetings/{meeting['id']}").json()["task_count"] == 40


def test_meetings_and_tasks_cannot_be_edited_or_deleted(client):
    meeting = _meeting(client)
    task = _task(client, meeting["id"]).json()
    for method, path in [
        ("put", f"/api/meetings/{meeting['id']}"),
        ("patch", f"/api/meetings/{meeting['id']}"),
        ("delete", f"/api/meetings/{meeting['id']}"),
        ("put", f"/api/meetings/{meeting['id']}/tasks"),
        ("delete", f"/api/meetings/{meeting['id']}/tasks"),
        ("delete", f"/api/tasks/{task['id']}"),
        ("put", f"/api/tasks/{task['id']}"),
    ]:
        assert client.request(method.upper(), path).status_code in (404, 405), (method, path)
    # nothing changed
    assert client.get(f"/api/meetings/{meeting['id']}").json()["title"] == "Project Discussion"


# ---------------------------------------------------------------------------
# User Story 4: My Tasks (GET /api/tasks) and status changes (PATCH /api/tasks/{id})
# ---------------------------------------------------------------------------


def _demo(client):
    """Sheba's meeting with the three demo tasks; returns (meeting, {title: task})."""
    meeting = _meeting(client)
    tasks = {}
    for title, who in [
        ("Prepare presentation", "Rahul"),
        ("Design document", "Sheba"),
        ("Review presentation", "John"),
    ]:
        tasks[title] = _task(client, meeting["id"], title, who).json()
    return meeting, tasks


def test_my_tasks_returns_only_tasks_assigned_to_that_exact_name(client):
    meeting, _ = _demo(client)
    response = client.get("/api/tasks", params={"assignee": "Rahul"})
    assert response.status_code == 200
    body = response.json()
    assert [t["title"] for t in body] == ["Prepare presentation"]
    assert body[0]["assignee"] == "Rahul"
    assert body[0]["meeting_title"] == "Project Discussion"
    assert body[0]["meeting_date"] == "2026-09-10"
    assert body[0]["meeting_id"] == meeting["id"]
    assert body[0]["status"] == "todo"


def test_my_tasks_matching_is_exact_not_case_insensitive(client):
    _demo(client)
    assert client.get("/api/tasks", params={"assignee": "rahul"}).json() == []
    assert client.get("/api/tasks", params={"assignee": "RAHUL"}).json() == []
    assert client.get("/api/tasks", params={"assignee": "Rahul "}).json() == []


def test_my_tasks_spans_all_meetings_in_creation_order(client):
    first = _meeting(client, title="One")
    second = _meeting(client, title="Two")
    _task(client, first["id"], "a", "Rahul")
    _task(client, second["id"], "b", "Rahul")
    _task(client, first["id"], "c", "Rahul")
    titles = [t["title"] for t in client.get("/api/tasks", params={"assignee": "Rahul"}).json()]
    assert titles == ["a", "b", "c"]


def test_my_tasks_for_unknown_name_is_empty_not_an_error(client):
    _demo(client)
    response = client.get("/api/tasks", params={"assignee": "Nobody"})
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize("name", ["Mary Ann", "A+B", "R&D", "Zoë", "50% off"])
def test_names_with_spaces_and_symbols_match_exactly(client, name):
    meeting = _meeting(client, attendees=(name, "Other"))
    _task(client, meeting["id"], "T", name)
    body = client.get("/api/tasks", params={"assignee": name}).json()
    assert [t["assignee"] for t in body] == [name]


def test_my_tasks_requires_a_name(client):
    for params in ({}, {"assignee": ""}, {"assignee": "   "}):
        response = client.get("/api/tasks", params=params)
        assert response.status_code == 422, params
        assert response.json()["field"] == "assignee"


@pytest.mark.parametrize(
    "path",
    [
        ("todo", "in_progress"),
        ("in_progress", "completed"),
        ("completed", "todo"),  # backward moves are allowed
        ("todo", "completed"),
    ],
)
def test_status_can_move_between_any_two_columns(client, path):
    meeting, tasks = _demo(client)
    task_id = tasks["Prepare presentation"]["id"]
    start, end = path
    if start != "todo":
        client.patch(f"/api/tasks/{task_id}", json={"status": start})
    response = client.patch(f"/api/tasks/{task_id}", json={"status": end})
    assert response.status_code == 200
    assert response.json()["status"] == end
    assert response.json()["id"] == task_id


def test_same_status_is_accepted_and_changes_nothing(client):
    _, tasks = _demo(client)
    task = tasks["Prepare presentation"]
    response = client.patch(f"/api/tasks/{task['id']}", json={"status": "todo"})
    assert response.status_code == 200
    assert response.json() == task


def test_status_change_is_stored_and_visible_to_another_user(client, second_client):
    meeting, tasks = _demo(client)
    task_id = tasks["Prepare presentation"]["id"]
    client.patch(f"/api/tasks/{task_id}", json={"status": "in_progress"})
    client.patch(f"/api/tasks/{task_id}", json={"status": "completed"})

    # Sheba (another browser) sees it on the meeting page...
    detail = second_client.get(f"/api/meetings/{meeting['id']}").json()
    by_title = {t["title"]: t["status"] for t in detail["tasks"]}
    assert by_title["Prepare presentation"] == "completed"
    assert by_title["Design document"] == "todo"
    # ...and in Rahul's own list
    mine = second_client.get("/api/tasks", params={"assignee": "Rahul"}).json()
    assert mine[0]["status"] == "completed"


@pytest.mark.parametrize("status", ["done", "DONE", "To Do", "", None, 3])
def test_invalid_status_is_rejected(client, status):
    _, tasks = _demo(client)
    task_id = tasks["Prepare presentation"]["id"]
    response = client.patch(f"/api/tasks/{task_id}", json={"status": status})
    assert response.status_code == 422
    assert response.json()["field"] == "status"
    assert client.get("/api/tasks", params={"assignee": "Rahul"}).json()[0]["status"] == "todo"


def test_missing_status_is_rejected(client):
    _, tasks = _demo(client)
    response = client.patch(f"/api/tasks/{tasks['Design document']['id']}", json={})
    assert response.status_code == 422
    assert response.json()["field"] == "status"


def test_no_other_task_field_can_be_changed(client):
    _, tasks = _demo(client)
    task = tasks["Prepare presentation"]
    for extra in ({"title": "Hacked"}, {"assignee": "Sheba"}, {"meeting_id": "x"}):
        response = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed", **extra})
        assert response.status_code == 422, extra
    unchanged = client.get("/api/tasks", params={"assignee": "Rahul"}).json()[0]
    assert (unchanged["title"], unchanged["assignee"], unchanged["status"]) == (
        "Prepare presentation",
        "Rahul",
        "todo",
    )


def test_status_change_for_unknown_task_returns_404(client):
    response = client.patch("/api/tasks/does-not-exist", json={"status": "completed"})
    assert response.status_code == 404
    assert response.json() == {"detail": "Task not found", "field": None}


def test_concurrent_status_updates_do_not_lose_data(client, fresh_store):
    from concurrent.futures import ThreadPoolExecutor

    from app.schemas import Status

    meeting = _meeting(client)
    ids = [fresh_store.create_task(meeting["id"], f"T{i}", "Rahul").id for i in range(30)]

    def move(task_id):
        fresh_store.update_task_status(task_id, Status.in_progress)
        fresh_store.update_task_status(task_id, Status.completed)

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(move, ids))

    statuses = {t["status"] for t in client.get("/api/tasks", params={"assignee": "Rahul"}).json()}
    assert statuses == {"completed"}
    assert client.get(f"/api/meetings/{meeting['id']}").json()["task_count"] == 30


# ---------------------------------------------------------------------------
# User Story 5: Previous Meetings (GET /api/meetings?before=YYYY-MM-DD)
# ---------------------------------------------------------------------------


def _meeting_on(client, title, day, attendees=("Sheba", "Rahul", "John")):
    body = {"title": title, "date": day, "attendees": list(attendees)}
    return client.post("/api/meetings", json=body).json()


def test_previous_list_has_only_meetings_strictly_before_the_given_date(client):
    _meeting_on(client, "past", "2026-09-10")
    _meeting_on(client, "yesterday", "2026-11-30")
    _meeting_on(client, "today", "2026-12-01")
    _meeting_on(client, "tomorrow", "2026-12-02")
    _meeting_on(client, "far future", "2030-01-01")

    body = client.get("/api/meetings", params={"before": "2026-12-01"}).json()

    assert [m["title"] for m in body] == ["yesterday", "past"]  # today and later are excluded


def test_previous_list_is_sorted_by_date_descending_with_newest_created_first_on_ties(client):
    _meeting_on(client, "oldest", "2026-01-05")
    _meeting_on(client, "tie first created", "2026-09-10")
    _meeting_on(client, "recent", "2026-11-01")
    _meeting_on(client, "tie second created", "2026-09-10")

    titles = [m["title"] for m in client.get("/api/meetings", params={"before": "2026-12-01"}).json()]

    assert titles == ["recent", "tie second created", "tie first created", "oldest"]


def test_previous_list_shows_title_date_and_total_task_count(client):
    meeting = _meeting_on(client, "Project Discussion", "2026-09-10")
    for title, who in [("a", "Rahul"), ("b", "Sheba"), ("c", "John")]:
        _task(client, meeting["id"], title, who)
    # completing a task does not change the total
    first = client.get(f"/api/meetings/{meeting['id']}").json()["tasks"][0]["id"]
    client.patch(f"/api/tasks/{first}", json={"status": "completed"})

    body = client.get("/api/meetings", params={"before": "2026-12-01"}).json()

    assert body[0]["title"] == "Project Discussion"
    assert body[0]["date"] == "2026-09-10"
    assert body[0]["task_count"] == 3


def test_previous_list_includes_all_past_meetings_whoever_asks_and_whatever_the_state(
    client, second_client
):
    _meeting_on(client, "Sheba only", "2026-09-10", attendees=("Sheba",))  # no tasks at all
    done = _meeting_on(client, "All done", "2026-09-11", attendees=("John",))
    task = _task(client, done["id"], "x", "John").json()
    client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"})

    for who in (client, second_client):  # no user name is part of the request
        titles = [m["title"] for m in who.get("/api/meetings", params={"before": "2026-12-01"}).json()]
        assert titles == ["All done", "Sheba only"]


def test_the_boundary_follows_the_date_the_client_sends(client):
    _meeting_on(client, "On the 10th", "2026-09-10")
    assert client.get("/api/meetings", params={"before": "2026-09-10"}).json() == []
    assert len(client.get("/api/meetings", params={"before": "2026-09-11"}).json()) == 1


@pytest.mark.parametrize(
    "bad", ["", "   ", "2026-02-30", "2026-12-01T00:00:00", "2026-12-01T00:00:00Z", "12/01/2026", "tomorrow"]
)
def test_invalid_before_is_rejected(client, bad):
    response = client.get("/api/meetings", params={"before": bad})
    assert response.status_code == 422, bad
    assert response.json()["field"] == "before"


def test_past_meetings_stay_on_the_calendar_list(client):
    _meeting_on(client, "Past", "2020-01-01")
    assert [m["title"] for m in client.get("/api/meetings").json()] == ["Past"]


def test_tasks_can_still_be_added_and_moved_in_past_meetings(client):
    meeting = _meeting_on(client, "Past", "2020-01-01")
    created = _task(client, meeting["id"], "Late task", "Rahul")
    assert created.status_code == 201
    moved = client.patch(f"/api/tasks/{created.json()['id']}", json={"status": "in_progress"})
    assert moved.status_code == 200
    body = client.get("/api/meetings", params={"before": "2026-12-01"}).json()
    assert body[0]["task_count"] == 1
