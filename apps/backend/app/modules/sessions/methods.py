import ast
import json
import uuid
from collections.abc import Mapping
from datetime import datetime
from typing import Any

from sqlalchemy import text

from app.models.engine import engine, get_agent_session
from app.modules.sessions.schema import SessionDetail, SessionMessage, SessionSummary


async def create_session(session_id: str | None = None) -> SessionSummary:
    resolved_session_id = session_id or f"session_{uuid.uuid4().hex}"

    async with engine.begin() as connection:
        await connection.execute(
            text(
                """
                INSERT OR IGNORE INTO agent_sessions (session_id)
                VALUES (:session_id)
                """
            ),
            {"session_id": resolved_session_id},
        )

    return await get_session_summary(resolved_session_id)


async def list_sessions() -> list[SessionSummary]:
    async with engine.connect() as connection:
        rows = (
            await connection.execute(
                text(
                    """
                    SELECT
                        s.session_id,
                        s.created_at,
                        s.updated_at,
                        COUNT(m.id) AS message_count
                    FROM agent_sessions AS s
                    LEFT JOIN agent_messages AS m ON m.session_id = s.session_id
                    GROUP BY s.session_id, s.created_at, s.updated_at
                    ORDER BY s.updated_at DESC
                    """
                )
            )
        ).mappings()

        return [
            SessionSummary(
                session_id=str(row["session_id"]),
                created_at=_parse_datetime(row["created_at"]),
                updated_at=_parse_datetime(row["updated_at"]),
                message_count=int(row["message_count"] or 0),
            )
            for row in rows
        ]


async def get_session_summary(session_id: str) -> SessionSummary:
    async with engine.connect() as connection:
        row = (
            await connection.execute(
                text(
                    """
                    SELECT
                        s.session_id,
                        s.created_at,
                        s.updated_at,
                        COUNT(m.id) AS message_count
                    FROM agent_sessions AS s
                    LEFT JOIN agent_messages AS m ON m.session_id = s.session_id
                    WHERE s.session_id = :session_id
                    GROUP BY s.session_id, s.created_at, s.updated_at
                    """
                ),
                {"session_id": session_id},
            )
        ).mappings().one_or_none()

    if row is None:
        return await create_session(session_id)

    return SessionSummary(
        session_id=str(row["session_id"]),
        created_at=_parse_datetime(row["created_at"]),
        updated_at=_parse_datetime(row["updated_at"]),
        message_count=int(row["message_count"] or 0),
    )


async def get_session_detail(session_id: str) -> SessionDetail:
    session = get_agent_session(session_id)
    items = await session.get_items()

    return SessionDetail(
        session_id=session_id,
        messages=[_message_from_item(item) for item in items if isinstance(item, dict)],
    )


async def delete_session(session_id: str) -> None:
    async with engine.begin() as connection:
        await connection.execute(
            text(
                """
                DELETE FROM agent_messages
                WHERE session_id = :session_id
                """
            ),
            {"session_id": session_id},
        )
        await connection.execute(
            text(
                """
                DELETE FROM agent_sessions
                WHERE session_id = :session_id
                """
            ),
            {"session_id": session_id},
        )


def _parse_datetime(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value
    if isinstance(value, str):
        return datetime.fromisoformat(value)
    raise TypeError(f"Unsupported datetime value: {value!r}")


def _message_from_item(item: dict[str, Any]) -> SessionMessage:
    normalized_item = _normalize_item(item)

    return SessionMessage(
        role=_string_or_none(normalized_item.get("role")),
        content=_content_from_item(normalized_item),
        item=normalized_item,
    )


def _string_or_none(value: object) -> str | None:
    return value if isinstance(value, str) else None


def _content_from_item(item: Mapping[str, Any]) -> str | None:
    content = item.get("content")
    if isinstance(content, str):
        return content
    if not isinstance(content, list):
        return None

    parts: list[str] = []
    for part in content:
        if not isinstance(part, Mapping):
            continue
        text = part.get("text")
        if isinstance(text, str):
            parts.append(text)

    return "".join(parts) if parts else None


def _normalize_item(item: dict[str, Any]) -> dict[str, Any]:
    if item.get("type") != "function_call_output":
        return item

    output = item.get("output")
    if not isinstance(output, str):
        return item

    normalized = dict(item)
    normalized["output"] = _parse_serialized_output(output)

    return normalized


def _parse_serialized_output(value: str) -> Any:
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        pass

    try:
        literal = ast.literal_eval(value)
    except (ValueError, SyntaxError):
        return value

    return json.loads(json.dumps(literal, default=str))
