import test from 'node:test';
import assert from 'node:assert/strict';
import { ALCHEMY_RECIPES, createInitialGameState } from './gameData';
import {
  advanceWeek,
  cycleAlchemyRecipe,
  executeTownAction,
  formatDateJa,
  getEffectiveSuccessRate,
  performAlchemy,
  restockShopItem,
  selectShopItem,
  tickShopSale,
  upgradeAlchemySkill,
} from './gameEngine';

test('initial state matches reference image baseline values', () => {
  const s = createInitialGameState();
  assert.equal(s.gold, 12568);
  assert.equal(formatDateJa(s.year, s.month, s.week), '1年目 4月 1週');
  assert.equal(s.items.length, 6);
  assert.equal(s.items[0].name, 'りんご');
  assert.equal(s.items[0].stock, 120);
  assert.equal(s.items[0].price, 120);
  assert.equal(ALCHEMY_RECIPES[0].resultName, '回復の薬');
  assert.equal(getEffectiveSuccessRate(ALCHEMY_RECIPES[0], s.alchemySkillLevel), 85);
});

test('selectShopItem switches active item and tickShopSale sells stock for gold', () => {
  const s0 = selectShopItem(createInitialGameState(), 'bread');
  assert.equal(s0.selectedItemId, 'bread');
  const s1 = tickShopSale(s0, () => 0.1); // forces selected item, qty = 1
  const bread = s1.items.find((it) => it.id === 'bread')!;
  assert.equal(bread.stock, 79);
  assert.equal(s1.gold, 12568 + 90);
});

test('executeTownAction farm harvests herbs, flour, and apples', () => {
  const s0 = createInitialGameState();
  const s1 = executeTownAction(s0, 'check_farm', () => 0.5);
  assert.equal(s1.selectedTownAction, 'check_farm');
  assert.equal(s1.materials.find((m) => m.id === 'herb')!.count, 13);
  assert.equal(s1.materials.find((m) => m.id === 'flour')!.count, 10);
  assert.equal(s1.items.find((i) => i.id === 'apple')!.stock, 125);
});

test('performAlchemy consumes materials and adds crafted result on success', () => {
  const s0 = createInitialGameState();
  const { nextState, succeeded, missingMaterials } = performAlchemy(s0, () => 0.2);
  assert.equal(missingMaterials, false);
  assert.equal(succeeded, true);
  assert.equal(nextState.materials.find((m) => m.id === 'herb')!.count, 8);
  assert.equal(nextState.materials.find((m) => m.id === 'crystal')!.count, 4);
  assert.equal(nextState.items.find((i) => i.id === 'herb_potion')!.stock, 33);
  assert.equal(nextState.totalSynthesized, 1);
});

test('cycleAlchemyRecipe rotates recipes and upgradeAlchemySkill raises success rate', () => {
  const s0 = createInitialGameState();
  const s1 = cycleAlchemyRecipe(s0);
  assert.equal(s1.selectedRecipeIndex, 1);
  const s2 = upgradeAlchemySkill(s0);
  assert.equal(s2.alchemySkillLevel, 2);
  assert.equal(s2.gold, 12568 - 500);
  assert.equal(getEffectiveSuccessRate(ALCHEMY_RECIPES[0], s2.alchemySkillLevel), 88);
});

test('restockShopItem deducts cost and advanceWeek rolls over months and years', () => {
  const s0 = createInitialGameState();
  const s1 = restockShopItem(s0, 'apple', 10);
  assert.equal(s1.gold, 12568 - 800);
  assert.equal(s1.items[0].stock, 130);
  const sYearEnd = { ...s0, year: 1, month: 12, week: 4 };
  const sNextYear = advanceWeek(sYearEnd);
  assert.equal(formatDateJa(sNextYear.year, sNextYear.month, sNextYear.week), '2年目 1月 1週');
});
