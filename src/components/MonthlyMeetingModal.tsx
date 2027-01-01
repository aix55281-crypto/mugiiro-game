import React, { useEffect, useMemo, useState } from 'react';
import { RpgIcon } from './RpgIcon';
import {
  ASSET_PATHS,
  formatCompactCount,
  GameState,
  MonthlyPolicyId,
  MonthlyReportData,
} from '../game/gameData';
import {
  buildMonthlyMeetingPhases,
  evaluateGoalProgress,
  getGoalMarketFair,
  getMarketFairShortLabel,
  MONTHLY_POLICIES,
  SHOP_GOALS,
} from '../game/monthlyGoals';

function useCountUp(target: number, resetKey: string, durationMs = 520): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    setVal(0);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, resetKey, durationMs]);
  return val;
}

interface MonthlyMeetingModalProps {
  report: MonthlyReportData;
  state: GameState;
  onComplete: (policy: MonthlyPolicyId) => void;
}

export const MonthlyMeetingModal: React.FC<MonthlyMeetingModalProps> = ({
  report,
  state,
  onComplete,
}) => {
  const phases = useMemo(() => buildMonthlyMeetingPhases(report, state), [report, state]);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [marginSort, setMarginSort] = useState<'profit' | 'margin' | 'sales'>('profit');
  const [selectedPolicy, setSelectedPolicy] = useState<Exclude<MonthlyPolicyId, 'none'>>(() =>
    state.monthlyPolicy === 'alchemy' || state.monthlyPolicy === 'saving'
      ? state.monthlyPolicy
      : 'aggressive'
  );

  useEffect(() => {
    setPhaseIdx(0);
    setLineIdx(0);
  }, [report.id]);

  const currentPhase = phases[phaseIdx] ?? phases[0];
  const currentLine = currentPhase.lines[Math.min(lineIdx, currentPhase.lines.length - 1)];
  const isTicoSpeaking = currentLine.speaker === 'tico';
  const isFinalPhase = phaseIdx === phases.length - 1;
  const isFinalLine = isFinalPhase && lineIdx >= currentPhase.lines.length - 1;

  const evalAfter = evaluateGoalProgress({ ...state, goalStage: report.goalStageAfter });
  const nextGoal = SHOP_GOALS[report.goalStageAfter] ?? null;

  const netProfit =
    report.finalNetProfit ?? report.salesGold - report.maintenanceCost - report.purchaseCost;
  const netMarginPct =
    report.netMarginPct ??
    (report.salesGold > 0 ? Math.round((netProfit / report.salesGold) * 1000) / 10 : 0);
  const grossMarginPct = report.grossMarginPct ?? 0;
  const buyerRatePct =
    report.buyerRatePct ??
    (report.visitors > 0 ? Math.round((report.buyers / report.visitors) * 1000) / 10 : 0);
  const avgCustomerSpend =
    report.avgCustomerSpend ??
    (report.buyers > 0 ? Math.round(report.salesGold / report.buyers) : 0);
  const overallGrade: 'S' | 'A' | 'B' | 'C' =
    report.overallGrade ??
    (netProfit >= 20000 && netMarginPct >= 40
      ? 'S'
      : netProfit >= 5000 && netMarginPct >= 22
        ? 'A'
        : netProfit >= 0
          ? 'B'
          : 'C');
  const itemMargins = report.itemMargins ?? [];
  const sortedItemMargins = useMemo(() => {
    const arr = [...itemMargins];
    if (marginSort === 'margin') arr.sort((a, b) => b.marginPct - a.marginPct || b.profitGold - a.profitGold);
    else if (marginSort === 'sales') arr.sort((a, b) => b.salesGold - a.salesGold || b.profitGold - a.profitGold);
    else arr.sort((a, b) => b.profitGold - a.profitGold || b.marginPct - a.marginPct);
    return arr;
  }, [itemMargins, marginSort]);
  const stockoutItems = report.stockoutItems ?? [];
  const stockoutTotalTimes = report.stockoutTotalTimes ?? 0;
  const stockoutTotalQty = report.stockoutTotalQty ?? 0;
  const stockoutLostSalesGold = report.stockoutLostSalesGold ?? 0;
  const stockoutLostProfitGold = report.stockoutLostProfitGold ?? 0;

  const animSales = useCountUp(report.salesGold, `${report.id}-${currentPhase.id}-sales`);
  const animNet = useCountUp(netProfit, `${report.id}-${currentPhase.id}-net`);
  const animLostProfit = useCountUp(
    stockoutLostProfitGold,
    `${report.id}-${currentPhase.id}-lost`
  );
  const animPotentialNet = useCountUp(
    netProfit + stockoutLostProfitGold,
    `${report.id}-${currentPhase.id}-pot`
  );

  const advance = () => {
    if (lineIdx < currentPhase.lines.length - 1) {
      setLineIdx((i) => i + 1);
      return;
    }
    if (phaseIdx < phases.length - 1) {
      setPhaseIdx((p) => p + 1);
      setLineIdx(0);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isFinalLine) {
          onComplete(selectedPolicy);
        } else {
          advance();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleJumpPhase = (idx: number) => {
    setPhaseIdx(idx);
    setLineIdx(0);
  };

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isFinalLine) return;
    if ((e.target as HTMLElement | null)?.closest('button, a, input, select, textarea, label')) return;
    if (window.getSelection()?.toString()) return;
    advance();
  };

  return (
    <div
      className={`absolute inset-0 z-50 overflow-hidden select-none flex flex-col justify-between bg-[#1c0e07] ${
        isFinalLine ? '' : 'cursor-pointer'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="月末経営会議"
      onClick={handleOverlayClick}
    >
      {/* LAYER 0: Shop interior background in cozy night after-closing meeting lighting */}
      <img
        src={ASSET_PATHS.shopCounter}
        alt=""
        aria-hidden="true"
        className="pixel-art absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        style={{
          filter: 'brightness(0.52) contrast(1.08) saturate(0.92) sepia(0.14)',
        }}
        draggable={false}
      />

      {/* LAYER 1: Moonlight tint through left window */}
      <div
        className="absolute left-0 top-[10%] w-[19%] h-[58%] pointer-events-none"
        style={{
          background:
            'linear-gradient(115deg, rgba(24, 52, 128, 0.72) 0%, rgba(72, 118, 210, 0.28) 68%, transparent 100%)',
          mixBlendMode: 'multiply',
          filter: 'blur(3px)',
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 pointer-events-none animate-window-beam"
        style={{
          clipPath: 'polygon(0% 10%, 15% 10%, 66% 100%, 8% 100%, 0% 62%)',
          background:
            'linear-gradient(124deg, rgba(145, 188, 255, 0.24) 0%, rgba(120, 165, 240, 0.1) 50%, transparent 86%)',
          mixBlendMode: 'screen',
          filter: 'blur(4px)',
        }}
        aria-hidden="true"
      />

      {/* LAYER 2: Warm hanging lantern glows + central candle glow */}
      <div
        className="absolute left-[34%] top-[16%] w-[190px] h-[190px] rounded-full pointer-events-none animate-lantern-flicker"
        style={{
          mixBlendMode: 'screen',
          background:
            'radial-gradient(circle, rgba(255, 224, 140, 0.75) 0%, rgba(255, 160, 56, 0.34) 40%, rgba(255, 120, 30, 0) 72%)',
        }}
        aria-hidden="true"
      />
      <div
        className="absolute left-[74%] top-[20%] w-[210px] h-[210px] rounded-full pointer-events-none animate-lantern-flicker"
        style={{
          animationDelay: '1.3s',
          mixBlendMode: 'screen',
          background:
            'radial-gradient(circle, rgba(255, 224, 140, 0.7) 0%, rgba(255, 160, 56, 0.32) 40%, rgba(255, 120, 30, 0) 72%)',
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 62%, rgba(255, 178, 76, 0.22) 0%, rgba(24, 12, 8, 0.28) 55%, rgba(8, 5, 16, 0.72) 100%)',
        }}
        aria-hidden="true"
      />

      {/* LAYER 3: Decorative Cozy Meeting Table Silhouette (ledger, quill, two teacups, candle, coin pouch) */}
      <svg
        viewBox="0 0 920 155"
        className="absolute bottom-[108px] left-0 right-0 w-full h-[155px] pointer-events-none z-[8]"
        aria-hidden="true"
      >
        {/* Tabletop surface */}
        <path
          d="M90 62 L830 62 L890 155 L30 155 Z"
          fill="#5c3018"
          stroke="#261006"
          strokeWidth="4"
        />
        <path d="M100 66 L820 66 L836 88 L84 88 Z" fill="#734022" opacity="0.7" />
        {/* Wooden grain lines */}
        <line x1="120" y1="88" x2="800" y2="88" stroke="#3c1d0c" strokeWidth="2" opacity="0.6" />
        <line x1="88" y1="118" x2="832" y2="118" stroke="#3c1d0c" strokeWidth="2" opacity="0.5" />

        {/* Left teacup (Tico's warm herbal tea) */}
        <g transform="translate(230, 62)">
          <ellipse cx="14" cy="24" rx="18" ry="5" fill="#2b1207" opacity="0.45" />
          <path d="M4 10 H24 L21 23 H7 Z" fill="#f3e6cf" stroke="#4a2410" strokeWidth="2.2" />
          <path d="M24 12 C30 12 30 20 22 20" fill="none" stroke="#f3e6cf" strokeWidth="2.5" />
          <ellipse cx="14" cy="10" rx="10" ry="3" fill="#a86428" />
          <path d="M10 4 Q8 -4 12 -10" fill="none" stroke="#fff7e2" strokeWidth="2" opacity="0.55" />
          <path d="M18 3 Q20 -5 16 -12" fill="none" stroke="#fff7e2" strokeWidth="2" opacity="0.45" />
        </g>

        {/* Right teacup (Ruveru's black tea) */}
        <g transform="translate(662, 62)">
          <ellipse cx="14" cy="24" rx="18" ry="5" fill="#2b1207" opacity="0.45" />
          <path d="M4 10 H24 L21 23 H7 Z" fill="#dbe6f5" stroke="#1e2c5c" strokeWidth="2.2" />
          <path d="M24 12 C30 12 30 20 22 20" fill="none" stroke="#dbe6f5" strokeWidth="2.5" />
          <ellipse cx="14" cy="10" rx="10" ry="3" fill="#7c3e18" />
          <path d="M11 4 Q13 -4 9 -11" fill="none" stroke="#fff7e2" strokeWidth="2" opacity="0.55" />
        </g>

        {/* Center open account ledger */}
        <g transform="translate(388, 60)">
          <ellipse cx="72" cy="34" rx="76" ry="8" fill="#1e0b04" opacity="0.5" />
          <path d="M6 12 L72 6 L138 12 L144 36 L72 30 L0 36 Z" fill="#4a2410" />
          <path d="M10 10 L70 4 L70 28 L6 33 Z" fill="#fbf0d9" stroke="#7c4a1d" strokeWidth="1.5" />
          <path d="M74 4 L134 10 L138 33 L74 28 Z" fill="#f7e8ca" stroke="#7c4a1d" strokeWidth="1.5" />
          <line x1="18" y1="15" x2="62" y2="12" stroke="#8c5a2b" strokeWidth="1.5" opacity="0.65" />
          <line x1="16" y1="22" x2="62" y2="19" stroke="#8c5a2b" strokeWidth="1.5" opacity="0.55" />
          <line x1="82" y1="12" x2="126" y2="15" stroke="#8c5a2b" strokeWidth="1.5" opacity="0.65" />
          <line x1="82" y1="19" x2="128" y2="22" stroke="#8c5a2b" strokeWidth="1.5" opacity="0.55" />
        </g>

        {/* Warm flickering candle */}
        <g transform="translate(555, 42)">
          <ellipse cx="10" cy="36" rx="14" ry="4" fill="#1e0b04" opacity="0.45" />
          <rect x="2" y="30" width="16" height="6" rx="2" fill="#d4a24c" stroke="#4a2410" strokeWidth="1.5" />
          <rect x="6" y="14" width="8" height="17" rx="1" fill="#fff5e0" stroke="#a8804c" strokeWidth="1" />
          <ellipse cx="10" cy="8" rx="4" ry="7" fill="#ffd86b" opacity="0.95" />
          <ellipse cx="10" cy="9" rx="2" ry="4" fill="#fffef0" />
        </g>

        {/* Small gold coin pouch */}
        <g transform="translate(322, 62)">
          <ellipse cx="16" cy="24" rx="16" ry="5" fill="#1e0b04" opacity="0.45" />
          <path d="M8 8 C2 14 2 24 16 24 C30 24 30 14 24 8 Z" fill="#b86b2a" stroke="#3d1c0a" strokeWidth="2" />
          <path d="M10 8 Q16 12 22 8" fill="none" stroke="#ffd86b" strokeWidth="2.5" />
          <circle cx="32" cy="22" r="4.5" fill="#ffd86b" stroke="#7c4a1d" strokeWidth="1.2" />
          <circle cx="40" cy="24" r="4.5" fill="#f5b82e" stroke="#7c4a1d" strokeWidth="1.2" />
        </g>
      </svg>

      {/* HEADER: Title + 5 Phase Navigation Pills */}
      <header className="relative z-30 h-[50px] shrink-0 px-3 bg-gradient-to-b from-[#4d2612]/95 to-[#2b1409]/95 border-b-[3px] border-[#d6a449] flex items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <RpgIcon name="flame" className="w-5 h-5" />
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[11px] font-bold text-[#f6d98e] tracking-wide whitespace-nowrap">
              {report.monthLabel}
            </span>
            <span className="text-[17px] font-black text-[#fff8e8] tracking-wider whitespace-nowrap">
              月末経営会議
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-1 shrink-0" aria-label="会議アジェンダ">
          {phases.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleJumpPhase(idx)}
              className={`px-2 py-1 rounded-full text-[11.5px] font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
                idx === phaseIdx
                  ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509] shadow-sm scale-[1.03]'
                  : idx < phaseIdx
                    ? 'bg-[#6b3c1c]/85 border-[#c9a374]/80 text-[#fde68a]'
                    : 'bg-[#2b1509]/75 border-[#8f6036]/55 text-amber-100/65 hover:text-amber-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </nav>
      </header>

      {/* CENTER STAGE: Full-body Tico (Left) + Wide Tall Parchment Meeting Board (Center) + Full-body Ruveru (Right) */}
      <div className="relative z-20 flex-1 min-h-0 flex items-end justify-between px-1.5 pt-2 pb-1.5 gap-1 overflow-hidden">
        {/* Left: Full-body Tico */}
        <div
          className={`w-[114px] shrink-0 flex flex-col items-center justify-end h-full transition-all duration-300 pointer-events-none ${
            isTicoSpeaking
              ? 'opacity-100 scale-[1.03] brightness-105'
              : 'opacity-72 scale-[0.96] brightness-75'
          }`}
        >
          <img
            src={ASSET_PATHS.spriteMugi}
            alt="ティコ"
            className={`pixel-art h-[238px] w-auto max-w-none object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)] ${
              isTicoSpeaking && report.goalCleared ? 'animate-mugi-happy' : 'animate-mugi-idle'
            }`}
            draggable={false}
          />
          <div className="w-20 h-3 rounded-full bg-black/55 blur-[3px] -mt-2" aria-hidden="true" />
        </div>

        {/* Center: Expanded Parchment Meeting Board (~675px wide x full height) */}
        <div className="relative z-10 flex-1 min-w-0 h-full self-stretch rounded-[12px] border-[4px] border-[#4a2410] bg-gradient-to-b from-[#fbf1de] to-[#edd8b3] shadow-[0_14px_36px_rgba(0,0,0,0.68),inset_0_0_0_2px_#d8b36a] flex flex-col overflow-hidden text-[#2c1509]">
          {/* Phase 0: Overview, Profit Margin & Animated "100G Coin Breakdown" */}
          {currentPhase.id === 'overview' && (() => {
            const totalForBar = Math.max(1, report.salesGold, report.maintenanceCost + report.purchaseCost);
            const profitPctBar = netProfit > 0 ? Math.max(0, Math.min(100, (netProfit / totalForBar) * 100)) : 0;
            const purchasePctBar = Math.max(0, Math.min(100, (report.purchaseCost / totalForBar) * 100));
            const maintPctBar = Math.max(0, Math.min(100, (report.maintenanceCost / totalForBar) * 100));
            const keepPer100 = Math.round(netMarginPct);
            const gradeColors =
              overallGrade === 'S'
                ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                : overallGrade === 'A'
                  ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                  : overallGrade === 'B'
                    ? 'bg-[#dbeafe] border-[#2563eb] text-[#1e40af]'
                    : 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]';
            return (
              <div className="flex-1 min-h-0 p-3 flex flex-col justify-between gap-2 overflow-y-auto animate-slide-fade-up">
                <div className="flex items-center justify-between border-b-2 border-[#c9a374] pb-1.5 shrink-0 gap-2">
                  <span className="text-[18px] font-black text-[#3b1c0a] flex items-center gap-1">
                    <RpgIcon name="book" className="w-4 h-4" />
                    {report.monthLabel}の成績＆利益率
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11.5px] font-bold text-[#6e4526] bg-[#fffaf0] px-2.5 py-0.5 rounded-full border border-[#c9a374]">
                      集計 {report.daysCount}日
                    </span>
                    <div
                      key={`${report.id}-grade`}
                      className={`px-2.5 py-0.5 rounded-[8px] border-2 font-black text-[16px] leading-none shadow-sm animate-stamp-pop ${gradeColors}`}
                    >
                      評価 {overallGrade}
                    </div>
                  </div>
                </div>

                {/* Top KPI Hero Strip */}
                <div className="grid grid-cols-3 gap-2 shrink-0">
                  <div className="rounded-[9px] bg-[#fffaf0] border-2 border-[#c9a374] px-3 py-1.5 flex flex-col">
                    <span className="text-[11px] font-bold text-[#6e4526]">総売上（売れたお金）</span>
                    <span className="text-[21px] font-black tabular-nums text-[#3b1c0a] leading-tight">
                      {animSales.toLocaleString()}G
                    </span>
                  </div>
                  <div className="rounded-[9px] bg-[#fffaf0] border-2 border-[#16a34a]/70 px-3 py-1.5 flex flex-col">
                    <span className="text-[11px] font-bold text-[#5c3618]">純利益（残ったお金）</span>
                    <span
                      className={`text-[21px] font-black tabular-nums leading-tight ${
                        netProfit >= 0 ? 'text-[#166534]' : 'text-[#b91c1c]'
                      }`}
                    >
                      {netProfit >= 0 ? '+' : ''}
                      {animNet.toLocaleString()}G
                    </span>
                  </div>
                  <div className="rounded-[9px] bg-[#fef3c7] border-2 border-[#d97706] px-3 py-1.5 flex flex-col">
                    <span className="text-[11px] font-bold text-[#92400e]">純利益率（手残り%）</span>
                    <span
                      className={`text-[21px] font-black tabular-nums leading-tight ${
                        netMarginPct >= 0 ? 'text-[#92400e]' : 'text-[#b91c1c]'
                      }`}
                    >
                      {netMarginPct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Kid-Friendly Animated 100G Coin Breakdown Stacked Bar */}
                <div className="rounded-[9px] bg-[#fffaf0] border-2 border-[#9e6e3e] px-3 py-2 flex flex-col gap-1.5 shrink-0">
                  <div className="flex items-center justify-between gap-2 text-[12px] font-black">
                    <span className="text-[#3b1c0a]">
                      100G売れたら、いくら手元に残る？（お金の内わけ）
                    </span>
                    <span className="text-[#166534] tabular-nums">
                      粗利益率 {grossMarginPct.toFixed(1)}% ・{' '}
                      {keepPer100 >= 0 ? `手残り 約${keepPer100}G` : `赤字 約${Math.abs(keepPer100)}G`}
                    </span>
                  </div>
                  <div className="h-[18px] w-full rounded-full bg-[#e6d5b8] overflow-hidden border border-[#8f6036] flex">
                    {profitPctBar > 0 && (
                      <div
                        className="h-full bg-gradient-to-r from-[#22c55e] to-[#16a34a] animate-bar-grow"
                        style={{ width: `${profitPctBar}%` }}
                        title={`純利益 ${netProfit.toLocaleString()}G`}
                      />
                    )}
                    <div
                      className="h-full bg-gradient-to-r from-[#f59e0b] to-[#d97706] animate-bar-grow"
                      style={{ width: `${purchasePctBar}%`, animationDelay: '0.12s' }}
                      title={`仕入・依頼 ${report.purchaseCost.toLocaleString()}G`}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-[#94a3b8] to-[#64748b] animate-bar-grow"
                      style={{ width: `${maintPctBar}%`, animationDelay: '0.24s' }}
                      title={`維持費 ${report.maintenanceCost.toLocaleString()}G`}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums flex-wrap">
                    <span className="flex items-center gap-1 text-[#166534]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#16a34a] inline-block" />
                      のこった利益 {netProfit >= 0 ? `+${netProfit.toLocaleString()}G` : `${netProfit.toLocaleString()}G`}
                    </span>
                    <span className="flex items-center gap-1 text-[#92400e]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706] inline-block" />
                      仕入・依頼 -{report.purchaseCost.toLocaleString()}G
                    </span>
                    <span className="flex items-center gap-1 text-[#475569]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#64748b] inline-block" />
                      維持費 -{report.maintenanceCost.toLocaleString()}G
                    </span>
                  </div>
                </div>

                {/* Compact Operational Metrics */}
                <div className="grid grid-cols-4 gap-1.5 text-[11.5px] font-bold tabular-nums shrink-0">
                  <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2 py-1 flex flex-col items-center">
                    <span className="text-[10px] text-[#6e4526]">買上率</span>
                    <span className="text-[14.5px] font-black text-[#1e40af]">{buyerRatePct.toFixed(1)}%</span>
                  </div>
                  <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2 py-1 flex flex-col items-center">
                    <span className="text-[10px] text-[#6e4526]">客単価</span>
                    <span className="text-[14.5px] font-black text-[#3b1c0a]">{avgCustomerSpend.toLocaleString()}G</span>
                  </div>
                  <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2 py-1 flex flex-col items-center" title={`${report.soldQty.toLocaleString()}個`}>
                    <span className="text-[10px] text-[#6e4526]">売れた数</span>
                    <span className="text-[14.5px] font-black text-[#3b1c0a]">{formatCompactCount(report.soldQty)}個</span>
                  </div>
                  <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-2 py-1 flex flex-col items-center">
                    <span className="text-[10px] text-[#6e4526]">来店/購入</span>
                    <span className="text-[13.5px] font-black text-[#3b1c0a]">
                      {report.visitors}/{report.buyers}人
                    </span>
                  </div>
                </div>

                {/* TOP 3 Best Sellers with actual profit & margin */}
                <div className="flex flex-col gap-1 shrink-0">
                  <span className="text-[13.5px] font-extrabold text-[#4a2610] flex items-center gap-1">
                    <RpgIcon name="trophy" className="w-3.5 h-3.5" />
                    よく売れた商品ベスト3（儲けつき）
                  </span>
                  {report.topItems.length === 0 ? (
                    <div className="rounded-[9px] bg-[#fffaf0]/80 border border-[#c9a374] px-3 py-3 text-center text-[13.5px] font-bold text-[#6e4526]">
                      まだ販売データがありません。お店を開けて売れるとランキングが出ます！
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {report.topItems.map((item, idx) => {
                        const mInfo = itemMargins.find((m) => m.itemId === item.itemId);
                        return (
                          <div
                            key={item.itemId}
                            className="rounded-[9px] bg-[#fffaf0] border-2 border-[#c9a374] px-2 py-1.5 flex items-center gap-2 shadow-sm min-w-0"
                          >
                            <div className="relative shrink-0">
                              <img
                                src={item.icon}
                                alt=""
                                className="pixel-art w-9 h-9 object-contain"
                                draggable={false}
                              />
                              <span
                                className={`absolute -top-1 -left-1 px-1 rounded text-[9px] font-black leading-tight ${
                                  idx === 0
                                    ? 'bg-[#f59e0b] text-white'
                                    : idx === 1
                                      ? 'bg-[#94a3b8] text-white'
                                      : 'bg-[#b45309] text-white'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col leading-tight">
                              <span className="text-[12.5px] font-black text-[#3b1c0a] truncate">
                                {item.name}
                              </span>
                              <span className="text-[10.5px] font-bold text-[#6e4526] tabular-nums truncate" title={`${item.qty.toLocaleString()}個`}>
                                {formatCompactCount(item.qty)}個 / {item.gold.toLocaleString()}G
                              </span>
                              {mInfo && (
                                <span className="text-[10.5px] font-black text-[#166534] tabular-nums truncate">
                                  儲+{mInfo.profitGold.toLocaleString()}G ({mInfo.marginPct}%)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Phase 1: Per-Item Profit & Margin Analysis */}
          {currentPhase.id === 'margins' && (
            <div className="flex-1 min-h-0 p-3 flex flex-col gap-2 overflow-hidden animate-slide-fade-up">
              <div className="flex items-center justify-between border-b-2 border-[#c9a374] pb-1.5 shrink-0 gap-2">
                <div className="flex flex-col leading-tight">
                  <span className="text-[17.5px] font-black text-[#3b1c0a] flex items-center gap-1">
                    <RpgIcon name="chart" className="w-4 h-4" />
                    商品ごとの「ほんとの儲け＆利益率」
                  </span>
                  <span className="text-[10.5px] font-bold text-[#6e4526]">
                    売値から「もとね（仕入値・原料代）」を引いたのが、ほんとの儲けです！
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      { id: 'profit', label: 'もうけ順' },
                      { id: 'margin', label: '利益率順' },
                      { id: 'sales', label: '売上順' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setMarginSort(s.id)}
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-black cursor-pointer ${
                        marginSort === s.id
                          ? 'bg-[#5c3018] border-[#3b1c0a] text-[#fde68a]'
                          : 'bg-[#fffaf0] border-[#c9a374] text-[#5c3618]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1.5">
                {sortedItemMargins.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[14.5px] font-bold text-[#6e4526]">
                    まだ販売データがありません。お店で売ると商品ごとの利益率が分析されます！
                  </div>
                ) : (
                  sortedItemMargins.map((m, idx) => {
                    const sourceBadge =
                      m.costSource === 'material'
                        ? { label: '原料', cls: 'bg-[#eef2ff] border-[#4f46e5] text-[#312e81]' }
                        : m.costSource === 'drop'
                          ? { label: '探索・牧場', cls: 'bg-[#ecfdf5] border-[#059669] text-[#065f46]' }
                          : { label: '市場仕入', cls: 'bg-[#fef3c7] border-[#d97706] text-[#92400e]' };
                    const tierBadge =
                      m.marginPct >= 60
                        ? { label: '超お宝', cls: 'bg-[#f59e0b] text-white' }
                        : m.marginPct >= 35
                          ? { label: '優秀', cls: 'bg-[#16a34a] text-white' }
                          : { label: '数で勝負', cls: 'bg-[#64748b] text-white' };
                    return (
                      <div
                        key={m.itemId}
                        className="rounded-[9px] bg-[#fffaf0] border-2 border-[#c9a374] px-2.5 py-1.5 flex items-center gap-2.5 shadow-sm shrink-0"
                      >
                        <img
                          src={m.icon}
                          alt=""
                          className="pixel-art w-9 h-9 object-contain shrink-0"
                          draggable={false}
                        />
                        <div className="min-w-0 flex-1 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2 min-w-0 leading-tight">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[13.5px] font-black text-[#3b1c0a] truncate">
                                {m.name}
                              </span>
                              <span className={`px-1.5 py-[1px] rounded border text-[9.5px] font-black shrink-0 ${sourceBadge.cls}`}>
                                {sourceBadge.label}
                              </span>
                              <span className={`px-1.5 py-[1px] rounded text-[9.5px] font-black shrink-0 ${tierBadge.cls}`}>
                                {tierBadge.label}
                              </span>
                            </div>
                            <span
                              className={`text-[13.5px] font-black tabular-nums whitespace-nowrap shrink-0 ${
                                m.profitGold >= 0 ? 'text-[#166534]' : 'text-[#b91c1c]'
                              }`}
                            >
                              {m.profitGold >= 0 ? '+' : ''}
                              {m.profitGold.toLocaleString()}G
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] font-bold text-[#6e4526] tabular-nums leading-none">
                            <span title={`${m.qty.toLocaleString()}個`}>{formatCompactCount(m.qty)}個</span>
                            <span>売 {m.salesGold.toLocaleString()}G</span>
                            <span>原価 {m.costGold.toLocaleString()}G</span>
                            <span className="text-[#166534] font-black">(1個+{m.unitProfit}G)</span>
                            <div className="flex-1 h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#b08350]/60 min-w-[60px]">
                              <div
                                className={`h-full animate-bar-grow ${
                                  m.marginPct >= 60
                                    ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706]'
                                    : m.marginPct >= 35
                                      ? 'bg-gradient-to-r from-[#22c55e] to-[#16a34a]'
                                      : 'bg-gradient-to-r from-[#60a5fa] to-[#3b82f6]'
                                }`}
                                style={{
                                  width: `${Math.max(4, Math.min(100, m.marginPct))}%`,
                                  animationDelay: `${idx * 0.05}s`,
                                }}
                              />
                            </div>
                            <span className="font-black text-[#3b1c0a] w-[42px] text-right">
                              {m.marginPct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Phase 2: Stockout Opportunity Loss ("のびしろ宝箱") & Waste Check */}
          {currentPhase.id === 'stockout' && (() => {
            const potentialNet = netProfit + stockoutLostProfitGold;
            const maxBar = Math.max(1, Math.abs(potentialNet), Math.abs(netProfit));
            const curPct = Math.max(0, Math.min(100, (Math.max(0, netProfit) / maxBar) * 100));
            const potPct = Math.max(0, Math.min(100, (Math.max(0, potentialNet) / maxBar) * 100));
            return (
              <div className="flex-1 min-h-0 p-3 flex flex-col gap-2 overflow-hidden animate-slide-fade-up">
                <div className="flex items-center justify-between border-b-2 border-[#c9a374] pb-1.5 shrink-0">
                  <span className="text-[17.5px] font-black text-[#3b1c0a] flex items-center gap-1">
                    <RpgIcon name="bulb" className="w-4 h-4" />
                    売り切れ分析（あとこれだけ儲かった！のびしろ）
                  </span>
                  <span className="text-[11px] font-bold text-[#6e4526] bg-[#fffaf0] px-2 py-0.5 rounded-full border border-[#c9a374] tabular-nums">
                    売切 {stockoutTotalTimes}回 / {formatCompactCount(stockoutTotalQty)}個
                  </span>
                </div>

                {stockoutTotalQty > 0 ? (
                  <>
                    {/* Motivating Potential Profit Comparison Card */}
                    <div className="rounded-[10px] bg-gradient-to-r from-[#fffbeb] via-[#fef3c7] to-[#fffbeb] border-2 border-[#d97706] px-3 py-2 flex flex-col gap-1.5 shrink-0 shadow-sm">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[12.5px] font-black text-[#92400e]">
                          もし売り切れがゼロだったら…？
                        </span>
                        <div className="flex items-center gap-2 text-[12px] font-black tabular-nums">
                          <span className="text-[#78350f]">逃した売上 {stockoutLostSalesGold.toLocaleString()}G</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#16a34a] text-white text-[13px]">
                            逃した儲け +{animLostProfit.toLocaleString()}G
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 text-[11px] font-bold tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="w-[82px] shrink-0 text-[#4a2610]">今月の純利益</span>
                          <div className="flex-1 h-3 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#b08350]/60">
                            <div
                              className="h-full bg-[#64748b] animate-bar-grow"
                              style={{ width: `${curPct}%` }}
                            />
                          </div>
                          <span className="w-[74px] text-right font-black text-[#3b1c0a]">
                            {netProfit >= 0 ? '+' : ''}
                            {netProfit.toLocaleString()}G
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-[82px] shrink-0 text-[#166534] font-black">売切0なら！</span>
                          <div className="flex-1 h-3 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#16a34a]/60">
                            <div
                              className="h-full bg-gradient-to-r from-[#22c55e] to-[#f59e0b] animate-bar-grow"
                              style={{ width: `${potPct}%`, animationDelay: '0.15s' }}
                            />
                          </div>
                          <span className="w-[74px] text-right font-black text-[#166534]">
                            {potentialNet >= 0 ? '+' : ''}
                            {animPotentialNet.toLocaleString()}G
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Per-Item Stockout Ranking */}
                    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1.5">
                      {stockoutItems.map((st, idx) => (
                        <div
                          key={st.itemId}
                          className="rounded-[9px] bg-[#fffaf0] border-2 border-[#c9a374] px-2.5 py-1.5 flex items-center gap-2.5 shadow-sm shrink-0"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={st.icon}
                              alt=""
                              className="pixel-art w-9 h-9 object-contain"
                              draggable={false}
                            />
                            <span className="absolute -top-1 -left-1 px-1 rounded bg-[#dc2626] text-white text-[9px] font-black leading-tight">
                              {idx + 1}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col gap-0.5 leading-tight">
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <span className="text-[13.5px] font-black text-[#3b1c0a] truncate">
                                {st.name}
                              </span>
                              <span className="text-[13px] font-black text-[#b45309] tabular-nums whitespace-nowrap shrink-0">
                                本当は +{st.missedProfitGold.toLocaleString()}G 儲かった！
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#6e4526] tabular-nums flex-wrap">
                              <span>
                                {st.missedTimes}回売切 / 逃した数 {formatCompactCount(st.missedQty)}個 / 逃した売上 {st.missedSalesGold.toLocaleString()}G
                              </span>
                              <span className="px-1.5 py-[1px] rounded bg-[#e0f2fe] border border-[#0284c7]/50 text-[#075985] font-black">
                                {st.actionHint}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 rounded-[10px] bg-gradient-to-b from-[#ecfdf5] to-[#d1fae5] border-2 border-[#16a34a] p-5 flex flex-col items-center justify-center gap-2 text-center">
                    <RpgIcon name="trophy" className="w-10 h-10 text-[#16a34a]" />
                    <div className="text-[20px] font-black text-[#14532d]">
                      売り切れゼロ！パーフェクト在庫管理！
                    </div>
                    <p className="m-0 text-[13.5px] font-bold text-[#166534]">
                      来たお客さん全員に商品を渡せました！この調子で品ぞろえを守りましょう！
                    </p>
                  </div>
                )}

                {/* Compact Expiration Waste Check Footer */}
                <div className="rounded-[7px] bg-[#fffaf0]/90 border border-[#c9a374] px-3 py-1 flex items-center justify-between gap-2 text-[11.5px] font-bold shrink-0">
                  <span className="text-[#5c3618] flex items-center gap-1">
                    <RpgIcon name="hourglass" className="w-3.5 h-3.5" />
                    今月の期限切れ廃棄チェック
                  </span>
                  {(report.expiredTotalQty ?? 0) > 0 ? (
                    <span className="text-[#b91c1c] font-black tabular-nums">
                      廃棄 {formatCompactCount(report.expiredTotalQty ?? 0)}個（売値 {(report.expiredTotalValueGold ?? 0).toLocaleString()}G 相当）
                    </span>
                  ) : (
                    <span className="text-[#166534] font-black">
                      廃棄ゼロ！ムダなしバッチリ！
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Phase 3: Goal Evaluation, Unlocks & Clean Award */}
          {currentPhase.id === 'goal' && (
            <div className="flex-1 min-h-0 p-3 flex flex-col gap-2 overflow-y-auto animate-slide-fade-up">
              <div className="flex items-center justify-between border-b-2 border-[#c9a374] pb-1.5 shrink-0">
                <span className="text-[18px] font-black text-[#3b1c0a]">
                  <RpgIcon name="target" className="w-4 h-4 mr-1" />経営目標＆ご褒美・解禁
                </span>
                <span className="text-[13px] font-black text-[#7c3d0c] tabular-nums">
                  達成 {report.goalStageAfter} / {SHOP_GOALS.length}
                </span>
              </div>

              {report.cleanAwardWon && (
                <div className="rounded-[9px] bg-gradient-to-r from-[#dcfce7] via-[#bbf7d0] to-[#dcfce7] border-2 border-[#16a34a] px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 shadow-sm">
                  <span className="text-[13.5px] font-black text-[#14532d] flex items-center gap-1">
                    <RpgIcon name="broom" className="w-4 h-4" />
                    清掃賞受賞！1ヶ月間 汚れ25未満キープ！
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#16a34a] text-white text-[12px] font-black whitespace-nowrap">
                    ティコ Lv+1 / 最大HP+5 / 名声+2 / 技術+1
                  </span>
                </div>
              )}

              {report.goalCleared ? (
                <div className="flex-1 flex flex-col justify-between gap-2.5">
                  {/* Celebration Banner (Supports single or batch multi-goal clear!) */}
                  {report.clearedGoals && report.clearedGoals.length >= 2 ? (
                    <div className="rounded-[10px] bg-gradient-to-r from-[#fef3c7] via-[#fde68a] to-[#fef3c7] border-2 border-[#d97706] px-4 py-2.5 flex flex-col gap-1.5 shadow-sm">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[15px] font-black text-[#92400e] tracking-wider">
                          まとめて {report.clearedGoals.length}件の目標を達成！
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end text-[13.5px] font-black">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                            合計 +{report.rewardGold.toLocaleString()}G
                          </span>
                          {report.rewardFame > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                              名声+{report.rewardFame}
                            </span>
                          )}
                          {report.rewardTech > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                              技術+{report.rewardTech}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-1 max-h-[96px] overflow-y-auto pr-1">
                        {report.clearedGoals.map((cg) => (
                          <div
                            key={cg.stage}
                            className="flex items-center justify-between gap-2 rounded-[7px] bg-white/80 border border-[#d97706]/60 px-2.5 py-1 text-[14px] font-extrabold text-[#3b1c0a]"
                          >
                            <span className="truncate">
                              <RpgIcon name="check" className="w-3.5 h-3.5 mr-1" />目標{cg.stage}「{cg.title}」
                            </span>
                            <span className="text-[12.5px] text-[#92400e] tabular-nums whitespace-nowrap shrink-0">
                              +{cg.rewardGold.toLocaleString()}G
                              {cg.rewardFame > 0 ? ` / 名声+${cg.rewardFame}` : ''}
                              {cg.rewardTech > 0 ? ` / 技+${cg.rewardTech}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-[10px] bg-gradient-to-r from-[#fef3c7] via-[#fde68a] to-[#fef3c7] border-2 border-[#d97706] px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
                      <div className="flex flex-col leading-tight">
                        <span className="text-[12.5px] font-black text-[#92400e] tracking-wider">
                          目標達成！
                        </span>
                        <span className="text-[21px] font-black text-[#3b1c0a]">
                          「{report.clearedGoalTitle}」
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end text-[14.5px] font-black">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                          +{report.rewardGold.toLocaleString()}G
                        </span>
                        {report.rewardFame > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                            名声+{report.rewardFame}
                          </span>
                        )}
                        {report.rewardTech > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#d97706] text-[#92400e]">
                            技術+{report.rewardTech}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Newly Unlocked Market Items */}
                  {report.unlockedMarketItems.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[15px] font-extrabold text-[#4a2610]">
                        <RpgIcon name="market" className="w-4 h-4 mr-1" />市場に新しく入荷した商品（{report.unlockedMarketItems.length}品）
                      </span>
                      <div className="grid grid-cols-2 gap-2 max-h-[126px] overflow-y-auto pr-1">
                        {report.unlockedMarketItems.map((m) => {
                          const fairLabel = getMarketFairShortLabel(getGoalMarketFair(m.itemId));
                          const isSpecial = fairLabel !== '常設';
                          return (
                          <div
                            key={m.itemId}
                            className="rounded-[9px] bg-[#fffaf0] border-2 border-[#d97706] px-3 py-1.5 flex items-center gap-2.5 shadow-sm"
                          >
                            <img
                              src={m.icon}
                              alt=""
                              className="pixel-art w-9 h-9 object-contain shrink-0"
                              draggable={false}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[14.5px] font-black text-[#3b1c0a] truncate">
                                  {m.name}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-black shrink-0 border ${
                                    isSpecial
                                      ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                                      : 'bg-[#e7f5e9] border-[#16a34a] text-[#166534]'
                                  }`}
                                >
                                  {fairLabel}
                                </span>
                              </div>
                              <div className="text-[13px] font-bold text-[#7c3d0c] tabular-nums">
                                仕入{m.buyPrice}G → 売値{m.sellPrice}G
                              </div>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Unlocked Constraints / Perks */}
                  {report.unlockedFeatures.length > 0 && (
                    <div className="rounded-[9px] bg-[#fffaf0] border-2 border-[#b08350] px-3.5 py-2 flex flex-col gap-1 max-h-[110px] overflow-y-auto">
                      <span className="text-[14.5px] font-extrabold text-[#5c3618]">
                        <RpgIcon name="sparkle" className="w-4 h-4 mr-1" />解放された特典・制限解除
                      </span>
                      {report.unlockedFeatures.map((feat, i) => (
                        <div key={i} className="text-[14.5px] font-extrabold text-[#166534] leading-snug">
                          ・{feat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : evalAfter.currentGoal ? (
                <div className="flex-1 flex flex-col justify-center gap-3">
                  <div className="rounded-[10px] bg-[#fffaf0] border-2 border-[#9e6e3e] px-4 py-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[19px] font-black text-[#3b1c0a]">
                        目標{evalAfter.stageNumber}「{evalAfter.currentGoal.title}」
                      </span>
                      <span className="text-[15px] font-black text-[#8a4510] tabular-nums shrink-0">
                        達成度 {evalAfter.overallPct}%
                      </span>
                    </div>
                    {evalAfter.conditions.map((c, idx) => (
                      <div key={idx} className="flex flex-col gap-1">
                        <div className="flex justify-between text-[15px] font-bold text-[#4a2610] tabular-nums">
                          <span>{c.met ? '達成 ' : '未 '}  {c.label}</span>
                          <span>
                            {c.current.toLocaleString()}{c.unit} / {c.mode === 'lte' ? `${c.target.toLocaleString()}${c.unit}以下` : `${c.target.toLocaleString()}${c.unit}`}
                          </span>
                        </div>
                        <div className="h-3.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                          <div
                            className={`h-full transition-all ${
                              c.met
                                ? 'bg-gradient-to-r from-emerald-500 to-lime-400'
                                : 'bg-gradient-to-r from-amber-500 to-yellow-400'
                            }`}
                            style={{ width: `${c.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[10px] bg-[#fffaf0]/90 border-2 border-dashed border-[#c9a374] px-4 py-2.5 flex flex-col gap-1.5">
                    <span className="text-[14.5px] font-extrabold text-[#7c3d0c]">
                      <RpgIcon name="unlock" className="w-4 h-4 mr-1" />達成すると解放される内容
                    </span>
                    <div className="text-[15px] font-bold text-[#3b1c0a]">
                      市場追加：{evalAfter.currentGoal.marketUnlocks.map((m) => `「${m.name}」(${getMarketFairShortLabel(getGoalMarketFair(m.itemId))})`).join('・')}
                    </div>
                    {evalAfter.currentGoal.featureUnlocks.map((f, i) => (
                      <div key={i} className="text-[14.5px] font-bold text-[#5a3316]">
                        ・{f}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center rounded-[10px] bg-[#fffaf0] border-2 border-[#d97706] p-5 text-center">
                  <div className="flex flex-col gap-1.5">
                    <RpgIcon name="crown" className="w-9 h-9" />
                    <span className="text-[22px] font-black text-[#92400e]">
                      全8段階の経営目標を完全達成！
                    </span>
                    <span className="text-[15.5px] font-bold text-[#5a3316]">
                      むぎいろ堂はアステリア一の伝説のお店です！
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Phase 3: Next Goal & Monthly Policy Selection */}
          {currentPhase.id === 'next' && (
            <div className="flex-1 min-h-0 p-4 flex flex-col justify-between gap-2.5 overflow-y-auto">
              <div className="flex items-center justify-between border-b-2 border-[#c9a374] pb-2 shrink-0">
                <span className="text-[20px] font-black text-[#3b1c0a]">
                  <RpgIcon name="flag" className="w-4 h-4 mr-1" />次の目標 ＆ 経営方針の選択
                </span>
                <span className="text-[13.5px] font-bold text-[#6e4526]">
                  1つ選んで会議を完了
                </span>
              </div>

              {nextGoal ? (
                <div className="rounded-[9px] bg-[#fffaf0] border-2 border-[#b08350] px-4 py-2 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="text-[13px] font-extrabold text-[#7c3d0c]">
                      次の目標（{nextGoal.stage}/{SHOP_GOALS.length}）
                    </div>
                    <div className="text-[17.5px] font-black text-[#3b1c0a] truncate">
                      「{nextGoal.title}」
                    </div>
                  </div>
                  <div className="text-[14px] font-bold text-[#5a3316] text-right shrink-0 leading-snug">
                    報酬 +{nextGoal.rewardGold.toLocaleString()}G
                    <br />
                    新商品{nextGoal.marketUnlocks.length}品追加！
                  </div>
                </div>
              ) : (
                <div className="rounded-[9px] bg-[#fef3c7] border-2 border-[#d97706] px-4 py-2 text-center text-[16px] font-black text-[#92400e] shrink-0">
                  <RpgIcon name="crown" className="w-4 h-4 mr-1" />全目標達成済み！好きな方針でさらに大繁盛させよう！
                </div>
              )}

              {/* 3 Policy Cards */}
              <div className="grid grid-cols-3 gap-2.5 flex-1 min-h-0">
                {MONTHLY_POLICIES.map((pol) => {
                  const selected = selectedPolicy === pol.id;
                  return (
                    <button
                      key={pol.id}
                      type="button"
                      onClick={() => setSelectedPolicy(pol.id)}
                      className={`rounded-[10px] p-3 border-2 flex flex-col justify-between text-left cursor-pointer transition-all ${
                        selected
                          ? 'bg-gradient-to-b from-[#fffbeb] to-[#fde68a] border-[#b45309] ring-2 ring-[#f59e0b]/70 shadow-md -translate-y-0.5'
                          : 'bg-[#fffaf0] border-[#c9a374] hover:brightness-[1.03]'
                      }`}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          <RpgIcon name={pol.icon} className="w-6 h-6" />
                          <span className="px-2 py-0.5 rounded bg-[#5c3018]/12 text-[#5c3018] text-[12px] font-black">
                            {pol.bonusTag}
                          </span>
                        </div>
                        <span className="text-[18px] font-black text-[#3b1c0a]">
                          {pol.name}
                        </span>
                        <p className="m-0 text-[14px] font-bold text-[#5a3316] leading-snug">
                          {pol.shortDesc}
                        </p>
                      </div>
                      <span className="text-[13.5px] font-black text-[#166534] pt-1.5 border-t border-dashed border-[#c9a374]">
                        {pol.immediateNote}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onComplete(selectedPolicy)}
                className="w-full py-2.5 rounded-[9px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#2c1509] text-[17.5px] font-black shadow-md cursor-pointer hover:brightness-105 active:translate-y-[1px] shrink-0"
              >
                › 「{MONTHLY_POLICIES.find((p) => p.id === selectedPolicy)?.name}」で会議を終えてお店に戻る！
              </button>
            </div>
          )}
        </div>

        {/* Right: Full-body Ruveru */}
        <div
          className={`w-[114px] shrink-0 flex flex-col items-center justify-end h-full transition-all duration-300 pointer-events-none ${
            !isTicoSpeaking
              ? 'opacity-100 scale-[1.03] brightness-105'
              : 'opacity-72 scale-[0.96] brightness-75'
          }`}
        >
          <img
            src={ASSET_PATHS.spriteRuveru}
            alt="ルヴェル"
            className="pixel-art h-[234px] w-auto max-w-none object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)] animate-mugi-idle"
            draggable={false}
          />
          <div className="w-20 h-3 rounded-full bg-black/55 blur-[3px] -mt-2" aria-hidden="true" />
        </div>
      </div>

      {/* BOTTOM: JRPG Dialogue Box with active speaker expression portrait */}
      <div className="relative z-30 shrink-0 px-3 pb-2.5 pt-1">
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (isFinalLine) onComplete(selectedPolicy);
              else advance();
            }
          }}
          className="rounded-[10px] bg-gradient-to-b from-[#2b1509]/96 to-[#180b04]/98 border-[3px] border-[#d6a449] shadow-[0_6px_22px_rgba(0,0,0,0.7)] px-4 py-2.5 flex items-center gap-3.5 cursor-pointer"
        >
          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <div
              className={`w-[68px] h-[68px] rounded-[8px] border-2 overflow-hidden flex items-end justify-center p-0.5 ${
                isTicoSpeaking
                  ? 'border-[#e879f9] bg-[#361646]'
                  : 'border-[#60a5fa] bg-[#142544]'
              }`}
            >
              <img
                src={
                  isTicoSpeaking
                    ? ASSET_PATHS.ticoExpressions[currentLine.ticoExpr]
                    : ASSET_PATHS.ruveruExpressions[currentLine.ruveruExpr]
                }
                alt={isTicoSpeaking ? 'ティコ' : 'ルヴェル'}
                className="pixel-art w-full h-full object-contain"
                draggable={false}
              />
            </div>
            <span
              className={`px-2 py-[1px] rounded text-[12px] font-black leading-none text-white ${
                isTicoSpeaking ? 'bg-[#6b21a8]' : 'bg-[#1e40af]'
              }`}
            >
              {isTicoSpeaking ? 'ティコ' : 'ルヴェル'}
            </span>
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
            <p className="m-0 text-[18px] font-extrabold text-[#fff8e8] leading-snug">
              {currentLine.text}
            </p>
          </div>

          <div className="shrink-0 self-end flex flex-col items-end gap-1">
            <span className="text-[12.5px] font-bold text-amber-200/85 whitespace-nowrap">
              {isFinalLine ? '方針を選んで完了' : '次へ進む ▼'}
            </span>
            {!isFinalLine && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  advance();
                }}
                className="px-3 py-1 rounded bg-[#d6a449] text-[#2c1509] text-[13.5px] font-black cursor-pointer hover:brightness-110"
              >
                {lineIdx < currentPhase.lines.length - 1 ? 'つづき' : '次の話題 →'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
