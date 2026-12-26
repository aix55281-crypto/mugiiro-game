import { useCallback, useEffect, useRef, useState } from 'react';
import { AlchemyPanel } from './components/AlchemyPanel';
import { CustomerVisit, PanelModalId, ShelfSaleEffect, ShopPanel } from './components/ShopPanel';
import { ActiveExploration, BottomViewMode, TownPanel } from './components/TownPanel';
import {
  AnimalId,
  AnimalProductionMode,
  createInitialGameState,
  ExplorerId,
  GameState,
  ProcessBatchSize,
  RuveruTask,
} from './game/gameData';
import {
  advanceClockTick,
  attemptOfferNegotiation,
  autoReplaceSoldOutShelves,
  buyAnimal,
  buyFromMarket,
  buyLotteryTicket,
  cancelExploration,
  cleanShopDirt,
  clearAllShelves,
  depositToBank,
  dispatchExploration,
  expandInventory,
  expandShelf,
  finalizeOfferSale,
  getOwnedProcessableItems,
  getTimePhase,
  inheritToLovePiece,
  investInTown,
  loadGameState,
  PendingOffer,
  performProcessing,
  placeItemOnShelf,
  removeItemFromShelf,
  repayDebt,
  restAtShop,
  rollNightOrDayRandomEvent,
  runExploration,
  saveGameState,
  setRuveruTask,
  simulateCustomerTick,
  toggleAnimalActive,
  toggleItemAutoRestock,
  toggleNewspaper,
  useInventoryItem,
  withdrawFromBank,
} from './game/gameEngine';
import { SPEC_EXPLORATION_TABLES } from './game/specCatalog';
import { playSfx } from './game/sfx';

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
  const activePanelRef = useRef<PanelModalId | null>(null);
  activePanelRef.current = activePanel;
  const [targetShelfSlot, setTargetShelfSlot] = useState<number>(0);
  const [ambientLabel, setAmbientLabel] = useState<string | null>(null);
  const [activeExploration, setActiveExploration] = useState<ActiveExploration | null>(null);
  const [visit, setVisit] = useState<CustomerVisit | null>(null);
  const [pendingOffer, setPendingOffer] = useState<PendingOffer | null>(null);
  const pendingOfferRef = useRef<PendingOffer | null>(null);
  pendingOfferRef.current = pendingOffer;
  const [boardScale, setBoardScale] = useState(1);
  const [shelfSales, setShelfSales] = useState<ShelfSaleEffect[]>([]);

  const viewportRef = useRef<HTMLElement | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const exploreTimerRef = useRef<number | null>(null);
  const visitTimersRef = useRef<number[]>([]);
  const visitIdRef = useRef(0);
  const saleEffectIdRef = useRef(0);
  const visitActiveRef = useRef(false);
  const soundRef = useRef(game.soundEnabled);
  soundRef.current = game.soundEnabled;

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

    const tickMs = game.speed === 2 ? 320 : 620;
    const clockTimer = window.setInterval(() => {
      if (pendingOfferRef.current) return; // Pause clock while negotiating with a customer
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
      if (!visitActiveRef.current) {
        let outcomeRef: ReturnType<typeof simulateCustomerTick> | null = null;
        setGame((prev) => {
          if (getTimePhase(prev.timeMinutes) !== 'open') return prev;
          const outcome = simulateCustomerTick(prev);
          outcomeRef = outcome;
          return outcome.nextState;
        });

        window.setTimeout(() => {
          const outcome = outcomeRef;
          if (!outcome || !outcome.arrived || currentPhase !== 'open') return;
          visitActiveRef.current = true;
          const vid = ++visitIdRef.current;
          const pace = game.speed === 2 ? 0.58 : 1;

          // Manual negotiation pause
          if (outcome.pendingOffer) {
            setPendingOffer(outcome.pendingOffer);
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
            if (outcome.bought && outcome.soldItems && outcome.soldItems.length > 0) {
              triggerShelfSaleEffects(outcome.soldItems);
            }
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
          }, Math.round(520 * pace));

          const t2 = window.setTimeout(() => {
            setVisit((curr) =>
              curr && curr.id === vid
                ? { ...curr, phase: 'leaving', mugiLine: 'またお越しください！', customerLine: null, earnedGold: null }
                : curr
            );
          }, Math.round(1900 * pace));

          const t3 = window.setTimeout(() => {
            setVisit((curr) => (curr && curr.id === vid ? null : curr));
            visitActiveRef.current = false;
          }, Math.round(2550 * pace));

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activePanel !== null) {
        clearReturnTimer();
        setAmbientLabel(null);
        setActiveExploration(null);
        setActivePanel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, clearReturnTimer]);

  const handleToggleProceed = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => ({ ...prev, isRunning: !prev.isRunning }));
  }, []);

  const handleOpenPanel = useCallback(
    (panel: PanelModalId) => {
      playSfx('cursor', soundRef.current);
      clearReturnTimer();
      setAmbientLabel(null);
      setActiveExploration(null);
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
        setActivePanel(null);
        return;
      }
      setActivePanel(view as PanelModalId);
      if (view === 'animals_scene' || view === 'cave_scene') {
        scheduleCloseOverlay(4000);
      }
    },
    [clearReturnTimer, scheduleCloseOverlay]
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

  const handleAutoReplaceSoldOut = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => autoReplaceSoldOutShelves(prev));
  }, []);

  const handleClearAllShelves = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => clearAllShelves(prev));
  }, []);

  const handleBuyFromMarket = useCallback((itemId: number, qty: number) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => buyFromMarket(prev, itemId, qty));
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

  const handleCleanDirt = useCallback(() => {
    playSfx('action', soundRef.current);
    setGame((prev) => cleanShopDirt(prev));
  }, []);

  const handleBuyAnimal = useCallback((animalId: AnimalId) => {
    playSfx('coin', soundRef.current);
    setGame((prev) => buyAnimal(prev, animalId));
  }, []);

  const handleExplore = useCallback(
    (explorer: ExplorerId, areaId: string, targetDropKey: string | null) => {
      clearReturnTimer();
      const area =
        SPEC_EXPLORATION_TABLES[explorer].find((a) => a.id === areaId) ??
        SPEC_EXPLORATION_TABLES[explorer][0];
      const name = explorer === 'firu' ? 'フィル' : 'シオ';
      playSfx('action', soundRef.current);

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

  const handleInheritLovePiece = useCallback((itemId: number) => {
    playSfx('alchemy_ok', soundRef.current);
    setGame((prev) => inheritToLovePiece(prev, itemId));
  }, []);

  const handleToggleAnimalActive = useCallback((animalId: AnimalId) => {
    playSfx('cursor', soundRef.current);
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

  const handleToggleNewspaper = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => toggleNewspaper(prev));
  }, []);

  const handleToggleManualNegotiation = useCallback(() => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => ({ ...prev, manualNegotiation: !prev.manualNegotiation }));
  }, []);

  const handleCycleAutoRestock = useCallback(() => {
    playSfx('cursor', soundRef.current);
    const steps = [0, 20, 50, 100, 200];
    setGame((prev) => {
      const idx = steps.indexOf(prev.autoRestockLimit);
      const next = steps[(idx + 1) % steps.length];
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

  const handleToggleItemAutoRestock = useCallback((itemId: number) => {
    playSfx('cursor', soundRef.current);
    setGame((prev) => toggleItemAutoRestock(prev, itemId));
  }, []);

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
    setGame((prev) => ({ ...prev, speed: prev.speed === 1 ? 2 : 1 }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setGame((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleResetGame = useCallback(() => {
    const fresh = createInitialGameState();
    saveGameState(fresh);
    setGame(fresh);
  }, []);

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
              onOpenWarehouseForSlot={handleOpenWarehouseForSlot}
              onRemoveFromShelf={handleRemoveFromShelf}
              onOpenProcessForItem={handleOpenProcessForItem}
              onUseItem={handleUseItem}
              onAutoReplaceSoldOut={handleAutoReplaceSoldOut}
              onClearAllShelves={handleClearAllShelves}
              onToggleItemAutoRestock={handleToggleItemAutoRestock}
            />
          </div>

          {/* On-Demand Overlay Panels: Large, Readable Window (86% x 80%) */}
          {activePanel !== null && (
            <div
              className="absolute inset-0 z-40 bg-black/55 flex items-center justify-center p-4"
              onClick={() => setActivePanel(null)}
            >
              <div
                className="w-[88%] h-[82%] min-h-0"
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
                  />
                ) : (
                  <TownPanel
                    state={game}
                    viewMode={activePanel as BottomViewMode}
                    targetShelfSlot={targetShelfSlot}
                    ambientLabel={ambientLabel}
                    activeExploration={activeExploration}
                    onToggleProceed={handleToggleProceed}
                    onCancelExploration={handleCancelExploration}
                    onChangeView={handleChangeTownView}
                    onBuyFromMarket={handleBuyFromMarket}
                    onPlaceOnShelf={handlePlaceOnShelf}
                    onUseItem={handleUseItem}
                    onInheritLovePiece={handleInheritLovePiece}
                    onRest={handleRest}
                    onDeposit={handleDeposit}
                    onWithdraw={handleWithdraw}
                    onRepayDebt={handleRepayDebt}
                    onInvest={handleInvest}
                    onBuyLottery={handleBuyLottery}
                    onToggleNewspaper={handleToggleNewspaper}
                    onExpandShelf={handleExpandShelf}
                    onExpandInventory={handleExpandInventory}
                    onCleanDirt={handleCleanDirt}
                    onBuyAnimal={handleBuyAnimal}
                    onToggleAnimalActive={handleToggleAnimalActive}
                    onChangeAnimalProdMode={handleChangeAnimalProdMode}
                    onExplore={handleExplore}
                    onToggleSpeed={handleToggleSpeed}
                    onToggleSound={handleToggleSound}
                    onChangeBatchSize={handleChangeBatchSize}
                    onToggleStrictProcess={handleToggleStrictProcess}
                    onToggleManualNegotiation={handleToggleManualNegotiation}
                    onCycleAutoRestock={handleCycleAutoRestock}
                    onSetAutoRestockLimit={handleSetAutoRestockLimit}
                    onSetRuveruTask={handleSetRuveruTask}
                    onResetGame={handleResetGame}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
