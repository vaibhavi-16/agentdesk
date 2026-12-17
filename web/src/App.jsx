import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import Alien from "./Alien.jsx";
import Stars from "./Stars.jsx";

const can = (role, needed) => ({ agent: 1, approver: 2, admin: 3 }[role] >= { agent: 1, approver: 2, admin: 3 }[needed]);

function Tilt({ children, className = "" }) {
  const ref = useRef();
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(1100px) rotateY(${x * 5}deg) rotateX(${-y * 4}deg)`;
  };
  const leave = () => (ref.current.style.transform = "perspective(1100px) rotateY(0) rotateX(0)");
  return <div ref={ref} className={"tilt " + className} onMouseMove={move} onMouseLeave={leave}>{children}</div>;
}

function Stage({ mood, bubble }) {
  return (
    <div className="stage">
      <Alien mood={mood} />
      {bubble && <div className={"bubble " + mood} key={bubble}>{bubble}</div>}
    </div>
  );
}

function Login({ onLogin }) {
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    try { onLogin(key, await api("/me", key)); } catch (x) { setErr(x.message); }
  }
  return (
    <>
    <Stage mood="idle" bubble="Wake me up with your API key 👽" />
    <Tilt><form className="card login" onSubmit={submit}>
      <h1>AgentDesk</h1>
      <p className="muted">Safe AI support agents. Sign in to chat.</p>
      <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="API key" type="password" autoFocus />
      <button>Sign in</button>
      {err && <p className="err">{err}</p>}
    </form></Tilt>
    </>
  );
}

function Chat({ apiKey, me, say, settle, setPending }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [session] = useState(() => crypto.randomUUID());
  const end = useRef();
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  const add = (m) => setMsgs((x) => [...x, m]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const q = text; setText(""); add({ who: "you", text: q }); setBusy(true);
    say("thinking", "Hmm, let me check…");
    try {
      const r = await api("/chat", apiKey, { message: q, session_id: session });
      add({ who: "agent", text: r.reply, source: r.source, approval: r.approval_id });
      if (r.approval_id) { setPending(true); say("approval", "A human needs to OK this!"); }
      else if (/can't help/i.test(r.reply)) say("alert", "Nice try! Blocked 🛑", 3200);
      else if (/passing this to a person/i.test(r.reply)) say("talking", "Handing you to a human", 2800);
      else say("talking", r.source ? "Found it in " + r.source : "Here you go!", 2800);
    } catch (x) { add({ who: "error", text: x.message }); say("alert", "Something broke", 2500); }
    setBusy(false);
  }
  async function decide(i, approved) {
    try {
      const r = await api(`/approvals/${msgs[i].approval}`, apiKey, { approved });
      setMsgs((x) => x.map((m, j) => (j === i ? { ...m, approval: null } : m)).concat({ who: "agent", text: r.reply }));
      setPending(false); say("talking", approved ? "Done! Refund sent 🚀" : "Refund rejected", 2800);
    } catch (x) { add({ who: "error", text: x.message }); }
  }
  return (
    <Tilt className="chatwrap"><div className="card chat">
      <div className="log">
        {msgs.length === 0 && <p className="muted">Try “How long does express shipping take?” or “I want a refund for A100”.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={"msg " + m.who}>
            <div>{m.text}</div>
            {m.source && <small>Source: {m.source}</small>}
            {m.approval && (can(me.role, "approver")
              ? <div className="actions"><button onClick={() => decide(i, true)}>Approve</button><button className="ghost" onClick={() => decide(i, false)}>Reject</button></div>
              : <small>Waiting for an approver.</small>)}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="row">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question…" />
        <button disabled={busy}>{busy ? "…" : "Send"}</button>
      </form>
    </div></Tilt>
  );
}

function Documents({ apiKey, me }) {
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState("");
  const load = () => api("/documents", apiKey).then(setFiles).catch((x) => setNote(x.message));
  useEffect(() => { load(); }, []);
  async function pick(e) {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const r = await api("/documents", apiKey, { filename: f.name, content: await f.text() });
      setNote("Uploaded " + r.filename + ". It is searchable now."); load();
    } catch (x) { setNote(x.message); }
    e.target.value = "";
  }
  return (
    <div className="card">
      <h3>{me.tenant} documents</h3>
      <ul>{files.map((f) => <li key={f}>{f}</li>)}</ul>
      {can(me.role, "admin") ? <input type="file" accept=".md,.txt" onChange={pick} /> : <p className="muted">Only admins can upload.</p>}
      {note && <p>{note}</p>}
    </div>
  );
}

function Metrics({ apiKey }) {
  const [m, setM] = useState(null);
  const [t, setT] = useState([]);
  const [err, setErr] = useState("");
  const load = () => Promise.all([api("/metrics", apiKey), api("/traces", apiKey)])
    .then(([a, b]) => { setM(a); setT(b); setErr(""); }).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);
  if (err) return <p className="err">{err}</p>;
  if (!m) return <p>Loading…</p>;
  const stat = (k, v) => <div className="stat"><b>{v}</b><span>{k}</span></div>;
  return (
    <div className="card">
      <div className="stats">
        {stat("conversations", m.conversations)}
        {stat("p50 latency", m.latency_ms_p50 + " ms")}
        {stat("p95 latency", m.latency_ms_p95 + " ms")}
        {stat("total cost", "$" + m.cost_usd)}
        {stat("avg / chat", "$" + m.avg_cost_usd)}
        {stat("blocked", m.blocked)}
      </div>
      <button className="ghost" onClick={load}>Refresh</button>
      <table><thead><tr><th>Question</th><th>Outcome</th><th>ms</th><th>Tokens</th><th>Tools</th></tr></thead>
        <tbody>{t.map((r) => (
          <tr key={r.id}><td>{r.question}</td><td>{r.flagged ? "blocked: " + r.flagged : r.outcome}</td>
            <td>{Math.round(r.latency_ms)}</td><td>{r.input_tokens + r.output_tokens}</td><td>{JSON.parse(r.tools || "[]").join(", ")}</td></tr>))}
        </tbody></table>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState("chat");
  const [mood, setMood] = useState("idle");
  const [bubble, setBubble] = useState("Hi! Ask me anything.");
  const pending = useRef(false), timer = useRef();
  const settle = () => { setMood(pending.current ? "approval" : "idle"); setBubble(pending.current ? "Waiting for a human…" : ""); };
  const say = (m, text, ms = 0) => { clearTimeout(timer.current); setMood(m); setBubble(text); if (ms) timer.current = setTimeout(settle, ms); };
  const setPending = (v) => { pending.current = v; };
  if (!auth) return <><Stars /><div className="app"><Login onLogin={(key, me) => { setAuth({ key, me }); }} /></div></>;
  return (
    <><Stars />
    <div className="app">
      <header>
        <h1>AgentDesk</h1>
        <nav>
          <button className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>Chat</button>
          <button className={tab === "docs" ? "on" : ""} onClick={() => setTab("docs")}>Documents</button>
          {can(auth.me.role, "admin") && <button className={tab === "metrics" ? "on" : ""} onClick={() => setTab("metrics")}>Metrics</button>}
        </nav>
        <span className="who">{auth.me.tenant} · {auth.me.role} <button className="ghost" onClick={() => setAuth(null)}>Sign out</button></span>
      </header>
      <Stage mood={mood} bubble={bubble} />
      {tab === "chat" ? <Chat apiKey={auth.key} me={auth.me} say={say} settle={settle} setPending={setPending} /> : tab === "docs" ? <Documents apiKey={auth.key} me={auth.me} /> : <Metrics apiKey={auth.key} />}
    </div></>
  );
}
