const CURRENCY_SCALE = 100;
const MAX_SAFE_PAISE = Number.MAX_SAFE_INTEGER;

function asNumber(value, label) {
  if (typeof value === 'string' && value.trim() === '') {
    throw new TypeError(`${label} is required.`);
  }
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return number;
}

function toPaise(value, label) {
  const amount = asNumber(value, label);
  if (amount < 0) {
    throw new RangeError(`${label} cannot be negative.`);
  }
  const paise = Math.round((amount + Number.EPSILON) * CURRENCY_SCALE);
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError(`${label} is too large to calculate safely.`);
  }
  return paise;
}

function fromPaise(paise) {
  return paise / CURRENCY_SCALE;
}

function requireSafeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} is too large to calculate safely.`);
  }
  return value;
}

function normalizeLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new TypeError('Add at least one invoice line.');
  }

  return lines.map((line, index) => {
    const lineNumber = index + 1;
    const description = String(line.description || '').trim();
    const hsn = String(line.hsn || '').trim();
    if (!description) {
      throw new TypeError(`Line ${lineNumber} needs a description.`);
    }
    if (!hsn) {
      throw new TypeError(`Line ${lineNumber} needs an HSN code.`);
    }

    const unitPricePaise = toPaise(line.unitPrice, `Line ${lineNumber} unit price`);
    const quantity = asNumber(line.quantity, `Line ${lineNumber} quantity`);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError(`Line ${lineNumber} quantity must be a positive whole number.`);
    }

    const gstRate = asNumber(line.gstRate, `Line ${lineNumber} GST rate`);
    if (gstRate < 0 || gstRate > 100) {
      throw new RangeError(`Line ${lineNumber} GST rate must be between 0 and 100.`);
    }

    const grossPaise = requireSafeInteger(unitPricePaise * quantity, `Line ${lineNumber} amount`);
    return { description, hsn, unitPricePaise, quantity, gstRate, grossPaise };
  });
}

function calculateDiscount(subtotalPaise, coupon) {
  if (!coupon || coupon.type === 'none') {
    return 0;
  }
  if (!['percent', 'fixed'].includes(coupon.type)) {
    throw new TypeError('Coupon type must be percent, fixed, or none.');
  }
  if (coupon.value === undefined || coupon.value === null || String(coupon.value).trim() === '') {
    throw new TypeError('Coupon value is required.');
  }

  const value = asNumber(coupon.value, 'Coupon value');
  if (value < 0 || (coupon.type === 'percent' && value > 100)) {
    throw new RangeError('Coupon value is outside its allowed range.');
  }

  const rawDiscountPaise = coupon.type === 'percent'
    ? Math.round(subtotalPaise * value / 100)
    : toPaise(value, 'Coupon value');

  let discountPaise = Math.min(rawDiscountPaise, subtotalPaise);
  if (coupon.cap !== undefined && coupon.cap !== null && coupon.cap !== '') {
    discountPaise = Math.min(discountPaise, toPaise(coupon.cap, 'Coupon cap'));
  }
  return discountPaise;
}

function allocateDiscount(lines, discountPaise, subtotalPaise) {
  if (discountPaise === 0 || subtotalPaise === 0) {
    return lines.map(() => 0);
  }

  const denominator = BigInt(subtotalPaise);
  const allocations = lines.map((line, index) => {
    const numerator = BigInt(discountPaise) * BigInt(line.grossPaise);
    return {
      index,
      paise: Number(numerator / denominator),
      remainder: numerator % denominator
    };
  });
  const allocatedPaise = allocations.reduce((sum, allocation) => sum + allocation.paise, 0);
  const remainderCount = discountPaise - allocatedPaise;
  const ranked = [...allocations].sort((left, right) => {
    if (left.remainder === right.remainder) {
      return left.index - right.index;
    }
    return left.remainder > right.remainder ? -1 : 1;
  });
  for (let index = 0; index < remainderCount; index += 1) {
    ranked[index].paise += 1;
  }
  return allocations.map((allocation) => allocation.paise);
}

function addToSlab(slabs, line) {
  const key = JSON.stringify([line.hsn, line.gstRate]);
  const slab = slabs.get(key) || {
    key,
    hsn: line.hsn,
    gstRate: line.gstRate,
    subtotalPaise: 0,
    discountPaise: 0,
    taxablePaise: 0,
    gstPaise: 0,
    totalPaise: 0
  };
  slab.subtotalPaise += line.grossPaise;
  slab.discountPaise += line.discountPaise;
  slab.taxablePaise += line.taxablePaise;
  slab.gstPaise += line.gstPaise;
  slab.totalPaise += line.totalPaise;
  slabs.set(key, slab);
}

export function computeInvoiceFigures({ lines, coupon = { type: 'none' } }) {
  const normalizedLines = normalizeLines(lines);
  const subtotalPaise = requireSafeInteger(
    normalizedLines.reduce((sum, line) => sum + line.grossPaise, 0),
    'Invoice subtotal'
  );
  const discountPaise = calculateDiscount(subtotalPaise, coupon);
  const allocatedDiscounts = allocateDiscount(normalizedLines, discountPaise, subtotalPaise);
  const slabs = new Map();

  const calculatedLines = normalizedLines.map((line, index) => {
    const lineDiscountPaise = allocatedDiscounts[index];
    const taxablePaise = line.grossPaise - lineDiscountPaise;
    const gstPaise = Math.round(taxablePaise * line.gstRate / 100);
    const totalPaise = taxablePaise + gstPaise;
    const calculatedLine = { ...line, discountPaise: lineDiscountPaise, taxablePaise, gstPaise, totalPaise };
    addToSlab(slabs, calculatedLine);
    return calculatedLine;
  });

  const slabFigures = Array.from(slabs.values()).map((slab) => ({
    key: slab.key,
    hsn: slab.hsn,
    gstRate: slab.gstRate,
    subtotal: fromPaise(slab.subtotalPaise),
    discount: fromPaise(slab.discountPaise),
    taxable: fromPaise(slab.taxablePaise),
    gst: fromPaise(slab.gstPaise),
    total: fromPaise(slab.totalPaise)
  }));
  const gstPaise = calculatedLines.reduce((sum, line) => sum + line.gstPaise, 0);
  const totalPaise = requireSafeInteger(subtotalPaise - discountPaise + gstPaise, 'Invoice total');

  return {
    lines: calculatedLines.map((line) => ({
      description: line.description,
      hsn: line.hsn,
      unitPrice: fromPaise(line.unitPricePaise),
      quantity: line.quantity,
      gstRate: line.gstRate,
      subtotal: fromPaise(line.grossPaise),
      discount: fromPaise(line.discountPaise),
      taxable: fromPaise(line.taxablePaise),
      gst: fromPaise(line.gstPaise),
      total: fromPaise(line.totalPaise)
    })),
    slabs: slabFigures,
    subtotal: fromPaise(subtotalPaise),
    discount: fromPaise(discountPaise),
    taxable: fromPaise(subtotalPaise - discountPaise),
    gst: fromPaise(gstPaise),
    total: fromPaise(totalPaise)
  };
}

export function compareInvoiceFigures(expected, printed, tolerance = 0.01) {
  if (!expected || typeof expected !== 'object') {
    throw new TypeError('Expected invoice figures are required.');
  }
  if (!printed || typeof printed !== 'object') {
    throw new TypeError('Printed invoice figures are required.');
  }

  const tolerancePaise = toPaise(tolerance, 'Comparison tolerance');
  const checks = [];
  for (const field of ['subtotal', 'discount', 'gst', 'total']) {
    if (printed[field] === undefined || printed[field] === null || printed[field] === '') {
      continue;
    }
    const expectedPaise = toPaise(expected[field], `Expected ${field}`);
    const actualPaise = toPaise(printed[field], `Printed ${field}`);
    checks.push({
      field,
      expected: fromPaise(expectedPaise),
      actual: fromPaise(actualPaise),
      delta: fromPaise(actualPaise - expectedPaise),
      matches: Math.abs(actualPaise - expectedPaise) <= tolerancePaise
    });
  }

  const printedSlabs = printed.slabs || {};
  for (const slab of expected.slabs || []) {
    const actual = printedSlabs[slab.key];
    if (actual === undefined || actual === null || actual === '') {
      continue;
    }
    const expectedPaise = toPaise(slab.gst, `Expected GST for ${slab.key}`);
    const actualPaise = toPaise(actual, `Printed GST for ${slab.key}`);
    checks.push({
      field: `gst:${slab.key}`,
      expected: fromPaise(expectedPaise),
      actual: fromPaise(actualPaise),
      delta: fromPaise(actualPaise - expectedPaise),
      matches: Math.abs(actualPaise - expectedPaise) <= tolerancePaise
    });
  }

  return {
    checks,
    hasComparisons: checks.length > 0,
    matches: checks.length > 0 && checks.every((check) => check.matches)
  };
}
