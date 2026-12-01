"""In-memory store (no database). All data is lost when the process restarts.

One lock guards every read-modify-write so concurrent requests cannot lose updates.
The app must run as a single process/worker so every user shares this one store.
"""

import threading
from dataclasses import dataclass, field
from datetime import date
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


store = Store()
