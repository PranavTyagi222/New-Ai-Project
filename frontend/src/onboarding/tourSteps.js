/**
 * FinWise AI — Tour Step Configuration
 *
 * Each step has:
 *   key        – unique identifier used for progress tracking
 *   module     – the tutorial module this step belongs to (matches progress keys)
 *   route      – frontend path to navigate to before showing this step
 *   target     – data-tour attribute selector on the DOM element to highlight
 *   title      – tooltip heading
 *   content    – explanation (supports plain text)
 *   placement  – preferred tooltip position: top | bottom | left | right | center
 *   isActivity – true means the user must perform an action (not just read)
 *   activityHint – instruction shown when isActivity is true
 */

export const TOUR_MODULES = [
  'welcome',
  'dashboard',
  'accounts',
  'transactions',
  'budgets',
  'goals',
  'simulator',
  'twin',
  'risk',
  'analytics',
  'copilot',
  'automation',
  'reports',
  'security',
  'settings',
]

export const TOUR_STEPS = [
  // ── Dashboard ──────────────────────────────────────────────────────────────
  {
    key: 'dashboard_overview',
    module: 'dashboard',
    route: '/dashboard',
    target: 'dashboard-header',
    title: 'Your Financial Command Centre',
    content:
      'The Dashboard is your starting point. It shows your income, expenses, monthly surplus, current savings, Financial Health Score and actionable recommendations — all computed live from your stored data.',
    placement: 'bottom',
  },
  {
    key: 'dashboard_health_orb',
    module: 'dashboard',
    route: '/dashboard',
    target: 'health-orb',
    title: 'Financial Health Score',
    content:
      'This orb scores your overall financial health from 0 to 100 using five weighted factors: savings rate (30 pts), emergency fund coverage (25 pts), EMI burden (20 pts), expense ratio (15 pts) and goal progress (10 pts). The colour and pulse intensity change with your score. Each factor card below shows exactly how many points it contributes.',
    placement: 'right',
  },
  {
    key: 'dashboard_stats',
    module: 'dashboard',
    route: '/dashboard',
    target: 'dashboard-stat-row',
    title: 'Key Financial Figures',
    content:
      'Four cards show your monthly income, total expenses, monthly surplus and current savings. These numbers come directly from your financial profile in Settings — set up your profile first to see real figures here.',
    placement: 'bottom',
  },
  {
    key: 'dashboard_net_worth',
    module: 'dashboard',
    route: '/dashboard',
    target: 'dashboard-net-worth',
    title: 'Net Worth & Budgets',
    content:
      'Once you add accounts, your net worth (assets minus credit-card liabilities) and current-month budget progress appear here. This keeps your complete financial picture in one place.',
    placement: 'top',
  },
  {
    key: 'dashboard_charts',
    module: 'dashboard',
    route: '/dashboard',
    target: 'dashboard-charts',
    title: 'Visual Analytics',
    content:
      'Charts show income vs expenses from your imported transactions, a six-month savings forecast, category spending breakdown and goal completion progress. These are always based on real data — never invented.',
    placement: 'top',
  },

  // ── Accounts ───────────────────────────────────────────────────────────────
  {
    key: 'accounts_intro',
    module: 'accounts',
    route: '/accounts',
    target: 'accounts-page-header',
    title: 'Multi-Account Management',
    content:
      'Manage all your financial accounts in one place: bank accounts, savings accounts, cash wallets and credit cards. Only non-sensitive information is stored — a masked identifier like "HDFC ••4821", never full account numbers or PINs.',
    placement: 'bottom',
  },
  {
    key: 'accounts_add',
    module: 'accounts',
    route: '/accounts',
    target: 'accounts-add-btn',
    title: 'Add Your First Account',
    content:
      'Click "New account" to add an account. Choose the type (bank, savings, current, cash, credit card or other), give it a name, optionally a masked identifier and an opening balance. The opening balance becomes the starting point for tracking.',
    placement: 'left',
    isActivity: true,
    activityHint: 'Try adding a "Salary Bank" account with account type "bank" and an opening balance of ₹10,000.',
  },
  {
    key: 'accounts_transfer',
    module: 'accounts',
    route: '/accounts',
    target: 'accounts-transfer-btn',
    title: 'Internal Transfers',
    content:
      'Move money between your own accounts using the "Internal transfer" button. Transfers update both balances atomically and are excluded from income, expenses and budgets — they never change your net worth.',
    placement: 'left',
  },
  {
    key: 'accounts_net_worth',
    module: 'accounts',
    route: '/accounts',
    target: 'accounts-net-worth-chart',
    title: 'Net Worth History',
    content:
      'Net worth = active non-credit balances − credit-card outstanding balances. FinWise records a daily snapshot whenever balances change, letting you track how your wealth grows over time.',
    placement: 'top',
  },

  // ── Transactions ───────────────────────────────────────────────────────────
  {
    key: 'transactions_intro',
    module: 'transactions',
    route: '/transactions',
    target: 'transactions-page-header',
    title: 'Transaction Intelligence',
    content:
      'The Transactions page processes your bank statements. It automatically categorises spending (groceries, dining, transport…), detects unusual amounts, identifies recurring payments and links transactions to your accounts.',
    placement: 'bottom',
  },
  {
    key: 'transactions_import',
    module: 'transactions',
    route: '/transactions',
    target: 'transactions-import-btn',
    title: 'Import a CSV Statement',
    content:
      'Download a CSV from your bank\'s website and import it here. FinWise validates every row, skips duplicates automatically and reports invalid rows clearly. Use "Preview CSV" first to see what would be imported before anything is saved.',
    placement: 'left',
    isActivity: true,
    activityHint: 'Click "Preview CSV" or "Load sample data" to explore the import pipeline with safe, clearly-labelled test data.',
  },
  {
    key: 'transactions_filters',
    module: 'transactions',
    route: '/transactions',
    target: 'transactions-filters',
    title: 'Search & Filter',
    content:
      'Filter by month, type (income or expense), category, account, merchant name or date range. The anomaly and recurring flags let you quickly find unusual charges or find subscription expenses detected across multiple months.',
    placement: 'bottom',
  },
  {
    key: 'transactions_edit',
    module: 'transactions',
    route: '/transactions',
    target: 'transactions-table',
    title: 'Edit & Delete Transactions',
    content:
      'Click the pencil icon on any transaction to change its description, category, date, type or linked account. Changes trigger re-analysis so anomaly and recurring flags stay accurate. Internal transfer rows are protected and can only be removed by deleting the underlying transfer.',
    placement: 'top',
  },

  // ── Budgets ────────────────────────────────────────────────────────────────
  {
    key: 'budgets_intro',
    module: 'budgets',
    route: '/budgets',
    target: 'budgets-page-header',
    title: 'Monthly Budget Management',
    content:
      'Set per-category spending limits for any month. FinWise computes "spent" from your real tracked transactions (never guessed), shows remaining budget, a capped forecast and a colour-coded status: safe, approaching (≥70%) or over budget.',
    placement: 'bottom',
  },
  {
    key: 'budgets_add',
    module: 'budgets',
    route: '/budgets',
    target: 'budgets-add-btn',
    title: 'Create a Budget',
    content:
      'Click "New budget", choose a category (dining, groceries, shopping…) or type a custom name, set a monthly limit and optionally enable rollover. The automation engine can alert you at any usage threshold you configure.',
    placement: 'left',
    isActivity: true,
    activityHint: 'Create a "dining" budget with a limit of ₹3,000 for the current month.',
  },
  {
    key: 'budgets_overview',
    module: 'budgets',
    route: '/budgets',
    target: 'budgets-overview-cards',
    title: 'Budget Progress Cards',
    content:
      'Each card shows spent, remaining, spending percentage, a forecast (3-month moving average capped at 1.5× the latest actual) and a status badge. Use the month selector at the top right to view any past month.',
    placement: 'top',
  },

  // ── Goals ──────────────────────────────────────────────────────────────────
  {
    key: 'goals_intro',
    module: 'goals',
    route: '/goals',
    target: 'goals-page-header',
    title: 'Savings Goals',
    content:
      'Create named savings goals with a target amount, a current saved amount and a monthly contribution. FinWise calculates how many months you need at the current pace and when the goal will complete. The Digital Twin can show how decisions would delay a goal.',
    placement: 'bottom',
  },
  {
    key: 'goals_add',
    module: 'goals',
    route: '/goals',
    target: 'goals-add-btn',
    title: 'Create a Goal',
    content:
      'Click "New goal". Give it a name (e.g. "Emergency Fund Top-up"), set a target, how much you\'ve saved already and a monthly contribution. Optionally add a target date — FinWise will then tell you if the pace is enough to hit it.',
    placement: 'left',
    isActivity: true,
    activityHint: 'Create a "Japan Trip" goal with a target of ₹1,00,000 and ₹5,000/month.',
  },
  {
    key: 'goals_emergency',
    module: 'goals',
    route: '/goals',
    target: 'goals-emergency-fund',
    title: 'Emergency Fund Calculator',
    content:
      'The emergency fund section shows the recommended target (6× your monthly essential expenses), your current fund, the gap, and how long it will take to close at your current surplus. Personal finance guidance treats 6 months of runway as the safety standard.',
    placement: 'top',
  },
  {
    key: 'goals_contribute',
    module: 'goals',
    route: '/goals',
    target: 'goals-contribute-btn',
    title: 'Log a Contribution',
    content:
      'The piggy-bank icon on a goal card opens a contribution form. Recording a contribution immediately increases the saved amount and recalculates the completion timeline. All contributions are stored and shown in contribution history.',
    placement: 'right',
  },

  // ── Purchase Simulator ─────────────────────────────────────────────────────
  {
    key: 'simulator_intro',
    module: 'simulator',
    route: '/simulator',
    target: 'simulator-page-header',
    title: 'Purchase Decision Intelligence',
    content:
      'Before spending money, run a simulation. FinWise compares five strategies — Status Quo, Upfront Payment, EMI Plan, Delayed Purchase and a Lower-Cost Alternative — using your real income, expenses and savings.',
    placement: 'bottom',
  },
  {
    key: 'simulator_form',
    module: 'simulator',
    route: '/simulator',
    target: 'simulator-form',
    title: 'Enter Purchase Details',
    content:
      'Enter the item name, price and payment type. If you choose EMI, also enter the tenure (months) and annual interest rate. Zero interest produces a no-cost equal split; any positive rate uses the standard reducing-balance formula.',
    placement: 'right',
    isActivity: true,
    activityHint: 'Try simulating a ₹50,000 laptop on a 12-month EMI at 12% interest.',
  },
  {
    key: 'simulator_results',
    module: 'simulator',
    route: '/simulator',
    target: 'simulator-results',
    title: 'Understanding Scenario Results',
    content:
      'Each scenario card shows monthly surplus after the purchase, cash buffer remaining, total interest (for EMI), goal delay in days and an affordability risk label (Low / Medium / High / Very High). The recommended scenario is highlighted with a green banner.',
    placement: 'top',
  },
  {
    key: 'simulator_decision',
    module: 'simulator',
    route: '/simulator',
    target: 'simulator-decision',
    title: 'Record Your Decision',
    content:
      'After reviewing the analysis, choose Proceed, Modify Plan, Delay or Skip. Recording your decision saves it to Decision History so you can review your past choices and see patterns in your spending behaviour.',
    placement: 'top',
  },

  // ── Digital Twin ───────────────────────────────────────────────────────────
  {
    key: 'twin_intro',
    module: 'twin',
    route: '/twin',
    target: 'twin-page-header',
    title: 'Financial Digital Twin',
    content:
      'The Digital Twin is FinWise\'s signature feature. It simulates what happens to your financial future under different "what-if" scenarios — income changes, new EMIs, emergency expenses, purchases — without changing your real stored profile.',
    placement: 'bottom',
  },
  {
    key: 'twin_controls',
    module: 'twin',
    route: '/twin',
    target: 'twin-controls',
    title: 'Set Scenario Assumptions',
    content:
      'Adjust income change %, add extra income or expenses, model a new EMI (enter amount, tenure and interest rate), simulate an emergency expense or a purchase. Choose a horizon from 3 to 36 months.',
    placement: 'right',
    isActivity: true,
    activityHint: 'Try a 15% income cut combined with a ₹30,000 emergency expense. Click "Run simulation".',
  },
  {
    key: 'twin_comparison',
    module: 'twin',
    route: '/twin',
    target: 'twin-chart',
    title: 'Baseline vs Scenario Chart',
    content:
      'The solid line is your real financial projection; the dashed line is the scenario. Watch how the gap widens month by month. The cards below show savings delta, health-score impact, goal delays and net-worth change.',
    placement: 'top',
  },
  {
    key: 'twin_save',
    module: 'twin',
    route: '/twin',
    target: 'twin-save',
    title: 'Save & Compare Scenarios',
    content:
      'Give the scenario a name and click Save. Up to as many scenarios as you like can be stored and compared from the Saved scenarios panel at the bottom of the page.',
    placement: 'top',
  },

  // ── Risk Intelligence ──────────────────────────────────────────────────────
  {
    key: 'risk_intro',
    module: 'risk',
    route: '/risk',
    target: 'risk-page-header',
    title: 'Explainable Risk Intelligence',
    content:
      'The Risk page breaks down your Financial Health Score factor by factor and lists every threshold-based risk indicator that fired, along with the exact reason it fired and a corrective action. Nothing is a black box here.',
    placement: 'bottom',
  },
  {
    key: 'risk_indicators',
    module: 'risk',
    route: '/risk',
    target: 'risk-indicators',
    title: 'Risk Indicators',
    content:
      'Each indicator states: what was measured (e.g. "expense ratio is 72%"), what threshold it crossed (e.g. "> 70%"), the severity (info, warning, high, critical) and a recommended action. Fixing the highest-severity indicator improves your score the most.',
    placement: 'right',
  },
  {
    key: 'risk_recommendations',
    module: 'risk',
    route: '/risk',
    target: 'risk-recommendations',
    title: 'Personalised Strategy',
    content:
      'Below the indicators, FinWise generates ranked recommendations based entirely on your own data: surplus amount, goal pace, category spending and emergency fund coverage. Each recommendation includes estimated financial impact and a next action.',
    placement: 'top',
  },

  // ── Analytics ─────────────────────────────────────────────────────────────
  {
    key: 'analytics_intro',
    module: 'analytics',
    route: '/analytics',
    target: 'analytics-page-header',
    title: 'Predictive Financial Analytics',
    content:
      'FinWise uses a 3-month moving average blended with a clamped linear trend to forecast income, expenses and savings up to 6 months ahead. When fewer than 3 months of history exist, the forecast falls back to your stored profile figures — this is always clearly labelled.',
    placement: 'bottom',
  },
  {
    key: 'analytics_history',
    module: 'analytics',
    route: '/analytics',
    target: 'analytics-history-chart',
    title: 'Historical Trends',
    content:
      'The first chart shows your actual monthly income and expenses from imported transactions. Import more statements to build richer history and improve forecast accuracy.',
    placement: 'right',
  },
  {
    key: 'analytics_forecast',
    module: 'analytics',
    route: '/analytics',
    target: 'analytics-forecast-chart',
    title: 'Cash-Flow Forecast',
    content:
      'Forecast bars show expected income and expenses for the next six months. The area chart below shows projected savings. These are estimates based on observable patterns — not guarantees.',
    placement: 'top',
  },

  // ── AI Copilot ─────────────────────────────────────────────────────────────
  {
    key: 'copilot_intro',
    module: 'copilot',
    route: '/copilot',
    target: 'copilot-page-header',
    title: 'AI Financial Copilot',
    content:
      'The Copilot answers financial questions using your actual data. It never invents numbers: your surplus, health score, risk indicators and transaction categories are computed first by the calculation engines, then sent to the AI as context. Even without an AI API key, the offline engine provides computed answers.',
    placement: 'bottom',
  },
  {
    key: 'copilot_chat',
    module: 'copilot',
    route: '/copilot',
    target: 'copilot-input',
    title: 'Ask a Financial Question',
    content:
      'Type a question in natural language. Good examples: "Can I afford a ₹30,000 purchase?", "How can I improve my health score?", "What happens if my salary drops 20%?". The badge on each reply shows whether the answer came from the Groq AI or the offline computation engine.',
    placement: 'top',
    isActivity: true,
    activityHint: 'Ask: "How much can I save in six months?" and read the answer.',
  },
  {
    key: 'copilot_suggestions',
    module: 'copilot',
    route: '/copilot',
    target: 'copilot-suggestions',
    title: 'Suggested Questions',
    content:
      'The right panel shows context-aware suggested questions generated from your profile state — if you have goals, one suggestion will be about the primary goal. Click any suggestion to send it instantly.',
    placement: 'left',
  },

  // ── Automation ─────────────────────────────────────────────────────────────
  {
    key: 'automation_intro',
    module: 'automation',
    route: '/automation',
    target: 'automation-page-header',
    title: 'Automation & Smart Alerts',
    content:
      'The Automation Center lets you define IF/THEN rules that fire when financial conditions change. Rules run event-driven (after transactions change, goals update, or profile saves) and on a schedule (weekly or monthly) while the backend is running.',
    placement: 'bottom',
  },
  {
    key: 'automation_templates',
    module: 'automation',
    route: '/automation',
    target: 'automation-template-select',
    title: 'Ready-Made Templates',
    content:
      'Nine templates are available out of the box: Spending Limit Guard, Savings Rate Protector, EMI Risk Monitor, Emergency Fund Guardian, Savings Goal Progress Monitor, Cash Flow Shortage Warning, Budget Breach Monitor, Low Balance Guard and Credit Limit Monitor. Click a template to create a real database-backed rule instantly.',
    placement: 'bottom',
    isActivity: true,
    activityHint: 'Select "Budget Breach Monitor" from the template picker to create your first automation rule.',
  },
  {
    key: 'automation_rules',
    module: 'automation',
    route: '/automation',
    target: 'automation-rules-list',
    title: 'Understanding IF / THEN Rules',
    content:
      'Each rule card shows the condition (IF) on the left and the action (THEN) on the right. Use the ▶ button to run a rule manually, the ⏸ button to pause it, the ⚡ button to test it without executing, and the pencil icon to edit the threshold or schedule.',
    placement: 'top',
  },
  {
    key: 'automation_history',
    module: 'automation',
    route: '/automation',
    target: 'automation-executions-tab',
    title: 'Execution History',
    content:
      'Switch to the Executions tab to see every evaluation: when it ran, whether the condition was met, the observed vs threshold values and the action result. Click "Why" on any row for the full structured explanation.',
    placement: 'top',
  },

  // ── Reports ────────────────────────────────────────────────────────────────
  {
    key: 'reports_intro',
    module: 'reports',
    route: '/reports',
    target: 'reports-page-header',
    title: 'Reports',
    content:
      'The Reports page consolidates your health score, risk classification, monthly spending, net worth, budget summary, goals and purchase simulation history into one view. You can export transactions or a full summary as a CSV, and view stored automated weekly/monthly reports with period-over-period diffs.',
    placement: 'bottom',
  },
  {
    key: 'reports_export',
    module: 'reports',
    route: '/reports',
    target: 'reports-export-btns',
    title: 'Export Your Data',
    content:
      'Two CSV exports are available: a full transaction ledger (every row with date, description, amount, type, category and account) and a summary CSV (health score, spending by category, recommendations). These are real downloads from your stored data.',
    placement: 'left',
  },

  // ── Security ───────────────────────────────────────────────────────────────
  {
    key: 'security_intro',
    module: 'security',
    route: '/security',
    target: 'security-page-header',
    title: 'Security Center',
    content:
      'The Security Center shows what security controls are actually implemented (bcrypt hashing, JWT, per-user data isolation, rate limiting, audit logging, input validation, upload restrictions) and states honestly what is not (MFA, email verification, at-rest encryption). This transparency is intentional.',
    placement: 'bottom',
  },
  {
    key: 'security_password',
    module: 'security',
    route: '/security',
    target: 'security-password-form',
    title: 'Change Your Password',
    content:
      'Enter your current password and a new password of at least 8 characters mixing letters and numbers. The change is verified against the bcrypt hash — no reset email is involved.',
    placement: 'right',
  },

  // ── Settings ───────────────────────────────────────────────────────────────
  {
    key: 'settings_intro',
    module: 'settings',
    route: '/settings',
    target: 'settings-page-header',
    title: 'Settings — Your Financial Profile',
    content:
      'Settings is where you tell FinWise about yourself: your monthly income, fixed expenses (rent, utilities, food), savings balance and minimum safety buffer. Everything in every other module — health score, risk rules, Digital Twin baselines, Copilot context — is recomputed immediately when you save here.',
    placement: 'bottom',
  },
  {
    key: 'settings_commitments',
    module: 'settings',
    route: '/settings',
    target: 'settings-commitments',
    title: 'Recurring Commitments',
    content:
      'Add every fixed monthly outflow: EMIs (car loan, home loan), subscriptions (Netflix, Spotify), gym memberships. Classify each as "EMI", "Subscription" or "Other". The EMI commitment total drives the EMI Burden factor in your health score.',
    placement: 'right',
    isActivity: true,
    activityHint: 'Add a recurring commitment — for example a ₹2,000/month "Gym membership" categorised as "Other".',
  },
  {
    key: 'settings_save',
    module: 'settings',
    route: '/settings',
    target: 'settings-save-btn',
    title: 'Save Your Profile',
    content:
      'Click "Save all changes" at the bottom. The live preview at the top of the page shows your monthly surplus in real time as you type. After saving, return to the Dashboard to see your updated Financial Health Score and risk indicators.',
    placement: 'top',
  },
]

/**
 * Returns tour steps filtered to a single module.
 * Used when launching an individual module tutorial.
 */
export function stepsForModule(moduleKey) {
  return TOUR_STEPS.filter(s => s.module === moduleKey)
}

/**
 * Module metadata used by the Help Library.
 */
export const MODULE_HELP = {
  dashboard: {
    icon: 'LayoutDashboard',
    label: 'Dashboard',
    description:
      'Your financial command centre — health score, surplus, emergency fund, net worth, charts and top recommendations.',
    tips: [
      'Set up your financial profile in Settings first — the dashboard pulls every figure from there.',
      'The Health Score orb changes colour as your score improves.',
      'Hover over any chart bar or point to see the exact figure.',
      'Net worth and budget cards only appear after you add accounts or budgets.',
    ],
    faqs: [
      { q: 'Why does the dashboard say "set up your profile"?', a: 'FinWise needs your income and expenses before it can compute any metrics. Open Settings and fill in your monthly income and fixed expenses.' },
      { q: 'Why is my health score low?', a: 'Open Risk Intelligence to see the exact factors dragging the score down. Each factor shows the measured value, the threshold and a corrective action.' },
      { q: 'How often does the forecast update?', a: 'The savings forecast recalculates every time you open the dashboard using your latest transaction history.' },
    ],
    commonMistakes: [
      'Not updating the profile after a salary change — the surplus and health score will be stale.',
      'Ignoring the emergency fund card — FinWise prioritises this above all other saving goals.',
    ],
  },
  accounts: {
    icon: 'Wallet',
    label: 'Accounts & Net Worth',
    description:
      'Manually managed accounts — bank, savings, cash, credit cards. Tracks balances, internal transfers and daily net worth.',
    tips: [
      'Use masked identifiers like "HDFC ••4821" — never your full account number.',
      'Mark credit cards as "credit_card" type so their balance is counted as a liability.',
      'An internal transfer does not change net worth — it moves money between buckets.',
      'Open an account\'s detail view to see all transactions linked to it.',
    ],
    faqs: [
      { q: 'Why can\'t I delete an account?', a: 'The account has linked transactions. Unlink or delete those first (or just deactivate the account instead of deleting it).' },
      { q: 'Does FinWise connect to my real bank?', a: 'No. FinWise only stores information you enter manually. No bank, UPI or payment-network integration exists.' },
      { q: 'Why didn\'t net worth change after a transfer?', a: 'That\'s correct — a transfer moves money between your own accounts and therefore does not change total net worth.' },
    ],
    commonMistakes: [
      'Adding the same account twice under different names.',
      'Entering the full account number in the identifier field.',
    ],
  },
  transactions: {
    icon: 'ListTree',
    label: 'Transactions',
    description:
      'CSV import pipeline with duplicate detection, categorisation, anomaly and recurring payment detection. Full search and filter.',
    tips: [
      'Always use "Preview CSV" first — it shows exactly what would be imported without saving anything.',
      'The anomaly detector flags amounts that are 2.5× above the category standard deviation.',
      'Recurring payments are detected when the same merchant charges you in 2+ distinct months.',
      'You can edit category, description, amount, date and linked account on any transaction.',
    ],
    faqs: [
      { q: 'Why are some transactions marked as duplicates?', a: 'FinWise compares date, amount and description. If a matching row already exists, it is skipped.' },
      { q: 'Why are transfer rows read-only?', a: 'Transfer ledger rows are managed by the transfer engine — edit them via Accounts → Internal transfer.' },
      { q: 'Why is a normal charge flagged as anomalous?', a: 'The flag fires when an amount is statistically unusual relative to the category history. You can safely ignore it if the charge was expected.' },
    ],
    commonMistakes: [
      'Importing without previewing — leading to unexpected categorisations.',
      'Deleting a sample data transaction expecting it to reload — use the "Clear all" then "Load sample data" buttons.',
    ],
  },
  budgets: {
    icon: 'PiggyBank',
    label: 'Budgets',
    description:
      'Monthly per-category spending limits with real tracked spending, forecasts and automation triggers.',
    tips: [
      'Create budgets for your biggest spending categories first (dining, groceries, shopping).',
      'The forecast uses the last 3 months of data — import statements to get better forecasts.',
      'Automation rules can alert you at 70%, 80% or any percentage threshold you choose.',
      'Use the month picker at the top to review past months.',
    ],
    faqs: [
      { q: 'Why is "spent" showing zero even though I have transactions?', a: 'Transactions must be categorised to match the budget category. Check whether the category name in the budget matches the category assigned to your transactions.' },
      { q: 'What does "rollover" mean?', a: 'It is a configuration label stored with the budget. The current implementation stores the rollover flag and displays it — apply rollover accounting manually in the next month\'s budget limit.' },
    ],
    commonMistakes: [
      'Naming a budget "Food" when transactions are categorised as "groceries" — the spend total will show zero.',
    ],
  },
  goals: {
    icon: 'Target',
    label: 'Savings Goals',
    description:
      'Named savings goals with target amounts, monthly contributions, optional deadlines and contribution history.',
    tips: [
      'Set a target date to unlock deadline-pace analysis — FinWise will tell you if you\'re behind.',
      'Log individual contributions to track exact progress and see contribution history.',
      'The emergency fund calculator targets 6× your monthly essential expenses.',
      'Automation can recalculate goal contributions when the goal falls behind schedule.',
    ],
    faqs: [
      { q: 'Why does the completion date keep changing?', a: 'The projected date is recomputed every time from the current saved amount and contribution — it updates as you log contributions.' },
      { q: 'Can I pause a goal?', a: 'Set is_active to false by editing the goal. Inactive goals are excluded from health score calculations.' },
    ],
    commonMistakes: [
      'Setting an unrealistically high contribution that exceeds the monthly surplus — the automation engine will flag this.',
    ],
  },
  simulator: {
    icon: 'Calculator',
    label: 'Purchase Simulator',
    description:
      'Compares five payment strategies before you spend: status quo, upfront, EMI, delayed and lower-cost alternative.',
    tips: [
      'Set up your financial profile in Settings first — the simulation uses your real income and savings.',
      'The recommended scenario is determined purely by affordability risk and total interest cost.',
      'The 6-month projection table shows how savings evolve month by month under the recommended strategy.',
      'Record your decision to build a history you can review later.',
    ],
    faqs: [
      { q: 'Why does the simulation require a profile?', a: 'The engine needs your income, expenses and savings to compute surplus and affordability. Add these in Settings.' },
      { q: 'Is the AI explanation always accurate?', a: 'The AI explains the numbers computed by the Python engine — it never invents new figures. If no Groq key is set, the offline engine provides a deterministic explanation instead.' },
    ],
    commonMistakes: [
      'Entering an annual interest rate when it should be monthly (or vice versa) — the field expects annual rate % per year.',
    ],
  },
  twin: {
    icon: 'GitBranch',
    label: 'Digital Twin',
    description:
      'Simulates your financial future under what-if scenarios — income changes, new EMIs, emergency expenses — without touching real data.',
    tips: [
      'The baseline uses your real profile; managed-account balances replace the profile savings figure when accounts exist.',
      'Monthly budget totals act as an outflow floor when they exceed fixed expenses.',
      'Save a scenario to compare it against future simulations.',
      'The net-worth trajectory card shows how credit-card liabilities affect long-term wealth.',
    ],
    faqs: [
      { q: 'Why is the baseline savings different from my profile savings?', a: 'When you have managed accounts, FinWise uses the total of your active non-credit account balances as the savings baseline — this reflects your real ledger.' },
      { q: 'Can I test salary increases too?', a: 'Yes — enter a positive income_change_pct value (e.g. +15 for a 15% raise).' },
    ],
    commonMistakes: [
      'Forgetting to click "Run simulation" after changing assumptions.',
    ],
  },
  risk: {
    icon: 'ShieldAlert',
    label: 'Risk Intelligence',
    description:
      'Explainable financial risk engine — every indicator states the threshold that fired, the measured value, the severity and a corrective action.',
    tips: [
      'Fix the highest-severity indicator first for the fastest score improvement.',
      'The methodology note at the bottom explains every threshold in plain language.',
      'Health score history lets you see how your score has changed over time.',
    ],
    faqs: [
      { q: 'Is the risk score a machine-learning model?', a: 'No — it is a documented, deterministic threshold model. Every factor is fully reproducible from your stored data.' },
      { q: 'Why is my EMI burden showing 0% when I have commitments?', a: 'Only commitments categorised as "EMI" count toward the EMI burden factor. Check Settings → Recurring commitments.' },
    ],
    commonMistakes: [
      'Assuming a "medium" risk rating means the finances are fine — read the indicators to find the specific factor that is elevated.',
    ],
  },
  analytics: {
    icon: 'LineChart',
    label: 'Financial Analytics',
    description:
      'Predictive analytics using 3-month moving averages and clamped trends. Honest data-sufficiency messaging.',
    tips: [
      'Import at least 3 months of transaction history for statistical forecasting to activate.',
      'The forecast basis label tells you whether the forecast is statistics-driven or a flat profile assumption.',
      'Goal completion prediction uses the average forecast net cash flow, not your stated contribution.',
    ],
    faqs: [
      { q: 'Why does the forecast say "flat assumption"?', a: 'You need at least 3 months of transaction data for the statistical engine to activate. Import more statements.' },
    ],
    commonMistakes: [
      'Treating the forecast as a guarantee — it is a statistical estimate based on past behaviour.',
    ],
  },
  copilot: {
    icon: 'Sparkles',
    label: 'AI Copilot',
    description:
      'Context-aware financial guidance. Groq LLM when configured; deterministic offline engine as fallback. Never invents numbers.',
    tips: [
      'The Copilot works without an AI key — the offline engine provides computed answers.',
      'Ask about affordability, goal timelines, expense reduction, income shocks or risk.',
      'The badge on each reply tells you whether the AI or the offline engine answered.',
      'Chat history is persisted — use "Clear history" if you want a fresh start.',
    ],
    faqs: [
      { q: 'How do I add an AI key?', a: 'Add GROQ_API_KEY=your_key to backend/.env and restart the backend. See the README for the env variable reference.' },
      { q: 'Is the Copilot making up numbers?', a: 'No. Financial figures come from the calculation engines first; the Copilot only explains them.' },
    ],
    commonMistakes: [
      'Asking very general questions unrelated to your data — the Copilot is best for questions grounded in your specific financial situation.',
    ],
  },
  automation: {
    icon: 'BellRing',
    label: 'Automation Center',
    description:
      'Event-driven and scheduled IF/THEN rules with nine templates, dry-run testing, subscription predictions and automated reports.',
    tips: [
      'Use templates first — they create validated, working rules instantly.',
      'Always test a new rule with the ⚡ button before saving — it shows the observed value vs your threshold.',
      'Execution history shows the exact reason every rule fired or was skipped.',
      'The scheduler only runs while the backend is running — set a low interval in .env for more frequent checks.',
    ],
    faqs: [
      { q: 'Why didn\'t my scheduled rule run?', a: 'The scheduler only evaluates scheduled rules after the configured interval (default 15 minutes) has elapsed since the last run. You can also trigger evaluation manually with the "Run automation now" button.' },
      { q: 'Will automation ever move money?', a: 'No. Actions only create in-app alerts and recommendations. No money movement, goal editing or external messaging ever happens automatically.' },
    ],
    commonMistakes: [
      'Setting a budget-pct threshold to 100 — the rule would only fire when you\'re already over budget; set 70 or 80 for early warning.',
    ],
  },
  reports: {
    icon: 'FileBarChart',
    label: 'Reports',
    description:
      'Consolidated reporting with CSV export and stored automated weekly/monthly summaries with period diffs.',
    tips: [
      'Use "Export transactions CSV" to reconcile with your bank statement.',
      'Automated reports are generated by the scheduler each week and month — trigger them manually with the "Generate weekly/monthly" buttons.',
      'Period diffs appear from the second stored period onward.',
    ],
    faqs: [
      { q: 'Why is the net worth section empty on the report?', a: 'Add accounts in the Accounts module to unlock the net worth report section.' },
    ],
    commonMistakes: [
      'Regenerating a report unnecessarily — use the "force regenerate" option; otherwise it returns the cached version.',
    ],
  },
  security: {
    icon: 'ShieldCheck',
    label: 'Security Center',
    description:
      'Honest security overview — shows implemented and not-implemented controls, login activity and password change.',
    tips: [
      'Read the "Not implemented" list — it is there so you know what is and isn\'t protected.',
      'Change your password from here if you suspect it has been compromised.',
      'The audit trail shows every login, upload, password change and automation run.',
    ],
    faqs: [
      { q: 'Why is my old token still working after a password change?', a: 'JWT tokens are stateless and expire after 3 days. The token issued before the password change remains valid until it expires.' },
    ],
    commonMistakes: [
      'Assuming the security controls are enterprise-grade — this is an educational platform. See the "Not implemented" list.',
    ],
  },
  settings: {
    icon: 'Settings',
    label: 'Settings',
    description:
      'Your financial profile — the foundation for every other module. Income, fixed expenses, commitments and goals.',
    tips: [
      'The live preview at the top of the page shows your monthly surplus in real time as you type.',
      'Mark commitments as "EMI" so the EMI Burden factor in your health score is accurate.',
      'Saving triggers an event that re-runs all event-based automation rules linked to "profile_updated".',
    ],
    faqs: [
      { q: 'What is the minimum safety buffer?', a: 'The amount you personally never want to let your savings drop below. It is used in the emergency-buffer indicator and affordability checks.' },
    ],
    commonMistakes: [
      'Adding commitments in Settings AND separately as transactions without categorising them as transfers — this can double-count them.',
    ],
  },
}
