import React from 'react';
import { RpgIcon } from '../RpgIcon';
import { formatCompactCount, GameState } from '../../game/gameData';
import {
  AUTO_RESTOCK_LIMIT_STEPS,
  AUTO_RESTOCK_UNLOCK_SOLD,
  canItemAutoRestock,
  formatDailyAvgSales,
  getDirectWholesaleUnitPrice,
  getEffectiveItemAutoRestockLimit,
  getEffectiveItemDef,
  getItemDailyAverageSales,
  getItemUseEffect,
  INSTANT_RESTOCK_UNLOCK_SOLD,
  NEWSPAPER_ITEM_ID,
} from '../../game/gameEngine';
import { getItemExpiryInfo } from '../../game/expiration';
import { ADV_EXP_ITEM_MAP, getItemRank, WEAPON_MAP } from '../../game/adventureCatalog';
import { formatItemDescription, getItemWorldTrivia } from './itemTrivia';

export interface ShopBottomPanelProps {
  state: GameState;
  activityLog: string[];
  cabinetMode: 'shelf' | 'warehouse';
  isInspectingWh: boolean;
  selectedSlotId: number | null;
  inspectorPage: 1 | 2;
  toggleInspectorPage: () => void;
  confirmDiscardShelf: boolean;
  setConfirmDiscardShelf: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedWhItemId: React.Dispatch<React.SetStateAction<number | null>>;
  setCabinetMode: React.Dispatch<React.SetStateAction<'shelf' | 'warehouse'>>;
  openInPlaceWarehouse: (slotIndex: number) => void;
  onPlaceOnShelf: (slotIndex: number, itemId: number) => void;
  onRemoveFromShelf: (slotIndex: number) => void;
  onRemoveEmptyInventorySlot?: (itemId: number) => void;
  onOpenProcessForItem: (itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onToggleItemAutoRestock: (itemId: number, mode?: 'cycle' | 'inc' | 'dec') => void;
}

export const ShopBottomPanel: React.FC<ShopBottomPanelProps> = ({
  state,
  activityLog,
  cabinetMode,
  isInspectingWh,
  selectedSlotId,
  inspectorPage,
  toggleInspectorPage,
  confirmDiscardShelf,
  setConfirmDiscardShelf,
  setSelectedWhItemId,
  setCabinetMode,
  openInPlaceWarehouse,
  onPlaceOnShelf,
  onRemoveFromShelf,
  onRemoveEmptyInventorySlot,
  onOpenProcessForItem,
  onUseItem,
  onDiscardItem,
  onToggleItemAutoRestock,
}) => {
  const selectedDef = selectedSlotId !== null ? getEffectiveItemDef(state, selectedSlotId) : null;
  const selectedSold = selectedSlotId !== null ? (state.soldCounts[selectedSlotId] ?? 0) : 0;
  const selectedStock = selectedSlotId !== null ? (state.inventory[selectedSlotId] ?? 0) : 0;
  const selectedRank = selectedDef ? getItemRank(selectedDef) : 1;
  const selectedExpiryInfo = selectedDef !== null ? getItemExpiryInfo(selectedDef.id) : null;
  const selectedWeapon = selectedDef ? (WEAPON_MAP[selectedDef.id] ?? null) : null;
  const selectedExpItem = selectedDef ? (ADV_EXP_ITEM_MAP[selectedDef.id] ?? null) : null;
  const selectedUseEffect = selectedDef ? getItemUseEffect(selectedDef) : null;
  const selectedWorldTrivia = selectedDef ? getItemWorldTrivia(selectedDef) : '';

  /* 2B. UNIFIED FULL-WIDTH BOTTOM WINDOW: Live Shop Log (37%) + Ornate Item Inspector (63%) */
  return (
        <div
          className="rpg-info-window relative z-20 px-3.5 py-2 h-[222px] shrink-0 grid grid-cols-[minmax(0,37fr)_minmax(0,63fr)] gap-3 text-left overflow-hidden"
          aria-label="商品情報とログウィンドウ"
        >
          {/* Decorative Brass Corner Ornaments */}
          <span className="rpg-info-corner top-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner top-[5px] right-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] right-[5px]" aria-hidden="true" />

          {/* Left Side (37%): Always-visible Live Shop Log */}
          <div
            className="min-w-0 h-full flex flex-col gap-1 overflow-hidden"
            data-testid="town-message"
          >
            <div className="h-[24px] flex items-center justify-between gap-2 shrink-0 px-0.5">
              <span className="text-[12.5px] font-black leading-none text-[#5c3018] whitespace-nowrap inline-flex items-center gap-1">
                <RpgIcon name="clipboard" className="w-3.5 h-3.5" />
                <span>お店の記録</span>
              </span>
              <span className="h-[22px] px-2 rounded-full bg-[#3b1c0a]/90 border border-[#d8a952]/70 text-[#fde68a] text-[10.5px] font-extrabold leading-none tabular-nums whitespace-nowrap inline-flex items-center">
                本日 来店 {state.todayVisitors}人 / 購入 {state.todayBuyers}人
              </span>
            </div>
            <div className="rpg-lore-card flex-1 min-h-0 px-2 py-1 text-[#2c1509] overflow-y-auto">
              <div className="flex flex-col gap-1">
                {activityLog.slice(0, 10).map((entry, idx) => (
                  <div
                    key={`${idx}-${entry.slice(0, 12)}`}
                    className={`text-[12.5px] leading-snug ${
                      idx === 0
                        ? 'font-extrabold text-[#241005] bg-[#ffeab3]/65 rounded px-1.5 py-0.5 border border-[#d6a449]/60'
                        : 'font-bold text-[#6e4526]/90 px-1'
                    }`}
                  >
                    {idx === 0 ? '› ' : '・ '}
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side (63%): Always-visible Selected Shelf Item Detail Panel (Sample C: Encyclopedia Card) */}
          <div
            className="rpg-info-divider min-w-0 h-full pl-3 flex flex-col justify-between overflow-hidden"
            data-testid="item-description"
          >
            {selectedDef ? (
              <div className="h-full flex flex-col justify-between gap-1.5 min-w-0 overflow-hidden">
                {/* Clickable Upper Info Area toggles 1/2 ⇄ 2/2 */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={toggleInspectorPage}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleInspectorPage();
                    }
                  }}
                  title="タップで 1/2・2/2 ページ切替"
                  className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 rounded-[7px] hover:bg-[#f6e8cc]/35 transition-colors cursor-pointer overflow-hidden text-[#2c1509]"
                >
                  {/* Header: 46px Icon Pedestal + Title/Price/Status top row + full-width Category/Expiry/Processable bottom row */}
                  <div className="flex items-start gap-2.5 shrink-0 min-w-0">
                    <div className="rpg-item-pedestal relative w-[46px] h-[46px] shrink-0 flex items-center justify-center p-0.5">
                      <img
                        src={selectedDef.icon}
                        alt={selectedDef.name}
                        className={`item-pixel w-[36px] h-[36px] object-contain select-none shelf-item-shadow ${
                          selectedStock === 0 ? 'opacity-40 grayscale-[55%]' : ''
                        }`}
                        draggable={false}
                      />
                      <span className="absolute -top-1 -left-1 px-1 py-[1px] rounded bg-[#4a2410] border border-[#e2aa3b] text-[#fde68a] text-[9.5px] font-black leading-none shadow">
                        R{selectedRank}
                      </span>
                      {selectedStock === 0 && (
                        <span className="absolute -bottom-1 px-1 py-[1px] rounded bg-[#a8241c] text-white text-[8.5px] font-black leading-none shadow">
                          売切
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                      <div className="h-[24px] flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isInspectingWh && (
                            <span
                              data-testid="inspector-wh-badge"
                              className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap"
                            >
                              倉庫
                            </span>
                          )}
                          <span className="text-[20px] font-black leading-none truncate text-[#241005]">
                            {selectedDef.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="flex items-baseline gap-0.5 tabular-nums leading-none">
                            <span className="text-[20px] font-black leading-none text-[#8f3f06]">
                              {selectedDef.price.toLocaleString()}
                            </span>
                            <span className="text-[12.5px] font-extrabold leading-none text-[#7c3d0c]">G</span>
                          </span>
                          <span
                            className={`h-[22px] px-2.5 rounded-full text-[11.5px] font-black leading-none whitespace-nowrap border-[1.5px] shadow-sm shrink-0 inline-flex items-center justify-center gap-1 ${
                              inspectorPage === 2
                                ? 'bg-gradient-to-b from-[#274a78] to-[#173052] border-[#d8a952] text-[#fef08a]'
                                : 'bg-gradient-to-b from-[#fff9e8] to-[#edd29b] border-[#9c6a27] text-[#3f1d09]'
                            }`}
                          >
                            {inspectorPage === 1 ? (
                              <>
                                <RpgIcon name="book" className="w-3 h-3" />
                                <span>1/2 ステータス ›</span>
                              </>
                            ) : (
                              <span>‹ 2/2 説明</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0 flex-nowrap overflow-hidden">
                        <span className="px-2 py-[2.5px] rounded-[5px] bg-[#efe0c1] border-[1.5px] border-[#9d7138] text-[#4a2410] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0">
                          {selectedDef.category} / {selectedDef.tier}
                        </span>

                        {inspectorPage === 1 ? (
                          selectedExpiryInfo && selectedExpiryInfo.kind !== 'none' ? (
                            <span
                              className={`px-2 py-[2.5px] rounded-[5px] border-[1.5px] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                                selectedExpiryInfo.maxDays === 1
                                  ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                                  : selectedExpiryInfo.kind === 'use_by'
                                    ? 'bg-[#dbeafe] border-[#2563eb] text-[#1e3a8a]'
                                    : 'bg-[#e0f2fe] border-[#0284c7] text-[#075985]'
                              }`}
                            >
                              <RpgIcon name="hourglass" className="w-3 h-3" />
                              <span>
                                {selectedExpiryInfo.maxDays === 1
                                  ? '当日限り'
                                  : selectedExpiryInfo.kind === 'use_by'
                                    ? `消費期限 ${selectedExpiryInfo.maxDays}日`
                                    : `賞味期限 ${selectedExpiryInfo.maxDays}日`}
                              </span>
                            </span>
                          ) : null
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#fef3c7] border-[1.5px] border-[#d97706] text-[#78350f] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 tabular-nums">
                            在庫額 {(selectedStock * selectedDef.price).toLocaleString()}G
                          </span>
                        )}

                        {selectedDef.processingOutputId !== null ? (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#eef2ff] border-[1.5px] border-[#4f46e5] text-[#312e81] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                            <RpgIcon name="alchemy" className="w-3 h-3" />
                            <span>加工可</span>
                          </span>
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#f1f5f9] border-[1.5px] border-[#94a3b8] text-[#64748b] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                            <RpgIcon name="cross" className="w-2.5 h-2.5" />
                            <span>加工不可</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {inspectorPage === 1 ? (
                    /* Page 1: Item description + world trivia (no hints, no icon) at large 18.5px up to 3 lines */
                    <div className="rpg-lore-card flex-1 min-h-0 px-3 py-1.5 flex items-center overflow-hidden">
                      <p className="m-0 text-[18.5px] font-bold leading-[1.36] text-[#241005] line-clamp-3">
                        {formatItemDescription(selectedDef.description)}
                        <span className="text-[#5c3314]">{selectedWorldTrivia}</span>
                      </p>
                    </div>
                  ) : (
                    /* Page 2: Compact 2-Row KPI Grid (with automatic 1日平均!) + 4 Equal Attribute Pills */
                    <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 overflow-hidden">
                      {(() => {
                        const avgDaily = getItemDailyAverageSales(state, selectedDef.id);
                        const avgDailyText = formatDailyAvgSales(avgDaily);
                        const histDays = state.itemDailySalesHistory?.[selectedDef.id]?.length ?? 0;
                        const avgTooltip =
                          histDays > 0
                            ? `直近${Math.min(30, histDays)}日分の販売実績から自動計算した1日あたりの平均販売個数`
                            : 'これまでの販売実績から自動計算した1日あたりの平均販売個数';
                        return (
                          <div className="flex-1 min-h-0 grid grid-cols-3 grid-rows-2 gap-1 tabular-nums">
                            {/* Row 1: 需要 / 累計販売 / 1日平均 */}
                            <div className="rounded-[6px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0">
                              <span className="text-[10.5px] font-black text-[#6e4526] leading-none whitespace-nowrap">需要</span>
                              <span className="text-[15.5px] font-black text-[#9a3412] leading-none whitespace-nowrap">
                                {selectedDef.demand}
                              </span>
                            </div>

                            <div className="rounded-[6px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0" title={`${selectedSold.toLocaleString()}個`}>
                              <span className="text-[10.5px] font-black text-[#6e4526] leading-none whitespace-nowrap">累計販売</span>
                              <span className="text-[15.5px] font-black text-[#241005] leading-none whitespace-nowrap">
                                {formatCompactCount(selectedSold)}
                                <span className="text-[10.5px] font-black ml-[1px]">個</span>
                              </span>
                            </div>

                            <div
                              title={avgTooltip}
                              className="rounded-[6px] bg-[#fffbeb] border-[1.5px] border-[#d97706] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0"
                            >
                              <span className="text-[10.5px] font-black text-[#92400e] leading-none whitespace-nowrap">1日平均</span>
                              <span className="text-[15.5px] font-black text-[#b45309] leading-none whitespace-nowrap">
                                {avgDailyText}
                                {avgDaily !== null && (
                                  <span className="text-[10.5px] font-black ml-[1px]">個</span>
                                )}
                              </span>
                            </div>

                            {/* Row 2: 消費期限 / 使用効果 (2-col wide) */}
                            <div
                              className={`rounded-[6px] border-[1.5px] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0 ${
                                selectedExpiryInfo?.kind === 'none'
                                  ? 'bg-[#f5f2eb] border-[#a89a84]'
                                  : selectedExpiryInfo?.maxDays === 1
                                    ? 'bg-[#fef2f2] border-[#dc2626]'
                                    : selectedExpiryInfo?.kind === 'use_by'
                                      ? 'bg-[#eff6ff] border-[#3b82f6]'
                                      : 'bg-[#f0f9ff] border-[#0284c7]'
                              }`}
                            >
                              <span
                                className={`text-[10.5px] font-black leading-none whitespace-nowrap ${
                                  selectedExpiryInfo?.kind === 'none'
                                    ? 'text-[#5c4f3d]'
                                    : selectedExpiryInfo?.maxDays === 1
                                      ? 'text-[#991b1b]'
                                      : selectedExpiryInfo?.kind === 'use_by'
                                        ? 'text-[#1e40af]'
                                        : 'text-[#075985]'
                                }`}
                              >
                                {selectedExpiryInfo?.kind === 'best_before' ? '賞味期限' : '消費期限'}
                              </span>
                              {selectedExpiryInfo?.kind === 'none' ? (
                                <span className="text-[13px] font-black text-[#5c4f3d] leading-none whitespace-nowrap">
                                  期限なし
                                </span>
                              ) : selectedExpiryInfo?.maxDays === 1 ? (
                                <span className="text-[13px] font-black text-[#b91c1c] leading-none whitespace-nowrap">
                                  当日限り
                                </span>
                              ) : (
                                <span
                                  className={`text-[15.5px] font-black leading-none whitespace-nowrap ${
                                    selectedExpiryInfo?.kind === 'use_by' ? 'text-[#1d4ed8]' : 'text-[#0369a1]'
                                  }`}
                                >
                                  {selectedExpiryInfo?.maxDays}
                                  <span className="text-[10.5px] font-black ml-[1px]">日</span>
                                </span>
                              )}
                            </div>

                            <div
                              className={`col-span-2 rounded-[6px] border-[1.5px] px-2.5 py-0.5 flex items-center justify-between gap-2 min-w-0 ${
                                selectedWeapon
                                  ? 'bg-[#fff1f2] border-[#e11d48]'
                                  : selectedExpItem
                                    ? 'bg-[#eef2ff] border-[#4f46e5]'
                                    : selectedUseEffect
                                      ? 'bg-[#ecfdf5] border-[#10b981]'
                                      : 'bg-[#f8efe0] border-[#c69a58]'
                              }`}
                            >
                              <span
                                className={`text-[10.5px] font-black leading-none whitespace-nowrap shrink-0 ${
                                  selectedWeapon
                                    ? 'text-[#9f1239]'
                                    : selectedExpItem
                                      ? 'text-[#3730a3]'
                                      : selectedUseEffect
                                        ? 'text-[#065f46]'
                                        : 'text-[#6e4526]'
                                }`}
                              >
                                {selectedWeapon ? '武器効果' : selectedExpItem ? '訓練効果' : '使用効果'}
                              </span>
                              {selectedWeapon ? (
                                <span className="text-[13px] font-black text-[#881337] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="sword" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">ATK+{selectedWeapon.atk} 勝+{selectedWeapon.winBonus}%</span>
                                </span>
                              ) : selectedExpItem ? (
                                <span className="text-[13px] font-black text-[#312e81] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="book" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">EXP+{selectedExpItem.advExpGain} ATK+{selectedExpItem.advAtkGain}</span>
                                </span>
                              ) : selectedUseEffect ? (
                                <span className="text-[13px] font-black text-[#065f46] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="sparkle" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{selectedUseEffect.description}</span>
                                </span>
                              ) : (
                                <span className="text-[13px] font-black text-[#7c5333] leading-none whitespace-nowrap">
                                  なし
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-4 gap-1.5 shrink-0 tabular-nums">
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fef2f2] border-[1.5px] border-[#ef4444] text-[#991b1b] text-[13.5px] font-black leading-none">
                          <RpgIcon name="medicine" className="w-3.5 h-3.5" />
                          <span>薬</span>
                          <span className="text-[15px]">{selectedDef.attrs.medicine}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fff7ed] border-[1.5px] border-[#ea580c] text-[#9a3412] text-[13.5px] font-black leading-none">
                          <RpgIcon name="food" className="w-3.5 h-3.5" />
                          <span>食</span>
                          <span className="text-[15px]">{selectedDef.attrs.food}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#eff6ff] border-[1.5px] border-[#3b82f6] text-[#1e40af] text-[13.5px] font-black leading-none">
                          <RpgIcon name="home" className="w-3.5 h-3.5" />
                          <span>生</span>
                          <span className="text-[15px]">{selectedDef.attrs.life}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#f5f3ff] border-[1.5px] border-[#8b5cf6] text-[#5b21b6] text-[13.5px] font-black leading-none">
                          <RpgIcon name="gem" className="w-3.5 h-3.5" />
                          <span>名</span>
                          <span className="text-[15px]">{selectedDef.attrs.specialty}</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons + Per-Item Auto-Restock */}
                <div
                  className="flex items-center justify-between gap-1.5 shrink-0 min-w-0 flex-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                    {isInspectingWh && (
                      <button
                        type="button"
                        data-testid="inspector-place-wh-btn"
                        onClick={() => {
                          onPlaceOnShelf(state.selectedShelfIndex, selectedDef.id);
                          setSelectedWhItemId(null);
                          setCabinetMode('shelf');
                        }}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-black leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="shelf" className="w-3.5 h-3.5" />
                        <span>棚{state.selectedShelfIndex + 1}に並べる</span>
                      </button>
                    )}
                    {selectedUseEffect && selectedStock > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseItem(selectedDef.id)}
                        title={selectedUseEffect.description}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none text-[#14532d] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="sparkle" className="w-3.5 h-3.5" />
                        <span>使う</span>
                      </button>
                    )}
                    {selectedDef.processingOutputId !== null && (
                      <button
                        type="button"
                        onClick={() => onOpenProcessForItem(selectedDef.id)}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="alchemy" className="w-3.5 h-3.5" />
                        <span>加工</span>
                      </button>
                    )}
                    {cabinetMode !== 'warehouse' && (
                      <button
                        type="button"
                        data-testid="inspector-swap-btn"
                        onClick={() => openInPlaceWarehouse(state.selectedShelfIndex)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="crate" className="w-3.5 h-3.5" />
                        <span>入替</span>
                      </button>
                    )}
                    {!isInspectingWh && (
                      <button
                        type="button"
                        onClick={() => onRemoveFromShelf(state.selectedShelfIndex)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        外す
                      </button>
                    )}
                    {selectedStock <= 0 && onRemoveEmptyInventorySlot && (
                      <button
                        type="button"
                        data-testid="inspector-remove-slot-btn"
                        onClick={() => {
                          onRemoveEmptyInventorySlot(selectedDef.id);
                          if (isInspectingWh) setSelectedWhItemId(null);
                        }}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        title="この商品の枠を棚・倉庫から完全に削除する"
                      >
                        <RpgIcon name="trash" className="w-3.5 h-3.5" />
                        <span>枠を消す</span>
                      </button>
                    )}
                    {selectedStock > 0 && !confirmDiscardShelf && (
                      <button
                        type="button"
                        data-testid="inspector-discard-btn"
                        onClick={() => setConfirmDiscardShelf(true)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        title="在庫を捨てる・枠ごと削除"
                      >
                        <RpgIcon name="trash" className="w-3.5 h-3.5" />
                        <span>捨てる</span>
                      </button>
                    )}
                    {confirmDiscardShelf && selectedStock > 0 && (
                      <div className="flex items-center gap-1 bg-[#fff1f0] border border-[#c2410c] rounded px-1.5 py-0.5 shrink-0">
                        <span className="text-[10.5px] font-bold text-[#7f1d1d] whitespace-nowrap">捨てる:</span>
                        <button
                          type="button"
                          onClick={() => {
                            onDiscardItem(selectedDef.id, 1);
                            if (selectedStock <= 1) setConfirmDiscardShelf(false);
                          }}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                        >
                          1個
                        </button>
                        {selectedStock >= 10 && (
                          <button
                            type="button"
                            onClick={() => {
                              onDiscardItem(selectedDef.id, 10);
                              if (selectedStock <= 10) setConfirmDiscardShelf(false);
                            }}
                            className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                          >
                            10個
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onDiscardItem(selectedDef.id, 'all');
                            setConfirmDiscardShelf(false);
                          }}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                        >
                          全部
                        </button>
                        {onRemoveEmptyInventorySlot && (
                          <button
                            type="button"
                            data-testid="inspector-discard-remove-slot-btn"
                            onClick={() => {
                              onDiscardItem(selectedDef.id, 'all');
                              onRemoveEmptyInventorySlot(selectedDef.id);
                              setConfirmDiscardShelf(false);
                              if (isInspectingWh) setSelectedWhItemId(null);
                            }}
                            className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-extrabold bg-[#fee2e2] text-[#7f1d1d] cursor-pointer leading-none whitespace-nowrap"
                            title="在庫をすべて捨てて、棚・倉庫から枠ごと消す"
                          >
                            枠ごと消す
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDiscardShelf(false)}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold cursor-pointer leading-none whitespace-nowrap"
                        >
                          戻
                        </button>
                      </div>
                    )}
                  </div>
                  {(() => {
                    if (confirmDiscardShelf) return null;
                    if (selectedDef.id === NEWSPAPER_ITEM_ID) {
                      const label = state.newspaperSubscribed
                        ? `契約:${state.newspaperDailyQty ?? 10}部/日(残${state.newspaperContractDaysLeft ?? 0}日)`
                        : '契約限定品';
                      return (
                        <button
                          type="button"
                          disabled
                          title="新聞の毎朝仕入れ部数は1ヵ月契約時のみ設定できます（市場販売なし・途中変更不可）"
                          className="px-2 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[10.5px] font-bold leading-none whitespace-nowrap shrink-0 tabular-nums cursor-not-allowed select-none"
                        >
                          {label}
                        </button>
                      );
                    }
                    const restockUnlocked = canItemAutoRestock(state, selectedDef.id);
                    if (restockUnlocked) {
                      const itemLimit = getEffectiveItemAutoRestockLimit(state, selectedDef.id);
                      const restockCost = getDirectWholesaleUnitPrice(state, selectedDef.id);
                      const maxRestockStep = AUTO_RESTOCK_LIMIT_STEPS[AUTO_RESTOCK_LIMIT_STEPS.length - 1];
                      const instantUnlocked = selectedSold >= INSTANT_RESTOCK_UNLOCK_SOLD;
                      return (
                        <div className="inline-flex items-center gap-0.5 shrink-0">
                          {!confirmDiscardShelf && (
                            <button
                              type="button"
                              disabled={itemLimit <= 0}
                              onClick={() => onToggleItemAutoRestock(selectedDef.id, 'dec')}
                              aria-label="自動発注を減らす"
                              className="parchment-pill-btn px-1.5 py-1 text-[12px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleItemAutoRestock(selectedDef.id, 'cycle')}
                            title={
                              instantUnlocked
                                ? `単価 ${restockCost.toLocaleString()}G・売切で即日補充`
                                : `単価 ${restockCost.toLocaleString()}G`
                            }
                            className={`parchment-pill-btn px-2 py-1 text-[12px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                              itemLimit > 0 ? 'is-active' : 'opacity-75'
                            }`}
                          >
                            {instantUnlocked ? '即日' : '自動'}:{itemLimit > 0 ? `${itemLimit}個` : 'OFF'}
                          </button>
                          {!confirmDiscardShelf && (
                            <button
                              type="button"
                              disabled={itemLimit >= maxRestockStep}
                              onClick={() => onToggleItemAutoRestock(selectedDef.id, 'inc')}
                              aria-label="自動発注を増やす"
                              className="parchment-pill-btn px-1.5 py-1 text-[12px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          )}
                        </div>
                      );
                    }
                    if (!confirmDiscardShelf) {
                      return (
                        <button
                          type="button"
                          disabled
                          title={`累計${AUTO_RESTOCK_UNLOCK_SOLD}個販売すると自動仕入れが解放されます（現在 ${selectedSold}/${AUTO_RESTOCK_UNLOCK_SOLD}個）`}
                          className="px-2 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[11px] font-bold leading-none whitespace-nowrap shrink-0 tabular-nums cursor-not-allowed select-none"
                        >
                          自動({selectedSold}/{AUTO_RESTOCK_UNLOCK_SOLD})
                        </button>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            ) : (
              <div className="h-full rounded-[7px] bg-[#f5e5c6]/70 border-2 border-dashed border-[#b8925c] px-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="text-[16.5px] font-black text-[#3b1c0a]">
                    棚{state.selectedShelfIndex + 1} は空いています
                  </div>
                  <div className="text-[13px] font-bold text-[#6e4526]">
                    倉庫から商品を並べて、たくさんのお客さんに販売しましょう！
                  </div>
                </div>
                {state.selectedShelfIndex < state.shelfCount && (
                  <button
                    type="button"
                    onClick={() => openInPlaceWarehouse(state.selectedShelfIndex)}
                    className="parchment-pill-btn is-active px-4 py-2 text-[14px] font-black cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                  >
                    <RpgIcon name="crate" className="w-4 h-4" />
                    <span>倉庫から商品を並べる</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
  );
};
