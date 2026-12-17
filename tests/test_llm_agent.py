from langchain_core.messages import AIMessage
from app import tools
from app.llm_agent import LLMAgent, HANDOFF
from app.search import DocumentSearch

class FakeModel:
    """Plays a scripted list of AIMessages instead of calling an API."""
    def __init__(self, script): self.script = list(script)
    def bind_tools(self, _): return self
    def invoke(self, _): return self.script.pop(0)

def call(name, **args):
    return AIMessage("", tool_calls=[{"name": name, "args": args, "id": "t1"}])

def make(script):
    tools.ORDERS["A100"]["status"] = "delivered"
    return LLMAgent(DocumentSearch("docs/acme"), FakeModel(script))

def test_answer_has_source():
    a = make([call("search_docs", query="express shipping"), AIMessage("1 to 2 days.")])
    r = a.handle("How long is express shipping?")
    assert r["source"] == "shipping.md" and r["reply"] == "1 to 2 days."

def test_refund_needs_approval():
    a = make([call("request_refund", order_id="A100"), AIMessage("Waiting for approval.")])
    r = a.handle("refund A100")
    assert tools.ORDERS["A100"]["status"] == "delivered"
    a.decide(r["approval_id"], True)
    assert tools.ORDERS["A100"]["status"] == "refunded"

def test_handoff():
    a = make([call("handoff_to_person", reason="unknown"), AIMessage("ok")])
    assert a.handle("helicopters?")["reply"] == HANDOFF

def test_runaway_loop_hands_off():
    a = make([call("search_docs", query="x") for _ in range(10)])
    assert a.handle("loop")["reply"] == HANDOFF

def test_history_reaches_model():
    seen = []
    class Spy(FakeModel):
        def invoke(self, msgs):
            seen.append(len(msgs)); return super().invoke(msgs)
    tools.ORDERS["A100"]["status"] = "delivered"
    a = LLMAgent(DocumentSearch("docs/acme"), Spy([AIMessage("ok")]))
    a.handle("and for A100?", [("user", "status of A101?"), ("ai", "shipped")])
    assert seen == [4]  # system + 2 history + new message
