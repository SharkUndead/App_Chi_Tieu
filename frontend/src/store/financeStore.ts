import { create } from "zustand";
import type { AppStateResponse, Balance, Expense, Goal, Income, PlannedSpending, ScheduledExpense } from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "";

type Store = {
  data: AppStateResponse | null;
  loading: boolean;
  error: string | null;
  fetchState: () => Promise<void>;
  saveBalance: (balance: Balance) => Promise<void>;
  saveGoal: (goal: Goal) => Promise<void>;
  addExpense: (expense: Omit<Expense, "id">) => Promise<void>;
  updateExpense: (id: number, expense: Omit<Expense, "id">) => Promise<void>;
  deleteExpense: (id: number) => Promise<void>;
  addIncome: (income: Omit<Income, "id">) => Promise<void>;
  deleteIncome: (id: number) => Promise<void>;
  addScheduledExpense: (expense: Omit<ScheduledExpense, "id" | "paid"> & { paid?: boolean }) => Promise<void>;
  toggleScheduledExpense: (id: number) => Promise<void>;
  deleteScheduledExpense: (id: number) => Promise<void>;
  addPlannedSpending: (planned: Omit<PlannedSpending, "id">) => Promise<void>;
  deletePlannedSpending: (id: number) => Promise<void>;
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
}

export const useFinanceStore = create<Store>((set, get) => ({
  data: null,
  loading: false,
  error: null,
  fetchState: async () => {
    set({ loading: true, error: null });
    try {
      set({ data: await request<AppStateResponse>("/api/state"), loading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Không tải được dữ liệu", loading: false });
    }
  },
  saveBalance: async (balance) => {
    await request("/api/balance", { method: "PUT", body: JSON.stringify(balance) });
    await get().fetchState();
  },
  saveGoal: async (goal) => {
    await request("/api/goal", { method: "PUT", body: JSON.stringify(goal) });
    await get().fetchState();
  },
  addExpense: async (expense) => {
    set({ data: await request<AppStateResponse>("/api/expenses", { method: "POST", body: JSON.stringify(expense) }) });
  },
  updateExpense: async (id, expense) => {
    set({ data: await request<AppStateResponse>(`/api/expenses/${id}`, { method: "PUT", body: JSON.stringify(expense) }) });
  },
  deleteExpense: async (id) => {
    set({ data: await request<AppStateResponse>(`/api/expenses/${id}`, { method: "DELETE" }) });
  },
  addIncome: async (income) => {
    set({ data: await request<AppStateResponse>("/api/incomes", { method: "POST", body: JSON.stringify(income) }) });
  },
  deleteIncome: async (id) => {
    set({ data: await request<AppStateResponse>(`/api/incomes/${id}`, { method: "DELETE" }) });
  },
  addScheduledExpense: async (expense) => {
    set({
      data: await request<AppStateResponse>("/api/scheduled-expenses", {
        method: "POST",
        body: JSON.stringify(expense),
      }),
    });
  },
  toggleScheduledExpense: async (id) => {
    set({ data: await request<AppStateResponse>(`/api/scheduled-expenses/${id}/toggle`, { method: "PATCH" }) });
  },
  deleteScheduledExpense: async (id) => {
    set({ data: await request<AppStateResponse>(`/api/scheduled-expenses/${id}`, { method: "DELETE" }) });
  },
  addPlannedSpending: async (planned) => {
    set({
      data: await request<AppStateResponse>("/api/planned-spending", {
        method: "POST",
        body: JSON.stringify(planned),
      }),
    });
  },
  deletePlannedSpending: async (id) => {
    set({ data: await request<AppStateResponse>(`/api/planned-spending/${id}`, { method: "DELETE" }) });
  },
}));
