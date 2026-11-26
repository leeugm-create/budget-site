// charts.js — the site's only charts, drawn as inline SVG straight from
// the numbers store.js reports. No chart library, no canvas: the SVG markup
// is the chart, so it prints and screenshots exactly as it reads on screen.
// Colours come from the data itself (each category carries its own), so a
// new category never needs a chart change.

import { esc, fmtMoney } from './format.js';

const INCOME_GREEN = '#43734f';
const SPENDING_RED = '#c05f3c';
const AXIS_GREY = '#d8cfbc';

// Donut of spending shares. segments: [{label, color, value}].
// The ring is built from one stroked circle per segment; each circle's dash
// covers its share of the circumference and starts where the last one ended.
// The total sits in the middle so the chart states its own sum.
export function donutChart(segments, options) {
  const size = options && options.size !== undefined ? options.size : 210;
  const thick = options && options.thickness !== undefined ? options.thickness : 30;
  const middleWord = options && options.centreLabel !== undefined ? options.centreLabel : 'spent';
  const total = segments.reduce((sum, seg) => sum + seg.value, 0);
  const radius = (size - thick) / 2;
  const ring = 2 * Math.PI * radius;
  const middle = size / 2;

  let travelled = 0;
  const arcs = [];
  for (const seg of segments) {
    const share = total > 0 ? seg.value / total : 0;
    const arcLen = Math.max(share * ring - 2, 0);
    const gap = ring - arcLen;
    arcs.push(
      '<circle cx="' + middle + '" cy="' + middle + '" r="' + radius + '" fill="none" stroke="' + seg.color +
      '" stroke-width="' + thick + '" stroke-dasharray="' + arcLen.toFixed(2) + ' ' + gap.toFixed(2) +
      '" stroke-dashoffset="' + (-travelled).toFixed(2) + '" transform="rotate(-90 ' + middle + ' ' + middle + ')">' +
      '<title>' + esc(seg.label) + ': ' + fmtMoney(seg.value) + '</title></circle>',
    );
    travelled += share * ring;
  }

  const caption = 'Spending by category, ' + middleWord + ' ' + fmtMoney(total);
  return '<svg class="donut" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size +
    '" role="img" aria-label="' + esc(caption) + '">' +
    arcs.join('') +
    '<text x="50%" y="47%" text-anchor="middle" class="donut-total">' + fmtMoney(total, { cents: false }) + '</text>' +
    '<text x="50%" y="58%" text-anchor="middle" class="donut-label">' + esc(middleWord) + '</text>' +
    '</svg>';
}

// Grouped columns: one group per month, income beside spending.
// groups: [{label, income, spending}]
export function monthColumns(groups, options) {
  const width = options && options.width !== undefined ? options.width : 640;
  const height = options && options.height !== undefined ? options.height : 240;
  const topPad = 26;
  const bottomPad = 30;
  const sidePad = 18;
  const plotHeight = height - topPad - bottomPad;
  const groupWidth = (width - sidePad * 2) / groups.length;
  const barWidth = Math.min(44, groupWidth / 4);
  const gapBetween = 4;

  let tallest = 1;
  for (const g of groups) tallest = Math.max(tallest, g.income, g.spending);
  const yFor = (v) => topPad + plotHeight - (v / tallest) * plotHeight;
  const barHeight = (v) => (v / tallest) * plotHeight;

  const bits = [];
  groups.forEach((g, i) => {
    const centre = sidePad + groupWidth * i + groupWidth / 2;
    const inX = centre - barWidth - gapBetween;
    const outX = centre + gapBetween;
    bits.push('<rect x="' + inX + '" y="' + yFor(g.income) + '" width="' + barWidth + '" height="' + barHeight(g.income) +
      '" rx="4" fill="' + INCOME_GREEN + '"><title>Income ' + fmtMoney(g.income) + '</title></rect>');
    bits.push('<rect x="' + outX + '" y="' + yFor(g.spending) + '" width="' + barWidth + '" height="' + barHeight(g.spending) +
      '" rx="4" fill="' + SPENDING_RED + '"><title>Spending ' + fmtMoney(g.spending) + '</title></rect>');
    bits.push('<text x="' + (inX + barWidth / 2) + '" y="' + (yFor(g.income) - 6) + '" text-anchor="middle" class="col-value">' +
      fmtMoney(g.income, { cents: false }) + '</text>');
    bits.push('<text x="' + (outX + barWidth / 2) + '" y="' + (yFor(g.spending) - 6) + '" text-anchor="middle" class="col-value">' +
      fmtMoney(g.spending, { cents: false }) + '</text>');
    bits.push('<text x="' + centre + '" y="' + (height - 8) + '" text-anchor="middle" class="col-label">' + esc(g.label) + '</text>');
  });
  bits.push('<line x1="' + sidePad + '" y1="' + (topPad + plotHeight) + '" x2="' + (width - sidePad) + '" y2="' + (topPad + plotHeight) +
    '" stroke="' + AXIS_GREY + '" stroke-width="1"/>');
  return '<svg class="columns" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Income beside spending by month">' +
    bits.join('') + '</svg>';
}

// One progress bar; its colour comes from the state class (ok, close, over,
// goal, done) so the bar and its chip always agree with each other.
export function progressBar(share, cls, label) {
  const clamped = Math.min(Math.max(share, 0), 1);
  const pct = (clamped * 100).toFixed(1);
  return '<div class="bar ' + cls + '" role="img" aria-label="' + esc(label) + '"><span style="width:' + pct + '%"></span></div>';
}
