"""Demo tools over made-up data. Each company gets its own copy of the orders."""
import copy
DEFAULT_ORDERS = {"A100": {"status": "delivered", "amount": 1499},
                  "A101": {"status": "shipped", "amount": 899}}
ORDERS = copy.deepcopy(DEFAULT_ORDERS)  # used by the single-company CLI and tests

def new_orders():
    return copy.deepcopy(DEFAULT_ORDERS)

def check_order(order_id, orders=None):
    return (ORDERS if orders is None else orders).get(order_id)

def refund_order(order_id, orders=None):
    orders = ORDERS if orders is None else orders
    orders[order_id]["status"] = "refunded"
    return orders[order_id]
