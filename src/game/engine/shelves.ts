import {
  GameState,
  MAX_SHELF_SLOTS,
} from '../gameData';
import {
  reconcileInventoryBatches,
} from '../expiration';
import {
  SPEC_ITEM_MAP,
  SpecItemDef,
} from '../specCatalog';
import {
  NEWSPAPER_ITEM_ID,
  AUTO_RESTOCK_UNLOCK_SOLD,
  AUTO_RESTOCK_LIMIT_STEPS,
  canItemAutoRestock,
  getEffectiveItemAutoRestockLimit,
  getEffectiveItemDef,
} from './core';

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

