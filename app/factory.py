"""Single-company agent for the CLI and evals: LLM if ANTHROPIC_API_KEY is set, else rules."""
import os
from dotenv import load_dotenv
from app.agent import Agent
from app.search import DocumentSearch

def make_agent():
    load_dotenv()
    search = DocumentSearch("docs/acme")
    from app.llm_provider import make_model
    model = make_model()
    if not model:
        return Agent(search)
    from app.llm_agent import LLMAgent
    return LLMAgent(search, model)
