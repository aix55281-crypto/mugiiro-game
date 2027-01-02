import {
  ExpeditionMission,
  ExpeditionReturnReport,
  ExplorerId,
  GameState,
} from '../gameData';
import {
  AREA_BOSS_MAP,
  AREA_MONSTERS,
  AreaDangerAssessment,
  AreaDangerTier,
  assessAreaDanger,
  getAdventurerExpItemDef,
  getAreaAllDropKeys,
  getWeaponDef,
  isWeaponItem,
  TRAINING_COURSES,
  TrainingCourseId,
  WeaponDef,
} from '../adventureCatalog';
import {
  reconcileInventoryBatches,
} from '../expiration';
import {
  getExpeditionSpeedBonusDays,
  getMarketDailyStockCap,
} from '../monthlyGoals';
import {
  SPEC_EXPLORATION_TABLES,
  SPEC_ITEM_MAP,
} from '../specCatalog';
import {
  getFreeInventory,
  addDiscoveredItem,
} from './core';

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

export interface ExplorationOutcome {
  nextState: GameState;
  succeeded: boolean;
  foundItemId: number | null;
  foundItemName: string | null;
  newlyDiscovered: boolean;
  qty: number;
  lvUp: number;
  injured: 'none' | 'light' | 'heavy';
  monsterName?: string | null;
  battleWon?: boolean;
  bonusItemId?: number | null;
  bonusItemName?: string | null;
  bonusQty?: number;
  expGained?: number;
  medicalCost?: number;
  injuryDays?: number;
}

export function getAreaDangerAssessment(
  state: GameState,
  explorer: ExplorerId,
  areaId: string
): AreaDangerAssessment {
  const stats = getExplorerCombatStats(state, explorer);
  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  return assessAreaDanger(
    explorer,
    area.id,
    area.name,
    stats.lv,
    stats.totalPower,
    stats.weapon !== null
  );
}

export interface ExplorerCombatStats {
  lv: number;
  exp: number;
  weapon: WeaponDef | null;
  baseAtk: number;
  weaponAtk: number;
  trainingAtk: number;
  totalPower: number;
  winBonus: number;
}

export function getExplorerCombatStats(state: GameState, explorer: ExplorerId): ExplorerCombatStats {
  const isFiru = explorer === 'firu';
  const lv = isFiru ? state.firuLv : state.sioLv;
  const exp = isFiru ? (state.firuExp ?? 0) : (state.sioExp ?? 0);
  const weapon = getWeaponDef(isFiru ? state.firuWeaponId : state.sioWeaponId);
  const trainingAtk = isFiru ? (state.firuTrainingAtk ?? 0) : (state.sioTrainingAtk ?? 0);
  const baseAtk = lv * 3 + 8;
  const weaponAtk = weapon?.atk ?? 0;
  const winBonus = weapon?.winBonus ?? 0;
  return {
    lv,
    exp,
    weapon,
    baseAtk,
    weaponAtk,
    trainingAtk,
    totalPower: baseAtk + weaponAtk + trainingAtk,
    winBonus,
  };
}

function applyExplorerExp(
  state: GameState,
  explorer: ExplorerId,
  expGain: number,
  atkGain = 0
): { nextState: GameState; lvUp: number } {
  const isFiru = explorer === 'firu';
  let lv = isFiru ? state.firuLv : state.sioLv;
  let exp = (isFiru ? (state.firuExp ?? 0) : (state.sioExp ?? 0)) + expGain;
  const trainingAtk = (isFiru ? (state.firuTrainingAtk ?? 0) : (state.sioTrainingAtk ?? 0)) + atkGain;
  let lvUp = 0;
  while (exp >= 100 && lv < 100) {
    exp -= 100;
    lv += 1;
    lvUp += 1;
  }
  return {
    lvUp,
    nextState: isFiru
      ? { ...state, firuLv: lv, firuExp: exp, firuTrainingAtk: trainingAtk }
      : { ...state, sioLv: lv, sioExp: exp, sioTrainingAtk: trainingAtk },
  };
}

export function equipExplorerWeapon(
  state: GameState,
  explorer: ExplorerId,
  weaponId: number | null
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const curWeaponId = explorer === 'firu' ? (state.firuWeaponId ?? null) : (state.sioWeaponId ?? null);
  if (curWeaponId === weaponId) return state;
  const inv = { ...state.inventory };

  if (weaponId === null) {
    if (curWeaponId) {
      inv[curWeaponId] = (inv[curWeaponId] ?? 0) + 1;
    }
    return {
      ...state,
      inventory: inv,
      ...(explorer === 'firu' ? { firuWeaponId: null } : { sioWeaponId: null }),
      townMessage: `${explorerName}の装備を外し、倉庫に戻しました。`,
    };
  }

  const wDef = getWeaponDef(weaponId);
  if (!wDef) return state;
  const stock = inv[weaponId] ?? 0;
  if (stock <= 0) {
    return { ...state, townMessage: `「${wDef.name}」の在庫がありません。` };
  }
  inv[weaponId] = Math.max(0, stock - 1);
  if (curWeaponId) {
    inv[curWeaponId] = (inv[curWeaponId] ?? 0) + 1;
  }
  return {
    ...state,
    inventory: inv,
    ...(explorer === 'firu' ? { firuWeaponId: weaponId } : { sioWeaponId: weaponId }),
    townMessage: `${explorerName}に「${wDef.name}」（ATK+${wDef.atk} / 勝率+${wDef.winBonus}%）を装備しました！`,
  };
}

export function useAdventurerExpItem(
  state: GameState,
  explorer: ExplorerId,
  itemId: number
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const expDef = getAdventurerExpItemDef(itemId);
  if (!expDef) return state;
  const stock = state.inventory[itemId] ?? 0;
  if (stock <= 0) {
    return { ...state, townMessage: `「${expDef.name}」の在庫がありません。` };
  }
  const applied = applyExplorerExp(
    {
      ...state,
      inventory: {
        ...state.inventory,
        [itemId]: Math.max(0, stock - 1),
      },
    },
    explorer,
    expDef.advExpGain,
    expDef.advAtkGain
  );
  return {
    ...applied.nextState,
    townMessage: `${explorerName}に「${expDef.name}」を使用！EXP+${expDef.advExpGain} / ATK+${expDef.advAtkGain}${
      applied.lvUp > 0 ? ` ★Lv+${applied.lvUp}！` : ''
    }`,
  };
}


export function isAreaBossUnlocked(state: GameState, areaId: string): boolean {
  const keys = getAreaAllDropKeys(areaId);
  if (keys.length === 0) return false;
  const discovered = new Set(state.discoveredDropKeys ?? []);
  return keys.every((k) => discovered.has(k));
}

export function getAreaDiscoveryCounts(state: GameState, areaId: string): { found: number; total: number } {
  const keys = getAreaAllDropKeys(areaId);
  const discovered = new Set(state.discoveredDropKeys ?? []);
  const found = keys.filter((k) => discovered.has(k)).length;
  return { found, total: keys.length };
}

export function dispatchTraining(
  state: GameState,
  explorer: ExplorerId,
  courseId: TrainingCourseId
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  if (injuryDays > 0) {
    return { ...state, townMessage: `${explorerName}は休養中です（あと${injuryDays}日で復帰）。` };
  }
  const activeMission = explorer === 'firu' ? state.firuMission : state.sioMission;
  if (activeMission) {
    return { ...state, townMessage: `${explorerName}はすでに別任務中です（あと${activeMission.daysRemaining}日）。` };
  }
  const course = TRAINING_COURSES.find((c) => c.id === courseId) ?? TRAINING_COURSES[0];
  if (state.gold < course.cost) {
    return { ...state, townMessage: `${course.name}には ${course.cost.toLocaleString()} G 必要です。` };
  }
  const mission: ExpeditionMission = {
    explorer,
    areaId: 'training',
    areaName: course.name,
    targetDropKey: null,
    daysRemaining: course.days,
    totalDays: course.days,
    mode: 'train',
    trainingCourseId: course.id,
  };
  return {
    ...state,
    gold: state.gold - course.cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + course.cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + course.cost,
    firuMission: explorer === 'firu' ? mission : state.firuMission,
    sioMission: explorer === 'sio' ? mission : state.sioMission,
    townMessage: `${explorerName}が訓練「${course.name}」を開始！（-${course.cost.toLocaleString()}G / ${course.days}日）`,
  };
}

export function dispatchBossChallenge(
  state: GameState,
  explorer: ExplorerId,
  areaId: string
): GameState {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const boss = AREA_BOSS_MAP[areaId];
  if (!boss) return state;
  if (!isAreaBossUnlocked(state, areaId)) {
    return { ...state, townMessage: `「${boss.areaName}」の探索アイテムをすべて見つけるとボスが登場します！` };
  }
  const injuryDays = explorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  if (injuryDays > 0) {
    return { ...state, townMessage: `${explorerName}は休養中です（あと${injuryDays}日で復帰）。` };
  }
  const activeMission = explorer === 'firu' ? state.firuMission : state.sioMission;
  if (activeMission) {
    return { ...state, townMessage: `${explorerName}はすでに別任務中です（あと${activeMission.daysRemaining}日）。` };
  }
  if (state.gold < boss.cost) {
    return { ...state, townMessage: `ボス討伐依頼には ${boss.cost.toLocaleString()} G 必要です。` };
  }
  const mission: ExpeditionMission = {
    explorer,
    areaId,
    areaName: boss.areaName,
    targetDropKey: null,
    daysRemaining: 1,
    totalDays: 1,
    mode: 'boss',
  };
  return {
    ...state,
    gold: state.gold - boss.cost,
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + boss.cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + boss.cost,
    firuMission: explorer === 'firu' ? mission : state.firuMission,
    sioMission: explorer === 'sio' ? mission : state.sioMission,
    townMessage: `${explorerName}が「${boss.areaName}」のボス「${boss.bossName}」へ出撃！`,
  };
}

export function resolveTrainingReturn(
  state: GameState,
  explorer: ExplorerId,
  courseId: TrainingCourseId,
  _rng: () => number
): { nextState: GameState; report: ExpeditionReturnReport } {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const course = TRAINING_COURSES.find((c) => c.id === courseId) ?? TRAINING_COURSES[0];
  const applied = applyExplorerExp(state, explorer, course.expGain, course.atkGain);
  const msg = `${explorerName}が「${course.name}」を完了！EXP+${course.expGain}・ATK+${course.atkGain}${
    applied.lvUp > 0 ? ` ★Lv+${applied.lvUp}！` : ''
  }`;
  return {
    nextState: { ...applied.nextState, townMessage: msg },
    report: {
      id: `trn_${explorer}_${state.year}_${state.month}_${state.day}_${course.id}`,
      explorer,
      areaId: 'training',
      areaName: course.name,
      targetDropKey: null,
      succeeded: true,
      foundItemId: null,
      foundItemName: null,
      qty: 0,
      newlyDiscovered: false,
      lvUp: applied.lvUp,
      injured: 'none',
      summaryMessage: msg,
      mode: 'train',
      expGained: course.expGain,
      trainingAtkGain: course.atkGain,
    },
  };
}

export function resolveBossChallengeReturn(
  state: GameState,
  explorer: ExplorerId,
  areaId: string,
  rng: () => number
): { nextState: GameState; report: ExpeditionReturnReport } {
  const explorerName = explorer === 'firu' ? 'フィル' : 'シオ';
  const boss = AREA_BOSS_MAP[areaId];
  const stats = getExplorerCombatStats(state, explorer);
  const ratio = stats.totalPower / Math.max(1, boss.power);
  const winChance = Math.max(10, Math.min(96, Math.round(ratio * 65 + stats.winBonus)));
  const won = rng() * 100 < winChance;

  if (won) {
    const defeatedSet = new Set(state.defeatedBossAreaIds ?? []);
    const firstTime = !defeatedSet.has(areaId);
    defeatedSet.add(areaId);
    const inv = { ...state.inventory };
    let disc = [...(state.discoveredItemIds ?? [])];
    const mStocks = { ...state.marketStocks };
    let bonusId: number | null = null;
    let bonusName: string | null = null;
    let bonusQty = 0;

    for (const r of boss.rewardItems) {
      inv[r.itemId] = (inv[r.itemId] ?? 0) + r.qty;
      disc = addDiscoveredItem(disc, r.itemId);
      if (bonusId === null) {
        bonusId = r.itemId;
        bonusName = SPEC_ITEM_MAP[r.itemId]?.name ?? null;
        bonusQty = r.qty;
      }
    }
    const unlockedMarketNames: string[] = [];
    if (firstTime) {
      const cap = getMarketDailyStockCap(state.goalStage ?? 0);
      for (const m of boss.unlockMarketItems) {
        mStocks[m.itemId] = cap;
        unlockedMarketNames.push(m.name);
      }
    }
    const expGain = firstTime ? 150 : 75;
    const applied = applyExplorerExp(
      {
        ...state,
        gold: state.gold + (firstTime ? boss.rewardGold : Math.round(boss.rewardGold * 0.45)),
        fame: state.fame + (firstTime ? boss.rewardFame : 2),
        tech: state.tech + (firstTime ? boss.rewardTech : 0),
        defeatedBossAreaIds: Array.from(defeatedSet),
        inventory: inv,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, inv),
        discoveredItemIds: disc,
        marketStocks: mStocks,
      },
      explorer,
      expGain,
      firstTime ? 5 : 2
    );
    const msg = firstTime
      ? `${explorerName}がボス「${boss.bossName}」を討伐！${boss.unlockPerkLabel}＆新商品が市場に流通！`
      : `${explorerName}が「${boss.bossName}」に再勝利！報酬を獲得！`;
    return {
      nextState: { ...applied.nextState, townMessage: msg },
      report: {
        id: `boss_${explorer}_${state.year}_${state.month}_${state.day}_${areaId}`,
        explorer,
        areaId,
        areaName: boss.areaName,
        targetDropKey: null,
        succeeded: true,
        foundItemId: bonusId,
        foundItemName: bonusName,
        qty: bonusQty,
        newlyDiscovered: firstTime,
        lvUp: applied.lvUp,
        injured: 'none',
        summaryMessage: msg,
        mode: 'boss',
        monsterName: boss.bossName,
        battleWon: true,
        bonusItemId: bonusId,
        bonusItemName: bonusName,
        bonusQty,
        expGained: expGain,
        bossDefeatedFirstTime: firstTime,
        unlockedRank: firstTime ? boss.unlockRank : null,
        unlockedMarketNames,
      },
    };
  }

  const areas = SPEC_EXPLORATION_TABLES[explorer];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const bossTreatBase = area.treatCost + area.areaNumber * 180;
  const medicalCost = Math.min(state.gold, bossTreatBase);
  const injuryDays = stats.totalPower < boss.power * 0.7 ? 3 : 2;
  const msg = `${explorerName}はボス「${boss.bossName}」に敗北…治療費 ${medicalCost.toLocaleString()}G＆${injuryDays}日間休養が必要（武器強化や訓練で勝率UP！）`;
  return {
    nextState: {
      ...state,
      gold: state.gold - medicalCost,
      todayPurchaseCost: (state.todayPurchaseCost ?? 0) + medicalCost,
      monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + medicalCost,
      ...(explorer === 'firu' ? { firuInjuryDays: injuryDays } : { sioInjuryDays: injuryDays }),
      townMessage: msg,
    },
    report: {
      id: `boss_${explorer}_${state.year}_${state.month}_${state.day}_${areaId}`,
      explorer,
      areaId,
      areaName: boss.areaName,
      targetDropKey: null,
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      qty: 0,
      newlyDiscovered: false,
      lvUp: 0,
      injured: 'heavy',
      summaryMessage: msg,
      mode: 'boss',
      monsterName: boss.bossName,
      battleWon: false,
      medicalCost,
      injuryDays,
    },
  };
}

/**
 * Spec 7.1 - 7.3: Exploration success rate, random discovery -> targeted search, quantity & level-up
 */
export function getExpeditionDays(
  explorerLv: number,
  areaNumber: number,
  goalStage = 0
): number {
  // Base 4..9 days by area depth; every 20 explorer levels + goalStage bonus speeds up return
  const baseDays = 3 + areaNumber;
  const speedBonus = Math.floor(Math.max(0, explorerLv) / 20) + getExpeditionSpeedBonusDays(goalStage);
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
  const days = getExpeditionDays(level, area.areaNumber, state.goalStage ?? 0);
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
    todayPurchaseCost: (state.todayPurchaseCost ?? 0) + cost,
    monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + cost,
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
    const combinedQty = baseRawQty + areaQtyBonus;
    const rawQty =
      state.monthlyPolicy === 'saving' ? Math.ceil(combinedQty * 1.15) : combinedQty;
    const free = getFreeInventory(state);
    const qty = Math.min(999, Math.max(1, Math.min(rawQty, free > 0 ? free : 1)));

    const newlyDiscovered = !discovered.includes(chosen.dropKey);
    const nextDiscovered = newlyDiscovered ? [...discovered, chosen.dropKey] : discovered;

    // Monster battle during exploration! Winning grants extra loot (weapon / material / rare EXP item) & EXP!
    const monsterPool = AREA_MONSTERS[area.id] ?? [];
    const monster =
      monsterPool.length > 0 ? monsterPool[Math.floor(rng() * monsterPool.length)] : null;
    const combatStats = getExplorerCombatStats(state, explorer);
    const danger = assessAreaDanger(
      explorer,
      area.id,
      area.name,
      combatStats.lv,
      combatStats.totalPower,
      combatStats.weapon !== null
    );
    let battleWon = false;
    let monsterName: string | null = null;
    let bonusItemId: number | null = null;
    let bonusItemName: string | null = null;
    let bonusQty = 0;
    let expGained = 18 + area.areaNumber * 5;
    let injured: 'none' | 'light' | 'heavy' = 'none';
    let medicalCost = 0;
    let injuryDays = 0;
    let finalQty = qty;
    let nextInv: Record<number, number> = { ...state.inventory };
    let nextDiscItems = addDiscoveredItem(state.discoveredItemIds, chosen.itemId);

    if (monster) {
      monsterName = monster.name;
      const mRatio = combatStats.totalPower / Math.max(1, monster.power);
      const winRate = Math.max(18, Math.min(96, Math.round(mRatio * 70 + combatStats.winBonus)));
      battleWon = rng() * 100 < winRate;
      if (battleWon) {
        expGained += monster.expGain;
        if (monster.bonusDrops.length > 0 && rng() < 0.78) {
          const pickedDrop = monster.bonusDrops[Math.floor(rng() * monster.bonusDrops.length)];
          const dDef = SPEC_ITEM_MAP[pickedDrop];
          if (dDef) {
            bonusItemId = dDef.id;
            bonusItemName = dDef.name;
            bonusQty = isWeaponItem(dDef.id) || getAdventurerExpItemDef(dDef.id) ? 1 : 2 + Math.floor(rng() * 3);
            nextInv[dDef.id] = (nextInv[dDef.id] ?? 0) + bonusQty;
            nextDiscItems = addDiscoveredItem(nextDiscItems, dDef.id);
          }
        }
      } else if (rng() * 100 < danger.estimatedInjuryRateOnLoss) {
        const heavyChance = getHeavyInjuryChance(area.areaNumber, danger.tier);
        const isHeavy = rng() < heavyChance;
        if (isHeavy) {
          injured = 'heavy';
          injuryDays = danger.tier === 'dangerous' ? 3 : 2;
          medicalCost = Math.min(state.gold, Math.max(260, area.treatCost + area.areaNumber * 200));
          finalQty = qty > 0 ? Math.max(1, Math.floor(qty * 0.5)) : 0;
        } else {
          injured = 'light';
          injuryDays = danger.tier === 'dangerous' ? 2 : 1;
          medicalCost = Math.min(state.gold, Math.max(120, Math.round(area.treatCost * 0.75) + area.areaNumber * 80));
        }
      }
    }

    if (finalQty > 0) {
      nextInv[chosen.itemId] = (nextInv[chosen.itemId] ?? 0) + finalQty;
    }

    const expApplied = applyExplorerExp(
      {
        ...state,
        gold: state.gold - medicalCost,
        todayPurchaseCost: (state.todayPurchaseCost ?? 0) + medicalCost,
        monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + medicalCost,
        firuInjuryDays: explorer === 'firu' && injuryDays > 0 ? injuryDays : (state.firuInjuryDays ?? 0),
        sioInjuryDays: explorer === 'sio' && injuryDays > 0 ? injuryDays : (state.sioInjuryDays ?? 0),
        areaExploreCounts: nextAreaExploreCounts,
        discoveredDropKeys: nextDiscovered,
        discoveredItemIds: nextDiscItems,
        inventory: nextInv,
        inventoryBatches: reconcileInventoryBatches(state.inventoryBatches, nextInv),
      },
      explorer,
      expGained
    );
    const lvUp = expApplied.lvUp;
    const unlockedCheck = checkAreaUnlocks(expApplied.nextState);
    const unlockMsg =
      unlockedCheck.newlyUnlockedNames.length > 0
        ? ` ★新探索地「${unlockedCheck.newlyUnlockedNames.join('・')}」解放！`
        : '';
    const bossReadyNote =
      newlyDiscovered && isAreaBossUnlocked(unlockedCheck.nextState, area.id)
        ? ` 「${area.name}」の全アイテム発見！ボスが登場！`
        : '';
    const injuryNote =
      injured !== 'none'
        ? ` ${injured === 'heavy' ? '重傷' : '軽傷'}(治療-${medicalCost.toLocaleString()}G/休養${injuryDays}日)`
        : '';

    return {
      succeeded: true,
      foundItemId: finalQty > 0 ? chosen.itemId : null,
      foundItemName: chosen.itemName,
      newlyDiscovered,
      qty: finalQty,
      lvUp,
      injured,
      monsterName,
      battleWon,
      bonusItemId,
      bonusItemName,
      bonusQty,
      expGained,
      medicalCost,
      injuryDays,
      nextState: {
        ...unlockedCheck.nextState,
        townMessage:
          finalQty > 0
            ? `${explorerName}が「${chosen.itemName}」×${finalQty}を持ち帰った！${
                monsterName ? (battleWon ? ` ${monsterName}撃破！` : ` ${monsterName}に敗退…`) : ''
              }${injuryNote}${bonusItemName ? ` 戦利品:${bonusItemName}×${bonusQty}` : ''}${
                newlyDiscovered ? '【新発見！】' : ''
              }${lvUp > 0 ? `（Lv+${lvUp}）` : ''}${unlockMsg}${bossReadyNote}`
            : `${explorerName}は「${chosen.itemName}」を見つけたが、倉庫がいっぱいで持ち帰れなかった…${injuryNote}`,
      },
    };
  }

  // Spec 7.1: 3-tier failure scaled by area danger (uses area-scaled estimatedInjuryRateOnLoss so early areas stay gentle)
  const failStats = getExplorerCombatStats(state, explorer);
  const failDanger = assessAreaDanger(
    explorer,
    area.id,
    area.name,
    failStats.lv,
    failStats.totalPower,
    failStats.weapon !== null
  );
  if (rng() * 100 >= failDanger.estimatedInjuryRateOnLoss) {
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
      medicalCost: 0,
      injuryDays: 0,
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

  const isHeavyFail = rng() < getHeavyInjuryChance(area.areaNumber, failDanger.tier);
  if (!isHeavyFail) {
    const lightCost = Math.min(state.gold, Math.max(120, Math.round(area.treatCost * 0.75) + area.areaNumber * 80));
    const lightDays = failDanger.tier === 'dangerous' ? 2 : 1;
    return {
      succeeded: false,
      foundItemId: null,
      foundItemName: null,
      newlyDiscovered: false,
      qty: 0,
      lvUp: 0,
      injured: 'light',
      medicalCost: lightCost,
      injuryDays: lightDays,
      nextState: {
        ...state,
        areaExploreCounts: nextAreaExploreCounts,
        gold: state.gold - lightCost,
        todayPurchaseCost: (state.todayPurchaseCost ?? 0) + lightCost,
        monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + lightCost,
        firuInjuryDays: explorer === 'firu' ? lightDays : (state.firuInjuryDays ?? 0),
        sioInjuryDays: explorer === 'sio' ? lightDays : (state.sioInjuryDays ?? 0),
        townMessage: `${explorerName}は「${area.name}」で軽傷を負った… 治療費 ${lightCost.toLocaleString()} G＆${lightDays}日間休養。`,
      },
    };
  }

  const heavyCost = Math.min(state.gold, Math.max(260, area.treatCost + area.areaNumber * 200));
  const heavyDays = failDanger.tier === 'dangerous' ? 3 : 2;
  return {
    succeeded: false,
    foundItemId: null,
    foundItemName: null,
    newlyDiscovered: false,
    qty: 0,
    lvUp: 0,
    injured: 'heavy',
    medicalCost: heavyCost,
    injuryDays: heavyDays,
    nextState: {
      ...state,
      areaExploreCounts: nextAreaExploreCounts,
      gold: state.gold - heavyCost,
      todayPurchaseCost: (state.todayPurchaseCost ?? 0) + heavyCost,
      monthlyPurchaseCost: (state.monthlyPurchaseCost ?? 0) + heavyCost,
      firuInjuryDays: explorer === 'firu' ? heavyDays : (state.firuInjuryDays ?? 0),
      sioInjuryDays: explorer === 'sio' ? heavyDays : (state.sioInjuryDays ?? 0),
      townMessage: `${explorerName}が「${area.name}」で重傷！治療費 ${heavyCost.toLocaleString()} G＆${heavyDays}日間休養…`,
    },
  };
}

function getHeavyInjuryChance(areaNumber: number, tier: AreaDangerTier): number {
  if (areaNumber <= 1) return 0; // Starter area never inflicts harsh multi-day heavy injuries
  if (areaNumber === 2) {
    return tier === 'dangerous' ? 0.25 : tier === 'risky' ? 0.12 : tier === 'suitable' ? 0.05 : 0;
  }
  return tier === 'dangerous' ? 0.5 : tier === 'risky' ? 0.28 : tier === 'suitable' ? 0.1 : 0;
}

