"""API keys -> (company, role). Keys are stored as sha256 hashes. Roles:
agent = chat only; approver = chat + approve/reject refunds; admin = also metrics."""
import hashlib, json, os
from pathlib import Path

ROLES = {"agent": 1, "approver": 2, "admin": 3}

def hash_key(key):
    return hashlib.sha256(key.encode()).hexdigest()

def load_keys():
    path = Path(os.getenv("AGENTDESK_TENANTS_FILE", "tenants.json"))
    return json.loads(path.read_text()) if path.exists() else {}

def lookup(key, keys):
    entry = keys.get(hash_key(key or ""))
    return dict(entry, key_id=hash_key(key)[:8]) if entry else None

def allowed(role, needed):
    return ROLES[role] >= ROLES[needed]
