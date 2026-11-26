// views.js — every page of Hearthbook as a function that returns its HTML.
// A view only reads: figures come from store.js, charts from charts.js, and
// anything the reader can click carries a data-action that main.js wires up.

import { CURRENT_MONTH, HOUSEHOLD, TODAY } from './data.js';
import {
  balanceInMonth, biggestExpenses, billsPaidTotal, billsTotal, billStatus,
  budgetRows, categoryById, expenseCategories, goalSaved, incomeInMonth,
  monthsPresent, recentTransactions, savingsRate, spendingByCategory,
  spendingInMonth, state, topPayees, transactionsInMonth,
} from './store.js';
import { donutChart, monthColumns, progressBar } from './charts.js';
import { daysBetween, esc, fmtDate, fmtDateLong, fmtMoney, fmtMonth, fmtMonthShort, fmtPct } from './format.js';

const PREV_MONTH = '2026-10';

function statCard(label, value, note, cls = '') {
  return `<section class="stat ${cls}"><span class="stat-label">${label}</span><span class="stat-value">${value}</span><span class="stat-note">${note}</span></section>`;
}

function txnRow(t, { actions = false } = {}) {
  const cat = categoryById(t.category);
  const amt = t.category === 'income'
    ? `<span class="txn-amt in">+${fmtMoney(t.amount)}</span>`
    : `<span class="txn-amt">-${fmtMoney(t.amount)}</span>`;
  const buttons = actions
    ? `<span class="txn-actions"><button class="mini" data-action="edit-txn" data-id="${t.id}">Edit</button><button class="mini danger" data-action="del-txn" data-id="${t.id}">Delete</button></span>`
    : '';
  return `<div class="txn-row">
    <span class="txn-dot" style="background:${cat.color}" title="${esc(cat.name)}"></span>
    <span class="txn-main"><span class="txn-payee">${esc(t.payee)}</span><span class="txn-note">${esc(t.note)}</span></span>
    <span class="txn-cat">${esc(cat.name)}</span>
    <span class="txn-date">${fmtDate(t.date)}</span>
    ${amt}${buttons}</div>`;
}

function statusChip(status) {
  return `<span class="chip ${status}">${status === 'over' ? 'Over budget' : status === 'close' ? 'Close to limit' : 'On track'}</span>`;
}

function billChip(st) {
  return `<span class="chip bill-${st.kind}">${esc(st.label)}</span>`;
}

// ——— Dashboard ———
export function dashboardView() {
  const key = CURRENT_MONTH;
  const inc = incomeInMonth(key);
  const out = spendingInMonth(key);
  const left = balanceInMonth(key);
  const rate = savingsRate(key);
  const outPrev = spendingInMonth(PREV_MONTH);
  const diff = Math.round((out - outPrev) * 100) / 100;
  const day = Number(TODAY.slice(8, 10));

  const byCat = spendingByCategory(key);
  const donut = donutChart(byCat.map((r) => ({ label: r.category.name, color: r.category.color, value: r.total })), { centreLabel: 'spent in Nov' });
  const legend = byCat.map((r) => `<li><span class="txn-dot" style="background:${r.category.color}"></span><span class="legend-name">${esc(r.category.name)}</span><span class="legend-amt">${fmtMoney(r.total)}</span><span class="legend-pct">${fmtPct(r.total / out)}</span></li>`).join('');

  const health = budgetRows(key).slice(0, 5).map((r) => `
    <li><div class="health-top"><span class="legend-name">${esc(r.category.name)}</span>${statusChip(r.status)}<span class="legend-amt">${fmtMoney(r.spent)} of ${fmtMoney(r.limit, { cents: false })}</span></div>
    ${progressBar(r.share, r.status, `${r.category.name}: ${fmtMoney(r.spent)} of ${fmtMoney(r.limit)} budget`)}</li>`).join('');

  const upcoming = state.bills.map((b) => {
    const st = billStatus(b);
    const date = st.kind === 'paid' ? st.nextDate : st.dueDate;
    return { b, st, date };
  }).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 4)
    .map(({ b, st, date }) => `<li><span class="txn-main"><span class="txn-payee">${esc(b.name)}</span><span class="txn-note">${esc(b.provider)} · ${fmtDate(date)}</span></span>${billChip(st)}<span class="legend-amt">${fmtMoney(b.amount)}</span></li>`).join('');

  const recent = recentTransactions(8).map((t) => txnRow(t)).join('');

  const goals = state.goals.map((g) => {
    const saved = goalSaved(g);
    const share = saved / g.target;
    return `<div class="goal-mini"><div class="health-top"><span class="legend-name">${esc(g.name)}</span><span class="legend-amt">${fmtMoney(saved, { cents: false })} of ${fmtMoney(g.target, { cents: false })}</span></div>${progressBar(share, share >= 1 ? 'done' : 'goal', `${g.name}: ${fmtPct(share)} saved`)}<span class="goal-pct">${fmtPct(share)} saved</span></div>`;
  }).join('');

  return `
  <div class="page-head">
    <div><h1>${fmtMonth(key)}</h1><p class="page-sub">${HOUSEHOLD.members} · ${HOUSEHOLD.home} · day ${day} of 30</p></div>
    <div class="month-progress"><span>Month so far</span>${progressBar(day / 30, 'goal', `${day} of 30 days gone`)}</div>
  </div>
  <div class="stats">
    ${statCard('Money in', fmtMoney(inc), 'Two salaries and one marketplace sale')}
    ${statCard('Money out', fmtMoney(out), diff >= 0 ? `${fmtMoney(Math.abs(diff), { cents: false })} more than in October` : `${fmtMoney(Math.abs(diff), { cents: false })} less than in October`)}
    ${statCard('Left over', fmtMoney(left), 'Before December’s bills land', 'good')}
    ${statCard('Savings rate', fmtPct(rate), 'Share of income not spent')}
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Where the money went</h2>
      <div class="donut-wrap">${donut}<ul class="legend">${legend}</ul></div>
    </section>
    <section class="card">
      <h2>Budget health</h2>
      <ul class="health">${health}</ul>
      <p class="card-link"><a href="#/budgets">See all ten budgets →</a></p>
      <h2 class="sub-head">Bills coming up</h2>
      <ul class="plain-list">${upcoming}</ul>
      <p class="card-link"><a href="#/bills">See all bills →</a></p>
    </section>
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Recent activity</h2>
      <div class="txn-list">${recent}</div>
      <p class="card-link"><a href="#/transactions">See every transaction →</a></p>
    </section>
    <section class="card">
      <h2>Savings goals</h2>
      <div class="goals-mini">${goals}</div>
      <p class="card-link"><a href="#/goals">See all goals →</a></p>
    </section>
  </div>`;
}

// ——— Transactions ———
export function transactionsView(ui) {
  const all = [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  const filtered = all.filter((t) =>
    (ui.month === 'all' || t.date.startsWith(ui.month)) &&
    (ui.category === 'all' || t.category === ui.category) &&
    (ui.query === '' || `${t.payee} ${t.note} ${categoryById(t.category).name}`.toLowerCase().includes(ui.query.toLowerCase())));
  const outSum = filtered.filter((t) => t.category !== 'income').reduce((s, t) => s + t.amount, 0);
  const inSum = filtered.filter((t) => t.category === 'income').reduce((s, t) => s + t.amount, 0);

  const monthOpts = ['all', ...monthsPresent().reverse()].map((k) =>
    `<option value="${k}" ${ui.month === k ? 'selected' : ''}>${k === 'all' ? 'All months' : fmtMonth(k)}</option>`).join('');
  const catOpts = ['all', ...categoryByIdList()].map((id) =>
    `<option value="${id}" ${ui.category === id ? 'selected' : ''}>${id === 'all' ? 'All categories' : esc(categoryById(id).name)}</option>`).join('');

  const editing = ui.editingId ? state.transactions.find((t) => t.id === ui.editingId) : null;
  const formCatOpts = categoryByIdList().map((id) =>
    `<option value="${id}" ${editing && editing.category === id ? 'selected' : ''}>${esc(categoryById(id).name)}</option>`).join('');
  const form = `<form class="card txn-form" data-form="txn">
    <h2>${editing ? 'Edit transaction' : 'Add a transaction'}</h2>
    ${editing ? `<input type="hidden" name="id" value="${editing.id}">` : ''}
    <label>Date<input type="date" name="date" required value="${editing ? editing.date : TODAY}" min="2026-08-01" max="2026-12-31"></label>
    <label>Payee<input type="text" name="payee" required placeholder="e.g. FreshMart" value="${editing ? esc(editing.payee) : ''}"></label>
    <label>Category<select name="category">${formCatOpts}</select></label>
    <label>Amount $<input type="number" name="amount" required min="0.01" step="0.01" placeholder="0.00" value="${editing ? editing.amount : ''}"></label>
    <label class="wide">Note<input type="text" name="note" placeholder="What was it for?" value="${editing ? esc(editing.note) : ''}"></label>
    <div class="form-actions"><button type="submit" class="primary">${editing ? 'Save changes' : 'Add transaction'}</button>
    ${editing ? '<button type="button" class="ghost" data-action="cancel-edit">Cancel</button>' : ''}</div>
  </form>`;

  let lastDate = '';
  const rows = filtered.map((t) => {
    const head = t.date !== lastDate ? `<h3 class="day-head">${fmtDateLong(t.date)}</h3>` : '';
    lastDate = t.date;
    return head + txnRow(t, { actions: true });
  }).join('');

  return `
  <div class="page-head"><div><h1>Transactions</h1><p class="page-sub">Every payment in and out, September to November — add, edit or remove entries and every total on the site follows.</p></div></div>
  ${form}
  <section class="card">
    <div class="toolbar">
      <input type="search" placeholder="Search payee or note…" value="${esc(ui.query)}" data-input="query" aria-label="Search transactions">
      <select data-input="category" aria-label="Filter by category">${catOpts}</select>
      <select data-input="month" aria-label="Filter by month">${monthOpts}</select>
      <span class="toolbar-sum">${filtered.length} shown · ${fmtMoney(outSum)} out · ${fmtMoney(inSum)} in</span>
      <button class="mini" data-action="clear-filters" ${ui.month === 'all' && ui.category === 'all' && ui.query === '' ? 'disabled' : ''}>Clear filters</button>
    </div>
    <div class="txn-list">${rows || '<p class="empty">No transactions match that search. Loosen a filter and the list fills again.</p>'}</div>
  </section>`;
}

function categoryByIdList() {
  return ['income', ...expenseCategories().map((c) => c.id)];
}

// ——— Budgets ———
export function budgetsView() {
  const rows = budgetRows(CURRENT_MONTH);
  const totalLimit = rows.reduce((s, r) => s + r.limit, 0);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);
  const cards = rows.map((r) => {
    const prev = spendingByCategory(PREV_MONTH).find((x) => x.category.id === r.category.id);
    const count = transactionsInMonth(CURRENT_MONTH).filter((t) => t.category === r.category.id).length;
    const stateLine = r.status === 'over'
      ? `<span class="over-text">${fmtMoney(-r.left)} over the limit with ${30 - Number(TODAY.slice(8, 10))} days still to go</span>`
      : `<span>${fmtMoney(r.left)} left for the rest of November</span>`;
    return `<section class="card budget-card">
      <div class="budget-top"><span class="txn-dot" style="background:${r.category.color}"></span><h3>${esc(r.category.name)}</h3>${statusChip(r.status)}</div>
      <p class="budget-big">${fmtMoney(r.spent)} <span class="budget-of">of ${fmtMoney(r.limit, { cents: false })}</span></p>
      ${progressBar(r.share, r.status, `${r.category.name}: ${fmtPct(r.share)} of budget used`)}
      <p class="budget-meta">${stateLine} · ${count} transaction${count === 1 ? '' : 's'} this month${prev ? ` · ${fmtMoney(prev.total)} spent in October` : ''}</p>
      <form class="budget-form" data-form="budget" data-id="${r.category.id}">
        <label>Monthly limit $<input type="number" name="limit" min="0" step="1" value="${r.limit}"></label>
        <button type="submit" class="mini">Save limit</button>
      </form>
    </section>`;
  }).join('');
  return `
  <div class="page-head"><div><h1>Budgets — ${fmtMonth(CURRENT_MONTH)}</h1><p class="page-sub">One limit per category, checked against what November's transactions actually add up to. Change a limit and the bars, chips and dashboard move with it.</p></div></div>
  <div class="stats">
    ${statCard('Total limits', fmtMoney(totalLimit, { cents: false }), 'Across all ten categories')}
    ${statCard('Spent so far', fmtMoney(totalSpent), `${fmtPct(totalSpent / totalLimit)} of the month's limits`)}
    ${statCard('Still available', fmtMoney(totalLimit - totalSpent), 'If every category stays in bounds', 'good')}
    ${statCard('Categories over', String(rows.filter((r) => r.status === 'over').length), rows.filter((r) => r.status === 'over').map((r) => r.category.name).join(', ') || 'None — a tidy month')}
  </div>
  <div class="budget-grid">${cards}</div>`;
}

// ——— Bills ———
export function billsView() {
  const total = billsTotal();
  const paid = billsPaidTotal();
  const groups = [
    ['Needs attention', state.bills.filter((b) => billStatus(b).kind === 'overdue')],
    ['Due within a week', state.bills.filter((b) => billStatus(b).kind === 'soon')],
    [`Paid in ${fmtMonthShort(CURRENT_MONTH)}`, state.bills.filter((b) => billStatus(b).kind === 'paid')],
    ['Still to come this month', state.bills.filter((b) => billStatus(b).kind === 'upcoming')],
  ];
  const row = (b) => {
    const st = billStatus(b);
    const dueText = st.kind === 'paid' ? `Paid ${fmtDate(st.dueDate)} · next due ${fmtDate(st.nextDate)}` : `Due ${fmtDateLong(st.dueDate)}`;
    const action = st.kind === 'paid'
      ? (b.paidTxnId !== null && b.paidTxnId !== undefined ? '<button class="mini" data-action="unpay-bill" data-id="' + b.id + '">Undo payment</button>' : '<span class="paid-note">Settled</span>')
      : '<button class="mini primary-mini" data-action="pay-bill" data-id="' + b.id + '">Mark paid</button>';
    return `<div class="txn-row bill-row">
      <span class="txn-dot" style="background:${categoryById(b.category).color}"></span>
      <span class="txn-main"><span class="txn-payee">${esc(b.name)} — ${esc(b.provider)}</span><span class="txn-note">${dueText} · ${esc(b.account)}${b.autopay ? ' · autopay' : ' · paid by hand'}</span></span>
      ${billChip(st)}<span class="txn-amt">${fmtMoney(b.amount)}</span>${action}</div>`;
  };
  const sections = groups.filter(([, list]) => list.length > 0)
    .map(([title, list]) => `<section class="card"><h2>${title}</h2><div class="txn-list">${list.map(row).join('')}</div></section>`).join('');
  return `
  <div class="page-head"><div><h1>Bills &amp; regular payments</h1><p class="page-sub">Every recurring payment the household owes, with the day it lands. Marking a bill paid writes its payment into November's transactions, so the month's spending stays honest.</p></div></div>
  <div class="stats">
    ${statCard('Bills each month', fmtMoney(total), `${state.bills.length} regular payments`)}
    ${statCard('Paid in November', fmtMoney(paid), 'Already out of the account')}
    ${statCard('Still to pay', fmtMoney(total - paid), 'Before December’s round begins', 'warn')}
    ${statCard('On autopay', String(state.bills.filter((b) => b.autopay).length), `Of ${state.bills.length} bills pay themselves`)}
  </div>
  ${sections}`;
}

// ——— Goals ———
export function goalsView() {
  const totalSaved = state.goals.reduce((s, g) => s + goalSaved(g), 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  const cards = state.goals.map((g) => {
    const saved = goalSaved(g);
    const share = saved / g.target;
    const done = share >= 1;
    const history = [...g.contributions].reverse().map((c) =>
      `<li><span class="txn-main"><span class="txn-payee">${esc(c.note)}</span><span class="txn-note">${fmtDate(c.date)}</span></span><span class="legend-amt">+${fmtMoney(c.amount)}</span></li>`).join('');
    return `<section class="card goal-card">
      <div class="budget-top"><span class="txn-dot" style="background:${g.color}"></span><h3>${esc(g.name)}</h3>${done ? '<span class="chip done">Goal reached</span>' : `<span class="chip ok">${fmtPct(share)} saved</span>`}</div>
      <p class="budget-big">${fmtMoney(saved)} <span class="budget-of">of ${fmtMoney(g.target, { cents: false })}</span></p>
      ${progressBar(share, done ? 'done' : 'goal', `${g.name}: ${fmtPct(share)} saved`)}
      <p class="budget-meta">${done ? 'Fully funded — ready when it is needed.' : `${fmtMoney(g.target - saved)} still to go.`} ${esc(g.note)}</p>
      <form class="budget-form" data-form="contribute" data-id="${g.id}">
        <label>Add $<input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required></label>
        <label>Note<input type="text" name="note" placeholder="Payday set-aside"></label>
        <button type="submit" class="mini">Add money</button>
      </form>
      <h4 class="sub-head">Contributions</h4>
      <ul class="plain-list">${history}</ul>
    </section>`;
  }).join('');
  return `
  <div class="page-head"><div><h1>Savings goals</h1><p class="page-sub">What the household is putting aside for, one pot at a time. A goal's saved figure is nothing but the sum of its contributions — add money and watch it move.</p></div></div>
  <div class="stats">
    ${statCard('Saved in total', fmtMoney(totalSaved), 'Across all four goals', 'good')}
    ${statCard('Targets in total', fmtMoney(totalTarget, { cents: false }), 'What the four pots aim at')}
    ${statCard('Overall progress', fmtPct(totalSaved / totalTarget), 'Of every target combined')}
    ${statCard('Goals reached', String(state.goals.filter((g) => goalSaved(g) >= g.target).length), 'The washing machine is fully funded')}
  </div>
  <div class="budget-grid">${cards}</div>`;
}

// ——— Reports ———
export function reportsView() {
  const months = monthsPresent();
  const groups = months.map((k) => ({ label: fmtMonthShort(k), income: incomeInMonth(k), spending: spendingInMonth(k) }));
  const chart = monthColumns(groups);
  const rates = months.map((k) => `<span class="rate-chip">${fmtMonthShort(k)}: <b>${fmtPct(savingsRate(k))}</b> kept</span>`).join('');

  const catRows = expenseCategories().map((cat) => {
    const cells = months.map((k) => {
      const row = spendingByCategory(k).find((x) => x.category.id === cat.id);
      return `<td>${row ? fmtMoney(row.total) : '—'}</td>`;
    }).join('');
    const oct = spendingByCategory(PREV_MONTH).find((x) => x.category.id === cat.id)?.total ?? 0;
    const nov = spendingByCategory(CURRENT_MONTH).find((x) => x.category.id === cat.id)?.total ?? 0;
    const d = Math.round((nov - oct) * 100) / 100;
    const change = d === 0 ? '<span class="flat">no change</span>'
      : d > 0 ? `<span class="up">+${fmtMoney(d)}</span>` : `<span class="down">-${fmtMoney(Math.abs(d))}</span>`;
    return `<tr><td><span class="txn-dot" style="background:${cat.color}"></span> ${esc(cat.name)}</td>${cells}<td>${change}</td></tr>`;
  }).join('');
  const totalCells = months.map((k) => `<td><b>${fmtMoney(spendingInMonth(k))}</b></td>`).join('');

  const payees = topPayees(CURRENT_MONTH, 6).map((p) =>
    `<li><span class="txn-main"><span class="txn-payee">${esc(p.payee)}</span><span class="txn-note">${p.count} payment${p.count === 1 ? '' : 's'} in November</span></span><span class="legend-amt">${fmtMoney(p.total)}</span></li>`).join('');
  const biggest = biggestExpenses(CURRENT_MONTH, 5).map((t) => txnRow(t)).join('');

  const rows = budgetRows(CURRENT_MONTH);
  const over = rows.filter((r) => r.status === 'over');
  const byCat = spendingByCategory(CURRENT_MONTH);
  const biggestCat = byCat.find((r) => r.category.id !== 'housing');
  const takeaways = [
    over.length
      ? `${over.map((r) => `${r.category.name} is over its limit by ${fmtMoney(-r.left)} (${fmtMoney(r.spent)} against a ${fmtMoney(r.limit, { cents: false })} limit)`).join('; ')} — the only red on the page, and it came from a date night and a dinner with friends, not from a bill anyone forgot.`
      : 'No category is over its limit this month.',
    `${biggestCat.category.name} is the biggest everyday cost at ${fmtMoney(biggestCat.total)} — ${fmtPct(biggestCat.total / spendingInMonth(CURRENT_MONTH))} of November's spending — ahead of ${byCat[2].category.name} at ${fmtMoney(byCat[2].total)}.`,
    `The household kept ${fmtMoney(balanceInMonth(CURRENT_MONTH))} of ${fmtMoney(incomeInMonth(CURRENT_MONTH))} in November, a ${fmtPct(savingsRate(CURRENT_MONTH))} savings rate, against ${fmtPct(savingsRate(PREV_MONTH))} in October — spending rose ${fmtMoney(spendingInMonth(CURRENT_MONTH) - spendingInMonth(PREV_MONTH))} month on month while income rose ${fmtMoney(incomeInMonth(CURRENT_MONTH) - incomeInMonth(PREV_MONTH))}.`,
  ].map((s) => `<li>${s}</li>`).join('');

  return `
  <div class="page-head"><div><h1>Reports</h1><p class="page-sub">Three months of the household's money, compared like for like. Every figure here is recomputed from the same transactions the other pages show.</p></div></div>
  <section class="card">
    <h2>Income beside spending</h2>
    ${chart}
    <p class="chart-legend"><span class="swatch in"></span> Income <span class="swatch out"></span> Spending</p>
    <p class="rates">${rates}</p>
  </section>
  <section class="card">
    <h2>Spending by category, month by month</h2>
    <div class="table-wrap"><table class="report-table">
      <thead><tr><th>Category</th>${months.map((k) => `<th>${fmtMonthShort(k)}</th>`).join('')}<th>Change Oct → Nov</th></tr></thead>
      <tbody>${catRows}<tr class="total-row"><td>All spending</td>${totalCells}<td></td></tr></tbody>
    </table></div>
  </section>
  <div class="grid-2">
    <section class="card"><h2>Where November's money went most</h2><ul class="plain-list">${payees}</ul></section>
    <section class="card"><h2>Biggest single spends in November</h2><div class="txn-list">${biggest}</div></section>
  </div>
  <section class="card"><h2>What the numbers say</h2><ul class="takeaways">${takeaways}</ul>
  <p class="card-link"><a href="#/transactions">Check any figure in the transaction list →</a></p></section>`;
}
