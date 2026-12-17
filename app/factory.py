"""Single-company agent for the CLI and evals: LLM if ANTHROPIC_API_KEY is set, else rules."""
import os
from dotenv import load_dotenv
from app.agent import Agent
from app.search import DocumentSearch

def make_agent():
    load_dotenv()
    search = DocumentSearch("docs/acme")
    if not os.getenv("ANTHROPIC_API_KEY"):
        return Agent(search)
    from langchain_anthropic import ChatAnthropic
    from app.llm_agent import LLMAgent
    model = ChatAnthropic(model=os.getenv("AGENTDESK_MODEL", "claude-haiku-5-5"),
                          max_retries=3, timeout=30, temperature=0)
    return LLMAgent(search, model)
