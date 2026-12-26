export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const STAGE_W = 360;
export const STAGE_H = 246;
export const PORTRAIT_BREAKPOINT_W = 860;

/**
 * 8 wooden display shelf table positions inside the unified 360x246 animated atelier floor.
 * 4 tables on the left side of the central carpet, 4 on the right side.
 */
export const SHOP_TABLE_POS: ReadonlyArray<readonly [number, number]> = [
  [52, 128],
  [108, 128],
  [52, 174],
  [108, 174],
  [252, 128],
  [308, 128],
  [252, 174],
  [308, 174],
] as const;

export const SHOP_TABLE_SIZE = { w: 40, h: 20 } as const;

export const SHOP_CARPET_RECT: Rect = {
  x: 152,
  y: 100,
  w: 56,
  h: 126,
};

export function getShopTableRect(index: number): Rect {
  const [cx, cy] = SHOP_TABLE_POS[index % SHOP_TABLE_POS.length];
  return {
    x: cx - SHOP_TABLE_SIZE.w / 2,
    y: cy - SHOP_TABLE_SIZE.h / 2,
    w: SHOP_TABLE_SIZE.w,
    h: SHOP_TABLE_SIZE.h,
  };
}

export function computeUnifiedLayout(
  viewportW: number,
  viewportH: number
): {
  portrait: boolean;
  rightPanelW: number;
  heroStageW: number;
  heroStageH: number;
  heroShareRatio: number;
} {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(480, viewportH);
  const portrait = safeW < PORTRAIT_BREAKPOINT_W || safeH > safeW * 1.12;
  if (portrait) {
    const heroStageW = Math.max(280, safeW - 16);
    const heroStageH = Math.round(Math.max(180, Math.min(235, safeH * 0.26)));
    return {
      portrait: true,
      rightPanelW: heroStageW,
      heroStageW,
      heroStageH,
      heroShareRatio: 1,
    };
  }
  const rightPanelW = Math.round(Math.max(352, Math.min(418, safeW * 0.29)));
  const horizontalChrome = 28 + 14; // outer padding + column gap
  const heroStageW = Math.max(420, safeW - rightPanelW - horizontalChrome);
  const verticalChrome = 52 + 24 + 86 + 10; // topbar + padding + dialogue strip + gap
  const heroStageH = Math.max(280, safeH - verticalChrome);
  return {
    portrait: false,
    rightPanelW,
    heroStageW,
    heroStageH,
    heroShareRatio: heroStageW / (heroStageW + rightPanelW),
  };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectInsideStage(r: Rect): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= STAGE_W && r.y + r.h <= STAGE_H;
}

export function clampGaugePercent(value: number, max: number): number {
  if (max <= 0 || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

export function computeDailyBalance(income: number, expense: number): {
  net: number;
  status: 'plus' | 'minus' | 'even';
  incomeBarPct: number;
  expenseBarPct: number;
} {
  const safeIn = Math.max(0, Math.floor(income));
  const safeOut = Math.max(0, Math.floor(expense));
  const net = safeIn - safeOut;
  const maxBar = Math.max(safeIn, safeOut, 1);
  return {
    net,
    status: net > 0 ? 'plus' : net < 0 ? 'minus' : 'even',
    incomeBarPct: safeIn > 0 ? Math.max(4, Math.round((safeIn / maxBar) * 100)) : 0,
    expenseBarPct: safeOut > 0 ? Math.max(4, Math.round((safeOut / maxBar) * 100)) : 0,
  };
}

export function computeItemProfit(cost: number, sellPrice: number): {
  profit: number;
  marginPct: number;
} {
  const safeCost = Math.max(0, Math.floor(cost));
  const safeSell = Math.max(0, Math.floor(sellPrice));
  const profit = safeSell - safeCost;
  const marginPct = safeSell > 0 ? Math.round((profit / safeSell) * 100) : 0;
  return { profit, marginPct };
}

export function getBulkDiscountRate(qty: number): number {
  if (qty >= 100) return 25;
  if (qty >= 50) return 20;
  if (qty >= 20) return 15;
  if (qty >= 10) return 10;
  if (qty >= 5) return 5;
  return 0;
}

export function calcBulkPurchase(unitPrice: number, qty: number): {
  discountPct: number;
  rawTotal: number;
  totalCost: number;
  saved: number;
} {
  const q = Math.max(0, Math.floor(qty));
  const u = Math.max(1, Math.floor(unitPrice));
  const discountPct = getBulkDiscountRate(q);
  const rawTotal = u * q;
  const totalCost = q > 0 ? Math.max(q, Math.floor((rawTotal * (100 - discountPct)) / 100)) : 0;
  return { discountPct, rawTotal, totalCost, saved: Math.max(0, rawTotal - totalCost) };
}


