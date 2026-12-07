import test from 'node:test';
import assert from 'node:assert/strict';
import { compareInvoiceFigures, computeInvoiceFigures } from '../src/calculator.js';

test('computes mixed HSN slabs without a coupon', () => {
  const figures = computeInvoiceFigures({
    lines: [
      { description: 'Item A', hsn: '1001', unitPrice: 100, quantity: 1, gstRate: 5 },
      { description: 'Item B', hsn: '2002', unitPrice: 100, quantity: 1, gstRate: 12 }
    ]
  });

  assert.equal(figures.subtotal, 200);
  assert.equal(figures.discount, 0);
  assert.equal(figures.taxable, 200);
  assert.equal(figures.gst, 17);
  assert.equal(figures.total, 217);
  assert.deepEqual(figures.slabs.map(({ hsn, gstRate, gst }) => ({ hsn, gstRate, gst })), [
    { hsn: '1001', gstRate: 5, gst: 5 },
    { hsn: '2002', gstRate: 12, gst: 12 }
  ]);
});

test('applies a percentage coupon before GST and allocates discount to lines', () => {
  const figures = computeInvoiceFigures({
    lines: [
      { description: 'Item A', hsn: '1001', unitPrice: 100.01, quantity: 1, gstRate: 5 },
      { description: 'Item B', hsn: '2002', unitPrice: 200, quantity: 1, gstRate: 12 }
    ],
    coupon: { type: 'percent', value: 10 }
  });

  assert.equal(figures.subtotal, 300.01);
  assert.equal(figures.discount, 30);
  assert.equal(figures.lines.reduce((sum, line) => sum + line.discount, 0), 30);
  assert.deepEqual(figures.lines.map(({ taxable, gst }) => ({ taxable, gst })), [
    { taxable: 90.01, gst: 4.5 },
    { taxable: 180, gst: 21.6 }
  ]);
  assert.equal(figures.gst, 26.1);
  assert.equal(figures.total, 296.11);
});

test('caps a percentage coupon and allocates paise proportionally', () => {
  const figures = computeInvoiceFigures({
    lines: [
      { description: 'Item A', hsn: '1001', unitPrice: 1200, quantity: 1, gstRate: 5 },
      { description: 'Item B', hsn: '2002', unitPrice: 1040, quantity: 1, gstRate: 12 }
    ],
    coupon: { type: 'percent', value: 10, cap: 150 }
  });

  assert.equal(figures.subtotal, 2240);
  assert.equal(figures.discount, 150);
  assert.deepEqual(figures.lines.map(({ discount, taxable, gst }) => ({ discount, taxable, gst })), [
    { discount: 80.36, taxable: 1119.64, gst: 55.98 },
    { discount: 69.64, taxable: 970.36, gst: 116.44 }
  ]);
  assert.equal(figures.gst, 172.42);
  assert.equal(figures.total, 2262.42);
});

test('applies a fixed coupon cap and never discounts below zero', () => {
  const figures = computeInvoiceFigures({
    lines: [{ description: 'Item A', hsn: '1001', unitPrice: 25, quantity: 1, gstRate: 5 }],
    coupon: { type: 'fixed', value: 40, cap: 15 }
  });

  assert.equal(figures.discount, 15);
  assert.equal(figures.taxable, 10);
  assert.equal(figures.gst, 0.5);
  assert.equal(figures.total, 10.5);
});

test('breaks equal remainder-paise shares by input line order', () => {
  const figures = computeInvoiceFigures({
    lines: [
      { description: 'Item A', hsn: '1001', unitPrice: 0.01, quantity: 1, gstRate: 0 },
      { description: 'Item B', hsn: '1002', unitPrice: 0.01, quantity: 1, gstRate: 0 },
      { description: 'Item C', hsn: '1003', unitPrice: 0.01, quantity: 1, gstRate: 0 }
    ],
    coupon: { type: 'fixed', value: 0.01 }
  });

  assert.deepEqual(figures.lines.map((line) => line.discount), [0.01, 0, 0]);
  assert.equal(figures.total, 0.02);
});

test('compares printed summary and slab GST within one paisa', () => {
  const expected = computeInvoiceFigures({
    lines: [
      { description: 'Item A', hsn: '1001', unitPrice: 100, quantity: 1, gstRate: 5 },
      { description: 'Item B', hsn: '2002', unitPrice: 100, quantity: 1, gstRate: 12 }
    ]
  });
  const result = compareInvoiceFigures(expected, {
    subtotal: '200.00',
    discount: '0.00',
    gst: '17.00',
    total: '217.01',
    slabs: { '["1001",5]': '5.00', '["2002",12]': '12.02' }
  });

  assert.equal(result.hasComparisons, true);
  assert.equal(result.matches, false);
  assert.deepEqual(result.checks.filter((check) => !check.matches).map((check) => check.field), [
    'gst:["2002",12]'
  ]);
  assert.equal(compareInvoiceFigures(expected, { total: '217.01' }).matches, true);
});

test('rejects invalid required values and rates', () => {
  assert.throws(() => computeInvoiceFigures({ lines: [] }), /at least one/);
  assert.throws(() => computeInvoiceFigures({ lines: [{ hsn: '1001', unitPrice: 10, quantity: 1, gstRate: 5 }] }), /description/);
  assert.throws(() => computeInvoiceFigures({
    lines: [{ description: 'Item', hsn: '1001', unitPrice: 10, quantity: 0, gstRate: 5 }]
  }), /positive whole number/);
  assert.throws(() => computeInvoiceFigures({
    lines: [{ description: 'Item', hsn: '1001', unitPrice: 10, quantity: 1, gstRate: 105 }]
  }), /between 0 and 100/);
  assert.throws(() => computeInvoiceFigures({
    lines: [{ description: 'Item', hsn: '1001', unitPrice: 10, quantity: 1, gstRate: 5 }],
    coupon: { type: 'percent', value: '' }
  }), /Coupon value is required/);
});
