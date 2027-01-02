import { useCallback, useEffect, useRef, useState } from 'react';
import { AlchemyPanel } from './components/AlchemyPanel';
import { EventChoiceModal } from './components/EventChoiceModal';
import { ExpeditionInstruction, ExpeditionReportModal } from './components/ExpeditionReportModal';
import { LevelUpModal } from './components/LevelUpModal';
import { MonthlyMeetingModal } from './components/MonthlyMeetingModal';
import { CustomerVisit, PanelModalId, ShelfSaleEffect, ShopPanel } from './components/ShopPanel';
import { ActiveExploration, BottomViewMode, TownPanel } from './components/TownPanel';
import {
  AnimalId,
  AnimalProductionMode,
  AutoProcessCount,
  ExplorerId,
  GameState,
  MonthlyPolicyId,
  ProcessBatchSize,
  RuveruTask,
} from './game/gameData';
import type { TrainingCourseId } from './game/adventureCatalog';
import {
  advanceClockTick,
  attemptOfferNegotiation,
  AUTO_RESTOCK_LIMIT_STEPS,
  autoReplaceSoldOutShelves,
  buyAnimal,
  buyAllFromMarket,
  buyFromEncyclopedia,
  buyFromMarket,
  buyLotteryTicket,
  cancelExploration,
  canItemAutoRestock,
  cleanShopDirt,
  clearAllShelves,
  tidyShelves,
  completeMonthlyMeeting,
  createMidGameTestState,
  deleteSaveSlot,
  depositToBank,
  discardInventoryItem,
  removeEmptyInventorySlot,
  dispatchBossChallenge,
  dispatchExploration,
  dispatchTraining,
  equipExplorerWeapon,
  expandAutoProcessSlots,
  expandAutoProcessSlotCap,
  expandInventory,
  expandItemTypes,
  expandShelf,
  finalizeOfferSale,
  getOwnedProcessableItems,
  getTimePhase,
  inheritToLovePiece,
  investInTown,
  loadFromSaveSlot,
  loadGameState,
  PendingOffer,
  performProcessing,
  placeItemOnShelf,
  swapShelfSlots,
  removeItemFromShelf,
  repayDebt,
  resetAllGameData,
  restAtShop,
  rollNightOrDayRandomEvent,
  runExploration,
  saveGameState,
  SaveSlotId,
  saveToSlot,
  setAllAutoProcessCounts,
  setAutoProcessItemCount,
  setAutoProcessSlot,
  setRuveruTask,
  ShelfArrangeMode,
  simulateCustomerWave,
  toggleAnimalActive,
  toggleAutoProcessItem,
  toggleItemAutoRestock,
  canCancelNewspaper,
  cancelNewspaper,
  useAdventurerExpItem,
  useInventoryItem,
  withdrawFromBank,
} from './game/gameEngine';
import { SPEC_EXPLORATION_TABLES } from './game/specCatalog';
import {
  playSaleSfxPreview,
  playSfx,
  SaleSfxPatternId,
  setSaleSfxPattern,
} from './game/sfx';
import { ensureBgmStarted, syncBgm } from './game/bgm';
import { ReportBGM } from './game/reportBgm';
import { detectSpecialEvent, InteractiveEvent } from './game/eventChoices';

const AMBIENT_SCENES: Array<{ view: 'animals_scene' | 'cave_scene'; label: string }> = [
  { view: 'animals_scene', label: '牧場の動物たち…' },
  { view: 'cave_scene', label: '冒険者が探索中…' },
];

const CUSTOMER_TINTS: Record<CustomerVisit['customerType'], string> = {
  旅人: 'none',
  一般客: 'hue-rotate(95deg)',
  おばさん: 'hue-rotate(210deg) saturate(1.1)',
  観光客: 'hue-rotate(-45deg) brightness(1.06)',
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGameState());
  const [activityLog, setActivityLog] = useState<string[]>(() => [loadGameState().townMessage]);
  const [activePanel, setActivePanel] = useState<PanelModalId | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'settings' | 'info' | 'encyclopedia'>('settings');
  const activePanelRef = useRef<PanelModalId | null>(null);
  activePanelRef.current = activePanel;
  const [targetShelfSlot, setTargetShelfSlot] = useState<number>(0);
  const [ambientLabel, setAmbientLabel] = useState<string | null>(null);
  const [activeExploration, setActiveExploration] = useState<ActiveExploration | null>(null);
  const [visit, setVisit] = useState<CustomerVisit | null>(null);
  const [pendingOffer, setPendingOffer] = useState<PendingOffer | null>(null);
  const pendingOfferRef = useRef<PendingOffer | null>(null);
  pendingOfferRef.current = pendingOffer;
  const [activeEvent, setActiveEvent] = useState<InteractiveEvent | null>(null);
  const activeEventRef = useRef<InteractiveEvent | null>(null);
  activeEventRef.current = activeEvent;
  const seenEventKeysRef = useRef<Set<string>>(new Set());
  const pendingOpenPanelAfterEventRef = useRef<'market' | 'outing' | null>(null);
  const [dismissedReportDate, setDismissedReportDate] = useState<string | null>(
    () => loadGameState().lastDailyReport?.dateLabel ?? null
  );
  const hasUnseenDailyReport =
    game.lastDailyReport !== null && game.lastDailyReport.dateLabel !== dismissedReportDate;
  const activeLevelUp =
    activePanel === null && !hasUnseenDailyReport && pendingOffer === null
      ? (game.pendingLevelUp ?? null)
      : null;
  const activeLevelUpRef = useRef(activeLevelUp);
  activeLevelUpRef.current = activeLevelUp;
  const activeMonthlyReport =
    activePanel === null && !hasUnseenDailyReport && pendingOffer === null && activeLevelUp === null
      ? (game.pendingMonthlyReport ?? null)
      : null;
  const activeMonthlyReportRef = useRef(activeMonthlyReport);
  activeMonthlyReportRef.current = activeMonthlyReport;
  const activeExpeditionReport =
    activePanel === null &&
    !hasUnseenDailyReport &&
    pendingOffer === null &&
    activeLevelUp === null &&
    activeMonthlyReport === null &&
    activeEvent === null
      ? (game.pendingExpeditionReports?.[0] ?? null)
      : null;
  const activeExpeditionReportRef = useRef(activeExpeditionReport);
  activeExpeditionReportRef.current = activeExpeditionReport;
  const [boardScale, setBoardScale] = useState(1);
  const [shelfSales, setShelfSales] = useState<ShelfSaleEffect[]>([]);

  const viewportRef = useRef<HTMLElement | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const exploreTimerRef = useRef<number | null>(null);
  const visitTimersRef = useRef<number[]>([]);
  const visitIdRef = useRef(0);
  const saleEffectIdRef = useRef(0);
  const visitActiveRef = useRef(false);
  const soundRef = useRef(game.soundEnabled ?? true);
  soundRef.current = game.soundEnabled ?? true;

  const isNightBgm = getTimePhase(game.timeMinutes) === 'night';
  const isReportOpen = activePanel === 'daily_report';
  const isLevelUpOpen = activeLevelUp !== null;
  const isMonthlyMeetingOpen = activeMonthlyReport !== null;
  const reportBgmTrack: 0 | 1 | null =
    isLevelUpOpen || (isMonthlyMeetingOpen && activeMonthlyReport?.goalCleared)
      ? 1
      : isReportOpen || isMonthlyMeetingOpen
        ? 0
        : null;

  const bgmStateRef = useRef({
    enabled: game.bgmEnabled ?? true,
    volume: game.bgmVolume ?? 0.5,
    isNight: isNightBgm,
    reportTrack: reportBgmTrack,
  });
  bgmStateRef.current = {
    enabled: game.bgmEnabled ?? true,
    volume: game.bgmVolume ?? 0.5,
    isNight: isNightBgm,
    reportTrack: reportBgmTrack,
  };

  useEffect(() => {
    return () => {
      ReportBGM.stop();
    };
  }, []);

  useEffect(() => {
    setSaleSfxPattern(game.saleSfxPattern ?? 1);
  }, [game.saleSfxPattern]);

  useEffect(() => {
    syncBgm(game.bgmEnabled ?? true, game.bgmVolume ?? 0.5, isNightBgm, reportBgmTrack !== null);
  }, [game.bgmEnabled, game.bgmVolume, isNightBgm, reportBgmTrack]);

  useEffect(() => {
    if (reportBgmTrack === null || !(game.bgmEnabled ?? true)) {
      ReportBGM.stop();
      return;
    }
    ReportBGM.setVolume(bgmStateRef.current.volume);
    ReportBGM.play(reportBgmTrack);
    return () => {
      ReportBGM.stop();
    };
  }, [reportBgmTrack, game.bgmEnabled]);

  const triggerShelfSaleEffects = useCallback(
    (items: Array<{ itemId: number; qty: number; subtotal: number }>) => {
      if (items.length === 0) return;
      playSfx('sale', soundRef.current);
      const batch = items.map((it) => ({
        effectId: ++saleEffectIdRef.current,
        itemId: it.itemId,
        qty: it.qty,
        subtotal: it.subtotal,
      }));
      const ids = new Set(batch.map((b) => b.effectId));
      setShelfSales((prev) => [...prev, ...batch]);
      window.setTimeout(() => {
        setShelfSales((prev) => prev.filter((e) => !ids.has(e.effectId)));
      }, 1100);
    },
    []
  );

  const clearReturnTimer = useCallback(() => {
    if (returnTimerRef.current !== null) {
      window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
    if (exploreTimerRef.current !== null) {
      window.clearTimeout(exploreTimerRef.current);
      exploreTimerRef.current = null;
    }
  }, []);

  const clearVisitTimers = useCallback(() => {
    visitTimersRef.current.forEach((id) => window.clearTimeout(id));
    visitTimersRef.current = [];
  }, []);

  const scheduleCloseOverlay = useCallback((delayMs: number) => {
    if (returnTimerRef.current !== null) {
      window.clearTimeout(returnTimerRef.current);
    }
    returnTimerRef.current = window.setTimeout(() => {
      setActivePanel((prev) =>
        prev === 'animals_scene' || prev === 'cave_scene' ? null : prev
      );
      setAmbientLabel(null);
      setActiveExploration(null);
      returnTimerRef.current = null;
    }, delayMs);
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const BOARD_W = 920;
    const BOARD_H = 690;
    const updateScale = () => {
      const availW = Math.max(240, el.clientWidth - 4);
      const availH = Math.max(180, el.clientHeight - 4);
      const nextScale = Math.min(availW / BOARD_W, availH / BOARD_H, 1.5);
      setBoardScale(Number(nextScale.toFixed(4)));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => {
    clearReturnTimer();
    clearVisitTimers();
  }, [clearReturnTimer, clearVisitTimers]);

  useEffect(() => {
    saveGameState(game);
  }, [game]);

  // Keep a live rolling feed of the latest events/messages
  useEffect(() => {
    if (!game.townMessage) return;
    setActivityLog((prev) => {
      if (prev[0] === game.townMessage) return prev;
      return [game.townMessage, ...prev].slice(0, 12);
    });
  }, [game.townMessage]);

  useEffect(() => {
    document.body.dataset.state = game.isRunning ? 'playing' : 'idle';
  }, [game.isRunning]);

  // Real-time spec clock (08:00-10:00 morning -> 10:00-18:00 open -> 18:00 pause -> 18:00-24:00 night -> 24:00 settlement)
  useEffect(() => {
    if (!game.isRunning) {
      clearVisitTimers();
      visitActiveRef.current = false;
      setVisit(null);
      return;
    }

    const tickMs =
      game.speed === 4 ? 95 : game.speed === 3 ? 175 : game.speed === 2 ? 320 : 620;
    const clockTimer = window.setInterval(() => {
      if (
        pendingOfferRef.current ||
        activeLevelUpRef.current ||
        activeMonthlyReportRef.current ||
        activeEventRef.current ||
        activeExpeditionReportRef.current
      ) {
        return; // Pause clock while negotiating, leveling up, in meeting, in a choice event, or reviewing expedition return
      }
      const openPanel = activePanelRef.current;
      if (openPanel && openPanel !== 'animals_scene' && openPanel !== 'cave_scene') {
        return; // Pause clock while using market, outing, explore, or other action panels
      }

      let currentPhase: 'morning' | 'open' | 'night' = 'morning';
      let dayEnded = false;
      setGame((prev) => {
        const res = advanceClockTick(prev, 10);
        currentPhase = getTimePhase(res.nextState.timeMinutes);
        if (res.event === 'day_end') {
          dayEnded = true;
          return res.nextState;
        }
        const rndEvt = rollNightOrDayRandomEvent(res.nextState, currentPhase);
        return rndEvt ?? res.nextState;
      });
      window.setTimeout(() => {
        if (dayEnded) {
          clearReturnTimer();
          setAmbientLabel(null);
          setActiveExploration(null);
          setActivePanel('daily_report');
        }
      }, 0);

      // Customers ONLY visit during open hours (10:00 - 17:59)
      // Always simulate customer wave even if the counter animation is still running so foot traffic stays bustling
      if (
        !activeLevelUpRef.current &&
        !activeEventRef.current &&
        !activeExpeditionReportRef.current &&
        !pendingOfferRef.current
      ) {
        let waveRef: ReturnType<typeof simulateCustomerWave> | null = null;
        setGame((prev) => {
          if (getTimePhase(prev.timeMinutes) !== 'open') return prev;
          const wave = simulateCustomerWave(prev);
          waveRef = wave;
          return wave.nextState;
        });

        window.setTimeout(() => {
          const wave = waveRef;
          if (!wave || currentPhase !== 'open') return;

          if (wave.allSoldItems.length > 0) {
            triggerShelfSaleEffects(wave.allSoldItems);
          }

          const outcome = wave.featuredOutcome;
          if (!outcome) return;

          const pace =
            game.speed === 4 ? 0.24 : game.speed === 3 ? 0.36 : game.speed === 2 ? 0.58 : 1;

          // Manual negotiation pause (always show immediately)
          if (wave.pendingOffer) {
            clearVisitTimers();
            visitActiveRef.current = true;
            const vid = ++visitIdRef.current;
            setPendingOffer(wave.pendingOffer);
            setVisit({
              id: vid,
              phase: 'talking',
              customerType: outcome.customerType,
              isWealthy: outcome.isWealthy,
              tintFilter: CUSTOMER_TINTS[outcome.customerType],
              mugiLine: 'いらっしゃいませ！',
              customerLine: `${outcome.soldItemName}を${outcome.soldQty}個、${outcome.earnedGold.toLocaleString()}Gでどう？`,
              earnedGold: null,
            });
            return;
          }

          if (visitActiveRef.current) return;
          visitActiveRef.current = true;
          const vid = ++visitIdRef.current;

          setVisit({
            id: vid,
            phase: 'entering',
            customerType: outcome.customerType,
            isWealthy: outcome.isWealthy,
            tintFilter: CUSTOMER_TINTS[outcome.customerType],
            mugiLine: 'いらっしゃいませ！',
            customerLine: null,
            earnedGold: null,
          });

          const t1 = window.setTimeout(() => {
            setVisit((curr) =>
              curr && curr.id === vid
                ? {
                    ...curr,
                    phase: outcome.bought ? 'bought' : 'talking',
                    customerLine: outcome.bought
                      ? `${outcome.soldItemName}を${outcome.soldQty}個ください！`
                      : 'ふむふむ、また見に来るよ',
                    mugiLine: outcome.bought
                      ? `まいどあり！${outcome.earnedGold.toLocaleString()}Gです！`
                      : 'ごゆっくりどうぞ！',
                    earnedGold: outcome.bought ? outcome.earnedGold : null,
                  }
                : curr
            );
          }, Math.round(280 * pace));

          const t2 = window.setTimeout(() => {
            setVisit((curr) =>
              curr && curr.id === vid
                ? { ...curr, phase: 'leaving', mugiLine: 'またお越しください！', customerLine: null, earnedGold: null }
                : curr
            );
          }, Math.round(920 * pace));

          const t3 = window.setTimeout(() => {
            setVisit((curr) => (curr && curr.id === vid ? null : curr));
            visitActiveRef.current = false;
          }, Math.round(1250 * pace));

          visitTimersRef.current = [t1, t2, t3];
        }, 0);
      }
    }, tickMs);

    return () => {
      window.clearInterval(clockTimer);
      clearVisitTimers();
      visitActiveRef.current = false;
    };
  }, [game.isRunning, game.speed, clearVisitTimers]);

  // Open daily_report whenever a new day's report arrives (before any morning events/modals)
  useEffect(() => {
    if (hasUnseenDailyReport && activePanel !== 'daily_report') {
      clearReturnTimer();
      setAmbientLabel(null);
      setActiveExploration(null);
      setActivePanel('daily_report');
    }
  }, [hasUnseenDailyReport, activePanel, clearReturnTimer]);

  const closeOverlayPanel = useCallback(() => {
    playSfx('close', soundRef.current);
    if (activePanelRef.current === 'daily_report' && game.lastDailyReport) {
      setDismissedReportDate(game.lastDailyReport.dateLabel);
    }
    setActivePanel(null);
  }, [game.lastDailyReport]);

  // Trigger interactive dialogue & Yes/No choice events on special days / milestones
  useEffect(() => {
    if (
      activePanel !== null ||
      hasUnseenDailyReport ||
      pendingOffer !== null ||
      activeLevelUp !== null ||
      activeEvent !== null ||
      (game.pendingExpeditionReports?.length ?? 0) > 0
    ) {
      return;
    }
    const evt = detectSpecialEvent(game, seenEventKeysRef.current);
    if (evt) {
      seenEventKeysRef.current.add(evt.id);
      playSfx('action', soundRef.current);
      setActiveEvent(evt);
    }
  }, [
    game.year,
    game.month,
    game.day,
    game.timeMinutes,
    game.gold,
    game.bankDeposit,
    game.debt,
    game.debtPaidOff,
    game.hasLotteryTicket,
    game.newspaperSubscribed,
    game.isRunning,
    activePanel,
    hasUnseenDailyReport,
    pendingOffer,
    activeLevelUp,
    activeEvent,
    game.pendingExpeditionReports?.length,
  ]);

  const handleChooseEvent = useCallback((answer: 'yes' | 'no', selectedQty?: number) => {
    const evt = activeEventRef.current;
    if (!evt) return;
    let nextOpenPanel: 'market' | 'outing' | null = null;
    let sfxKind: 'coin' | 'alchemy_ok' | 'action' | 'cursor' = 'cursor';
    setGame((prev) => {
      const outcome = answer === 'yes' ? evt.onYes(prev, selectedQty) : evt.onNo(prev);
      nextOpenPanel = outcome.openPanel ?? null;
      sfxKind = outcome.sfx ?? 'cursor';
      return outcome.nextState;
    });
    window.setTimeout(() => {
      playSfx(sfxKind, soundRef.current);
      pendingOpenPanelAfterEventRef.current = nextOpenPanel;
    }, 0);
  }, []);

  const handleFinishEvent = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setActiveEvent(null);
    const openNext = pendingOpenPanelAfterEventRef.current;
    pendingOpenPanelAfterEventRef.current = null;
    if (openNext) {
      setActivePanel(openNext);
    }
  }, []);

  const handleExpeditionInstruct = useCallback((instruction: ExpeditionInstruction) => {
    const rpt = activeExpeditionReportRef.current;
    if (!rpt) return;
    const explorerName = rpt.explorer === 'firu' ? 'フィル' : 'シオ';
    if (instruction.type === 'repeat' || instruction.type === 'custom') {
      const targetAreaId = instruction.type === 'repeat' ? rpt.areaId : instruction.areaId;
      const targetDropKey = instruction.type === 'repeat' ? rpt.targetDropKey : instruction.targetDropKey;
      setGame((prev) => {
        const beforeMission = rpt.explorer === 'firu' ? prev.firuMission : prev.sioMission;
        const next = dispatchExploration(prev, rpt.explorer, targetAreaId, targetDropKey);
        const afterMission = rpt.explorer === 'firu' ? next.firuMission : next.sioMission;
        if (!beforeMission && !afterMission) {
          playSfx('cursor', soundRef.current);
          return {
            ...prev,
            townMessage: `資金不足のため、${explorerName}の探索継続は自動的にキャンセルしました。`,
          };
        }
        playSfx('action', soundRef.current);
        return next;
      });
    } else {
      playSfx('cursor', soundRef.current);
      setGame((prev) => ({
        ...prev,
        townMessage: `${explorerName}は待機中。いつでも探索を指示できます。`,
      }));
    }
  }, []);

  const handleCloseLevelUp = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, pendingLevelUp: null }));
  }, []);

  const handleFinishExpeditionReport = useCallback(() => {
    const rpt = activeExpeditionReportRef.current;
    if (!rpt) return;
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({
      ...prev,
      pendingExpeditionReports: (prev.pendingExpeditionReports ?? []).filter((r) => r.id !== rpt.id),
    }));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activePanel !== null && !activeEventRef.current) {
        clearReturnTimer();
        setAmbientLabel(null);
        setActiveExploration(null);
        closeOverlayPanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, clearReturnTimer, closeOverlayPanel]);

  const handleToggleProceed = useCallback(() => {
    playSfx('action', soundRef.current);
    ensureBgmStarted();
    setGame((prev) => ({ ...prev, isRunning: !prev.isRunning }));
  }, []);

  const handleOpenPanel = useCallback(
    (panel: PanelModalId) => {
      playSfx(activePanelRef.current === panel ? 'close' : 'open', soundRef.current);
      clearReturnTimer();
      setAmbientLabel(null);
      setActiveExploration(null);
      if (panel === 'settings') {
        setSettingsInitialTab('settings');
      }
      setActivePanel((prev) => (prev === panel ? null : panel));
    },
    [clearReturnTimer]
  );

  const handleChangeTownView = useCallback(
    (view: BottomViewMode) => {
      playSfx('cursor', soundRef.current);
      clearReturnTimer();
      setAmbientLabel(null);
      setActiveExploration(null);
      if (view === 'town') {
        closeOverlayPanel();
        return;
      }
      setActivePanel(view as PanelModalId);
      if (view === 'animals_scene' || view === 'cave_scene') {
        scheduleCloseOverlay(4000);
      }
    },
    [clearReturnTimer, closeOverlayPanel, scheduleCloseOverlay]
  );

  const handleSelectShelf = useCallback((slotIndex: number) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, selectedShelfIndex: slotIndex }));
  }, []);

  const handleOpenWarehouseForSlot = useCallback(
    (slotIndex: number) => {
      playSfx('cursor', soundRef.current);
      clearReturnTimer();
      setTargetShelfSlot(slotIndex);
      setActivePanel('warehouse');
    },
    [clearReturnTimer]
  );

  const handlePlaceOnShelf = useCallback((slotIndex: number, itemId: number) => {
    playSfx('action', soundRef.current);
    setGame((prev) => placeItemOnShelf(prev, slotIndex, itemId));
  }, []);

  const handleRemoveFromShelf = useCallback((slotIndex: number) => {
    playSfx('action', soundRef.current);
    setGame((prev) => removeItemFromShelf(prev, slotIndex));
  }, []);

  const handleSwapShelfSlots = useCallback((fromIndex: number, toIndex: number) => {
    playSfx('action', soundRef.current);
    setGame((prev) => swapShelfSlots(prev, fromIndex, toIndex));
  }, []);

  const handleAutoReplaceSoldOut = useCallback((mode: ShelfArrangeMode = 'soldout') => {
    playSfx('action', soundRef.current);
    setGame((prev) => autoReplaceSoldOutShelves(prev, mode));
  }, []);

  const handleClearAllShelves = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => clearAllShelves(prev));
  }, []);

  const handleTidyShelves = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => tidyShelves(prev));
  }, []);

  const handleBuyFromMarket = useCallback((itemId: number, qty: number) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => buyFromMarket(prev, itemId, qty));
  }, []);

  const handleBuyAllFromMarket = useCallback((itemIds: number[], qtyPerItem: number | 'max') => {
    setGame((prev) => {
      const next = buyAllFromMarket(prev, itemIds, qtyPerItem);
      playSfx(next.gold < prev.gold ? 'coin' : 'error', soundRef.current);
      return next;
    });
  }, []);

  const handleBuyFromEncyclopedia = useCallback((itemId: number, qty: number | 'max') => {
    setGame((prev) => {
      const next = buyFromEncyclopedia(prev, itemId, qty);
      playSfx(next.gold < prev.gold ? 'coin' : 'error', soundRef.current);
      return next;
    });
  }, []);

  const handleRest = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => restAtShop(prev));
    clearReturnTimer();
    setActivePanel('daily_report');
  }, [clearReturnTimer]);

  const handleDeposit = useCallback((amount: number) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => depositToBank(prev, amount));
  }, []);

  const handleWithdraw = useCallback((amount: number) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => withdrawFromBank(prev, amount));
  }, []);

  const handleRepayDebt = useCallback((amount: number) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => repayDebt(prev, amount));
  }, []);

  const handleInvest = useCallback((amount: number) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => investInTown(prev, amount));
  }, []);

  const handleExpandShelf = useCallback(() => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => expandShelf(prev));
  }, []);

  const handleExpandInventory = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => expandInventory(prev));
  }, []);

  const handleExpandItemTypes = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => expandItemTypes(prev));
  }, []);

  const handleExpandAutoProcessSlotCap = useCallback((slotIndex: number) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => expandAutoProcessSlotCap(prev, slotIndex));
  }, []);

  const handleCleanDirt = useCallback(() => {
    playSfx('clean', soundRef.current);
    setGame((prev) => cleanShopDirt(prev));
  }, []);

  const handleRemoveEmptyInventorySlot = useCallback((itemId: number) => {
    playSfx('action', soundRef.current);
    setGame((prev) => removeEmptyInventorySlot(prev, itemId));
  }, []);

  const handleBuyAnimal = useCallback((animalId: AnimalId) => {
    playSfx('animal', soundRef.current);
    setGame((prev) => buyAnimal(prev, animalId));
  }, []);

  const handleExplore = useCallback(
    (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => {
      clearReturnTimer();
      const area =
        SPEC_EXPLORATION_TABLES[explorer].find((a) => a.id === areaId) ??
        SPEC_EXPLORATION_TABLES[explorer][0];
      const name = explorer === 'firu' ? 'フィル' : 'シオ';
      playSfx('explore_depart', soundRef.current);

      setGame((prev) => dispatchExploration(prev, explorer, areaId, targetDropKey));

      // Show animated departure in cave scene, then return to town (items arrive after 1-4 days!)
      setAmbientLabel(`${name}が「${area.name}」へ出発！`);
      setActiveExploration({
        explorer,
        areaName: area.name,
        phase: 'searching',
        line: `${name}「${area.name}へ行ってくるよ！帰還を待っててね！」`,
        newlyDiscovered: false,
      });
      setActivePanel('cave_scene');
      scheduleCloseOverlay(3200);
    },
    [clearReturnTimer, scheduleCloseOverlay]
  );

  const handleSelectProcessItem = useCallback((itemId: number) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, selectedProcessItemId: itemId }));
  }, []);

  const handleOpenProcessForItem = useCallback(
    (itemId: number) => {
      playSfx('cursor', soundRef.current);
      clearReturnTimer();
      setAmbientLabel(null);
      setActiveExploration(null);
      setGame((prev) => ({ ...prev, selectedProcessItemId: itemId }));
      setActivePanel('process');
    },
    [clearReturnTimer]
  );

  const handleConfirmProcess = useCallback((itemId: number) => {
    setGame((prev) => {
      const { nextState, succeeded } = performProcessing(prev, itemId);
      playSfx(succeeded ? 'alchemy_ok' : 'alchemy_fail', soundRef.current);
      return nextState;
    });
  }, []);

  const handleCycleProcessNext = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => {
      const list = getOwnedProcessableItems(prev);
      if (list.length === 0) return prev;
      const idx = list.findIndex((it) => it.id === prev.selectedProcessItemId);
      const next = list[(idx + 1) % list.length];
      return { ...prev, selectedProcessItemId: next.id };
    });
  }, []);

  const handleChangeBatchSize = useCallback((size: ProcessBatchSize) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, processBatchSize: size }));
  }, []);

  const handleAcceptOffer = useCallback(() => {
    const offer = pendingOfferRef.current;
    if (!offer) return;
    triggerShelfSaleEffects(offer.cart);
    setGame((prev) => finalizeOfferSale(prev, offer));
    setPendingOffer(null);
    setVisit((curr) =>
      curr
        ? {
            ...curr,
            phase: 'bought',
            mugiLine: `まいどあり！${offer.offerTotal.toLocaleString()}Gです！`,
            customerLine: 'ありがとう！',
            earnedGold: offer.offerTotal,
          }
        : null
    );
    window.setTimeout(() => {
      setVisit(null);
      visitActiveRef.current = false;
    }, 1200);
  }, []);

  const handleNegotiateOffer = useCallback(() => {
    const offer = pendingOfferRef.current;
    if (!offer) return;
    let nextOfferRes: PendingOffer | null = offer;
    let ok = false;
    setGame((prev) => {
      const res = attemptOfferNegotiation(prev, offer);
      nextOfferRes = res.nextOffer;
      ok = res.succeeded;
      playSfx(res.succeeded ? 'alchemy_ok' : 'alchemy_fail', soundRef.current);
      return res.nextState;
    });
    window.setTimeout(() => {
      if (!nextOfferRes) {
        setPendingOffer(null);
        setVisit((curr) =>
          curr
            ? { ...curr, phase: 'leaving', mugiLine: 'あっ、待って…！', customerLine: '高すぎるよ！' }
            : null
        );
        window.setTimeout(() => {
          setVisit(null);
          visitActiveRef.current = false;
        }, 1000);
      } else {
        setPendingOffer(nextOfferRes);
        if (ok) {
          setVisit((curr) =>
            curr
              ? {
                  ...curr,
                  mugiLine: `${nextOfferRes!.offerTotal.toLocaleString()}Gでいかがですか？`,
                  customerLine: 'むむ…それなら考えるよ！',
                }
              : null
          );
        }
      }
    }, 0);
  }, []);

  const handleDeclineOffer = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setPendingOffer(null);
    setVisit(null);
    visitActiveRef.current = false;
  }, []);

  const handleUseItem = useCallback((itemId: number) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => useInventoryItem(prev, itemId));
  }, []);

  const handleDiscardItem = useCallback((itemId: number, qty: number | 'all') => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => discardInventoryItem(prev, itemId, qty));
  }, []);

  const handleInheritLovePiece = useCallback((itemId: number) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => inheritToLovePiece(prev, itemId));
  }, []);

  const handleToggleAnimalActive = useCallback((animalId: AnimalId) => {
    playSfx('animal', soundRef.current);
    setGame((prev) => toggleAnimalActive(prev, animalId));
  }, []);

  const handleChangeAnimalProdMode = useCallback((mode: AnimalProductionMode) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({
      ...prev,
      animalProductionMode: mode,
      townMessage: `動物の毎朝生産量を「${mode === 'low' ? '少なめ(1個)' : mode === 'max' ? '多め(3個)' : '通常(1〜3個)'}」に設定しました。`,
    }));
  }, []);

  const handleSetRuveruTask = useCallback((task: RuveruTask) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => setRuveruTask(prev, task));
  }, []);

  const handleBuyLottery = useCallback(() => {
    playSfx('coin', soundRef.current);
    setGame((prev) => buyLotteryTicket(prev));
  }, []);

  const handleCancelNewspaper = useCallback(() => {
    setGame((prev) => {
      if (!canCancelNewspaper(prev)) return prev;
      playSfx('cursor', soundRef.current);
      return cancelNewspaper(prev);
    });
  }, []);

  const handleToggleManualNegotiation = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, manualNegotiation: !prev.manualNegotiation }));
  }, []);

  const handleCycleAutoRestock = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => {
      const idx = AUTO_RESTOCK_LIMIT_STEPS.findIndex((v) => v > prev.autoRestockLimit);
      const next = idx === -1 ? 0 : AUTO_RESTOCK_LIMIT_STEPS[idx];
      return {
        ...prev,
        autoRestockLimit: next,
        autoRestockItemLimits: {},
        autoRestockItems: {},
        townMessage:
          next <= 0
            ? '全商品の自動仕入れを一括で OFF にしました。'
            : `全商品の自動仕入れ上限を一括で ${next}個 に設定しました。`,
      };
    });
  }, []);

  const handleSetAutoRestockLimit = useCallback((limit: number) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({
      ...prev,
      autoRestockLimit: limit,
      autoRestockItemLimits: {},
      autoRestockItems: {},
      townMessage:
        limit <= 0
          ? '毎朝の自動仕入れを一括 OFF にしました。'
          : limit >= 999
            ? '毎朝の自動仕入れ数を「最大（買えるだけ）」に設定しました。'
            : `毎朝の自動仕入れ数を一律 ${limit}個 に設定しました。`,
    }));
  }, []);

  const handleToggleItemAutoRestock = useCallback(
    (itemId: number, mode: 'cycle' | 'inc' | 'dec' = 'cycle') => {
      setGame((prev) => {
        if (!canItemAutoRestock(prev, itemId)) return prev;
        playSfx('cursor', soundRef.current);
        return toggleItemAutoRestock(prev, itemId, mode);
      });
    },
    []
  );

  const handleToggleStrictProcess = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, strictProcessUnlock: !prev.strictProcessUnlock }));
  }, []);

  const handleCancelExploration = useCallback((explorer: ExplorerId) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => cancelExploration(prev, explorer));
  }, []);

  const handleToggleSpeed = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({
      ...prev,
      speed: prev.speed === 1 ? 2 : prev.speed === 2 ? 3 : prev.speed === 3 ? 4 : 1,
    }));
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !soundRef.current;
    soundRef.current = next;
    if (next) {
      playSfx('action', true);
    }
    setGame((prev) => ({ ...prev, soundEnabled: next }));
  }, []);

  const handleSelectSaleSfxPattern = useCallback((patternId: SaleSfxPatternId) => {
    setSaleSfxPattern(patternId);
    playSaleSfxPreview(patternId);
    setGame((prev) => ({
      ...prev,
      saleSfxPattern: patternId,
      townMessage: `商品売却の効果音をパターン${patternId}に変更しました！`,
    }));
  }, []);

  const handleToggleBgm = useCallback(() => {
    playSfx('cursor', soundRef.current);
    const cur = bgmStateRef.current;
    const nextEnabled = !cur.enabled;
    const vol = Number.isFinite(cur.volume) ? Math.min(1, Math.max(0, cur.volume)) : 0.5;
    bgmStateRef.current = { ...cur, enabled: nextEnabled, volume: vol };
    // Apply synchronously inside the click gesture so AudioContext resumes/stops immediately
    if (nextEnabled) {
      if (cur.reportTrack !== null) {
        syncBgm(false, vol, cur.isNight, true);
        ReportBGM.setVolume(vol);
        ReportBGM.play(cur.reportTrack);
      } else {
        ReportBGM.stop();
        syncBgm(true, vol, cur.isNight, false);
      }
    } else {
      syncBgm(false, vol, cur.isNight, true);
      ReportBGM.stop();
    }
    setGame((prev) => ({ ...prev, bgmEnabled: nextEnabled }));
  }, []);

  const handleChangeBgmVolume = useCallback((volume: number) => {
    const clamped = Number.isFinite(volume)
      ? Math.min(1, Math.max(0, Math.round(volume * 100) / 100))
      : 0.5;
    const cur = bgmStateRef.current;
    bgmStateRef.current = { ...cur, volume: clamped };
    // Apply synchronously with zero lag while dragging the slider
    syncBgm(cur.enabled, clamped, cur.isNight, cur.reportTrack !== null);
    ReportBGM.setVolume(cur.enabled ? clamped : 0);
    setGame((prev) => ({ ...prev, bgmVolume: clamped }));
  }, []);

  const handleOpenGoalInfo = useCallback(() => {
    playSfx('cursor', soundRef.current);
    clearReturnTimer();
    setAmbientLabel(null);
    setActiveExploration(null);
    setSettingsInitialTab('info');
    setActivePanel('settings');
  }, [clearReturnTimer]);

  const handleCompleteMonthlyMeeting = useCallback((policy: MonthlyPolicyId) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => completeMonthlyMeeting(prev, policy));
  }, []);

  const handleEquipWeapon = useCallback((explorer: ExplorerId, weaponId: number | null) => {
    playSfx('equip', soundRef.current);
    setGame((prev) => equipExplorerWeapon(prev, explorer, weaponId));
  }, []);

  const handleUseAdvExpItem = useCallback((explorer: ExplorerId, itemId: number) => {
    playSfx('exp_item', soundRef.current);
    setGame((prev) => useAdventurerExpItem(prev, explorer, itemId));
  }, []);

  const handleTrainExplorer = useCallback(
    (explorer: ExplorerId, courseId: TrainingCourseId) => {
      playSfx('exp_item', soundRef.current);
      setGame((prev) => dispatchTraining(prev, explorer, courseId));
    },
    []
  );

  const handleChallengeBoss = useCallback(
    (explorer: ExplorerId, areaId: string) => {
      playSfx('boss_depart', soundRef.current);
      setGame((prev) => dispatchBossChallenge(prev, explorer, areaId));
    },
    []
  );

  const handleExpandAutoProcessSlots = useCallback(() => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => expandAutoProcessSlots(prev));
  }, []);

  const handleToggleAutoProcessItem = useCallback((itemId: number) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => toggleAutoProcessItem(prev, itemId));
  }, []);

  const handleSetAutoProcessSlot = useCallback((slotIndex: number, itemId: number | null) => {
    playSfx(itemId === null ? 'close' : 'action', soundRef.current);
    setGame((prev) => setAutoProcessSlot(prev, slotIndex, itemId));
  }, []);

  const handleSetAutoProcessItemCount = useCallback((itemId: number, count: AutoProcessCount) => {
    playSfx('tab', soundRef.current);
    setGame((prev) => setAutoProcessItemCount(prev, itemId, count));
  }, []);

  const handleSetAllAutoProcessCounts = useCallback((count: AutoProcessCount) => {
    playSfx('action', soundRef.current);
    setGame((prev) => setAllAutoProcessCounts(prev, count));
  }, []);

  const handleStartTestPlay = useCallback(() => {
    playSfx('alchemy_ok', soundRef.current);
    const mid = createMidGameTestState();
    seenEventKeysRef.current.clear();
    pendingOpenPanelAfterEventRef.current = null;
    setDismissedReportDate(mid.lastDailyReport?.dateLabel ?? null);
    setActiveEvent(null);
    setPendingOffer(null);
    setActivePanel(null);
    saveGameState(mid);
    setGame(mid);
  }, []);

  const handleSaveSlot = useCallback((slot: SaveSlotId) => {
    const summary = saveToSlot(slot, game);
    if (summary) {
      playSfx('alchemy_ok', soundRef.current);
      setGame((prev) => ({
        ...prev,
        townMessage: `セーブスロット${slot}に保存しました！（${summary.dateLabel} / Lv${summary.level} / ${summary.gold.toLocaleString()}G）`,
      }));
    } else {
      playSfx('error', soundRef.current);
      setGame((prev) => ({
        ...prev,
        townMessage: `セーブスロット${slot}への保存に失敗しました。`,
      }));
    }
  }, [game]);

  const handleLoadSlot = useCallback((slot: SaveSlotId) => {
    const loaded = loadFromSaveSlot(slot);
    if (!loaded) {
      playSfx('error', soundRef.current);
      return;
    }
    playSfx('open', soundRef.current);
    clearReturnTimer();
    clearVisitTimers();
    visitActiveRef.current = false;
    setVisit(null);
    setAmbientLabel(null);
    setActiveExploration(null);
    seenEventKeysRef.current.clear();
    pendingOpenPanelAfterEventRef.current = null;
    setDismissedReportDate(loaded.lastDailyReport?.dateLabel ?? null);
    setActiveEvent(null);
    setPendingOffer(null);
    setActivePanel(null);
    setActivityLog([loaded.townMessage]);
    saveGameState(loaded);
    setGame(loaded);
  }, [clearReturnTimer, clearVisitTimers]);

  const handleDeleteSlot = useCallback((slot: SaveSlotId) => {
    deleteSaveSlot(slot);
    playSfx('close', soundRef.current);
    setGame((prev) => ({
      ...prev,
      townMessage: `セーブスロット${slot}のデータを削除しました。`,
    }));
  }, []);

  const handleResetGame = useCallback(() => {
    playSfx('close', soundRef.current);
    clearReturnTimer();
    clearVisitTimers();
    visitActiveRef.current = false;
    setVisit(null);
    setAmbientLabel(null);
    setActiveExploration(null);
    seenEventKeysRef.current.clear();
    pendingOpenPanelAfterEventRef.current = null;
    const fresh = resetAllGameData();
    setDismissedReportDate(null);
    setActiveEvent(null);
    setPendingOffer(null);
    setActivePanel(null);
    setActivityLog([fresh.townMessage]);
    saveGameState(fresh);
    setGame(fresh);
  }, [clearReturnTimer, clearVisitTimers]);

  return (
    <main
      ref={viewportRef}
      className="w-full h-screen overflow-hidden bg-[#24130a] flex items-center justify-center p-0.5"
    >
      <div
        style={{
          width: `${Math.round(920 * boardScale)}px`,
          height: `${Math.round(690 * boardScale)}px`,
        }}
        className="relative shrink-0"
      >
        <div
          style={{
            width: '920px',
            height: '690px',
            transform: `scale(${boardScale})`,
            transformOrigin: 'top left',
          }}
          className="relative bg-[#fdfaf5] p-[3px] flex flex-col shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
          data-testid="three-panel-board"
        >
          {/* Full-Board Unified Shop Screen (Commands Top-Left, Vitals Top-Right, Counter + 10 Shelves Main) */}
          <div className="w-full h-full min-h-0">
            <ShopPanel
              state={game}
              visit={visit}
              pendingOffer={pendingOffer}
              activePanel={activePanel}
              activityLog={activityLog}
              shelfSales={shelfSales}
              onToggleProceed={handleToggleProceed}
              onOpenPanel={handleOpenPanel}
              onAcceptOffer={handleAcceptOffer}
              onNegotiateOffer={handleNegotiateOffer}
              onDeclineOffer={handleDeclineOffer}
              onSelectShelf={handleSelectShelf}
              onSwapShelfSlots={handleSwapShelfSlots}
              onOpenWarehouseForSlot={handleOpenWarehouseForSlot}
              onPlaceOnShelf={handlePlaceOnShelf}
              onRemoveFromShelf={handleRemoveFromShelf}
              onRemoveEmptyInventorySlot={handleRemoveEmptyInventorySlot}
              onOpenProcessForItem={handleOpenProcessForItem}
              onUseItem={handleUseItem}
              onDiscardItem={handleDiscardItem}
              onAutoReplaceSoldOut={handleAutoReplaceSoldOut}
              onClearAllShelves={handleClearAllShelves}
              onTidyShelves={handleTidyShelves}
              onToggleItemAutoRestock={handleToggleItemAutoRestock}
              onCleanDirt={handleCleanDirt}
              onOpenGoalInfo={handleOpenGoalInfo}
            />
          </div>

          {/* On-Demand Overlay Panels: Spacious Window (97% x 96%) */}
          {activePanel !== null && (
            <div
              className="absolute inset-0 z-40 bg-black/58 flex items-center justify-center p-1.5"
              onClick={closeOverlayPanel}
            >
              <div
                className="w-[97%] h-[96%] min-h-0"
                onClick={(e) => e.stopPropagation()}
              >
                {activePanel === 'process' ? (
                  <AlchemyPanel
                    state={game}
                    onClose={() => setActivePanel(null)}
                    onSelectProcessItem={handleSelectProcessItem}
                    onChangeBatchSize={handleChangeBatchSize}
                    onConfirmProcess={handleConfirmProcess}
                    onCycleNext={handleCycleProcessNext}
                    onToggleAutoProcess={handleToggleAutoProcessItem}
                    onSetAutoProcessSlot={handleSetAutoProcessSlot}
                    onSetAutoProcessCount={handleSetAutoProcessItemCount}
                    onSetAllAutoProcessCounts={handleSetAllAutoProcessCounts}
                  />
                ) : (
                  <TownPanel
                    state={game}
                    viewMode={activePanel as BottomViewMode}
                    targetShelfSlot={targetShelfSlot}
                    ambientLabel={ambientLabel}
                    activeExploration={activeExploration}
                    initialSettingsTab={settingsInitialTab}
                    onToggleProceed={handleToggleProceed}
                    onCancelExploration={handleCancelExploration}
                    onChangeView={handleChangeTownView}
                    onBuyFromMarket={handleBuyFromMarket}
                    onBuyAllFromMarket={handleBuyAllFromMarket}
                    onBuyFromEncyclopedia={handleBuyFromEncyclopedia}
                    onPlaceOnShelf={handlePlaceOnShelf}
                    onUseItem={handleUseItem}
                    onDiscardItem={handleDiscardItem}
                    onRemoveEmptyInventorySlot={handleRemoveEmptyInventorySlot}
                    onInheritLovePiece={handleInheritLovePiece}
                    onRest={handleRest}
                    onDeposit={handleDeposit}
                    onWithdraw={handleWithdraw}
                    onRepayDebt={handleRepayDebt}
                    onInvest={handleInvest}
                    onBuyLottery={handleBuyLottery}
                    onCancelNewspaper={handleCancelNewspaper}
                    onExpandShelf={handleExpandShelf}
                    onExpandInventory={handleExpandInventory}
                    onExpandItemTypes={handleExpandItemTypes}
                    onExpandAutoProcessSlots={handleExpandAutoProcessSlots}
                    onExpandAutoProcessSlotCap={handleExpandAutoProcessSlotCap}
                    onCleanDirt={handleCleanDirt}
                    onBuyAnimal={handleBuyAnimal}
                    onToggleAnimalActive={handleToggleAnimalActive}
                    onChangeAnimalProdMode={handleChangeAnimalProdMode}
                    onExplore={handleExplore}
                    onEquipWeapon={handleEquipWeapon}
                    onUseAdvExpItem={handleUseAdvExpItem}
                    onTrainExplorer={handleTrainExplorer}
                    onChallengeBoss={handleChallengeBoss}
                    onToggleSpeed={handleToggleSpeed}
                    onToggleSound={handleToggleSound}
                    onSelectSaleSfxPattern={handleSelectSaleSfxPattern}
                    onToggleBgm={handleToggleBgm}
                    onChangeBgmVolume={handleChangeBgmVolume}
                    onChangeBatchSize={handleChangeBatchSize}
                    onToggleManualNegotiation={handleToggleManualNegotiation}
                    onCycleAutoRestock={handleCycleAutoRestock}
                    onSetAutoRestockLimit={handleSetAutoRestockLimit}
                    onSetRuveruTask={handleSetRuveruTask}
                    onStartTestPlay={handleStartTestPlay}
                    onSaveSlot={handleSaveSlot}
                    onLoadSlot={handleLoadSlot}
                    onDeleteSlot={handleDeleteSlot}
                    onResetGame={handleResetGame}
                  />
                )}
              </div>
            </div>
          )}
          {/* Protagonist Level-Up Report Modal (Dragon Quest style + Fanfare Song #2) */}
          {activeLevelUp !== null && (
            <LevelUpModal report={activeLevelUp} onClose={handleCloseLevelUp} />
          )}

          {/* Monthly / Interim Management Meeting Modal (Full-body Tico & Ruveru + Analysis + Goals) */}
          {activeMonthlyReport !== null && (
            <MonthlyMeetingModal
              report={activeMonthlyReport}
              state={game}
              onComplete={handleCompleteMonthlyMeeting}
            />
          )}

          {/* Expedition Return Report & Instruction Modal */}
          {activeExpeditionReport !== null && (
            <ExpeditionReportModal
              report={activeExpeditionReport}
              state={game}
              onInstruct={handleExpeditionInstruct}
              onFinish={handleFinishExpeditionReport}
            />
          )}

          {/* Interactive Dialogue & Yes/No Choice Modal (pauses progression until player decides) */}
          {activeEvent !== null && activePanel === null && !hasUnseenDailyReport && (
            <EventChoiceModal
              event={activeEvent}
              onChoose={handleChooseEvent}
              onFinish={handleFinishEvent}
            />
          )}
        </div>
      </div>
    </main>
  );
}
