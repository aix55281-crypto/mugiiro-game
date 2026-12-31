import React, { useEffect, useState } from 'react';
import { ASSET_PATHS, LevelUpReport } from '../game/gameData';

interface LevelUpModalProps {
  report: LevelUpReport;
  onClose: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ report, onClose }) => {
  const lines = [
    { label: `ティコは レベル ${report.toLevel} に あがった！`, highlight: true },
    { label: `さいだいHP が ${report.maxHpGain} あがった！`, sub: `（→ ${report.newMaxHp}）` },
    { label: `名声 が ${report.fameGain} あがった！`, sub: `（→ ${report.newFame}）` },
    { label: `技術力 が ${report.techGain} あがった！`, sub: `（→ ${report.newTech}）` },
  ];

  // Staggered Dragon Quest-style line reveal
  const [visibleCount, setVisibleCount] = useState(1);

  useEffect(() => {
    setVisibleCount(1);
    const timers: number[] = [];
    for (let i = 2; i <= lines.length; i++) {
      timers.push(window.setTimeout(() => setVisibleCount(i), (i - 1) * 520));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [report.toLevel, report.maxHpGain, report.fameGain, report.techGain]);

  const allShown = visibleCount >= lines.length;

  const handleClick = () => {
    if (!allShown) {
      setVisibleCount(lines.length);
      return;
    }
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!allShown) {
          setVisibleCount(lines.length);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [allShown, lines.length, onClose]);

  return (
    <div
      className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-6 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="レベルアップ"
      onClick={handleClick}
    >
      <div className="w-full max-w-[520px] rounded-[10px] bg-[#080c18]/96 border-[3px] border-white shadow-[0_0_0_3px_#000,0_18px_48px_rgba(0,0,0,0.85)] px-6 py-5 text-white flex flex-col gap-4 cursor-pointer">
        {/* Header with Tico portrait & LEVEL UP banner */}
        <div className="flex items-center gap-4 border-b-2 border-white/25 pb-3.5">
          <div className="w-[74px] h-[74px] rounded-[8px] border-2 border-white/80 bg-[#152040] flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={ASSET_PATHS.ticoExpressions.happy}
              alt="ティコ"
              className="pixel-art w-[68px] h-[68px] object-contain"
              draggable={false}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-black tracking-[0.18em] text-[#fde047]">
              ★ LEVEL UP! ★
            </span>
            <div className="text-[22px] font-black tracking-wide text-white tabular-nums">
              Lv {report.fromLevel} → Lv {report.toLevel}
            </div>
          </div>
        </div>

        {/* Dragon Quest-style stat gain messages */}
        <div className="flex flex-col gap-2.5 min-h-[144px] font-bold text-[18px] leading-snug tracking-wide">
          {lines.slice(0, visibleCount).map((line, idx) => (
            <div
              key={idx}
              className={`flex items-baseline justify-between gap-2 ${
                line.highlight ? 'text-[#fde047] text-[19.5px] mb-1' : 'text-white'
              }`}
            >
              <span>› {line.label}</span>
              {line.sub && (
                <span className="text-[15px] text-amber-200/90 tabular-nums shrink-0">
                  {line.sub}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Footer prompt */}
        <div className="flex items-center justify-between pt-2 border-t border-white/20 text-[13px] font-bold text-slate-300">
          <span>{allShown ? 'クリック または Enter でとじる' : 'クリックですべて表示'}</span>
          <span className="text-[16px] text-[#fde047] animate-bounce" aria-hidden="true">
            ▼
          </span>
        </div>
      </div>
    </div>
  );
};
