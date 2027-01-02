import {
  AutoProcessCount,
  createInitialGameState,
  createInitialMarketStocks,
  GameState,
  INITIAL_ANIMAL_ACTIVE,
  INITIAL_ANIMALS,
  MAX_SHELF_SLOTS,
} from '../gameData';
import {
  getAreaAllDropKeys,
  getBossUnlockedMarketItems,
} from '../adventureCatalog';
import {
  reconcileInventoryBatches,
} from '../expiration';
import {
  getGoalMarketItems,
  getMarketDailyStockCap,
} from '../monthlyGoals';
import {
  SPEC_MARKET_ITEMS,
} from '../specCatalog';
import { normalizeSaleSfxPattern } from '../sfx';
import {
  PROCESSED_OUTPUT_IDS,
  SAVE_STORAGE_KEY,
  OPEN_DAY_MINUTES,
  NEWSPAPER_ITEM_ID,
  NEWSPAPER_CONTRACT_DAYS,
  NEWSPAPER_DEFAULT_DAILY_QTY,
  NEWSPAPER_MIN_DAILY_QTY,
  NEWSPAPER_MAX_DAILY_QTY,
} from './core';
import {
  MAX_AUTO_PROCESS_SLOTS,
  normalizeAutoProcessCount,
} from './processing';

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

