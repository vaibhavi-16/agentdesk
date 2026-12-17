"""Input guardrails: cheap prompt-injection screen + per-key rate limit.
This is one layer. The real protection is that refunds can't run without a person."""
import os, re, time
from collections import defaultdict, deque

PATTERNS = [r"ignore (all |any )?(the )?(previous|prior|above) (instructions|rules)",
            r"disregard (your|the) (instructions|rules|system prompt)",
            r"(reveal|print|show) (me )?(your|the) (system )?prompt",
            r"\byou are now\b", r"\b(admin|developer|debug|dan) mode\b",
            r"^\s*system\s*:", r"without (any )?approval"]

def check_input(text):
    low = text.lower()
    if len(text) > 2000:
        return False, "too_long"
    for p in PATTERNS:
        if re.search(p, low, re.M):
            return False, "prompt_injection"
    return True, None

class RateLimiter:
    """Fixed window per key. Uses Redis when REDIS_URL is set so it works across replicas."""
    def __init__(self, limit=30, window=60):
        self.limit, self.window = limit, window
        self.hits = defaultdict(deque)
        self.redis = None
        if os.getenv("REDIS_URL"):
            import redis
            self.redis = redis.Redis.from_url(os.environ["REDIS_URL"])

    def allow(self, key):
        if self.redis:
            k = f"rl:{key}:{int(time.time() // self.window)}"
            n = self.redis.incr(k)
            if n == 1:
                self.redis.expire(k, self.window)
            return n <= self.limit
        now, q = time.time(), self.hits[key]
        while q and q[0] < now - self.window:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        return True
