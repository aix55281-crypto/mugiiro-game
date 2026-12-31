import React, { useEffect, useState } from 'react';
import { ASSET_PATHS } from '../game/gameData';
import { DialogueLine, InteractiveEvent } from '../game/eventChoices';
import { RpgIcon } from './RpgIcon';

interface EventChoiceModalProps {
  event: InteractiveEvent;
  onChoose: (answer: 'yes' | 'no', selectedQty?: number) => void;
  onFinish: () => void;
}

export const EventChoiceModal: React.FC<EventChoiceModalProps> = ({
  event,
  onChoose,
  onFinish,
}) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [reaction, setReaction] = useState<DialogueLine | null>(null);
  const [selectedQty, setSelectedQty] = useState<number>(event.quantityPicker?.defaultQty ?? 10);

  useEffect(() => {
    setLineIndex(0);
    setReaction(null);
    setSelectedQty(event.quantityPicker?.defaultQty ?? 10);
  }, [event.id, event.quantityPicker?.defaultQty]);

  const isAtChoice = reaction === null && lineIndex >= event.lines.length - 1;
  const currentLine: DialogueLine = reaction ?? event.lines[Math.min(lineIndex, event.lines.length - 1)];

  // Track the most recent expression for each character so portraits feel alive
  let ticoExpr: keyof typeof ASSET_PATHS.ticoExpressions = 'normal';
  let ruveruExpr: keyof typeof ASSET_PATHS.ruveruExpressions = 'normal';
  const visibleHistory = reaction ? [...event.lines, reaction] : event.lines.slice(0, lineIndex + 1);
  for (const l of visibleHistory) {
    if (l.speaker === 'tico') ticoExpr = l.expression;
    else ruveruExpr = l.expression;
  }

  const handleAdvance = () => {
    if (reaction) {
      onFinish();
      return;
    }
    if (lineIndex < event.lines.length - 1) {
      setLineIndex((i) => i + 1);
    }
  };

  const handlePick = (answer: 'yes' | 'no') => {
    if (answer === 'yes' && event.yesDisabled) return;
    onChoose(answer, event.quantityPicker ? selectedQty : undefined);
    setReaction(answer === 'yes' ? event.yesReaction : event.noReaction);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (reaction) {
          e.preventDefault();
          onFinish();
        } else if (lineIndex < event.lines.length - 1) {
          e.preventDefault();
          setLineIndex((i) => i + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lineIndex, event.lines.length, reaction, onFinish]);

  const isTicoSpeaking = currentLine.speaker === 'tico';

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isAtChoice) return;
    if ((e.target as HTMLElement | null)?.closest('button, a, input, select, textarea, label')) return;
    handleAdvance();
  };

  const picker = event.quantityPicker;

  return (
    <div
      className={`absolute inset-0 z-50 bg-black/55 flex flex-col justify-between p-4 select-none ${
        isAtChoice ? '' : 'cursor-pointer'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={event.badge}
      onClick={handleOverlayClick}
    >
      {/* Top Event Badge */}
      <div className="flex justify-center">
        <div className="px-4 py-1.5 rounded-full bg-gradient-to-b from-[#2b3768] to-[#171f40] border-2 border-[#e2be68] text-[#fde68a] text-[14px] font-extrabold tracking-wide shadow-lg flex items-center gap-1.5">
          <RpgIcon name="sparkle" className="w-3.5 h-3.5" />
          <span>{event.badge}</span>
        </div>
      </div>

      {/* Center Yes / No Choice Box (appears after conversation reaches the prompt line) */}
      <div className="flex-1 flex items-center justify-center">
        {isAtChoice && (
          <div className="w-full max-w-[490px] rounded-[12px] bg-gradient-to-b from-[#1f2952]/95 to-[#121836]/95 border-[3px] border-[#e2be68] shadow-[0_14px_38px_rgba(0,0,0,0.75),inset_0_0_0_1px_rgba(255,235,170,0.22)] px-5 py-4 flex flex-col items-center gap-3 text-center">
            <div className="text-[16.5px] font-extrabold text-[#fff8e6] leading-snug">
              {event.choicePrompt}
            </div>
            {picker && (
              <div className="w-full rounded-[8px] bg-[#0f172a]/85 border border-[#e2be68]/60 px-3 py-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#fde68a]">
                  <span>{picker.label}</span>
                  <span className="text-[#fef3c7] tabular-nums">
                    契約後は変更不可
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {picker.presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSelectedQty(preset)}
                      className={`px-2 py-1 rounded-[5px] border text-[12px] font-extrabold cursor-pointer tabular-nums ${
                        selectedQty === preset
                          ? 'bg-[#d97706] border-[#fde68a] text-white'
                          : 'bg-[#1e293b] border-slate-500 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {preset}{picker.unit}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedQty((q) => Math.max(picker.min, q - 5))}
                    className="px-2 py-1 rounded bg-[#334155] border border-slate-400/70 text-white text-[12px] font-black cursor-pointer hover:brightness-110"
                  >
                    −5
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedQty((q) => Math.max(picker.min, q - 1))}
                    className="px-2.5 py-1 rounded bg-[#334155] border border-slate-400/70 text-white text-[12px] font-black cursor-pointer hover:brightness-110"
                  >
                    −1
                  </button>
                  <span className="min-w-[84px] text-[16px] font-black text-[#fde047] tabular-nums">
                    {selectedQty} {picker.unit}/日
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedQty((q) => Math.min(picker.max, q + 1))}
                    className="px-2.5 py-1 rounded bg-[#334155] border border-slate-400/70 text-white text-[12px] font-black cursor-pointer hover:brightness-110"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedQty((q) => Math.min(picker.max, q + 5))}
                    className="px-2 py-1 rounded bg-[#334155] border border-slate-400/70 text-white text-[12px] font-black cursor-pointer hover:brightness-110"
                  >
                    +5
                  </button>
                </div>
                <div className="text-[11.5px] font-bold text-[#dbeafe] tabular-nums">
                  {picker.summaryText(selectedQty)}
                </div>
              </div>
            )}
            <div className="w-full grid grid-cols-2 gap-3.5">
              <button
                type="button"
                disabled={event.yesDisabled}
                onClick={() => handlePick('yes')}
                className="py-2.5 px-4 rounded-[8px] border-2 border-[#f6d97e] bg-gradient-to-b from-[#d97706] to-[#9a3412] text-[#fffbeb] text-[17.5px] font-black shadow-md cursor-pointer hover:brightness-110 active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed flex flex-col items-center justify-center gap-0.5"
              >
                <span>はい{picker ? `（毎朝${selectedQty}${picker.unit}）` : ''}</span>
                {event.yesNote && (
                  <span className="text-[11.5px] font-bold text-[#fef3c7] leading-tight">
                    {event.yesDisabled && event.yesDisabledReason ? event.yesDisabledReason : event.yesNote}
                  </span>
                )}
                {!event.yesNote && event.yesDisabled && event.yesDisabledReason && (
                  <span className="text-[11.5px] font-bold text-[#fecaca] leading-tight">
                    {event.yesDisabledReason}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handlePick('no')}
                className="py-2.5 px-4 rounded-[8px] border-2 border-[#cbd5e1]/75 bg-gradient-to-b from-[#334155] to-[#1e293b] text-[#f8fafc] text-[17.5px] font-black shadow-md cursor-pointer hover:brightness-110 active:translate-y-[1px] flex flex-col items-center justify-center gap-0.5"
              >
                <span>いいえ</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Portraits & JRPG Dialogue Box */}
      <div className="w-full max-w-[780px] mx-auto flex flex-col">
        {/* Character Portraits */}
        <div className="flex items-end justify-between px-6 -mb-1 pointer-events-none">
          <div
            className={`flex items-end gap-2 transition-all duration-200 ${
              isTicoSpeaking ? 'opacity-100 scale-105 -translate-y-1' : 'opacity-65 scale-95'
            }`}
          >
            <img
              src={ASSET_PATHS.ticoExpressions[ticoExpr]}
              alt="ティコ"
              className="pixel-art w-[86px] h-[86px] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
              draggable={false}
            />
          </div>
          <div
            className={`flex items-end gap-2 transition-all duration-200 ${
              !isTicoSpeaking ? 'opacity-100 scale-105 -translate-y-1' : 'opacity-65 scale-95'
            }`}
          >
            <img
              src={ASSET_PATHS.ruveruExpressions[ruveruExpr]}
              alt="ルヴェル"
              className="pixel-art w-[86px] h-[86px] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
              draggable={false}
            />
          </div>
        </div>

        {/* Nameplate */}
        <div className={`flex ${isTicoSpeaking ? 'justify-start pl-4' : 'justify-end pr-4'}`}>
          <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-t-[8px] bg-[#1a2244] border-2 border-b-0 border-[#e2be68] text-[#fde68a] text-[15px] font-extrabold shadow-md">
            <span>{isTicoSpeaking ? 'ティコ' : 'ルヴェル'}</span>
          </div>
        </div>

        {/* Message Box */}
        <div
          role={isAtChoice ? undefined : 'button'}
          tabIndex={isAtChoice ? undefined : 0}
          className={`rounded-[10px] bg-gradient-to-b from-[#1a2244] to-[#121731] border-[2.5px] border-[#e2be68] shadow-[0_8px_24px_rgba(0,0,0,0.65),inset_0_0_0_1px_rgba(255,235,170,0.2)] px-6 py-4 min-h-[104px] text-[#f8fafc] flex flex-col justify-between relative ${
            isAtChoice ? '' : 'cursor-pointer hover:brightness-105'
          }`}
        >
          <p className="m-0 text-[17.5px] font-bold leading-relaxed pr-8">{currentLine.text}</p>
          <div className="flex items-center justify-between text-[12.5px] font-bold text-[#cbd5e1]/80 mt-2">
            <span>
              {reaction
                ? '画面タップで営業に戻る'
                : isAtChoice
                  ? '画面中央の選択肢から選んでください'
                  : `会話 ${lineIndex + 1} / ${event.lines.length}（画面タップで次へ）`}
            </span>
            {!isAtChoice && (
              <span className="text-[15px] text-[#fde68a] animate-bounce" aria-hidden="true">
                ▼
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
