"""Request and response models (see specs/001-meeting-action-tracker/data-model.md).

Meeting dates are date-only values: exactly ``YYYY-MM-DD``, never a date-time.
Text is stored exactly as typed (no trimming or case changes); blank text is rejected.
"""

import re
from datetime import date
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator

_ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class Status(str, Enum):
    todo = "todo"
    in_progress = "in_progress"
    completed = "completed"


def parse_iso_date(value: object, label: str = "Date") -> date:
    """Parse a date-only ``YYYY-MM-DD`` string; reject anything else (e.g. date-times)."""
    if isinstance(value, date) and not hasattr(value, "hour"):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{label} is required")
    if not _ISO_DATE.match(value):
        raise ValueError(f"{label} must be a date in the form YYYY-MM-DD")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValueError(f"{label} must be a real calendar date") from None


def _required_text(value: object, label: str) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{label} must be text")
    if not value.strip():
        raise ValueError(f"{label} is required")
    return value  # stored exactly as typed


class MeetingCreate(BaseModel):
    title: str  # data-model.md Meeting.title
    date: date  # data-model.md Meeting.date
    attendees: list[str] = Field(default_factory=list)  # data-model.md Meeting.attendees

    @field_validator("title", mode="before")
    @classmethod
    def _title(cls, v: object) -> str:
        return _required_text(v, "Title")

    @field_validator("date", mode="before")
    @classmethod
    def _date(cls, v: object) -> date:
        return parse_iso_date(v, "Date")

    @field_validator("attendees", mode="after")
    @classmethod
    def _attendees(cls, names: list[str]) -> list[str]:
        for name in names:
            if not name.strip():
                raise ValueError("Attendee names cannot be empty")
        # collapse exact duplicates, keep first position, keep exact spelling
        return list(dict.fromkeys(names))


class TaskCreate(BaseModel):
    title: str  # data-model.md Task.title
    assignee: str  # data-model.md Task.assignee

    @field_validator("title", mode="before")
    @classmethod
    def _title(cls, v: object) -> str:
        return _required_text(v, "Task title")

    @field_validator("assignee", mode="before")
    @classmethod
    def _assignee(cls, v: object) -> str:
        return _required_text(v, "Assignee")


class TaskStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")  # only the status can change

    status: Status  # data-model.md Task.status


class Task(BaseModel):
    id: str  # data-model.md Task.id
    meeting_id: str  # data-model.md Task.meeting_id
    title: str
    assignee: str
    status: Status


class TaskWithMeeting(Task):
    meeting_title: str
    meeting_date: date


class MeetingSummary(BaseModel):
    id: str  # data-model.md Meeting.id
    title: str
    date: date
    attendees: list[str]
    task_count: int


class MeetingDetail(MeetingSummary):
    tasks: list[Task]


class Error(BaseModel):
    detail: str
    field: str | None = None
