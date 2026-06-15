import ast
import json
import uuid
from collections.abc import AsyncIterator
from contextlib import suppress
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from agents import Agent, Runner
from agents.mcp import MCPServer, MCPServerStreamableHttp, MCPServerStreamableHttpParams
from openai.types.responses import ResponseTextDeltaEvent

from app.core.settings import settings
from app.models.engine import get_agent_session
from app.modules.chat.schema import ChatRequest
from app.modules.chat.tools import crawl_site, extract_urls, scrape_url, search_web
from app.modules.sessions.methods import create_session
from app.utils.sse import sse


APP_TIMEZONE = ZoneInfo("Asia/Jakarta")


def create_agent(mcp_servers: list[MCPServer]) -> Agent:
    return Agent(
        settings.agent_name,
        instructions=_agent_instructions(),
        model=settings.openai_model,
        tools=[search_web, scrape_url, crawl_site, extract_urls],
        mcp_servers=mcp_servers,
    )


async def stream_chat(request: ChatRequest) -> tuple[str, AsyncIterator[str]]:
    message = request.latest_user_text()
    session = await create_session(request.session_id)

    async def generator() -> AsyncIterator[str]:
        message_id = f"msg_{uuid.uuid4().hex}"
        text_id: str | None = None
        text_open = False

        yield sse({"type": "start", "messageId": message_id})
        yield sse({"type": "start-step"})
        yield sse(
            {
                "type": "data-agent-turn",
                "data": {"status": "thinking", "label": "Thinking"},
                "transient": True,
            }
        )

        local_mcp_server: MCPServer | None = None
        tool_calls: dict[str, dict[str, Any]] = {}

        try:
            local_mcp_server = _mcp_server()
            await local_mcp_server.connect()

            result = Runner.run_streamed(
                create_agent(mcp_servers=[local_mcp_server]),
                input=message,
                session=get_agent_session(session.session_id),
            )

            async for event in result.stream_events():
                if event.type == "raw_response_event" and isinstance(
                    event.data,
                    ResponseTextDeltaEvent,
                ):
                    if not text_open:
                        text_id = f"text_{uuid.uuid4().hex}"
                        yield sse(
                            {
                                "type": "data-agent-turn",
                                "data": {"status": "responding", "label": "Responding"},
                                "transient": True,
                            }
                        )
                        yield sse({"type": "text-start", "id": text_id})
                        text_open = True

                    yield sse(
                        {
                            "type": "text-delta",
                            "id": text_id,
                            "delta": event.data.delta,
                        }
                    )
                elif event.type == "run_item_stream_event":
                    if event.name == "tool_called":
                        if text_open:
                            yield sse({"type": "text-end", "id": text_id})
                            text_open = False

                        tool_call = _tool_call_from_item(event.item)
                        tool_calls[tool_call["toolCallId"]] = tool_call
                        yield sse(
                            {
                                "type": "data-agent-turn",
                                "data": {
                                    "status": "tool",
                                    "label": f"Using {tool_call['toolName']}",
                                },
                                "transient": True,
                            }
                        )
                        yield sse(
                            {
                                "type": "tool-input-available",
                                "toolCallId": tool_call["toolCallId"],
                                "toolName": tool_call["toolName"],
                                "input": tool_call["input"],
                                "dynamic": True,
                            }
                        )
                    elif event.name == "tool_output":
                        if text_open:
                            yield sse({"type": "text-end", "id": text_id})
                            text_open = False

                        tool_output = _tool_output_from_item(event.item)
                        tool_call = tool_calls.get(tool_output["toolCallId"])

                        if tool_call is None:
                            yield sse(
                                {
                                    "type": "tool-input-available",
                                    "toolCallId": tool_output["toolCallId"],
                                    "toolName": "tool",
                                    "input": {},
                                    "dynamic": True,
                                }
                            )

                        yield sse(
                            {
                                "type": "tool-output-available",
                                "toolCallId": tool_output["toolCallId"],
                                "output": tool_output["output"],
                            }
                        )
        except Exception:
            yield sse(
                {
                    "type": "error",
                    "errorText": "Chat request failed. Check the backend OpenAI configuration.",
                }
            )
        finally:
            if local_mcp_server is not None:
                with suppress(Exception):
                    await local_mcp_server.cleanup()

        if text_open:
            yield sse({"type": "text-end", "id": text_id})

        yield sse(
            {
                "type": "data-agent-turn",
                "data": {"status": "done", "label": "Done"},
                "transient": True,
            }
        )
        yield sse({"type": "finish-step"})
        yield sse({"type": "finish"})
        yield "data: [DONE]\n\n"

    return session.session_id, generator()


def _tool_call_from_item(item: Any) -> dict[str, Any]:
    raw_item = getattr(item, "raw_item", None)
    call_id = getattr(item, "call_id", None) or _raw_value(raw_item, "call_id")
    tool_name = getattr(item, "tool_name", None) or _raw_value(raw_item, "name") or "tool"
    arguments = _raw_value(raw_item, "arguments")

    return {
        "toolCallId": str(call_id or f"tool_{uuid.uuid4().hex}"),
        "toolName": str(tool_name),
        "input": _parse_tool_arguments(arguments),
    }


def _tool_output_from_item(item: Any) -> dict[str, Any]:
    raw_item = getattr(item, "raw_item", None)
    call_id = getattr(item, "call_id", None) or _raw_value(raw_item, "call_id")
    output = getattr(item, "output", None)

    return {
        "toolCallId": str(call_id or f"tool_{uuid.uuid4().hex}"),
        "output": _json_safe(output),
    }


def _raw_value(raw_item: Any, key: str) -> Any:
    if isinstance(raw_item, dict):
        return raw_item.get(key)
    return getattr(raw_item, key, None)


def _parse_tool_arguments(arguments: Any) -> Any:
    if not isinstance(arguments, str):
        return arguments or {}

    try:
        return json.loads(arguments)
    except json.JSONDecodeError:
        return {"arguments": arguments}


def _json_safe(value: Any) -> Any:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            pass

        try:
            literal = ast.literal_eval(value)
        except (ValueError, SyntaxError):
            return value

        return json.loads(json.dumps(literal, default=str))

    return json.loads(json.dumps(value, default=str))


def _agent_instructions() -> str:
    now = datetime.now(APP_TIMEZONE)
    current_date = f"{now.strftime('%A, %B')} {now.day}, {now.year}"

    return (
        f"{settings.agent_instructions}\n\n"
        f"Current date: {current_date}.\n"
        "Timezone: Asia/Jakarta (UTC+07:00).\n"
        "When the user says today, latest, recent, now, or current, interpret it "
        "using the current date above. For web searches about current facts, include "
        "the current year or full date in the search query when it helps avoid stale results."
    )


def _mcp_server() -> MCPServerStreamableHttp:
    return MCPServerStreamableHttp(
        params=_mcp_server_params(),
        cache_tools_list=True,
        name=settings.mcp_server_label,
        require_approval=settings.mcp_require_approval,
    )


def _mcp_server_params() -> MCPServerStreamableHttpParams:
    params: MCPServerStreamableHttpParams = {"url": settings.mcp_server_url}

    if settings.mcp_api_key:
        params["headers"] = {"x-mcp-api-key": settings.mcp_api_key}

    return params
