from datetime import datetime

from pydantic import BaseModel, Field


class CreateSessionRequest(BaseModel):
    session_id: str | None = Field(default=None, min_length=1)


class SessionSummary(BaseModel):
    session_id: str
    created_at: datetime
    updated_at: datetime
    message_count: int


class SessionMessage(BaseModel):
    role: str | None = None
    content: str | None = None
    item: dict


class SessionDetail(BaseModel):
    session_id: str
    messages: list[SessionMessage]
