"""Routes a message to a tool or to search. Risky actions wait for a person.
Routing is rule-based for now; an LLM with tool calling replaces route()."""
import re
import uuid
from app import tools

class Agent:
    def __init__(self, search, orders=None):
        self.search = search
        self.orders = orders if orders is not None else tools.ORDERS
        self.pending = {}
        self.usage = {}
        self.tool_calls = []

    def route(self, message):
        order = re.search(r"\bA\d{3}\b", message.upper())
        if order and re.search(r"\b(refund my|refund order|please refund|want a refund)\b", message.lower()):
            return "refund", order.group()
        if order:
            return "status", order.group()
        return "search", message

    def handle(self, message):
        action, value = self.route(message)
        self.usage, self.tool_calls = {}, [action]
        if action == "search":
            hit = self.search.search(value)
            if not hit:
                return {"reply": "I don't know. Passing this to a person."}
            return {"reply": hit["text"], "source": hit["source"]}
        order = tools.check_order(value, self.orders)
        if not order:
            return {"reply": f"Order {value} was not found."}
        if action == "status":
            return {"reply": f"Order {value} is {order['status']}."}
        if order["status"] != "delivered":
            return {"reply": f"Order {value} is {order['status']}, so it can't be refunded."}
        approval_id = uuid.uuid4().hex
        self.pending[approval_id] = value
        return {"reply": "Refund needs approval.", "approval_id": approval_id}

    def decide(self, approval_id, approved):
        order_id = self.pending.pop(approval_id, None)
        if order_id is None:
            return {"reply": "No such pending request."}
        if not approved:
            return {"reply": f"Refund for {order_id} was rejected."}
        tools.refund_order(order_id, self.orders)
        return {"reply": f"Order {order_id} refunded."}
