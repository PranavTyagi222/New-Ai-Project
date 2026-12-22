"""Transaction intelligence endpoints — upload, browse, summarise, sample data."""
import json
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database.database import get_db
from app.models.user import User
from app.models.financial import Transaction
from app.routers.deps import get_current_user
from app.services.transactions_service import (
    process_csv, detect_recurring, generate_sample_transactions,
)
from app.services.forecasting import monthly_aggregates
from app.services.automation import run_event
from app.models.financial import Transaction as TransactionModel
from app.models.financial import Account as AccountModel
from app.schemas.transactions import (
    TransactionListOut, TransactionsSummaryOut, UploadReport, SampleDataReport,
)
from app.core.audit import log_event

router = APIRouter(prefix="/api/v1/transactions", tags=["transactions"])


def _serialize(t: Transaction) -> dict:
    return {
        "id": t.id,
        "txn_date": t.txn_date,
        "description": t.description,
        "amount": t.amount,
        "txn_type": t.txn_type,
        "category": t.category,
        "source": t.source,
        "account_id": t.account_id,
        "is_transfer": t.txn_type == "transfer",
        "is_recurring": bool(t.is_recurring),
        "is_anomaly": bool(t.is_anomaly),
        "anomaly_reason": t.anomaly_reason,
    }


@router.post("/upload", response_model=UploadReport)
async def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        return UploadReport(ok=False, error="Only .csv files are accepted.", message="Upload rejected.")
    content = await file.read()
    if len(content) == 0:
        return UploadReport(ok=False, error="Uploaded file is empty.", message="Upload rejected.")
    report = process_csv(db, current_user.id, file.filename, content)
    if report.get("ok"):
        log_event(db, "csv_upload", f"Imported {report['imported']} transactions from {file.filename}",
                  user_id=current_user.id)
        # Event-driven automation: rules subscribed to imports run immediately.
        run_event(db, current_user, "transaction_imported",
                  event_key=f"csv:{file.filename}:{len(content)}:{report['imported']}")
    return UploadReport(
        ok=report.get("ok", False),
        imported=report.get("imported", 0),
        duplicates_skipped=report.get("duplicates_skipped", 0),
        error_count=report.get("error_count", 0),
        errors=report.get("errors", []),
        error=report.get("error"),
        message=report.get("message", ""),
    )


@router.post("/preview")
async def preview_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Import preview: parse and validate without storing anything."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        return {"ok": False, "error": "Only .csv files are accepted.",
                "message": "Preview rejected."}
    content = await file.read()
    if not content:
        return {"ok": False, "error": "Uploaded file is empty.", "message": "Preview rejected."}
    return process_csv(db, current_user.id, file.filename, content, dry_run=True)


@router.get("", response_model=TransactionListOut)
def list_transactions(
    month: Optional[str] = Query(None, description="YYYY-MM filter"),
    txn_type: Optional[str] = Query(None, description="income | expense | transfer"),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None, description="Description or merchant substring"),
    account_id: Optional[int] = Query(None, description="Only this account"),
    date_from: Optional[str] = Query(None, description="YYYY-MM-DD inclusive"),
    date_to: Optional[str] = Query(None, description="YYYY-MM-DD inclusive"),
    flag: Optional[str] = Query(None, description="anomaly | recurring"),
    include_transfers: bool = Query(False, description="Include internal transfers in results"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if not include_transfers:
        q = q.filter(Transaction.txn_type != "transfer")
    if month:
        q = q.filter(Transaction.txn_date.startswith(month))
    if txn_type in ("income", "expense", "transfer"):
        q = q.filter(Transaction.txn_type == txn_type)
    if category:
        q = q.filter(Transaction.category == category)
    if search:
        q = q.filter(Transaction.description.ilike(f"%{search}%"))
    if account_id:
        q = q.filter(Transaction.account_id == account_id)
    if date_from:
        try:
            q = q.filter(Transaction.txn_date >= __import__("datetime").date.fromisoformat(date_from))
        except ValueError:
            raise HTTPException(status_code=422, detail="date_from must be YYYY-MM-DD")
    if date_to:
        try:
            q = q.filter(Transaction.txn_date <= __import__("datetime").date.fromisoformat(date_to))
        except ValueError:
            raise HTTPException(status_code=422, detail="date_to must be YYYY-MM-DD")
    if flag == "anomaly":
        q = q.filter(Transaction.is_anomaly.is_(True))
    if flag == "recurring":
        q = q.filter(Transaction.is_recurring.is_(True))
    total = q.count()
    rows = (
        q.order_by(Transaction.txn_date.desc(), Transaction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return TransactionListOut(
        items=[_serialize(t) for t in rows], total=total, page=page, page_size=page_size,
    )


@router.get("/summary", response_model=TransactionsSummaryOut)
def transactions_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    txns = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.txn_date.asc())
        .all()
    )
    cats = {}
    for t in txns:
        if t.txn_type == "expense":
            entry = cats.setdefault(t.category, {"category": t.category, "total": 0.0, "count": 0})
            entry["total"] += float(t.amount)
            entry["count"] += 1
    categories = sorted(cats.values(), key=lambda c: -c["total"])
    anomalies = [_serialize(t) for t in txns if t.is_anomaly]
    suggestions = detect_recurring(db, current_user.id)
    return TransactionsSummaryOut(
        totals={
            "income": round(sum(t.amount for t in txns if t.txn_type == "income"), 2),
            "expense": round(sum(t.amount for t in txns if t.txn_type == "expense"), 2),
            "net": round(sum((t.amount if t.txn_type == "income" else -t.amount) for t in txns
                             if t.txn_type in ("income", "expense")), 2),
            "transfers_excluded": sum(1 for t in txns if t.txn_type == "transfer"),
            "count": float(sum(1 for t in txns if t.txn_type != "transfer")),
        },
        categories=categories,
        monthly=monthly_aggregates(txns),
        anomalies=anomalies,
        recurring_suggestions=suggestions,
        count=len(txns),
    )


@router.post("/sample", response_model=SampleDataReport)
def load_sample_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id, Transaction.source == "sample")
        .count()
    )
    if existing > 0:
        return SampleDataReport(ok=False, created=0,
                                message="Sample data already loaded. Clear transactions first to regenerate.")
    rows = generate_sample_transactions(current_user.id)
    db.add_all(rows)
    db.commit()
    from app.services.transactions_service import detect_anomalies
    detect_anomalies(db, current_user.id)
    detect_recurring(db, current_user.id)
    log_event(db, "sample_data_loaded", f"Loaded {len(rows)} sample transactions", user_id=current_user.id)
    run_event(db, current_user, "transaction_imported", event_key=f"sample:{len(rows)}")
    return SampleDataReport(
        ok=True, created=len(rows),
        message=(f"Created {len(rows)} clearly-labelled sample transactions spanning seven months, "
                 f"including recurring payments and one deliberate anomaly so the intelligence "
                 f"pipeline can be demonstrated. Sample rows are marked source='sample' and can be removed "
                 f"at any time from this page."),
    )


@router.delete("/all", status_code=204)
def clear_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Transaction).filter(Transaction.user_id == current_user.id).delete()
    db.commit()
    run_event(db, current_user, "transactions_cleared", event_key=None)


@router.patch("/{txn_id}")
def update_transaction(
    txn_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    t = (
        db.query(Transaction)
        .filter(Transaction.id == txn_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not t:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if t.txn_type == "transfer":
        raise HTTPException(status_code=422,
                            detail="Transfer ledger rows are managed by the transfers endpoint and cannot be edited here.")

    if "description" in payload:
        value = str(payload.get("description") or "").strip()
        if not value:
            raise HTTPException(status_code=422, detail="Description cannot be empty")
        t.description = value[:200]
    if "category" in payload:
        value = str(payload.get("category") or "").strip().lower()
        if not value:
            raise HTTPException(status_code=422, detail="Category cannot be empty")
        t.category = value[:40]
    if "amount" in payload:
        try:
            amount = float(payload["amount"])
        except (TypeError, ValueError):
            raise HTTPException(status_code=422, detail="Amount must be a number")
        if amount <= 0:
            raise HTTPException(status_code=422, detail="Amount must be positive")
        t.amount = amount
    if "txn_date" in payload and payload["txn_date"]:
        try:
            t.txn_date = __import__("datetime").date.fromisoformat(str(payload["txn_date"]))
        except ValueError:
            raise HTTPException(status_code=422, detail="txn_date must be YYYY-MM-DD")
    if "txn_type" in payload and payload["txn_type"] in ("income", "expense"):
        t.txn_type = payload["txn_type"]
    if "account_id" in payload:
        new_account = payload["account_id"]
        if new_account is None:
            t.account_id = None
        else:
            acc = (
                db.query(AccountModel)
                .filter(AccountModel.id == int(new_account),
                        AccountModel.user_id == current_user.id)
                .first()
            )
            if not acc:
                raise HTTPException(status_code=404, detail="Account not found")
            t.account_id = acc.id

    db.commit()
    db.refresh(t)
    detect_recurring(db, current_user.id)
    from app.services.transactions_service import detect_anomalies
    detect_anomalies(db, current_user.id)
    run_event(db, current_user, "transaction_imported", event_key=f"txn_edit:{t.id}")
    log_event(db, "transaction_updated", f"Transaction {t.id} edited", user_id=current_user.id)
    return _serialize(t)


@router.delete("/{txn_id}", status_code=204)
def delete_transaction(
    txn_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    t = (
        db.query(Transaction)
        .filter(Transaction.id == txn_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not t:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if t.txn_type == "transfer":
        raise HTTPException(status_code=422,
                            detail="Transfer ledger rows can only be removed by deleting the underlying transfer.")
    db.delete(t)
    db.commit()
    detect_recurring(db, current_user.id)
    from app.services.transactions_service import detect_anomalies
    detect_anomalies(db, current_user.id)
    run_event(db, current_user, "transaction_imported", event_key=f"txn_delete:{txn_id}")
    log_event(db, "transaction_deleted", f"Transaction {txn_id} deleted", user_id=current_user.id)
