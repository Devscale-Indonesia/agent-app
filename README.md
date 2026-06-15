# MCP Server Setup

This app connects to a local MCP server through the OpenAI Agents SDK using
`MCPServerStreamableHttp`.

The expected MCP endpoint is:

```txt
http://127.0.0.1:8001/mcp
```

## 1. Start the HRIS API

The MCP server calls the HRIS API, so the HRIS API must be running first.

Default HRIS API URL:

```txt
http://localhost:4000
```

## 2. Start the MCP server

From the sibling MCP project:

```bash
cd ../hris-mcp
uv sync
uv run hris-mcp
```

The MCP server defaults are:

```env
HRIS_BASE_URL=http://localhost:4000
HRIS_API_KEY=hris-api-key-2026
MCP_HOST=127.0.0.1
MCP_PORT=8001
MCP_PATH=/mcp
MCP_API_KEY=hris-mcp-api-key-2026
```

If you need to override them, create or export env values before starting the
MCP server:

```bash
HRIS_BASE_URL=http://localhost:4000 \
HRIS_API_KEY=hris-api-key-2026 \
MCP_HOST=127.0.0.1 \
MCP_PORT=8001 \
MCP_PATH=/mcp \
uv run hris-mcp
```

## 3. Configure this app

In this app's root `.env`, use:

```env
MCP_SERVER_LABEL=local_mcp
MCP_SERVER_URL=http://127.0.0.1:8001/mcp
MCP_API_KEY=hris-mcp-api-key-2026
MCP_REQUIRE_APPROVAL=never
```

`MCP_REQUIRE_APPROVAL` must be either:

```txt
always
never
```

## 4. Verify the server is reachable

Run this from any terminal:

```bash
curl -i \
  -H "Accept: text/event-stream" \
  -H "x-mcp-api-key: hris-mcp-api-key-2026" \
  http://127.0.0.1:8001/mcp
```

Useful responses:

- `200` means the MCP endpoint is reachable.
- `401` means the MCP API key is missing or wrong.
- `406` usually means the request did not include `Accept: text/event-stream`.
- Connection refused means the MCP server is not running on port `8001`.

## 5. Run the agent app

Start the app after the MCP server is running:

```bash
moon run :dev
```

The backend connects to the MCP server before each chat stream and cleans it up
after the stream finishes.
