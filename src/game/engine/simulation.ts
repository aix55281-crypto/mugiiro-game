import {
  AnimalId,
  ClearedGoalSummary,
  DailyReport,
  ExpeditionReturnReport,
  ExplorerId,
  GameState,
  INITIAL_ANIMAL_ACTIVE,
  INITIAL_ANIMALS,
  ItemMarginSummary,
  MAX_SHELF_SLOTS,
  MonthlyPolicyId,
  MonthlyReportData,
  StockoutItemSummary,
  StockoutStats,
} from '../gameData';
import {
  AREA_BOSS_MAP,
  getBossUnlockedMarketItems,
} from '../adventureCatalog';
import {
  advanceMorningExpiration,
  getExpiringUrgentQty,
  isItemDiscountedExpiring,
  ItemBatch,
  reconcileInventoryBatches,
} from '../expiration';
import {
  buildMonthlyRecommendations,
  buildTopItemSummaries,
  evaluateGoalProgress,
  getGoalMarketItems,
  getMaintenanceDiscountRate,
  getMarketDailyStockCap,
  getWealthyCustomerBonus,
  SHOP_GOALS,
} from '../monthlyGoals';
import {
  ItemCategory,
  SPEC_ITEM_MAP,
  SPEC_MARKET_ITEMS,
} from '../specCatalog';
import {
  isProcessedProduct,
  getEffectiveMarketBuyPrice,
  OPEN_DAY_MINUTES,
  SHOP_OPEN_MINUTES,
  SHOP_CLOSE_MINUTES,
  DAY_END_MINUTES,
  TimePhase,
  isHerbMarketDay,
  isFruitMarketDay,
  isWeaponMarketDay,
  isSpecialtyMarketDay,
  isMarketFairOpen,
  NEWSPAPER_ITEM_ID,
  NEWSPAPER_CONTRACT_DAYS,
  NEWSPAPER_MARKET_ENTRY,
  getNewspaperDailyQty,
  getDailyMaintenanceCost,
  computeStoreAttributes,
  AUTO_RESTOCK_UNLOCK_SOLD,
  INSTANT_RESTOCK_UNLOCK_SOLD,
  getMarketEntryForItem,
  isAutoRestockUnlockedBySales,
  canItemAutoRestock,
  getEffectiveItemAutoRestockLimit,
  getDirectWholesaleUnitPrice,
  getEffectiveItemDef,
  addDiscoveredItem,
} from './core';
import {
  getEstimatedItemUnitCost,
  getProcessSpec,
  getProcessingLockStatus,
  getAutoProcessSlotCap,
  getAutoProcessSlotGrade,
  getEffectiveAutoProcessTarget,
} from './processing';
import {
  checkAreaUnlocks,
  isAreaBossUnlocked,
  resolveTrainingReturn,
  resolveBossChallengeReturn,
  runExploration,
} from './exploration';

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


export function rollNightOrDayRandomEvent(
  state: GameState,
  phase: TimePhase,
  rng: () => number = Math.random
): GameState | null {
  const triggered = state.triggeredEventIds ?? [];

  // One-time non-giveaway explorer flavor events during open hours (10:30 - 17:50)
  if (phase === 'open' && state.timeMinutes >= 630 && state.timeMinutes <= 1070) {
    if (!triggered.includes('sio_birthday')) {
      return {
        ...state,
        triggeredEventIds: [...triggered, 'sio_birthday'],
        popularity: Math.min(100, state.popularity + 4),
        townMessage: '【キャライベント】シオの誕生日をお祝いした！シオとの絆が深まり人気+4！',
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
    const r = rng();
    if (r < 0.01) {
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
    const r = rng();
    if (r < 0.01) {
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
  const notes: string[] = [];

  // 7a. Morning Expiration Check (decrements daysLeft by 1; discards all <= 0 including leftover newspaper!)
  //     Run BEFORE auto-processing so freed warehouse space is accurately available.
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
  //     strictly respects state.maxInventory free space, gold, and slot target/cap!)
  let totalSynthesized = state.totalSynthesized;
  let autoProcPurchaseCost = 0;
  let autoProcCapLimited = false;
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
    if (needed > 0) {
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

