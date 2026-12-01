"""In-memory store (no database). All data is lost when the process restarts.

One lock guards every read-modify-write so concurrent requests cannot lose updates.
The app must run as a single process/worker so every user shares this one store.
"""

import threading
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime
from itertools import count

from .schemas import Status


class NotFoundError(Exception):
    """A meeting or task does not exist."""


class RuleError(Exception):
    """A business rule or required-field check failed."""

    def __init__(self, field: str | None, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


@dataclass
class MeetingRecord:
    id: str
    title: str
    date: date
    attendees: list[str]
    created_seq: int  # data-model.md Meeting.created_seq (ordering only)


@dataclass
class TaskRecord:
    id: str
    meeting_id: str
    title: str
    assignee: str
    status: Status
    created_seq: int  # data-model.md Task.created_seq (ordering only)


@dataclass
class Store:
    meetings: dict[str, MeetingRecord] = field(default_factory=dict)
    tasks: dict[str, TaskRecord] = field(default_factory=dict)
    lock: threading.Lock = field(default_factory=threading.Lock)
    _seq: count = field(default_factory=lambda: count(1))

    def next_seq(self) -> int:
        return next(self._seq)

    def reset(self) -> None:
        with self.lock:
            self.meetings.clear()
            self.tasks.clear()
            self._seq = count(1)

    # -- meetings ---------------------------------------------------------

    def create_meeting(self, title: str, meeting_date: date, attendees: list[str]) -> MeetingRecord:
        # Rules from data-model.md: Meeting.title, Meeting.date, Meeting.attendees.
        # Text is kept exactly as typed; it is only rejected when blank.
        if not title.strip():
            raise RuleError("title", "Title is required")
        if isinstance(meeting_date, datetime) or not isinstance(meeting_date, date):
            raise RuleError("date", "Date must be a date in the form YYYY-MM-DD")
        if any(not name.strip() for name in attendees):
            raise RuleError("attendees", "Attendee names cannot be empty")
        unique_attendees = list(dict.fromkeys(attendees))  # exact-match de-duplication

        with self.lock:
            record = MeetingRecord(
                id=str(uuid.uuid4()),
                title=title,
                date=meeting_date,
                attendees=unique_attendees,
                created_seq=self.next_seq(),
            )
            self.meetings[record.id] = record
            return record

    def _task_count(self, meeting_id: str) -> int:
        # caller must hold the lock
        return sum(1 for task in self.tasks.values() if task.meeting_id == meeting_id)

    def list_meetings(self) -> list[tuple[MeetingRecord, int]]:
        """All meetings with their task counts: date ascending, ties in creation order."""
        with self.lock:
            ordered = sorted(self.meetings.values(), key=lambda m: (m.date, m.created_seq))
            return [(m, self._task_count(m.id)) for m in ordered]


store = Store()
