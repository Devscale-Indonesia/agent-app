from agents.extensions.memory import SQLAlchemySession
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from app.core.settings import settings

engine: AsyncEngine = create_async_engine(
    settings.sqlalchemy_database_url,
    echo=False,
)


def get_agent_session(session_id: str) -> SQLAlchemySession:
    return SQLAlchemySession(
        session_id,
        engine=engine,
        create_tables=False,
    )
