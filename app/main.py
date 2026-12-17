"""HTTP API. Every call needs an X-API-Key; the key decides the company and role."""
import os
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from app import tenancy
from app.guardrails import RateLimiter
from app.service import Service
from app.tracing import Store

load_dotenv()

def build_model():
    if not os.getenv("ANTHROPIC_API_KEY"):
        return None
    from langchain_anthropic import ChatAnthropic
    return ChatAnthropic(model=os.getenv("AGENTDESK_MODEL", "claude-haiku-5-5"), max_retries=3, timeout=30, temperature=0)

app = FastAPI(title="AgentDesk")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["*"], allow_headers=["*"])
service = Service(Store(), build_model())
keys = tenancy.load_keys()
limiter = RateLimiter()

class Chat(BaseModel):
    message: str
    session_id: str | None = Field(default=None, max_length=64)

class Decision(BaseModel):
    approved: bool

def principal(needed):
    def dep(x_api_key: str = Header(default="")):
        who = tenancy.lookup(x_api_key, keys)
        if not who:
            raise HTTPException(401, "invalid API key")
        if not tenancy.allowed(who["role"], needed):
            raise HTTPException(403, f"needs role {needed}")
        if not limiter.allow(who["key_id"]):
            raise HTTPException(429, "rate limit exceeded")
        return who
    return dep

@app.get("/health")
def health():
    return {"status": "ok", "mode": "llm" if service.model else "rules",
            "search": os.getenv("AGENTDESK_SEARCH", "lexical")}

@app.get("/me")
def me(who=Depends(principal("agent"))):
    return {"tenant": who["tenant"], "role": who["role"]}

@app.post("/chat")
def chat(body: Chat, who=Depends(principal("agent"))):
    return service.chat(who["tenant"], body.message, body.session_id)

@app.post("/approvals/{approval_id}")
def decide(approval_id: str, body: Decision, who=Depends(principal("approver"))):
    return service.decide(who["tenant"], f"{who['role']}:{who['key_id']}", approval_id, body.approved)

@app.get("/metrics")
def metrics(who=Depends(principal("admin"))):
    return service.store.metrics(who["tenant"])

@app.get("/traces")
def traces(who=Depends(principal("admin"))):
    return service.store.recent(who["tenant"])

class Document(BaseModel):
    filename: str
    content: str

@app.get("/documents")
def documents(who=Depends(principal("agent"))):
    return service.documents(who["tenant"])

@app.post("/documents")
def upload(body: Document, who=Depends(principal("admin"))):
    try:
        return {"filename": service.add_document(who["tenant"], body.filename, body.content)}
    except ValueError as e:
        raise HTTPException(400, str(e))
