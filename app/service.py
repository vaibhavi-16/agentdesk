"""Ties it together: guardrails -> that company's agent -> trace. One agent per company."""
import re
import time
from pathlib import Path
from app import tools
from app.agent import Agent
from app.guardrails import check_input
from app.search import DocumentSearch
from app.tracing import Store

class Service:
    def __init__(self, store, model=None, docs_root="docs"):
        self.store, self.model, self.docs_root, self.agents = store, model, docs_root, {}
        self.sessions = {}  # (company, session_id) -> last few turns; LLM agent only

    def agent_for(self, tenant):
        if tenant not in self.agents:
            folder = Path(self.docs_root) / tenant
            if not folder.is_dir():
                raise KeyError(tenant)
            search, orders = DocumentSearch(str(folder)), tools.new_orders()
            if self.model:
                from app.llm_agent import LLMAgent
                self.agents[tenant] = LLMAgent(search, self.model, orders)
            else:
                self.agents[tenant] = Agent(search, orders)
            self.agents[tenant].pending = self.store.pending(tenant)
        return self.agents[tenant]

    def add_document(self, tenant, filename, content):
        name = re.sub(r"[^A-Za-z0-9._-]", "_", Path(filename).name)
        if Path(name).suffix not in (".md", ".txt") or name.startswith("."):
            raise ValueError("only .md and .txt files are accepted")
        if not content.strip() or len(content) > 200_000:
            raise ValueError("file is empty or larger than 200 KB")
        folder = Path(self.docs_root) / tenant
        if not folder.is_dir():
            raise KeyError(tenant)
        (folder / name).write_text(content)
        agent = self.agent_for(tenant)
        agent.search = DocumentSearch(str(folder))  # re-index so the new file is searchable now
        self.store.log(tenant, "admin", "document_uploaded", name)
        return name

    def documents(self, tenant):
        folder = Path(self.docs_root) / tenant
        return sorted(f.name for f in folder.iterdir() if f.suffix in (".md", ".txt"))

    def chat(self, tenant, message, session_id=None):
        start = time.perf_counter()
        ok, reason = check_input(message)
        if not ok:
            result, usage, used, outcome = {"reply": "I can't help with that request."}, {}, [], "blocked"
        else:
            agent = self.agent_for(tenant)
            key = (tenant, session_id)
            if session_id and self.model:
                result = agent.handle(message, self.sessions.get(key, []))
                self.sessions[key] = (self.sessions.get(key, []) + [("user", message), ("ai", result["reply"])])[-12:]
            else:
                result = agent.handle(message)
            usage, used = agent.usage, agent.tool_calls
            outcome = ("approval_pending" if "approval_id" in result else
                       "handoff" if "passing this to a person" in result["reply"].lower() else "answered")
        ms = (time.perf_counter() - start) * 1000
        self.store.trace(tenant, message, result["reply"], outcome, ms, usage, used, None if ok else reason)
        return result

    def decide(self, tenant, actor, approval_id, approved):
        result = self.agent_for(tenant).decide(approval_id, approved)
        self.store.log(tenant, actor, "approved" if approved else "rejected", f"{approval_id}: {result['reply']}")
        return result
