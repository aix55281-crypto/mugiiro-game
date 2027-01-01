import React, { useEffect, useState } from 'react';
import { RpgIcon } from './RpgIcon';
import {
  ADV_EXP_ITEM_MAP,
  ADVENTURER_EXP_ITEMS,
  AREA_BOSS_MAP,
  AREA_MONSTERS,
  getBossMarketUnlockMap,
  getItemRank,
  isWeaponItem,
  RANK_LABELS,
  TRAINING_COURSES,
  TrainingCourseId,
  WEAPON_MAP,
} from '../game/adventureCatalog';
import {
  ANIMAL_DEFS,
  AnimalId,
  AnimalProductionMode,
  ASSET_PATHS,
  ExplorerId,
  formatCompactCount,
  GameState,
  MAX_SHELF_SLOTS,
  ProcessBatchSize,
  RuveruTask,
} from '../game/gameData';
import {
  AUTO_PROCESS_SLOT_CAP_MAX,
  AUTO_PROCESS_SLOT_CAP_STEP,
  AUTO_RESTOCK_UNLOCK_SOLD,
  canHoldItemType,
  computeStoreAttributes,
  ENCYCLOPEDIA_BUY_UNLOCK_SOLD,
  getAreaDangerAssessment,
  getAreaDiscoveryCounts,
  getAutoProcessSlotCap,
  getAvailableMarketItems,
  getAreaQuantityBonus,
  getDirectWholesaleUnitPrice,
  getEffectiveItemDef,
  getExpandAutoProcessSlotCapCost,
  getExpandAutoProcessSlotsCost,
  getExpandInventoryCost,
  getExpandItemTypesCost,
  getExpandShelfCost,
  getExpeditionCost,
  getExpeditionDays,
  getExplorerCombatStats,
  getFreeInventory,
  getItemUseEffect,
  getSaveSlotSummaries,
  getTotalAnimals,
  getUsedInventory,
  getUsedItemTypes,
  isAreaBossUnlocked,
  isCarpenterOrAnimalOpen,
  isFruitMarketDay,
  isHerbMarketDay,
  isMarketOrBankOpen,
  canCancelNewspaper,
  getNewspaperDailyCost,
  getNewspaperDailyQty,
  isSpecialtyMarketDay,
  isWeaponMarketDay,
  LOVE_PIECE_ITEM_ID,
  MAX_AUTO_PROCESS_SLOTS,
  SAVE_SLOT_IDS,
  SaveSlotId,
} from '../game/gameEngine';
import {
  formatExpiryStatus,
  getBatchBreakdownText,
  getItemExpiryInfo,
  getLotBreakdown,
  getShortestDaysLeft,
} from '../game/expiration';
import {
  evaluateGoalProgress,
  getGoalMarketFair,
  getGoalMarketUnlockStageMap,
  getMarketDailyStockCap,
  getMarketFairShortLabel,
  SHOP_GOALS,
} from '../game/monthlyGoals';
import {
  playSaleSfxPreview,
  playSfx,
  SALE_SFX_PATTERNS,
  SaleSfxPatternId,
} from '../game/sfx';
import { MarketFairType, SPEC_EXPLORATION_TABLES, SPEC_ITEM_MAP, SPEC_ITEMS } from '../game/specCatalog';
import { ANIMAL_META, AnimalIcon } from './AnimalIcon';

export type BottomViewMode =
  | 'town'
  | 'animals_scene'
  | 'cave_scene'
  | 'daily_report'
  | 'market'
  | 'warehouse'
  | 'outing'
  | 'explore'
  | 'special'
  | 'settings';

export interface ActiveExploration {
  explorer: ExplorerId;
  areaName: string;
  phase: 'searching' | 'found' | 'injured';
  line: string;
  newlyDiscovered: boolean;
}

interface TownPanelProps {
  state: GameState;
  viewMode: BottomViewMode;
  targetShelfSlot: number;
  ambientLabel: string | null;
  activeExploration: ActiveExploration | null;
  initialSettingsTab?: 'settings' | 'info' | 'encyclopedia';
  onToggleProceed: () => void;
  onCancelExploration: (explorer: ExplorerId) => void;
  onChangeView: (view: BottomViewMode) => void;
  onBuyFromMarket: (itemId: number, qty: number) => void;
  onBuyAllFromMarket: (itemIds: number[], qtyPerItem: number | 'max') => void;
  onBuyFromEncyclopedia: (itemId: number, qty: number | 'max') => void;
  onPlaceOnShelf: (slotIndex: number, itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onRemoveEmptyInventorySlot: (itemId: number) => void;
  onInheritLovePiece: (itemId: number) => void;
  onRest: () => void;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onInvest: (amount: number) => void;
  onBuyLottery: () => void;
  onCancelNewspaper: () => void;
  onExpandShelf: () => void;
  onExpandInventory: () => void;
  onExpandItemTypes: () => void;
  onExpandAutoProcessSlots: () => void;
  onExpandAutoProcessSlotCap: (slotIndex: number) => void;
  onCleanDirt: () => void;
  onBuyAnimal: (animalId: AnimalId) => void;
  onToggleAnimalActive: (animalId: AnimalId) => void;
  onChangeAnimalProdMode: (mode: AnimalProductionMode) => void;
  onExplore: (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => void;
  onEquipWeapon: (explorer: ExplorerId, weaponId: number | null) => void;
  onUseAdvExpItem: (explorer: ExplorerId, itemId: number) => void;
  onTrainExplorer: (explorer: ExplorerId, courseId: TrainingCourseId) => void;
  onChallengeBoss: (explorer: ExplorerId, areaId: string) => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onSelectSaleSfxPattern: (patternId: SaleSfxPatternId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onToggleManualNegotiation: () => void;
  onCycleAutoRestock: () => void;
  onSetAutoRestockLimit: (limit: number) => void;
  onSetRuveruTask: (task: RuveruTask) => void;
  onStartTestPlay: () => void;
  onSaveSlot: (slot: SaveSlotId) => void;
  onLoadSlot: (slot: SaveSlotId) => void;
  onDeleteSlot: (slot: SaveSlotId) => void;
  onResetGame: () => void;
}

const SCENE_CONFIG: Record<'town' | 'animals_scene' | 'cave_scene', { img: string; alt: string; label: string }> = {
  town: {
    img: ASSET_PATHS.townMap,
    alt: '港町アステリアの風景',
    label: '港町アステリア',
  },
  animals_scene: {
    img: ASSET_PATHS.sceneAnimals,
    alt: '牧場の動物たち',
    label: '動物たちの様子',
  },
  cave_scene: {
    img: ASSET_PATHS.sceneCave,
    alt: '探索の風景',
    label: '探索中…',
  },
};

type RuveruReportMood = keyof typeof ASSET_PATHS.ruveruExpressions;

function buildRuveruDailyComment(
  state: GameState,
  usedInventory: number
): { mood: RuveruReportMood; headline: string; advice: string; excited: boolean } {
  const report = state.lastDailyReport;
  if (!report) {
    return {
      mood: 'normal',
      headline: '本日の営業お疲れ様でした、ティコ様。',
      advice: '明日も一緒に頑張りましょう！',
      excited: false,
    };
  }

  // Economic & operational advice tailored to current state
  const buildAdvice = (): string => {
    if (!state.debtPaidOff && state.gold + state.bankDeposit >= state.debt) {
      return `所持金と預金で借金(${state.debt.toLocaleString()}G)を完済できます！明朝は銀行へ行きましょう。`;
    }
    if (usedInventory >= state.maxInventory) {
      return '倉庫が満杯です！大工で拡張するか、加工して在庫を減らすと維持費も抑えられますよ。';
    }
    if (state.shelfCount < 10 && state.gold >= 1000) {
      return '資金に余裕がありますね！大工で売り棚を増やすと、さらに売上を伸ばせますよ。';
    }
    if (state.dirt >= 20) {
      return '店内が少し埃っぽくなっています。評判を保つため、そろそろお掃除をしましょう。';
    }
    if (!state.firuMission && (state.firuInjuryDays ?? 0) === 0) {
      return 'フィルが待機中です。市場にないレア商品を狙って探索を依頼しておきましょう！';
    }
    if (!state.sioMission && (state.sioInjuryDays ?? 0) === 0) {
      return 'シオが空いていますよ。探索に出しておけば、翌朝以降に珍しい素材が手に入ります。';
    }
    const totalAnimals = Object.values(state.animals ?? {}).reduce((s, n) => s + (n || 0), 0);
    if (totalAnimals === 0 && state.gold >= 400) {
      return '動物屋で鶏や牛を飼っておくと、毎朝タダで商品が手に入り経営が安定しますよ。';
    }
    if (!state.debtPaidOff && state.gold >= 1500) {
      return `残りの借金は${state.debt.toLocaleString()}Gです。利子を抑えるため少しずつ返済していきましょう。`;
    }
    if (state.feverDays > 0) {
      return `フィーバー中(あと${state.feverDays}日)です！明日は人気商品の在庫を切らさないよう多めに仕入れましょう！`;
    }
    return '売れ筋商品の加工レシピを狙いつつ、明日もコツコツ利益を積み上げていきましょう！';
  };

  const advice = buildAdvice();

  if (report.leveledUpTo) {
    return {
      mood: 'happy',
      headline: `お見事ですティコ様！本日の成果で Lv${report.leveledUpTo} へ成長しましたよ！`,
      advice,
      excited: true,
    };
  }
  if (report.salesGold === 0) {
    return {
      mood: 'angry',
      headline: 'ティコ様、本日は売上がゼロでしたよ！棚が売り切れや空き棚になっていませんか？',
      advice: '明朝はまず市場で仕入れをして、「売切自動入替」で棚を埋めてから開店しましょう！',
      excited: false,
    };
  }
  const finalNet =
    report.finalNetProfit ??
    report.salesGold - report.maintenanceCost - (report.purchaseCost ?? 0);
  if (finalNet < 0) {
    const severe = finalNet <= -300;
    return {
      mood: severe ? 'sigh' : 'sweat',
      headline: `むむっ…仕入れや維持費を含めた純利益は ${finalNet.toLocaleString()}G でした。`,
      advice:
        report.maintenanceCost > report.salesGold
          ? '在庫や動物の維持費が売上を上回っています。よく売れる高単価商品を優先して並べましょう！'
          : (report.purchaseCost ?? 0) > report.salesGold
            ? '今日の仕入れ・依頼費が売上を上回りました。在庫を売り切るか加工して回収しましょう！'
            : advice,
      excited: false,
    };
  }
  if (finalNet >= 1500) {
    return {
      mood: 'surprised',
      headline: `素晴らしい結果です！最終の純利益 +${finalNet.toLocaleString()}G、お店は大繁盛ですね！`,
      advice,
      excited: true,
    };
  }
  if (finalNet >= 400) {
    return {
      mood: 'happy',
      headline: `いい感じですね！仕入れ・維持費を引いた純利益も +${finalNet.toLocaleString()}G の黒字です。`,
      advice,
      excited: true,
    };
  }
  return {
    mood: 'normal',
    headline: `本日もお疲れ様でした。仕入れ・維持費を引いた純利益は +${finalNet.toLocaleString()}G です。`,
    advice,
    excited: false,
  };
}

export const TownPanel: React.FC<TownPanelProps> = ({
  state,
  viewMode,
  targetShelfSlot,
  ambientLabel,
  activeExploration,
  initialSettingsTab = 'settings',
  onCancelExploration,
  onChangeView,
  onBuyFromMarket,
  onBuyAllFromMarket,
  onBuyFromEncyclopedia,
  onPlaceOnShelf,
  onUseItem,
  onDiscardItem,
  onRemoveEmptyInventorySlot,
  onInheritLovePiece,
  onDeposit,
  onWithdraw,
  onRepayDebt,
  onInvest,
  onBuyLottery,
  onCancelNewspaper,
  onExpandShelf,
  onExpandInventory,
  onExpandItemTypes,
  onExpandAutoProcessSlots,
  onExpandAutoProcessSlotCap,
  onCleanDirt,
  onBuyAnimal,
  onToggleAnimalActive,
  onExplore,
  onEquipWeapon,
  onUseAdvExpItem,
  onTrainExplorer,
  onChallengeBoss,
  onToggleSpeed,
  onToggleSound,
  onSelectSaleSfxPattern,
  onToggleBgm,
  onChangeBgmVolume,
  onChangeBatchSize,
  onToggleManualNegotiation,
  onCycleAutoRestock,
  onSetAutoRestockLimit,
  onSetRuveruTask,
  onStartTestPlay,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onResetGame,
}) => {
  const [selectedExplorer, setSelectedExplorer] = useState<ExplorerId>('firu');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('cape');
  const [selectedTargetDropKey, setSelectedTargetDropKey] = useState<string | null>(null);
  const [explorerSubTab, setExplorerSubTab] = useState<'equip' | 'train'>('equip');
  const [outingTab, setOutingTab] = useState<'bank' | 'daiku' | 'animals'>('bank');
  const [marketFilter, setMarketFilter] = useState<'all' | 'normal' | 'fair'>('all');
  const [bulkBuyQty, setBulkBuyQty] = useState<1 | 5 | 10 | 25 | 'max'>(5);
  const [settingsTab, setSettingsTab] = useState<'settings' | 'info' | 'encyclopedia'>(initialSettingsTab);
  const [encCategory, setEncCategory] = useState<string>('全て');
  const [encPage, setEncPage] = useState<number>(0);
  const [warehouseSort, setWarehouseSort] = useState<
    'stock_desc' | 'value_desc' | 'rank_desc' | 'price_desc' | 'price_asc' | 'demand_desc' | 'expiry_asc' | 'id_asc'
  >('stock_desc');
  const [warehouseFilter, setWarehouseFilter] = useState<
    'all' | 'expiring' | '薬品' | '食品' | '生活用品' | '名産品' | '武器' | 'processable' | 'usable'
  >('all');
  const [discardTargetId, setDiscardTargetId] = useState<number | null>(null);
  const [slotRefreshTick, setSlotRefreshTick] = useState(0);
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotId | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [confirmTestPlay, setConfirmTestPlay] = useState(false);
  const [resetConfirmStep, setResetConfirmStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (viewMode === 'settings') {
      setSettingsTab(initialSettingsTab);
      setResetConfirmStep(0);
      setConfirmOverwriteSlot(null);
      setConfirmDeleteSlot(null);
      setConfirmTestPlay(false);
      setSlotRefreshTick((n) => n + 1);
    }
  }, [initialSettingsTab, viewMode]);

  const saveSlots = viewMode === 'settings' && settingsTab === 'settings'
    ? getSaveSlotSummaries()
    : [null, null, null];
  void slotRefreshTick;

  const isSceneView =
    viewMode === 'town' || viewMode === 'animals_scene' || viewMode === 'cave_scene';

  const marketItems = getAvailableMarketItems(state);
  const fairMarketItems = marketItems.filter((m) => m.market !== 'normal');
  const filteredMarketItems = marketItems.filter((m) => {
    if (marketFilter === 'normal') return m.market === 'normal';
    if (marketFilter === 'fair') return m.market !== 'normal';
    return true;
  });
  const usedInventory = getUsedInventory(state);
  const freeInventory = Math.max(0, state.maxInventory - usedInventory);
  const usedItemTypes = getUsedItemTypes(state);
  const maxItemTypes = state.maxItemTypes ?? 6;
  const totalAnimals = getTotalAnimals(state);
  const storeAttrs = computeStoreAttributes(state);

  const explorerAreas = SPEC_EXPLORATION_TABLES[selectedExplorer];
  const unlockedAreas = state.unlockedAreaIds ?? ['cape'];
  const effectiveAreaId = unlockedAreas.includes(selectedAreaId) ? selectedAreaId : 'cape';
  const selectedArea = explorerAreas.find((a) => a.id === effectiveAreaId) ?? explorerAreas[0];
  const explorerLv = selectedExplorer === 'firu' ? state.firuLv : state.sioLv;
  const combatStats = getExplorerCombatStats(state, selectedExplorer);
  const selectedAreaDanger = getAreaDangerAssessment(state, selectedExplorer, selectedArea.id);
  const discoveredKeys = state.discoveredDropKeys ?? [];
  const defeatedBossIds = state.defeatedBossAreaIds ?? [];
  const ownedWeapons = Object.entries(state.inventory)
    .filter(([idStr, qty]) => qty > 0 && isWeaponItem(Number(idStr)))
    .map(([idStr, qty]) => ({ weapon: WEAPON_MAP[Number(idStr)], qty }))
    .filter((x) => !!x.weapon)
    .sort((a, b) => b.weapon.atk - a.weapon.atk);
  const ownedExpItems = ADVENTURER_EXP_ITEMS.map((def) => ({
    def,
    qty: state.inventory[def.id] ?? 0,
  })).filter((x) => x.qty > 0);
  const selectedAreaBoss = AREA_BOSS_MAP[selectedArea.id] ?? null;
  const selectedAreaBossUnlocked = isAreaBossUnlocked(state, selectedArea.id);
  const selectedAreaBossDefeated = defeatedBossIds.includes(selectedArea.id);
  const selectedAreaMonsters = AREA_MONSTERS[selectedArea.id] ?? [];
  const selectedAreaDiscovery = getAreaDiscoveryCounts(state, selectedArea.id);
  const selectedExplorerFoundCount = selectedArea.drops.filter((d) =>
    discoveredKeys.includes(d.dropKey)
  ).length;
  const estimatedBossWinPct = selectedAreaBoss
    ? Math.max(
        5,
        Math.min(
          95,
          Math.round(50 + (combatStats.totalPower - selectedAreaBoss.power) * 0.75 + combatStats.winBonus)
        )
      )
    : 0;

  const isFruitDay = isFruitMarketDay(state.day);
  const isHerbDay = isHerbMarketDay(state.day);
  const isWeaponDay = isWeaponMarketDay(state.day);
  const isSpecialtyDay = isSpecialtyMarketDay(state.day);

  const renderPanelHeader = (
    title: string,
    leftExtra?: React.ReactNode,
    theme: MarketFairType | 'default' = 'default'
  ) => {
    const bgClass =
      theme === 'fruit'
        ? 'from-[#8a320d] via-[#6b2408] to-[#4a1805] border-[#fdba74]'
        : theme === 'herb'
          ? 'from-[#0f4c35] via-[#0c3d2a] to-[#082b1e] border-[#6ee7b7]'
          : theme === 'weapon'
            ? 'from-[#7f1d1d] via-[#5c1414] to-[#3b0c0c] border-[#fca5a5]'
            : theme === 'specialty'
              ? 'from-[#581c87] via-[#3b0764] to-[#24063f] border-[#e9d5ff]'
              : 'from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-[#d6a449]';
    return (
      <header
        className={`shrink-0 h-[48px] px-3 bg-gradient-to-b ${bgClass} border-b-[2.5px] flex items-center justify-between gap-2 text-[#fdf3df]`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-[18.5px] font-black tracking-wide whitespace-nowrap shrink-0">
            {title}
          </span>
          {leftExtra}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-[32px] px-2.5 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] flex items-center gap-1.5 leading-none tabular-nums shadow-inner">
            <img
              src="./assets/game/icons_px/coin_gold.png"
              alt=""
              className="w-5 h-5 object-contain shrink-0"
              draggable={false}
            />
            <span className="text-[15px] font-black text-[#fff1b8]">
              {state.gold.toLocaleString()}
            </span>
            <span className="text-[11px] font-extrabold text-[#e2aa3b]">G</span>
          </div>
          <button
            type="button"
            onClick={() => onChangeView('town')}
            className="h-[32px] px-3 rounded-[7px] border-2 border-[#e2aa3b] bg-[#7c2d12] text-[#fff8e8] text-[13px] font-black cursor-pointer hover:brightness-115 whitespace-nowrap"
          >
            閉じる
          </button>
        </div>
      </header>
    );
  };

  const onShelfItemIds = new Set(
    state.shelfSlots.filter((id): id is number => id !== null)
  );
  const allWarehouseItems = Object.entries(state.inventory)
    .filter(([idStr]) => !onShelfItemIds.has(Number(idStr)))
    .map(([idStr, count]) => ({ def: getEffectiveItemDef(state, Number(idStr)), count: Math.max(0, count || 0) }))
    .filter((entry): entry is { def: NonNullable<ReturnType<typeof getEffectiveItemDef>>; count: number } => !!entry.def);
  const warehouseTotalValue = allWarehouseItems.reduce((sum, e) => sum + e.def.price * e.count, 0);
  const warehouseItems = allWarehouseItems
    .filter(({ def, count }) => {
      if (warehouseFilter === 'all') return true;
      if (warehouseFilter === 'expiring') {
        const d = getShortestDaysLeft(state.inventoryBatches, def.id, count);
        return d !== null && d <= 2;
      }
      if (warehouseFilter === 'processable') return def.processingOutputId !== null;
      if (warehouseFilter === 'usable') return Boolean(getItemUseEffect(def) || ADV_EXP_ITEM_MAP[def.id]);
      if (warehouseFilter === '武器') return isWeaponItem(def.id) || def.category === '武器';
      return def.category === warehouseFilter;
    })
    .sort((a, b) => {
      if (warehouseSort === 'expiry_asc') {
        const da = getShortestDaysLeft(state.inventoryBatches, a.def.id, a.count) ?? 9999;
        const db = getShortestDaysLeft(state.inventoryBatches, b.def.id, b.count) ?? 9999;
        return da - db || b.count - a.count || a.def.id - b.def.id;
      }
      if (warehouseSort === 'stock_desc') return b.count - a.count || b.def.price - a.def.price || a.def.id - b.def.id;
      if (warehouseSort === 'value_desc') return b.def.price * b.count - a.def.price * a.count || b.count - a.count;
      if (warehouseSort === 'rank_desc') return getItemRank(b.def) - getItemRank(a.def) || b.def.price - a.def.price;
      if (warehouseSort === 'price_desc') return b.def.price - a.def.price || b.count - a.count || a.def.id - b.def.id;
      if (warehouseSort === 'price_asc') return a.def.price - b.def.price || b.count - a.count || a.def.id - b.def.id;
      if (warehouseSort === 'demand_desc') return b.def.demand - a.def.demand || b.def.price - a.def.price || a.def.id - b.def.id;
      return a.def.id - b.def.id;
    });

  const discoveredItems = state.discoveredItemIds ?? [];
  const repurchasableEncCount = SPEC_ITEMS.filter(
    (it) => (state.soldCounts[it.id] ?? 0) >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD
  ).length;
  const filteredEncItems =
    encCategory === '全て'
      ? SPEC_ITEMS
      : encCategory === '再仕入可'
        ? SPEC_ITEMS.filter((it) => (state.soldCounts[it.id] ?? 0) >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD)
        : SPEC_ITEMS.filter((it) => it.category === encCategory);
  const ENC_PER_PAGE = 12;
  const encTotalPages = Math.max(1, Math.ceil(filteredEncItems.length / ENC_PER_PAGE));
  const safeEncPage = Math.min(encPage, encTotalPages - 1);
  const encPageItems = filteredEncItems.slice(safeEncPage * ENC_PER_PAGE, (safeEncPage + 1) * ENC_PER_PAGE);
  const selectedInjuryDays =
    selectedExplorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  const selectedMission =
    selectedExplorer === 'firu' ? state.firuMission : state.sioMission;
  const estimatedDays = getExpeditionDays(explorerLv, selectedArea.areaNumber, state.goalStage ?? 0);
  const expeditionCost = getExpeditionCost(selectedExplorer, selectedArea.areaNumber);

  const nextShelfCost = getExpandShelfCost(state.shelfCount);
  const nextInventoryCost = getExpandInventoryCost(state.maxInventory);
  const nextItemTypesCost = getExpandItemTypesCost(maxItemTypes);
  const autoProcessSlots = state.autoProcessSlots ?? 1;
  const nextAutoSlotCost = getExpandAutoProcessSlotsCost(autoProcessSlots);
  const marketBankOpen = isMarketOrBankOpen(state.timeMinutes);
  const carpenterAnimalOpen = isCarpenterOrAnimalOpen(state.timeMinutes);

  return (
    <section
      aria-label="施設画面"
      className="parchment-panel p-2 flex flex-col gap-1.5 h-full min-w-0 min-h-0 overflow-hidden shadow-2xl"
    >
      {/* Main Dynamic Viewport (shown on demand when a command button is clicked) */}
      <div
        className="pixel-frame relative w-full flex-1 min-h-0 overflow-hidden bg-[#efe0c0]"
        data-testid="town-map-scene"
      >
        {isSceneView ? (
          <>
            <img
              src={SCENE_CONFIG[viewMode].img}
              alt={SCENE_CONFIG[viewMode].alt}
              referrerPolicy="no-referrer"
              className="pixel-art w-full h-full object-cover block select-none"
              draggable={false}
            />

            {viewMode === 'cave_scene' && (() => {
              const expId: ExplorerId =
                activeExploration?.explorer ?? (state.sioMission && !state.firuMission ? 'sio' : 'firu');
              const chibiSet = expId === 'sio' ? ASSET_PATHS.sioChibi : ASSET_PATHS.firuChibi;
              const phase = activeExploration?.phase ?? 'searching';
              const chibiSrc =
                phase === 'found' ? chibiSet.find : phase === 'injured' ? chibiSet.rest : chibiSet.run;
              return (
                <>
                  <div
                    className={`absolute w-[14%] max-w-[58px] pointer-events-none ${
                      !activeExploration || activeExploration.phase === 'searching'
                        ? 'animate-explorer-walk'
                        : 'left-[44%] bottom-[22%] transition-all duration-300'
                    }`}
                  >
                    <span className="absolute -inset-2 rounded-full bg-amber-300/30 blur-sm" aria-hidden="true" />
                    <img
                      src={chibiSrc}
                      alt={expId === 'sio' ? '探索中のシオ' : '探索中のフィル'}
                      className={`pixel-art relative z-10 w-full h-auto object-contain select-none drop-shadow-[0_3px_2px_rgba(0,0,0,0.9)] ${
                        activeExploration?.phase === 'found' ? 'animate-mugi-happy' : ''
                      }`}
                      draggable={false}
                    />
                  </div>

                  {activeExploration && (
                    <div className="parchment-box absolute bottom-1.5 right-1.5 max-w-[74%] px-2 py-0.5 rounded-[6px] text-[12.5px] font-bold text-[#2c1509] leading-tight shadow-md flex items-center gap-1.5">
                      <img
                        src={
                          expId === 'sio'
                            ? phase === 'found'
                              ? ASSET_PATHS.sioExpressions.happy
                              : phase === 'injured'
                                ? ASSET_PATHS.sioExpressions.tired
                                : ASSET_PATHS.sioExpressions.surprised
                            : phase === 'found'
                              ? ASSET_PATHS.firuExpressions.happy
                              : phase === 'injured'
                                ? ASSET_PATHS.firuExpressions.sigh
                                : ASSET_PATHS.firuExpressions.surprised
                        }
                        alt=""
                        className="pixel-art w-7 h-7 object-contain shrink-0 rounded bg-[#2c1509]/15"
                        draggable={false}
                      />
                      <div>
                        {activeExploration.newlyDiscovered && (
                          <span className="inline-block mr-1 px-1 py-0.5 rounded bg-amber-400 text-[#2c1509] text-[10.5px] font-extrabold">
                            新発見
                          </span>
                        )}
                        {activeExploration.line}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div className="parchment-box absolute top-1.5 left-1.5 px-2.5 py-0.5 rounded-[5px] text-[15px] font-bold leading-tight shadow-sm">
              {ambientLabel ?? SCENE_CONFIG[viewMode].label}
            </div>
            {viewMode !== 'town' && (
              <button
                type="button"
                onClick={() => onChangeView('town')}
                className="parchment-pill-btn absolute top-1.5 right-1.5 px-2.5 py-0.5 text-[14px] font-bold leading-tight cursor-pointer shadow-sm"
              >
                街に戻る
              </button>
            )}
          </>
        ) : viewMode === 'daily_report' && state.lastDailyReport ? (() => {
          const rpt = state.lastDailyReport;
          const ruveruReport = buildRuveruDailyComment(state, usedInventory);
          const operatingProfit = rpt.operatingProfit ?? rpt.salesGold - rpt.maintenanceCost;
          const rankCode =
            rpt.rank ??
            (operatingProfit >= 900 || rpt.leveledUpTo
              ? 'S'
              : operatingProfit >= 450
                ? 'A'
                : operatingProfit >= 120
                  ? 'B'
                  : 'C');
          const rank =
            rankCode === 'S'
              ? {
                  label: 'Sランク',
                  tag: rpt.rankTag ?? '大繁盛！',
                  star: '★',
                  banner: 'from-[#78350f] via-[#b45309] to-[#78350f] border-[#fde047]',
                  text: 'text-[#fef08a]',
                  pill: 'bg-[#fef08a] text-[#451a03]',
                }
              : rankCode === 'A'
                ? {
                    label: 'Aランク',
                    tag: rpt.rankTag ?? 'いい調子！',
                    star: '⭐',
                    banner: 'from-[#7c2d12] via-[#c2410c] to-[#7c2d12] border-[#fdba74]',
                    text: 'text-[#ffedd5]',
                    pill: 'bg-[#fed7aa] text-[#431407]',
                  }
                : rankCode === 'B'
                  ? {
                      label: 'Bランク',
                      tag: rpt.rankTag ?? 'まずまず！',
                      star: '★',
                      banner: 'from-[#1e3a5f] via-[#2563eb] to-[#1e3a5f] border-[#93c5fd]',
                      text: 'text-[#e0f2fe]',
                      pill: 'bg-[#bae6fd] text-[#1e3a8a]',
                    }
                  : {
                      label: 'Cランク',
                      tag: rpt.rankTag ?? '明日に期待！',
                      star: '・',
                      banner: 'from-[#4a2e19] via-[#6b4423] to-[#4a2e19] border-[#d6b384]',
                      text: 'text-[#f6e8d2]',
                      pill: 'bg-[#ede0cc] text-[#3b1c0a]',
                    };

          // Build spacious trend chart from actual dailyHistory (up to last 7 days)
          const historyPoints =
            state.dailyHistory && state.dailyHistory.length > 0
              ? state.dailyHistory.slice(-7)
              : [
                  {
                    dateLabel: rpt.dateLabel,
                    salesGold: rpt.salesGold,
                    netProfit: operatingProfit,
                    visitors: rpt.visitors,
                  },
                ];
          const prevDayEntry =
            state.dailyHistory && state.dailyHistory.length >= 2
              ? state.dailyHistory[state.dailyHistory.length - 2]
              : null;
          const salesDelta = prevDayEntry ? rpt.salesGold - prevDayEntry.salesGold : null;
          const maxSales = Math.max(100, ...historyPoints.map((h) => h.salesGold));
          const midSales = Math.round(maxSales / 2);
          const shortDate = (label: string): string => {
            const m = label.match(/(\d+)月\s*(\d+)日/);
            return m ? `${m[1]}/${m[2]}` : label;
          };
          const count = historyPoints.length;
          const chartLeft = 36;
          const chartRight = 266;
          const chartTop = 18;
          const chartBottom = 76;
          const svgPts = historyPoints.map((h, idx) => {
            const x =
              count === 1
                ? Math.round((chartLeft + chartRight) / 2)
                : Math.round(chartLeft + (idx / (count - 1)) * (chartRight - chartLeft));
            const ratio = Math.max(0, Math.min(1, h.salesGold / maxSales));
            const y = Math.round(chartBottom - ratio * (chartBottom - chartTop));
            return {
              x,
              y,
              salesGold: h.salesGold,
              netProfit: h.netProfit,
              label: h.dateLabel,
              short: shortDate(h.dateLabel),
            };
          });
          const polyPoints = svgPts.map((p) => `${p.x},${p.y}`).join(' ');
          const areaPoints =
            svgPts.length > 1
              ? `${svgPts[0].x},${chartBottom} ${polyPoints} ${svgPts[svgPts.length - 1].x},${chartBottom}`
              : '';
          const newRecords = rpt.newRecords ?? [];
          const hasSalesRecord = newRecords.some((r) => r.kind === 'sales');
          const hasProfitRecord = newRecords.some((r) => r.kind === 'profit');
          const hasDeficitRecord = newRecords.some((r) => r.kind === 'deficit');
          const hasVisitorsRecord = newRecords.some((r) => r.kind === 'visitors');
          const topItems = rpt.topItems ?? [];
          const avgSpend = rpt.avgSpendPerBuyer ?? (rpt.buyers > 0 ? Math.round(rpt.salesGold / rpt.buyers) : 0);
          const purchaseCost = rpt.purchaseCost ?? 0;
          const finalNetProfit =
            rpt.finalNetProfit ?? rpt.salesGold - rpt.maintenanceCost - purchaseCost;
          const isFinalProfit = finalNetProfit >= 0;
          const buyerRate = rpt.visitors > 0 ? Math.round((rpt.buyers / rpt.visitors) * 100) : 0;
          const goalEval = evaluateGoalProgress(state);
          const activeMorningFair = isWeaponDay
            ? '武器市'
            : isSpecialtyDay
              ? '名産市'
              : isFruitDay
                ? '果物市'
                : isHerbDay
                  ? '薬草市'
                  : null;
          const firstFairNote = activeMorningFair ? `本日「${activeMorningFair}」開催中！` : null;

          return (
          <div
            role="button"
            tabIndex={0}
            onClick={() => onChangeView('town')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChangeView('town');
              }
            }}
            className="w-full h-full relative flex items-center justify-center p-2 overflow-hidden cursor-pointer select-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 35%, #5c341a 0%, #3a1d0d 55%, #1e0e06 100%)',
            }}
            aria-label="本日の営業報告（画面タップで翌朝へ）"
          >
            {/* Unified Parchment & Wood Fantasy Ledger Board */}
            <div className="relative z-10 w-full max-w-[920px] h-full min-h-0 rounded-[10px] border-[4px] border-[#4a2410] bg-[#f7ebd4] shadow-[0_12px_32px_rgba(18,8,2,0.65),inset_0_0_0_2px_#d8b36a] flex flex-col overflow-hidden">
              {/* 1. TOPMOST RANK BANNER (Compact & single new-record pill — no duplicate ribbon!) */}
              <div
                className={`h-[52px] shrink-0 bg-gradient-to-r ${rank.banner} border-b-[3px] px-4 flex items-center justify-between gap-2 shadow-md`}
              >
                <div className="flex flex-col leading-tight shrink-0">
                  <span className="text-[12.5px] font-bold text-[#f6d98e]">
                    {rpt.dateLabel}
                  </span>
                  <span className="text-[11px] font-bold text-amber-100/85">
                    <RpgIcon name="book" className="w-5 h-5 mr-1" />本日の営業報告
                  </span>
                </div>

                {/* Big Center Rank Display */}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[26px] leading-none" aria-hidden="true">
                    {rank.star}
                  </span>
                  <span className={`text-[27px] font-black tracking-wide leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.45)] whitespace-nowrap ${rank.text}`}>
                    {rank.label}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[12.5px] font-black whitespace-nowrap shadow-sm ${rank.pill}`}>
                    {rank.tag}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {newRecords.length > 0 && (
                    <span className="text-[11.5px] font-black text-[#92400e] bg-[#fef3c7] border border-[#f59e0b] px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap">
                      <RpgIcon name="trophy" className="w-3.5 h-3.5 mr-0.5" />新記録
                    </span>
                  )}
                  <span className="text-[13px] font-extrabold text-[#3b1c0a] bg-[#f6d98e] px-2.5 py-0.5 rounded-full shadow-sm whitespace-nowrap tabular-nums">
                    +{rpt.gainedExp} EXP
                  </span>
                  {rpt.leveledUpTo && (
                    <span className="text-[12.5px] font-black text-white bg-gradient-to-r from-[#d97706] to-[#b45309] border border-[#fef3c7] px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap tabular-nums">
                      ★Lv{rpt.leveledUpTo}
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Main Area: Balanced Tight 2-Column Layout */}
              <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1.02fr)_minmax(0,1.18fr)] gap-2.5 px-3 py-2 bg-[radial-gradient(ellipse_at_50%_15%,#fcf3e1_0%,#ecd9b7_100%)] overflow-hidden">
                {/* LEFT: Compact Zero-Waste Ledger Card */}
                <div className="rounded-[10px] bg-[#fffaf0] border-[2.5px] border-[#8c5a2b] shadow-sm p-2.5 flex flex-col gap-2 min-h-0 min-w-0">
                  {/* Top Highlight Box: Sales & Operating Profit */}
                  <div className="rounded-[8px] bg-gradient-to-b from-[#fff7e2] to-[#f6e4bc] border border-[#d6a449] px-3 py-2 flex flex-col gap-1.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <img
                          src="./assets/game/icons_px/coin_gold.png"
                          alt=""
                          className="pixel-art w-7 h-7 object-contain shrink-0"
                          draggable={false}
                        />
                        <span className="text-[16.5px] font-black text-[#4a2610] whitespace-nowrap">
                          本日の売上
                        </span>
                        {hasSalesRecord && (
                          <span className="px-1.5 py-0.5 rounded bg-[#d97706] text-white text-[10px] font-black leading-none shrink-0">
                            新記録
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end leading-none shrink-0">
                        <span className="text-[30px] font-black tracking-tight tabular-nums text-[#3b1c0a] whitespace-nowrap">
                          {rpt.salesGold.toLocaleString()}
                          <span className="text-[17px] ml-0.5 font-extrabold text-[#7c4a1d]">G</span>
                        </span>
                        {salesDelta !== null && (
                          <span
                            className={`text-[11px] font-extrabold tabular-nums mt-0.5 ${
                              salesDelta >= 0 ? 'text-[#166534]' : 'text-[#b91c1c]'
                            }`}
                          >
                            前日比 {salesDelta >= 0 ? '+' : ''}
                            {salesDelta.toLocaleString()}G
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-1 border-t border-dashed border-[#d4aa62] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 pl-0.5">
                        <span className="text-[15.5px] font-black text-[#4a2610] whitespace-nowrap">
                          純利益
                        </span>
                        {hasProfitRecord && (
                          <span className="px-1.5 py-0.5 rounded bg-[#d97706] text-white text-[10px] font-black leading-none shrink-0">
                            新記録
                          </span>
                        )}
                        {hasDeficitRecord && (
                          <span className="px-1.5 py-0.5 rounded bg-[#b91c1c] text-white text-[10px] font-black leading-none shrink-0">
                            最大赤字
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[23px] font-black tracking-tight tabular-nums leading-none whitespace-nowrap ${
                          isFinalProfit ? 'text-[#166534]' : 'text-[#b91c1c]'
                        }`}
                      >
                        {isFinalProfit ? '+' : ''}
                        {finalNetProfit.toLocaleString()}
                        <span className="text-[15px] ml-0.5 font-extrabold">G</span>
                      </span>
                    </div>
                  </div>

                  {/* Detail Rows evenly filling the middle with zero awkward gaps */}
                  <div className="flex-1 min-h-0 flex flex-col justify-evenly px-1">
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-[#d8be98] text-[15px] font-bold text-[#4a2c16]">
                      <span className="flex items-center gap-1.5">
                        <span>お店の維持費</span>
                        {(rpt.maintenanceDiscountPct ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-400 text-[#166534] text-[10px] font-black leading-none">
                            -{rpt.maintenanceDiscountPct}%割引
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums font-black text-[#b91c1c]">
                        -{rpt.maintenanceCost.toLocaleString()}G
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-[#d8be98] text-[15px] font-bold text-[#4a2c16]">
                      <span>今日の仕入れ・依頼</span>
                      <span className="tabular-nums font-black text-[#7c3d0c]">
                        -{purchaseCost.toLocaleString()}G
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-[#d8be98] text-[15px] font-bold text-[#4a2c16]">
                      <span>売れた数</span>
                      <span className="tabular-nums font-black text-[#3b1c0a]" title={`${rpt.soldQty.toLocaleString()}個`}>
                        {formatCompactCount(rpt.soldQty)}個
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 text-[15px] font-bold text-[#4a2c16]">
                      <span className="flex items-center gap-1.5">
                        <span>来たお客さん</span>
                        {hasVisitorsRecord && (
                          <span className="px-1.5 py-0.5 rounded bg-[#d97706] text-white text-[10px] font-black leading-none shrink-0">
                            新記録
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums font-black text-[#3b1c0a] whitespace-nowrap">
                        {rpt.visitors}人
                        <span className="text-[12.5px] font-bold text-[#7c5333] ml-1.5">
                          (買物 {rpt.buyers}人・{buyerRate}%)
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* 2-Column Compact Summary Strip: Avg Spend & Remaining Debt */}
                  <div className="grid grid-cols-2 gap-1.5 shrink-0 tabular-nums">
                    <div className="rounded-[7px] bg-[#f7ebd4] border border-[#c9a374] px-2.5 py-1.5 flex items-center justify-between gap-1">
                      <span className="text-[12px] font-bold text-[#6e4526]">客単価</span>
                      <span className="text-[15.5px] font-black text-[#3b1c0a]">
                        {avgSpend.toLocaleString()}G
                      </span>
                    </div>
                    <div className="rounded-[7px] bg-[#f7ebd4] border border-[#c9a374] px-2.5 py-1.5 flex items-center justify-between gap-1">
                      <span className="text-[12px] font-bold text-[#6e4526]">
                        {state.debtPaidOff ? '借金' : '残り借金'}
                      </span>
                      <span className={`text-[14.5px] font-black whitespace-nowrap ${state.debtPaidOff ? 'text-[#166534]' : 'text-[#7c2d12]'}`}>
                        {state.debtPaidOff ? '完済！' : `${state.debt.toLocaleString()}G`}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Notes & Morning Fair Info (includes Auto-Process Report & Expiration Discard Alert!) */}
                  {((rpt.autoProcessedItems?.length ?? 0) > 0 || (rpt.expiredQty ?? 0) > 0 || rpt.notes.length > 0 || firstFairNote) && (
                    <div className="rounded-[7px] bg-[#f7ebd4]/85 border border-[#d4b07e] px-2.5 py-1.5 shrink-0 flex flex-col gap-1 text-[12px] font-bold text-[#5a3316] leading-snug">
                      {(rpt.autoProcessedItems?.length ?? 0) > 0 && (() => {
                        const procItems = rpt.autoProcessedItems ?? [];
                        const totalProcQty = procItems.reduce((s, p) => s + p.qty, 0);
                        return (
                          <div className="rounded px-1.5 py-1 bg-[#ecfdf5] border border-[#10b981]/60 text-[#065f46] tabular-nums flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-2 leading-tight">
                              <span className="text-[11.5px] font-black whitespace-nowrap shrink-0">
                                加工した商品
                              </span>
                              <span className="text-[11.5px] font-black whitespace-nowrap shrink-0">
                                計{totalProcQty.toLocaleString()}個
                              </span>
                            </div>
                            <div className="text-[11px] font-bold text-[#064e3b] leading-tight break-words line-clamp-2">
                              {procItems.map((p) => `${p.name}×${p.qty}`).join('・')}
                            </div>
                          </div>
                        );
                      })()}
                      {(rpt.expiredQty ?? 0) > 0 && (
                        <div className="rounded px-1.5 py-1 bg-[#fee2e2] border border-[#ef4444]/60 text-[#991b1b] tabular-nums flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2 leading-tight">
                            <span className="text-[11.5px] font-black whitespace-nowrap shrink-0">
                              期限切れ廃棄
                            </span>
                            <span className="text-[12px] font-black whitespace-nowrap shrink-0">
                              計{(rpt.expiredQty ?? 0).toLocaleString()}個 / {(rpt.expiredValueGold ?? 0).toLocaleString()}G相当
                            </span>
                          </div>
                          {(rpt.expiredItems?.length ?? 0) > 0 && (
                            <div className="text-[11px] font-bold text-[#7f1d1d] leading-tight break-words line-clamp-2">
                              {(rpt.expiredItems ?? [])
                                .slice(0, 3)
                                .map((e) =>
                                  e.remainingQty > 0
                                    ? `${e.name}×${e.qty}(新${e.remainingQty}残)`
                                    : `${e.name}×${e.qty}`
                                )
                                .join('・')}
                              {(rpt.expiredItems?.length ?? 0) > 3 ? ' ほか' : ''}
                            </div>
                          )}
                        </div>
                      )}
                      {rpt.notes
                        .filter(
                          (n) =>
                            !n.includes('期限切れ廃棄') &&
                            !((rpt.autoProcessedItems?.length ?? 0) > 0 && (n.includes('自動加工:') || n.includes('閉店後自動加工')))
                        )
                        .slice(0, (rpt.expiredQty ?? 0) > 0 ? 1 : 2)
                        .map((n, i) => (
                          <div key={i} className="truncate">
                            ・{n}
                          </div>
                        ))}
                      {firstFairNote && !rpt.notes.some((n) => n.includes(activeMorningFair ?? '')) && (
                        <div className="text-[#8f3f06] font-extrabold truncate">
                          {firstFairNote}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* RIGHT: Enlarged Top 3 + Detailed Goal Conditions + Full-Fill Sales Trend Chart */}
                <div className="flex flex-col gap-2 min-h-0 min-w-0">
                  {/* 1. Enlarged Today's Best 3 */}
                  <div className="rounded-[10px] bg-[#fffaf0] border-2 border-[#b88d5c] px-3 py-2 flex flex-col gap-1.5 shadow-sm shrink-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[13.5px] font-black text-[#5c3618]">
                        <RpgIcon name="trophy" className="w-4 h-4 mr-1" />本日の売れ筋ベスト3
                      </span>
                      {topItems.length > 0 && (
                        <span className="text-[11px] font-bold text-[#7c5333] tabular-nums">
                          売上構成比つき
                        </span>
                      )}
                    </div>
                    {topItems.length === 0 ? (
                      <div className="text-[13px] font-bold text-[#7c5333] py-2 text-center">
                        本日はまだ販売がありませんでした。
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {topItems.map((it, i) => {
                          const sharePct =
                            rpt.salesGold > 0
                              ? Math.min(100, Math.round((it.gold / rpt.salesGold) * 100))
                              : 0;
                          const itemIcon = SPEC_ITEM_MAP[it.itemId]?.icon ?? it.icon;
                          return (
                            <div
                              key={it.itemId}
                              className="flex items-center gap-2 rounded-[7px] bg-[#f7ebd4]/80 border border-[#d6b685] px-2 py-1"
                            >
                              <span
                                className={`w-6 h-6 rounded-full text-[12px] font-black flex items-center justify-center shrink-0 text-white shadow-sm ${
                                  i === 0 ? 'bg-[#d97706]' : i === 1 ? 'bg-[#64748b]' : 'bg-[#9a3412]'
                                }`}
                              >
                                {i + 1}
                              </span>
                              <div className="w-9 h-9 rounded-[6px] border border-[#a87c4f] bg-[#fffdf7] flex items-center justify-center shrink-0">
                                <img
                                  src={itemIcon}
                                  alt={it.name}
                                  className="item-pixel w-8 h-8 object-contain"
                                  draggable={false}
                                />
                              </div>
                              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  <span className="text-[14.5px] font-black text-[#2c1509] truncate leading-tight">
                                    {it.name}
                                  </span>
                                  <span className="tabular-nums text-[13.5px] font-black text-[#7c3d0c] whitespace-nowrap shrink-0 leading-tight">
                                    {it.gold.toLocaleString()}G
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-1.5 rounded-full bg-[#e6d5b8] overflow-hidden">
                                    <div
                                      className={`h-full ${
                                        i === 0
                                          ? 'bg-gradient-to-r from-[#f59e0b] to-[#fbbf24]'
                                          : i === 1
                                            ? 'bg-[#64748b]'
                                            : 'bg-[#b45309]'
                                      }`}
                                      style={{ width: `${sharePct}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-extrabold text-[#6e4526] tabular-nums whitespace-nowrap shrink-0 leading-none">
                                    {it.qty}個（{sharePct}%）
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Goal Progress WITH Explicit Conditions & Remaining Amounts */}
                  <div className="rounded-[10px] bg-[#fffaf0] border-2 border-[#b88d5c] px-3 py-2 flex flex-col gap-1.5 shadow-sm shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-black text-[#5c3618] truncate">
                          {goalEval.allCompleted
                            ? '全経営目標を達成！'
                            : `目標${goalEval.stageNumber}: ${goalEval.currentGoal?.title}`}
                        </span>
                        {!goalEval.allCompleted && goalEval.conditions.length > 1 && (
                          <span className="px-1.5 py-[1px] rounded bg-[#5c3018]/10 text-[#6e4526] text-[10px] font-extrabold whitespace-nowrap shrink-0">
                            {goalEval.currentGoal?.conditionMode === 'or' ? 'どちらか達成' : 'すべて達成'}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-black px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                          goalEval.isCleared
                            ? 'bg-[#16a34a] text-white'
                            : 'bg-[#ede0cc] text-[#5c3618]'
                        }`}
                      >
                        {goalEval.isCleared ? '達成済(月末発表)' : `${goalEval.overallPct}%`}
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                      <div
                        className={`h-full transition-all ${
                          goalEval.isCleared || goalEval.allCompleted
                            ? 'bg-gradient-to-r from-emerald-500 to-lime-400'
                            : 'bg-gradient-to-r from-amber-500 to-yellow-400'
                        }`}
                        style={{ width: `${goalEval.overallPct}%` }}
                      />
                    </div>

                    {!goalEval.allCompleted && goalEval.conditions.length > 0 && (
                      <div className="flex flex-col gap-1">
                        {goalEval.conditions.map((cond, idx) => {
                          const isLte = cond.mode === 'lte';
                          const remain = isLte
                            ? Math.max(0, cond.current - cond.target)
                            : Math.max(0, cond.target - cond.current);
                          return (
                            <div
                              key={idx}
                              className={`flex items-center justify-between gap-2 rounded-[5px] px-2 py-1 text-[11.5px] font-bold leading-none ${
                                cond.met
                                  ? 'bg-[#dcfce7] border border-[#86efac] text-[#166534]'
                                  : 'bg-[#f7ebd4]/80 border border-[#d6b685] text-[#4a2610]'
                              }`}
                            >
                              <span className="flex items-center gap-1 min-w-0 truncate">
                                <span aria-hidden="true">{cond.met ? '✓' : '・'}</span>
                                <span className="font-extrabold">{cond.label}</span>
                              </span>
                              <span className="tabular-nums whitespace-nowrap shrink-0 flex items-center gap-1.5">
                                <span>
                                  {isLte
                                    ? `${cond.current.toLocaleString()}${cond.unit}（${cond.target.toLocaleString()}${cond.unit}以下）`
                                    : `${cond.current.toLocaleString()} / ${cond.target.toLocaleString()}${cond.unit}`}
                                </span>
                                <span
                                  className={`px-1.5 py-[1px] rounded text-[10px] font-black ${
                                    cond.met
                                      ? 'bg-[#16a34a] text-white'
                                      : 'bg-[#d97706]/18 text-[#92400e]'
                                  }`}
                                >
                                  {cond.met
                                    ? '達成'
                                    : isLte
                                      ? `あと${remain.toLocaleString()}${cond.unit}減`
                                      : `あと${remain.toLocaleString()}${cond.unit}`}
                                </span>
                              </span>
                            </div>
                          );
                        })}
                        {goalEval.currentGoal?.featureUnlocks[0] && (
                          <div className="text-[11px] font-bold text-[#6e4526] truncate pl-0.5">
                            達成特典: {goalEval.currentGoal.featureUnlocks[0]}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 3. Full-Fill Sales Trend Chart (no dead whitespace!) */}
                  <div className="flex-1 min-h-[116px] rounded-[10px] bg-[#fffaf0] border-2 border-[#c9a374] px-3 py-2 flex flex-col gap-1 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 shrink-0">
                      <span className="text-[12.5px] font-black text-[#5c3618]">
                        <RpgIcon name="chart" className="w-4 h-4 mr-1" />売上推移（直近{historyPoints.length}日）
                      </span>
                      <span className="text-[11.5px] font-extrabold text-[#7c5333] tabular-nums">
                        最高 {maxSales.toLocaleString()}G
                      </span>
                    </div>
                    <svg viewBox="0 0 280 96" className="w-full flex-1 min-h-0 overflow-visible" preserveAspectRatio="xMidYMid meet">
                      <defs>
                        <linearGradient id="dailySalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.42" />
                          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.04" />
                        </linearGradient>
                      </defs>
                      {[
                        { y: chartTop, label: `${maxSales.toLocaleString()}` },
                        { y: Math.round((chartTop + chartBottom) / 2), label: `${midSales.toLocaleString()}` },
                        { y: chartBottom, label: '0' },
                      ].map((g, i) => (
                        <g key={i}>
                          <line
                            x1={chartLeft}
                            y1={g.y}
                            x2={chartRight}
                            y2={g.y}
                            stroke={i === 2 ? '#b88d5c' : '#e5d4b6'}
                            strokeWidth={i === 2 ? '1.3' : '1'}
                            strokeDasharray={i === 2 ? undefined : '3 3'}
                          />
                          <text
                            x={chartLeft - 4}
                            y={g.y + 3}
                            textAnchor="end"
                            fontSize="8.5"
                            fontWeight="700"
                            fill="#8a623c"
                          >
                            {g.label}
                          </text>
                        </g>
                      ))}
                      {areaPoints && (
                        <polygon points={areaPoints} fill="url(#dailySalesAreaGrad)" />
                      )}
                      {svgPts.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#c26b14"
                          strokeWidth="2.4"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={polyPoints}
                        />
                      )}
                      {svgPts.map((p, idx) => {
                        const isLatest = idx === svgPts.length - 1;
                        return (
                          <g key={idx}>
                            <title>{`${p.label}: 売上 ${p.salesGold.toLocaleString()}G（もうけ ${p.netProfit >= 0 ? '+' : ''}${p.netProfit.toLocaleString()}G）`}</title>
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={isLatest ? '4.8' : '3.2'}
                              fill={isLatest ? '#f59e0b' : p.netProfit < 0 ? '#dc2626' : '#fffaf0'}
                              stroke={isLatest ? '#92400e' : p.netProfit < 0 ? '#7f1d1d' : '#c26b14'}
                              strokeWidth="2"
                            />
                            {isLatest && (
                              <text
                                x={Math.min(chartRight, p.x)}
                                y={Math.max(10, p.y - 8)}
                                textAnchor={idx === svgPts.length - 1 && svgPts.length > 1 ? 'end' : 'middle'}
                                fontSize="9.5"
                                fontWeight="900"
                                fill="#7c2d12"
                              >
                                {p.salesGold.toLocaleString()}G
                              </text>
                            )}
                            <text
                              x={p.x}
                              y="90"
                              textAnchor="middle"
                              fontSize="9.5"
                              fontWeight={isLatest ? '900' : '700'}
                              fill={isLatest ? '#3b1c0a' : '#7c5333'}
                            >
                              {p.short}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>

              {/* 3. Bottom Wood & Gold Ruveru Comment Bar */}
              <div className="shrink-0 bg-gradient-to-b from-[#452412] to-[#2b1409] border-t-[3px] border-[#d6a449] px-4 py-1.5 flex items-center gap-3 text-[#fff8ea]">
                <div className="flex flex-col items-center gap-0.5 shrink-0">
                  <div className="w-[56px] h-[56px] rounded-[8px] border-2 border-[#e2b968] bg-[#241108] overflow-hidden flex items-end justify-center p-0.5 shadow-md">
                    <img
                      src={ASSET_PATHS.ruveruExpressions[ruveruReport.mood]}
                      alt="ルヴェル"
                      className={`pixel-art w-full h-full object-contain select-none ${
                        ruveruReport.excited ? 'animate-mugi-happy' : ''
                      }`}
                      draggable={false}
                    />
                  </div>
                  <span className="text-[10px] font-extrabold text-[#f6d98e] leading-none">
                    ルヴェル
                  </span>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <div className="text-[15.5px] font-extrabold text-[#fff8ea] leading-snug">
                    {ruveruReport.headline}
                  </div>
                  <div className="text-[13.5px] font-bold text-[#fde68a] leading-snug">
                    <RpgIcon name="bulb" className="w-4 h-4 mr-1" />{ruveruReport.advice}
                  </div>
                </div>
                <div className="shrink-0 self-end text-[11.5px] font-bold text-amber-200/85 flex items-center gap-1 whitespace-nowrap">
                  <span>タップ / Enter で翌朝へ</span>
                  <span className="animate-bounce" aria-hidden="true">▼</span>
                </div>
              </div>
            </div>
          </div>
          );
        })() : viewMode === 'warehouse' ? (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              `倉庫 → 棚${targetShelfSlot + 1}に陳列`,
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-[#1a0b04]/80 border border-[#9a6736]/70 text-[#fde68a] text-[12px] font-bold tabular-nums whitespace-nowrap">
                  種類 {usedItemTypes}/{maxItemTypes} ・ 在庫 {usedInventory}/{state.maxInventory}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#1a0b04]/80 border border-[#e2aa3b]/70 text-[#fff1b8] text-[12px] font-extrabold tabular-nums whitespace-nowrap">
                  倉庫資産 {warehouseTotalValue.toLocaleString()}G
                </span>
              </div>
            )}
            <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-1.5 overflow-hidden">
              {/* Row 1: Category / Attribute Filter Pills */}
              <div className="flex items-center gap-1 flex-wrap shrink-0">
                <span className="text-[12px] font-extrabold text-[#6e4526] mr-0.5">絞込:</span>
                {(
                  [
                    { id: 'all', label: '全て', count: allWarehouseItems.length },
                    {
                      id: 'expiring',
                      label: '期限間近',
                      count: allWarehouseItems.filter((e) => {
                        const d = getShortestDaysLeft(state.inventoryBatches, e.def.id, e.count);
                        return d !== null && d <= 2;
                      }).length,
                    },
                    { id: '薬品', label: '薬品', count: allWarehouseItems.filter((e) => e.def.category === '薬品').length },
                    { id: '食品', label: '食品', count: allWarehouseItems.filter((e) => e.def.category === '食品').length },
                    { id: '生活用品', label: '生活用品', count: allWarehouseItems.filter((e) => e.def.category === '生活用品').length },
                    { id: '名産品', label: '名産品', count: allWarehouseItems.filter((e) => e.def.category === '名産品').length },
                    { id: '武器', label: '武器', count: allWarehouseItems.filter((e) => isWeaponItem(e.def.id) || e.def.category === '武器').length },
                    { id: 'processable', label: '加工可', count: allWarehouseItems.filter((e) => e.def.processingOutputId !== null).length },
                    { id: 'usable', label: '使用可', count: allWarehouseItems.filter((e) => Boolean(getItemUseEffect(e.def) || ADV_EXP_ITEM_MAP[e.def.id])).length },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playSfx('tab', state.soundEnabled);
                      setWarehouseFilter(f.id);
                    }}
                    className={`parchment-pill-btn px-2.5 py-0.5 text-[12px] font-extrabold cursor-pointer whitespace-nowrap ${
                      warehouseFilter === f.id ? 'is-active' : 'opacity-85'
                    }`}
                  >
                    {f.label} <span className="opacity-75 text-[11px] tabular-nums">({f.count})</span>
                  </button>
                ))}
              </div>

              {/* Row 2: Sort Pills */}
              <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[12px] font-extrabold text-[#6e4526] mr-0.5">並び替え:</span>
                  {(
                    [
                      { id: 'stock_desc', label: '在庫多' },
                      { id: 'expiry_asc', label: '期限近' },
                      { id: 'value_desc', label: '評価額高' },
                      { id: 'rank_desc', label: 'ランク高' },
                      { id: 'price_desc', label: '価格高' },
                      { id: 'price_asc', label: '価格安' },
                      { id: 'demand_desc', label: '需要高' },
                      { id: 'id_asc', label: '標準' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setWarehouseSort(opt.id);
                      }}
                      className={`parchment-pill-btn px-2.5 py-0.5 text-[12px] font-extrabold cursor-pointer ${
                        warehouseSort === opt.id ? 'is-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="text-[12px] font-bold text-[#6e4526] tabular-nums">
                  表示中 {warehouseItems.length}品目（カードを押して棚{targetShelfSlot + 1}に陳列）
                </span>
              </div>

              {discardTargetId !== null && (() => {
                const targetEntry = allWarehouseItems.find((w) => w.def.id === discardTargetId);
                if (!targetEntry) return null;
                return (
                  <div className="parchment-box rounded-[6px] px-3 py-1.5 flex items-center justify-between gap-2 bg-[#fff1f0] border-[#c2410c] shrink-0">
                    <span className="text-[13px] font-extrabold text-[#7f1d1d] truncate">
                      <RpgIcon name="trash" className="w-3.5 h-3.5 mr-0.5" />「{targetEntry.def.name}」（在庫 {targetEntry.count}個）を捨てる：
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDiscardItem(targetEntry.def.id, 1);
                          if (targetEntry.count <= 1) setDiscardTargetId(null);
                        }}
                        className="parchment-pill-btn px-2.5 py-0.5 text-[12px] font-bold text-[#8c1d18] cursor-pointer"
                      >
                        1個
                      </button>
                      {targetEntry.count >= 10 && (
                        <button
                          type="button"
                          onClick={() => {
                            onDiscardItem(targetEntry.def.id, 10);
                            if (targetEntry.count <= 10) setDiscardTargetId(null);
                          }}
                          className="parchment-pill-btn px-2.5 py-0.5 text-[12px] font-bold text-[#8c1d18] cursor-pointer"
                        >
                          10個
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onDiscardItem(targetEntry.def.id, 'all');
                          setDiscardTargetId(null);
                        }}
                        className="parchment-pill-btn px-2.5 py-0.5 text-[12px] font-extrabold text-[#8c1d18] cursor-pointer"
                      >
                        全部
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscardTargetId(null)}
                        className="parchment-pill-btn px-2 py-0.5 text-[12px] font-bold cursor-pointer"
                      >
                        やめる
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                {warehouseItems.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2 text-[15.5px] font-bold text-[#6e4526]">
                    <span>
                      {allWarehouseItems.length === 0
                        ? '倉庫に在庫がありません。「市場」や「探索」で入手しましょう。'
                        : '条件に一致する商品がありません。絞り込みを切り替えてください。'}
                    </span>
                    {warehouseFilter !== 'all' && allWarehouseItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setWarehouseFilter('all')}
                        className="parchment-pill-btn is-active px-3 py-1 text-[13px] font-extrabold cursor-pointer"
                      >
                        全ての商品を表示
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pb-1">
                    {warehouseItems.map(({ def, count }) => {
                      const useEffect = getItemUseEffect(def);
                      const rank = getItemRank(def);
                      const sold = state.soldCounts[def.id] ?? 0;
                      const totalVal = def.price * count;
                      const weaponDef = WEAPON_MAP[def.id] ?? null;
                      const expDef = ADV_EXP_ITEM_MAP[def.id] ?? null;
                      const outDef = def.processingOutputId !== null ? SPEC_ITEM_MAP[def.processingOutputId] : null;
                      const whDaysLeft = getShortestDaysLeft(state.inventoryBatches, def.id, count);
                      const whExpFmt = formatExpiryStatus(def.id, whDaysLeft);
                      const whBatchText = getBatchBreakdownText(state.inventoryBatches, def.id, count);
                      const whLots = getLotBreakdown(state.inventoryBatches, def.id, count);
                      return (
                        <div
                          key={def.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            onPlaceOnShelf(targetShelfSlot, def.id);
                            onChangeView('town');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onPlaceOnShelf(targetShelfSlot, def.id);
                              onChangeView('town');
                            }
                          }}
                          className="parchment-row-btn rounded-[10px] p-2.5 flex flex-col gap-1.5 text-left cursor-pointer min-w-0 shadow-sm hover:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-amber-700"
                        >
                          {/* Top Row: Framed Icon + Title/Badges/Numbers */}
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="relative w-[54px] h-[54px] rounded-[8px] border-2 border-[#7c4d28] bg-gradient-to-b from-[#fffaf0] to-[#e6cfa8] flex items-center justify-center p-0.5 shrink-0 shadow-inner">
                              <img
                                src={def.icon}
                                alt={def.name}
                                className="item-pixel w-[48px] h-[48px] object-contain select-none"
                                draggable={false}
                              />
                              <span className="absolute -top-1.5 -left-1.5 px-1 py-[1px] rounded bg-[#4a2410] border border-[#e2aa3b] text-[#fde68a] text-[9.5px] font-black leading-none">
                                R{rank}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                              <div className="flex items-center justify-between gap-1.5 min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[15.5px] font-black truncate text-[#241005] leading-tight">
                                    {def.name}
                                  </span>
                                  <span className="px-1.5 py-[1px] rounded bg-[#5c3018]/12 border border-[#7c4d28]/35 text-[10.5px] font-extrabold text-[#5c3018] leading-none shrink-0">
                                    {def.category}
                                  </span>
                                </div>
                                <span className="text-[15.5px] font-black tabular-nums text-[#8f3f06] leading-none shrink-0">
                                  {def.price.toLocaleString()}G
                                </span>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap text-[12px] font-bold tabular-nums leading-none">
                                <span
                                  className={`px-1.5 py-[2px] rounded font-black ${
                                    count <= 0
                                      ? 'bg-[#6b7280] text-white'
                                      : 'bg-[#3b1c0a] text-[#fde68a]'
                                  }`}
                                >
                                  {count <= 0 ? '在庫 0個（枠）' : `在庫 ${count}個`}
                                </span>
                                <span className="text-[#5c3018]">
                                  評価 <strong className="text-[#241005]">{totalVal.toLocaleString()}G</strong>
                                </span>
                                <span className="text-[#8a4510]">
                                  需要 {def.demand}
                                </span>
                                <span className="text-[#6e4526]" title={`${sold.toLocaleString()}個`}>
                                  累計販売 {formatCompactCount(sold)}個
                                </span>
                                {whExpFmt.tone !== 'none' && (
                                  <span
                                    className={`px-1.5 py-[2px] rounded text-[10.5px] font-black leading-none ${
                                      whExpFmt.tone === 'today' || whExpFmt.tone === 'urgent'
                                        ? 'bg-[#dc2626] text-white'
                                        : whExpFmt.tone === 'soon'
                                          ? 'bg-[#ea580c] text-white'
                                          : 'bg-[#dbeafe] border border-[#2563eb] text-[#1e40af]'
                                    }`}
                                    title={whBatchText || whExpFmt.text}
                                  >
                                    {whExpFmt.shortText}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Middle Info Strip: Attrs + Specialized Tag */}
                          <div className="rounded-[5px] bg-[#ead4ad]/70 border border-[#b8925c]/55 px-2 py-1 flex items-center justify-between gap-2 text-[11.5px] font-bold leading-tight min-w-0">
                            <span className="text-[#5c3018] whitespace-nowrap shrink-0 tabular-nums">
                              薬{def.attrs.medicine}/食{def.attrs.food}/生{def.attrs.life}/名{def.attrs.specialty}
                              <span className="ml-1.5 text-[#7c5333]">({RANK_LABELS[rank]})</span>
                            </span>
                            <div className="truncate text-right min-w-0">
                              {weaponDef ? (
                                <span className="text-[#8c1d18] font-black">
                                  {weaponDef.weaponCategory} ATK+{weaponDef.atk}・勝+{weaponDef.winBonus}%
                                </span>
                              ) : expDef ? (
                                <span className="text-[#1e3a8a] font-black">
                                  冒険者EXP+{expDef.advExpGain}・ATK+{expDef.advAtkGain}
                                </span>
                              ) : outDef ? (
                                <span className="text-[#3730a3] font-extrabold">
                                  {(state.synthesizedItemIds ?? []).includes(outDef.id)
                                    ? `→ ${outDef.name}（${outDef.price.toLocaleString()}G）`
                                    : '→ ？？？（未加工）'}
                                </span>
                              ) : useEffect ? (
                                <span className="text-[#166534] font-extrabold">
                                  {useEffect.description}
                                </span>
                              ) : (
                                <span className="text-[#7c5333]">加工不可</span>
                              )}
                            </div>
                          </div>

                          {/* Description */}
                          <div className="min-h-[2.4em] flex flex-col gap-0.5">
                            <p className="m-0 text-[12px] font-bold text-[#4a2410] leading-snug line-clamp-2">
                              {def.description}
                            </p>
                            {whLots.hasMultipleLots && (
                              <div className="flex items-center gap-1 flex-wrap text-[10.5px] font-black tabular-nums">
                                <span className="text-[#5c3618]">ロット別:</span>
                                {whLots.batches.slice(0, 4).map((b) => (
                                  <span
                                    key={b.daysLeft}
                                    className={`px-1.5 py-[1px] rounded border leading-tight ${
                                      b.daysLeft <= 1
                                        ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                                        : b.daysLeft === 2
                                          ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                                          : 'bg-[#dbeafe] border-[#2563eb] text-[#1e40af]'
                                    }`}
                                  >
                                    {b.daysLeft <= 1 ? '見切' : ''}残{b.daysLeft}日×{b.qty}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Bottom Action Row */}
                          <div className="flex items-center justify-between gap-1.5 pt-0.5 border-t border-dashed border-[#c9a374]">
                            <span className="px-2 py-0.5 rounded bg-[#4a2410]/10 text-[#3b1c0a] text-[11.5px] font-black whitespace-nowrap">
                              ＋ タップで棚{targetShelfSlot + 1}に並べる
                            </span>
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              {useEffect && count > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUseItem(def.id);
                                  }}
                                  title={useEffect.description}
                                  className="parchment-pill-btn is-active px-2 py-0.5 text-[11.5px] font-extrabold cursor-pointer leading-none text-[#14532d]"
                                >
                                  <RpgIcon name="sparkle" className="w-3.5 h-3.5 mr-0.5" />使う
                                </button>
                              )}
                              {count >= 100 && def.id !== LOVE_PIECE_ITEM_ID && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onInheritLovePiece(def.id);
                                  }}
                                  className="parchment-pill-btn px-2 py-0.5 text-[11.5px] font-bold text-[#8c1d18] cursor-pointer leading-none"
                                  title="100個消費してラヴピースに能力継承"
                                >
                                  ★ LP継承
                                </button>
                              )}
                              {count <= 0 ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playSfx('action', state.soundEnabled);
                                    onRemoveEmptyInventorySlot(def.id);
                                  }}
                                  title="この商品の空き枠を倉庫から削除します"
                                  className="parchment-pill-btn px-2 py-0.5 text-[11.5px] font-bold text-[#4b5563] cursor-pointer leading-none"
                                >
                                  <RpgIcon name="cross" className="w-3 h-3 mr-0.5" />枠を消す
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playSfx('cursor', state.soundEnabled);
                                    setDiscardTargetId((curr) => (curr === def.id ? null : def.id));
                                  }}
                                  title="この商品を捨てる"
                                  className="parchment-pill-btn px-2 py-0.5 text-[11.5px] font-bold text-[#8c1d18] cursor-pointer leading-none"
                                >
                                  <RpgIcon name="trash" className="w-3.5 h-3.5 mr-0.5" />捨てる
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : viewMode === 'market' ? (() => {
          const marketTheme: MarketFairType | 'default' = isWeaponDay
            ? 'weapon'
            : isSpecialtyDay
              ? 'specialty'
              : isFruitDay
                ? 'fruit'
                : isHerbDay
                  ? 'herb'
                  : 'default';
          const awningStyle: React.CSSProperties =
            marketTheme === 'weapon'
              ? { background: 'repeating-linear-gradient(90deg, #b91c1c 0px, #b91c1c 26px, #fef2f2 26px, #fef2f2 52px)' }
              : marketTheme === 'specialty'
                ? { background: 'repeating-linear-gradient(90deg, #7e22ce 0px, #7e22ce 26px, #fef3c7 26px, #fef3c7 52px)' }
                : marketTheme === 'fruit'
                  ? { background: 'repeating-linear-gradient(90deg, #ea580c 0px, #ea580c 26px, #fff7ed 26px, #fff7ed 52px)' }
                  : marketTheme === 'herb'
                    ? { background: 'repeating-linear-gradient(90deg, #059669 0px, #059669 26px, #ecfdf5 26px, #ecfdf5 52px)' }
                    : { background: 'repeating-linear-gradient(90deg, #b45309 0px, #b45309 26px, #fef3c7 26px, #fef3c7 52px)' };

          const fairBadgeMeta: Record<MarketFairType, { label: string; cls: string; cardCls: string }> = {
            normal: {
              label: '日用品',
              cls: 'bg-[#ede0cc] text-[#5c3618] border border-[#b08350]/60',
              cardCls: 'border-[#8c5a2b]/80',
            },
            weapon: {
              label: '武器市',
              cls: 'bg-[#fee2e2] text-[#991b1b] border border-[#ef4444]/60',
              cardCls: 'border-[#b91c1c]/80 bg-gradient-to-b from-[#fff7f7] to-[#fdecec]',
            },
            specialty: {
              label: '名産市',
              cls: 'bg-[#f3e8ff] text-[#6b21a8] border border-[#a855f7]/60',
              cardCls: 'border-[#7e22ce]/75 bg-gradient-to-b from-[#fcf7ff] to-[#f3e8ff]',
            },
            herb: {
              label: '薬草市',
              cls: 'bg-[#dcfce7] text-[#166534] border border-[#22c55e]/60',
              cardCls: 'border-[#059669]/75 bg-gradient-to-b from-[#f3fff8] to-[#e1f9ec]',
            },
            fruit: {
              label: '果物市',
              cls: 'bg-[#ffedd5] text-[#9a3412] border border-[#f97316]/60',
              cardCls: 'border-[#ea580c]/75 bg-gradient-to-b from-[#fffaf5] to-[#ffefe0]',
            },
          };

          // Real-time preview of what the bulk-buy button will actually purchase
          const bulkPreview = (() => {
            let simGold = state.gold;
            let simFree = freeInventory;
            let simTypes = usedItemTypes;
            let kinds = 0;
            let qty = 0;
            let cost = 0;
            for (const m of filteredMarketItems) {
              const mStock = state.marketStocks[m.itemId] ?? 0;
              if (mStock <= 0 || simFree <= 0) continue;
              const isNew = (state.inventory[m.itemId] ?? 0) <= 0;
              if (isNew && simTypes >= maxItemTypes) continue;
              const want = bulkBuyQty === 'max' ? mStock : bulkBuyQty;
              const affordable = m.buyPrice > 0 ? Math.floor(simGold / m.buyPrice) : 0;
              const actual = Math.min(want, mStock, simFree, affordable);
              if (actual <= 0) continue;
              const sub = actual * m.buyPrice;
              simGold -= sub;
              simFree -= actual;
              if (isNew) simTypes += 1;
              kinds += 1;
              qty += actual;
              cost += sub;
            }
            return { kinds, qty, cost };
          })();

          const headerTitle =
            marketTheme === 'weapon'
              ? '武器市'
              : marketTheme === 'specialty'
                ? '名産市'
                : marketTheme === 'fruit'
                  ? '果物市'
                  : marketTheme === 'herb'
                    ? '薬草市'
                    : '市場（日用品）';

          return (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              headerTitle,
              <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/25 text-amber-100 text-[12px] font-bold tabular-nums whitespace-nowrap">
                {marketBankOpen ? '営業中 〜19:00' : '閉店中'} ・ 在庫 {usedInventory}/{state.maxInventory} ・ 種類 {usedItemTypes}/{maxItemTypes}
              </span>,
              marketTheme
            )}
            <div className="h-[8px] shrink-0 border-b-2 border-[#3b1c0a]/80 shadow-sm" style={awningStyle} aria-hidden="true" />

            {/* Compact Market Fair Schedule Strip */}
            <div className="shrink-0 px-2.5 py-1 bg-[#2b1509]/8 border-b border-[#b8925c]/60 flex items-center justify-between gap-1 text-[11px] font-extrabold overflow-x-auto">
              {[
                { active: true, text: '毎日:日用品', cls: 'bg-[#ede0cc] text-[#4a2410] border-[#b08350]' },
                { active: isSpecialtyDay, text: '3/13/23日:名産市', cls: isSpecialtyDay ? 'bg-[#7e22ce] text-[#fef3c7] border-[#fde047] shadow-sm' : 'bg-[#fffaf0]/60 text-[#7c5333]/70 border-[#c9a374]/60' },
                { active: isWeaponDay, text: '5/15/25日:武器市', cls: isWeaponDay ? 'bg-[#b91c1c] text-[#fef2f2] border-[#fde047] shadow-sm' : 'bg-[#fffaf0]/60 text-[#7c5333]/70 border-[#c9a374]/60' },
                { active: isHerbDay, text: '8/18/28日:薬草市', cls: isHerbDay ? 'bg-[#059669] text-white border-[#fde047] shadow-sm' : 'bg-[#fffaf0]/60 text-[#7c5333]/70 border-[#c9a374]/60' },
                { active: isFruitDay, text: '9/19/29日:果物市', cls: isFruitDay ? 'bg-[#ea580c] text-white border-[#fde047] shadow-sm' : 'bg-[#fffaf0]/60 text-[#7c5333]/70 border-[#c9a374]/60' },
              ].map((s, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${s.cls}`}
                >
                  {s.text}
                </span>
              ))}
            </div>

            {/* Filter + Bulk Buy All Bar */}
            <div className="shrink-0 px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'all', label: `全て(${marketItems.length})` },
                    { id: 'normal', label: '日用品' },
                    { id: 'fair', label: `★ 本日の市(${fairMarketItems.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playSfx('tab', state.soundEnabled);
                      setMarketFilter(f.id);
                    }}
                    className={`parchment-pill-btn px-2.5 py-1 text-[12.5px] font-extrabold cursor-pointer ${
                      marketFilter === f.id ? 'is-active' : ''
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-extrabold text-[#5a3316]">一括数:</span>
                  {(
                    [
                      { v: 1, label: '×1' },
                      { v: 5, label: '×5' },
                      { v: 10, label: '×10' },
                      { v: 25, label: '×25' },
                      { v: 'max', label: '全在庫' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={String(opt.v)}
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setBulkBuyQty(opt.v);
                      }}
                      className={`parchment-pill-btn px-2 py-0.5 text-[11.5px] font-black cursor-pointer leading-tight ${
                        bulkBuyQty === opt.v ? 'is-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!marketBankOpen || bulkPreview.qty <= 0}
                  onClick={() =>
                    onBuyAllFromMarket(
                      filteredMarketItems.map((m) => m.itemId),
                      bulkBuyQty
                    )
                  }
                  className="px-3 py-1 rounded-[8px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#2c1509] text-[12.5px] font-black shadow cursor-pointer hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                >
                  {!marketBankOpen
                    ? '閉店中'
                    : bulkPreview.qty <= 0
                      ? '全商品購入不可'
                      : `全商品を購入（${bulkPreview.kinds}種・${bulkPreview.qty}個 / ${bulkPreview.cost.toLocaleString()}G）`}
                </button>
              </div>
            </div>

            {/* 2-Column Rich-yet-Readable Horizontal Card Grid (Previous Base!) */}
            <div className="flex-1 min-h-0 px-2.5 pb-2 overflow-y-auto">
              {filteredMarketItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-[15px] font-bold text-[#6e4526] text-center gap-1 p-4">
                  <span>本日は開催中の限定市がありません。</span>
                  <span className="text-[12.5px]">（3/13/23:名産市・5/15/25:武器市・8/18/28:薬草市・9/19/29:果物市）</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pb-1">
                  {filteredMarketItems.map((m) => {
                    const def = SPEC_ITEM_MAP[m.itemId];
                    const sellPrice = def?.price ?? m.buyPrice;
                    const diff = sellPrice - m.buyPrice;
                    const marginPct = m.buyPrice > 0 ? Math.round((diff / m.buyPrice) * 100) : 0;
                    const mStock = state.marketStocks[m.itemId] ?? 0;
                    const owned = state.inventory[m.itemId] ?? 0;
                    const unlockStage = getGoalMarketUnlockStageMap()[m.itemId];
                    const bossArea = getBossMarketUnlockMap()[m.itemId];
                    const rank = getItemRank(def);
                    const procTarget =
                      def?.processingOutputId !== null && def?.processingOutputId !== undefined
                        ? SPEC_ITEM_MAP[def.processingOutputId]
                        : null;
                    const weaponInfo = WEAPON_MAP[m.itemId];
                    const fMeta = fairBadgeMeta[m.market];

                    return (
                      <div
                        key={`${m.market}-${m.itemId}`}
                        title={def?.description || undefined}
                        className={`parchment-box rounded-[9px] px-2.5 py-2 flex items-center justify-between gap-2 min-w-0 border-2 ${fMeta.cardCls} ${
                          mStock <= 0 ? 'opacity-60' : ''
                        }`}
                      >
                        {/* Left Icon */}
                        <div className="w-[46px] h-[46px] rounded-[8px] bg-[#fffaf0] border border-[#b08350]/70 flex items-center justify-center shrink-0 shadow-inner">
                          <img
                            src={def?.icon ?? ''}
                            alt=""
                            className="pixel-art w-[38px] h-[38px] object-contain select-none"
                            draggable={false}
                          />
                        </div>

                        {/* Center Structured 3-Line Info */}
                        <div className="min-w-0 flex-1 flex flex-col gap-1">
                          {/* Row 1: Name + Badges */}
                          <div className="flex items-center gap-1 min-w-0 flex-wrap">
                            <span className="text-[15px] font-black leading-none truncate text-[#2c1509]">
                              {m.name}
                            </span>
                            <span className="px-1 py-[1px] rounded bg-[#5c3018]/12 text-[#5c3018] text-[9.5px] font-black leading-none shrink-0">
                              {RANK_LABELS[rank]}
                            </span>
                            <span className={`px-1 py-[1px] rounded text-[9.5px] font-black leading-none shrink-0 ${fMeta.cls}`}>
                              {fMeta.label}
                            </span>
                            {unlockStage && (
                              <span className="px-1 py-[1px] rounded bg-[#d97706] text-white text-[9px] font-black leading-none shrink-0">
                                ★目標{unlockStage}
                              </span>
                            )}
                            {bossArea && (
                              <span className="px-1 py-[1px] rounded bg-[#7f1d1d] text-[#fef08a] text-[9px] font-black leading-none shrink-0">
                                ボス
                              </span>
                            )}
                            {(() => {
                              const mExp = getItemExpiryInfo(m.itemId);
                              if (mExp.kind === 'none') return null;
                              return (
                                <span
                                  className={`px-1 py-[1px] rounded text-[9px] font-black leading-none shrink-0 ${
                                    mExp.maxDays === 1
                                      ? 'bg-[#dc2626] text-white'
                                      : mExp.kind === 'use_by'
                                        ? 'bg-[#ffedd5] border border-[#ea580c] text-[#9a3412]'
                                        : 'bg-[#dbeafe] border border-[#2563eb] text-[#1e40af]'
                                  }`}
                                >
                                  {mExp.shortTag}
                                </span>
                              );
                            })()}
                          </div>

                          {/* Row 2: Buy → Sell + Profit + Demand */}
                          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#4a2610] tabular-nums leading-none flex-wrap">
                            <span className="font-black text-[#8f3f06]">仕{m.buyPrice}G</span>
                            <span>→</span>
                            <span>売{sellPrice}G</span>
                            <span
                              className={`px-1 py-[1px] rounded text-[10px] font-black ${
                                diff >= 0 ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'
                              }`}
                            >
                              {diff >= 0 ? '+' : ''}{diff}G({marginPct >= 0 ? '+' : ''}{marginPct}%)
                            </span>
                            <span className="text-[11px] text-[#6e4526]">需{def?.demand ?? 0}</span>
                          </div>

                          {/* Row 3: Stock / Owned + Process or Weapon Chip */}
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6e4526] tabular-nums leading-none min-w-0">
                            <span className={mStock <= 0 ? 'text-[#b91c1c] font-black shrink-0' : 'shrink-0'}>
                              市場{mStock <= 0 ? '売切' : mStock}
                            </span>
                            <span className="shrink-0">所持{owned}</span>
                            {procTarget && (
                              <span className="px-1.5 py-[1px] rounded bg-[#fef3c7] border border-[#f59e0b]/60 text-[#92400e] text-[10px] font-extrabold truncate">
                                {(state.synthesizedItemIds ?? []).includes(procTarget.id)
                                  ? `→${procTarget.name}(${procTarget.price}G)`
                                  : '→？？？'}
                              </span>
                            )}
                            {weaponInfo && (
                              <span className="px-1.5 py-[1px] rounded bg-[#e0f2fe] border border-[#38bdf8]/70 text-[#0c4a6e] text-[10px] font-extrabold shrink-0">
                                ATK+{weaponInfo.atk}/+{weaponInfo.winBonus}%
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Right: Clean 2x2 Buy Buttons */}
                        <div className="grid grid-cols-2 gap-1 shrink-0">
                          {[1, 5, 10, 25].map((q) => {
                            const disabled =
                              !marketBankOpen ||
                              mStock <= 0 ||
                              freeInventory <= 0 ||
                              state.gold < m.buyPrice;
                            return (
                              <button
                                key={q}
                                type="button"
                                disabled={disabled}
                                title={`${q}個仕入れ（最大 ${(q * m.buyPrice).toLocaleString()}G）`}
                                onClick={() => onBuyFromMarket(m.itemId, q)}
                                className="parchment-pill-btn px-2 py-1 text-[12px] font-black cursor-pointer tabular-nums leading-none disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                +{q}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          );
        })() : viewMode === 'outing' ? (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              outingTab === 'bank'
                ? '銀行・投資'
                : outingTab === 'daiku'
                  ? '大工工房'
                  : '動物屋',
              <span className={`px-2.5 py-0.5 rounded-full border text-[12px] font-black whitespace-nowrap ${
                (outingTab === 'bank' ? marketBankOpen : carpenterAnimalOpen)
                  ? 'bg-emerald-900/80 border-emerald-300/70 text-emerald-100'
                  : 'bg-rose-950/85 border-rose-300/60 text-rose-100'
              }`}>
                {(outingTab === 'bank' ? marketBankOpen : carpenterAnimalOpen)
                  ? '営業中 〜19:00'
                  : '閉店中（08:00〜19:00）'}
              </span>
            )}

            <div className="flex-1 min-h-0 p-2 flex flex-col gap-1.5 overflow-hidden">
              {/* Large High-Visibility 3-Column Facility Switcher Bar */}
              <div className="grid grid-cols-3 gap-2 shrink-0" role="tablist" aria-label="外出先切替">
                {(
                  [
                    { id: 'bank', icon: 'bank' as const, label: '銀行・投資', badge: state.debtPaidOff ? '完済済' : `借${Math.round(state.debt / 1000)}千G` },
                    { id: 'daiku', icon: 'hammer' as const, label: '大工工房', badge: `棚 ${state.shelfCount}/${MAX_SHELF_SLOTS}` },
                    { id: 'animals', icon: 'paw' as const, label: '動物屋', badge: `${totalAnimals}頭飼育` },
                  ] as const
                ).map((tab) => {
                  const active = outingTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setOutingTab(tab.id);
                      }}
                      className={`py-1.5 px-3 rounded-[9px] border-2 text-[16px] font-black cursor-pointer transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                        active
                          ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#4a2410] text-[#241005] shadow-md'
                          : 'bg-[#f4e4c7] border-[#9e6e3e]/75 text-[#5a3316] hover:bg-[#fff3d6]'
                      }`}
                    >
                      <span className="text-[18px] leading-none" aria-hidden="true"><RpgIcon name={tab.icon} className="w-4 h-4" /></span>
                      <span>{tab.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums leading-none ${
                          active
                            ? 'bg-[#3b1c0a] text-[#fde68a]'
                            : 'bg-[#5c3018]/15 text-[#5c3018]'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              {outingTab === 'bank' ? (() => {
                const debtPaidPct = Math.min(100, Math.max(0, Math.round(((100000 - state.debt) / 100000) * 100)));
                const totalAssets = state.gold + state.bankDeposit;
                const nextInvTier =
                  state.investment < 5000
                    ? { target: 5000, label: '盗難防止UP・市場在庫強化' }
                    : state.investment < 20000
                      ? { target: 20000, label: '交渉成功率+5% & まとめ買いUP' }
                      : state.investment < 100000
                        ? { target: 100000, label: '交渉成功率+10% & 市場豪華化' }
                        : { target: 500000, label: '最大投資ボーナス達成間近！' };
                const invPct = Math.min(100, Math.round((state.investment / nextInvTier.target) * 100));
                return (
                <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
                  {/* Top 3 Rich Status Cards */}
                  <div className="grid grid-cols-3 gap-2 shrink-0">
                    <div className="parchment-box rounded-[10px] px-2.5 py-2 flex flex-col justify-between gap-1 border-2 border-[#3b82f6]/55 bg-gradient-to-b from-[#eff6ff] to-[#dbeafe]">
                      <div className="flex items-center justify-between text-[12px] font-black text-[#1e40af]">
                        <span>銀行預金</span>
                        <span className="text-[11px] font-bold">総資産 {totalAssets.toLocaleString()}G</span>
                      </div>
                      <div className="tabular-nums text-[22px] font-black text-[#1e3a8a] leading-tight">
                        {state.bankDeposit.toLocaleString()} <span className="text-[13px]">G</span>
                      </div>
                      <div className="text-[11px] font-bold text-[#1e40af]/85">
                        手持ち {state.gold.toLocaleString()}G ・ 利息ボーナスあり
                      </div>
                    </div>

                    <div className="parchment-box rounded-[10px] px-2.5 py-2 flex flex-col justify-between gap-1 border-2 border-[#dc2626]/55 bg-gradient-to-b from-[#fef2f2] to-[#fee2e2]">
                      <div className="flex items-center justify-between text-[12px] font-black text-[#991b1b]">
                        <span>借金残高</span>
                        <span className="text-[11px] font-black tabular-nums">
                          {state.debtPaidOff ? '完済100%' : `返済 ${debtPaidPct}%`}
                        </span>
                      </div>
                      <div className={`tabular-nums text-[22px] font-black leading-tight ${state.debtPaidOff ? 'text-[#166534]' : 'text-[#b91c1c]'}`}>
                        {state.debtPaidOff ? '完済！' : <>{state.debt.toLocaleString()} <span className="text-[13px]">G</span></>}
                      </div>
                      <div className="h-2 rounded-full bg-white/80 overflow-hidden border border-[#dc2626]/35">
                        <div
                          className={`h-full ${state.debtPaidOff ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#ef4444] to-[#f59e0b]'}`}
                          style={{ width: `${state.debtPaidOff ? 100 : debtPaidPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="parchment-box rounded-[10px] px-2.5 py-2 flex flex-col justify-between gap-1 border-2 border-[#d97706]/55 bg-gradient-to-b from-[#fffbeb] to-[#fef3c7]">
                      <div className="flex items-center justify-between text-[12px] font-black text-[#92400e]">
                        <span>街への累積投資</span>
                        <span className="text-[11px] font-bold tabular-nums">次 {nextInvTier.target.toLocaleString()}G</span>
                      </div>
                      <div className="tabular-nums text-[22px] font-black text-[#9a3412] leading-tight">
                        {state.investment.toLocaleString()} <span className="text-[13px]">G</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 h-2 rounded-full bg-white/80 overflow-hidden border border-[#d97706]/35">
                          <div className="h-full bg-gradient-to-r from-[#f59e0b] to-[#d97706]" style={{ width: `${invPct}%` }} />
                        </div>
                        <span className="text-[10.5px] font-extrabold text-[#92400e] truncate max-w-[58%]">
                          {nextInvTier.label}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Full-Height 2-Column Action Area */}
                  <div className="flex-1 min-h-0 grid grid-cols-2 gap-2">
                    {/* Left Column: Deposit/Withdraw + Debt Repayment */}
                    <div className="flex flex-col gap-2 min-h-0">
                      <div className="parchment-box rounded-[10px] px-3 py-2 flex-1 flex flex-col justify-between gap-1.5 border-2 border-[#3b82f6]/35 min-h-0">
                        <div className="flex items-center justify-between shrink-0">
                          <span className="text-[15px] leading-tight font-black text-[#1e3a8a]"><RpgIcon name="coin" className="w-4 h-4 mr-1" />預入・引出</span>
                          <span className="text-[11.5px] font-bold text-[#6e4526]">安全に資金を保管</span>
                        </div>
                        <div className="flex-1 flex flex-col justify-center gap-2">
                          <div className="flex flex-col gap-1">
                            <span className="text-[12px] font-extrabold text-[#1e40af]">預け入れ（手持ち → 銀行）</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button type="button" disabled={!marketBankOpen || state.gold < 1000} onClick={() => onDeposit(1000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">1,000 G</button>
                              <button type="button" disabled={!marketBankOpen || state.gold < 5000} onClick={() => onDeposit(5000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">5,000 G</button>
                              <button type="button" disabled={!marketBankOpen || state.gold <= 0} onClick={() => onDeposit(state.gold)} className="parchment-pill-btn is-active py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">全額預入</button>
                            </div>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[12px] font-extrabold text-[#5a3316]">引き出し（銀行 → 手持ち）</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button type="button" disabled={!marketBankOpen || state.bankDeposit < 1000} onClick={() => onWithdraw(1000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">1,000 G</button>
                              <button type="button" disabled={!marketBankOpen || state.bankDeposit < 5000} onClick={() => onWithdraw(5000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">5,000 G</button>
                              <button type="button" disabled={!marketBankOpen || state.bankDeposit <= 0} onClick={() => onWithdraw(state.bankDeposit)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">全額引出</button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="parchment-box rounded-[10px] px-3 py-2 flex flex-col justify-between gap-1.5 border-2 border-[#dc2626]/40 shrink-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[15px] leading-tight font-black text-[#8c1d18]"><RpgIcon name="bank" className="w-4 h-4 mr-1" />借金返済</span>
                          <span className="text-[11.5px] font-bold text-[#7c2d12]">
                            {state.debtPaidOff ? '完済おめでとう！' : `完済まで ${state.debt.toLocaleString()}G`}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button type="button" disabled={!marketBankOpen || state.debt <= 0 || state.gold < 1000} onClick={() => onRepayDebt(1000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">1,000 G</button>
                          <button type="button" disabled={!marketBankOpen || state.debt <= 0 || state.gold < 10000} onClick={() => onRepayDebt(10000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">10,000 G</button>
                          <button
                            type="button"
                            disabled={!marketBankOpen || state.debt <= 0 || state.gold < state.debt}
                            onClick={() => onRepayDebt(state.debt)}
                            className="parchment-pill-btn is-active py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40"
                          >
                            全額返済
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Town Investment + Newspaper & Lottery */}
                    <div className="flex flex-col gap-2 min-h-0">
                      <div className="parchment-box rounded-[10px] px-3 py-2 flex-1 flex flex-col justify-between gap-1.5 border-2 border-[#d97706]/40 min-h-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[15px] leading-tight font-black text-[#9a3412]"><RpgIcon name="bank" className="w-4 h-4 mr-1" />街への投資</span>
                          <span className="text-[11.5px] font-bold text-[#6e4526]">街の発展で店が繁盛！</span>
                        </div>
                        <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#d6b685] px-2 py-1.5 text-[11.5px] font-bold text-[#5a3316] flex flex-col gap-0.5 leading-tight">
                          <div className="flex items-center justify-between">
                            <span>• 5,000G〜</span>
                            <span className="text-[#92400e]">盗難率低下 & 市場在庫強化</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>• 20,000G〜</span>
                            <span className="text-[#92400e]">価格交渉成功率 +5% & まとめ買い</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>• 100,000G〜</span>
                            <span className="text-[#92400e]">交渉成功率 +10% & 富裕客増加</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button type="button" disabled={!marketBankOpen || state.gold < 1000} onClick={() => onInvest(1000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">1,000 G</button>
                          <button type="button" disabled={!marketBankOpen || state.gold < 5000} onClick={() => onInvest(5000)} className="parchment-pill-btn py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">5,000 G</button>
                          <button type="button" disabled={!marketBankOpen || state.gold < 20000} onClick={() => onInvest(20000)} className="parchment-pill-btn is-active py-1.5 text-[13.5px] font-black cursor-pointer disabled:opacity-40">20,000 G</button>
                        </div>
                      </div>

                      <div className="parchment-box rounded-[10px] px-3 py-2 flex flex-col gap-1.5 border-2 border-[#8c5a2b]/55 shrink-0">
                        <span className="text-[15px] leading-tight font-black text-[#3b1c0a]">新聞契約・宝くじ</span>
                        {(() => {
                          const qty = getNewspaperDailyQty(state);
                          const dailyCost = getNewspaperDailyCost(state);
                          const daysLeft = state.newspaperContractDaysLeft ?? 0;
                          const canCancel = canCancelNewspaper(state);
                          return (
                            <div className="flex items-center justify-between gap-2 rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2.5 py-1.5">
                              <div className="min-w-0">
                                <div className="text-[13px] font-black text-[#2c1509] leading-tight">イシュワルド新聞</div>
                                <div className="text-[11px] font-bold text-[#6e4526] leading-tight">
                                  {state.newspaperSubscribed
                                    ? `毎朝${qty}部（1日${dailyCost.toLocaleString()}G・残${daysLeft}日・部数変更不可・翌朝廃棄）`
                                    : '新聞社からの案内時のみ1ヵ月契約可（市場販売なし・翌朝廃棄）'}
                                </div>
                              </div>
                              {state.newspaperSubscribed ? (
                                canCancel ? (
                                  <button
                                    type="button"
                                    onClick={onCancelNewspaper}
                                    title={`資金が1日分(${dailyCost.toLocaleString()}G)未満のため中途解約できます`}
                                    className="px-2.5 py-1 rounded-[5px] border-2 border-[#991b1b] bg-[#dc2626] text-white text-[12px] font-black cursor-pointer shrink-0 hover:brightness-110 whitespace-nowrap"
                                  >
                                    解約する
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled
                                    title={`1ヵ月契約中は原則解約できません（資金が1日分 ${dailyCost.toLocaleString()}G 未満のときのみ解約可）`}
                                    className="px-2.5 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[11.5px] font-bold shrink-0 cursor-not-allowed select-none whitespace-nowrap"
                                  >
                                    契約中(残{daysLeft}日)
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  title="こちらからは自由に契約できません。新聞社からの案内をお待ちください。"
                                  className="px-2.5 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[11.5px] font-bold shrink-0 cursor-not-allowed select-none whitespace-nowrap"
                                >
                                  案内待ち
                                </button>
                              )}
                            </div>
                          );
                        })()}
                        <div className="flex items-center justify-between gap-2 rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2.5 py-1.5">
                          <div className="min-w-0">
                            <div className="text-[13px] font-black text-[#2c1509] leading-tight">月末ジャンボ宝くじ</div>
                            <div className="text-[11px] font-bold text-[#6e4526] leading-tight">
                              {state.hasLotteryTicket
                                ? '今月分を購入済み（30日抽選・残券無効）'
                                : state.day === 29
                                  ? '本日29日限定発売！500G（30日抽選・期限1日）'
                                  : '毎月29日のみ販売（30日抽選・残券無効）'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={state.day !== 29 || state.hasLotteryTicket || state.gold < 500}
                            onClick={onBuyLottery}
                            className="parchment-pill-btn is-active px-3 py-1 text-[12.5px] font-black cursor-pointer shrink-0 disabled:opacity-45"
                          >
                            {state.hasLotteryTicket ? '購入済' : '500G購入'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })() : outingTab === 'daiku' ? (() => {
                const synthesizedSet = new Set(state.synthesizedItemIds ?? []);
                const emptyShelfCount = state.shelfSlots
                  .slice(0, state.shelfCount)
                  .filter((id) => id === null).length;
                const totalAutoCap = Array.from({ length: autoProcessSlots }).reduce<number>(
                  (sum, _, i) => sum + getAutoProcessSlotCap(state, i),
                  0
                );
                const shelfPct = Math.min(100, (state.shelfCount / MAX_SHELF_SLOTS) * 100);
                const invPct = Math.min(100, (usedInventory / Math.max(1, state.maxInventory)) * 100);
                const typePct = Math.min(100, (usedItemTypes / Math.max(1, maxItemTypes)) * 100);
                return (
                <div
                  className="flex-1 min-h-0 grid grid-cols-[minmax(0,44fr)_minmax(0,56fr)] gap-2.5 overflow-hidden"
                  data-testid="daiku-layout"
                >
                  {/* Left Column: 3 Equal-Height Shop Facility Cards */}
                  <div className="grid grid-rows-3 gap-2 min-h-0 h-full" data-testid="daiku-shop-col">
                    {/* 1. Shelves */}
                    <div className="parchment-box rounded-[10px] px-3 py-2.5 flex flex-col justify-between gap-1.5 border-2 border-[#b45309]/60 min-h-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-[34px] h-[34px] rounded-[8px] bg-[#fef3c7] border border-[#d97706] flex items-center justify-center shrink-0 shadow-sm">
                            <RpgIcon name="shelf" className="w-5 h-5" />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[15.5px] font-black text-[#2c1509] whitespace-nowrap leading-tight">
                              売り棚を増設
                            </span>
                            <span className="px-1.5 py-[2px] rounded-full bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap">
                              +1棚
                            </span>
                          </div>
                        </div>
                        <div className="tabular-nums whitespace-nowrap shrink-0 leading-none">
                          <span className="text-[18px] font-black text-[#92400e]">{state.shelfCount}</span>
                          <span className="text-[12px] font-extrabold text-[#6e4526]"> / {MAX_SHELF_SLOTS} 棚</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="h-2.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400"
                            style={{ width: `${shelfPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#6e4526] tabular-nums leading-none">
                          <span>空き棚 {emptyShelfCount}棚</span>
                          <span>{state.shelfCount >= MAX_SHELF_SLOTS ? '最大' : `次 ${state.shelfCount + 1}棚`}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={state.shelfCount >= MAX_SHELF_SLOTS || !carpenterAnimalOpen || state.gold < nextShelfCost}
                        onClick={onExpandShelf}
                        className="h-[36px] parchment-pill-btn is-active text-[13.5px] font-black tabular-nums cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {state.shelfCount >= MAX_SHELF_SLOTS
                          ? '最大まで増設済み'
                          : `${nextShelfCost.toLocaleString()} G で増設`}
                      </button>
                    </div>

                    {/* 2. Warehouse Capacity */}
                    <div className="parchment-box rounded-[10px] px-3 py-2.5 flex flex-col justify-between gap-1.5 border-2 border-[#0284c7]/55 min-h-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-[34px] h-[34px] rounded-[8px] bg-[#e0f2fe] border border-[#0284c7] flex items-center justify-center shrink-0 shadow-sm">
                            <RpgIcon name="crate" className="w-5 h-5" />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[15.5px] font-black text-[#2c1509] whitespace-nowrap leading-tight">
                              倉庫容量を拡張
                            </span>
                            <span className="px-1.5 py-[2px] rounded-full bg-[#e0f2fe] border border-[#0284c7] text-[#075985] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap">
                              +50個
                            </span>
                          </div>
                        </div>
                        <div className="tabular-nums whitespace-nowrap shrink-0 leading-none">
                          <span className="text-[18px] font-black text-[#075985]">{state.maxInventory.toLocaleString()}</span>
                          <span className="text-[12px] font-extrabold text-[#6e4526]"> 個</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="h-2.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-cyan-400"
                            style={{ width: `${invPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#6e4526] tabular-nums leading-none">
                          <span>使用 {usedInventory.toLocaleString()}個</span>
                          <span>空き {freeInventory.toLocaleString()}個</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!carpenterAnimalOpen || state.gold < nextInventoryCost}
                        onClick={onExpandInventory}
                        className="h-[36px] parchment-pill-btn is-active text-[13.5px] font-black tabular-nums cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {`${nextInventoryCost.toLocaleString()} G で拡張（→ ${(state.maxInventory + 50).toLocaleString()}個）`}
                      </button>
                    </div>

                    {/* 3. Warehouse Item Types */}
                    <div className="parchment-box rounded-[10px] px-3 py-2.5 flex flex-col justify-between gap-1.5 border-2 border-[#4f46e5]/55 min-h-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-[34px] h-[34px] rounded-[8px] bg-[#e0e7ff] border border-[#4f46e5] flex items-center justify-center shrink-0 shadow-sm">
                            <RpgIcon name="clipboard" className="w-5 h-5" />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[15.5px] font-black text-[#2c1509] whitespace-nowrap leading-tight">
                              保管種類枠を拡張
                            </span>
                            <span className="px-1.5 py-[2px] rounded-full bg-[#e0e7ff] border border-[#4f46e5] text-[#3730a3] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap">
                              +2種
                            </span>
                          </div>
                        </div>
                        <div className="tabular-nums whitespace-nowrap shrink-0 leading-none">
                          <span className="text-[18px] font-black text-[#3730a3]">{maxItemTypes}</span>
                          <span className="text-[12px] font-extrabold text-[#6e4526]"> 種</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="h-2.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-violet-400"
                            style={{ width: `${typePct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#6e4526] tabular-nums leading-none">
                          <span>使用 {usedItemTypes}種</span>
                          <span>空き {Math.max(0, maxItemTypes - usedItemTypes)}種</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!carpenterAnimalOpen || state.gold < nextItemTypesCost}
                        onClick={onExpandItemTypes}
                        className="h-[36px] parchment-pill-btn is-active text-[13.5px] font-black tabular-nums cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {`${nextItemTypesCost.toLocaleString()} G で拡張（→ ${maxItemTypes + 2}種）`}
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Full-Height 5-Row 自動加工 増築 Panel */}
                  <div
                    className="parchment-box rounded-[10px] border-[2.5px] border-[#6d28d9]/60 flex flex-col overflow-hidden h-full min-h-0"
                    data-testid="daiku-auto-col"
                  >
                    {/* Header Bar */}
                    <div className="shrink-0 px-3 py-2 bg-gradient-to-b from-[#3b1c6e] to-[#28124d] border-b-2 border-[#c4b5fd]/60 flex items-center justify-between gap-2 text-[#fdf4ff]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <RpgIcon name="alchemy" className="w-4 h-4 shrink-0" />
                        <span className="text-[15.5px] font-black tracking-wide whitespace-nowrap">
                          自動加工 増築
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span className="px-2 py-0.5 rounded-full bg-[#fde047] text-[#1e1b4b] text-[11px] font-black leading-none whitespace-nowrap">
                          {autoProcessSlots} / {MAX_AUTO_PROCESS_SLOTS} 枠
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/30 text-[#f5f3ff] text-[11px] font-black leading-none whitespace-nowrap">
                          合計上限 {totalAutoCap}個
                        </span>
                      </div>
                    </div>

                    {/* All 5 Slot Rows Visible Simultaneously */}
                    <div className="flex-1 min-h-0 p-2 grid grid-rows-5 gap-1.5 overflow-hidden">
                      {Array.from({ length: MAX_AUTO_PROCESS_SLOTS }).map((_, slotIdx) => {
                        if (slotIdx < autoProcessSlots) {
                          const cap = getAutoProcessSlotCap(state, slotIdx);
                          const isMax = cap >= AUTO_PROCESS_SLOT_CAP_MAX;
                          const capCost = getExpandAutoProcessSlotCapCost(cap);
                          const regId = state.autoProcessItemIds?.[slotIdx];
                          const regDef = regId !== undefined ? SPEC_ITEM_MAP[regId] : null;
                          const outDef =
                            regDef && regDef.processingOutputId !== null
                              ? SPEC_ITEM_MAP[regDef.processingOutputId]
                              : null;
                          const isRevealed = Boolean(outDef && synthesizedSet.has(outDef.id));
                          const displayName = regDef
                            ? isRevealed && outDef
                              ? outDef.name
                              : `${regDef.name} → ？？？`
                            : '空枠（未登録）';
                          const displayIcon = regDef
                            ? isRevealed && outDef
                              ? outDef.icon
                              : regDef.icon
                            : null;
                          return (
                            <div
                              key={slotIdx}
                              data-testid={`daiku-slot-row-${slotIdx}`}
                              className="rounded-[8px] bg-[#fffaf0] border-[1.5px] border-[#c4b5fd] px-2.5 py-1 flex items-center gap-2 min-w-0 h-full shadow-sm"
                            >
                              <span className="bg-[#1e3a5f] text-[#fef08a] text-[11px] font-black px-1.5 py-0.5 rounded shrink-0 leading-none whitespace-nowrap">
                                枠{slotIdx + 1}
                              </span>
                              <div className="w-[34px] h-[34px] rounded-[6px] bg-[#f7edd9] border border-[#c69a58] flex items-center justify-center shrink-0">
                                {displayIcon ? (
                                  <img
                                    src={displayIcon}
                                    alt=""
                                    className="item-pixel w-[28px] h-[28px] object-contain select-none"
                                    draggable={false}
                                  />
                                ) : (
                                  <RpgIcon name="alchemy" className="w-4 h-4 opacity-45" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                                <div className="flex items-center justify-between gap-1.5 min-w-0">
                                  <span className="text-[13.5px] font-black text-[#2c1509] truncate leading-tight">
                                    {displayName}
                                  </span>
                                  <span className="text-[12px] font-black text-[#581c87] tabular-nums shrink-0 whitespace-nowrap leading-none">
                                    {cap}
                                    <span className="text-[10px] font-bold text-[#7e22ce]/80">
                                      /{AUTO_PROCESS_SLOT_CAP_MAX}個
                                    </span>
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[#ede9fe] border border-[#c4b5fd] overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#7c3aed] to-[#a855f7]"
                                    style={{ width: `${Math.min(100, (cap / AUTO_PROCESS_SLOT_CAP_MAX) * 100)}%` }}
                                  />
                                </div>
                              </div>
                              <div className="shrink-0">
                                {isMax ? (
                                  <div className="w-[116px] h-[38px] rounded-[9px] bg-[#dcfce7] border border-[#16a34a] text-[#166534] text-[12px] font-black flex items-center justify-center gap-1 whitespace-nowrap">
                                    <RpgIcon name="check" className="w-3.5 h-3.5 shrink-0" />
                                    <span>上限 MAX</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`daiku-slot-cap-${slotIdx}`}
                                    disabled={!carpenterAnimalOpen || state.gold < capCost}
                                    onClick={() => onExpandAutoProcessSlotCap(slotIdx)}
                                    className="parchment-pill-btn is-active w-[116px] h-[38px] px-1.5 rounded-[9px] flex flex-col items-center justify-center leading-tight cursor-pointer shrink-0 disabled:opacity-45 tabular-nums whitespace-nowrap"
                                  >
                                    <span className="text-[10.5px] font-black text-[#581c87]">
                                      +{AUTO_PROCESS_SLOT_CAP_STEP}個 (→{cap + AUTO_PROCESS_SLOT_CAP_STEP})
                                    </span>
                                    <span className="text-[12.5px] font-black text-[#2c1509]">
                                      {capCost.toLocaleString()} G
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }

                        const isNextUnlock = slotIdx === autoProcessSlots;
                        return (
                          <div
                            key={slotIdx}
                            data-testid={`daiku-slot-row-${slotIdx}`}
                            className="rounded-[8px] bg-[#eadac0]/70 border border-dashed border-[#a88255] px-2.5 flex items-center justify-between gap-2 min-w-0 h-full"
                          >
                            <div className="flex items-center gap-2 min-w-0 text-[#6e4526]">
                              <span className="bg-[#a88255]/35 text-[#5a3316] text-[11px] font-black px-1.5 py-0.5 rounded shrink-0 leading-none whitespace-nowrap">
                                枠{slotIdx + 1}
                              </span>
                              <RpgIcon name="lock" className="w-3.5 h-3.5 shrink-0 opacity-75" />
                              <span className="text-[13px] font-extrabold whitespace-nowrap">未解放</span>
                            </div>
                            {isNextUnlock ? (
                              <span className="bg-[#f3e8ff] border border-[#c084fc] text-[#6b21a8] text-[10.5px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                次に解放・初期10個
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold text-[#8c6239] whitespace-nowrap shrink-0">
                                枠{slotIdx}解放後
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Footer Button */}
                    <div className="shrink-0 px-2 pb-2 pt-0.5">
                      {autoProcessSlots < MAX_AUTO_PROCESS_SLOTS ? (
                        <button
                          type="button"
                          data-testid="daiku-expand-auto-slot"
                          disabled={!carpenterAnimalOpen || state.gold < nextAutoSlotCost}
                          onClick={onExpandAutoProcessSlots}
                          className="h-[38px] parchment-pill-btn is-active w-full text-[14px] font-black cursor-pointer disabled:opacity-45 tabular-nums whitespace-nowrap"
                        >
                          {`＋ 枠${autoProcessSlots + 1} を増設する（${nextAutoSlotCost.toLocaleString()} G）`}
                        </button>
                      ) : (
                        <div className="h-[34px] rounded-[8px] bg-[#f3e8ff] border border-[#a855f7]/60 text-[#581c87] text-[12.5px] font-black flex items-center justify-center gap-1.5">
                          <RpgIcon name="check" className="w-3.5 h-3.5 shrink-0" />
                          <span>全{MAX_AUTO_PROCESS_SLOTS}枠 解放済み</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                );
              })() : (
                <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
                  <div className="rounded-[7px] bg-[#f5e6ca]/85 border border-[#c9a374] px-3 py-1.5 text-[12.5px] font-bold text-[#5a3316] flex items-center justify-between gap-2 shrink-0">
                    <span>動物を迎えると毎朝自動でアイテム生産・防犯・集客ボーナスが得られます！（特殊管理でON/OFF切替可）</span>
                    <span className="font-black text-[#3b1c0a] tabular-nums whitespace-nowrap">
                      合計 {totalAnimals}頭飼育中
                    </span>
                  </div>
                  <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-2">
                    {ANIMAL_DEFS.map((animal) => {
                      const count = state.animals[animal.id] ?? 0;
                      const meta = ANIMAL_META[animal.id];
                      const canAfford = state.gold >= animal.price;
                      return (
                        <div
                          key={animal.id}
                          className={`parchment-box rounded-[10px] px-3 py-2 flex items-center gap-3 min-w-0 h-full border-2 ${meta.borderClass}`}
                        >
                          <div className={`w-[58px] h-[58px] rounded-[10px] border-2 ${meta.borderClass} ${meta.bgClass} flex items-center justify-center shrink-0 shadow-sm`}>
                            <AnimalIcon id={animal.id} className="w-12 h-12" />
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[16.5px] font-black truncate text-[#2c1509] leading-tight">
                                {animal.name}
                              </span>
                              <span className="px-2 py-[1px] rounded-full bg-[#3b1c0a] text-[#fde68a] text-[11px] font-black tabular-nums shrink-0 leading-tight">
                                {count}頭
                              </span>
                              <span className={`px-1.5 py-[1px] rounded border text-[10.5px] font-extrabold leading-tight shrink-0 ${meta.tagClass}`}>
                                {meta.tag}
                              </span>
                            </div>
                            <p className="m-0 text-[12px] font-bold text-[#5a3316] leading-snug line-clamp-1">
                              {animal.effectText}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!carpenterAnimalOpen || !canAfford}
                            onClick={() => onBuyAnimal(animal.id)}
                            className="parchment-pill-btn is-active px-3.5 py-2 text-[13.5px] font-black whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-45 tabular-nums flex flex-col items-center leading-tight"
                          >
                            <span>{animal.price.toLocaleString()} G</span>
                            <span className="text-[10px] font-extrabold opacity-80">迎える</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : viewMode === 'special' ? (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              '特殊管理',
              <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/25 text-amber-100 text-[12px] font-bold whitespace-nowrap">
                執事ルヴェル・動物ON/OFF
              </span>
            )}
            <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-2 overflow-y-auto">
            {/* Shop Cleanliness & Cleaning Mechanics Card (Original Lemuore rules!) */}
            <div className="parchment-box rounded-[10px] p-2.5 flex flex-col gap-1.5 border-2 border-[#059669]/55 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[15.5px] font-black text-[#2c1509] inline-flex items-center gap-1">
                    <RpgIcon name="broom" className="w-4 h-4 shrink-0" />
                    お店の清潔さ＆お掃除
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11.5px] font-black tabular-nums ${
                      state.dirt >= 50
                        ? 'bg-[#fee2e2] text-[#991b1b]'
                        : state.dirt >= 25
                          ? 'bg-[#fef3c7] text-[#92400e]'
                          : 'bg-[#dcfce7] text-[#166534]'
                    }`}
                  >
                    汚れ {state.dirt} / 100（魅力-{Math.floor(state.dirt / 2)}）
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-black whitespace-nowrap ${
                      (state.monthlyCleanAwardEligible ?? true) && state.dirt < 25
                        ? 'bg-[#e0f2fe] border border-[#0284c7] text-[#075985]'
                        : 'bg-[#f3f4f6] border border-[#9ca3af] text-[#6b7280]'
                    }`}
                    title="1日〜29日のあいだ汚れ25未満をキープすると月末に清掃賞でティコのLvが+1！"
                  >
                    {(state.monthlyCleanAwardEligible ?? true) && state.dirt < 25
                      ? '清掃賞キープ中(月末Lv+1)'
                      : '清掃賞(今月対象外)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onCleanDirt}
                  className="parchment-pill-btn is-active px-4 py-1 text-[13px] font-black cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  <RpgIcon name="broom" className="w-3.5 h-3.5" />
                  今すぐ掃除 (HP-5)
                </button>
              </div>
              <div className="h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                <div
                  className={`h-full transition-all duration-300 ${
                    state.dirt >= 50 ? 'bg-rose-500' : state.dirt >= 25 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, state.dirt)}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-bold text-[#4a2410] leading-tight">
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>汚れの増え方</strong>：普通客5人で+1／旅人(冒険者)は3倍汚れます
                </div>
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>ルヴェル掃除</strong>：毎晩 汚れを20%減(最低-3)
                </div>
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>ホウキ兎({state.animals.broom_rabbit ?? 0}頭)</strong>：毎朝 1頭で汚れ-2〜3
                </div>
              </div>
            </div>

            <div className="parchment-box rounded-[10px] p-2.5 flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[15.5px] font-black text-[#2c1509]"><RpgIcon name="hat" className="w-4 h-4 mr-1" />執事ルヴェルの毎晩のお仕事</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'お休み' },
                    { id: 'clean', label: '掃除(汚20%減)' },
                    { id: 'attract', label: '客寄(人+4)' },
                    { id: 'rest', label: '労い(名+1)' },
                    { id: 'develop', label: '研究(EXP+10)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetRuveruTask(opt.id)}
                    className={`parchment-pill-btn py-2 px-1.5 text-[13.5px] font-extrabold cursor-pointer ${
                      (state.ruveruTask ?? 'none') === opt.id ? 'is-active' : ''
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col gap-1.5">
              <div className="text-[14px] font-black text-[#2c1509] px-0.5 shrink-0">
                牧場の動物たち（毎朝の生産ON/OFF）
              </div>
              <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-2">
                {ANIMAL_DEFS.map((animal) => {
                  const count = state.animals[animal.id] ?? 0;
                  const isActive = state.animalActive?.[animal.id] ?? true;
                  const meta = ANIMAL_META[animal.id];
                  return (
                    <div
                      key={animal.id}
                      className={`parchment-box rounded-[9px] px-2.5 py-1.5 flex items-center gap-2.5 min-w-0 h-full border-2 ${
                        isActive ? meta.borderClass : 'border-[#8a7558]/50 opacity-75'
                      }`}
                    >
                      <div className={`w-[44px] h-[44px] rounded-[8px] border-2 ${meta.borderClass} ${meta.bgClass} flex items-center justify-center shrink-0`}>
                        <AnimalIcon id={animal.id} className="w-9 h-9" />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
                        <div className="text-[15px] font-black leading-tight truncate">
                          {animal.name} <span className="text-[#6e4526] text-[12.5px]">({count}頭)</span>
                        </div>
                        <span className={`self-start px-1.5 py-[1px] rounded border text-[10px] font-extrabold leading-tight ${meta.tagClass}`}>
                          {meta.tag}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleAnimalActive(animal.id)}
                        className={`parchment-pill-btn px-3.5 py-1.5 text-[13.5px] font-black cursor-pointer shrink-0 ${
                          isActive ? 'is-active' : 'opacity-65'
                        }`}
                      >
                        {isActive ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            </div>
          </div>
        ) : viewMode === 'settings' ? (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              settingsTab === 'settings'
                ? '設定'
                : settingsTab === 'info'
                  ? 'お店の情報'
                  : '図鑑',
              <div className="flex items-center gap-1 ml-1">
                {(
                  [
                    { id: 'settings', label: '設定' },
                    { id: 'info', label: '情報' },
                    { id: 'encyclopedia', label: `図鑑(${discoveredItems.length}/${SPEC_ITEMS.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playSfx('tab', state.soundEnabled);
                      setSettingsTab(tab.id);
                    }}
                    className={`px-2.5 py-1 rounded-[6px] border text-[12.5px] font-black leading-none cursor-pointer transition-all whitespace-nowrap ${
                      settingsTab === tab.id
                        ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509]'
                        : 'bg-[#2a1306] border-[#9a6736]/70 text-amber-100/90 hover:brightness-115'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-2 overflow-y-auto">

            {settingsTab === 'settings' ? (
              <div className="flex flex-col gap-2">
                {(() => {
                  const soundOn = state.soundEnabled ?? true;
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[15.5px] font-bold">営業スピード / 効果音</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onToggleSpeed}
                          title="タップで進行速度を切替（×1 / ×2 / ×3 / ×4）"
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer tabular-nums whitespace-nowrap ${
                            state.speed > 1 ? 'is-active' : ''
                          }`}
                        >
                          {state.speed === 1
                            ? '通常 ×1'
                            : state.speed === 2
                              ? '高速 ×2'
                              : state.speed === 3
                                ? '超速 ×3'
                                : '最速 ×4'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSound();
                          }}
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                            soundOn ? 'is-active' : 'opacity-75'
                          }`}
                        >
                          {soundOn ? '効果音: ON' : '効果音: OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSaleSfxPreview(state.saleSfxPattern ?? 1);
                          }}
                          className="parchment-pill-btn px-2.5 py-1 text-[13px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                          title="選択中の売却効果音をテスト再生"
                        >
                          <RpgIcon name="bell" className="w-3.5 h-3.5" />
                          <span>試聴</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const currentPatId = state.saleSfxPattern ?? 1;
                  const activePat =
                    SALE_SFX_PATTERNS.find((p) => p.id === currentPatId) ?? SALE_SFX_PATTERNS[0];
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[14.5px] font-black text-[#2c1509] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                          <RpgIcon name="bell" className="w-4 h-4" />
                          <span>商品売却の効果音（タップで試聴＆切替）</span>
                        </span>
                        <span className="text-[11.5px] font-bold text-[#7c3d0c] truncate">
                          選択中: {activePat.id}. {activePat.shortName} — {activePat.desc}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {SALE_SFX_PATTERNS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSaleSfxPattern(p.id);
                            }}
                            title={p.desc}
                            className={`parchment-pill-btn px-1.5 py-1.5 text-[11.5px] font-extrabold leading-tight cursor-pointer text-center truncate tabular-nums ${
                              currentPatId === p.id ? 'is-active' : ''
                            }`}
                          >
                            {p.id}. {p.shortName}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const bgmOn = state.bgmEnabled ?? true;
                  const bgmPct = Math.round(
                    Math.min(1, Math.max(0, Number.isFinite(state.bgmVolume) ? state.bgmVolume : 0.5)) * 100
                  );
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[15.5px] font-bold">音楽 (BGM)</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBgm();
                          }}
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                            bgmOn ? 'is-active' : 'opacity-75'
                          }`}
                        >
                          {bgmOn ? 'BGM: ON' : 'BGM: OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeBgmVolume(Math.max(0, (bgmPct - 10) / 100));
                          }}
                          aria-label="音楽ボリュームを下げる"
                          className="parchment-pill-btn w-7 h-7 text-[14px] font-black cursor-pointer flex items-center justify-center leading-none"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={bgmPct}
                          onPointerDown={(e) => e.stopPropagation()}
                          onInput={(e) => onChangeBgmVolume(Number((e.target as HTMLInputElement).value) / 100)}
                          onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
                          aria-label="音楽ボリューム"
                          className={`w-28 accent-[#8b5a2b] cursor-pointer ${!bgmOn || bgmPct === 0 ? 'opacity-50' : ''}`}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeBgmVolume(Math.min(1, (bgmPct + 10) / 100));
                          }}
                          aria-label="音楽ボリュームを上げる"
                          className="parchment-pill-btn w-7 h-7 text-[14px] font-black cursor-pointer flex items-center justify-center leading-none"
                        >
                          ＋
                        </button>
                        <span
                          className={`text-[13.5px] font-extrabold tabular-nums w-11 text-right ${
                            !bgmOn || bgmPct === 0 ? 'text-[#8c5a3c]' : 'text-[#2c1509]'
                          }`}
                        >
                          {bgmPct === 0 ? '無音' : `${bgmPct}%`}
                        </span>
                      </div>
                    </div>
                  );
                })()}
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-bold">一度に加工する数</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { value: 1, label: '1個' },
                        { value: 5, label: '5個' },
                        { value: 10, label: '10個' },
                        { value: 'max', label: '全部' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => onChangeBatchSize(opt.value)}
                        className={`parchment-pill-btn px-2.5 py-1 text-[14px] font-bold cursor-pointer ${
                          state.processBatchSize === opt.value ? 'is-active' : ''
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between">
                  <span className="text-[15.5px] font-bold">店頭交渉モード</span>
                  <button
                    type="button"
                    onClick={onToggleManualNegotiation}
                    className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                      state.manualNegotiation ? 'is-active' : ''
                    }`}
                  >
                    {state.manualNegotiation ? '手動交渉' : '自動販売'}
                  </button>
                </div>
                <div className="parchment-box rounded-[8px] px-4 py-2.5 flex flex-col gap-2 bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[16px] font-black text-[#3b1c0a]">
                        <RpgIcon name="alchemy" className="w-4 h-4 mr-1" />テストプレイ（物語中盤から開始）
                      </div>
                      <div className="text-[13px] font-bold text-[#6e4526]">
                        所持金・武器・経験値アイテム・加工品・ボス挑戦直前状態をすぐ体験できます
                      </div>
                    </div>
                    {!confirmTestPlay && (
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('cursor', state.soundEnabled);
                          setConfirmTestPlay(true);
                        }}
                        className="px-4 py-2 rounded-[8px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#f59e0b] to-[#d97706] text-white text-[14.5px] font-black cursor-pointer shrink-0 shadow hover:brightness-110"
                      >
                        開始する
                      </button>
                    )}
                  </div>
                  {confirmTestPlay && (
                    <div className="pt-2 border-t border-dashed border-[#b45309]/60 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[12.5px] font-extrabold text-[#7c2d12]">
                        今の進行データがテストプレイに切り替わります（未セーブ分は失われます）。よろしいですか？
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('close', state.soundEnabled);
                            setConfirmTestPlay(false);
                          }}
                          className="parchment-pill-btn px-3 py-1.5 text-[13px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmTestPlay(false);
                            onStartTestPlay();
                            onChangeView('town');
                          }}
                          className="px-3.5 py-1.5 rounded-[8px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#dc2626] to-[#b91c1c] text-white text-[13px] font-black cursor-pointer shadow hover:brightness-110 whitespace-nowrap"
                        >
                          はい、開始する
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3 Save Slots Section */}
                <div className="parchment-box rounded-[8px] p-2.5 flex flex-col gap-2 border-2 border-[#8c5a2b]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15.5px] font-black text-[#3b1c0a]">
                      <RpgIcon name="save" className="w-4 h-4 mr-1" />セーブスロット（3枠）
                    </span>
                    <span className="text-[11.5px] font-bold text-[#6e4526]">
                      自動セーブとは別に、好きなタイミングで3箇所まで保存できます
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SAVE_SLOT_IDS.map((slot, i) => {
                      const summary = saveSlots[i];
                      const isOverwriting = confirmOverwriteSlot === slot;
                      const isDeleting = confirmDeleteSlot === slot;
                      return (
                        <div
                          key={slot}
                          className={`rounded-[8px] p-2 flex flex-col justify-between gap-1.5 border-2 min-w-0 ${
                            summary
                              ? 'bg-[#fffaf0] border-[#a87c4f]'
                              : 'bg-[#f5e6ca]/60 border-dashed border-[#b8925c]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-2 py-[1px] rounded bg-[#4a2410] text-[#fde68a] text-[11px] font-black whitespace-nowrap">
                              スロット {slot}
                            </span>
                            <span className="text-[10.5px] font-bold text-[#7c5333] tabular-nums truncate">
                              {summary ? summary.savedAt : '空き'}
                            </span>
                          </div>

                          {summary ? (
                            <div className="flex flex-col gap-0.5 text-[11.5px] font-bold text-[#3b1c0a] tabular-nums leading-snug">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-black truncate">{summary.dateLabel}</span>
                                <span className="text-[#8f3f06] font-black shrink-0">Lv{summary.level}</span>
                              </div>
                              <div className="text-[#7c3d0c] font-black">
                                {summary.gold.toLocaleString()}G
                              </div>
                              <div className="text-[11px] text-[#6e4526] flex items-center justify-between gap-1">
                                <span>棚{summary.shelfCount}/10・目標{summary.goalStage}/{SHOP_GOALS.length}</span>
                                <span className={summary.debtPaidOff ? 'text-[#166534] font-black' : ''}>
                                  {summary.debtPaidOff ? '完済!' : `借${summary.debt.toLocaleString()}G`}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-2 text-center text-[12px] font-bold text-[#7c5333]">
                              セーブデータなし
                            </div>
                          )}

                          {/* Slot Action Buttons */}
                          {isOverwriting ? (
                            <div className="rounded bg-[#fef3c7] border border-[#d97706] p-1 flex flex-col gap-1">
                              <span className="text-[10.5px] font-black text-[#92400e] text-center">上書き保存する？</span>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveSlot(slot);
                                    setConfirmOverwriteSlot(null);
                                    setSlotRefreshTick((n) => n + 1);
                                  }}
                                  className="py-0.5 rounded bg-[#d97706] text-white text-[11px] font-black cursor-pointer"
                                >
                                  はい
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmOverwriteSlot(null)}
                                  className="py-0.5 rounded bg-white border border-[#b08350] text-[#5a3316] text-[11px] font-bold cursor-pointer"
                                >
                                  戻す
                                </button>
                              </div>
                            </div>
                          ) : isDeleting ? (
                            <div className="rounded bg-[#fee2e2] border border-[#dc2626] p-1 flex flex-col gap-1">
                              <span className="text-[10.5px] font-black text-[#991b1b] text-center">本当に削除する？</span>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSlot(slot);
                                    setConfirmDeleteSlot(null);
                                    setSlotRefreshTick((n) => n + 1);
                                  }}
                                  className="py-0.5 rounded bg-[#dc2626] text-white text-[11px] font-black cursor-pointer"
                                >
                                  削除
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSlot(null)}
                                  className="py-0.5 rounded bg-white border border-[#b08350] text-[#5a3316] text-[11px] font-bold cursor-pointer"
                                >
                                  戻す
                                </button>
                              </div>
                            </div>
                          ) : summary ? (
                            <div className="grid grid-cols-[1fr_1fr_auto] gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteSlot(null);
                                  setConfirmOverwriteSlot(slot);
                                }}
                                className="parchment-pill-btn py-1 px-1 text-[11px] font-black cursor-pointer whitespace-nowrap"
                              >
                                保存
                              </button>
                              <button
                                type="button"
                                onClick={() => onLoadSlot(slot)}
                                className="parchment-pill-btn is-active py-1 px-1 text-[11px] font-black cursor-pointer whitespace-nowrap"
                              >
                                読込
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmOverwriteSlot(null);
                                  setConfirmDeleteSlot(slot);
                                }}
                                title="このスロットを削除"
                                className="parchment-pill-btn py-1 px-1.5 text-[11px] font-bold text-[#991b1b] cursor-pointer"
                              >
                                <RpgIcon name="trash" className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveSlot(slot);
                                setSlotRefreshTick((n) => n + 1);
                              }}
                              className="parchment-pill-btn is-active w-full py-1 text-[11.5px] font-black cursor-pointer"
                            >
                              <RpgIcon name="save" className="w-3.5 h-3.5 mr-0.5" />ここにセーブ
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Game Reset with Mandatory 2-Step Confirmation */}
                <div
                  className={`rounded-[8px] px-3.5 py-2.5 border-2 flex flex-col gap-2 transition-all ${
                    resetConfirmStep === 2
                      ? 'bg-[#fee2e2] border-[#b91c1c]'
                      : resetConfirmStep === 1
                        ? 'bg-[#fff7ed] border-[#ea580c]'
                        : 'parchment-box border-[#c2410c]/70'
                  }`}
                >
                  {resetConfirmStep === 0 ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-black text-[#7f1d1d]">
                          <RpgIcon name="refresh" className="w-4 h-4 mr-1" />ゲームリセット（最初からやり直す）
                        </div>
                        <div className="text-[11.5px] font-bold text-[#7c3d0c]">
                          誤操作防止のため2重確認後にリセットします（手動セーブスロット1〜3は残ります）
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('error', state.soundEnabled);
                          setResetConfirmStep(1);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] border-2 border-[#991b1b] bg-[#fff1f0] hover:bg-[#fee2e2] text-[#991b1b] text-[13px] font-black cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        リセットする
                      </button>
                    </div>
                  ) : resetConfirmStep === 1 ? (
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-black text-[#9a3412]">
                          【1/2 確認】本当に現在の進行データをリセットしますか？
                        </div>
                        <div className="text-[11.5px] font-bold text-[#7c2d12]">
                          現在: {state.year}年目 {state.month}月 {state.day}日 / Lv{state.level} / 所持金 {state.gold.toLocaleString()}G（手動スロットは消えません）
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setResetConfirmStep(0)}
                          className="parchment-pill-btn px-3 py-1.5 text-[13px] font-bold cursor-pointer"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('error', state.soundEnabled);
                            setResetConfirmStep(2);
                          }}
                          className="px-3.5 py-1.5 rounded-[7px] border-2 border-[#9a3412] bg-[#ea580c] hover:bg-[#c2410c] text-white text-[13px] font-black cursor-pointer whitespace-nowrap"
                        >
                          はい、最終確認へ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="text-[15px] font-black text-[#991b1b]">
                          【2/2 最終確認】元に戻せません！本当に最初からやり直しますか？
                        </div>
                        <div className="text-[11.5px] font-extrabold text-[#7f1d1d]">
                          残したい場合は「やっぱりやめる」を押して上のセーブスロットへ保存してください。
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setResetConfirmStep(0)}
                          className="parchment-pill-btn px-3.5 py-1.5 text-[13px] font-black cursor-pointer"
                        >
                          やっぱりやめる
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetConfirmStep(0);
                            onResetGame();
                          }}
                          className="px-4 py-1.5 rounded-[7px] border-2 border-[#450a0a] bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[13.5px] font-black cursor-pointer shadow whitespace-nowrap"
                        >
                          完全にリセットする
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : settingsTab === 'info' ? (() => {
              const goalEval = evaluateGoalProgress(state);
              const policyLabel =
                state.monthlyPolicy === 'aggressive'
                  ? '積極販売'
                  : state.monthlyPolicy === 'alchemy'
                    ? '錬金研究'
                    : state.monthlyPolicy === 'saving'
                      ? '堅実節約'
                      : '未設定';
              return (
              <div className="flex flex-col gap-2.5">
                {/* Current Goal Card (Monthly-only evaluation) */}
                <div className="parchment-box rounded-[8px] p-3 flex flex-col gap-2 border-2 border-[#b08350]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-extrabold text-[#7c3d0c]">
                        <RpgIcon name="target" className="w-4 h-4 mr-1" />現在の経営目標（{state.goalStage ?? 0}/{SHOP_GOALS.length}達成）
                      </div>
                      <div className="text-[18px] font-black text-[#3b1c0a] truncate">
                        {goalEval.allCompleted
                          ? '全8目標を完全達成！伝説のお店'
                          : `目標${goalEval.stageNumber}「${goalEval.currentGoal?.title}」`}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[12.5px] font-black shrink-0 border ${
                        goalEval.isCleared
                          ? 'bg-[#fef08a] border-[#d97706] text-[#92400e]'
                          : 'bg-[#fffaf0] border-[#c9a374] text-[#5a3316]'
                      }`}
                    >
                      {goalEval.isCleared ? '達成済（月末会議で発表）' : `達成度 ${goalEval.overallPct}%`}
                    </span>
                  </div>
                  <div className="text-[12px] font-bold text-[#7c3d0c] bg-[#fef3c7]/80 border border-[#f59e0b]/60 rounded px-2.5 py-1">
                    ※目標の達成発表・報酬受取は毎月末（30日終了時）の経営会議でまとめて行われます
                  </div>
                  {goalEval.currentGoal && (
                    <div className="flex flex-col gap-1">
                      {goalEval.conditions.map((c, idx) => (
                        <div key={idx} className="flex flex-col gap-0.5">
                          <div className="flex justify-between text-[13px] font-bold text-[#4a2610] tabular-nums">
                            <span>{c.met ? '達成 ' : '未 '}  {c.label}</span>
                            <span>
                              {c.current.toLocaleString()}{c.unit} / {c.mode === 'lte' ? `${c.target.toLocaleString()}${c.unit}以下` : `${c.target.toLocaleString()}${c.unit}`}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                            <div
                              className={`h-full ${c.met ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${c.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                      <div className="text-[12.5px] font-bold text-[#6e4526] pt-0.5">
                        達成特典：市場に {goalEval.currentGoal.marketUnlocks.map((m) => `「${m.name}」(${getMarketFairShortLabel(getGoalMarketFair(m.itemId))})`).join('・')} 追加・{goalEval.currentGoal.featureUnlocks[0]}
                      </div>
                    </div>
                  )}
                </div>

                {/* Boss Defeats & 6-Rank Processing Unlock Status */}
                <div className="parchment-box rounded-[8px] p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[13.5px] font-black text-[#3b1c0a]">
                    <span><RpgIcon name="crown" className="w-4 h-4 mr-1" />エリアボス討伐＆6段階加工ランク解放</span>
                    <span className="text-[12px] text-[#6e4526] tabular-nums">
                      討伐 {defeatedBossIds.length}/6 ・ 自動加工枠 {autoProcessSlots}/{MAX_AUTO_PROCESS_SLOTS}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['cape', 'plains', 'forest', 'mountain', 'cave', 'tower'] as const).map((areaId) => {
                      const boss = AREA_BOSS_MAP[areaId];
                      if (!boss) return null;
                      const cleared = defeatedBossIds.includes(areaId);
                      const rankText = boss.unlockRank ? `R${boss.unlockRank}加工` : '成功率+15%';
                      return (
                        <div
                          key={areaId}
                          className={`rounded-[6px] px-2 py-1 border text-[12px] font-bold flex items-center justify-between gap-1 ${
                            cleared
                              ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
                              : 'bg-[#f5e9d4] border-[#c9a374] text-[#6e4526]'
                          }`}
                        >
                          <span className="truncate">{cleared ? '制覇 ' : '未 '} {boss.areaName}</span>
                          <span className="text-[10.5px] font-black shrink-0">{rankText}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="parchment-box rounded-[8px] p-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[14.5px] font-bold">
                  <div className="flex justify-between"><span>現在Lv / EXP</span><span className="tabular-nums">Lv{state.level} ({state.exp}/100)</span></div>
                  <div className="flex justify-between"><span>借金残高</span><span className="tabular-nums text-[#8c1d18]">{state.debt.toLocaleString()} G</span></div>
                  <div className="flex justify-between"><span>銀行預金</span><span className="tabular-nums">{state.bankDeposit.toLocaleString()} G</span></div>
                  <div className="flex justify-between"><span>現在の経営方針</span><span className="tabular-nums">{policyLabel}</span></div>
                  <div className="flex justify-between"><span>HP / 汚れ</span><span className="tabular-nums">{state.hp}/{state.maxHp} ・ 汚れ{state.dirt}</span></div>
                  <div className="flex justify-between"><span>在庫容量</span><span className="tabular-nums">{usedInventory} / {state.maxInventory}</span></div>
                  <div className="flex justify-between"><span>名声 / 技術</span><span className="tabular-nums">{state.fame} / {state.tech}</span></div>
                  <div className="flex justify-between"><span>人気 / 客層</span><span className="tabular-nums">{state.popularity} / {state.hinpu}</span></div>
                  <div className="flex justify-between"><span>店舗属性</span><span className="tabular-nums">薬{storeAttrs.medicine} 食{storeAttrs.food} 生{storeAttrs.life} 名{storeAttrs.specialty}</span></div>
                  <div className="flex justify-between"><span>ギルドP / 累計売上</span><span className="tabular-nums">{state.guildPoints ?? 0}P / {state.totalEarnedGold.toLocaleString()}G</span></div>
                </div>
              </div>
              );
            })() : (
              <div className="flex flex-col gap-1.5 flex-1 min-h-0">
                <div className="flex items-center justify-between gap-1 shrink-0 flex-wrap">
                  <div className="flex gap-1 flex-wrap">
                    {(['全て', '薬品', '食品', '生活用品', '名産品', '武器', '再仕入可'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setEncCategory(cat);
                          setEncPage(0);
                        }}
                        className={`parchment-pill-btn px-2 py-0.5 text-[12.5px] font-bold cursor-pointer whitespace-nowrap ${
                          encCategory === cat ? 'is-active' : ''
                        }`}
                      >
                        {cat === '再仕入可' ? `再仕入可(${repurchasableEncCount})` : cat}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[13px] font-bold shrink-0">
                    <button type="button" onClick={() => setEncPage((p) => (p - 1 + encTotalPages) % encTotalPages)} className="parchment-pill-btn px-2 py-0.5 cursor-pointer">‹ 前</button>
                    <span className="tabular-nums">{safeEncPage + 1} / {encTotalPages}</span>
                    <button type="button" onClick={() => setEncPage((p) => (p + 1) % encTotalPages)} className="parchment-pill-btn px-2 py-0.5 cursor-pointer">次 ›</button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-bold text-[#5c3018] shrink-0">
                  <span className="truncate">累計100個販売で自動仕入れ解放・累計999個販売で図鑑からいつでも再仕入れ可能</span>
                  <span className="tabular-nums whitespace-nowrap shrink-0">倉庫 {usedInventory}/{state.maxInventory}・{usedItemTypes}/{maxItemTypes}種</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 flex-1 overflow-y-auto pr-1 content-start">
                  {encPageItems.length === 0 ? (
                    <div className="col-span-3 parchment-box rounded-[8px] px-4 py-6 text-center text-[13.5px] font-bold text-[#6e4526]">
                      {encCategory === '再仕入可'
                        ? `累計${ENCYCLOPEDIA_BUY_UNLOCK_SOLD}個以上販売した商品がまだありません。`
                        : '該当する商品がありません。'}
                    </div>
                  ) : (
                    encPageItems.map((it) => {
                      const effDef = getEffectiveItemDef(state, it.id) ?? it;
                      const sold = state.soldCounts[it.id] ?? 0;
                      const found = discoveredItems.includes(it.id) || sold > 0;
                      const canRepurchase = sold >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD;
                      const canAutoBySales = sold >= AUTO_RESTOCK_UNLOCK_SOLD;
                      const unitCost = canRepurchase ? getDirectWholesaleUnitPrice(state, it.id) : 0;
                      const stock = state.inventory[it.id] ?? 0;
                      const freeSpace = getFreeInventory(state);
                      const typeOk = canHoldItemType(state, it.id);
                      const canBuy1 = typeOk && freeSpace >= 1 && state.gold >= unitCost;
                      const canBuy10 = typeOk && freeSpace >= 1 && state.gold >= unitCost * Math.min(10, freeSpace);
                      const canBuyMax = typeOk && freeSpace >= 1 && state.gold >= unitCost;
                      return (
                        <div
                          key={it.id}
                          className={`parchment-box rounded-[7px] px-2.5 py-1.5 flex flex-col justify-between gap-1 min-w-0 ${
                            found ? '' : 'opacity-60'
                          } ${canRepurchase ? 'border-[#c88a2b] bg-[#fffaf0]' : ''}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img src={effDef.icon} alt="" className={`pixel-art w-8 h-8 object-contain shrink-0 ${found ? '' : 'brightness-0 opacity-40'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex justify-between items-center gap-1 text-[13px] font-bold leading-tight">
                                <span className="truncate">{found ? effDef.name : `No.${it.id} ？？？`}</span>
                                {found && <span className="text-[#7c3d0c] shrink-0 tabular-nums">{effDef.price.toLocaleString()}G</span>}
                              </div>
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#6e4526] leading-tight">
                                <span className="truncate tabular-nums" title={found ? `累計販売 ${sold.toLocaleString()}個` : undefined}>
                                  {found ? `需${effDef.demand} / 売${formatCompactCount(sold)} / ${RANK_LABELS[getItemRank(effDef)]}` : `${it.category}（未発見）`}
                                </span>
                                {canRepurchase ? (
                                  <span className="px-1 py-[1px] rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[9.5px] font-black leading-none shrink-0 whitespace-nowrap">
                                    ★999売
                                  </span>
                                ) : canAutoBySales ? (
                                  <span className="px-1 py-[1px] rounded bg-[#ecfdf5] border border-[#10b981] text-[#065f46] text-[9.5px] font-black leading-none shrink-0 whitespace-nowrap">
                                    自動可
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          {canRepurchase && (
                            <div className="pt-1 border-t border-[#d8be98]/80 flex items-center justify-between gap-1 tabular-nums">
                              <span className="text-[10.5px] font-extrabold text-[#6e4526] truncate">
                                仕入{unitCost.toLocaleString()}G(在庫{stock})
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canBuy1}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 1)}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuy10}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 10)}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  +10
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuyMax}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 'max')}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  最大
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            </div>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {renderPanelHeader(
              '冒険者ギルド',
              <div className="flex items-center gap-1.5 ml-1">
                {(['firu', 'sio'] as const).map((expId) => {
                  const isF = expId === 'firu';
                  const lv = isF ? state.firuLv : state.sioLv;
                  const mission = isF ? state.firuMission : state.sioMission;
                  const inj = isF ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
                  const portrait = isF
                    ? inj > 0
                      ? ASSET_PATHS.firuExpressions.sigh
                      : mission
                        ? ASSET_PATHS.firuExpressions.happy
                        : ASSET_PATHS.firuExpressions.normal
                    : inj > 0
                      ? ASSET_PATHS.sioExpressions.tired
                      : mission
                        ? ASSET_PATHS.sioExpressions.happy
                        : ASSET_PATHS.sioExpressions.normal;
                  return (
                    <button
                      key={expId}
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setSelectedExplorer(expId);
                        setSelectedTargetDropKey(null);
                      }}
                      className={`pl-1 pr-2.5 py-0.5 rounded-[7px] border text-[12.5px] font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-all ${
                        selectedExplorer === expId
                          ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509]'
                          : 'bg-[#2a1306] border-[#9a6736]/70 text-amber-100/90 hover:brightness-115'
                      }`}
                    >
                      <img src={portrait} alt="" className="pixel-art w-6 h-6 object-contain rounded bg-black/20 shrink-0" draggable={false} />
                      <span>
                        {isF ? 'フィル' : 'シオ'} Lv{lv}
                        {mission
                          ? ` (${mission.mode === 'train' ? '訓練' : mission.mode === 'boss' ? 'ボス' : '探索'}${mission.daysRemaining}日)`
                          : inj > 0
                            ? ` (休養${inj}日)`
                            : ''}
                      </span>
                    </button>
                  );
                })}
                {selectedMission && (
                  <button
                    type="button"
                    onClick={() => onCancelExploration(selectedExplorer)}
                    className="px-2 py-0.5 rounded-[6px] border border-rose-300/70 bg-rose-900/80 text-rose-100 text-[11.5px] font-bold cursor-pointer hover:brightness-110 whitespace-nowrap"
                  >
                    中止
                  </button>
                )}
              </div>
            )}

            {/* Clean Uncluttered 2-Pane Explore Layout */}
            <div className="flex-1 min-h-0 p-2 grid grid-cols-[minmax(0,275px)_minmax(0,1fr)] gap-2 overflow-hidden">
              {/* LEFT PANE: Explorer Status + Pre-Departure Danger Dialogue + Compact Equip/Train Tabs */}
              <div className="flex flex-col gap-1.5 min-h-0 overflow-hidden">
                <div className="parchment-box rounded-[9px] p-2.5 flex items-center gap-2 shrink-0">
                  <div className="w-[48px] h-[48px] rounded-[7px] border-2 border-[#6e4526] bg-[#2c1509]/15 overflow-hidden flex items-end justify-center shrink-0">
                    <img
                      src={
                        selectedExplorer === 'firu'
                          ? ASSET_PATHS.firuExpressions[selectedAreaDanger.explorerMood === 'tired' ? 'sigh' : selectedAreaDanger.explorerMood]
                          : ASSET_PATHS.sioExpressions[
                              selectedAreaDanger.explorerMood === 'sweat' || selectedAreaDanger.explorerMood === 'sigh'
                                ? 'tired'
                                : selectedAreaDanger.explorerMood
                            ]
                      }
                      alt=""
                      className="pixel-art w-full h-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[15.5px] font-black text-[#2c1509]">
                        {selectedExplorer === 'firu' ? 'フィル' : 'シオ'} Lv{combatStats.lv}
                      </span>
                      <span className="text-[12.5px] font-black text-[#9a3412] tabular-nums">
                        戦力 {combatStats.totalPower}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-cyan-300"
                        style={{ width: `${Math.min(100, combatStats.exp)}%` }}
                      />
                    </div>
                    <div className="text-[10.5px] font-bold text-[#5a3316] tabular-nums flex flex-wrap gap-x-1.5">
                      <span>EXP {combatStats.exp}/100</span>
                      <span>武器+{combatStats.weaponAtk}</span>
                      <span>訓練+{combatStats.trainingAtk}</span>
                      <span className="text-[#166534]">勝+{combatStats.winBonus}%</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const dangerTone =
                    selectedAreaDanger.tier === 'safe'
                      ? { box: 'bg-[#ecfdf5] border-[#10b981]', badge: 'bg-[#059669] text-white' }
                      : selectedAreaDanger.tier === 'suitable'
                        ? { box: 'bg-[#eff6ff] border-[#3b82f6]', badge: 'bg-[#2563eb] text-white' }
                        : selectedAreaDanger.tier === 'risky'
                          ? { box: 'bg-[#fffbeb] border-[#f59e0b]', badge: 'bg-[#d97706] text-white' }
                          : { box: 'bg-[#fef2f2] border-[#ef4444]', badge: 'bg-[#dc2626] text-white' };
                  return (
                    <div className={`rounded-[9px] border-2 px-2.5 py-2 flex flex-col gap-1 shrink-0 ${dangerTone.box}`}>
                      <div className="flex items-center justify-between gap-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-black leading-none ${dangerTone.badge}`}>
                          相性：{selectedAreaDanger.dangerLabel}
                        </span>
                        <span className="text-[10.5px] font-bold text-[#5a3316] tabular-nums">
                          目安Lv{selectedAreaDanger.recommendedLv} ・ 負傷率{selectedAreaDanger.estimatedInjuryRateOnLoss}%
                        </span>
                      </div>
                      <p className="m-0 text-[12px] font-bold text-[#2c1509] leading-snug">
                        「{selectedAreaDanger.explorerLine}」
                      </p>
                    </div>
                  );
                })()}

                <div className="flex-1 min-h-0 parchment-box rounded-[9px] p-2 flex flex-col gap-1.5 overflow-hidden">
                  <div className="grid grid-cols-2 gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setExplorerSubTab('equip');
                      }}
                      className={`parchment-pill-btn py-1 text-[12.5px] font-black cursor-pointer ${
                        explorerSubTab === 'equip' ? 'is-active' : ''
                      }`}
                    >
                      <RpgIcon name="sword" className="w-3.5 h-3.5 mr-0.5" />装備・強化
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setExplorerSubTab('train');
                      }}
                      className={`parchment-pill-btn py-1 text-[12.5px] font-black cursor-pointer ${
                        explorerSubTab === 'train' ? 'is-active' : ''
                      }`}
                    >
                      <RpgIcon name="dumbbell" className="w-3.5 h-3.5 mr-0.5" />訓練
                    </button>
                  </div>

                  {explorerSubTab === 'equip' ? (
                    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                      <div className="flex items-center justify-between text-[11.5px] font-black text-[#3b1c0a]">
                        <span>装備中の武器</span>
                        {combatStats.weapon && (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(selectedExplorer, null)}
                            className="parchment-pill-btn px-2 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer"
                          >
                            外す
                          </button>
                        )}
                      </div>
                      <div className="rounded-[6px] bg-[#fffaf0] border border-[#b08350] px-2 py-1 text-[12px] font-extrabold text-[#2c1509] flex items-center gap-1.5 shrink-0">
                        {combatStats.weapon ? (
                          <>
                            <img src={combatStats.weapon.icon} alt="" className="pixel-art w-5 h-5 object-contain shrink-0" draggable={false} />
                            <span className="truncate">{combatStats.weapon.name}</span>
                            <span className="ml-auto text-[10.5px] text-[#166534] tabular-nums shrink-0">
                              +{combatStats.weapon.atk}
                            </span>
                          </>
                        ) : (
                          <span className="text-[#7c5333]">未装備（素手）</span>
                        )}
                      </div>

                      <div className="text-[11px] font-black text-[#6e4526]">所持武器（タップで装備）</div>
                      {ownedWeapons.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {ownedWeapons.map(({ weapon, qty }) => (
                            <button
                              key={weapon.id}
                              type="button"
                              onClick={() => onEquipWeapon(selectedExplorer, weapon.id)}
                              className="parchment-row-btn rounded-[5px] px-2 py-1 flex items-center justify-between gap-1 text-[11.5px] font-bold cursor-pointer"
                            >
                              <div className="flex items-center gap-1 min-w-0">
                                <img src={weapon.icon} alt="" className="pixel-art w-4 h-4 object-contain shrink-0" draggable={false} />
                                <span className="truncate">{weapon.name}</span>
                                <span className="text-[10px] text-[#6e4526] shrink-0">×{qty}</span>
                              </div>
                              <span className="text-[10.5px] text-[#9a3412] font-black tabular-nums shrink-0">
                                +{weapon.atk}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-[#7c5333]">なし（市場・魔物戦）</div>
                      )}

                      <div className="text-[11px] font-black text-[#6e4526] pt-1 border-t border-dashed border-[#c9a374]">
                        限定EXPアイテム
                      </div>
                      {ownedExpItems.length === 0 ? (
                        <div className="text-[11px] font-bold text-[#7c5333]">未所持（魔物勝利で入手）</div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {ownedExpItems.map(({ def, qty }) => (
                            <button
                              key={def.id}
                              type="button"
                              onClick={() => onUseAdvExpItem(selectedExplorer, def.id)}
                              className="parchment-row-btn rounded-[5px] px-2 py-1 flex items-center justify-between gap-1 text-[11.5px] font-bold cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <img src={def.icon} alt="" className="pixel-art w-4 h-4 object-contain shrink-0" draggable={false} />
                                <span className="truncate">{def.name} ({qty})</span>
                              </div>
                              <span className="text-[10px] font-black text-[#166534] shrink-0 tabular-nums">
                                +{def.advExpGain}EXP
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                      {TRAINING_COURSES.map((course) => {
                        const cantRun = selectedInjuryDays > 0 || !!selectedMission || state.gold < course.cost;
                        return (
                          <button
                            key={course.id}
                            type="button"
                            disabled={cantRun}
                            onClick={() => onTrainExplorer(selectedExplorer, course.id)}
                            className="parchment-row-btn rounded-[7px] px-2.5 py-2 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex flex-col gap-0.5"
                          >
                            <div className="flex items-center justify-between text-[12.5px] font-black text-[#2c1509]">
                              <span>{course.name}</span>
                              <span className="text-[#7c3d0c] tabular-nums">{course.cost.toLocaleString()}G</span>
                            </div>
                            <div className="text-[11px] font-bold text-[#166534] tabular-nums">
                              {course.days}日 ・ EXP+{course.expGain} ・ ATK+{course.atkGain}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT PANE: 6 Areas + Boss Banner + Selected Explorer's 5 Drops + Dispatch */}
              <div className="flex flex-col gap-2 min-h-0 overflow-hidden">
                <div className="grid grid-cols-3 gap-1.5 shrink-0">
                  {explorerAreas.map((area) => {
                    const isAreaUnlocked = unlockedAreas.includes(area.id);
                    const areaDays = getExpeditionDays(explorerLv, area.areaNumber, state.goalStage ?? 0);
                    const areaCost = getExpeditionCost(selectedExplorer, area.areaNumber);
                    const isSelected = area.id === selectedArea.id;
                    const ownFound = area.drops.filter((d) => discoveredKeys.includes(d.dropKey)).length;
                    const bossDone = defeatedBossIds.includes(area.id);
                    const bossReady = isAreaBossUnlocked(state, area.id);
                    const danger = isAreaUnlocked ? getAreaDangerAssessment(state, selectedExplorer, area.id) : null;
                    const dotColor =
                      danger?.tier === 'safe'
                        ? 'bg-emerald-500'
                        : danger?.tier === 'suitable'
                          ? 'bg-sky-500'
                          : danger?.tier === 'risky'
                            ? 'bg-amber-500'
                            : 'bg-rose-500';

                    return (
                      <button
                        key={area.id}
                        type="button"
                        disabled={!isAreaUnlocked}
                        onClick={() => {
                          playSfx('cursor', state.soundEnabled);
                          setSelectedAreaId(area.id);
                          setSelectedTargetDropKey(null);
                        }}
                        className={`parchment-row-btn rounded-[8px] px-2.5 py-2 text-left min-w-0 flex flex-col gap-0.5 ${
                          isAreaUnlocked ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                        } ${isSelected && isAreaUnlocked ? 'is-selected ring-2 ring-amber-700' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[13.5px] font-black leading-tight">
                          <span className="truncate flex items-center gap-1">
                            {isAreaUnlocked && (
                              <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} title={`相性: ${danger?.dangerLabel}`} />
                            )}
                            {bossDone ? '制覇 ' : bossReady ? '出現 ' : ''}
                            <span className="truncate">{isAreaUnlocked ? area.name : '？？？'}</span>
                          </span>
                          {isAreaUnlocked && (
                            <span className="text-[10.5px] font-extrabold text-[#1e3a5f] tabular-nums shrink-0">
                              {ownFound}/5
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold tabular-nums text-[#7c3d0c] leading-tight">
                          <span>{isAreaUnlocked ? `${areaCost.toLocaleString()}G / ${areaDays}日` : '未解放'}</span>
                          {isAreaUnlocked && danger && (
                            <span className="text-[10px] text-[#5a3316]">{danger.dangerLabel}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedAreaBoss && selectedAreaBossUnlocked ? (
                  <div className="rounded-[9px] bg-gradient-to-r from-[#450a0a] via-[#7f1d1d] to-[#450a0a] border-2 border-[#fde047] px-3 py-2 text-[#fef3c7] flex items-center justify-between gap-2 shadow-md shrink-0">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="text-[14px] font-black text-[#fde047] truncate">
                        <RpgIcon name="crown" className="w-4 h-4 mr-1" />{selectedAreaBossDefeated ? '再戦' : 'ボス出現！'}：{selectedAreaBoss.bossName}
                      </div>
                      <div className="text-[11px] font-bold flex flex-wrap gap-x-2">
                        <span>敵{selectedAreaBoss.power} vs 自{combatStats.totalPower}</span>
                        <span className="text-emerald-300">勝率約{estimatedBossWinPct}%</span>
                        <span className="text-amber-200">{selectedAreaBoss.unlockPerkLabel}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={selectedInjuryDays > 0 || !!selectedMission || state.gold < selectedAreaBoss.cost}
                      onClick={() => onChallengeBoss(selectedExplorer, selectedArea.id)}
                      className="px-3 py-1.5 rounded-[7px] border-2 border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-white text-[13px] font-black whitespace-nowrap cursor-pointer hover:brightness-110 disabled:opacity-45 shrink-0"
                    >
                      討伐 ({selectedAreaBoss.cost.toLocaleString()}G)
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6e4526] px-1 shrink-0">
                    <span className="truncate">
                      <RpgIcon name="sword" className="w-3.5 h-3.5 mr-0.5" />主な魔物：{selectedAreaMonsters.map((m) => m.name).join('・')}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      ボス出現まで（全体 {selectedAreaDiscovery.found}/{selectedAreaDiscovery.total}）
                    </span>
                  </div>
                )}

                <div className="parchment-box rounded-[9px] p-2.5 flex flex-col gap-2 flex-1 min-h-0">
                  <div className="flex items-center justify-between text-[13px] font-black text-[#3b1c0a] shrink-0">
                    <span>
                      <RpgIcon name="target" className="w-3.5 h-3.5 mr-0.5" />{selectedExplorer === 'firu' ? 'フィル' : 'シオ'}の固有採取品（発見 {selectedExplorerFoundCount}/5）
                    </span>
                    <span className="text-[11px] font-bold text-[#6e4526] tabular-nums">
                      周回ボーナス +{getAreaQuantityBonus(state.areaExploreCounts?.[selectedArea.id] ?? 0)}個
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('cursor', state.soundEnabled);
                        setSelectedTargetDropKey(null);
                      }}
                      className={`parchment-row-btn rounded-[8px] px-2.5 py-2 flex items-center gap-2 text-[12.5px] font-black text-left cursor-pointer ${
                        selectedTargetDropKey === null ? 'is-selected ring-1 ring-amber-700' : ''
                      }`}
                    >
                      <RpgIcon name="compass" className="w-5 h-5" />
                      <div className="min-w-0 leading-tight">
                        <div>自由探索</div>
                        <div className="text-[10px] font-bold text-[#6e4526]">新発見ねらい</div>
                      </div>
                    </button>
                    {selectedArea.drops.map((drop) => {
                      const isFound = discoveredKeys.includes(drop.dropKey);
                      const isPicked = selectedTargetDropKey === drop.dropKey;
                      const dropDef = SPEC_ITEM_MAP[drop.itemId];
                      return (
                        <button
                          key={drop.dropKey}
                          type="button"
                          disabled={!isFound}
                          onClick={() => {
                            playSfx('cursor', state.soundEnabled);
                            setSelectedTargetDropKey(drop.dropKey);
                          }}
                          className={`parchment-row-btn rounded-[8px] px-2 py-2 flex items-center gap-2 text-left min-w-0 ${
                            isFound ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                          } ${isPicked ? 'is-selected ring-1 ring-amber-700' : ''}`}
                        >
                          {isFound && dropDef ? (
                            <img src={dropDef.icon} alt="" className="pixel-art w-7 h-7 object-contain shrink-0" draggable={false} />
                          ) : (
                            <span className="w-7 h-7 rounded bg-[#5c3018]/15 flex items-center justify-center text-[13px] font-black text-[#6e4526] shrink-0">
                              ？
                            </span>
                          )}
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="text-[12.5px] font-black truncate">
                              {isFound ? drop.itemName : '？？？'}
                            </div>
                            <div className="text-[10px] font-bold text-[#6e4526]">
                              {isFound ? `売値 ${dropDef?.price ?? 0}G` : '未発見'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedInjuryDays > 0 || !!selectedMission || state.gold < expeditionCost}
                    onClick={() => onExplore(selectedExplorer, selectedArea.id, selectedTargetDropKey)}
                    className="parchment-pill-btn is-active w-full py-2.5 text-[15px] font-black cursor-pointer disabled:opacity-45 mt-auto shadow"
                  >
                    {selectedMission
                      ? `「${selectedMission.areaName}」を派遣中…（あと${selectedMission.daysRemaining}日で帰還）`
                      : selectedInjuryDays > 0
                        ? `休養中（あと${selectedInjuryDays}日で復帰）`
                        : state.gold < expeditionCost
                          ? `所持金不足（依頼料 ${expeditionCost.toLocaleString()}G）`
                          : `${selectedArea.name}へ出発！（${expeditionCost.toLocaleString()}G / 所要 ${estimatedDays}日）`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Message Box (hidden on daily_report so the presentation fills the window) */}
      {viewMode !== 'daily_report' && (
        <div
          className="parchment-box rounded-[6px] px-3 py-1 min-h-[36px] shrink-0 flex items-center text-[13.5px] font-bold leading-tight text-[#2c1509] truncate"
          data-testid="town-message"
        >
          {state.townMessage}
        </div>
      )}
    </section>
  );
};
