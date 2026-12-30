import React, { useState } from 'react';
import {
  ANIMAL_DEFS,
  AnimalId,
  AnimalProductionMode,
  ASSET_PATHS,
  ExplorerId,
  GameState,
  MAX_SHELF_SLOTS,
  ProcessBatchSize,
  RuveruTask,
} from '../game/gameData';
import {
  computeStoreAttributes,
  formatDateJa,
  formatTimeJa,
  getAvailableMarketItems,
  getAreaQuantityBonus,
  getEffectiveItemDef,
  getExpandInventoryCost,
  getExpandItemTypesCost,
  getExpandShelfCost,
  getExpeditionCost,
  getExpeditionDays,
  getItemUseEffect,
  getTotalAnimals,
  getUsedInventory,
  getUsedItemTypes,
  isCarpenterOrAnimalOpen,
  isFruitMarketDay,
  isHerbMarketDay,
  isMarketOrBankOpen,
  isNewspaperOfferUnlocked,
  LOVE_PIECE_ITEM_ID,
} from '../game/gameEngine';
import { SPEC_EXPLORATION_TABLES, SPEC_ITEM_MAP, SPEC_ITEMS } from '../game/specCatalog';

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
  onToggleProceed: () => void;
  onCancelExploration: (explorer: ExplorerId) => void;
  onChangeView: (view: BottomViewMode) => void;
  onBuyFromMarket: (itemId: number, qty: number) => void;
  onPlaceOnShelf: (slotIndex: number, itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onInheritLovePiece: (itemId: number) => void;
  onRest: () => void;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onInvest: (amount: number) => void;
  onBuyLottery: () => void;
  onToggleNewspaper: () => void;
  onExpandShelf: () => void;
  onExpandInventory: () => void;
  onExpandItemTypes: () => void;
  onCleanDirt: () => void;
  onBuyAnimal: (animalId: AnimalId) => void;
  onToggleAnimalActive: (animalId: AnimalId) => void;
  onChangeAnimalProdMode: (mode: AnimalProductionMode) => void;
  onExplore: (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onToggleStrictProcess: () => void;
  onToggleManualNegotiation: () => void;
  onCycleAutoRestock: () => void;
  onSetAutoRestockLimit: (limit: number) => void;
  onSetRuveruTask: (task: RuveruTask) => void;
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
  if (report.netProfit < 0) {
    const severe = report.netProfit <= -300;
    return {
      mood: severe ? 'sigh' : 'sweat',
      headline: `むむっ…本日は維持費がかさみ ${report.netProfit.toLocaleString()}G の赤字となりました。`,
      advice:
        report.maintenanceCost > report.salesGold
          ? '在庫や動物の維持費が売上を上回っています。よく売れる高単価商品を優先して並べましょう！'
          : advice,
      excited: false,
    };
  }
  if (report.netProfit >= 1500) {
    return {
      mood: 'surprised',
      headline: `素晴らしい結果です！純利益 +${report.netProfit.toLocaleString()}G、お店は大繁盛ですね！`,
      advice,
      excited: true,
    };
  }
  if (report.netProfit >= 400) {
    return {
      mood: 'happy',
      headline: `いい感じですね！本日も順調に +${report.netProfit.toLocaleString()}G の黒字で終えました。`,
      advice,
      excited: true,
    };
  }
  return {
    mood: 'normal',
    headline: `本日もお疲れ様でした。まずは堅実に +${report.netProfit.toLocaleString()}G の収支です。`,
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
  onToggleProceed,
  onCancelExploration,
  onChangeView,
  onBuyFromMarket,
  onPlaceOnShelf,
  onUseItem,
  onDiscardItem,
  onInheritLovePiece,
  onRest,
  onDeposit,
  onWithdraw,
  onRepayDebt,
  onInvest,
  onBuyLottery,
  onToggleNewspaper,
  onExpandShelf,
  onExpandInventory,
  onExpandItemTypes,
  onCleanDirt,
  onBuyAnimal,
  onToggleAnimalActive,
  onChangeAnimalProdMode,
  onExplore,
  onToggleSpeed,
  onToggleSound,
  onToggleBgm,
  onChangeBgmVolume,
  onChangeBatchSize,
  onToggleStrictProcess,
  onToggleManualNegotiation,
  onCycleAutoRestock,
  onSetAutoRestockLimit,
  onSetRuveruTask,
  onResetGame,
}) => {
  const [selectedExplorer, setSelectedExplorer] = useState<ExplorerId>('firu');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('cape');
  const [selectedTargetDropKey, setSelectedTargetDropKey] = useState<string | null>(null);
  const [outingTab, setOutingTab] = useState<'bank' | 'daiku' | 'animals'>('bank');
  const [settingsTab, setSettingsTab] = useState<'settings' | 'info' | 'encyclopedia'>('settings');
  const [encCategory, setEncCategory] = useState<string>('全て');
  const [encPage, setEncPage] = useState<number>(0);
  const [warehouseSort, setWarehouseSort] = useState<
    'stock_desc' | 'price_desc' | 'price_asc' | 'demand_desc' | 'id_asc'
  >('stock_desc');
  const [discardTargetId, setDiscardTargetId] = useState<number | null>(null);

  const isSceneView =
    viewMode === 'town' || viewMode === 'animals_scene' || viewMode === 'cave_scene';

  const marketItems = getAvailableMarketItems(state);
  const usedInventory = getUsedInventory(state);
  const usedItemTypes = getUsedItemTypes(state);
  const maxItemTypes = state.maxItemTypes ?? 6;
  const totalAnimals = getTotalAnimals(state);
  const storeAttrs = computeStoreAttributes(state);

  const explorerAreas = SPEC_EXPLORATION_TABLES[selectedExplorer];
  const unlockedAreas = state.unlockedAreaIds ?? ['cape'];
  const effectiveAreaId = unlockedAreas.includes(selectedAreaId) ? selectedAreaId : 'cape';
  const selectedArea = explorerAreas.find((a) => a.id === effectiveAreaId) ?? explorerAreas[0];
  const explorerLv = selectedExplorer === 'firu' ? state.firuLv : state.sioLv;
  const discoveredKeys = state.discoveredDropKeys ?? [];

  const onShelfItemIds = new Set(
    state.shelfSlots.filter((id): id is number => id !== null)
  );
  const warehouseItems = Object.entries(state.inventory)
    .filter(([idStr, count]) => count > 0 && !onShelfItemIds.has(Number(idStr)))
    .map(([idStr, count]) => ({ def: getEffectiveItemDef(state, Number(idStr)), count }))
    .filter((entry): entry is { def: NonNullable<ReturnType<typeof getEffectiveItemDef>>; count: number } => !!entry.def)
    .sort((a, b) => {
      if (warehouseSort === 'stock_desc') return b.count - a.count || b.def.price - a.def.price || a.def.id - b.def.id;
      if (warehouseSort === 'price_desc') return b.def.price - a.def.price || b.count - a.count || a.def.id - b.def.id;
      if (warehouseSort === 'price_asc') return a.def.price - b.def.price || b.count - a.count || a.def.id - b.def.id;
      if (warehouseSort === 'demand_desc') return b.def.demand - a.def.demand || b.def.price - a.def.price || a.def.id - b.def.id;
      return a.def.id - b.def.id;
    });

  const discoveredItems = state.discoveredItemIds ?? [];
  const filteredEncItems =
    encCategory === '全て' ? SPEC_ITEMS : SPEC_ITEMS.filter((it) => it.category === encCategory);
  const ENC_PER_PAGE = 6;
  const encTotalPages = Math.max(1, Math.ceil(filteredEncItems.length / ENC_PER_PAGE));
  const safeEncPage = Math.min(encPage, encTotalPages - 1);
  const encPageItems = filteredEncItems.slice(safeEncPage * ENC_PER_PAGE, (safeEncPage + 1) * ENC_PER_PAGE);
  const selectedInjuryDays =
    selectedExplorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  const selectedMission =
    selectedExplorer === 'firu' ? state.firuMission : state.sioMission;
  const estimatedDays = getExpeditionDays(explorerLv, selectedArea.areaNumber);
  const expeditionCost = getExpeditionCost(selectedExplorer, selectedArea.areaNumber);

  const nextShelfCost = getExpandShelfCost(state.shelfCount);
  const nextInventoryCost = getExpandInventoryCost(state.maxInventory);
  const nextItemTypesCost = getExpandItemTypesCost(maxItemTypes);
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
                            ★新発見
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
          const rank =
            rpt.netProfit >= 1500 || rpt.leveledUpTo
              ? { label: 'Sランク', color: 'text-[#d97706]', star: '🌟' }
              : rpt.netProfit >= 600
                ? { label: 'Aランク', color: 'text-[#ea580c]', star: '⭐' }
                : rpt.netProfit >= 100
                  ? { label: 'Bランク', color: 'text-[#2563eb]', star: '✨' }
                  : { label: 'Cランク', color: 'text-[#64748b]', star: '📝' };

          // Build SVG trend line from ACTUAL dailyHistory (up to last 7 days)
          const historyPoints =
            state.dailyHistory && state.dailyHistory.length > 0
              ? state.dailyHistory.slice(-7)
              : [
                  {
                    dateLabel: rpt.dateLabel,
                    salesGold: rpt.salesGold,
                    netProfit: rpt.netProfit,
                    visitors: rpt.visitors,
                  },
                ];
          const maxSales = Math.max(100, ...historyPoints.map((h) => h.salesGold));
          const svgPts = historyPoints.map((h, idx) => {
            const count = historyPoints.length;
            const x = count === 1 ? 120 : Math.round(20 + (idx / (count - 1)) * 200);
            const ratio = Math.max(0, Math.min(1, h.salesGold / maxSales));
            const y = Math.round(72 - ratio * 54);
            return { x, y, salesGold: h.salesGold, netProfit: h.netProfit, label: h.dateLabel };
          });
          const polyPoints = svgPts.map((p) => `${p.x},${p.y}`).join(' ');
          const newRecords = rpt.newRecords ?? [];
          const hasSalesRecord = newRecords.some((r) => r.kind === 'sales');
          const hasProfitRecord = newRecords.some((r) => r.kind === 'profit');
          const hasDeficitRecord = newRecords.some((r) => r.kind === 'deficit');
          const hasVisitorsRecord = newRecords.some((r) => r.kind === 'visitors');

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
            className="w-full h-full relative flex flex-col justify-between overflow-hidden cursor-pointer select-none"
            style={{
              background:
                'linear-gradient(180deg, #b8cde8 0%, #dce8f5 32%, #8e6c4f 32%, #c9a67d 68%, #9c7a56 68%, #4c3b4d 100%)',
            }}
            aria-label="本日の売上報告（画面タップで翌朝へ）"
          >
            {/* Subtle hall window pillars in background */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, rgba(66,44,34,0.35) 0px, rgba(66,44,34,0.35) 14px, transparent 14px, transparent 120px)',
              }}
              aria-hidden="true"
            />

            {/* Main Presentation Screen + Stage */}
            <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-6 pt-3 pb-1">
              {/* Large Navy & Gold Framed Presentation Screen */}
              <div className="relative w-full max-w-[820px] flex-1 min-h-0 rounded-[8px] border-[5px] border-[#433329] bg-[#eef3fa] shadow-[0_10px_28px_rgba(12,16,32,0.5),inset_0_0_0_2px_#c9a65b] flex flex-col overflow-hidden">
                {/* Top Navy Header Banner */}
                <div className="h-[44px] shrink-0 bg-gradient-to-b from-[#2f3d73] to-[#222d57] border-b-[3px] border-[#d6b15c] px-5 flex items-center justify-between relative">
                  <span className="text-[14px] font-bold text-[#f3d689] tracking-widest opacity-95">
                    ✦ {rpt.dateLabel}
                  </span>
                  <span className="text-[23px] font-black tracking-[0.12em] text-white drop-shadow-[0_2px_0_rgba(15,20,45,0.85)]">
                    1日の売上報告
                  </span>
                  <span className="text-[14px] font-bold text-[#1d254a] bg-[#f5d87e] px-3 py-0.5 rounded-full shadow-sm">
                    獲得 +{rpt.gainedExp} EXP{rpt.leveledUpTo ? ` ★Lv${rpt.leveledUpTo}` : ''}
                  </span>
                </div>

                {/* New Record Banner Strip (if any new record was set today) */}
                {newRecords.length > 0 && (
                  <div className="shrink-0 bg-gradient-to-r from-[#fef3c7] via-[#fde68a] to-[#fef3c7] border-b-2 border-[#d97706] px-4 py-1 flex items-center justify-center gap-2 flex-wrap">
                    <span className="text-[12px] font-black tracking-wider text-[#92400e] bg-white/80 px-2 py-0.5 rounded border border-[#f59e0b]">
                      NEW RECORD!
                    </span>
                    {newRecords.map((rec) => (
                      <span
                        key={rec.kind}
                        className={`text-[13px] font-extrabold px-2.5 py-0.5 rounded-full shadow-sm ${
                          rec.kind === 'deficit'
                            ? 'bg-[#fee2e2] text-[#991b1b] border border-[#ef4444]'
                            : 'bg-[#fffbeb] text-[#92400e] border border-[#d97706]'
                        }`}
                      >
                        {rec.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Screen Content: Left Stats | Center Space for Ruveru | Right Graph & Rank */}
                <div className="flex-1 min-h-0 grid grid-cols-[1fr_170px_1fr] gap-2.5 px-4 py-2 items-stretch bg-[radial-gradient(ellipse_at_50%_0%,#ffffff_0%,#e6edf7_100%)]">
                  {/* Left Column: Today's Sales + Breakdown */}
                  <div className="flex flex-col justify-between gap-1.5 min-w-0">
                    <div className="flex flex-col items-start gap-0.5 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-3 py-0.5 rounded-full bg-[#d9e2f2] border border-[#9ab0d6] text-[#28386b] text-[14.5px] font-extrabold">
                          本日の売上
                        </span>
                        {hasSalesRecord && (
                          <span className="px-2 py-0.5 rounded-full bg-[#f59e0b] text-white text-[11px] font-black shadow-sm">
                            🏆 新記録
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 pl-1">
                        <img
                          src="/assets/game/icons_px/coin_gold.png"
                          alt=""
                          className="pixel-art w-8 h-8 object-contain shrink-0"
                          draggable={false}
                        />
                        <span className="text-[36px] font-black tracking-tight tabular-nums text-[#233163] leading-none">
                          {rpt.salesGold.toLocaleString()}
                          <span className="text-[22px] ml-0.5">G</span>
                        </span>
                      </div>
                    </div>

                    {/* Breakdown Card */}
                    <div className="flex-1 min-h-0 rounded-[8px] bg-white/90 border-2 border-[#b7c7e2] px-3.5 py-1.5 flex flex-col justify-center gap-1 shadow-sm">
                      <div className="text-center">
                        <span className="inline-block px-3 py-0.5 rounded bg-[#dfe7f5] text-[#2a3b70] text-[14px] font-extrabold">
                          収支内訳
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[17px] font-bold text-[#25325c]">
                        <span className="flex items-center gap-1">
                          <span>💰 純利益</span>
                          {hasProfitRecord && (
                            <span className="px-1.5 py-0.2 rounded bg-[#f59e0b] text-white text-[10.5px] font-black">
                              新記録
                            </span>
                          )}
                          {hasDeficitRecord && (
                            <span className="px-1.5 py-0.2 rounded bg-[#dc2626] text-white text-[10.5px] font-black">
                              最大赤字
                            </span>
                          )}
                        </span>
                        <span
                          className={`tabular-nums font-black ${
                            rpt.netProfit >= 0 ? 'text-[#15803d]' : 'text-[#dc2626]'
                          }`}
                        >
                          {rpt.netProfit >= 0 ? '+' : ''}
                          {rpt.netProfit.toLocaleString()}G
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[16px] font-bold text-[#334168]">
                        <span>🧾 維持費</span>
                        <span className="tabular-nums text-[#b91c1c]">
                          -{rpt.maintenanceCost.toLocaleString()}G
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[16px] font-bold text-[#334168]">
                        <span>📦 販売数</span>
                        <span className="tabular-nums">{rpt.soldQty}個</span>
                      </div>
                      <div className="flex items-center justify-between text-[15.5px] font-bold text-[#4a5a85] border-t border-[#d8e1f0] pt-1">
                        <span>今月累計</span>
                        <span className="tabular-nums">
                          {rpt.monthlyNetProfit >= 0 ? '+' : ''}
                          {rpt.monthlyNetProfit.toLocaleString()}G
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Center Column: Clear backdrop space behind full-body Ruveru */}
                  <div className="relative" aria-hidden="true" />

                  {/* Right Column: Sales Trend Graph + Visitors + Rank */}
                  <div className="flex flex-col justify-between gap-1.5 min-w-0">
                    {/* Sales Trend Chart Card (Linked to actual dailyHistory) */}
                    <div className="rounded-[8px] bg-white/90 border-2 border-[#b7c7e2] px-3 py-1 flex flex-col items-center shadow-sm">
                      <div className="w-full flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded bg-[#dfe7f5] text-[#2a3b70] text-[13px] font-extrabold">
                          売上推移（直近{historyPoints.length}日）
                        </span>
                        <span className="text-[11px] font-bold text-[#526596] tabular-nums">
                          最大 {maxSales.toLocaleString()}G
                        </span>
                      </div>
                      <svg viewBox="0 0 240 84" className="w-full h-[56px] overflow-visible">
                        {/* Grid lines */}
                        {[18, 36, 54, 72].map((gy) => (
                          <line key={gy} x1="10" y1={gy} x2="232" y2={gy} stroke="#d5e0f0" strokeWidth="1" />
                        ))}
                        {svgPts.map((p, idx) => (
                          <line key={`g-${idx}`} x1={p.x} y1="10" x2={p.x} y2="76" stroke="#e4ecf7" strokeWidth="1" />
                        ))}
                        {svgPts.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#3b82f6"
                            strokeWidth="3"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            points={polyPoints}
                          />
                        )}
                        {svgPts.map((p, idx) => {
                          const isLatest = idx === svgPts.length - 1;
                          return (
                            <circle
                              key={idx}
                              cx={p.x}
                              cy={p.y}
                              r={isLatest ? '5.5' : '4'}
                              fill={isLatest ? '#f59e0b' : p.netProfit < 0 ? '#f87171' : '#60a5fa'}
                              stroke={isLatest ? '#b45309' : p.netProfit < 0 ? '#b91c1c' : '#1d4ed8'}
                              strokeWidth="2"
                            >
                              <title>{`${p.label}: 売上 ${p.salesGold.toLocaleString()}G (純利益 ${p.netProfit >= 0 ? '+' : ''}${p.netProfit.toLocaleString()}G)`}</title>
                            </circle>
                          );
                        })}
                      </svg>
                    </div>

                    {/* Visitors Card */}
                    <div className="rounded-[8px] bg-white/90 border-2 border-[#b7c7e2] px-3 py-1 flex flex-col items-center shadow-sm">
                      <div className="flex items-center gap-1.5">
                        <span className="px-3 py-0.5 rounded bg-[#dfe7f5] text-[#2a3b70] text-[14px] font-extrabold">
                          来店者数
                        </span>
                        {hasVisitorsRecord && (
                          <span className="px-2 py-0.5 rounded-full bg-[#f59e0b] text-white text-[11px] font-black shadow-sm">
                            👥 新記録
                          </span>
                        )}
                      </div>
                      <div className="text-[23px] font-black tabular-nums text-[#233163] leading-tight">
                        👥 {rpt.visitors}人
                        <span className="text-[14.5px] font-bold text-[#526596] ml-1.5">
                          (購入 {rpt.buyers}人)
                        </span>
                      </div>
                    </div>

                    {/* Evaluation Rank Card */}
                    <div className="rounded-[8px] bg-white/90 border-2 border-[#b7c7e2] px-3 py-1 flex flex-col items-center shadow-sm">
                      <span className="px-3 py-0.5 rounded bg-[#dfe7f5] text-[#2a3b70] text-[14px] font-extrabold">
                        評価
                      </span>
                      <div className={`text-[23px] font-black leading-tight ${rank.color}`}>
                        🌿 {rank.star} {rank.label} 🌿
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-Body Ruveru Standing Center Stage in Front of Screen */}
              <div className="pointer-events-none absolute bottom-[8px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                <img
                  src={ASSET_PATHS.spriteRuveru}
                  alt="説明するルヴェル"
                  className={`pixel-art h-[210px] w-auto object-contain drop-shadow-[0_6px_8px_rgba(12,16,32,0.5)] select-none ${
                    ruveruReport.excited ? 'animate-mugi-happy' : 'animate-mugi-idle'
                  }`}
                  draggable={false}
                />
                <div className="w-24 h-2.5 rounded-full bg-black/35 blur-[2px] -mt-1.5" aria-hidden="true" />
              </div>
            </div>

            {/* Bottom JRPG Navy & Gold Dialogue Box */}
            <div className="relative z-30 shrink-0 px-8 pb-3 pt-1">
              <div className="relative max-w-[780px] mx-auto">
                {/* Nameplate Tab */}
                <div className="inline-flex items-center gap-1.5 px-3.5 py-0.5 rounded-t-[6px] bg-gradient-to-b from-[#283363] to-[#1a2247] border-2 border-b-0 border-[#e2be68] text-white text-[16px] font-extrabold shadow ml-3">
                  <img
                    src={ASSET_PATHS.ruveruExpressions[ruveruReport.mood]}
                    alt=""
                    className="pixel-art w-6 h-6 object-contain rounded-full bg-[#0f1630]"
                    draggable={false}
                  />
                  <span>ルヴェル</span>
                </div>
                {/* Message Box */}
                <div className="rounded-[8px] rounded-tl-none bg-gradient-to-b from-[#1a2244] to-[#121731] border-[2.5px] border-[#e2be68] shadow-[0_6px_20px_rgba(0,0,0,0.6),inset_0_0_0_1px_rgba(255,235,170,0.2)] px-5 py-2.5 text-[#f8fafc] flex flex-col gap-1 relative">
                  <div className="text-[18px] font-extrabold leading-snug pr-6">
                    {ruveruReport.headline}
                  </div>
                  <div className="text-[16.5px] font-bold text-[#fde68a] leading-snug pr-6">
                    💡 {ruveruReport.advice}
                  </div>
                  <span
                    className="absolute right-4 bottom-2 text-[14px] text-white animate-bounce"
                    aria-hidden="true"
                  >
                    ▼
                  </span>
                </div>
              </div>
            </div>
          </div>
          );
        })() : viewMode === 'warehouse' ? (
          <div className="w-full h-full p-1.5 flex flex-col gap-1.5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[17px] font-bold text-[#2c1509]">
                📦 倉庫 → 棚{targetShelfSlot + 1}に並べる商品をタップ
                <span className="ml-2 text-[13px] text-[#6e4526] tabular-nums">
                  （種類 {usedItemTypes}/{maxItemTypes}・在庫 {usedInventory}/{state.maxInventory}）
                </span>
              </span>
              <button
                type="button"
                onClick={() => onChangeView('town')}
                className="parchment-pill-btn is-active px-3.5 py-1 text-[14px] font-bold cursor-pointer shrink-0"
              >
                閉じる
              </button>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
              <span className="text-[12.5px] font-bold text-[#6e4526]">並び替え:</span>
              {(
                [
                  { id: 'stock_desc', label: '在庫多い順' },
                  { id: 'price_desc', label: '価格高い順' },
                  { id: 'price_asc', label: '価格安い順' },
                  { id: 'demand_desc', label: '売れやすさ順' },
                  { id: 'id_asc', label: '標準順' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWarehouseSort(opt.id)}
                  className={`parchment-pill-btn px-2.5 py-0.5 text-[12.5px] font-bold cursor-pointer ${
                    warehouseSort === opt.id ? 'is-active' : ''
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {discardTargetId !== null && (() => {
              const targetEntry = warehouseItems.find((w) => w.def.id === discardTargetId);
              if (!targetEntry) return null;
              return (
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2 bg-[#fff1f0] border-[#c2410c] shrink-0">
                  <span className="text-[13.5px] font-extrabold text-[#7f1d1d] truncate">
                    🗑 「{targetEntry.def.name}」（在庫 {targetEntry.count}個）を捨てる：
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onDiscardItem(targetEntry.def.id, 1);
                        if (targetEntry.count <= 1) setDiscardTargetId(null);
                      }}
                      className="parchment-pill-btn px-2.5 py-0.5 text-[12.5px] font-bold text-[#8c1d18] cursor-pointer"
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
                        className="parchment-pill-btn px-2.5 py-0.5 text-[12.5px] font-bold text-[#8c1d18] cursor-pointer"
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
                      className="parchment-pill-btn px-2.5 py-0.5 text-[12.5px] font-extrabold text-[#8c1d18] cursor-pointer"
                    >
                      全部
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscardTargetId(null)}
                      className="parchment-pill-btn px-2 py-0.5 text-[12.5px] font-bold cursor-pointer"
                    >
                      やめる
                    </button>
                  </div>
                </div>
              );
            })()}
            {warehouseItems.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-[16px] font-bold text-[#6e4526]">
                倉庫に在庫がありません。「市場」や「探索」で入手しましょう。
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {warehouseItems.map(({ def, count }) => {
                  const useEffect = getItemUseEffect(def);
                  return (
                  <div
                    key={def.id}
                    role="button"
                    tabIndex={0}
                    title={def.description || undefined}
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
                    className="parchment-row-btn rounded-[6px] px-2.5 py-1.5 flex items-center gap-2 text-left cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-amber-700"
                  >
                    <img src={def.icon} alt="" className="pixel-art w-7 h-7 object-contain shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[15px] font-bold truncate">{def.name}</span>
                        <span className="text-[14px] font-bold text-[#7c3d0c] shrink-0">{def.price}G</span>
                      </div>
                      <div className="text-[14px] font-bold text-[#5a3316] tabular-nums">
                        在庫 {count}個 / 売れやすさ {def.demand}
                      </div>
                      {useEffect && (
                        <div className="text-[12.5px] font-bold text-[#1d5e2a] truncate">
                          ✨ 効果: {useEffect.description}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      {useEffect && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUseItem(def.id);
                          }}
                          title={useEffect.description}
                          className="parchment-pill-btn px-2.5 py-1 text-[13px] font-bold cursor-pointer leading-none"
                        >
                          使う
                        </button>
                      )}
                      {count >= 100 && def.id !== LOVE_PIECE_ITEM_ID && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInheritLovePiece(def.id);
                          }}
                          className="parchment-pill-btn px-2.5 py-1 text-[13px] font-bold text-[#8c1d18] cursor-pointer leading-none"
                          title="100個消費してラヴピースに能力継承"
                        >
                          ★LP継承
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDiscardTargetId((curr) => (curr === def.id ? null : def.id));
                        }}
                        title="この商品を捨てる"
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold text-[#8c1d18] cursor-pointer leading-none"
                      >
                        捨てる
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : viewMode === 'market' ? (
          <div className="w-full h-full p-1.5 flex flex-col gap-1.5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[16.5px] font-bold text-[#2c1509] truncate">
                🛒 市場（{marketBankOpen ? '〜19:00' : '閉店中'} / 在庫 {usedInventory}/{state.maxInventory}）
                {isHerbMarketDay(state.day) ? ' ★薬草市' : ''}
                {isFruitMarketDay(state.day) ? ' ★果物市' : ''}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeView('town')}
                  className="parchment-pill-btn is-active px-3.5 py-1 text-[14px] font-bold cursor-pointer"
                >
                  閉じる
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {marketItems.map((m) => {
                const def = SPEC_ITEM_MAP[m.itemId];
                const mStock = state.marketStocks[m.itemId] ?? 0;
                const owned = state.inventory[m.itemId] ?? 0;
                return (
                  <div
                    key={`${m.market}-${m.itemId}`}
                    className="parchment-box rounded-[6px] px-2.5 py-1.5 flex items-center justify-between gap-1.5 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={def?.icon ?? ''} alt="" className="pixel-art w-7 h-7 object-contain shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-bold leading-tight truncate">{m.name}</div>
                        <div className="text-[14px] font-bold text-[#6e4526] tabular-nums leading-tight">
                          {m.buyPrice}G / 在庫{mStock} / 所持{owned}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onBuyFromMarket(m.itemId, 5)}
                        className="parchment-pill-btn px-2.5 py-1 text-[14px] font-bold cursor-pointer"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => onBuyFromMarket(m.itemId, 10)}
                        className="parchment-pill-btn px-2.5 py-1 text-[14px] font-bold cursor-pointer"
                      >
                        +10
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : viewMode === 'outing' ? (
          <div className="w-full h-full p-1.5 flex flex-col gap-1.5 overflow-y-auto">
            {/* Big Outing Hub Tabs: 銀行 / 大工 / 動物屋 */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'bank', label: `🏦 銀行 (${marketBankOpen ? '〜19:00' : '閉店'})` },
                    { id: 'daiku', label: `🔨 大工 (${carpenterAnimalOpen ? '〜19:00' : '閉店'})` },
                    { id: 'animals', label: `🐾 動物屋 (${totalAnimals}頭)` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOutingTab(tab.id)}
                    className={`parchment-pill-btn px-3 py-1 text-[14.5px] font-bold cursor-pointer ${
                      outingTab === tab.id ? 'is-active' : ''
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onChangeView('town')}
                className="parchment-pill-btn is-active px-3 py-1 text-[14px] font-bold cursor-pointer"
              >
                閉じる
              </button>
            </div>

            {outingTab === 'bank' ? (
              <div className="flex flex-col gap-2 flex-1">
                <div className="grid grid-cols-3 gap-2 text-[14.5px] font-bold shrink-0">
                  <div className="parchment-box rounded-[6px] p-2 text-center">
                    <div className="text-[14px] text-[#6e4526]">預金</div>
                    <div className="tabular-nums text-[16px]">{state.bankDeposit.toLocaleString()} G</div>
                  </div>
                  <div className="parchment-box rounded-[6px] p-2 text-center">
                    <div className="text-[14px] text-[#8c1d18]">借金残高</div>
                    <div className="tabular-nums text-[16px] text-[#8c1d18]">{state.debt.toLocaleString()} G</div>
                  </div>
                  <div className="parchment-box rounded-[6px] p-2 text-center">
                    <div className="text-[14px] text-[#6e4526]">累積投資</div>
                    <div className="tabular-nums text-[16px]">{state.investment.toLocaleString()} G</div>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="parchment-box rounded-[6px] px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold">預金 / 引出</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => onDeposit(1000)} className="parchment-pill-btn px-2.5 py-1 text-[13.5px] font-bold cursor-pointer">預入1000</button>
                      <button type="button" onClick={() => onDeposit(5000)} className="parchment-pill-btn px-2.5 py-1 text-[13.5px] font-bold cursor-pointer">預入5000</button>
                      <button type="button" onClick={() => onWithdraw(1000)} className="parchment-pill-btn px-2.5 py-1 text-[13.5px] font-bold cursor-pointer">引出1000</button>
                    </div>
                  </div>
                  <div className="parchment-box rounded-[6px] px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold">借金返済</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => onRepayDebt(1000)} className="parchment-pill-btn px-3 py-1 text-[13.5px] font-bold cursor-pointer">1,000 G</button>
                      <button type="button" onClick={() => onRepayDebt(10000)} className="parchment-pill-btn px-3 py-1 text-[13.5px] font-bold cursor-pointer">10,000 G</button>
                    </div>
                  </div>
                  <div className="parchment-box rounded-[6px] px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold">街への投資・新聞・宝くじ</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => onInvest(1000)} className="parchment-pill-btn px-2.5 py-1 text-[13.5px] font-bold cursor-pointer">投資1000</button>
                      <button type="button" onClick={() => onInvest(5000)} className="parchment-pill-btn px-2.5 py-1 text-[13.5px] font-bold cursor-pointer">投資5000</button>
                      {(isNewspaperOfferUnlocked(state) || state.newspaperSubscribed) && (
                        <button type="button" onClick={onToggleNewspaper} className={`parchment-pill-btn px-2.5 py-1 text-[13px] font-bold cursor-pointer ${state.newspaperSubscribed ? 'is-active' : ''}`}>
                          新聞仕入:{state.newspaperSubscribed ? '契約中' : '未契約'}
                        </button>
                      )}
                      {state.day === 29 && (
                        <button type="button" onClick={onBuyLottery} className="parchment-pill-btn is-active px-2.5 py-1 text-[13px] font-bold cursor-pointer">
                          宝くじ500G
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : outingTab === 'daiku' ? (
              <div className="flex flex-col gap-2">
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-bold">売り棚を増設 (+1棚)</div>
                    <div className="text-[13px] text-[#6e4526] tabular-nums">現在 {state.shelfCount} / {MAX_SHELF_SLOTS} 棚</div>
                  </div>
                  <button
                    type="button"
                    disabled={state.shelfCount >= MAX_SHELF_SLOTS}
                    onClick={onExpandShelf}
                    className="parchment-pill-btn is-active px-4 py-1.5 text-[14.5px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    {state.shelfCount >= MAX_SHELF_SLOTS ? '最大' : `${nextShelfCost.toLocaleString()} G`}
                  </button>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-bold">倉庫・在庫容量を拡張 (+50)</div>
                    <div className="text-[13px] text-[#6e4526] tabular-nums">現在 {usedInventory} / {state.maxInventory} 個</div>
                  </div>
                  <button type="button" onClick={onExpandInventory} className="parchment-pill-btn is-active px-4 py-1.5 text-[14.5px] font-bold cursor-pointer whitespace-nowrap">
                    {nextInventoryCost.toLocaleString()} G
                  </button>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-bold">倉庫・保管できる種類枠を拡張 (+2種類)</div>
                    <div className="text-[13px] text-[#6e4526] tabular-nums">現在 {usedItemTypes} / {maxItemTypes} 種類</div>
                  </div>
                  <button type="button" onClick={onExpandItemTypes} className="parchment-pill-btn is-active px-4 py-1.5 text-[14.5px] font-bold cursor-pointer whitespace-nowrap">
                    {nextItemTypesCost.toLocaleString()} G
                  </button>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-bold">お店の掃除（汚れをリセット）</div>
                    <div className="text-[13px] text-[#6e4526] tabular-nums">現在の汚れ：{state.dirt}（HP -5）</div>
                  </div>
                  <button type="button" onClick={onCleanDirt} className="parchment-pill-btn px-4 py-1.5 text-[14.5px] font-bold cursor-pointer">
                    掃除する
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 flex-1">
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIMAL_DEFS.map((animal) => {
                    const count = state.animals[animal.id] ?? 0;
                    return (
                      <div
                        key={animal.id}
                        className="parchment-box rounded-[6px] px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-[15px] font-bold leading-tight truncate">
                            {animal.name} <span className="text-[#6e4526]">({count}頭)</span>
                          </div>
                          <div className="text-[12.5px] font-bold text-[#6e4526] leading-tight truncate">
                            {animal.effectText}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyAnimal(animal.id)}
                          className="parchment-pill-btn is-active px-3 py-1 text-[13.5px] font-bold whitespace-nowrap cursor-pointer shrink-0"
                        >
                          {animal.price} G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'special' ? (
          <div className="w-full h-full p-2.5 flex flex-col gap-2.5 overflow-y-auto">
            {/* Single-Screen Special Panel: Ruveru + All 8 Animals ON/OFF together */}
            <div className="flex items-center justify-between shrink-0">
              <span className="text-[18px] font-extrabold text-[#2c1509]">🐾 特殊管理（執事ルヴェル・動物ON/OFF）</span>
              <button
                type="button"
                onClick={() => onChangeView('town')}
                className="parchment-pill-btn is-active px-3.5 py-1 text-[14.5px] font-bold cursor-pointer"
              >
                閉じる
              </button>
            </div>

            {/* Ruveru Butler Assignment + Auto-Restock */}
            <div className="parchment-box rounded-[8px] p-3 flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[16px] font-extrabold text-[#2c1509]">執事ルヴェルの役割（毎晩発動）</span>
                <button
                  type="button"
                  onClick={onCycleAutoRestock}
                  className="parchment-pill-btn is-active px-3 py-1 text-[14px] font-bold cursor-pointer"
                  title="タップで全商品の自動仕入れ上限を一括変更"
                >
                  一括自動仕入れ上限:{' '}
                  {state.autoRestockLimit <= 0
                    ? 'OFF'
                    : state.autoRestockLimit >= 999
                      ? '最大'
                      : `${state.autoRestockLimit}個`}
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {(
                  [
                    { id: 'none', label: 'お休み' },
                    { id: 'clean', label: '掃除(汚-5)' },
                    { id: 'attract', label: '客寄(人+4)' },
                    { id: 'rest', label: '労い(名+1)' },
                    { id: 'develop', label: '開発(技+1)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetRuveruTask(opt.id)}
                    className={`parchment-pill-btn py-2 px-1.5 text-[14px] font-bold cursor-pointer ${
                      (state.ruveruTask ?? 'none') === opt.id ? 'is-active' : ''
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* All 8 Animals ON/OFF filling remaining space evenly */}
            <div className="flex-1 min-h-0 flex flex-col gap-1.5">
              <div className="text-[14.5px] font-extrabold text-[#2c1509] px-0.5 shrink-0">
                牧場の動物たち（毎朝の生産ON/OFF）
              </div>
              <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-2">
                {ANIMAL_DEFS.map((animal) => {
                  const count = state.animals[animal.id] ?? 0;
                  const isActive = state.animalActive?.[animal.id] ?? true;
                  return (
                    <div
                      key={animal.id}
                      className="parchment-box rounded-[8px] px-3 py-2 flex items-center justify-between gap-2 min-w-0 h-full"
                    >
                      <div className="min-w-0 flex flex-col justify-center">
                        <div className="text-[15.5px] font-extrabold leading-tight truncate">
                          {animal.name} <span className="text-[#6e4526]">({count}頭)</span>
                        </div>
                        <div className="text-[13px] font-bold text-[#6e4526] leading-tight truncate mt-0.5">
                          {animal.effectText}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleAnimalActive(animal.id)}
                        className={`parchment-pill-btn px-3.5 py-1.5 text-[14px] font-bold cursor-pointer shrink-0 ${
                          isActive ? 'is-active' : 'opacity-60'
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
        ) : viewMode === 'settings' ? (
          <div className="w-full h-full p-2.5 flex flex-col gap-2 overflow-y-auto">
            {/* Big Tabs: 設定 / 情報 / 図鑑 */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'settings', label: '⚙️ 設定' },
                    { id: 'info', label: '📊 お店の情報' },
                    { id: 'encyclopedia', label: `📖 図鑑 (${discoveredItems.length}/${SPEC_ITEMS.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSettingsTab(tab.id)}
                    className={`parchment-pill-btn px-3 py-1 text-[14.5px] font-bold cursor-pointer ${
                      settingsTab === tab.id ? 'is-active' : ''
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onChangeView('town')}
                className="parchment-pill-btn is-active px-3 py-1 text-[14px] font-bold cursor-pointer"
              >
                閉じる
              </button>
            </div>

            {settingsTab === 'settings' ? (
              <div className="flex flex-col gap-2">
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between">
                  <span className="text-[15.5px] font-bold">営業スピード / 効果音</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={onToggleSpeed} className="parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer">
                      {state.speed === 1 ? '通常 ×1' : '高速 ×2'}
                    </button>
                    <button type="button" onClick={onToggleSound} className="parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer">
                      効果音: {state.soundEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-bold">音楽 (BGM)</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onToggleBgm}
                      className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                        state.bgmEnabled ? 'is-active' : ''
                      }`}
                    >
                      BGM: {state.bgmEnabled ? 'ON' : 'OFF'}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round((state.bgmVolume ?? 0.5) * 100)}
                      onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
                      aria-label="音楽ボリューム"
                      className="w-32 accent-[#8b5a2b] cursor-pointer"
                    />
                    <span className="text-[13.5px] font-bold tabular-nums w-10 text-right">
                      {Math.round((state.bgmVolume ?? 0.5) * 100)}%
                    </span>
                  </div>
                </div>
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
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-bold whitespace-nowrap">毎朝の自動仕入れ上限（棚の商品）</span>
                  <div className="flex gap-1">
                    {(
                      [
                        { value: 0, label: 'OFF' },
                        { value: 10, label: '10個' },
                        { value: 20, label: '20個' },
                        { value: 30, label: '30個' },
                        { value: 50, label: '50個' },
                        { value: 999, label: '最大' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onSetAutoRestockLimit(opt.value)}
                        className={`parchment-pill-btn px-2 py-1 text-[13.5px] font-bold cursor-pointer ${
                          state.autoRestockLimit === opt.value ? 'is-active' : ''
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
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between">
                  <span className="text-[15.5px] font-bold">加工200個販売解禁</span>
                  <button
                    type="button"
                    onClick={onToggleStrictProcess}
                    className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                      state.strictProcessUnlock ? 'is-active' : ''
                    }`}
                  >
                    {state.strictProcessUnlock ? '本家準拠 (200個)' : '制限なし'}
                  </button>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between">
                  <span className="text-[15.5px] font-bold">セーブデータ初期化</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetGame();
                      onChangeView('town');
                    }}
                    className="parchment-pill-btn px-3 py-1 text-[14px] font-bold text-[#8c1d18] cursor-pointer"
                  >
                    リセット
                  </button>
                </div>
              </div>
            ) : settingsTab === 'info' ? (
              <div className="parchment-box rounded-[6px] p-3 grid grid-cols-2 gap-x-5 gap-y-2 text-[15px] font-bold">
                <div className="flex justify-between"><span>現在Lv / EXP</span><span className="tabular-nums">Lv{state.level} ({state.exp}/100)</span></div>
                <div className="flex justify-between"><span>借金残高</span><span className="tabular-nums text-[#8c1d18]">{state.debt.toLocaleString()} G</span></div>
                <div className="flex justify-between"><span>銀行預金</span><span className="tabular-nums">{state.bankDeposit.toLocaleString()} G</span></div>
                <div className="flex justify-between"><span>累積投資</span><span className="tabular-nums">{state.investment.toLocaleString()} G</span></div>
                <div className="flex justify-between"><span>HP / 汚れ</span><span className="tabular-nums">{state.hp}/{state.maxHp} ・ 汚れ{state.dirt}</span></div>
                <div className="flex justify-between"><span>在庫容量</span><span className="tabular-nums">{usedInventory} / {state.maxInventory}</span></div>
                <div className="flex justify-between"><span>名声 / 技術</span><span className="tabular-nums">{state.fame} / {state.tech}</span></div>
                <div className="flex justify-between"><span>人気 / 評判</span><span className="tabular-nums">{state.popularity} / {state.hinpu}</span></div>
                <div className="flex justify-between"><span>店舗属性</span><span className="tabular-nums">薬{storeAttrs.medicine} 食{storeAttrs.food} 生{storeAttrs.life} 名{storeAttrs.specialty}</span></div>
                <div className="flex justify-between"><span>ギルドP / 累計売上</span><span className="tabular-nums">{state.guildPoints ?? 0}P / {state.totalEarnedGold.toLocaleString()}G</span></div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 flex-1 min-h-0">
                <div className="flex items-center justify-between gap-1 shrink-0">
                  <div className="flex gap-1">
                    {(['全て', '薬品', '食品', '生活用品', '名産品'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setEncCategory(cat);
                          setEncPage(0);
                        }}
                        className={`parchment-pill-btn px-2.5 py-0.5 text-[13px] font-bold cursor-pointer ${
                          encCategory === cat ? 'is-active' : ''
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[13.5px] font-bold">
                    <button type="button" onClick={() => setEncPage((p) => (p - 1 + encTotalPages) % encTotalPages)} className="parchment-pill-btn px-2.5 py-0.5 cursor-pointer">◀ 前</button>
                    <span className="tabular-nums">{safeEncPage + 1} / {encTotalPages}</span>
                    <button type="button" onClick={() => setEncPage((p) => (p + 1) % encTotalPages)} className="parchment-pill-btn px-2.5 py-0.5 cursor-pointer">次 ▶</button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 flex-1">
                  {encPageItems.map((it) => {
                    const found = discoveredItems.includes(it.id) || (state.soldCounts[it.id] ?? 0) > 0;
                    const sold = state.soldCounts[it.id] ?? 0;
                    return (
                      <div
                        key={it.id}
                        className={`parchment-box rounded-[6px] px-2.5 py-1.5 flex items-center gap-2 min-w-0 ${
                          found ? '' : 'opacity-60'
                        }`}
                      >
                        <img src={it.icon} alt="" className={`pixel-art w-7 h-7 object-contain shrink-0 ${found ? '' : 'brightness-0 opacity-40'}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-1 text-[14px] font-bold leading-tight">
                            <span className="truncate">{found ? it.name : `No.${it.id} ？？？`}</span>
                            {found && <span className="text-[#7c3d0c] shrink-0">{it.price}G</span>}
                          </div>
                          <div className="text-[12px] font-bold text-[#6e4526] leading-tight truncate">
                            {found ? `売れやすさ${it.demand} / 販売${sold} / ${it.tier}` : `${it.category}（未発見）`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-full p-1.5 flex flex-col gap-1.5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExplorer('firu');
                    setSelectedTargetDropKey(null);
                  }}
                  className={`parchment-pill-btn pl-1.5 pr-3 py-1 text-[14px] font-bold cursor-pointer flex items-center gap-1.5 ${
                    selectedExplorer === 'firu' ? 'is-active' : ''
                  }`}
                >
                  <img
                    src={
                      (state.firuInjuryDays ?? 0) > 0
                        ? ASSET_PATHS.firuExpressions.sigh
                        : state.firuMission
                          ? ASSET_PATHS.firuExpressions.happy
                          : ASSET_PATHS.firuExpressions.normal
                    }
                    alt="フィル"
                    className="pixel-art w-7 h-7 object-contain rounded bg-[#2c1509]/15 shrink-0"
                    draggable={false}
                  />
                  <span>
                    フィル Lv{state.firuLv}
                    {state.firuMission
                      ? ` (探索中あと${state.firuMission.daysRemaining}日)`
                      : (state.firuInjuryDays ?? 0) > 0
                        ? ` (休養あと${state.firuInjuryDays}日)`
                        : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExplorer('sio');
                    setSelectedTargetDropKey(null);
                  }}
                  className={`parchment-pill-btn pl-1.5 pr-3 py-1 text-[14px] font-bold cursor-pointer flex items-center gap-1.5 ${
                    selectedExplorer === 'sio' ? 'is-active' : ''
                  }`}
                >
                  <img
                    src={
                      (state.sioInjuryDays ?? 0) > 0
                        ? ASSET_PATHS.sioExpressions.tired
                        : state.sioMission
                          ? ASSET_PATHS.sioExpressions.happy
                          : ASSET_PATHS.sioExpressions.normal
                    }
                    alt="シオ"
                    className="pixel-art w-7 h-7 object-contain rounded bg-[#2c1509]/15 shrink-0"
                    draggable={false}
                  />
                  <span>
                    シオ Lv{state.sioLv}
                    {state.sioMission
                      ? ` (探索中あと${state.sioMission.daysRemaining}日)`
                      : (state.sioInjuryDays ?? 0) > 0
                        ? ` (休養あと${state.sioInjuryDays}日)`
                        : ''}
                  </span>
                </button>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {selectedMission && (
                  <button
                    type="button"
                    onClick={() => onCancelExploration(selectedExplorer)}
                    className="parchment-pill-btn px-3 py-1 text-[13.5px] font-bold text-[#8c1d18] cursor-pointer"
                  >
                    探索を中止
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeView('town')}
                  className="parchment-pill-btn is-active px-3.5 py-1 text-[14px] font-bold cursor-pointer"
                >
                  閉じる
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 shrink-0">
              {explorerAreas.map((area) => {
                const isAreaUnlocked = unlockedAreas.includes(area.id);
                const rate = Math.max(5, Math.min(90, explorerLv + area.modifier));
                const areaDays = getExpeditionDays(explorerLv, area.areaNumber);
                const areaCost = getExpeditionCost(selectedExplorer, area.areaNumber);
                const areaRuns = state.areaExploreCounts?.[area.id] ?? 0;
                const qtyBonus = getAreaQuantityBonus(areaRuns);
                const isSelected = area.id === selectedArea.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    disabled={!isAreaUnlocked}
                    onClick={() => {
                      setSelectedAreaId(area.id);
                      setSelectedTargetDropKey(null);
                    }}
                    className={`parchment-row-btn rounded-[6px] px-2.5 py-1.5 text-left min-w-0 ${
                      isAreaUnlocked ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    } ${isSelected && isAreaUnlocked ? 'is-selected ring-1 ring-amber-700' : ''}`}
                  >
                    <div className="text-[14px] font-bold leading-tight truncate">
                      {isAreaUnlocked ? area.name : '🔒 ？？？'}
                    </div>
                    <div className="text-[11.5px] font-bold tabular-nums text-[#7c3d0c] leading-tight">
                      {isAreaUnlocked
                        ? `${rate}% / ${areaDays}日 / ${areaCost.toLocaleString()}G${qtyBonus > 0 ? ` (+${qtyBonus})` : ''}`
                        : '未解放'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="parchment-box rounded-[6px] p-2 flex flex-col gap-1.5 shrink-0">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTargetDropKey(null)}
                  className={`parchment-row-btn rounded-[5px] px-2 py-1 text-[13.5px] font-bold text-left cursor-pointer truncate ${
                    selectedTargetDropKey === null ? 'is-selected' : ''
                  }`}
                >
                  {selectedTargetDropKey === null ? '▶ ' : ''}自由探索（新発見）
                </button>
                {selectedArea.drops.map((drop) => {
                  const isFound = discoveredKeys.includes(drop.dropKey);
                  const isPicked = selectedTargetDropKey === drop.dropKey;
                  return (
                    <button
                      key={drop.dropKey}
                      type="button"
                      disabled={!isFound}
                      onClick={() => setSelectedTargetDropKey(drop.dropKey)}
                      className={`parchment-row-btn rounded-[5px] px-2 py-1 text-[13.5px] font-bold text-left truncate ${
                        isFound ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                      } ${isPicked ? 'is-selected' : ''}`}
                    >
                      {isPicked ? '▶ ' : ''}
                      {isFound ? drop.itemName : '？？？'}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={selectedInjuryDays > 0 || !!selectedMission || state.gold < expeditionCost}
                onClick={() => onExplore(selectedExplorer, selectedArea.id, selectedTargetDropKey)}
                className="parchment-pill-btn is-active w-full py-1.5 text-[15px] font-bold cursor-pointer disabled:opacity-50"
              >
                {selectedMission
                  ? `「${selectedMission.areaName}」を探索中…（あと${selectedMission.daysRemaining}日で帰還）`
                  : selectedInjuryDays > 0
                    ? `重傷休養中（あと${selectedInjuryDays}日で復帰）`
                    : state.gold < expeditionCost
                      ? `所持金不足（依頼料 ${expeditionCost.toLocaleString()}G）`
                      : `${selectedArea.name}へ出発！（依頼料 ${expeditionCost.toLocaleString()}G / 所要 ${estimatedDays}日）`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Message Box (hidden on daily_report so the presentation fills the window) */}
      {viewMode !== 'daily_report' && (
        <div
          className="parchment-box rounded-[6px] px-3 py-1.5 min-h-[42px] shrink-0 flex items-center text-[15px] font-bold leading-tight text-[#2c1509]"
          data-testid="town-message"
        >
          {state.townMessage}
        </div>
      )}
    </section>
  );
};
