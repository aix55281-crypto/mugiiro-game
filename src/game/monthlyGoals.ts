import {
  ASSET_PATHS,
  GameState,
  ItemSaleSummary,
  MonthlyPolicyId,
  MonthlyRecommendation,
  MonthlyReportData,
} from './gameData';
import { MarketFairType, SPEC_ITEM_MAP, SPEC_MARKET_ITEMS } from './specCatalog';

export interface GoalMarketUnlock {
  market: MarketFairType;
  itemId: number;
  name: string;
  buyPrice: number;
  unlockStage: number;
}

export interface GoalCondition {
  label: string;
  current: number;
  target: number;
  unit: string;
  mode?: 'gte' | 'lte';
}

export interface GoalDef {
  stage: number; // 1..8
  title: string;
  description: string;
  conditionMode: 'and' | 'or';
  conditions: (state: GameState) => GoalCondition[];
  marketUnlocks: Array<{ itemId: number; name: string; buyPrice: number }>;
  featureUnlocks: string[];
  unlockAreaIds?: string[];
  rewardGold: number;
  rewardFame: number;
  rewardTech: number;
  celebrationLine: string;
}

export interface GoalConditionProgress extends GoalCondition {
  met: boolean;
  pct: number;
}

export interface GoalEvaluation {
  currentGoal: GoalDef | null; // null when all 8 cleared
  stageNumber: number; // 1..8, or 8 when completed
  totalStages: number;
  conditions: GoalConditionProgress[];
  overallPct: number;
  isCleared: boolean;
  allCompleted: boolean;
}

export const MONTHLY_POLICIES: Array<{
  id: Exclude<MonthlyPolicyId, 'none'>;
  icon: 'flame' | 'alchemy' | 'coin';
  name: string;
  shortDesc: string;
  bonusTag: string;
  immediateNote: string;
}> = [
  {
    id: 'aggressive',
    icon: 'flame',
    name: '積極販売',
    shortDesc: '来客魅力+8・まとめ買い率UP！お客さんをどんどん呼んで売上を伸ばします。',
    bonusTag: '来客＆売上重視',
    immediateNote: 'すぐ人気+12！',
  },
  {
    id: 'alchemy',
    icon: 'alchemy',
    name: '錬金研究',
    shortDesc: '加工の成功率+10%＆加工での獲得経験値がアップ！高単価な加工品で稼ぐ方針です。',
    bonusTag: '技術＆加工重視',
    immediateNote: '加工成功率+10%！',
  },
  {
    id: 'saving',
    icon: 'coin',
    name: '堅実節約',
    shortDesc: 'お店の維持費15%OFF＆探索の持ち帰り数+15%！出費を抑えて蓄えます。',
    bonusTag: '維持費＆探索重視',
    immediateNote: 'すぐ汚れ-10＆掃除！',
  },
];

export const SHOP_GOALS: GoalDef[] = [
  {
    stage: 1,
    title: '街角の小さな一歩',
    description: 'まずはたくさんのお客さんを呼んで軌道に乗せよう！（どちらか達成でOK）',
    conditionMode: 'or',
    conditions: (s) => [
      { label: '累計販売数', current: s.totalSoldCount, target: 150, unit: '個' },
      { label: '累計売上', current: s.totalEarnedGold, target: 2500, unit: 'G' },
    ],
    marketUnlocks: [
      { itemId: 410, name: 'イシュワルドパン', buyPrice: 34 },
      { itemId: 760, name: 'ランプ', buyPrice: 40 },
    ],
    featureUnlocks: [
      '市場の毎朝在庫が 30個 → 45個 に増加',
      '自動仕入れ上限 50個 が解放',
    ],
    rewardGold: 800,
    rewardFame: 4,
    rewardTech: 0,
    celebrationLine: '最初の目標達成だね！市場にパンとランプが入荷したよ！',
  },
  {
    stage: 2,
    title: '錬金工房の目覚め',
    description: '棚を増やしてしっかり売り、加工の腕前も高めていこう！',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '累計売上', current: s.totalEarnedGold, target: 18000, unit: 'G' },
      { label: '売り棚の数', current: s.shelfCount, target: 4, unit: '棚' },
    ],
    marketUnlocks: [
      { itemId: 220, name: '旅人の薬草', buyPrice: 44 },
      { itemId: 501, name: 'イシュワルド塩', buyPrice: 36 },
    ],
    featureUnlocks: [
      '加工の成功率 +8% ボーナス',
    ],
    rewardGold: 1500,
    rewardFame: 0,
    rewardTech: 4,
    celebrationLine: '市場に新商品が増えて、加工の成功率もアップしたよ！',
  },
  {
    stage: 3,
    title: 'アステリアの評判店',
    description: '名声を高めて、高利益な錬金加工をどんどん回してみよう！',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '名声', current: s.fame, target: 55, unit: '' },
      { label: '累計加工数', current: s.totalSynthesized, target: 25, unit: '回' },
    ],
    marketUnlocks: [
      { itemId: 570, name: 'イシュワルドヨーグルト', buyPrice: 88 },
      { itemId: 1001, name: '銅の剣', buyPrice: 105 },
    ],
    featureUnlocks: [
      '市場の毎朝在庫が 45個 → 65個 に増加',
      '冒険者の探索日数 -1日 短縮＆お金持ち来店率UP！',
      '探索地「ファシミア平原」「メロウの森」開放保証',
    ],
    unlockAreaIds: ['plains', 'forest'],
    rewardGold: 3000,
    rewardFame: 6,
    rewardTech: 0,
    celebrationLine: '評判が広まって市場の商品が増えたし、冒険者の足取りも軽くなったよ！',
  },
  {
    stage: 4,
    title: '人気店の経営術',
    description: '広い棚で加工品を充実させ、人気店の仲間入り！',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '累計売上', current: s.totalEarnedGold, target: 90000, unit: 'G' },
      { label: '売り棚の数', current: s.shelfCount, target: 6, unit: '棚' },
    ],
    marketUnlocks: [
      { itemId: 120, name: '傷薬', buyPrice: 114 },
      { itemId: 640, name: 'アルハン茸', buyPrice: 51 },
    ],
    featureUnlocks: [
      'お店の維持費がいつでも 25% OFF！',
      '自動仕入れ上限 100個 が解放',
    ],
    rewardGold: 5000,
    rewardFame: 0,
    rewardTech: 6,
    celebrationLine: 'お店のやりくり上手だね！維持費が25%安くなったよ！',
  },
  {
    stage: 5,
    title: '上級錬金術師への道',
    description: '技術を磨いてボスにも挑戦し、借金を大きく減らそう！',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '技術力', current: s.tech, target: 55, unit: '' },
      { label: '残り借金', current: s.debt, target: 75000, unit: 'G', mode: 'lte' },
      { label: 'エリアボス討伐', current: (s.defeatedBossAreaIds ?? []).length, target: 1, unit: '体' },
    ],
    marketUnlocks: [
      { itemId: 1011, name: '鉄の剣', buyPrice: 315 },
      { itemId: 1310, name: '水色の花', buyPrice: 350 },
    ],
    featureUnlocks: [
      '加工のHP消費が 半分（50% OFF）！',
      '市場の毎朝在庫が 65個 → 90個 に増加',
    ],
    rewardGold: 8000,
    rewardFame: 10,
    rewardTech: 0,
    celebrationLine: '加工の体力消費が半分！高級な鉄の剣や水色の花も市に並ぶよ！',
  },
  {
    stage: 6,
    title: '港町の繁盛商会',
    description: 'さらに大きなお店にして、お金持ちのお客さんを呼び込もう！',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '累計売上', current: s.totalEarnedGold, target: 300000, unit: 'G' },
      { label: '売り棚の数', current: s.shelfCount, target: 8, unit: '棚' },
    ],
    marketUnlocks: [
      { itemId: 133, name: 'エルフの飲み薬', buyPrice: 425 },
      { itemId: 782, name: '旅人の日記', buyPrice: 105 },
    ],
    featureUnlocks: [
      'お金持ちのお客さんの来店率が大幅アップ！',
      '冒険者の探索日数 -2日 短縮（累計）！',
      '市場の毎朝在庫が 90個 → 120個 に増加＆自動仕入れ上限 200個',
    ],
    rewardGold: 12000,
    rewardFame: 12,
    rewardTech: 0,
    celebrationLine: '港町で知らない人はいない大繁盛店になったね！探索もぐっと早くなるよ！',
  },
  {
    stage: 7,
    title: '大工房むぎいろ堂',
    description: '借金完済まであと一歩！加工とボス討伐の腕も極めよう。',
    conditionMode: 'and',
    conditions: (s) => [
      { label: '残り借金', current: s.debt, target: 30000, unit: 'G', mode: 'lte' },
      { label: '累計加工数', current: s.totalSynthesized, target: 180, unit: '回' },
      { label: 'エリアボス討伐', current: (s.defeatedBossAreaIds ?? []).length, target: 2, unit: '体' },
    ],
    marketUnlocks: [
      { itemId: 222, name: '知識人の良薬', buyPrice: 570 },
      { itemId: 1300, name: '水色のガラス', buyPrice: 380 },
    ],
    featureUnlocks: [
      'お店の維持費がいつでも 40% OFF！',
      '加工の成功率 +15% ボーナス（累計）！',
      '市場の毎朝在庫が 120個 → 150個 に増加',
    ],
    rewardGold: 18000,
    rewardFame: 0,
    rewardTech: 12,
    celebrationLine: '完済が目の前だ！伝説のお宝づくりも夢じゃないよ！',
  },
  {
    stage: 8,
    title: '借金完済・伝説の店主',
    description: 'すべての借金を返し、アステリア一の伝説の店を目指そう！',
    conditionMode: 'or',
    conditions: (s) => [
      { label: '残り借金', current: s.debt, target: 0, unit: 'G', mode: 'lte' },
    ],
    marketUnlocks: [
      { itemId: 270, name: '七色の果実', buyPrice: 245 },
      { itemId: 650, name: 'ワイバーンの卵', buyPrice: 78 },
    ],
    featureUnlocks: [
      'すべての探索エリアを完全解放保証！',
      '市場の毎朝在庫が 200個 に到達！',
    ],
    unlockAreaIds: ['plains', 'forest', 'mountain', 'cave', 'tower'],
    rewardGold: 30000,
    rewardFame: 25,
    rewardTech: 0,
    celebrationLine: 'ついに借金完済！！むぎいろ堂は伝説のお店になったよ〜！！',
  },
];

const GOAL_MARKET_FAIR_MAP: Record<number, MarketFairType> = {
  // 日用品（常設）
  410: 'normal', // イシュワルドパン
  760: 'normal', // ランプ
  501: 'normal', // イシュワルド塩
  782: 'normal', // 旅人の日記
  // 武器市限定
  1001: 'weapon', // 銅の剣
  1011: 'weapon', // 鉄の剣
  // 薬草市限定
  220: 'herb', // 旅人の薬草
  120: 'herb', // 傷薬
  133: 'herb', // エルフの飲み薬
  222: 'herb', // 知識人の良薬
  // 果物市限定
  570: 'fruit', // イシュワルドヨーグルト
  640: 'fruit', // アルハン茸
  270: 'fruit', // 七色の果実
  // 名産市限定
  1310: 'specialty', // 水色の花
  1300: 'specialty', // 水色のガラス
  650: 'specialty', // ワイバーンの卵
};

export function getGoalMarketFair(itemId: number): MarketFairType {
  return GOAL_MARKET_FAIR_MAP[itemId] ?? 'normal';
}

export function getMarketFairShortLabel(fair: MarketFairType): string {
  switch (fair) {
    case 'weapon':
      return '武器市';
    case 'herb':
      return '薬草市';
    case 'fruit':
      return '果物市';
    case 'specialty':
      return '名産市';
    default:
      return '常設';
  }
}

export function getGoalMarketItems(goalStage: number): GoalMarketUnlock[] {
  const safeStage = Math.max(0, goalStage || 0);
  const items: GoalMarketUnlock[] = [];
  for (const goal of SHOP_GOALS) {
    if (safeStage >= goal.stage) {
      for (const m of goal.marketUnlocks) {
        items.push({
          market: GOAL_MARKET_FAIR_MAP[m.itemId] ?? 'normal',
          itemId: m.itemId,
          name: m.name,
          buyPrice: m.buyPrice,
          unlockStage: goal.stage,
        });
      }
    }
  }
  return items;
}

export function getGoalMarketUnlockStageMap(): Record<number, number> {
  const map: Record<number, number> = {};
  for (const goal of SHOP_GOALS) {
    for (const m of goal.marketUnlocks) {
      map[m.itemId] = goal.stage;
    }
  }
  return map;
}

export function getMarketDailyStockCap(goalStage: number): number {
  const s = Math.max(0, goalStage || 0);
  if (s >= 8) return 200;
  if (s >= 7) return 150;
  if (s >= 6) return 120;
  if (s >= 5) return 90;
  if (s >= 3) return 65;
  if (s >= 1) return 45;
  return 30;
}

export function getProcessUnlockThreshold(_state?: Pick<GameState, 'goalStage'>): number {
  return 200;
}

export function getProcessSuccessBonus(state?: Pick<GameState, 'goalStage'>): number {
  const s = Math.max(0, state?.goalStage ?? 0);
  if (s >= 7) return 15;
  if (s >= 2) return 8;
  return 0;
}

export function getProcessHpMultiplier(state?: Pick<GameState, 'goalStage'>): number {
  const s = Math.max(0, state?.goalStage ?? 0);
  return s >= 5 ? 0.5 : 1;
}

export function getMaintenanceDiscountRate(
  state: Pick<GameState, 'goalStage' | 'monthlyPolicy'>
): number {
  const s = Math.max(0, state.goalStage ?? 0);
  let rate = 0;
  if (s >= 7) rate = 0.4;
  else if (s >= 4) rate = 0.25;
  if (state.monthlyPolicy === 'saving') {
    rate = Math.min(0.6, rate + 0.15);
  }
  return rate;
}

export function getExpeditionSpeedBonusDays(goalStage: number): number {
  const s = Math.max(0, goalStage || 0);
  if (s >= 6) return 2;
  if (s >= 3) return 1;
  return 0;
}

export function getWealthyCustomerBonus(goalStage: number): number {
  const s = Math.max(0, goalStage || 0);
  if (s >= 6) return 0.22;
  if (s >= 3) return 0.08;
  return 0;
}

export function getMaxAllowedAutoRestockCap(goalStage: number): number {
  const s = Math.max(0, goalStage || 0);
  if (s >= 6) return 200;
  if (s >= 4) return 100;
  if (s >= 1) return 50;
  return 30;
}

export function evaluateGoalProgress(state: GameState): GoalEvaluation {
  const stage = Math.max(0, state.goalStage ?? 0);
  if (stage >= SHOP_GOALS.length) {
    return {
      currentGoal: null,
      stageNumber: SHOP_GOALS.length,
      totalStages: SHOP_GOALS.length,
      conditions: [],
      overallPct: 100,
      isCleared: false,
      allCompleted: true,
    };
  }
  const goal = SHOP_GOALS[stage];
  const rawConds = goal.conditions(state);
  const conditions: GoalConditionProgress[] = rawConds.map((c) => {
    const isLte = c.mode === 'lte';
    if (isLte) {
      const met = c.current <= c.target;
      // Progress from 100,000G baseline toward target
      const startRef = Math.max(c.target + 10000, 100000);
      const pct = met
        ? 100
        : Math.max(0, Math.min(99, Math.round(((startRef - c.current) / (startRef - c.target)) * 100)));
      return { ...c, met, pct };
    }
    const met = c.current >= c.target;
    const pct = Math.max(0, Math.min(100, Math.round((c.current / Math.max(1, c.target)) * 100)));
    return { ...c, met, pct };
  });

  const isCleared =
    goal.conditionMode === 'or'
      ? conditions.some((c) => c.met)
      : conditions.every((c) => c.met);

  const overallPct = isCleared
    ? 100
    : goal.conditionMode === 'or'
      ? Math.max(...conditions.map((c) => c.pct))
      : Math.round(conditions.reduce((sum, c) => sum + c.pct, 0) / Math.max(1, conditions.length));

  return {
    currentGoal: goal,
    stageNumber: goal.stage,
    totalStages: SHOP_GOALS.length,
    conditions,
    overallPct,
    isCleared,
    allCompleted: false,
  };
}

export function buildTopItemSummaries(
  salesMap: Record<number, { qty: number; gold: number }>,
  limit = 3
): ItemSaleSummary[] {
  const entries = Object.entries(salesMap ?? {})
    .map(([idStr, val]) => {
      const id = Number(idStr);
      const def = SPEC_ITEM_MAP[id];
      if (!def || !val || val.qty <= 0) return null;
      return {
        itemId: id,
        name: def.name,
        icon: def.icon,
        qty: val.qty,
        gold: val.gold,
      };
    })
    .filter((x): x is ItemSaleSummary => x !== null);
  entries.sort((a, b) => b.gold - a.gold || b.qty - a.qty);
  return entries.slice(0, limit);
}

export function buildMonthlyRecommendations(
  state: GameState,
  topItems: ItemSaleSummary[],
  salesGold: number,
  maintenanceCost: number
): MonthlyRecommendation[] {
  const recs: MonthlyRecommendation[] = [];
  const onShelfSet = new Set(state.shelfSlots.slice(0, state.shelfCount).filter((id): id is number => id !== null));
  const revealedSet = new Set(state.synthesizedItemIds ?? []);

  // 1. Top seller praise / double-down advice
  if (topItems.length > 0) {
    const best = topItems[0];
    const def = SPEC_ITEM_MAP[best.itemId];
    const procOut = def?.processingOutputId ? SPEC_ITEM_MAP[def.processingOutputId] : null;
    const procKnown = procOut ? revealedSet.has(procOut.id) : false;
    recs.push({
      kind: 'top_seller',
      title: `売れ筋No.1「${best.name}」をもっと活かそう！`,
      detail: procOut
        ? `${best.qty}個売れて ${best.gold.toLocaleString()}G の稼ぎ頭！${procKnown ? `「${procOut.name}」（売値${procOut.price}G）` : '「？？？」（未知の加工品）'}に加工すればさらに高利益が狙えます。`
        : `${best.qty}個売れて ${best.gold.toLocaleString()}G の大活躍！在庫切れしないよう自動仕入れ上限を少し上げておくと安定します。`,
      itemId: best.itemId,
      itemName: best.name,
      itemIcon: best.icon,
    });
  }

  // 2. High-margin unlocked market item not currently on shelf (or low stock)
  const unlockedMarket = [
    ...SPEC_MARKET_ITEMS.filter((m) => m.market === 'normal'),
    ...getGoalMarketItems(state.goalStage ?? 0),
  ];
  const scoredMarket = unlockedMarket
    .map((m) => {
      const def = SPEC_ITEM_MAP[m.itemId];
      if (!def) return null;
      const profit = Math.max(0, def.price - m.buyPrice);
      const onShelf = onShelfSet.has(m.itemId);
      const outDef = def.processingOutputId ? SPEC_ITEM_MAP[def.processingOutputId] : null;
      const score = profit * (def.demand / 50) * (onShelf ? 0.55 : 1.25) + (outDef ? outDef.price * 0.08 : 0);
      return { m, def, profit, onShelf, outDef, score };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null && x.profit > 0);
  scoredMarket.sort((a, b) => b.score - a.score);
  const pick = scoredMarket[0];
  if (pick) {
    const pickKnown = pick.outDef ? revealedSet.has(pick.outDef.id) : false;
    recs.push({
      kind: 'margin',
      title: pick.onShelf
        ? `注目！「${pick.def.name}」は1個+${pick.profit}Gの優良商品`
        : `おすすめ仕入れ！「${pick.def.name}」を棚に並べよう`,
      detail: pick.outDef
        ? `仕入${pick.m.buyPrice}G → 売値${pick.def.price}G（需要${pick.def.demand}）。さらに加工で${pickKnown ? `「${pick.outDef.name}（${pick.outDef.price}G）」` : '「？？？」'}に化けます！`
        : `仕入${pick.m.buyPrice}G → 売値${pick.def.price}G（需要${pick.def.demand}）。1個売るごとに+${pick.profit}Gの儲けになります！`,
      itemId: pick.def.id,
      itemName: pick.def.name,
      itemIcon: pick.def.icon,
    });
  }

  // 3. Processing opportunity or operational tip
  const threshold = getProcessUnlockThreshold(state);
  const procCandidates = Object.entries(state.inventory)
    .map(([idStr, qty]) => {
      const def = SPEC_ITEM_MAP[Number(idStr)];
      if (!def || !qty || qty < 2 || !def.processingOutputId) return null;
      const outDef = SPEC_ITEM_MAP[def.processingOutputId];
      if (!outDef || outDef.price <= def.price) return null;
      const sold = state.soldCounts[def.id] ?? 0;
      const unlocked = sold >= threshold;
      const mult = (outDef.price / Math.max(1, def.price)).toFixed(1);
      return { def, outDef, sold, unlocked, remain: Math.max(0, threshold - sold), gain: outDef.price - def.price, mult };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  procCandidates.sort((a, b) => (a.unlocked === b.unlocked ? b.gain - a.gain : a.unlocked ? -1 : 1));

  if (procCandidates.length > 0 && (procCandidates[0].unlocked || procCandidates[0].remain <= 35)) {
    const p = procCandidates[0];
    const pKnown = revealedSet.has(p.outDef.id);
    recs.push({
      kind: 'process',
      title: p.unlocked
        ? `今すぐ加工OK！「${p.def.name}」→「${pKnown ? p.outDef.name : '？？？'}」`
        : `加工解禁まであと${p.remain}個！「${p.def.name}」`,
      detail: p.unlocked
        ? pKnown
          ? `売値${p.def.price}G が加工すると ${p.outDef.price}G（約${p.mult}倍）に！余っている在庫はどんどん加工して売ろう。`
          : `売値${p.def.price}G から未知の加工品「？？？」が作れます！余っている在庫で挑戦してみよう。`
        : `あと${p.remain}個売るだけで${pKnown ? `「${p.outDef.name}（${p.outDef.price}G）」` : '未知の加工品「？？？」'}への加工が解禁されます！優先して並べよう。`,
      itemId: pKnown ? p.outDef.id : p.def.id,
      itemName: pKnown ? p.outDef.name : '？？？',
      itemIcon: pKnown ? p.outDef.icon : p.def.icon,
    });
  } else {
    const emptyShelves = state.shelfSlots.slice(0, state.shelfCount).filter((id) => id === null).length;
    if (emptyShelves > 0) {
      recs.push({
        kind: 'operations',
        title: `空き棚が ${emptyShelves}つ 残っています！`,
        detail: `棚が空いているとそれだけチャンスがもったいないです。倉庫から商品を並べるか、市場で売れ筋を仕入れましょう！`,
      });
    } else if (!state.debtPaidOff && state.gold + state.bankDeposit >= state.debt) {
      recs.push({
        kind: 'operations',
        title: 'ついに借金を完済できる資金に到達！',
        detail: `手持ちと預金を合わせると借金(${state.debt.toLocaleString()}G)を全額返せます！銀行へ向かいましょう！`,
      });
    } else if (salesGold > 0 && maintenanceCost / Math.max(1, salesGold) >= 0.3) {
      recs.push({
        kind: 'operations',
        title: '維持費がやや重ためです',
        detail: `在庫が増えすぎると毎晩の維持費が膨らみます。売れにくい商品は加工か整理して回転を良くしましょう！`,
      });
    } else {
      recs.push({
        kind: 'operations',
        title: state.hinpu >= 50 ? 'お金持ちのお客さんが増えています！' : '棚の回転を上げてレベルアップ！',
        detail:
          state.hinpu >= 50
            ? '中級・上級の商品がよく売れる時期です。加工品や探索のレア品を並べると単価が一気に跳ね上がります！'
            : 'まずは需要の高い商品を並べ続けて売上を伸ばし、目標達成で市場の品揃えと特典をどんどん増やしましょう！',
      });
    }
  }

  return recs.slice(0, 3);
}

export type TicoExpr = keyof typeof ASSET_PATHS.ticoExpressions;
export type RuveruExpr = keyof typeof ASSET_PATHS.ruveruExpressions;

export interface MeetingLine {
  speaker: 'tico' | 'ruveru';
  ticoExpr: TicoExpr;
  ruveruExpr: RuveruExpr;
  text: string;
}

export interface MeetingPhaseScript {
  id: 'overview' | 'margins' | 'stockout' | 'goal' | 'next';
  label: string;
  lines: MeetingLine[];
}

export function buildMonthlyMeetingPhases(
  report: MonthlyReportData,
  state: GameState
): MeetingPhaseScript[] {
  const net = report.finalNetProfit ?? report.salesGold - report.maintenanceCost - report.purchaseCost;
  const netMargin =
    report.netMarginPct ??
    (report.salesGold > 0 ? Math.round((net / report.salesGold) * 1000) / 10 : 0);
  const netLabel = `${net >= 0 ? '+' : ''}${net.toLocaleString()}G`;
  const top = report.topItems[0];
  const itemMargins = report.itemMargins ?? [];
  const bestMarginItem = [...itemMargins].sort((a, b) => b.marginPct - a.marginPct)[0];
  const bestProfitItem = itemMargins[0];
  const stockoutItems = report.stockoutItems ?? [];
  const topMiss = stockoutItems[0];
  const lostProfit = report.stockoutLostProfitGold ?? 0;
  const lostQty = report.stockoutTotalQty ?? 0;
  const nextGoal = SHOP_GOALS[report.goalStageAfter] ?? null;

  const overviewLines: MeetingLine[] = [
    {
      speaker: 'ruveru',
      ticoExpr: 'normal',
      ruveruExpr: 'normal',
      text: `ティコ様、今月の通信簿ができました！温かいお茶と一緒に、数字をかんたんに振り返りましょう。`,
    },
    {
      speaker: 'tico',
      ticoExpr: net >= 0 ? 'happy' : 'sad',
      ruveruExpr: 'normal',
      text: `純利益は ${netLabel}！ねぇ「利益率 ${netMargin}%」ってどういう意味？`,
    },
    {
      speaker: 'ruveru',
      ticoExpr: 'happy',
      ruveruExpr: 'happy',
      text:
        net >= 0
          ? `100G売れたうち、材料代や維持費をはらって「${Math.max(0, Math.round(netMargin))}Gがほんとに手元に残った」ってことですよ！${top ? `いちばん売れたのは「${top.name}」でした！` : ''}`
          : `いまは仕入れや維持費のほうが少し多い状態ですね。でも下の棒グラフを見れば、どこを直せば黒字になるかすぐ分かりますよ！`,
    },
  ];

  const marginLines: MeetingLine[] = [
    {
      speaker: 'tico',
      ticoExpr: 'surprised',
      ruveruExpr: 'normal',
      text: 'たくさん売れた商品と、ほんとに儲かる商品ってちがうの？',
    },
    {
      speaker: 'ruveru',
      ticoExpr: 'normal',
      ruveruExpr: 'happy',
      text: bestMarginItem
        ? `大正解！いちばん「儲けの割合（利益率）」が高いのは「${bestMarginItem.name}」で ${bestMarginItem.marginPct}%（1個+${bestMarginItem.unitProfit.toLocaleString()}G）でした！`
        : 'はい！売値から「もとね（仕入値や原料代）」を引いた残りが、ほんとの儲けなんです。',
    },
    {
      speaker: 'tico',
      ticoExpr: 'happy',
      ruveruExpr: 'happy',
      text: bestProfitItem
        ? `お金がいちばん増えたのは「${bestProfitItem.name}」（+${bestProfitItem.profitGold.toLocaleString()}G）だね！来月はこういうお宝商品をたくさん並べよう！`
        : 'よし、これからは「もとね」と「利益率」を見ながら加工したり仕入れたりしよう！',
    },
  ];

  const stockoutLines: MeetingLine[] =
    lostQty > 0
      ? [
          {
            speaker: 'tico',
            ticoExpr: 'surprised',
            ruveruExpr: 'sweat',
            text: `えっ！？「売り切れ」だけで ${lostQty.toLocaleString()}個 も買いに来たのに帰っちゃったの！？`,
          },
          {
            speaker: 'ruveru',
            ticoExpr: 'normal',
            ruveruExpr: 'normal',
            text: `はい、本当は売上 ${(report.stockoutLostSalesGold ?? 0).toLocaleString()}G、純粋な儲けだけでも「+${lostProfit.toLocaleString()}G」増えていたチャンス（のびしろ）なんです！`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'happy',
            ruveruExpr: 'happy',
            text: topMiss
              ? `特に「${topMiss.name}」は +${topMiss.missedProfitGold.toLocaleString()}G のチャンス！${topMiss.actionHint} よし、来月は絶対のがさないぞー！`
              : 'つまり来月は同じお客さんでも、在庫を切らさなければもっと儲かるってことだね！ワクワクする〜！',
          },
        ]
      : [
          {
            speaker: 'ruveru',
            ticoExpr: 'happy',
            ruveruExpr: 'happy',
            text: 'すごい記録ですティコ様！今月は「売り切れによる逃した儲け」がゼロでした！',
          },
          {
            speaker: 'tico',
            ticoExpr: 'happy',
            ruveruExpr: 'happy',
            text: 'やったー！品ぞろえバッチリってことだね！来月もこのままピカピカの棚を守ろう！',
          },
        ];

  const clearedList = report.clearedGoals ?? [];
  const multiCount = clearedList.length;
  const cleanNote = report.cleanAwardWon ? ' さらに1ヶ月お店をピカピカに保ったご褒美で「清掃賞（Lv+1）」もゲットしました！' : '';
  const goalLines: MeetingLine[] = report.goalCleared
    ? [
        {
          speaker: 'ruveru',
          ticoExpr: 'surprised',
          ruveruExpr: 'happy',
          text:
            (multiCount >= 2
              ? `大ニュースです！今月はなんと ${multiCount}件の目標（${clearedList.map((g) => `「${g.title}」`).join('・')}）を一気に達成！`
              : `嬉しいご報告です！目標「${report.clearedGoalTitle}」をみごと達成しました！`) + cleanNote,
        },
        {
          speaker: 'tico',
          ticoExpr: 'happy',
          ruveruExpr: 'happy',
          text: `やったー！！市場に ${report.unlockedMarketItems.slice(0, 4).map((m) => `「${m.name}」`).join('・')}${report.unlockedMarketItems.length > 4 ? ` など計${report.unlockedMarketItems.length}品` : ''} が入荷して、楽しみが増えたね！`,
        },
        {
          speaker: 'ruveru',
          ticoExpr: 'blush',
          ruveruExpr: 'happy',
          text: `合計のご褒美 ${report.rewardGold.toLocaleString()}G${report.rewardFame > 0 ? `・名声+${report.rewardFame}` : ''}${report.rewardTech > 0 ? `・技術+${report.rewardTech}` : ''} を受け取ってください！`,
        },
      ]
    : [
        {
          speaker: 'ruveru',
          ticoExpr: report.cleanAwardWon ? 'happy' : 'normal',
          ruveruExpr: report.cleanAwardWon ? 'happy' : 'normal',
          text:
            (nextGoal
              ? `現在の目標「${nextGoal.title}」の進み具合を確認しましょう。`
              : 'すべての経営目標を達成済みです！素晴らしい記録ですね！') + cleanNote,
        },
        {
          speaker: 'tico',
          ticoExpr: 'happy',
          ruveruExpr: 'normal',
          text: nextGoal
            ? `達成すると市場に ${nextGoal.marketUnlocks.map((m) => `「${m.name}」`).join('・')} が追加されるんだよね！絶対クリアするぞー！`
            : 'これからは借金完済後の大富豪ライフと全商品コンプリートを楽しもうね！',
        },
      ];

  const nextLines: MeetingLine[] = [
    {
      speaker: 'ruveru',
      ticoExpr: 'happy',
      ruveruExpr: 'normal',
      text: nextGoal
        ? `次の目標は「${nextGoal.title}」です。${nextGoal.description}`
        : '引き続き、伝説の「むぎいろ堂」としてアステリアを盛り上げましょう！',
    },
    {
      speaker: 'tico',
      ticoExpr: 'happy',
      ruveruExpr: 'happy',
      text: `最後に「${state.month}月〜」の作戦を決めよう！どの経営方針で進める？`,
    },
  ];

  return [
    { id: 'overview', label: '① 成績・利益率', lines: overviewLines },
    { id: 'margins', label: '② 商品のもうけ', lines: marginLines },
    { id: 'stockout', label: '③ 売り切れ分析', lines: stockoutLines },
    { id: 'goal', label: '④ 目標＆ご褒美', lines: goalLines },
    { id: 'next', label: '⑤ 来月の作戦', lines: nextLines },
  ];
}
