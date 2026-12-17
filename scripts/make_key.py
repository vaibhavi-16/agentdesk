"""Create an API key for a company+role. Prints the key (give it to the user, never commit it)
and the sha256 entry to paste into tenants.json.   usage: python scripts/make_key.py acme admin"""
import hashlib, json, secrets, sys
tenant, role = sys.argv[1], sys.argv[2]
assert role in ("agent", "approver", "admin"), "role must be agent, approver or admin"
key = f"ad_{tenant}_{role}_{secrets.token_urlsafe(24)}"
print("KEY (hand to the user):", key)
print("tenants.json entry:", json.dumps({hashlib.sha256(key.encode()).hexdigest(): {"tenant": tenant, "role": role}}))
