import React from 'react';
import { RpgIcon } from '../RpgIcon';
import { ANIMAL_META, AnimalIcon } from '../AnimalIcon';
import {
  ANIMAL_DEFS,
  AnimalId,
  GameState,
  RuveruTask,
} from '../../game/gameData';
import { MarketFairType } from '../../game/specCatalog';
import { PanelHeader } from './PanelHeader';

export interface SpecialViewProps {
  state: GameState;
  onCleanDirt: () => void;
  onSetRuveruTask: (task: RuveruTask) => void;
  onToggleAnimalActive: (animalId: AnimalId) => void;
  onClose: () => void;
}

export const SpecialView: React.FC<SpecialViewProps> = ({
  state,
  onCleanDirt,
  onSetRuveruTask,
  onToggleAnimalActive,
  onClose,
}) => {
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
              '特殊管理',
              <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/25 text-amber-100 text-[12px] font-bold whitespace-nowrap">
                執事ルヴェル・動物ON/OFF
              </span>
            )}
            <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-2 overflow-y-auto">
            {/* Shop Cleanliness & Cleaning Mechanics Card (Original Lemuore rules!) */}
            <div className="parchment-box rounded-[10px] p-2.5 flex flex-col gap-1.5 border-2 border-[#059669]/55 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[15.5px] font-black text-[#2c1509] inline-flex items-center gap-1">
                    <RpgIcon name="broom" className="w-4 h-4 shrink-0" />
                    お店の清潔さ＆お掃除
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11.5px] font-black tabular-nums ${
                      state.dirt >= 50
                        ? 'bg-[#fee2e2] text-[#991b1b]'
                        : state.dirt >= 25
                          ? 'bg-[#fef3c7] text-[#92400e]'
                          : 'bg-[#dcfce7] text-[#166534]'
                    }`}
                  >
                    汚れ {state.dirt} / 100（魅力-{Math.floor(state.dirt / 2)}）
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-black whitespace-nowrap ${
                      (state.monthlyCleanAwardEligible ?? true) && state.dirt < 25
                        ? 'bg-[#e0f2fe] border border-[#0284c7] text-[#075985]'
                        : 'bg-[#f3f4f6] border border-[#9ca3af] text-[#6b7280]'
                    }`}
                    title="1日〜29日のあいだ汚れ25未満をキープすると月末に清掃賞でティコのLvが+1！"
                  >
                    {(state.monthlyCleanAwardEligible ?? true) && state.dirt < 25
                      ? '清掃賞キープ中(月末Lv+1)'
                      : '清掃賞(今月対象外)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onCleanDirt}
                  className="parchment-pill-btn is-active px-4 py-1 text-[13px] font-black cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  <RpgIcon name="broom" className="w-3.5 h-3.5" />
                  今すぐ掃除 (HP-5)
                </button>
              </div>
              <div className="h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                <div
                  className={`h-full transition-all duration-300 ${
                    state.dirt >= 50 ? 'bg-rose-500' : state.dirt >= 25 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, state.dirt)}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-bold text-[#4a2410] leading-tight">
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>汚れの増え方</strong>：普通客5人で+1／旅人(冒険者)は3倍汚れます
                </div>
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>ルヴェル掃除</strong>：毎晩 汚れを20%減(最低-3)
                </div>
                <div className="rounded bg-[#f5e6ca]/75 border border-[#c9a374]/70 px-1.5 py-1">
                  <strong>ホウキ兎({state.animals.broom_rabbit ?? 0}頭)</strong>：毎朝 1頭で汚れ-2〜3
                </div>
              </div>
            </div>

            <div className="parchment-box rounded-[10px] p-2.5 flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[15.5px] font-black text-[#2c1509]"><RpgIcon name="hat" className="w-4 h-4 mr-1" />執事ルヴェルの毎晩のお仕事</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'お休み' },
                    { id: 'clean', label: '掃除(汚20%減)' },
                    { id: 'attract', label: '客寄(人+4)' },
                    { id: 'rest', label: '労い(名+1)' },
                    { id: 'develop', label: '研究(EXP+10)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetRuveruTask(opt.id)}
                    className={`parchment-pill-btn py-2 px-1.5 text-[13.5px] font-extrabold cursor-pointer ${
                      (state.ruveruTask ?? 'none') === opt.id ? 'is-active' : ''
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col gap-1.5">
              <div className="text-[14px] font-black text-[#2c1509] px-0.5 shrink-0">
                牧場の動物たち（毎朝の生産ON/OFF）
              </div>
              <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-2">
                {ANIMAL_DEFS.map((animal) => {
                  const count = state.animals[animal.id] ?? 0;
                  const isActive = state.animalActive?.[animal.id] ?? true;
                  const meta = ANIMAL_META[animal.id];
                  return (
                    <div
                      key={animal.id}
                      className={`parchment-box rounded-[9px] px-2.5 py-1.5 flex items-center gap-2.5 min-w-0 h-full border-2 ${
                        isActive ? meta.borderClass : 'border-[#8a7558]/50 opacity-75'
                      }`}
                    >
                      <div className={`w-[44px] h-[44px] rounded-[8px] border-2 ${meta.borderClass} ${meta.bgClass} flex items-center justify-center shrink-0`}>
                        <AnimalIcon id={animal.id} className="w-9 h-9" />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
                        <div className="text-[15px] font-black leading-tight truncate">
                          {animal.name} <span className="text-[#6e4526] text-[12.5px]">({count}頭)</span>
                        </div>
                        <span className={`self-start px-1.5 py-[1px] rounded border text-[10px] font-extrabold leading-tight ${meta.tagClass}`}>
                          {meta.tag}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleAnimalActive(animal.id)}
                        className={`parchment-pill-btn px-3.5 py-1.5 text-[13.5px] font-black cursor-pointer shrink-0 ${
                          isActive ? 'is-active' : 'opacity-65'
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
          </div>
  );
};
