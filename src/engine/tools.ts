export type Severity = "critical" | "high" | "medium" | "low";

export interface Finding {
  id: string;
  category: "secret" | "destructive_sql" | "security" | "breaking_api" | "pii_compliance" | "reliability";
  severity: Severity;
  title: string;
  line: number;
  snippet: string;
  cwe?: string;
  owasp?: string;
  soc2?: string;
  recommendation: string;
}

export interface ToolCallTrace {
  tool: string;
  agent: string;
  durationMs: number;
  summary: string;
  inputMetrics: Record<string, number | string>;
  outputCount: number;
}

export interface ScoutOutput {
  totalLines: number;
  addedLines: number;
  removedLines: number;
  touchedFiles: string[];
  languages: string[];
  blastRadiusScore: number;
  findings: Finding[];
  toolTraces: ToolCallTrace[];
}

export interface ComplianceOutput {
  frameworksEvaluated: string[];
  controlChecks: Array<{
    controlId: string;
    framework: string;
    status: "PASS" | "WARN" | "FAIL";
    detail: string;
  }>;
  riskScore: number;
  blockingFindings: number;
  toolTraces: ToolCallTrace[];
}

export interface RemediationOutput {
  patchSuggestions: Array<{
    findingId: string;
    title: string;
    beforePattern: string;
    afterFix: string;
  }>;
  rollbackPlan: string[];
  generatedTests: string[];
  toolTraces: ToolCallTrace[];
}

function redactSecret(raw: string): string {
  if (raw.length <= 8) return "***REDACTED***";
  return `${raw.slice(0, 4)}...${raw.slice(-3)} [REDACTED]`;
}

function getAddedLineEntries(diff: string): Array<{ line: number; text: string; file: string }> {
  const lines = diff.split(/\r?\n/);
  const entries: Array<{ line: number; text: string; file: string }> = [];
  let curFile = "inline-patch";
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.startsWith("+++ b/")) {
      curFile = raw.slice(6).trim();
      continue;
    }
    if (raw.startsWith("diff --git ")) {
      const m = raw.match(/b\/(.+)$/);
      if (m) curFile = m[1].trim();
      continue;
    }
    if (raw.startsWith("+++") || raw.startsWith("---") || raw.startsWith("@@")) continue;
    // Analyze added lines (+) or raw code when not in unified diff format
    if (raw.startsWith("+") || !diff.includes("@@ ")) {
      entries.push({ line: i + 1, text: raw.startsWith("+") ? raw.slice(1) : raw, file: curFile });
    }
  }
  return entries;
}

export function runScoutTools(diff: string): ScoutOutput {
  const t0 = Date.now();
  const lines = diff.split(/\r?\n/);
  const addedLines = lines.filter((l) => l.startsWith("+") && !l.startsWith("+++")).length || lines.length;
  const removedLines = lines.filter((l) => l.startsWith("-") && !l.startsWith("---")).length;
  const touchedFiles = Array.from(
    new Set(
      lines
        .filter((l) => l.startsWith("+++ b/"))
        .map((l) => l.slice(6).trim())
    )
  );
  if (touchedFiles.length === 0) touchedFiles.push("submitted-changeset");

  const langs = new Set<string>();
  for (const f of touchedFiles) {
    if (/\.(ts|tsx)$/.test(f)) langs.add("TypeScript");
    else if (/\.(js|jsx|mjs)$/.test(f)) langs.add("JavaScript");
    else if (/\.py$/.test(f)) langs.add("Python");
    else if (/\.sql$/.test(f)) langs.add("SQL");
    else if (/\.(yaml|yml|toml|json)$/.test(f)) langs.add("Config");
  }
  if (langs.size === 0) {
    if (/SELECT |DROP |ALTER |DELETE /i.test(diff)) langs.add("SQL");
    if (/export |const |async |function /.test(diff)) langs.add("TypeScript");
    if (/def |import /.test(diff)) langs.add("Python");
    if (langs.size === 0) langs.add("Text/Patch");
  }

  const entries = getAddedLineEntries(diff);
  const findings: Finding[] = [];
  const toolTraces: ToolCallTrace[] = [];

  // Tool 1: Secret & Credential Scanner (zero raw secret echo)
  const s0 = Date.now();
  const secretPatterns: Array<{ re: RegExp; name: string; cwe: string }> = [
    { re: /\bsk_(?:live|test)_[A-Za-z0-9]{12,}\b/g, name: "Hardcoded Stripe API Key", cwe: "CWE-798" },
    { re: /\bsk-[A-Za-z0-9_-]{18,}\b/g, name: "Hardcoded LLM/OpenAI Secret Key", cwe: "CWE-798" },
    { re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, name: "Hardcoded GitHub Personal Access Token", cwe: "CWE-798" },
    { re: /\bAKIA[0-9A-Z]{16}\b/g, name: "Hardcoded AWS Access Key ID", cwe: "CWE-798" },
    { re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, name: "Embedded Private Key Material", cwe: "CWE-321" },
    { re: /(?:JWT_SECRET|API_SECRET|WEBHOOK_SECRET)\s*[:=]\s*["'][^"']{8,}["']/gi, name: "Hardcoded Signing Secret Literal", cwe: "CWE-798" },
  ];
  let secCount = 0;
  for (const e of entries) {
    for (const sp of secretPatterns) {
      const m = e.text.match(sp.re);
      if (m) {
        secCount++;
        const safeSnippet = e.text.replace(sp.re, (hit) => redactSecret(hit)).trim().slice(0, 120);
        findings.push({
          id: `SEC-${secCount}`,
          category: "secret",
          severity: "critical",
          title: sp.name,
          line: e.line,
          snippet: safeSnippet,
          cwe: sp.cwe,
          owasp: "A02:2021 Cryptographic Failures",
          soc2: "CC6.1",
          recommendation: "Move secret to environment/KMS vault binding and rotate the exposed credential immediately.",
        });
      }
    }
  }
  toolTraces.push({
    tool: "scan_secrets_redacted",
    agent: "Diff & AST Scout Agent",
    durationMs: Math.max(2, Date.now() - s0),
    summary: secCount ? `Detected & redacted ${secCount} exposed credential(s)` : "Zero exposed credentials detected",
    inputMetrics: { scannedLines: entries.length, rules: secretPatterns.length },
    outputCount: secCount,
  });

  // Tool 2: Destructive SQL & Unsafe Execution Detector
  const d0 = Date.now();
  const dangerPatterns: Array<{
    re: RegExp;
    category: Finding["category"];
    severity: Severity;
    title: string;
    cwe: string;
    owasp: string;
    soc2: string;
    rec: string;
  }> = [
    {
      re: /\b(?:DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE\s+TABLE)\b/i,
      category: "destructive_sql",
      severity: "critical",
      title: "Irreversible Destructive DDL Statement",
      cwe: "CWE-284",
      owasp: "A04:2021 Insecure Design",
      soc2: "CC8.1",
      rec: "Split into expand-and-contract migration: archive/shadow-copy data first and gate DROP behind verified backup.",
    },
    {
      re: /\bDELETE\s+FROM\s+\w+\s*(?:;|$)/i,
      category: "destructive_sql",
      severity: "critical",
      title: "Unbounded DELETE Without WHERE Clause",
      cwe: "CWE-89",
      owasp: "A03:2021 Injection",
      soc2: "CC8.1",
      rec: "Add explicit scoped WHERE predicate and wrap mutation in a bounded transaction.",
    },
    {
      re: /(?:verifySignature\s*=\s*false|skipAuth\s*[:=]\s*true|rejectUnauthorized\s*:\s*false|algorithms\s*:\s*\[\s*["']none["']\s*\])/i,
      category: "security",
      severity: "critical",
      title: "Authentication / Signature Verification Bypass",
      cwe: "CWE-347",
      owasp: "A07:2021 Identification & Auth Failures",
      soc2: "CC6.1",
      rec: "Enforce cryptographic signature/TLS verification unconditionally; never disable verification in production paths.",
    },
    {
      re: /(?:Access-Control-Allow-Origin["']?\s*[:=]\s*["']\*["']|cors\(\s*\{\s*origin\s*:\s*["']\*["'])/i,
      category: "security",
      severity: "high",
      title: "Overly Permissive Wildcard CORS Origin",
      cwe: "CWE-942",
      owasp: "A05:2021 Security Misconfiguration",
      soc2: "CC6.6",
      rec: "Restrict CORS origin to an explicit allowlist of trusted production domains.",
    },
    {
      re: /\b(?:eval\(|new\s+Function\(|child_process\.exec\(|os\.system\()/i,
      category: "security",
      severity: "high",
      title: "Dynamic Code / Shell Command Execution",
      cwe: "CWE-94",
      owasp: "A03:2021 Injection",
      soc2: "CC7.1",
      rec: "Replace dynamic eval/shell execution with parameterized APIs or execFile with strict argument arrays.",
    },
    {
      re: /(?:ssn|social_security|credit_card|card_number|dob|patient_id|medical_record).*(?:console\.log|logger\.info|exportCsv|webhook|post\()/i,
      category: "pii_compliance",
      severity: "high",
      title: "Potential Unmasked PII/PHI Egress or Logging",
      cwe: "CWE-532",
      owasp: "A09:2021 Logging Failures",
      soc2: "CC6.7",
      rec: "Tokenize or redact PII/PHI fields before logging or transmitting to third-party webhooks.",
    },
    {
      re: /(?:SELECT\s+\*\s+FROM\s+(?:users|patients|customers|payments)|LIMIT\s+999999)/i,
      category: "pii_compliance",
      severity: "medium",
      title: "Unbounded Bulk Sensitive Table Read",
      cwe: "CWE-200",
      owasp: "A01:2021 Broken Access Control",
      soc2: "CC6.1",
      rec: "Project only required non-sensitive columns and enforce pagination limits.",
    },
  ];

  let dangerCount = 0;
  for (const e of entries) {
    for (const dp of dangerPatterns) {
      if (dp.re.test(e.text)) {
        dangerCount++;
        findings.push({
          id: `RISK-${dangerCount}`,
          category: dp.category,
          severity: dp.severity,
          title: dp.title,
          line: e.line,
          snippet: e.text.trim().slice(0, 120),
          cwe: dp.cwe,
          owasp: dp.owasp,
          soc2: dp.soc2,
          recommendation: dp.rec,
        });
      }
    }
  }
  toolTraces.push({
    tool: "detect_destructive_and_security_ops",
    agent: "Diff & AST Scout Agent",
    durationMs: Math.max(2, Date.now() - d0),
    summary: dangerCount ? `Flagged ${dangerCount} high-impact security/DDL pattern(s)` : "No destructive DDL or unsafe execution patterns found",
    inputMetrics: { scannedLines: entries.length, rules: dangerPatterns.length },
    outputCount: dangerCount,
  });

  // Tool 3: Breaking API / Schema Change Estimator
  const a0 = Date.now();
  const removedExports = lines.filter((l) => /^-\s*(?:export\s+(?:async\s+)?(?:function|const|class|interface)|app\.(?:get|post|put|delete)\()/.test(l));
  let breakCount = 0;
  for (const rem of removedExports) {
    breakCount++;
    findings.push({
      id: `API-${breakCount}`,
      category: "breaking_api",
      severity: "medium",
      title: "Removed Exported Symbol or HTTP Route",
      line: lines.indexOf(rem) + 1,
      snippet: rem.slice(1).trim().slice(0, 120),
      cwe: "CWE-710",
      soc2: "CC8.1",
      recommendation: "Keep a deprecated alias or bump major API version with consumer migration notice.",
    });
  }

  const blastRadiusScore = Math.min(
    100,
    Math.round(
      touchedFiles.length * 6 +
        Math.min(25, addedLines * 0.4) +
        findings.filter((f) => f.severity === "critical").length * 28 +
        findings.filter((f) => f.severity === "high").length * 16 +
        findings.filter((f) => f.severity === "medium").length * 8
    )
  );

  toolTraces.push({
    tool: "analyze_api_blast_radius",
    agent: "Diff & AST Scout Agent",
    durationMs: Math.max(2, Date.now() - a0),
    summary: `Analyzed ${touchedFiles.length} file(s), ${removedExports.length} removed symbol(s), blast radius ${blastRadiusScore}/100`,
    inputMetrics: { files: touchedFiles.length, addedLines, removedLines },
    outputCount: breakCount,
  });

  return {
    totalLines: lines.length,
    addedLines,
    removedLines,
    touchedFiles,
    languages: Array.from(langs),
    blastRadiusScore,
    findings,
    toolTraces,
  };
}

export function runComplianceTools(scout: ScoutOutput): ComplianceOutput {
  const t0 = Date.now();
  const hasSecrets = scout.findings.some((f) => f.category === "secret");
  const hasAuthBypass = scout.findings.some((f) => f.cwe === "CWE-347");
  const hasDestructiveSql = scout.findings.some((f) => f.category === "destructive_sql");
  const hasPii = scout.findings.some((f) => f.category === "pii_compliance");
  const hasBreaking = scout.findings.some((f) => f.category === "breaking_api");

  const controlChecks: ComplianceOutput["controlChecks"] = [
    {
      controlId: "SOC2-CC6.1",
      framework: "SOC 2 Type II",
      status: hasSecrets || hasAuthBypass ? "FAIL" : "PASS",
      detail:
        hasSecrets || hasAuthBypass
          ? "Credential exposure or auth verification bypass violates logical access controls."
          : "No hardcoded secrets or authentication bypasses detected.",
    },
    {
      controlId: "SOC2-CC8.1",
      framework: "SOC 2 Type II",
      status: hasDestructiveSql ? "FAIL" : hasBreaking ? "WARN" : "PASS",
      detail: hasDestructiveSql
        ? "Irreversible DDL/data-loss change lacks expand-and-contract safety controls."
        : hasBreaking
        ? "Removed exported route/symbol requires backwards-compatibility verification."
        : "Change management checks clean.",
    },
    {
      controlId: "OWASP-A02/A07",
      framework: "OWASP Top 10",
      status: hasSecrets || hasAuthBypass ? "FAIL" : scout.findings.some((f) => f.category === "security") ? "WARN" : "PASS",
      detail:
        hasSecrets || hasAuthBypass
          ? "Critical cryptographic or authentication defect requires remediation before deploy."
          : "Cryptographic and auth posture passed static policy rules.",
    },
    {
      controlId: "HIPAA/GDPR-PII",
      framework: "Data Privacy",
      status: hasPii ? "FAIL" : "PASS",
      detail: hasPii
        ? "Potential unmasked PII/PHI logging or bulk table export detected."
        : "No unmasked PII/PHI egress vectors detected.",
    },
  ];

  const critCount = scout.findings.filter((f) => f.severity === "critical").length;
  const highCount = scout.findings.filter((f) => f.severity === "high").length;
  const medCount = scout.findings.filter((f) => f.severity === "medium").length;
  const riskScore = Math.min(100, critCount * 35 + highCount * 20 + medCount * 10);

  return {
    frameworksEvaluated: ["SOC 2 Type II", "OWASP Top 10", "CWE Top 25", "HIPAA/GDPR PII Guard"],
    controlChecks,
    riskScore,
    blockingFindings: critCount + highCount,
    toolTraces: [
      {
        tool: "evaluate_policy_controls",
        agent: "Compliance & Threat Auditor Agent",
        durationMs: Math.max(3, Date.now() - t0),
        summary: `Evaluated ${controlChecks.length} controls (${controlChecks.filter((c) => c.status === "FAIL").length} FAIL, ${controlChecks.filter((c) => c.status === "WARN").length} WARN)`,
        inputMetrics: { findingsIn: scout.findings.length, controls: controlChecks.length },
        outputCount: controlChecks.length,
      },
    ],
  };
}

export function runRemediationTools(scout: ScoutOutput): RemediationOutput {
  const t0 = Date.now();
  const patchSuggestions: RemediationOutput["patchSuggestions"] = [];
  const generatedTests: string[] = [];

  for (const f of scout.findings.slice(0, 6)) {
    let afterFix = f.recommendation;
    if (f.category === "secret") {
      afterFix = "const secret = env.SECRET_BINDING; // Injected via KMS / Worker Secret, never committed";
      generatedTests.push(`test("${f.id}: rejects hardcoded credential literals in diff", () => expect(scanSecrets(source)).toHaveLength(0));`);
    } else if (f.cwe === "CWE-347") {
      afterFix = "const verified = await verifyWebhookSignature(rawBody, sigHeader, env.WEBHOOK_SECRET); if (!verified) return c.json({ error: 'invalid_signature' }, 401);";
      generatedTests.push(`test("${f.id}: returns 401 when webhook/auth signature is missing or invalid", async () => expect((await req({ sig: 'bad' })).status).toBe(401));`);
    } else if (f.category === "destructive_sql") {
      afterFix = "-- Step 1: CREATE TABLE backup_snapshot AS SELECT * FROM target;\n-- Step 2: Deprecate column in app reads before dropping in next release.";
      generatedTests.push(`test("${f.id}: migration validator blocks destructive DROP/TRUNCATE without snapshot flag", () => expect(validateMigration(sql).ok).toBe(false));`);
    } else if (f.category === "pii_compliance") {
      afterFix = "logger.info({ event: 'export_completed', recordCount: rows.length, actorHash }); // Strip raw SSN/DOB/email fields";
      generatedTests.push(`test("${f.id}: structured logs never contain raw SSN, card_number, or DOB fields", () => expect(JSON.stringify(logEntry)).not.toMatch(/ssn|card_number/i));`);
    } else {
      generatedTests.push(`test("${f.id}: regression guard for ${f.title.toLowerCase()}", () => expect(policyCheck(patch).blocking).toBe(0));`);
    }
    patchSuggestions.push({
      findingId: f.id,
      title: f.title,
      beforePattern: f.snippet,
      afterFix,
    });
  }

  if (generatedTests.length === 0) {
    generatedTests.push(
      `test("release-gate: clean diff passes zero-blocker policy verification", () => expect(runAudit(diff).verdict).toBe("APPROVE"));`
    );
  }

  const rollbackPlan = scout.findings.some((f) => f.category === "destructive_sql")
    ? [
        "1. Abort deployment before executing DDL migration.",
        "2. Verify point-in-time recovery (PITR) snapshot exists and is restorable.",
        "3. Re-deploy previous immutable release tag and run read-only smoke probes.",
      ]
    : [
        "1. Keep previous Worker/container revision pinned as instant rollback target.",
        "2. Monitor 5xx rate and p99 latency for 15 minutes post-canary shift (10% -> 100%).",
        "3. Execute `wrangler rollback` or revert PR commit if error budget exceeds 0.5%.",
      ];

  return {
    patchSuggestions,
    rollbackPlan,
    generatedTests,
    toolTraces: [
      {
        tool: "synthesize_patches_and_tests",
        agent: "Remediation & Test Synthesizer Agent",
        durationMs: Math.max(3, Date.now() - t0),
        summary: `Generated ${patchSuggestions.length} patch fix(es), ${generatedTests.length} regression test(s), and ${rollbackPlan.length}-step rollback runbook`,
        inputMetrics: { findingsIn: scout.findings.length },
        outputCount: patchSuggestions.length + generatedTests.length,
      },
    ],
  };
}
