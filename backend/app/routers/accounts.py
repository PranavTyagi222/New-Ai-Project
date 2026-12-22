"""Accounts, internal transfers and budgets endpoints.

All routes are strictly user-scoped; balances change only through explicit
user-initiated internal transfers or direct account edits. No bank, UPI or
payment-network integration exists or is claimed."""
from datetime import date, datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, field_validator, model_validator
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.models.financial import Account, Transfer, Transaction, Budget
from app.routers.deps import get_current_user
from app.core.audit import log_event
from app.services import finance_core
from app.services.automation import run_event

router = APIRouter(prefix="/api/v1", tags=["accounts"])


# ── Schemas ──────────────────────────────────────────────────────────────────

ACCOUNT_TYPES = ("bank", "savings", "current", "cash", "credit_card", "other")


class AccountCreate(BaseModel):
    name: str
    account_type: str = "bank"
    institution: Optional[str] = None
    identifier: Optional[str] = None
    opening_balance: float = 0.0
    currency: str = "INR"
    is_active: bool = True

    @field_validator("name")
    @classmethod
    def name_ok(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Account name cannot be empty")
        return v.strip()[:80]

    @field_validator("account_type")
    @classmethod
    def type_ok(cls, v: str) -> str:
        if v not in ACCOUNT_TYPES:
            raise ValueError(f"account_type must be one of {ACCOUNT_TYPES}")
        return v

    @field_validator("currency")
    @classmethod
    def currency_ok(cls, v: str) -> str:
        v = (v or "INR").strip().upper()[:3]
        if not v.isalpha():
            raise ValueError("Currency must be a 3-letter code such as INR")
        return v


class AccountUpdate(BaseModel):
    name: Optional[str] = None
    account_type: Optional[str] = None
    institution: Optional[str] = None
    identifier: Optional[str] = None
    currency: Optional[str] = None
    is_active: Optional[bool] = None
    current_balance: Optional[float] = None


class TransferCreate(BaseModel):
    source_account_id: int
    destination_account_id: int
    amount: float
    transfer_date: Optional[date] = None
    description: Optional[str] = None

    @model_validator(mode="after")
    def shape_ok(self):
        if self.source_account_id == self.destination_account_id:
            raise ValueError("Source and destination accounts must differ")
        if self.amount <= 0:
            raise ValueError("Transfer amount must be positive")
        return self


class BudgetCreate(BaseModel):
    month: str
    category: str
    limit_amount: float
    rollover: bool = False

    @field_validator("month")
    @classmethod
    def month_ok(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m")
        except ValueError:
            raise ValueError("month must look like YYYY-MM")
        return v

    @field_validator("category")
    @classmethod
    def category_ok(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Category cannot be empty")
        return v.strip().lower()[:40]

    @field_validator("limit_amount")
    @classmethod
    def limit_ok(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Budget limit must be positive")
        return v


class BudgetUpdate(BaseModel):
    limit_amount: Optional[float] = None
    rollover: Optional[bool] = None

    @field_validator("limit_amount")
    @classmethod
    def limit_ok(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v <= 0:
            raise ValueError("Budget limit must be positive")
        return v


# ── Helpers ──────────────────────────────────────────────────────────────────

def _get_account(db: Session, user: User, account_id: int) -> Account:
    acc = (
        db.query(Account)
        .filter(Account.id == account_id, Account.user_id == user.id)
        .first()
    )
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    return acc


def _account_transactions(db: Session, user: User, account_id: int, limit: int = 100):
    return (
        db.query(Transaction)
        .filter(Transaction.user_id == user.id, Transaction.account_id == account_id)
        .order_by(Transaction.txn_date.desc(), Transaction.id.desc())
        .limit(limit)
        .all()
    )


def _txn_out(t: Transaction) -> dict:
    return {
        "id": t.id, "txn_date": t.txn_date.isoformat(), "description": t.description,
        "amount": round(float(t.amount), 2), "txn_type": t.txn_type, "category": t.category,
        "source": t.source, "is_transfer": t.txn_type == "transfer",
    }


# ── Accounts CRUD ─────────────────────────────────────────────────────────────

@router.get("/accounts", response_model=List[dict])
def list_accounts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return [finance_core.account_out(a) for a in
            db.query(Account).filter(Account.user_id == current_user.id)
            .order_by(Account.created_at.asc()).all()]


@router.post("/accounts", status_code=201)
def create_account(
    payload: AccountCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.identifier and any(c.isdigit() for c in payload.identifier) and len(payload.identifier) > 12:
        raise HTTPException(status_code=422,
                            detail="Use a masked identifier (e.g. 'HDFC ••1234'); full numbers are not stored.")
    acc = Account(
        user_id=current_user.id,
        name=payload.name, account_type=payload.account_type,
        institution=(payload.institution or "")[:80] or None,
        identifier=(payload.identifier or "")[:40] or None,
        opening_balance=payload.opening_balance,
        current_balance=payload.opening_balance,
        currency=payload.currency or "INR", is_active=payload.is_active,
    )
    db.add(acc)
    db.commit()
    db.refresh(acc)
    finance_core.record_net_worth_snapshot(db, current_user.id, [acc])
    run_event(db, current_user, "profile_updated", event_key=f"account_created:{acc.id}")
    log_event(db, "account_created", f"Account '{acc.name}' ({acc.account_type}) created",
              user_id=current_user.id)
    return finance_core.account_out(acc)


@router.get("/accounts/summary")
def accounts_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accounts = db.query(Account).filter(Account.user_id == current_user.id).all()
    if accounts:
        finance_core.record_net_worth_snapshot(db, current_user.id, accounts)
    return {
        **finance_core.net_worth_of(accounts),
        "asset_distribution": finance_core.asset_distribution(accounts),
        "debt_distribution": finance_core.debt_distribution(accounts),
        "net_worth_history": finance_core.net_worth_history(db, current_user.id),
        "accounts": [finance_core.account_out(a) for a in accounts],
        "count": len(accounts),
    }


@router.get("/accounts/net-worth")
def net_worth_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accounts = db.query(Account).filter(Account.user_id == current_user.id).all()
    if accounts:
        finance_core.record_net_worth_snapshot(db, current_user.id, accounts)
    history = finance_core.net_worth_history(db, current_user.id)
    change = history[-1]["monthly_change"] if history else None
    return {
        **finance_core.net_worth_of(accounts),
        "history": history,
        "monthly_change": change,
    }


@router.get("/accounts/{account_id}")
def account_detail(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    acc = _get_account(db, current_user, account_id)
    txns = _account_transactions(db, current_user, acc.id)
    inflow = sum(float(t.amount) for t in txns if t.txn_type == "income")
    outflow = sum(float(t.amount) for t in txns if t.txn_type == "expense")
    return {
        **finance_core.account_out(acc),
        "transactions": [_txn_out(t) for t in txns],
        "transaction_count": len(txns),
        "total_inflow": round(inflow, 2),
        "total_outflow": round(outflow, 2),
        "net_activity": round(inflow - outflow, 2),
    }


@router.patch("/accounts/{account_id}")
def update_account(
    account_id: int,
    payload: AccountUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    acc = _get_account(db, current_user, account_id)
    fields = payload.model_dump(exclude_unset=True)
    if "account_type" in fields and fields["account_type"] not in ACCOUNT_TYPES:
        raise HTTPException(status_code=422, detail=f"account_type must be one of {ACCOUNT_TYPES}")
    for key, value in fields.items():
        setattr(acc, key, value)
    db.commit()
    db.refresh(acc)
    accounts = db.query(Account).filter(Account.user_id == current_user.id).all()
    finance_core.record_net_worth_snapshot(db, current_user.id, accounts)
    run_event(db, current_user, "profile_updated", event_key=f"account_update:{acc.id}")
    log_event(db, "account_updated", f"Account '{acc.name}' updated ({', '.join(fields.keys())})",
              user_id=current_user.id)
    return finance_core.account_out(acc)


@router.delete("/accounts/{account_id}", status_code=204)
def delete_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    acc = _get_account(db, current_user, account_id)
    linked = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id, Transaction.account_id == acc.id)
        .count()
    )
    if linked > 0:
        raise HTTPException(
            status_code=409,
            detail=(f"This account has {linked} linked transaction(s). Delete or unlink them "
                    "(or deactivate the account) before deleting it."),
        )
    name = acc.name
    db.delete(acc)
    db.commit()
    accounts = db.query(Account).filter(Account.user_id == current_user.id).all()
    if accounts:
        finance_core.record_net_worth_snapshot(db, current_user.id, accounts)
    run_event(db, current_user, "profile_updated", event_key=f"account_deleted:{account_id}")
    log_event(db, "account_deleted", f"Account '{name}' deleted", user_id=current_user.id)


# ── Transfers ────────────────────────────────────────────────────────────────

@router.post("/transfers", status_code=201)
def create_transfer(
    payload: TransferCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        out = finance_core.execute_transfer(
            db, current_user.id,
            payload.source_account_id, payload.destination_account_id,
            payload.amount, payload.transfer_date or date.today(), payload.description,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    run_event(db, current_user, "transaction_imported",
              event_key=f"transfer:{out['id']}")
    log_event(db, "transfer_created",
              f"₹{out['amount']:,.0f} from account {out['source_account_id']} to {out['destination_account_id']}",
              user_id=current_user.id)
    return out


@router.get("/transfers")
def list_transfers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Transfer)
        .filter(Transfer.user_id == current_user.id)
        .order_by(Transfer.created_at.desc())
        .limit(100)
        .all()
    )
    return [finance_core.transfer_out(db, t) for t in rows]


# ── Budgets ─────────────────────────────────────────────────────────────────────

@router.get("/budgets/overview")
def budgets_overview(
    month: Optional[str] = Query(None, description="YYYY-MM; defaults to current month"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    month = month or finance_core.month_key()
    try:
        datetime.strptime(month, "%Y-%m")
    except ValueError:
        raise HTTPException(status_code=422, detail="month must look like YYYY-MM")
    return finance_core.budget_overview(db, current_user.id, month)


@router.get("/budgets/history")
def budgets_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return finance_core.budget_history(db, current_user.id)


@router.get("/budgets")
def list_budgets(
    month: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Budget).filter(Budget.user_id == current_user.id)
    if month:
        q = q.filter(Budget.month == month)
    return [finance_core.budget_out(b) for b in q.order_by(Budget.month.desc()).all()]


@router.post("/budgets", status_code=201)
def create_budget(
    payload: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id, Budget.month == payload.month,
                Budget.category == payload.category)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409,
                            detail=f"A budget for “{payload.category}” already exists for {payload.month}; edit it instead.")
    b = Budget(user_id=current_user.id, **payload.model_dump())
    db.add(b)
    db.commit()
    db.refresh(b)
    log_event(db, "budget_created", f"Budget '{b.category}' ₹{b.limit_amount:,.0f} for {b.month}",
              user_id=current_user.id)
    return finance_core.budget_out(b)


@router.patch("/budgets/{budget_id}")
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    b = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not b:
        raise HTTPException(status_code=404, detail="Budget not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(b, key, value)
    db.commit()
    db.refresh(b)
    log_event(db, "budget_updated", f"Budget '{b.category}' for {b.month} updated", user_id=current_user.id)
    return finance_core.budget_out(b)


@router.delete("/budgets/{budget_id}", status_code=204)
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    b = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not b:
        raise HTTPException(status_code=404, detail="Budget not found")
    db.delete(b)
    db.commit()
