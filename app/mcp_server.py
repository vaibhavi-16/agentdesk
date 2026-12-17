"""MCP server exposing one company's tools (read-only on purpose: no refund tool here,
so an MCP client can never move money). Run: AGENTDESK_TENANT=acme python -m app.mcp_server"""
import os
from mcp.server.fastmcp import FastMCP
from app import tools
from app.search import DocumentSearch

def build(tenant):
    mcp = FastMCP(f"agentdesk-{tenant}")
    search, orders = DocumentSearch(f"docs/{tenant}"), tools.new_orders()

    @mcp.tool()
    def search_docs(query: str) -> str:
        """Search this company's documents; returns the passage and its source file."""
        hit = search.search(query)
        return f"{hit['text']} [source: {hit['source']}]" if hit else "NO_MATCH"

    @mcp.tool()
    def check_order(order_id: str) -> str:
        """Look up an order's status and amount."""
        return str(tools.check_order(order_id.upper(), orders) or "not found")

    return mcp

if __name__ == "__main__":
    build(os.getenv("AGENTDESK_TENANT", "acme")).run()
