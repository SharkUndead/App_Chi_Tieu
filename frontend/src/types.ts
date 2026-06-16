export type Category =
  | "Food"
  | "Transportation"
  | "Shopping"
  | "Education"
  | "Entertainment"
  | "Other";

export type Balance = {
  current_balance: number;
  initial_balance: number;
  cash_available: number;
};

export type Goal = {
  name: string;
  start_date: string;
  target_date: string;
};

export type Expense = {
  id: number;
  date: string;
  category: Category;
  description: string;
  amount: number;
};

export type Income = {
  id: number;
  date: string;
  source: string;
  amount: number;
};

export type ScheduledExpense = {
  id: number;
  due_date: string;
  title: string;
  amount: number;
  paid: number;
};

export type PlannedSpending = {
  id: number;
  due_date: string;
  title: string;
  amount: number;
  allocation_scope: "week" | "period";
};

export type Snapshot = {
  today: string;
  balance: Balance;
  goal: Goal;
  total_spent: number;
  spent_before_today: number;
  today_spent: number;
  future_scheduled_total: number;
  remaining_budget: number;
  remaining_days: number;
  total_period_days: number;
  base_daily_allowance: number;
  planned_daily_reduction: number;
  recommended_today: number;
  active_planned_total: number;
  planned_projection_total: number;
  daily_allowance: number;
  forecast_balance_on_target_date: number;
  goal_at_risk: boolean;
};

export type AppStateResponse = {
  snapshot: Snapshot;
  expenses: Expense[];
  scheduled_expenses: ScheduledExpense[];
  incomes: Income[];
  planned_spending: PlannedSpending[];
};
