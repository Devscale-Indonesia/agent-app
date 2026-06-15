from typing import Any

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str | None = Field(default=None, min_length=1)
    session_id: str | None = Field(default=None, min_length=1)
    messages: list[dict[str, Any]] | None = None

    def latest_user_text(self) -> str:
        if self.message:
            return self.message

        for message in reversed(self.messages or []):
            if message.get("role") != "user":
                continue

            text = _text_from_message(message)
            if text:
                return text

        raise ValueError("Chat request must include a message.")


def _text_from_message(message: dict[str, Any]) -> str | None:
    parts = message.get("parts")
    if isinstance(parts, list):
        texts: list[str] = []
        for part in parts:
            if not isinstance(part, dict):
                continue
            if part.get("type") == "text" and isinstance(part.get("text"), str):
                texts.append(part["text"])
        if texts:
            return "".join(texts)

    content = message.get("content")
    return content if isinstance(content, str) else None
