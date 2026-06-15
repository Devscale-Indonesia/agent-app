from fastapi import APIRouter
from starlette.status import HTTP_204_NO_CONTENT

from app.modules.sessions import methods
from app.modules.sessions.schema import (
    CreateSessionRequest,
    SessionDetail,
    SessionSummary,
)

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.get("", response_model=list[SessionSummary])
async def list_sessions() -> list[SessionSummary]:
    return await methods.list_sessions()


@router.post("", response_model=SessionSummary)
async def create_session(request: CreateSessionRequest) -> SessionSummary:
    return await methods.create_session(request.session_id)


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str) -> SessionDetail:
    return await methods.get_session_detail(session_id)


@router.delete("/{session_id}", status_code=HTTP_204_NO_CONTENT)
async def delete_session(session_id: str) -> None:
    await methods.delete_session(session_id)
