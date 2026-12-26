import React, { useEffect, useState } from 'react';
import { ASSET_PATHS, GameState, ProcessBatchSize } from '../game/gameData';
import {
  getMaxFeasibleProcessCount,
  getOwnedProcessableItems,
  getProcessSpec,
  isProcessingUnlocked,
} from '../game/gameEngine';
import { SPEC_ITEM_MAP } from '../game/specCatalog';

interface AlchemyPanelProps {
  state: GameState;
  onClose: () => void;
  onSelectProcessItem: (itemId: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onConfirmProcess: (itemId: number) => void;
  onCycleNext: () => void;
}

const ITEMS_PER_PAGE = 5;
const BATCH_OPTIONS: Array<{ value: ProcessBatchSize; label: string }> = [
  { value: 1, label: '×1' },
  { value: 5, label: '×5' },
  { value: 10, label: '×10' },
  { value: 'max', label: '全部' },
];

export const AlchemyPanel: React.FC<AlchemyPanelProps> = ({
  state,
  onClose,
  onSelectProcessItem,
  onChangeBatchSize,
  onConfirmProcess,
  onCycleNext,
}) => {
  const ownedProcessable = getOwnedProcessableItems(state);
  const totalPages = Math.max(1, Math.ceil(ownedProcessable.length / ITEMS_PER_PAGE));
  const [page, setPage] = useState(0);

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
  const stock = selectedItem ? (state.inventory[selectedItem.id] ?? 0) : 0;
  const outStock = outDef ? (state.inventory[outDef.id] ?? 0) : 0;
  const unlocked = selectedItem ? isProcessingUnlocked(state, selectedItem.id) : false;
  const sold = selectedItem ? (state.soldCounts[selectedItem.id] ?? 0) : 0;
  const procSpec = selectedItem
    ? getProcessSpec(selectedItem, state.tech)
    : { requiredInput: 1, successRate: 0, impossible: true };
  const successRate = procSpec.successRate;
  const requiredInput = procSpec.requiredInput;
  const plannedCount = procSpec.impossible
    ? 0
    : getMaxFeasibleProcessCount(state, stock, requiredInput);

  return (
    <section
      aria-label="加工画面"
      className="parchment-panel p-1.5 flex flex-col gap-1.5 h-full min-w-0 min-h-0 overflow-hidden"
    >
      {/* Header Row: Title + Batch Size + Prominent Pagination */}
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="parchment-box px-3 py-1 flex items-center text-[20px] font-extrabold leading-tight whitespace-nowrap">
            ⚗️ 加工
          </div>

          <div className="flex items-center gap-1" aria-label="一度の加工数">
            {BATCH_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => onChangeBatchSize(opt.value)}
                className={`parchment-pill-btn px-2.5 py-1 text-[14.5px] font-bold leading-tight cursor-pointer ${
                  state.processBatchSize === opt.value ? 'is-active' : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" aria-label="加工リストのページ切替">
          <button
            type="button"
            onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
            className="parchment-pill-btn px-3.5 py-1.5 text-[15px] font-extrabold leading-tight cursor-pointer whitespace-nowrap"
          >
            ◀ 前ページ
          </button>
          <span className="text-[15.5px] font-extrabold tabular-nums text-[#2c1509] whitespace-nowrap px-1">
            {safePage + 1}/{totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            className="parchment-pill-btn px-3.5 py-1.5 text-[15px] font-extrabold leading-tight cursor-pointer whitespace-nowrap"
          >
            次ページ ▶
          </button>
          <button
            type="button"
            onClick={onClose}
            className="parchment-pill-btn is-active px-3.5 py-1.5 text-[15px] font-extrabold leading-tight cursor-pointer ml-1"
          >
            閉じる
          </button>
        </div>
      </div>

      {/* Middle Processing Area */}
      {ownedProcessable.length === 0 ? (
        <div className="parchment-box rounded-[6px] flex-1 flex items-center justify-center p-3 text-center text-[15px] font-bold text-[#5a3316]">
          現在、加工できる所持商品がありません。
          <br />
          「市場」や「探索」で商品を入手しましょう！
        </div>
      ) : (
        <div className="grid grid-cols-[1.08fr_auto_1fr] gap-2 items-stretch flex-1 min-h-0">
          {/* Left: Paginated Owned Processable Items (compact width, big crisp text & icons) */}
          <div className="flex flex-col gap-1 h-full min-h-0" role="listbox" aria-label="加工できる商品">
            {pageItems.map((def) => {
              const itemStock = state.inventory[def.id] ?? 0;
              const isSelected = selectedItem?.id === def.id;
              const targetDef = def.processingOutputId !== null ? SPEC_ITEM_MAP[def.processingOutputId] : null;
              const isUnlocked = isProcessingUnlocked(state, def.id);
              return (
                <button
                  key={def.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => onSelectProcessItem(def.id)}
                  className={`parchment-row-btn rounded-[6px] px-2 py-1 flex-1 max-h-[20%] flex items-center gap-2 text-left cursor-pointer min-w-0 ${
                    isSelected ? 'is-selected' : ''
                  }`}
                >
                  <span className="w-2.5 flex items-center justify-center shrink-0" aria-hidden="true">
                    {isSelected ? <span className="rpg-cursor-sm" /> : null}
                  </span>
                  <img
                    src={def.icon}
                    alt=""
                    className="pixel-art w-11 h-11 object-contain shrink-0 select-none"
                    draggable={false}
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[19px] font-extrabold leading-none truncate">
                        {!isUnlocked ? '🔒' : ''}
                        {def.name}
                      </span>
                      <span className="text-[18px] font-extrabold tabular-nums leading-none shrink-0 text-[#7c3d0c]">
                        {itemStock}個
                      </span>
                    </div>
                    <div className="text-[14.5px] font-bold text-[#6e4526] leading-none truncate">
                      → {targetDef?.name ?? '—'}（難{def.processingDifficulty} / 必要{getProcessSpec(def, state.tech).impossible ? '技術不足' : `${getProcessSpec(def, state.tech).requiredInput}個`}）
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Center Arrow */}
          <div className="flex items-center justify-center" aria-hidden="true">
            <svg width="26" height="38" viewBox="0 0 34 44" fill="none">
              <path
                d="M3 15H17V6L31 22L17 38V29H3V15Z"
                fill="#f6e6c8"
                stroke="#4a2410"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Right: Clickable Output Preview Card (= Process Action Button!) + Success Rate */}
          <div className="flex flex-col gap-1.5 h-full justify-center min-h-0">
            <button
              type="button"
              disabled={!selectedItem}
              onClick={() => selectedItem && onConfirmProcess(selectedItem.id)}
              className={`parchment-box rounded-[8px] px-3 py-2.5 flex flex-col items-center justify-between gap-1.5 flex-1 min-h-0 cursor-pointer transition-all hover:brightness-[1.04] active:translate-y-[1px] disabled:opacity-50 ${
                selectedItem && unlocked
                  ? 'ring-2 ring-amber-600/80 shadow-md'
                  : 'opacity-85'
              }`}
              aria-label={outDef ? `タップして「${outDef.name}」に加工する` : '加工実行'}
            >
              {outDef && (
                <>
                  <div className="flex flex-col items-center justify-center gap-1.5 flex-1 min-h-0 w-full">
                    <img
                      src={outDef.icon}
                      alt={outDef.name}
                      className="pixel-art w-20 h-20 object-contain select-none"
                      draggable={false}
                    />
                    <div className="text-[22px] font-extrabold leading-tight text-center truncate w-full text-[#2c1509]">
                      {outDef.name}
                    </div>
                    <div className="text-[16px] font-bold text-[#6e4526] tabular-nums leading-tight text-center">
                      {selectedItem?.price ?? 0}G → {outDef.price}G / 需{outDef.demand}
                    </div>
                    <div className="text-[15.5px] font-bold text-[#5a3316] tabular-nums leading-tight text-center">
                      {procSpec.impossible
                        ? '技術力が足りません'
                        : `必要${requiredInput}個→1個 / 所持 ${outStock}個`}
                    </div>
                  </div>
                  <div
                    className={`w-full py-1.5 px-2 rounded-[6px] border-2 text-center text-[16.5px] font-extrabold leading-none ${
                      unlocked && !procSpec.impossible && plannedCount > 0
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-[#4a2410] text-[#2c1509] shadow-sm'
                        : 'bg-[#e6d6bc] border-[#6e4526]/60 text-[#5a3316]'
                    }`}
                  >
                    {!unlocked
                      ? `🔒 解禁まであと ${Math.max(0, 200 - sold)}個販売`
                      : procSpec.impossible
                        ? '🔒 技術力不足'
                        : stock < requiredInput
                          ? `在庫不足（必要 ${requiredInput}個）`
                          : `▶ タップして加工！（${plannedCount}回 / 消費${plannedCount * requiredInput}個）`}
                  </div>
                </>
              )}
            </button>
            <div
              className="parchment-box rounded-[6px] px-3 py-1.5 flex items-center justify-between text-[16.5px] font-extrabold leading-tight shrink-0"
              data-testid="alchemy-rate"
            >
              <span>成功 {successRate}% / 失敗 {Math.max(0, 100 - successRate)}%</span>
              <span className="tabular-nums text-[14.5px] text-[#6e4526]">技術 {state.tech}</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row: Mugi Portrait + Full-Width Speech Prompt (no bottom-right buttons) */}
      <div className="grid grid-cols-[76px_1fr] gap-2 items-stretch shrink-0">
        <div className="pixel-frame overflow-hidden bg-[#5d334c] aspect-[155/164]">
          <img
            src={ASSET_PATHS.mugiPortrait}
            alt="ムギの表情"
            className="pixel-art w-full h-full object-cover block select-none"
            draggable={false}
          />
        </div>

        <div
          className="parchment-box rounded-[6px] px-3.5 py-2 flex flex-col justify-center text-[16px] font-bold leading-[1.38] text-[#2c1509]"
          data-testid="alchemy-message"
        >
          <div className="truncate">{state.processMessageLine1}</div>
          <div className="truncate">{state.processMessageLine2}</div>
        </div>
      </div>
    </section>
  );
};
