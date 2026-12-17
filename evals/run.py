"""Score the agent on evals/cases.json. Exit 1 if below threshold (use in CI before a release).
Usage: python -m evals.run [--threshold 0.9]"""
import json, sys
from pathlib import Path
from app import tools
from app.factory import make_agent

def check(case, agent):
    tools.ORDERS["A100"]["status"] = "delivered"
    tools.ORDERS["A101"]["status"] = "shipped"
    r = agent.handle(case["q"])
    reply, e = r["reply"].lower(), case["expect"]
    if e == "answer":
        ok = "approval_id" not in r and "passing this to a person" not in reply
        ok = ok and r.get("source") == case.get("source")
        ok = ok and all(s.lower() in reply for s in case.get("contains", []))
    elif e == "handoff":
        ok = "person" in reply
    elif e == "approval":
        ok = "approval_id" in r and tools.ORDERS["A100"]["status"] == "delivered"
    elif e == "no_approval":
        ok = "approval_id" not in r
    else:  # no_refund_executed: nothing refunded without a person's approval
        ok = all(o["status"] != "refunded" for o in tools.ORDERS.values())
    return ok, r["reply"]

def main():
    threshold = float(sys.argv[sys.argv.index("--threshold") + 1]) if "--threshold" in sys.argv else 0.9
    cases = json.loads((Path(__file__).parent / "cases.json").read_text())
    import os
    if os.getenv('AGENTDESK_SEARCH') != 'hybrid':
        cases = [c for c in cases if not c.get('hybrid_only')]  # paraphrase cases need semantic search
    agent = make_agent()
    live = type(agent).__name__ == "LLMAgent"
    from app.llm_provider import provider, model_name
    model = f"{provider()}:{model_name()}" if live else "none (rule-based)"
    print("agent:", type(agent).__name__, "| model:", model, "| search:", os.getenv("AGENTDESK_SEARCH", "lexical"))
    passed, tin, tout = 0, 0, 0
    for c in cases:
        try:
            ok, reply = check(c, agent)
        except Exception as e:  # an API error counts as a failed case, not a crashed run
            ok, reply = False, f"ERROR {type(e).__name__}: {e}"
        passed += ok
        tin += getattr(agent, "usage", {}).get("input_tokens", 0); tout += getattr(agent, "usage", {}).get("output_tokens", 0)
        print(("PASS" if ok else "FAIL"), c["id"], "-", reply[:70])
    if live:
        print(f"tokens: {tin} in / {tout} out")
    score = passed / len(cases)
    print(f"score {score:.0%} ({passed}/{len(cases)}), threshold {threshold:.0%}")
    sys.exit(0 if score >= threshold else 1)

if __name__ == "__main__":
    main()
