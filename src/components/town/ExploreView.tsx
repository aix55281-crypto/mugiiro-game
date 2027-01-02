import React, { useState } from 'react';
import { RpgIcon } from '../RpgIcon';
import {
  ADVENTURER_EXP_ITEMS,
  AREA_BOSS_MAP,
  AREA_MONSTERS,
  isWeaponItem,
  TRAINING_COURSES,
  TrainingCourseId,
  WEAPON_MAP,
} from '../../game/adventureCatalog';
import { ASSET_PATHS, ExplorerId, GameState } from '../../game/gameData';
import {
  getAreaDangerAssessment,
  getAreaDiscoveryCounts,
  getAreaQuantityBonus,
  getExpeditionCost,
  getExpeditionDays,
  getExplorerCombatStats,
  isAreaBossUnlocked,
} from '../../game/gameEngine';
import { MarketFairType, SPEC_EXPLORATION_TABLES, SPEC_ITEM_MAP } from '../../game/specCatalog';
import { playSfx } from '../../game/sfx';
import { PanelHeader } from './PanelHeader';

export interface ExploreViewProps {
  state: GameState;
  onCancelExploration: (explorer: ExplorerId) => void;
  onExplore: (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => void;
  onEquipWeapon: (explorer: ExplorerId, weaponId: number | null) => void;
  onUseAdvExpItem: (explorer: ExplorerId, itemId: number) => void;
  onTrainExplorer: (explorer: ExplorerId, courseId: TrainingCourseId) => void;
  onChallengeBoss: (explorer: ExplorerId, areaId: string) => void;
  onClose: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  state,
  onCancelExploration,
  onExplore,
  onEquipWeapon,
  onUseAdvExpItem,
  onTrainExplorer,
  onChallengeBoss,
  onClose,
}) => {
  const [selectedExplorer, setSelectedExplorer] = useState<ExplorerId>('firu');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('cape');
  const [selectedTargetDropKey, setSelectedTargetDropKey] = useState<string | null>(null);
  const [explorerSubTab, setExplorerSubTab] = useState<'equip' | 'train'>('equip');

  const explorerAreas = SPEC_EXPLORATION_TABLES[selectedExplorer];
  const unlockedAreas = state.unlockedAreaIds ?? ['cape'];
  const effectiveAreaId = unlockedAreas.includes(selectedAreaId) ? selectedAreaId : 'cape';
  const selectedArea = explorerAreas.find((a) => a.id === effectiveAreaId) ?? explorerAreas[0];
  const explorerLv = selectedExplorer === 'firu' ? state.firuLv : state.sioLv;
  const combatStats = getExplorerCombatStats(state, selectedExplorer);
  const selectedAreaDanger = getAreaDangerAssessment(state, selectedExplorer, selectedArea.id);
  const discoveredKeys = state.discoveredDropKeys ?? [];
  const defeatedBossIds = state.defeatedBossAreaIds ?? [];
  const ownedWeapons = Object.entries(state.inventory)
    .filter(([idStr, qty]) => qty > 0 && isWeaponItem(Number(idStr)))
    .map(([idStr, qty]) => ({ weapon: WEAPON_MAP[Number(idStr)], qty }))
    .filter((x) => !!x.weapon)
    .sort((a, b) => b.weapon.atk - a.weapon.atk);
  const ownedExpItems = ADVENTURER_EXP_ITEMS.map((def) => ({
    def,
    qty: state.inventory[def.id] ?? 0,
  })).filter((x) => x.qty > 0);
  const selectedAreaBoss = AREA_BOSS_MAP[selectedArea.id] ?? null;
  const selectedAreaBossUnlocked = isAreaBossUnlocked(state, selectedArea.id);
  const selectedAreaBossDefeated = defeatedBossIds.includes(selectedArea.id);
  const selectedAreaMonsters = AREA_MONSTERS[selectedArea.id] ?? [];
  const selectedAreaDiscovery = getAreaDiscoveryCounts(state, selectedArea.id);
  const selectedExplorerFoundCount = selectedArea.drops.filter((d) =>
    discoveredKeys.includes(d.dropKey)
  ).length;
  const estimatedBossWinPct = selectedAreaBoss
    ? Math.max(
        5,
        Math.min(
          95,
          Math.round(50 + (combatStats.totalPower - selectedAreaBoss.power) * 0.75 + combatStats.winBonus)
        )
      )
    : 0;
  const selectedInjuryDays =
    selectedExplorer === 'firu' ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  const selectedMission =
    selectedExplorer === 'firu' ? state.firuMission : state.sioMission;
  const estimatedDays = getExpeditionDays(explorerLv, selectedArea.areaNumber, state.goalStage ?? 0);
  const expeditionCost = getExpeditionCost(selectedExplorer, selectedArea.areaNumber);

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
              '冒険者ギルド',
              <div className="flex items-center gap-1.5 ml-1">
                {(['firu', 'sio'] as const).map((expId) => {
                  const isF = expId === 'firu';
                  const lv = isF ? state.firuLv : state.sioLv;
                  const mission = isF ? state.firuMission : state.sioMission;
                  const inj = isF ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
                  const portrait = isF
                    ? inj > 0
                      ? ASSET_PATHS.firuExpressions.sigh
                      : mission
                        ? ASSET_PATHS.firuExpressions.happy
                        : ASSET_PATHS.firuExpressions.normal
                    : inj > 0
                      ? ASSET_PATHS.sioExpressions.tired
                      : mission
                        ? ASSET_PATHS.sioExpressions.happy
                        : ASSET_PATHS.sioExpressions.normal;
                  return (
                    <button
                      key={expId}
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setSelectedExplorer(expId);
                        setSelectedTargetDropKey(null);
                      }}
                      className={`pl-1 pr-2.5 py-0.5 rounded-[7px] border text-[12.5px] font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-all ${
                        selectedExplorer === expId
                          ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509]'
                          : 'bg-[#2a1306] border-[#9a6736]/70 text-amber-100/90 hover:brightness-115'
                      }`}
                    >
                      <img src={portrait} alt="" className="pixel-art w-6 h-6 object-contain rounded bg-black/20 shrink-0" draggable={false} />
                      <span>
                        {isF ? 'フィル' : 'シオ'} Lv{lv}
                        {mission
                          ? ` (${mission.mode === 'train' ? '訓練' : mission.mode === 'boss' ? 'ボス' : '探索'}${mission.daysRemaining}日)`
                          : inj > 0
                            ? ` (休養${inj}日)`
                            : ''}
                      </span>
                    </button>
                  );
                })}
                {selectedMission && (
                  <button
                    type="button"
                    onClick={() => onCancelExploration(selectedExplorer)}
                    className="px-2 py-0.5 rounded-[6px] border border-rose-300/70 bg-rose-900/80 text-rose-100 text-[11.5px] font-bold cursor-pointer hover:brightness-110 whitespace-nowrap"
                  >
                    中止
                  </button>
                )}
              </div>
            )}

            {/* Clean Uncluttered 2-Pane Explore Layout */}
            <div className="flex-1 min-h-0 p-2 grid grid-cols-[minmax(0,275px)_minmax(0,1fr)] gap-2 overflow-hidden">
              {/* LEFT PANE: Explorer Status + Pre-Departure Danger Dialogue + Compact Equip/Train Tabs */}
              <div className="flex flex-col gap-1.5 min-h-0 overflow-hidden">
                <div className="parchment-box rounded-[9px] p-2.5 flex items-center gap-2 shrink-0">
                  <div className="w-[48px] h-[48px] rounded-[7px] border-2 border-[#6e4526] bg-[#2c1509]/15 overflow-hidden flex items-end justify-center shrink-0">
                    <img
                      src={
                        selectedExplorer === 'firu'
                          ? ASSET_PATHS.firuExpressions[selectedAreaDanger.explorerMood === 'tired' ? 'sigh' : selectedAreaDanger.explorerMood]
                          : ASSET_PATHS.sioExpressions[
                              selectedAreaDanger.explorerMood === 'sweat' || selectedAreaDanger.explorerMood === 'sigh'
                                ? 'tired'
                                : selectedAreaDanger.explorerMood
                            ]
                      }
                      alt=""
                      className="pixel-art w-full h-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[15.5px] font-black text-[#2c1509]">
                        {selectedExplorer === 'firu' ? 'フィル' : 'シオ'} Lv{combatStats.lv}
                      </span>
                      <span className="text-[12.5px] font-black text-[#9a3412] tabular-nums">
                        戦力 {combatStats.totalPower}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#e6d5b8] overflow-hidden border border-[#a88255]">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-cyan-300"
                        style={{ width: `${Math.min(100, combatStats.exp)}%` }}
                      />
                    </div>
                    <div className="text-[10.5px] font-bold text-[#5a3316] tabular-nums flex flex-wrap gap-x-1.5">
                      <span>EXP {combatStats.exp}/100</span>
                      <span>武器+{combatStats.weaponAtk}</span>
                      <span>訓練+{combatStats.trainingAtk}</span>
                      <span className="text-[#166534]">勝+{combatStats.winBonus}%</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const dangerTone =
                    selectedAreaDanger.tier === 'safe'
                      ? { box: 'bg-[#ecfdf5] border-[#10b981]', badge: 'bg-[#059669] text-white' }
                      : selectedAreaDanger.tier === 'suitable'
                        ? { box: 'bg-[#eff6ff] border-[#3b82f6]', badge: 'bg-[#2563eb] text-white' }
                        : selectedAreaDanger.tier === 'risky'
                          ? { box: 'bg-[#fffbeb] border-[#f59e0b]', badge: 'bg-[#d97706] text-white' }
                          : { box: 'bg-[#fef2f2] border-[#ef4444]', badge: 'bg-[#dc2626] text-white' };
                  return (
                    <div className={`rounded-[9px] border-2 px-2.5 py-2 flex flex-col gap-1 shrink-0 ${dangerTone.box}`}>
                      <div className="flex items-center justify-between gap-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-black leading-none ${dangerTone.badge}`}>
                          相性：{selectedAreaDanger.dangerLabel}
                        </span>
                        <span className="text-[10.5px] font-bold text-[#5a3316] tabular-nums">
                          目安Lv{selectedAreaDanger.recommendedLv} ・ 負傷率{selectedAreaDanger.estimatedInjuryRateOnLoss}%
                        </span>
                      </div>
                      <p className="m-0 text-[12px] font-bold text-[#2c1509] leading-snug">
                        「{selectedAreaDanger.explorerLine}」
                      </p>
                    </div>
                  );
                })()}

                <div className="flex-1 min-h-0 parchment-box rounded-[9px] p-2 flex flex-col gap-1.5 overflow-hidden">
                  <div className="grid grid-cols-2 gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setExplorerSubTab('equip');
                      }}
                      className={`parchment-pill-btn py-1 text-[12.5px] font-black cursor-pointer ${
                        explorerSubTab === 'equip' ? 'is-active' : ''
                      }`}
                    >
                      <RpgIcon name="sword" className="w-3.5 h-3.5 mr-0.5" />装備・強化
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tab', state.soundEnabled);
                        setExplorerSubTab('train');
                      }}
                      className={`parchment-pill-btn py-1 text-[12.5px] font-black cursor-pointer ${
                        explorerSubTab === 'train' ? 'is-active' : ''
                      }`}
                    >
                      <RpgIcon name="dumbbell" className="w-3.5 h-3.5 mr-0.5" />訓練
                    </button>
                  </div>

                  {explorerSubTab === 'equip' ? (
                    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                      <div className="flex items-center justify-between text-[11.5px] font-black text-[#3b1c0a]">
                        <span>装備中の武器</span>
                        {combatStats.weapon && (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(selectedExplorer, null)}
                            className="parchment-pill-btn px-2 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer"
                          >
                            外す
                          </button>
                        )}
                      </div>
                      <div className="rounded-[6px] bg-[#fffaf0] border border-[#b08350] px-2 py-1 text-[12px] font-extrabold text-[#2c1509] flex items-center gap-1.5 shrink-0">
                        {combatStats.weapon ? (
                          <>
                            <img src={combatStats.weapon.icon} alt="" className="pixel-art w-5 h-5 object-contain shrink-0" draggable={false} />
                            <span className="truncate">{combatStats.weapon.name}</span>
                            <span className="ml-auto text-[10.5px] text-[#166534] tabular-nums shrink-0">
                              +{combatStats.weapon.atk}
                            </span>
                          </>
                        ) : (
                          <span className="text-[#7c5333]">未装備（素手）</span>
                        )}
                      </div>

                      <div className="text-[11px] font-black text-[#6e4526]">所持武器（タップで装備）</div>
                      {ownedWeapons.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {ownedWeapons.map(({ weapon, qty }) => (
                            <button
                              key={weapon.id}
                              type="button"
                              onClick={() => onEquipWeapon(selectedExplorer, weapon.id)}
                              className="parchment-row-btn rounded-[5px] px-2 py-1 flex items-center justify-between gap-1 text-[11.5px] font-bold cursor-pointer"
                            >
                              <div className="flex items-center gap-1 min-w-0">
                                <img src={weapon.icon} alt="" className="pixel-art w-4 h-4 object-contain shrink-0" draggable={false} />
                                <span className="truncate">{weapon.name}</span>
                                <span className="text-[10px] text-[#6e4526] shrink-0">×{qty}</span>
                              </div>
                              <span className="text-[10.5px] text-[#9a3412] font-black tabular-nums shrink-0">
                                +{weapon.atk}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-[#7c5333]">なし（市場・魔物戦）</div>
                      )}

                      <div className="text-[11px] font-black text-[#6e4526] pt-1 border-t border-dashed border-[#c9a374]">
                        限定EXPアイテム
                      </div>
                      {ownedExpItems.length === 0 ? (
                        <div className="text-[11px] font-bold text-[#7c5333]">未所持（魔物勝利で入手）</div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {ownedExpItems.map(({ def, qty }) => (
                            <button
                              key={def.id}
                              type="button"
                              onClick={() => onUseAdvExpItem(selectedExplorer, def.id)}
                              className="parchment-row-btn rounded-[5px] px-2 py-1 flex items-center justify-between gap-1 text-[11.5px] font-bold cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <img src={def.icon} alt="" className="pixel-art w-4 h-4 object-contain shrink-0" draggable={false} />
                                <span className="truncate">{def.name} ({qty})</span>
                              </div>
                              <span className="text-[10px] font-black text-[#166534] shrink-0 tabular-nums">
                                +{def.advExpGain}EXP
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                      {TRAINING_COURSES.map((course) => {
                        const cantRun = selectedInjuryDays > 0 || !!selectedMission || state.gold < course.cost;
                        return (
                          <button
                            key={course.id}
                            type="button"
                            disabled={cantRun}
                            onClick={() => onTrainExplorer(selectedExplorer, course.id)}
                            className="parchment-row-btn rounded-[7px] px-2.5 py-2 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex flex-col gap-0.5"
                          >
                            <div className="flex items-center justify-between text-[12.5px] font-black text-[#2c1509]">
                              <span>{course.name}</span>
                              <span className="text-[#7c3d0c] tabular-nums">{course.cost.toLocaleString()}G</span>
                            </div>
                            <div className="text-[11px] font-bold text-[#166534] tabular-nums">
                              {course.days}日 ・ EXP+{course.expGain} ・ ATK+{course.atkGain}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT PANE: 6 Areas + Boss Banner + Selected Explorer's 5 Drops + Dispatch */}
              <div className="flex flex-col gap-2 min-h-0 overflow-hidden">
                <div className="grid grid-cols-3 gap-1.5 shrink-0">
                  {explorerAreas.map((area) => {
                    const isAreaUnlocked = unlockedAreas.includes(area.id);
                    const areaDays = getExpeditionDays(explorerLv, area.areaNumber, state.goalStage ?? 0);
                    const areaCost = getExpeditionCost(selectedExplorer, area.areaNumber);
                    const isSelected = area.id === selectedArea.id;
                    const ownFound = area.drops.filter((d) => discoveredKeys.includes(d.dropKey)).length;
                    const bossDone = defeatedBossIds.includes(area.id);
                    const bossReady = isAreaBossUnlocked(state, area.id);
                    const danger = isAreaUnlocked ? getAreaDangerAssessment(state, selectedExplorer, area.id) : null;
                    const dotColor =
                      danger?.tier === 'safe'
                        ? 'bg-emerald-500'
                        : danger?.tier === 'suitable'
                          ? 'bg-sky-500'
                          : danger?.tier === 'risky'
                            ? 'bg-amber-500'
                            : 'bg-rose-500';

                    return (
                      <button
                        key={area.id}
                        type="button"
                        disabled={!isAreaUnlocked}
                        onClick={() => {
                          playSfx('cursor', state.soundEnabled);
                          setSelectedAreaId(area.id);
                          setSelectedTargetDropKey(null);
                        }}
                        className={`parchment-row-btn rounded-[8px] px-2.5 py-2 text-left min-w-0 flex flex-col gap-0.5 ${
                          isAreaUnlocked ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                        } ${isSelected && isAreaUnlocked ? 'is-selected ring-2 ring-amber-700' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[13.5px] font-black leading-tight">
                          <span className="truncate flex items-center gap-1">
                            {isAreaUnlocked && (
                              <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} title={`相性: ${danger?.dangerLabel}`} />
                            )}
                            {bossDone ? '制覇 ' : bossReady ? '出現 ' : ''}
                            <span className="truncate">{isAreaUnlocked ? area.name : '？？？'}</span>
                          </span>
                          {isAreaUnlocked && (
                            <span className="text-[10.5px] font-extrabold text-[#1e3a5f] tabular-nums shrink-0">
                              {ownFound}/5
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold tabular-nums text-[#7c3d0c] leading-tight">
                          <span>{isAreaUnlocked ? `${areaCost.toLocaleString()}G / ${areaDays}日` : '未解放'}</span>
                          {isAreaUnlocked && danger && (
                            <span className="text-[10px] text-[#5a3316]">{danger.dangerLabel}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedAreaBoss && selectedAreaBossUnlocked ? (
                  <div className="rounded-[9px] bg-gradient-to-r from-[#450a0a] via-[#7f1d1d] to-[#450a0a] border-2 border-[#fde047] px-3 py-2 text-[#fef3c7] flex items-center justify-between gap-2 shadow-md shrink-0">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="text-[14px] font-black text-[#fde047] truncate">
                        <RpgIcon name="crown" className="w-4 h-4 mr-1" />{selectedAreaBossDefeated ? '再戦' : 'ボス出現！'}：{selectedAreaBoss.bossName}
                      </div>
                      <div className="text-[11px] font-bold flex flex-wrap gap-x-2">
                        <span>敵{selectedAreaBoss.power} vs 自{combatStats.totalPower}</span>
                        <span className="text-emerald-300">勝率約{estimatedBossWinPct}%</span>
                        <span className="text-amber-200">{selectedAreaBoss.unlockPerkLabel}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={selectedInjuryDays > 0 || !!selectedMission || state.gold < selectedAreaBoss.cost}
                      onClick={() => onChallengeBoss(selectedExplorer, selectedArea.id)}
                      className="px-3 py-1.5 rounded-[7px] border-2 border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-white text-[13px] font-black whitespace-nowrap cursor-pointer hover:brightness-110 disabled:opacity-45 shrink-0"
                    >
                      討伐 ({selectedAreaBoss.cost.toLocaleString()}G)
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6e4526] px-1 shrink-0">
                    <span className="truncate">
                      <RpgIcon name="sword" className="w-3.5 h-3.5 mr-0.5" />主な魔物：{selectedAreaMonsters.map((m) => m.name).join('・')}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      ボス出現まで（全体 {selectedAreaDiscovery.found}/{selectedAreaDiscovery.total}）
                    </span>
                  </div>
                )}

                <div className="parchment-box rounded-[9px] p-2.5 flex flex-col gap-2 flex-1 min-h-0">
                  <div className="flex items-center justify-between text-[13px] font-black text-[#3b1c0a] shrink-0">
                    <span>
                      <RpgIcon name="target" className="w-3.5 h-3.5 mr-0.5" />{selectedExplorer === 'firu' ? 'フィル' : 'シオ'}の固有採取品（発見 {selectedExplorerFoundCount}/5）
                    </span>
                    <span className="text-[11px] font-bold text-[#6e4526] tabular-nums">
                      周回ボーナス +{getAreaQuantityBonus(state.areaExploreCounts?.[selectedArea.id] ?? 0)}個
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('cursor', state.soundEnabled);
                        setSelectedTargetDropKey(null);
                      }}
                      className={`parchment-row-btn rounded-[8px] px-2.5 py-2 flex items-center gap-2 text-[12.5px] font-black text-left cursor-pointer ${
                        selectedTargetDropKey === null ? 'is-selected ring-1 ring-amber-700' : ''
                      }`}
                    >
                      <RpgIcon name="compass" className="w-5 h-5" />
                      <div className="min-w-0 leading-tight">
                        <div>自由探索</div>
                        <div className="text-[10px] font-bold text-[#6e4526]">新発見ねらい</div>
                      </div>
                    </button>
                    {selectedArea.drops.map((drop) => {
                      const isFound = discoveredKeys.includes(drop.dropKey);
                      const isPicked = selectedTargetDropKey === drop.dropKey;
                      const dropDef = SPEC_ITEM_MAP[drop.itemId];
                      return (
                        <button
                          key={drop.dropKey}
                          type="button"
                          disabled={!isFound}
                          onClick={() => {
                            playSfx('cursor', state.soundEnabled);
                            setSelectedTargetDropKey(drop.dropKey);
                          }}
                          className={`parchment-row-btn rounded-[8px] px-2 py-2 flex items-center gap-2 text-left min-w-0 ${
                            isFound ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                          } ${isPicked ? 'is-selected ring-1 ring-amber-700' : ''}`}
                        >
                          {isFound && dropDef ? (
                            <img src={dropDef.icon} alt="" className="pixel-art w-7 h-7 object-contain shrink-0" draggable={false} />
                          ) : (
                            <span className="w-7 h-7 rounded bg-[#5c3018]/15 flex items-center justify-center text-[13px] font-black text-[#6e4526] shrink-0">
                              ？
                            </span>
                          )}
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="text-[12.5px] font-black truncate">
                              {isFound ? drop.itemName : '？？？'}
                            </div>
                            <div className="text-[10px] font-bold text-[#6e4526]">
                              {isFound ? `売値 ${dropDef?.price ?? 0}G` : '未発見'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedInjuryDays > 0 || !!selectedMission || state.gold < expeditionCost}
                    onClick={() => onExplore(selectedExplorer, selectedArea.id, selectedTargetDropKey)}
                    className="parchment-pill-btn is-active w-full py-2.5 text-[15px] font-black cursor-pointer disabled:opacity-45 mt-auto shadow"
                  >
                    {selectedMission
                      ? `「${selectedMission.areaName}」を派遣中…（あと${selectedMission.daysRemaining}日で帰還）`
                      : selectedInjuryDays > 0
                        ? `休養中（あと${selectedInjuryDays}日で復帰）`
                        : state.gold < expeditionCost
                          ? `所持金不足（依頼料 ${expeditionCost.toLocaleString()}G）`
                          : `${selectedArea.name}へ出発！（${expeditionCost.toLocaleString()}G / 所要 ${estimatedDays}日）`}
                  </button>
                </div>
              </div>
            </div>
          </div>
  );
};
