import React from 'react';
import { RpgIcon } from '../RpgIcon';
import { ASSET_PATHS, formatCompactCount, GameState } from '../../game/gameData';
import {
  getUsedInventory,
  isFruitMarketDay,
  isHerbMarketDay,
  isSpecialtyMarketDay,
  isWeaponMarketDay,
} from '../../game/gameEngine';
import { evaluateGoalProgress } from '../../game/monthlyGoals';
import { SPEC_ITEM_MAP } from '../../game/specCatalog';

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

export interface DailyReportViewProps {
  state: GameState;
  onClose: () => void;
}

export const DailyReportView: React.FC<DailyReportViewProps> = ({ state, onClose }) => {
  if (!state.lastDailyReport) return null;
  const onChangeView = (_v: 'town') => onClose();
  const usedInventory = getUsedInventory(state);
  const isFruitDay = isFruitMarketDay(state.day);
  const isHerbDay = isHerbMarketDay(state.day);
  const isWeaponDay = isWeaponMarketDay(state.day);
  const isSpecialtyDay = isSpecialtyMarketDay(state.day);
  return (() => {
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
                    star: '★',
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
                        const totalBonusQty = procItems.reduce((s, p) => s + (p.bonusQty ?? 0), 0);
                        return (
                          <div className={`rounded px-1.5 py-1 border tabular-nums flex flex-col gap-0.5 ${
                            totalBonusQty > 0
                              ? 'bg-[#fefce8] border-[#eab308] text-[#713f12]'
                              : 'bg-[#ecfdf5] border-[#10b981]/60 text-[#065f46]'
                          }`}>
                            <div className="flex items-center justify-between gap-2 leading-tight">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="text-[11.5px] font-black whitespace-nowrap shrink-0">
                                  加工した商品
                                </span>
                                {totalBonusQty > 0 && (
                                  <span className="px-1.5 py-[1px] rounded-full bg-[#a855f7] text-white text-[9.5px] font-black leading-none whitespace-nowrap shrink-0">
                                    魔力共鳴 +{totalBonusQty}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11.5px] font-black whitespace-nowrap shrink-0">
                                計{totalProcQty.toLocaleString()}個
                              </span>
                            </div>
                            <div className={`text-[11px] font-bold leading-tight break-words line-clamp-2 ${
                              totalBonusQty > 0 ? 'text-[#854d0e]' : 'text-[#064e3b]'
                            }`}>
                              {procItems
                                .map((p) =>
                                  p.bonusQty && p.bonusQty > 0
                                    ? `${p.name}×${p.qty}(+${p.bonusQty})`
                                    : `${p.name}×${p.qty}`
                                )
                                .join('・')}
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
  })();
};
