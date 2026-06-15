from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from scalar_fastapi import get_scalar_api_reference

from app.core.settings import settings
from app.modules.chat.router import router as chat_router
from app.modules.sessions.router import router as sessions_router


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router, prefix="/chat")
app.include_router(chat_router, prefix="/api/chat")
app.include_router(sessions_router)


@app.get("/")
async def get_root() -> dict[str, str]:
    return {"message": "ok"}


@app.get("/scalar")
async def scalar():
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title=app.title,
    )
