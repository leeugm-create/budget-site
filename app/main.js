// main.js — Hearthbook's wiring: the hash router, the nav's active state,
// and every control on every page. Views render HTML carrying data-action /
// data-form / data-input hooks; this file is the single place that answers
// them, always by changing store.js state and rendering the current page
// again. Nothing here computes a money figure — that is store.js's job.

import {
  addContribution, addTransaction, deleteTransaction, markBillPaid,
  setBudget, state, unmarkBillPaid, updateTransaction,
} from './store.js';
import { budgetsView, billsView, dashboardView, goalsView, reportsView, transactionsView } from './views.js';

const mount = document.getElementById('app');

// The transactions page keeps its own working state: the three filters and
// whichever entry (if any) is open in the edit form.
const txnUi = { month: 'all', category: 'all', query: '', editingId: null };

const pageFor = {
  dashboard: dashboardView,
  transactions: () => transactionsView(txnUi),
  budgets: budgetsView,
  bills: billsView,
  goals: goalsView,
  reports: reportsView,
};

function routeName() {
  const first = location.hash.replace(/^#\/?/, '').split('/')[0];
  return pageFor[first] !== undefined ? first : 'dashboard';
}

function paint() {
  const route = routeName();
  mount.innerHTML = pageFor[route]();
  const links = document.querySelectorAll('#main-nav a');
  for (const a of links) a.classList.toggle('active', a.dataset.route === route);
}

export function render() {
  paint();
  window.scrollTo(0, 0);
}

// Re-render without losing the reader's place — used while typing in a
// filter or deleting a row, where jumping to the top would be rude.
function renderInPlace() {
  const y = window.scrollY;
  paint();
  window.scrollTo(0, y);
}

function resetTxnFilters() {
  txnUi.month = 'all';
  txnUi.category = 'all';
  txnUi.query = '';
}

function findBill(id) {
  return state.bills.find((b) => b.id === id);
}

function cents(n) {
  return Math.round(n * 100) / 100;
}

// ——— Clicks on anything carrying a data-action hook ———
const clickActions = {
  'edit-txn': (el) => {
    txnUi.editingId = Number(el.dataset.id);
    render();
    const form = document.querySelector('.txn-form');
    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'cancel-edit': () => {
    txnUi.editingId = null;
    render();
  },
  'clear-filters': () => {
    resetTxnFilters();
    renderInPlace();
  },
  'del-txn': (el) => {
    const id = Number(el.dataset.id);
    if (txnUi.editingId === id) txnUi.editingId = null;
    deleteTransaction(id);
    renderInPlace();
  },
  'pay-bill': (el) => {
    const bill = findBill(el.dataset.id);
    if (bill) markBillPaid(bill);
    render();
  },
  'unpay-bill': (el) => {
    const bill = findBill(el.dataset.id);
    if (bill) unmarkBillPaid(bill);
    render();
  },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (el === null) return;
  const handler = clickActions[el.dataset.action];
  if (handler) handler(el);
});

// ——— Form submissions ———
function saveTransaction(form) {
  const data = new FormData(form);
  const fields = {
    date: data.get('date'),
    payee: String(data.get('payee')).trim(),
    category: data.get('category'),
    amount: cents(Number(data.get('amount'))),
    note: String(data.get('note') === null ? '' : data.get('note')).trim(),
  };
  if (fields.payee === '' || !(fields.amount > 0)) return;
  const editingId = data.get('id');
  if (editingId) {
    updateTransaction(Number(editingId), fields);
    txnUi.editingId = null;
  } else {
    addTransaction(fields);
  }
  // After a save, show the month and category the entry belongs to, so the
  // reader can see it at once instead of hunting through the filters.
  resetTxnFilters();
  render();
}

function saveBudget(form) {
  const data = new FormData(form);
  const limit = Math.round(Number(data.get('limit')));
  if (Number.isFinite(limit) && limit >= 0) setBudget(form.dataset.id, limit);
  render();
}

function saveContribution(form) {
  const goal = state.goals.find((g) => g.id === form.dataset.id);
  const data = new FormData(form);
  const amount = cents(Number(data.get('amount')));
  if (goal && amount > 0) {
    addContribution(goal, amount, String(data.get('note') === null ? '' : data.get('note')).trim());
  }
  render();
}

const submitForms = {
  txn: saveTransaction,
  budget: saveBudget,
  contribute: saveContribution,
};

document.addEventListener('submit', (ev) => {
  const form = ev.target.closest('[data-form]');
  if (form === null) return;
  ev.preventDefault();
  const handler = submitForms[form.dataset.form];
  if (handler) handler(form);
});

// ——— Live filter inputs on the transactions page ———
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (el === null || el.dataset.input !== 'query') return;
  txnUi.query = el.value;
  // Rebuild the list but keep the caret where the reader left it.
  const caret = el.selectionStart;
  renderInPlace();
  const again = document.querySelector('[data-input="query"]');
  if (again) {
    again.focus();
    again.setSelectionRange(caret, caret);
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (el === null) return;
  if (el.dataset.input === 'category') {
    txnUi.category = el.value;
    renderInPlace();
  } else if (el.dataset.input === 'month') {
    txnUi.month = el.value;
    renderInPlace();
  }
});

window.addEventListener('hashchange', render);

render();
