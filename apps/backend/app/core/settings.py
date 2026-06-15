from pathlib import Path
from typing import ClassVar, Literal

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict


def _find_project_root() -> Path:
    for parent in Path(__file__).resolve().parents:
        if (parent / "pnpm-workspace.yaml").exists():
            return parent
    return Path(__file__).resolve().parents[4]


PROJECT_ROOT = _find_project_root()
load_dotenv(PROJECT_ROOT / ".env")


class Settings(BaseSettings):
    app_name: str = "Agent App"
    app_version: str = "0.1.0"

    backend_root: Path = Path(__file__).resolve().parents[2]
    project_root: Path = PROJECT_ROOT
    storage_dir: Path = backend_root / "storage"
    sqlite_database_name: str = "agent.db"

    openai_api_key: str = ""
    openai_model: str = "gpt-5.5"
    agent_name: str = "assistant"
    agent_instructions: str = (
        "You are a helpful assistant. When the user asks for current web "
        "information, search the web first. Use scrape or extract when you need "
        "page content from specific URLs, and use crawl when you need multiple "
        "pages from one website."
    )
    tavily_api_key: str = ""
    mcp_server_label: str = "local_mcp"
    mcp_server_url: str = "http://127.0.0.1:8001/mcp"
    mcp_api_key: str = ""
    mcp_require_approval: Literal["always", "never"] = "never"

    model_config: ClassVar[SettingsConfigDict] = SettingsConfigDict(
        env_prefix="",
        env_file=PROJECT_ROOT / ".env",
        extra="ignore",
    )

    @property
    def sqlite_database_path(self) -> Path:
        return self.storage_dir / self.sqlite_database_name

    @property
    def sqlalchemy_database_url(self) -> str:
        return f"sqlite+aiosqlite:///{self.sqlite_database_path}"

    def ensure_storage(self) -> None:
        self.storage_dir.mkdir(parents=True, exist_ok=True)


settings = Settings()
