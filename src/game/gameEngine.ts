import {
  ANIMAL_DEFS,
  AnimalId,
  AutoProcessCount,
  ClearedGoalSummary,
  createInitialGameState,
  createInitialMarketStocks,
  DailyReport,
  ExpeditionMission,
  ExpeditionReturnReport,
  ExplorerId,
  GameState,
  INITIAL_ANIMAL_ACTIVE,
  INITIAL_ANIMALS,
  ItemMarginSummary,
  MAX_SHELF_SLOTS,
  MonthlyPolicyId,
  MonthlyReportData,
  ProcessBatchSize,
  RuveruTask,
  StockoutItemSummary,
  StockoutStats,
} from './gameData';
import {
  AREA_BOSS_MAP,
  AREA_MONSTERS,
  AreaDangerAssessment,
  AreaDangerTier,
  assessAreaDanger,
  getAdventurerExpItemDef,
  getAreaAllDropKeys,
  getBossUnlockedMarketItems,
  getItemRank,
  getRequiredBossForRank,
  getWeaponDef,
  isWeaponItem,
  RANK_LABELS,
  RANK_TECH_REQUIREMENTS,
  TRAINING_COURSES,
  TrainingCourseId,
  WeaponDef,
} from './adventureCatalog';
import {
  advanceMorningExpiration,
  getExpiringUrgentQty,
  getItemExpiryInfo,
  isItemDiscountedExpiring,
  ItemBatch,
  reconcileInventoryBatches,
} from './expiration';
import {
  buildMonthlyRecommendations,
  buildTopItemSummaries,
  evaluateGoalProgress,
  getExpeditionSpeedBonusDays,
  getGoalMarketItems,
  getMaintenanceDiscountRate,
  getMarketDailyStockCap,
  getProcessHpMultiplier,
  getProcessSuccessBonus,
  getProcessUnlockThreshold,
  getWealthyCustomerBonus,
  SHOP_GOALS,
} from './monthlyGoals';
import {
  ItemCategory,
  MarketFairType,
  SPEC_EXPLORATION_TABLES,
  SPEC_ITEM_MAP,
  SPEC_ITEMS,
  SPEC_MARKET_ITEMS,
  SpecItemDef,
} from './specCatalog';
import { normalizeSaleSfxPattern } from './sfx';

const PROCESSED_OUTPUT_IDS = new Set<number>(
  SPEC_ITEMS.map((it) => it.processingOutputId).filter((id): id is number => id !== null)
);

export function isProcessedProduct(itemId: number): boolean {
  return PROCESSED_OUTPUT_IDS.has(itemId) || isWeaponItem(itemId);
}

export function isProcessedOutputRevealed(
  state: Pick<GameState, 'synthesizedItemIds'>,
  outItemId: number
): boolean {
  return (state.synthesizedItemIds ?? []).includes(outItemId);
}

/**
 * Economy balance: raw unprocessed market goods have thin resale margins (~85-90% of sell price)
 * so processing them into higher-value goods is the core path to profit!
 */
export function getEffectiveMarketBuyPrice(itemId: number, rawBuyPrice: number): number {
  const def = SPEC_ITEM_MAP[itemId];
  if (itemId === NEWSPAPER_ITEM_ID || isWeaponItem(itemId) || isProcessedProduct(itemId)) {
    return def && def.price > 1 ? Math.min(rawBuyPrice, def.price - 1) : rawBuyPrice;
  }
  if (!def || def.price <= 1) return rawBuyPrice;
  if (def.price === 2) return Math.min(rawBuyPrice, 1);
  const minRawBuy = Math.min(def.price - 1, Math.ceil(def.price * 0.87));
  return Math.min(def.price - 1, Math.max(rawBuyPrice, minRawBuy));
}

export const MAX_AUTO_PROCESS_SLOTS = 5;
const AUTO_PROCESS_SLOT_COSTS = [2500, 6000, 14000, 30000] as const;

export function getExpandAutoProcessSlotsCost(currentSlots: number): number {
  const idx = Math.max(0, Math.min(AUTO_PROCESS_SLOT_COSTS.length - 1, (currentSlots || 1) - 1));
  return AUTO_PROCESS_SLOT_COSTS[idx];
}

export const SAVE_STORAGE_KEY = 'mugiiro_spec_v2';
export const OPEN_DAY_MINUTES = 480; // 08:00 (朝の開始)
export const SHOP_OPEN_MINUTES = 600; // 10:00 (開店)
export const MARKET_BANK_CLOSE_MINUTES = 1140; // 19:00 (市場・銀行閉店)
export const SHOP_CLOSE_MINUTES = 1080; // 18:00 (店舗閉店 → 夜時間へ)
export const CARPENTER_ANIMAL_CLOSE_MINUTES = 1140; // 19:00 (大工・動物屋閉店)
export const DAY_END_MINUTES = 1440; // 24:00 (就寝・決算 → 翌朝08:00)

export function isMarketOrBankOpen(timeMinutes: number): boolean {
  return timeMinutes < MARKET_BANK_CLOSE_MINUTES;
}

export function isCarpenterOrAnimalOpen(timeMinutes: number): boolean {
  return timeMinutes < CARPENTER_ANIMAL_CLOSE_MINUTES;
}

export type TimePhase = 'morning' | 'open' | 'night';

export function getTimePhase(timeMinutes: number): TimePhase {
  if (timeMinutes < SHOP_OPEN_MINUTES) return 'morning';
  if (timeMinutes < SHOP_CLOSE_MINUTES) return 'open';
  return 'night';
}

export function formatDateJa(year: number, month: number, day: number): string {
  return `${year}年目 ${month}月 ${day}日`;
}

export function formatTimeJa(timeMinutes: number): string {
  const clamped = Math.max(0, Math.floor(timeMinutes));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getUsedInventory(state: GameState): number {
  return Object.values(state.inventory).reduce((sum, n) => sum + Math.max(0, n || 0), 0);
}

export function getFreeInventory(state: GameState): number {
  return Math.max(0, state.maxInventory - getUsedInventory(state));
}

export function getUsedItemTypes(state: GameState): number {
  return Object.values(state.inventory).filter((n) => (n || 0) > 0).length;
}

export function canHoldItemType(state: GameState, itemId: number): boolean {
  if ((state.inventory[itemId] ?? 0) > 0) return true;
  const maxTypes = state.maxItemTypes ?? 6;
  return getUsedItemTypes(state) < maxTypes;
}

export function canFitProcessedOutput(
  state: Pick<GameState, 'inventory' | 'maxItemTypes'>,
  inputItemId: number,
  outputItemId: number,
  consumedInputQty: number
): boolean {
  if ((state.inventory[outputItemId] ?? 0) > 0) return true;
  const maxTypes = state.maxItemTypes ?? 6;
  let usedTypesAfterInput = 0;
  for (const [k, rawQty] of Object.entries(state.inventory)) {
    const id = Number(k);
    const qty = id === inputItemId ? Math.max(0, (rawQty || 0) - consumedInputQty) : (rawQty || 0);
    if (qty > 0) usedTypesAfterInput += 1;
  }
  return usedTypesAfterInput < maxTypes;
}

const SHELF_EXPANSION_COSTS = [2000, 3500, 5500, 8500, 12500, 18000, 25000] as const;

export function getExpandShelfCost(shelfCount: number): number {
  const idx = Math.max(0, Math.min(SHELF_EXPANSION_COSTS.length - 1, shelfCount - 3));
  return SHELF_EXPANSION_COSTS[idx];
}

export function getExpandInventoryCost(maxInventory: number): number {
  const steps = Math.max(0, Math.floor((maxInventory - 50) / 50));
  return Math.round((1000 * Math.pow(1.45, steps)) / 100) * 100;
}

export function getExpandItemTypesCost(maxItemTypes: number): number {
  const steps = Math.max(0, Math.floor((maxItemTypes - 6) / 2));
  return Math.round((800 * Math.pow(1.45, steps)) / 100) * 100;
}

export function getTotalAnimals(state: GameState): number {
  return Object.values(state.animals ?? INITIAL_ANIMALS).reduce((sum, n) => sum + n, 0);
}

export function isHerbMarketDay(day: number): boolean {
  return day === 8 || day === 18 || day === 28;
}

export function isFruitMarketDay(day: number): boolean {
  return day === 9 || day === 19 || day === 29;
}

export function isWeaponMarketDay(day: number): boolean {
  return day === 5 || day === 15 || day === 25;
}

export function isSpecialtyMarketDay(day: number): boolean {
  return day === 3 || day === 13 || day === 23;
}

export function isMarketFairOpen(market: MarketFairType, day: number): boolean {
  if (market === 'normal') return true;
  if (market === 'herb') return isHerbMarketDay(day);
  if (market === 'fruit') return isFruitMarketDay(day);
  if (market === 'weapon') return isWeaponMarketDay(day);
  if (market === 'specialty') return isSpecialtyMarketDay(day);
  return false;
}

export const NEWSPAPER_ITEM_ID = 2000;
export const NEWSPAPER_CONTRACT_DAYS = 30;
export const NEWSPAPER_DEFAULT_DAILY_QTY = 10;
export const NEWSPAPER_MIN_DAILY_QTY = 1;
export const NEWSPAPER_MAX_DAILY_QTY = 100;
export const NEWSPAPER_MARKET_ENTRY = {
  itemId: NEWSPAPER_ITEM_ID,
  name: 'イシュワルド新聞',
  buyPrice: 64,
  market: 'normal' as MarketFairType,
};

export function getNewspaperDailyQty(state: GameState): number {
  if (!state.newspaperSubscribed) return 0;
  const raw = state.newspaperDailyQty;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(NEWSPAPER_MIN_DAILY_QTY, Math.min(NEWSPAPER_MAX_DAILY_QTY, Math.round(raw)));
  }
  return NEWSPAPER_DEFAULT_DAILY_QTY;
}

export function getPreferredNewspaperQty(state: GameState): number {
  const rawDaily = state.newspaperDailyQty;
  if (typeof rawDaily === 'number' && Number.isFinite(rawDaily) && rawDaily > 0) {
    return Math.max(NEWSPAPER_MIN_DAILY_QTY, Math.min(NEWSPAPER_MAX_DAILY_QTY, Math.round(rawDaily)));
  }
  const rawLimit = state.autoRestockItemLimits?.[NEWSPAPER_ITEM_ID];
  if (typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0) {
    return Math.max(NEWSPAPER_MIN_DAILY_QTY, Math.min(NEWSPAPER_MAX_DAILY_QTY, Math.round(rawLimit)));
  }
  return NEWSPAPER_DEFAULT_DAILY_QTY;
}

export function getNewspaperDailyCost(state: GameState): number {
  return getNewspaperDailyQty(state) * getEffectiveMarketBuyPrice(NEWSPAPER_ITEM_ID, NEWSPAPER_MARKET_ENTRY.buyPrice);
}

export function canCancelNewspaper(state: GameState): boolean {
  if (!state.newspaperSubscribed) return false;
  return state.gold < getNewspaperDailyCost(state);
}

export function isNewspaperOfferUnlocked(state: GameState): boolean {
  const totalDays = (state.year - 1) * 360 + (state.month - 1) * 30 + state.day;
  return totalDays >= 15 || state.level >= 3 || state.fame >= 15;
}

export function getAvailableMarketItems(state: GameState) {
  const seen = new Set<number>();
  const fairItems: Array<{ market: MarketFairType; itemId: number; name: string; buyPrice: number }> = [];
  const normalItems: Array<{ market: MarketFairType; itemId: number; name: string; buyPrice: number }> = [];
  const push = (m: { market: MarketFairType; itemId: number; name: string; buyPrice: number }) => {
    if (!isMarketFairOpen(m.market, state.day)) return;
    if (seen.has(m.itemId)) return;
    seen.add(m.itemId);
    const entry = {
      ...m,
      buyPrice: getEffectiveMarketBuyPrice(m.itemId, m.buyPrice),
    };
    if (m.market === 'normal') normalItems.push(entry);
    else fairItems.push(entry);
  };
  for (const m of SPEC_MARKET_ITEMS) push(m);
  for (const gm of getGoalMarketItems(state.goalStage ?? 0)) push(gm);
  for (const bm of getBossUnlockedMarketItems(state.defeatedBossAreaIds ?? [])) push(bm);
  return [...fairItems, ...normalItems];
}

export function getDailyMaintenanceCost(state: GameState): number {
  const base = Math.ceil(getUsedInventory(state) * 0.45) + getTotalAnimals(state);
  const discount = getMaintenanceDiscountRate(state);
  return Math.max(0, Math.round(base * (1 - discount)));
}

/**
 * Spec 4.5: Store category attributes weighted by cumulative sales (every 100 sold, up to 999)
 */
export function computeStoreAttributes(state: GameState): {
  medicine: number;
  food: number;
  life: number;
  specialty: number;
} {
  let medicine = 0;
  let food = 0;
  let life = 0;
  let specialty = 0;

  for (let i = 0; i < state.shelfCount; i++) {
    const itemId = state.shelfSlots[i];
    if (!itemId) continue;
    const def = SPEC_ITEM_MAP[itemId];
    if (!def) continue;
    const sold = state.soldCounts[itemId] ?? 0;
    const weight = 1 + Math.min(10, Math.floor(sold / 100));
    medicine += def.attrs.medicine * weight;
    food += def.attrs.food * weight;
    life += def.attrs.life * weight;
    specialty += def.attrs.specialty * weight;
  }

  return {
    medicine: Math.min(99, medicine),
    food: Math.min(99, food),
    life: Math.min(99, life),
    specialty: Math.min(99, specialty),
  };
}

// Exact *kakoulv1 - *kakoulv8 tables from nscript_decoded.txt (L8729-8858)
const KAKOU_LV_TABLES: Record<number, Array<{ minTech: number; req: number; rate: number }>> = {
  1: [
    { minTech: 100, req: 1, rate: 100 },
    { minTech: 50, req: 1, rate: 96 },
    { minTech: 45, req: 2, rate: 92 },
    { minTech: 35, req: 2, rate: 90 },
    { minTech: 30, req: 3, rate: 88 },
    { minTech: 25, req: 3, rate: 85 },
    { minTech: 20, req: 4, rate: 82 },
    { minTech: 15, req: 4, rate: 78 },
    { minTech: 10, req: 5, rate: 75 },
    { minTech: 0, req: 5, rate: 70 },
  ],
  2: [
    { minTech: 130, req: 1, rate: 100 },
    { minTech: 100, req: 1, rate: 96 },
    { minTech: 80, req: 2, rate: 92 },
    { minTech: 60, req: 2, rate: 90 },
    { minTech: 40, req: 3, rate: 88 },
    { minTech: 35, req: 3, rate: 85 },
    { minTech: 30, req: 4, rate: 82 },
    { minTech: 25, req: 4, rate: 78 },
    { minTech: 20, req: 5, rate: 75 },
    { minTech: 0, req: 5, rate: 70 },
  ],
  3: [
    { minTech: 160, req: 1, rate: 100 },
    { minTech: 100, req: 1, rate: 96 },
    { minTech: 90, req: 2, rate: 92 },
    { minTech: 80, req: 2, rate: 90 },
    { minTech: 70, req: 3, rate: 88 },
    { minTech: 60, req: 3, rate: 85 },
    { minTech: 50, req: 4, rate: 82 },
    { minTech: 40, req: 4, rate: 78 },
    { minTech: 30, req: 5, rate: 75 },
    { minTech: 0, req: 5, rate: 70 },
  ],
  4: [
    { minTech: 200, req: 1, rate: 100 },
    { minTech: 165, req: 1, rate: 96 },
    { minTech: 150, req: 2, rate: 92 },
    { minTech: 135, req: 2, rate: 90 },
    { minTech: 120, req: 3, rate: 88 },
    { minTech: 105, req: 3, rate: 85 },
    { minTech: 80, req: 4, rate: 82 },
    { minTech: 65, req: 4, rate: 78 },
    { minTech: 50, req: 5, rate: 75 },
    { minTech: 0, req: 10, rate: 30 },
  ],
  5: [
    { minTech: 360, req: 1, rate: 100 },
    { minTech: 280, req: 2, rate: 96 },
    { minTech: 240, req: 3, rate: 92 },
    { minTech: 200, req: 4, rate: 90 },
    { minTech: 180, req: 5, rate: 88 },
    { minTech: 160, req: 6, rate: 85 },
    { minTech: 140, req: 7, rate: 82 },
    { minTech: 120, req: 8, rate: 78 },
    { minTech: 100, req: 9, rate: 75 },
    { minTech: 80, req: 10, rate: 70 },
    { minTech: 0, req: 999, rate: 5 },
  ],
  6: [
    { minTech: 440, req: 1, rate: 100 },
    { minTech: 320, req: 2, rate: 96 },
    { minTech: 280, req: 3, rate: 92 },
    { minTech: 240, req: 4, rate: 90 },
    { minTech: 200, req: 5, rate: 88 },
    { minTech: 180, req: 6, rate: 85 },
    { minTech: 160, req: 7, rate: 82 },
    { minTech: 140, req: 8, rate: 78 },
    { minTech: 120, req: 9, rate: 75 },
    { minTech: 100, req: 10, rate: 70 },
    { minTech: 0, req: 999, rate: 5 },
  ],
  7: [
    { minTech: 600, req: 1, rate: 100 },
    { minTech: 480, req: 2, rate: 96 },
    { minTech: 410, req: 3, rate: 92 },
    { minTech: 380, req: 4, rate: 90 },
    { minTech: 350, req: 5, rate: 88 },
    { minTech: 320, req: 6, rate: 85 },
    { minTech: 290, req: 7, rate: 82 },
    { minTech: 260, req: 8, rate: 78 },
    { minTech: 230, req: 9, rate: 75 },
    { minTech: 200, req: 10, rate: 70 },
    { minTech: 0, req: 999, rate: 5 },
  ],
  8: [
    { minTech: 900, req: 1, rate: 100 },
    { minTech: 700, req: 2, rate: 96 },
    { minTech: 600, req: 3, rate: 92 },
    { minTech: 550, req: 4, rate: 90 },
    { minTech: 500, req: 5, rate: 88 },
    { minTech: 450, req: 6, rate: 85 },
    { minTech: 400, req: 7, rate: 82 },
    { minTech: 350, req: 8, rate: 78 },
    { minTech: 300, req: 9, rate: 75 },
    { minTech: 250, req: 10, rate: 70 },
    { minTech: 0, req: 999, rate: 5 },
  ],
};

export interface ProcessingLockStatus {
  locked: boolean;
  rank: 1 | 2 | 3 | 4 | 5 | 6;
  rankLabel: string;
  requiredTech: number;
  requiredSold: number;
  currentSold: number;
  requiredBossAreaId: string | null;
  requiredBossAreaName: string | null;
  requiredBossName: string | null;
  reason: 'none' | 'boss' | 'tech' | 'sold' | 'impossible';
  message: string;
}

export function getProcessSpec(
  item: SpecItemDef,
  tech: number,
  state?: Pick<GameState, 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>
): { requiredInput: number; successRate: number; impossible: boolean } {
  if (item.processingDifficulty >= 9999 || item.processingOutputId === null) {
    return { requiredInput: 999, successRate: 0, impossible: true };
  }
  const lv = Math.max(1, Math.min(8, Math.round(item.processingDifficulty)));
  const table = KAKOU_LV_TABLES[lv] ?? KAKOU_LV_TABLES[1];
  const row = table.find((entry) => tech >= entry.minTech) ?? table[table.length - 1];
  const goalBonus = getProcessSuccessBonus(state);
  const policyBonus = state?.monthlyPolicy === 'alchemy' ? 10 : 0;
  const towerBonus = state?.defeatedBossAreaIds?.includes('tower') ? 15 : 0;
  const totalBonus = goalBonus + policyBonus + towerBonus;
  const fallbackRate = Math.min(99, row.rate + totalBonus);
  return {
    requiredInput: row.req,
    successRate: row.req >= 999 ? row.rate : fallbackRate,
    impossible: row.req >= 999,
  };
}

export function getProcessSuccessRate(
  item: SpecItemDef,
  tech: number,
  state?: Pick<GameState, 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>
): number {
  return getProcessSpec(item, tech, state).successRate;
}

export function getProcessingLockStatus(state: GameState, itemId: number): ProcessingLockStatus {
  const def = SPEC_ITEM_MAP[itemId];
  const outDef = def?.processingOutputId !== null && def?.processingOutputId !== undefined
    ? SPEC_ITEM_MAP[def.processingOutputId]
    : undefined;
  if (!def || !outDef) {
    return {
      locked: true,
      rank: 1,
      rankLabel: RANK_LABELS[1],
      requiredTech: 0,
      requiredSold: 0,
      currentSold: state.soldCounts[itemId] ?? 0,
      requiredBossAreaId: null,
      requiredBossAreaName: null,
      requiredBossName: null,
      reason: 'impossible',
      message: 'この商品は加工できません',
    };
  }
  const srcRank = getItemRank(def);
  const rank = getItemRank(outDef);
  const requiredTech = RANK_TECH_REQUIREMENTS[rank];
  const requiredSold = getProcessUnlockThreshold(state);
  const currentSold = state.soldCounts[itemId] ?? 0;
  const boss = srcRank <= 1 ? null : getRequiredBossForRank(rank);
  const bossDefeated = !boss || (state.defeatedBossAreaIds ?? []).includes(boss.areaId);

  // 1. Strict 6-rank boss lock: even with enough tech & sales, locked until boss is beaten!
  if (!bossDefeated && boss) {
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss.areaId,
      requiredBossAreaName: boss.areaName,
      requiredBossName: boss.bossName,
      reason: 'boss',
      message: `「${boss.areaName}」のボス撃破が必要（${RANK_LABELS[rank]}）`,
    };
  }

  // 2. Strict technology threshold by item rank + kakou table
  const spec = getProcessSpec(def, state.tech, state);
  if (state.tech < requiredTech || spec.impossible) {
    const need = Math.max(requiredTech, state.tech + 1);
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss?.areaId ?? null,
      requiredBossAreaName: boss?.areaName ?? null,
      requiredBossName: boss?.bossName ?? null,
      reason: 'tech',
      message: `技術力 ${requiredTech >= 1 ? requiredTech : need} 以上が必要（現在 ${state.tech}）`,
    };
  }

  // 3. Strict sales volume unlock threshold (always 200 sold, no relaxation)
  if (requiredSold > 0 && currentSold < requiredSold) {
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss?.areaId ?? null,
      requiredBossAreaName: boss?.areaName ?? null,
      requiredBossName: boss?.bossName ?? null,
      reason: 'sold',
      message: `解禁まであと ${requiredSold - currentSold}個 販売`,
    };
  }

  return {
    locked: false,
    rank,
    rankLabel: RANK_LABELS[rank],
    requiredTech,
    requiredSold,
    currentSold,
    requiredBossAreaId: boss?.areaId ?? null,
    requiredBossAreaName: boss?.areaName ?? null,
    requiredBossName: boss?.bossName ?? null,
    reason: 'none',
    message: '加工OK',
  };
}

export function isProcessingUnlocked(state: GameState, itemId: number): boolean {
  return !getProcessingLockStatus(state, itemId).locked;
}

export function getOwnedProcessableItems(state: GameState): SpecItemDef[] {
  const result: SpecItemDef[] = [];
  for (const [idStr, stock] of Object.entries(state.inventory)) {
    if (!stock || stock <= 0) continue;
    const def = SPEC_ITEM_MAP[Number(idStr)];
    if (def && def.processingOutputId !== null && SPEC_ITEM_MAP[def.processingOutputId]) {
      result.push(def);
    }
  }
  return result.sort((a, b) => a.id - b.id);
}

export function getBatchAttemptCount(stock: number, batchSize: ProcessBatchSize): number {
  if (stock <= 0) return 0;
  if (batchSize === 'max') return stock;
  return Math.min(stock, batchSize);
}

export function placeItemOnShelf(state: GameState, slotIndex: number, itemId: number): GameState {
  if (slotIndex < 0 || slotIndex >= state.shelfCount) return state;
  const def = SPEC_ITEM_MAP[itemId];
  if (!def) return state;

  const nextSlots = [...state.shelfSlots];
  // If item is already placed on another shelf, clear the old slot
  for (let i = 0; i < nextSlots.length; i++) {
    if (nextSlots[i] === itemId) {
      nextSlots[i] = null;
    }
  }
  nextSlots[slotIndex] = itemId;

  return {
    ...state,
    shelfSlots: nextSlots,
    selectedShelfIndex: slotIndex,
    townMessage: `棚${slotIndex + 1}に「${def.name}」を並べました（売れやすさ:${def.demand} / ${def.price}G）。`,
  };
}

export function removeItemFromShelf(state: GameState, slotIndex: number): GameState {
  if (slotIndex < 0 || slotIndex >= state.shelfCount) return state;
  const existingId = state.shelfSlots[slotIndex];
  if (!existingId) return state;
  const def = SPEC_ITEM_MAP[existingId];
  const nextSlots = [...state.shelfSlots];
  nextSlots[slotIndex] = null;
  return {
    ...state,
    shelfSlots: nextSlots,
    townMessage: `棚${slotIndex + 1}から「${def?.name ?? '商品'}」を外しました（在庫は倉庫に保管されています）。`,
  };
}

export function swapShelfSlots(state: GameState, fromIndex: number, toIndex: number): GameState {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.shelfCount ||
    toIndex >= state.shelfCount ||
    fromIndex === toIndex
  ) {
    return state;
  }
  const fromId = state.shelfSlots[fromIndex];
  const toId = state.shelfSlots[toIndex];
  if (fromId === null && toId === null) return state;
  const nextSlots = [...state.shelfSlots];
  nextSlots[fromIndex] = toId;
  nextSlots[toIndex] = fromId;
  const fromName = fromId !== null ? (getEffectiveItemDef(state, fromId)?.name ?? SPEC_ITEM_MAP[fromId]?.name ?? '商品') : null;
  const toName = toId !== null ? (getEffectiveItemDef(state, toId)?.name ?? SPEC_ITEM_MAP[toId]?.name ?? '商品') : null;
  const townMessage =
    fromName && toName
      ? `棚${fromIndex + 1}「${fromName}」と棚${toIndex + 1}「${toName}」を入れ替えました。`
      : fromName
        ? `「${fromName}」を棚${fromIndex + 1}から棚${toIndex + 1}へ移動しました。`
        : `「${toName}」を棚${toIndex + 1}から棚${fromIndex + 1}へ移動しました。`;
  return {
    ...state,
    shelfSlots: nextSlots,
    selectedShelfIndex: toIndex,
    townMessage,
  };
}

export type ShelfArrangeMode = 'soldout' | 'stock_desc' | 'price_desc' | 'demand_desc';

export function autoReplaceSoldOutShelves(
  state: GameState,
  mode: ShelfArrangeMode = 'soldout'
): GameState {
  const nextSlots = [...state.shelfSlots];

  if (mode === 'soldout') {
    const keptIds = new Set<number>();
    for (let i = 0; i < state.shelfCount; i++) {
      const id = nextSlots[i];
      if (id !== null && SPEC_ITEM_MAP[id] && (state.inventory[id] ?? 0) > 0) {
        keptIds.add(id);
      }
    }

    const candidates = Object.entries(state.inventory)
      .map(([idStr, count]) => ({ id: Number(idStr), count }))
      .filter(({ id, count }) => count > 0 && !!SPEC_ITEM_MAP[id] && !keptIds.has(id))
      .sort((a, b) => {
        const defA = getEffectiveItemDef(state, a.id) ?? SPEC_ITEM_MAP[a.id];
        const defB = getEffectiveItemDef(state, b.id) ?? SPEC_ITEM_MAP[b.id];
        const scoreDiff = defB.demand * defB.price - defA.demand * defA.price;
        return scoreDiff !== 0 ? scoreDiff : a.id - b.id;
      });

    let replaced = 0;
    for (let i = 0; i < state.shelfCount; i++) {
      const id = nextSlots[i];
      const needsFill = id === null || !SPEC_ITEM_MAP[id] || (state.inventory[id] ?? 0) <= 0;
      if (!needsFill) continue;
      const nextCandidate = candidates.shift();
      if (!nextCandidate) break;
      nextSlots[i] = nextCandidate.id;
      replaced++;
    }

    if (replaced === 0) {
      return {
        ...state,
        townMessage: '【売切入替】入れ替え対象の売切棚や予備在庫がありません。',
      };
    }

    return {
      ...state,
      shelfSlots: nextSlots,
      townMessage: `【売切入替】売切・空き棚${replaced}か所を在庫商品へ自動入替しました！`,
    };
  }

  // Full shelf auto-arrange by selected priority (stock_desc / price_desc / demand_desc)
  const sortedItems = Object.entries(state.inventory)
    .map(([idStr, count]) => ({ id: Number(idStr), count }))
    .filter(({ id, count }) => count > 0 && !!SPEC_ITEM_MAP[id])
    .sort((a, b) => {
      const defA = getEffectiveItemDef(state, a.id) ?? SPEC_ITEM_MAP[a.id];
      const defB = getEffectiveItemDef(state, b.id) ?? SPEC_ITEM_MAP[b.id];
      if (mode === 'stock_desc') {
        return b.count - a.count || defB.price - defA.price || a.id - b.id;
      }
      if (mode === 'price_desc') {
        return defB.price - defA.price || b.count - a.count || a.id - b.id;
      }
      return defB.demand - defA.demand || defB.price - defA.price || a.id - b.id;
    });

  if (sortedItems.length === 0) {
    return {
      ...state,
      townMessage: '棚に並べられる在庫商品がありません。',
    };
  }

  let placed = 0;
  for (let i = 0; i < state.shelfCount; i++) {
    const picked = sortedItems[i];
    nextSlots[i] = picked ? picked.id : null;
    if (picked) placed++;
  }

  const modeLabel =
    mode === 'stock_desc' ? '在庫多い順' : mode === 'price_desc' ? '価格高い順' : '売れ筋順';
  return {
    ...state,
    shelfSlots: nextSlots,
    townMessage: `【${modeLabel}】上位${placed}品を自動で棚に並べ替えました！`,
  };
}

export function clearAllShelves(state: GameState): GameState {
  const hasAny = state.shelfSlots.some((id) => id !== null);
  if (!hasAny) {
    return {
      ...state,
      townMessage: '棚にはすでに商品が並んでいません。',
    };
  }
  return {
    ...state,
    shelfSlots: Array(MAX_SHELF_SLOTS).fill(null),
    townMessage: '棚の商品をすべて下げました。',
  };
}

export function tidyShelves(state: GameState): GameState {
  const nextSlots: Array<number | null> = Array(MAX_SHELF_SLOTS).fill(null);
  const seen = new Set<number>();
  const placedIds: number[] = [];

  for (let i = 0; i < state.shelfCount; i++) {
    const id = state.shelfSlots[i];
    if (id !== null && SPEC_ITEM_MAP[id] && !seen.has(id)) {
      seen.add(id);
      placedIds.push(id);
    }
  }

  placedIds.sort((a, b) => {
    const qa = state.inventory[a] ?? 0;
    const qb = state.inventory[b] ?? 0;
    const inStockA = qa > 0 ? 1 : 0;
    const inStockB = qb > 0 ? 1 : 0;
    if (inStockA !== inStockB) return inStockB - inStockA;
    const pa = getEffectiveItemDef(state, a)?.price ?? SPEC_ITEM_MAP[a]?.price ?? 0;
    const pb = getEffectiveItemDef(state, b)?.price ?? SPEC_ITEM_MAP[b]?.price ?? 0;
    if (pa !== pb) return pb - pa;
    if (qa !== qb) return qb - qa;
    return a - b;
  });

  for (let i = 0; i < Math.min(state.shelfCount, placedIds.length); i++) {
    nextSlots[i] = placedIds[i];
  }

  return {
    ...state,
    shelfSlots: nextSlots,
    selectedShelfIndex:
      state.selectedShelfIndex < state.shelfCount && nextSlots[state.selectedShelfIndex] !== null
        ? state.selectedShelfIndex
        : 0,
    townMessage: '商品棚と倉庫を整理整頓しました！（在庫あり優先・隙間詰め・0在庫枠は保持）',
  };
}

export const AUTO_RESTOCK_UNLOCK_SOLD = 100;
export const INSTANT_RESTOCK_UNLOCK_SOLD = 500;
export const ENCYCLOPEDIA_BUY_UNLOCK_SOLD = 999;

export const AUTO_RESTOCK_LIMIT_STEPS = [0, 10, 20, 30, 40, 50, 80, 100, 150, 200, 300, 500] as const;

export function getMarketEntryForItem(
  state: GameState,
  itemId: number
): { market: MarketFairType; itemId: number; name: string; buyPrice: number } | null {
  if (itemId === NEWSPAPER_ITEM_ID) return null;
  return (
    SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
    getGoalMarketItems(state.goalStage ?? 0).find((m) => m.itemId === itemId) ??
    getBossUnlockedMarketItems(state.defeatedBossAreaIds ?? []).find((m) => m.itemId === itemId) ??
    null
  );
}

export function isAutoRestockUnlockedBySales(state: GameState, itemId: number): boolean {
  return (state.soldCounts[itemId] ?? 0) >= AUTO_RESTOCK_UNLOCK_SOLD;
}

export function isInstantRestockUnlockedBySales(state: GameState, itemId: number): boolean {
  return (state.soldCounts[itemId] ?? 0) >= INSTANT_RESTOCK_UNLOCK_SOLD;
}

/**
 * Automatically computes an item's average daily units sold:
 * 1) Prefers recorded per-item daily sales history (up to last 30 days on shelf/sold),
 *    including today's live sales once any sell today.
 * 2) Falls back to current month sales / monthlyDaysCount for older saves.
 * 3) Falls back to cumulative sold / elapsed days if no monthly breakdown exists.
 */
export function getItemDailyAverageSales(state: GameState, itemId: number): number | null {
  const todayQty = state.todayItemSales?.[itemId]?.qty ?? 0;
  const hist = state.itemDailySalesHistory?.[itemId];
  if (Array.isArray(hist) && hist.length > 0) {
    const samples = todayQty > 0 ? [...hist, todayQty].slice(-30) : hist.slice(-30);
    const sum = samples.reduce((acc, n) => acc + Math.max(0, n), 0);
    return samples.length > 0 ? sum / samples.length : null;
  }
  const monthlyQty = state.monthlyItemSales?.[itemId]?.qty ?? 0;
  const monthlyDays = state.monthlyDaysCount ?? 0;
  if (monthlyQty > 0 && monthlyDays > 0) {
    return monthlyQty / monthlyDays;
  }
  const totalSold = state.soldCounts[itemId] ?? 0;
  if (totalSold > 0) {
    const totalDaysElapsed = Math.max(
      1,
      (state.year - 1) * 360 + (state.month - 1) * 30 + state.day - 1 + (todayQty > 0 ? 1 : 0)
    );
    return totalSold / totalDaysElapsed;
  }
  if (todayQty > 0) return todayQty;
  return null;
}

export function formatDailyAvgSales(avg: number | null): string {
  if (avg === null || !Number.isFinite(avg)) return '—';
  const rounded = Math.round(avg * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function canItemAutoRestock(state: GameState, itemId: number): boolean {
  if (itemId === NEWSPAPER_ITEM_ID) return false;
  return Boolean(getMarketEntryForItem(state, itemId)) || isAutoRestockUnlockedBySales(state, itemId);
}

export function getEffectiveItemAutoRestockLimit(state: GameState, itemId: number): number {
  if (!canItemAutoRestock(state, itemId)) return 0;
  const isMarketItem = Boolean(getMarketEntryForItem(state, itemId));
  if (!isMarketItem) {
    if (state.autoRestockItems?.[itemId] !== true) return 0;
    return (
      state.autoRestockItemLimits?.[itemId] ??
      Math.min(20, state.autoRestockLimit > 0 ? state.autoRestockLimit : 20)
    );
  }
  return (state.autoRestockItems?.[itemId] ?? true) === false
    ? 0
    : (state.autoRestockItemLimits?.[itemId] ?? state.autoRestockLimit);
}

export function getDirectWholesaleUnitPrice(state: GameState, itemId: number): number {
  const catalogEntry =
    SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
    getGoalMarketItems(99).find((m) => m.itemId === itemId) ??
    getBossUnlockedMarketItems(Object.keys(AREA_BOSS_MAP)).find((m) => m.itemId === itemId) ??
    (itemId === NEWSPAPER_ITEM_ID ? NEWSPAPER_MARKET_ENTRY : undefined);
  if (catalogEntry) {
    return getEffectiveMarketBuyPrice(catalogEntry.itemId, catalogEntry.buyPrice);
  }
  const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
  if (!def) return 0;
  if (def.price <= 1) return 1;
  return Math.max(1, Math.min(def.price - 1, Math.round(def.price * 0.8)));
}

export function autoPlaceOnEmptyShelfSlots(
  shelfSlots: Array<number | null>,
  shelfCount: number,
  itemIds: number[]
): { nextSlots: Array<number | null>; placedSlots: Array<{ itemId: number; slotIndex: number }> } {
  const nextSlots = [...shelfSlots];
  const placedSlots: Array<{ itemId: number; slotIndex: number }> = [];
  for (const itemId of itemIds) {
    if (!itemId || !SPEC_ITEM_MAP[itemId]) continue;
    let alreadyOnShelf = false;
    for (let i = 0; i < shelfCount; i++) {
      if (nextSlots[i] === itemId) {
        alreadyOnShelf = true;
        break;
      }
    }
    if (alreadyOnShelf) continue;
    let emptyIdx = -1;
    for (let i = 0; i < shelfCount; i++) {
      if (nextSlots[i] === null) {
        emptyIdx = i;
        break;
      }
    }
    if (emptyIdx === -1) break;
    nextSlots[emptyIdx] = itemId;
    placedSlots.push({ itemId, slotIndex: emptyIdx });
  }
  return { nextSlots, placedSlots };
}

export function getEstimatedItemUnitCost(
  state: Pick<GameState, 'tech' | 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>,
  itemId: number
): { unitCost: number; source: 'market' | 'material' | 'drop' } {
  const catalogEntry =
    SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
    getGoalMarketItems(99).find((m) => m.itemId === itemId) ??
    getBossUnlockedMarketItems(Object.keys(AREA_BOSS_MAP)).find((m) => m.itemId === itemId) ??
    (itemId === NEWSPAPER_ITEM_ID ? NEWSPAPER_MARKET_ENTRY : undefined);
  if (catalogEntry) {
    return {
      unitCost: getEffectiveMarketBuyPrice(catalogEntry.itemId, catalogEntry.buyPrice),
      source: 'market',
    };
  }
  // Trace up to 3 processing steps backwards to find raw material cost
  let curId = itemId;
  let multiplier = 1;
  const visited = new Set<number>([curId]);
  for (let depth = 0; depth < 3; depth++) {
    const parent = SPEC_ITEMS.find((it) => it.processingOutputId === curId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    const spec = getProcessSpec(parent, state.tech, state);
    const req = Math.max(1, spec.impossible ? 1 : spec.requiredInput);
    multiplier *= req;
    const parentMarket =
      SPEC_MARKET_ITEMS.find((m) => m.itemId === parent.id) ??
      getGoalMarketItems(99).find((m) => m.itemId === parent.id) ??
      getBossUnlockedMarketItems(Object.keys(AREA_BOSS_MAP)).find((m) => m.itemId === parent.id);
    if (parentMarket) {
      return {
        unitCost: getEffectiveMarketBuyPrice(parentMarket.itemId, parentMarket.buyPrice) * multiplier,
        source: 'material',
      };
    }
    curId = parent.id;
  }
  return { unitCost: 0, source: 'drop' };
}

export function toggleItemAutoRestock(
  state: GameState,
  itemId: number,
  mode: 'cycle' | 'inc' | 'dec' = 'cycle'
): GameState {
  if (itemId === NEWSPAPER_ITEM_ID) return state;
  const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
  if (!canItemAutoRestock(state, itemId)) {
    const sold = state.soldCounts[itemId] ?? 0;
    return {
      ...state,
      townMessage: `「${def?.name ?? '商品'}」は累計${AUTO_RESTOCK_UNLOCK_SOLD}個販売すると自動仕入れを設定できます（現在 ${sold}/${AUTO_RESTOCK_UNLOCK_SOLD}個）。`,
    };
  }
  const currentLimit = getEffectiveItemAutoRestockLimit(state, itemId);
  let nextLimit = 0;
  if (mode === 'inc') {
    const higher = AUTO_RESTOCK_LIMIT_STEPS.find((v) => v > currentLimit);
    nextLimit = higher ?? AUTO_RESTOCK_LIMIT_STEPS[AUTO_RESTOCK_LIMIT_STEPS.length - 1];
  } else if (mode === 'dec') {
    let lower = 0;
    for (const v of AUTO_RESTOCK_LIMIT_STEPS) {
      if (v < currentLimit) lower = v;
    }
    nextLimit = lower;
  } else {
    const higher = AUTO_RESTOCK_LIMIT_STEPS.find((v) => v > currentLimit);
    nextLimit = higher ?? AUTO_RESTOCK_LIMIT_STEPS[0];
  }

  return {
    ...state,
    autoRestockItems: {
      ...(state.autoRestockItems ?? {}),
      [itemId]: nextLimit > 0,
    },
    autoRestockItemLimits: {
      ...(state.autoRestockItemLimits ?? {}),
      [itemId]: nextLimit,
    },
    townMessage:
      nextLimit <= 0
        ? `「${def?.name ?? '商品'}」の自動発注を OFF にしました。`
        : `「${def?.name ?? '商品'}」の自動発注を ${nextLimit}個 に設定しました。`,
  };
}

export const LOVE_PIECE_ITEM_ID = 2080;

export function getEffectiveItemDef(state: GameState, itemId: number): SpecItemDef | null {
  const base = SPEC_ITEM_MAP[itemId];
  if (!base) return null;
  if (itemId === LOVE_PIECE_ITEM_ID && state.lovePieceStats) {
    return {
      ...base,
      category: state.lovePieceStats.category,
      price: state.lovePieceStats.price,
      demand: state.lovePieceStats.demand,
      attrs: { ...state.lovePieceStats.attrs },
      description: `「${state.lovePieceStats.inheritedFromName}」100個から能力を継承した特別なラヴピース！`,
    };
  }
  return base;
}

function addDiscoveredItem(ids: number[] | undefined, itemId: number): number[] {
  const list = ids ?? [];
  return list.includes(itemId) ? list : [...list, itemId];
}

export function checkAreaUnlocks(state: GameState): { nextState: GameState; newlyUnlockedNames: string[] } {
  const current = new Set(state.unlockedAreaIds ?? ['cape']);
  current.add('cape');
  const newlyUnlockedNames: string[] = [];

  const tryUnlock = (id: string, name: string, cond: boolean) => {
    if (!current.has(id) && cond) {
      current.add(id);
      newlyUnlockedNames.push(name);
    }
  };

  const dropCount = (state.discoveredDropKeys ?? []).length;
  tryUnlock('plains', 'ファシミア平原', dropCount >= 1 || state.fame >= 10 || state.day >= 5);
  tryUnlock('forest', 'メロウの森', state.firuLv >= 5 || state.fame >= 20 || state.investment >= 5000);
  tryUnlock('mountain', 'アルハン山地', state.firuLv >= 15 || state.fame >= 40 || state.investment >= 20000);
  tryUnlock('cave', 'イシュワルドの洞窟', state.firuLv >= 30 || state.fame >= 60 || state.investment >= 100000);
  tryUnlock('tower', '水色の塔', state.investment >= 500000 || state.debtPaidOff || state.firuLv >= 60);

  if (newlyUnlockedNames.length === 0) {
    return { nextState: state, newlyUnlockedNames };
  }
  return {
    newlyUnlockedNames,
    nextState: {
      ...state,
      unlockedAreaIds: Array.from(current),
    },
  };
}
export function inheritToLovePiece(state: GameState, sourceItemId: number): GameState {
  if (sourceItemId === LOVE_PIECE_ITEM_ID) return state;
  const def = SPEC_ITEM_MAP[sourceItemId];
  const stock = state.inventory[sourceItemId] ?? 0;
  if (!def || stock < 100) {
    return {
      ...state,
      townMessage: `ラヴピース継承には「${def?.name ?? '商品'}」が100個必要です（現在 ${stock}個）。`,
    };
  }
  const boostedPrice = Math.max(100, Math.round(def.price * 1.5));
  const nextInv = {
    ...state.inventory,
    [sourceItemId]: stock - 100,
    [LOVE_PIECE_ITEM_ID]: (state.inventory[LOVE_PIECE_ITEM_ID] ?? 0) + 1,
  };
  return {
    ...state,
    inventory: nextInv,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInv),
    discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, LOVE_PIECE_ITEM_ID),
    lovePieceStats: {
      inheritedFromName: def.name,
      category: def.category,
      price: boostedPrice,
      demand: Math.min(95, def.demand + 10),
      attrs: { ...def.attrs },
    },
    townMessage: `★「${def.name}」×100を継承し、特殊商品「ラヴピース」（${boostedPrice}G・需${Math.min(95, def.demand + 10)}）を精製！`,
  };
}

export function toggleAnimalActive(state: GameState, animalId: AnimalId): GameState {
  const current = state.animalActive?.[animalId] ?? true;
  const def = ANIMAL_DEFS.find((a) => a.id === animalId);
  return {
    ...state,
    animalActive: {
      ...INITIAL_ANIMAL_ACTIVE,
      ...(state.animalActive ?? {}),
      [animalId]: !current,
    },
    townMessage: `${def?.name ?? '動物'}の活動を ${!current ? 'ON（稼働）' : 'OFF（休止）'} にしました。`,
  };
}

export function setRuveruTask(state: GameState, task: RuveruTask): GameState {
  const labels: Record<RuveruTask, string> = {
    none: 'お休み',
    clean: '店の掃除（毎晩汚れ-5）',
    attract: '客寄せ（毎晩人気+4）',
    rest: 'ねぎらい（毎晩名声+1）',
    develop: '経営研究（毎晩EXP+10＆人気+2）',
  };
  return {
    ...state,
    ruveruTask: task,
    townMessage: `執事ルヴェルのお手伝いを「${labels[task]}」に設定しました。`,
  };
}

export interface CartLine {
  itemId: number;
  itemName: string;
  qty: number;
  subtotal: number;
}

export interface PendingOffer {
  id: number;
  customerType: '旅人' | '一般客' | 'おばさん' | '観光客';
  isWealthy: boolean;
  cart: CartLine[];
  totalQty: number;
  offerTotal: number;
  stage: number; // 0..4 (max 4 counter-offers)
}

export function getNegotiationHpCost(qty: number, totalPrice: number): number {
  const raw = qty * Math.max(1, Math.floor(totalPrice / 300));
  return Math.max(5, Math.min(100, raw));
}

export function attemptOfferNegotiation(
  state: GameState,
  offer: PendingOffer,
  rng: () => number = Math.random
): { nextState: GameState; nextOffer: PendingOffer | null; succeeded: boolean; reason: string } {
  if (offer.stage >= 4) {
    return {
      nextState: state,
      nextOffer: offer,
      succeeded: false,
      reason: 'これ以上の値段交渉はできません（最大4回）。',
    };
  }
  const hpCost = getNegotiationHpCost(offer.totalQty, offer.offerTotal);
  if (state.hp < hpCost) {
    return {
      nextState: {
        ...state,
        townMessage: `HPが足りず交渉できません（必要HP:${hpCost}）。そのまま売りましょう。`,
      },
      nextOffer: offer,
      succeeded: false,
      reason: 'HP不足',
    };
  }

  // Spec 5: Failure thresholds 25 -> 30 -> 35 -> 40; bonuses: fever +10, investment tiers +5 each
  const thresholds = [25, 30, 35, 40];
  const failThreshold = thresholds[offer.stage] ?? 40;
  let bonus = state.feverDays > 0 ? 10 : 0;
  const invTiers = [
    [20000, 100000, 500000],
    [100000, 500000, 1000000],
    [500000, 1000000, 2000000],
    [1000000, 2000000, 3000000],
  ][offer.stage] ?? [];
  for (const t of invTiers) {
    if (state.investment >= t) bonus += 5;
  }

  const roll = 1 + Math.floor(rng() * 100) + bonus;
  const nextHp = Math.max(0, state.hp - hpCost);

  if (roll <= failThreshold) {
    return {
      succeeded: false,
      nextOffer: null,
      reason: '交渉決裂',
      nextState: {
        ...state,
        hp: nextHp,
        townMessage: `交渉失敗…「高すぎるよ！」とお客さんが帰ってしまった（HP-${hpCost}）。`,
      },
    };
  }

  const mult = offer.stage === 0 ? 1.1 : 1.2;
  const minAdd = offer.stage === 0 ? 3 : offer.stage === 1 ? 4 : 5;
  const raised = Math.max(offer.offerTotal + minAdd, Math.round(offer.offerTotal * mult));
  const nextOffer: PendingOffer = {
    ...offer,
    offerTotal: raised,
    stage: offer.stage + 1,
  };
  return {
    succeeded: true,
    nextOffer,
    reason: '値上げ成功',
    nextState: {
      ...state,
      hp: nextHp,
      townMessage: `交渉成功！提示額が ${raised.toLocaleString()} G にアップ！（HP-${hpCost} / ${nextOffer.stage}/4回目）`,
    },
  };
}

export function finalizeOfferSale(state: GameState, offer: PendingOffer): GameState {
  const nextInventory = { ...state.inventory };
  const nextSoldCounts = { ...state.soldCounts };
  const nextTodayItemSales = { ...(state.todayItemSales ?? {}) };
  const nextMonthlyItemSales = { ...(state.monthlyItemSales ?? {}) };
  let totalActualQty = 0;

  for (const line of offer.cart) {
    const stock = nextInventory[line.itemId] ?? 0;
    const actualQty = Math.min(stock, line.qty);
    if (actualQty <= 0) continue;
    nextInventory[line.itemId] = Math.max(0, stock - actualQty);
    nextSoldCounts[line.itemId] = (nextSoldCounts[line.itemId] ?? 0) + actualQty;
    const lineGold = line.qty > 0 ? Math.round((line.subtotal * actualQty) / line.qty) : line.subtotal;
    const prevToday = nextTodayItemSales[line.itemId] ?? { qty: 0, gold: 0 };
    nextTodayItemSales[line.itemId] = {
      qty: prevToday.qty + actualQty,
      gold: prevToday.gold + lineGold,
    };
    const prevMonth = nextMonthlyItemSales[line.itemId] ?? { qty: 0, gold: 0 };
    nextMonthlyItemSales[line.itemId] = {
      qty: prevMonth.qty + actualQty,
      gold: prevMonth.gold + lineGold,
    };
    totalActualQty += actualQty;
  }
  if (totalActualQty <= 0) return state;

  const nextPopularity =
    (state.todayBuyers + 1) % 3 === 0 ? Math.min(100, state.popularity + 1) : state.popularity;
  let nextFeverDays = state.feverDays;
  let feverNote = '';
  if (nextPopularity >= 100 && nextFeverDays === 0) {
    nextFeverDays = 5;
    feverNote = ' ★人気100到達！5日間のフィーバー突入！';
  }
  const nextHinpu =
    (state.todayBuyers + 1) % 3 === 0
      ? Math.max(0, Math.min(100, state.hinpu + (offer.isWealthy ? 1 : -1)))
      : state.hinpu;
  const summaryLabel =
    offer.cart.length === 1
      ? `${offer.cart[0].itemName}×${offer.cart[0].qty}`
      : `${offer.cart[0].itemName}ほか計${offer.cart.length}品(${totalActualQty}個)`;

  let nextGold = state.gold + offer.offerTotal;
  const nextMarketStocks = { ...state.marketStocks };
  let instantRestockCost = 0;
  let instantRestockParts: string[] = [];
  const tempStateForRestock: GameState = {
    ...state,
    soldCounts: nextSoldCounts,
  };
  const maxInv = state.maxInventory;

  for (const line of offer.cart) {
    const itemId = line.itemId;
    if (itemId === NEWSPAPER_ITEM_ID) continue;
    const afterStock = nextInventory[itemId] ?? 0;
    if (afterStock > 0) continue; // Only trigger when sold out!
    if ((nextSoldCounts[itemId] ?? 0) < INSTANT_RESTOCK_UNLOCK_SOLD) continue;
    if (!canItemAutoRestock(tempStateForRestock, itemId)) continue;
    const targetLimit = getEffectiveItemAutoRestockLimit(tempStateForRestock, itemId);
    if (targetLimit <= 0) continue;

    let needed = Math.max(0, targetLimit - afterStock);
    if (needed <= 0) continue;
    let boughtForItem = 0;
    let costForItem = 0;

    // 1. Prefer open market stock first (exact remaining qty, never exceeding targetLimit)
    const rawMarketDef = getMarketEntryForItem(tempStateForRestock, itemId);
    if (
      needed > 0 &&
      rawMarketDef &&
      isMarketFairOpen(rawMarketDef.market, state.day) &&
      (nextMarketStocks[itemId] ?? 0) > 0
    ) {
      const used = Object.values(nextInventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
      const freeSpace = Math.max(0, maxInv - used);
      const buyPrice = getEffectiveMarketBuyPrice(rawMarketDef.itemId, rawMarketDef.buyPrice);
      if (buyPrice > 0 && freeSpace > 0) {
        const supplyCap = nextMarketStocks[itemId] ?? 0;
        const affordable = Math.floor(Math.max(0, nextGold) / buyPrice);
        const qty = Math.min(needed, freeSpace, supplyCap, affordable);
        if (qty > 0) {
          const spent = qty * buyPrice;
          nextGold -= spent;
          nextInventory[itemId] = (nextInventory[itemId] ?? 0) + qty;
          nextMarketStocks[itemId] = supplyCap - qty;
          boughtForItem += qty;
          costForItem += spent;
          needed -= qty;
        }
      }
    }

    // 2. Cover remaining via direct wholesale route
    if (needed > 0) {
      const used = Object.values(nextInventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
      const freeSpace = Math.max(0, maxInv - used);
      const buyPrice = getDirectWholesaleUnitPrice(tempStateForRestock, itemId);
      if (buyPrice > 0 && freeSpace > 0) {
        const affordable = Math.floor(Math.max(0, nextGold) / buyPrice);
        const qty = Math.min(needed, freeSpace, affordable);
        if (qty > 0) {
          const spent = qty * buyPrice;
          nextGold -= spent;
          nextInventory[itemId] = (nextInventory[itemId] ?? 0) + qty;
          boughtForItem += qty;
          costForItem += spent;
          needed -= qty;
        }
      }
    }

    if (boughtForItem > 0) {
      instantRestockCost += costForItem;
      const itemName = SPEC_ITEM_MAP[itemId]?.name ?? `商品#${itemId}`;
      instantRestockParts.push(`${itemName}+${boughtForItem}(-${costForItem.toLocaleString()}G)`);
    }
  }

  const instantNote =
    instantRestockParts.length > 0 ? `【即日補充】${instantRestockParts.join('・')}` : '';

  return {
    ...state,
    gold: nextGold,
    popularity: nextPopularity,
    feverDays: nextFeverDays,
    hinpu: nextHinpu,
    todaySales: state.todaySales + offer.offerTotal,
    todaySoldQty: state.todaySoldQty + totalActualQty,
    todayBuyers: state.todayBuyers + 1,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + instantRestockCost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + instantRestockCost,
    totalSoldCount: state.totalSoldCount + totalActualQty,
    totalEarnedGold: state.totalEarnedGold + offer.offerTotal,
    inventory: nextInventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
    marketStocks: nextMarketStocks,
    soldCounts: nextSoldCounts,
    todayItemSales: nextTodayItemSales,
    monthlyItemSales: nextMonthlyItemSales,
    townMessage: `${offer.isWealthy ? '富裕' : ''}${offer.customerType}が「${summaryLabel}」を ${offer.offerTotal.toLocaleString()} G で購入！${feverNote}${instantNote}`,
  };
}

export interface ItemUseEffect {
  description: string;
  apply: (state: GameState) => Partial<GameState> & { townMessage: string };
}

export function getItemUseEffect(def: SpecItemDef | undefined): ItemUseEffect | null {
  if (!def) return null;

  if (def.id === 361) {
    return {
      description: '名声が +5 上昇する',
      apply: (state) => ({
        fame: state.fame + 5,
        townMessage: `「${def.name}」を使用！名声が +5 アップした！`,
      }),
    };
  }
  if (def.id === 362) {
    return {
      description: '技術力が +5 上昇する',
      apply: (state) => ({
        tech: state.tech + 5,
        townMessage: `「${def.name}」を使用！技術力が +5 アップした！`,
      }),
    };
  }
  if (def.id === 360) {
    return {
      description: '体力を 50 回復する',
      apply: (state) => {
        const nextHp = Math.min(state.maxHp, state.hp + 50);
        return {
          hp: nextHp,
          townMessage: `「${def.name}」を使用！体力が ${nextHp - state.hp} 回復した（${nextHp}/${state.maxHp}）。`,
        };
      },
    };
  }

  if (def.name === '焼き飯') {
    return {
      description: '体力を 30 回復し、経験値を 5 獲得する',
      apply: (state) => {
        const nextHp = Math.min(state.maxHp, state.hp + 30);
        return {
          hp: nextHp,
          exp: state.exp + 5,
          townMessage: `「${def.name}」を食べた！体力が ${nextHp - state.hp} 回復し、EXPを 5 獲得！（${nextHp}/${state.maxHp}）`,
        };
      },
    };
  }

  if (def.category === '食品') {
    const heal = def.tier === '上級' ? 45 : def.tier === '中級' ? 30 : 18;
    return {
      description: `体力を ${heal} 回復する`,
      apply: (state) => {
        const nextHp = Math.min(state.maxHp, state.hp + heal);
        return {
          hp: nextHp,
          townMessage: `「${def.name}」を食べた！体力が ${nextHp - state.hp} 回復した（${nextHp}/${state.maxHp}）。`,
        };
      },
    };
  }

  if (def.category === '薬品') {
    if (def.name.includes('命') || def.name.includes('エリクサー')) {
      return {
        description: '体力を 60 回復し、最大HPが +2 上昇する',
        apply: (state) => {
          const nextMaxHp = state.maxHp + 2;
          const nextHp = Math.min(nextMaxHp, state.hp + 60);
          return {
            maxHp: nextMaxHp,
            hp: nextHp,
            townMessage: `「${def.name}」を使用！最大HPが +2 増え、体力が ${nextHp - state.hp} 回復した（${nextHp}/${nextMaxHp}）。`,
          };
        },
      };
    }
    const heal = def.tier === '上級' ? 50 : def.tier === '中級' ? 30 : 15;
    return {
      description: `体力を ${heal} 回復する`,
      apply: (state) => {
        const nextHp = Math.min(state.maxHp, state.hp + heal);
        return {
          hp: nextHp,
          townMessage: `「${def.name}」を使用！体力が ${nextHp - state.hp} 回復した（${nextHp}/${state.maxHp}）。`,
        };
      },
    };
  }

  if (def.category === '生活用品') {
    if (def.name.includes('掃除') || def.name.includes('ほうき') || def.name.includes('モップ') || def.name.includes('雑巾')) {
      return {
        description: '店内の汚れをすべてきれいにする',
        apply: () => ({
          dirt: 0,
          townMessage: `「${def.name}」を使用！店内がピカピカになった！`,
        }),
      };
    }
    if (def.name.includes('香') || def.name.includes('アロマ') || def.name.includes('石鹸')) {
      return {
        description: '名声が +2 上昇し、店内の汚れを少し落とす',
        apply: (state) => ({
          fame: state.fame + 2,
          dirt: Math.max(0, state.dirt - 30),
          townMessage: `「${def.name}」を使用！良い香りで名声 +2 ＆ 店内が少しきれいになった！`,
        }),
      };
    }
    if (def.usable) {
      return {
        description: '経験値を 10 獲得する',
        apply: (state) => ({
          exp: state.exp + 10,
          townMessage: `「${def.name}」を使用！経験値を 10 獲得した！`,
        }),
      };
    }
  }

  if (def.category === '名産品' && def.usable) {
    return {
      description: '名声が +3 上昇し、経験値を 8 獲得する',
      apply: (state) => ({
        fame: state.fame + 3,
        exp: state.exp + 8,
        townMessage: `「${def.name}」を使用！名声 +3 ＆ 経験値 +8 を獲得した！`,
      }),
    };
  }

  if (def.usable) {
    return {
      description: '体力を 15 回復する',
      apply: (state) => {
        const nextHp = Math.min(state.maxHp, state.hp + 15);
        return {
          hp: nextHp,
          townMessage: `「${def.name}」を使用！体力が ${nextHp - state.hp} 回復した（${nextHp}/${state.maxHp}）。`,
        };
      },
    };
  }

  return null;
}

export function useInventoryItem(state: GameState, itemId: number): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  const stock = state.inventory[itemId] ?? 0;
  const effect = getItemUseEffect(def);
  if (!def || !effect || stock <= 0) return state;

  const nextInventory = { ...state.inventory, [itemId]: stock - 1 };
  return {
    ...state,
    inventory: nextInventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
    ...effect.apply(state),
  };
}

export function discardInventoryItem(
  state: GameState,
  itemId: number,
  qty: number | 'all'
): GameState {
  const stock = state.inventory[itemId] ?? 0;
  if (stock <= 0) return state;
  const def = SPEC_ITEM_MAP[itemId];
  const removeQty = qty === 'all' ? stock : Math.min(stock, Math.max(1, Math.floor(qty)));
  const remaining = stock - removeQty;
  const nextInventory = { ...state.inventory };
  nextInventory[itemId] = remaining;
  return {
    ...state,
    inventory: nextInventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
    townMessage: `「${def?.name ?? '商品'}」を ${removeQty}個 捨てました（残り ${remaining}個・枠は残っています）。`,
  };
}

export function removeEmptyInventorySlot(state: GameState, itemId: number): GameState {
  if ((state.inventory[itemId] ?? 0) > 0) return state;
  const hasInvKey = Object.prototype.hasOwnProperty.call(state.inventory, itemId);
  const onShelf = state.shelfSlots.includes(itemId);
  if (!hasInvKey && !onShelf) return state;
  const def = SPEC_ITEM_MAP[itemId];
  const nextInventory = { ...state.inventory };
  delete nextInventory[itemId];
  const nextShelfSlots = state.shelfSlots.map((id) => (id === itemId ? null : id));
  const nextAutoRestockItems = { ...(state.autoRestockItems ?? {}) };
  delete nextAutoRestockItems[itemId];
  const nextAutoRestockItemLimits = { ...(state.autoRestockItemLimits ?? {}) };
  delete nextAutoRestockItemLimits[itemId];
  return {
    ...state,
    inventory: nextInventory,
    shelfSlots: nextShelfSlots,
    autoRestockItems: nextAutoRestockItems,
    autoRestockItemLimits: nextAutoRestockItemLimits,
    townMessage: onShelf
      ? `棚と倉庫から「${def?.name ?? '商品'}」の枠を削除しました。`
      : `倉庫から「${def?.name ?? '商品'}」の空き枠を片付けました。`,
  };
}

export function buyLotteryTicket(state: GameState): GameState {
  if (state.day !== 29) {
    return { ...state, townMessage: '宝くじは毎月29日のみ購入できます。' };
  }
  if (state.hasLotteryTicket) {
    return { ...state, townMessage: '今月の宝くじはすでに購入済みです（30日に抽選！）。' };
  }
  if (state.gold < 500) {
    return { ...state, townMessage: '宝くじの購入には 500 G 必要です。' };
  }
  return {
    ...state,
    gold: state.gold - 500,
    hasLotteryTicket: true,
    townMessage: '宝くじを 500 G で購入しました！明日30日の当選発表をお楽しみに！',
  };
}

export function subscribeNewspaper(state: GameState, dailyQty: number): GameState {
  const clampedQty = Math.max(
    NEWSPAPER_MIN_DAILY_QTY,
    Math.min(NEWSPAPER_MAX_DAILY_QTY, Math.round(dailyQty || NEWSPAPER_DEFAULT_DAILY_QTY))
  );
  const dailyCost =
    clampedQty * getEffectiveMarketBuyPrice(NEWSPAPER_ITEM_ID, NEWSPAPER_MARKET_ENTRY.buyPrice);
  const nextMarketStocks = { ...state.marketStocks };
  delete nextMarketStocks[NEWSPAPER_ITEM_ID];
  return {
    ...state,
    newspaperSubscribed: true,
    newspaperDailyQty: clampedQty,
    newspaperContractDaysLeft: NEWSPAPER_CONTRACT_DAYS,
    marketStocks: nextMarketStocks,
    townMessage: `イシュワルド新聞の1ヵ月契約（${NEWSPAPER_CONTRACT_DAYS}日間・毎朝${clampedQty}部／1日${dailyCost.toLocaleString()}G）を結びました！（市場販売なし・数量変更不可）`,
  };
}

export function cancelNewspaper(state: GameState): GameState {
  if (!state.newspaperSubscribed) return state;
  const dailyCost = getNewspaperDailyCost(state);
  if (!canCancelNewspaper(state)) {
    return {
      ...state,
      townMessage: `1ヵ月契約中は原則解約できません（資金が1日分 ${dailyCost.toLocaleString()}G 未満のときのみ解約可）。`,
    };
  }
  return {
    ...state,
    newspaperSubscribed: false,
    newspaperContractDaysLeft: 0,
    townMessage: '資金不足のため、イシュワルド新聞の1ヵ月契約を解約しました。',
  };
}

export function rollNightOrDayRandomEvent(
  state: GameState,
  phase: TimePhase,
  rng: () => number = Math.random
): GameState | null {
  const triggered = state.triggeredEventIds ?? [];

  // Spec event_calendar.csv: One-time character birthday & story events during open hours (10:30 - 17:50)
  if (phase === 'open' && state.timeMinutes >= 630 && state.timeMinutes <= 1070) {
    if (!triggered.includes('sio_birthday')) {
      return {
        ...state,
        triggeredEventIds: [...triggered, 'sio_birthday'],
        popularity: Math.min(100, state.popularity + 4),
        townMessage: '【キャライベント】シオの誕生日をお祝いした！シオとの絆が深まり人気+4！',
      };
    }
    if (state.day >= 5 && !triggered.includes('sofia_birthday')) {
      return {
        ...state,
        triggeredEventIds: [...triggered, 'sofia_birthday'],
        gold: state.gold + 300,
        fame: state.fame + 2,
        townMessage: '【キャライベント】ソフィアが来店！お礼に300Gと名声+2をもらった！',
      };
    }
    if (state.day >= 7 && !triggered.includes('hel_event')) {
      return {
        ...state,
        triggeredEventIds: [...triggered, 'hel_event'],
        tech: state.tech + 2,
        townMessage: '【キャライベント】ヘルが工房を視察に訪れた！助言で技術力+2！',
      };
    }
    if (state.firuLv > state.sioLv && !triggered.includes('sio_rival')) {
      return {
        ...state,
        triggeredEventIds: [...triggered, 'sio_rival'],
        sioLv: Math.min(100, state.sioLv + 2),
        townMessage: '【キャライベント】フィルの成長に刺激を受けたシオが奮起！シオLv+2！',
      };
    }
  }

  if (phase === 'open') {
    // Spec random_event_triggers.csv: Daytime events (Shiba / Merchant / Conversation)
    const r = rng();
    if (r < 0.015) {
      const bonus = 150 + Math.floor(rng() * 250);
      return {
        ...state,
        gold: state.gold + bonus,
        popularity: Math.min(100, state.popularity + 2),
        townMessage: `【イベント】旅商人が来店！珍しい話を聞き、臨時収入 ${bonus} G と人気+2を得た！`,
      };
    }
    if (r < 0.025) {
      return {
        ...state,
        popularity: Math.min(100, state.popularity + 3),
        fame: state.fame + 1,
        townMessage: '【イベント】常連のお客さんと楽しく会話した！人気+3・名声+1！',
      };
    }
    return null;
  }

  if (phase === 'night') {
    // Spec random_event_triggers.csv: Nighttime events (Yayoi / Sio / Interest / Dirt)
    const r = rng();
    if (r < 0.02) {
      const free = getFreeInventory(state);
      const giftQty = Math.min(free, 3);
      if (giftQty > 0) {
        const nextInv = { ...state.inventory, 467: (state.inventory[467] ?? 0) + giftQty };
        return {
          ...state,
          inventory: nextInv,
          inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInv),
          townMessage: `【夜イベント】弥生からおすそ分け！「小さな青リンゴ」×${giftQty}をもらった！`,
        };
      }
    } else if (r < 0.035) {
      const interest = Math.max(50, Math.floor(state.bankDeposit * 0.01));
      return {
        ...state,
        gold: state.gold + interest,
        townMessage: `【夜イベント】臨時ボーナス＆利息で ${interest.toLocaleString()} G を受け取った！`,
      };
    } else if (r < 0.045) {
      return {
        ...state,
        popularity: Math.min(100, state.popularity + 2),
        townMessage: '【夜イベント】街でむぎいろ堂の噂が広がった！人気+2！',
      };
    }
  }
  return null;
}

export interface SaleOutcome {
  nextState: GameState;
  arrived: boolean;
  bought: boolean;
  pendingOffer: PendingOffer | null;
  customerType: '旅人' | '一般客' | 'おばさん' | '観光客';
  isWealthy: boolean;
  soldItemName: string | null;
  soldQty: number;
  earnedGold: number;
  soldItems?: Array<{ itemId: number; qty: number; subtotal: number }>;
}

const CATEGORIES: Array<{ key: 'medicine' | 'food' | 'life' | 'specialty'; label: ItemCategory; cust: SaleOutcome['customerType'] }> = [
  { key: 'medicine', label: '薬品', cust: '旅人' },
  { key: 'food', label: '食品', cust: '一般客' },
  { key: 'life', label: '生活用品', cust: 'おばさん' },
  { key: 'specialty', label: '名産品', cust: '観光客' },
];

/**
 * Spec 4.1 - 4.4 (aligned with original Lemurior ver 1.47 nscript.dat):
 * - Category attraction & arrival roll capped at 50 (+10 fever, >= 85)
 * - Category-matched customer vs random 8-slot wealthy/ordinary roll + hinpu 50% bounce filter
 * - Full shelf-slot random draw (empty/unbuilt slots miss -> expanding shelves boosts sales!)
 * - Strict tier filter (ordinary skips 上級, wealthy skips 下級; 中級 fits both)
 * - Original buy rate formula + 3/4 category mismatch penalty + tip/markup table (>= 20G)
 * - Weighted small-basket quantities (avoiding single-customer shelf wipeouts)
 */
export function simulateCustomerTick(
  state: GameState,
  rng: () => number = Math.random
): SaleOutcome {
  const attrs = computeStoreAttributes(state);
  const pickedCat = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
  const catAttr = attrs[pickedCat.key];
  const luckyCatBonus = Math.min(12, (state.animals?.lucky_cat ?? 0) * 2);
  const policyAttractBonus = state.monthlyPolicy === 'aggressive' ? 6 : 0;
  const attraction = Math.min(
    50,
    Math.floor(state.fame / 25) +
      Math.floor(state.popularity / 6) +
      catAttr +
      luckyCatBonus +
      policyAttractBonus -
      Math.floor(state.dirt / 2)
  );
  const arrivalRoll = 1 + Math.floor(rng() * 100) + (state.feverDays > 0 ? 10 : 0);
  if (attraction + arrivalRoll < 86) {
    return {
      nextState: state,
      arrived: false,
      bought: false,
      pendingOffer: null,
      customerType: pickedCat.cust,
      isWealthy: false,
      soldItemName: null,
      soldQty: 0,
      earnedGold: 0,
    };
  }

  // Original *go22 / *go23 / *go24: Decide customer category & wealth tier + hinpu bounce filter
  const wealthyGoalBonus = Math.round(getWealthyCustomerBonus(state.goalStage ?? 0) * 100);
  const effectiveHinpu = Math.min(100, state.hinpu + wealthyGoalBonus);
  let finalCat = pickedCat;
  let isWealthy: boolean;

  if (1 + Math.floor(rng() * 99) <= catAttr) {
    // *go22: Customer drawn specifically by the strong category display
    isWealthy = effectiveHinpu >= 50;
  } else {
    // *go23: Random roll across 8 customer types (0..3 ordinary, 4..7 wealthy)
    const slot8 = Math.floor(rng() * 8);
    finalCat = CATEGORIES[slot8 % 4];
    isWealthy = slot8 >= 4;
    // *go24: If wealth tier mismatches the shop's hinpu level, 50% turn away without entering
    const mismatch = (!isWealthy && effectiveHinpu > 50) || (isWealthy && effectiveHinpu <= 50);
    if (mismatch && rng() < 0.5) {
      return {
        nextState: state,
        arrived: false,
        bought: false,
        pendingOffer: null,
        customerType: finalCat.cust,
        isWealthy,
        soldItemName: null,
        soldQty: 0,
        earnedGold: 0,
      };
    }
  }

  // Original Lemuore dirt progression: ordinary guest = 5 visits per +1 dirt (+20 subpoints),
  // adventurer/traveler (旅人) dirties the shop 3x faster (+60 subpoints)!
  const prevSub = state.dirtSubPoints ?? 0;
  const addedSub = finalCat.cust === '旅人' ? 60 : 20;
  const totalSub = prevSub + addedSub;
  const dirtDelta = Math.floor(totalSub / 100);
  const nextDirtSubPoints = totalSub % 100;
  const nextDirt = Math.min(100, state.dirt + dirtDelta);

  // Helper to accumulate stockout opportunity losses (missed visits, qty, sales, pure profit)
  let stockoutChanged = false;
  let nextStockoutStats: Record<number, StockoutStats> | null = null;
  const recordStockout = (itemId: number, missedQty: number, unitSellPrice: number) => {
    if (missedQty <= 0) return;
    if (!nextStockoutStats) {
      nextStockoutStats = { ...(state.monthlyStockoutStats ?? {}) };
    }
    const { unitCost } = getEstimatedItemUnitCost(state, itemId);
    const unitProfit = Math.max(0, unitSellPrice - unitCost);
    const prev = nextStockoutStats[itemId] ?? {
      missedTimes: 0,
      missedQty: 0,
      missedSalesGold: 0,
      missedProfitGold: 0,
    };
    nextStockoutStats[itemId] = {
      missedTimes: prev.missedTimes + 1,
      missedQty: prev.missedQty + missedQty,
      missedSalesGold: prev.missedSalesGold + missedQty * unitSellPrice,
      missedProfitGold: prev.missedProfitGold + missedQty * unitProfit,
    };
    stockoutChanged = true;
  };

  // Count active stocked shelves (*sinakazu_sirabe)
  let stockedShelfCount = 0;
  for (let i = 0; i < state.shelfCount; i++) {
    const id = state.shelfSlots[i];
    if (id !== null && (state.inventory[id] ?? 0) > 0) stockedShelfCount++;
  }

  if (stockedShelfCount === 0) {
    // Even if every shelf is empty, evaluate sold-out placed items so opportunity loss is accurately tracked!
    for (let i = 0; i < state.shelfCount; i++) {
      const sid = state.shelfSlots[i];
      if (sid === null) continue;
      const chosen = getEffectiveItemDef(state, sid);
      if (!chosen) continue;
      const tierMismatch =
        (!isWealthy && chosen.tier === '上級') || (isWealthy && chosen.tier === '下級');
      const sold = state.soldCounts[chosen.id] ?? 0;
      const processed = isProcessedProduct(chosen.id);
      let buyRate = Math.min(
        90,
        Math.max(
          5,
          Math.floor(15 / 100) +
            Math.floor(sold / 50) +
            Math.floor(attrs[finalCat.key] / 10) +
            chosen.demand +
            (processed ? 6 : -8)
        )
      );
      if (chosen.category !== finalCat.label) buyRate = Math.floor((buyRate * 3) / 4);
      if (tierMismatch) buyRate = Math.floor(buyRate * 0.35);
      if (1 + Math.floor(rng() * 100) <= buyRate) {
        const qRoll = rng();
        const desired = qRoll < 0.65 ? 1 : qRoll < 0.92 ? 2 : 3;
        recordStockout(chosen.id, desired, chosen.price);
        break;
      }
    }
    return {
      nextState: {
        ...state,
        dirt: nextDirt,
        dirtSubPoints: nextDirtSubPoints,
        todayVisitors: state.todayVisitors + 1,
        ...(stockoutChanged && nextStockoutStats ? { monthlyStockoutStats: nextStockoutStats } : {}),
      },
      arrived: true,
      bought: false,
      pendingOffer: null,
      customerType: finalCat.cust,
      isWealthy,
      soldItemName: null,
      soldQty: 0,
      earnedGold: 0,
    };
  }

  // Original *sinakazu_sirabe attempts: 3 for 1-2 stocked shelves, 4 for 3+, +2 during fever (capped at 5)
  const shelfAttemptsBase = stockedShelfCount + (state.feverDays > 0 ? 2 : 0);
  const maxAttempts = Math.min(5, shelfAttemptsBase <= 2 ? 3 : 4);
  const maxCartTypes = state.feverDays > 0 ? 3 : isWealthy ? 2 : rng() < 0.2 ? 2 : 1;

  // Original *go32: Draw across 8..10 shelf slots so empty/unbuilt slots naturally miss until expanded!
  const finalCatAttr = attrs[finalCat.key];
  const slotDrawPool = Math.min(MAX_SHELF_SLOTS, Math.max(8, state.shelfCount + 1));
  const cartMap = new Map<number, CartLine>();
  const checkedStockoutIds = new Set<number>();
  for (let attempt = 0; attempt < maxAttempts && cartMap.size < maxCartTypes; attempt++) {
    const slotIdx = Math.floor(rng() * slotDrawPool);
    if (slotIdx >= state.shelfCount) continue;
    const itemId = state.shelfSlots[slotIdx];
    if (itemId === null || cartMap.has(itemId)) continue;
    const stock = state.inventory[itemId] ?? 0;
    const chosen = getEffectiveItemDef(state, itemId);
    if (!chosen) continue;

    // Original tier preference (*go32): strong penalty if customer wealth tier mismatches item tier
    const tierMismatch =
      (!isWealthy && chosen.tier === '上級') || (isWealthy && chosen.tier === '下級');

    const sold = state.soldCounts[chosen.id] ?? 0;
    const processed = isProcessedProduct(chosen.id);
    const stockForRate = stock > 0 ? stock : 15;
    // Original *go33 buy rate formula (slightly toned down early-game for cozy pacing)
    let buyRate = Math.min(
      90,
      Math.max(
        5,
        Math.floor(stockForRate / 100) +
          Math.floor(sold / 50) +
          Math.floor(finalCatAttr / 10) +
          chosen.demand +
          (processed ? 6 : -8)
      )
    );
    // Category mismatch penalty (*go33 line 1984: *3/4)
    if (chosen.category !== finalCat.label) {
      buyRate = Math.floor((buyRate * 3) / 4);
    }
    if (tierMismatch) {
      buyRate = Math.floor(buyRate * 0.35);
    }
    // Expiring soon (残1日, excluding daily newspaper): automatic 見切り品 15% OFF & +18% buy boost!
    const isDiscounted = stock > 0 && isItemDiscountedExpiring(state.inventoryBatches, chosen.id, stock);
    if (isDiscounted) {
      buyRate = Math.min(96, buyRate + 18);
    }
    if (1 + Math.floor(rng() * 100) > buyRate) continue;

    // Original weighted quantity distribution tuned for balanced early pacing
    let desiredQty = 1;
    const invBonus =
      (state.investment >= 5000 ? 1 : 0) +
      (state.investment >= 20000 ? 1 : 0) +
      (state.investment >= 100000 ? 2 : 0);
    const bulkRoll = 1 + Math.floor(rng() * 100) + (state.feverDays > 0 ? 10 : 0) + invBonus;
    if (stock > 0 && bulkRoll >= 96 && state.fame >= 40) {
      const div = 5 + Math.floor(rng() * 20);
      desiredQty = Math.max(2, Math.min(8, Math.floor(stock / div)));
    } else {
      const qRoll = rng();
      if (state.fame < 30 && !isWealthy && state.feverDays <= 0) {
        if (qRoll < 0.70) desiredQty = 1;
        else if (qRoll < 0.94) desiredQty = 2;
        else desiredQty = 3;
      } else if (state.fame < 55 && !isWealthy && state.feverDays <= 0) {
        if (qRoll < 0.58) desiredQty = 1;
        else if (qRoll < 0.88) desiredQty = 2;
        else if (qRoll < 0.98) desiredQty = 3;
        else desiredQty = 4;
      } else if (isWealthy || state.feverDays > 0 || state.monthlyPolicy === 'aggressive') {
        if (qRoll < 0.42) desiredQty = 1;
        else if (qRoll < 0.74) desiredQty = 2;
        else if (qRoll < 0.91) desiredQty = 3;
        else if (qRoll < 0.97) desiredQty = 4;
        else desiredQty = 5;
      } else {
        if (qRoll < 0.50) desiredQty = 1;
        else if (qRoll < 0.80) desiredQty = 2;
        else if (qRoll < 0.95) desiredQty = 3;
        else desiredQty = 4;
      }
    }

    if (stock <= 0) {
      if (!checkedStockoutIds.has(chosen.id)) {
        checkedStockoutIds.add(chosen.id);
        recordStockout(chosen.id, desiredQty, chosen.price);
      }
      continue;
    }

    const qty = Math.min(stock, desiredQty);
    if (desiredQty > qty && !checkedStockoutIds.has(chosen.id)) {
      checkedStockoutIds.add(chosen.id);
      recordStockout(chosen.id, desiredQty - qty, chosen.price);
    }

    // Original *go42 bonus tip/markup table for items >= 20G
    // Only the actual expiring batch qty (FIFO) gets the 15% OFF 見切り discount; fresh lots stay full price!
    const urgentLotQty = isDiscounted
      ? getExpiringUrgentQty(state.inventoryBatches, chosen.id, stock)
      : 0;
    const discQty = Math.min(qty, urgentLotQty);
    const freshSoldQty = Math.max(0, qty - discQty);
    const discUnitPrice = Math.max(1, Math.round(chosen.price * 0.85));
    let subtotal = discQty * discUnitPrice + freshSoldQty * chosen.price;
    if (discQty === 0 && chosen.price >= 20 && (processed || rng() < 0.45)) {
      const tipRoll = 1 + Math.floor(rng() * 100);
      if (tipRoll < 50) subtotal += 2;
      else if (tipRoll < 70) subtotal = Math.round(subtotal * 1.1);
      else if (tipRoll < 85) subtotal = Math.round(subtotal * 1.2);
      else if (tipRoll < 95) subtotal = Math.round(subtotal * 1.3);
      else subtotal = Math.round(subtotal * 1.5);
    }

    cartMap.set(chosen.id, {
      itemId: chosen.id,
      itemName: discQty > 0 ? `${chosen.name}(見切${discQty})` : chosen.name,
      qty,
      subtotal,
    });
  }

  const stateWithVisit: GameState = {
    ...state,
    dirt: nextDirt,
    dirtSubPoints: nextDirtSubPoints,
    todayVisitors: state.todayVisitors + 1,
    ...(stockoutChanged && nextStockoutStats ? { monthlyStockoutStats: nextStockoutStats } : {}),
  };

  const cart = Array.from(cartMap.values());
  if (cart.length === 0) {
    return {
      nextState: stateWithVisit,
      arrived: true,
      bought: false,
      pendingOffer: null,
      customerType: finalCat.cust,
      isWealthy,
      soldItemName: null,
      soldQty: 0,
      earnedGold: 0,
    };
  }

  const totalQty = cart.reduce((s, c) => s + c.qty, 0);
  const earned = cart.reduce((s, c) => s + c.subtotal, 0);
  const displayName =
    cart.length === 1 ? cart[0].itemName : `${cart[0].itemName}ほか${cart.length - 1}品`;

  if (state.manualNegotiation) {
    const offer: PendingOffer = {
      id: Date.now() + Math.floor(rng() * 1000),
      customerType: finalCat.cust,
      isWealthy,
      cart,
      totalQty,
      offerTotal: earned,
      stage: 0,
    };
    return {
      arrived: true,
      bought: false,
      pendingOffer: offer,
      customerType: finalCat.cust,
      isWealthy,
      soldItemName: displayName,
      soldQty: totalQty,
      earnedGold: earned,
      nextState: {
        ...stateWithVisit,
        townMessage: `${finalCat.cust}が「${displayName}（計${totalQty}個）」を ${earned.toLocaleString()} G で希望！交渉しますか？`,
      },
    };
  }

  const finalized = finalizeOfferSale(stateWithVisit, {
    id: 0,
    customerType: finalCat.cust,
    isWealthy,
    cart,
    totalQty,
    offerTotal: earned,
    stage: 0,
  });

  return {
    arrived: true,
    bought: true,
    pendingOffer: null,
    customerType: finalCat.cust,
    isWealthy,
    soldItemName: displayName,
    soldQty: totalQty,
    earnedGold: earned,
    soldItems: cart.map(({ itemId, qty, subtotal }) => ({ itemId, qty, subtotal })),
    nextState: finalized,
  };
}

export interface CustomerWaveOutcome {
  nextState: GameState;
  outcomes: SaleOutcome[];
  featuredOutcome: SaleOutcome | null;
  pendingOffer: PendingOffer | null;
  allSoldItems: Array<{ itemId: number; qty: number; subtotal: number }>;
}

/**
 * Simulates a wave of small-basket customers scaled by shop reputation & fever.
 */
export function simulateCustomerWave(
  state: GameState,
  rng: () => number = Math.random
): CustomerWaveOutcome {
  let waveSize = 1;
  if (!state.manualNegotiation) {
    if (state.fame >= 80 || state.popularity >= 65) {
      waveSize = rng() < 0.35 ? 3 : 2;
    } else if (state.fame >= 45 || state.popularity >= 45) {
      waveSize = rng() < 0.5 ? 2 : 1;
    } else if (state.fame >= 25 || state.shelfCount >= 4) {
      waveSize = rng() < 0.25 ? 2 : 1;
    }
    if (state.feverDays > 0) waveSize += 1;
  }

  let current = state;
  const outcomes: SaleOutcome[] = [];
  const allSoldItems: Array<{ itemId: number; qty: number; subtotal: number }> = [];
  let pendingOffer: PendingOffer | null = null;

  for (let i = 0; i < waveSize; i++) {
    const out = simulateCustomerTick(current, rng);
    current = out.nextState;
    if (out.arrived) {
      outcomes.push(out);
    }
    if (out.soldItems && out.soldItems.length > 0) {
      allSoldItems.push(...out.soldItems);
    }
    if (out.pendingOffer) {
      pendingOffer = out.pendingOffer;
      break;
    }
  }

  const featuredOutcome =
    outcomes.find((o) => o.pendingOffer) ??
    outcomes.find((o) => o.bought) ??
    outcomes[0] ??
    null;

  return {
    nextState: current,
    outcomes,
    featuredOutcome,
    pendingOffer,
    allSoldItems,
  };
}

/**
 * Spec 6.1 - 6.6 & 8 & 9: Daily closing, maintenance, EXP/level-up, auto-loan, morning market/animals/tax/auto-restock
 */
export function closeDayAndStartNextMorning(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  // 1. Daily maintenance cost (balanced: ceil(inventory * 0.45) + animals, discounted by goals & saving policy)
  const maintenance = getDailyMaintenanceCost(state);
  const maintenanceDiscountPct = Math.round(getMaintenanceDiscountRate(state) * 100);
  let gold = state.gold - maintenance;
  let bankDeposit = state.bankDeposit;
  let debt = state.debt;

  // 2. Daily operating profit (decoupled from debt repayment / construction!) & cash net
  const operatingProfit = state.todaySales - maintenance;
  const dailyNet = gold - state.morningGold;
  let monthlyNetProfit = state.monthlyNetProfit + operatingProfit;
  let lastMonthNetProfit = state.lastMonthNetProfit;
  const nextMonthlySalesGold = (state.monthlySalesGold ?? 0) + state.todaySales;
  const nextMonthlyMaintenanceCost = (state.monthlyMaintenanceCost ?? 0) + maintenance;
  const nextMonthlySoldQty = (state.monthlySoldQty ?? 0) + state.todaySoldQty;
  const nextMonthlyVisitors = (state.monthlyVisitors ?? 0) + state.todayVisitors;
  const nextMonthlyBuyers = (state.monthlyBuyers ?? 0) + state.todayBuyers;
  const nextMonthlyDaysCount = (state.monthlyDaysCount ?? 0) + 1;
  const closingDateLabel = `${state.year}年目 ${state.month}月 ${state.day}日`;
  const nextMonthlyBestDaySales =
    state.todaySales >= (state.monthlyBestDaySales ?? 0)
      ? state.todaySales
      : (state.monthlyBestDaySales ?? 0);
  const nextMonthlyBestDayLabel =
    state.todaySales >= (state.monthlyBestDaySales ?? 0) && state.todaySales > 0
      ? closingDateLabel
      : (state.monthlyBestDayLabel ?? '');
  const todayTopItems = buildTopItemSummaries(state.todayItemSales ?? {}, 3);
  const avgSpendPerBuyer =
    state.todayBuyers > 0 ? Math.round(state.todaySales / state.todayBuyers) : 0;
  const isMonthEndClosing = state.day >= 30;
  const closingMonthLabel = `${state.year}年目 ${state.month}月`;

  // 3. Daily EXP & level-up (balanced: processing & profit drive growth; tech mainly rises on level-up!)
  const synthExpBonus =
    (state.todaySynthesized ?? 0) * (state.monthlyPolicy === 'alchemy' ? 5 : 3);
  const profitExpBonus = Math.max(0, Math.floor(operatingProfit / 120));
  const ruveruDevBonus = state.ruveruTask === 'develop' ? 10 : 0;
  let baseExp = Math.max(
    8,
    Math.floor(state.todaySales / 140) +
      Math.floor(state.todaySoldQty / 12) +
      Math.floor(state.todayBuyers / 4) +
      synthExpBonus +
      profitExpBonus +
      ruveruDevBonus
  );
  if (state.level >= 10) {
    baseExp = Math.max(10, Math.floor(baseExp / (Math.floor(state.level / 6) + 1)));
  }
  let exp = state.exp + baseExp;
  let level = state.level;
  let maxHp = state.maxHp;
  let fame = state.fame;
  let tech = state.tech;
  let levelUpMsg = '';
  let maxHpGain = 0;
  let fameGain = 0;
  let techGain = 0;
  while (exp >= 100) {
    exp -= 100;
    level += 1;
    const hpUp = 5 + Math.floor(rng() * 5);
    const fameUp = 2 + Math.floor(rng() * 4);
    const techUp = 2 + Math.floor(rng() * 2); // +2 or +3 per level-up (scarce & meaningful!)
    maxHp += hpUp;
    fame += fameUp;
    tech += techUp;
    maxHpGain += hpUp;
    fameGain += fameUp;
    techGain += techUp;
    levelUpMsg = ` Lv${level}に成長！`;
  }
  const pendingLevelUp =
    level > state.level
      ? {
          fromLevel: state.level,
          toLevel: level,
          maxHpGain,
          fameGain,
          techGain,
          newMaxHp: maxHp,
          newFame: fame,
          newTech: tech,
        }
      : (state.pendingLevelUp ?? null);

  // 4. Advance calendar (30 days/month)
  let day = state.day + 1;
  let month = state.month;
  let year = state.year;
  if (day > 30) {
    day = 1;
    lastMonthNetProfit = monthlyNetProfit;
    monthlyNetProfit = 0;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  // 5. Fever countdown
  let feverDays = state.feverDays;
  let popularity = state.popularity;
  if (feverDays > 0) {
    feverDays -= 1;
    if (feverDays === 0) {
      popularity = Math.max(0, popularity - 75);
    }
  }

  // 6. Morning market restock (scaled by Goal Stage daily stock cap & market fair schedule)
  const marketStocks = { ...state.marketStocks };
  const normalDailyCap = getMarketDailyStockCap(state.goalStage ?? 0);
  const specialBase = Math.max(50, normalDailyCap, Math.floor(state.investment / 1000));
  for (const m of SPEC_MARKET_ITEMS) {
    if (isMarketFairOpen(m.market, day)) {
      marketStocks[m.itemId] = m.market === 'normal' ? normalDailyCap : specialBase;
    }
  }
  for (const gm of getGoalMarketItems(state.goalStage ?? 0)) {
    if (isMarketFairOpen(gm.market, day)) {
      marketStocks[gm.itemId] = gm.market === 'normal' ? normalDailyCap : specialBase;
    }
  }
  for (const bm of getBossUnlockedMarketItems(state.defeatedBossAreaIds ?? [])) {
    if (isMarketFairOpen(bm.market, day)) {
      marketStocks[bm.itemId] = specialBase;
    }
  }
  delete marketStocks[NEWSPAPER_ITEM_ID];

  // 7. After-closing Auto-Processing (consumes oldest batches first) -> Morning Expiration -> Fresh outputs / animals / restock
  let inventory: Record<number, number> = { ...state.inventory };
  let inventoryBatches: Record<number, ItemBatch[]> = reconcileInventoryBatches(
    state.inventoryBatches,
    inventory
  );
  let discoveredItemIds = [...(state.discoveredItemIds ?? [])];
  let synthesizedItemIds = [...(state.synthesizedItemIds ?? [])];
  // Original Lemuore: no flat overnight dirt — dirt comes strictly from customer foot traffic!
  let dirt = state.dirt;
  // Clean Award check (original getsumatu.html): dirt must stay < 25 across Days 1-29 (Day 30 exempt)
  const monthlyCleanAwardEligible =
    !isMonthEndClosing && state.dirt >= 25 ? false : (state.monthlyCleanAwardEligible ?? true);
  const animals = state.animals ?? INITIAL_ANIMALS;
  const activeFlags = { ...INITIAL_ANIMAL_ACTIVE, ...(state.animalActive ?? {}) };
  const maxTypes = state.maxItemTypes ?? 6;
  const notes: string[] = [];

  // 7a. Morning Expiration Check (decrements daysLeft by 1; discards all <= 0 including leftover newspaper!)
  //     Run BEFORE auto-processing so freed warehouse slots/types are accurately available.
  const expRes = advanceMorningExpiration(inventory, inventoryBatches);
  inventory = expRes.nextInventory;
  inventoryBatches = expRes.nextBatches;
  let lastMorningExpiredNote: string | null = null;
  if (expRes.totalExpiredQty > 0) {
    const topExpired = expRes.expiredItems
      .slice(0, 4)
      .map((e) => (e.remainingQty > 0 ? `${e.name}×${e.qty}(新${e.remainingQty}残)` : `${e.name}×${e.qty}`))
      .join('・');
    const extraSuffix = expRes.expiredItems.length > 4 ? `ほか` : '';
    lastMorningExpiredNote = `${topExpired}${extraSuffix}（計${expRes.totalExpiredQty}個 / 売値${expRes.totalExpiredValue.toLocaleString()}G相当）`;
    notes.push(`期限切れ廃棄: ${lastMorningExpiredNote}`);
  }

  // 7b. Magic Automatic Processing (NO HP cost / limit; separate raw material procurement;
  //     strictly respects state.maxInventory free space, item type limit, gold, and slot target/cap!)
  let totalSynthesized = state.totalSynthesized;
  let autoProcPurchaseCost = 0;
  let autoProcCapLimited = false;
  let autoProcTypeLimited = false;
  const autoProcParts: string[] = [];
  const autoProcMatParts: string[] = [];
  const autoProcOutputs: Array<{ itemId: number; qty: number; bonusQty?: number }> = [];
  const autoIds = (state.autoProcessItemIds ?? []).slice(0, state.autoProcessSlots ?? 1);
  for (let slotIdx = 0; slotIdx < autoIds.length; slotIdx++) {
    const usedNow = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
    const freeSpace = Math.max(0, state.maxInventory - usedNow);
    if (freeSpace <= 0) {
      autoProcCapLimited = true;
      break;
    }
    const autoItemId = autoIds[slotIdx];
    const def = SPEC_ITEM_MAP[autoItemId];
    if (!def || def.processingOutputId === null) continue;
    const outDef = SPEC_ITEM_MAP[def.processingOutputId];
    if (!outDef) continue;
    const lock = getProcessingLockStatus({ ...state, tech, fame, defeatedBossAreaIds: state.defeatedBossAreaIds ?? [] }, autoItemId);
    if (lock.locked) continue;
    const spec = getProcessSpec(def, tech, state);
    if (spec.impossible || spec.requiredInput <= 0) continue;
    const outAlreadyHeld = (inventory[outDef.id] ?? 0) > 0;
    if (!outAlreadyHeld) {
      const usedTypes = Object.values(inventory).filter((n) => (n || 0) > 0).length;
      if (usedTypes >= maxTypes) {
        autoProcTypeLimited = true;
        continue;
      }
    }
    const slotCap = getAutoProcessSlotCap(state, slotIdx);
    const grade = getAutoProcessSlotGrade(slotCap);
    const targetAttempts = getEffectiveAutoProcessTarget(state, slotIdx, autoItemId);
    const unitMatCost = getDirectWholesaleUnitPrice(state, autoItemId);
    const costPerAttempt = spec.requiredInput * unitMatCost;
    const maxByGold = costPerAttempt > 0 ? Math.floor(Math.max(0, gold) / costPerAttempt) : 0;
    const attempts = Math.min(targetAttempts, maxByGold, freeSpace);
    if (freeSpace < targetAttempts && freeSpace <= maxByGold) {
      autoProcCapLimited = true;
    }
    if (attempts <= 0) continue;
    const consumed = attempts * spec.requiredInput;
    const matCost = attempts * costPerAttempt;
    gold -= matCost;
    autoProcPurchaseCost += matCost;
    autoProcMatParts.push(`${def.name}×${consumed}`);
    let ok = 0;
    for (let k = 0; k < attempts; k++) {
      if (rng() * 100 < spec.successRate) ok += 1;
    }
    if (ok > 0) {
      let bonusQty = 0;
      const spaceAfterBase = Math.max(0, freeSpace - ok);
      if (spaceAfterBase > 0 && grade.bonusChancePct > 0 && rng() * 100 < grade.bonusChancePct) {
        const rawBonus = grade.bonusMaxQty >= 2 ? (rng() < 0.5 ? 2 : 1) : 1;
        bonusQty = Math.min(rawBonus, spaceAfterBase);
      }
      const totalGain = ok + bonusQty;
      inventory[outDef.id] = (inventory[outDef.id] ?? 0) + totalGain;
      autoProcOutputs.push({
        itemId: outDef.id,
        qty: totalGain,
        ...(bonusQty > 0 ? { bonusQty } : {}),
      });
      discoveredItemIds = addDiscoveredItem(discoveredItemIds, outDef.id);
      if (!synthesizedItemIds.includes(outDef.id)) {
        synthesizedItemIds.push(outDef.id);
      }
      totalSynthesized += totalGain;
      autoProcParts.push(
        bonusQty > 0
          ? `${outDef.name}×${totalGain}(魔力共鳴+${bonusQty})`
          : `${outDef.name}×${totalGain}`
      );
    }
  }
  inventoryBatches = reconcileInventoryBatches(inventoryBatches, inventory);

  // 7d. Morning animal production (fresh maxDays!) & Ruveru nightly helper
  const addWithCap = (itemId: number, amount: number): number => {
    const isNewType = (inventory[itemId] ?? 0) <= 0;
    if (isNewType) {
      const currentTypes = Object.values(inventory).filter((n) => (n || 0) > 0).length;
      if (currentTypes >= maxTypes) return 0;
    }
    const used = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
    const space = Math.max(0, state.maxInventory - used);
    const actual = Math.min(space, amount);
    if (actual > 0) {
      inventory[itemId] = (inventory[itemId] ?? 0) + actual;
      discoveredItemIds = addDiscoveredItem(discoveredItemIds, itemId);
    }
    return actual;
  };
  const prodList: Array<[AnimalId, number, string]> = [
    ['chicken', 510, '卵'],
    ['cow', 560, 'ミルク'],
    ['sheep', 1100, '羊毛'],
    ['elephant', 1105, '象牙'],
  ];
  const animalProduceParts: string[] = [];
  for (const [aid, itemId, label] of prodList) {
    if (!activeFlags[aid]) continue;
    const cnt = animals[aid] ?? 0;
    let gainedTotal = 0;
    for (let i = 0; i < cnt; i++) {
      gainedTotal += addWithCap(itemId, 1 + Math.floor(rng() * 3));
    }
    if (gainedTotal > 0) {
      animalProduceParts.push(`${label}×${gainedTotal}`);
    }
  }
  inventoryBatches = reconcileInventoryBatches(inventoryBatches, inventory);
  let rabbitCleaned = 0;
  if (activeFlags.broom_rabbit && (animals.broom_rabbit ?? 0) > 0 && dirt > 0) {
    const beforeRabbit = dirt;
    for (let i = 0; i < (animals.broom_rabbit ?? 0); i++) {
      if (dirt <= 0) break;
      const cleanPower = 2 + (rng() < 0.5 ? 1 : 0);
      dirt = Math.max(0, dirt - cleanPower);
    }
    rabbitCleaned = beforeRabbit - dirt;
    if (rabbitCleaned > 0) {
      animalProduceParts.push(`ホウキ兎掃除(-${rabbitCleaned})`);
    }
  }
  let horseIncome = 0;
  if (activeFlags.horse && day % 10 !== 0) {
    for (let i = 0; i < (animals.horse ?? 0); i++) {
      horseIncome += 200 + Math.floor(rng() * 801);
    }
    if (horseIncome > 0) {
      bankDeposit += horseIncome;
      animalProduceParts.push(`預金+${horseIncome.toLocaleString()}G`);
    }
  }
  const lastMorningAnimalNote =
    animalProduceParts.length > 0 ? animalProduceParts.join('・') : null;

  // Ruveru nightly butler support (*ruveru_*) - authentic 4/5 dirt reduction!
  if (state.ruveruTask === 'clean' && dirt > 0) {
    const beforeRuveru = dirt;
    const reduced = Math.min(Math.floor(dirt * 0.8), dirt - 3);
    dirt = Math.max(0, reduced);
    const cleaned = beforeRuveru - dirt;
    if (cleaned > 0) {
      notes.push(`ルヴェル夜間掃除: 汚れ-${cleaned}（${beforeRuveru}→${dirt}）`);
    }
  } else if (state.ruveruTask === 'attract') {
    popularity = Math.min(100, popularity + 4);
  } else if (state.ruveruTask === 'rest') {
    fame += 1;
  } else if (state.ruveruTask === 'develop') {
    popularity = Math.min(100, popularity + 2);
  }

  // Decrement explorer injury recovery days (?22[90], ?22[91])
  const firuInjuryDays = Math.max(0, (state.firuInjuryDays ?? 0) - 1);
  const sioInjuryDays = Math.max(0, (state.sioInjuryDays ?? 0) - 1);

  // 8. Morning notes & auto-restock for shelf items
  if (lastMorningAnimalNote) {
    notes.push(`今朝の動物生産: ${lastMorningAnimalNote}`);
  }
  if (autoProcParts.length > 0 || autoProcPurchaseCost > 0) {
    const matNote = autoProcMatParts.length > 0 ? `別枠専用原料: ${autoProcMatParts.join('・')} / ` : '';
    const capNote = autoProcCapLimited ? '・倉庫空き上限により調整' : '';
    notes.push(
      `自動加工: ${autoProcParts.length > 0 ? autoProcParts.join('・') : '加工失敗'}（${matNote}-${autoProcPurchaseCost.toLocaleString()}G・手元に残らず加工へ直行${capNote}）`
    );
  } else if (autoProcCapLimited) {
    notes.push(`自動加工: 倉庫の在庫上限（${state.maxInventory}個）のため見送り`);
  } else if (autoProcTypeLimited) {
    notes.push(`自動加工: 保管種類枠の上限（${maxTypes}種）のため見送り`);
  }

  let autoRestockTotalQty = 0;
  let autoRestockTotalCost = autoProcPurchaseCost;
  const seenRestockIds = new Set<number>();

  // Contracted newspaper: delivered directly every morning at the fixed quantity chosen at signing (1-month / 30-day contract, not sold in market).
  let newspaperSubscribed = Boolean(state.newspaperSubscribed);
  let newspaperDailyQty = newspaperSubscribed ? getNewspaperDailyQty(state) : 0;
  let newspaperContractDaysLeft = newspaperSubscribed
    ? Math.max(0, Math.round(state.newspaperContractDaysLeft ?? NEWSPAPER_CONTRACT_DAYS))
    : 0;
  if (newspaperSubscribed && newspaperContractDaysLeft > 0) {
    seenRestockIds.add(NEWSPAPER_ITEM_ID);
    const targetLimit = newspaperDailyQty;
    const currentStock = inventory[NEWSPAPER_ITEM_ID] ?? 0;
    const needed = Math.max(0, targetLimit - currentStock);
    const isNewType = currentStock <= 0;
    const currentTypes = Object.values(inventory).filter((n) => (n || 0) > 0).length;
    if (needed > 0 && (!isNewType || currentTypes < maxTypes)) {
      const buyPrice = getEffectiveMarketBuyPrice(NEWSPAPER_ITEM_ID, NEWSPAPER_MARKET_ENTRY.buyPrice);
      const used = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
      const freeSpace = Math.max(0, state.maxInventory - used);
      const affordable = Math.floor(gold / buyPrice);
      const qty = Math.min(needed, freeSpace, affordable);
      if (qty > 0) {
        const spent = qty * buyPrice;
        gold -= spent;
        inventory[NEWSPAPER_ITEM_ID] = currentStock + qty;
        discoveredItemIds = addDiscoveredItem(discoveredItemIds, NEWSPAPER_ITEM_ID);
        autoRestockTotalQty += qty;
        autoRestockTotalCost += spent;
        if (qty < needed && affordable < needed) {
          notes.push(`新聞契約仕入れ: +${qty}/${targetLimit}部(-${spent.toLocaleString()}G・資金不足のため銀行から解約可)`);
        } else {
          notes.push(`新聞契約仕入れ: +${qty}部(-${spent.toLocaleString()}G)`);
        }
      } else if (affordable <= 0) {
        notes.push('資金不足のため本日の新聞契約仕入れを見送りました（銀行から解約可）');
      }
    }
    newspaperContractDaysLeft = Math.max(0, newspaperContractDaysLeft - 1);
    if (newspaperContractDaysLeft <= 0) {
      newspaperSubscribed = false;
      notes.push('イシュワルド新聞の1ヵ月契約が満了しました。');
    }
  } else if (newspaperSubscribed && newspaperContractDaysLeft <= 0) {
    newspaperSubscribed = false;
    newspaperContractDaysLeft = 0;
    notes.push('イシュワルド新聞の1ヵ月契約が満了しました。');
  }

  // Regular auto-restock applies ONLY to items placed on shelves or in warehouse with stock > 0!
  // Auto-process items are handled independently in step 7a (separate virtual procurement).
  const restockCandidateIds: number[] = [];
  for (let i = 0; i < state.shelfCount; i++) {
    const itemId = state.shelfSlots[i];
    if (itemId) restockCandidateIds.push(itemId);
  }
  const stoppedEmptyNames: string[] = [];

  for (const itemId of restockCandidateIds) {
    if (!itemId || seenRestockIds.has(itemId)) continue;
    seenRestockIds.add(itemId);

    const regularLimit = canItemAutoRestock(state, itemId)
      ? getEffectiveItemAutoRestockLimit(state, itemId)
      : 0;
    if (regularLimit <= 0) continue;

    const currentStock = inventory[itemId] ?? 0;
    // User rule: stop auto-ordering once both shelf and warehouse have no stock left (0)!
    if (currentStock <= 0) {
      stoppedEmptyNames.push(SPEC_ITEM_MAP[itemId]?.name ?? `商品#${itemId}`);
      continue;
    }
    if (currentStock >= regularLimit) continue;

    let remainingNeeded = regularLimit - currentStock;
    const rawMarketDef = getMarketEntryForItem(state, itemId);
    const unlockedBySales = isAutoRestockUnlockedBySales(state, itemId);

    // 1. Prefer open market stock first (deducting marketStocks)
    if (
      remainingNeeded > 0 &&
      rawMarketDef &&
      isMarketFairOpen(rawMarketDef.market, day) &&
      (marketStocks[itemId] ?? 0) > 0
    ) {
      const used = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
      const freeSpace = Math.max(0, state.maxInventory - used);
      const buyPrice = getEffectiveMarketBuyPrice(rawMarketDef.itemId, rawMarketDef.buyPrice);
      if (buyPrice > 0 && freeSpace > 0) {
        const supplyCap = marketStocks[itemId] ?? 0;
        const affordable = Math.floor(gold / buyPrice);
        const qty = Math.min(remainingNeeded, freeSpace, supplyCap, affordable);
        if (qty > 0) {
          const spent = qty * buyPrice;
          gold -= spent;
          inventory[itemId] = (inventory[itemId] ?? 0) + qty;
          marketStocks[itemId] = supplyCap - qty;
          discoveredItemIds = addDiscoveredItem(discoveredItemIds, itemId);
          autoRestockTotalQty += qty;
          autoRestockTotalCost += spent;
          remainingNeeded -= qty;
        }
      }
    }

    // 2. Cover remaining demand via wholesale route when unlocked by 100 sales
    if (remainingNeeded > 0 && unlockedBySales) {
      const used = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
      const freeSpace = Math.max(0, state.maxInventory - used);
      const buyPrice = getDirectWholesaleUnitPrice(state, itemId);
      if (buyPrice > 0 && freeSpace > 0) {
        const affordable = Math.floor(gold / buyPrice);
        const qty = Math.min(remainingNeeded, freeSpace, affordable);
        if (qty > 0) {
          const spent = qty * buyPrice;
          gold -= spent;
          inventory[itemId] = (inventory[itemId] ?? 0) + qty;
          discoveredItemIds = addDiscoveredItem(discoveredItemIds, itemId);
          autoRestockTotalQty += qty;
          autoRestockTotalCost += spent;
          remainingNeeded -= qty;
        }
      }
    }
  }
  const regularRestockCost = autoRestockTotalCost - autoProcPurchaseCost;
  if (autoRestockTotalQty > 0) {
    notes.push(`通常自動仕入れ(棚): 計${autoRestockTotalQty}個(-${regularRestockCost.toLocaleString()}G)`);
  }
  if (stoppedEmptyNames.length > 0) {
    notes.push(`通常自動仕入停止(在庫0): ${stoppedEmptyNames.slice(0, 3).join('・')}${stoppedEmptyNames.length > 3 ? 'ほか' : ''}`);
  }

  // 9. Spec Calendar Events (1/11/21 Tournament, 10/20/30 Results, 25 Tax & Newspaper, 29 Lottery, 30 Monthly Award)
  let guildPoints = state.guildPoints ?? 0;
  let tournamentEntered = state.tournamentEntered ?? false;
  let hasLotteryTicket = state.hasLotteryTicket ?? false;

  // Morning Theft Check (Spec: 4% gate, defended by guard_dog + investment)
  if (rng() < 0.04) {
    const defense = (animals.guard_dog ?? 0) * 18 + Math.floor(state.investment / 10000) * 5;
    if (1 + Math.floor(rng() * 100) <= 30 + defense) {
      if ((animals.guard_dog ?? 0) > 0) {
        notes.push('番犬が泥棒を撃退した！');
      }
    } else {
      const stolen = Math.min(gold, 200 + Math.floor(rng() * 400));
      if (stolen > 0) {
        gold -= stolen;
        notes.push(`泥棒に入られ ${stolen}G を盗まれた！`);
      }
    }
  }

  // 1/11/21: Tournament Registration
  if (day === 1 || day === 11 || day === 21) {
    tournamentEntered = true;
    notes.push('ギルド大会に自動登録！');
  }
  // 10/20/30: Tournament Results
  if ((day === 10 || day === 20 || day === 30) && tournamentEntered) {
    tournamentEntered = false;
    const score = fame + tech + Math.floor(state.totalSoldCount / 20);
    if (score >= 15) {
      const prize = 500 + Math.min(3000, score * 15);
      gold += prize;
      guildPoints += 10;
      fame += 2;
      notes.push(`大会入賞！賞金${prize.toLocaleString()}G＆ギルドP+10！`);
    }
  }

  // 25th: Monthly Tax (balanced: 12% of previous month operating profit; no inventory confiscation)
  if (day === 25) {
    if (lastMonthNetProfit > 0) {
      const tax = Math.floor(lastMonthNetProfit * 0.12);
      if (bankDeposit >= tax) {
        bankDeposit -= tax;
        notes.push(`税金${tax.toLocaleString()}Gを預金から納付`);
      } else {
        const rem = tax - bankDeposit;
        bankDeposit = 0;
        gold -= rem;
        notes.push(`税金${tax.toLocaleString()}Gを納付（不足分は自動借入で補填）`);
      }
    }
  }

  // 29th: Lottery Sale Notice
  if (day === 29) {
    notes.push('本日29日は宝くじ販売日！（銀行で購入可）');
  }

  // 30th: Lottery Draw + Monthly Ranking Award
  if (day === 30) {
    if (hasLotteryTicket) {
      hasLotteryTicket = false;
      const lRoll = rng();
      if (lRoll < 0.08) {
        gold += 10000;
        notes.push('★宝くじ1等当選！10,000G獲得！');
      } else if (lRoll < 0.35) {
        gold += 1500;
        notes.push('宝くじ当選！1,500G獲得！');
      } else {
        notes.push('宝くじはハズレ…');
      }
    }
    if (monthlyNetProfit > 1000) {
      const award = Math.min(5000, Math.floor(monthlyNetProfit * 0.1));
      gold += award;
      guildPoints += 20;
      notes.push(`月末表彰！奨励金${award.toLocaleString()}G＆ギルドP+20！`);
    }
  }

  // 10. Auto-loan if gold < 0 (Spec 6.4: borrow 1,000G units until gold > 500)
  if (gold < 0) {
    let borrowed = 0;
    while (gold <= 500) {
      gold += 1000;
      debt += 1000;
      borrowed += 1000;
    }
    notes.push(`資金不足により${borrowed.toLocaleString()}Gを自動借入`);
  }

  if (isSpecialtyMarketDay(day)) notes.push('本日「名産市」開催！');
  if (isWeaponMarketDay(day)) notes.push('本日「武器市」開催！');
  if (isHerbMarketDay(day)) notes.push('本日「薬草市」開催！');
  if (isFruitMarketDay(day)) notes.push('本日「果物市」開催！');

  // Spec tutorial / milestone morning events (Days 2, 3, 4, 6, 13, 17)
  let triggeredEventIds = [...(state.triggeredEventIds ?? [])];
  if (day === 3 && !triggeredEventIds.includes('tut_day3')) {
    triggeredEventIds.push('tut_day3');
    notes.push('【案内】棚に並べた商品は毎朝自動で仕入れ！目標を達成すると市場の新商品や便利な特典が解放されます！');
  } else if (day === 4 && !triggeredEventIds.includes('tut_day4')) {
    triggeredEventIds.push('tut_day4');
    notes.push('【執事ルヴェル】設定画面から毎晩のお手伝いを指示できます！');
  } else if (day === 13 && !triggeredEventIds.includes('shiba_bday')) {
    triggeredEventIds.push('shiba_bday');
    gold += 500;
    notes.push('【イベント】シバの誕生日！お祝い返しに500Gもらった！');
  }

  const todayPurchaseCost = state.todayPurchaseCost ?? 0;
  const finalNetProfit = state.todaySales - maintenance - todayPurchaseCost;
  const summary = `朝になりました！（昨日の純利益 ${
    finalNetProfit >= 0 ? '+' : ''
  }${finalNetProfit.toLocaleString()}G / 営業利益 ${
    operatingProfit >= 0 ? '+' : ''
  }${operatingProfit.toLocaleString()}G・維持費-${maintenance}G${levelUpMsg}）`;

  const shelfScale = Math.max(0.75, state.shelfCount / 4);
  const rank: 'S' | 'A' | 'B' | 'C' =
    operatingProfit >= Math.round(900 * shelfScale) || level > state.level
      ? 'S'
      : operatingProfit >= Math.round(450 * shelfScale)
        ? 'A'
        : operatingProfit >= Math.round(120 * shelfScale)
          ? 'B'
          : 'C';
  const rankTag =
    rank === 'S'
      ? '大繁盛！'
      : rank === 'A'
        ? 'いい調子！'
        : rank === 'B'
          ? 'まずまず！'
          : '明日に期待！';

  const prevHistory = state.dailyHistory ?? [];
  const prevRec = state.dailyRecords ?? {
    bestSalesGold: null,
    bestNetProfit: null,
    worstNetDeficit: null,
    bestVisitors: null,
  };
  const hasPrevDay = prevHistory.length > 0;
  const newRecords: NonNullable<DailyReport['newRecords']> = [];

  if (hasPrevDay && prevRec.bestSalesGold !== null && state.todaySales > prevRec.bestSalesGold) {
    newRecords.push({
      kind: 'sales',
      label: `最高売上新記録 ${state.todaySales.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && operatingProfit > 0 && (prevRec.bestNetProfit === null || operatingProfit > prevRec.bestNetProfit)) {
    newRecords.push({
      kind: 'profit',
      label: `最高もうけ新記録 +${operatingProfit.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && operatingProfit < 0 && (prevRec.worstNetDeficit === null || operatingProfit < prevRec.worstNetDeficit)) {
    newRecords.push({
      kind: 'deficit',
      label: `最大赤字記録更新 ${operatingProfit.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && prevRec.bestVisitors !== null && state.todayVisitors > prevRec.bestVisitors) {
    newRecords.push({
      kind: 'visitors',
      label: `最多来店新記録 ${state.todayVisitors}人`,
    });
  }

  const nextDailyRecords = {
    bestSalesGold:
      prevRec.bestSalesGold === null
        ? state.todaySales
        : Math.max(prevRec.bestSalesGold, state.todaySales),
    bestNetProfit:
      operatingProfit > 0
        ? prevRec.bestNetProfit === null
          ? operatingProfit
          : Math.max(prevRec.bestNetProfit, operatingProfit)
        : prevRec.bestNetProfit,
    worstNetDeficit:
      operatingProfit < 0
        ? prevRec.worstNetDeficit === null
          ? operatingProfit
          : Math.min(prevRec.worstNetDeficit, operatingProfit)
        : prevRec.worstNetDeficit,
    bestVisitors:
      prevRec.bestVisitors === null
        ? state.todayVisitors
        : Math.max(prevRec.bestVisitors, state.todayVisitors),
  };

  const nextDailyHistory = [
    ...prevHistory,
    {
      dateLabel: closingDateLabel,
      salesGold: state.todaySales,
      netProfit: operatingProfit,
      visitors: state.todayVisitors,
    },
  ].slice(-7);

  const report: DailyReport = {
    dateLabel: closingDateLabel,
    visitors: state.todayVisitors,
    buyers: state.todayBuyers,
    soldQty: state.todaySoldQty,
    salesGold: state.todaySales,
    maintenanceCost: maintenance,
    netProfit: operatingProfit,
    operatingProfit,
    purchaseCost: todayPurchaseCost,
    finalNetProfit,
    topItems: todayTopItems,
    avgSpendPerBuyer,
    rank,
    rankTag,
    maintenanceDiscountPct,
    monthlyNetProfit,
    gainedExp: baseExp,
    leveledUpTo: level > state.level ? level : null,
    notes,
    newRecords,
    expiredItems: expRes.expiredItems,
    expiredQty: expRes.totalExpiredQty,
    expiredValueGold: expRes.totalExpiredValue,
    autoProcessedItems: autoProcOutputs.map((o) => ({
      itemId: o.itemId,
      name: SPEC_ITEM_MAP[o.itemId]?.name ?? '商品',
      qty: o.qty,
      ...(o.bonusQty && o.bonusQty > 0 ? { bonusQty: o.bonusQty } : {}),
    })),
  };

  const nextMorningState: GameState = {
    ...state,
    year,
    month,
    day,
    timeMinutes: OPEN_DAY_MINUTES,
    gold,
    bankDeposit,
    debt,
    hp: maxHp,
    maxHp,
    fame,
    tech,
    popularity,
    feverDays,
    dirt,
    exp,
    level,
    firuInjuryDays,
    sioInjuryDays,
    guildPoints,
    tournamentEntered,
    hasLotteryTicket,
    discoveredItemIds,
    synthesizedItemIds,
    triggeredEventIds,
    isRunning: false,
    morningGold: gold,
    todaySales: 0,
    todaySoldQty: 0,
    todayVisitors: 0,
    todayBuyers: 0,
    todaySynthesized: 0,
    totalSynthesized,
    todayPurchaseCost: autoRestockTotalCost,
    todayItemSales: {},
    itemDailySalesHistory: (() => {
      const nextHist: Record<number, number[]> = { ...(state.itemDailySalesHistory ?? {}) };
      const trackedIds = new Set<number>();
      for (let i = 0; i < state.shelfCount; i++) {
        const sid = state.shelfSlots[i];
        if (sid !== null && sid !== undefined) trackedIds.add(sid);
      }
      for (const k of Object.keys(state.todayItemSales ?? {})) {
        const id = Number(k);
        if (Number.isInteger(id) && id > 0) trackedIds.add(id);
      }
      for (const id of trackedIds) {
        const qty = Math.max(0, state.todayItemSales?.[id]?.qty ?? 0);
        const prev = Array.isArray(nextHist[id]) ? nextHist[id] : [];
        nextHist[id] = [...prev, qty].slice(-30);
      }
      return nextHist;
    })(),
    monthlySalesGold: nextMonthlySalesGold,
    monthlyMaintenanceCost: nextMonthlyMaintenanceCost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + autoRestockTotalCost,
    monthlySoldQty: nextMonthlySoldQty,
    monthlyVisitors: nextMonthlyVisitors,
    monthlyBuyers: nextMonthlyBuyers,
    monthlyDaysCount: nextMonthlyDaysCount,
    monthlyBestDaySales: nextMonthlyBestDaySales,
    monthlyBestDayLabel: nextMonthlyBestDayLabel,
    monthlyExpiredQty: (state.monthlyExpiredQty ?? 0) + expRes.totalExpiredQty,
    monthlyExpiredValueGold: (state.monthlyExpiredValueGold ?? 0) + expRes.totalExpiredValue,
    monthlyCleanAwardEligible,
    monthlyNetProfit,
    lastMonthNetProfit,
    lastDailyReport: report,
    dailyHistory: nextDailyHistory,
    dailyRecords: nextDailyRecords,
    pendingLevelUp,
    lastMorningAnimalNote,
    lastMorningExpiredNote,
    inventory,
    inventoryBatches: reconcileInventoryBatches(inventoryBatches, inventory),
    marketStocks,
    newspaperSubscribed,
    newspaperDailyQty,
    newspaperContractDaysLeft,
    townMessage: summary,
  };
  const areaCheck = checkAreaUnlocks(nextMorningState);
  let workingState = areaCheck.nextState;
  const extraNotes: string[] = [];
  if (areaCheck.newlyUnlockedNames.length > 0) {
    extraNotes.push(`★新探索地「${areaCheck.newlyUnlockedNames.join('・')}」の地図を入手・解放！`);
  }

  // Progress active expeditions (Firu & Sio) overnight; resolve & return when daysRemaining hits 0!
  for (const expKey of ['firu', 'sio'] as const) {
    const mission = expKey === 'firu' ? workingState.firuMission : workingState.sioMission;
    if (!mission) continue;
    const rem = mission.daysRemaining - 1;
    if (rem > 0) {
      const updated = { ...mission, daysRemaining: rem };
      workingState =
        expKey === 'firu'
          ? { ...workingState, firuMission: updated }
          : { ...workingState, sioMission: updated };
      extraNotes.push(
        `${expKey === 'firu' ? 'フィル' : 'シオ'}は「${mission.areaName}」探索中（あと${rem}日）`
      );
    } else {
      // Clear mission first, then resolve expedition / training / boss challenge & queue interactive report!
      const cleared =
        expKey === 'firu'
          ? { ...workingState, firuMission: null }
          : { ...workingState, sioMission: null };
      if (mission.mode === 'train') {
        const tr = resolveTrainingReturn(cleared, expKey, mission.trainingCourseId ?? 'basic', rng);
        workingState = {
          ...tr.nextState,
          pendingExpeditionReports: [
            ...(tr.nextState.pendingExpeditionReports ?? []),
            tr.report,
          ],
        };
        extraNotes.push(tr.nextState.townMessage);
      } else if (mission.mode === 'boss') {
        const br = resolveBossChallengeReturn(cleared, expKey, mission.areaId, rng);
        workingState = {
          ...br.nextState,
          pendingExpeditionReports: [
            ...(br.nextState.pendingExpeditionReports ?? []),
            br.report,
          ],
        };
        extraNotes.push(br.nextState.townMessage);
      } else {
        const outcome = runExploration(cleared, expKey, mission.areaId, mission.targetDropKey, rng);
        const reportEntry: ExpeditionReturnReport = {
          id: `exp_${expKey}_${workingState.year}_${workingState.month}_${workingState.day}_${mission.areaId}`,
          explorer: expKey,
          areaId: mission.areaId,
          areaName: mission.areaName,
          targetDropKey: mission.targetDropKey,
          succeeded: outcome.succeeded,
          foundItemId: outcome.foundItemId,
          foundItemName: outcome.foundItemName,
          qty: outcome.qty,
          newlyDiscovered: outcome.newlyDiscovered,
          lvUp: outcome.lvUp,
          injured: outcome.injured,
          summaryMessage: outcome.nextState.townMessage,
          mode: 'explore',
          monsterName: outcome.monsterName,
          battleWon: outcome.battleWon,
          bonusItemId: outcome.bonusItemId,
          bonusItemName: outcome.bonusItemName,
          bonusQty: outcome.bonusQty,
          expGained: outcome.expGained,
          medicalCost: outcome.medicalCost,
          injuryDays: outcome.injuryDays,
        };
        workingState = {
          ...outcome.nextState,
          pendingExpeditionReports: [
            ...(outcome.nextState.pendingExpeditionReports ?? []),
            reportEntry,
          ],
        };
        extraNotes.push(outcome.nextState.townMessage);

        // Auto-enter Boss Battle immediately when ALL items in this area are discovered!
        const bossAlreadyDefeated = (workingState.defeatedBossAreaIds ?? []).includes(mission.areaId);
        if (
          outcome.newlyDiscovered &&
          !bossAlreadyDefeated &&
          AREA_BOSS_MAP[mission.areaId] &&
          isAreaBossUnlocked(workingState, mission.areaId)
        ) {
          const bossRes = resolveBossChallengeReturn(workingState, expKey, mission.areaId, rng);
          const autoBossReport: ExpeditionReturnReport = {
            ...bossRes.report,
            id: `autoboss_${expKey}_${workingState.year}_${workingState.month}_${workingState.day}_${mission.areaId}`,
            summaryMessage: `全アイテム発見！そのままボス「${bossRes.report.monsterName ?? ''}」戦に突入！ ${bossRes.report.summaryMessage}`,
          };
          workingState = {
            ...bossRes.nextState,
            pendingExpeditionReports: [
              ...(bossRes.nextState.pendingExpeditionReports ?? []),
              autoBossReport,
            ],
          };
          extraNotes.push(autoBossReport.summaryMessage);
        }
      }
    }
  }

  if (extraNotes.length > 0) {
    workingState = {
      ...workingState,
      lastDailyReport: {
        ...report,
        notes: [...report.notes, ...extraNotes],
      },
      townMessage: `${summary} ${extraNotes[extraNotes.length - 1]}`,
    };
  }

  // Trigger full Monthly Meeting ONLY at end of month (Day 30 -> next month Day 1)
  if (isMonthEndClosing) {
    workingState = buildMonthlyReportAndApplyGoal(workingState, closingMonthLabel);
  }

  return workingState;
}

function buildMonthlyReportAndApplyGoal(
  state: GameState,
  labelOverride?: string
): GameState {
  const goalStageBefore = Math.max(0, state.goalStage ?? 0);
  let goalStageAfter = goalStageBefore;
  let nextGold = state.gold;
  let nextFame = state.fame;
  let nextTech = state.tech;
  const nextMarketStocks = { ...state.marketStocks };
  const nextUnlockedAreas = new Set(state.unlockedAreaIds ?? ['cape']);

  const clearedGoals: ClearedGoalSummary[] = [];
  const unlockedMarketItems: MonthlyReportData['unlockedMarketItems'] = [];
  const unlockedFeatures: string[] = [];
  let totalRewardGold = 0;
  let totalRewardFame = 0;
  let totalRewardTech = 0;

  // Evaluate & batch-clear ALL goals met at month end!
  let safety = 0;
  while (safety < SHOP_GOALS.length) {
    safety++;
    const tempState: GameState = {
      ...state,
      gold: nextGold,
      fame: nextFame,
      tech: nextTech,
      goalStage: goalStageAfter,
    };
    const ev = evaluateGoalProgress(tempState);
    if (ev.allCompleted || !ev.isCleared || !ev.currentGoal) break;
    const g = ev.currentGoal;
    goalStageAfter = g.stage;
    nextGold += g.rewardGold;
    nextFame += g.rewardFame;
    nextTech += g.rewardTech;
    totalRewardGold += g.rewardGold;
    totalRewardFame += g.rewardFame;
    totalRewardTech += g.rewardTech;
    clearedGoals.push({
      stage: g.stage,
      title: g.title,
      rewardGold: g.rewardGold,
      rewardFame: g.rewardFame,
      rewardTech: g.rewardTech,
    });
    const cap = getMarketDailyStockCap(goalStageAfter);
    for (const m of g.marketUnlocks) {
      const def = SPEC_ITEM_MAP[m.itemId];
      nextMarketStocks[m.itemId] = cap;
      unlockedMarketItems.push({
        itemId: m.itemId,
        name: m.name,
        buyPrice: getEffectiveMarketBuyPrice(m.itemId, m.buyPrice),
        sellPrice: def?.price ?? m.buyPrice,
        icon: def?.icon ?? './assets/game/icons_px/coin_gold.png',
      });
    }
    unlockedFeatures.push(...g.featureUnlocks);
    if (g.unlockAreaIds) {
      for (const a of g.unlockAreaIds) nextUnlockedAreas.add(a);
    }
  }

  const goalCleared = clearedGoals.length > 0;
  const salesGold = state.monthlySalesGold ?? 0;
  const maintenanceCost = state.monthlyMaintenanceCost ?? 0;
  const purchaseCost = state.monthlyPurchaseCost ?? 0;
  const operatingProfit = salesGold - maintenanceCost;
  const finalNetProfit = salesGold - maintenanceCost - purchaseCost;
  const soldQty = state.monthlySoldQty ?? 0;
  const visitors = state.monthlyVisitors ?? 0;
  const buyers = state.monthlyBuyers ?? 0;
  const daysCount = Math.max(1, state.monthlyDaysCount ?? (state.day || 1));
  const bestDaySales = state.monthlyBestDaySales ?? 0;
  const bestDayLabel = state.monthlyBestDayLabel ?? '';
  const topItems = buildTopItemSummaries(state.monthlyItemSales ?? {}, 3);
  const recommendations = buildMonthlyRecommendations(
    { ...state, goalStage: goalStageAfter },
    topItems,
    salesGold,
    maintenanceCost
  );

  // Per-item profit & profit margin analytics
  const itemMargins: ItemMarginSummary[] = [];
  let sumEstimatedCostGold = 0;
  for (const [idStr, entry] of Object.entries(state.monthlyItemSales ?? {})) {
    const itemId = Number(idStr);
    const qty = entry?.qty ?? 0;
    const itemSales = entry?.gold ?? 0;
    if (!Number.isFinite(itemId) || qty <= 0) continue;
    const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
    if (!def) continue;
    const { unitCost, source } = getEstimatedItemUnitCost(state, itemId);
    const costGold = unitCost * qty;
    sumEstimatedCostGold += costGold;
    const profitGold = itemSales - costGold;
    const unitSellPrice = Math.round(itemSales / qty);
    const unitProfit = Math.round(profitGold / qty);
    const marginPct = itemSales > 0 ? Math.round((profitGold / itemSales) * 1000) / 10 : 0;
    itemMargins.push({
      itemId,
      name: def.name,
      icon: def.icon,
      qty,
      salesGold: itemSales,
      unitSellPrice,
      unitCost,
      costSource: source,
      costGold,
      profitGold,
      unitProfit,
      marginPct,
    });
  }
  itemMargins.sort((a, b) => b.profitGold - a.profitGold || b.marginPct - a.marginPct);

  const grossProfitGold = salesGold - sumEstimatedCostGold;
  const grossMarginPct = salesGold > 0 ? Math.round((grossProfitGold / salesGold) * 1000) / 10 : 0;
  const netMarginPct = salesGold > 0 ? Math.round((finalNetProfit / salesGold) * 1000) / 10 : 0;
  const buyerRatePct = visitors > 0 ? Math.round((buyers / visitors) * 1000) / 10 : 0;
  const avgCustomerSpend = buyers > 0 ? Math.round(salesGold / buyers) : 0;
  const overallGrade: 'S' | 'A' | 'B' | 'C' =
    finalNetProfit >= 20000 && netMarginPct >= 40
      ? 'S'
      : finalNetProfit >= 5000 && netMarginPct >= 22
        ? 'A'
        : finalNetProfit >= 0
          ? 'B'
          : 'C';

  // Stockout opportunity loss analytics
  const stockoutItems: StockoutItemSummary[] = [];
  let stockoutTotalTimes = 0;
  let stockoutTotalQty = 0;
  let stockoutLostSalesGold = 0;
  let stockoutLostProfitGold = 0;
  for (const [idStr, st] of Object.entries(state.monthlyStockoutStats ?? {})) {
    const itemId = Number(idStr);
    if (!st || st.missedQty <= 0) continue;
    const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
    if (!def) continue;
    stockoutTotalTimes += st.missedTimes;
    stockoutTotalQty += st.missedQty;
    stockoutLostSalesGold += st.missedSalesGold;
    stockoutLostProfitGold += st.missedProfitGold;

    const avgDailyMiss = Math.max(1, Math.ceil(st.missedQty / daysCount));
    const sold = state.soldCounts[itemId] ?? 0;
    const isProc = isProcessedProduct(itemId);
    let actionHint = '在庫を多めに並べておこう！';
    if (isProc) {
      actionHint = '「自動加工」に登録して毎晩作ろう！';
    } else if (sold >= AUTO_RESTOCK_UNLOCK_SOLD) {
      actionHint = `自動仕入をあと+${avgDailyMiss * 2}個ほど増やそう！`;
    } else if (getMarketEntryForItem(state, itemId)) {
      actionHint = `あと${Math.max(1, AUTO_RESTOCK_UNLOCK_SOLD - sold)}個売って自動仕入を解放！`;
    } else {
      actionHint = '探索・牧場でコツコツ補充しよう！';
    }
    stockoutItems.push({
      itemId,
      name: def.name,
      icon: def.icon,
      missedTimes: st.missedTimes,
      missedQty: st.missedQty,
      missedSalesGold: st.missedSalesGold,
      missedProfitGold: st.missedProfitGold,
      actionHint,
    });
  }
  stockoutItems.sort(
    (a, b) => b.missedProfitGold - a.missedProfitGold || b.missedQty - a.missedQty
  );

  // Original Lemuore Clean Award (getsumatu.html): dirt kept < 25 across Days 1-29 => Tico Lv+1!
  const cleanAwardWon = (state.monthlyCleanAwardEligible ?? true) && state.dirt < 25;
  let nextLevel = state.level;
  let nextMaxHp = state.maxHp;
  if (cleanAwardWon) {
    nextLevel += 1;
    nextMaxHp += 5;
    nextFame += 2;
    nextTech += 1;
  }

  const monthLabel = labelOverride ?? `${state.year}年目 ${state.month}月`;
  const report: MonthlyReportData = {
    id: `mr_${state.year}_${state.month}_${state.day}_${goalStageAfter}`,
    monthLabel,
    isInterim: false,
    salesGold,
    maintenanceCost,
    operatingProfit,
    purchaseCost,
    finalNetProfit,
    soldQty,
    visitors,
    buyers,
    daysCount,
    bestDaySales,
    bestDayLabel,
    topItems,
    recommendations,
    goalStageBefore,
    goalStageAfter,
    goalCleared,
    clearedGoalTitle: clearedGoals.length > 0 ? clearedGoals.map((g) => g.title).join('・') : null,
    clearedGoals,
    unlockedMarketItems,
    unlockedFeatures,
    rewardGold: totalRewardGold,
    rewardFame: totalRewardFame,
    rewardTech: totalRewardTech,
    netMarginPct,
    grossProfitGold,
    grossMarginPct,
    buyerRatePct,
    avgCustomerSpend,
    overallGrade,
    itemMargins,
    stockoutTotalTimes,
    stockoutTotalQty,
    stockoutLostSalesGold,
    stockoutLostProfitGold,
    stockoutItems,
    expiredTotalQty: state.monthlyExpiredQty ?? 0,
    expiredTotalValueGold: state.monthlyExpiredValueGold ?? 0,
    cleanAwardWon,
  };

  return {
    ...state,
    gold: nextGold,
    fame: nextFame,
    tech: nextTech,
    level: nextLevel,
    maxHp: nextMaxHp,
    goalStage: goalStageAfter,
    marketStocks: nextMarketStocks,
    unlockedAreaIds: Array.from(nextUnlockedAreas),
    pendingMonthlyReport: report,
    lastMonthlyReport: report,
    monthlySalesGold: 0,
    monthlyMaintenanceCost: 0,
    monthlyPurchaseCost: 0,
    monthlySoldQty: 0,
    monthlyVisitors: 0,
    monthlyBuyers: 0,
    monthlyDaysCount: 0,
    monthlyBestDaySales: 0,
    monthlyBestDayLabel: '',
    monthlyItemSales: {},
    monthlyStockoutStats: {},
    monthlyExpiredQty: 0,
    monthlyExpiredValueGold: 0,
    monthlyCleanAwardEligible: true,
    townMessage: goalCleared
      ? `月末会議で ${clearedGoals.length}件の目標を達成！報酬+${totalRewardGold.toLocaleString()}G＆新商品が入荷しました！${cleanAwardWon ? ' ★清掃賞でLv+1！' : ''}`
      : `${monthLabel}の月末経営会議を開きました。${cleanAwardWon ? ' ★清掃賞でLv+1！' : ''}`,
  };
}

export function completeMonthlyMeeting(state: GameState, policy: MonthlyPolicyId): GameState {
  const nextPolicy = policy === 'none' ? state.monthlyPolicy : policy;
  let nextPopularity = state.popularity;
  let nextDirt = state.dirt;
  let policyNote = '';

  if (policy === 'aggressive') {
    nextPopularity = Math.min(100, nextPopularity + 12);
    policyNote = '来月の方針「積極販売」に決定！（人気+12 / 来客魅力+8・まとめ買いUP）';
  } else if (policy === 'alchemy') {
    policyNote = '来月の方針「錬金研究」に決定！（加工成功率+10%＆加工での獲得EXPアップ！）';
  } else if (policy === 'saving') {
    nextDirt = Math.max(0, nextDirt - 10);
    policyNote = '来月の方針「堅実節約」に決定！（汚れ-10 / 維持費15%OFF・探索収穫+15%）';
  }

  return {
    ...state,
    pendingMonthlyReport: null,
    monthlyPolicy: nextPolicy,
    popularity: nextPopularity,
    dirt: nextDirt,
    townMessage: policyNote || '月末経営会議を終えました。来月も頑張りましょう！',
  };
}

export function cancelExploration(state: GameState, explorer: ExplorerId): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  return {
    ...state,
    ...(explorer === 'firu' ? { firuMission: null } : { sioMission: null }),
    townMessage: `${explorerName}の探索を中止しました。`,
  };
}

export function advanceClockTick(
  state: GameState,
  stepMinutes = 10,
  rng: () => number = Math.random
): { nextState: GameState; event: 'none' | 'opened' | 'closed_shop' | 'day_end' } {
  const prevMinutes = state.timeMinutes;
  const nextMinutes = prevMinutes + stepMinutes;

  // 10:00 (600m): Shop opens!
  if (prevMinutes < SHOP_OPEN_MINUTES && nextMinutes >= SHOP_OPEN_MINUTES) {
    return {
      event: 'opened',
      nextState: {
        ...state,
        timeMinutes: SHOP_OPEN_MINUTES,
        townMessage: '10:00 開店しました！（営業時間 10:00〜18:00）',
      },
    };
  }

  // 18:00 (1080m): Shop closes -> smoothly enters Night Time (18:00 - 24:00) and auto-sleeps at 24:00
  if (prevMinutes < SHOP_CLOSE_MINUTES && nextMinutes >= SHOP_CLOSE_MINUTES) {
    return {
      event: 'closed_shop',
      nextState: {
        ...state,
        timeMinutes: SHOP_CLOSE_MINUTES,
        townMessage: '18:00 閉店しました！夜時間に入ります（24:00で自動的に就寝・収支報告になります）。',
      },
    };
  }

  // 24:00 (1440m): Midnight -> *jikangire daily settlement & next morning 08:00
  if (nextMinutes >= DAY_END_MINUTES) {
    return {
      event: 'day_end',
      nextState: closeDayAndStartNextMorning(state, rng),
    };
  }

  return {
    event: 'none',
    nextState: {
      ...state,
      timeMinutes: nextMinutes,
    },
  };
}

export function buyFromMarket(state: GameState, itemId: number, qty: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '市場は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const mDef = getAvailableMarketItems(state).find((m) => m.itemId === itemId);
  if (!mDef || qty <= 0) return state;
  if (!canHoldItemType(state, itemId)) {
    const maxTypes = state.maxItemTypes ?? 6;
    return {
      ...state,
      townMessage: `倉庫の種類枠がいっぱいです（${maxTypes}種類まで）！「大工」で種類枠を増築するか、不要な商品を捨ててください。`,
    };
  }
  const mStock = state.marketStocks[itemId] ?? 0;
  const free = getFreeInventory(state);
  const actualQty = Math.min(qty, mStock, free);
  if (free <= 0) {
    return { ...state, townMessage: '倉庫がいっぱいです！「大工」で容量を拡張しましょう。' };
  }
  if (mStock <= 0) {
    return { ...state, townMessage: `市場の「${mDef.name}」は本日売り切れです。` };
  }
  const cost = mDef.buyPrice * actualQty;
  if (state.gold < cost) {
    return { ...state, townMessage: `所持金が足りません（必要：${cost.toLocaleString()} G）。` };
  }
  const nextInventory = {
    ...state.inventory,
    [itemId]: (state.inventory[itemId] ?? 0) + actualQty,
  };
  const autoShelf = autoPlaceOnEmptyShelfSlots(state.shelfSlots, state.shelfCount, [itemId]);
  const placedNote =
    autoShelf.placedSlots.length > 0
      ? `（棚${autoShelf.placedSlots[0].slotIndex + 1}に自動配置）`
      : '';
  return {
    ...state,
    gold: state.gold - cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + cost,
    discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, itemId),
    shelfSlots: autoShelf.nextSlots,
    inventory: nextInventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
    marketStocks: {
      ...state.marketStocks,
      [itemId]: mStock - actualQty,
    },
    townMessage: `市場で「${mDef.name}」を${actualQty}個仕入れました（-${cost.toLocaleString()} G）${placedNote}。`,
  };
}

export function buyAllFromMarket(
  state: GameState,
  itemIds: number[],
  qtyPerItem: number | 'max'
): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '市場は19:00で閉店しました（明日08:00から仕入れできます）。' };
  }
  const availableMap = new Map(getAvailableMarketItems(state).map((m) => [m.itemId, m]));
  let gold = state.gold;
  const inventory = { ...state.inventory };
  const marketStocks = { ...state.marketStocks };
  let discoveredItemIds = [...(state.discoveredItemIds ?? [])];
  const maxTypes = state.maxItemTypes ?? 6;
  let currentTypes = Object.values(inventory).filter((n) => (n || 0) > 0).length;
  let free = getFreeInventory(state);

  let boughtKinds = 0;
  let boughtTotalQty = 0;
  let totalCost = 0;
  let skippedType = 0;
  let skippedGold = 0;
  let skippedSpace = 0;
  const boughtItemIds: number[] = [];

  for (const itemId of itemIds) {
    const mDef = availableMap.get(itemId);
    if (!mDef) continue;
    const mStock = marketStocks[itemId] ?? 0;
    if (mStock <= 0) continue;
    if (free <= 0) {
      skippedSpace += 1;
      continue;
    }
    const isNewType = (inventory[itemId] ?? 0) <= 0;
    if (isNewType && currentTypes >= maxTypes) {
      skippedType += 1;
      continue;
    }
    const want = qtyPerItem === 'max' ? mStock : Math.max(1, qtyPerItem);
    const affordable = mDef.buyPrice > 0 ? Math.floor(gold / mDef.buyPrice) : 0;
    const actualQty = Math.min(want, mStock, free, affordable);
    if (actualQty <= 0) {
      if (affordable <= 0) skippedGold += 1;
      continue;
    }
    const cost = mDef.buyPrice * actualQty;
    gold -= cost;
    free -= actualQty;
    if (isNewType) currentTypes += 1;
    inventory[itemId] = (inventory[itemId] ?? 0) + actualQty;
    marketStocks[itemId] = mStock - actualQty;
    discoveredItemIds = addDiscoveredItem(discoveredItemIds, itemId);
    boughtKinds += 1;
    boughtTotalQty += actualQty;
    totalCost += cost;
    boughtItemIds.push(itemId);
  }

  if (boughtTotalQty <= 0) {
    const reason =
      skippedSpace > 0
        ? '倉庫がいっぱいです！「大工」で容量を拡張してください。'
        : skippedType > 0
          ? `倉庫の種類枠（${maxTypes}種類）がいっぱいです！`
          : skippedGold > 0
            ? '所持金が足りません。'
            : '購入できる在庫がありません。';
    return { ...state, townMessage: `一括購入できませんでした：${reason}` };
  }

  const autoShelf = autoPlaceOnEmptyShelfSlots(state.shelfSlots, state.shelfCount, boughtItemIds);
  const placedNote =
    autoShelf.placedSlots.length > 0
      ? `（空き棚に${autoShelf.placedSlots.length}品を自動配置）`
      : '';

  return {
    ...state,
    gold,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + totalCost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + totalCost,
    discoveredItemIds,
    shelfSlots: autoShelf.nextSlots,
    inventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, inventory),
    marketStocks,
    townMessage: `市場で ${boughtKinds}品（計 ${boughtTotalQty}個）をまとめて仕入れました（-${totalCost.toLocaleString()} G）${placedNote}！`,
  };
}

export function buyFromEncyclopedia(
  state: GameState,
  itemId: number,
  qty: number | 'max'
): GameState {
  const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
  if (!def) return state;
  const sold = state.soldCounts[itemId] ?? 0;
  if (sold < ENCYCLOPEDIA_BUY_UNLOCK_SOLD) {
    return {
      ...state,
      townMessage: `「${def.name}」は累計${ENCYCLOPEDIA_BUY_UNLOCK_SOLD}個販売すると図鑑から再仕入れできます（現在 ${sold}/${ENCYCLOPEDIA_BUY_UNLOCK_SOLD}個）。`,
    };
  }
  const unitCost = getDirectWholesaleUnitPrice(state, itemId);
  if (unitCost <= 0) return state;
  if (!canHoldItemType(state, itemId)) {
    const maxTypes = state.maxItemTypes ?? 6;
    return {
      ...state,
      townMessage: `倉庫の種類枠がいっぱいです（${maxTypes}種類まで）！「大工」で種類枠を増築するか、不要な商品を捨ててください。`,
    };
  }
  const free = getFreeInventory(state);
  if (free <= 0) {
    return {
      ...state,
      townMessage: '倉庫がいっぱいです！「大工」で容量を拡張しましょう。',
    };
  }
  const affordable = Math.floor(state.gold / unitCost);
  let actualQty = 0;
  if (qty === 'max') {
    if (affordable <= 0) {
      return {
        ...state,
        townMessage: `所持金が足りません（1個あたり ${unitCost.toLocaleString()} G）。`,
      };
    }
    actualQty = Math.min(free, affordable);
  } else {
    if (qty <= 0) return state;
    actualQty = Math.min(qty, free);
    const requiredCost = unitCost * actualQty;
    if (state.gold < requiredCost) {
      return {
        ...state,
        townMessage: `所持金が足りません（必要：${requiredCost.toLocaleString()} G）。`,
      };
    }
  }
  if (actualQty <= 0) return state;
  const cost = unitCost * actualQty;
  const nextInventory = {
    ...state.inventory,
    [itemId]: (state.inventory[itemId] ?? 0) + actualQty,
  };
  const autoShelf = autoPlaceOnEmptyShelfSlots(state.shelfSlots, state.shelfCount, [itemId]);
  const placedNote =
    autoShelf.placedSlots.length > 0
      ? `（棚${autoShelf.placedSlots[0].slotIndex + 1}に自動配置）`
      : '';
  return {
    ...state,
    gold: state.gold - cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + cost,
    discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, itemId),
    shelfSlots: autoShelf.nextSlots,
    inventory: nextInventory,
    inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
    townMessage: `図鑑から「${def.name}」を${actualQty}個再仕入れしました（-${cost.toLocaleString()} G）${placedNote}。`,
  };
}

export function getMaxFeasibleProcessCount(
  state: GameState,
  stock: number,
  requiredInput = 1
): number {
  if (requiredInput <= 0 || requiredInput >= 999) return 0;
  const maxByStock = Math.floor(stock / requiredInput);
  if (maxByStock <= 0) return 0;
  const requested = getBatchAttemptCount(maxByStock, state.processBatchSize ?? 1);
  const hpPerInput = Math.max(1, Math.round(4 * getProcessHpMultiplier(state)));
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * hpPerInput));
  const maxByTime = Math.floor(Math.max(0, DAY_END_MINUTES - state.timeMinutes) / (requiredInput * 2));
  return Math.max(0, Math.min(requested, maxByStock, maxByHp, maxByTime));
}

const TECH_EXP_PER_LEVEL = 25;

export function performProcessing(
  state: GameState,
  itemId: number,
  rng: () => number = Math.random
): { nextState: GameState; succeeded: boolean } {
  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return { nextState: state, succeeded: false };
  const outDef = SPEC_ITEM_MAP[def.processingOutputId];
  if (!outDef) return { nextState: state, succeeded: false };
  const alreadyKnown = isProcessedOutputRevealed(state, outDef.id);
  const displayOutName = alreadyKnown ? outDef.name : '？？？';

  const lock = getProcessingLockStatus(state, itemId);
  if (lock.locked) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `「${displayOutName}」（${lock.rankLabel}）は加工できません`,
        processMessageLine2: lock.message,
      },
    };
  }

  const { requiredInput, successRate, impossible } = getProcessSpec(def, state.tech, state);
  if (impossible) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `現在の技術力(${state.tech})では加工できません…`,
        processMessageLine2: `もっと技術力を上げると「${displayOutName}」に挑戦できます！`,
      },
    };
  }

  const stock = state.inventory[itemId] ?? 0;
  const maxByStock = Math.floor(stock / requiredInput);
  if (maxByStock <= 0) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `「${def.name}」の在庫が足りません…`,
        processMessageLine2: `1回の加工に${requiredInput}個必要（所持 ${stock}個 / 技術が上がると必要数減）`,
      },
    };
  }

  const requestedAttempts = getBatchAttemptCount(maxByStock, state.processBatchSize ?? 1);
  const hpPerInput = Math.max(1, Math.round(4 * getProcessHpMultiplier(state)));
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * hpPerInput));
  const maxByTime = Math.floor(Math.max(0, DAY_END_MINUTES - state.timeMinutes) / (requiredInput * 2));
  const attempts = Math.min(requestedAttempts, maxByStock, maxByHp, maxByTime);
  if (attempts <= 0) {
    if (maxByHp <= 0) {
      return {
        succeeded: false,
        nextState: {
          ...state,
          processMessageLine1: `加工するだけのHPが足りません…`,
          processMessageLine2: `必要HP:${requiredInput * hpPerInput + 1}以上（現在 ${state.hp}/${state.maxHp}）`,
        },
      };
    }
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: '24:00を過ぎるため加工できません…',
        processMessageLine2: `必要時間:${requiredInput * 2}分以上（現在 ${formatTimeJa(state.timeMinutes)}）`,
      },
    };
  }
  const clampedNote =
    attempts < requestedAttempts
      ? maxByHp <= maxByTime
        ? `（HP限界で${attempts}回まで）`
        : `（24時限界で${attempts}回まで）`
      : '';
  const consumedInput = attempts * requiredInput;
  const hpCost = consumedInput * hpPerInput;
  const timeCost = consumedInput * 2;
  let successCount = 0;
  for (let i = 0; i < attempts; i++) {
    if (rng() * 100 < successRate) successCount += 1;
  }

  // Tech no longer inflates from crafting — only level-up & special boss/goal rewards raise tech!
  const nextTime = state.timeMinutes + timeCost;
  const nextHp = Math.max(1, state.hp - hpCost);

  if (!canFitProcessedOutput(state, itemId, outDef.id, consumedInput)) {
    const maxTypes = state.maxItemTypes ?? 6;
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `新規商品「${displayOutName}」を入れる種類枠がありません（${maxTypes}種まで）`,
        processMessageLine2: '所持中の完成品になる加工や素材を使い切る加工なら実行可／大工で種類枠を増築できます。',
        townMessage: `種類枠がいっぱいで新規商品「${displayOutName}」を加工できません（${maxTypes}種まで）。`,
      },
    };
  }

  const nextInventory = {
    ...state.inventory,
    [itemId]: Math.max(0, stock - consumedInput),
  };
  if (successCount > 0) {
    nextInventory[outDef.id] = (nextInventory[outDef.id] ?? 0) + successCount;
  }

  if (successCount > 0) {
    const outExpiry = getItemExpiryInfo(outDef.id);
    const outExpiryNote = outExpiry.kind !== 'none' ? `・${outExpiry.label}${outExpiry.maxDays}日` : '';
    const nextSynthesizedItemIds = alreadyKnown
      ? (state.synthesizedItemIds ?? [])
      : [...(state.synthesizedItemIds ?? []), outDef.id];
    const firstPrefix = alreadyKnown ? '' : '★初加工！';
    const firstSuffix = alreadyKnown ? '' : '（全情報が解放されました！）';
    return {
      succeeded: true,
      nextState: {
        ...state,
        hp: nextHp,
        timeMinutes: nextTime,
        discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, outDef.id),
        synthesizedItemIds: nextSynthesizedItemIds,
        inventory: nextInventory,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
        totalSynthesized: state.totalSynthesized + successCount,
        todaySynthesized: (state.todaySynthesized ?? 0) + successCount,
        processMessageLine1: `${firstPrefix}「${outDef.name}」が${successCount}/${attempts}個完成！（消費${consumedInput}個 / +${timeCost}分 / HP-${hpCost}${outExpiryNote}）${firstSuffix}`,
        processMessageLine2: clampedNote
          ? `${clampedNote} 加工するとレベルが上がりやすく技術力も伸びます！`
          : `成功率${successRate}%・失敗${attempts - successCount}回（今晩EXP+${successCount * (state.monthlyPolicy === 'alchemy' ? 5 : 3)}）`,
      },
    };
  }

  return {
    succeeded: false,
    nextState: {
      ...state,
      hp: nextHp,
      timeMinutes: nextTime,
      inventory: nextInventory,
      inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
      processMessageLine1: `加工失敗…「${def.name}」${consumedInput}個を失った（+${timeCost}分 / HP-${hpCost}）`,
      processMessageLine2: `成功率${successRate}%でした（レベルアップで技術力を上げよう！）`,
    },
  };
}

export function depositToBank(state: GameState, amount: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '銀行は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const actual = Math.min(state.gold, Math.max(0, Math.floor(amount)));
  if (actual <= 0) return { ...state, townMessage: '預けられる所持金がありません。' };
  return {
    ...state,
    gold: state.gold - actual,
    bankDeposit: state.bankDeposit + actual,
    townMessage: `銀行に ${actual.toLocaleString()} G 預け入れました。`,
  };
}

export function withdrawFromBank(state: GameState, amount: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '銀行は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const actual = Math.min(state.bankDeposit, Math.max(0, Math.floor(amount)));
  if (actual <= 0) return { ...state, townMessage: '引き出せる預金がありません。' };
  return {
    ...state,
    gold: state.gold + actual,
    bankDeposit: state.bankDeposit - actual,
    townMessage: `銀行から ${actual.toLocaleString()} G 引き出しました。`,
  };
}

export function repayDebt(state: GameState, amount: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '銀行は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  if (state.debt <= 0) return { ...state, townMessage: '借金はすでに完済しています！' };
  const actual = Math.min(state.gold, state.debt, Math.max(0, Math.floor(amount)));
  if (actual <= 0) return { ...state, townMessage: '返済するための所持金が足りません。' };
  const nextDebt = state.debt - actual;
  const justPaidOff = nextDebt === 0 && !state.debtPaidOff;
  return {
    ...state,
    gold: state.gold - actual,
    debt: nextDebt,
    debtPaidOff: state.debtPaidOff || justPaidOff,
    fame: state.fame + (justPaidOff ? 25 : 1),
    townMessage: justPaidOff
      ? '★借金100,000G完済！ティコの特注超合金フィギュアが贈呈された！（このまま継続プレイ可）'
      : `借金を ${actual.toLocaleString()} G 返済しました（残り ${nextDebt.toLocaleString()} G）。`,
  };
}

export function investInTown(state: GameState, amount: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '銀行は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const actual = Math.max(0, Math.floor(amount));
  if (state.gold < actual || actual <= 0) {
    return { ...state, townMessage: `投資には ${actual.toLocaleString()} G 必要です。` };
  }
  const invested: GameState = {
    ...state,
    gold: state.gold - actual,
    investment: state.investment + actual,
    fame: state.fame + Math.max(1, Math.floor(actual / 1000)),
    popularity: Math.min(100, state.popularity + 5),
    townMessage: `街に ${actual.toLocaleString()} G 投資しました！特別市の在庫や名声・人気が上昇！`,
  };
  const areaCheck = checkAreaUnlocks(invested);
  if (areaCheck.newlyUnlockedNames.length > 0) {
    return {
      ...areaCheck.nextState,
      townMessage: `${invested.townMessage} ★新探索地「${areaCheck.newlyUnlockedNames.join('・')}」が解放！`,
    };
  }
  return areaCheck.nextState;
}

export function expandShelf(state: GameState): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  if (state.shelfCount >= MAX_SHELF_SLOTS) {
    return { ...state, townMessage: '売り棚はすでに最大（10棚）です！' };
  }
  const cost = getExpandShelfCost(state.shelfCount);
  if (state.gold < cost) {
    return { ...state, townMessage: `売り棚の増設には ${cost.toLocaleString()} G 必要です。` };
  }
  return {
    ...state,
    gold: state.gold - cost,
    shelfCount: state.shelfCount + 1,
    townMessage: `大工に売り棚を増設してもらいました！（現在 ${state.shelfCount + 1} / ${MAX_SHELF_SLOTS} 棚）`,
  };
}

export function expandInventory(state: GameState): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const cost = getExpandInventoryCost(state.maxInventory);
  if (state.gold < cost) {
    return { ...state, townMessage: `倉庫拡張には ${cost.toLocaleString()} G 必要です。` };
  }
  return {
    ...state,
    gold: state.gold - cost,
    maxInventory: state.maxInventory + 50,
    townMessage: `大工に倉庫を拡張してもらいました（総在庫容量 ${state.maxInventory + 50}）。`,
  };
}

export function expandItemTypes(state: GameState): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const currentMax = state.maxItemTypes ?? 6;
  const cost = getExpandItemTypesCost(currentMax);
  if (state.gold < cost) {
    return { ...state, townMessage: `倉庫の種類枠拡張には ${cost.toLocaleString()} G 必要です。` };
  }
  return {
    ...state,
    gold: state.gold - cost,
    maxItemTypes: currentMax + 2,
    townMessage: `大工に倉庫の種類枠を拡張してもらいました！（保管可能：${currentMax + 2}種類）`,
  };
}

export function cleanShopDirt(state: GameState): GameState {
  if (state.dirt <= 0) return { ...state, townMessage: 'お店はすでにピカピカです！' };
  if (state.hp < 5) return { ...state, townMessage: 'HPが足りません。休憩して回復しましょう。' };
  return {
    ...state,
    hp: state.hp - 5,
    dirt: 0,
    popularity: Math.min(100, state.popularity + 3),
    townMessage: 'お店を丁寧に掃除しました！汚れが0になり人気がアップ！',
  };
}

export function buyAnimal(state: GameState, animalId: AnimalId): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '動物屋は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const def = ANIMAL_DEFS.find((a) => a.id === animalId);
  if (!def) return state;
  if (state.gold < def.price) {
    return { ...state, townMessage: `${def.name}の購入には ${def.price.toLocaleString()} G 必要です。` };
  }
  const current = state.animals[animalId] ?? 0;
  return {
    ...state,
    gold: state.gold - def.price,
    animals: { ...state.animals, [animalId]: current + 1 },
    townMessage: `${def.name}を1頭迎え入れました！（現在 ${current + 1}頭）`,
  };
}

export interface ExplorationOutcome {
  nextState: GameState;
  succeeded: boolean;
  foundItemId: number | null;
  foundItemName: string | null;
  newlyDiscovered: boolean;
  qty: number;
  lvUp: number;
  injured: 'none' | 'light' | 'heavy';
  monsterName?: string | null;
  battleWon?: boolean;
  bonusItemId?: number | null;
  bonusItemName?: string | null;
  bonusQty?: number;
  expGained?: number;
  medicalCost?: number;
  injuryDays?: number;
}

export function getAreaDangerAssessment(
  state: GameState,
  explorer: ExplorerId,
  areaId: string
): AreaDangerAssessment {
  const stats = getExplorerCombatStats(state, explorer);
  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  return assessAreaDanger(
    explorer,
    area.id,
    area.name,
    stats.lv,
    stats.totalPower,
    stats.weapon !== null
  );
}

export interface ExplorerCombatStats {
  lv: number;
  exp: number;
  weapon: WeaponDef | null;
  baseAtk: number;
  weaponAtk: number;
  trainingAtk: number;
  totalPower: number;
  winBonus: number;
}

export function getExplorerCombatStats(state: GameState, explorer: ExplorerId): ExplorerCombatStats {
  const isFiru = explorer === 'firu';
  const lv = isFiru ? state.firuLv : state.sioLv;
  const exp = isFiru ? (state.firuExp ?? 0) : (state.sioExp ?? 0);
  const weapon = getWeaponDef(isFiru ? state.firuWeaponId : state.sioWeaponId);
  const trainingAtk = isFiru ? (state.firuTrainingAtk ?? 0) : (state.sioTrainingAtk ?? 0);
  const baseAtk = lv * 3 + 8;
  const weaponAtk = weapon?.atk ?? 0;
  const winBonus = weapon?.winBonus ?? 0;
  return {
    lv,
    exp,
    weapon,
    baseAtk,
    weaponAtk,
    trainingAtk,
    totalPower: baseAtk + weaponAtk + trainingAtk,
    winBonus,
  };
}

function applyExplorerExp(
  state: GameState,
  explorer: ExplorerId,
  expGain: number,
  atkGain = 0
): { nextState: GameState; lvUp: number } {
  const isFiru = explorer === 'firu';
  let lv = isFiru ? state.firuLv : state.sioLv;
  let exp = (isFiru ? (state.firuExp ?? 0) : (state.sioExp ?? 0)) + expGain;
  const trainingAtk = (isFiru ? (state.firuTrainingAtk ?? 0) : (state.sioTrainingAtk ?? 0)) + atkGain;
  let lvUp = 0;
  while (exp >= 100 && lv < 100) {
    exp -= 100;
    lv += 1;
    lvUp += 1;
  }
  return {
    lvUp,
    nextState: isFiru
      ? { ...state, firuLv: lv, firuExp: exp, firuTrainingAtk: trainingAtk }
      : { ...state, sioLv: lv, sioExp: exp, sioTrainingAtk: trainingAtk },
  };
}

export function equipExplorerWeapon(
  state: GameState,
  explorer: ExplorerId,
  weaponId: number | null
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const curWeaponId = explorer === 'firu' ? (state.firuWeaponId ?? null) : (state.sioWeaponId ?? null);
  if (curWeaponId === weaponId) return state;
  const inv = { ...state.inventory };

  if (weaponId === null) {
    if (curWeaponId) {
      inv[curWeaponId] = (inv[curWeaponId] ?? 0) + 1;
    }
    return {
      ...state,
      inventory: inv,
      ...(explorer === 'firu' ? { firuWeaponId: null } : { sioWeaponId: null }),
      townMessage: `${explorerName}の装備を外し、倉庫に戻しました。`,
    };
  }

  const wDef = getWeaponDef(weaponId);
  if (!wDef) return state;
  const stock = inv[weaponId] ?? 0;
  if (stock <= 0) {
    return { ...state, townMessage: `「${wDef.name}」の在庫がありません。` };
  }
  inv[weaponId] = Math.max(0, stock - 1);
  if (curWeaponId) {
    inv[curWeaponId] = (inv[curWeaponId] ?? 0) + 1;
  }
  return {
    ...state,
    inventory: inv,
    ...(explorer === 'firu' ? { firuWeaponId: weaponId } : { sioWeaponId: weaponId }),
    townMessage: `${explorerName}に「${wDef.name}」（ATK+${wDef.atk} / 勝率+${wDef.winBonus}%）を装備しました！`,
  };
}

export function useAdventurerExpItem(
  state: GameState,
  explorer: ExplorerId,
  itemId: number
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const expDef = getAdventurerExpItemDef(itemId);
  if (!expDef) return state;
  const stock = state.inventory[itemId] ?? 0;
  if (stock <= 0) {
    return { ...state, townMessage: `「${expDef.name}」の在庫がありません。` };
  }
  const applied = applyExplorerExp(
    {
      ...state,
      inventory: {
        ...state.inventory,
        [itemId]: Math.max(0, stock - 1),
      },
    },
    explorer,
    expDef.advExpGain,
    expDef.advAtkGain
  );
  return {
    ...applied.nextState,
    townMessage: `${explorerName}に「${expDef.name}」を使用！EXP+${expDef.advExpGain} / ATK+${expDef.advAtkGain}${
      applied.lvUp > 0 ? ` ★Lv+${applied.lvUp}！` : ''
    }`,
  };
}

export function expandAutoProcessSlots(state: GameState): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const cur = state.autoProcessSlots ?? 1;
  if (cur >= MAX_AUTO_PROCESS_SLOTS) {
    return { ...state, townMessage: `自動加工枠はすでに最大（${MAX_AUTO_PROCESS_SLOTS}枠）です！` };
  }
  const cost = getExpandAutoProcessSlotsCost(cur);
  if (state.gold < cost) {
    return { ...state, townMessage: `自動加工枠の拡張には ${cost.toLocaleString()} G 必要です。` };
  }
  return {
    ...state,
    gold: state.gold - cost,
    autoProcessSlots: cur + 1,
    townMessage: `大工に自動加工設備を増築してもらいました！（自動加工：${cur + 1}/${MAX_AUTO_PROCESS_SLOTS}枠）`,
  };
}

export const AUTO_PROCESS_SLOT_CAP_BASE = 10;
export const AUTO_PROCESS_SLOT_CAP_STEP = 10;
export const AUTO_PROCESS_SLOT_CAP_MAX = 100;
const AUTO_PROCESS_SLOT_CAP_COSTS = [1500, 2500, 4000, 6000, 8500, 11500, 15000, 19000, 24000] as const;

export function getAutoProcessSlotCap(
  state: Pick<GameState, 'autoProcessSlotCaps'>,
  slotIndex: number
): number {
  const raw = state.autoProcessSlotCaps?.[slotIndex];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(AUTO_PROCESS_SLOT_CAP_BASE, Math.min(AUTO_PROCESS_SLOT_CAP_MAX, Math.floor(raw)));
  }
  return AUTO_PROCESS_SLOT_CAP_BASE;
}

export function getExpandAutoProcessSlotCapCost(currentCap: number): number {
  const steps = Math.max(0, Math.floor((currentCap - AUTO_PROCESS_SLOT_CAP_BASE) / AUTO_PROCESS_SLOT_CAP_STEP));
  return AUTO_PROCESS_SLOT_CAP_COSTS[Math.min(AUTO_PROCESS_SLOT_CAP_COSTS.length - 1, steps)];
}

export function expandAutoProcessSlotCap(state: GameState, slotIndex: number): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const unlockedSlots = state.autoProcessSlots ?? 1;
  if (slotIndex < 0 || slotIndex >= unlockedSlots) {
    return { ...state, townMessage: 'まだ解放されていない自動加工枠です。先に枠を増設してください。' };
  }
  const currentCap = getAutoProcessSlotCap(state, slotIndex);
  if (currentCap >= AUTO_PROCESS_SLOT_CAP_MAX) {
    return { ...state, townMessage: `自動加工枠${slotIndex + 1}の上限はすでに最大（${AUTO_PROCESS_SLOT_CAP_MAX}個）です！` };
  }
  const cost = getExpandAutoProcessSlotCapCost(currentCap);
  if (state.gold < cost) {
    return { ...state, townMessage: `枠${slotIndex + 1}の上限増築には ${cost.toLocaleString()} G 必要です。` };
  }
  const nextCaps = Array.from({ length: MAX_AUTO_PROCESS_SLOTS }, (_, i) => getAutoProcessSlotCap(state, i));
  const nextCap = Math.min(AUTO_PROCESS_SLOT_CAP_MAX, currentCap + AUTO_PROCESS_SLOT_CAP_STEP);
  nextCaps[slotIndex] = nextCap;
  return {
    ...state,
    gold: state.gold - cost,
    autoProcessSlotCaps: nextCaps,
    townMessage: `大工に「自動加工 枠${slotIndex + 1}」を魔力増築してもらいました！（加工上限：${currentCap}個 → ${nextCap}個）`,
  };
}

export function toggleAutoProcessItem(state: GameState, itemId: number): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return state;
  const maxSlots = state.autoProcessSlots ?? 1;
  const current = [...(state.autoProcessItemIds ?? [])];
  const idx = current.indexOf(itemId);
  if (idx >= 0) {
    current.splice(idx, 1);
    return {
      ...state,
      autoProcessItemIds: current,
      processMessageLine1: `「${def.name}」を自動加工から外しました`,
      processMessageLine2: `登録枠：${current.length} / ${maxSlots}枠`,
    };
  }
  if (current.length >= maxSlots) {
    return {
      ...state,
      processMessageLine1: `自動加工枠がいっぱいです（最大 ${maxSlots}枠）`,
      processMessageLine2: '大工で自動加工枠を増築するか、登録済みを解除してください。',
    };
  }
  current.push(itemId);
  return {
    ...state,
    autoProcessItemIds: current,
    processMessageLine1: `「${def.name}」を自動加工に登録しました！`,
    processMessageLine2: `登録 ${current.length} / ${maxSlots}枠`,
  };
}

export function setAutoProcessSlot(
  state: GameState,
  slotIndex: number,
  itemId: number | null
): GameState {
  const maxSlots = state.autoProcessSlots ?? 1;
  if (slotIndex < 0 || slotIndex >= maxSlots) return state;

  const current = [...(state.autoProcessItemIds ?? [])].slice(0, maxSlots);

  if (itemId === null) {
    const existingId = current[slotIndex];
    if (existingId === undefined) return state;
    const removedName = SPEC_ITEM_MAP[existingId]?.name ?? '商品';
    current.splice(slotIndex, 1);
    return {
      ...state,
      autoProcessItemIds: current,
      processMessageLine1: `枠${slotIndex + 1}から「${removedName}」を外しました`,
      processMessageLine2: `登録 ${current.length} / ${maxSlots}枠`,
    };
  }

  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return state;
  const outName = SPEC_ITEM_MAP[def.processingOutputId]?.name ?? '加工品';

  const next = [...current];
  const existingIdx = next.indexOf(itemId);
  if (existingIdx === slotIndex) {
    return {
      ...state,
      processMessageLine1: `枠${slotIndex + 1}はすでに「${def.name} → ${outName}」が登録済みです`,
      processMessageLine2: `登録 ${next.length} / ${maxSlots}枠`,
    };
  }

  if (existingIdx >= 0) {
    next.splice(existingIdx, 1);
  }

  let targetSlot = slotIndex;
  if (slotIndex < next.length) {
    next[slotIndex] = itemId;
  } else {
    next.push(itemId);
    targetSlot = next.length - 1;
  }

  const trimmed = next.slice(0, maxSlots);
  return {
    ...state,
    autoProcessItemIds: trimmed,
    processMessageLine1: `枠${targetSlot + 1}に「${def.name} → ${outName}」を登録しました`,
    processMessageLine2: `登録 ${trimmed.length} / ${maxSlots}枠`,
  };
}

export const AUTO_PROCESS_COUNT_MIN = 10;
export const AUTO_PROCESS_COUNT_MAX = 999;
export const AUTO_PROCESS_COUNT_VALUES: AutoProcessCount[] = [10, 20, 30, 50, 100, 'max'];

export type AutoProcessSlotGradeId = 'wood' | 'copper' | 'silver' | 'gold' | 'prism';

export interface AutoProcessSlotGrade {
  id: AutoProcessSlotGradeId;
  label: string;
  level: 1 | 2 | 3 | 4 | 5;
  bonusChancePct: number;
  bonusMaxQty: 0 | 1 | 2;
}

export function getAutoProcessSlotGrade(cap: number): AutoProcessSlotGrade {
  if (cap >= 80) {
    return { id: 'prism', label: '虹', level: 5, bonusChancePct: 35, bonusMaxQty: 2 };
  }
  if (cap >= 50) {
    return { id: 'gold', label: '金', level: 4, bonusChancePct: 25, bonusMaxQty: 2 };
  }
  if (cap >= 30) {
    return { id: 'silver', label: '銀', level: 3, bonusChancePct: 18, bonusMaxQty: 1 };
  }
  if (cap >= 20) {
    return { id: 'copper', label: '銅', level: 2, bonusChancePct: 10, bonusMaxQty: 1 };
  }
  return { id: 'wood', label: '木', level: 1, bonusChancePct: 0, bonusMaxQty: 0 };
}

export function normalizeAutoProcessCount(raw: unknown): AutoProcessCount | null {
  if (raw === 'max') return 'max';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.floor(raw);
    if (n >= 1) {
      return Math.min(AUTO_PROCESS_COUNT_MAX, Math.max(AUTO_PROCESS_COUNT_MIN, n));
    }
  }
  return null;
}

export function getAutoProcessCount(state: GameState, itemId: number): AutoProcessCount {
  return normalizeAutoProcessCount(state.autoProcessItemCounts?.[itemId]) ?? 'max';
}

export function getEffectiveAutoProcessTarget(
  state: Pick<GameState, 'autoProcessItemCounts' | 'autoProcessSlotCaps' | 'maxInventory'> & {
    inventory?: Record<number, number>;
  },
  slotIndex: number,
  itemId: number
): number {
  const slotCap = Math.min(getAutoProcessSlotCap(state, slotIndex), Math.max(0, state.maxInventory));
  if (slotCap <= 0) return 0;
  const raw = normalizeAutoProcessCount(state.autoProcessItemCounts?.[itemId]);
  if (raw === null || raw === 'max') return slotCap;
  return Math.min(slotCap, Math.max(AUTO_PROCESS_COUNT_MIN, raw));
}

/**
 * Auto-processing buys its raw ingredients in a completely separate virtual pool
 * (money deducted only; ingredients never enter shelves or warehouse), so it never
 * adds to or overlaps with regular shelf auto-restock targets.
 */
export function getAutoProcessRestockTarget(_state: GameState, _itemId: number): number {
  return 0;
}

export function setAutoProcessItemCount(
  state: GameState,
  itemId: number,
  count: AutoProcessCount
): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  const safeCount = normalizeAutoProcessCount(count) ?? 'max';
  const label = safeCount === 'max' ? '上限' : `${safeCount}個`;
  return {
    ...state,
    autoProcessItemCounts: {
      ...(state.autoProcessItemCounts ?? {}),
      [itemId]: safeCount,
    },
    processMessageLine1: `「${def?.name ?? '商品'}」の自動加工数を ${label} に設定！`,
    processMessageLine2: '枠ごとの上限と倉庫空き容量の範囲で自動加工されます。',
  };
}

export function setAllAutoProcessCounts(
  state: GameState,
  count: AutoProcessCount
): GameState {
  const maxSlots = state.autoProcessSlots ?? 1;
  const activeIds = (state.autoProcessItemIds ?? []).slice(0, maxSlots);
  const safeCount = normalizeAutoProcessCount(count) ?? 10;
  const label = safeCount === 'max' ? '最大(枠上限)' : `${safeCount}回`;
  const nextCounts = { ...(state.autoProcessItemCounts ?? {}) };
  for (const id of activeIds) {
    nextCounts[id] = safeCount;
  }
  return {
    ...state,
    autoProcessItemCounts: nextCounts,
    processMessageLine1: `登録中の全${activeIds.length}商品の自動加工数を ${label}/晩 に一括設定！`,
    processMessageLine2: '魔法で自動加工（体力消費なし）。上限は枠ごとに大工で増築できます。',
  };
}

export function isAreaBossUnlocked(state: GameState, areaId: string): boolean {
  const keys = getAreaAllDropKeys(areaId);
  if (keys.length === 0) return false;
  const discovered = new Set(state.discoveredDropKeys ?? []);
  return keys.every((k) => discovered.has(k));
}

export function getAreaDiscoveryCounts(state: GameState, areaId: string): { found: number; total: number } {
  const keys = getAreaAllDropKeys(areaId);
  const discovered = new Set(state.discoveredDropKeys ?? []);
  const found = keys.filter((k) => discovered.has(k)).length;
  return { found, total: keys.length };
}

export function dispatchTraining(
  state: GameState,
  explorer: ExplorerId,
  courseId: TrainingCourseId
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  if (injuryDays > 0) {
    return { ...state, townMessage: `${explorerName}は休養中です（あと${injuryDays}日で復帰）。` };
  }
  const activeMission = explorer === 'firu' ? state.firuMission : state.sioMission;
  if (activeMission) {
    return { ...state, townMessage: `${explorerName}はすでに別任務中です（あと${activeMission.daysRemaining}日）。` };
  }
  const course = TRAINING_COURSES.find((c) => c.id === courseId) ?? TRAINING_COURSES[0];
  if (state.gold < course.cost) {
    return { ...state, townMessage: `${course.name}には ${course.cost.toLocaleString()} G 必要です。` };
  }
  const mission: ExpeditionMission = {
    explorer,
    areaId: 'training',
    areaName: course.name,
    targetDropKey: null,
    daysRemaining: course.days,
    totalDays: course.days,
    mode: 'train',
    trainingCourseId: course.id,
  };
  return {
    ...state,
    gold: state.gold - course.cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + course.cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + course.cost,
    firuMission: explorer === 'firu' ? mission : state.firuMission,
    sioMission: explorer === 'sio' ? mission : state.sioMission,
    townMessage: `${explorerName}が訓練「${course.name}」を開始！（-${course.cost.toLocaleString()}G / ${course.days}日）`,
  };
}

export function dispatchBossChallenge(
  state: GameState,
  explorer: ExplorerId,
  areaId: string
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const boss = AREA_BOSS_MAP[areaId];
  if (!boss) return state;
  if (!isAreaBossUnlocked(state, areaId)) {
    return { ...state, townMessage: `「${boss.areaName}」の探索アイテムをすべて見つけるとボスが登場します！` };
  }
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  if (injuryDays > 0) {
    return { ...state, townMessage: `${explorerName}は休養中です（あと${injuryDays}日で復帰）。` };
  }
  const activeMission = explorer === 'firu' ? state.firuMission : state.sioMission;
  if (activeMission) {
    return { ...state, townMessage: `${explorerName}はすでに別任務中です（あと${activeMission.daysRemaining}日）。` };
  }
  if (state.gold < boss.cost) {
    return { ...state, townMessage: `ボス討伐依頼には ${boss.cost.toLocaleString()} G 必要です。` };
  }
  const mission: ExpeditionMission = {
    explorer,
    areaId,
    areaName: boss.areaName,
    targetDropKey: null,
    daysRemaining: 1,
    totalDays: 1,
    mode: 'boss',
  };
  return {
    ...state,
    gold: state.gold - boss.cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + boss.cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + boss.cost,
    firuMission: explorer === 'firu' ? mission : state.firuMission,
    sioMission: explorer === 'sio' ? mission : state.sioMission,
    townMessage: `${explorerName}が「${boss.areaName}」のボス「${boss.bossName}」へ出撃！`,
  };
}

function resolveTrainingReturn(
  state: GameState,
  explorer: ExplorerId,
  courseId: TrainingCourseId,
  _rng: () => number
): { nextState: GameState; report: ExpeditionReturnReport } {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const course = TRAINING_COURSES.find((c) => c.id === courseId) ?? TRAINING_COURSES[0];
  const applied = applyExplorerExp(state, explorer, course.expGain, course.atkGain);
  const msg = `${explorerName}が「${course.name}」を完了！EXP+${course.expGain}・ATK+${course.atkGain}${
    applied.lvUp > 0 ? ` ★Lv+${applied.lvUp}！` : ''
  }`;
  return {
    nextState: { ...applied.nextState, townMessage: msg },
    report: {
      id: `trn_${explorer}_${state.year}_${state.month}_${state.day}_${course.id}`,
      explorer,
      areaId: 'training',
      areaName: course.name,
      targetDropKey: null,
      succeeded: true,
      foundItemId: null,
      foundItemName: null,
      qty: 0,
      newlyDiscovered: false,
      lvUp: applied.lvUp,
      injured: 'none',
      summaryMessage: msg,
      mode: 'train',
      expGained: course.expGain,
      trainingAtkGain: course.atkGain,
    },
  };
}

function resolveBossChallengeReturn(
  state: GameState,
  explorer: ExplorerId,
  areaId: string,
  rng: () => number
): { nextState: GameState; report: ExpeditionReturnReport } {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const boss = AREA_BOSS_MAP[areaId];
  const stats = getExplorerCombatStats(state, explorer);
  const ratio = stats.totalPower / Math.max(1, boss.power);
  const winChance = Math.max(10, Math.min(96, Math.round(ratio * 65 + stats.winBonus)));
  const won = rng() * 100 < winChance;

  if (won) {
    const defeatedSet = new Set(state.defeatedBossAreaIds ?? []);
    const firstTime = !defeatedSet.has(areaId);
    defeatedSet.add(areaId);
    const inv = { ...state.inventory };
    let disc = [...(state.discoveredItemIds ?? [])];
    const mStocks = { ...state.marketStocks };
    let bonusId: number | null = null;
    let bonusName: string | null = null;
    let bonusQty = 0;

    for (const r of boss.rewardItems) {
      inv[r.itemId] = (inv[r.itemId] ?? 0) + r.qty;
      disc = addDiscoveredItem(disc, r.itemId);
      if (bonusId === null) {
        bonusId = r.itemId;
        bonusName = SPEC_ITEM_MAP[r.itemId]?.name ?? null;
        bonusQty = r.qty;
      }
    }
    const unlockedMarketNames: string[] = [];
    if (firstTime) {
      const cap = getMarketDailyStockCap(state.goalStage ?? 0);
      for (const m of boss.unlockMarketItems) {
        mStocks[m.itemId] = cap;
        unlockedMarketNames.push(m.name);
      }
    }
    const expGain = firstTime ? 150 : 75;
    const applied = applyExplorerExp(
      {
        ...state,
        gold: state.gold + (firstTime ? boss.rewardGold : Math.round(boss.rewardGold * 0.45)),
        fame: state.fame + (firstTime ? boss.rewardFame : 2),
        tech: state.tech + (firstTime ? boss.rewardTech : 0),
        defeatedBossAreaIds: Array.from(defeatedSet),
        inventory: inv,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, inv),
        discoveredItemIds: disc,
        marketStocks: mStocks,
      },
      explorer,
      expGain,
      firstTime ? 5 : 2
    );
    const msg = firstTime
      ? `${explorerName}がボス「${boss.bossName}」を討伐！${boss.unlockPerkLabel}＆新商品が市場に流通！`
      : `${explorerName}が「${boss.bossName}」に再勝利！報酬を獲得！`;
    return {
      nextState: { ...applied.nextState, townMessage: msg },
      report: {
        id: `boss_${explorer}_${state.year}_${state.month}_${state.day}_${areaId}`,
        explorer,
        areaId,
        areaName: boss.areaName,
        targetDropKey: null,
        succeeded: true,
        foundItemId: bonusId,
        foundItemName: bonusName,
        qty: bonusQty,
        newlyDiscovered: firstTime,
        lvUp: applied.lvUp,
        injured: 'none',
        summaryMessage: msg,
        mode: 'boss',
        monsterName: boss.bossName,
        battleWon: true,
        bonusItemId: bonusId,
        bonusItemName: bonusName,
        bonusQty,
        expGained: expGain,
        bossDefeatedFirstTime: firstTime,
        unlockedRank: firstTime ? boss.unlockRank : null,
        unlockedMarketNames,
      },
    };
  }

  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const bossTreatBase = area.treatCost + area.areaNumber * 180;
  const medicalCost = Math.min(state.gold, bossTreatBase);
  const injuryDays = stats.totalPower < boss.power * 0.7 ? 3 : 2;
  const msg = `${explorerName}はボス「${boss.bossName}」に敗北…治療費 ${medicalCost.toLocaleString()}G＆${injuryDays}日間休養が必要（武器強化や訓練で勝率UP！）`;
  return {
    nextState: {
      ...state,
      gold: state.gold - medicalCost,
      todayPurchaseCost: (state.todayPurchaseCost ?? 0) + medicalCost,
      monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + medicalCost,
      ...(explorer === 'firu' ? { firuInjuryDays: injuryDays } : { sioInjuryDays: injuryDays }),
      townMessage: msg,
    },
    report: {
      id: `boss_${explorer}_${state.year}_${state.month}_${state.day}_${areaId}`,
      explorer,
      areaId,
      areaName: boss.areaName,
      targetDropKey: null,
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      qty: 0,
      newlyDiscovered: false,
      lvUp: 0,
      injured: 'heavy',
      summaryMessage: msg,
      mode: 'boss',
      monsterName: boss.bossName,
      battleWon: false,
      medicalCost,
      injuryDays,
    },
  };
}

/**
 * Spec 7.1 - 7.3: Exploration success rate, random discovery -> targeted search, quantity & level-up
 */
export function getExpeditionDays(
  explorerLv: number,
  areaNumber: number,
  goalStage = 0
): number {
  // Base 4..9 days by area depth; every 20 explorer levels + goalStage bonus speeds up return
  const baseDays = 3 + areaNumber;
  const speedBonus = Math.floor(Math.max(0, explorerLv) / 20) + getExpeditionSpeedBonusDays(goalStage);
  const minDays = Math.max(2, Math.ceil(areaNumber / 2) + 1);
  return Math.max(minDays, baseDays - speedBonus);
}

export function getAreaQuantityBonus(exploreCount: number): number {
  // Each completed expedition to the same area raises the brought-back item floor (+1/run, max +15)
  return Math.min(15, Math.max(0, Math.floor(exploreCount)));
}

const FIRU_EXPEDITION_COSTS = [300, 600, 1000, 1600, 2400, 3500] as const;
const SIO_EXPEDITION_COSTS = [500, 900, 1500, 2400, 3500, 5000] as const;

export function getExpeditionCost(explorer: ExplorerId, areaNumber: number): number {
  const table = explorer === 'firu' ? FIRU_EXPEDITION_COSTS : SIO_EXPEDITION_COSTS;
  const idx = Math.max(0, Math.min(table.length - 1, areaNumber - 1));
  return table[idx];
}

export function dispatchExploration(
  state: GameState,
  explorer: ExplorerId,
  areaId: string,
  targetDropKey: string | null = null
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  if (injuryDays > 0) {
    return {
      ...state,
      townMessage: `${explorerName}は重傷のため休養中です（あと${injuryDays}日で復帰）。`,
    };
  }
  const activeMission = explorer === 'firu' ? state.firuMission : state.sioMission;
  if (activeMission) {
    return {
      ...state,
      townMessage: `${explorerName}はすでに「${activeMission.areaName}」を探索中です（あと${activeMission.daysRemaining}日で帰還）。`,
    };
  }
  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const cost = getExpeditionCost(explorer, area.areaNumber);
  if (state.gold < cost) {
    return {
      ...state,
      townMessage: `${explorerName}への「${area.name}」探索依頼には ${cost.toLocaleString()} G 必要です。`,
    };
  }
  const level = explorer === 'firu' ? state.firuLv : state.sioLv;
  const days = getExpeditionDays(level, area.areaNumber, state.goalStage ?? 0);
  const mission: ExpeditionMission = {
    explorer,
    areaId: area.id,
    areaName: area.name,
    targetDropKey,
    daysRemaining: days,
    totalDays: days,
  };
  return {
    ...state,
    gold: state.gold - cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + cost,
    firuMission: explorer === 'firu' ? mission : state.firuMission,
    sioMission: explorer === 'sio' ? mission : state.sioMission,
    townMessage: `${explorerName}が「${area.name}」へ出発しました！（依頼料 -${cost.toLocaleString()}G / 帰還まで ${days}日）`,
  };
}
export function runExploration(
  state: GameState,
  explorer: ExplorerId,
  areaId: string,
  targetDropKey: string | null = null,
  rng: () => number = Math.random
): ExplorationOutcome {
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  if (injuryDays > 0) {
    return {
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      newlyDiscovered: false,
      qty: 0,
      lvUp: 0,
      injured: 'heavy',
      nextState: {
        ...state,
        townMessage: `${explorerName}は重傷のため休養中です（あと${injuryDays}日で復帰）。`,
      },
    };
  }

  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const level = explorer === 'firu' ? state.firuLv : state.sioLv;
  const successRate = Math.max(5, Math.min(90, level + area.modifier));
  const roll = 1 + Math.floor(rng() * 100);
  const succeeded = roll <= successRate;
  const prevAreaCount = state.areaExploreCounts?.[area.id] ?? 0;
  const nextAreaExploreCounts: Record<string, number> = {
    ...(state.areaExploreCounts ?? {}),
    [area.id]: prevAreaCount + 1,
  };

  if (succeeded) {
    const discovered = state.discoveredDropKeys ?? [];
    const targetDrop =
      targetDropKey && discovered.includes(targetDropKey)
        ? area.drops.find((d) => d.dropKey === targetDropKey) ?? null
        : null;

    const rollWeighted = () => {
      const r = rng() * 100;
      let acc = 0;
      for (const d of area.drops) {
        acc += d.probability;
        if (r < acc) return d;
      }
      return area.drops[0];
    };

    let chosen = rollWeighted();
    if (targetDrop) {
      const targetRate = Math.min(98, targetDrop.aptitude + Math.floor(level / 10));
      if (1 + Math.floor(rng() * 100) <= targetRate) {
        chosen = targetDrop;
      }
    }

    const def = SPEC_ITEM_MAP[chosen.itemId];
    const demand = def?.demand ?? 30;
    const price = def?.price ?? 20;
    const areaQtyBonus = getAreaQuantityBonus(prevAreaCount);
    const lvBonus = Math.floor(level / 5);
    const demandBonus = Math.floor(demand / 40);
    const pricePenalty = Math.floor(price / 60);
    const baseRawQty = Math.max(2, 2 + lvBonus + demandBonus - pricePenalty);
    const combinedQty = baseRawQty + areaQtyBonus;
    const rawQty =
      state.monthlyPolicy === 'saving' ? Math.ceil(combinedQty * 1.15) : combinedQty;
    const free = getFreeInventory(state);
    const canHoldType = canHoldItemType(state, chosen.itemId);
    const qty = canHoldType
      ? Math.min(999, Math.max(1, Math.min(rawQty, free > 0 ? free : 1)))
      : 0;

    const newlyDiscovered = !discovered.includes(chosen.dropKey);
    const nextDiscovered = newlyDiscovered ? [...discovered, chosen.dropKey] : discovered;

    // Monster battle during exploration! Winning grants extra loot (weapon / material / rare EXP item) & EXP!
    const monsterPool = AREA_MONSTERS[area.id] ?? [];
    const monster =
      monsterPool.length > 0 ? monsterPool[Math.floor(rng() * monsterPool.length)] : null;
    const combatStats = getExplorerCombatStats(state, explorer);
    const danger = assessAreaDanger(
      explorer,
      area.id,
      area.name,
      combatStats.lv,
      combatStats.totalPower,
      combatStats.weapon !== null
    );
    let battleWon = false;
    let monsterName: string | null = null;
    let bonusItemId: number | null = null;
    let bonusItemName: string | null = null;
    let bonusQty = 0;
    let expGained = 18 + area.areaNumber * 5;
    let injured: 'none' | 'light' | 'heavy' = 'none';
    let medicalCost = 0;
    let injuryDays = 0;
    let finalQty = qty;
    let nextInv: Record<number, number> = { ...state.inventory };
    let nextDiscItems = addDiscoveredItem(state.discoveredItemIds, chosen.itemId);

    if (monster) {
      monsterName = monster.name;
      const mRatio = combatStats.totalPower / Math.max(1, monster.power);
      const winRate = Math.max(18, Math.min(96, Math.round(mRatio * 70 + combatStats.winBonus)));
      battleWon = rng() * 100 < winRate;
      if (battleWon) {
        expGained += monster.expGain;
        if (monster.bonusDrops.length > 0 && rng() < 0.78) {
          const pickedDrop = monster.bonusDrops[Math.floor(rng() * monster.bonusDrops.length)];
          const dDef = SPEC_ITEM_MAP[pickedDrop];
          if (dDef) {
            bonusItemId = dDef.id;
            bonusItemName = dDef.name;
            bonusQty = isWeaponItem(dDef.id) || getAdventurerExpItemDef(dDef.id) ? 1 : 2 + Math.floor(rng() * 3);
            nextInv[dDef.id] = (nextInv[dDef.id] ?? 0) + bonusQty;
            nextDiscItems = addDiscoveredItem(nextDiscItems, dDef.id);
          }
        }
      } else if (rng() * 100 < danger.estimatedInjuryRateOnLoss) {
        const heavyChance = getHeavyInjuryChance(area.areaNumber, danger.tier);
        const isHeavy = rng() < heavyChance;
        if (isHeavy) {
          injured = 'heavy';
          injuryDays = danger.tier === 'dangerous' ? 3 : 2;
          medicalCost = Math.min(state.gold, Math.max(260, area.treatCost + area.areaNumber * 200));
          finalQty = qty > 0 ? Math.max(1, Math.floor(qty * 0.5)) : 0;
        } else {
          injured = 'light';
          injuryDays = danger.tier === 'dangerous' ? 2 : 1;
          medicalCost = Math.min(state.gold, Math.max(120, Math.round(area.treatCost * 0.75) + area.areaNumber * 80));
        }
      }
    }

    if (finalQty > 0) {
      nextInv[chosen.itemId] = (nextInv[chosen.itemId] ?? 0) + finalQty;
    }

    const expApplied = applyExplorerExp(
      {
        ...state,
        gold: state.gold - medicalCost,
        todayPurchaseCost: (state.todayPurchaseCost ?? 0) + medicalCost,
        monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + medicalCost,
        firuInjuryDays: explorer === 'firu' && injuryDays > 0 ? injuryDays : (state.firuInjuryDays ?? 0),
        sioInjuryDays: explorer === 'sio' && injuryDays > 0 ? injuryDays : (state.sioInjuryDays ?? 0),
        areaExploreCounts: nextAreaExploreCounts,
        discoveredDropKeys: nextDiscovered,
        discoveredItemIds: nextDiscItems,
        inventory: nextInv,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInv),
      },
      explorer,
      expGained
    );
    const lvUp = expApplied.lvUp;
    const unlockedCheck = checkAreaUnlocks(expApplied.nextState);
    const unlockMsg =
      unlockedCheck.newlyUnlockedNames.length > 0
        ? ` ★新探索地「${unlockedCheck.newlyUnlockedNames.join('・')}」解放！`
        : '';
    const bossReadyNote =
      newlyDiscovered && isAreaBossUnlocked(unlockedCheck.nextState, area.id)
        ? ` 「${area.name}」の全アイテム発見！ボスが登場！`
        : '';
    const injuryNote =
      injured !== 'none'
        ? ` ${injured === 'heavy' ? '重傷' : '軽傷'}(治療-${medicalCost.toLocaleString()}G/休養${injuryDays}日)`
        : '';

    return {
      succeeded: true,
      foundItemId: finalQty > 0 ? chosen.itemId : null,
      foundItemName: chosen.itemName,
      newlyDiscovered,
      qty: finalQty,
      lvUp,
      injured,
      monsterName,
      battleWon,
      bonusItemId,
      bonusItemName,
      bonusQty,
      expGained,
      medicalCost,
      injuryDays,
      nextState: {
        ...unlockedCheck.nextState,
        townMessage:
          finalQty > 0
            ? `${explorerName}が「${chosen.itemName}」×${finalQty}を持ち帰った！${
                monsterName ? (battleWon ? ` ${monsterName}撃破！` : ` ${monsterName}に敗退…`) : ''
              }${injuryNote}${bonusItemName ? ` 戦利品:${bonusItemName}×${bonusQty}` : ''}${
                newlyDiscovered ? '【新発見！】' : ''
              }${lvUp > 0 ? `（Lv+${lvUp}）` : ''}${unlockMsg}${bossReadyNote}`
            : `${explorerName}は「${chosen.itemName}」を見つけたが、倉庫の種類枠がいっぱいで持ち帰れなかった…${injuryNote}`,
      },
    };
  }

  // Spec 7.1: 3-tier failure scaled by area danger (uses area-scaled estimatedInjuryRateOnLoss so early areas stay gentle)
  const failStats = getExplorerCombatStats(state, explorer);
  const failDanger = assessAreaDanger(
    explorer,
    area.id,
    area.name,
    failStats.lv,
    failStats.totalPower,
    failStats.weapon !== null
  );
  if (rng() * 100 >= failDanger.estimatedInjuryRateOnLoss) {
    // Uninjured failure (Firu still has 50% chance to gain Lv+1)
    const lvUp = explorer === 'firu' && rng() < 0.5 ? 1 : 0;
    return {
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      newlyDiscovered: false,
      qty: 0,
      lvUp,
      injured: 'none',
      medicalCost: 0,
      injuryDays: 0,
      nextState: {
        ...state,
        areaExploreCounts: nextAreaExploreCounts,
        firuLv: explorer === 'firu' ? Math.min(100, level + lvUp) : state.firuLv,
        townMessage: `${explorerName}は「${area.name}」で何も見つけられなかったが無傷で帰還！${
          lvUp > 0 ? '（経験でLv+1！）' : ''
        }`,
      },
    };
  }

  const isHeavyFail = rng() < getHeavyInjuryChance(area.areaNumber, failDanger.tier);
  if (!isHeavyFail) {
    const lightCost = Math.min(state.gold, Math.max(120, Math.round(area.treatCost * 0.75) + area.areaNumber * 80));
    const lightDays = failDanger.tier === 'dangerous' ? 2 : 1;
    return {
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      newlyDiscovered: false,
      qty: 0,
      lvUp: 0,
      injured: 'light',
      medicalCost: lightCost,
      injuryDays: lightDays,
      nextState: {
        ...state,
        areaExploreCounts: nextAreaExploreCounts,
        gold: state.gold - lightCost,
        todayPurchaseCost: (state.todayPurchaseCost ?? 0) + lightCost,
        monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + lightCost,
        firuInjuryDays: explorer === 'firu' ? lightDays : (state.firuInjuryDays ?? 0),
        sioInjuryDays: explorer === 'sio' ? lightDays : (state.sioInjuryDays ?? 0),
        townMessage: `${explorerName}は「${area.name}」で軽傷を負った… 治療費 ${lightCost.toLocaleString()} G＆${lightDays}日間休養。`,
      },
    };
  }

  const heavyCost = Math.min(state.gold, Math.max(260, area.treatCost + area.areaNumber * 200));
  const heavyDays = failDanger.tier === 'dangerous' ? 3 : 2;
  return {
    succeeded: false,
    foundItemId: null,
    foundItemName: null,
    newlyDiscovered: false,
    qty: 0,
    lvUp: 0,
    injured: 'heavy',
    medicalCost: heavyCost,
    injuryDays: heavyDays,
    nextState: {
      ...state,
      areaExploreCounts: nextAreaExploreCounts,
      gold: state.gold - heavyCost,
      todayPurchaseCost: (state.todayPurchaseCost ?? 0) + heavyCost,
      monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + heavyCost,
      firuInjuryDays: explorer === 'firu' ? heavyDays : (state.firuInjuryDays ?? 0),
      sioInjuryDays: explorer === 'sio' ? heavyDays : (state.sioInjuryDays ?? 0),
      townMessage: `${explorerName}が「${area.name}」で重傷！治療費 ${heavyCost.toLocaleString()} G＆${heavyDays}日間休養…`,
    },
  };
}

function getHeavyInjuryChance(areaNumber: number, tier: AreaDangerTier): number {
  if (areaNumber <= 1) return 0; // Starter area never inflicts harsh multi-day heavy injuries
  if (areaNumber === 2) {
    return tier === 'dangerous' ? 0.25 : tier === 'risky' ? 0.12 : tier === 'suitable' ? 0.05 : 0;
  }
  return tier === 'dangerous' ? 0.5 : tier === 'risky' ? 0.28 : tier === 'suitable' ? 0.1 : 0;
}

export function restAtShop(state: GameState): GameState {
  return closeDayAndStartNextMorning({ ...state, hp: state.maxHp });
}

function hydrateGameState(parsed: Partial<GameState>): GameState {
  const base = createInitialGameState();
  return {
    ...base,
    ...parsed,
      animals: { ...INITIAL_ANIMALS, ...(parsed.animals ?? {}) },
      animalActive: { ...INITIAL_ANIMAL_ACTIVE, ...(parsed.animalActive ?? {}) },
      shelfSlots:
        Array.isArray(parsed.shelfSlots) && parsed.shelfSlots.length === MAX_SHELF_SLOTS
          ? parsed.shelfSlots
          : base.shelfSlots,
      discoveredDropKeys: Array.isArray(parsed.discoveredDropKeys) ? parsed.discoveredDropKeys : [],
      firuMission: parsed.firuMission ?? null,
      sioMission: parsed.sioMission ?? null,
      pendingExpeditionReports: Array.isArray(parsed.pendingExpeditionReports)
        ? parsed.pendingExpeditionReports
        : [],
      pendingLevelUp: parsed.pendingLevelUp ?? null,
      dailyHistory: Array.isArray(parsed.dailyHistory) ? parsed.dailyHistory.slice(-7) : [],
      dailyRecords:
        parsed.dailyRecords && typeof parsed.dailyRecords === 'object'
          ? {
              bestSalesGold: parsed.dailyRecords.bestSalesGold ?? null,
              bestNetProfit: parsed.dailyRecords.bestNetProfit ?? null,
              worstNetDeficit: parsed.dailyRecords.worstNetDeficit ?? null,
              bestVisitors: parsed.dailyRecords.bestVisitors ?? null,
            }
          : base.dailyRecords,
      unlockedAreaIds:
        Array.isArray(parsed.unlockedAreaIds) && parsed.unlockedAreaIds.length > 0
          ? parsed.unlockedAreaIds
          : ['cape'],
      areaExploreCounts:
        parsed.areaExploreCounts && typeof parsed.areaExploreCounts === 'object'
          ? parsed.areaExploreCounts
          : {},
      discoveredItemIds: Array.isArray(parsed.discoveredItemIds) ? parsed.discoveredItemIds : base.discoveredItemIds,
      triggeredEventIds: Array.isArray(parsed.triggeredEventIds) ? parsed.triggeredEventIds : [],
      inventory: parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : base.inventory,
      maxItemTypes:
        typeof parsed.maxItemTypes === 'number'
          ? parsed.maxItemTypes
          : Math.max(
              base.maxItemTypes,
              parsed.inventory && typeof parsed.inventory === 'object'
                ? Object.values(parsed.inventory).filter((n) => (n || 0) > 0).length
                : base.maxItemTypes
            ),
      soldCounts: parsed.soldCounts && typeof parsed.soldCounts === 'object' ? parsed.soldCounts : {},
      autoRestockItems:
        parsed.autoRestockItems && typeof parsed.autoRestockItems === 'object'
          ? parsed.autoRestockItems
          : {},
      autoRestockItemLimits:
        parsed.autoRestockItemLimits && typeof parsed.autoRestockItemLimits === 'object'
          ? parsed.autoRestockItemLimits
          : {},
      techExp: typeof parsed.techExp === 'number' ? parsed.techExp : 0,
      goalStage: typeof parsed.goalStage === 'number' ? parsed.goalStage : 0,
      monthlyPolicy:
        parsed.monthlyPolicy === 'aggressive' ||
        parsed.monthlyPolicy === 'alchemy' ||
        parsed.monthlyPolicy === 'saving'
          ? parsed.monthlyPolicy
          : 'none',
      todayPurchaseCost: typeof parsed.todayPurchaseCost === 'number' ? parsed.todayPurchaseCost : 0,
      todayItemSales:
        parsed.todayItemSales && typeof parsed.todayItemSales === 'object'
          ? parsed.todayItemSales
          : {},
      itemDailySalesHistory: (() => {
        const clean: Record<number, number[]> = {};
        if (parsed.itemDailySalesHistory && typeof parsed.itemDailySalesHistory === 'object') {
          for (const [k, arr] of Object.entries(parsed.itemDailySalesHistory)) {
            const id = Number(k);
            if (!Number.isInteger(id) || id <= 0 || !Array.isArray(arr)) continue;
            const nums = arr
              .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0)
              .slice(-30);
            if (nums.length > 0) clean[id] = nums;
          }
        }
        return clean;
      })(),
      monthlySalesGold: typeof parsed.monthlySalesGold === 'number' ? parsed.monthlySalesGold : 0,
      monthlyMaintenanceCost:
        typeof parsed.monthlyMaintenanceCost === 'number' ? parsed.monthlyMaintenanceCost : 0,
      monthlyPurchaseCost:
        typeof parsed.monthlyPurchaseCost === 'number' ? parsed.monthlyPurchaseCost : 0,
      monthlySoldQty: typeof parsed.monthlySoldQty === 'number' ? parsed.monthlySoldQty : 0,
      monthlyVisitors: typeof parsed.monthlyVisitors === 'number' ? parsed.monthlyVisitors : 0,
      monthlyBuyers: typeof parsed.monthlyBuyers === 'number' ? parsed.monthlyBuyers : 0,
      monthlyDaysCount: typeof parsed.monthlyDaysCount === 'number' ? parsed.monthlyDaysCount : 0,
      monthlyBestDaySales:
        typeof parsed.monthlyBestDaySales === 'number' ? parsed.monthlyBestDaySales : 0,
      monthlyBestDayLabel:
        typeof parsed.monthlyBestDayLabel === 'string' ? parsed.monthlyBestDayLabel : '',
      monthlyItemSales:
        parsed.monthlyItemSales && typeof parsed.monthlyItemSales === 'object'
          ? parsed.monthlyItemSales
          : {},
      pendingMonthlyReport: parsed.pendingMonthlyReport ?? null,
      lastMonthlyReport: parsed.lastMonthlyReport ?? null,
      firuExp: typeof parsed.firuExp === 'number' ? parsed.firuExp : 0,
      sioExp: typeof parsed.sioExp === 'number' ? parsed.sioExp : 0,
      firuWeaponId: typeof parsed.firuWeaponId === 'number' ? parsed.firuWeaponId : null,
      sioWeaponId: typeof parsed.sioWeaponId === 'number' ? parsed.sioWeaponId : null,
      firuTrainingAtk: typeof parsed.firuTrainingAtk === 'number' ? parsed.firuTrainingAtk : 0,
      sioTrainingAtk: typeof parsed.sioTrainingAtk === 'number' ? parsed.sioTrainingAtk : 0,
      defeatedBossAreaIds: Array.isArray(parsed.defeatedBossAreaIds)
        ? parsed.defeatedBossAreaIds
        : [],
      autoProcessSlots: typeof parsed.autoProcessSlots === 'number' ? Math.max(1, Math.min(MAX_AUTO_PROCESS_SLOTS, parsed.autoProcessSlots)) : 1,
      autoProcessItemIds: Array.isArray(parsed.autoProcessItemIds) ? parsed.autoProcessItemIds : [],
      autoProcessItemCounts: (() => {
        const clean: Record<number, AutoProcessCount> = {};
        if (parsed.autoProcessItemCounts && typeof parsed.autoProcessItemCounts === 'object') {
          for (const [k, v] of Object.entries(parsed.autoProcessItemCounts)) {
            const norm = normalizeAutoProcessCount(v);
            if (norm !== null) {
              clean[Number(k)] = norm;
            }
          }
        }
        return clean;
      })(),
      todaySynthesized: typeof parsed.todaySynthesized === 'number' ? parsed.todaySynthesized : 0,
      speed:
        parsed.speed === 1 || parsed.speed === 2 || parsed.speed === 3 || parsed.speed === 4
          ? parsed.speed
          : base.speed,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : base.soundEnabled,
      saleSfxPattern: normalizeSaleSfxPattern(parsed.saleSfxPattern),
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : base.bgmEnabled,
      bgmVolume:
        typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)
          ? Math.min(1, Math.max(0, parsed.bgmVolume))
          : base.bgmVolume,
      marketStocks: (() => {
        const merged = { ...createInitialMarketStocks(), ...(parsed.marketStocks ?? {}) };
        const stage = typeof parsed.goalStage === 'number' ? parsed.goalStage : 0;
        const cap = getMarketDailyStockCap(stage);
        for (const gm of getGoalMarketItems(stage)) {
          if (merged[gm.itemId] === undefined) {
            merged[gm.itemId] = cap;
          }
        }
        const defeated = Array.isArray(parsed.defeatedBossAreaIds) ? parsed.defeatedBossAreaIds : [];
        for (const bm of getBossUnlockedMarketItems(defeated)) {
          if (merged[bm.itemId] === undefined) {
            merged[bm.itemId] = cap;
          }
        }
        if (merged[3001] === undefined) merged[3001] = cap;
        if (merged[3002] === undefined) merged[3002] = cap;
        delete merged[NEWSPAPER_ITEM_ID];
        return merged;
      })(),
      newspaperSubscribed: Boolean(parsed.newspaperSubscribed),
      newspaperDailyQty:
        typeof parsed.newspaperDailyQty === 'number' && parsed.newspaperDailyQty > 0
          ? Math.max(NEWSPAPER_MIN_DAILY_QTY, Math.min(NEWSPAPER_MAX_DAILY_QTY, Math.round(parsed.newspaperDailyQty)))
          : parsed.newspaperSubscribed
            ? NEWSPAPER_DEFAULT_DAILY_QTY
            : 0,
      newspaperContractDaysLeft: parsed.newspaperSubscribed
        ? typeof parsed.newspaperContractDaysLeft === 'number' && parsed.newspaperContractDaysLeft >= 0
          ? Math.min(NEWSPAPER_CONTRACT_DAYS, Math.round(parsed.newspaperContractDaysLeft))
          : NEWSPAPER_CONTRACT_DAYS
        : 0,
      inventoryBatches: reconcileInventoryBatches(
        parsed.inventoryBatches && typeof parsed.inventoryBatches === 'object'
          ? parsed.inventoryBatches
          : undefined,
        parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : base.inventory
      ),
      synthesizedItemIds: Array.isArray(parsed.synthesizedItemIds)
        ? parsed.synthesizedItemIds.filter((id): id is number => typeof id === 'number')
        : (parsed.totalSynthesized ?? 0) > 0
          ? (Array.isArray(parsed.discoveredItemIds) ? parsed.discoveredItemIds : []).filter((id) =>
              PROCESSED_OUTPUT_IDS.has(id)
            )
          : [],
      isRunning: false,
    };
}

export function loadGameState(): GameState {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return hydrateGameState(parsed);
  } catch {
    return createInitialGameState();
  }
}

export type SaveSlotId = 1 | 2 | 3;
export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

export interface SaveSlotSummary {
  slot: SaveSlotId;
  savedAt: string;
  dateLabel: string;
  level: number;
  gold: number;
  debt: number;
  debtPaidOff: boolean;
  shelfCount: number;
  goalStage: number;
}

interface SaveSlotPayload {
  savedAt: string;
  state: GameState;
}

function getSlotStorageKey(slot: SaveSlotId): string {
  return `${SAVE_STORAGE_KEY}_slot_${slot}`;
}

function formatSavedTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildSlotSummary(slot: SaveSlotId, payload: SaveSlotPayload): SaveSlotSummary {
  const s = hydrateGameState(payload.state);
  return {
    slot,
    savedAt: payload.savedAt,
    dateLabel: `${s.year}年目 ${s.month}月 ${s.day}日`,
    level: s.level,
    gold: s.gold,
    debt: s.debt,
    debtPaidOff: s.debtPaidOff,
    shelfCount: s.shelfCount,
    goalStage: s.goalStage ?? 0,
  };
}

export function getSaveSlotSummaries(): Array<SaveSlotSummary | null> {
  return SAVE_SLOT_IDS.map((slot) => {
    try {
      const raw = window.localStorage.getItem(getSlotStorageKey(slot));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SaveSlotPayload>;
      if (!parsed || !parsed.state || typeof parsed.state !== 'object') return null;
      return buildSlotSummary(slot, {
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '保存済み',
        state: parsed.state as GameState,
      });
    } catch {
      return null;
    }
  });
}

export function saveToSlot(slot: SaveSlotId, state: GameState): SaveSlotSummary | null {
  try {
    const payload: SaveSlotPayload = {
      savedAt: formatSavedTimestamp(new Date()),
      state,
    };
    window.localStorage.setItem(getSlotStorageKey(slot), JSON.stringify(payload));
    return buildSlotSummary(slot, payload);
  } catch {
    return null;
  }
}

export function loadFromSaveSlot(slot: SaveSlotId): GameState | null {
  try {
    const raw = window.localStorage.getItem(getSlotStorageKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveSlotPayload>;
    if (!parsed || !parsed.state || typeof parsed.state !== 'object') return null;
    const hydrated = hydrateGameState(parsed.state as Partial<GameState>);
    return {
      ...hydrated,
      isRunning: false,
      townMessage: `セーブスロット${slot}（${hydrated.year}年目 ${hydrated.month}月 ${hydrated.day}日）を読み込みました！`,
    };
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slot: SaveSlotId): void {
  try {
    window.localStorage.removeItem(getSlotStorageKey(slot));
  } catch {
    // Ignore storage errors
  }
}

export function resetAllGameData(): GameState {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  const fresh = createInitialGameState();
  return {
    ...fresh,
    townMessage: 'ゲームを最初からリセットしました！今日も一緒に頑張りましょう！',
  };
}

/**
 * Mid-game Test Play state preset (accessible from Settings).
 * Ready to test: month-end batch goal meeting (Day 29), forest boss fight (all 10 drops found),
 * weapon equipping, exclusive EXP items, 6-rank boss-locked processing, and after-closing auto-process!
 */
export function createMidGameTestState(): GameState {
  const base = createInitialGameState();
  const forestKeys = getAreaAllDropKeys('forest');
  const capeKeys = getAreaAllDropKeys('cape');
  const plainsKeys = getAreaAllDropKeys('plains');
  const discoveredDropKeys = [
    ...capeKeys,
    ...plainsKeys,
    ...forestKeys,
    'firu_4_0', 'firu_4_1', 'sio_4_0',
  ];
  const inventory: Record<number, number> = {
    380: 35, 400: 40, 450: 30, 90: 25, 95: 20, 110: 22, 200: 18, 410: 16, 760: 12,
    480: 15, 640: 10, 600: 14, 1010: 8, 1050: 6, 1060: 5, 240: 10,
    3001: 4, 3006: 2, 3009: 2, 3015: 1, 3018: 1, 3023: 1,
    3101: 3, 3102: 2, 3103: 1,
  };
  const marketStocks = { ...createInitialMarketStocks() };
  const cap = getMarketDailyStockCap(3);
  for (const m of SPEC_MARKET_ITEMS) marketStocks[m.itemId] = cap;
  for (const gm of getGoalMarketItems(3)) marketStocks[gm.itemId] = cap;
  for (const bm of getBossUnlockedMarketItems(['cape', 'plains'])) marketStocks[bm.itemId] = cap;

  return {
    ...base,
    year: 1,
    month: 4,
    day: 29,
    timeMinutes: OPEN_DAY_MINUTES,
    gold: 38000,
    bankDeposit: 15000,
    debt: 52000,
    debtPaidOff: false,
    investment: 12000,
    hp: 165,
    maxHp: 165,
    fame: 95,
    tech: 58,
    popularity: 48,
    hinpu: 55,
    dirt: 4,
    level: 16,
    exp: 55,
    shelfCount: 7,
    shelfSlots: [410, 760, 3009, 3014, 200, 95, 400, null, null, null],
    maxInventory: 450,
    maxItemTypes: 28,
    autoRestockLimit: 20,
    autoProcessSlots: 2,
    autoProcessSlotCaps: [20, 10, 10, 10, 10],
    autoProcessItemIds: [380, 400],
    firuLv: 19,
    firuExp: 45,
    firuWeaponId: 3014,
    firuTrainingAtk: 10,
    sioLv: 34,
    sioExp: 30,
    sioWeaponId: 3016,
    sioTrainingAtk: 8,
    unlockedAreaIds: ['cape', 'plains', 'forest', 'mountain'],
    defeatedBossAreaIds: ['cape', 'plains'],
    discoveredDropKeys,
    discoveredItemIds: Array.from(new Set([...Object.keys(inventory).map(Number), 3014, 3016])),
    synthesizedItemIds: [381, 405, 3009],
    inventory,
    soldCounts: {
      380: 260, 400: 240, 450: 215, 90: 210, 95: 185, 110: 150, 200: 180, 410: 95, 760: 75,
      3001: 18, 3009: 12, 3014: 6,
    },
    marketStocks,
    goalStage: 3,
    monthlyPolicy: 'alchemy',
    totalSoldCount: 2800,
    totalEarnedGold: 185000,
    totalSynthesized: 140,
    morningGold: 38000,
    monthlySalesGold: 68000,
    monthlyMaintenanceCost: 4800,
    monthlyPurchaseCost: 31500,
    monthlySoldQty: 920,
    monthlyVisitors: 780,
    monthlyBuyers: 520,
    monthlyDaysCount: 28,
    monthlyBestDaySales: 3850,
    monthlyBestDayLabel: '1年目 4月 21日',
    monthlyItemSales: {
      381: { qty: 180, gold: 4580 },
      405: { qty: 120, gold: 5160 },
      410: { qty: 142, gold: 9650 },
      760: { qty: 118, gold: 9120 },
      3009: { qty: 26, gold: 5840 },
      200: { qty: 94, gold: 4520 },
    },
    monthlyStockoutStats: {
      381: { missedTimes: 18, missedQty: 34, missedSalesGold: 816, missedProfitGold: 612 },
      410: { missedTimes: 14, missedQty: 26, missedSalesGold: 1768, missedProfitGold: 728 },
      3009: { missedTimes: 9, missedQty: 12, missedSalesGold: 2688, missedProfitGold: 2688 },
      200: { missedTimes: 7, missedQty: 15, missedSalesGold: 720, missedProfitGold: 240 },
    },
    monthlyExpiredQty: 6,
    monthlyExpiredValueGold: 280,
    dirtSubPoints: 40,
    monthlyCleanAwardEligible: true,
    animals: {
      ...INITIAL_ANIMALS,
      chicken: 1,
      lucky_cat: 1,
      broom_rabbit: 1,
    },
    dailyHistory: [
      { dateLabel: '1年目 4月 22日', salesGold: 2120, netProfit: 1620, visitors: 28 },
      { dateLabel: '1年目 4月 23日', salesGold: 2680, netProfit: 2140, visitors: 32 },
      { dateLabel: '1年目 4月 24日', salesGold: 1940, netProfit: 1420, visitors: 25 },
      { dateLabel: '1年目 4月 25日', salesGold: 3120, netProfit: 2540, visitors: 36 },
      { dateLabel: '1年目 4月 26日', salesGold: 3480, netProfit: 2880, visitors: 39 },
      { dateLabel: '1年目 4月 27日', salesGold: 2950, netProfit: 2380, visitors: 34 },
      { dateLabel: '1年目 4月 28日', salesGold: 3620, netProfit: 3040, visitors: 42 },
    ],
    dailyRecords: {
      bestSalesGold: 3850,
      bestNetProfit: 3040,
      worstNetDeficit: -120,
      bestVisitors: 42,
    },
    townMessage: 'テストプレイ（物語中盤）を読み込みました！メロウの森のボス戦・武器装備・自動加工・月末会議をお試しください！',
    processMessageLine1: 'Rank 1〜3の加工が解放済み！（Rank 4以降はボス撃破で解放）',
    processMessageLine2: '自動加工 2/5枠（登録済み：イシュワルド水・小麦粉）',
  };
}

export function saveGameState(state: GameState): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
