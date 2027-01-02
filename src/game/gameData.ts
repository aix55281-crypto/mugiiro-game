import { ExpiredItemSummary, ItemBatch, reconcileInventoryBatches } from './expiration';
import { SaleSfxPatternId } from './sfx';
import { SPEC_MARKET_ITEMS } from './specCatalog';

export type AnimalId =
  | 'chicken'
  | 'cow'
  | 'sheep'
  | 'guard_dog'
  | 'lucky_cat'
  | 'broom_rabbit'
  | 'horse'
  | 'elephant';

export interface AnimalDef {
  id: AnimalId;
  name: string;
  price: number;
  effectText: string;
}

export type ExplorerId = 'firu' | 'sio';
export type ProcessBatchSize = 1 | 5 | 10 | 'max';
export type AutoProcessCount = number | 'max';
export type RuveruTask = 'none' | 'clean' | 'attract' | 'rest' | 'develop';
export type AnimalProductionMode = 'low' | 'normal' | 'max';
export type MonthlyPolicyId = 'none' | 'aggressive' | 'alchemy' | 'saving';

export function formatCompactCount(n: number): string {
  const v = Math.floor(Number.isFinite(n) ? n : 0);
  const abs = Math.abs(v);
  if (abs >= 100_000_000) return `${Math.trunc(v / 100_000_000)}億`;
  if (abs >= 10_000_000) return `${Math.trunc(v / 10_000_000)}千万`;
  if (abs >= 10_000) return `${Math.trunc(v / 10_000)}万`;
  if (abs >= 1_000) return `${Math.trunc(v / 1_000)}千`;
  return String(v);
}

export function formatShelfSoldCount(n: number): string {
  const v = Math.floor(Number.isFinite(n) ? n : 0);
  const abs = Math.abs(v);
  if (abs >= 100_000_000) return `${Math.trunc(v / 100_000_000)}億`;
  if (abs >= 10_000_000) return `${Math.trunc(v / 10_000_000)}千万`;
  if (abs >= 100_000) return `${Math.trunc(v / 10_000)}万`;
  return v.toLocaleString();
}

export interface ItemSaleSummary {
  itemId: number;
  name: string;
  icon: string;
  qty: number;
  gold: number;
}

export interface ItemMarginSummary {
  itemId: number;
  name: string;
  icon: string;
  qty: number;
  salesGold: number;
  unitSellPrice: number;
  unitCost: number;
  costSource: 'market' | 'material' | 'drop';
  costGold: number;
  profitGold: number;
  unitProfit: number;
  marginPct: number;
}

export interface StockoutStats {
  missedTimes: number;
  missedQty: number;
  missedSalesGold: number;
  missedProfitGold: number;
}

export interface StockoutItemSummary {
  itemId: number;
  name: string;
  icon: string;
  missedTimes: number;
  missedQty: number;
  missedSalesGold: number;
  missedProfitGold: number;
  actionHint: string;
}

export interface MonthlyRecommendation {
  kind: 'top_seller' | 'margin' | 'process' | 'operations';
  title: string;
  detail: string;
  itemId?: number;
  itemName?: string;
  itemIcon?: string;
}

export interface ClearedGoalSummary {
  stage: number;
  title: string;
  rewardGold: number;
  rewardFame: number;
  rewardTech: number;
}

export interface MonthlyReportData {
  id: string;
  monthLabel: string;
  isInterim: boolean;
  salesGold: number;
  maintenanceCost: number;
  operatingProfit: number;
  purchaseCost: number;
  finalNetProfit?: number;
  soldQty: number;
  visitors: number;
  buyers: number;
  daysCount: number;
  bestDaySales: number;
  bestDayLabel: string;
  topItems: ItemSaleSummary[];
  recommendations: MonthlyRecommendation[];
  goalStageBefore: number;
  goalStageAfter: number;
  goalCleared: boolean;
  clearedGoalTitle: string | null;
  clearedGoals?: ClearedGoalSummary[];
  unlockedMarketItems: Array<{
    itemId: number;
    name: string;
    buyPrice: number;
    sellPrice: number;
    icon: string;
  }>;
  unlockedFeatures: string[];
  rewardGold: number;
  rewardFame: number;
  rewardTech: number;
  netMarginPct?: number;
  grossProfitGold?: number;
  grossMarginPct?: number;
  buyerRatePct?: number;
  avgCustomerSpend?: number;
  overallGrade?: 'S' | 'A' | 'B' | 'C';
  itemMargins?: ItemMarginSummary[];
  stockoutTotalTimes?: number;
  stockoutTotalQty?: number;
  stockoutLostSalesGold?: number;
  stockoutLostProfitGold?: number;
  stockoutItems?: StockoutItemSummary[];
  expiredTotalQty?: number;
  expiredTotalValueGold?: number;
  cleanAwardWon?: boolean;
}

export interface LovePieceStats {
  inheritedFromName: string;
  category: string;
  price: number;
  demand: number;
  attrs: {
    medicine: number;
    food: number;
    life: number;
    specialty: number;
  };
}

export interface ExpeditionMission {
  explorer: ExplorerId;
  areaId: string;
  areaName: string;
  targetDropKey: string | null;
  daysRemaining: number;
  totalDays: number;
  mode?: 'explore' | 'train' | 'boss';
  trainingCourseId?: 'basic' | 'combat' | 'weapon';
}

export interface LevelUpReport {
  fromLevel: number;
  toLevel: number;
  maxHpGain: number;
  fameGain: number;
  techGain: number;
  newMaxHp: number;
  newFame: number;
  newTech: number;
}

export interface ExpeditionReturnReport {
  id: string;
  explorer: ExplorerId;
  areaId: string;
  areaName: string;
  targetDropKey: string | null;
  succeeded: boolean;
  foundItemId: number | null;
  foundItemName: string | null;
  qty: number;
  newlyDiscovered: boolean;
  lvUp: number;
  injured: 'none' | 'light' | 'heavy';
  summaryMessage: string;
  mode?: 'explore' | 'train' | 'boss';
  monsterName?: string | null;
  battleWon?: boolean;
  bonusItemId?: number | null;
  bonusItemName?: string | null;
  bonusQty?: number;
  expGained?: number;
  trainingAtkGain?: number;
  bossDefeatedFirstTime?: boolean;
  unlockedRank?: number | null;
  unlockedMarketNames?: string[];
  medicalCost?: number;
  injuryDays?: number;
}

export interface DailyHistoryEntry {
  dateLabel: string;
  salesGold: number;
  netProfit: number;
  visitors: number;
}

export interface DailyRecords {
  bestSalesGold: number | null;
  bestNetProfit: number | null;
  worstNetDeficit: number | null;
  bestVisitors: number | null;
}

export interface DailyReport {
  dateLabel: string;
  visitors: number;
  buyers: number;
  soldQty: number;
  salesGold: number;
  maintenanceCost: number;
  netProfit: number;
  monthlyNetProfit: number;
  gainedExp: number;
  leveledUpTo: number | null;
  notes: string[];
  newRecords?: Array<{
    kind: 'sales' | 'profit' | 'deficit' | 'visitors';
    label: string;
  }>;
  operatingProfit?: number;
  purchaseCost?: number;
  finalNetProfit?: number;
  topItems?: ItemSaleSummary[];
  avgSpendPerBuyer?: number;
  rank?: 'S' | 'A' | 'B' | 'C';
  rankTag?: string;
  maintenanceDiscountPct?: number;
  expiredItems?: ExpiredItemSummary[];
  expiredQty?: number;
  expiredValueGold?: number;
  autoProcessedItems?: Array<{
    itemId: number;
    name: string;
    qty: number;
    bonusQty?: number;
  }>;
}

export interface GameState {
  gold: number;
  bankDeposit: number;
  debt: number;
  debtPaidOff: boolean;
  investment: number;
  year: number;
  month: number;
  day: number;
  timeMinutes: number; // 480 (08:00) .. 1080 (18:00)
  hp: number;
  maxHp: number;
  fame: number;
  tech: number;
  techExp: number;
  popularity: number;
  feverDays: number;
  hinpu: number; // 0-100: <50 normal customers, >=50 wealthy customers
  dirt: number;
  exp: number;
  level: number;
  shelfCount: number; // 3 .. 10
  shelfSlots: Array<number | null>; // length 10
  maxInventory: number;
  maxItemTypes: number;
  autoRestockLimit: number;
  autoRestockItems: Record<number, boolean>;
  autoRestockItemLimits?: Record<number, number>;
  strictProcessUnlock: boolean; // true = require 200 sold to process (spec), false = free
  manualNegotiation: boolean; // true = pause on customer offer for manual price negotiation
  guildPoints: number;
  tournamentEntered: boolean;
  hasLotteryTicket: boolean;
  newspaperSubscribed: boolean;
  newspaperDailyQty?: number;
  newspaperContractDaysLeft?: number;
  firuLv: number;
  sioLv: number;
  firuInjuryDays: number;
  sioInjuryDays: number;
  firuMission: ExpeditionMission | null;
  sioMission: ExpeditionMission | null;
  pendingExpeditionReports?: ExpeditionReturnReport[];
  pendingLevelUp?: LevelUpReport | null;
  ruveruTask: RuveruTask;
  animalProductionMode: AnimalProductionMode;
  lovePieceStats: LovePieceStats | null;
  processBatchSize: ProcessBatchSize;
  isRunning: boolean;
  speed: 1 | 2 | 3 | 4;
  soundEnabled: boolean;
  saleSfxPattern: SaleSfxPatternId;
  bgmEnabled: boolean;
  bgmVolume: number; // 0 .. 1
  selectedShelfIndex: number;
  selectedProcessItemId: number | null;
  townMessage: string;
  processMessageLine1: string;
  processMessageLine2: string;
  totalSoldCount: number;
  totalEarnedGold: number;
  totalSynthesized: number;
  morningGold: number;
  todaySales: number;
  todaySoldQty: number;
  todayVisitors: number;
  todayBuyers: number;
  monthlyNetProfit: number;
  lastMonthNetProfit: number;
  lastDailyReport: DailyReport | null;
  dailyHistory?: DailyHistoryEntry[];
  dailyRecords?: DailyRecords;
  lastMorningAnimalNote: string | null;
  lastMorningExpiredNote?: string | null;
  animals: Record<AnimalId, number>;
  animalActive: Record<AnimalId, boolean>;
  unlockedAreaIds: string[];
  areaExploreCounts?: Record<string, number>;
  discoveredDropKeys: string[];
  discoveredItemIds: number[];
  synthesizedItemIds?: number[];
  triggeredEventIds: string[];
  inventory: Record<number, number>;
  inventoryBatches?: Record<number, ItemBatch[]>;
  soldCounts: Record<number, number>;
  marketStocks: Record<number, number>;
  goalStage: number;
  monthlyPolicy: MonthlyPolicyId;
  todayPurchaseCost: number;
  todayItemSales: Record<number, { qty: number; gold: number }>;
  itemDailySalesHistory?: Record<number, number[]>;
  monthlySalesGold: number;
  monthlyMaintenanceCost: number;
  monthlyPurchaseCost: number;
  monthlySoldQty: number;
  monthlyVisitors: number;
  monthlyBuyers: number;
  monthlyDaysCount: number;
  monthlyBestDaySales: number;
  monthlyBestDayLabel: string;
  monthlyItemSales: Record<number, { qty: number; gold: number }>;
  monthlyStockoutStats?: Record<number, StockoutStats>;
  monthlyExpiredQty?: number;
  monthlyExpiredValueGold?: number;
  dirtSubPoints?: number;
  monthlyCleanAwardEligible?: boolean;
  pendingMonthlyReport: MonthlyReportData | null;
  lastMonthlyReport: MonthlyReportData | null;
  firuExp: number;
  sioExp: number;
  firuWeaponId: number | null;
  sioWeaponId: number | null;
  firuTrainingAtk: number;
  sioTrainingAtk: number;
  defeatedBossAreaIds: string[];
  autoProcessSlots: number;
  autoProcessSlotCaps?: number[];
  autoProcessItemIds: number[];
  autoProcessItemCounts: Record<number, AutoProcessCount>;
  todaySynthesized: number;
}

export const ASSET_PATHS = {
  shopCounter: './assets/game/shop_counter_bg.jpg',
  shopCounterFg: './assets/game/shop_counter_fg.png',
  shopMeetingBg: './assets/game/shop_counter_bg.jpg',
  shopShelfUnit: './assets/game/shop_shelf_unit.jpg',
  spriteMugi: './assets/game/slices/tico_stand.png',
  spriteRuveru: './assets/game/slices/ruveru_stand.png',
  spriteCustomer: './assets/game/slices/sprite_customer.png',
  catSprites: {
    frontIdle: './assets/game/slices/cat_front_idle.png',
    backIdle: './assets/game/slices/cat_back_idle.png',
    leftIdle: './assets/game/slices/cat_left_idle.png',
    rightIdle: './assets/game/slices/cat_right_idle.png',
    frontWalk1: './assets/game/slices/cat_front_walk1.png',
    frontWalk2: './assets/game/slices/cat_front_walk2.png',
    leftWalk1: './assets/game/slices/cat_left_walk1.png',
    leftWalk2: './assets/game/slices/cat_left_walk2.png',
    rightWalk1: './assets/game/slices/cat_right_walk1.png',
    rightWalk2: './assets/game/slices/cat_right_walk2.png',
    sitting: './assets/game/slices/cat_sitting.png',
    surprised: './assets/game/slices/cat_surprised.png',
  },
  townMap: './assets/game/asteria_town_map.jpg',
  sceneFarm: './assets/game/scene_farm.jpg',
  sceneAnimals: './assets/game/scene_animals.jpg',
  sceneCave: './assets/game/scene_cave.jpg',
  mugiPortrait: './assets/game/slices/tico_normal.png',
  apprenticePortrait: './assets/game/slices/ruveru_normal.png',
  ticoExpressions: {
    normal: './assets/game/slices/tico_normal.png',
    happy: './assets/game/slices/tico_happy.png',
    angry: './assets/game/slices/tico_angry.png',
    sad: './assets/game/slices/tico_sad.png',
    surprised: './assets/game/slices/tico_surprised.png',
    blush: './assets/game/slices/tico_blush.png',
  },
  ruveruExpressions: {
    normal: './assets/game/slices/ruveru_normal.png',
    happy: './assets/game/slices/ruveru_happy.png',
    angry: './assets/game/slices/ruveru_angry.png',
    surprised: './assets/game/slices/ruveru_surprised.png',
    sweat: './assets/game/slices/ruveru_sweat.png',
    sigh: './assets/game/slices/ruveru_sigh.png',
  },
  sioStand: './assets/game/slices/sio_stand.png',
  firuStand: './assets/game/slices/firu_stand.png',
  sioExpressions: {
    normal: './assets/game/slices/sio_normal.png',
    happy: './assets/game/slices/sio_happy.png',
    surprised: './assets/game/slices/sio_surprised.png',
    angry: './assets/game/slices/sio_angry.png',
    sad: './assets/game/slices/sio_sad.png',
    tired: './assets/game/slices/sio_tired.png',
  },
  firuExpressions: {
    normal: './assets/game/slices/firu_normal.png',
    happy: './assets/game/slices/firu_happy.png',
    surprised: './assets/game/slices/firu_surprised.png',
    sweat: './assets/game/slices/firu_sweat.png',
    blush: './assets/game/slices/firu_blush.png',
    sigh: './assets/game/slices/firu_sigh.png',
  },
  sioChibi: {
    find: './assets/game/slices/sio_chibi_find.png',
    run: './assets/game/slices/sio_chibi_run.png',
    rest: './assets/game/slices/sio_chibi_rest.png',
  },
  firuChibi: {
    find: './assets/game/slices/firu_chibi_find.png',
    run: './assets/game/slices/firu_chibi_run.png',
    rest: './assets/game/slices/firu_chibi_rest.png',
  },
  alchemyHeader: './assets/game/slices/alchemy_header.png',
  parchmentTile: './assets/game/slices/parchment_tile.png',
} as const;

export const ANIMAL_DEFS: AnimalDef[] = [
  { id: 'chicken', name: '鶏', price: 300, effectText: '毎朝 卵を生産' },
  { id: 'cow', name: '牛', price: 600, effectText: '毎朝 ミルクを生産' },
  { id: 'sheep', name: '羊', price: 800, effectText: '毎朝 羊毛を生産' },
  { id: 'guard_dog', name: '番犬', price: 1000, effectText: '泥棒を撃退' },
  { id: 'lucky_cat', name: '幸運猫', price: 1500, effectText: '来客魅力+2/頭（最大+12）' },
  { id: 'broom_rabbit', name: 'ホウキ兎', price: 1200, effectText: '毎朝 汚れ-2〜3/頭（自動掃除）' },
  { id: 'horse', name: 'ファシミア馬', price: 3000, effectText: '毎朝 預金収入' },
  { id: 'elephant', name: '象', price: 5000, effectText: '毎朝 象牙を生産' },
];

export const INITIAL_ANIMALS: Record<AnimalId, number> = {
  chicken: 0,
  cow: 0,
  sheep: 0,
  guard_dog: 0,
  lucky_cat: 0,
  broom_rabbit: 0,
  horse: 0,
  elephant: 0,
};

export const INITIAL_ANIMAL_ACTIVE: Record<AnimalId, boolean> = {
  chicken: true,
  cow: true,
  sheep: true,
  guard_dog: true,
  lucky_cat: true,
  broom_rabbit: true,
  horse: true,
  elephant: true,
};

export const MAX_SHELF_SLOTS = 10;

export function createInitialMarketStocks(): Record<number, number> {
  const stocks: Record<number, number> = {};
  for (const m of SPEC_MARKET_ITEMS) {
    stocks[m.itemId] = m.market === 'normal' ? 30 : 50;
  }
  return stocks;
}

export function createInitialGameState(): GameState {
  // Starter inventory from normal Ishwald market (spec: 2,000G, debt 100,000G, 3 shelves, 50 capacity)
  const initialInventory: Record<number, number> = {
    380: 15, // イシュワルド水
    400: 12, // 小麦粉
    450: 10, // イシュワルド米
  };

  return {
    gold: 2000,
    bankDeposit: 0,
    debt: 100000,
    debtPaidOff: false,
    investment: 0,
    year: 1,
    month: 1,
    day: 1,
    timeMinutes: 480, // 08:00
    hp: 50,
    maxHp: 50,
    fame: 5,
    tech: 5,
    techExp: 0,
    popularity: 0,
    feverDays: 0,
    hinpu: 0,
    dirt: 0,
    exp: 10,
    level: 1,
    shelfCount: 3,
    shelfSlots: [380, 400, 450, null, null, null, null, null, null, null],
    maxInventory: 50,
    maxItemTypes: 6,
    autoRestockLimit: 20,
    autoRestockItems: {},
    strictProcessUnlock: true,
    manualNegotiation: false,
    guildPoints: 0,
    tournamentEntered: false,
    hasLotteryTicket: false,
    newspaperSubscribed: false,
    newspaperDailyQty: 0,
    newspaperContractDaysLeft: 0,
    firuLv: 1,
    sioLv: 30,
    firuInjuryDays: 0,
    sioInjuryDays: 0,
    firuMission: null,
    sioMission: null,
    pendingExpeditionReports: [],
    pendingLevelUp: null,
    ruveruTask: 'none',
    animalProductionMode: 'normal',
    lovePieceStats: null,
    processBatchSize: 1,
    isRunning: false,
    speed: 1,
    soundEnabled: true,
    saleSfxPattern: 1,
    bgmEnabled: true,
    bgmVolume: 0.5,
    selectedShelfIndex: 0,
    selectedProcessItemId: 380,
    townMessage: 'レミュオール開店！目標は借金100,000Gの完済です。まずは「進行」や「市場」を試しましょう！',
    processMessageLine1: '所持している加工可能な商品を',
    processMessageLine2: '選んで加工できます（R1商品はボス未撃破でもOK・累計200個販売＋技術力で解禁）',
    totalSoldCount: 0,
    totalEarnedGold: 0,
    totalSynthesized: 0,
    morningGold: 2000,
    todaySales: 0,
    todaySoldQty: 0,
    todayVisitors: 0,
    todayBuyers: 0,
    monthlyNetProfit: 0,
    lastMonthNetProfit: 0,
    lastDailyReport: null,
    dailyHistory: [],
    dailyRecords: {
      bestSalesGold: null,
      bestNetProfit: null,
      worstNetDeficit: null,
      bestVisitors: null,
    },
    lastMorningAnimalNote: null,
    lastMorningExpiredNote: null,
    animals: { ...INITIAL_ANIMALS },
    animalActive: { ...INITIAL_ANIMAL_ACTIVE },
    unlockedAreaIds: ['cape'],
    areaExploreCounts: {},
    discoveredDropKeys: [],
    discoveredItemIds: [380, 400, 450],
    synthesizedItemIds: [],
    triggeredEventIds: [],
    inventory: initialInventory,
    inventoryBatches: reconcileInventoryBatches(undefined, initialInventory),
    soldCounts: {},
    marketStocks: createInitialMarketStocks(),
    goalStage: 0,
    monthlyPolicy: 'none',
    todayPurchaseCost: 0,
    todayItemSales: {},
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
    dirtSubPoints: 0,
    monthlyCleanAwardEligible: true,
    pendingMonthlyReport: null,
    lastMonthlyReport: null,
    firuExp: 0,
    sioExp: 0,
    firuWeaponId: null,
    sioWeaponId: null,
    firuTrainingAtk: 0,
    sioTrainingAtk: 0,
    defeatedBossAreaIds: [],
    autoProcessSlots: 1,
    autoProcessSlotCaps: [10, 10, 10, 10, 10],
    autoProcessItemIds: [],
    autoProcessItemCounts: {},
    todaySynthesized: 0,
  };
}
