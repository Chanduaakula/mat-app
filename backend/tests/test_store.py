"""Unit tests for the in-memory store and its business rules."""

from datetime import date

import pytest

from app.store import RuleError


def test_create_meeting_assigns_unique_ids_and_keeps_values(fresh_store):
    a = fresh_store.create_meeting("A", date(2026, 9, 10), ["Sheba"])
    b = fresh_store.create_meeting("B", date(2026, 9, 10), [])
    assert a.id != b.id
    assert (a.title, a.date, a.attendees) == ("A", date(2026, 9, 10), ["Sheba"])


@pytest.mark.parametrize("title", ["", "   ", "\n"])
def test_blank_title_is_rejected(fresh_store, title):
    with pytest.raises(RuleError) as error:
        fresh_store.create_meeting(title, date(2026, 9, 10), [])
    assert error.value.field == "title"
    assert fresh_store.list_meetings() == []


def test_blank_attendee_is_rejected(fresh_store):
    with pytest.raises(RuleError) as error:
        fresh_store.create_meeting("A", date(2026, 9, 10), ["Sheba", " "])
    assert error.value.field == "attendees"


def test_attendees_are_deduplicated_exactly(fresh_store):
    meeting = fresh_store.create_meeting("A", date(2026, 9, 10), ["Sheba", "sheba", "Sheba"])
    assert meeting.attendees == ["Sheba", "sheba"]


def test_a_date_time_is_not_accepted_as_a_meeting_date(fresh_store):
    from datetime import datetime

    with pytest.raises(RuleError) as error:
        fresh_store.create_meeting("A", datetime(2026, 9, 10, 0, 0), [])  # type: ignore[arg-type]
    assert error.value.field == "date"


def test_meetings_are_listed_by_date_then_creation_order(fresh_store):
    fresh_store.create_meeting("late", date(2026, 10, 1), [])
    fresh_store.create_meeting("early-1", date(2026, 9, 1), [])
    fresh_store.create_meeting("early-2", date(2026, 9, 1), [])
    assert [m.title for m, _ in fresh_store.list_meetings()] == ["early-1", "early-2", "late"]


# ---------------------------------------------------------------------------
# Tasks
# ---------------------------------------------------------------------------

from app.schemas import Status  # noqa: E402
from app.store import NotFoundError  # noqa: E402


def _meeting(store, attendees=("Sheba", "Rahul")):
    return store.create_meeting("M", date(2026, 9, 10), list(attendees))


def test_new_task_starts_as_todo_and_keeps_text_exactly(fresh_store):
    meeting = _meeting(fresh_store)
    task = fresh_store.create_task(meeting.id, "  Prepare  slides ", "Rahul")
    assert task.status is Status.todo
    assert task.title == "  Prepare  slides "
    assert task.assignee == "Rahul"
    assert task.meeting_id == meeting.id


def test_assignee_must_be_an_attendee_exactly(fresh_store):
    meeting = _meeting(fresh_store)
    for bad in ("rahul", "Priya", " Rahul"):
        with pytest.raises(RuleError) as error:
            fresh_store.create_task(meeting.id, "T", bad)
        assert error.value.field == "assignee"


@pytest.mark.parametrize("title", ["", "  "])
def test_task_title_required(fresh_store, title):
    meeting = _meeting(fresh_store)
    with pytest.raises(RuleError) as error:
        fresh_store.create_task(meeting.id, title, "Rahul")
    assert error.value.field == "title"


def test_unknown_meeting_raises_not_found(fresh_store):
    with pytest.raises(NotFoundError):
        fresh_store.create_task("nope", "T", "Rahul")
    with pytest.raises(NotFoundError):
        fresh_store.get_meeting("nope")


def test_get_meeting_returns_its_tasks_in_creation_order(fresh_store):
    meeting = _meeting(fresh_store)
    other = _meeting(fresh_store)
    fresh_store.create_task(meeting.id, "first", "Sheba")
    fresh_store.create_task(other.id, "elsewhere", "Sheba")
    fresh_store.create_task(meeting.id, "second", "Rahul")
    _, tasks = fresh_store.get_meeting(meeting.id)
    assert [t.title for t in tasks] == ["first", "second"]
