import React from 'react';
import { TrainingCourseId } from '../game/adventureCatalog';
import {
  AnimalId,
  ASSET_PATHS,
  ExplorerId,
  GameState,
  ProcessBatchSize,
  RuveruTask,
} from '../game/gameData';
import { SaveSlotId } from '../game/gameEngine';
import { SaleSfxPatternId } from '../game/sfx';
import { DailyReportView } from './town/DailyReportView';
import { ExploreView } from './town/ExploreView';
import { MarketView } from './town/MarketView';
import { OutingView } from './town/OutingView';
import { SettingsView } from './town/SettingsView';
import { SpecialView } from './town/SpecialView';

export type BottomViewMode =
  | 'town'
  | 'animals_scene'
  | 'cave_scene'
  | 'daily_report'
  | 'market'
  | 'outing'
  | 'explore'
  | 'special'
  | 'settings';

export interface ActiveExploration {
  explorer: ExplorerId;
  areaName: string;
  phase: 'searching' | 'found' | 'injured';
  line: string;
  newlyDiscovered: boolean;
}

interface TownPanelProps {
  state: GameState;
  viewMode: BottomViewMode;
  ambientLabel: string | null;
  activeExploration: ActiveExploration | null;
  initialSettingsTab?: 'settings' | 'info' | 'encyclopedia';
  onToggleProceed: () => void;
  onCancelExploration: (explorer: ExplorerId) => void;
  onChangeView: (view: BottomViewMode) => void;
  onBuyFromMarket: (itemId: number, qty: number) => void;
  onBuyAllFromMarket: (itemIds: number[], qtyPerItem: number | 'max') => void;
  onBuyFromEncyclopedia: (itemId: number, qty: number | 'max') => void;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
  onInvest: (amount: number) => void;
  onBuyLottery: () => void;
  onCancelNewspaper: () => void;
  onExpandShelf: () => void;
  onExpandInventory: () => void;
  onExpandAutoProcessSlots: () => void;
  onExpandAutoProcessSlotCap: (slotIndex: number) => void;
  onCleanDirt: () => void;
  onBuyAnimal: (animalId: AnimalId) => void;
  onToggleAnimalActive: (animalId: AnimalId) => void;
  onExplore: (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => void;
  onEquipWeapon: (explorer: ExplorerId, weaponId: number | null) => void;
  onUseAdvExpItem: (explorer: ExplorerId, itemId: number) => void;
  onTrainExplorer: (explorer: ExplorerId, courseId: TrainingCourseId) => void;
  onChallengeBoss: (explorer: ExplorerId, areaId: string) => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onSelectSaleSfxPattern: (patternId: SaleSfxPatternId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onChangeBatchSize: (size: ProcessBatchSize) => void;
  onToggleManualNegotiation: () => void;
  onSetRuveruTask: (task: RuveruTask) => void;
  onStartTestPlay: () => void;
  onSaveSlot: (slot: SaveSlotId) => void;
  onLoadSlot: (slot: SaveSlotId) => void;
  onDeleteSlot: (slot: SaveSlotId) => void;
  onResetGame: () => void;
}

const SCENE_CONFIG: Record<'town' | 'animals_scene' | 'cave_scene', { img: string; alt: string; label: string }> = {
  town: {
    img: ASSET_PATHS.townMap,
    alt: '港町アステリアの風景',
    label: '港町アステリア',
  },
  animals_scene: {
    img: ASSET_PATHS.sceneAnimals,
    alt: '牧場の動物たち',
    label: '動物たちの様子',
  },
  cave_scene: {
    img: ASSET_PATHS.sceneCave,
    alt: '探索の風景',
    label: '探索中…',
  },
};

export const TownPanel: React.FC<TownPanelProps> = ({
  state,
  viewMode,
  ambientLabel,
  activeExploration,
  initialSettingsTab = 'settings',
  onCancelExploration,
  onChangeView,
  onBuyFromMarket,
  onBuyAllFromMarket,
  onBuyFromEncyclopedia,
  onDeposit,
  onWithdraw,
  onRepayDebt,
  onInvest,
  onBuyLottery,
  onCancelNewspaper,
  onExpandShelf,
  onExpandInventory,
  onExpandAutoProcessSlots,
  onExpandAutoProcessSlotCap,
  onCleanDirt,
  onBuyAnimal,
  onToggleAnimalActive,
  onExplore,
  onEquipWeapon,
  onUseAdvExpItem,
  onTrainExplorer,
  onChallengeBoss,
  onToggleSpeed,
  onToggleSound,
  onSelectSaleSfxPattern,
  onToggleBgm,
  onChangeBgmVolume,
  onChangeBatchSize,
  onToggleManualNegotiation,
  onSetRuveruTask,
  onStartTestPlay,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onResetGame,
}) => {
  const isSceneView =
    viewMode === 'town' || viewMode === 'animals_scene' || viewMode === 'cave_scene';
  const handleClose = () => onChangeView('town');

  return (
    <section
      aria-label="施設画面"
      className="parchment-panel p-2 flex flex-col gap-1.5 h-full min-w-0 min-h-0 overflow-hidden shadow-2xl"
    >
      <div
        className="pixel-frame relative w-full flex-1 min-h-0 overflow-hidden bg-[#efe0c0]"
        data-testid="town-map-scene"
      >
        {isSceneView ? (
          <>
            <img
              src={SCENE_CONFIG[viewMode].img}
              alt={SCENE_CONFIG[viewMode].alt}
              referrerPolicy="no-referrer"
              className="pixel-art w-full h-full object-cover block select-none"
              draggable={false}
            />

            {viewMode === 'cave_scene' && (() => {
              const expId: ExplorerId =
                activeExploration?.explorer ?? (state.sioMission && !state.firuMission ? 'sio' : 'firu');
              const chibiSet = expId === 'sio' ? ASSET_PATHS.sioChibi : ASSET_PATHS.firuChibi;
              const phase = activeExploration?.phase ?? 'searching';
              const chibiSrc =
                phase === 'found' ? chibiSet.find : phase === 'injured' ? chibiSet.rest : chibiSet.run;
              return (
                <>
                  <div
                    className={`absolute w-[14%] max-w-[58px] pointer-events-none ${
                      !activeExploration || activeExploration.phase === 'searching'
                        ? 'animate-explorer-walk'
                        : 'left-[44%] bottom-[22%] transition-all duration-300'
                    }`}
                  >
                    <span className="absolute -inset-2 rounded-full bg-amber-300/30 blur-sm" aria-hidden="true" />
                    <img
                      src={chibiSrc}
                      alt={expId === 'sio' ? '探索中のシオ' : '探索中のフィル'}
                      className={`pixel-art relative z-10 w-full h-auto object-contain select-none drop-shadow-[0_3px_2px_rgba(0,0,0,0.9)] ${
                        activeExploration?.phase === 'found' ? 'animate-mugi-happy' : ''
                      }`}
                      draggable={false}
                    />
                  </div>

                  {activeExploration && (
                    <div className="parchment-box absolute bottom-1.5 right-1.5 max-w-[74%] px-2 py-0.5 rounded-[6px] text-[12.5px] font-bold text-[#2c1509] leading-tight shadow-md flex items-center gap-1.5">
                      <img
                        src={
                          expId === 'sio'
                            ? phase === 'found'
                              ? ASSET_PATHS.sioExpressions.happy
                              : phase === 'injured'
                                ? ASSET_PATHS.sioExpressions.tired
                                : ASSET_PATHS.sioExpressions.surprised
                            : phase === 'found'
                              ? ASSET_PATHS.firuExpressions.happy
                              : phase === 'injured'
                                ? ASSET_PATHS.firuExpressions.sigh
                                : ASSET_PATHS.firuExpressions.surprised
                        }
                        alt=""
                        className="pixel-art w-7 h-7 object-contain shrink-0 rounded bg-[#2c1509]/15"
                        draggable={false}
                      />
                      <div>
                        {activeExploration.newlyDiscovered && (
                          <span className="inline-block mr-1 px-1 py-0.5 rounded bg-amber-400 text-[#2c1509] text-[10.5px] font-extrabold">
                            新発見
                          </span>
                        )}
                        {activeExploration.line}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div className="parchment-box absolute top-1.5 left-1.5 px-2.5 py-0.5 rounded-[5px] text-[15px] font-bold leading-tight shadow-sm">
              {ambientLabel ?? SCENE_CONFIG[viewMode].label}
            </div>
            {viewMode !== 'town' && (
              <button
                type="button"
                onClick={handleClose}
                className="parchment-pill-btn absolute top-1.5 right-1.5 px-2.5 py-0.5 text-[14px] font-bold leading-tight cursor-pointer shadow-sm"
              >
                街に戻る
              </button>
            )}
          </>
        ) : viewMode === 'daily_report' && state.lastDailyReport ? (
          <DailyReportView state={state} onClose={handleClose} />
        ) : viewMode === 'market' ? (
          <MarketView
            state={state}
            onBuyFromMarket={onBuyFromMarket}
            onBuyAllFromMarket={onBuyAllFromMarket}
            onClose={handleClose}
          />
        ) : viewMode === 'outing' ? (
          <OutingView
            state={state}
            onDeposit={onDeposit}
            onWithdraw={onWithdraw}
            onRepayDebt={onRepayDebt}
            onInvest={onInvest}
            onBuyLottery={onBuyLottery}
            onCancelNewspaper={onCancelNewspaper}
            onExpandShelf={onExpandShelf}
            onExpandInventory={onExpandInventory}
            onExpandAutoProcessSlots={onExpandAutoProcessSlots}
            onExpandAutoProcessSlotCap={onExpandAutoProcessSlotCap}
            onBuyAnimal={onBuyAnimal}
            onClose={handleClose}
          />
        ) : viewMode === 'special' ? (
          <SpecialView
            state={state}
            onCleanDirt={onCleanDirt}
            onSetRuveruTask={onSetRuveruTask}
            onToggleAnimalActive={onToggleAnimalActive}
            onClose={handleClose}
          />
        ) : viewMode === 'settings' ? (
          <SettingsView
            state={state}
            initialSettingsTab={initialSettingsTab}
            onBuyFromEncyclopedia={onBuyFromEncyclopedia}
            onToggleSpeed={onToggleSpeed}
            onToggleSound={onToggleSound}
            onSelectSaleSfxPattern={onSelectSaleSfxPattern}
            onToggleBgm={onToggleBgm}
            onChangeBgmVolume={onChangeBgmVolume}
            onChangeBatchSize={onChangeBatchSize}
            onToggleManualNegotiation={onToggleManualNegotiation}
            onStartTestPlay={onStartTestPlay}
            onSaveSlot={onSaveSlot}
            onLoadSlot={onLoadSlot}
            onDeleteSlot={onDeleteSlot}
            onResetGame={onResetGame}
            onClose={handleClose}
          />
        ) : (
          <ExploreView
            state={state}
            onCancelExploration={onCancelExploration}
            onExplore={onExplore}
            onEquipWeapon={onEquipWeapon}
            onUseAdvExpItem={onUseAdvExpItem}
            onTrainExplorer={onTrainExplorer}
            onChallengeBoss={onChallengeBoss}
            onClose={handleClose}
          />
        )}
      </div>

      {viewMode !== 'daily_report' && (
        <div
          className="parchment-box rounded-[6px] px-3 py-1 min-h-[36px] shrink-0 flex items-center text-[13.5px] font-bold leading-tight text-[#2c1509] truncate"
          data-testid="town-message"
        >
          {state.townMessage}
        </div>
      )}
    </section>
  );
};
