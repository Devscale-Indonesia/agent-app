from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from starlette.status import HTTP_400_BAD_REQUEST

from app.modules.chat import methods
from app.modules.chat.schema import ChatRequest
from app.modules.sessions.methods import get_session_detail
from app.modules.sessions.schema import SessionDetail

router = APIRouter(tags=["chat"])


@router.get("", response_model=SessionDetail)
async def get_chat(session_id: str) -> SessionDetail:
    return await get_session_detail(session_id)


@router.post("")
async def chat(request: ChatRequest) -> StreamingResponse:
    try:
        session_id, stream = await methods.stream_chat(request)
    except ValueError as error:
        raise HTTPException(status_code=HTTP_400_BAD_REQUEST, detail=str(error)) from error

    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={
            "x-session-id": session_id,
            "x-vercel-ai-ui-message-stream": "v1",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )
