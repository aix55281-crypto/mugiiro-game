import { SPEC_ITEM_MAP } from './specCatalog';

export const NEWSPAPER_ID = 2000;

export interface ItemBatch {
  qty: number;
  daysLeft: number; // >= 1 while valid; <= 0 expires on morning check
}

export type ExpiryKind = 'none' | 'use_by' | 'best_before';

export interface ItemExpiryInfo {
  kind: ExpiryKind;
  label: '期限なし' | '消費期限' | '賞味期限';
  maxDays: number | null;
  shortTag: string; // e.g. '当日限り' | '消費3日' | '賞味14日' | ''
}

export interface ExpiredItemSummary {
  itemId: number;
  name: string;
  qty: number;
  remainingQty: number; // fresh / still-valid stock kept separately after expiration
  valueGold: number;
  kind: ExpiryKind;
}

export interface LotBreakdown {
  totalQty: number;
  urgentQty: number; // daysLeft === 1 (明日廃棄・見切り対象)
  soonQty: number;   // daysLeft === 2 (あと2日)
  freshQty: number;  // daysLeft >= 3 (まだ新鮮 / 新規生産・仕入分)
  batches: ItemBatch[];
  hasMultipleLots: boolean;
}

const EXPIRY_CACHE = new Map<number, ItemExpiryInfo>();

/**
 * Shelf-life rules (only short-lived perishables < 10 days carry an expiry date):
 * - 新聞 (2000): 当日限り (消費期限 1日)
 * - 食品（パン・生鮮肉魚介・ミルク・料理・プリン）: 消費期限 3〜4日
 * - 食品（卵・生ジュース/ドリンク・ヨーグルト・おやつ）: 5日
 * - 食品（ソース・チーズ・ワイバーンの卵）: 7日
 * - 水・小麦粉・米・塩・ジャム・蜜・酒・焼き菓子・生の果物/野菜/茸・薬品・生活用品・名産品・武器・その他: 期限なし
 */
export function getItemExpiryInfo(itemId: number): ItemExpiryInfo {
  const cached = EXPIRY_CACHE.get(itemId);
  if (cached) return cached;

  let info: ItemExpiryInfo;

  if (itemId === NEWSPAPER_ID) {
    info = { kind: 'use_by', label: '消費期限', maxDays: 1, shortTag: '当日限り' };
  } else {
    const def = SPEC_ITEM_MAP[itemId];
    if (!def || def.category !== '食品') {
      info = { kind: 'none', label: '期限なし', maxDays: null, shortTag: '' };
    } else {
      const n = def.name;
      if (n.includes('ジュース') || n.includes('ドリンク')) {
        info = { kind: 'best_before', label: '賞味期限', maxDays: 5, shortTag: '賞味5日' };
      } else if (n.includes('ソース')) {
        info = { kind: 'best_before', label: '賞味期限', maxDays: 7, shortTag: '賞味7日' };
      } else if (n.includes('パン') || n.includes('ロール') || n.includes('サンド')) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 3, shortTag: '消費3日' };
      } else if (
        n.includes('焼き飯') ||
        n.includes('おむすび') ||
        n.includes('定食') ||
        n.includes('タコ焼き') ||
        n.includes('汁') ||
        n.includes('卵焼き') ||
        n.includes('スープ')
      ) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 3, shortTag: '消費3日' };
      } else if (n.includes('プリン') || n.includes('生クリーム')) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 3, shortTag: '消費3日' };
      } else if (n.includes('おやつ')) {
        info = { kind: 'best_before', label: '賞味期限', maxDays: 5, shortTag: '賞味5日' };
      } else if (
        n.includes('肉') ||
        n.includes('魚') ||
        n.includes('海老') ||
        n.includes('タコ')
      ) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 3, shortTag: '消費3日' };
      } else if (n.includes('ミルク') || n.includes('牛乳')) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 4, shortTag: '消費4日' };
      } else if (n.includes('ヨーグルト')) {
        info = { kind: 'best_before', label: '賞味期限', maxDays: 5, shortTag: '賞味5日' };
      } else if (n.includes('チーズ')) {
        info = { kind: 'best_before', label: '賞味期限', maxDays: 7, shortTag: '賞味7日' };
      } else if (n.includes('ワイバーンの卵')) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 7, shortTag: '消費7日' };
      } else if (n.includes('卵')) {
        info = { kind: 'use_by', label: '消費期限', maxDays: 5, shortTag: '消費5日' };
      } else {
        info = { kind: 'none', label: '期限なし', maxDays: null, shortTag: '' };
      }
    }
  }

  EXPIRY_CACHE.set(itemId, info);
  return info;
}

export function normalizeBatches(batches: ItemBatch[] | undefined): ItemBatch[] {
  if (!batches || batches.length === 0) return [];
  const merged = new Map<number, number>();
  for (const b of batches) {
    if (!b || b.qty <= 0) continue;
    const d = Math.max(0, Math.floor(b.daysLeft));
    merged.set(d, (merged.get(d) ?? 0) + Math.floor(b.qty));
  }
  return Array.from(merged.entries())
    .map(([daysLeft, qty]) => ({ qty, daysLeft }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export function ensureBatchesMatchQty(
  batches: ItemBatch[] | undefined,
  itemId: number,
  targetQty: number
): ItemBatch[] {
  const info = getItemExpiryInfo(itemId);
  const safeQty = Math.max(0, Math.floor(targetQty || 0));
  if (safeQty <= 0 || info.kind === 'none' || info.maxDays === null) {
    return [];
  }
  const maxDays = info.maxDays;
  let list = normalizeBatches(
    normalizeBatches(batches).map((b) => ({
      qty: b.qty,
      daysLeft: Math.min(maxDays, b.daysLeft),
    }))
  );
  const sum = list.reduce((s, b) => s + b.qty, 0);
  if (sum < safeQty) {
    list.push({ qty: safeQty - sum, daysLeft: maxDays });
    list = normalizeBatches(list);
  } else if (sum > safeQty) {
    let toRemove = sum - safeQty;
    const next: ItemBatch[] = [];
    for (const b of list) {
      if (toRemove <= 0) {
        next.push(b);
      } else if (b.qty <= toRemove) {
        toRemove -= b.qty;
      } else {
        next.push({ qty: b.qty - toRemove, daysLeft: b.daysLeft });
        toRemove = 0;
      }
    }
    list = next;
  }
  return list;
}

/**
 * Reconciles `inventoryBatches` so every perishable item's batch sum matches `nextInventory[id]`.
 * - Additions enter with FULL `maxDays` freshness.
 * - Removals consume OLDEST batches first (FIFO).
 * - Legacy saves without batches initialize to full freshness (zero unfair wipe).
 */
export function reconcileInventoryBatches(
  prevBatches: Record<number, ItemBatch[]> | undefined,
  nextInventory: Record<number, number>
): Record<number, ItemBatch[]> {
  const result: Record<number, ItemBatch[]> = {};
  for (const [idStr, qtyRaw] of Object.entries(nextInventory)) {
    const qty = Math.max(0, Math.floor(qtyRaw || 0));
    if (qty <= 0) continue;
    const id = Number(idStr);
    const info = getItemExpiryInfo(id);
    if (info.kind === 'none' || info.maxDays === null) continue;
    const reconciled = ensureBatchesMatchQty(prevBatches?.[id], id, qty);
    if (reconciled.length > 0) {
      result[id] = reconciled;
    }
  }
  return result;
}

export function getLotBreakdown(
  batches: Record<number, ItemBatch[]> | undefined,
  itemId: number,
  stock: number
): LotBreakdown {
  const safeStock = Math.max(0, Math.floor(stock || 0));
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null || safeStock <= 0) {
    return {
      totalQty: safeStock,
      urgentQty: 0,
      soonQty: 0,
      freshQty: safeStock,
      batches: [],
      hasMultipleLots: false,
    };
  }
  const list = ensureBatchesMatchQty(batches?.[itemId], itemId, safeStock);
  let urgentQty = 0;
  let soonQty = 0;
  let freshQty = 0;
  for (const b of list) {
    if (b.daysLeft <= 1) urgentQty += b.qty;
    else if (b.daysLeft === 2) soonQty += b.qty;
    else freshQty += b.qty;
  }
  return {
    totalQty: safeStock,
    urgentQty,
    soonQty,
    freshQty,
    batches: list,
    hasMultipleLots: list.length >= 2,
  };
}

export function getExpiringUrgentQty(
  batches: Record<number, ItemBatch[]> | undefined,
  itemId: number,
  stock: number
): number {
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null || info.maxDays <= 1 || stock <= 0) {
    return 0;
  }
  return getLotBreakdown(batches, itemId, stock).urgentQty;
}

export function getShortestDaysLeft(
  batches: Record<number, ItemBatch[]> | undefined,
  itemId: number,
  stock: number
): number | null {
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null || stock <= 0) return null;
  const list = ensureBatchesMatchQty(batches?.[itemId], itemId, stock);
  if (list.length === 0) return info.maxDays;
  return list[0].daysLeft;
}

export function isItemDiscountedExpiring(
  batches: Record<number, ItemBatch[]> | undefined,
  itemId: number,
  stock: number
): boolean {
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null || info.maxDays <= 1 || stock <= 0) {
    return false;
  }
  const shortest = getShortestDaysLeft(batches, itemId, stock);
  return shortest !== null && shortest === 1;
}

export function getBatchBreakdownText(
  batches: Record<number, ItemBatch[]> | undefined,
  itemId: number,
  stock: number
): string {
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null || stock <= 0) return '';
  const list = ensureBatchesMatchQty(batches?.[itemId], itemId, stock);
  if (list.length <= 1) return '';
  return list
    .slice(0, 3)
    .map((b) => `残${b.daysLeft}日×${b.qty}`)
    .join(' / ') + (list.length > 3 ? ' …' : '');
}

export function formatExpiryCalendarDate(
  year: number,
  month: number,
  day: number,
  daysLeft: number
): string {
  // 30-day months, 12-month years matching gameEngine calendar
  const totalDays = (year - 1) * 360 + (month - 1) * 30 + (day - 1) + Math.max(0, daysLeft - 1);
  const expMonth = Math.floor((totalDays % 360) / 30) + 1;
  const expDay = (totalDays % 30) + 1;
  return `${expMonth}/${expDay}まで`;
}

export function formatExpiryStatus(
  itemId: number,
  daysLeft: number | null
): { text: string; shortText: string; tone: 'none' | 'fresh' | 'soon' | 'urgent' | 'today' } {
  const info = getItemExpiryInfo(itemId);
  if (info.kind === 'none' || info.maxDays === null) {
    return { text: '期限なし', shortText: '', tone: 'none' };
  }
  const d = daysLeft ?? info.maxDays;
  if (itemId === NEWSPAPER_ID) {
    return { text: '当日限り（翌朝全廃棄）', shortText: '当日', tone: 'today' };
  }
  if (d <= 1) {
    return { text: `${info.label} 残1日（見切り15%OFF！）`, shortText: '残1日', tone: 'urgent' };
  }
  if (d <= 2) {
    return { text: `${info.label} 残${d}日（そろそろ注意）`, shortText: `残${d}日`, tone: 'soon' };
  }
  return { text: `${info.label} 残${d}日`, shortText: `残${d}日`, tone: 'fresh' };
}

/**
 * Advances all perishable batches by 1 day on morning closing.
 * Discards any batch with daysLeft <= 0 (including all leftover newspapers!).
 */
export function advanceMorningExpiration(
  inventory: Record<number, number>,
  batches: Record<number, ItemBatch[]> | undefined
): {
  nextInventory: Record<number, number>;
  nextBatches: Record<number, ItemBatch[]>;
  expiredItems: ExpiredItemSummary[];
  totalExpiredQty: number;
  totalExpiredValue: number;
} {
  const nextInventory: Record<number, number> = { ...inventory };
  const nextBatches: Record<number, ItemBatch[]> = {};
  const expiredItems: ExpiredItemSummary[] = [];
  let totalExpiredQty = 0;
  let totalExpiredValue = 0;

  for (const [idStr, rawQty] of Object.entries(inventory)) {
    const qty = Math.max(0, Math.floor(rawQty || 0));
    if (qty <= 0) continue;
    const id = Number(idStr);
    const info = getItemExpiryInfo(id);
    if (info.kind === 'none' || info.maxDays === null) continue;

    const current = ensureBatchesMatchQty(batches?.[id], id, qty);
    const kept: ItemBatch[] = [];
    let expiredQty = 0;
    for (const b of current) {
      const nextDays = b.daysLeft - 1;
      if (nextDays <= 0) {
        expiredQty += b.qty;
      } else {
        kept.push({ qty: b.qty, daysLeft: nextDays });
      }
    }

    const keptSum = kept.reduce((s, b) => s + b.qty, 0);
    if (keptSum <= 0) {
      delete nextInventory[id];
    } else {
      nextInventory[id] = keptSum;
      nextBatches[id] = kept;
    }

    if (expiredQty > 0) {
      const def = SPEC_ITEM_MAP[id];
      const valueGold = (def?.price ?? 0) * expiredQty;
      expiredItems.push({
        itemId: id,
        name: def?.name ?? `商品#${id}`,
        qty: expiredQty,
        remainingQty: keptSum,
        valueGold,
        kind: info.kind,
      });
      totalExpiredQty += expiredQty;
      totalExpiredValue += valueGold;
    }
  }

  expiredItems.sort((a, b) => b.valueGold - a.valueGold || b.qty - a.qty);

  return {
    nextInventory,
    nextBatches,
    expiredItems,
    totalExpiredQty,
    totalExpiredValue,
  };
}
