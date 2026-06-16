import { useEffect, useMemo, useState, type ReactElement } from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Moon,
  Pencil,
  Plus,
  ReceiptText,
  Sun,
  Target,
  Trash2,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button, Card, GhostButton, Input, Label, Select } from "./components/ui";
import { numberInput, vnd } from "./lib/utils";
import { useFinanceStore } from "./store/financeStore";
import type { Category, Expense, Income, PlannedSpending } from "./types";

dayjs.extend(customParseFormat);

const categories: Category[] = ["Food", "Transportation", "Shopping", "Education", "Entertainment", "Other"];
const categoryLabels: Record<Category, string> = {
  Food: "Ăn uống",
  Transportation: "Di chuyển",
  Shopping: "Mua sắm",
  Education: "Học tập",
  Entertainment: "Giải trí",
  Other: "Khác",
};
const chartColors = ["#14b8a6", "#f59e0b", "#2563eb", "#e11d48", "#8b5cf6", "#0f766e"];

function fieldValue(value: number) {
  return value ? String(value) : "";
}

function tooltipVnd(value: unknown) {
  return vnd(Number(value) || 0);
}

function formatDateInput(value: string) {
  return value ? dayjs(value).format("DD-MM-YY") : "";
}

function parseDateInput(value: string, fallback: string) {
  const trimmed = value.trim();
  const parsed = dayjs(trimmed, ["DD-MM-YYYY", "D-M-YYYY", "DD-MM-YY", "D-M-YY"], true);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : fallback;
}

function parseOptionalDateInput(value: string) {
  const trimmed = value.trim();
  const parsed = dayjs(trimmed, ["DD-MM-YYYY", "D-M-YYYY", "DD-MM-YY", "D-M-YY"], true);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : null;
}

export default function App() {
  const {
    data,
    loading,
    error,
    fetchState,
    saveBalance,
    saveGoal,
    addExpense,
    updateExpense,
    deleteExpense,
    addPlannedSpending,
    deletePlannedSpending,
  } =
    useFinanceStore();
  const [dark, setDark] = useState(false);
  const [showLimitPopup, setShowLimitPopup] = useState(false);
  const [showExpensePopup, setShowExpensePopup] = useState(false);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    const prompt = new URLSearchParams(window.location.search).get("prompt");
    setShowLimitPopup(prompt === "limit");
    setShowExpensePopup(prompt === "expense");
  }, []);

  const todaySpent = useMemo(() => {
    if (!data) return 0;
    return data.expenses.filter((expense) => expense.date === data.snapshot.today).reduce((sum, expense) => sum + expense.amount, 0);
  }, [data]);

  const warnings = useMemo(() => {
    if (!data) return [];
    const today = dayjs(data.snapshot.today);
    return [
      data.snapshot.daily_allowance < 0 ? `Hôm nay đã chi vượt mức ${vnd(Math.abs(data.snapshot.daily_allowance))}.` : "",
      data.snapshot.goal_at_risk ? "Kỳ chi tiêu đang có rủi ro vì ngân sách còn lại âm hoặc đã qua ngày kết thúc." : "",
    ].filter(Boolean);
  }, [data, todaySpent]);

  if (loading && !data) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-foreground/70">Đang tải dữ liệu...</main>;
  }

  if (error || !data) {
    return <main className="flex min-h-screen items-center justify-center p-6 text-sm text-danger">{error ?? "Không có dữ liệu"}</main>;
  }

  const { snapshot, expenses, incomes, planned_spending: plannedSpending } = data;
  const store = useFinanceStore.getState();

  return (
    <main className="min-h-screen">
      {showLimitPopup ? <DailyPopup snapshot={snapshot} onClose={() => setShowLimitPopup(false)} /> : null}
      {showExpensePopup ? <ExpensePopup snapshot={snapshot} onAddExpense={store.addExpense} onClose={() => setShowExpensePopup(false)} /> : null}

      <header className="border-b border-border bg-card/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Nhịp Chi Tiêu</h1>
            <p className="text-sm text-foreground/60">Hôm nay còn được tiêu {vnd(snapshot.daily_allowance)}</p>
          </div>
          <GhostButton onClick={() => setDark((value) => !value)} aria-label="Doi giao dien">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </GhostButton>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="space-y-5">
          <Dashboard snapshot={snapshot} warnings={warnings} />
          <Forms
            snapshot={snapshot}
            onSaveBalance={saveBalance}
            onSaveGoal={saveGoal}
            onAddExpense={addExpense}
            onAddIncome={store.addIncome}
            onAddPlannedSpending={addPlannedSpending}
          />
          <CalendarView expenses={expenses} plannedSpending={plannedSpending} endDate={snapshot.goal.target_date} />
        </section>

        <aside className="space-y-5">
          <Notifications warnings={warnings} />
          <PlannedSpendingList plannedSpending={plannedSpending} onDelete={deletePlannedSpending} />
          <IncomeList incomes={incomes} onDelete={store.deleteIncome} />
          <ExpenseList expenses={expenses} onUpdate={updateExpense} onDelete={deleteExpense} />
          <Analytics expenses={expenses} snapshot={snapshot} />
        </aside>
      </div>
    </main>
  );
}

function ExpensePopup({ snapshot, onAddExpense, onClose }: { snapshot: any; onAddExpense: (expense: Omit<Expense, "id">) => Promise<void>; onClose: () => void }) {
  const [expense, setExpense] = useState({ date: snapshot.today, category: "Food" as Category, description: "Chi tiêu trong ngày", amount: 0 });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Nhập chi tiêu hôm nay</h2>
            <p className="text-sm text-foreground/60">Ngày {dayjs(snapshot.today).format("DD/MM/YYYY")}</p>
          </div>
          <GhostButton onClick={onClose} aria-label="Dong" className="h-9 w-9 px-0">
            <X size={18} />
          </GhostButton>
        </div>
        <div className="space-y-3">
          <div>
            <Label>Danh mục</Label>
            <Select value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value as Category })}>
              {categories.map((category) => (
                <option key={category} value={category}>{categoryLabels[category]}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Mô tả</Label>
            <Input value={expense.description} onChange={(event) => setExpense({ ...expense, description: event.target.value })} />
          </div>
          <Field label="Tổng tiền đã chi" value={fieldValue(expense.amount)} onChange={(value) => setExpense({ ...expense, amount: numberInput(value) })} />
        </div>
        <Button
          className="mt-4 w-full"
          onClick={async () => {
            if (!expense.description || !expense.amount) return;
            await onAddExpense(expense);
            onClose();
          }}
        >
          <Check size={17} /> Lưu chi tiêu để tính ngày mai
        </Button>
      </div>
    </div>
  );
}

function DailyPopup({ snapshot, onClose }: { snapshot: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Số tiền được tiêu hôm nay</h2>
            <p className="text-sm text-foreground/60">Ngày {dayjs(snapshot.today).format("DD/MM/YYYY")}</p>
          </div>
          <GhostButton onClick={onClose} aria-label="Dong" className="h-9 w-9 px-0">
            <X size={18} />
          </GhostButton>
        </div>
        <Metric label="Ngân sách còn lại" value={vnd(snapshot.remaining_budget)} />
        <Metric label="Hạn mức trước khi chi" value={vnd(snapshot.recommended_today)} />
        <Metric label="Đã chi hôm nay" value={vnd(snapshot.today_spent)} />
        <Metric label="Mức gốc trước dự trù" value={vnd(snapshot.base_daily_allowance)} />
        <Metric label="Giảm do dự trù" value={vnd(snapshot.planned_daily_reduction)} />
        <Metric label="Ngày còn lại trong kỳ" value={`${snapshot.remaining_days} ngày`} />
        <div className="mt-4 rounded-lg bg-primary p-4 text-white">
          <p className="text-sm opacity-80">Bạn còn được tiêu hôm nay</p>
          <p className="text-3xl font-bold">{vnd(snapshot.daily_allowance)}</p>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ snapshot, warnings }: { snapshot: any; warnings: string[] }) {
  const metrics: Array<[string, string, LucideIcon]> = [
    ["Tổng tiền để chia", vnd(snapshot.balance.current_balance), WalletCards],
    ["Đã chi trong kỳ", vnd(snapshot.total_spent), ReceiptText],
    ["Tiền còn lại để chia", vnd(snapshot.remaining_budget), Target],
    ["Ngày còn lại", `${snapshot.remaining_days} ngày`, CalendarDays],
    ["Còn được tiêu hôm nay", vnd(snapshot.daily_allowance), WalletCards],
    ["Đã chi hôm nay", vnd(snapshot.today_spent), ReceiptText],
    ["Giảm do dự trù", vnd(snapshot.planned_daily_reduction), Target],
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(([label, value, Icon]) => (
          <Card key={String(label)}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-foreground/60">{label as string}</p>
                <p className="mt-1 text-xl font-bold">{value as string}</p>
              </div>
              <Icon className="text-primary" size={24} />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4">
        <Card className={warnings.length ? "border-danger/50" : ""}>
          <h2 className="mb-3 font-semibold">Trạng thái</h2>
          {warnings.length ? (
            <div className="space-y-2">
              {warnings.map((warning) => (
                <div key={warning} className="flex gap-2 text-sm text-danger">
                  <AlertTriangle size={18} className="shrink-0" />
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex gap-2 text-sm text-primary">
              <Check size={18} />
              <span>Đang theo đúng nhịp chi tiêu.</span>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-3 text-sm">
      <span className="text-foreground/60">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Forms({ snapshot, onSaveBalance, onSaveGoal, onAddExpense, onAddIncome, onAddPlannedSpending }: any) {
  const [balance, setBalance] = useState(snapshot.balance);
  const [goal, setGoal] = useState(snapshot.goal);
  const [expense, setExpense] = useState({ date: snapshot.today, category: "Food" as Category, description: "", amount: 0 });
  const [income, setIncome] = useState({ date: snapshot.today, source: "", amount: 0 });
  const [planned, setPlanned] = useState({
    due_date: snapshot.today,
    title: "",
    amount: 0,
    allocation_scope: "week" as "week" | "period",
  });

  useEffect(() => {
    setBalance(snapshot.balance);
    setGoal(snapshot.goal);
  }, [snapshot.balance, snapshot.goal]);

  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Card>
        <h2 className="mb-4 font-semibold">Số tiền và kỳ chi tiêu</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
          <Field
            label="Số tiền hiện có để chia"
            value={fieldValue(balance.current_balance)}
            onChange={(value) => {
              const amount = numberInput(value);
              setBalance({ current_balance: amount, initial_balance: amount, cash_available: amount });
            }}
          />
          <div>
            <Label>Cach tinh</Label>
            <div className="flex min-h-10 items-center rounded-md border border-border bg-muted px-3 text-sm text-foreground/70">
              Tiền còn lại / ngày còn lại
            </div>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div>
            <Label>Tên kỳ</Label>
            <Input value={goal.name} onChange={(event) => setGoal({ ...goal, name: event.target.value })} />
          </div>
          <div>
            <Label>Ngày bắt đầu</Label>
            <DateInput value={goal.start_date} onChange={(value) => setGoal({ ...goal, start_date: value })} />
          </div>
          <div>
            <Label>Ngày kết thúc</Label>
            <DateInput value={goal.target_date} onChange={(value) => setGoal({ ...goal, target_date: value })} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              await onSaveGoal(goal);
              await onSaveBalance(balance);
            }}
          >
            <Check size={17} /> Lưu số tiền và kỳ
          </Button>
          <GhostButton onClick={() => onSaveGoal(goal)}>
            <Target size={17} /> Lưu kỳ chi tiêu
          </GhostButton>
        </div>
        <div className="mt-5 border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-semibold">Nhận thêm tiền</h3>
          <div className="grid gap-3">
            <div>
              <Label>Nguồn tiền</Label>
              <Input placeholder="Ví dụ: Lương, thưởng" value={income.source} onChange={(event) => setIncome({ ...income, source: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Ngày nhận</Label>
                <DateInput value={income.date} onChange={(value) => setIncome({ ...income, date: value })} />
              </div>
              <Field label="Số tiền" value={fieldValue(income.amount)} onChange={(value) => setIncome({ ...income, amount: numberInput(value) })} />
            </div>
          </div>
          <GhostButton
            className="mt-3"
            onClick={async () => {
              if (!income.source || !income.amount) return;
              await onAddIncome(income);
              setIncome({ ...income, source: "", amount: 0 });
            }}
          >
            <Plus size={17} /> Cộng vào số dư
          </GhostButton>
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold">Ghi nhận chi tiêu</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Ngày</Label>
            <DateInput value={expense.date} onChange={(value) => setExpense({ ...expense, date: value })} />
          </div>
          <div>
            <Label>Danh mục</Label>
            <Select value={expense.category} onChange={(event) => setExpense({ ...expense, category: event.target.value as Category })}>
              {categories.map((category) => (
                <option key={category} value={category}>{categoryLabels[category]}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Mô tả</Label>
            <Input value={expense.description} onChange={(event) => setExpense({ ...expense, description: event.target.value })} />
          </div>
          <Field label="Số tiền" value={fieldValue(expense.amount)} onChange={(value) => setExpense({ ...expense, amount: numberInput(value) })} />
        </div>
        <Button
          className="mt-4"
          onClick={async () => {
            if (!expense.description || !expense.amount) return;
            await onAddExpense(expense);
            setExpense({ ...expense, description: "", amount: 0 });
          }}
        >
          <Plus size={17} /> Thêm chi tiêu
        </Button>

        <div className="mt-5 border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-semibold">Dự trù chi tiêu</h3>
          <div className="grid gap-3">
            <div>
              <Label>Tên khoản</Label>
              <Input placeholder="Ví dụ: Cuối tuần" value={planned.title} onChange={(event) => setPlanned({ ...planned, title: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Ngày cần tiền</Label>
                <DateInput value={planned.due_date} onChange={(value) => setPlanned({ ...planned, due_date: value })} />
              </div>
              <Field label="Số tiền" value={fieldValue(planned.amount)} onChange={(value) => setPlanned({ ...planned, amount: numberInput(value) })} />
            </div>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
            <Select
              value={planned.allocation_scope}
              onChange={(event) => setPlanned({ ...planned, allocation_scope: event.target.value as "week" | "period" })}
            >
              <option value="week">Giảm trong tuần đó</option>
              <option value="period">Giảm trong cả chu kỳ</option>
            </Select>
            <GhostButton
              onClick={async () => {
                if (!planned.amount) return;
                await onAddPlannedSpending({
                  ...planned,
                  title: planned.title.trim() || "Dự trù chi tiêu",
                });
                setPlanned({ ...planned, title: "", amount: 0 });
              }}
            >
              <Plus size={17} /> Thêm dự trù
            </GhostButton>
          </div>
        </div>

      </Card>
    </div>
  );
}

function PlannedSpendingList({
  plannedSpending,
  onDelete,
}: {
  plannedSpending: PlannedSpending[];
  onDelete: (id: number) => void;
}) {
  return (
    <Card>
      <h2 className="mb-3 font-semibold">Dự trù chi tiêu</h2>
      <div className="space-y-3">
        {plannedSpending.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{item.title}</p>
              <p className="text-foreground/55">
                {dayjs(item.due_date).format("DD/MM/YYYY")} - {item.allocation_scope === "week" ? "Theo tuần" : "Theo chu kỳ"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <strong>{vnd(item.amount)}</strong>
              <GhostButton className="h-8 w-8 px-0" onClick={() => onDelete(item.id)} aria-label="Xóa dự trù">
                <Trash2 size={16} />
              </GhostButton>
            </div>
          </div>
        ))}
        {!plannedSpending.length ? <p className="text-sm text-foreground/60">Chưa có khoản dự trù.</p> : null}
      </div>
    </Card>
  );
}

function DateInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(formatDateInput(value));

  useEffect(() => {
    setText(formatDateInput(value));
  }, [value]);

  return (
    <Input
      inputMode="numeric"
      placeholder="dd-mm-yy"
      value={text}
      onChange={(event) => {
        const nextText = event.target.value;
        setText(nextText);
        const parsed = parseOptionalDateInput(nextText);
        if (parsed) {
          onChange(parsed);
        }
      }}
      onBlur={() => {
        const parsed = parseDateInput(text, value);
        onChange(parsed);
        setText(formatDateInput(parsed));
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function IncomeList({ incomes, onDelete }: { incomes: Income[]; onDelete: (id: number) => void }) {
  return (
    <Card>
      <h2 className="mb-3 font-semibold">Tiền nhận thêm</h2>
      <div className="max-h-56 space-y-3 overflow-auto pr-1">
        {incomes.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{item.source}</p>
              <p className="text-foreground/55">{dayjs(item.date).format("DD/MM/YYYY")}</p>
            </div>
            <div className="flex items-center gap-2">
              <strong className="text-primary">+{vnd(item.amount)}</strong>
              <GhostButton className="h-8 w-8 px-0" onClick={() => onDelete(item.id)} aria-label="Xóa tiền nhận">
                <Trash2 size={16} />
              </GhostButton>
            </div>
          </div>
        ))}
        {!incomes.length ? <p className="text-sm text-foreground/60">Chưa có khoản tiền nhận thêm.</p> : null}
      </div>
    </Card>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input inputMode="numeric" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function CalendarView({
  expenses,
  plannedSpending,
  endDate,
}: {
  expenses: Expense[];
  plannedSpending: PlannedSpending[];
  endDate: string;
}) {
  const start = dayjs().startOf("month").startOf("week");
  const days = Array.from({ length: 42 }, (_, index) => start.add(index, "day"));
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">Lịch tháng {dayjs().format("MM/YYYY")}</h2>
        <CalendarDays size={20} className="text-primary" />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-foreground/50">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => <div key={day}>{day}</div>)}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const key = day.format("YYYY-MM-DD");
          const dayExpenses = expenses.filter((item) => item.date === key);
          const dayPlanned = plannedSpending.filter((item) => item.due_date === key);
          const isEndDate = endDate === key;
          return (
            <div key={key} className="min-h-24 rounded-md border border-border bg-background p-2 text-xs">
              <div className="mb-1 flex items-center justify-between">
                <span className={day.month() === dayjs().month() ? "font-semibold" : "text-foreground/40"}>{day.date()}</span>
                {isEndDate ? <Target size={14} className="text-accent" /> : null}
              </div>
              {dayExpenses.slice(0, 2).map((item) => <p key={`e-${item.id}`} className="truncate text-danger">{categoryLabels[item.category]}</p>)}
              {dayPlanned.slice(0, 2).map((item) => <p key={`p-${item.id}`} className="truncate text-accent">{item.title}</p>)}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Notifications({ warnings }: { warnings: string[] }) {
  return (
    <Card>
      <h2 className="mb-3 font-semibold">Cảnh báo</h2>
      <div className="space-y-2">
        {warnings.length ? warnings.map((warning) => (
          <div key={warning} className="flex gap-2 rounded-md bg-danger/10 p-3 text-sm text-danger">
            <AlertTriangle size={18} className="shrink-0" />
            <span>{warning}</span>
          </div>
        )) : <p className="text-sm text-foreground/60">Không có cảnh báo.</p>}
      </div>
    </Card>
  );
}

function ExpenseList({
  expenses,
  onUpdate,
  onDelete,
}: {
  expenses: Expense[];
  onUpdate: (id: number, expense: Omit<Expense, "id">) => Promise<void>;
  onDelete: (id: number) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Omit<Expense, "id"> | null>(null);

  function startEdit(item: Expense) {
    setEditingId(item.id);
    setDraft({
      date: item.date,
      category: item.category,
      description: item.description,
      amount: item.amount,
    });
  }

  return (
    <Card>
      <h2 className="mb-3 font-semibold">Lịch sử chi tiêu</h2>
      <div className="max-h-80 space-y-3 overflow-auto pr-1">
        {expenses.map((item) => (
          editingId === item.id && draft ? (
            <div key={item.id} className="rounded-md border border-border bg-background p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <DateInput value={draft.date} onChange={(value) => setDraft({ ...draft, date: value })} />
                <Select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as Category })}>
                  {categories.map((category) => (
                    <option key={category} value={category}>{categoryLabels[category]}</option>
                  ))}
                </Select>
                <Input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                <Input inputMode="numeric" value={fieldValue(draft.amount)} onChange={(event) => setDraft({ ...draft, amount: numberInput(event.target.value) })} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  onClick={async () => {
                    if (!draft.description || !draft.amount) return;
                    await onUpdate(item.id, draft);
                    setEditingId(null);
                    setDraft(null);
                  }}
                >
                  <Check size={16} /> Lưu
                </Button>
                <GhostButton
                  onClick={() => {
                    setEditingId(null);
                    setDraft(null);
                  }}
                >
                  Hủy
                </GhostButton>
              </div>
            </div>
          ) : (
            <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{item.description}</p>
                <p className="text-foreground/55">{dayjs(item.date).format("DD/MM")} - {categoryLabels[item.category]}</p>
              </div>
              <div className="flex items-center gap-2">
                <strong>{vnd(item.amount)}</strong>
                <GhostButton className="h-8 w-8 px-0" onClick={() => startEdit(item)} aria-label="Sửa chi tiêu">
                  <Pencil size={16} />
                </GhostButton>
                <GhostButton className="h-8 w-8 px-0" onClick={() => onDelete(item.id)} aria-label="Xóa chi tiêu">
                  <Trash2 size={16} />
                </GhostButton>
              </div>
            </div>
          )
        ))}
        {!expenses.length ? <p className="text-sm text-foreground/60">Chưa có chi tiêu.</p> : null}
      </div>
    </Card>
  );
}

function Analytics({ expenses, snapshot }: { expenses: Expense[]; snapshot: any }) {
  const byCategory = categories.map((category) => ({
    name: categoryLabels[category],
    value: expenses.filter((item) => item.category === category).reduce((sum, item) => sum + item.amount, 0),
  })).filter((item) => item.value > 0);
  const trend = Array.from({ length: 14 }, (_, index) => {
    const date = dayjs(snapshot.today).subtract(13 - index, "day").format("YYYY-MM-DD");
    return {
      date: dayjs(date).format("DD/MM"),
      spent: expenses.filter((item) => item.date === date).reduce((sum, item) => sum + item.amount, 0),
      allowance: snapshot.daily_allowance,
      remaining: Math.max(snapshot.remaining_budget - index * snapshot.daily_allowance, 0),
    };
  });

  return (
    <Card>
      <h2 className="mb-4 font-semibold">Phân tích</h2>
      <div className="space-y-6">
        <ChartBox title="Chi theo danh mục">
          <PieChart>
            <Pie data={byCategory} dataKey="value" nameKey="name" outerRadius={72} innerRadius={28} paddingAngle={2}>
              {byCategory.map((_, index) => <Cell key={index} fill={chartColors[index % chartColors.length]} />)}
            </Pie>
            <Tooltip formatter={tooltipVnd} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ChartBox>
        <ChartBox title="Xu hướng chi tiêu">
          <BarChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" fontSize={11} />
            <YAxis hide />
            <Tooltip formatter={tooltipVnd} />
            <Bar dataKey="spent" fill="#2563eb" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartBox>
        <ChartBox title="Lịch sử mức chi mỗi ngày">
          <LineChart data={trend}>
            <XAxis dataKey="date" fontSize={11} />
            <YAxis hide />
            <Tooltip formatter={tooltipVnd} />
            <Line type="monotone" dataKey="allowance" stroke="#f59e0b" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartBox>
        <ChartBox title="Dự phóng ngân sách">
          <AreaChart data={trend}>
            <XAxis dataKey="date" fontSize={11} />
            <YAxis hide />
            <Tooltip formatter={tooltipVnd} />
            <Area type="monotone" dataKey="remaining" stroke="#2563eb" fill="#2563eb33" />
          </AreaChart>
        </ChartBox>
      </div>
    </Card>
  );
}

function ChartBox({ title, children }: { title: string; children: ReactElement }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-foreground/70">{title}</h3>
      <div className="h-44 min-h-44 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
