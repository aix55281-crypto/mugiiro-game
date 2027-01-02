import React from 'react';
import { RpgIcon } from '../RpgIcon';
import { GameState } from '../../game/gameData';
import { formatDateJa, formatTimeJa } from '../../game/gameEngine';
import { ShopAtmosphere } from './shopDialogues';

export interface ShopHudBarProps {
  state: GameState;
  atmosphere: ShopAtmosphere;
  usedInventory: number;
}

export const ShopHudBar: React.FC<ShopHudBarProps> = ({
  state,
  atmosphere,
  usedInventory,
}) => {
  /* 1. TOP HUD BAR (Crafted JRPG Walnut & Brass Header + High-Contrast Gold Plaque) */
  return (
      <header className="h-[46px] shrink-0 px-2 bg-gradient-to-b from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-b-[2.5px] border-[#1c0a03] shadow-[inset_0_1px_0_rgba(255,214,148,0.28),0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-between gap-1.5 text-[#fdf3df] tabular-nums">
        {/* Left Group: Calendar & Clock Inset Plaque (auto-fits date + time with zero overflow!) */}
        <div className="flex items-center shrink-0" data-testid="town-date">
          <div className="h-[32px] w-auto shrink-0 px-2 rounded-[6px] bg-[#1a0b04]/92 border border-[#9a6736]/70 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)] flex items-center gap-1.5 leading-none">
            <span className="text-[12.5px] font-bold text-[#f3e1c0] whitespace-nowrap tabular-nums">
              {formatDateJa(state.year, state.month, state.day)}
            </span>
            <span className="w-[1px] h-3.5 bg-amber-200/25 shrink-0" aria-hidden="true" />
            <span
              className="flex items-center gap-1 font-mono text-[13px] font-extrabold text-[#ffd86b] tracking-normal tabular-nums whitespace-nowrap shrink-0"
              title={`時間帯: ${atmosphere.label}`}
            >
              <RpgIcon name={atmosphere.iconName} className="w-3.5 h-3.5 shrink-0" />
              <span>{formatTimeJa(state.timeMinutes)}</span>
            </span>
          </div>
        </div>

        {/* Center Group: Compact JRPG Vitals Strip */}
        <div className="h-[32px] flex-1 px-1.5 rounded-[6px] bg-[#1c0c04]/80 border border-[#8f5b2e]/50 shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)] flex items-center justify-between gap-1 leading-none min-w-0">
          {/* Level + EXP Gauge */}
          <div
            className="flex items-center gap-1 shrink-0"
            title={`次のレベルまであと ${Math.max(0, 100 - state.exp)} EXP`}
          >
            <span className="min-w-[28px] text-[12.5px] font-black text-[#ffd86b] tabular-nums">Lv{state.level}</span>
            <div className="w-5 h-[6px] rounded-full bg-black/65 overflow-hidden border border-amber-200/30">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, state.exp))}%` }}
              />
            </div>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* HP + Mini Health Bar */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-bold text-amber-200/70">HP</span>
            <div className="w-5 h-[6px] rounded-full bg-black/65 overflow-hidden border border-emerald-200/25">
              <div
                className={`h-full transition-all duration-300 ${
                  state.hp <= 15
                    ? 'bg-gradient-to-r from-red-600 to-rose-400'
                    : 'bg-gradient-to-r from-emerald-500 to-lime-300'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, (state.hp / Math.max(1, state.maxHp)) * 100))}%` }}
              />
            </div>
            <span className={`min-w-[40px] text-right text-[12px] font-extrabold tabular-nums ${state.hp <= 15 ? 'text-rose-300' : 'text-emerald-200'}`}>
              {state.hp}/{state.maxHp}
            </span>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Fame & Tech */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-amber-200/70">名声</span>
              <span className="min-w-[18px] text-right text-[12.5px] font-extrabold text-[#fff6e0] tabular-nums">{state.fame}</span>
            </span>
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-sky-200/75">技術</span>
              <span className="min-w-[18px] text-right text-[12.5px] font-extrabold text-[#d8f1ff] tabular-nums">{state.tech}</span>
            </span>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Inventory Capacity */}
          <span
            className="flex items-baseline gap-0.5 shrink-0"
            data-testid="shop-inventory-cap"
          >
            <span className="text-[11px] font-bold text-amber-200/70">在庫</span>
            <span
              className={`min-w-[38px] text-right text-[12px] font-extrabold tabular-nums ${
                usedInventory >= state.maxInventory ? 'text-rose-300' : 'text-[#fff6e0]'
              }`}
            >
              {usedInventory}/{state.maxInventory}
            </span>
          </span>
        </div>

        {/* Right Group: Signature High-Contrast JRPG Gold Counter Plaque */}
        <div
          className="shrink-0 h-[34px] min-w-[108px] pl-1.5 pr-2 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] shadow-[inset_0_1px_4px_rgba(0,0,0,0.85),0_0_8px_rgba(226,170,59,0.28)] flex items-center justify-between gap-1 leading-none"
          data-testid="shop-gold"
        >
          <img
            src="./assets/game/icons_px/coin_gold.png"
            alt=""
            className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none"
            draggable={false}
          />
          <div className="flex items-baseline gap-1 ml-auto">
            <span className="text-[18px] font-black tracking-wide text-[#fff1b8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
              {state.gold.toLocaleString()}
            </span>
            <span className="text-[12px] font-extrabold text-[#e2aa3b]">
              G
            </span>
          </div>
        </div>
      </header>
  );
};
