"""Stores one trace per conversation turn plus an audit log. SQLite by default;
set DATABASE_URL=postgresql+psycopg://... for PostgreSQL."""
import json, os, time
import sqlalchemy as sa

meta = sa.MetaData()
traces = sa.Table("traces", meta,
    sa.Column("id", sa.Integer, primary_key=True), sa.Column("ts", sa.Float, index=True),
    sa.Column("tenant", sa.String(64), index=True), sa.Column("question", sa.Text),
    sa.Column("reply", sa.Text), sa.Column("outcome", sa.String(32)),
    sa.Column("latency_ms", sa.Float), sa.Column("input_tokens", sa.Integer),
    sa.Column("output_tokens", sa.Integer), sa.Column("cost_usd", sa.Float),
    sa.Column("tools", sa.Text), sa.Column("flagged", sa.String(32)))
audit = sa.Table("audit_log", meta,
    sa.Column("id", sa.Integer, primary_key=True), sa.Column("ts", sa.Float),
    sa.Column("tenant", sa.String(64), index=True), sa.Column("actor", sa.String(32)),
    sa.Column("event", sa.String(64)), sa.Column("detail", sa.Text))

approvals = sa.Table("approvals", meta,
    sa.Column("id", sa.String(40), primary_key=True), sa.Column("tenant", sa.String(64), index=True),
    sa.Column("order_id", sa.String(32)))

def cost_usd(inp, out):
    # Placeholder prices per million tokens: set to your model's real rates.
    return (inp * float(os.getenv("PRICE_IN_PER_M", "1.0")) + out * float(os.getenv("PRICE_OUT_PER_M", "5.0"))) / 1e6

class Store:
    def __init__(self, url=None):
        self.engine = sa.create_engine(url or os.getenv("DATABASE_URL", "sqlite:///agentdesk.db"))
        meta.create_all(self.engine)

    def trace(self, tenant, question, reply, outcome, latency_ms, usage, tools, flagged=None):
        i, o = usage.get("input_tokens", 0), usage.get("output_tokens", 0)
        with self.engine.begin() as c:
            c.execute(traces.insert().values(ts=time.time(), tenant=tenant, question=question,
                reply=reply, outcome=outcome, latency_ms=latency_ms, input_tokens=i,
                output_tokens=o, cost_usd=cost_usd(i, o), tools=json.dumps(tools), flagged=flagged))

    def pending(self, tenant):
        return DBPending(self, tenant)

    def log(self, tenant, actor, event, detail=""):
        with self.engine.begin() as c:
            c.execute(audit.insert().values(ts=time.time(), tenant=tenant, actor=actor, event=event, detail=detail))

    def metrics(self, tenant):
        with self.engine.connect() as c:
            rows = c.execute(sa.select(traces).where(traces.c.tenant == tenant)).mappings().all()
        lat = sorted(r["latency_ms"] for r in rows)
        pct = lambda p: lat[min(len(lat) - 1, int(len(lat) * p))] if lat else 0
        outcomes = {}
        for r in rows:
            outcomes[r["outcome"]] = outcomes.get(r["outcome"], 0) + 1
        n = len(rows)
        return {"conversations": n, "latency_ms_p50": round(pct(.5), 1), "latency_ms_p95": round(pct(.95), 1),
                "input_tokens": sum(r["input_tokens"] for r in rows), "output_tokens": sum(r["output_tokens"] for r in rows),
                "cost_usd": round(sum(r["cost_usd"] for r in rows), 6),
                "avg_cost_usd": round(sum(r["cost_usd"] for r in rows) / n, 6) if n else 0,
                "outcomes": outcomes, "blocked": sum(1 for r in rows if r["flagged"])}

    def recent(self, tenant, limit=20):
        with self.engine.connect() as c:
            rows = c.execute(sa.select(traces).where(traces.c.tenant == tenant)
                             .order_by(traces.c.id.desc()).limit(limit)).mappings().all()
        return [dict(r) for r in rows]

class DBPending:
    """dict-like pending approvals stored in the database, scoped to one company."""
    def __init__(self, store, tenant):
        self.store, self.tenant = store, tenant

    def __setitem__(self, approval_id, order_id):
        with self.store.engine.begin() as c:
            c.execute(approvals.insert().values(id=approval_id, tenant=self.tenant, order_id=order_id))

    def pop(self, approval_id, default=None):
        with self.store.engine.begin() as c:
            row = c.execute(sa.select(approvals).where(approvals.c.id == approval_id,
                            approvals.c.tenant == self.tenant)).first()
            if not row:
                return default
            c.execute(approvals.delete().where(approvals.c.id == approval_id))
            return row.order_id
