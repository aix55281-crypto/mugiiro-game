import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOP_CARPET_RECT,
  SHOP_TABLE_POS,
  calcBulkPurchase,
  clampGaugePercent,
  computeDailyBalance,
  computeItemProfit,
  computeUnifiedLayout,
  getBulkDiscountRate,
  getShopTableRect,
  rectInsideStage,
  rectsOverlap,
} from './boardLayout';

test('all 8 atelier display tables stay inside the 360x246 stage and never overlap each other or the central carpet', () => {
  const tables = SHOP_TABLE_POS.map((_, i) => getShopTableRect(i));
  assert.equal(tables.length, 8);
  for (let i = 0; i < tables.length; i++) {
    assert.equal(rectInsideStage(tables[i]), true, `table ${i} out of bounds`);
    assert.equal(
      rectsOverlap(tables[i], SHOP_CARPET_RECT),
      false,
      `table ${i} overlaps central carpet`
    );
    for (let j = i + 1; j < tables.length; j++) {
      assert.equal(rectsOverlap(tables[i], tables[j]), false, `table ${i} overlaps table ${j}`);
    }
  }
});

test('desktop 1440x900 gives the unified animated stage the majority hero area (>65% width)', () => {
  const layout = computeUnifiedLayout(1440, 900);
  assert.equal(layout.portrait, false);
  assert.ok(layout.heroShareRatio >= 0.65, `expected hero share >= 0.65, got ${layout.heroShareRatio}`);
  assert.ok(layout.heroStageW >= 900);
  assert.ok(layout.heroStageH >= 680);
  assert.ok(layout.rightPanelW <= 420);
});

test('laptop 1280x720 keeps right panel compact and hero stage spacious', () => {
  const layout = computeUnifiedLayout(1280, 720);
  assert.equal(layout.portrait, false);
  assert.ok(layout.heroStageW >= 800);
  assert.ok(layout.heroStageH >= 520);
});

test('mobile portrait 390x844 activates single-column portrait mode with full-width stage', () => {
  const layout = computeUnifiedLayout(390, 844);
  assert.equal(layout.portrait, true);
  assert.ok(layout.heroStageW <= 390);
  assert.ok(layout.heroStageH >= 180 && layout.heroStageH <= 240);
});

test('gauge percentages clamp strictly within [0, 100]', () => {
  assert.equal(clampGaugePercent(-10, 100), 0);
  assert.equal(clampGaugePercent(50, 100), 50);
  assert.equal(clampGaugePercent(250, 100), 100);
  assert.equal(clampGaugePercent(10, 0), 0);
});

test('daily balance produces clear surplus, deficit, and break-even bar ratios', () => {
  const surplus = computeDailyBalance(1200, 300);
  assert.equal(surplus.net, 900);
  assert.equal(surplus.status, 'plus');
  assert.equal(surplus.incomeBarPct, 100);
  assert.equal(surplus.expenseBarPct, 25);

  const deficit = computeDailyBalance(200, 1000);
  assert.equal(deficit.net, -800);
  assert.equal(deficit.status, 'minus');
  assert.equal(deficit.incomeBarPct, 20);
  assert.equal(deficit.expenseBarPct, 100);

  const even = computeDailyBalance(0, 0);
  assert.equal(even.net, 0);
  assert.equal(even.status, 'even');
  assert.equal(even.incomeBarPct, 0);
  assert.equal(even.expenseBarPct, 0);
});

test('item profit and margin percentage match market cost vs sell price', () => {
  assert.deepEqual(computeItemProfit(4, 6), { profit: 2, marginPct: 33 });
  assert.deepEqual(computeItemProfit(0, 40), { profit: 40, marginPct: 100 });
  assert.deepEqual(computeItemProfit(50, 50), { profit: 0, marginPct: 0 });
});

test('bulk purchase discounts scale monotonically from 0% up to 25% OFF', () => {
  assert.equal(getBulkDiscountRate(1), 0);
  assert.equal(getBulkDiscountRate(5), 5);
  assert.equal(getBulkDiscountRate(10), 10);
  assert.equal(getBulkDiscountRate(20), 15);
  assert.equal(getBulkDiscountRate(50), 20);
  assert.equal(getBulkDiscountRate(100), 25);

  const d1 = calcBulkPurchase(20, 1);
  const d10 = calcBulkPurchase(20, 10);
  const d20 = calcBulkPurchase(20, 20);
  const d100 = calcBulkPurchase(20, 100);
  assert.equal(d1.totalCost, 20);
  assert.equal(d10.totalCost, 180); // 10% off 200
  assert.equal(d10.saved, 20);
  assert.equal(d20.totalCost, 340); // 15% off 400
  assert.equal(d100.totalCost, 1500); // 25% off 2000
  assert.ok(d100.totalCost / 100 < d20.totalCost / 20 && d20.totalCost / 20 < d10.totalCost / 10);
});


