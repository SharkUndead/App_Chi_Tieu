import sqlite3
from datetime import date, datetime
from pathlib import Path

db_path = Path(__file__).resolve().parent.parent / "backend" / "finance.db"
conn = sqlite3.connect(db_path)
try:
    columns = [row[1] for row in conn.execute("pragma table_info(goals)").fetchall()]
    if "start_date" not in columns:
        conn.execute("alter table goals add column start_date text not null default ''")
    conn.execute(
        """
        create table if not exists incomes (
            id integer primary key autoincrement,
            date text not null,
            source text not null,
            amount integer not null,
            created_at text not null
        )
        """
    )
    conn.execute(
        """
        create table if not exists planned_spending (
            id integer primary key autoincrement,
            due_date text not null,
            title text not null,
            amount integer not null,
            allocation_scope text not null,
            created_at text not null
        )
        """
    )
    conn.execute("delete from expenses")
    conn.execute("delete from scheduled_expenses")
    conn.execute("delete from incomes")
    conn.execute("delete from planned_spending")
    conn.execute(
        """
        update balance
        set current_balance = 0,
            initial_balance = 0,
            cash_available = 0,
            updated_at = ?
        where id = 1
        """,
        (datetime.utcnow().isoformat(),),
    )
    conn.execute(
        """
        update goals
        set name = 'Kỳ chi tiêu',
            required_amount = 0,
            start_date = ?,
            target_date = ?,
            updated_at = ?
        where id = 1
        """,
        (date.today().isoformat(), date.today().isoformat(), datetime.utcnow().isoformat()),
    )
    conn.commit()
finally:
    conn.close()

print(f"Reset data in {db_path}")
