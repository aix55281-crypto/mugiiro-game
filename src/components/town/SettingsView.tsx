import React, { useEffect, useState } from 'react';
import { RpgIcon } from '../RpgIcon';
import {
  formatCompactCount,
  GameState,
  ProcessBatchSize,
} from '../../game/gameData';
import {
  AUTO_RESTOCK_UNLOCK_SOLD,
  computeStoreAttributes,
  ENCYCLOPEDIA_BUY_UNLOCK_SOLD,
  getDirectWholesaleUnitPrice,
  getEffectiveItemDef,
  getFreeInventory,
  getSaveSlotSummaries,
  getUsedInventory,
  MAX_AUTO_PROCESS_SLOTS,
  SAVE_SLOT_IDS,
  SaveSlotId,
} from '../../game/gameEngine';
import {
  AREA_BOSS_MAP,
  getItemRank,
  RANK_LABELS,
} from '../../game/adventureCatalog';
import {
  evaluateGoalProgress,
  getGoalMarketFair,
  getMarketFairShortLabel,
  SHOP_GOALS,
} from '../../game/monthlyGoals';
import {
  playSaleSfxPreview,
  playSfx,
  SALE_SFX_PATTERNS,
  SaleSfxPatternId,
} from '../../game/sfx';
import { MarketFairType, SPEC_ITEMS } from '../../game/specCatalog';
import { PanelHeader } from './PanelHeader';

export interface SettingsViewProps {
  state: GameState;
  initialSettingsTab?: 'settings' | 'info' | 'encyclopedia';
  onBuyFromEncyclopedia: (itemId: number, qty: number | 'max') => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onSelectSaleSfxPattern: (patternId: SaleSfxPatternId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onToggleManualNegotiation: () => void;
  onStartTestPlay: () => void;
  onSaveSlot: (slot: SaveSlotId) => void;
  onLoadSlot: (slot: SaveSlotId) => void;
  onDeleteSlot: (slot: SaveSlotId) => void;
  onResetGame: () => void;
  onClose: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  initialSettingsTab = 'settings',
  onBuyFromEncyclopedia,
  onToggleSpeed,
  onToggleSound,
  onSelectSaleSfxPattern,
  onToggleBgm,
  onChangeBgmVolume,
  onChangeBatchSize,
  onToggleManualNegotiation,
  onStartTestPlay,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onResetGame,
  onClose,
}) => {
  const onChangeView = (_v: 'town') => onClose();
  const [settingsTab, setSettingsTab] = useState<'settings' | 'info' | 'encyclopedia'>(initialSettingsTab);
  const [encCategory, setEncCategory] = useState<string>('全て');
  const [encPage, setEncPage] = useState<number>(0);
  const [slotRefreshTick, setSlotRefreshTick] = useState(0);
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotId | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [confirmTestPlay, setConfirmTestPlay] = useState(false);
  const [resetConfirmStep, setResetConfirmStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setSettingsTab(initialSettingsTab);
    setResetConfirmStep(0);
    setConfirmOverwriteSlot(null);
    setConfirmDeleteSlot(null);
    setConfirmTestPlay(false);
    setSlotRefreshTick((n) => n + 1);
  }, [initialSettingsTab]);

  const saveSlots = settingsTab === 'settings' ? getSaveSlotSummaries() : [null, null, null];
  void slotRefreshTick;

  const usedInventory = getUsedInventory(state);
  const storeAttrs = computeStoreAttributes(state);
  const defeatedBossIds = state.defeatedBossAreaIds ?? [];
  const autoProcessSlots = state.autoProcessSlots ?? 1;
  const discoveredItems = state.discoveredItemIds ?? [];
  const repurchasableEncCount = SPEC_ITEMS.filter(
    (it) => (state.soldCounts[it.id] ?? 0) >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD
  ).length;
  const filteredEncItems =
    encCategory === '全て'
      ? SPEC_ITEMS
      : encCategory === '再仕入可'
        ? SPEC_ITEMS.filter((it) => (state.soldCounts[it.id] ?? 0) >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD)
        : SPEC_ITEMS.filter((it) => it.category === encCategory);
  const ENC_PER_PAGE = 12;
  const encTotalPages = Math.max(1, Math.ceil(filteredEncItems.length / ENC_PER_PAGE));
  const safeEncPage = Math.min(encPage, encTotalPages - 1);
  const encPageItems = filteredEncItems.slice(safeEncPage * ENC_PER_PAGE, (safeEncPage + 1) * ENC_PER_PAGE);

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
              settingsTab === 'settings'
                ? '設定'
                : settingsTab === 'info'
                  ? 'お店の情報'
                  : '図鑑',
              <div className="flex items-center gap-1 ml-1">
                {(
                  [
                    { id: 'settings', label: '設定' },
                    { id: 'info', label: '情報' },
                    { id: 'encyclopedia', label: `図鑑(${discoveredItems.length}/${SPEC_ITEMS.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playSfx('tab', state.soundEnabled);
                      setSettingsTab(tab.id);
                    }}
                    className={`px-2.5 py-1 rounded-[6px] border text-[12.5px] font-black leading-none cursor-pointer transition-all whitespace-nowrap ${
                      settingsTab === tab.id
                        ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509]'
                        : 'bg-[#2a1306] border-[#9a6736]/70 text-amber-100/90 hover:brightness-115'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-2 overflow-y-auto">

            {settingsTab === 'settings' ? (
              <div className="flex flex-col gap-2">
                {(() => {
                  const soundOn = state.soundEnabled ?? true;
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[15.5px] font-bold">営業スピード / 効果音</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onToggleSpeed}
                          title="タップで進行速度を切替（×1 / ×2 / ×3 / ×4）"
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer tabular-nums whitespace-nowrap ${
                            state.speed > 1 ? 'is-active' : ''
                          }`}
                        >
                          {state.speed === 1
                            ? '通常 ×1'
                            : state.speed === 2
                              ? '高速 ×2'
                              : state.speed === 3
                                ? '超速 ×3'
                                : '最速 ×4'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSound();
                          }}
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                            soundOn ? 'is-active' : 'opacity-75'
                          }`}
                        >
                          {soundOn ? '効果音: ON' : '効果音: OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSaleSfxPreview(state.saleSfxPattern ?? 1);
                          }}
                          className="parchment-pill-btn px-2.5 py-1 text-[13px] font-bold cursor-pointer inline-flex items-center gap-0.5"
                          title="選択中の売却効果音をテスト再生"
                        >
                          <RpgIcon name="bell" className="w-3.5 h-3.5" />
                          <span>試聴</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const currentPatId = state.saleSfxPattern ?? 1;
                  const activePat =
                    SALE_SFX_PATTERNS.find((p) => p.id === currentPatId) ?? SALE_SFX_PATTERNS[0];
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[14.5px] font-black text-[#2c1509] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                          <RpgIcon name="bell" className="w-4 h-4" />
                          <span>商品売却の効果音（タップで試聴＆切替）</span>
                        </span>
                        <span className="text-[11.5px] font-bold text-[#7c3d0c] truncate">
                          選択中: {activePat.id}. {activePat.shortName} — {activePat.desc}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {SALE_SFX_PATTERNS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSaleSfxPattern(p.id);
                            }}
                            title={p.desc}
                            className={`parchment-pill-btn px-1.5 py-1.5 text-[11.5px] font-extrabold leading-tight cursor-pointer text-center truncate tabular-nums ${
                              currentPatId === p.id ? 'is-active' : ''
                            }`}
                          >
                            {p.id}. {p.shortName}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const bgmOn = state.bgmEnabled ?? true;
                  const bgmPct = Math.round(
                    Math.min(1, Math.max(0, Number.isFinite(state.bgmVolume) ? state.bgmVolume : 0.5)) * 100
                  );
                  return (
                    <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[15.5px] font-bold">音楽 (BGM)</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBgm();
                          }}
                          className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                            bgmOn ? 'is-active' : 'opacity-75'
                          }`}
                        >
                          {bgmOn ? 'BGM: ON' : 'BGM: OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeBgmVolume(Math.max(0, (bgmPct - 10) / 100));
                          }}
                          aria-label="音楽ボリュームを下げる"
                          className="parchment-pill-btn w-7 h-7 text-[14px] font-black cursor-pointer flex items-center justify-center leading-none"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={bgmPct}
                          onPointerDown={(e) => e.stopPropagation()}
                          onInput={(e) => onChangeBgmVolume(Number((e.target as HTMLInputElement).value) / 100)}
                          onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
                          aria-label="音楽ボリューム"
                          className={`w-28 accent-[#8b5a2b] cursor-pointer ${!bgmOn || bgmPct === 0 ? 'opacity-50' : ''}`}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeBgmVolume(Math.min(1, (bgmPct + 10) / 100));
                          }}
                          aria-label="音楽ボリュームを上げる"
                          className="parchment-pill-btn w-7 h-7 text-[14px] font-black cursor-pointer flex items-center justify-center leading-none"
                        >
                          ＋
                        </button>
                        <span
                          className={`text-[13.5px] font-extrabold tabular-nums w-11 text-right ${
                            !bgmOn || bgmPct === 0 ? 'text-[#8c5a3c]' : 'text-[#2c1509]'
                          }`}
                        >
                          {bgmPct === 0 ? '無音' : `${bgmPct}%`}
                        </span>
                      </div>
                    </div>
                  );
                })()}
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-bold">一度に加工する数</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { value: 1, label: '1個' },
                        { value: 5, label: '5個' },
                        { value: 10, label: '10個' },
                        { value: 'max', label: '全部' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => onChangeBatchSize(opt.value)}
                        className={`parchment-pill-btn px-2.5 py-1 text-[14px] font-bold cursor-pointer ${
                          state.processBatchSize === opt.value ? 'is-active' : ''
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="parchment-box rounded-[6px] px-3 py-2 flex items-center justify-between">
                  <span className="text-[15.5px] font-bold">店頭交渉モード</span>
                  <button
                    type="button"
                    onClick={onToggleManualNegotiation}
                    className={`parchment-pill-btn px-3 py-1 text-[14px] font-bold cursor-pointer ${
                      state.manualNegotiation ? 'is-active' : ''
                    }`}
                  >
                    {state.manualNegotiation ? '手動交渉' : '自動販売'}
                  </button>
                </div>
                <div className="parchment-box rounded-[8px] px-4 py-2.5 flex flex-col gap-2 bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[16px] font-black text-[#3b1c0a]">
                        <RpgIcon name="alchemy" className="w-4 h-4 mr-1" />テストプレイ（物語中盤から開始）
                      </div>
                      <div className="text-[13px] font-bold text-[#6e4526]">
                        所持金・武器・経験値アイテム・加工品・ボス挑戦直前状態をすぐ体験できます
                      </div>
                    </div>
                    {!confirmTestPlay && (
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('cursor', state.soundEnabled);
                          setConfirmTestPlay(true);
                        }}
                        className="px-4 py-2 rounded-[8px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#f59e0b] to-[#d97706] text-white text-[14.5px] font-black cursor-pointer shrink-0 shadow hover:brightness-110"
                      >
                        開始する
                      </button>
                    )}
                  </div>
                  {confirmTestPlay && (
                    <div className="pt-2 border-t border-dashed border-[#b45309]/60 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[12.5px] font-extrabold text-[#7c2d12]">
                        今の進行データがテストプレイに切り替わります（未セーブ分は失われます）。よろしいですか？
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('close', state.soundEnabled);
                            setConfirmTestPlay(false);
                          }}
                          className="parchment-pill-btn px-3 py-1.5 text-[13px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmTestPlay(false);
                            onStartTestPlay();
                            onChangeView('town');
                          }}
                          className="px-3.5 py-1.5 rounded-[8px] border-2 border-[#3d1c0a] bg-gradient-to-b from-[#dc2626] to-[#b91c1c] text-white text-[13px] font-black cursor-pointer shadow hover:brightness-110 whitespace-nowrap"
                        >
                          はい、開始する
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3 Save Slots Section */}
                <div className="parchment-box rounded-[8px] p-2.5 flex flex-col gap-2 border-2 border-[#8c5a2b]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15.5px] font-black text-[#3b1c0a]">
                      <RpgIcon name="save" className="w-4 h-4 mr-1" />セーブスロット（3枠）
                    </span>
                    <span className="text-[11.5px] font-bold text-[#6e4526]">
                      自動セーブとは別に、好きなタイミングで3箇所まで保存できます
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SAVE_SLOT_IDS.map((slot, i) => {
                      const summary = saveSlots[i];
                      const isOverwriting = confirmOverwriteSlot === slot;
                      const isDeleting = confirmDeleteSlot === slot;
                      return (
                        <div
                          key={slot}
                          className={`rounded-[8px] p-2 flex flex-col justify-between gap-1.5 border-2 min-w-0 ${
                            summary
                              ? 'bg-[#fffaf0] border-[#a87c4f]'
                              : 'bg-[#f5e6ca]/60 border-dashed border-[#b8925c]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-2 py-[1px] rounded bg-[#4a2410] text-[#fde68a] text-[11px] font-black whitespace-nowrap">
                              スロット {slot}
                            </span>
                            <span className="text-[10.5px] font-bold text-[#7c5333] tabular-nums truncate">
                              {summary ? summary.savedAt : '空き'}
                            </span>
                          </div>

                          {summary ? (
                            <div className="flex flex-col gap-0.5 text-[11.5px] font-bold text-[#3b1c0a] tabular-nums leading-snug">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-black truncate">{summary.dateLabel}</span>
                                <span className="text-[#8f3f06] font-black shrink-0">Lv{summary.level}</span>
                              </div>
                              <div className="text-[#7c3d0c] font-black">
                                {summary.gold.toLocaleString()}G
                              </div>
                              <div className="text-[11px] text-[#6e4526] flex items-center justify-between gap-1">
                                <span>棚{summary.shelfCount}/10・目標{summary.goalStage}/{SHOP_GOALS.length}</span>
                                <span className={summary.debtPaidOff ? 'text-[#166534] font-black' : ''}>
                                  {summary.debtPaidOff ? '完済!' : `借${summary.debt.toLocaleString()}G`}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-2 text-center text-[12px] font-bold text-[#7c5333]">
                              セーブデータなし
                            </div>
                          )}

                          {/* Slot Action Buttons */}
                          {isOverwriting ? (
                            <div className="rounded bg-[#fef3c7] border border-[#d97706] p-1 flex flex-col gap-1">
                              <span className="text-[10.5px] font-black text-[#92400e] text-center">上書き保存する？</span>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveSlot(slot);
                                    setConfirmOverwriteSlot(null);
                                    setSlotRefreshTick((n) => n + 1);
                                  }}
                                  className="py-0.5 rounded bg-[#d97706] text-white text-[11px] font-black cursor-pointer"
                                >
                                  はい
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmOverwriteSlot(null)}
                                  className="py-0.5 rounded bg-white border border-[#b08350] text-[#5a3316] text-[11px] font-bold cursor-pointer"
                                >
                                  戻す
                                </button>
                              </div>
                            </div>
                          ) : isDeleting ? (
                            <div className="rounded bg-[#fee2e2] border border-[#dc2626] p-1 flex flex-col gap-1">
                              <span className="text-[10.5px] font-black text-[#991b1b] text-center">本当に削除する？</span>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSlot(slot);
                                    setConfirmDeleteSlot(null);
                                    setSlotRefreshTick((n) => n + 1);
                                  }}
                                  className="py-0.5 rounded bg-[#dc2626] text-white text-[11px] font-black cursor-pointer"
                                >
                                  削除
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSlot(null)}
                                  className="py-0.5 rounded bg-white border border-[#b08350] text-[#5a3316] text-[11px] font-bold cursor-pointer"
                                >
                                  戻す
                                </button>
                              </div>
                            </div>
                          ) : summary ? (
                            <div className="grid grid-cols-[1fr_1fr_auto] gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteSlot(null);
                                  setConfirmOverwriteSlot(slot);
                                }}
                                className="parchment-pill-btn py-1 px-1 text-[11px] font-black cursor-pointer whitespace-nowrap"
                              >
                                保存
                              </button>
                              <button
                                type="button"
                                onClick={() => onLoadSlot(slot)}
                                className="parchment-pill-btn is-active py-1 px-1 text-[11px] font-black cursor-pointer whitespace-nowrap"
                              >
                                読込
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmOverwriteSlot(null);
                                  setConfirmDeleteSlot(slot);
                                }}
                                title="このスロットを削除"
                                className="parchment-pill-btn py-1 px-1.5 text-[11px] font-bold text-[#991b1b] cursor-pointer"
                              >
                                <RpgIcon name="trash" className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveSlot(slot);
                                setSlotRefreshTick((n) => n + 1);
                              }}
                              className="parchment-pill-btn is-active w-full py-1 text-[11.5px] font-black cursor-pointer"
                            >
                              <RpgIcon name="save" className="w-3.5 h-3.5 mr-0.5" />ここにセーブ
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Game Reset with Mandatory 2-Step Confirmation */}
                <div
                  className={`rounded-[8px] px-3.5 py-2.5 border-2 flex flex-col gap-2 transition-all ${
                    resetConfirmStep === 2
                      ? 'bg-[#fee2e2] border-[#b91c1c]'
                      : resetConfirmStep === 1
                        ? 'bg-[#fff7ed] border-[#ea580c]'
                        : 'parchment-box border-[#c2410c]/70'
                  }`}
                >
                  {resetConfirmStep === 0 ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-black text-[#7f1d1d]">
                          <RpgIcon name="refresh" className="w-4 h-4 mr-1" />ゲームリセット（最初からやり直す）
                        </div>
                        <div className="text-[11.5px] font-bold text-[#7c3d0c]">
                          誤操作防止のため2重確認後にリセットします（手動セーブスロット1〜3は残ります）
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('error', state.soundEnabled);
                          setResetConfirmStep(1);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] border-2 border-[#991b1b] bg-[#fff1f0] hover:bg-[#fee2e2] text-[#991b1b] text-[13px] font-black cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        リセットする
                      </button>
                    </div>
                  ) : resetConfirmStep === 1 ? (
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-black text-[#9a3412]">
                          【1/2 確認】本当に現在の進行データをリセットしますか？
                        </div>
                        <div className="text-[11.5px] font-bold text-[#7c2d12]">
                          現在: {state.year}年目 {state.month}月 {state.day}日 / Lv{state.level} / 所持金 {state.gold.toLocaleString()}G（手動スロットは消えません）
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setResetConfirmStep(0)}
                          className="parchment-pill-btn px-3 py-1.5 text-[13px] font-bold cursor-pointer"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('error', state.soundEnabled);
                            setResetConfirmStep(2);
                          }}
                          className="px-3.5 py-1.5 rounded-[7px] border-2 border-[#9a3412] bg-[#ea580c] hover:bg-[#c2410c] text-white text-[13px] font-black cursor-pointer whitespace-nowrap"
                        >
                          はい、最終確認へ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="text-[15px] font-black text-[#991b1b]">
                          【2/2 最終確認】元に戻せません！本当に最初からやり直しますか？
                        </div>
                        <div className="text-[11.5px] font-extrabold text-[#7f1d1d]">
                          残したい場合は「やっぱりやめる」を押して上のセーブスロットへ保存してください。
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setResetConfirmStep(0)}
                          className="parchment-pill-btn px-3.5 py-1.5 text-[13px] font-black cursor-pointer"
                        >
                          やっぱりやめる
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetConfirmStep(0);
                            onResetGame();
                          }}
                          className="px-4 py-1.5 rounded-[7px] border-2 border-[#450a0a] bg-[#b91c1c] hover:bg-[#991b1b] text-white text-[13.5px] font-black cursor-pointer shadow whitespace-nowrap"
                        >
                          完全にリセットする
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : settingsTab === 'info' ? (() => {
              const goalEval = evaluateGoalProgress(state);
              const policyLabel =
                state.monthlyPolicy === 'aggressive'
                  ? '積極販売'
                  : state.monthlyPolicy === 'alchemy'
                    ? '錬金研究'
                    : state.monthlyPolicy === 'saving'
                      ? '堅実節約'
                      : '未設定';
              return (
              <div className="flex flex-col gap-2.5">
                {/* Current Goal Card (Monthly-only evaluation) */}
                <div className="parchment-box rounded-[8px] p-3 flex flex-col gap-2 border-2 border-[#b08350]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-extrabold text-[#7c3d0c]">
                        <RpgIcon name="target" className="w-4 h-4 mr-1" />現在の経営目標（{state.goalStage ?? 0}/{SHOP_GOALS.length}達成）
                      </div>
                      <div className="text-[18px] font-black text-[#3b1c0a] truncate">
                        {goalEval.allCompleted
                          ? '全8目標を完全達成！伝説のお店'
                          : `目標${goalEval.stageNumber}「${goalEval.currentGoal?.title}」`}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[12.5px] font-black shrink-0 border ${
                        goalEval.isCleared
                          ? 'bg-[#fef08a] border-[#d97706] text-[#92400e]'
                          : 'bg-[#fffaf0] border-[#c9a374] text-[#5a3316]'
                      }`}
                    >
                      {goalEval.isCleared ? '達成済（月末会議で発表）' : `達成度 ${goalEval.overallPct}%`}
                    </span>
                  </div>
                  <div className="text-[12px] font-bold text-[#7c3d0c] bg-[#fef3c7]/80 border border-[#f59e0b]/60 rounded px-2.5 py-1">
                    ※目標の達成発表・報酬受取は毎月末（30日終了時）の経営会議でまとめて行われます
                  </div>
                  {goalEval.currentGoal && (
                    <div className="flex flex-col gap-1">
                      {goalEval.conditions.map((c, idx) => (
                        <div key={idx} className="flex flex-col gap-0.5">
                          <div className="flex justify-between text-[13px] font-bold text-[#4a2610] tabular-nums">
                            <span>{c.met ? '達成 ' : '未 '}  {c.label}</span>
                            <span>
                              {c.current.toLocaleString()}{c.unit} / {c.mode === 'lte' ? `${c.target.toLocaleString()}${c.unit}以下` : `${c.target.toLocaleString()}${c.unit}`}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                            <div
                              className={`h-full ${c.met ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${c.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                      <div className="text-[12.5px] font-bold text-[#6e4526] pt-0.5">
                        達成特典：市場に {goalEval.currentGoal.marketUnlocks.map((m) => `「${m.name}」(${getMarketFairShortLabel(getGoalMarketFair(m.itemId))})`).join('・')} 追加・{goalEval.currentGoal.featureUnlocks[0]}
                      </div>
                    </div>
                  )}
                </div>

                {/* Boss Defeats & 6-Rank Processing Unlock Status */}
                <div className="parchment-box rounded-[8px] p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[13.5px] font-black text-[#3b1c0a]">
                    <span><RpgIcon name="crown" className="w-4 h-4 mr-1" />エリアボス討伐＆6段階加工ランク解放</span>
                    <span className="text-[12px] text-[#6e4526] tabular-nums">
                      討伐 {defeatedBossIds.length}/6 ・ 自動加工枠 {autoProcessSlots}/{MAX_AUTO_PROCESS_SLOTS}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['cape', 'plains', 'forest', 'mountain', 'cave', 'tower'] as const).map((areaId) => {
                      const boss = AREA_BOSS_MAP[areaId];
                      if (!boss) return null;
                      const cleared = defeatedBossIds.includes(areaId);
                      const rankText = boss.unlockRank ? `R${boss.unlockRank}加工` : '成功率+15%';
                      return (
                        <div
                          key={areaId}
                          className={`rounded-[6px] px-2 py-1 border text-[12px] font-bold flex items-center justify-between gap-1 ${
                            cleared
                              ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
                              : 'bg-[#f5e9d4] border-[#c9a374] text-[#6e4526]'
                          }`}
                        >
                          <span className="truncate">{cleared ? '制覇 ' : '未 '} {boss.areaName}</span>
                          <span className="text-[10.5px] font-black shrink-0">{rankText}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="parchment-box rounded-[8px] p-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[14.5px] font-bold">
                  <div className="flex justify-between"><span>現在Lv / EXP</span><span className="tabular-nums">Lv{state.level} ({state.exp}/100)</span></div>
                  <div className="flex justify-between"><span>借金残高</span><span className="tabular-nums text-[#8c1d18]">{state.debt.toLocaleString()} G</span></div>
                  <div className="flex justify-between"><span>銀行預金</span><span className="tabular-nums">{state.bankDeposit.toLocaleString()} G</span></div>
                  <div className="flex justify-between"><span>現在の経営方針</span><span className="tabular-nums">{policyLabel}</span></div>
                  <div className="flex justify-between"><span>HP / 汚れ</span><span className="tabular-nums">{state.hp}/{state.maxHp} ・ 汚れ{state.dirt}</span></div>
                  <div className="flex justify-between"><span>在庫容量</span><span className="tabular-nums">{usedInventory} / {state.maxInventory}</span></div>
                  <div className="flex justify-between"><span>名声 / 技術</span><span className="tabular-nums">{state.fame} / {state.tech}</span></div>
                  <div className="flex justify-between"><span>人気 / 客層</span><span className="tabular-nums">{state.popularity} / {state.hinpu}</span></div>
                  <div className="flex justify-between"><span>店舗属性</span><span className="tabular-nums">薬{storeAttrs.medicine} 食{storeAttrs.food} 生{storeAttrs.life} 名{storeAttrs.specialty}</span></div>
                  <div className="flex justify-between"><span>ギルドP / 累計売上</span><span className="tabular-nums">{state.guildPoints ?? 0}P / {state.totalEarnedGold.toLocaleString()}G</span></div>
                </div>
              </div>
              );
            })() : (
              <div className="flex flex-col gap-1.5 flex-1 min-h-0">
                <div className="flex items-center justify-between gap-1 shrink-0 flex-wrap">
                  <div className="flex gap-1 flex-wrap">
                    {(['全て', '薬品', '食品', '生活用品', '名産品', '武器', '再仕入可'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setEncCategory(cat);
                          setEncPage(0);
                        }}
                        className={`parchment-pill-btn px-2 py-0.5 text-[12.5px] font-bold cursor-pointer whitespace-nowrap ${
                          encCategory === cat ? 'is-active' : ''
                        }`}
                      >
                        {cat === '再仕入可' ? `再仕入可(${repurchasableEncCount})` : cat}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[13px] font-bold shrink-0">
                    <button type="button" onClick={() => setEncPage((p) => (p - 1 + encTotalPages) % encTotalPages)} className="parchment-pill-btn px-2 py-0.5 cursor-pointer">‹ 前</button>
                    <span className="tabular-nums">{safeEncPage + 1} / {encTotalPages}</span>
                    <button type="button" onClick={() => setEncPage((p) => (p + 1) % encTotalPages)} className="parchment-pill-btn px-2 py-0.5 cursor-pointer">次 ›</button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-bold text-[#5c3018] shrink-0">
                  <span className="truncate">累計100個販売で自動仕入れ解放・累計999個販売で図鑑からいつでも再仕入れ可能</span>
                  <span className="tabular-nums whitespace-nowrap shrink-0">倉庫 {usedInventory}/{state.maxInventory}個</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 flex-1 overflow-y-auto pr-1 content-start">
                  {encPageItems.length === 0 ? (
                    <div className="col-span-3 parchment-box rounded-[8px] px-4 py-6 text-center text-[13.5px] font-bold text-[#6e4526]">
                      {encCategory === '再仕入可'
                        ? `累計${ENCYCLOPEDIA_BUY_UNLOCK_SOLD}個以上販売した商品がまだありません。`
                        : '該当する商品がありません。'}
                    </div>
                  ) : (
                    encPageItems.map((it) => {
                      const effDef = getEffectiveItemDef(state, it.id) ?? it;
                      const sold = state.soldCounts[it.id] ?? 0;
                      const found = discoveredItems.includes(it.id) || sold > 0;
                      const canRepurchase = sold >= ENCYCLOPEDIA_BUY_UNLOCK_SOLD;
                      const canAutoBySales = sold >= AUTO_RESTOCK_UNLOCK_SOLD;
                      const unitCost = canRepurchase ? getDirectWholesaleUnitPrice(state, it.id) : 0;
                      const stock = state.inventory[it.id] ?? 0;
                      const freeSpace = getFreeInventory(state);
                      const canBuy1 = freeSpace >= 1 && state.gold >= unitCost;
                      const canBuy10 = freeSpace >= 1 && state.gold >= unitCost * Math.min(10, freeSpace);
                      const canBuyMax = freeSpace >= 1 && state.gold >= unitCost;
                      return (
                        <div
                          key={it.id}
                          className={`parchment-box rounded-[7px] px-2.5 py-1.5 flex flex-col justify-between gap-1 min-w-0 ${
                            found ? '' : 'opacity-60'
                          } ${canRepurchase ? 'border-[#c88a2b] bg-[#fffaf0]' : ''}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img src={effDef.icon} alt="" className={`pixel-art w-8 h-8 object-contain shrink-0 ${found ? '' : 'brightness-0 opacity-40'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex justify-between items-center gap-1 text-[13px] font-bold leading-tight">
                                <span className="truncate">{found ? effDef.name : `No.${it.id} ？？？`}</span>
                                {found && <span className="text-[#7c3d0c] shrink-0 tabular-nums">{effDef.price.toLocaleString()}G</span>}
                              </div>
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#6e4526] leading-tight">
                                <span className="truncate tabular-nums" title={found ? `累計販売 ${sold.toLocaleString()}個` : undefined}>
                                  {found ? `需${effDef.demand} / 売${formatCompactCount(sold)} / ${RANK_LABELS[getItemRank(effDef)]}` : `${it.category}（未発見）`}
                                </span>
                                {canRepurchase ? (
                                  <span className="px-1 py-[1px] rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[9.5px] font-black leading-none shrink-0 whitespace-nowrap">
                                    ★999売
                                  </span>
                                ) : canAutoBySales ? (
                                  <span className="px-1 py-[1px] rounded bg-[#ecfdf5] border border-[#10b981] text-[#065f46] text-[9.5px] font-black leading-none shrink-0 whitespace-nowrap">
                                    自動可
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          {canRepurchase && (
                            <div className="pt-1 border-t border-[#d8be98]/80 flex items-center justify-between gap-1 tabular-nums">
                              <span className="text-[10.5px] font-extrabold text-[#6e4526] truncate">
                                仕入{unitCost.toLocaleString()}G(在庫{stock})
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canBuy1}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 1)}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuy10}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 10)}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  +10
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuyMax}
                                  onClick={() => onBuyFromEncyclopedia(it.id, 'max')}
                                  className="parchment-pill-btn is-active px-1.5 py-[2px] text-[10.5px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  最大
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            </div>
          </div>
  );
};
