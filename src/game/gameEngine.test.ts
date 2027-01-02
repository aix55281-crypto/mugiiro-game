import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGameState, GameState } from './gameData';
import {
  buyFromMarket,
  cleanShopDirt,
  closeDayAndStartNextMorning,
  createMidGameTestState,
  expandAutoProcessSlotCap,
  formatDateJa,
  formatTimeJa,
  getAvailableMarketItems,
  getAutoProcessSlotGrade,
  getEffectiveAutoProcessTarget,
  getProcessSpec,
  performProcessing,
  placeItemOnShelf,
  setAutoProcessSlot,
  swapShelfSlots,
  tidyShelves,
} from './gameEngine';
import { SPEC_ITEM_MAP } from './specCatalog';

test('initial state and date/time formatting match baseline values', () => {
  const s = createInitialGameState();
  assert.equal(formatDateJa(s.year, s.month, s.day), '1年目 1月 1日');
  assert.equal(formatTimeJa(s.timeMinutes), '08:00');
  assert.equal(s.shelfCount, 3);
  assert.equal(s.maxInventory, 50);
  assert.deepEqual(s.shelfSlots.slice(0, 3), [380, 400, 450]);
});

test('buyFromMarket deducts gold, stocks item, and allows more than 6 item types', () => {
  const base = createInitialGameState();
  const s0 = {
    ...base,
    gold: 50000,
    maxInventory: 500,
    timeMinutes: 600,
    inventory: { 380: 1, 400: 1, 450: 1, 467: 1, 90: 1, 510: 1 },
  };
  const candidate = getAvailableMarketItems(s0).find((m) => !(s0.inventory[m.itemId as keyof typeof s0.inventory]));
  assert.ok(candidate, 'expected an available market item not yet in inventory');
  const s1 = buyFromMarket(
    { ...s0, marketStocks: { ...s0.marketStocks, [candidate!.itemId]: 20 } },
    candidate!.itemId,
    5
  );
  assert.ok(s1.gold < s0.gold, 'gold should decrease after purchase');
  assert.equal(s1.inventory[candidate!.itemId], 5);
  assert.equal(Object.values(s1.inventory).filter((n) => (n || 0) > 0).length, 7);
});

test('placeItemOnShelf, swapShelfSlots, and tidyShelves organize shelves cleanly', () => {
  const s0 = {
    ...createInitialGameState(),
    shelfCount: 4,
    inventory: { 380: 0, 400: 12, 450: 5, 90: 8 },
    shelfSlots: [380, null, 450, null, null, null, null, null, null, null],
  };
  const s1 = placeItemOnShelf(s0, 1, 400);
  assert.equal(s1.shelfSlots[1], 400);
  const s2 = swapShelfSlots(s1, 0, 2);
  assert.equal(s2.shelfSlots[0], 450);
  assert.equal(s2.shelfSlots[2], 380);
  const s3 = tidyShelves(s2);
  assert.equal(s3.shelfSlots[0], 450);
  assert.equal(s3.shelfSlots[1], 400);
  assert.equal(s3.shelfSlots[2], 380);
});

test('performProcessing consumes material and creates processed output on success', () => {
  const def = SPEC_ITEM_MAP[380]!;
  assert.ok(def.processingOutputId !== null);
  const outId = def.processingOutputId!;
  const s0 = {
    ...createInitialGameState(),
    tech: 60,
    hp: 100,
    timeMinutes: 600,
    processBatchSize: 1 as const,
    soldCounts: { 380: 200 },
    inventory: { 380: 20 },
  };
  const spec = getProcessSpec(def, s0.tech, s0);
  assert.equal(spec.impossible, false);
  const { nextState, succeeded } = performProcessing(s0, 380, () => 0.01);
  assert.equal(succeeded, true);
  assert.equal(nextState.inventory[380], 20 - spec.requiredInput);
  assert.equal(nextState.inventory[outId], 1);
});

test('auto-process slot assignment, cap expansion, and slot grades work cleanly', () => {
  let s: GameState = {
    ...createInitialGameState(),
    gold: 50000,
    timeMinutes: 600,
    autoProcessSlots: 1,
    autoProcessItemIds: [],
  };
  s = setAutoProcessSlot(s, 0, 380);
  assert.equal(s.autoProcessItemIds[0], 380);
  assert.equal(getEffectiveAutoProcessTarget(s, 0, 380), 10);
  assert.equal(getAutoProcessSlotGrade(10).id, 'wood');
  s = expandAutoProcessSlotCap(s, 0);
  assert.equal(getAutoProcessSlotGrade(20).id, 'copper');
  assert.equal(s.autoProcessSlotCaps?.[0], 20);
  s = expandAutoProcessSlotCap(s, 0);
  assert.equal(getAutoProcessSlotGrade(30).id, 'silver');
  assert.equal(s.autoProcessSlotCaps?.[0], 30);
});

test('cleanShopDirt lowers dirt and costs 5 HP', () => {
  const s0 = { ...createInitialGameState(), dirt: 30, hp: 50 };
  const s1 = cleanShopDirt(s0);
  assert.ok(s1.dirt < s0.dirt);
  assert.equal(s1.hp, 45);
});

test('closeDayAndStartNextMorning advances day and runs magic auto-processing without HP loss', () => {
  const s0 = {
    ...createInitialGameState(),
    day: 1,
    gold: 5000,
    tech: 60,
    maxInventory: 200,
    hp: 40,
    maxHp: 100,
    soldCounts: { 380: 200 },
    autoProcessSlots: 1,
    autoProcessItemIds: [380],
    inventory: {},
  };
  const s1 = closeDayAndStartNextMorning(s0, () => 0.01);
  assert.equal(s1.day, 2);
  assert.equal(s1.hp, s1.maxHp);
  const outId = SPEC_ITEM_MAP[380]!.processingOutputId!;
  assert.ok((s1.inventory[outId] ?? 0) > 0, 'magic auto-processing should produce output overnight');
});

test('createMidGameTestState returns a valid playable mid-game snapshot', () => {
  const mid = createMidGameTestState();
  assert.ok(mid.gold > 0);
  assert.ok(mid.shelfCount >= 3);
  assert.ok(mid.maxInventory >= 50);
  assert.ok((mid.autoProcessSlots ?? 1) >= 1);
});
