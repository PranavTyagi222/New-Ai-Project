# FinWise AI — AI-Powered Financial Decision Intelligence & Digital Twin Platform

**Team Synapse | KIET University | Final ESE Submission**

> FinWise AI does not merely tell users what they spent. It simulates what may happen to their
> financial future when they make different decisions, explains the risks, and helps them choose
> a better financial strategy.

---

## 1. Problem Statement

Students and young professionals make financial commitments — purchases, EMIs, subscriptions —
without any view of the downstream consequences. Traditional expense trackers are retrospective:
they report what already happened. There is no accessible tool that answers *“what happens to my
savings, goals and risk if I make this decision?”* before the decision is made.

## 2. Objectives

1. Move beyond expense tracking to **pre-decision simulation** (a Financial Digital Twin).
2. Combine **deterministic financial calculations** with **context-aware AI explanations** — the AI never invents numbers.
3. Provide complete **personal financial management**: multi-account tracking, internal transfers, category budgets and net-worth intelligence — with transfers never counted as income or spending.
4. Provide an **explainable Financial Health Score** and **risk intelligence** with visible thresholds.
4. Deliver **transaction intelligence**: CSV import, duplicate detection, categorisation, anomaly and recurring-payment detection.
5. Provide **predictive analytics** with honestly-labelled baseline methods and clear data-sufficiency messaging.
6. Produce **personalised, prioritised recommendations** computed from the user's own data.
7. Ship **genuine security controls** (auth, per-user isolation, rate limiting, audit logging, upload validation) and state exactly which controls are not implemented.
8. Present everything through a professional, responsive fintech interface.

## 3. Existing vs Proposed System

| Aspect | Existing system (v1) | Proposed system (v2) |
|---|---|---|
| Scope | Purchase simulator + profile + history | Full decision-intelligence platform (12 modules) |
| Intelligence | 4-scenario simulator, one AI explanation | Health score, risk engine, twin, forecasting, recommendations, copilot |
| Data model | 4 tables | 13 tables (transactions, scenarios, chat, alerts, contributions, assessments, audit) |
| Analytics | 6-month savings table | Chart-based history, forecasts, category analytics, health-score history |
| Transactions | none | CSV pipeline with duplicate/anomaly/recurring detection |
| Automation | none | Rule-based smart alerts stored as in-app notifications |
| Security | JWT + bcrypt | + rate limiting, audit trail, upload validation, verified user isolation |
| UI | Top-nav, 5 pages | Sidebar command-center layout, 15 routes, charts, skeletons, empty states |

## 4. System Architecture

```
React 18 + Vite + Tailwind + Recharts (SPA)
        │  fetch (JWT bearer)
        ▼
FastAPI 2.0 (routers: auth, baseline, decisions, insights, twin,
              transactions, copilot, goals, alerts, reports, security)
        │                     │                        │
        ▼                     ▼                        ▼
SQLAlchemy 2.0        Calculation engines        AI service (Groq)
SQLite (13 tables)     • calculator (Decimal EMI)   • context-only prompts
                      • health score (0–100)       • prompt-injection rules
                      • risk engine (thresholds)   • deterministic offline fallback
                      • digital twin simulator
                      • forecasting (MA + clamped trend)
                      • transaction intelligence
                      • recommendations engine
```

Request flow for every intelligent answer:

```
Authenticated user data → Python calculation engines → validated results
→ compact context → Groq LLM (explanation only) → validated response → UI
```

## 5. Technology Stack

- **Frontend:** React 18, Vite 5, React Router 6, Tailwind CSS 3, Recharts 2, Lucide React.
- **Backend:** Python 3.11+ (verified on 3.14), FastAPI, Pydantic v2, SQLAlchemy 2.0, SQLite.
- **Security:** bcrypt hashing, JWT (HS256), in-memory rate limiting, audit events.
- **AI:** Groq API (optional) with a deterministic offline fallback path.

## 6. Module Descriptions

1. **Dashboard (Command Center)** — income, expenses, surplus, savings, savings rate, commitments, upcoming obligations, emergency-fund status, Financial Health Score orb, income-vs-expense and savings-forecast charts, category spending, goal completion, net-worth and budget snapshot cards, top recommendations.
2. **Accounts & Net Worth** — manually managed bank/savings/current/cash/credit-card/other accounts (masked identifiers only, no credentials), account CRUD with delete safeguards, per-account transaction ledgers, asset and debt distribution, debt-to-asset ratio, daily net-worth snapshots and history chart.
3. **Internal Transfers** — atomic money movement between the user's own accounts with available-balance validation, duplicate-submission blocking, dual ledger rows typed “transfer”, card-payment liability handling and full transfer history. Transfers are excluded from income, expenses, budgets, analytics and net worth by design.
4. **Budget Management** — per-month, per-category limits (custom categories supported), monthly-reset or stored rollover mode, real tracked spending, remaining amount, spending percentage, safe/approaching/over-budget status, capped moving-average category forecasts and budget history.
5. **AI Copilot** — context-aware chat over validated figures, persisted history, suggested questions, offline badge per reply.
6. **Financial Digital Twin** — scenario controls (income change, extra income/expenses, extra recurring obligation, new EMI, emergency expense, upfront/EMI purchase), horizons of 3/6/12/24/36 months, baseline-vs-scenario charts, savings delta, health-score deltas, goal delays, saved scenario comparison, and a net-worth trajectory block sourced from managed accounts (assets, credit-card liabilities, budget envelope floors).
7. **Purchase Decision Intelligence** — five computed scenarios (status quo, upfront, EMI, delayed, lower-cost alternative), comparison charts, affordability/risk per option, recommendation, AI explanation, decision logging.
8. **Risk Intelligence** — 0–100 weighted health score with per-factor points, threshold-based risk indicators with reasons and corrective actions, score history, personalised strategy feed.
9. **Financial Analytics** — monthly aggregates, moving-average + clamped-trend forecasts, cash-flow and savings projections, goal completion prediction, emergency-fund planning, data-sufficiency messaging.
10. **Transaction Intelligence** — CSV upload with preview-before-import, validation, duplicate detection, categorisation, anomaly and recurring-payment detection, search/date/account/category/type/merchant filters, editing and deletion with automatic re-analysis, and CSV export.
11. **Automation Center** — event-driven and scheduled IF/THEN rules with a visual builder, nine ready-made templates, a write-free “Test rule” dry-run, recurring-payment predictions with review/confirm flow, persisted weekly/monthly automated reports (with period-over-period diffs), full execution history with per-run explanations, and impact analytics computed from real records.
12. **Savings Goals & Emergency Fund** — goal CRUD, contributions with history, required-monthly computation, completion estimates, emergency-fund calculator.
13. **Security Center** — account status, authentication details, recent login activity, audit trail, implemented/not-implemented control lists, password change.
14. **Reports** — consolidated overview (health, risk, spending, net worth, budgets, goals, simulations, recommendations) plus summary/transaction CSV export and stored automated reports.
15. **Settings** — financial profile, commitments, goals (with target dates), live surplus preview.

## 7. Database Design (18 tables)

`users`, `financial_profiles` (1:1), `recurring_commitments`, `savings_goals`,
`savings_contributions`, `decision_logs`, `transactions` (with `account_id`,
`transfer_id`, and `txn_type = income | expense | transfer`), `accounts`,
`transfers`, `budgets` (unique per user/month/category), `net_worth_snapshots`
(unique per user/date), `simulation_scenarios`, `chat_messages`, `notifications`,
`risk_assessments`, `automation_rules`, `automation_executions`,
`subscription_reviews`, `generated_reports` — every personal table carries
`user_id` and is queried with an explicit user filter bound to the JWT subject.
Accounts hold only non-sensitive metadata (name, type, institution, masked
identifier, balances, currency); no credentials are stored anywhere.
Schema creation is additive; a startup guard appends new columns, collapses
historical duplicates and creates the unique indexes on existing databases.

## 8. API Summary (all under `/api/v1`, JWT-protected unless noted)

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET|POST /baseline`
- `POST /decisions/simulate`, `POST|GET /decisions/log`
- `GET /insights/summary|health-score|risk|recommendations|analytics|health-history`
- `POST /twin/simulate`, `POST|GET|DELETE /twin/scenarios[/{id}]`
- `POST /transactions/upload`, `POST /transactions/preview`, `GET /transactions`
  (filters: month, txn_type, category, search/merchant, account_id, date_from/date_to,
  anomaly/recurring flags, include_transfers), `GET /transactions/summary`,
  `PATCH|DELETE /transactions/{id}`, `POST /transactions/sample`, `DELETE /transactions/all`
- Accounts & transfers: `GET|POST /accounts`, `GET /accounts/summary`,
  `GET /accounts/net-worth`, `GET|PATCH|DELETE /accounts/{id}`,
  `POST|GET /transfers`
- Budgets: `GET|POST /budgets`, `GET /budgets/overview`, `GET /budgets/history`,
  `PATCH|DELETE /budgets/{id}`
- `POST /copilot/chat`, `GET|DELETE /copilot/history`, `GET /copilot/suggestions`
- `GET|POST|PATCH|DELETE /goals[/{id}]`, `POST|GET /goals/{id}/contributions`,
  `GET /goals/emergency-fund`
- `GET /alerts`, `POST /alerts/refresh`, `POST /alerts/{id}/read`, `POST /alerts/{id}/resolve`, `POST /alerts/read-all`
- Automation engine: `GET|POST /automation/rules`, `PATCH|DELETE /automation/rules/{id}`,
  `POST /automation/rules/{id}/run`, `POST /automation/rules/simulate`,
  `GET /automation/rules/{id}/executions`, `GET /automation/executions`,
  `GET /automation/overview|catalog|scheduler`,
  `GET /automation/templates`, `POST /automation/templates/create`,
  `GET|POST /automation/subscriptions[/sync|/{id}/review]`,
  `GET|POST /automation/reports[/generate|/{id}]`, `POST /automation/evaluate`, `POST /automation/event`
- `GET /reports/overview`, `GET /reports/export/csv?kind=summary|transactions`
- `GET /security/overview`, `POST /security/change-password`

Interactive docs: `http://localhost:8000/docs`.

## 9. Calculation Methodology (deterministic, Decimal-based)

- **EMI (reducing balance):** `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`; zero-interest splits principal equally.
- **Surplus:** income − fixed expenses − recurring commitments.
- **Health Score (weights sum to 100):** savings rate (30, full at ≥20%), emergency coverage (25, full at ≥6 months of essentials), EMI burden (20, full at ≤10% of income), expense ratio (15, full at ≤50%), average goal progress (10). Bands: ≥80 Excellent, ≥65 Good, ≥50 Fair, ≥35 Needs Improvement, else Critical.
- **Risk rules (thresholds stated in-app):** negative surplus; expense ratio >50%/70%; EMI burden >30% of income; emergency coverage <3/<6 months; savings below the user's own buffer; savings rate <10%; goal contributions exceeding surplus.
- **Digital Twin:** month-by-month trajectories in Decimal; one-off hits land in month 1; EMI months consume surplus; goal timelines recompute under scenario surplus; health score and risk classification re-evaluate per scenario.
- **Forecasting:** 3-month moving average blended with a least-squares trend clamped to ±20% of the latest actual; flat profile fallback when fewer than 3 months of history exist.
- **Net worth & budgets:** assets = active non-credit account balances; liabilities = active
  credit-card balances; net worth = assets − liabilities, snapshotted once per day. Internal
  transfers never change net worth or count as income/expense. Budget “spent” = real expense
  transactions for the month per category (transfers excluded); category forecasts are 3-month
  moving averages capped at 1.5× the latest prior actual month.
- **Digital Twin with accounts:** when managed accounts exist, the twin's savings-like asset base
  comes from account balances instead of the stored profile figure, monthly budget limits act as
  an outflow floor when they exceed fixed expenses, and each run reports baseline/scenario
  net-worth-at-horizon values alongside starting credit-card liabilities.
- **Anomaly detection:** category rule (amount > mean + 2.5σ and > 1.75× category mean, ≥4 samples) or global rule (>5× overall median and >3× average expense); recurring charges are excluded. Every flag carries the comparison that fired it.
- **Recurring detection:** normalised descriptions charged in ≥2 distinct months with amounts within a 15% band.

## 10. AI Integration

- Only pre-calculated engine outputs are placed in the prompt; the model is instructed never to invent figures.
- A system prompt blocks embedded instruction-following (prompt-injection resistance) and off-topic requests.
- Without a Groq key — or on any API failure — the deterministic offline engine answers the same question categories with computed numbers. Each reply is badged `Groq LLM explanation` or `Offline engine answer`.

## 11a. Automation Engine Architecture (final)

**Modules** (backend `app/services/automation/`): `context.py` (single financial snapshot
reusing surplus/health/forecast/goal/transaction engines), `conditions.py` (condition registry with
observed-value capture), `actions.py` (action registry), `engine.py` (evaluation, execution,
idempotency, dry-run simulation), `subscriptions.py` (recurring-payment prediction, review/confirm),
`reports_auto.py` (weekly/monthly persisted reports with diffs), `scheduler.py` (in-process scheduler
with a PID lock file), `templates.py` (nine database-backed rule templates). Router:
`app/routers/automation.py`; models: `automation_rules`, `automation_executions`
(with `details_json`), `subscription_reviews`, `generated_reports`.

**Supported triggers** — event-driven: `transaction_imported` (CSV import/sample load),
`transactions_cleared`, `profile_updated` (profile save), `goal_updated` (goal create/edit/delete/
contribution). Scheduled: `weekly` and `monthly` cadences via the scheduler thread.

**Supported conditions** — monthly spending over a limit; savings rate below a threshold; a savings
goal behind schedule; unusual transaction detected; predicted month-end balance below a threshold;
EMI burden over a ceiling; emergency coverage below N months; month-over-month expense increase
over a percentage; budget usage reaching a configured percentage; a single account withdrawal
exceeding an amount; any account balance falling below a threshold; credit-card liability
exceeding a limit; net worth dropping by more than an amount between daily snapshots. Each
condition exposes its observed value, comparison and threshold semantics.

**Supported actions** — generate an alert; generate a savings recommendation; recalculate a goal
contribution (Digital-Twin-verified, surfaced as a recommendation the user applies themselves);
flag an unusual transaction for review; warn about a predicted cash shortage. Actions only create
in-app alerts/recommendations; no money movement, no goal mutation, no external messaging.

**Reliability** — idempotency is enforced at query time (dedupe-key short-circuit) and at the
database level (unique partial index on `automation_executions.dedupe_key` excluding `failed` rows,
plus unique indexes on `notifications(user_id, event_key)` and
`generated_reports(user_id, period_type, period_key)`); concurrent duplicate commits raise
`IntegrityError`, roll back and resolve to the existing execution. Failed executions are exempt
from uniqueness, so they are safely retryable. Engine failures are caught, rolled back and stored
with their error text. Every execution row stores a structured explanation: trigger source,
condition, observed value, threshold, pass/fail, action attempted, action result and timestamp —
rendered in the execution history UI.

**Scheduler** — one daemon thread started in the FastAPI lifespan (`AUTOMATION_INTERVAL_MINUTES`,
default 15) evaluates scheduled rules, subscription due alerts, due weekly/monthly reports and the
alert rules. Duplicate schedulers are prevented in-process and across workers by a PID lock file
(`backend/.automation_scheduler.lock`); an extra worker logs that it runs without scheduling.
**Supported deployment mode: a single uvicorn worker.** The scheduler operates only while the
backend process runs — nothing executes when the application is stopped, and no such claim is made.

**User control & security** — rules, executions, subscriptions and reports are strictly user-scoped
(verified by tests, including foreign goal references and cross-user API access returning 404/401);
rule creation and update validate the complete merged configuration (trigger shape, threshold
bounds per condition type, condition/action compatibility, goal ownership); consequential changes
ask for confirmation in the UI; the full automation lifecycle (create/update/run/delete, template
creation, simulations, evaluations, report generation, subscription reviews) is audit-logged.


## 11. Security Architecture

Implemented and tested: bcrypt hashing; JWT HS256 with expiry; per-user isolation on every personal
record (cross-user reads/mutations return 404 and are covered by automated tests); Pydantic input
validation; SQLAlchemy parameterised queries; CSV validation (extension, 2 MB size cap, UTF-8
encoding, row cap, per-row date/amount checks); in-memory rate limiting (auth and API windows);
audit logging (logins, failed logins, uploads, password changes, scenario saves); safe generic 500
handler; CORS restricted to the configured dev origins; password change with strength rules.

Not implemented (stated in the Security Center UI): MFA, email verification/reset, at-rest database
encryption, outbound alert channels.

## 12. Testing

- Backend suite: **105 passing tests** across calculator, health score, risk engine, twin,
  forecasting, recommendations, CSV/duplicate/anomaly/recurring pipelines and API integration —
  including unauthenticated access (401), cross-user isolation on every personal route, invalid
  inputs, upload rejection and AI fallback behaviour. The automation module contributes 24 tests
  covering rule CRUD and validation paths, trigger evaluation, event wiring, duplicate-execution
  prevention at manual/event/database levels, retryable failures, write-free simulation, template
  rules, execution explanations, impact analytics, subscriptions, reports, scheduler lifecycle and
  lock handling, alert resolution and isolation. The finance-core module contributes 13 tests
  covering account CRUD with masked-identifier enforcement and delete safeguards, net-worth totals,
  ratio, snapshots and monthly change, internal transfers (balance updates, dual transfer ledger
  rows, exclusion from analytics, validation errors, atomic failure non-mutation, duplicate blocking,
  cross-user rejection and credit-card payment liability handling), budgets (lifecycle, duplicate
  conflict, threshold statuses at 70%/100%, forecasts, history, isolation), transaction management
  (account/date/merchant/type filters, editing with account relinking, deletion, preview dry-run
  with duplicate detection, transfer-ledger protection), Digital-Twin account/budget/liability
  integration with net-worth outputs, insights/report net-worth and budget blocks, and the new
  budget/account/credit/net-worth automation triggers including snapshot-based dry-runs.
- Frontend: production `vite build` succeeds (2,129 modules); all 17 routes registered with working
  navigation, loading skeletons, empty and error states, including the new Accounts & Net Worth and
  Budgets pages and the upgraded Transactions management view.
- Live smoke tests exercised login, insights, twin simulation, copilot, transactions, simulator,
  goals, emergency fund, alerts, reports overview, CSV export and security overview against the
  seeded demo account; the demo database was reseeded and inspected to confirm four accounts, one
  transfer with two ledger rows, four budgets, net-worth snapshots, automation rules, executions,
  subscription predictions, stored reports and the transactions account/transfer columns.

Run them yourself:

```powershell
cd backend
py -m pytest tests/ -v

cd ../frontend
npm run build
```

## 13. Known Limitations

- Accounts are manually managed ledgers: balances change only through user edits or internal
  transfers. There is no bank, UPI or statement-feed integration, and none is claimed; only masked
  identifiers are stored — never credentials or full account numbers.
- Credit-card balances are user-maintained outstanding amounts; interest and statement cycles are
  not modelled automatically.
- Net worth covers managed accounts (non-credit balances minus credit-card balances); profile-level
  savings outside the accounts module are intentionally not double-counted once accounts exist.
- Budget rollover mode is stored per budget and surfaced in the UI; arrears are not automatically
  carried between months in calculations, and category forecasts are baseline statistics (capped
  moving averages), not trained models.
- The automation scheduler runs only while the backend process is running, and exactly one worker
  may own the scheduler lock (single-process deployment); evaluations missed while the app is
  stopped are not replayed retroactively.
- Rule actions are advisory: they create alerts/recommendations only and never move money or edit
  goals/accounts — applying recalculations remains an explicit user action.
- Forecasting uses baseline statistics (moving average + clamped trend), not trained ML — accuracy is not claimed.
- Alert evaluation cadence is bounded by the scheduler interval (default 15 minutes) plus immediate
  event-driven runs after relevant data changes.
- SQLite is single-node; PostgreSQL is the path for real deployments.
- Anomalies indicate statistical unusualness, never fraud.
- Simulated twin and automation figures are estimates, not guarantees.

## 14. Future Scope

Trained expense-classification models with evaluation metrics; bank-statement aggregator feeds;
MFA and email flows; PostgreSQL + background scheduler (Celery) for alerting; PDF report export;
household-level multi-user planning.

## 15. Installation & Startup

Prerequisites: Python 3.11+ and Node.js 18+.

```powershell
# 1) Backend dependencies
cd backend
py -m pip install -r requirements.txt
Copy-Item .env.example .env   # optional: add GROQ_API_KEY

# 2) Frontend dependencies
cd ../frontend
npm install

# 3) Seed the demo account (optional but recommended)
cd ../backend
py seed_demo.py            # add --reset to recreate it

# 4) Start backend (terminal 1)
py -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 5) Start frontend (terminal 2)
cd ../frontend
npm run dev
```

Or use the provided `start_backend.ps1` / `start_frontend.ps1` scripts.
Backend: http://localhost:8000 (docs at `/docs`) · Frontend: http://localhost:5173

Environment variables: see `backend/.env.example`. The app is fully functional without a Groq key.

## 16. Demo Account & Demonstration Sequence

Demo credentials (after running `py seed_demo.py`): **demo@finwise.ai / Demo@1234** —
preloaded with a profile, commitments, two goals, 211 labelled sample transactions spanning seven
months (including recurring payments and one deliberate anomaly), four managed accounts (bank,
savings, cash wallet, credit card) with a completed internal transfer and its two ledger rows,
four current-month category budgets, net-worth snapshots, automation rules (spending cap, savings
rate floor, budget breach), subscription predictions, decision history, alerts and stored
automated reports.

Suggested 8-minute demonstration:

1. **Landing → Login** with the demo account.
2. **Dashboard** — health orb (score, factor bars), surplus, emergency fund, net-worth and budget snapshot cards, charts, recommendations.
3. **Accounts & Net Worth** — four seeded accounts (bank, savings, cash, credit card), asset/debt distribution, net-worth history, the seeded internal transfer, and a live transfer between two accounts showing both balances move while analytics stay unchanged.
4. **Budgets** — current-month category limits with spent/remaining/forecast and status badges; cross a 70% threshold live by editing a transaction amount.
5. **Transactions** — preview-then-import a CSV, filters (account, date range, merchant, type), anomaly badges and reasons, edit/delete with automatic re-analysis.
6. **Analytics** — history vs forecast charts, goal prediction, methodology notes.
7. **Digital Twin** — run `income −15%`, add a ₹40,000 EMI @12% and a ₹20,000 emergency; show baseline-vs-scenario divergence, health-score deltas, goal delay and the net-worth trajectory card; save the scenario.
8. **Purchase Simulator** — ₹90,000 bike on 12-month EMI; show five scenarios, charts, recommendation and AI explanation; record the decision.
9. **AI Copilot** — ask “How much can I save in six months?” and “What happens if my salary decreases?”; note the offline/AI badge.
10. **Automation Center** — add rules from templates (including Budget Breach Monitor, Low Balance Guard and Credit Limit Monitor), run “Test rule” dry-runs, inspect execution explanations and impact analytics, review detected subscriptions, and open stored automated reports.
11. **Risk Intelligence → Reports → Security Center** — explainable indicators, CSV export, automated report diffs, net-worth/budget report blocks, and the honest implemented/not-implemented control lists.

---

**Disclaimer:** educational project — financial scenario analysis, not professional financial advice.
