// main.js — Hearthbook's wiring: the hash router, the nav's active state, and
// every control on every page. Views render HTML with data-action / data-form
// / data-input hooks; this file is the one place that answers them, always by
// changing store.js state and rendering the current page again.

import {
  addContribution, addTransaction, deleteTransaction, markBillPaid,
  setBudget, state, unmarkBillPaid, updateTransaction,
} from './store.js';
import { budgetsView, billsView, dashboardView, goalsView, reportsView, transactionsView } from './views.js';

const app = document.getElementById('app');

// The transactions page's own working state: its filters and the entry being edited.
const txnUi = { month: 'all', category: 'all', query: '', editingId: null };

const routes = {
  dashboard: () => dashboardView(),
  transactions: () => transactionsView(txnUi),
  budgets: () => budgetsView(),
  bills: () => billsView(),
  goals: () => goalsView(),
  reports: () => reportsView(),
};

function currentRoute() {
  const name = location.hash.replace(/^#\/?/, '').split('/')[0];
  return routes[name] ? name : 'dashboard';
}

export function render() {
  const route = currentRoute();
  app.innerHTML = routes[route]();
  document.querySelectorAll('#main-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === route);
  });
  window.scrollTo(0, 0);
}

// Re-render without losing the reader's place (used while typing in a filter).
function renderKeepScroll() {
  const y = window.scrollY;
  const route = currentRoute();
  app.innerHTML = routes[route]();
  window.scrollTo(0, y);
}

window.addEventListener('hashchange', render);

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const id = Number(el.dataset.id);
  switch (el.dataset.action) {
    case 'edit-txn':
      txnUi.editingId = id;
      render();
      document.querySelector('.txn-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    case 'cancel-edit':
      txnUi.editingId = null;
      render();
      break;
    case 'clear-filters':
      txnUi.month = 'all';
      txnUi.category = 'all';
      txnUi.query = '';
      renderKeepScroll();
      break;
    case 'del-txn':
      if (txnUi.editingId === id) txnUi.editingId = null;
      deleteTransaction(id);
      renderKeepScroll();
      break;
    case 'pay-bill': {
      const bill = state.bills.find((b) => b.id === el.dataset.id);
      if (bill) markBillPaid(bill);
      render();
      break;
    }
    case 'unpay-bill': {
      const bill = state.bills.find((b) => b.id === el.dataset.id);
      if (bill) unmarkBillPaid(bill);
      render();
      break;
    }
  }
});

document.addEventListener('submit', (ev) => {
  const form = ev.target.closest('[data-form]');
  if (!form) return;
  ev.preventDefault();
  const data = new FormData(form);
  switch (form.dataset.form) {
    case 'txn': {
      const fields = {
        date: data.get('date'),
        payee: String(data.get('payee')).trim(),
        category: data.get('category'),
        amount: Math.round(Number(data.get('amount')) * 100) / 100,
        note: String(data.get('note') ?? '').trim(),
      };
      if (!fields.payee || !(fields.amount > 0)) return;
      const editingId = data.get('id');
      if (editingId) {
        updateTransaction(Number(editingId), fields);
        txnUi.editingId = null;
      } else {
        addTransaction(fields);
      }
      // Show the month and category the saved entry belongs to, so it is visible at once.
      txnUi.month = 'all';
      txnUi.category = 'all';
      txnUi.query = '';
      render();
      break;
    }
    case 'budget': {
      const limit = Math.round(Number(data.get('limit')));
      if (Number.isFinite(limit) && limit >= 0) setBudget(form.dataset.id, limit);
      render();
      break;
    }
    case 'contribute': {
      const goal = state.goals.find((g) => g.id === form.dataset.id);
      const amount = Math.round(Number(data.get('amount')) * 100) / 100;
      if (goal && amount > 0) addContribution(goal, amount, String(data.get('note') ?? '').trim());
      render();
      break;
    }
  }
});

document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (!el) return;
  if (el.dataset.input === 'query') {
    txnUi.query = el.value;
    // Rebuild only the list card's results: simplest correct route is a full
    // render that keeps scroll and puts the caret back in the search box.
    const start = el.selectionStart;
    renderKeepScroll();
    const again = document.querySelector('[data-input="query"]');
    if (again) { again.focus(); again.setSelectionRange(start, start); }
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (!el) return;
  if (el.dataset.input === 'category') { txnUi.category = el.value; renderKeepScroll(); }
  if (el.dataset.input === 'month') { txnUi.month = el.value; renderKeepScroll(); }
});

render();
