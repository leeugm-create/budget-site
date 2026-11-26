// charts.js — the site's two charts, drawn as inline SVG from the numbers
// store.js hands over. No library, no canvas: the markup is the chart, so it
// prints, scales and screenshots exactly as it reads.

import { esc, fmtMoney } from './format.js';

// Donut of spending shares. segments: [{label, color, value}].
// The centre carries the total, so the chart states its own sum.
export function donutChart(segments, { size = 210, thickness = 30, centreLabel = 'spent' } = {}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = segments.map((seg) => {
    const frac = total > 0 ? seg.value / total : 0;
    const dash = Math.max(frac * c - 2, 0);
    const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${thickness}" stroke-dasharray="${dash.toFixed(2)} ${(c - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${esc(seg.label)}: ${fmtMoney(seg.value)}</title></circle>`;
    offset += frac * c;
    return el;
  }).join('');
  return `<svg class="donut" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category, ${esc(centreLabel)} ${fmtMoney(total)}">
  ${arcs}
  <text x="50%" y="47%" text-anchor="middle" class="donut-total">${fmtMoney(total, { cents: false })}</text>
  <text x="50%" y="58%" text-anchor="middle" class="donut-label">${esc(centreLabel)}</text>
</svg>`;
}

// Grouped columns: one group per month, income beside spending.
// groups: [{label, income, spending}]
export function monthColumns(groups, { width = 640, height = 240 } = {}) {
  const max = Math.max(...groups.map((g) => Math.max(g.income, g.spending)), 1);
  const padTop = 26, padBottom = 30, padX = 18;
  const plotH = height - padTop - padBottom;
  const groupW = (width - padX * 2) / groups.length;
  const barW = Math.min(44, groupW / 4);
  const y = (v) => padTop + plotH - (v / max) * plotH;
  const parts = [];
  groups.forEach((g, i) => {
    const cx = padX + groupW * i + groupW / 2;
    const ix = cx - barW - 4, sx = cx + 4;
    parts.push(`<rect x="${ix}" y="${y(g.income)}" width="${barW}" height="${(g.income / max) * plotH}" rx="4" fill="#43734f"><title>Income ${fmtMoney(g.income)}</title></rect>`);
    parts.push(`<rect x="${sx}" y="${y(g.spending)}" width="${barW}" height="${(g.spending / max) * plotH}" rx="4" fill="#c05f3c"><title>Spending ${fmtMoney(g.spending)}</title></rect>`);
    parts.push(`<text x="${ix + barW / 2}" y="${y(g.income) - 6}" text-anchor="middle" class="col-value">${fmtMoney(g.income, { cents: false })}</text>`);
    parts.push(`<text x="${sx + barW / 2}" y="${y(g.spending) - 6}" text-anchor="middle" class="col-value">${fmtMoney(g.spending, { cents: false })}</text>`);
    parts.push(`<text x="${cx}" y="${height - 8}" text-anchor="middle" class="col-label">${esc(g.label)}</text>`);
  });
  parts.push(`<line x1="${padX}" y1="${padTop + plotH}" x2="${width - padX}" y2="${padTop + plotH}" stroke="#d8cfbc" stroke-width="1"/>`);
  return `<svg class="columns" viewBox="0 0 ${width} ${height}" role="img" aria-label="Income beside spending by month">${parts.join('')}</svg>`;
}

// A single progress bar, coloured by its state class (ok, close, over, goal).
export function progressBar(share, cls, label) {
  const w = Math.min(Math.max(share, 0), 1) * 100;
  return `<div class="bar ${cls}" role="img" aria-label="${esc(label)}"><span style="width:${w.toFixed(1)}%"></span></div>`;
}
