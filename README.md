# VeriFlow Ops — Autonomous Multi-Agent Change & Release Governance SaaS

> Built for **Zyrelyx Global AI Hackathon 2026**  
> **Live Deployment**: `https://veriflow.doaipm.com/`  
> **Public Source**: `https://github.com/zhitongblog/veriflow-ops`

**VeriFlow Ops** is an autonomous 4-agent orchestration SaaS deployed on **Cloudflare Workers Edge** that audits Pull Request diffs, SQL migrations, and release changesets in real time using tool-augmented reasoning, Server-Sent Events (SSE) execution streaming, SOC 2 / OWASP / PII policy controls, and fail-closed human-in-the-loop SHA-256 release attestations.

## Multi-Agent DAG Architecture

```
PR Diff / SQL Migration / Release Spec
   │
   ▼
[Stage 1] Diff & AST Scout Agent
   ├── scan_secrets_redacted()            (Stripe/OpenAI/GitHub/AWS/PEM, zero raw echo)
   ├── detect_destructive_and_security_ops() (DROP/TRUNCATE/unbounded DELETE/auth bypass/PII)
   └── analyze_api_blast_radius()         (removed exports/routes + 0-100 blast score)
   │
   ├──────────────────────────────┐
   ▼                              ▼
[Stage 2A] Compliance Auditor   [Stage 2B] Remediation & Test Synthesizer
   SOC2 CC6.1/CC8.1, OWASP,        Concrete fix diffs, PITR rollback runbook,
   CWE Top 25, HIPAA/GDPR PII      and executable Vitest regression assertions
   │                              │
   └──────────────┬───────────────┘
                  ▼
[Stage 3] Release Commander Gatekeeper
   Verdict (APPROVE / CHANGES_REQUESTED / BLOCK)
   + Optional BYOK OpenAI-Compatible Executive Synthesis
   + WebCrypto SHA-256 Signed Attestation + Human-in-the-Loop Operator Sign-Off
```

## Quick Start

```bash
npm install
npm test            # 5/5 Vitest unit & HTTP API tests
npm run typecheck   # Strict TypeScript check
npm run dev         # Local Wrangler preview
npm run deploy      # Deploy to Cloudflare Workers Edge
```

## Live API Endpoints

- `GET /` — Interactive Multi-Agent Control Plane with 4 one-click presets & live SSE DAG visualizer
- `GET /api/health` — Service metadata & agent roster
- `GET /api/presets` — 4 realistic engineering change scenarios
- `POST /api/runs` — Synchronous full 4-agent audit + SHA-256 attestation
- `POST /api/runs/stream` — Real-time Server-Sent Events (SSE) multi-agent trace stream
- `POST /api/runs/:id/decision` — Cryptographically signed human operator gate decision (`APPROVED` / `CHANGES_REQUESTED` / `REJECTED`)

## License

MIT
