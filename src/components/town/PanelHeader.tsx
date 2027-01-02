import React from 'react';
import { MarketFairType } from '../../game/specCatalog';

export interface PanelHeaderProps {
  title: string;
  leftExtra?: React.ReactNode;
  theme?: MarketFairType | 'default';
  gold: number;
  onClose: () => void;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  title,
  leftExtra,
  theme = 'default',
  gold,
  onClose,
}) => {
  const bgClass =
    theme === 'fruit'
      ? 'from-[#8a320d] via-[#6b2408] to-[#4a1805] border-[#fdba74]'
      : theme === 'herb'
        ? 'from-[#0f4c35] via-[#0c3d2a] to-[#082b1e] border-[#6ee7b7]'
        : theme === 'weapon'
          ? 'from-[#7f1d1d] via-[#5c1414] to-[#3b0c0c] border-[#fca5a5]'
          : theme === 'specialty'
            ? 'from-[#581c87] via-[#3b0764] to-[#24063f] border-[#e9d5ff]'
            : 'from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-[#d6a449]';
  return (
    <header
      className={`shrink-0 h-[48px] px-3 bg-gradient-to-b ${bgClass} border-b-[2.5px] flex items-center justify-between gap-2 text-[#fdf3df]`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="text-[18.5px] font-black tracking-wide whitespace-nowrap shrink-0">
          {title}
        </span>
        {leftExtra}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="h-[32px] px-2.5 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] flex items-center gap-1.5 leading-none tabular-nums shadow-inner">
          <img
            src="./assets/game/icons_px/coin_gold.png"
            alt=""
            className="w-5 h-5 object-contain shrink-0"
            draggable={false}
          />
          <span className="text-[15px] font-black text-[#fff1b8]">
            {gold.toLocaleString()}
          </span>
          <span className="text-[11px] font-extrabold text-[#e2aa3b]">G</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-[32px] px-3 rounded-[7px] border-2 border-[#e2aa3b] bg-[#7c2d12] text-[#fff8e8] text-[13px] font-black cursor-pointer hover:brightness-115 whitespace-nowrap"
        >
          閉じる
        </button>
      </div>
    </header>
  );
};
