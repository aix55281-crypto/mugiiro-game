import {
  ANIMAL_DEFS,
  AnimalId,
  GameState,
  INITIAL_ANIMAL_ACTIVE,
  MAX_SHELF_SLOTS,
  RuveruTask,
} from '../gameData';
import {
  reconcileInventoryBatches,
} from '../expiration';
import {
  SPEC_ITEM_MAP,
} from '../specCatalog';
import {
  getEffectiveMarketBuyPrice,
  isMarketOrBankOpen,
  isCarpenterOrAnimalOpen,
  getFreeInventory,
  getExpandShelfCost,
  getExpandInventoryCost,
  NEWSPAPER_ITEM_ID,
  NEWSPAPER_CONTRACT_DAYS,
  NEWSPAPER_DEFAULT_DAILY_QTY,
  NEWSPAPER_MIN_DAILY_QTY,
  NEWSPAPER_MAX_DAILY_QTY,
  NEWSPAPER_MARKET_ENTRY,
  getNewspaperDailyCost,
  canCancelNewspaper,
  getAvailableMarketItems,
  ENCYCLOPEDIA_BUY_UNLOCK_SOLD,
  getDirectWholesaleUnitPrice,
  getEffectiveItemDef,
  addDiscoveredItem,
} from './core';
import {
  autoPlaceOnEmptyShelfSlots,
} from './shelves';
import {
  checkAreaUnlocks,
} from './exploration';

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


export function buyFromMarket(state: GameState, itemId: number, qty: number): GameState {
  if (!isMarketOrBankOpen(state.timeMinutes)) {
    return { ...state, townMessage: '市場は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const mDef = getAvailableMarketItems(state).find((m) => m.itemId === itemId);
  if (!mDef || qty <= 0) return state;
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
  let free = getFreeInventory(state);

  let boughtKinds = 0;
  let boughtTotalQty = 0;
  let totalCost = 0;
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

