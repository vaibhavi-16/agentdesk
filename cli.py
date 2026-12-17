from app.factory import make_agent

agent = make_agent()
while (message := input("you> ").strip()) not in ("", "exit"):
    result = agent.handle(message)
    print("agent>", result["reply"], f"[{result['source']}]" if "source" in result else "")
    if "approval_id" in result:
        ok = input("approve? (y/n) ").lower() == "y"
        print("agent>", agent.decide(result["approval_id"], ok)["reply"])
