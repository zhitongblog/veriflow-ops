import {
  ComplianceOutput,
  RemediationOutput,
  ScoutOutput,
  ToolCallTrace,
  runComplianceTools,
  runRemediationTools,
  runScoutTools,
} from "./tools";

export type Verdict = "APPROVE" | "CHANGES_REQUESTED" | "BLOCK";

export interface RunInput {
  title: string;
  repo: string;
  branch: string;
  environment: "production" | "staging";
  diff: string;
  byok?: {
    endpoint?: string;
    apiKey?: string;
    model?: string;
  };
}

export interface AgentEvent {
  seq: number;
  ts: string;
  type: "dag.started" | "agent.started" | "tool.called" | "agent.completed" | "llm.enriched" | "gate.ready" | "dag.completed";
  agent: string;
  detail: string;
  durationMs?: number;
}

export interface OperatorDecision {
  decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";
  operator: string;
  rationale: string;
  decidedAt: string;
  decisionDigest: string;
}

export interface OrchestratedRun {
  runId: string;
  createdAt: string;
  durationMs: number;
  input: Omit<RunInput, "byok">;
  verdict: Verdict;
  riskScore: number;
  blastRadiusScore: number;
  executiveSummary: string;
  llmSynthesisMode: "byok-live" | "deterministic-tool-engine";
  scout: ScoutOutput;
  compliance: ComplianceOutput;
  remediation: RemediationOutput;
  allToolTraces: ToolCallTrace[];
  events: AgentEvent[];
  attestation: {
    algorithm: "SHA-256";
    digest: string;
    policyVersion: string;
    signedAt: string;
  };
  operatorDecision?: OperatorDecision;
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function optionalByokSynthesis(
  input: RunInput,
  verdict: Verdict,
  riskScore: number,
  scout: ScoutOutput,
  compliance: ComplianceOutput
): Promise<{ text: string; mode: "byok-live" | "deterministic-tool-engine" }> {
  const endpoint = input.byok?.endpoint?.trim();
  const apiKey = input.byok?.apiKey?.trim();
  const model = input.byok?.model?.trim() || "gpt-4o-mini";

  if (endpoint && apiKey && /^https:\/\//i.test(endpoint)) {
    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 220,
          messages: [
            {
              role: "system",
              content:
                "You are VeriFlow Release Commander. Summarize the structured static-tool findings in 2 concise executive sentences. Never invent findings not listed.",
            },
            {
              role: "user",
              content: JSON.stringify({
                repo: input.repo,
                environment: input.environment,
                verdict,
                riskScore,
                findings: scout.findings.map((f) => ({ id: f.id, severity: f.severity, title: f.title, cwe: f.cwe })),
                failedControls: compliance.controlChecks.filter((c) => c.status === "FAIL").map((c) => c.controlId),
              }),
            },
          ],
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const msg = data?.choices?.[0]?.message?.content?.trim();
        if (msg) {
          return { text: msg, mode: "byok-live" };
        }
      }
    } catch {
      // Fall back cleanly to deterministic tool summary
    }
  }

  const crit = scout.findings.filter((f) => f.severity === "critical").length;
  const high = scout.findings.filter((f) => f.severity === "high").length;
  const fails = compliance.controlChecks.filter((c) => c.status === "FAIL").map((c) => c.controlId);

  if (verdict === "BLOCK") {
    return {
      text: `BLOCKED for ${input.environment} deployment (${riskScore}/100 risk, ${scout.blastRadiusScore}/100 blast radius): ${crit} critical and ${high} high-severity finding(s) failed compliance controls [${fails.join(", ") || "POLICY"}]. Apply the synthesized remediation patches and re-run before operator sign-off.`,
      mode: "deterministic-tool-engine",
    };
  }
  if (verdict === "CHANGES_REQUESTED") {
    return {
      text: `CHANGES REQUESTED (${riskScore}/100 risk): ${scout.findings.length} non-critical policy or compatibility risk(s) detected across ${scout.touchedFiles.length} file(s). Review generated regression tests and confirm rollback runbook before promotion.`,
      mode: "deterministic-tool-engine",
    };
  }
  return {
    text: `APPROVED for ${input.environment} promotion (${riskScore}/100 risk, ${scout.blastRadiusScore}/100 blast radius): all ${compliance.controlChecks.length} SOC2/OWASP/PII controls passed with zero exposed secrets or destructive DDL operations.`,
    mode: "deterministic-tool-engine",
  };
}

export async function executeMultiAgentWorkflow(
  input: RunInput,
  onEvent?: (evt: AgentEvent) => void | Promise<void>
): Promise<OrchestratedRun> {
  const startedAt = Date.now();
  const runId = `vf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const events: AgentEvent[] = [];
  let seq = 0;

  const emit = async (type: AgentEvent["type"], agent: string, detail: string, durationMs?: number) => {
    const evt: AgentEvent = { seq: ++seq, ts: new Date().toISOString(), type, agent, detail, durationMs };
    events.push(evt);
    if (onEvent) await onEvent(evt);
  };

  await emit("dag.started", "VeriFlow Orchestrator", `Initialized 4-agent DAG for ${input.repo}@${input.branch} (${input.environment})`);

  // Stage 1: Diff & AST Scout Agent
  await emit("agent.started", "Diff & AST Scout Agent", "Executing static secret, destructive DDL, and API blast-radius tools");
  const scout = runScoutTools(input.diff);
  for (const t of scout.toolTraces) {
    await emit("tool.called", t.agent, `${t.tool}() -> ${t.summary}`, t.durationMs);
  }
  await emit(
    "agent.completed",
    "Diff & AST Scout Agent",
    `Completed scan: ${scout.findings.length} finding(s), blast radius ${scout.blastRadiusScore}/100`,
    scout.toolTraces.reduce((a, b) => a + b.durationMs, 0)
  );

  // Stage 2 (Parallel Fan-Out): Compliance Auditor + Remediation Synthesizer
  await emit("agent.started", "Compliance & Threat Auditor Agent", "Mapping findings to SOC 2 Type II, OWASP Top 10, CWE, and HIPAA/GDPR controls");
  await emit("agent.started", "Remediation & Test Synthesizer Agent", "Synthesizing code patches, rollback runbook, and unit-test guards");

  const [compliance, remediation] = await Promise.all([
    Promise.resolve(runComplianceTools(scout)),
    Promise.resolve(runRemediationTools(scout)),
  ]);

  for (const t of compliance.toolTraces) {
    await emit("tool.called", t.agent, `${t.tool}() -> ${t.summary}`, t.durationMs);
  }
  await emit(
    "agent.completed",
    "Compliance & Threat Auditor Agent",
    `Risk score ${compliance.riskScore}/100 (${compliance.blockingFindings} blocking)`
  );

  for (const t of remediation.toolTraces) {
    await emit("tool.called", t.agent, `${t.tool}() -> ${t.summary}`, t.durationMs);
  }
  await emit(
    "agent.completed",
    "Remediation & Test Synthesizer Agent",
    `Produced ${remediation.patchSuggestions.length} patch(es) & ${remediation.generatedTests.length} test assertion(s)`
  );

  // Stage 3: Release Commander & Gatekeeper Agent
  await emit("agent.started", "Release Commander Gatekeeper", "Computing verdict, executive brief, and SHA-256 attestation");
  const hasCritical = scout.findings.some((f) => f.severity === "critical");
  const hasHigh = scout.findings.some((f) => f.severity === "high");
  const hasMed = scout.findings.some((f) => f.severity === "medium");
  const verdict: Verdict =
    hasCritical || (input.environment === "production" && hasHigh)
      ? "BLOCK"
      : hasHigh || hasMed
      ? "CHANGES_REQUESTED"
      : "APPROVE";

  const synthesis = await optionalByokSynthesis(input, verdict, compliance.riskScore, scout, compliance);
  await emit("llm.enriched", "Release Commander Gatekeeper", `Synthesis engine: ${synthesis.mode}`);

  const signedAt = new Date().toISOString();
  const canonical = JSON.stringify({
    runId,
    repo: input.repo,
    branch: input.branch,
    environment: input.environment,
    verdict,
    riskScore: compliance.riskScore,
    findings: scout.findings.map((f) => ({ id: f.id, severity: f.severity, line: f.line, title: f.title })),
    signedAt,
  });
  const digest = await sha256Hex(canonical);

  await emit("gate.ready", "Release Commander Gatekeeper", `Verdict=${verdict} | SHA-256=${digest.slice(0, 16)}... | Awaiting operator sign-off`);
  await emit("dag.completed", "VeriFlow Orchestrator", `All 4 agents finished cleanly in ${Math.max(5, Date.now() - startedAt)}ms`);

  const allToolTraces = [...scout.toolTraces, ...compliance.toolTraces, ...remediation.toolTraces];

  return {
    runId,
    createdAt: new Date(startedAt).toISOString(),
    durationMs: Math.max(5, Date.now() - startedAt),
    input: {
      title: input.title,
      repo: input.repo,
      branch: input.branch,
      environment: input.environment,
      diff: input.diff,
    },
    verdict,
    riskScore: compliance.riskScore,
    blastRadiusScore: scout.blastRadiusScore,
    executiveSummary: synthesis.text,
    llmSynthesisMode: synthesis.mode,
    scout,
    compliance,
    remediation,
    allToolTraces,
    events,
    attestation: {
      algorithm: "SHA-256",
      digest,
      policyVersion: "veriflow-policy-2026.12",
      signedAt,
    },
  };
}

export async function signOperatorDecision(
  run: OrchestratedRun,
  decision: OperatorDecision["decision"],
  operator: string,
  rationale: string
): Promise<OperatorDecision> {
  const decidedAt = new Date().toISOString();
  const decisionDigest = await sha256Hex(
    JSON.stringify({ runId: run.runId, attestation: run.attestation.digest, decision, operator, rationale, decidedAt })
  );
  return { decision, operator, rationale, decidedAt, decisionDigest };
}
