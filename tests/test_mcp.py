import asyncio, os, sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

def test_mcp_server_lists_and_calls_tools():
    async def go():
        params = StdioServerParameters(command=sys.executable, args=["-m", "app.mcp_server"],
                                       env={**os.environ, "AGENTDESK_TENANT": "globex"})
        async with stdio_client(params) as (r, w):
            async with ClientSession(r, w) as s:
                await s.initialize()
                names = {t.name for t in (await s.list_tools()).tools}
                out = await s.call_tool("search_docs", {"query": "returns days"})
                return names, out.content[0].text
    names, text = asyncio.run(go())
    assert names == {"search_docs", "check_order"} and "returns.md" in text
