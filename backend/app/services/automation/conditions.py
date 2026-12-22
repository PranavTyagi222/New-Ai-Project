"""Condition registry for the automation rule builder (IF side).

Each condition is a pure evaluator over an AutomationContext plus the rule's
threshold. Every condition documents the comparison it performs so rule output
stays explainable. No condition performs writes."""
from typing import Any, Dict, Callable

from app.services.automation.context import AutomationContext


def _money(v: float) -> str:
    return f"₹{float(v or 0):,.0f}"


def _cond(label: str, threshold_label: str, evaluate, describe, severity="warning", needs_threshold=True, observe=None, comparison=""):
    return {
        "label": label,
        "threshold_label": threshold_label,
        "needs_threshold": needs_threshold,
        "default_severity": severity,
        "evaluate": evaluate,          # (ctx, threshold, rule) -> bool
        "describe": describe,         # (ctx, threshold) -> str explaining what fired
        "observe": observe,           # (ctx) -> measured value shown in history/simulation
        "comparison": comparison,
    }


def _monthly_spending(ctx, threshold, rule):
    return ctx.has_profile and ctx.tracked_month_spending > float(threshold or 0)


def _savings_rate(ctx, threshold, rule):
    return ctx.has_profile and ctx.savings_rate_pct < float(threshold or 0)


def _goal_behind(ctx, threshold, rule):
    goal_id = rule.goal_id if rule is not None else None
    goals = [g for g in ctx.goals if g["behind_schedule"]]
    if goal_id:
        goals = [g for g in ctx.goals if g["id"] == goal_id and g["behind_schedule"]]
    return bool(goals)


def _unusual_txn(ctx, threshold, rule):
    return ctx.open_anomaly_count > 0


def _predicted_balance(ctx, threshold, rule):
    return ctx.has_profile and ctx.predicted_month_end_balance < float(threshold or 0)


def _emi_burden(ctx, threshold, rule):
    return ctx.has_profile and ctx.emi_burden_pct > float(threshold or 0)


def _emergency_coverage(ctx, threshold, rule):
    return ctx.has_profile and ctx.emergency_coverage_months < float(threshold or 0)


def _expense_spike(ctx, threshold, rule):
    return ctx.expense_increase_pct > float(threshold or 0)


def _obs_spending(ctx): return round(ctx.tracked_month_spending, 2)
def _obs_savings_rate(ctx): return ctx.savings_rate_pct
def _obs_goals_behind(ctx): return sum(1 for g in ctx.goals if g["behind_schedule"])
def _obs_anomalies(ctx): return ctx.open_anomaly_count
def _obs_balance(ctx): return round(ctx.predicted_month_end_balance, 2)
def _obs_emi(ctx): return ctx.emi_burden_pct
def _obs_coverage(ctx): return ctx.emergency_coverage_months
def _obs_spike(ctx): return round(ctx.expense_increase_pct, 2)
def _obs_budget_pct(ctx): return ctx.budget_max_pct
def _obs_max_withdrawal(ctx): return round(ctx.max_expense_this_month, 2)
def _obs_low_balance(ctx): return round(ctx.lowest_account_balance, 2)
def _obs_credit_liability(ctx): return round(ctx.credit_liabilities, 2)
def _obs_net_worth_change(ctx): return round(ctx.net_worth_recent_change, 2)


def _budget_pct(ctx, threshold, rule):
    return ctx.has_accounts and ctx.budget_max_pct >= float(threshold or 0)


def _unusual_withdrawal(ctx, threshold, rule):
    return ctx.has_accounts and ctx.max_expense_this_month > float(threshold or 0)


def _low_balance(ctx, threshold, rule):
    return ctx.has_accounts and ctx.lowest_account_balance < float(threshold or 0)


def _credit_over(ctx, threshold, rule):
    return ctx.has_accounts and ctx.credit_liabilities > float(threshold or 0)


def _net_worth_drop(ctx, threshold, rule):
    return ctx.has_accounts and ctx.net_worth_recent_change < -abs(float(threshold or 0))


CONDITIONS: Dict[str, Dict[str, Any]] = {
    "monthly_spending_over": _cond(
        "Monthly spending exceeds",
        "Spending limit (₹)",
        _monthly_spending,
        lambda ctx, t: (
            f"Tracked spending this month is {_money(ctx.tracked_month_spending)}, above the "
            f"limit of {_money(t)}."
        ),
        severity="warning",
        observe=_obs_spending, comparison="observed > threshold",
    ),
    "savings_rate_below": _cond(
        "Savings rate falls below",
        "Savings rate (%)",
        _savings_rate,
        lambda ctx, t: (
            f"Savings rate is {ctx.savings_rate_pct:.1f}% of income, below the {float(t):.0f}% threshold."
        ),
        severity="warning",
        observe=_obs_savings_rate, comparison="observed < threshold",
    ),
    "goal_behind_schedule": _cond(
        "A savings goal is behind schedule",
        "Not used (goal pace is computed)",
        _goal_behind,
        lambda ctx, t: "At least one active goal's monthly contribution is below the pace its target date requires.",
        severity="warning",
        needs_threshold=False,
        observe=_obs_goals_behind, comparison="observed > 0",
    ),
    "unusual_transaction_detected": _cond(
        "An unusual transaction is detected",
        "Not used (anomaly engine decides)",
        _unusual_txn,
        lambda ctx, t: (
            f"{ctx.open_anomaly_count} transaction(s) flagged by the anomaly engine; the largest is "
            f"“{ctx.largest_anomaly.get('description', '—')}” at {_money(ctx.largest_anomaly.get('amount', 0))}."
        ),
        severity="warning",
        needs_threshold=False,
        observe=_obs_anomalies, comparison="observed > 0",
    ),
    "predicted_balance_below": _cond(
        "Predicted month-end balance falls below",
        "Minimum balance (₹)",
        _predicted_balance,
        lambda ctx, t: (
            f"The forecast engine projects a month-end balance of {_money(ctx.predicted_month_end_balance)}, "
            f"below your {_money(t)} threshold."
        ),
        severity="critical",
        observe=_obs_balance, comparison="observed < threshold",
    ),
    "emi_burden_over": _cond(
        "EMI burden rises above",
        "EMI burden (% of income)",
        _emi_burden,
        lambda ctx, t: (
            f"EMI commitments absorb {ctx.emi_burden_pct:.1f}% of income, above the {float(t):.0f}% ceiling."
        ),
        severity="critical",
        observe=_obs_emi, comparison="observed > threshold",
    ),
    "emergency_coverage_below": _cond(
        "Emergency fund coverage falls below",
        "Coverage (months of essentials)",
        _emergency_coverage,
        lambda ctx, t: (
            f"Emergency savings cover {ctx.emergency_coverage_months:.1f} months of essentials, "
            f"below the {float(t):.0f}-month threshold."
        ),
        severity="critical",
        observe=_obs_coverage, comparison="observed < threshold",
    ),
    "expense_increase_over": _cond(
        "Monthly expenses increase by more than",
        "Increase vs previous month (%)",
        _expense_spike,
        lambda ctx, t: (
            f"Tracked spending rose {ctx.expense_increase_pct:.1f}% versus last month "
            f"({_money(ctx.previous_month_spending)} → {_money(ctx.tracked_month_spending)})."
        ),
        severity="warning",
        observe=_obs_spike, comparison="observed > threshold",
    ),
    "budget_pct_reached": _cond(
        "Budget usage reaches",
        "Budget usage (%)",
        _budget_pct,
        lambda ctx, t: (
            f"Highest category or overall budget usage this month is {ctx.budget_max_pct:.1f}%, "
            f"at or beyond the {float(t):.0f}% threshold."
        ),
        severity="warning",
        observe=_obs_budget_pct, comparison="observed >= threshold",
    ),
    "unusual_account_withdrawal": _cond(
        "An account withdrawal exceeds",
        "Single-withdrawal amount (₹)",
        _unusual_withdrawal,
        lambda ctx, t: (
            f"The largest tracked expense this month is {_money(ctx.max_expense_this_month)}, "
            f"above your {_money(t)} single-withdrawal threshold."
        ),
        severity="warning",
        observe=_obs_max_withdrawal, comparison="observed > threshold",
    ),
    "account_balance_below": _cond(
        "Any account balance falls below",
        "Minimum balance (₹)",
        _low_balance,
        lambda ctx, t: (
            f"The lowest active account balance is {_money(ctx.lowest_account_balance)}, "
            f"below your {_money(t)} threshold."
        ),
        severity="critical",
        observe=_obs_low_balance, comparison="observed < threshold",
    ),
    "credit_liability_over": _cond(
        "Credit card liability exceeds",
        "Liability limit (₹)",
        _credit_over,
        lambda ctx, t: (
            f"Total credit-card balance across active accounts is {_money(ctx.credit_liabilities)}, "
            f"above your {_money(t)} limit."
        ),
        severity="critical",
        observe=_obs_credit_liability, comparison="observed > threshold",
    ),
    "net_worth_change_below": _cond(
        "Net worth drops by more than",
        "Drop between snapshots (₹)",
        _net_worth_drop,
        lambda ctx, t: (
            f"Net worth changed by {_money(ctx.net_worth_recent_change)} between the two latest "
            f"daily snapshots — a fall larger than your {_money(t)} threshold."
        ),
        severity="warning",
        observe=_obs_net_worth_change, comparison="observed < -threshold",
    ),
}


def condition_codes() -> list:
    return sorted(CONDITIONS.keys())


def evaluate_condition(code: str, ctx: AutomationContext, threshold, rule=None) -> bool:
    spec = CONDITIONS.get(code)
    if not spec:
        raise ValueError(f"Unknown condition type: {code}")
    return bool(spec["evaluate"](ctx, threshold, rule))


def describe_condition(code: str, ctx: AutomationContext, threshold) -> str:
    spec = CONDITIONS[code]
    return spec["describe"](ctx, threshold)


def observe_condition(code: str, ctx: AutomationContext):
    """Return the currently measured value for a condition (may be None pre-profile)."""
    spec = CONDITIONS[code]
    try:
        return spec["observe"](ctx) if spec.get("observe") else None
    except Exception:
        return None


def condition_comparison(code: str) -> str:
    return CONDITIONS[code].get("comparison", "")


def condition_catalog() -> list:
    return [
        {"code": code, "label": spec["label"], "threshold_label": spec["threshold_label"],
         "needs_threshold": spec["needs_threshold"], "default_severity": spec["default_severity"],
         "comparison": spec.get("comparison", "")}
        for code, spec in sorted(CONDITIONS.items())
    ]
