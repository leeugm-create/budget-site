// store.js — the household's live ledger and every sum the site shows.
// Views never add numbers up themselves: they ask here, so the dashboard,
// the budgets page and the reports always agree with the transaction list,
// even right after an edit, a bill payment or a goal contribution.
//
// The state starts as a copy of the seed data, then only ever changes
// through the mutation functions at the bottom of this file. Nothing else
// writes to it.

import { BILLS, BUDGETS, CATEGORIES, CURRENT_MONTH, GOALS, TODAY, TRANSACTIONS } from './data.js';

// The seed rows are bare arrays; give each transaction a stable id in the
// order it appears in the file, so edits and deletes can find it again.
let idCounter = 0;
function makeTxn(date, payee, category, amount, note) {
  idCounter += 1;
  return { id: idCounter, date, payee, category, amount, note: note === undefined ? '' : note };
}

export const state = {
  transactions: TRANSACTIONS.map((row) => makeTxn(row[0], row[1], row[2], row[3], row[4])),
  budgets: Object.assign({}, BUDGETS),
  bills: BILLS.map((b) => Object.assign({}, b, { paidMonths: b.paidMonths.slice(), paidTxnId: null })),
  goals: GOALS.map((g) => Object.assign({}, g, {
    contributions: g.contributions.map((c) => ({ date: c[0], amount: c[1], note: c[2] })),
  })),
};

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id);
export const expenseCategories = () => CATEGORIES.filter((c) => c.id !== 'income');
export const monthOf = (date) => date.slice(0, 7);
export const isIncome = (t) => t.category === 'income';

const round2 = (n) => Math.round(n * 100) / 100;

// Newest first; two entries on the same day fall back to id order, so the
// list is stable no matter how many times it is re-sorted.
function newestFirst(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.id - a.id;
}

function oldestFirst(a, b) {
  return a.date < b.date ? -1 : 1;
}

export function transactionsInMonth(key) {
  return state.transactions.filter((t) => monthOf(t.date) === key).sort(newestFirst);
}

export function monthsPresent() {
  const seen = new Set();
  for (const t of state.transactions) seen.add(monthOf(t.date));
  return [...seen].sort();
}

export function incomeInMonth(key) {
  let sum = 0;
  for (const t of transactionsInMonth(key)) if (isIncome(t)) sum += t.amount;
  return round2(sum);
}

export function spendingInMonth(key) {
  let sum = 0;
  for (const t of transactionsInMonth(key)) if (!isIncome(t)) sum += t.amount;
  return round2(sum);
}

export function balanceInMonth(key) {
  return round2(incomeInMonth(key) - spendingInMonth(key));
}

export function savingsRate(key) {
  const inc = incomeInMonth(key);
  if (inc === 0) return 0;
  return balanceInMonth(key) / inc;
}

// [{category, total}] for one month's spending, biggest first.
export function spendingByCategory(key) {
  const totals = new Map();
  for (const t of transactionsInMonth(key)) {
    if (isIncome(t)) continue;
    const prev = totals.has(t.category) ? totals.get(t.category) : 0;
    totals.set(t.category, round2(prev + t.amount));
  }
  const rows = [];
  for (const [id, total] of totals) rows.push({ category: categoryById(id), total });
  rows.sort((a, b) => b.total - a.total);
  return rows;
}

// One row per budgeted category for a month: limit, spent, left, share used.
// "close" starts at 85% of the limit; anything past the limit is "over".
export function budgetRows(key) {
  const month = key === undefined ? CURRENT_MONTH : key;
  const spentById = new Map();
  for (const r of spendingByCategory(month)) spentById.set(r.category.id, r.total);
  const rows = expenseCategories().map((category) => {
    const limit = state.budgets[category.id] === undefined ? 0 : state.budgets[category.id];
    const spent = spentById.has(category.id) ? spentById.get(category.id) : 0;
    const share = limit > 0 ? spent / limit : 0;
    let status = 'ok';
    if (spent > limit) status = 'over';
    else if (share >= 0.85) status = 'close';
    return { category, limit, spent, left: round2(limit - spent), share, status };
  });
  rows.sort((a, b) => b.share - a.share);
  return rows;
}

export function recentTransactions(n) {
  const count = n === undefined ? 8 : n;
  return [...state.transactions].sort(newestFirst).slice(0, count);
}

// [{payee, total, count}] for a month's spending, biggest first.
export function topPayees(key, n) {
  const count = n === undefined ? 5 : n;
  const totals = new Map();
  for (const t of transactionsInMonth(key)) {
    if (isIncome(t)) continue;
    let row = totals.get(t.payee);
    if (row === undefined) {
      row = { payee: t.payee, total: 0, count: 0 };
      totals.set(t.payee, row);
    }
    row.total = round2(row.total + t.amount);
    row.count += 1;
  }
  return [...totals.values()].sort((a, b) => b.total - a.total).slice(0, count);
}

export function biggestExpenses(key, n) {
  const count = n === undefined ? 5 : n;
  const spends = transactionsInMonth(key).filter((t) => !isIncome(t));
  spends.sort((a, b) => b.amount - a.amount);
  return spends.slice(0, count);
}

// ——— Bills ———
// A bill's standing for a month, worked out from its due day, the months
// already marked paid, and TODAY: paid, overdue, due soon (within a week)
// or upcoming. A settled bill reports its next due date, in the following
// month, so the page can say when it lands again.
export function billStatus(bill, key) {
  const month = key === undefined ? CURRENT_MONTH : key;
  const [year, mon] = month.split('-').map((p) => parseInt(p, 10));
  const dueDay = String(bill.dueDay).padStart(2, '0');
  const dueDate = month + '-' + dueDay;
  if (bill.paidMonths.includes(month)) {
    const nextMonth = mon === 12 ? (year + 1) + '-01' : year + '-' + String(mon + 1).padStart(2, '0');
    return { kind: 'paid', label: 'Paid', dueDate, nextDate: nextMonth + '-' + dueDay };
  }
  const todayDay = parseInt(TODAY.slice(8, 10), 10);
  const daysLeft = bill.dueDay - todayDay;
  if (daysLeft < 0) {
    return { kind: 'overdue', label: 'Overdue by ' + (-daysLeft) + ' days', dueDate };
  }
  if (daysLeft <= 7) {
    const label = daysLeft === 0 ? 'Due today' : 'Due in ' + daysLeft + ' days';
    return { kind: 'soon', label, dueDate };
  }
  return { kind: 'upcoming', label: 'Upcoming', dueDate };
}

export function billsTotal() {
  // The monthly bill total does not depend on which month is being viewed:
  // the same nine bills recur every month, so this is a plain sum.
  let sum = 0;
  for (const b of state.bills) sum += b.amount;
  return round2(sum);
}

export function billsPaidTotal(key) {
  const month = key === undefined ? CURRENT_MONTH : key;
  let sum = 0;
  for (const b of state.bills) if (b.paidMonths.includes(month)) sum += b.amount;
  return round2(sum);
}

// Marking a bill paid also writes its payment into the transaction list,
// so the month's spending moves with it; undoing takes both back out.
export function markBillPaid(bill) {
  if (bill.paidMonths.includes(CURRENT_MONTH)) return;
  const entry = makeTxn(TODAY, bill.provider, bill.category, bill.amount, 'Bill payment — ' + bill.name.toLowerCase());
  state.transactions.push(entry);
  bill.paidTxnId = entry.id;
  bill.paidMonths.push(CURRENT_MONTH);
}

export function unmarkBillPaid(bill) {
  bill.paidMonths = bill.paidMonths.filter((k) => k !== CURRENT_MONTH);
  if (bill.paidTxnId !== null) {
    const gone = bill.paidTxnId;
    state.transactions = state.transactions.filter((t) => t.id !== gone);
    bill.paidTxnId = null;
  }
}

// ——— Goals ———
export function goalSaved(goal) {
  let sum = 0;
  for (const c of goal.contributions) sum += c.amount;
  return round2(sum);
}

export function addContribution(goal, amount, note) {
  goal.contributions.push({ date: TODAY, amount, note: note ? note : 'Set aside' });
  goal.contributions.sort(oldestFirst);
}

// ——— Editing ———
export function addTransaction(fields) {
  const entry = makeTxn(fields.date, fields.payee, fields.category, fields.amount, fields.note);
  state.transactions.push(entry);
  return entry;
}

export function updateTransaction(id, fields) {
  const found = state.transactions.find((x) => x.id === id);
  if (found !== undefined) Object.assign(found, fields);
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
}

export function setBudget(categoryId, limit) {
  state.budgets[categoryId] = limit;
}
