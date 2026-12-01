"""In-memory store (no database). All data is lost when the process restarts.

One lock guards every read-modify-write so concurrent requests cannot lose updates.
The app must run as a single process/worker so every user shares this one store.
"""

import threading
import uuid
from dataclasses import dataclass, field, replace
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

    def _tasks_of(self, meeting_id: str) -> list[TaskRecord]:
        # caller must hold the lock; creation order
        tasks = [t for t in self.tasks.values() if t.meeting_id == meeting_id]
        return sorted(tasks, key=lambda t: t.created_seq)

    def get_meeting(self, meeting_id: str) -> tuple[MeetingRecord, list[TaskRecord]]:
        with self.lock:
            meeting = self.meetings.get(meeting_id)
            if meeting is None:
                raise NotFoundError("Meeting not found")
            return meeting, self._tasks_of(meeting_id)

    # -- tasks ------------------------------------------------------------

    def create_task(self, meeting_id: str, title: str, assignee: str) -> TaskRecord:
        """Add a task. Anyone may add tasks to any meeting; the assignee must be an attendee."""
        with self.lock:
            meeting = self.meetings.get(meeting_id)
            if meeting is None:
                raise NotFoundError("Meeting not found")
            # Rules from data-model.md: Task.title, Task.assignee, Task.status.
            if not title.strip():
                raise RuleError("title", "Task title is required")
            if not assignee.strip():
                raise RuleError("assignee", "Assignee is required")
            if not meeting.attendees:
                raise RuleError(
                    "assignee",
                    "This meeting has no attendees, so a task cannot be assigned. "
                    "Create the meeting with at least one attendee.",
                )
            if assignee not in meeting.attendees:  # exact match, no normalization
                raise RuleError("assignee", "Assignee must be one of the meeting's attendees")
            record = TaskRecord(
                id=str(uuid.uuid4()),
                meeting_id=meeting_id,
                title=title,
                assignee=assignee,
                status=Status.todo,
                created_seq=self.next_seq(),
            )
            self.tasks[record.id] = record
            return record

    def list_tasks_by_assignee(self, assignee: str) -> list[tuple[TaskRecord, MeetingRecord]]:
        """Tasks whose assignee exactly equals `assignee` (case-sensitive, no trimming)."""
        with self.lock:
            mine = sorted(
                (t for t in self.tasks.values() if t.assignee == assignee),
                key=lambda t: t.created_seq,
            )
            return [(replace(t), self.meetings[t.meeting_id]) for t in mine]

    def update_task_status(self, task_id: str, status: Status) -> TaskRecord:
        """Change a task's status; the only change a task allows. Any status to any other."""
        with self.lock:
            task = self.tasks.get(task_id)
            if task is None:
                raise NotFoundError("Task not found")
            task.status = status
            return replace(task)

    def _task_count(self, meeting_id: str) -> int:
        # caller must hold the lock
        return sum(1 for task in self.tasks.values() if task.meeting_id == meeting_id)

    def list_meetings(self, before: date | None = None) -> list[tuple[MeetingRecord, int]]:
        """Meetings with their total task counts.

        Without `before` (the calendar): date ascending, ties in creation order.
        With `before` (Previous Meetings): only meetings dated strictly earlier than `before`,
        date descending, ties newest created first. Nothing about the user is involved.
        """
        with self.lock:
            if before is None:
                ordered = sorted(self.meetings.values(), key=lambda m: (m.date, m.created_seq))
            else:
                earlier = (m for m in self.meetings.values() if m.date < before)
                ordered = sorted(earlier, key=lambda m: (m.date, m.created_seq), reverse=True)
            return [(m, self._task_count(m.id)) for m in ordered]


store = Store()
