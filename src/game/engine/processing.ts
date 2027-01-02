import {
  AutoProcessCount,
  GameState,
  ProcessBatchSize,
} from '../gameData';
import {
  AREA_BOSS_MAP,
  getBossUnlockedMarketItems,
  getItemRank,
  getRequiredBossForRank,
  RANK_LABELS,
  RANK_TECH_REQUIREMENTS,
} from '../adventureCatalog';
import {
  getItemExpiryInfo,
  reconcileInventoryBatches,
} from '../expiration';
import {
  getGoalMarketItems,
  getProcessHpMultiplier,
  getProcessSuccessBonus,
  getProcessUnlockThreshold,
} from '../monthlyGoals';
import {
  SPEC_ITEM_MAP,
  SPEC_ITEMS,
  SPEC_MARKET_ITEMS,
  SpecItemDef,
} from '../specCatalog';
import {
  getEffectiveMarketBuyPrice,
  isProcessedOutputRevealed,
  DAY_END_MINUTES,
  isCarpenterOrAnimalOpen,
  formatTimeJa,
  NEWSPAPER_ITEM_ID,
  NEWSPAPER_MARKET_ENTRY,
  addDiscoveredItem,
} from './core';

export const MAX_AUTO_PROCESS_SLOTS = 5;
const AUTO_PROCESS_SLOT_COSTS = [2500, 6000, 14000, 30000] as const;

export function getExpandAutoProcessSlotsCost(currentSlots: number): number {
  const idx = Math.max(0, Math.min(AUTO_PROCESS_SLOT_COSTS.length - 1, (currentSlots || 1) - 1));
  return AUTO_PROCESS_SLOT_COSTS[idx];
}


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

export interface ProcessingLockStatus {
  locked: boolean;
  rank: 1 | 2 | 3 | 4 | 5 | 6;
  rankLabel: string;
  requiredTech: number;
  requiredSold: number;
  currentSold: number;
  requiredBossAreaId: string | null;
  requiredBossAreaName: string | null;
  requiredBossName: string | null;
  reason: 'none' | 'boss' | 'tech' | 'sold' | 'impossible';
  message: string;
}

export function getProcessSpec(
  item: SpecItemDef,
  tech: number,
  state?: Pick<GameState, 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>
): { requiredInput: number; successRate: number; impossible: boolean } {
  if (item.processingDifficulty >= 9999 || item.processingOutputId === null) {
    return { requiredInput: 999, successRate: 0, impossible: true };
  }
  const lv = Math.max(1, Math.min(8, Math.round(item.processingDifficulty)));
  const table = KAKOU_LV_TABLES[lv] ?? KAKOU_LV_TABLES[1];
  const row = table.find((entry) => tech >= entry.minTech) ?? table[table.length - 1];
  const goalBonus = getProcessSuccessBonus(state);
  const policyBonus = state?.monthlyPolicy === 'alchemy' ? 10 : 0;
  const towerBonus = state?.defeatedBossAreaIds?.includes('tower') ? 15 : 0;
  const totalBonus = goalBonus + policyBonus + towerBonus;
  const fallbackRate = Math.min(99, row.rate + totalBonus);
  return {
    requiredInput: row.req,
    successRate: row.req >= 999 ? row.rate : fallbackRate,
    impossible: row.req >= 999,
  };
}

export function getProcessSuccessRate(
  item: SpecItemDef,
  tech: number,
  state?: Pick<GameState, 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>
): number {
  return getProcessSpec(item, tech, state).successRate;
}

export function getProcessingLockStatus(state: GameState, itemId: number): ProcessingLockStatus {
  const def = SPEC_ITEM_MAP[itemId];
  const outDef = def?.processingOutputId !== null && def?.processingOutputId !== undefined
    ? SPEC_ITEM_MAP[def.processingOutputId]
    : undefined;
  if (!def || !outDef) {
    return {
      locked: true,
      rank: 1,
      rankLabel: RANK_LABELS[1],
      requiredTech: 0,
      requiredSold: 0,
      currentSold: state.soldCounts[itemId] ?? 0,
      requiredBossAreaId: null,
      requiredBossAreaName: null,
      requiredBossName: null,
      reason: 'impossible',
      message: 'この商品は加工できません',
    };
  }
  const srcRank = getItemRank(def);
  const rank = getItemRank(outDef);
  const requiredTech = RANK_TECH_REQUIREMENTS[rank];
  const requiredSold = getProcessUnlockThreshold(state);
  const currentSold = state.soldCounts[itemId] ?? 0;
  const boss = srcRank <= 1 ? null : getRequiredBossForRank(rank);
  const bossDefeated = !boss || (state.defeatedBossAreaIds ?? []).includes(boss.areaId);

  // 1. Strict 6-rank boss lock: even with enough tech & sales, locked until boss is beaten!
  if (!bossDefeated && boss) {
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss.areaId,
      requiredBossAreaName: boss.areaName,
      requiredBossName: boss.bossName,
      reason: 'boss',
      message: `「${boss.areaName}」のボス撃破が必要（${RANK_LABELS[rank]}）`,
    };
  }

  // 2. Strict technology threshold by item rank + kakou table
  const spec = getProcessSpec(def, state.tech, state);
  if (state.tech < requiredTech || spec.impossible) {
    const need = Math.max(requiredTech, state.tech + 1);
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss?.areaId ?? null,
      requiredBossAreaName: boss?.areaName ?? null,
      requiredBossName: boss?.bossName ?? null,
      reason: 'tech',
      message: `技術力 ${requiredTech >= 1 ? requiredTech : need} 以上が必要（現在 ${state.tech}）`,
    };
  }

  // 3. Strict sales volume unlock threshold (always 200 sold, no relaxation)
  if (requiredSold > 0 && currentSold < requiredSold) {
    return {
      locked: true,
      rank,
      rankLabel: RANK_LABELS[rank],
      requiredTech,
      requiredSold,
      currentSold,
      requiredBossAreaId: boss?.areaId ?? null,
      requiredBossAreaName: boss?.areaName ?? null,
      requiredBossName: boss?.bossName ?? null,
      reason: 'sold',
      message: `解禁まであと ${requiredSold - currentSold}個 販売`,
    };
  }

  return {
    locked: false,
    rank,
    rankLabel: RANK_LABELS[rank],
    requiredTech,
    requiredSold,
    currentSold,
    requiredBossAreaId: boss?.areaId ?? null,
    requiredBossAreaName: boss?.areaName ?? null,
    requiredBossName: boss?.bossName ?? null,
    reason: 'none',
    message: '加工OK',
  };
}

export function isProcessingUnlocked(state: GameState, itemId: number): boolean {
  return !getProcessingLockStatus(state, itemId).locked;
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


export function getMaxFeasibleProcessCount(
  state: GameState,
  stock: number,
  requiredInput = 1
): number {
  if (requiredInput <= 0 || requiredInput >= 999) return 0;
  const maxByStock = Math.floor(stock / requiredInput);
  if (maxByStock <= 0) return 0;
  const requested = getBatchAttemptCount(maxByStock, state.processBatchSize ?? 1);
  const hpPerInput = Math.max(1, Math.round(4 * getProcessHpMultiplier(state)));
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * hpPerInput));
  const maxByTime = Math.floor(Math.max(0, DAY_END_MINUTES - state.timeMinutes) / (requiredInput * 2));
  return Math.max(0, Math.min(requested, maxByStock, maxByHp, maxByTime));
}


export function performProcessing(
  state: GameState,
  itemId: number,
  rng: () => number = Math.random
): { nextState: GameState; succeeded: boolean } {
  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return { nextState: state, succeeded: false };
  const outDef = SPEC_ITEM_MAP[def.processingOutputId];
  if (!outDef) return { nextState: state, succeeded: false };
  const alreadyKnown = isProcessedOutputRevealed(state, outDef.id);
  const displayOutName = alreadyKnown ? outDef.name : '？？？';

  const lock = getProcessingLockStatus(state, itemId);
  if (lock.locked) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `「${displayOutName}」（${lock.rankLabel}）は加工できません`,
        processMessageLine2: lock.message,
      },
    };
  }

  const { requiredInput, successRate, impossible } = getProcessSpec(def, state.tech, state);
  if (impossible) {
    return {
      succeeded: false,
      nextState: {
        ...state,
        processMessageLine1: `現在の技術力(${state.tech})では加工できません…`,
        processMessageLine2: `もっと技術力を上げると「${displayOutName}」に挑戦できます！`,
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
  const hpPerInput = Math.max(1, Math.round(4 * getProcessHpMultiplier(state)));
  const maxByHp = Math.floor(Math.max(0, state.hp - 1) / (requiredInput * hpPerInput));
  const maxByTime = Math.floor(Math.max(0, DAY_END_MINUTES - state.timeMinutes) / (requiredInput * 2));
  const attempts = Math.min(requestedAttempts, maxByStock, maxByHp, maxByTime);
  if (attempts <= 0) {
    if (maxByHp <= 0) {
      return {
        succeeded: false,
        nextState: {
          ...state,
          processMessageLine1: `加工するだけのHPが足りません…`,
          processMessageLine2: `必要HP:${requiredInput * hpPerInput + 1}以上（現在 ${state.hp}/${state.maxHp}）`,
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
  const hpCost = consumedInput * hpPerInput;
  const timeCost = consumedInput * 2;
  let successCount = 0;
  for (let i = 0; i < attempts; i++) {
    if (rng() * 100 < successRate) successCount += 1;
  }

  // Tech no longer inflates from crafting — only level-up & special boss/goal rewards raise tech!
  const nextTime = state.timeMinutes + timeCost;
  const nextHp = Math.max(1, state.hp - hpCost);

  const nextInventory = {
    ...state.inventory,
    [itemId]: Math.max(0, stock - consumedInput),
  };
  if (successCount > 0) {
    nextInventory[outDef.id] = (nextInventory[outDef.id] ?? 0) + successCount;
  }

  if (successCount > 0) {
    const outExpiry = getItemExpiryInfo(outDef.id);
    const outExpiryNote = outExpiry.kind !== 'none' ? `・${outExpiry.label}${outExpiry.maxDays}日` : '';
    const nextSynthesizedItemIds = alreadyKnown
      ? (state.synthesizedItemIds ?? [])
      : [...(state.synthesizedItemIds ?? []), outDef.id];
    const firstPrefix = alreadyKnown ? '' : '★初加工！';
    const firstSuffix = alreadyKnown ? '' : '（全情報が解放されました！）';
    return {
      succeeded: true,
      nextState: {
        ...state,
        hp: nextHp,
        timeMinutes: nextTime,
        discoveredItemIds: addDiscoveredItem(state.discoveredItemIds, outDef.id),
        synthesizedItemIds: nextSynthesizedItemIds,
        inventory: nextInventory,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
        totalSynthesized: state.totalSynthesized + successCount,
        todaySynthesized: (state.todaySynthesized ?? 0) + successCount,
        processMessageLine1: `${firstPrefix}「${outDef.name}」が${successCount}/${attempts}個完成！（消費${consumedInput}個 / +${timeCost}分 / HP-${hpCost}${outExpiryNote}）${firstSuffix}`,
        processMessageLine2: clampedNote
          ? `${clampedNote} 加工するとレベルが上がりやすく技術力も伸びます！`
          : `成功率${successRate}%・失敗${attempts - successCount}回（今晩EXP+${successCount * (state.monthlyPolicy === 'alchemy' ? 5 : 3)}）`,
      },
    };
  }

  return {
    succeeded: false,
    nextState: {
      ...state,
      hp: nextHp,
      timeMinutes: nextTime,
      inventory: nextInventory,
      inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInventory),
      processMessageLine1: `加工失敗…「${def.name}」${consumedInput}個を失った（+${timeCost}分 / HP-${hpCost}）`,
      processMessageLine2: `成功率${successRate}%でした（レベルアップで技術力を上げよう！）`,
    },
  };
}


export function expandAutoProcessSlots(state: GameState): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const cur = state.autoProcessSlots ?? 1;
  if (cur >= MAX_AUTO_PROCESS_SLOTS) {
    return { ...state, townMessage: `自動加工枠はすでに最大（${MAX_AUTO_PROCESS_SLOTS}枠）です！` };
  }
  const cost = getExpandAutoProcessSlotsCost(cur);
  if (state.gold < cost) {
    return { ...state, townMessage: `自動加工枠の拡張には ${cost.toLocaleString()} G 必要です。` };
  }
  return {
    ...state,
    gold: state.gold - cost,
    autoProcessSlots: cur + 1,
    townMessage: `大工に自動加工設備を増築してもらいました！（自動加工：${cur + 1}/${MAX_AUTO_PROCESS_SLOTS}枠）`,
  };
}

export const AUTO_PROCESS_SLOT_CAP_BASE = 10;
export const AUTO_PROCESS_SLOT_CAP_STEP = 10;
export const AUTO_PROCESS_SLOT_CAP_MAX = 100;
const AUTO_PROCESS_SLOT_CAP_COSTS = [1500, 2500, 4000, 6000, 8500, 11500, 15000, 19000, 24000] as const;

export function getAutoProcessSlotCap(
  state: Pick<GameState, 'autoProcessSlotCaps'>,
  slotIndex: number
): number {
  const raw = state.autoProcessSlotCaps?.[slotIndex];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(AUTO_PROCESS_SLOT_CAP_BASE, Math.min(AUTO_PROCESS_SLOT_CAP_MAX, Math.floor(raw)));
  }
  return AUTO_PROCESS_SLOT_CAP_BASE;
}

export function getExpandAutoProcessSlotCapCost(currentCap: number): number {
  const steps = Math.max(0, Math.floor((currentCap - AUTO_PROCESS_SLOT_CAP_BASE) / AUTO_PROCESS_SLOT_CAP_STEP));
  return AUTO_PROCESS_SLOT_CAP_COSTS[Math.min(AUTO_PROCESS_SLOT_CAP_COSTS.length - 1, steps)];
}

export function expandAutoProcessSlotCap(state: GameState, slotIndex: number): GameState {
  if (!isCarpenterOrAnimalOpen(state.timeMinutes)) {
    return { ...state, townMessage: '大工は19:00で閉店しました（明日08:00から利用できます）。' };
  }
  const unlockedSlots = state.autoProcessSlots ?? 1;
  if (slotIndex < 0 || slotIndex >= unlockedSlots) {
    return { ...state, townMessage: 'まだ解放されていない自動加工枠です。先に枠を増設してください。' };
  }
  const currentCap = getAutoProcessSlotCap(state, slotIndex);
  if (currentCap >= AUTO_PROCESS_SLOT_CAP_MAX) {
    return { ...state, townMessage: `自動加工枠${slotIndex + 1}の上限はすでに最大（${AUTO_PROCESS_SLOT_CAP_MAX}個）です！` };
  }
  const cost = getExpandAutoProcessSlotCapCost(currentCap);
  if (state.gold < cost) {
    return { ...state, townMessage: `枠${slotIndex + 1}の上限増築には ${cost.toLocaleString()} G 必要です。` };
  }
  const nextCaps = Array.from({ length: MAX_AUTO_PROCESS_SLOTS }, (_, i) => getAutoProcessSlotCap(state, i));
  const nextCap = Math.min(AUTO_PROCESS_SLOT_CAP_MAX, currentCap + AUTO_PROCESS_SLOT_CAP_STEP);
  nextCaps[slotIndex] = nextCap;
  return {
    ...state,
    gold: state.gold - cost,
    autoProcessSlotCaps: nextCaps,
    townMessage: `大工に「自動加工 枠${slotIndex + 1}」を魔力増築してもらいました！（加工上限：${currentCap}個 → ${nextCap}個）`,
  };
}

export function toggleAutoProcessItem(state: GameState, itemId: number): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return state;
  const maxSlots = state.autoProcessSlots ?? 1;
  const current = [...(state.autoProcessItemIds ?? [])];
  const idx = current.indexOf(itemId);
  if (idx >= 0) {
    current.splice(idx, 1);
    return {
      ...state,
      autoProcessItemIds: current,
      processMessageLine1: `「${def.name}」を自動加工から外しました`,
      processMessageLine2: `登録枠：${current.length} / ${maxSlots}枠`,
    };
  }
  if (current.length >= maxSlots) {
    return {
      ...state,
      processMessageLine1: `自動加工枠がいっぱいです（最大 ${maxSlots}枠）`,
      processMessageLine2: '大工で自動加工枠を増築するか、登録済みを解除してください。',
    };
  }
  current.push(itemId);
  return {
    ...state,
    autoProcessItemIds: current,
    processMessageLine1: `「${def.name}」を自動加工に登録しました！`,
    processMessageLine2: `登録 ${current.length} / ${maxSlots}枠`,
  };
}

export function setAutoProcessSlot(
  state: GameState,
  slotIndex: number,
  itemId: number | null
): GameState {
  const maxSlots = state.autoProcessSlots ?? 1;
  if (slotIndex < 0 || slotIndex >= maxSlots) return state;

  const current = [...(state.autoProcessItemIds ?? [])].slice(0, maxSlots);

  if (itemId === null) {
    const existingId = current[slotIndex];
    if (existingId === undefined) return state;
    const removedName = SPEC_ITEM_MAP[existingId]?.name ?? '商品';
    current.splice(slotIndex, 1);
    return {
      ...state,
      autoProcessItemIds: current,
      processMessageLine1: `枠${slotIndex + 1}から「${removedName}」を外しました`,
      processMessageLine2: `登録 ${current.length} / ${maxSlots}枠`,
    };
  }

  const def = SPEC_ITEM_MAP[itemId];
  if (!def || def.processingOutputId === null) return state;
  const outName = SPEC_ITEM_MAP[def.processingOutputId]?.name ?? '加工品';

  const next = [...current];
  const existingIdx = next.indexOf(itemId);
  if (existingIdx === slotIndex) {
    return {
      ...state,
      processMessageLine1: `枠${slotIndex + 1}はすでに「${def.name} → ${outName}」が登録済みです`,
      processMessageLine2: `登録 ${next.length} / ${maxSlots}枠`,
    };
  }

  if (existingIdx >= 0) {
    next.splice(existingIdx, 1);
  }

  let targetSlot = slotIndex;
  if (slotIndex < next.length) {
    next[slotIndex] = itemId;
  } else {
    next.push(itemId);
    targetSlot = next.length - 1;
  }

  const trimmed = next.slice(0, maxSlots);
  return {
    ...state,
    autoProcessItemIds: trimmed,
    processMessageLine1: `枠${targetSlot + 1}に「${def.name} → ${outName}」を登録しました`,
    processMessageLine2: `登録 ${trimmed.length} / ${maxSlots}枠`,
  };
}

export const AUTO_PROCESS_COUNT_MIN = 10;
export const AUTO_PROCESS_COUNT_MAX = 999;
export const AUTO_PROCESS_COUNT_VALUES: AutoProcessCount[] = [10, 20, 30, 50, 100, 'max'];

export type AutoProcessSlotGradeId = 'wood' | 'copper' | 'silver' | 'gold' | 'prism';

export interface AutoProcessSlotGrade {
  id: AutoProcessSlotGradeId;
  label: string;
  level: 1 | 2 | 3 | 4 | 5;
  bonusChancePct: number;
  bonusMaxQty: 0 | 1 | 2;
}

export function getAutoProcessSlotGrade(cap: number): AutoProcessSlotGrade {
  if (cap >= 80) {
    return { id: 'prism', label: '虹', level: 5, bonusChancePct: 35, bonusMaxQty: 2 };
  }
  if (cap >= 50) {
    return { id: 'gold', label: '金', level: 4, bonusChancePct: 25, bonusMaxQty: 2 };
  }
  if (cap >= 30) {
    return { id: 'silver', label: '銀', level: 3, bonusChancePct: 18, bonusMaxQty: 1 };
  }
  if (cap >= 20) {
    return { id: 'copper', label: '銅', level: 2, bonusChancePct: 10, bonusMaxQty: 1 };
  }
  return { id: 'wood', label: '木', level: 1, bonusChancePct: 0, bonusMaxQty: 0 };
}

export function normalizeAutoProcessCount(raw: unknown): AutoProcessCount | null {
  if (raw === 'max') return 'max';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.floor(raw);
    if (n >= 1) {
      return Math.min(AUTO_PROCESS_COUNT_MAX, Math.max(AUTO_PROCESS_COUNT_MIN, n));
    }
  }
  return null;
}

export function getAutoProcessCount(state: GameState, itemId: number): AutoProcessCount {
  return normalizeAutoProcessCount(state.autoProcessItemCounts?.[itemId]) ?? 'max';
}

export function getEffectiveAutoProcessTarget(
  state: Pick<GameState, 'autoProcessItemCounts' | 'autoProcessSlotCaps' | 'maxInventory'> & {
    inventory?: Record<number, number>;
  },
  slotIndex: number,
  itemId: number
): number {
  const slotCap = Math.min(getAutoProcessSlotCap(state, slotIndex), Math.max(0, state.maxInventory));
  if (slotCap <= 0) return 0;
  const raw = normalizeAutoProcessCount(state.autoProcessItemCounts?.[itemId]);
  if (raw === null || raw === 'max') return slotCap;
  return Math.min(slotCap, Math.max(AUTO_PROCESS_COUNT_MIN, raw));
}

/**
 * Auto-processing buys its raw ingredients in a completely separate virtual pool
 * (money deducted only; ingredients never enter shelves or warehouse), so it never
 * adds to or overlaps with regular shelf auto-restock targets.
 */
export function getAutoProcessRestockTarget(_state: GameState, _itemId: number): number {
  return 0;
}

export function setAutoProcessItemCount(
  state: GameState,
  itemId: number,
  count: AutoProcessCount
): GameState {
  const def = SPEC_ITEM_MAP[itemId];
  const safeCount = normalizeAutoProcessCount(count) ?? 'max';
  const label = safeCount === 'max' ? '上限' : `${safeCount}個`;
  return {
    ...state,
    autoProcessItemCounts: {
      ...(state.autoProcessItemCounts ?? {}),
      [itemId]: safeCount,
    },
    processMessageLine1: `「${def?.name ?? '商品'}」の自動加工数を ${label} に設定！`,
    processMessageLine2: '枠ごとの上限と倉庫空き容量の範囲で自動加工されます。',
  };
}

export function setAllAutoProcessCounts(
  state: GameState,
  count: AutoProcessCount
): GameState {
  const maxSlots = state.autoProcessSlots ?? 1;
  const activeIds = (state.autoProcessItemIds ?? []).slice(0, maxSlots);
  const safeCount = normalizeAutoProcessCount(count) ?? 10;
  const label = safeCount === 'max' ? '最大(枠上限)' : `${safeCount}回`;
  const nextCounts = { ...(state.autoProcessItemCounts ?? {}) };
  for (const id of activeIds) {
    nextCounts[id] = safeCount;
  }
  return {
    ...state,
    autoProcessItemCounts: nextCounts,
    processMessageLine1: `登録中の全${activeIds.length}商品の自動加工数を ${label}/晩 に一括設定！`,
    processMessageLine2: '魔法で自動加工（体力消費なし）。上限は枠ごとに大工で増築できます。',
  };
}


export function getEstimatedItemUnitCost(
  state: Pick<GameState, 'tech' | 'goalStage' | 'monthlyPolicy' | 'defeatedBossAreaIds'>,
  itemId: number
): { unitCost: number; source: 'market' | 'material' | 'drop' } {
  const catalogEntry =
    SPEC_MARKET_ITEMS.find((m) => m.itemId === itemId) ??
    getGoalMarketItems(99).find((m) => m.itemId === itemId) ??
    getBossUnlockedMarketItems(Object.keys(AREA_BOSS_MAP)).find((m) => m.itemId === itemId) ??
    (itemId === NEWSPAPER_ITEM_ID ? NEWSPAPER_MARKET_ENTRY : undefined);
  if (catalogEntry) {
    return {
      unitCost: getEffectiveMarketBuyPrice(catalogEntry.itemId, catalogEntry.buyPrice),
      source: 'market',
    };
  }
  // Trace up to 3 processing steps backwards to find raw material cost
  let curId = itemId;
  let multiplier = 1;
  const visited = new Set<number>([curId]);
  for (let depth = 0; depth < 3; depth++) {
    const parent = SPEC_ITEMS.find((it) => it.processingOutputId === curId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    const spec = getProcessSpec(parent, state.tech, state);
    const req = Math.max(1, spec.impossible ? 1 : spec.requiredInput);
    multiplier *= req;
    const parentMarket =
      SPEC_MARKET_ITEMS.find((m) => m.itemId === parent.id) ??
      getGoalMarketItems(99).find((m) => m.itemId === parent.id) ??
      getBossUnlockedMarketItems(Object.keys(AREA_BOSS_MAP)).find((m) => m.itemId === parent.id);
    if (parentMarket) {
      return {
        unitCost: getEffectiveMarketBuyPrice(parentMarket.itemId, parentMarket.buyPrice) * multiplier,
        source: 'material',
      };
    }
    curId = parent.id;
  }
  return { unitCost: 0, source: 'drop' };
}
