// store.js — the household's live state and every sum the site shows.
// Views never add numbers up themselves: they ask here, so the dashboard,
// the budgets page and the reports always agree with the transaction list,
// even right after an edit.

import { BILLS, BUDGETS, CATEGORIES, CURRENT_MONTH, GOALS, TODAY, TRANSACTIONS } from './data.js';

let nextId = 1;
const txn = (date, payee, category, amount, note) => ({
  id: nextId++, date, payee, category, amount, note: note ?? '',
});

export const state = {
  transactions: TRANSACTIONS.map((r) => txn(...r)),
  budgets: { ...BUDGETS },
  bills: BILLS.map((b) => ({ ...b, paidMonths: [...b.paidMonths], paidTxnId: null })),
  goals: GOALS.map((g) => ({
    ...g,
    contributions: g.contributions.map(([date, amount, note]) => ({ date, amount, note })),
  })),
};

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id);
export const expenseCategories = () => CATEGORIES.filter((c) => c.id !== 'income');
export const monthOf = (date) => date.slice(0, 7);
export const isIncome = (t) => t.category === 'income';
const round2 = (n) => Math.round(n * 100) / 100;

export function transactionsInMonth(key) {
  return state.transactions
    .filter((t) => monthOf(t.date) === key)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
}

export function monthsPresent() {
  const keys = [...new Set(state.transactions.map((t) => monthOf(t.date)))].sort();
  return keys;
}

export function incomeInMonth(key) {
  return round2(transactionsInMonth(key).filter(isIncome).reduce((s, t) => s + t.amount, 0));
}

export function spendingInMonth(key) {
  return round2(transactionsInMonth(key).filter((t) => !isIncome(t)).reduce((s, t) => s + t.amount, 0));
}

export function balanceInMonth(key) {
  return round2(incomeInMonth(key) - spendingInMonth(key));
}

export function savingsRate(key) {
  const inc = incomeInMonth(key);
  return inc === 0 ? 0 : balanceInMonth(key) / inc;
}

// [{category, total}] for one month's spending, biggest first.
export function spendingByCategory(key) {
  const totals = new Map();
  for (const t of transactionsInMonth(key)) {
    if (isIncome(t)) continue;
    totals.set(t.category, round2((totals.get(t.category) ?? 0) + t.amount));
  }
  return [...totals.entries()]
    .map(([id, total]) => ({ category: categoryById(id), total }))
    .sort((a, b) => b.total - a.total);
}

// One row per budgeted category for a month: limit, spent, left, share used.
export function budgetRows(key = CURRENT_MONTH) {
  const spent = new Map(spendingByCategory(key).map((r) => [r.category.id, r.total]));
  return expenseCategories().map((category) => {
    const limit = state.budgets[category.id] ?? 0;
    const used = spent.get(category.id) ?? 0;
    return {
      category,
      limit,
      spent: used,
      left: round2(limit - used),
      share: limit > 0 ? used / limit : 0,
      status: used > limit ? 'over' : used / limit >= 0.85 ? 'close' : 'ok',
    };
  }).sort((a, b) => b.share - a.share);
}

export function recentTransactions(n = 8) {
  return [...state.transactions]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id))
    .slice(0, n);
}

// [{payee, total, count}] for a month's spending, biggest first.
export function topPayees(key, n = 5) {
  const totals = new Map();
  for (const t of transactionsInMonth(key)) {
    if (isIncome(t)) continue;
    const row = totals.get(t.payee) ?? { payee: t.payee, total: 0, count: 0 };
    row.total = round2(row.total + t.amount);
    row.count += 1;
    totals.set(t.payee, row);
  }
  return [...totals.values()].sort((a, b) => b.total - a.total).slice(0, n);
}

export function biggestExpenses(key, n = 5) {
  return transactionsInMonth(key).filter((t) => !isIncome(t))
    .sort((a, b) => b.amount - a.amount).slice(0, n);
}

// ——— Bills ———
// A bill's November standing, worked out from its due day, its paid months
// and TODAY: paid, overdue, due soon (within a week) or upcoming; anything
// already settled shows its next due date in December instead.
export function billStatus(bill, key = CURRENT_MONTH) {
  const [y, m] = key.split('-').map(Number);
  const due = `${key}-${String(bill.dueDay).padStart(2, '0')}`;
  if (bill.paidMonths.includes(key)) {
    const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
    return { kind: 'paid', label: 'Paid', dueDate: due, nextDate: `${next}-${String(bill.dueDay).padStart(2, '0')}` };
  }
  const todayDay = Number(TODAY.slice(8, 10));
  if (bill.dueDay < todayDay) return { kind: 'overdue', label: `Overdue by ${todayDay - bill.dueDay} days`, dueDate: due };
  if (bill.dueDay - todayDay <= 7) return { kind: 'soon', label: bill.dueDay === todayDay ? 'Due today' : `Due in ${bill.dueDay - todayDay} days`, dueDate: due };
  return { kind: 'upcoming', label: 'Upcoming', dueDate: due };
}

export function billsTotal(key = CURRENT_MONTH) {
  return round2(state.bills.reduce((s, b) => s + b.amount, 0));
}

export function billsPaidTotal(key = CURRENT_MONTH) {
  return round2(state.bills.filter((b) => b.paidMonths.includes(key)).reduce((s, b) => s + b.amount, 0));
}

// Marking a bill paid also writes its payment into the transaction list, so
// the month's spending moves with it; undoing takes both back out.
export function markBillPaid(bill) {
  if (bill.paidMonths.includes(CURRENT_MONTH)) return;
  const t = txn(TODAY, bill.provider, bill.category, bill.amount, `Bill payment — ${bill.name.toLowerCase()}`);
  state.transactions.push(t);
  bill.paidTxnId = t.id;
  bill.paidMonths.push(CURRENT_MONTH);
}

export function unmarkBillPaid(bill) {
  bill.paidMonths = bill.paidMonths.filter((k) => k !== CURRENT_MONTH);
  if (bill.paidTxnId !== null) {
    state.transactions = state.transactions.filter((t) => t.id !== bill.paidTxnId);
    bill.paidTxnId = null;
  }
}

// ——— Goals ———
export function goalSaved(goal) {
  return round2(goal.contributions.reduce((s, c) => s + c.amount, 0));
}

export function addContribution(goal, amount, note) {
  goal.contributions.push({ date: TODAY, amount, note: note || 'Set aside' });
  goal.contributions.sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ——— Editing ———
export function addTransaction({ date, payee, category, amount, note }) {
  const t = txn(date, payee, category, amount, note);
  state.transactions.push(t);
  return t;
}

export function updateTransaction(id, fields) {
  const t = state.transactions.find((x) => x.id === id);
  if (t) Object.assign(t, fields);
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
}

export function setBudget(categoryId, limit) {
  state.budgets[categoryId] = limit;
}
