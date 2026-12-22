from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean, Date, Index, text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.database import Base


class FinancialProfile(Base):
    __tablename__ = "financial_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    monthly_income = Column(Float, default=0.0)
    fixed_expenses = Column(Float, default=0.0)
    current_savings = Column(Float, default=0.0)
    minimum_buffer = Column(Float, default=0.0)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="financial_profile")


class RecurringCommitment(Base):
    __tablename__ = "recurring_commitments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    category = Column(String, default="other")  # emi, subscription, other
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="commitments")


class SavingsGoal(Base):
    __tablename__ = "savings_goals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    target_amount = Column(Float, nullable=False)
    current_amount = Column(Float, default=0.0)
    monthly_contribution = Column(Float, default=0.0)
    target_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    contributions = relationship("SavingsContribution", back_populates="goal", cascade="all, delete-orphan")
    user = relationship("User", back_populates="savings_goals")


class SavingsContribution(Base):
    __tablename__ = "savings_contributions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    goal_id = Column(Integer, ForeignKey("savings_goals.id"), nullable=False)
    amount = Column(Float, nullable=False)
    note = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    goal = relationship("SavingsGoal", back_populates="contributions")
    user = relationship("User", back_populates="savings_contributions")


class DecisionLog(Base):
    __tablename__ = "decision_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    item_name = Column(String, nullable=False)
    purchase_amount = Column(Float, nullable=False)
    purchase_type = Column(String, nullable=False)  # upfront, emi, subscription
    emi_tenure = Column(Integer, nullable=True)
    interest_rate = Column(Float, nullable=True)
    simulation_result = Column(Text, nullable=True)  # JSON string of full simulation
    final_decision = Column(String, nullable=True)   # proceed, modify, delay, skip
    ai_explanation = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="decisions")


class Transaction(Base):
    """Unified transaction store used by the transaction intelligence module."""
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    txn_date = Column(Date, nullable=False, index=True)
    description = Column(String, nullable=False)
    amount = Column(Float, nullable=False)              # absolute value
    txn_type = Column(String, nullable=False)           # income | expense | transfer
    category = Column(String, default="other")
    source = Column(String, default="csv")               # csv | manual | sample | transfer
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=True, index=True)
    transfer_id = Column(Integer, ForeignKey("transfers.id"), nullable=True)
    is_recurring = Column(Boolean, default=False)
    recurring_key = Column(String, nullable=True)
    is_anomaly = Column(Boolean, default=False)
    anomaly_reason = Column(Text, nullable=True)

    account = relationship("Account", back_populates="transactions")
    user = relationship("User", back_populates="transactions")


class Account(Base):
    """Manually managed financial account (bank, savings, current, cash, credit card...).

    Only non-sensitive metadata is stored: no credentials, no real account
    numbers are required — `identifier` is expected to hold a masked label."""
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    account_type = Column(String, nullable=False, default="bank")
    institution = Column(String, nullable=True)
    identifier = Column(String, nullable=True)            # masked reference label
    opening_balance = Column(Float, nullable=False, default=0.0)
    current_balance = Column(Float, nullable=False, default=0.0)
    currency = Column(String, nullable=False, default="INR")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    transactions = relationship("Transaction", back_populates="account")
    user = relationship("User", back_populates="accounts")


class Transfer(Base):
    """Internal transfer between two user-owned accounts.

    Transfers move money; they are never income or expense and never appear in
    financial analytics as spending."""
    __tablename__ = "transfers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    source_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    destination_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    amount = Column(Float, nullable=False)
    transfer_date = Column(Date, nullable=False)
    description = Column(String, nullable=True)
    status = Column(String, nullable=False, default="completed")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="transfers")


class Budget(Base):
    """Category spending limit for a calendar month (optionally rollover)."""
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    month = Column(String, nullable=False, index=True)      # YYYY-MM
    category = Column(String, nullable=False, index=True)
    limit_amount = Column(Float, nullable=False)
    rollover = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("ux_budget_user_month_category", "user_id", "month", "category", unique=True),
    )

    user = relationship("User", back_populates="budgets")


class NetWorthSnapshot(Base):
    """Daily net-worth history point (unique per user and date)."""
    __tablename__ = "net_worth_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    snapshot_date = Column(Date, nullable=False, index=True)
    total_assets = Column(Float, nullable=False, default=0.0)
    total_liabilities = Column(Float, nullable=False, default=0.0)
    net_worth = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("ux_networth_user_date", "user_id", "snapshot_date", unique=True),
    )

    user = relationship("User", back_populates="net_worth_snapshots")


class SimulationScenario(Base):
    """Saved Digital Twin scenarios (assumptions + computed results)."""
    __tablename__ = "simulation_scenarios"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    months = Column(Integer, default=12)
    assumptions_json = Column(Text, nullable=False)
    result_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="scenarios")


class ChatMessage(Base):
    """AI Copilot conversation history."""
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    role = Column(String, nullable=False)                # user | assistant
    content = Column(Text, nullable=False)
    is_ai_generated = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="chat_messages")


class Notification(Base):
    """In-app smart alerts produced by the automation engine."""
    __tablename__ = "notifications"
    __table_args__ = (
        Index("ux_notification_event", "user_id", "event_key", unique=True),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    event_key = Column(String, nullable=False)           # dedupe key
    type = Column(String, nullable=False)                # upcoming_payment | unusual_spending | ...
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    priority = Column(String, default="info")            # info | warning | critical
    recommended_action = Column(Text, nullable=True)
    figures_json = Column(Text, nullable=True)            # JSON object of relevant figures
    is_read = Column(Boolean, default=False)
    is_resolved = Column(Boolean, default=False)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")


class AutomationRule(Base):
    """User-defined IF/THEN automation rule evaluated by the automation engine."""
    __tablename__ = "automation_rules"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    trigger_type = Column(String, nullable=False)          # event | scheduled
    event_type = Column(String, nullable=True)             # transaction_imported | goal_updated | profile_updated
    schedule = Column(String, nullable=True)              # weekly | monthly (scheduled triggers)
    condition_type = Column(String, nullable=False)
    threshold = Column(Float, nullable=True)
    goal_id = Column(Integer, ForeignKey("savings_goals.id"), nullable=True)
    action_type = Column(String, nullable=False)
    status = Column(String, nullable=False, default="active")   # active | paused | disabled
    last_run_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    executions = relationship("AutomationExecution", back_populates="rule", cascade="all, delete-orphan")
    user = relationship("User", back_populates="automation_rules")


class AutomationExecution(Base):
    """Persistent execution history: one row per rule evaluation/execution."""
    __tablename__ = "automation_executions"
    __table_args__ = (
        # Database-level idempotency: one non-failed execution per dedupe key.
        # Failed attempts are exempt so they can be retried safely.
        Index("ux_autoexec_dedupe_success", "dedupe_key", unique=True,
              sqlite_where=text("status <> 'failed'")),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    rule_id = Column(Integer, ForeignKey("automation_rules.id"), nullable=False)
    status = Column(String, nullable=False)                # success | failed | skipped
    triggered_by = Column(String, nullable=False)          # event | scheduled | manual
    dedupe_key = Column(String, nullable=False)            # prevents duplicate execution of one event
    detail = Column(Text, nullable=True)
    details_json = Column(Text, nullable=True)             # structured explanation payload
    error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    rule = relationship("AutomationRule", back_populates="executions")
    user = relationship("User", back_populates="automation_executions")


class SubscriptionReview(Base):
    """Detected recurring payment, optionally reviewed/confirmed by the user.

    Detected rows come from transaction analysis; `is_confirmed` marks a
    subscription the user has actually verified — the two states are distinct."""
    __tablename__ = "subscription_reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    recurring_key = Column(String, nullable=False, index=True)
    display_name = Column(String, nullable=False)
    avg_amount = Column(Float, nullable=False, default=0.0)
    occurrences = Column(Integer, default=0)
    months_seen = Column(Integer, default=0)
    last_seen = Column(Date, nullable=True)
    next_due = Column(Date, nullable=True, index=True)
    interval_days = Column(Integer, default=30)
    potential_duplicate_of = Column(String, nullable=True)
    is_reviewed = Column(Boolean, default=False)
    is_confirmed = Column(Boolean, default=False)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="subscription_reviews")


class GeneratedReport(Base):
    """Scheduled weekly/monthly financial summaries persisted for the Reports page."""
    __tablename__ = "generated_reports"
    __table_args__ = (
        Index("ux_generated_report_period", "user_id", "period_type", "period_key", unique=True),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    period_type = Column(String, nullable=False)           # weekly | monthly
    period_key = Column(String, nullable=False)            # 2026-W07 / 2026-02
    payload_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="generated_reports")


class RiskAssessment(Base):
    """Snapshot history of the Financial Health Score (explainable engine output)."""
    __tablename__ = "risk_assessments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    score = Column(Integer, nullable=False)
    classification = Column(String, nullable=False)
    factors_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="risk_assessments")


class AuditEvent(Base):
    """Security / audit trail (logins, uploads, password changes, etc.).

    user_id is a plain integer (no FK) so events survive user deletion."""
    __tablename__ = "audit_events"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True)
    event_type = Column(String, nullable=False)
    detail = Column(Text, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class OnboardingProgress(Base):
    """Persistent onboarding progress, one row per user.

    Stores whether the welcome tour was completed, which module tutorials are
    done, and the user's last active tour step so they can resume exactly where
    they paused."""
    __tablename__ = "onboarding_progress"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    # Has the user seen and dismissed the welcome modal at least once?
    welcome_seen = Column(Boolean, default=False)
    # Has the main guided tour been fully completed (or intentionally skipped)?
    tour_completed = Column(Boolean, default=False)
    # JSON list of module codes the user has completed, e.g. ["dashboard", "accounts"]
    completed_modules = Column(Text, default="[]")
    # JSON list of module codes the user chose to skip
    skipped_modules = Column(Text, default="[]")
    # Key of the step they were on when they last paused (e.g. "dashboard_1")
    last_step_key = Column(String, nullable=True)
    # ISO timestamp of the last activity so the frontend can show "last visited"
    last_activity_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="onboarding")
