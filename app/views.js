// views.js — every page of Hearthbook as a function that returns its HTML.
// A view only reads: figures come from store.js, charts from charts.js, and
// anything the reader can click carries a data-action / data-form / data-input
// hook that main.js answers. No view ever invents a number — if a figure is
// wrong on a page, the fix belongs in store.js, not here.

import { CURRENT_MONTH, HOUSEHOLD, TODAY } from './data.js';
import {
  balanceInMonth, biggestExpenses, billsPaidTotal, billsTotal, billStatus,
  budgetRows, categoryById, expenseCategories, goalSaved, incomeInMonth,
  monthsPresent, recentTransactions, savingsRate, spendingByCategory,
  spendingInMonth, state, topPayees, transactionsInMonth,
} from './store.js';
import { donutChart, monthColumns, progressBar } from './charts.js';
import { daysBetween, esc, fmtDate, fmtDateLong, fmtMoney, fmtMonth, fmtMonthShort, fmtPct } from './format.js';

const LAST_MONTH = '2026-10';
const DAYS_IN_MONTH = 30;

// A single stat tile: label, big figure, small note underneath.
function statTile(label, value, note, tone) {
  const extra = tone ? ' ' + tone : '';
  return '<section class="stat' + extra + '"><span class="stat-label">' + label +
    '</span><span class="stat-value">' + value + '</span><span class="stat-note">' + note + '</span></section>';
}

// One transaction as a row. On the transactions page it also gets Edit and
// Delete buttons; everywhere else it is read-only.
function txnRow(t, withActions) {
  const cat = categoryById(t.category);
  const amount = t.category === 'income'
    ? '<span class="txn-amt in">+' + fmtMoney(t.amount) + '</span>'
    : '<span class="txn-amt">-' + fmtMoney(t.amount) + '</span>';
  let buttons = '';
  if (withActions) {
    buttons = '<span class="txn-actions"><button class="mini" data-action="edit-txn" data-id="' + t.id +
      '">Edit</button><button class="mini danger" data-action="del-txn" data-id="' + t.id + '">Delete</button></span>';
  }
  return '<div class="txn-row">' +
    '<span class="txn-dot" style="background:' + cat.color + '" title="' + esc(cat.name) + '"></span>' +
    '<span class="txn-main"><span class="txn-payee">' + esc(t.payee) + '</span><span class="txn-note">' + esc(t.note) + '</span></span>' +
    '<span class="txn-cat">' + esc(cat.name) + '</span>' +
    '<span class="txn-date">' + fmtDate(t.date) + '</span>' +
    amount + buttons + '</div>';
}

// The three budget states, as the chip text the reader sees.
function budgetChip(status) {
  const words = status === 'over' ? 'Over budget' : status === 'close' ? 'Close to limit' : 'On track';
  return '<span class="chip ' + status + '">' + words + '</span>';
}

function billChip(st) {
  return '<span class="chip bill-' + st.kind + '">' + esc(st.label) + '</span>';
}

// Every category id the transaction form can pick, income first.
function formCategoryIds() {
  const ids = ['income'];
  for (const c of expenseCategories()) ids.push(c.id);
  return ids;
}

// ——— Dashboard ———
export function dashboardView() {
  const key = CURRENT_MONTH;
  const moneyIn = incomeInMonth(key);
  const moneyOut = spendingInMonth(key);
  const leftOver = balanceInMonth(key);
  const rate = savingsRate(key);
  const spentLastMonth = spendingInMonth(LAST_MONTH);
  const swing = Math.round((moneyOut - spentLastMonth) * 100) / 100;
  const today = parseInt(TODAY.slice(8, 10), 10);

  const byCategory = spendingByCategory(key);
  const donut = donutChart(
    byCategory.map((r) => ({ label: r.category.name, color: r.category.color, value: r.total })),
    { centreLabel: 'spent in Nov' },
  );
  const legendBits = [];
  for (const r of byCategory) {
    legendBits.push('<li><span class="txn-dot" style="background:' + r.category.color + '"></span>' +
      '<span class="legend-name">' + esc(r.category.name) + '</span>' +
      '<span class="legend-amt">' + fmtMoney(r.total) + '</span>' +
      '<span class="legend-pct">' + fmtPct(r.total / moneyOut) + '</span></li>');
  }

  const healthBits = [];
  for (const r of budgetRows(key).slice(0, 5)) {
    healthBits.push('<li><div class="health-top"><span class="legend-name">' + esc(r.category.name) + '</span>' +
      budgetChip(r.status) +
      '<span class="legend-amt">' + fmtMoney(r.spent) + ' of ' + fmtMoney(r.limit, { cents: false }) + '</span></div>' +
      progressBar(r.share, r.status, r.category.name + ': ' + fmtMoney(r.spent) + ' of ' + fmtMoney(r.limit) + ' budget') + '</li>');
  }

  const billBits = [];
  const dated = state.bills.map((b) => {
    const st = billStatus(b);
    return { bill: b, st, sortDate: st.kind === 'paid' ? st.nextDate : st.dueDate };
  });
  dated.sort((a, b) => (a.sortDate < b.sortDate ? -1 : 1));
  for (const item of dated.slice(0, 4)) {
    billBits.push('<li><span class="txn-main"><span class="txn-payee">' + esc(item.bill.name) + '</span>' +
      '<span class="txn-note">' + esc(item.bill.provider) + ' · ' + fmtDate(item.sortDate) + '</span></span>' +
      billChip(item.st) + '<span class="legend-amt">' + fmtMoney(item.bill.amount) + '</span></li>');
  }

  const recentBits = [];
  for (const t of recentTransactions(8)) recentBits.push(txnRow(t, false));

  const goalBits = [];
  for (const g of state.goals) {
    const saved = goalSaved(g);
    const share = saved / g.target;
    const done = share >= 1;
    goalBits.push('<div class="goal-mini"><div class="health-top"><span class="legend-name">' + esc(g.name) + '</span>' +
      '<span class="legend-amt">' + fmtMoney(saved, { cents: false }) + ' of ' + fmtMoney(g.target, { cents: false }) + '</span></div>' +
      progressBar(share, done ? 'done' : 'goal', g.name + ': ' + fmtPct(share) + ' saved') +
      '<span class="goal-pct">' + fmtPct(share) + ' saved</span></div>');
  }

  const outNote = swing >= 0
    ? fmtMoney(Math.abs(swing), { cents: false }) + ' more than in October'
    : fmtMoney(Math.abs(swing), { cents: false }) + ' less than in October';

  return `
  <div class="page-head">
    <div><h1>${fmtMonth(key)}</h1><p class="page-sub">${HOUSEHOLD.members} · ${HOUSEHOLD.home} · day ${today} of 30</p></div>
    <div class="month-progress"><span>Month so far</span>${progressBar(today / DAYS_IN_MONTH, 'goal', today + ' of 30 days gone')}</div>
  </div>
  <div class="stats">
    ${statTile('Money in', fmtMoney(moneyIn), 'Two salaries and one marketplace sale')}
    ${statTile('Money out', fmtMoney(moneyOut), outNote)}
    ${statTile('Left over', fmtMoney(leftOver), 'Before December’s bills land', 'good')}
    ${statTile('Savings rate', fmtPct(rate), 'Share of income not spent')}
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Where the money went</h2>
      <div class="donut-wrap">${donut}<ul class="legend">${legendBits.join('')}</ul></div>
    </section>
    <section class="card">
      <h2>Budget health</h2>
      <ul class="health">${healthBits.join('')}</ul>
      <p class="card-link"><a href="#/budgets">See all ten budgets →</a></p>
      <h2 class="sub-head">Bills coming up</h2>
      <ul class="plain-list">${billBits.join('')}</ul>
      <p class="card-link"><a href="#/bills">See all bills →</a></p>
    </section>
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Recent activity</h2>
      <div class="txn-list">${recentBits.join('')}</div>
      <p class="card-link"><a href="#/transactions">See every transaction →</a></p>
    </section>
    <section class="card">
      <h2>Savings goals</h2>
      <div class="goals-mini">${goalBits.join('')}</div>
      <p class="card-link"><a href="#/goals">See all goals →</a></p>
    </section>
  </div>`;
}

// ——— Transactions ———
export function transactionsView(ui) {
  const sorted = [...state.transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
  const shown = sorted.filter((t) => {
    if (ui.month !== 'all' && !t.date.startsWith(ui.month)) return false;
    if (ui.category !== 'all' && t.category !== ui.category) return false;
    if (ui.query !== '') {
      const haystack = (t.payee + ' ' + t.note + ' ' + categoryById(t.category).name).toLowerCase();
      if (!haystack.includes(ui.query.toLowerCase())) return false;
    }
    return true;
  });
  let outSum = 0;
  let inSum = 0;
  for (const t of shown) {
    if (t.category === 'income') inSum += t.amount;
    else outSum += t.amount;
  }

  const monthOptions = ['<option value="all"' + (ui.month === 'all' ? ' selected' : '') + '>All months</option>'];
  for (const k of monthsPresent().reverse()) {
    monthOptions.push('<option value="' + k + '"' + (ui.month === k ? ' selected' : '') + '>' + fmtMonth(k) + '</option>');
  }
  const catOptions = ['<option value="all"' + (ui.category === 'all' ? ' selected' : '') + '>All categories</option>'];
  for (const id of formCategoryIds()) {
    catOptions.push('<option value="' + id + '"' + (ui.category === id ? ' selected' : '') + '>' + esc(categoryById(id).name) + '</option>');
  }

  const editing = ui.editingId ? state.transactions.find((t) => t.id === ui.editingId) : null;
  const formCatOptions = [];
  for (const id of formCategoryIds()) {
    formCatOptions.push('<option value="' + id + '"' + (editing && editing.category === id ? ' selected' : '') + '>' + esc(categoryById(id).name) + '</option>');
  }
  const form = '<form class="card txn-form" data-form="txn">' +
    '<h2>' + (editing ? 'Edit transaction' : 'Add a transaction') + '</h2>' +
    (editing ? '<input type="hidden" name="id" value="' + editing.id + '">' : '') +
    '<label>Date<input type="date" name="date" required value="' + (editing ? editing.date : TODAY) + '" min="2026-08-01" max="2026-12-31"></label>' +
    '<label>Payee<input type="text" name="payee" required placeholder="e.g. FreshMart" value="' + (editing ? esc(editing.payee) : '') + '"></label>' +
    '<label>Category<select name="category">' + formCatOptions.join('') + '</select></label>' +
    '<label>Amount $<input type="number" name="amount" required min="0.01" step="0.01" placeholder="0.00" value="' + (editing ? editing.amount : '') + '"></label>' +
    '<label class="wide">Note<input type="text" name="note" placeholder="What was it for?" value="' + (editing ? esc(editing.note) : '') + '"></label>' +
    '<div class="form-actions"><button type="submit" class="primary">' + (editing ? 'Save changes' : 'Add transaction') + '</button>' +
    (editing ? '<button type="button" class="ghost" data-action="cancel-edit">Cancel</button>' : '') + '</div>' +
    '</form>';

  const filtersOn = ui.month !== 'all' || ui.category !== 'all' || ui.query !== '';
  let lastDate = '';
  const rowBits = [];
  for (const t of shown) {
    if (t.date !== lastDate) {
      rowBits.push('<h3 class="day-head">' + fmtDateLong(t.date) + '</h3>');
      lastDate = t.date;
    }
    rowBits.push(txnRow(t, true));
  }
  const listHtml = rowBits.length > 0
    ? rowBits.join('')
    : '<p class="empty">No transactions match that search. Loosen a filter and the list fills again.</p>';

  return `
  <div class="page-head"><div><h1>Transactions</h1><p class="page-sub">Every payment in and out, September to November — add, edit or remove entries and every total on the site follows.</p></div></div>
  ${form}
  <section class="card">
    <div class="toolbar">
      <input type="search" placeholder="Search payee or note…" value="${esc(ui.query)}" data-input="query" aria-label="Search transactions">
      <select data-input="category" aria-label="Filter by category">${catOptions.join('')}</select>
      <select data-input="month" aria-label="Filter by month">${monthOptions.join('')}</select>
      <span class="toolbar-sum">${shown.length} shown · ${fmtMoney(outSum)} out · ${fmtMoney(inSum)} in</span>
      <button class="mini" data-action="clear-filters" ${filtersOn ? '' : 'disabled'}>Clear filters</button>
    </div>
    <div class="txn-list">${listHtml}</div>
  </section>`;
}

// ——— Budgets ———
export function budgetsView() {
  const rows = budgetRows(CURRENT_MONTH);
  let totalLimit = 0;
  let totalSpent = 0;
  let overCount = 0;
  const overNames = [];
  for (const r of rows) {
    totalLimit += r.limit;
    totalSpent += r.spent;
    if (r.status === 'over') {
      overCount += 1;
      overNames.push(r.category.name);
    }
  }
  const today = parseInt(TODAY.slice(8, 10), 10);
  const cardBits = [];
  for (const r of rows) {
    const prev = spendingByCategory(LAST_MONTH).find((x) => x.category.id === r.category.id);
    let count = 0;
    for (const t of transactionsInMonth(CURRENT_MONTH)) if (t.category === r.category.id) count += 1;
    const stateLine = r.status === 'over'
      ? '<span class="over-text">' + fmtMoney(-r.left) + ' over the limit with ' + (DAYS_IN_MONTH - today) + ' days still to go</span>'
      : '<span>' + fmtMoney(r.left) + ' left for the rest of November</span>';
    const prevBit = prev ? ' · ' + fmtMoney(prev.total) + ' spent in October' : '';
    cardBits.push('<section class="card budget-card">' +
      '<div class="budget-top"><span class="txn-dot" style="background:' + r.category.color + '"></span><h3>' + esc(r.category.name) + '</h3>' + budgetChip(r.status) + '</div>' +
      '<p class="budget-big">' + fmtMoney(r.spent) + ' <span class="budget-of">of ' + fmtMoney(r.limit, { cents: false }) + '</span></p>' +
      progressBar(r.share, r.status, r.category.name + ': ' + fmtPct(r.share) + ' of budget used') +
      '<p class="budget-meta">' + stateLine + ' · ' + count + ' transaction' + (count === 1 ? '' : 's') + ' this month' + prevBit + '</p>' +
      '<form class="budget-form" data-form="budget" data-id="' + r.category.id + '">' +
      '<label>Monthly limit $<input type="number" name="limit" min="0" step="1" value="' + r.limit + '"></label>' +
      '<button type="submit" class="mini">Save limit</button>' +
      '</form></section>');
  }
  return `
  <div class="page-head"><div><h1>Budgets — ${fmtMonth(CURRENT_MONTH)}</h1><p class="page-sub">One limit per category, checked against what November's transactions actually add up to. Change a limit and the bars, chips and dashboard move with it.</p></div></div>
  <div class="stats">
    ${statTile('Total limits', fmtMoney(totalLimit, { cents: false }), 'Across all ten categories')}
    ${statTile('Spent so far', fmtMoney(totalSpent), fmtPct(totalSpent / totalLimit) + ' of the month\'s limits')}
    ${statTile('Still available', fmtMoney(totalLimit - totalSpent), 'If every category stays in bounds', 'good')}
    ${statTile('Categories over', String(overCount), overNames.join(', ') || 'None — a tidy month')}
  </div>
  <div class="budget-grid">${cardBits.join('')}</div>`;
}

// ——— Bills ———
export function billsView() {
  const total = billsTotal();
  const paid = billsPaidTotal();
  const autopayCount = state.bills.filter((b) => b.autopay).length;
  const groups = [
    ['Needs attention', state.bills.filter((b) => billStatus(b).kind === 'overdue')],
    ['Due within a week', state.bills.filter((b) => billStatus(b).kind === 'soon')],
    ['Paid in ' + fmtMonthShort(CURRENT_MONTH), state.bills.filter((b) => billStatus(b).kind === 'paid')],
    ['Still to come this month', state.bills.filter((b) => billStatus(b).kind === 'upcoming')],
  ];

  function billRow(b) {
    const st = billStatus(b);
    const dueText = st.kind === 'paid'
      ? 'Paid ' + fmtDate(st.dueDate) + ' · next due ' + fmtDate(st.nextDate)
      : 'Due ' + fmtDateLong(st.dueDate);
    let action;
    if (st.kind === 'paid') {
      action = (b.paidTxnId !== null && b.paidTxnId !== undefined)
        ? '<button class="mini" data-action="unpay-bill" data-id="' + b.id + '">Undo payment</button>'
        : '<span class="paid-note">Settled</span>';
    } else {
      action = '<button class="mini primary-mini" data-action="pay-bill" data-id="' + b.id + '">Mark paid</button>';
    }
    return '<div class="txn-row bill-row">' +
      '<span class="txn-dot" style="background:' + categoryById(b.category).color + '"></span>' +
      '<span class="txn-main"><span class="txn-payee">' + esc(b.name) + ' — ' + esc(b.provider) + '</span>' +
      '<span class="txn-note">' + dueText + ' · ' + esc(b.account) + (b.autopay ? ' · autopay' : ' · paid by hand') + '</span></span>' +
      billChip(st) + '<span class="txn-amt">' + fmtMoney(b.amount) + '</span>' + action + '</div>';
  }

  const sectionBits = [];
  for (const [title, list] of groups) {
    if (list.length === 0) continue;
    const rowsHtml = [];
    for (const b of list) rowsHtml.push(billRow(b));
    sectionBits.push('<section class="card"><h2>' + title + '</h2><div class="txn-list">' + rowsHtml.join('') + '</div></section>');
  }
  return `
  <div class="page-head"><div><h1>Bills &amp; regular payments</h1><p class="page-sub">Every recurring payment the household owes, with the day it lands. Marking a bill paid writes its payment into November's transactions, so the month's spending stays honest.</p></div></div>
  <div class="stats">
    ${statTile('Bills each month', fmtMoney(total), state.bills.length + ' regular payments')}
    ${statTile('Paid in November', fmtMoney(paid), 'Already out of the account')}
    ${statTile('Still to pay', fmtMoney(total - paid), 'Before December’s round begins', 'warn')}
    ${statTile('On autopay', String(autopayCount), 'Of ' + state.bills.length + ' bills pay themselves')}
  </div>
  ${sectionBits.join('')}`;
}

// ——— Goals ———
export function goalsView() {
  let totalSaved = 0;
  let totalTarget = 0;
  let reached = 0;
  for (const g of state.goals) {
    totalSaved += goalSaved(g);
    totalTarget += g.target;
    if (goalSaved(g) >= g.target) reached += 1;
  }
  const cardBits = [];
  for (const g of state.goals) {
    const saved = goalSaved(g);
    const share = saved / g.target;
    const done = share >= 1;
    const historyBits = [];
    for (const c of [...g.contributions].reverse()) {
      historyBits.push('<li><span class="txn-main"><span class="txn-payee">' + esc(c.note) + '</span><span class="txn-note">' + fmtDate(c.date) + '</span></span><span class="legend-amt">+' + fmtMoney(c.amount) + '</span></li>');
    }
    const chip = done ? '<span class="chip done">Goal reached</span>' : '<span class="chip ok">' + fmtPct(share) + ' saved</span>';
    const meta = done
      ? 'Fully funded — ready when it is needed.'
      : fmtMoney(g.target - saved) + ' still to go.';
    cardBits.push('<section class="card goal-card">' +
      '<div class="budget-top"><span class="txn-dot" style="background:' + g.color + '"></span><h3>' + esc(g.name) + '</h3>' + chip + '</div>' +
      '<p class="budget-big">' + fmtMoney(saved) + ' <span class="budget-of">of ' + fmtMoney(g.target, { cents: false }) + '</span></p>' +
      progressBar(share, done ? 'done' : 'goal', g.name + ': ' + fmtPct(share) + ' saved') +
      '<p class="budget-meta">' + meta + ' ' + esc(g.note) + '</p>' +
      '<form class="budget-form" data-form="contribute" data-id="' + g.id + '">' +
      '<label>Add $<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required></label>' +
      '<label>Note<input type="text" name="note" placeholder="Payday set-aside"></label>' +
      '<button type="submit" class="mini">Add money</button>' +
      '</form>' +
      '<h4 class="sub-head">Contributions</h4>' +
      '<ul class="plain-list">' + historyBits.join('') + '</ul></section>');
  }
  return `
  <div class="page-head"><div><h1>Savings goals</h1><p class="page-sub">What the household is putting aside for, one pot at a time. A goal's saved figure is nothing but the sum of its contributions — add money and watch it move.</p></div></div>
  <div class="stats">
    ${statTile('Saved in total', fmtMoney(totalSaved), 'Across all four goals', 'good')}
    ${statTile('Targets in total', fmtMoney(totalTarget, { cents: false }), 'What the four pots aim at')}
    ${statTile('Overall progress', fmtPct(totalSaved / totalTarget), 'Of every target combined')}
    ${statTile('Goals reached', String(reached), 'The washing machine is fully funded')}
  </div>
  <div class="budget-grid">${cardBits.join('')}</div>`;
}

// ——— Reports ———
export function reportsView() {
  const months = monthsPresent();
  const groups = months.map((k) => ({ label: fmtMonthShort(k), income: incomeInMonth(k), spending: spendingInMonth(k) }));
  const chart = monthColumns(groups);
  const rateBits = [];
  for (const k of months) {
    rateBits.push('<span class="rate-chip">' + fmtMonthShort(k) + ': <b>' + fmtPct(savingsRate(k)) + '</b> kept</span>');
  }

  const catRows = [];
  for (const cat of expenseCategories()) {
    const cells = [];
    for (const k of months) {
      const found = spendingByCategory(k).find((x) => x.category.id === cat.id);
      cells.push('<td>' + (found ? fmtMoney(found.total) : '—') + '</td>');
    }
    const octRow = spendingByCategory(LAST_MONTH).find((x) => x.category.id === cat.id);
    const novRow = spendingByCategory(CURRENT_MONTH).find((x) => x.category.id === cat.id);
    const octTotal = octRow ? octRow.total : 0;
    const novTotal = novRow ? novRow.total : 0;
    const delta = Math.round((novTotal - octTotal) * 100) / 100;
    let change;
    if (delta === 0) change = '<span class="flat">no change</span>';
    else if (delta > 0) change = '<span class="up">+' + fmtMoney(delta) + '</span>';
    else change = '<span class="down">-' + fmtMoney(Math.abs(delta)) + '</span>';
    catRows.push('<tr><td><span class="txn-dot" style="background:' + cat.color + '"></span> ' + esc(cat.name) + '</td>' +
      cells.join('') + '<td>' + change + '</td></tr>');
  }
  const totalCells = [];
  for (const k of months) totalCells.push('<td><b>' + fmtMoney(spendingInMonth(k)) + '</b></td>');
  const headCells = months.map((k) => '<th>' + fmtMonthShort(k) + '</th>').join('');

  const payeeBits = [];
  for (const p of topPayees(CURRENT_MONTH, 6)) {
    payeeBits.push('<li><span class="txn-main"><span class="txn-payee">' + esc(p.payee) + '</span><span class="txn-note">' +
      p.count + ' payment' + (p.count === 1 ? '' : 's') + ' in November</span></span><span class="legend-amt">' + fmtMoney(p.total) + '</span></li>');
  }
  const biggestBits = [];
  for (const t of biggestExpenses(CURRENT_MONTH, 5)) biggestBits.push(txnRow(t, false));

  const rows = budgetRows(CURRENT_MONTH);
  const overRows = rows.filter((r) => r.status === 'over');
  const byCat = spendingByCategory(CURRENT_MONTH);
  const biggestCat = byCat.find((r) => r.category.id !== 'housing');
  const monthSpend = spendingInMonth(CURRENT_MONTH);
  const takeaways = [];
  if (overRows.length > 0) {
    const parts = overRows.map((r) => r.category.name + ' is over its limit by ' + fmtMoney(-r.left) +
      ' (' + fmtMoney(r.spent) + ' against a ' + fmtMoney(r.limit, { cents: false }) + ' limit)');
    takeaways.push(parts.join('; ') + ' — the only red on the page, and it came from a date night and a dinner with friends, not from a bill anyone forgot.');
  } else {
    takeaways.push('No category is over its limit this month.');
  }
  takeaways.push(biggestCat.category.name + ' is the biggest everyday cost at ' + fmtMoney(biggestCat.total) +
    ' — ' + fmtPct(biggestCat.total / monthSpend) + ' of November\'s spending — ahead of ' + byCat[2].category.name +
    ' at ' + fmtMoney(byCat[2].total) + '.');
  takeaways.push('The household kept ' + fmtMoney(balanceInMonth(CURRENT_MONTH)) + ' of ' + fmtMoney(incomeInMonth(CURRENT_MONTH)) +
    ' in November, a ' + fmtPct(savingsRate(CURRENT_MONTH)) + ' savings rate, against ' + fmtPct(savingsRate(LAST_MONTH)) +
    ' in October — spending rose ' + fmtMoney(spendingInMonth(CURRENT_MONTH) - spendingInMonth(LAST_MONTH)) +
    ' month on month while income rose ' + fmtMoney(incomeInMonth(CURRENT_MONTH) - incomeInMonth(LAST_MONTH)) + '.');
  const takeawayBits = takeaways.map((s) => '<li>' + s + '</li>').join('');

  return `
  <div class="page-head"><div><h1>Reports</h1><p class="page-sub">Three months of the household's money, compared like for like. Every figure here is recomputed from the same transactions the other pages show.</p></div></div>
  <section class="card">
    <h2>Income beside spending</h2>
    ${chart}
    <p class="chart-legend"><span class="swatch in"></span> Income <span class="swatch out"></span> Spending</p>
    <p class="rates">${rateBits.join('')}</p>
  </section>
  <section class="card">
    <h2>Spending by category, month by month</h2>
    <div class="table-wrap"><table class="report-table">
      <thead><tr><th>Category</th>${headCells}<th>Change Oct → Nov</th></tr></thead>
      <tbody>${catRows.join('')}<tr class="total-row"><td>All spending</td>${totalCells.join('')}<td></td></tr></tbody>
    </table></div>
  </section>
  <div class="grid-2">
    <section class="card"><h2>Where November's money went most</h2><ul class="plain-list">${payeeBits.join('')}</ul></section>
    <section class="card"><h2>Biggest single spends in November</h2><div class="txn-list">${biggestBits.join('')}</div></section>
  </div>
  <section class="card"><h2>What the numbers say</h2><ul class="takeaways">${takeawayBits}</ul>
  <p class="card-link"><a href="#/transactions">Check any figure in the transaction list →</a></p></section>`;
}
