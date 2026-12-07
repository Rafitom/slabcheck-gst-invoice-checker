import { compareInvoiceFigures, computeInvoiceFigures } from './src/calculator.js';

const form = document.querySelector('#invoice-form');
const lineItems = document.querySelector('#line-items');
const couponType = document.querySelector('#coupon-type');
const couponValue = document.querySelector('#coupon-value');
const couponCap = document.querySelector('#coupon-cap');
const results = document.querySelector('#results');
const comparison = document.querySelector('#comparison');
const summaryCards = document.querySelector('#summary-cards');
const calculatedLines = document.querySelector('#calculated-lines');
const calculatedSlabs = document.querySelector('#calculated-slabs');
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
let lastFigures = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function addLine(line = {}) {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><input name="description" aria-label="Item description" maxlength="80" placeholder="e.g. Item name" value="${escapeHtml(line.description || '')}" required></td>
    <td><input name="hsn" aria-label="HSN code" maxlength="16" placeholder="e.g. 1905" value="${escapeHtml(line.hsn || '')}" required></td>
    <td><input name="unitPrice" aria-label="Unit price in rupees" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="${line.unitPrice ?? ''}" required></td>
    <td><input name="quantity" aria-label="Quantity" type="number" min="1" step="1" inputmode="numeric" placeholder="1" value="${line.quantity ?? 1}" required></td>
    <td><input name="gstRate" aria-label="GST rate percent" type="number" min="0" max="100" step="0.01" inputmode="decimal" placeholder="0" value="${line.gstRate ?? ''}" required></td>
    <td><button class="remove-line" type="button" aria-label="Remove item">×</button></td>`;
  row.querySelector('.remove-line').addEventListener('click', () => {
    if (lineItems.children.length === 1) {
      row.querySelectorAll('input').forEach((input) => { input.value = ''; });
      row.querySelector('[name="quantity"]').value = '1';
    } else {
      row.remove();
    }
    results.hidden = true;
  });
  lineItems.append(row);
}

function readLines() {
  return Array.from(lineItems.rows).map((row) => Object.fromEntries(
    Array.from(row.querySelectorAll('input')).map((input) => [input.name, input.value])
  ));
}

function readCoupon() {
  if (couponType.value === 'none') {
    return { type: 'none' };
  }
  return {
    type: couponType.value,
    value: couponValue.value,
    cap: couponCap.value
  };
}

function readPrintedFigures() {
  const values = Object.fromEntries(['subtotal', 'discount', 'gst', 'total'].map((field) => [
    field,
    form.elements.namedItem(field).value
  ]));
  values.slabs = Object.fromEntries(Array.from(calculatedSlabs.querySelectorAll('[data-slab-key]')).map((input) => [
    input.dataset.slabKey,
    input.value
  ]));
  return values;
}

function formatAmount(amount) {
  return currency.format(amount);
}

function renderSummary(figures) {
  const metrics = [
    ['Subtotal', figures.subtotal],
    ['Discount', -figures.discount],
    ['Taxable amount', figures.taxable],
    ['Total GST', figures.gst],
    ['Invoice total', figures.total]
  ];
  summaryCards.innerHTML = metrics.map(([label, amount], index) => `
    <div class="metric ${index === metrics.length - 1 ? 'total' : ''}">
      <span>${label}</span><strong>${index === 1 && amount !== 0 ? '−' : ''}${formatAmount(Math.abs(amount))}</strong>
    </div>`).join('');
}

function renderLines(figures) {
  calculatedLines.innerHTML = figures.lines.map((line) => `
    <tr>
      <td>${escapeHtml(line.description)}<br><small>${escapeHtml(line.hsn)} · ${line.gstRate}% GST · Qty ${line.quantity}</small></td>
      <td class="num">${formatAmount(line.taxable)}</td>
      <td class="num">${formatAmount(line.gst)}</td>
      <td class="num">${formatAmount(line.total)}</td>
    </tr>`).join('');
}

function renderSlabs(figures) {
  const previous = new Map(Array.from(calculatedSlabs.querySelectorAll('[data-slab-key]')).map((input) => [input.dataset.slabKey, input.value]));
  calculatedSlabs.innerHTML = figures.slabs.map((slab) => `
    <tr>
      <td>${escapeHtml(slab.hsn)}<br><small>${slab.gstRate}% GST</small></td>
      <td class="num">${formatAmount(slab.taxable)}</td>
      <td class="num">${formatAmount(slab.gst)}</td>
      <td class="num"><input class="slab-input" data-slab-key="${escapeHtml(slab.key)}" aria-label="Printed GST for HSN ${escapeHtml(slab.hsn)} at ${slab.gstRate} percent" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Enter GST" value="${escapeHtml(previous.get(slab.key) || '')}"></td>
    </tr>`).join('');
}

function renderComparison() {
  if (!lastFigures) {
    return;
  }
  try {
    const result = compareInvoiceFigures(lastFigures, readPrintedFigures());
    comparison.hidden = !result.hasComparisons;
    comparison.classList.toggle('mismatch', result.hasComparisons && !result.matches);
    if (!result.hasComparisons) {
      comparison.innerHTML = '';
      return;
    }
    const mismatches = result.checks.filter((check) => !check.matches);
    comparison.innerHTML = `
      <h3>${result.matches ? 'Looks consistent' : `${mismatches.length} figure${mismatches.length === 1 ? '' : 's'} differ`}</h3>
      <p>${result.matches ? 'The printed figures you entered match the calculated checkout figures within ₹0.01.' : 'Review the differences below. A positive difference means the printed figure is higher.'}</p>
      ${mismatches.length ? `<ul>${mismatches.map((check) => `<li>${escapeHtml(check.field.replace('gst:', 'GST · '))}: expected ${formatAmount(check.expected)}, printed ${formatAmount(check.actual)} (${check.delta > 0 ? '+' : ''}${formatAmount(check.delta)})</li>`).join('')}</ul>` : ''}`;
  } catch (error) {
    comparison.hidden = false;
    comparison.classList.add('mismatch');
    comparison.innerHTML = `<h3>Check the printed values</h3><p>${escapeHtml(error.message)}</p>`;
  }
}

function runCheck() {
  try {
    lastFigures = computeInvoiceFigures({ lines: readLines(), coupon: readCoupon() });
    renderSummary(lastFigures);
    renderLines(lastFigures);
    renderSlabs(lastFigures);
    results.hidden = false;
    results.setAttribute('aria-busy', 'false');
    renderComparison();
  } catch (error) {
    lastFigures = null;
    results.hidden = false;
    comparison.hidden = false;
    comparison.classList.add('mismatch');
    comparison.innerHTML = `<h3>Unable to calculate</h3><p>${escapeHtml(error.message)}</p>`;
    summaryCards.innerHTML = '';
    calculatedLines.innerHTML = '';
    calculatedSlabs.innerHTML = '';
  }
}

document.querySelector('#add-line').addEventListener('click', () => addLine());
document.querySelector('#load-example').addEventListener('click', () => {
  lineItems.innerHTML = '';
  addLine({ description: 'Sample tea pack', hsn: '0902', unitPrice: '240.00', quantity: '2', gstRate: '5' });
  addLine({ description: 'Sample kitchen jar', hsn: '7013', unitPrice: '360.00', quantity: '1', gstRate: '12' });
  couponType.value = 'percent';
  couponValue.value = '10';
  couponCap.value = '150';
  updateCouponFields();
  for (const field of ['subtotal', 'discount', 'gst', 'total']) {
    form.elements.namedItem(field).value = '';
  }
  runCheck();
});

function updateCouponFields() {
  const enabled = couponType.value !== 'none';
  couponValue.disabled = !enabled;
  couponCap.disabled = !enabled;
  couponValue.required = enabled;
  document.querySelector('#coupon-value-label').textContent = couponType.value === 'percent' ? 'Discount rate %' : 'Discount amount ₹';
  if (!enabled) {
    couponValue.value = '';
    couponCap.value = '';
  }
}

couponType.addEventListener('change', updateCouponFields);
form.addEventListener('input', (event) => {
  if (event.target.matches('.slab-input, input[name="subtotal"], input[name="discount"], input[name="gst"], input[name="total"]')) {
    renderComparison();
  } else {
    results.hidden = true;
  }
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  runCheck();
});

addLine();
updateCouponFields();
