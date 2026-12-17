import json
from pathlib import Path
from app.agent import Agent
from app.search import DocumentSearch
from evals.run import check

def test_rule_agent_passes_eval_set():
    cases = json.loads((Path("evals") / "cases.json").read_text())
    agent = Agent(DocumentSearch("docs/acme"))
    failed = [c["id"] for c in cases if not c.get("hybrid_only") and not check(c, agent)[0]]
    assert not failed, failed
