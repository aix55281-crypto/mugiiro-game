import {
  GameState,
  INITIAL_ANIMALS,
} from '../gameData';
import {
  AREA_BOSS_MAP,
  getBossUnlockedMarketItems,
  isWeaponItem,
} from '../adventureCatalog';
import {
  getGoalMarketItems,
  getMaintenanceDiscountRate,
} from '../monthlyGoals';
import {
  MarketFairType,
  SPEC_ITEM_MAP,
  SPEC_ITEMS,
  SPEC_MARKET_ITEMS,
  SpecItemDef,
} from '../specCatalog';

export const PROCESSED_OUTPUT_IDS = new Set<number>(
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

// 保管種類枠の上限は撤廃済みのため常に true を返す（既存セーブ互換のため関数と型は維持）
export function canHoldItemType(_state: GameState, _itemId: number): boolean {
  return true;
}

export function canFitProcessedOutput(
  _state: Pick<GameState, 'inventory' | 'maxItemTypes'>,
  _inputItemId: number,
  _outputItemId: number,
  _consumedInputQty: number
): boolean {
  return true;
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


export function getEffectiveItemDef(_state: GameState, itemId: number): SpecItemDef | null {
  return SPEC_ITEM_MAP[itemId] ?? null;
}


export function addDiscoveredItem(ids: number[] | undefined, itemId: number): number[] {
  const list = ids ?? [];
  return list.includes(itemId) ? list : [...list, itemId];
}

