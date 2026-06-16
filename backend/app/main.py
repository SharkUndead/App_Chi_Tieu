from __future__ import annotations

import sqlite3
from datetime import date, datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DB_PATH = Path(__file__).resolve().parent.parent / "finance.db"

CATEGORIES = {
    "Food",
    "Transportation",
    "Shopping",
    "Education",
    "Entertainment",
    "Other",
}

app = FastAPI(title="Cash-flow Pacing API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class BalanceIn(BaseModel):
    current_balance: int = Field(ge=0)
    initial_balance: int = Field(ge=0)
    cash_available: int = Field(ge=0)


class ExpenseIn(BaseModel):
    date: date
    category: str
    description: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)


class IncomeIn(BaseModel):
    date: date
    source: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)


class ScheduledExpenseIn(BaseModel):
    due_date: date
    title: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)
    paid: bool = False


class PlannedSpendingIn(BaseModel):
    due_date: date
    title: str = Field(min_length=1, max_length=120)
    amount: int = Field(gt=0)
    allocation_scope: str


class GoalIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    start_date: date
    target_date: date


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.executescript(
            """
            create table if not exists balance (
                id integer primary key check (id = 1),
                current_balance integer not null,
                initial_balance integer not null,
                cash_available integer not null,
                updated_at text not null
            );

            create table if not exists expenses (
                id integer primary key autoincrement,
                date text not null,
                category text not null,
                description text not null,
                amount integer not null,
                created_at text not null
            );

            create table if not exists scheduled_expenses (
                id integer primary key autoincrement,
                due_date text not null,
                title text not null,
                amount integer not null,
                paid integer not null default 0,
                created_at text not null
            );

            create table if not exists goals (
                id integer primary key check (id = 1),
                name text not null,
                required_amount integer not null,
                start_date text not null default '',
                target_date text not null,
                updated_at text not null
            );

            create table if not exists incomes (
                id integer primary key autoincrement,
                date text not null,
                source text not null,
                amount integer not null,
                created_at text not null
            );

            create table if not exists planned_spending (
                id integer primary key autoincrement,
                due_date text not null,
                title text not null,
                amount integer not null,
                allocation_scope text not null,
                created_at text not null
            );
            """
        )
        columns = [row[1] for row in conn.execute("pragma table_info(goals)").fetchall()]
        if "start_date" not in columns:
            conn.execute("alter table goals add column start_date text not null default ''")
        conn.execute(
            """
            insert or ignore into balance (id, current_balance, initial_balance, cash_available, updated_at)
            values (1, 0, 0, 0, ?)
            """,
            (datetime.utcnow().isoformat(),),
        )
        conn.execute(
            """
            insert or ignore into goals (id, name, required_amount, start_date, target_date, updated_at)
            values (1, 'Kỳ chi tiêu', 0, ?, ?, ?)
            """,
            (date.today().isoformat(), date.today().isoformat(), datetime.utcnow().isoformat()),
        )
        conn.execute(
            """
            update goals
            set name = 'Kỳ chi tiêu'
            where id = 1 and name = 'Ky chi tieu'
            """
        )
        conn.execute(
            """
            update goals
            set start_date = case when start_date = '' then ? else start_date end
            where id = 1
            """,
            (date.today().isoformat(),),
        )


@app.on_event("startup")
def startup() -> None:
    init_db()


def row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return dict(row)


def week_bounds(value: date) -> tuple[date, date]:
    week_start = value.fromordinal(value.toordinal() - value.weekday())
    return week_start, week_start.fromordinal(week_start.toordinal() + 6)


def calculate_snapshot(conn: sqlite3.Connection) -> dict[str, Any]:
    today = date.today()
    balance = row_to_dict(conn.execute("select * from balance where id = 1").fetchone())
    goal = row_to_dict(conn.execute("select * from goals where id = 1").fetchone())
    start_date = date.fromisoformat(goal["start_date"])
    target_date = date.fromisoformat(goal["target_date"])

    spent_before_today = conn.execute(
        """
        select coalesce(sum(amount), 0)
        from expenses
        where date >= ? and date < ?
        """,
        (start_date.isoformat(), today.isoformat()),
    ).fetchone()[0]
    today_spent = conn.execute(
        """
        select coalesce(sum(amount), 0)
        from expenses
        where date = ?
        """,
        (today.isoformat(),),
    ).fetchone()[0]
    total_spent = spent_before_today + today_spent
    future_scheduled = conn.execute(
        """
        select coalesce(sum(amount), 0)
        from scheduled_expenses
        where paid = 0 and due_date >= ? and due_date <= ?
        """,
        (today.isoformat(), target_date.isoformat()),
    ).fetchone()[0]
    planned_items = [
        row_to_dict(row)
        for row in conn.execute(
            """
            select *
            from planned_spending
            where due_date >= ? and due_date <= ?
            order by due_date asc, id asc
            """,
            (today.isoformat(), target_date.isoformat()),
        )
    ]

    pacing_budget = balance["current_balance"] - future_scheduled - spent_before_today
    remaining_budget = pacing_budget - today_spent
    remaining_days = max((target_date - today).days + 1, 1)
    total_period_days = max((target_date - start_date).days + 1, 1)
    base_daily_allowance = pacing_budget // remaining_days
    planned_daily_reduction = 0
    active_planned_total = 0
    planned_projection_total = 0

    for item in planned_items:
        due_date = date.fromisoformat(item["due_date"])
        planned_projection_total += item["amount"]
        if item["allocation_scope"] == "week":
            window_start, window_end = week_bounds(due_date)
            window_start = max(window_start, today, start_date)
            window_end = min(window_end, due_date, target_date)
            if window_start <= today <= window_end:
                days = max((window_end - today).days + 1, 1)
                planned_daily_reduction += item["amount"] // days
                active_planned_total += item["amount"]
        else:
            days = remaining_days
            planned_daily_reduction += item["amount"] // days
            active_planned_total += item["amount"]

    recommended_today = base_daily_allowance - planned_daily_reduction
    daily_allowance = recommended_today - today_spent
    forecast_balance = balance["current_balance"] - future_scheduled - total_spent

    return {
        "today": today.isoformat(),
        "balance": balance,
        "goal": goal,
        "total_spent": total_spent,
        "spent_before_today": spent_before_today,
        "today_spent": today_spent,
        "future_scheduled_total": future_scheduled,
        "remaining_budget": remaining_budget,
        "remaining_days": remaining_days,
        "total_period_days": total_period_days,
        "base_daily_allowance": base_daily_allowance,
        "planned_daily_reduction": planned_daily_reduction,
        "recommended_today": recommended_today,
        "active_planned_total": active_planned_total,
        "planned_projection_total": planned_projection_total,
        "daily_allowance": daily_allowance,
        "forecast_balance_on_target_date": forecast_balance - planned_projection_total,
        "goal_at_risk": daily_allowance < 0 or forecast_balance - planned_projection_total < 0 or target_date < today,
    }


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    init_db()
    with connect() as conn:
        expenses = [row_to_dict(row) for row in conn.execute("select * from expenses order by date desc, id desc")]
        scheduled = [
            row_to_dict(row)
            for row in conn.execute("select * from scheduled_expenses order by due_date asc, id asc")
        ]
        incomes = [row_to_dict(row) for row in conn.execute("select * from incomes order by date desc, id desc")]
        planned_spending = [
            row_to_dict(row)
            for row in conn.execute("select * from planned_spending order by due_date asc, id asc")
        ]
        snapshot = calculate_snapshot(conn)
    return {
        "snapshot": snapshot,
        "expenses": expenses,
        "scheduled_expenses": scheduled,
        "incomes": incomes,
        "planned_spending": planned_spending,
    }


@app.put("/api/balance")
def update_balance(payload: BalanceIn) -> dict[str, Any]:
    with connect() as conn:
        conn.execute(
            """
            update balance
            set current_balance = ?, initial_balance = ?, cash_available = ?, updated_at = ?
            where id = 1
            """,
            (
                payload.current_balance,
                payload.initial_balance,
                payload.cash_available,
                datetime.utcnow().isoformat(),
            ),
        )
        return calculate_snapshot(conn)


@app.put("/api/goal")
def update_goal(payload: GoalIn) -> dict[str, Any]:
    if payload.target_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")
    with connect() as conn:
        conn.execute(
            """
            update goals
            set name = ?, required_amount = 0, start_date = ?, target_date = ?, updated_at = ?
            where id = 1
            """,
            (
                payload.name,
                payload.start_date.isoformat(),
                payload.target_date.isoformat(),
                datetime.utcnow().isoformat(),
            ),
        )
        return calculate_snapshot(conn)


@app.post("/api/expenses")
def create_expense(payload: ExpenseIn) -> dict[str, Any]:
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    with connect() as conn:
        conn.execute(
            "insert into expenses (date, category, description, amount, created_at) values (?, ?, ?, ?, ?)",
            (
                payload.date.isoformat(),
                payload.category,
                payload.description,
                payload.amount,
                datetime.utcnow().isoformat(),
            ),
        )
    return get_state()


@app.put("/api/expenses/{expense_id}")
def update_expense(expense_id: int, payload: ExpenseIn) -> dict[str, Any]:
    if payload.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    with connect() as conn:
        cursor = conn.execute(
            """
            update expenses
            set date = ?, category = ?, description = ?, amount = ?
            where id = ?
            """,
            (
                payload.date.isoformat(),
                payload.category,
                payload.description,
                payload.amount,
                expense_id,
            ),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Expense not found")
    return get_state()


@app.post("/api/incomes")
def create_income(payload: IncomeIn) -> dict[str, Any]:
    with connect() as conn:
        conn.execute(
            "insert into incomes (date, source, amount, created_at) values (?, ?, ?, ?)",
            (
                payload.date.isoformat(),
                payload.source,
                payload.amount,
                datetime.utcnow().isoformat(),
            ),
        )
        conn.execute(
            """
            update balance
            set current_balance = current_balance + ?,
                cash_available = cash_available + ?,
                updated_at = ?
            where id = 1
            """,
            (payload.amount, payload.amount, datetime.utcnow().isoformat()),
        )
    return get_state()


@app.delete("/api/incomes/{income_id}")
def delete_income(income_id: int) -> dict[str, Any]:
    with connect() as conn:
        income = conn.execute("select amount from incomes where id = ?", (income_id,)).fetchone()
        if income:
            conn.execute("delete from incomes where id = ?", (income_id,))
            conn.execute(
                """
                update balance
                set current_balance = max(current_balance - ?, 0),
                    cash_available = max(cash_available - ?, 0),
                    updated_at = ?
                where id = 1
                """,
                (income["amount"], income["amount"], datetime.utcnow().isoformat()),
            )
    return get_state()


@app.delete("/api/expenses/{expense_id}")
def delete_expense(expense_id: int) -> dict[str, Any]:
    with connect() as conn:
        conn.execute("delete from expenses where id = ?", (expense_id,))
    return get_state()


@app.post("/api/scheduled-expenses")
def create_scheduled_expense(payload: ScheduledExpenseIn) -> dict[str, Any]:
    with connect() as conn:
        conn.execute(
            """
            insert into scheduled_expenses (due_date, title, amount, paid, created_at)
            values (?, ?, ?, ?, ?)
            """,
            (
                payload.due_date.isoformat(),
                payload.title,
                payload.amount,
                int(payload.paid),
                datetime.utcnow().isoformat(),
            ),
        )
    return get_state()


@app.patch("/api/scheduled-expenses/{scheduled_id}/toggle")
def toggle_scheduled_expense(scheduled_id: int) -> dict[str, Any]:
    with connect() as conn:
        conn.execute(
            "update scheduled_expenses set paid = case paid when 1 then 0 else 1 end where id = ?",
            (scheduled_id,),
        )
    return get_state()


@app.delete("/api/scheduled-expenses/{scheduled_id}")
def delete_scheduled_expense(scheduled_id: int) -> dict[str, Any]:
    with connect() as conn:
        conn.execute("delete from scheduled_expenses where id = ?", (scheduled_id,))
    return get_state()


@app.post("/api/planned-spending")
def create_planned_spending(payload: PlannedSpendingIn) -> dict[str, Any]:
    if payload.allocation_scope not in {"week", "period"}:
        raise HTTPException(status_code=400, detail="Invalid allocation scope")
    with connect() as conn:
        conn.execute(
            """
            insert into planned_spending (due_date, title, amount, allocation_scope, created_at)
            values (?, ?, ?, ?, ?)
            """,
            (
                payload.due_date.isoformat(),
                payload.title,
                payload.amount,
                payload.allocation_scope,
                datetime.utcnow().isoformat(),
            ),
        )
    return get_state()


@app.delete("/api/planned-spending/{planned_id}")
def delete_planned_spending(planned_id: int) -> dict[str, Any]:
    with connect() as conn:
        conn.execute("delete from planned_spending where id = ?", (planned_id,))
    return get_state()
