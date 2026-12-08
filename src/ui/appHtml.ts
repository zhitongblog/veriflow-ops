export const APP_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>VeriFlow Ops — Autonomous Multi-Agent Change &amp; Release Governance</title>
<style>
  :root {
    --bg: #080d11;
    --panel: #0f171e;
    --panel2: #142029;
    --border: #223544;
    --text: #e8f1f5;
    --muted: #8ea6b5;
    --emerald: #2ee59d;
    --emerald-bg: rgba(46,229,157,0.12);
    --amber: #ffb838;
    --amber-bg: rgba(255,184,56,0.12);
    --crimson: #ff5c6c;
    --crimson-bg: rgba(255,92,108,0.12);
    --sky: #4cc2ff;
    --sky-bg: rgba(76,194,255,0.12);
    --mono: ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace;
    --sans: "Segoe UI", system-ui, -apple-system, sans-serif;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--text); font-family: var(--sans);
    background-image: radial-gradient(rgba(46,229,157,0.06) 1px, transparent 1px);
    background-size: 28px 28px;
  }
  header {
    border-bottom: 1px solid var(--border); background: rgba(8,13,17,0.92);
    backdrop-filter: blur(8px); position: sticky; top: 0; z-index: 20;
    padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo {
    width: 36px; height: 36px; border-radius: 9px; border: 1.5px solid var(--emerald);
    background: var(--emerald-bg); display: grid; place-items: center; font-weight: 800; color: var(--emerald); font-size: 14px;
  }
  .brand h1 { margin: 0; font-size: 17px; letter-spacing: -0.01em; }
  .brand p { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  .badge {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
    font-size: 12px; font-weight: 600; border: 1px solid var(--border); background: var(--panel2); color: var(--muted);
  }
  .badge.live { border-color: rgba(46,229,157,0.5); color: var(--emerald); background: var(--emerald-bg); }
  .wrap { max-width: 1440px; margin: 0 auto; padding: 20px 24px 48px; }
  .dag-strip {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px;
  }
  @media (max-width: 960px) { .dag-strip { grid-template-columns: repeat(2, 1fr); } }
  .dag-node {
    background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px;
    transition: border-color .2s, background .2s;
  }
  .dag-node.running { border-color: var(--sky); background: rgba(76,194,255,0.08); }
  .dag-node.done { border-color: rgba(46,229,157,0.65); }
  .dag-node .phase { font-size: 11px; font-weight: 700; color: var(--sky); text-transform: uppercase; letter-spacing: .05em; }
  .dag-node .name { font-size: 14px; font-weight: 700; margin: 4px 0 4px; }
  .dag-node .state { font-size: 12px; color: var(--muted); font-family: var(--mono); }
  .grid { display: grid; grid-template-columns: 440px 1fr; gap: 18px; align-items: start; }
  @media (max-width: 1080px) { .grid { grid-template-columns: 1fr; } }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 16px;
  }
  .card h2 { margin: 0 0 12px; font-size: 14px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); display: flex; justify-content: space-between; align-items: center; }
  .presets { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
  .preset-btn {
    text-align: left; background: var(--panel2); border: 1px solid var(--border); color: var(--text);
    padding: 9px 10px; border-radius: 10px; cursor: pointer; font-size: 12px; transition: border-color .15s;
  }
  .preset-btn:hover, .preset-btn.active { border-color: var(--emerald); }
  .preset-btn .pt { font-weight: 700; display: block; margin-bottom: 3px; }
  .preset-btn .pm { color: var(--muted); font-size: 11px; }
  label { display: block; font-size: 12px; color: var(--muted); margin: 10px 0 4px; }
  input, select, textarea {
    width: 100%; background: #0a1117; border: 1px solid var(--border); color: var(--text);
    border-radius: 8px; padding: 8px 10px; font-size: 13px; font-family: var(--sans);
  }
  textarea { font-family: var(--mono); font-size: 12px; min-height: 190px; resize: vertical; line-height: 1.45; }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .btn {
    background: var(--emerald); color: #05140e; border: 0; border-radius: 9px; padding: 10px 14px;
    font-weight: 700; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn.secondary { background: var(--panel2); color: var(--text); border: 1px solid var(--border); }
  .btn.danger { background: var(--crimson); color: #fff; }
  .btn.warn { background: var(--amber); color: #161002; }
  .actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
  .verdict-banner {
    border-radius: 12px; padding: 14px 16px; border: 1px solid var(--border); background: var(--panel2);
    display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin-bottom: 14px;
  }
  .verdict-banner.BLOCK { border-color: var(--crimson); background: var(--crimson-bg); }
  .verdict-banner.CHANGES_REQUESTED { border-color: var(--amber); background: var(--amber-bg); }
  .verdict-banner.APPROVE { border-color: var(--emerald); background: var(--emerald-bg); }
  .v-pill {
    font-weight: 800; font-size: 13px; padding: 4px 10px; border-radius: 6px; letter-spacing: .04em;
    display: inline-block; margin-bottom: 6px;
  }
  .BLOCK .v-pill { background: var(--crimson); color: #fff; }
  .CHANGES_REQUESTED .v-pill { background: var(--amber); color: #140f02; }
  .APPROVE .v-pill { background: var(--emerald); color: #04150d; }
  .kpis { display: flex; gap: 14px; flex-wrap: wrap; font-family: var(--mono); font-size: 12px; }
  .kpi { background: rgba(0,0,0,0.28); padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08); }
  .tabs { display: flex; gap: 6px; border-bottom: 1px solid var(--border); padding-bottom: 10px; margin-bottom: 12px; flex-wrap: wrap; }
  .tab {
    background: transparent; color: var(--muted); border: 1px solid transparent; padding: 6px 11px;
    border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 600;
  }
  .tab.active { color: var(--text); background: var(--panel2); border-color: var(--border); }
  .finding {
    border: 1px solid var(--border); border-radius: 10px; padding: 11px 12px; margin-bottom: 9px; background: #0b1218;
  }
  .finding.critical { border-left: 4px solid var(--crimson); }
  .finding.high { border-left: 4px solid var(--amber); }
  .finding.medium { border-left: 4px solid var(--sky); }
  .finding .top { display: flex; justify-content: space-between; gap: 8px; align-items: center; margin-bottom: 5px; }
  .finding .code { font-family: var(--mono); font-size: 12px; background: #060a0d; padding: 6px 8px; border-radius: 6px; color: #c7dbe6; overflow-x: auto; margin: 6px 0; }
  .trace-box {
    background: #060a0d; border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px;
    font-family: var(--mono); font-size: 12px; max-height: 280px; overflow-y: auto; line-height: 1.55;
  }
  .trace-line { border-bottom: 1px dashed rgba(255,255,255,0.05); padding: 3px 0; }
  .t-agent { color: var(--sky); font-weight: 700; }
  .t-type { color: var(--emerald); }
  .gate-box {
    margin-top: 14px; border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; background: #0b1218;
  }
  details summary { cursor: pointer; font-size: 12px; color: var(--muted); margin-top: 10px; }
  .muted { color: var(--muted); font-size: 12px; }
</style>
</head>
<body>
<header>
  <div class="brand">
    <div class="logo">VF</div>
    <div>
      <h1>VeriFlow Ops</h1>
      <p>Autonomous Multi-Agent Change &amp; Release Governance SaaS &bull; Cloudflare Workers Edge</p>
    </div>
  </div>
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
    <span class="badge live">&#9679; 4-Agent DAG Live</span>
    <span class="badge">SSE Streaming + SHA-256 Attestation</span>
    <a class="badge" href="/api/health" target="_blank" style="text-decoration:none">/api/health</a>
  </div>
</header>

<div class="wrap">
  <div class="dag-strip">
    <div class="dag-node" id="node-scout">
      <div class="phase">Stage 1 &bull; Tool Scout</div>
      <div class="name">Diff &amp; AST Scout Agent</div>
      <div class="state" id="st-scout">idle &bull; 3 static tools</div>
    </div>
    <div class="dag-node" id="node-compliance">
      <div class="phase">Stage 2A &bull; Parallel Fan-Out</div>
      <div class="name">Compliance &amp; Threat Auditor</div>
      <div class="state" id="st-compliance">idle &bull; SOC2 / OWASP / PII</div>
    </div>
    <div class="dag-node" id="node-remediation">
      <div class="phase">Stage 2B &bull; Parallel Fan-Out</div>
      <div class="name">Remediation Synthesizer</div>
      <div class="state" id="st-remediation">idle &bull; patches + tests</div>
    </div>
    <div class="dag-node" id="node-commander">
      <div class="phase">Stage 3 &bull; Gatekeeper</div>
      <div class="name">Release Commander Agent</div>
      <div class="state" id="st-commander">idle &bull; SHA-256 + human gate</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>1. Select Scenario or Paste PR Diff</h2>
      <div class="presets" id="presets"></div>

      <div class="row2">
        <div>
          <label>Repository</label>
          <input id="repo" value="acme-pay/billing-edge" />
        </div>
        <div>
          <label>Target Environment</label>
          <select id="env">
            <option value="production">production (strict gate)</option>
            <option value="staging">staging</option>
          </select>
        </div>
      </div>

      <div class="row2">
        <div>
          <label>Branch</label>
          <input id="branch" value="fix/stripe-webhook-timeout" />
        </div>
        <div>
          <label>Change Title</label>
          <input id="title" value="FinTech Billing — Stripe Webhook & Key Hotfix" />
        </div>
      </div>

      <label>Unified Diff / SQL Migration / Code Changeset</label>
      <textarea id="diff"></textarea>

      <details>
        <summary>Optional BYOK LLM Executive Synthesis (works 100% offline/deterministic without any key)</summary>
        <label>OpenAI-Compatible Chat Completions URL</label>
        <input id="byokEndpoint" placeholder="https://api.openai.com/v1/chat/completions" />
        <div class="row2">
          <div><label>Model</label><input id="byokModel" placeholder="gpt-4o-mini" /></div>
          <div><label>API Key (never stored)</label><input id="byokKey" type="password" placeholder="sk-..." /></div>
        </div>
      </details>

      <div class="actions">
        <button class="btn" id="runStreamBtn" style="flex:1">&#9654; Launch 4-Agent Streamed Audit</button>
        <button class="btn secondary" id="exportJsonBtn" disabled>Export JSON</button>
      </div>
    </div>

    <div class="card">
      <h2>
        <span>2. Live Multi-Agent Orchestration &amp; Gate Output</span>
        <span class="muted" id="runMeta">Ready</span>
      </h2>

      <div id="verdictArea">
        <div class="verdict-banner">
          <div>
            <div class="v-pill" style="background:var(--panel);color:var(--muted);border:1px solid var(--border)">AWAITING RUN</div>
            <div class="muted">Pick any preset on the left and click <strong>Launch 4-Agent Streamed Audit</strong> to stream live tool-augmented multi-agent execution.</div>
          </div>
        </div>
      </div>

      <div class="tabs">
        <button class="tab active" data-tab="findings">Findings &amp; Evidence</button>
        <button class="tab" data-tab="controls">SOC2 / OWASP Controls</button>
        <button class="tab" data-tab="remediation">Patches &amp; Tests</button>
        <button class="tab" data-tab="trace">Live SSE Trace</button>
        <button class="tab" data-tab="attestation">SHA-256 Attestation</button>
      </div>

      <div id="tabContent"></div>

      <div class="gate-box" id="gateBox" style="display:none">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <strong>Human-in-the-Loop Release Gate</strong>
            <div class="muted" id="gateHint">Fail-closed operator sign-off records a cryptographic decision digest.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input id="operatorName" value="ops-lead@veriflow" style="width:170px" />
            <button class="btn" onclick="submitDecision('APPROVED')">Approve Override</button>
            <button class="btn warn" onclick="submitDecision('CHANGES_REQUESTED')">Request Changes</button>
            <button class="btn danger" onclick="submitDecision('REJECTED')">Enforce Block</button>
          </div>
        </div>
        <div id="decisionResult" class="muted" style="margin-top:8px;font-family:var(--mono)"></div>
      </div>
    </div>
  </div>
</div>

<script>
let PRESETS = [];
let CURRENT_RUN = null;
let CURRENT_TAB = "findings";
let STREAM_EVENTS = [];

async function init() {
  const res = await fetch("/api/presets");
  PRESETS = await res.json();
  const box = document.getElementById("presets");
  box.innerHTML = PRESETS.map((p, idx) => \`
    <button class="preset-btn \${idx === 0 ? 'active' : ''}" onclick="pickPreset('\${p.id}', this)">
      <span class="pt">\${p.title}</span>
      <span class="pm">\${p.environment} &bull; expected \${p.expectedGate}</span>
    </button>\`).join("");
  if (PRESETS[0]) applyPreset(PRESETS[0]);
}

function pickPreset(id, btn) {
  document.querySelectorAll(".preset-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  const p = PRESETS.find(x => x.id === id);
  if (p) applyPreset(p);
}

function applyPreset(p) {
  document.getElementById("repo").value = p.repo;
  document.getElementById("branch").value = p.branch;
  document.getElementById("env").value = p.environment;
  document.getElementById("title").value = p.title;
  document.getElementById("diff").value = p.diff;
}

function setNode(id, cls, text) {
  const n = document.getElementById("node-" + id);
  n.className = "dag-node " + cls;
  document.getElementById("st-" + id).textContent = text;
}

document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    CURRENT_TAB = btn.dataset.tab;
    renderTab();
  });
});

document.getElementById("runStreamBtn").addEventListener("click", async () => {
  const btn = document.getElementById("runStreamBtn");
  btn.disabled = true;
  STREAM_EVENTS = [];
  CURRENT_RUN = null;
  document.getElementById("gateBox").style.display = "none";
  document.getElementById("decisionResult").textContent = "";
  setNode("scout", "running", "running static tools...");
  setNode("compliance", "", "waiting Stage 1");
  setNode("remediation", "", "waiting Stage 1");
  setNode("commander", "", "waiting Stage 2");

  const payload = {
    title: document.getElementById("title").value,
    repo: document.getElementById("repo").value,
    branch: document.getElementById("branch").value,
    environment: document.getElementById("env").value,
    diff: document.getElementById("diff").value,
    byok: {
      endpoint: document.getElementById("byokEndpoint").value || undefined,
      model: document.getElementById("byokModel").value || undefined,
      apiKey: document.getElementById("byokKey").value || undefined,
    }
  };

  try {
    const resp = await fetch("/api/runs/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split("\\n\\n");
      buf = parts.pop() || "";
      for (const chunk of parts) {
        const lines = chunk.split("\\n");
        let evtName = "message";
        let dataStr = "";
        for (const l of lines) {
          if (l.startsWith("event:")) evtName = l.slice(6).trim();
          if (l.startsWith("data:")) dataStr += l.slice(5).trim();
        }
        if (!dataStr) continue;
        const parsed = JSON.parse(dataStr);
        if (evtName === "trace") {
          STREAM_EVENTS.push(parsed);
          if (parsed.agent.includes("Scout") && parsed.type === "agent.completed") setNode("scout", "done", parsed.detail);
          if (parsed.agent.includes("Compliance") && parsed.type === "agent.started") setNode("compliance", "running", "evaluating controls...");
          if (parsed.agent.includes("Compliance") && parsed.type === "agent.completed") setNode("compliance", "done", parsed.detail);
          if (parsed.agent.includes("Remediation") && parsed.type === "agent.started") setNode("remediation", "running", "synthesizing patches...");
          if (parsed.agent.includes("Remediation") && parsed.type === "agent.completed") setNode("remediation", "done", parsed.detail);
          if (parsed.agent.includes("Commander") && parsed.type === "agent.started") setNode("commander", "running", "signing SHA-256...");
          if (parsed.type === "gate.ready") setNode("commander", "done", "SHA-256 signed");
          if (CURRENT_TAB === "trace") renderTab();
        } else if (evtName === "result") {
          CURRENT_RUN = parsed;
          renderRun(parsed);
        }
      }
    }
  } catch (err) {
    document.getElementById("runMeta").textContent = "Error: " + err.message;
  } finally {
    btn.disabled = false;
  }
});

function renderRun(run) {
  document.getElementById("exportJsonBtn").disabled = false;
  document.getElementById("runMeta").textContent = \`\${run.runId} • \${run.durationMs}ms • \${run.llmSynthesisMode}\`;
  document.getElementById("verdictArea").innerHTML = \`
    <div class="verdict-banner \${run.verdict}">
      <div>
        <div class="v-pill">\${run.verdict}</div>
        <div style="font-size:13px;line-height:1.5">\${escapeHtml(run.executiveSummary)}</div>
      </div>
      <div class="kpis">
        <div class="kpi">Risk: <strong>\${run.riskScore}/100</strong></div>
        <div class="kpi">Blast: <strong>\${run.blastRadiusScore}/100</strong></div>
        <div class="kpi">Findings: <strong>\${run.scout.findings.length}</strong></div>
        <div class="kpi">Tools: <strong>\${run.allToolTraces.length}</strong></div>
      </div>
    </div>\`;
  document.getElementById("gateBox").style.display = "block";
  renderTab();
}

function renderTab() {
  const el = document.getElementById("tabContent");
  if (CURRENT_TAB === "trace") {
    const evts = CURRENT_RUN ? CURRENT_RUN.events : STREAM_EVENTS;
    el.innerHTML = \`<div class="trace-box">\${evts.map(e => \`
      <div class="trace-line">#\${e.seq} <span class="t-type">[\${e.type}]</span> <span class="t-agent">\${escapeHtml(e.agent)}</span>: \${escapeHtml(e.detail)}</div>\`).join("") || "No events yet."}</div>\`;
    return;
  }
  if (!CURRENT_RUN) {
    el.innerHTML = '<div class="muted">Run an audit to inspect structured agent outputs.</div>';
    return;
  }
  if (CURRENT_TAB === "findings") {
    const fs = CURRENT_RUN.scout.findings;
    if (!fs.length) {
      el.innerHTML = '<div class="finding" style="border-left:4px solid var(--emerald)"><strong>Zero policy findings.</strong> All static secret, SQL safety, and API compatibility checks passed.</div>';
      return;
    }
    el.innerHTML = fs.map(f => \`
      <div class="finding \${f.severity}">
        <div class="top">
          <strong>[\${f.id}] \${escapeHtml(f.title)}</strong>
          <span class="badge">\${f.severity.toUpperCase()} &bull; line \${f.line} &bull; \${f.cwe || ""}</span>
        </div>
        <div class="code">\${escapeHtml(f.snippet)}</div>
        <div class="muted">\${escapeHtml(f.recommendation)}</div>
      </div>\`).join("");
  } else if (CURRENT_TAB === "controls") {
    el.innerHTML = CURRENT_RUN.compliance.controlChecks.map(c => \`
      <div class="finding \${c.status === 'FAIL' ? 'critical' : c.status === 'WARN' ? 'high' : ''}">
        <div class="top">
          <strong>\${c.controlId} (\${c.framework})</strong>
          <span class="badge" style="color:\${c.status==='PASS'?'var(--emerald)':c.status==='FAIL'?'var(--crimson)':'var(--amber)'}">\${c.status}</span>
        </div>
        <div class="muted">\${escapeHtml(c.detail)}</div>
      </div>\`).join("");
  } else if (CURRENT_TAB === "remediation") {
    const patches = CURRENT_RUN.remediation.patchSuggestions.map(p => \`
      <div class="finding">
        <strong>[\${p.findingId}] \${escapeHtml(p.title)}</strong>
        <div class="code">- \${escapeHtml(p.beforePattern)}\\n+ \${escapeHtml(p.afterFix)}</div>
      </div>\`).join("");
    const tests = \`<div class="finding"><strong>Generated Regression Tests</strong><div class="code">\${escapeHtml(CURRENT_RUN.remediation.generatedTests.join("\\n"))}</div></div>\`;
    const rb = \`<div class="finding"><strong>Rollback Runbook</strong><div class="muted" style="margin-top:6px;line-height:1.6">\${CURRENT_RUN.remediation.rollbackPlan.map(escapeHtml).join("<br>")}</div></div>\`;
    el.innerHTML = patches + tests + rb;
  } else if (CURRENT_TAB === "attestation") {
    el.innerHTML = \`<div class="trace-box">\${escapeHtml(JSON.stringify({
      runId: CURRENT_RUN.runId,
      verdict: CURRENT_RUN.verdict,
      attestation: CURRENT_RUN.attestation,
      operatorDecision: CURRENT_RUN.operatorDecision || "PENDING_OPERATOR_SIGNOFF",
      toolTraces: CURRENT_RUN.allToolTraces
    }, null, 2))}</div>\`;
  }
}

async function submitDecision(decision) {
  if (!CURRENT_RUN) return;
  const operator = document.getElementById("operatorName").value || "ops-lead";
  const res = await fetch(\`/api/runs/\${CURRENT_RUN.runId}/decision\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision, operator, rationale: "Signed via VeriFlow Control Plane" })
  });
  const data = await res.json();
  CURRENT_RUN.operatorDecision = data.operatorDecision;
  document.getElementById("decisionResult").textContent = \`SIGNED \${data.operatorDecision.decision} by \${data.operatorDecision.operator} | digest=\${data.operatorDecision.decisionDigest.slice(0,24)}...\`;
  if (CURRENT_TAB === "attestation") renderTab();
}

document.getElementById("exportJsonBtn").addEventListener("click", () => {
  if (!CURRENT_RUN) return;
  const blob = new Blob([JSON.stringify(CURRENT_RUN, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = CURRENT_RUN.runId + "-veriflow-audit.json";
  a.click();
});

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

init();
</script>
</body>
</html>`;
