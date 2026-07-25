# UptimeAgent — Agentic Predictive Maintenance Copilot

**Team Bloopers — Amrita University Coimbatore**

Manufacturing & Industry 4.0 track submission. Built with the [NitroStack](https://nitrostack.ai) MCP framework.

## Problem

Manufacturers typically run one of two maintenance strategies, and both waste money:

- **Reactive maintenance** — fix machines after they fail. Expensive, causes unplanned downtime.
- **Fixed-schedule maintenance** — service machines on a calendar regardless of actual condition. Wasteful when a machine is still healthy.

**Predictive maintenance** — servicing a machine exactly when its sensor data indicates it needs it — solves both, but usually requires a human to notice an anomaly, then separately ask "how bad is it?", then separately ask for a repair recommendation. UptimeAgent removes those manual hops.

## What it does

UptimeAgent is not a passive chatbot wrapped around some data. It's an MCP server exposing three tools designed to be **chained autonomously by an LLM agent** in a single turn:

1. **`analyze_sensor_reading(machineId)`** — pulls recent sensor readings for a machine and compares them against that machine's own healthy baseline (its own early-life cycles). Returns anomaly `true`/`false`, severity (`low`/`moderate`/`high`), and which sensor(s) triggered it.
2. **`predict_failure_window(machineId)`** — fits a linear trend to the machine's recent readings and projects how many cycles/days remain before it crosses a critical threshold, with a confidence level derived from the trend's R².
3. **`generate_work_order(machineId)`** — combines the two analyses above with a maintenance manual lookup to produce a structured ticket: urgency level, issue description, recommended repair action, and estimated remaining life.

Ask the agent *"How's Engine 3 doing?"* and — without being asked three separate questions — it calls `analyze_sensor_reading`, decides from the result whether to call `predict_failure_window`, and if the issue is significant, calls `generate_work_order` to produce an actionable ticket. Tool descriptions explicitly instruct the LLM on when to chain to the next step, and all three tools are marked read-only/non-destructive (`readOnlyHint`) so a chat client doesn't gate the chain behind confirmation prompts.

Every tool also works standalone (each recomputes from the underlying data rather than depending on a previous call), so the agent can jump straight to any step if that's all that's needed.

## Data

Modeled on the schema of the public [NASA C-MAPSS Turbofan Engine Degradation dataset](https://www.kaggle.com/datasets/behrad3d/nasa-cmaps) (Kaggle: `behrad3d/nasa-cmaps`). Since the raw CSV wasn't used directly, `scripts/generate-data.mjs` generates a **seeded, reproducible** synthetic dataset matching that schema:

- 15 engines, cycle-by-cycle readings of temperature, vibration, pressure, and rotational speed
- 4 engines carry an injected non-linear degrading trend toward failure (so anomalies are genuinely detectable)
- 11 engines stay healthy/stable with only sensor noise (so not everything triggers an alert)
- Output committed as static JSON in `data/` — regenerate anytime with `node scripts/generate-data.mjs`

The anomaly/RUL model itself (`src/modules/fleet/fleet.analysis.ts`) is a simple, deterministic z-score-vs-baseline + least-squares trend projection — not real ML, but consistent and defensible: same input always produces the same output, and every threshold is documented in code.

## MCP primitives implemented

| Primitive | Implementation |
|---|---|
| **Resources** | `fleet://machines`, `fleet://sensor-history`, `fleet://maintenance-manual` — bulk read-only reference data |
| **Tools** | `analyze_sensor_reading`, `predict_failure_window`, `generate_work_order` — the chainable agentic core |
| **Prompts** | `diagnose-issue(machineId, question?)` — guided diagnostic conversation starter |
| **Widget** (bonus) | `work-order` — a custom React card (`src/widgets/app/work-order/page.tsx`) rendering the work order ticket, linked via `@Widget('work-order')` on `generate_work_order` |

## How to run

```bash
npm install
npm run dev
```

Then in **NitroStack Studio**: Add Server → Nitro Project tab → open this folder → Studio App Canvas.

- **Tools** page → Execute Tool → try `analyze_sensor_reading` / `predict_failure_window` / `generate_work_order` with `machineId: "engine-03"` (degrading) or `"engine-01"` (healthy)
- **Resources** page → confirm the three `fleet://...` resources load
- **Prompts** page → run `diagnose-issue`
- **AI Chat** → ask *"How's Engine 3 doing?"* and watch it chain the tools autonomously (works best with a stronger model — small/fast models sometimes narrate an action without completing the final chained call)

## Live demo

Deployed on NitroStack Cloud: https://uptimeagent-6a64ec6c-team-bloopers-amrita-university-coimbatore.app.nitrocloud.ai

## Tech stack

TypeScript, [NitroStack](https://nitrostack.ai) (`@nitrostack/core`), Zod, Next.js + `@nitrostack/widgets` for the custom widget.
