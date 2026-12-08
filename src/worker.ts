import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { SCENARIO_PRESETS } from "./engine/presets";
import {
  OrchestratedRun,
  RunInput,
  executeMultiAgentWorkflow,
  signOperatorDecision,
} from "./engine/orchestrator";
import { APP_HTML } from "./ui/appHtml";

const app = new Hono();
const recentRuns = new Map<string, OrchestratedRun>();

function rememberRun(run: OrchestratedRun) {
  recentRuns.set(run.runId, run);
  if (recentRuns.size > 30) {
    const oldest = recentRuns.keys().next().value;
    if (oldest) recentRuns.delete(oldest);
  }
}

function parseInput(body: any): RunInput {
  const diff = typeof body?.diff === "string" ? body.diff : "";
  if (!diff.trim()) {
    throw new Error("diff is required");
  }
  return {
    title: String(body?.title || "Untitled Change"),
    repo: String(body?.repo || "org/service"),
    branch: String(body?.branch || "main"),
    environment: body?.environment === "staging" ? "staging" : "production",
    diff,
    byok: body?.byok,
  };
}

app.get("/", (c) => c.html(APP_HTML));

app.get("/api/health", (c) =>
  c.json({
    ok: true,
    service: "veriflow-ops",
    version: "1.0.0",
    agents: [
      "Diff & AST Scout Agent",
      "Compliance & Threat Auditor Agent",
      "Remediation & Test Synthesizer Agent",
      "Release Commander Gatekeeper",
    ],
    capabilities: ["multi-agent-dag", "sse-streaming", "redacted-secret-scanner", "sha256-attestation", "byok-llm"],
    timestamp: new Date().toISOString(),
  })
);

app.get("/api/presets", (c) => c.json(SCENARIO_PRESETS));

app.get("/api/runs", (c) =>
  c.json(
    Array.from(recentRuns.values())
      .reverse()
      .map((r) => ({
        runId: r.runId,
        createdAt: r.createdAt,
        repo: r.input.repo,
        branch: r.input.branch,
        environment: r.input.environment,
        verdict: r.verdict,
        riskScore: r.riskScore,
        findings: r.scout.findings.length,
        operatorDecision: r.operatorDecision?.decision ?? "PENDING",
      }))
  )
);

app.post("/api/runs", async (c) => {
  try {
    const input = parseInput(await c.req.json());
    const run = await executeMultiAgentWorkflow(input);
    rememberRun(run);
    return c.json(run, 200);
  } catch (err: any) {
    return c.json({ error: err?.message || "Invalid request" }, 400);
  }
});

app.post("/api/runs/stream", async (c) => {
  let input: RunInput;
  try {
    input = parseInput(await c.req.json());
  } catch (err: any) {
    return c.json({ error: err?.message || "Invalid request" }, 400);
  }

  return streamSSE(c, async (stream) => {
    const run = await executeMultiAgentWorkflow(input, async (evt) => {
      await stream.writeSSE({ event: "trace", data: JSON.stringify(evt) });
    });
    rememberRun(run);
    await stream.writeSSE({ event: "result", data: JSON.stringify(run) });
  });
});

app.post("/api/runs/:id/decision", async (c) => {
  const id = c.req.param("id");
  const run = recentRuns.get(id);
  if (!run) return c.json({ error: "run_not_found" }, 404);
  const body = await c.req.json();
  const decision =
    body?.decision === "APPROVED" || body?.decision === "REJECTED" || body?.decision === "CHANGES_REQUESTED"
      ? body.decision
      : "REJECTED";
  const operator = String(body?.operator || "operator");
  const rationale = String(body?.rationale || "");
  run.operatorDecision = await signOperatorDecision(run, decision, operator, rationale);
  return c.json({ runId: id, operatorDecision: run.operatorDecision });
});

export default app;
