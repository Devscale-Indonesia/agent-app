from agents import function_tool
from tavily import AsyncTavilyClient

from app.core.settings import settings


def get_tavily_client() -> AsyncTavilyClient:
    return AsyncTavilyClient(api_key=settings.tavily_api_key or None)


@function_tool(name_override="search")
async def search_web(
    query: str,
) -> dict:
    """Search the web for current information.

    Use this before scrape, crawl, or extract when the user has not provided URLs.
    """
    client = get_tavily_client()

    return await client.search(
        query,
        max_results=5,
    )


@function_tool(name_override="scrape")
async def scrape_url(
    url: str,
) -> dict:
    """Scrape a single web page and return cleaned page content.

    Use this when the user asks for the contents of one specific URL.
    """
    client = get_tavily_client()

    return await client.extract(
        url,
        format="markdown",
    )


@function_tool(name_override="extract")
async def extract_urls(
    urls: list[str],
) -> dict:
    """Extract cleaned content from one or more URLs.

    Use this when the user provides URLs and needs readable content from them.
    """
    client = get_tavily_client()

    return await client.extract(
        urls,
        format="markdown",
    )


@function_tool(name_override="crawl")
async def crawl_site(
    url: str,
    instructions: str,
) -> dict:
    """Crawl a website from a root URL using natural-language instructions.

    Use this when the user asks to discover or collect multiple pages from a site.
    """
    client = get_tavily_client()

    return await client.crawl(
        url,
        instructions=instructions,
        limit=20,
        format="markdown",
    )
