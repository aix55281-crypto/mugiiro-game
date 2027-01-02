import React, { useEffect, useMemo, useState } from 'react';
import { RpgIcon } from './RpgIcon';
import { RANK_LABELS } from '../game/adventureCatalog';
import {
  formatExpiryStatus,
  getItemExpiryInfo,
  getLotBreakdown,
  getShortestDaysLeft,
} from '../game/expiration';
import {
  ASSET_PATHS,
  AutoProcessCount,
  formatCompactCount,
  GameState,
  ProcessBatchSize,
} from '../game/gameData';
import {
  canFitProcessedOutput,
  getAutoProcessSlotCap,
  getAutoProcessSlotGrade,
  getDirectWholesaleUnitPrice,
  getEffectiveAutoProcessTarget,
  getExpandAutoProcessSlotsCost,
  getFreeInventory,
  getMaxFeasibleProcessCount,
  getOwnedProcessableItems,
  getProcessingLockStatus,
  getProcessSpec,
  MAX_AUTO_PROCESS_SLOTS,
  normalizeAutoProcessCount,
} from '../game/gameEngine';
import { getProcessHpMultiplier } from '../game/monthlyGoals';
import { playSfx } from '../game/sfx';
import { SPEC_ITEM_MAP, SPEC_ITEMS } from '../game/specCatalog';

interface AlchemyPanelProps {
  state: GameState;
  onClose: () => void;
  onSelectProcessItem: (itemId: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onConfirmProcess: (itemId: number) => void;
  onCycleNext: () => void;
  onToggleAutoProcess: (itemId: number) => void;
  onSetAutoProcessSlot: (slotIndex: number, itemId: number | null) => void;
  onSetAutoProcessCount: (itemId: number, count: AutoProcessCount) => void;
  onSetAllAutoProcessCounts: (count: AutoProcessCount) => void;
}

const ITEMS_PER_PAGE = 6;
const BATCH_OPTIONS: Array<{ value: ProcessBatchSize; label: string }> = [
  { value: 1, label: '×1' },
  { value: 5, label: '×5' },
  { value: 10, label: '×10' },
  { value: 'max', label: '全部' },
];

function buildAutoCountPresets(cap: number): Array<{ value: AutoProcessCount; label: string }> {
  const base = cap <= 10 ? [1, 3, 5] : cap <= 20 ? [1, 5, 10] : cap <= 50 ? [5, 10, 20, 30] : [10, 20, 40, 60];
  return [
    ...base.filter((n) => n < cap).map((n) => ({ value: n as AutoProcessCount, label: `${n}個` })),
    { value: 'fit_free' as const, label: '空き分' },
    { value: 'max' as const, label: `上限${cap}` },
  ];
}

function buildAutoCountSelectOptions(cap: number): number[] {
  const out: number[] = [];
  const head = Math.min(10, cap - 1);
  for (let n = 1; n <= head; n++) out.push(n);
  for (let n = 15; n < cap; n += 5) out.push(n);
  return out;
}

export const AlchemyPanel: React.FC<AlchemyPanelProps> = ({
  state,
  onClose,
  onSelectProcessItem,
  onChangeBatchSize,
  onConfirmProcess,
  onToggleAutoProcess,
  onSetAutoProcessSlot,
  onSetAutoProcessCount,
}) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'auto'>('manual');
  const [selectedAutoSlot, setSelectedAutoSlot] = useState<number>(0);
  const [autoSort, setAutoSort] = useState<'profit' | 'price' | 'rate'>('profit');
  const [page, setPage] = useState(0);

  const ownedProcessable = getOwnedProcessableItems(state);
  const totalPages = Math.max(1, Math.ceil(ownedProcessable.length / ITEMS_PER_PAGE));

  const selectedIndex = Math.max(
    0,
    ownedProcessable.findIndex((it) => it.id === state.selectedProcessItemId)
  );
  const selectedItem = ownedProcessable[selectedIndex] ?? null;

  useEffect(() => {
    const targetPage = Math.floor(selectedIndex / ITEMS_PER_PAGE);
    if (targetPage !== page && targetPage < totalPages) {
      setPage(targetPage);
    }
  }, [selectedIndex, totalPages]);

  const safePage = Math.min(page, totalPages - 1);
  const startIdx = safePage * ITEMS_PER_PAGE;
  const pageItems = ownedProcessable.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const outDef =
    selectedItem && selectedItem.processingOutputId !== null
      ? SPEC_ITEM_MAP[selectedItem.processingOutputId]
      : null;
  const synthesizedSet = useMemo(
    () => new Set(state.synthesizedItemIds ?? []),
    [state.synthesizedItemIds]
  );
  const isOutRevealed = outDef ? synthesizedSet.has(outDef.id) : false;
  const stock = selectedItem ? (state.inventory[selectedItem.id] ?? 0) : 0;
  const outStock = outDef ? (state.inventory[outDef.id] ?? 0) : 0;
  const outSold = outDef ? (state.soldCounts[outDef.id] ?? 0) : 0;
  const lock = selectedItem ? getProcessingLockStatus(state, selectedItem.id) : null;
  const unlocked = lock ? !lock.locked : false;
  const procSpec = selectedItem
    ? getProcessSpec(selectedItem, state.tech, state)
    : { requiredInput: 1, successRate: 0, impossible: true };
  const successRate = procSpec.successRate;
  const requiredInput = procSpec.requiredInput;
  const hpPerInput = Math.max(1, Math.round(4 * getProcessHpMultiplier(state)));
  const hpPerAttempt = procSpec.impossible ? 0 : requiredInput * hpPerInput;
  const plannedCount = procSpec.impossible
    ? 0
    : getMaxFeasibleProcessCount(state, stock, requiredInput);
  const canFitType =
    selectedItem && outDef
      ? canFitProcessedOutput(
          state,
          selectedItem.id,
          outDef.id,
          plannedCount > 0 ? plannedCount * requiredInput : requiredInput
        )
      : true;
  const unitProfit =
    selectedItem && outDef
      ? outDef.price - selectedItem.price * requiredInput
      : 0;
  const expectedOkCount = Math.round(((plannedCount * successRate) / 100) * 10) / 10;
  const expectedTotalGain =
    selectedItem && outDef
      ? Math.round(plannedCount * (successRate / 100) * outDef.price - plannedCount * requiredInput * selectedItem.price)
      : 0;
  const profitRatio =
    selectedItem && outDef && selectedItem.price > 0
      ? (outDef.price / selectedItem.price).toFixed(1)
      : null;

  const autoSlots = state.autoProcessSlots ?? 1;
  const autoIds = (state.autoProcessItemIds ?? []).slice(0, autoSlots);
  const isSelectedAuto = selectedItem ? autoIds.includes(selectedItem.id) : false;
  const safeSelectedAutoSlot = Math.min(Math.max(0, selectedAutoSlot), Math.max(0, autoSlots - 1));
  const selectedSlotCap = getAutoProcessSlotCap(state, safeSelectedAutoSlot);
  const nextExpandCost = getExpandAutoProcessSlotsCost(autoSlots);

  const lockBadgeFor = (reason: 'none' | 'boss' | 'tech' | 'sold' | 'impossible') => {
    if (reason === 'boss') return 'ボス';
    if (reason === 'tech' || reason === 'impossible') return '技術';
    if (reason === 'sold') return '販売';
    return '';
  };

  // Candidates for the dedicated Auto-Processing Shelf page:
  // union of discovered items, inventory keys, and sold items (>0), even at 0 warehouse stock!
  const autoCandidates = useMemo(() => {
    const alreadySet = new Set(autoIds);
    const knownIds = new Set<number>();
    for (const id of state.discoveredItemIds ?? []) knownIds.add(id);
    for (const idStr of Object.keys(state.inventory)) knownIds.add(Number(idStr));
    for (const [idStr, sold] of Object.entries(state.soldCounts ?? {})) {
      if ((sold ?? 0) > 0) knownIds.add(Number(idStr));
    }

    const entries = SPEC_ITEMS.filter(
      (def) =>
        knownIds.has(def.id) &&
        def.processingOutputId !== null &&
        !!SPEC_ITEM_MAP[def.processingOutputId] &&
        !alreadySet.has(def.id)
    )
      .map((def) => {
        const itemLock = getProcessingLockStatus(state, def.id);
        const itemSpec = getProcessSpec(def, state.tech, state);
        const targetDef = SPEC_ITEM_MAP[def.processingOutputId!]!;
        const unitMatCost = getDirectWholesaleUnitPrice(state, def.id);
        const targetQty = getEffectiveAutoProcessTarget(state, safeSelectedAutoSlot, def.id);
        const nightCost = targetQty * itemSpec.requiredInput * unitMatCost;
        const unitGain = targetDef.price - itemSpec.requiredInput * unitMatCost;
        return { def, targetDef, itemLock, itemSpec, unitMatCost, nightCost, unitGain };
      })
      .filter((e) => !e.itemLock.locked && !e.itemSpec.impossible);

    entries.sort((a, b) => {
      if (autoSort === 'price') return b.targetDef.price - a.targetDef.price || b.unitGain - a.unitGain;
      if (autoSort === 'rate') return b.itemSpec.successRate - a.itemSpec.successRate || b.unitGain - a.unitGain;
      return b.unitGain - a.unitGain || b.targetDef.price - a.targetDef.price;
    });
    return entries;
  }, [state, autoIds, selectedSlotCap, autoSort]);

  const handleAssignAutoItem = (itemId: number) => {
    onSetAutoProcessSlot(safeSelectedAutoSlot, itemId);
    // Advance selection to the next empty unlocked slot for smooth multi-slot setup
    const currentAfterSet = [...autoIds];
    const dupIdx = currentAfterSet.indexOf(itemId);
    if (dupIdx !== safeSelectedAutoSlot) {
      if (dupIdx >= 0) currentAfterSet.splice(dupIdx, 1);
      if (safeSelectedAutoSlot < currentAfterSet.length) {
        currentAfterSet[safeSelectedAutoSlot] = itemId;
      } else {
        currentAfterSet.push(itemId);
      }
    }
    const nextEmpty = Array.from({ length: autoSlots }).findIndex(
      (_, idx) => idx !== safeSelectedAutoSlot && currentAfterSet[idx] === undefined
    );
    if (nextEmpty >= 0) {
      setSelectedAutoSlot(nextEmpty);
    }
  };

  return (
    <section
      aria-label="加工画面"
      className="parchment-panel p-0 flex flex-col h-full min-w-0 min-h-0 overflow-hidden shadow-2xl rounded-[10px]"
    >
      {/* Unified Commercial RPG Walnut & Gold Header */}
      <header className="shrink-0 h-[50px] px-3 bg-gradient-to-b from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-b-[2.5px] border-[#d6a449] flex items-center justify-between gap-2 text-[#fdf3df]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[19px] font-black tracking-wide whitespace-nowrap">
            <RpgIcon name="alchemy" className="w-5 h-5 mr-1" />錬金・加工工房
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#1a2c4a] border border-[#60a5fa]/70 text-[#dbeafe] text-[12px] font-extrabold tabular-nums whitespace-nowrap">
            技術 {state.tech}
          </span>
          {activeTab === 'manual' && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#163d28] border border-[#4ade80]/70 text-[#dcfce7] text-[12px] font-extrabold tabular-nums whitespace-nowrap">
              HP {state.hp}/{state.maxHp}
            </span>
          )}
          {activeTab === 'manual' && (
            <div className="flex items-center gap-1 ml-1" aria-label="一度の加工数">
              {BATCH_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    playSfx('tab', state.soundEnabled);
                    onChangeBatchSize(opt.value);
                  }}
                  className={`px-2.5 py-1 rounded-[6px] border text-[12.5px] font-black leading-none cursor-pointer transition-all ${
                    state.processBatchSize === opt.value
                      ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509]'
                      : 'bg-[#2a1306] border-[#9a6736]/70 text-amber-100/90 hover:brightness-115'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="h-[32px] px-2.5 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] flex items-center gap-1.5 leading-none tabular-nums">
            <img src="./assets/game/icons_px/coin_gold.png" alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
            <span className="text-[15px] font-black text-[#fff1b8]">{state.gold.toLocaleString()}</span>
            <span className="text-[11px] font-extrabold text-[#e2aa3b]">G</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playSfx('close', state.soundEnabled);
              onClose();
            }}
            className="h-[32px] px-3 rounded-[7px] border-2 border-[#e2aa3b] bg-[#7c2d12] text-[#fff8e8] text-[13.5px] font-black cursor-pointer hover:brightness-115 whitespace-nowrap"
          >
            閉じる
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 p-2 flex flex-col gap-2 overflow-hidden">
        {/* Large High-Visibility Page Switcher Bar */}
        <div className="grid grid-cols-2 gap-2 shrink-0" role="tablist" aria-label="加工ページ切替">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'manual'}
            onClick={() => {
              playSfx('tab', state.soundEnabled);
              setActiveTab('manual');
            }}
            className={`py-2.5 px-3 rounded-[9px] border-2 text-[16px] font-black cursor-pointer transition-all flex items-center justify-center gap-2 ${
              activeTab === 'manual'
                ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#4a2410] text-[#2c1509] shadow-md'
                : 'bg-[#f4e4c7] border-[#9e6e3e]/70 text-[#5a3316] hover:bg-[#fff3d6]'
            }`}
          >
            <RpgIcon name="alchemy" className="w-4 h-4" />
            <span>手動で加工する</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'auto'}
            onClick={() => {
              playSfx('tab', state.soundEnabled);
              setActiveTab('auto');
            }}
            className={`py-2.5 px-3 rounded-[9px] border-2 text-[16px] font-black cursor-pointer transition-all flex items-center justify-center gap-2 ${
              activeTab === 'auto'
                ? 'bg-gradient-to-b from-[#1e3a5f] to-[#0f223d] border-[#fde047] text-[#fef08a] shadow-md'
                : 'bg-[#f4e4c7] border-[#9e6e3e]/70 text-[#1e3a5f] hover:bg-[#e5edf7]'
            }`}
          >
            <RpgIcon name="moon" className="w-4 h-4" />
            <span>自動加工</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[12px] font-black tabular-nums leading-none ${
                activeTab === 'auto'
                  ? 'bg-[#fde047] text-[#1e293b]'
                  : 'bg-[#1e3a5f] text-[#fef08a]'
              }`}
            >
              {autoIds.length} / {autoSlots}枠
            </span>
          </button>
        </div>

        {/* PAGE 1: MANUAL PROCESSING */}
        {activeTab === 'manual' ? (
          <>
            {/* Sub-header Pagination */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[12.5px] font-extrabold text-[#5a3316]">
                所持中の加工可能アイテム（{ownedProcessable.length}種）— タップで選択、右カードを押して加工！
              </span>
              <div className="flex items-center gap-1.5 shrink-0" aria-label="加工リストのページ切替">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tab', state.soundEnabled);
                    setPage((p) => (p - 1 + totalPages) % totalPages);
                  }}
                  className="parchment-pill-btn px-3 py-1 text-[13px] font-extrabold leading-tight cursor-pointer whitespace-nowrap"
                >
                  ‹ 前
                </button>
                <span className="text-[13.5px] font-extrabold tabular-nums text-[#2c1509] whitespace-nowrap px-1">
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tab', state.soundEnabled);
                    setPage((p) => (p + 1) % totalPages);
                  }}
                  className="parchment-pill-btn px-3 py-1 text-[13px] font-extrabold leading-tight cursor-pointer whitespace-nowrap"
                >
                  次 ›
                </button>
              </div>
            </div>

            {ownedProcessable.length === 0 ? (
              <div className="parchment-box rounded-[8px] flex-1 flex flex-col items-center justify-center p-4 text-center gap-2 text-[#5a3316]">
                <RpgIcon name="alchemy" className="w-8 h-8" />
                <div className="text-[18px] font-extrabold">
                  現在、加工できる所持商品がありません。
                </div>
                <div className="text-[14.5px] font-bold">
                  「市場」や「探索」で素材・武器を入手して、高利益の加工品に仕上げましょう！
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-[minmax(0,1.06fr)_auto_minmax(0,1fr)] gap-2 items-stretch flex-1 min-h-0 min-w-0 overflow-hidden">
                {/* Left: 6 items per page */}
                <div className="flex flex-col gap-1.5 h-full min-h-0 min-w-0 overflow-hidden" role="listbox" aria-label="加工できる商品">
                  {pageItems.map((def) => {
                    const itemStock = state.inventory[def.id] ?? 0;
                    const isSelected = selectedItem?.id === def.id;
                    const targetDef = def.processingOutputId !== null ? SPEC_ITEM_MAP[def.processingOutputId] : null;
                    const itemLock = getProcessingLockStatus(state, def.id);
                    const itemSpec = getProcessSpec(def, state.tech, state);
                    const autoSlotNum = autoIds.indexOf(def.id);
                    const isTargetRevealed = targetDef ? synthesizedSet.has(targetDef.id) : false;
                    const ratio =
                      targetDef && def.price > 0 ? (targetDef.price / def.price).toFixed(1) : null;
                    const srcDays = getShortestDaysLeft(state.inventoryBatches, def.id, itemStock);
                    const srcExp = formatExpiryStatus(def.id, srcDays);
                    const srcLots = getLotBreakdown(state.inventoryBatches, def.id, itemStock);
                    const showSrcExp = srcExp.tone !== 'none';
                    const srcExpBadge =
                      srcLots.hasMultipleLots && srcLots.urgentQty > 0
                        ? `残1×${srcLots.urgentQty}`
                        : srcLots.hasMultipleLots && srcLots.soonQty > 0
                          ? `残2×${srcLots.soonQty}`
                          : srcExp.shortText;

                    return (
                      <button
                        key={def.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => onSelectProcessItem(def.id)}
                        className={`parchment-row-btn rounded-[8px] px-2 py-1.5 flex-1 max-h-[16.6%] flex items-center gap-2 text-left cursor-pointer min-w-0 ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                          <img
                            src={def.icon}
                            alt=""
                            className="item-pixel w-11 h-11 object-contain select-none"
                            draggable={false}
                          />
                          {isSelected && (
                            <span
                              className="rpg-cursor-sm absolute -top-0.5 -left-1 pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex items-center gap-1 min-w-0">
                              {itemLock.locked && (
                                <span className="text-[15px] leading-none shrink-0" title={itemLock.message}>
                                  {lockBadgeFor(itemLock.reason)}
                                </span>
                              )}
                              <span className="text-[18.5px] font-black leading-tight truncate">
                                {def.name}
                              </span>
                              <span className="px-1.5 py-[2px] rounded bg-[#5c3018]/12 border border-[#8c5a2b]/40 text-[#5c3018] text-[11px] font-black leading-none shrink-0">
                                {RANK_LABELS[itemLock.rank]}
                              </span>
                              {autoSlotNum >= 0 && (
                                <span className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black leading-none shrink-0">
                                  自動{autoSlotNum + 1}
                                </span>
                              )}
                              {showSrcExp && (
                                <span
                                  className={`px-1.5 py-[2px] rounded text-[10.5px] font-black leading-none shrink-0 text-white ${
                                    srcExp.tone === 'urgent' || srcExp.tone === 'today'
                                      ? 'bg-[#dc2626]'
                                      : srcExp.tone === 'soon'
                                        ? 'bg-[#ea580c]'
                                        : 'bg-[#2563eb]'
                                  }`}
                                >
                                  {srcExpBadge}
                                </span>
                              )}
                            </div>
                            <span className="text-[17.5px] font-black tabular-nums leading-none shrink-0 text-[#7c3d0c]">
                              {itemStock}個
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 text-[13.5px] font-bold text-[#6e4526] leading-tight truncate">
                            <span className="truncate">
                              {targetDef && isTargetRevealed
                                ? `→ ${targetDef.name}（${def.price}G→${targetDef.price}G${ratio ? ` ×${ratio}` : ''}）`
                                : `→ ？？？（${def.price}G→？？？G）`}
                            </span>
                            <span className="shrink-0 tabular-nums text-[12.5px]">
                              {itemLock.reason === 'boss'
                                ? `${itemLock.requiredBossAreaName}ボス`
                                : itemLock.reason === 'tech' || itemSpec.impossible
                                  ? `要技${itemLock.requiredTech}`
                                  : itemLock.reason === 'sold'
                                    ? `売${itemLock.currentSold}/${itemLock.requiredSold}`
                                    : `要${itemSpec.requiredInput}個・${itemSpec.successRate}%`}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Center Arrow */}
                <div className="flex items-center justify-center" aria-hidden="true">
                  <svg width="24" height="38" viewBox="0 0 34 44" fill="none">
                    <path
                      d="M3 15H17V6L31 22L17 38V29H3V15Z"
                      fill="#f6e6c8"
                      stroke="#4a2410"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                {/* Right: Rich Zero-Waste Synthesis Recipe Card + Execute */}
                <div className="flex flex-col gap-1.5 h-full min-h-0 min-w-0 overflow-hidden">
                  <button
                    type="button"
                    disabled={!selectedItem}
                    onClick={() => selectedItem && onConfirmProcess(selectedItem.id)}
                    className={`parchment-box rounded-[10px] p-2.5 flex flex-col justify-between gap-1.5 flex-1 min-h-0 min-w-0 w-full overflow-hidden text-left cursor-pointer transition-all hover:brightness-[1.02] active:translate-y-[1px] disabled:opacity-50 ${
                      selectedItem && unlocked
                        ? 'ring-2 ring-amber-600/80 shadow-md'
                        : 'opacity-92'
                    }`}
                    aria-label={outDef ? `タップして「${isOutRevealed ? outDef.name : '？？？'}」に加工する` : '加工実行'}
                  >
                    {outDef && lock && selectedItem && (
                      <>
                        {/* 1. Compact Header Badges */}
                        <div className="w-full min-w-0 flex items-center justify-between gap-1.5 text-[11px] font-black shrink-0 flex-wrap">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="px-1.5 py-0.5 rounded-full bg-[#5c3018] text-[#fde68a] whitespace-nowrap">
                              {RANK_LABELS[lock.rank]}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full bg-[#5c3018]/12 border border-[#8c5a2b]/35 text-[#5c3018] whitespace-nowrap">
                              {isOutRevealed ? `${outDef.category} / ${outDef.tier}` : '？？？ / ？？？'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#6e4526] tabular-nums whitespace-nowrap shrink-0">
                            {isOutRevealed ? (
                              <>
                                <span>完成品 <strong className="text-[#2c1509]">{outStock}個</strong></span>
                                <span title={`${outSold.toLocaleString()}個`}>累計販売 <strong className="text-[#2c1509]">{formatCompactCount(outSold)}個</strong></span>
                              </>
                            ) : (
                              <span className="text-[#92400e]">未発見のレシピ</span>
                            )}
                          </div>
                        </div>

                        {/* 2. Hero Synthesis Visual Showcase (Stacked vertically so full names always fit!) */}
                        <div className="w-full min-w-0 rounded-[9px] bg-gradient-to-b from-[#fffaf0] to-[#edd8b2] border-2 border-[#b08350] px-2.5 py-1.5 flex flex-col gap-1 shadow-inner shrink-0 overflow-hidden">
                          {/* Top Row: Material */}
                          <div className="w-full min-w-0 flex items-center gap-2.5 rounded-[7px] bg-[#fffdf7]/85 border border-[#c9a374]/80 px-2 py-1">
                            <div className="w-[40px] h-[40px] rounded-[7px] border-2 border-[#8c5a2b] bg-[#fffdf7] flex items-center justify-center shrink-0 shadow-sm">
                              <img
                                src={selectedItem.icon}
                                alt={selectedItem.name}
                                className="item-pixel w-[32px] h-[32px] object-contain select-none"
                                draggable={false}
                              />
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-1.5 py-[1px] rounded bg-[#5c3018]/12 text-[#7c5333] text-[10px] font-black leading-none shrink-0">
                                  素材
                                </span>
                                <span className="text-[11px] font-extrabold text-[#7c3d0c] tabular-nums leading-none whitespace-nowrap">
                                  {requiredInput}個使用 / 残{stock}個
                                </span>
                              </div>
                              <span className="text-[14.5px] font-black text-[#2c1509] leading-tight break-words">
                                {selectedItem.name}
                              </span>
                            </div>
                          </div>

                          {/* Center Down Arrow */}
                          <div className="flex items-center justify-center -my-1.5 z-10 pointer-events-none" aria-hidden="true">
                            <span className="w-5 h-5 rounded-full bg-[#fef3c7] border-2 border-[#b45309] text-[#b45309] text-[11px] font-black flex items-center justify-center shadow-sm leading-none">
                              ▼
                            </span>
                          </div>

                          {/* Bottom Row: Output Product */}
                          <div className="w-full min-w-0 flex items-center gap-2.5 rounded-[7px] bg-gradient-to-r from-[#fffef7] to-[#fef3c7]/80 border-2 border-[#d97706] px-2 py-1 shadow-sm">
                            {isOutRevealed ? (
                              <div className="w-[44px] h-[44px] rounded-[7px] border-2 border-[#d97706] bg-[#fffef7] flex items-center justify-center shrink-0 shadow-sm">
                                <img
                                  src={outDef.icon}
                                  alt={outDef.name}
                                  className="item-pixel w-[36px] h-[36px] object-contain select-none drop-shadow-sm"
                                  draggable={false}
                                />
                              </div>
                            ) : (
                              <div
                                className="w-[44px] h-[44px] rounded-[7px] border-2 border-[#d97706] bg-[#2c1509] text-[#fde68a] text-[22px] font-black flex items-center justify-center shrink-0 shadow-sm select-none"
                                aria-label="未知のアイテム"
                              >
                                ？
                              </div>
                            )}
                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-1.5 py-[1px] rounded bg-[#dcfce7] border border-[#86efac] text-[#166534] text-[10px] font-black leading-none shrink-0">
                                  完成品
                                </span>
                                <span className="px-1.5 py-[1px] rounded-full bg-[#dcfce7] border border-[#86efac] text-[#166534] text-[11px] font-black tabular-nums leading-none whitespace-nowrap">
                                  {isOutRevealed
                                    ? `売値 ${outDef.price.toLocaleString()}G${profitRatio ? ` (×${profitRatio})` : ''}`
                                    : '売値 ？？？G'}
                                </span>
                              </div>
                              <span className="text-[15.5px] font-black text-[#241005] leading-tight break-words">
                                {isOutRevealed ? outDef.name : '？？？'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 3. Crisp 4-Tile Recipe Stats Grid */}
                        <div className="w-full min-w-0 grid grid-cols-4 gap-1 shrink-0 tabular-nums">
                          <div className="rounded-[6px] bg-[#fffaf0] border border-[#c9a374] px-1 py-1 flex flex-col items-center min-w-0">
                            <span className="text-[9.5px] font-bold text-[#7c5333] leading-none truncate max-w-full">売値UP</span>
                            <span className="text-[11.5px] font-black text-[#166534] leading-tight mt-0.5 whitespace-nowrap">
                              {selectedItem.price}→{isOutRevealed ? `${outDef.price}G` : '？？？'}
                            </span>
                          </div>
                          <div className="rounded-[6px] bg-[#fffaf0] border border-[#c9a374] px-1 py-1 flex flex-col items-center min-w-0">
                            <span className="text-[9.5px] font-bold text-[#7c5333] leading-none truncate max-w-full">1回コスト</span>
                            <span className="text-[11.5px] font-black text-[#7c2d12] leading-tight mt-0.5 whitespace-nowrap">
                              HP-{hpPerAttempt}/2分
                            </span>
                          </div>
                          <div className="rounded-[6px] bg-[#fffaf0] border border-[#c9a374] px-1 py-1 flex flex-col items-center min-w-0">
                            <span className="text-[9.5px] font-bold text-[#7c5333] leading-none truncate max-w-full">需要</span>
                            <span className="text-[11.5px] font-black text-[#8f3f06] leading-tight mt-0.5 whitespace-nowrap">
                              需要 {isOutRevealed ? outDef.demand : '？？？'}
                            </span>
                          </div>
                          <div className="rounded-[6px] bg-[#fffaf0] border border-[#c9a374] px-1 py-1 flex flex-col items-center min-w-0">
                            <span className="text-[9.5px] font-bold text-[#7c5333] leading-none truncate max-w-full">1回粗利</span>
                            <span className={`text-[11.5px] font-black leading-tight mt-0.5 whitespace-nowrap ${!isOutRevealed ? 'text-[#7c5333]' : unitProfit >= 0 ? 'text-[#166534]' : 'text-[#b91c1c]'}`}>
                              {isOutRevealed ? `${unitProfit >= 0 ? '+' : ''}${unitProfit.toLocaleString()}G` : '？？？G'}
                            </span>
                          </div>
                        </div>

                        {/* 4. Description & Expected Yield Box (fills center purposefully!) */}
                        <div className="w-full min-w-0 flex-1 min-h-0 rounded-[7px] bg-[#f5e6ca]/75 border border-[#c9a374] px-2.5 py-1.5 flex flex-col justify-between gap-1 overflow-hidden">
                          <div className="flex flex-col gap-0.5 min-h-0 min-w-0">
                            <p className="m-0 text-[12px] font-bold text-[#3f1e0c] leading-snug line-clamp-2">
                              {isOutRevealed
                                ? outDef.description
                                : 'まだ一度も作っていない未知のアイテムです。加工に成功すると名前・価格・説明・属性などすべての情報が解放されます！'}
                            </p>
                            {(() => {
                              const inInfo = getItemExpiryInfo(selectedItem.id);
                              const outInfo = getItemExpiryInfo(outDef.id);
                              if (inInfo.kind === 'none' && outInfo.kind === 'none') return null;
                              const inLabel = inInfo.kind === 'none' ? '期限なし' : `${inInfo.label}${inInfo.maxDays}日`;
                              const outLabel = isOutRevealed
                                ? outInfo.kind === 'none'
                                  ? '期限なし'
                                  : `${outInfo.label}${outInfo.maxDays}日`
                                : '？？？';
                              return (
                                <span className="text-[10.5px] font-black text-[#1d4ed8] leading-none truncate">
                                  鮮度リセット：{inLabel} → {outLabel}
                                </span>
                              );
                            })()}
                          </div>
                          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-dashed border-[#c9a374] text-[10.5px] font-bold text-[#5a3316] tabular-nums min-w-0">
                            <span className="truncate">
                              {isOutRevealed
                                ? `薬${outDef.attrs.medicine}/食${outDef.attrs.food}/生${outDef.attrs.life}/名${outDef.attrs.specialty}`
                                : '薬？/食？/生？/名？'}
                            </span>
                            {plannedCount > 0 && unlocked && !procSpec.impossible ? (
                              <span className="font-black text-[#166534] whitespace-nowrap shrink-0">
                                {isOutRevealed
                                  ? `期待 約${expectedOkCount}個(${expectedTotalGain >= 0 ? '+' : ''}${expectedTotalGain.toLocaleString()}G)`
                                  : `期待 約${expectedOkCount}個（売値？？？G）`}
                              </span>
                            ) : lock.reason === 'sold' ? (
                              <span className="font-black text-[#92400e] whitespace-nowrap shrink-0">
                                解禁 {lock.currentSold}/{lock.requiredSold}個
                              </span>
                            ) : (
                              <span className="font-bold text-[#7c5333] whitespace-nowrap shrink-0">
                                要技術{lock.requiredTech} (現在{state.tech})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 5. Bold Non-Wrapping Execute CTA */}
                        <div
                          className={`w-full py-2 px-3 rounded-[8px] border-2 text-center shrink-0 ${
                            unlocked && !procSpec.impossible && plannedCount > 0 && canFitType
                              ? 'bg-gradient-to-b from-[#fde68a] via-[#f59e0b] to-[#d97706] border-[#4a2410] text-[#241005] shadow-[0_2px_0_#4a2410]'
                              : 'bg-[#e6d6bc] border-[#8c5a2b]/70 text-[#5a3316]'
                          }`}
                        >
                          {lock.locked ? (
                            <div className="text-[13.5px] font-black leading-snug">{lock.message}</div>
                          ) : stock < requiredInput ? (
                            <div className="text-[14px] font-black whitespace-nowrap">
                              在庫不足（必要 {requiredInput}個 / 所持 {stock}個）
                            </div>
                          ) : plannedCount <= 0 ? (
                            <div className="text-[13.5px] font-black whitespace-nowrap">
                              HPまたは本日の残り時間が不足しています
                            </div>
                          ) : !canFitType ? (
                            <div className="flex flex-col items-center leading-tight gap-0.5">
                              <span className="text-[13.5px] font-black whitespace-nowrap">
                                種類枠がいっぱい（新規商品のため空き枠が必要）
                              </span>
                              <span className="text-[11px] font-bold opacity-90 whitespace-nowrap">
                                素材を全部使い切るか、大工で種類枠を増築してください
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center leading-tight gap-0.5">
                              <span className="text-[16px] font-black whitespace-nowrap">
                                {isOutRevealed
                                  ? `› タップして ${plannedCount}回 加工する！`
                                  : `› タップして ${plannedCount}回 加工する！（未知のアイテムに挑戦！）`}
                              </span>
                              <span className="text-[11.5px] font-extrabold opacity-90 tabular-nums whitespace-nowrap">
                                消費 {plannedCount * requiredInput}個 ・ HP -{plannedCount * hpPerAttempt} ・ 時間 +{plannedCount * 2}分
                              </span>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </button>

                  {/* Compact Success Rate Bar + Auto-Process Toggle */}
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 shrink-0 min-w-0">
                    <div
                      className="parchment-box rounded-[7px] px-2.5 py-1.5 flex flex-col justify-center gap-1 min-w-0"
                      data-testid="alchemy-rate"
                    >
                      <div className="flex items-center justify-between text-[12px] font-black leading-none tabular-nums">
                        <span className="text-[#166534]">成功 {successRate}%</span>
                        <span className="text-[#991b1b] text-[11px]">失敗 {Math.max(0, 100 - successRate)}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#fca5a5] overflow-hidden border border-[#7c4d28]/40">
                        <div
                          className="h-full bg-gradient-to-r from-[#16a34a] to-[#4ade80] transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, successRate))}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!selectedItem}
                      onClick={() => selectedItem && onToggleAutoProcess(selectedItem.id)}
                      className={`px-2.5 py-1.5 rounded-[7px] border-2 text-[12px] font-black cursor-pointer whitespace-nowrap shrink-0 transition-all disabled:opacity-45 ${
                        isSelectedAuto
                          ? 'bg-[#1e3a5f] border-[#fde047] text-[#fef08a]'
                          : 'parchment-pill-btn text-[#2c1509]'
                      }`}
                    >
                      {isSelectedAuto ? '自動加工: ON' : '自動加工に登録'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (() => {
          const freeInv = getFreeInventory(state);
          const totalAutoQty = autoIds.reduce((sum, id, idx) => {
            const d = SPEC_ITEM_MAP[id];
            if (!d || d.processingOutputId === null || !SPEC_ITEM_MAP[d.processingOutputId]) return sum;
            const lk = getProcessingLockStatus(state, id);
            const sp = getProcessSpec(d, state.tech, state);
            if (lk.locked || sp.impossible || sp.requiredInput <= 0) return sum;
            return sum + getEffectiveAutoProcessTarget(state, idx, id);
          }, 0);
          const totalAutoCost = autoIds.reduce((sum, id, idx) => {
            const d = SPEC_ITEM_MAP[id];
            if (!d || d.processingOutputId === null || !SPEC_ITEM_MAP[d.processingOutputId]) return sum;
            const lk = getProcessingLockStatus(state, id);
            const sp = getProcessSpec(d, state.tech, state);
            if (lk.locked || sp.impossible || sp.requiredInput <= 0) return sum;
            return (
              sum +
              getEffectiveAutoProcessTarget(state, idx, id) *
                sp.requiredInput *
                getDirectWholesaleUnitPrice(state, id)
            );
          }, 0);

          const effectiveSelectedCap = Math.min(selectedSlotCap, Math.max(0, state.maxInventory));
          const selectedSlotItemId = autoIds[safeSelectedAutoSlot];
          const selectedSlotDef =
            selectedSlotItemId !== undefined ? SPEC_ITEM_MAP[selectedSlotItemId] : null;
          const selectedSlotTargetDef =
            selectedSlotDef && selectedSlotDef.processingOutputId !== null
              ? SPEC_ITEM_MAP[selectedSlotDef.processingOutputId]
              : null;
          const isSelectedSlotRevealed = Boolean(
            selectedSlotTargetDef && synthesizedSet.has(selectedSlotTargetDef.id)
          );
          const selectedSlotRawCount = selectedSlotDef
            ? normalizeAutoProcessCount(state.autoProcessItemCounts?.[selectedSlotDef.id])
            : null;
          const selectedSlotTarget = selectedSlotDef
            ? getEffectiveAutoProcessTarget(state, safeSelectedAutoSlot, selectedSlotDef.id)
            : effectiveSelectedCap;
          const selectedSlotIsFitFree = selectedSlotRawCount === 'fit_free';
          const selectedSlotIsMax =
            !selectedSlotIsFitFree &&
            (selectedSlotRawCount === null ||
              selectedSlotRawCount === 'max' ||
              selectedSlotTarget >= effectiveSelectedCap);

          return (
          /* PAGE 2: CLEAN 50/50 AUTOMATIC PROCESSING SHELF PAGE */
          <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,50fr)_minmax(0,50fr)] gap-2.5 overflow-hidden">
            {/* LEFT COLUMN: 5-Tier Wooden Auto-Processing Shelf */}
            <div className="flex flex-col min-h-0 min-w-0 overflow-hidden">
              <div className="wood-shelf-cabinet flex-1 min-h-0 flex flex-col">
                <div className="wood-shelf-body is-single-col flex-1 min-h-0">
                  <div
                    className="grid grid-cols-1 grid-rows-5 h-full p-[6px] gap-y-[6px]"
                    role="listbox"
                    aria-label="自動加工"
                  >
                    {Array.from({ length: MAX_AUTO_PROCESS_SLOTS }).map((_, slotIdx) => {
                      const isUnlockedSlot = slotIdx < autoSlots;
                      const isSelectedSlot = isUnlockedSlot && slotIdx === safeSelectedAutoSlot;
                      const itemId = isUnlockedSlot ? autoIds[slotIdx] : undefined;
                      const def = itemId !== undefined ? SPEC_ITEM_MAP[itemId] : null;
                      const targetDef =
                        def && def.processingOutputId !== null ? SPEC_ITEM_MAP[def.processingOutputId] : null;
                      const slotCap = getAutoProcessSlotCap(state, slotIdx);
                      const effectiveSlotCap = Math.min(slotCap, Math.max(0, state.maxInventory));
                      const slotGrade = getAutoProcessSlotGrade(slotCap);

                      if (!isUnlockedSlot) {
                        const isNextExpand = slotIdx === autoSlots;
                        return (
                          <div
                            key={slotIdx}
                            className="wood-shelf-slot is-locked w-full h-full px-3 flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-amber-100/85"
                          >
                            <span className="px-3 py-1.5 rounded-[6px] bg-[#231005]/80 border border-[#754723]/70 inline-flex items-center gap-1.5 whitespace-nowrap">
                              <RpgIcon name="lock" className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                枠{slotIdx + 1}
                                {isNextExpand ? `（大工：${nextExpandCost.toLocaleString()}G）` : ''}
                              </span>
                            </span>
                          </div>
                        );
                      }

                      if (!def || !targetDef) {
                        return (
                          <button
                            key={slotIdx}
                            type="button"
                            role="option"
                            aria-selected={isSelectedSlot}
                            onClick={() => {
                              playSfx('cursor', state.soundEnabled);
                              setSelectedAutoSlot(slotIdx);
                            }}
                            className={`wood-shelf-slot is-empty auto-grade-${slotGrade.id} w-full h-full px-3 flex items-center justify-between gap-2 cursor-pointer border-2 ${
                              isSelectedSlot ? 'is-selected' : ''
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-2 py-0.5 rounded bg-[#1e3a5f] border border-[#fde047]/60 text-[#fef08a] text-[12px] font-black shrink-0 leading-none">
                                枠{slotIdx + 1}
                              </span>
                              <span
                                data-testid={`auto-slot-grade-${slotIdx}`}
                                className={`auto-grade-badge-${slotGrade.id} px-1.5 py-[2px] rounded text-[10.5px] font-black shrink-0 leading-none`}
                              >
                                {slotGrade.label}
                              </span>
                              <span className="text-[13.5px] font-extrabold text-amber-100 whitespace-nowrap tabular-nums">
                                空枠（上限{effectiveSlotCap}個）
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-black whitespace-nowrap shrink-0 ${
                                isSelectedSlot
                                  ? 'bg-[#fde047] text-[#2c1509]'
                                  : 'bg-[#2a1306]/70 border border-amber-200/35 text-amber-100/85'
                              }`}
                            >
                              右から選択
                            </span>
                          </button>
                        );
                      }

                      const slotLock = getProcessingLockStatus(state, def.id);
                      const slotSpec = getProcessSpec(def, state.tech, state);
                      const slotOutStock = state.inventory[targetDef.id] ?? 0;
                      const slotRawCount = normalizeAutoProcessCount(state.autoProcessItemCounts?.[def.id]);
                      const slotIsFitFree = slotRawCount === 'fit_free';
                      const slotTarget = getEffectiveAutoProcessTarget(state, slotIdx, def.id);
                      const slotUnitMatCost = getDirectWholesaleUnitPrice(state, def.id);
                      const slotNightCost =
                        slotSpec.impossible || slotSpec.requiredInput <= 0
                          ? 0
                          : slotTarget * slotSpec.requiredInput * slotUnitMatCost;
                      const isRevealed = synthesizedSet.has(targetDef.id);

                      return (
                        <div
                          key={slotIdx}
                          role="option"
                          tabIndex={0}
                          aria-selected={isSelectedSlot}
                          onClick={() => {
                            playSfx('cursor', state.soundEnabled);
                            setSelectedAutoSlot(slotIdx);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              playSfx('cursor', state.soundEnabled);
                              setSelectedAutoSlot(slotIdx);
                            }
                          }}
                          className={`wood-shelf-slot auto-grade-${slotGrade.id} w-full h-full px-2 py-1 flex items-center gap-1.5 cursor-pointer min-w-0 border-2 ${
                            isSelectedSlot ? 'is-selected' : ''
                          }`}
                        >
                          {/* Material -> Output Sprite Pair */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <div className="w-[28px] h-[28px] rounded-[5px] bg-[#2a1408]/65 border border-[#8f5b2e]/70 flex items-center justify-center shrink-0">
                              <img
                                src={def.icon}
                                alt={def.name}
                                className="item-pixel w-[24px] h-[24px] object-contain shelf-item-shadow select-none"
                                draggable={false}
                              />
                            </div>
                            <span className="text-[#fde047] font-black text-[10px] leading-none drop-shadow">
                              →
                            </span>
                            <div className="w-[32px] h-[32px] rounded-[6px] bg-[#fffaf0]/90 border border-[#c69a58] flex items-center justify-center shrink-0 shadow-inner">
                              {isRevealed ? (
                                <img
                                  src={targetDef.icon}
                                  alt={targetDef.name}
                                  className="item-pixel w-[26px] h-[26px] object-contain shelf-item-shadow select-none"
                                  draggable={false}
                                />
                              ) : (
                                <span className="text-[#6e4526] text-[15px] font-black select-none">
                                  ？
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Clean 2-Row Wooden Plaque */}
                          <div className={`wood-price-tag auto-grade-${slotGrade.id} flex-1 min-w-0 h-[88%] px-2 py-1 flex flex-col justify-center gap-1 overflow-hidden border-[1.5px]`}>
                            {/* Row 1: Slot badge + Grade + Output Name + Qty pill */}
                            <div className="flex items-center justify-between gap-1 min-w-0 leading-none">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10px] font-black leading-none shrink-0">
                                  枠{slotIdx + 1}
                                </span>
                                <span
                                  data-testid={`auto-slot-grade-${slotIdx}`}
                                  className={`auto-grade-badge-${slotGrade.id} px-1 py-[2px] rounded text-[9.5px] font-black leading-none shrink-0`}
                                >
                                  {slotGrade.label}
                                </span>
                                <span className="text-[13.5px] font-black text-[#14532d] leading-tight truncate min-w-0">
                                  {isRevealed ? targetDef.name : '？？？'}
                                </span>
                              </div>
                              <span
                                data-testid={`auto-slot-qty-${slotIdx}`}
                                className={`px-1.5 py-[2px] rounded text-[10px] font-black leading-none shrink-0 tabular-nums whitespace-nowrap ${
                                  slotIsFitFree
                                    ? 'bg-[#065f46] text-[#d1fae5]'
                                    : 'bg-[#1e3a5f] text-[#fef08a]'
                                }`}
                              >
                                {slotIsFitFree
                                  ? `空${slotTarget}`
                                  : slotTarget < effectiveSlotCap
                                    ? `${slotTarget}/${effectiveSlotCap}個`
                                    : `${slotTarget}個`}
                              </span>
                            </div>

                            {/* Row 2: Material Name + Cost / Stock / Rate */}
                            <div className="flex items-center justify-between gap-1 min-w-0 leading-none">
                              <span className="text-[10.5px] font-bold text-[#6e4526] leading-none truncate min-w-0">
                                ← {def.name}
                              </span>
                              <div className="flex items-center gap-1 text-[10.5px] font-bold tabular-nums shrink-0 whitespace-nowrap">
                                {slotGrade.bonusChancePct > 0 && (
                                  <span className="px-1 py-[1px] rounded bg-[#f3e8ff] text-[#6b21a8] text-[9.5px] font-black leading-none">
                                    共鳴{slotGrade.bonusChancePct}%
                                  </span>
                                )}
                                {slotNightCost > 0 && (
                                  <span data-testid={`auto-slot-cost-${slotIdx}`} className="text-[#92400e] font-extrabold">
                                    -{slotNightCost.toLocaleString()}G
                                  </span>
                                )}
                                <span className="text-[#5a3316]">
                                  在庫{isRevealed ? formatCompactCount(slotOutStock) : '?'}
                                </span>
                                {slotLock.locked ? (
                                  <span className="px-1 py-[1px] rounded bg-[#b91c1c] text-white text-[9.5px] font-black leading-none">
                                    ロック
                                  </span>
                                ) : (
                                  <span className="text-[#166534] font-black">
                                    {slotSpec.successRate}%
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSetAutoProcessSlot(slotIdx, null);
                            }}
                            className="h-[34px] px-2 rounded-[7px] border-2 border-[#4a2410] bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] text-[12px] font-black cursor-pointer shrink-0 shadow-sm whitespace-nowrap"
                          >
                            外す
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Quantity Selector (for assigned slot) + Candidate Catalog */}
            <div className="parchment-box rounded-[10px] border-[2.5px] border-[#6b3b19] p-2.5 flex flex-col gap-2 min-h-0 min-w-0 overflow-hidden shadow-md">
              {/* Per-Slot Processing Quantity Selector */}
              {selectedSlotDef && selectedSlotTargetDef && (
                <div
                  data-testid="auto-process-qty-bar"
                  className="shrink-0 rounded-[8px] bg-[#f4e9d3] border-[1.5px] border-[#8b5cf6]/55 px-2.5 py-1.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0 leading-none">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap">
                        枠{safeSelectedAutoSlot + 1}
                      </span>
                      <span className="text-[13px] font-black text-[#14532d] truncate min-w-0">
                        {isSelectedSlotRevealed ? selectedSlotTargetDef.name : '？？？'}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#5a3316] shrink-0 whitespace-nowrap">
                        加工数
                      </span>
                    </div>
                    <span className="text-[11.5px] font-black text-[#581c87] tabular-nums shrink-0 whitespace-nowrap">
                      {selectedSlotIsFitFree
                        ? `空き分 (${selectedSlotTarget}個)`
                        : `${selectedSlotTarget} / 上限${effectiveSelectedCap}個`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 flex-wrap min-w-0">
                      {buildAutoCountPresets(effectiveSelectedCap).map((opt) => {
                        const isActive =
                          opt.value === 'fit_free'
                            ? selectedSlotIsFitFree
                            : opt.value === 'max'
                              ? selectedSlotIsMax
                              : !selectedSlotIsFitFree && !selectedSlotIsMax && selectedSlotTarget === opt.value;
                        return (
                          <button
                            key={String(opt.value)}
                            type="button"
                            data-testid={`auto-qty-preset-${String(opt.value)}`}
                            onClick={() => onSetAutoProcessCount(selectedSlotDef.id, opt.value)}
                            className={`px-1.5 py-1 rounded-[6px] border text-[11px] font-black leading-none cursor-pointer tabular-nums whitespace-nowrap transition-all ${
                              isActive
                                ? opt.value === 'fit_free'
                                  ? 'bg-[#065f46] border-[#6ee7b7] text-[#ecfdf5] shadow-sm'
                                  : 'bg-[#1e3a5f] border-[#fde047] text-[#fef08a] shadow-sm'
                                : 'bg-[#fffaf0] border-[#c69a58] text-[#3b1c0a] hover:bg-[#f4e4c7]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <select
                      aria-label="加工個数を選択"
                      data-testid="auto-process-qty-select"
                      value={
                        selectedSlotIsFitFree
                          ? 'fit_free'
                          : selectedSlotIsMax
                            ? 'max'
                            : String(selectedSlotTarget)
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        onSetAutoProcessCount(
                          selectedSlotDef.id,
                          v === 'max' ? 'max' : v === 'fit_free' ? 'fit_free' : Number(v)
                        );
                      }}
                      className="h-[26px] px-1.5 rounded-[6px] border border-[#7c4d28] bg-[#fffaf0] text-[#2c1509] text-[11.5px] font-black tabular-nums cursor-pointer shrink-0"
                    >
                      {buildAutoCountSelectOptions(effectiveSelectedCap).map((n) => (
                        <option key={n} value={String(n)}>
                          {n}個
                        </option>
                      ))}
                      <option value="fit_free">空き分</option>
                      <option value="max">上限 ({effectiveSelectedCap}個)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Compact Header Row: Target Slot + Sort Pills */}
              <div className="flex items-center justify-between gap-2 shrink-0 border-b-2 border-[#c9a374] pb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[14px] font-black text-[#2c1509] whitespace-nowrap">
                    枠{safeSelectedAutoSlot + 1} {selectedSlotDef ? 'を変更' : 'に登録'}
                  </span>
                  <span className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black leading-none tabular-nums whitespace-nowrap shrink-0">
                    上限{effectiveSelectedCap}個
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0" role="group" aria-label="並び替え">
                  {(
                    [
                      { id: 'profit', label: '利益' },
                      { id: 'price', label: '高単価' },
                      { id: 'rate', label: '成功率' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setAutoSort(opt.id);
                      }}
                      className={`px-2 py-0.5 rounded-[5px] border text-[11px] font-black leading-tight cursor-pointer whitespace-nowrap transition-all ${
                        autoSort === opt.id
                          ? 'bg-[#5c3018] border-[#3b1c0a] text-[#fde68a]'
                          : 'bg-[#fffaf0] border-[#c69a58] text-[#5a3316] hover:bg-[#f4e4c7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Candidate List */}
              <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                {autoCandidates.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-center text-[13.5px] font-bold text-[#6e4526] p-3">
                    登録できる未設定の商品がありません
                  </div>
                ) : (
                  autoCandidates.map(({ def, targetDef, itemLock, itemSpec, nightCost }) => {
                    const isRevealed = synthesizedSet.has(targetDef.id);
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => {
                          playSfx('cursor', state.soundEnabled);
                          handleAssignAutoItem(def.id);
                        }}
                        className="parchment-row-btn rounded-[8px] px-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer shrink-0 transition-all hover:brightness-[1.03]"
                      >
                        {/* Output icon (40x40) with small material icon badge (18x18) */}
                        <div className="relative w-[40px] h-[40px] rounded-[7px] bg-[#fffaf0] border border-[#c69a58] flex items-center justify-center shrink-0 shadow-inner">
                          {isRevealed ? (
                            <img
                              src={targetDef.icon}
                              alt={targetDef.name}
                              className="item-pixel w-[32px] h-[32px] object-contain select-none"
                              draggable={false}
                            />
                          ) : (
                            <span className="text-[#6e4526] text-[16px] font-black select-none">
                              ？
                            </span>
                          )}
                          <div className="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-[4px] bg-[#f4e4c7] border border-[#7c4d28] flex items-center justify-center shadow-sm">
                            <img
                              src={def.icon}
                              alt=""
                              className="item-pixel w-[14px] h-[14px] object-contain select-none"
                              draggable={false}
                            />
                          </div>
                        </div>

                        {/* Center Details */}
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5 leading-tight">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[14.5px] font-black text-[#14532d] truncate min-w-0">
                              {isRevealed ? targetDef.name : '？？？'}
                            </span>
                            <span className="px-1.5 py-[1px] rounded bg-[#4a2410] text-[#fde68a] text-[9.5px] font-black leading-none shrink-0">
                              R{itemLock.rank}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] font-bold text-[#6e4526] tabular-nums leading-none flex-wrap">
                            <span className="truncate max-w-[100px]">← {def.name}</span>
                            <span className="text-[#92400e] font-extrabold whitespace-nowrap">
                              -{nightCost.toLocaleString()}G
                            </span>
                            <span className="text-[#5a3316] whitespace-nowrap">
                              売値{targetDef.price.toLocaleString()}G
                            </span>
                            <span className="text-[#166534] font-black whitespace-nowrap">
                              {itemSpec.successRate}%
                            </span>
                          </div>
                        </div>

                        {/* Crisp Gold Register Button */}
                        <span className="px-2.5 py-1.5 rounded-[6px] bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border border-[#4a2410] text-[#2c1509] text-[12px] font-black shrink-0 whitespace-nowrap leading-none shadow-sm">
                          登録
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Compact Bottom Total Strip */}
              {autoIds.length > 0 && (
                <div className="shrink-0 rounded-[7px] bg-[#f4e4c7] border border-[#b8925c] px-2 py-1.5 flex items-center justify-between gap-2 text-[11.5px] font-black tabular-nums leading-none">
                  <span data-testid="auto-total-qty" className="text-[#5a3316] whitespace-nowrap">
                    登録 {autoIds.length}/{autoSlots}枠・計{totalAutoQty}個
                  </span>
                  <span
                    data-testid="auto-warehouse-free"
                    className={`whitespace-nowrap ${totalAutoQty > freeInv ? 'text-[#b91c1c]' : 'text-[#166534]'}`}
                  >
                    倉庫空き {freeInv}/{state.maxInventory}
                  </span>
                  <span data-testid="auto-total-cost" className="text-[#92400e] whitespace-nowrap">
                    原料費 -{totalAutoCost.toLocaleString()}G
                  </span>
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {/* Bottom Row: Tico Portrait + Speech Prompt (manual tab only for clean, spacious auto tab) */}
        {activeTab === 'manual' && (
          <div className="grid grid-cols-[64px_1fr] gap-2 items-stretch shrink-0">
            <div className="pixel-frame overflow-hidden bg-[#5d334c] rounded-[6px] aspect-square">
              <img
                src={ASSET_PATHS.mugiPortrait}
                alt="ティコの表情"
                className="pixel-art w-full h-full object-cover block select-none"
                draggable={false}
              />
            </div>

            <div
              className="parchment-box rounded-[6px] px-3 py-1.5 flex flex-col justify-center text-[15px] font-bold leading-[1.35] text-[#2c1509]"
              data-testid="alchemy-message"
            >
              <div className="truncate">{state.processMessageLine1}</div>
              <div className="truncate text-[13.5px] text-[#5a3316]">{state.processMessageLine2}</div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
