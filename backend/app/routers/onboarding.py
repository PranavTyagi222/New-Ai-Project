"""
FinWise AI — Onboarding / Tutorial Progress Router
Stores per-user tutorial state so the first-time experience persists across
sessions. All routes are authenticated; every record is scoped to the user in
the JWT token.
"""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database.database import get_db
from app.models.user import User
from app.models.financial import OnboardingProgress
from app.routers.deps import get_current_user

router = APIRouter(prefix="/api/v1/onboarding", tags=["onboarding"])


# ── Helpers ──────────────────────────────────────────────────────────────────

def _get_or_create(db: Session, user: User) -> OnboardingProgress:
    row = db.query(OnboardingProgress).filter(
        OnboardingProgress.user_id == user.id).first()
    if not row:
        row = OnboardingProgress(user_id=user.id)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _serialise(row: OnboardingProgress) -> dict:
    completed = []
    skipped = []
    try:
        completed = json.loads(row.completed_modules or "[]")
    except Exception:
        pass
    try:
        skipped = json.loads(row.skipped_modules or "[]")
    except Exception:
        pass
    return {
        "welcome_seen": bool(row.welcome_seen),
        "tour_completed": bool(row.tour_completed),
        "completed_modules": completed,
        "skipped_modules": skipped,
        "last_step_key": row.last_step_key,
        "last_activity_at": (
            row.last_activity_at.isoformat() if row.last_activity_at else None
        ),
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


# ── Schemas ──────────────────────────────────────────────────────────────────

class ProgressUpdate(BaseModel):
    welcome_seen: Optional[bool] = None
    tour_completed: Optional[bool] = None
    last_step_key: Optional[str] = None


class ModuleComplete(BaseModel):
    module: str


class ModuleSkip(BaseModel):
    module: str


class ModuleRestart(BaseModel):
    module: str


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("")
def get_progress(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the user's current onboarding progress, creating a fresh record
    automatically if this is the user's first access."""
    return _serialise(_get_or_create(db, current_user))


@router.patch("")
def update_progress(
    payload: ProgressUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update top-level progress fields (welcome_seen, tour_completed, last_step_key)."""
    row = _get_or_create(db, current_user)
    if payload.welcome_seen is not None:
        row.welcome_seen = payload.welcome_seen
    if payload.tour_completed is not None:
        row.tour_completed = payload.tour_completed
    if payload.last_step_key is not None:
        row.last_step_key = payload.last_step_key
    db.commit()
    db.refresh(row)
    return _serialise(row)


@router.post("/complete-module")
def complete_module(
    payload: ModuleComplete,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Record a module tutorial as completed."""
    row = _get_or_create(db, current_user)
    try:
        modules: list = json.loads(row.completed_modules or "[]")
    except Exception:
        modules = []
    if payload.module not in modules:
        modules.append(payload.module)
        row.completed_modules = json.dumps(modules)
    # Remove from skipped list if it was there
    try:
        skipped: list = json.loads(row.skipped_modules or "[]")
    except Exception:
        skipped = []
    if payload.module in skipped:
        skipped.remove(payload.module)
        row.skipped_modules = json.dumps(skipped)
    db.commit()
    db.refresh(row)
    return _serialise(row)


@router.post("/skip-module")
def skip_module(
    payload: ModuleSkip,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mark a module as intentionally skipped (user pressed Skip)."""
    row = _get_or_create(db, current_user)
    try:
        skipped: list = json.loads(row.skipped_modules or "[]")
    except Exception:
        skipped = []
    if payload.module not in skipped:
        skipped.append(payload.module)
        row.skipped_modules = json.dumps(skipped)
    db.commit()
    db.refresh(row)
    return _serialise(row)


@router.post("/restart-module")
def restart_module(
    payload: ModuleRestart,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Remove a module from both completed and skipped so it can be retaken."""
    row = _get_or_create(db, current_user)
    for attr in ("completed_modules", "skipped_modules"):
        try:
            lst: list = json.loads(getattr(row, attr) or "[]")
        except Exception:
            lst = []
        if payload.module in lst:
            lst.remove(payload.module)
            setattr(row, attr, json.dumps(lst))
    db.commit()
    db.refresh(row)
    return _serialise(row)


@router.post("/reset")
def reset_all(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Restart the entire onboarding from scratch (user-initiated only)."""
    row = _get_or_create(db, current_user)
    row.welcome_seen = False
    row.tour_completed = False
    row.completed_modules = "[]"
    row.skipped_modules = "[]"
    row.last_step_key = None
    db.commit()
    db.refresh(row)
    return _serialise(row)
