from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base
from sqlalchemy.orm import sessionmaker
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./finwise.db")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}  # SQLite only
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_sqlite_columns():
    """Additive-only migration guard for databases created by older versions.

    create_all() never alters existing tables, so brand-new columns have to be
    appended explicitly. This keeps existing local databases working without a
    destructive rebuild.
    """
    if not DATABASE_URL.startswith("sqlite"):
        return
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    additive_columns = {
        "savings_goals": {"target_date": "DATE"},
        "notifications": {
            "recommended_action": "TEXT",
            "figures_json": "TEXT",
            "is_resolved": "BOOLEAN",
            "resolved_at": "DATETIME",
        },
        "automation_executions": {"details_json": "TEXT"},
        "transactions": {
            "account_id": "INTEGER",
            "transfer_id": "INTEGER",
        },
    }

    for table, columns in additive_columns.items():
        if table not in tables:
            continue  # fresh database — create_all handles everything
        existing = {c["name"] for c in inspector.get_columns(table)}
        for column, ddl_type in columns.items():
            if column not in existing:
                with engine.begin() as conn:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl_type}"))


def _ensure_sqlite_uniqueness():
    """Install the idempotency constraints used by the automation engine.

    Runs AFTER duplicate rows from older databases are collapsed, so the unique
    indexes can always be created. Failures are logged, never fatal — the
    engine additionally guards duplicates at query time.
    """
    if not DATABASE_URL.startswith("sqlite"):
        return
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    statements = []
    if "notifications" in tables:
        statements.append(
            "DELETE FROM notifications WHERE id NOT IN "
            "(SELECT MIN(id) FROM notifications GROUP BY user_id, event_key)")
        statements.append(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_notification_event "
            "ON notifications (user_id, event_key)")
    if "automation_executions" in tables:
        statements.append(
            "DELETE FROM automation_executions WHERE id NOT IN "
            "(SELECT MIN(id) FROM automation_executions "
            "WHERE status <> 'failed' GROUP BY dedupe_key) AND status <> 'failed'")
        statements.append(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_autoexec_dedupe_success "
            "ON automation_executions (dedupe_key) WHERE status <> 'failed'")
    # Onboarding: a single row per user, created lazily on first access
    if "onboarding_progress" in tables:
        pass   # unique is enforced by the UNIQUE FK on user_id column
    if "generated_reports" in tables:
        statements.append(
            "DELETE FROM generated_reports WHERE id NOT IN "
            "(SELECT MAX(id) FROM generated_reports GROUP BY user_id, period_type, period_key)")
        statements.append(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_generated_report_period "
            "ON generated_reports (user_id, period_type, period_key)")
    if "budgets" in tables:
        statements.append(
            "DELETE FROM budgets WHERE id NOT IN "
            "(SELECT MIN(id) FROM budgets GROUP BY user_id, month, category)")
        statements.append(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_budget_user_month_category "
            "ON budgets (user_id, month, category)")
    if "net_worth_snapshots" in tables:
        statements.append(
            "DELETE FROM net_worth_snapshots WHERE id NOT IN "
            "(SELECT MIN(id) FROM net_worth_snapshots GROUP BY user_id, snapshot_date)")
        statements.append(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_networth_user_date "
            "ON net_worth_snapshots (user_id, snapshot_date)")
    try:
        with engine.begin() as conn:
            for stmt in statements:
                conn.execute(text(stmt))
    except Exception as exc:  # keep startup resilient
        import logging
        logging.getLogger("finwise").warning("Uniqueness guard failed: %s", exc)


def init_db():
    from app.models import user, financial  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_columns()
    _ensure_sqlite_uniqueness()
