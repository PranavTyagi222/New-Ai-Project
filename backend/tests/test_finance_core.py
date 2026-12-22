"""Accounts, internal transfers, budgets, net worth, transaction management,
Digital-Twin account integration and new automation triggers."""
import csv
import io
from datetime import date, timedelta

from app.main import app
from tests.test_api import client, engine, TestingSessionLocal, override_get_db  # noqa: F401


def _register(email="fin@example.com"):
    r = client.post("/api/v1/auth/register", json={
        "email": email, "name": "Fin User", "password": "pass12345",
    })
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _save_profile(h):
    client.post("/api/v1/baseline", json={
        "monthly_income": 52000, "fixed_expenses": 16500, "current_savings": 84000,
        "minimum_buffer": 25000, "commitments": [], "savings_goals": [],
    }, headers=h)


def _create_account(h, name, acc_type, balance, **extra):
    payload = {"name": name, "account_type": acc_type, "opening_balance": balance}
    payload.update(extra)
    r = client.post("/api/v1/accounts", json=payload, headers=h)
    assert r.status_code == 201, r.text
    return r.json()


def _upload_csv(h, rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(("date", "description", "amount", "type", "account"))
    for row in rows:
        w.writerow(row)
    files = {"file": ("statement.csv", buf.getvalue().encode(), "text/csv")}
    return client.post("/api/v1/transactions/upload", files=files, headers=h)


def _this_month_day(day):
    today = date.today()
    return today.replace(day=min(day, 28)).isoformat()


def _prev_month_day(day):
    ref = date.today().replace(day=1) - timedelta(days=1)
    return ref.replace(day=min(day, 28)).isoformat()


# ── Accounts ─────────────────────────────────────────────────────────────────

def test_account_crud_summary_and_isolation():
    h = _register("acc@example.com")
    _create_account(h, "Bank", "bank", 10000)
    _create_account(h, "Savings", "savings", 5000)
    _create_account(h, "Cash", "cash", 500)
    card = _create_account(h, "Card", "credit_card", 2000, identifier="ICICI ••3350")

    listing = client.get("/api/v1/accounts", headers=h).json()
    assert len(listing) == 4
    assert {a["account_type"] for a in listing} == {"bank", "savings", "cash", "credit_card"}
    assert listing[0]["currency"] == "INR"

    summary = client.get("/api/v1/accounts/summary", headers=h).json()
    assert summary["total_assets"] == 15500.0
    assert summary["total_liabilities"] == 2000.0
    assert summary["net_worth"] == 13500.0
    assert summary["debt_to_asset_ratio"] == round(2000 / 15500, 4)
    assert {"type": "bank", "amount": 10000.0} in summary["asset_distribution"]
    assert summary["debt_distribution"][0]["type"] == "credit_card"
    assert summary["count"] == 4
    assert "never change net worth" in summary["explanation"]

    patch = client.patch(f"/api/v1/accounts/{card['id']}", json={"institution": "Axis"},
                         headers=h)
    assert patch.status_code == 200 and patch.json()["institution"] == "Axis"

    bad_type = client.post("/api/v1/accounts", json={
        "name": "Bad", "account_type": "crypto_wallet", "opening_balance": 1,
    }, headers=h)
    assert bad_type.status_code == 422
    full_number = client.post("/api/v1/accounts", json={
        "name": "Bad", "account_type": "bank", "opening_balance": 1,
        "identifier": "1234567890123456",
    }, headers=h)
    assert full_number.status_code == 422

    detail = client.get(f"/api/v1/accounts/{card['id']}", headers=h).json()
    assert detail["name"] == "Card" and detail["is_liability"] is True
    assert detail["transaction_count"] == 0 and detail["total_inflow"] == 0.0

    other = _register("acc-other@example.com")
    assert client.get("/api/v1/accounts", headers=other).json() == []
    assert client.get(f"/api/v1/accounts/{card['id']}", headers=other).status_code == 404
    assert client.patch(f"/api/v1/accounts/{card['id']}",
                        json={"institution": "X"}, headers=other).status_code == 404
    assert client.delete(f"/api/v1/accounts/{card['id']}", headers=other).status_code == 404

    assert client.get("/api/v1/accounts/summary").status_code == 401


def test_account_delete_safeguard_and_cleanup():
    h = _register("accdel@example.com")
    acc = _create_account(h, "Bank", "bank", 1000)
    _upload_csv(h, [(_this_month_day(3), "Swiggy order", "500", "debit",)])
    # link the transaction to the account
    txn = client.get("/api/v1/transactions", headers=h).json()["items"][0]
    linked = client.patch(f"/api/v1/transactions/{txn['id']}",
                          json={"account_id": acc["id"]}, headers=h)
    assert linked.status_code == 200 and linked.json()["account_id"] == acc["id"]

    blocked = client.delete(f"/api/v1/accounts/{acc['id']}", headers=h)
    assert blocked.status_code == 409

    client.patch(f"/api/v1/transactions/{txn['id']}", json={"account_id": None}, headers=h)
    ok = client.delete(f"/api/v1/accounts/{acc['id']}", headers=h)
    assert ok.status_code == 204


# ── Transfers ────────────────────────────────────────────────────────────────

def test_transfer_updates_balances_and_ledger_consistently():
    h = _register("xfer@example.com")
    src = _create_account(h, "Salary Bank", "bank", 10000)
    dst = _create_account(h, "Savings Pot", "savings", 0)

    payload = {
        "source_account_id": src["id"], "destination_account_id": dst["id"],
        "amount": 3000, "transfer_date": _this_month_day(4),
        "description": "Monthly sweep",
    }
    r = client.post("/api/v1/transfers", json=payload, headers=h)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["status"] == "completed"
    assert body["source_account_name"] == "Salary Bank"
    assert body["destination_account_name"] == "Savings Pot"

    accounts = {a["name"]: a for a in client.get("/api/v1/accounts", headers=h).json()}
    assert accounts["Salary Bank"]["current_balance"] == 7000.0
    assert accounts["Savings Pot"]["current_balance"] == 3000.0

    history = client.get("/api/v1/transfers", headers=h).json()
    assert len(history) == 1 and history[0]["amount"] == 3000.0

    # Transfer ledger rows exist but are excluded from analytics by default.
    default_list = client.get("/api/v1/transactions", headers=h).json()
    assert default_list["total"] == 0
    with_transfers = client.get(
        "/api/v1/transactions", params={"include_transfers": True}, headers=h).json()
    assert with_transfers["total"] == 2
    assert all(t["txn_type"] == "transfer" and t["is_transfer"] for t in with_transfers["items"])

    summary = client.get("/api/v1/transactions/summary", headers=h).json()
    assert summary["totals"]["income"] == 0.0 and summary["totals"]["expense"] == 0.0
    assert summary["totals"]["transfers_excluded"] == 2
    assert summary["monthly"] == []   # transfers create no income/expense months


def test_transfer_validation_atomicity_and_duplicates():
    h = _register("xferbad@example.com")
    src = _create_account(h, "Main", "bank", 1000)
    dst = _create_account(h, "Pot", "savings", 200)
    txn_count_before = client.get(
        "/api/v1/transactions", params={"include_transfers": True}, headers=h).json()["total"]
    transfer_count_before = len(client.get("/api/v1/transfers", headers=h).json())

    def balances():
        return {a["name"]: a["current_balance"] for a in client.get("/api/v1/accounts", headers=h).json()}

    base = balances()

    same = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": src["id"],
        "amount": 100}, headers=h)
    assert same.status_code == 422

    negative = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": dst["id"],
        "amount": -50}, headers=h)
    assert negative.status_code == 422

    insufficient = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": dst["id"],
        "amount": 5000}, headers=h)
    assert insufficient.status_code == 422
    assert "Insufficient funds" in insufficient.json()["detail"]

    foreign = _register("xferother@example.com")
    foreign_dst = _create_account(foreign, "Their Pot", "savings", 0)
    cross_user = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": foreign_dst["id"],
        "amount": 100}, headers=h)
    assert cross_user.status_code in (404, 422)

    # Nothing above may have mutated balances or the ledger (atomicity).
    assert balances() == base
    assert client.get("/api/v1/transactions",
                      params={"include_transfers": True},
                      headers=h).json()["total"] == txn_count_before
    assert len(client.get("/api/v1/transfers", headers=h).json()) == transfer_count_before

    ok = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": dst["id"],
        "amount": 400, "transfer_date": _this_month_day(6),
        "description": "Once only"}, headers=h)
    assert ok.status_code == 201
    duplicate = client.post("/api/v1/transfers", json={
        "source_account_id": src["id"], "destination_account_id": dst["id"],
        "amount": 400, "transfer_date": _this_month_day(6),
        "description": "Once only"}, headers=h)
    assert duplicate.status_code == 422
    assert "duplicate" in duplicate.json()["detail"].lower()
    assert len(client.get("/api/v1/transfers", headers=h).json()) == transfer_count_before + 1


def test_credit_card_payment_reduces_liability():
    h = _register("cardpay@example.com")
    bank = _create_account(h, "Bank", "bank", 8000)
    card = _create_account(h, "Travel Card", "credit_card", 3000)

    before = client.get("/api/v1/accounts/summary", headers=h).json()
    assert before["net_worth"] == 5000.0

    r = client.post("/api/v1/transfers", json={
        "source_account_id": bank["id"], "destination_account_id": card["id"],
        "amount": 1000, "transfer_date": _this_month_day(7),
        "description": "Card payment"}, headers=h)
    assert r.status_code == 201

    after = client.get("/api/v1/accounts/summary", headers=h).json()
    assert after["total_assets"] == 7000.0
    assert after["total_liabilities"] == 2000.0
    assert after["net_worth"] == 5000.0      # paying a card moves money, not worth
    assert after["net_worth_history"][-1]["net_worth"] == 5000.0


def test_net_worth_history_and_monthly_change():
    from app.models.financial import NetWorthSnapshot

    h = _register("nwhist@example.com")
    uid = 1  # isolated test database is recreated per test
    db = TestingSessionLocal()
    try:
        for i, worth in enumerate((1000.0, 1500.0, 1200.0)):
            db.add(NetWorthSnapshot(user_id=uid,
                                    snapshot_date=date.today() - timedelta(days=2 - i),
                                    total_assets=worth + 100, total_liabilities=100,
                                    net_worth=worth))
        db.commit()
    finally:
        db.close()

    endpoint = client.get("/api/v1/accounts/net-worth", headers=h).json()
    assert endpoint["history"][-1]["net_worth"] == 1200.0
    assert endpoint["history"][-1]["monthly_change"] == -300.0
    assert endpoint["monthly_change"] == -300.0
    assert "net worth = assets" in endpoint["explanation"]


# ── Budgets ─────────────────────────────────────────────────────────────────

def test_budget_lifecycle_status_and_forecast():
    h = _register("budget@example.com")
    _save_profile(h)
    month = date.today().strftime("%Y-%m")

    created = client.post("/api/v1/budgets", json={
        "month": month, "category": "dining", "limit_amount": 1000,
    }, headers=h)
    assert created.status_code == 201, created.text

    duplicate = client.post("/api/v1/budgets", json={
        "month": month, "category": "dining", "limit_amount": 500,
    }, headers=h)
    assert duplicate.status_code == 409
    assert client.post("/api/v1/budgets", json={
        "month": "2026-13", "category": "dining", "limit_amount": 500}, headers=h).status_code == 422
    assert client.post("/api/v1/budgets", json={
        "month": month, "category": "", "limit_amount": 500}, headers=h).status_code == 422
    assert client.post("/api/v1/budgets", json={
        "month": month, "category": "x", "limit_amount": 0}, headers=h).status_code == 422

    # prior-month history for the category so the forecast can be computed
    _upload_csv(h, [
        (_prev_month_day(5), "Swiggy order", "400", "debit"),
        (_prev_month_day(15), "Swiggy order", "420", "debit"),
        (_this_month_day(4), "Swiggy order", "300", "debit"),
    ])
    overview = client.get("/api/v1/budgets/overview", headers=h).json()
    dining = next(c for c in overview["categories"] if c["category"] == "dining")
    assert dining["spent"] == 300.0
    assert dining["remaining"] == 700.0
    assert dining["spending_pct"] == 30.0
    assert dining["status"] == "safe"
    assert dining["forecasted_month_end"] is not None
    assert overview["overall"]["total_limit"] == 1000.0
    assert "internal transfers are excluded" in overview["methodology"]

    # cross the 70% threshold, then exceed the limit
    _upload_csv(h, [(_this_month_day(12), "Weekend Restaurant", "450", "debit")])
    overview = client.get("/api/v1/budgets/overview", headers=h).json()
    dining = next(c for c in overview["categories"] if c["category"] == "dining")
    assert dining["spending_pct"] == 75.0 and dining["status"] == "approaching"

    _upload_csv(h, [(_this_month_day(20), "Zomato order", "400", "debit")])
    overview = client.get("/api/v1/budgets/overview", headers=h).json()
    dining = next(c for c in overview["categories"] if c["category"] == "dining")
    assert dining["spent"] == 1150.0
    assert dining["status"] == "over_budget"
    assert overview["overall"]["status"] == "over_budget"

    updated = client.patch(f"/api/v1/budgets/{dining['id']}",
                           json={"limit_amount": 2000, "rollover": True}, headers=h)
    assert updated.status_code == 200
    assert updated.json()["limit_amount"] == 2000.0 and updated.json()["rollover"] is True

    history = client.get("/api/v1/budgets/history", headers=h).json()
    assert any(b["category"] == "dining" for b in history)

    other = _register("budget-other@example.com")
    assert client.get("/api/v1/budgets", headers=other).json() == []
    assert client.get("/api/v1/budgets/overview", headers=other).json()["count"] == 0
    assert client.patch(f"/api/v1/budgets/{dining['id']}",
                        json={"limit_amount": 10}, headers=other).status_code == 404
    assert client.delete(f"/api/v1/budgets/{dining['id']}", headers=other).status_code == 404

    assert client.delete(f"/api/v1/budgets/{dining['id']}", headers=h).status_code == 204


# ── Transactions management ─────────────────────────────────────────────────

def test_transaction_filters_edit_delete_and_preview():
    h = _register("txmgmt@example.com")
    _save_profile(h)
    acc = _create_account(h, "Bank", "bank", 5000)
    card = _create_account(h, "Card", "credit_card", 1000)

    rows = [
        (_this_month_day(2), "Swiggy food order", "640", "debit", "Bank"),
        (_this_month_day(9), "Bigbasket grocery", "3100", "debit", "Bank"),
        (_prev_month_day(11), "Amazon purchase", "1250", "debit", ""),
        (_prev_month_day(18), "Salary credit", "52000", "credit", "Bank"),
        (_this_month_day(14), "Uber ride", "260", "debit", "Card"),
    ]
    upload = _upload_csv(h, rows)
    assert upload.json()["ok"] is True and upload.json()["imported"] == 5

    listed = client.get("/api/v1/transactions", headers=h).json()
    assert listed["total"] == 5

    bank_only = client.get("/api/v1/transactions",
                           params={"account_id": acc["id"]}, headers=h).json()
    assert bank_only["total"] == 3
    assert all(t["account_id"] == acc["id"] for t in bank_only["items"])

    dated = client.get("/api/v1/transactions",
                       params={"date_from": _this_month_day(1),
                               "date_to": _this_month_day(31)}, headers=h).json()
    assert dated["total"] == 3

    merchant = client.get("/api/v1/transactions",
                          params={"search": "swiggy"}, headers=h).json()
    assert merchant["total"] == 1 and "Swiggy" in merchant["items"][0]["description"]

    income_only = client.get("/api/v1/transactions",
                             params={"txn_type": "income"}, headers=h).json()
    assert income_only["total"] == 1 and income_only["items"][0]["txn_type"] == "income"

    txn = merchant["items"][0]
    edited = client.patch(f"/api/v1/transactions/{txn['id']}", json={
        "category": "food_delivery", "amount": 700,
        "description": "Swiggy dinner", "account_id": card["id"],
    }, headers=h)
    assert edited.status_code == 200
    body = edited.json()
    assert body["category"] == "food_delivery" and body["amount"] == 700.0
    assert body["account_id"] == card["id"]

    bad_edit = client.patch(f"/api/v1/transactions/{txn['id']}",
                            json={"amount": -5}, headers=h)
    assert bad_edit.status_code == 422
    assert client.patch(f"/api/v1/transactions/{txn['id']}",
                        json={"account_id": 99999}, headers=h).status_code == 404

    preview = _preview(h, [
        (_this_month_day(2), "Swiggy dinner", "700", "debit"),        # duplicate of edited row
        ("not-a-date", "Broken", "10", "debit"),                      # invalid row
        (_this_month_day(25), "Flipkart sale", "2200", "debit"),      # new
    ])
    assert preview["ok"] is True and preview["dry_run"] is True
    assert preview["would_import"] == 1
    assert preview["duplicates_skipped"] == 1
    assert preview["error_count"] == 1
    assert preview["preview_rows"][0]["category"] == "shopping"
    assert client.get("/api/v1/transactions", headers=h).json()["total"] == 5  # unchanged

    deleted = client.delete(f"/api/v1/transactions/{txn['id']}", headers=h)
    assert deleted.status_code == 204
    assert client.get("/api/v1/transactions", headers=h).json()["total"] == 4
    assert client.delete(f"/api/v1/transactions/{txn['id']}", headers=h).status_code == 404

    # transfer ledger rows cannot be edited or deleted from the transactions API
    dst = _create_account(h, "Pot", "savings", 0)
    transfer = client.post("/api/v1/transfers", json={
        "source_account_id": acc["id"], "destination_account_id": dst["id"],
        "amount": 500, "transfer_date": _this_month_day(21)}, headers=h).json()
    ledger = client.get("/api/v1/transactions",
                        params={"include_transfers": True, "txn_type": "transfer"},
                        headers=h).json()["items"]
    assert len(ledger) == 2
    assert client.patch(f"/api/v1/transactions/{ledger[0]['id']}",
                        json={"amount": 1}, headers=h).status_code == 422
    assert client.delete(f"/api/v1/transactions/{ledger[0]['id']}", headers=h).status_code == 422


def _preview(h, rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(("date", "description", "amount", "type", "account"))
    for row in rows:
        w.writerow(row)
    files = {"file": ("statement.csv", buf.getvalue().encode(), "text/csv")}
    return client.post("/api/v1/transactions/preview", files=files, headers=h).json()


# ── Twin integration with accounts, budgets and liabilities ──────────────────

def test_twin_uses_accounts_budgets_and_reports_net_worth():
    h = _register("twinacc@example.com")
    _save_profile(h)
    bank = _create_account(h, "Bank", "bank", 6000)
    savings = _create_account(h, "Savings", "savings", 2000)
    _create_account(h, "Travel Card", "credit_card", 1500)
    month = date.today().strftime("%Y-%m")
    client.post("/api/v1/budgets", json={
        "month": month, "category": "shopping", "limit_amount": 3000}, headers=h)

    twin = client.post("/api/v1/twin/simulate", json={
        "months": 6, "income_change_pct": -20,
        "additional_emi_amount": 20000, "additional_emi_tenure": 6,
        "additional_emi_rate": 12.0,
    }, headers=h)
    assert twin.status_code == 200, twin.text
    data = twin.json()

    # Savings baseline comes from managed accounts (6000+2000), not the profile's 84000.
    first_row_savings = data["baseline"]["rows"][0]["savings"]
    assert abs(first_row_savings - (8000.0 + data["baseline"]["monthly_surplus"])) < 1.0
    assert all(r["savings"] >= 8000.0 for r in data["baseline"]["rows"][:1])
    assert data["net_worth"]["starting_liabilities"] == 1500.0
    assert data["net_worth"]["baseline_end"] > data["net_worth"]["scenario_end"]
    assert data["net_worth"]["assets_source"] == "managed accounts"
    assert "never change net worth" in data["net_worth"]["explanation"]

    scenario_rows = data["scenario"]["rows"]
    assert len(scenario_rows) == 6
    assert all("savings" in r for r in scenario_rows)


def test_insights_and_reports_include_net_worth_and_budgets():
    h = _register("nwblocks@example.com")
    _save_profile(h)
    _create_account(h, "Bank", "bank", 12000)
    _create_account(h, "Card", "credit_card", 2000)
    month = date.today().strftime("%Y-%m")
    client.post("/api/v1/budgets", json={
        "month": month, "category": "groceries", "limit_amount": 4000}, headers=h)

    summary = client.get("/api/v1/insights/summary", headers=h).json()
    assert summary["net_worth"]["net_worth"] == 10000.0
    assert summary["net_worth"]["total_liabilities"] == 2000.0
    assert summary["budgets"]["count"] == 1
    assert summary["budgets"]["overall"]["total_limit"] == 4000.0

    report = client.get("/api/v1/reports/overview", headers=h).json()
    assert report["net_worth"]["net_worth"] == 10000.0
    assert report["net_worth"]["history"][-1]["net_worth"] == 10000.0
    assert report["budgets"]["overall"]["total_limit"] == 4000.0


# ── Automation triggers for accounts and budgets ─────────────────────────────

def _create_rule(h, **overrides):
    payload = {
        "name": "Rule under test",
        "trigger_type": "scheduled", "schedule": "weekly",
        "condition_type": "budget_pct_reached", "threshold": 70.0,
        "action_type": "generate_alert",
    }
    payload.update(overrides)
    r = client.post("/api/v1/automation/rules", json=payload, headers=h)
    assert r.status_code == 201, r.text
    return r.json()


def test_budget_and_account_automation_triggers_with_dedupe():
    h = _register("autotrigger@example.com")
    _save_profile(h)
    _create_account(h, "Bank", "bank", 9000)
    _create_account(h, "Card", "credit_card", 4000)
    month = date.today().strftime("%Y-%m")
    client.post("/api/v1/budgets", json={
        "month": month, "category": "dining", "limit_amount": 1000}, headers=h)
    _upload_csv(h, [(_this_month_day(3), "Swiggy order", "800", "debit")])

    budget_rule = _create_rule(h, name="Budget breach")
    run = client.post(f"/api/v1/automation/rules/{budget_rule['id']}/run", headers=h).json()
    assert run["status"] == "success", run
    again = client.post(f"/api/v1/automation/rules/{budget_rule['id']}/run", headers=h).json()
    assert again["execution"]["id"] == run["execution"]["id"]

    balance_rule = _create_rule(h, name="Low balance guard",
                                condition_type="account_balance_below",
                                threshold=10000.0,
                                action_type="generate_alert")
    run2 = client.post(f"/api/v1/automation/rules/{balance_rule['id']}/run", headers=h).json()
    assert run2["status"] == "success"
    assert "lowest active account balance" in run2["execution"]["detail"].lower() \
        or "Condition met" in run2["execution"]["detail"]

    credit_rule = _create_rule(h, name="Credit monitor",
                               condition_type="credit_liability_over",
                               threshold=3000.0,
                               action_type="generate_alert")
    run3 = client.post(f"/api/v1/automation/rules/{credit_rule['id']}/run", headers=h).json()
    assert run3["status"] == "success"

    withdrawal_rule = _create_rule(h, name="Withdrawal guard",
                                   condition_type="unusual_account_withdrawal",
                                   threshold=500.0,
                                   action_type="flag_for_review")
    run4 = client.post(f"/api/v1/automation/rules/{withdrawal_rule['id']}/run", headers=h).json()
    assert run4["status"] == "success"

    sim = client.post("/api/v1/automation/rules/simulate", json={
        "condition_type": "budget_pct_reached", "threshold": 70,
        "action_type": "generate_alert"}, headers=h).json()
    assert sim["condition_passed"] is True
    assert sim["observed_value"] >= 70

    alerts = client.get("/api/v1/alerts", headers=h).json()
    assert any(a["type"] == "rule_alert" for a in alerts)
    assert any("Budget usage" in a["message"] or "budget" in a["message"].lower() for a in alerts)

    overview = client.get("/api/v1/automation/overview", headers=h).json()
    assert overview["impact"]["alerts_generated_by_automation"] >= 3
    names = {t["rule_name"] for t in overview["impact"]["top_triggered_rules"]}
    assert {"Budget breach", "Low balance guard"} <= names


def test_account_event_updates_automation_context():
    h = _register("acctevent@example.com")
    _save_profile(h)
    rule = _create_rule(h, name="Balance watcher",
                        trigger_type="event", event_type="profile_updated",
                        condition_type="account_balance_below",
                        threshold=100000.0,
                        action_type="generate_alert")
    _create_account(h, "Bank", "bank", 1500)

    executions = client.get("/api/v1/automation/executions", headers=h).json()
    assert any(e["rule_id"] == rule["id"] and e["status"] == "success" for e in executions)


def test_net_worth_change_condition_evaluates_from_snapshots():
    from app.models.financial import NetWorthSnapshot

    h = _register("nwdelta@example.com")
    _save_profile(h)
    _create_account(h, "Bank", "bank", 1000)
    uid = 1
    db = TestingSessionLocal()
    try:
        db.add(NetWorthSnapshot(user_id=uid, snapshot_date=date.today() - timedelta(days=2),
                                total_assets=1100, total_liabilities=100, net_worth=1000))
        db.add(NetWorthSnapshot(user_id=uid, snapshot_date=date.today() - timedelta(days=1),
                                total_assets=950, total_liabilities=100, net_worth=850))
        db.commit()
        today_row = (
            db.query(NetWorthSnapshot)
            .filter(NetWorthSnapshot.user_id == uid,
                    NetWorthSnapshot.snapshot_date == date.today())
            .first()
        )
        if today_row is None:
            today_row = NetWorthSnapshot(user_id=uid, snapshot_date=date.today())
            db.add(today_row)
        today_row.total_assets = 880
        today_row.total_liabilities = 100
        today_row.net_worth = 800
        db.commit()
    finally:
        db.close()

    sim = client.post("/api/v1/automation/rules/simulate", json={
        "condition_type": "net_worth_change_below", "threshold": 10,
        "action_type": "generate_alert"}, headers=h).json()
    assert sim["observed_value"] == -50.0
    assert sim["condition_passed"] is True

    rule = _create_rule(h, name="Net worth guard",
                        condition_type="net_worth_change_below",
                        threshold=10.0,
                        action_type="generate_alert")
    run = client.post(f"/api/v1/automation/rules/{rule['id']}/run", headers=h).json()
    assert run["status"] == "success"
