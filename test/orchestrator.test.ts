import { describe, expect, it } from "vitest";
import { SCENARIO_PRESETS } from "../src/engine/presets";
import { executeMultiAgentWorkflow, signOperatorDecision } from "../src/engine/orchestrator";
import app from "../src/worker";

describe("VeriFlow Ops Multi-Agent Orchestrator", () => {
  it("blocks Stripe key + signature bypass and redacts raw secret in all outputs", async () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === "fintech-stripe-webhook")!;
    const run = await executeMultiAgentWorkflow(preset);
    expect(run.verdict).toBe("BLOCK");
    expect(run.riskScore).toBeGreaterThanOrEqual(70);
    expect(run.scout.findings.some((f) => f.category === "secret")).toBe(true);
    expect(run.scout.findings.some((f) => f.cwe === "CWE-347")).toBe(true);
    // Zero raw secret leakage in findings or summary
    const serialized = JSON.stringify({ findings: run.scout.findings, summary: run.executiveSummary });
    expect(serialized).not.toContain(["sk", "live", "51DemoKey9x8K2mPq7vR4zT8wL3bN6yC1dF9gH2jK"].join("_"));
    expect(run.attestation.digest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("blocks destructive SQL DDL migrations and produces PITR rollback plan", async () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === "db-drop-column-risk")!;
    const run = await executeMultiAgentWorkflow(preset);
    expect(run.verdict).toBe("BLOCK");
    expect(run.scout.findings.some((f) => f.category === "destructive_sql")).toBe(true);
    expect(run.compliance.controlChecks.find((c) => c.controlId === "SOC2-CC8.1")?.status).toBe("FAIL");
    expect(run.remediation.rollbackPlan[0]).toMatch(/Abort deployment/i);
  });

  it("approves clean parameterized production diff with zero blocking findings", async () => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === "clean-feature-release")!;
    const run = await executeMultiAgentWorkflow(preset);
    expect(run.verdict).toBe("APPROVE");
    expect(run.riskScore).toBe(0);
    expect(run.scout.findings).toHaveLength(0);
    expect(run.compliance.controlChecks.every((c) => c.status === "PASS")).toBe(true);
  });

  it("signs human-in-the-loop operator gate decisions with SHA-256", async () => {
    const preset = SCENARIO_PRESETS[0];
    const run = await executeMultiAgentWorkflow(preset);
    const dec = await signOperatorDecision(run, "REJECTED", "sec-lead", "Rotate exposed Stripe key");
    expect(dec.decision).toBe("REJECTED");
    expect(dec.decisionDigest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("serves health, presets, and live API /api/runs end-to-end", async () => {
    const health = await app.request("/api/health");
    expect(health.status).toBe(200);
    const hJson = (await health.json()) as any;
    expect(hJson.agents).toHaveLength(4);

    const runResp = await app.request("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(SCENARIO_PRESETS[3]),
    });
    expect(runResp.status).toBe(200);
    const runJson = (await runResp.json()) as any;
    expect(runJson.verdict).toBe("APPROVE");
    expect(runJson.events.length).toBeGreaterThanOrEqual(10);
  });
});
