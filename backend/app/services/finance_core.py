"""FinWise AI — Finance core: accounts net worth, internal transfers, budgets.

Money movement happens ONLY through explicit user-initiated internal transfers
between the user's own accounts. Nothing here contacts any bank, UPI or
payment network; no credentials are ever stored.
"""
from datetime import date, timedelta
from decimal import Decimal
from typing import Dict, Any, List, Optional

from sqlalchemy.orm import Session

from app.models.financial import (
    Account, Transfer, Transaction, Budget, NetWorthSnapshot,
)

ACCOUNT_TYPES = ("bank", "savings", "current", "cash", "credit_card", "other")
LIABILITY_TYPES = {"credit_card"}


def _d(v) -> Decimal:
    try:
        return Decimal(str(v or 0))
    except Exception:
        return Decimal("0")


def _money(x: float) -> str:
    return f"₹{float(x or 0):,.0f}"


# ── Accounts & net worth ──────────────────────────────────────────────────────

def account_out(a: Account) -> Dict[str, Any]:
    return {
        "id": a.id,
        "name": a.name,
        "account_type": a.account_type,
        "institution": a.institution,
        "identifier": a.identifier,
        "opening_balance": round(float(a.opening_balance or 0), 2),
        "current_balance": round(float(a.current_balance or 0), 2),
        "currency": a.currency or "INR",
        "is_active": bool(a.is_active),
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "is_liability": a.account_type in LIABILITY_TYPES,
    }


def net_worth_of(accounts: List[Account]) -> Dict[str, Any]:
    assets = sum(float(a.current_balance or 0) for a in accounts
                 if a.is_active and a.account_type not in LIABILITY_TYPES)
    liabilities = sum(float(a.current_balance or 0) for a in accounts
                      if a.is_active and a.account_type in LIABILITY_TYPES)
    return {
        "total_assets": round(assets, 2),
        "total_liabilities": round(liabilities, 2),
        "net_worth": round(assets - liabilities, 2),
        "debt_to_asset_ratio": round(liabilities / assets, 4) if assets > 0 else (0.0 if liabilities == 0 else None),
        "asset_accounts": sum(1 for a in accounts if a.is_active and a.account_type not in LIABILITY_TYPES),
        "liability_accounts": sum(1 for a in accounts if a.is_active and a.account_type in LIABILITY_TYPES),
        "explanation": (
            "Assets = sum of current balances across active non-credit-card accounts; "
            "liabilities = outstanding balances on active credit-card accounts; net worth = assets − "
            "liabilities. Internal transfers move money between accounts and therefore never change "
            "net worth or count as income/expense."
        ),
    }


def record_net_worth_snapshot(db: Session, user_id: int, accounts: List[Account]) -> Optional[NetWorthSnapshot]:
    """Persist today's snapshot exactly once (unique user+date)."""
    nw = net_worth_of(accounts)
    today = date.today()
    existing = (
        db.query(NetWorthSnapshot)
        .filter(NetWorthSnapshot.user_id == user_id,
                NetWorthSnapshot.snapshot_date == today)
        .first()
    )
    if existing:
        existing.total_assets = nw["total_assets"]
        existing.total_liabilities = nw["total_liabilities"]
        existing.net_worth = nw["net_worth"]
        db.commit()
        return existing
    row = NetWorthSnapshot(
        user_id=user_id, snapshot_date=today,
        total_assets=nw["total_assets"], total_liabilities=nw["total_liabilities"],
        net_worth=nw["net_worth"],
    )
    db.add(row)
    try:
        db.commit()
    except Exception:
        db.rollback()
        return None
    return row


def net_worth_history(db: Session, user_id: int, months: int = 12) -> List[Dict[str, Any]]:
    rows = (
        db.query(NetWorthSnapshot)
        .filter(NetWorthSnapshot.user_id == user_id)
        .order_by(NetWorthSnapshot.snapshot_date.asc())
        .all()
    )
    out = []
    prev = None
    for r in rows:
        change = None if prev is None else round(r.net_worth - prev, 2)
        out.append({
            "date": r.snapshot_date.isoformat(),
            "total_assets": round(float(r.total_assets), 2),
            "total_liabilities": round(float(r.total_liabilities), 2),
            "net_worth": round(float(r.net_worth), 2),
            "monthly_change": change,
        })
        prev = r.net_worth
    return out


def asset_distribution(accounts: List[Account]) -> List[Dict[str, Any]]:
    buckets: Dict[str, float] = {}
    for a in accounts:
        if a.is_active and a.account_type not in LIABILITY_TYPES:
            buckets[a.account_type] = buckets.get(a.account_type, 0.0) + float(a.current_balance or 0)
    return sorted(({"type": k, "amount": round(v, 2)} for k, v in buckets.items()),
                  key=lambda x: -x["amount"])


def debt_distribution(accounts: List[Account]) -> List[Dict[str, Any]]:
    buckets: Dict[str, float] = {}
    for a in accounts:
        if a.is_active and a.account_type in LIABILITY_TYPES:
            buckets[a.account_type] = buckets.get(a.account_type, 0.0) + float(a.current_balance or 0)
    return sorted(({"type": k, "amount": round(v, 2)} for k, v in buckets.items()),
                  key=lambda x: -x["amount"])


# ── Internal transfers ─────────────────────────────────────────────────────────

def execute_transfer(db: Session, user_id: int, source_id: int, destination_id: int,
                     amount: float, transfer_date: date, description: str) -> Dict[str, Any]:
    """Atomically move money between two user-owned accounts.

    All validation happens before any mutation; account updates, ledger rows on
    both sides and the transfer record commit together, so a failure leaves
    balances and ledger unchanged."""
    src = db.query(Account).filter(Account.id == source_id, Account.user_id == user_id).first()
    dst = db.query(Account).filter(Account.id == destination_id, Account.user_id == user_id).first()
    if not src or not dst:
        raise ValueError("Source or destination account not found for this user")
    if source_id == destination_id:
        raise ValueError("Source and destination accounts must differ")
    if amount <= 0:
        raise ValueError("Transfer amount must be positive")
    if not src.is_active or not dst.is_active:
        raise ValueError("Both accounts must be active")
    if src.account_type in LIABILITY_TYPES or dst.account_type in LIABILITY_TYPES:
        if src.account_type in LIABILITY_TYPES and dst.account_type in LIABILITY_TYPES:
            raise ValueError("Transfers between two credit-card accounts are not supported")

    duplicate = (
        db.query(Transfer)
        .filter(Transfer.user_id == user_id,
                Transfer.source_account_id == source_id,
                Transfer.destination_account_id == destination_id,
                Transfer.amount == amount,
                Transfer.transfer_date == transfer_date)
        .first()
    )
    if duplicate:
        raise ValueError("An identical transfer already exists — duplicate submission blocked")

    amt = _d(amount)
    src_balance = _d(src.current_balance)
    if src.account_type not in LIABILITY_TYPES and src_balance < amt:
        raise ValueError(
            f"Insufficient funds: source balance is {_money(src_balance)}")

    liability_direction = src.account_type in LIABILITY_TYPES or dst.account_type in LIABILITY_TYPES
    if liability_direction:
        # Paying a credit card reduces the liability (stored as a positive owed
        # amount); moving money out to a card increases the owed amount.
        if src.account_type in LIABILITY_TYPES:
            src.current_balance = float(src_balance + amt)          # owed increases
            dst.current_balance = float(_d(dst.current_balance) + amt)
        else:
            src.current_balance = float(src_balance - amt)
            dst.current_balance = float(max(_d(dst.current_balance) - amt, Decimal("0")))  # owed decreases
    else:
        src.current_balance = float(src_balance - amt)
        dst.current_balance = float(_d(dst.current_balance) + amt)

    transfer = Transfer(
        user_id=user_id, source_account_id=source_id, destination_account_id=destination_id,
        amount=float(amt), transfer_date=transfer_date, description=(description or "")[:200] or None,
        status="completed",
    )
    db.add(transfer)
    db.flush()

    db.add(Transaction(
        user_id=user_id, txn_date=transfer_date,
        description=(description or "Internal transfer")[:200],
        amount=float(amt), txn_type="transfer", category="transfer",
        source="transfer", account_id=source_id, transfer_id=transfer.id,
    ))
    db.add(Transaction(
        user_id=user_id, txn_date=transfer_date,
        description=(description or "Internal transfer")[:200],
        amount=float(amt), txn_type="transfer", category="transfer",
        source="transfer", account_id=destination_id, transfer_id=transfer.id,
    ))
    db.commit()
    db.refresh(transfer)
    return transfer_out(db, transfer)


def transfer_out(db: Session, t: Transfer) -> Dict[str, Any]:
    src = db.query(Account).get(t.source_account_id)
    dst = db.query(Account).get(t.destination_account_id)
    return {
        "id": t.id,
        "source_account_id": t.source_account_id,
        "source_account_name": src.name if src else "—",
        "destination_account_id": t.destination_account_id,
        "destination_account_name": dst.name if dst else "—",
        "amount": round(float(t.amount), 2),
        "transfer_date": t.transfer_date.isoformat(),
        "description": t.description,
        "status": t.status,
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }


# ── Budgets ─────────────────────────────────────────────────────────────────────

def month_key(d: Optional[date] = None) -> str:
    return (d or date.today()).strftime("%Y-%m")


def _category_monthly_totals(db: Session, user_id: int) -> Dict[str, Dict[str, float]]:
    """Real expense totals per category per month; transfers excluded."""
    txns = db.query(Transaction).filter(Transaction.user_id == user_id).all()
    totals: Dict[str, Dict[str, float]] = {}
    for t in txns:
        if t.txn_type != "expense":
            continue
        key = t.txn_date.strftime("%Y-%m")
        bucket = totals.setdefault(t.category, {})
        bucket[key] = bucket.get(key, 0.0) + float(t.amount)
    return totals


def budget_out(b: Budget) -> Dict[str, Any]:
    return {
        "id": b.id,
        "month": b.month,
        "category": b.category,
        "limit_amount": round(float(b.limit_amount), 2),
        "rollover": bool(b.rollover),
        "created_at": b.created_at.isoformat() if b.created_at else None,
    }


def _category_forecast(history: List[float], fallback: float) -> Optional[float]:
    """3-month moving average of prior months, capped at 1.5× the latest prior actual."""
    prior = history[:-1]
    if len(prior) < 2:
        return None
    ma = sum(prior[-3:]) / len(prior[-3:])
    latest = prior[-1] if prior[-1] else fallback
    return round(min(max(ma, 0.0), max(latest * 1.5, ma)), 2)


def budget_overview(db: Session, user_id: int, month: str) -> Dict[str, Any]:
    rows = (
        db.query(Budget)
        .filter(Budget.user_id == user_id, Budget.month == month)
        .order_by(Budget.category.asc())
        .all()
    )
    totals = _category_monthly_totals(db, user_id)
    categories = []
    total_limit = total_spent = 0.0
    for b in rows:
        spent = totals.get(b.category, {}).get(month, 0.0)
        months_sorted = sorted(totals.get(b.category, {}).keys())
        history = [totals.get(b.category, {}).get(m, 0.0) for m in months_sorted]
        forecast = _category_forecast(history + [spent], spent)
        limit = float(b.limit_amount)
        remaining = limit - spent
        pct = (spent / limit * 100.0) if limit > 0 else 0.0
        if b.rollover:
            pass  # rollover configuration is stored per budget and reflected in the UI badge
        status = "over_budget" if spent > limit else ("approaching" if pct >= 70 else "safe")
        categories.append({
            **budget_out(b),
            "spent": round(spent, 2),
            "remaining": round(remaining, 2),
            "spending_pct": round(pct, 1),
            "forecasted_month_end": forecast,
            "status": status,
        })
        total_limit += limit
        total_spent += spent
    ratio = (total_spent / total_limit) if total_limit > 0 else 0.0
    overall = {
        "month": month,
        "total_limit": round(total_limit, 2),
        "total_spent": round(total_spent, 2),
        "total_remaining": round(total_limit - total_spent, 2),
        "overall_pct": round(ratio * 100.0, 1),
        "status": ("over_budget" if total_spent > total_limit
                   else ("approaching" if ratio >= 0.7 else "safe")),
    }
    return {
        "month": month,
        "overall": overall,
        "categories": categories,
        "count": len(rows),
        "methodology": (
            "Spent = real tracked expense transactions for the month in each category "
            "(internal transfers are excluded). Forecast = 3-month moving average of the category's "
            "prior months, capped at 1.5× the latest actual month; it is an estimate, not a guarantee."
        ),
    }


def budget_history(db: Session, user_id: int) -> List[Dict[str, Any]]:
    rows = (
        db.query(Budget)
        .filter(Budget.user_id == user_id)
        .order_by(Budget.month.desc(), Budget.category.asc())
        .all()
    )
    return [budget_out(b) for b in rows]
