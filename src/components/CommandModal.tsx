import React from 'react';
import { GameState } from '../game/gameData';
import { formatDateJa } from '../game/gameEngine';

export type ActiveModalKind = 'action' | 'info' | 'skill' | 'settings' | null;

interface CommandModalProps {
  kind: ActiveModalKind;
  state: GameState;
  onClose: () => void;
  onRestock: (itemId: string, qty: number) => void;
  onRest: () => void;
  onUpgradeSkill: () => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onResetGame: () => void;
}

export const CommandModal: React.FC<CommandModalProps> = ({
  kind,
  state,
  onClose,
  onRestock,
  onRest,
  onUpgradeSkill,
  onToggleSpeed,
  onToggleSound,
  onResetGame,
}) => {
  if (!kind) return null;

  const selectedItem = state.items.find((it) => it.id === state.selectedItemId) ?? state.items[0];
  const skillCost = 500 * state.alchemySkillLevel;

  const titleMap: Record<Exclude<ActiveModalKind, null>, string> = {
    action: '行動メニュー',
    info: 'お店の情報',
    skill: '特技・加工スキル',
    settings: '環境設定',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[kind]}
      onClick={onClose}
    >
      <div
        className="parchment-panel w-full max-w-[440px] p-3.5 flex flex-col gap-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold text-[#2c1509] m-0">{titleMap[kind]}</h2>
          <button
            type="button"
            onClick={onClose}
            className="parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer"
          >
            閉じる
          </button>
        </div>

        {kind === 'action' && (
          <div className="flex flex-col gap-2">
            <div className="parchment-box rounded-[6px] p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={selectedItem.icon}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pixel-art w-8 h-8 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[16px] font-bold truncate">
                    {selectedItem.isProcessed ? `${selectedItem.name}（加工品）` : `${selectedItem.name}を仕入れる`}
                  </div>
                  <div className="text-[13px] text-[#6e4526] tabular-nums">
                    {selectedItem.isProcessed
                      ? `売値 ${selectedItem.price}G（在庫 ${selectedItem.stock}個）`
                      : `仕入 ${selectedItem.buyCost}G → 売値 ${selectedItem.price}G（在庫 ${selectedItem.stock}個）`}
                  </div>
                </div>
              </div>
              {selectedItem.isProcessed ? (
                <span className="text-[12px] font-bold text-[#6e4526] whitespace-nowrap">
                  右下「加工」で作成
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onRestock(selectedItem.id, 10)}
                  className="parchment-pill-btn px-3 py-1.5 text-[14px] font-bold whitespace-nowrap cursor-pointer"
                >
                  +10個 ({selectedItem.buyCost * 10}G)
                </button>
              )}
            </div>

            <div className="parchment-box rounded-[6px] p-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-[16px] font-bold">お店で休憩する</div>
                <div className="text-[13px] text-[#6e4526] tabular-nums">
                  現在体力 {state.stamina} / {state.maxStamina}（全回復・1週経過）
                </div>
              </div>
              <button
                type="button"
                onClick={onRest}
                className="parchment-pill-btn px-3 py-1.5 text-[14px] font-bold whitespace-nowrap cursor-pointer"
              >
                休憩する
              </button>
            </div>
          </div>
        )}

        {kind === 'info' && (
          <div className="parchment-box rounded-[6px] p-3 flex flex-col gap-1.5 text-[15px] font-bold">
            <div className="flex justify-between">
              <span>現在の日付</span>
              <span className="tabular-nums">{formatDateJa(state.year, state.month, state.week)}</span>
            </div>
            <div className="flex justify-between">
              <span>所持金</span>
              <span className="tabular-nums">{state.gold} G</span>
            </div>
            <div className="flex justify-between">
              <span>ムギの体力</span>
              <span className="tabular-nums">
                {state.stamina} / {state.maxStamina}
              </span>
            </div>
            <div className="flex justify-between">
              <span>累計販売数</span>
              <span className="tabular-nums">{formatCompactCount(state.totalSoldCount)} 個</span>
            </div>
            <div className="flex justify-between">
              <span>累計売上</span>
              <span className="tabular-nums">{state.totalEarnedGold} G</span>
            </div>
            <div className="flex justify-between">
              <span>加工成功回数</span>
              <span className="tabular-nums">{state.totalSynthesized} 回</span>
            </div>
          </div>
        )}

        {kind === 'skill' && (
          <div className="parchment-box rounded-[6px] p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[16px] font-bold">
              <span>加工の心得</span>
              <span className="tabular-nums">Lv {state.alchemySkillLevel} / 5</span>
            </div>
            <p className="m-0 text-[14px] text-[#6e4526] leading-relaxed">
              レベルが1上がるごとに、すべての加工の成功率が +3% アップします（現在ボーナス +{Math.max(0, state.alchemySkillLevel - 1) * 3}%）。
            </p>
            <button
              type="button"
              onClick={onUpgradeSkill}
              disabled={state.alchemySkillLevel >= 5}
              className="parchment-pill-btn py-2 px-3 text-[15px] font-bold cursor-pointer disabled:opacity-50"
            >
              {state.alchemySkillLevel >= 5
                ? '最大レベル到達済み'
                : `特技を磨く（${skillCost} G）`}
            </button>
          </div>
        )}

        {kind === 'settings' && (
          <div className="flex flex-col gap-2">
            <div className="parchment-box rounded-[6px] p-2.5 flex items-center justify-between">
              <span className="text-[15px] font-bold">営業進行スピード</span>
              <button
                type="button"
                onClick={onToggleSpeed}
                className="parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer"
              >
                {state.speed === 1
                  ? '通常 (×1)'
                  : state.speed === 2
                    ? '高速 (×2)'
                    : state.speed === 3
                      ? '超速 (×3)'
                      : '最速 (×4)'}
              </button>
            </div>
            <div className="parchment-box rounded-[6px] p-2.5 flex items-center justify-between">
              <span className="text-[15px] font-bold">効果音 (SE)</span>
              <button
                type="button"
                onClick={onToggleSound}
                className="parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer"
              >
                {state.soundEnabled ? 'オン' : 'オフ'}
              </button>
            </div>
            <div className="parchment-box rounded-[6px] p-2.5 flex items-center justify-between">
              <span className="text-[15px] font-bold">初期状態に戻す</span>
              <button
                type="button"
                onClick={onResetGame}
                className="parchment-pill-btn px-3 py-1 text-[14px] font-bold text-[#8c1d18] cursor-pointer"
              >
                リセット
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
