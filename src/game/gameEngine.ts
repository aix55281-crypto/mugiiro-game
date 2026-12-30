import {
  ANIMAL_DEFS,
  AnimalId,
  createInitialGameState,
  createInitialMarketStocks,
  DailyReport,
  ExpeditionMission,
  ExplorerId,
  GameState,
  INITIAL_ANIMAL_ACTIVE,
  INITIAL_ANIMALS,
  MAX_SHELF_SLOTS,
  ProcessBatchSize,
  RuveruTask,
} from './gameData';
import {
  ItemCategory,
  SPEC_EXPLORATION_TABLES,
  SPEC_ITEM_MAP,
  SPEC_MARKET_ITEMS,
  SpecItemDef,
} from './specCatalog';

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

export const NEWSPAPER_ITEM_ID = 2000;
export const NEWSPAPER_MARKET_ENTRY = {
  itemId: NEWSPAPER_ITEM_ID,
  name: 'イシュワルド新聞',
  buyPrice: 64,
  market: 'normal' as const,
};

export function isNewspaperOfferUnlocked(state: GameState): boolean {
  const totalDays = (state.year - 1) * 360 + (state.month - 1) * 30 + state.day;
  return totalDays >= 15 || state.level >= 3 || state.fame >= 15;
}

export function getAvailableMarketItems(state: GameState) {
  const base = SPEC_MARKET_ITEMS.filter((m) => {
    if (m.market === 'normal') return true;
    if (m.market === 'herb') return isHerbMarketDay(state.day);
    if (m.market === 'fruit') return isFruitMarketDay(state.day);
    return false;
  });
  if (state.newspaperSubscribed) {
    return [...base, NEWSPAPER_MARKET_ENTRY];
  }
  return base;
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

export function getProcessSpec(
  item: SpecItemDef,
  tech: number
): { requiredInput: number; successRate: number; impossible: boolean } {
  if (item.processingDifficulty >= 9999 || item.processingOutputId === null) {
    return { requiredInput: 999, successRate: 0, impossible: true };
  }
  const lv = Math.max(1, Math.min(8, Math.round(item.processingDifficulty)));
  const table = KAKOU_LV_TABLES[lv] ?? KAKOU_LV_TABLES[1];
  const row = table.find((entry) => tech >= entry.minTech) ?? table[table.length - 1];
  return {
    requiredInput: row.req,
    successRate: row.rate,
    impossible: row.req >= 999,
  };
}

export function getProcessSuccessRate(item: SpecItemDef, tech: number): number {
  return getProcessSpec(item, tech).successRate;
}

export function isProcessingUnlocked(state: GameState, itemId: number): boolean {
  if (!state.strictProcessUnlock) return true;
  return (state.soldCounts[itemId] ?? 0) >= 200;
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

const AUTO_RESTOCK_LIMIT_STEPS = [0, 20, 50, 100, 200] as const;

export function toggleItemAutoRestock(state: GameState, itemId: number): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  const currentLimit =
    (state.autoRestockItems?.[itemId] ?? true) === false
      ? 0
      : (state.autoRestockItemLimits?.[itemId] ?? state.autoRestockLimit);
  const idx = AUTO_RESTOCK_LIMIT_STEPS.findIndex((v) => v >= currentLimit);
  const nextLimit =
    idx === -1 || idx === AUTO_RESTOCK_LIMIT_STEPS.length - 1
      ? AUTO_RESTOCK_LIMIT_STEPS[0]
      : AUTO_RESTOCK_LIMIT_STEPS[idx + 1];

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
        ? `「${def?.name ?? '商品'}」の自動仕入れを OFF にしました。`
        : `「${def?.name ?? '商品'}」の自動仕入れ上限を ${nextLimit}個 に設定しました。`,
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
  return {
    ...state,
    inventory: {
      ...state.inventory,
      [sourceItemId]: stock - 100,
      [LOVE_PIECE_ITEM_ID]: (state.inventory[LOVE_PIECE_ITEM_ID] ?? 0) + 1,
    },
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
    develop: '研究・開発（毎晩技術+1＆EXP+10）',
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
  let totalActualQty = 0;

  for (const line of offer.cart) {
    const stock = nextInventory[line.itemId] ?? 0;
    const actualQty = Math.min(stock, line.qty);
    if (actualQty <= 0) continue;
    nextInventory[line.itemId] = Math.max(0, stock - actualQty);
    nextSoldCounts[line.itemId] = (nextSoldCounts[line.itemId] ?? 0) + actualQty;
    totalActualQty += actualQty;
  }
  if (totalActualQty <= 0) return state;

  const nextPopularity = Math.min(100, state.popularity + 1);
  let nextFeverDays = state.feverDays;
  let feverNote = '';
  if (nextPopularity >= 100 && nextFeverDays === 0) {
    nextFeverDays = 5;
    feverNote = ' ★人気100到達！5日間のフィーバー突入！';
  }
  const nextHinpu = Math.max(0, Math.min(100, state.hinpu + (offer.isWealthy ? 1 : -1)));
  const summaryLabel =
    offer.cart.length === 1
      ? `${offer.cart[0].itemName}×${offer.cart[0].qty}`
      : `${offer.cart[0].itemName}ほか計${offer.cart.length}品(${totalActualQty}個)`;

  return {
    ...state,
    gold: state.gold + offer.offerTotal,
    popularity: nextPopularity,
    feverDays: nextFeverDays,
    hinpu: nextHinpu,
    todaySales: state.todaySales + offer.offerTotal,
    todaySoldQty: state.todaySoldQty + totalActualQty,
    todayBuyers: state.todayBuyers + 1,
    totalSoldCount: state.totalSoldCount + totalActualQty,
    totalEarnedGold: state.totalEarnedGold + offer.offerTotal,
    inventory: nextInventory,
    soldCounts: nextSoldCounts,
    townMessage: `${summaryLabel}を ${offer.offerTotal.toLocaleString()} G で販売！${feverNote}`,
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
  if (remaining <= 0) {
    delete nextInventory[itemId];
  } else {
    nextInventory[itemId] = remaining;
  }
  return {
    ...state,
    inventory: nextInventory,
    townMessage: `「${def?.name ?? '商品'}」を ${removeQty}個 捨てました（残り ${remaining}個）。`,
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

export function toggleNewspaper(state: GameState): GameState {
  const next = !state.newspaperSubscribed;
  const nextMarketStocks = { ...state.marketStocks };
  if (next && (nextMarketStocks[NEWSPAPER_ITEM_ID] ?? 0) <= 0) {
    nextMarketStocks[NEWSPAPER_ITEM_ID] = 30;
  }
  return {
    ...state,
    newspaperSubscribed: next,
    marketStocks: nextMarketStocks,
    townMessage: next
      ? 'イシュワルド新聞の取り扱い契約を結びました！市場で「イシュワルド新聞」(仕入64G)を仕入れられます。'
      : 'イシュワルド新聞の取り扱い契約を解除しました。',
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
        return {
          ...state,
          inventory: { ...state.inventory, 467: (state.inventory[467] ?? 0) + giftQty },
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
 * Spec 4.1 - 4.4: Customer arrival, customer tier (hinpu), grade restriction, buy probability & quantity
 */
export function simulateCustomerTick(
  state: GameState,
  rng: () => number = Math.random
): SaleOutcome {
  const attrs = computeStoreAttributes(state);
  const pickedCat = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
  const catAttr = attrs[pickedCat.key];
  const luckyCatBonus = (state.animals?.lucky_cat ?? 0) * 5;
  const attraction = Math.min(
    50,
    Math.floor(state.fame / 25) +
      Math.floor(state.popularity / 5) +
      catAttr +
      luckyCatBonus -
      Math.floor(state.dirt / 2)
  );
  const arrivalRoll = 1 + Math.floor(rng() * 100) + (state.feverDays > 0 ? 10 : 0);
  if (attraction + arrivalRoll < 85) {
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

  // Customer arrived!
  const isWealthy = state.hinpu >= 50 ? rng() < 0.65 : rng() < 0.2;
  const activeShelfItems = state.shelfSlots
    .slice(0, state.shelfCount)
    .filter((id): id is number => id !== null && (state.inventory[id] ?? 0) > 0)
    .map((id) => getEffectiveItemDef(state, id))
    .filter((def): def is SpecItemDef => !!def);

  if (activeShelfItems.length === 0) {
    return {
      nextState: {
        ...state,
        todayVisitors: state.todayVisitors + 1,
      },
      arrived: true,
      bought: false,
      pendingOffer: null,
      customerType: pickedCat.cust,
      isWealthy,
      soldItemName: null,
      soldQty: 0,
      earnedGold: 0,
    };
  }

  // Spec 4.4: Up to 3 distinct items per visitor (attempts: 3 for 1-2 shelves, 4 for 3+ shelves; +2 fever capped at 4)
  const eligible = activeShelfItems.filter((def) =>
    isWealthy ? def.tier === '中級' || def.tier === '上級' : def.tier === '下級' || def.tier === '中級'
  );
  const pool = eligible.length > 0 ? eligible : activeShelfItems;
  const maxAttempts = Math.min(
    4,
    (activeShelfItems.length <= 2 ? 3 : 4) + (state.feverDays > 0 ? 2 : 0)
  );

  const cartMap = new Map<number, CartLine>();
  for (let attempt = 0; attempt < maxAttempts && cartMap.size < 3; attempt++) {
    const chosen = pool[Math.floor(rng() * pool.length)];
    if (cartMap.has(chosen.id)) continue;
    const stock = state.inventory[chosen.id] ?? 0;
    if (stock <= 0) continue;
    const sold = state.soldCounts[chosen.id] ?? 0;

    let buyRate = Math.min(
      95,
      Math.floor(stock / 100) + Math.floor(sold / 50) + Math.floor(catAttr / 10) + chosen.demand
    );
    if (chosen.category !== pickedCat.label) {
      buyRate = Math.floor((buyRate * 3) / 4);
    }
    if (1 + Math.floor(rng() * 100) > buyRate) continue;

    let qty = 1;
    if (1 + Math.floor(rng() * 100) >= 90) {
      const div = 1 + Math.floor(rng() * 25);
      qty = Math.max(1, Math.min(stock, Math.floor(stock / div)));
    } else {
      const qRoll = 1 + Math.floor(rng() * 55);
      if (qRoll <= 1) qty = 10;
      else if (qRoll <= 3) qty = 9;
      else if (qRoll <= 6) qty = 8;
      else if (qRoll <= 10) qty = 7;
      else if (qRoll <= 15) qty = 6;
      else if (qRoll <= 21) qty = 5;
      else if (qRoll <= 28) qty = 4;
      else if (qRoll <= 36) qty = 3;
      else if (qRoll <= 45) qty = 2;
      else qty = 1;
      qty = Math.min(stock, qty);
    }

    let unitPrice = chosen.price;
    if (unitPrice >= 20 && rng() < 0.35) {
      const mults = [1.1, 1.2, 1.3];
      unitPrice = Math.round(unitPrice * mults[Math.floor(rng() * mults.length)]);
    }

    cartMap.set(chosen.id, {
      itemId: chosen.id,
      itemName: chosen.name,
      qty,
      subtotal: unitPrice * qty,
    });
  }

  const cart = Array.from(cartMap.values());
  if (cart.length === 0) {
    return {
      nextState: {
        ...state,
        todayVisitors: state.todayVisitors + 1,
      },
      arrived: true,
      bought: false,
      pendingOffer: null,
      customerType: pickedCat.cust,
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
      customerType: pickedCat.cust,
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
      customerType: pickedCat.cust,
      isWealthy,
      soldItemName: displayName,
      soldQty: totalQty,
      earnedGold: earned,
      nextState: {
        ...state,
        todayVisitors: state.todayVisitors + 1,
        townMessage: `${pickedCat.cust}が「${displayName}（計${totalQty}個）」を ${earned.toLocaleString()} G で希望！交渉しますか？`,
      },
    };
  }

  const finalized = finalizeOfferSale(
    { ...state, todayVisitors: state.todayVisitors + 1 },
    {
      id: 0,
      customerType: pickedCat.cust,
      isWealthy,
      cart,
      totalQty,
      offerTotal: earned,
      stage: 0,
    }
  );

  return {
    arrived: true,
    bought: true,
    pendingOffer: null,
    customerType: pickedCat.cust,
    isWealthy,
    soldItemName: displayName,
    soldQty: totalQty,
    earnedGold: earned,
    soldItems: cart.map(({ itemId, qty, subtotal }) => ({ itemId, qty, subtotal })),
    nextState: finalized,
  };
}

/**
 * Spec 6.1 - 6.6 & 8 & 9: Daily closing, maintenance, EXP/level-up, auto-loan, morning market/animals/tax/auto-restock
 */
export function closeDayAndStartNextMorning(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  // 1. Daily maintenance cost = used inventory + total animals
  const maintenance = getUsedInventory(state) + getTotalAnimals(state);
  let gold = state.gold - maintenance;
  let bankDeposit = state.bankDeposit;
  let debt = state.debt;

  // 2. Daily net profit
  const dailyNet = gold - state.morningGold;
  let monthlyNetProfit = state.monthlyNetProfit + dailyNet;
  let lastMonthNetProfit = state.lastMonthNetProfit;

  // 3. Daily EXP & level-up (Spec 6.5)
  let baseExp = Math.max(
    10,
    Math.floor(state.todaySales / 100) +
      Math.floor(state.todaySoldQty / 10) +
      Math.floor(state.todayVisitors / 10) +
      state.todayBuyers
  );
  if (state.level >= 10) {
    baseExp = Math.max(10, Math.floor(baseExp / (Math.floor(state.level / 3) + 1)));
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
    const fameUp = 1 + Math.floor(rng() * 5);
    const techUp = 1 + Math.floor(rng() * 5);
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

  // 6. Morning market restock (full recovery every morning)
  const marketStocks = { ...state.marketStocks };
  const specialBase = Math.max(50, Math.floor(state.investment / 1000));
  for (const m of SPEC_MARKET_ITEMS) {
    if (m.market === 'normal') {
      marketStocks[m.itemId] = 30;
    } else if (m.market === 'herb' && isHerbMarketDay(day)) {
      marketStocks[m.itemId] = specialBase;
    } else if (m.market === 'fruit' && isFruitMarketDay(day)) {
      marketStocks[m.itemId] = specialBase;
    }
  }
  if (state.newspaperSubscribed) {
    marketStocks[NEWSPAPER_ITEM_ID] = 30;
  }

  // 7. Morning animal production (respecting animalActive ON/OFF) & Ruveru nightly helper
  const inventory = { ...state.inventory };
  let discoveredItemIds = [...(state.discoveredItemIds ?? [])];
  let dirt = Math.min(100, state.dirt + 1);
  const animals = state.animals ?? INITIAL_ANIMALS;
  const activeFlags = { ...INITIAL_ANIMAL_ACTIVE, ...(state.animalActive ?? {}) };
  const maxTypes = state.maxItemTypes ?? 6;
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
  let rabbitCleaned = 0;
  if (activeFlags.broom_rabbit) {
    for (let i = 0; i < (animals.broom_rabbit ?? 0); i++) {
      if (rng() < 1 / 3 && dirt > 0) {
        dirt = Math.max(0, dirt - 1);
        rabbitCleaned++;
      }
    }
    if (rabbitCleaned > 0) {
      animalProduceParts.push(`掃除(-${rabbitCleaned})`);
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

  // Ruveru nightly butler support (*ruveru_*)
  if (state.ruveruTask === 'clean') {
    dirt = Math.max(0, dirt - 5);
  } else if (state.ruveruTask === 'attract') {
    popularity = Math.min(100, popularity + 4);
  } else if (state.ruveruTask === 'rest') {
    fame += 1;
  } else if (state.ruveruTask === 'develop') {
    tech += 1;
    exp += 10;
  }

  // Decrement explorer injury recovery days (?22[90], ?22[91])
  const firuInjuryDays = Math.max(0, (state.firuInjuryDays ?? 0) - 1);
  const sioInjuryDays = Math.max(0, (state.sioInjuryDays ?? 0) - 1);

  // 8. Morning auto-restock for shelf items with >= 100 cumulative sales (Spec 6.6)
  const notes: string[] = [];
  if (lastMorningAnimalNote) {
    notes.push(`今朝の動物生産: ${lastMorningAnimalNote}`);
  }
  let autoRestockTotalQty = 0;
  let autoRestockTotalCost = 0;
  const seenRestockIds = new Set<number>();
  for (let i = 0; i < state.shelfCount; i++) {
    const itemId = state.shelfSlots[i];
    if (!itemId || seenRestockIds.has(itemId)) continue;
    seenRestockIds.add(itemId);
    if ((state.autoRestockItems?.[itemId] ?? true) === false) continue;
    const itemLimit = state.autoRestockItemLimits?.[itemId] ?? state.autoRestockLimit;
    if (itemLimit <= 0) continue;
    const currentStock = inventory[itemId] ?? 0;
    // 上限に設定した個数以上は絶対に買わない
    if (currentStock >= itemLimit) continue;
    const needed = itemLimit - currentStock;
    const marketDef =
      SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
      (state.newspaperSubscribed && itemId === NEWSPAPER_ITEM_ID ? NEWSPAPER_MARKET_ENTRY : undefined);
    if (!marketDef) continue;
    const mStock = marketStocks[itemId] ?? 0;
    if (mStock <= 0) continue;
    const used = Object.values(inventory).reduce((s, n) => s + Math.max(0, n || 0), 0);
    const freeSpace = Math.max(0, state.maxInventory - used);
    const desired = Math.min(needed, freeSpace, mStock);
    if (desired > 0) {
      const affordable = Math.floor(gold / marketDef.buyPrice);
      const qty = Math.min(desired, affordable);
      if (qty > 0) {
        const spent = qty * marketDef.buyPrice;
        gold -= spent;
        inventory[itemId] = currentStock + qty;
        marketStocks[itemId] = mStock - qty;
        autoRestockTotalQty += qty;
        autoRestockTotalCost += spent;
      }
    }
  }
  if (autoRestockTotalQty > 0) {
    notes.push(`自動仕入れ: 計${autoRestockTotalQty}個(-${autoRestockTotalCost.toLocaleString()}G)`);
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

  // 25th: Monthly Tax (20% of previous month net profit)
  if (day === 25) {
    if (lastMonthNetProfit > 0) {
      const tax = Math.floor(lastMonthNetProfit * 0.2);
      if (bankDeposit >= tax) {
        bankDeposit -= tax;
        notes.push(`税金${tax.toLocaleString()}Gを預金から納付`);
      } else {
        const rem = tax - bankDeposit;
        bankDeposit = 0;
        if (gold >= rem) {
          gold -= rem;
          notes.push(`税金${tax.toLocaleString()}Gを納付`);
        } else {
          gold = 0;
          for (const k of Object.keys(inventory)) {
            inventory[Number(k)] = 0;
          }
          notes.push(`税金${tax.toLocaleString()}G未納のため在庫を差し押さえ！`);
        }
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

  if (isHerbMarketDay(day)) notes.push('本日「薬草市」開催！');
  if (isFruitMarketDay(day)) notes.push('本日「果物市」開催！');

  // Spec tutorial / milestone morning events (Days 2, 3, 4, 6, 13, 17)
  let triggeredEventIds = [...(state.triggeredEventIds ?? [])];
  if (day === 3 && !triggeredEventIds.includes('tut_day3')) {
    triggeredEventIds.push('tut_day3');
    notes.push('【案内】棚に並べた商品は毎朝自動で上限まで仕入れ、累計200個販売で加工が解禁されます！');
  } else if (day === 4 && !triggeredEventIds.includes('tut_day4')) {
    triggeredEventIds.push('tut_day4');
    notes.push('【執事ルヴェル】設定画面から毎晩のお手伝いを指示できます！');
  } else if (day === 13 && !triggeredEventIds.includes('shiba_bday')) {
    triggeredEventIds.push('shiba_bday');
    gold += 500;
    notes.push('【イベント】シバの誕生日！お祝い返しに500Gもらった！');
  }

  const summary = `朝になりました！（前日純利益 ${
    dailyNet >= 0 ? '+' : ''
  }${dailyNet.toLocaleString()}G / 維持費-${maintenance}G${levelUpMsg}）`;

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
      label: `🏆 最高売上新記録 ${state.todaySales.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && dailyNet > 0 && (prevRec.bestNetProfit === null || dailyNet > prevRec.bestNetProfit)) {
    newRecords.push({
      kind: 'profit',
      label: `👑 最高黒字新記録 +${dailyNet.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && dailyNet < 0 && (prevRec.worstNetDeficit === null || dailyNet < prevRec.worstNetDeficit)) {
    newRecords.push({
      kind: 'deficit',
      label: `📉 最大赤字記録更新 ${dailyNet.toLocaleString()}G`,
    });
  }
  if (hasPrevDay && prevRec.bestVisitors !== null && state.todayVisitors > prevRec.bestVisitors) {
    newRecords.push({
      kind: 'visitors',
      label: `👥 最多来店新記録 ${state.todayVisitors}人`,
    });
  }

  const nextDailyRecords = {
    bestSalesGold:
      prevRec.bestSalesGold === null
        ? state.todaySales
        : Math.max(prevRec.bestSalesGold, state.todaySales),
    bestNetProfit:
      dailyNet > 0
        ? prevRec.bestNetProfit === null
          ? dailyNet
          : Math.max(prevRec.bestNetProfit, dailyNet)
        : prevRec.bestNetProfit,
    worstNetDeficit:
      dailyNet < 0
        ? prevRec.worstNetDeficit === null
          ? dailyNet
          : Math.min(prevRec.worstNetDeficit, dailyNet)
        : prevRec.worstNetDeficit,
    bestVisitors:
      prevRec.bestVisitors === null
        ? state.todayVisitors
        : Math.max(prevRec.bestVisitors, state.todayVisitors),
  };

  const nextDailyHistory = [
    ...prevHistory,
    {
      dateLabel: `${state.year}年目 ${state.month}月 ${state.day}日`,
      salesGold: state.todaySales,
      netProfit: dailyNet,
      visitors: state.todayVisitors,
    },
  ].slice(-7);

  const report: DailyReport = {
    dateLabel: `${state.year}年目 ${state.month}月 ${state.day}日`,
    visitors: state.todayVisitors,
    buyers: state.todayBuyers,
    soldQty: state.todaySoldQty,
    salesGold: state.todaySales,
    maintenanceCost: maintenance,
    netProfit: dailyNet,
    monthlyNetProfit,
    gainedExp: baseExp,
    leveledUpTo: level > state.level ? level : null,
    notes,
    newRecords,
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
    triggeredEventIds,
    isRunning: false,
    morningGold: gold,
    todaySales: 0,
    todaySoldQty: 0,
    todayVisitors: 0,
    todayBuyers: 0,
    monthlyNetProfit,
    lastMonthNetProfit,
    lastDailyReport: report,
    dailyHistory: nextDailyHistory,
    dailyRecords: nextDailyRecords,
    pendingLevelUp,
    lastMorningAnimalNote,
    inventory,
    marketStocks,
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
      // Clear mission first, then resolve expedition return & queue interactive report!
      const cleared =
        expKey === 'firu'
          ? { ...workingState, firuMission: null }
          : { ...workingState, sioMission: null };
      const outcome = runExploration(cleared, expKey, mission.areaId, mission.targetDropKey, rng);
      const reportEntry = {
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
      };
      workingState = {
        ...outcome.nextState,
        pendingExpeditionReports: [
          ...(outcome.nextState.pendingExpeditionReports ?? []),
          reportEntry,
        ],
      };
      extraNotes.push(outcome.nextState.townMessage);
    }
  }

  if (extraNotes.length > 0) {
    return {
      ...workingState,
      lastDailyReport: {
        ...report,
        notes: [...report.notes, ...extraNotes],
      },
      townMessage: `${summary} ${extraNotes[extraNotes.length - 1]}`,
    };
  }
  return workingState;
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
  const mDef =
    SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
    (state.newspaperSubscribed && itemId === NEWSPAPER_ITEM_ID ? NEWSPAPER_MARKET_ENTRY : undefined);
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
  return {
    ...state,
    gold: state.gold - cost,
    discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, itemId),
    inventory: {
      ...state.inventory,
      [itemId]: (state.inventory[itemId] ?? 0) + actualQty,
    },
    marketStocks: {
      ...state.marketStocks,
      [itemId]: mStock - actualQty,
    },
    townMessage: `市場で「${mDef.name}」を${actualQty}個仕入れました（-${cost.toLocaleString()} G）。`,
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
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * 4));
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

  if (!isProcessingUnlocked(state, itemId)) {
    const rem = Math.max(0, 200 - (state.soldCounts[itemId] ?? 0));
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `「${def.name}」の加工はまだ未解禁です`,
        processMessageLine2: `あと${rem}個販売すると解禁！（設定で解除可）`,
      },
    };
  }

  const { requiredInput, successRate, impossible } = getProcessSpec(def, state.tech);
  if (impossible) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `現在の技術力(${state.tech})では加工できません…`,
        processMessageLine2: `もっと技術力を上げると「${outDef.name}」に挑戦できます！`,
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
  // Exact spec formula (nscript_decoded.txt L8153-8174):
  // Consumed input = output attempts * requiredInput (dd)
  // HP cost = consumed input * 4 (cannot drop HP to <= 0)
  // Time cost = consumed input * 2 minutes (cannot exceed 24:00 = 1440m)
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * 4));
  const maxByTime = Math.floor(Math.max(0, DAY_END_MINUTES - state.timeMinutes) / (requiredInput * 2));
  const attempts = Math.min(requestedAttempts, maxByStock, maxByHp, maxByTime);
  if (attempts <= 0) {
    if (maxByHp <= 0) {
      return {
        succeeded: false,
        nextState: {
          ...state,
          processMessageLine1: `加工するだけのHPが足りません…`,
          processMessageLine2: `必要HP:${requiredInput * 4 + 1}以上（現在 ${state.hp}/${state.maxHp}）`,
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
  const hpCost = consumedInput * 4;
  const timeCost = consumedInput * 2;
  let successCount = 0;
  for (let i = 0; i < attempts; i++) {
    if (rng() * 100 < successRate) successCount += 1;
  }

  // Balanced gentle tech growth from repeated processing (25 techExp per +1 tech, cap 999)
  const gainedTechExp =
    successCount * (1 + Math.max(1, Math.min(8, Math.round(def.processingDifficulty)))) +
    (attempts - successCount);
  let nextTech = state.tech;
  let nextTechExp = (state.techExp ?? 0) + gainedTechExp;
  let techUp = 0;
  while (nextTechExp >= TECH_EXP_PER_LEVEL && nextTech < 999) {
    nextTechExp -= TECH_EXP_PER_LEVEL;
    nextTech += 1;
    techUp += 1;
  }
  const techNote = techUp > 0 ? ` ★技術力+${techUp}！` : '';

  const nextInventory = {
    ...state.inventory,
    [itemId]: Math.max(0, stock - consumedInput),
  };
  const outIsNewType = (nextInventory[outDef.id] ?? 0) <= 0;
  if (outIsNewType) {
    const usedTypesAfterInput = Object.values(nextInventory).filter((n) => (n || 0) > 0).length;
    const maxTypes = state.maxItemTypes ?? 6;
    if (usedTypesAfterInput >= maxTypes) {
      return {
        succeeded: false,
        nextState: {
          ...state,
          processMessageLine1: `倉庫の種類枠がいっぱいです（${maxTypes}種類まで）`,
          processMessageLine2: '大工で種類枠を増築するか、不要な商品を捨ててください。',
          townMessage: `倉庫の種類枠がいっぱいで「${outDef.name}」を加工できません（${maxTypes}種類まで）。`,
        },
      };
    }
  }
  if (successCount > 0) {
    nextInventory[outDef.id] = (nextInventory[outDef.id] ?? 0) + successCount;
  }
  const nextTime = state.timeMinutes + timeCost;
  const nextHp = Math.max(1, state.hp - hpCost);

  if (successCount > 0) {
    return {
      succeeded: true,
      nextState: {
        ...state,
        hp: nextHp,
        tech: nextTech,
        techExp: nextTechExp,
        timeMinutes: nextTime,
        discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, outDef.id),
        inventory: nextInventory,
        totalSynthesized: state.totalSynthesized + successCount,
        processMessageLine1: `「${outDef.name}」が${successCount}/${attempts}個完成！（消費${consumedInput}個 / +${timeCost}分 / HP-${hpCost}）${techNote}`,
        processMessageLine2: clampedNote
          ? `${clampedNote} 技術力が上がると必要数や成功率が良くなります！`
          : `成功率${successRate}%・失敗${attempts - successCount}回（技術熟練+${gainedTechExp}）`,
      },
    };
  }

  return {
    succeeded: false,
    nextState: {
      ...state,
      hp: nextHp,
      tech: nextTech,
      techExp: nextTechExp,
      timeMinutes: nextTime,
      inventory: nextInventory,
      processMessageLine1: `加工失敗…「${def.name}」${consumedInput}個を失った（+${timeCost}分 / HP-${hpCost}）${techNote}`,
      processMessageLine2: `成功率${successRate}%でした（技術熟練+${gainedTechExp}）`,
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
}

/**
 * Spec 7.1 - 7.3: Exploration success rate, random discovery -> targeted search, quantity & level-up
 */
export function getExpeditionDays(explorerLv: number, areaNumber: number): number {
  // Base 4..9 days by area depth; every 20 explorer levels speeds up return by 1 day
  const baseDays = 3 + areaNumber;
  const speedBonus = Math.floor(Math.max(0, explorerLv) / 20);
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
  const days = getExpeditionDays(level, area.areaNumber);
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
    const rawQty = baseRawQty + areaQtyBonus;
    const free = getFreeInventory(state);
    const canHoldType = canHoldItemType(state, chosen.itemId);
    const qty = canHoldType
      ? Math.min(999, Math.max(1, Math.min(rawQty, free > 0 ? free : 1)))
      : 0;

    const newlyDiscovered = !discovered.includes(chosen.dropKey);
    const nextDiscovered = newlyDiscovered ? [...discovered, chosen.dropKey] : discovered;

    let lvUp = 0;
    if (explorer === 'firu' && rng() < 0.5) {
      lvUp = rng() < 4 / 6 ? 1 : 2;
    } else if (explorer === 'sio' && rng() < 0.55) {
      lvUp = rng() < 5 / 6 ? 1 : 2;
    }

    const unlockedCheck = checkAreaUnlocks({
      ...state,
      firuLv: explorer === 'firu' ? Math.min(100, level + lvUp) : state.firuLv,
      sioLv: explorer === 'sio' ? Math.min(100, level + lvUp) : state.sioLv,
      areaExploreCounts: nextAreaExploreCounts,
      discoveredDropKeys: nextDiscovered,
      discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, chosen.itemId),
      inventory:
        qty > 0
          ? {
              ...state.inventory,
              [chosen.itemId]: (state.inventory[chosen.itemId] ?? 0) + qty,
            }
          : state.inventory,
    });
    const unlockMsg =
      unlockedCheck.newlyUnlockedNames.length > 0
        ? ` ★新探索地「${unlockedCheck.newlyUnlockedNames.join('・')}」解放！`
        : '';

    return {
      succeeded: true,
      foundItemId: qty > 0 ? chosen.itemId : null,
      foundItemName: chosen.itemName,
      newlyDiscovered,
      qty,
      lvUp,
      injured: 'none',
      nextState: {
        ...unlockedCheck.nextState,
        townMessage:
          qty > 0
            ? `${explorerName}が「${chosen.itemName}」×${qty}を持ち帰った！${
                newlyDiscovered ? '【新発見！次回から狙い撃ち可能】' : ''
              }${lvUp > 0 ? `（Lv+${lvUp}）` : ''}${unlockMsg}`
            : `${explorerName}は「${chosen.itemName}」を見つけたが、倉庫の種類枠がいっぱいで持ち帰れなかった…（大工で種類枠を増築しよう）`,
      },
    };
  }

  // Spec 7.1: 3-tier failure (uninjured / light injury / heavy injury with temporary leave)
  const diff = roll - successRate;
  if (diff <= 15) {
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

  if (diff <= 35) {
    const lightCost = Math.min(state.gold, Math.floor(area.treatCost / 2));
    return {
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      newlyDiscovered: false,
      qty: 0,
      lvUp: 0,
      injured: 'light',
      nextState: {
        ...state,
        areaExploreCounts: nextAreaExploreCounts,
        gold: state.gold - lightCost,
        townMessage: `${explorerName}は「${area.name}」で軽傷を負った… 治療費 ${lightCost.toLocaleString()} G。`,
      },
    };
  }

  const heavyCost = Math.min(state.gold, area.treatCost);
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
      areaExploreCounts: nextAreaExploreCounts,
      gold: state.gold - heavyCost,
      firuInjuryDays: explorer === 'firu' ? 3 : (state.firuInjuryDays ?? 0),
      sioInjuryDays: explorer === 'sio' ? 3 : (state.sioInjuryDays ?? 0),
      townMessage: `${explorerName}が「${area.name}」で重傷！治療費 ${heavyCost.toLocaleString()} G＆3日間休養…`,
    },
  };
}

export function restAtShop(state: GameState): GameState {
  return closeDayAndStartNextMorning({ ...state, hp: state.maxHp });
}

export function loadGameState(): GameState {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const base = createInitialGameState();
    return {
      ...base,
      ...parsed,
      animals: { ...INITIAL_ANIMALS, ...(parsed.animals ?? {}) },
      animalActive: { ...INITIAL_ANIMAL_ACTIVE, ...(parsed.animalActive ?? {}) },
      marketStocks: { ...createInitialMarketStocks(), ...(parsed.marketStocks ?? {}) },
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
      isRunning: false,
    };
  } catch {
    return createInitialGameState();
  }
}

export function saveGameState(state: GameState): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
