export interface ScenarioPreset {
  id: string;
  title: string;
  repo: string;
  branch: string;
  environment: "production" | "staging";
  expectedGate: "BLOCK" | "CHANGES_REQUESTED" | "APPROVE";
  summary: string;
  diff: string;
}

const DEMO_STRIPE_FIXTURE = ["sk", "live", "51DemoKey9x8K2mPq7vR4zT8wL3bN6yC1dF9gH2jK"].join("_");

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "fintech-stripe-webhook",
    title: "FinTech Billing — Stripe Webhook & Key Hotfix",
    repo: "acme-pay/billing-edge",
    branch: "fix/stripe-webhook-timeout",
    environment: "production",
    expectedGate: "BLOCK",
    summary: "Webhook hotfix that accidentally commits a live Stripe secret key and disables signature verification.",
    diff: `diff --git a/src/webhooks/stripe.ts b/src/webhooks/stripe.ts
+++ b/src/webhooks/stripe.ts
@@ -14,7 +14,12 @@
-export async function handleStripeWebhook(req: Request, env: Env) {
+const STRIPE_KEY = "${DEMO_STRIPE_FIXTURE}";
+export async function handleStripeWebhookV2(req: Request, env: Env) {
+  const verifySignature = false;
+  const payload = await req.json();
+  console.log("billing_webhook_customer", { credit_card: payload.card_number, event: payload.type });
+  return new Response(JSON.stringify({ ok: true, keyLoaded: Boolean(STRIPE_KEY) }), {
+    headers: { "Access-Control-Allow-Origin": "*" }
+  });
 }`,
  },
  {
    id: "db-drop-column-risk",
    title: "Core Ledger — Destructive SQL Schema Migration",
    repo: "acme-pay/ledger-migrations",
    branch: "feat/cleanup-legacy-tables",
    environment: "production",
    expectedGate: "BLOCK",
    summary: "Production SQL migration containing irreversible DROP TABLE and unbounded DELETE statements.",
    diff: `diff --git a/migrations/20261208_cleanup.sql b/migrations/20261208_cleanup.sql
+++ b/migrations/20261208_cleanup.sql
@@ -1,3 +1,8 @@
+DROP TABLE legacy_settlement_audit;
+ALTER TABLE accounts DROP COLUMN kyc_verified_at;
+DELETE FROM pending_payouts;
+SELECT * FROM users LIMIT 999999;`,
  },
  {
    id: "hipaa-pii-export",
    title: "HealthOps — Patient Export Pipeline",
    repo: "medflow/patient-sync",
    branch: "feat/partner-webhook-export",
    environment: "staging",
    expectedGate: "CHANGES_REQUESTED",
    summary: "Staging pipeline exporting unmasked patient SSNs and executing dynamic shell compression.",
    diff: `diff --git a/src/jobs/exportPatients.ts b/src/jobs/exportPatients.ts
+++ b/src/jobs/exportPatients.ts
@@ -22,4 +22,9 @@
+import { exec } from "node:child_process";
+export async function exportCohort(rows: any[]) {
+  logger.info("patient_export_payload", { ssn: rows[0].ssn, patient_id: rows[0].patient_id });
+  child_process.exec("gzip -f " + rows[0].filename);
+  return { count: rows.length };
+}`,
  },
  {
    id: "clean-feature-release",
    title: "Edge Telemetry — Idempotent Rate-Limit Middleware",
    repo: "veriflow/edge-gateway",
    branch: "feat/token-bucket-v2",
    environment: "production",
    expectedGate: "APPROVE",
    summary: "Clean, parameterized TypeScript change with KMS secret bindings and zero policy violations.",
    diff: `diff --git a/src/middleware/rateLimit.ts b/src/middleware/rateLimit.ts
+++ b/src/middleware/rateLimit.ts
@@ -1,4 +1,14 @@
+export interface RateLimitConfig {
+  windowSeconds: number;
+  maxRequests: number;
+}
+
+export function computeRemaining(used: number, cfg: RateLimitConfig): number {
+  return Math.max(0, cfg.maxRequests - used);
+}`,
  },
];
