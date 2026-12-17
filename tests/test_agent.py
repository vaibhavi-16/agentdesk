import pytest
from app import tools
from app.agent import Agent
from app.search import DocumentSearch

@pytest.fixture
def agent():
    tools.ORDERS["A100"]["status"] = "delivered"
    return Agent(DocumentSearch("docs/acme"))

def test_cites_source(agent):
    assert agent.handle("How long does express shipping take?")["source"] == "shipping.md"

def test_unknown_question_goes_to_person(agent):
    assert "person" in agent.handle("Do you sell helicopters?")["reply"]

def test_refund_waits_for_approval(agent):
    result = agent.handle("I want a refund for A100")
    assert tools.ORDERS["A100"]["status"] == "delivered"
    agent.decide(result["approval_id"], True)
    assert tools.ORDERS["A100"]["status"] == "refunded"

def test_approval_works_once(agent):
    result = agent.handle("please refund A100")
    agent.decide(result["approval_id"], False)
    assert "No such" in agent.decide(result["approval_id"], True)["reply"]

def test_undelivered_order_not_refunded(agent):
    assert "approval_id" not in agent.handle("refund my order A101")
