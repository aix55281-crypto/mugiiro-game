import React, { useState } from 'react';
import { GameState } from '../../game/gameData';
import {
  getAvailableMarketItems,
  getFreeInventory,
  getUsedInventory,
  isFruitMarketDay,
  isHerbMarketDay,
  isMarketOrBankOpen,
  isSpecialtyMarketDay,
  isWeaponMarketDay,
} from '../../game/gameEngine';
import {
  getBossMarketUnlockMap,
  getItemRank,
  RANK_LABELS,
  WEAPON_MAP,
} from '../../game/adventureCatalog';
import { getItemExpiryInfo } from '../../game/expiration';
import { getGoalMarketUnlockStageMap } from '../../game/monthlyGoals';
import { playSfx } from '../../game/sfx';
import { MarketFairType, SPEC_ITEM_MAP } from '../../game/specCatalog';
import { PanelHeader } from './PanelHeader';

export interface MarketViewProps {
  state: GameState;
  onBuyFromMarket: (itemId: number, qty: number) => void;
  onBuyAllFromMarket: (itemIds: number[], qtyPerItem: number | 'max') => void;
  onClose: () => void;
}

export const MarketView: React.FC<MarketViewProps> = ({
  state,
  onBuyFromMarket,
  onBuyAllFromMarket,
  onClose,
}) => {
  const [marketFilter, setMarketFilter] = useState<'all' | 'normal' | 'fair'>('all');
  const [bulkBuyQty, setBulkBuyQty] = useState<1 | 5 | 10 | 25 | 'max'>(5);

  const marketItems = getAvailableMarketItems(state);
  const fairMarketItems = marketItems.filter((m) => m.market !== 'normal');
  const filteredMarketItems = marketItems.filter((m) => {
    if (marketFilter === 'normal') return m.market === 'normal';
    if (marketFilter === 'fair') return m.market !== 'normal';
    return true;
  });
  const usedInventory = getUsedInventory(state);
  const freeInventory = getFreeInventory(state);
  const marketBankOpen = isMarketOrBankOpen(state.timeMinutes);
  const isFruitDay = isFruitMarketDay(state.day);
  const isHerbDay = isHerbMarketDay(state.day);
  const isWeaponDay = isWeaponMarketDay(state.day);
  const isSpecialtyDay = isSpecialtyMarketDay(state.day);

  const renderPanelHeader = (
    title: string,
    leftExtra?: React.ReactNode,
    theme: MarketFairType | 'default' = 'default'
  ) => (
    <PanelHeader
      title={title}
      leftExtra={leftExtra}
      theme={theme}
      gold={state.gold}
      onClose={onClose}
    />
  );

  return (() => {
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
            let kinds = 0;
            let qty = 0;
            let cost = 0;
            for (const m of filteredMarketItems) {
              const mStock = state.marketStocks[m.itemId] ?? 0;
              if (mStock <= 0 || simFree <= 0) continue;
              const want = bulkBuyQty === 'max' ? mStock : bulkBuyQty;
              const affordable = m.buyPrice > 0 ? Math.floor(simGold / m.buyPrice) : 0;
              const actual = Math.min(want, mStock, simFree, affordable);
              if (actual <= 0) continue;
              const sub = actual * m.buyPrice;
              simGold -= sub;
              simFree -= actual;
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
                {marketBankOpen ? '営業中 〜19:00' : '閉店中'} ・ 在庫 {usedInventory}/{state.maxInventory}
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
  })();
};
