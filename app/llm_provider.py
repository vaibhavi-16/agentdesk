"""Pick the chat model from env. Every provider here has a free option, so the project can run with an
LLM at $0.  First match wins:  GROQ_API_KEY -> GOOGLE_API_KEY -> AGENTDESK_OLLAMA_MODEL -> ANTHROPIC_API_KEY.
No key at all -> None, and the rule-based agent is used."""
import os

DEFAULTS = {"groq": "llama-3.3-70b-versatile", "gemini": "gemini-2.0-flash", "ollama": "llama3.2:3b", "anthropic": "claude-haiku-5-5"}

def provider():
    if os.getenv("GROQ_API_KEY"): return "groq"
    if os.getenv("GOOGLE_API_KEY"): return "gemini"
    if os.getenv("AGENTDESK_OLLAMA_MODEL"): return "ollama"
    if os.getenv("ANTHROPIC_API_KEY"): return "anthropic"
    return None

def model_name():
    p = provider()
    return (os.getenv("AGENTDESK_OLLAMA_MODEL") if p == "ollama" else os.getenv("AGENTDESK_MODEL")) or DEFAULTS.get(p)

def make_model():
    p, name = provider(), model_name()
    if p == "groq":
        from langchain_groq import ChatGroq
        return ChatGroq(model=name, temperature=0, max_retries=3, timeout=30)
    if p == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(model=name, temperature=0, max_retries=3, timeout=30)
    if p == "ollama":
        from langchain_ollama import ChatOllama
        return ChatOllama(model=name, temperature=0)
    if p == "anthropic":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(model=name, max_retries=3, timeout=30, temperature=0)
    return None
