# UptimeAgent — Agentic Predictive Maintenance Copilot

**Team Bloopers — Amrita University Coimbatore**

Manufacturing & Industry 4.0 hackathon project. Built with the [NitroStack](https://nitrostack.ai) MCP framework.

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

Built from the **real** [NASA C-MAPSS Turbofan Engine Degradation dataset](https://www.kaggle.com/datasets/behrad3d/nasa-cmaps) (FD001 train split — same content as Kaggle `behrad3d/nasa-cmaps`), not synthetic values. The raw source file is committed at `data/raw/train_FD001.txt`; `scripts/import-real-data.mjs` derives `data/*.json` from it.

- **100 real engines** in the source file, each run in simulation to its actual real failure. We use units **1–15** as `engine-01`…`engine-15`.
- **3 real sensors** — the dataset has 21 simulated sensors and 3 operational settings, but no vibration/accelerometer reading (it's a thermodynamic simulation, not an instrumented physical rig). We picked the 3 sensors with the strongest, most consistent degradation signal across all 100 real engines (empirically measured, not guessed):

  | App name | Real sensor | Meaning | Baseline → real end-of-life |
  |---|---|---|---|
  | `temperature` | sensor 4, T50 | LPT outlet temperature (°R) | 1402.9 → 1428.9 |
  | `pressure` | sensor 11, Ps30 | HPC outlet static pressure (psia) | 47.36 → 48.14 |
  | `rotationalSpeed` | sensor 14, NRc | corrected core speed (rpm) | 8137.4 → 8166.9 |

- **4 engines** (`engine-03`, `engine-07`, `engine-11`, `engine-14`) are exposed through their **full real run**, ending at real failure — genuinely degrading, not fabricated.
- **11 engines** are exposed only through the **first 35% of their real recorded run** — a real early-life slice, chosen because it empirically keeps every sensor's anomaly z-score below the "moderate" threshold (verified per-engine against our own detection algorithm before picking that cutoff). No values are invented; we're just choosing how much of each real run to show.
- Regenerate anytime with `node scripts/import-real-data.mjs` — deterministic given the same source file (only cosmetic metadata like install dates uses a seeded RNG, sensor values are 100% the real file's numbers).

The anomaly/RUL model itself (`src/modules/fleet/fleet.analysis.ts`) is a simple, deterministic z-score-vs-baseline + least-squares trend projection — not real ML, but consistent and defensible: same input always produces the same output, and every threshold is documented in code and calibrated against the real dataset's own statistics.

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
