import React, { useState } from 'react';
import { RpgIcon } from '../RpgIcon';
import { ANIMAL_META, AnimalIcon } from '../AnimalIcon';
import {
  ANIMAL_DEFS,
  AnimalId,
  GameState,
  MAX_SHELF_SLOTS,
} from '../../game/gameData';
import {
  AUTO_PROCESS_SLOT_CAP_MAX,
  AUTO_PROCESS_SLOT_CAP_STEP,
  canCancelNewspaper,
  getAutoProcessSlotCap,
  getAutoProcessSlotGrade,
  getExpandAutoProcessSlotCapCost,
  getExpandAutoProcessSlotsCost,
  getExpandInventoryCost,
  getExpandShelfCost,
  getFreeInventory,
  getNewspaperDailyCost,
  getNewspaperDailyQty,
  getTotalAnimals,
  getUsedInventory,
  isCarpenterOrAnimalOpen,
  isMarketOrBankOpen,
  MAX_AUTO_PROCESS_SLOTS,
} from '../../game/gameEngine';
import { playSfx } from '../../game/sfx';
import { MarketFairType, SPEC_ITEM_MAP } from '../../game/specCatalog';
import { PanelHeader } from './PanelHeader';

export interface OutingViewProps {
  state: GameState;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onInvest: (amount: number) => void;
  onBuyLottery: () => void;
  onCancelNewspaper: () => void;
  onExpandShelf: () => void;
  onExpandInventory: () => void;
  onExpandAutoProcessSlots: () => void;
  onExpandAutoProcessSlotCap: (slotIndex: number) => void;
  onBuyAnimal: (animalId: AnimalId) => void;
  onClose: () => void;
}

export const OutingView: React.FC<OutingViewProps> = ({
  state,
  onDeposit,
  onWithdraw,
  onRepayDebt,
  onInvest,
  onBuyLottery,
  onCancelNewspaper,
  onExpandShelf,
  onExpandInventory,
  onExpandAutoProcessSlots,
  onExpandAutoProcessSlotCap,
  onBuyAnimal,
  onClose,
}) => {
  const [outingTab, setOutingTab] = useState<'bank' | 'daiku' | 'animals'>('bank');
  const usedInventory = getUsedInventory(state);
  const freeInventory = getFreeInventory(state);
  const totalAnimals = getTotalAnimals(state);
  const nextShelfCost = getExpandShelfCost(state.shelfCount);
  const nextInventoryCost = getExpandInventoryCost(state.maxInventory);
  const autoProcessSlots = state.autoProcessSlots ?? 1;
  const nextAutoSlotCost = getExpandAutoProcessSlotsCost(autoProcessSlots);
  const marketBankOpen = isMarketOrBankOpen(state.timeMinutes);
  const carpenterAnimalOpen = isCarpenterOrAnimalOpen(state.timeMinutes);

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

  return (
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
                return (
                <div
                  className="flex-1 min-h-0 grid grid-cols-[minmax(0,44fr)_minmax(0,56fr)] gap-2.5 overflow-hidden"
                  data-testid="daiku-layout"
                >
                  {/* Left Column: 2 Equal-Height Shop Facility Cards */}
                  <div className="grid grid-rows-2 gap-2.5 min-h-0 h-full" data-testid="daiku-shop-col">
                    {/* 1. Shelves */}
                    <div className="parchment-box rounded-[10px] px-3.5 py-3.5 flex flex-col justify-between gap-2.5 border-2 border-[#b45309]/60 min-h-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#fef3c7] border border-[#d97706] flex items-center justify-center shrink-0 shadow-sm">
                            <RpgIcon name="shelf" className="w-6 h-6" />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[17px] font-black text-[#2c1509] whitespace-nowrap leading-tight">
                              売り棚を増設
                            </span>
                            <span className="px-1.5 py-[2px] rounded-full bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[11px] font-black leading-none shrink-0 whitespace-nowrap">
                              +1棚
                            </span>
                          </div>
                        </div>
                        <div className="tabular-nums whitespace-nowrap shrink-0 leading-none">
                          <span className="text-[21px] font-black text-[#92400e]">{state.shelfCount}</span>
                          <span className="text-[13px] font-extrabold text-[#6e4526]"> / {MAX_SHELF_SLOTS} 棚</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <div className="h-3 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400"
                            style={{ width: `${shelfPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[12.5px] font-bold text-[#6e4526] tabular-nums leading-none">
                          <span>空き棚 {emptyShelfCount}棚</span>
                          <span>{state.shelfCount >= MAX_SHELF_SLOTS ? '最大' : `次 ${state.shelfCount + 1}棚`}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={state.shelfCount >= MAX_SHELF_SLOTS || !carpenterAnimalOpen || state.gold < nextShelfCost}
                        onClick={onExpandShelf}
                        className="h-[44px] parchment-pill-btn is-active text-[14.5px] font-black tabular-nums cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {state.shelfCount >= MAX_SHELF_SLOTS
                          ? '最大まで増設済み'
                          : `${nextShelfCost.toLocaleString()} G で増設`}
                      </button>
                    </div>

                    {/* 2. Warehouse Capacity */}
                    <div className="parchment-box rounded-[10px] px-3.5 py-3.5 flex flex-col justify-between gap-2.5 border-2 border-[#0284c7]/55 min-h-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-[40px] h-[40px] rounded-[8px] bg-[#e0f2fe] border border-[#0284c7] flex items-center justify-center shrink-0 shadow-sm">
                            <RpgIcon name="crate" className="w-6 h-6" />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[17px] font-black text-[#2c1509] whitespace-nowrap leading-tight">
                              倉庫容量を拡張
                            </span>
                            <span className="px-1.5 py-[2px] rounded-full bg-[#e0f2fe] border border-[#0284c7] text-[#075985] text-[11px] font-black leading-none shrink-0 whitespace-nowrap">
                              +50個
                            </span>
                          </div>
                        </div>
                        <div className="tabular-nums whitespace-nowrap shrink-0 leading-none">
                          <span className="text-[21px] font-black text-[#075985]">{state.maxInventory.toLocaleString()}</span>
                          <span className="text-[13px] font-extrabold text-[#6e4526]"> 個</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <div className="h-3 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-cyan-400"
                            style={{ width: `${invPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[12.5px] font-bold text-[#6e4526] tabular-nums leading-none">
                          <span>使用 {usedInventory.toLocaleString()}個</span>
                          <span>空き {freeInventory.toLocaleString()}個</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!carpenterAnimalOpen || state.gold < nextInventoryCost}
                        onClick={onExpandInventory}
                        className="h-[44px] parchment-pill-btn is-active text-[14.5px] font-black tabular-nums cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {`${nextInventoryCost.toLocaleString()} G で拡張（→ ${(state.maxInventory + 50).toLocaleString()}個）`}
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
                          const grade = getAutoProcessSlotGrade(cap);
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
                              className={`auto-grade-${grade.id} rounded-[8px] bg-[#fffaf0] border-2 px-2.5 py-1 flex items-center gap-2 min-w-0 h-full`}
                            >
                              <div className="flex flex-col items-center gap-0.5 shrink-0">
                                <span className="bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black px-1.5 py-[2px] rounded leading-none whitespace-nowrap">
                                  枠{slotIdx + 1}
                                </span>
                                <span
                                  data-testid={`daiku-slot-grade-${slotIdx}`}
                                  className={`auto-grade-badge-${grade.id} text-[9.5px] font-black px-1.5 py-[1px] rounded leading-none whitespace-nowrap`}
                                >
                                  {grade.label}
                                </span>
                              </div>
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
                                <div className="flex items-center justify-between gap-1 min-w-0">
                                  <span className="text-[13.5px] font-black text-[#2c1509] truncate leading-tight">
                                    {displayName}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0 whitespace-nowrap tabular-nums leading-none">
                                    {grade.bonusChancePct > 0 && (
                                      <span className="px-1.5 py-[2px] rounded-full bg-[#f3e8ff] border border-[#c084fc] text-[#6b21a8] text-[9.5px] font-black leading-none">
                                        共鳴{grade.bonusChancePct}%
                                      </span>
                                    )}
                                    <span className="text-[12px] font-black text-[#581c87]">
                                      {cap}
                                      <span className="text-[10px] font-bold text-[#7e22ce]/80">
                                        /{AUTO_PROCESS_SLOT_CAP_MAX}個
                                      </span>
                                    </span>
                                  </div>
                                </div>
                                <div className="h-2 rounded-full bg-[#ede9fe] border border-[#c4b5fd]/80 overflow-hidden">
                                  <div
                                    className={`h-full auto-grade-bar-${grade.id}`}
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
  );
};
