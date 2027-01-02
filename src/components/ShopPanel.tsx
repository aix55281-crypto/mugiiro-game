import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildShopDialogues,
  getShopAtmosphere,
  RuveruMood,
  ShopDialogue,
  TicoMood,
} from './shop/shopDialogues';
import { ShopHudBar } from './shop/ShopHudBar';
import { ShopBottomPanel } from './shop/ShopBottomPanel';
import { ASSET_PATHS, formatCompactCount, formatShelfSoldCount, GameState } from '../game/gameData';
import { CatEventType, CatSpotId, ShopCat } from './ShopCat';
import { RpgIcon, RpgIconName } from './RpgIcon';
import {
  getEffectiveItemDef,
  getItemUseEffect,
  getNegotiationHpCost,
  getTimePhase,
  getUsedInventory,
  PendingOffer,
  ShelfArrangeMode,
} from '../game/gameEngine';
import {
  formatExpiryStatus,
  getBatchBreakdownText,
  getLotBreakdown,
  getShortestDaysLeft,
  isItemDiscountedExpiring,
} from '../game/expiration';
import { SPEC_ITEM_MAP } from '../game/specCatalog';
import { evaluateGoalProgress } from '../game/monthlyGoals';
import { playSfx } from '../game/sfx';

export { formatItemDescription, getItemWorldTrivia } from './shop/itemTrivia';

export type PanelModalId =
  | 'market'
  | 'outing'
  | 'explore'
  | 'process'
  | 'special'
  | 'settings'
  | 'daily_report'
  | 'animals_scene'
  | 'cave_scene';

export interface CustomerVisit {
  id: number;
  phase: 'entering' | 'talking' | 'bought' | 'leaving';
  customerType: '旅人' | '一般客' | 'おばさん' | '観光客';
  isWealthy: boolean;
  tintFilter: string;
  mugiLine: string | null;
  customerLine: string | null;
  earnedGold: number | null;
}

export interface ShelfSaleEffect {
  effectId: number;
  itemId: number;
  qty: number;
  subtotal: number;
}

interface ShopPanelProps {
  state: GameState;
  visit: CustomerVisit | null;
  pendingOffer: PendingOffer | null;
  activePanel: PanelModalId | null;
  activityLog: string[];
  shelfSales: ShelfSaleEffect[];
  onToggleProceed: () => void;
  onOpenPanel: (panel: PanelModalId) => void;
  onAcceptOffer: () => void;
  onNegotiateOffer: () => void;
  onDeclineOffer: () => void;
  onSelectShelf: (slotIndex: number) => void;
  onSwapShelfSlots: (fromIndex: number, toIndex: number) => void;
  onPlaceOnShelf: (slotIndex: number, itemId: number) => void;
  onRemoveFromShelf: (slotIndex: number) => void;
  onRemoveEmptyInventorySlot?: (itemId: number) => void;
  onOpenProcessForItem: (itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onAutoReplaceSoldOut: (mode: ShelfArrangeMode) => void;
  onClearAllShelves: () => void;
  onTidyShelves: () => void;
  onToggleItemAutoRestock: (itemId: number, mode?: 'cycle' | 'inc' | 'dec') => void;
  onCleanDirt: () => void;
  onOpenGoalInfo: () => void;
}

const DOCK_COMMANDS: Array<{ id: PanelModalId; iconName: RpgIconName; label: string }> = [
  { id: 'market', iconName: 'market', label: '市場' },
  { id: 'outing', iconName: 'door', label: '外出' },
  { id: 'explore', iconName: 'compass', label: '探索' },
  { id: 'process', iconName: 'alchemy', label: '加工' },
  { id: 'special', iconName: 'paw', label: '特殊' },
  { id: 'settings', iconName: 'gear', label: '設定・情報' },
];



export const ShopPanel: React.FC<ShopPanelProps> = ({
  state,
  visit,
  pendingOffer,
  activePanel,
  activityLog,
  shelfSales,
  onToggleProceed,
  onOpenPanel,
  onAcceptOffer,
  onNegotiateOffer,
  onDeclineOffer,
  onSelectShelf,
  onSwapShelfSlots,
  onPlaceOnShelf,
  onRemoveFromShelf,
  onRemoveEmptyInventorySlot,
  onOpenProcessForItem,
  onUseItem,
  onDiscardItem,
  onAutoReplaceSoldOut,
  onClearAllShelves,
  onTidyShelves,
  onToggleItemAutoRestock,
  onCleanDirt,
  onOpenGoalInfo,
}) => {
  const [confirmDiscardShelf, setConfirmDiscardShelf] = useState(false);
  const [cabinetMode, setCabinetMode] = useState<'shelf' | 'warehouse'>('shelf');
  const [selectedWhItemId, setSelectedWhItemId] = useState<number | null>(null);
  const lastWhTapRef = useRef<{ id: number; time: number } | null>(null);
  const openInPlaceWarehouse = useCallback(
    (slotIndex: number) => {
      playSfx('tab', state.soundEnabled);
      onSelectShelf(slotIndex);
      setSelectedWhItemId(null);
      setCabinetMode('warehouse');
    },
    [onSelectShelf, state.soundEnabled]
  );
  const [shelfDrag, setShelfDrag] = useState<{
    fromSlot: number;
    itemId: number;
    pointerId: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    overSlot: number | null;
  } | null>(null);
  const shelfDragRef = useRef<typeof shelfDrag>(null);
  const suppressShelfClickRef = useRef(false);

  const findShelfSlotAtPoint = (clientX: number, clientY: number): number | null => {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const target = el.closest?.('[data-shelf-slot]') as HTMLElement | null;
      if (target) {
        const parsed = Number(target.dataset.shelfSlot);
        if (Number.isInteger(parsed) && parsed >= 0 && parsed < state.shelfCount) {
          return parsed;
        }
      }
    }
    return null;
  };

  const handleShelfPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    slotIdx: number,
    itemId: number
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported
    }
    const next = {
      fromSlot: slotIdx,
      itemId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      overSlot: slotIdx,
    };
    shelfDragRef.current = next;
    setShelfDrag(next);
  };

  const handleShelfPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const cur = shelfDragRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
    const active = cur.active || dist >= 8;
    const overSlot = active ? findShelfSlotAtPoint(e.clientX, e.clientY) : cur.fromSlot;
    const next = { ...cur, x: e.clientX, y: e.clientY, active, overSlot };
    shelfDragRef.current = next;
    setShelfDrag(next);
  };

  const finishShelfPointer = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const cur = shelfDragRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    if (!cancelled && cur.active) {
      suppressShelfClickRef.current = true;
      const dropSlot = findShelfSlotAtPoint(e.clientX, e.clientY) ?? cur.overSlot;
      if (dropSlot !== null && dropSlot !== cur.fromSlot && dropSlot < state.shelfCount) {
        onSwapShelfSlots(cur.fromSlot, dropSlot);
      }
    } else if (cancelled && cur.active) {
      suppressShelfClickRef.current = true;
    }
    shelfDragRef.current = null;
    setShelfDrag(null);
  };
  const [ambientSpeaker, setAmbientSpeaker] = useState<'tico' | 'ruveru'>('tico');
  const [catReaction, setCatReaction] = useState<{
    id: number;
    speaker: 'tico' | 'ruveru';
    text: string;
    ticoMood: TicoMood;
    ruveruMood: RuveruMood;
  } | null>(null);
  const [customerCatNote, setCustomerCatNote] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const catReactionTimerRef = useRef<number | null>(null);
  const customerCatNoteTimerRef = useRef<number | null>(null);
  const nextAutoCatSpeechAllowedRef = useRef<number>(Date.now() + 18000);

  useEffect(() => {
    return () => {
      if (catReactionTimerRef.current !== null) {
        window.clearTimeout(catReactionTimerRef.current);
      }
      if (customerCatNoteTimerRef.current !== null) {
        window.clearTimeout(customerCatNoteTimerRef.current);
      }
    };
  }, []);

  const handleCatEvent = useCallback(
    (event: CatEventType, meta?: { spotId: CatSpotId }) => {
      if (event === 'floor') {
        return;
      }

      if (event === 'customer_startle') {
        if (Math.random() >= 0.45) {
          return;
        }
        const noteText =
          meta?.spotId === 'register'
            ? 'わ、レジの上に看板猫のモモがいる！'
            : Math.random() < 0.5
              ? 'わっ、かわいい看板猫のモモだ♪'
              : 'ここ、モモちゃんがいるお店なんだね〜';
        setCustomerCatNote({
          id: Date.now() + Math.random(),
          text: noteText,
        });
        if (customerCatNoteTimerRef.current !== null) {
          window.clearTimeout(customerCatNoteTimerRef.current);
        }
        customerCatNoteTimerRef.current = window.setTimeout(() => {
          setCustomerCatNote(null);
        }, 2600);
        return;
      }

      const now = Date.now();
      if (event === 'register' || event === 'counter') {
        if (now < nextAutoCatSpeechAllowedRef.current) {
          return;
        }
        const chance = event === 'register' ? 0.35 : 0.15;
        if (Math.random() >= chance) {
          return;
        }
        nextAutoCatSpeechAllowedRef.current = now + 30000;
      }

      const pools: Record<
        'register' | 'counter' | 'petted',
        Array<{
          speaker: 'tico' | 'ruveru';
          text: string;
          ticoMood: TicoMood;
          ruveruMood: RuveruMood;
        }>
      > = {
        register: [
          {
            speaker: 'tico',
            text: 'あっモモ、レジの上あったかいからってお昼寝スポットにしないで〜！',
            ticoMood: 'surprised',
            ruveruMood: 'sigh',
          },
          {
            speaker: 'ruveru',
            text: 'モモ、またレジの上ですか…お会計のたびにどいてもらうのが大変です。',
            ticoMood: 'happy',
            ruveruMood: 'sigh',
          },
        ],
        counter: [
          {
            speaker: 'ruveru',
            text: 'おっとモモ、薬瓶のそばを歩くときは尻尾に気をつけてくださいね？',
            ticoMood: 'happy',
            ruveruMood: 'sweat',
          },
          {
            speaker: 'tico',
            text: 'モモ店長、カウンターの巡回かな？今日も異常なしだって〜♪',
            ticoMood: 'happy',
            ruveruMood: 'normal',
          },
        ],
        petted: [
          {
            speaker: 'tico',
            text: 'えへへ、モモがゴロゴロ喉鳴らしてる〜！よしよし、いい子だね♪',
            ticoMood: 'happy',
            ruveruMood: 'happy',
          },
          {
            speaker: 'ruveru',
            text: '…こうしてモモを撫でてあげるひとときも、お店の大切な和みですね。',
            ticoMood: 'blush',
            ruveruMood: 'happy',
          },
        ],
      };

      const pool = pools[event];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (event === 'petted') {
        playSfx('animal', state.soundEnabled);
      }

      setCatReaction({
        id: now + Math.random(),
        ...pick,
      });

      if (catReactionTimerRef.current !== null) {
        window.clearTimeout(catReactionTimerRef.current);
      }
      catReactionTimerRef.current = window.setTimeout(() => {
        setCatReaction(null);
      }, event === 'petted' ? 3400 : 3600);
    },
    [state.soundEnabled]
  );

  const [inspectorPage, setInspectorPage] = useState<1 | 2>(1);
  const toggleInspectorPage = () => {
    playSfx('tab', state.soundEnabled);
    setInspectorPage((p) => (p === 1 ? 2 : 1));
  };
  const [arrangeModeIdx, setArrangeModeIdx] = useState(0);
  const ARRANGE_MODES: Array<{ mode: ShelfArrangeMode; iconName: RpgIconName; label: string; tip: string }> = [
    { mode: 'soldout', iconName: 'refresh', label: '入替:売切', tip: '売切・空き棚だけ補充（押すたびに 在庫多 → 高価格 → 売れ筋 へ切替）' },
    { mode: 'stock_desc', iconName: 'crate', label: '入替:在庫多', tip: '在庫が多い順に全棚を自動並べ替え（次: 高価格）' },
    { mode: 'price_desc', iconName: 'coin', label: '入替:高価格', tip: '価格が高い順に全棚を自動並べ替え（次: 売れ筋）' },
    { mode: 'demand_desc', iconName: 'flame', label: '入替:売れ筋', tip: '売れやすい順に全棚を自動並べ替え（次: 売切補充）' },
  ];
  const currentArrange = ARRANGE_MODES[arrangeModeIdx % ARRANGE_MODES.length];

  const isInspectingWh =
    cabinetMode === 'warehouse' &&
    selectedWhItemId !== null &&
    Object.prototype.hasOwnProperty.call(state.inventory, selectedWhItemId);
  const selectedSlotId = isInspectingWh
    ? selectedWhItemId
    : (state.shelfSlots[state.selectedShelfIndex] ?? null);
  const usedInventory = getUsedInventory(state);

  // Reset discard confirm when switching shelf slot or inspected warehouse item
  useEffect(() => {
    setConfirmDiscardShelf(false);
  }, [state.selectedShelfIndex, selectedWhItemId, cabinetMode]);

  const dialogues = useMemo(
    () => buildShopDialogues(state, usedInventory),
    [
      state.timeMinutes,
      state.isRunning,
      state.gold,
      state.bankDeposit,
      state.investment,
      state.shelfCount,
      state.shelfSlots,
      state.inventory,
      state.soldCounts,
      state.maxInventory,
      state.hp,
      state.dirt,
      state.feverDays,
      state.debt,
      state.debtPaidOff,
      state.day,
      state.animals,
      state.ruveruTask,
      state.firuMission,
      state.sioMission,
      state.firuInjuryDays,
      state.sioInjuryDays,
      state.inventoryBatches,
      state.autoProcessItemIds,
      usedInventory,
    ]
  );

  const dialoguesRef = useRef<ShopDialogue[]>(dialogues);
  dialoguesRef.current = dialogues;

  const [currentDialogue, setCurrentDialogue] = useState<ShopDialogue>(
    () =>
      getTimePhase(state.timeMinutes) === 'morning' && state.lastMorningAnimalNote
        ? {
            tico: 'ん〜…あと3分だけお布団とお話しさせてルヴェル…',
            ticoMood: 'sad',
            ruveru: `おはようございます！動物たちから「${state.lastMorningAnimalNote}」が届いてますよ！`,
            ruveruMood: 'happy',
          }
        : (dialogues[Math.floor(Math.random() * dialogues.length)] ?? {
            tico: 'さぁ今日も開店準備バッチリ！楽しく商売しよっか〜',
            ticoMood: 'happy',
            ruveru: 'ええ、棚の補充も市場チェックも私にお任せください！',
            ruveruMood: 'happy',
          })
  );

  // Immediately announce morning animal production right at the start of a new day
  const lastAnnouncedDayRef = useRef<string>(`${state.year}-${state.month}-${state.day}`);
  useEffect(() => {
    const dayKey = `${state.year}-${state.month}-${state.day}`;
    if (dayKey !== lastAnnouncedDayRef.current) {
      lastAnnouncedDayRef.current = dayKey;
      if (state.lastMorningAnimalNote) {
        setCurrentDialogue({
          tico: 'ん〜…あと3分だけお布団とお話しさせてルヴェル…',
          ticoMood: 'sad',
          ruveru: `おはようございます！動物たちから「${state.lastMorningAnimalNote}」が届いてますよ！`,
          ruveruMood: 'happy',
        });
      }
    }
  }, [state.year, state.month, state.day, state.lastMorningAnimalNote]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAmbientSpeaker((prevSpeaker) => {
        if (prevSpeaker === 'tico') {
          return 'ruveru';
        }
        const pool = dialoguesRef.current;
        if (pool.length > 0) {
          setCurrentDialogue((prev) => {
            const candidates = pool.filter((d) => d.ruveru !== prev.ruveru);
            const list = candidates.length > 0 ? candidates : pool;
            return list[Math.floor(Math.random() * list.length)] ?? prev;
          });
        }
        return 'tico';
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const atmosphere = getShopAtmosphere(state.timeMinutes);
  const goalEval = evaluateGoalProgress(state);

  const customerPosClass = !visit
    ? 'translate-x-[170%] opacity-0'
    : visit.phase === 'entering'
      ? 'translate-x-[85%] opacity-100'
      : visit.phase === 'leaving'
        ? 'translate-x-[170%] opacity-0'
        : 'translate-x-0 opacity-100';

  const activeStatusTags: string[] = [];
  if (state.firuMission) activeStatusTags.push(`フィル:${state.firuMission.areaName}(残${state.firuMission.daysRemaining}日)`);
  if (state.sioMission) activeStatusTags.push(`シオ:${state.sioMission.areaName}(残${state.sioMission.daysRemaining}日)`);

  return (
    <section
      aria-label="むぎいろ堂メイン画面"
      className="w-full h-full flex flex-col bg-[#2b1509] border-[3px] border-[#3d1d0c] overflow-hidden select-none"
    >
      <ShopHudBar
        state={state}
        atmosphere={atmosphere}
        usedInventory={usedInventory}
      />

      {/* 2. HERO CENTER STAGE: TOP (COMPACT SHOP + WIDE SHELF) & BOTTOM (UNIFIED COMMENT + INFO WINDOW) */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#2b1509] p-[3px] flex flex-col gap-[3px]">
        {/* 2A. UPPER ROW: Compact Framed Shop Scene (Left 36fr) + Expanded Wooden Display Shelf (Right 64fr) */}
        <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,36fr)_minmax(0,64fr)] gap-[4px]">
          {/* LEFT: Compact Framed Cozy Counter Scene */}
          <div
            className="relative h-full min-w-0 rounded-[6px] border-[3px] border-[#6b3b19] shadow-[0_0_0_1.5px_#220d03,inset_0_0_10px_rgba(0,0,0,0.55)] overflow-hidden bg-[#3a2012] cursor-pointer"
            data-testid="shop-counter-scene"
            title={state.isRunning ? 'タップで停止' : 'タップで進行'}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              onToggleProceed();
            }}
          >
            {/* Layer 0: Shop Background (Back shelves & walls) */}
            <img
              src={ASSET_PATHS.shopCounter}
              alt="むぎいろ堂の店内"
              referrerPolicy="no-referrer"
              className="pixel-art absolute inset-0 w-full h-full object-cover object-[18%_center] block select-none pointer-events-none transition-[filter] duration-1000 z-0"
              style={{ filter: atmosphere.bgFilter }}
              draggable={false}
            />

            {/* Layer 5: Ruveru & Tico standing BEHIND the counter & register */}
            <img
              key={catReaction?.speaker === 'ruveru' ? `ruveru-${catReaction.id}` : 'ruveru'}
              src={ASSET_PATHS.spriteRuveru}
              alt="ルヴェル"
              referrerPolicy="no-referrer"
              className={`pixel-art absolute left-[24%] bottom-[31%] w-[60px] h-auto object-contain select-none pointer-events-none transition-[filter] duration-1000 z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)] ${
                catReaction?.speaker === 'ruveru' ? 'animate-char-cat-react' : ''
              }`}
              style={{ filter: atmosphere.spriteFilter }}
              draggable={false}
            />
            <img
              key={catReaction?.speaker === 'tico' ? `tico-${catReaction.id}` : 'tico'}
              src={ASSET_PATHS.spriteMugi}
              alt="店主ティコ"
              referrerPolicy="no-referrer"
              className={`pixel-art absolute left-[45%] bottom-[31%] w-[86px] h-auto object-contain select-none pointer-events-none transition-[filter] duration-1000 z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)] ${
                visit?.phase === 'bought'
                  ? 'animate-mugi-happy'
                  : catReaction?.speaker === 'tico'
                    ? 'animate-char-cat-react'
                    : ''
              }`}
              style={{ filter: atmosphere.spriteFilter }}
              draggable={false}
            />

            {/* Layer 8: Counter & Cash Register Foreground Overlay (clips lower bodies naturally behind the counter!) */}
            <img
              src={ASSET_PATHS.shopCounterFg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pixel-art absolute inset-0 w-full h-full object-cover object-[18%_center] block select-none pointer-events-none transition-[filter] duration-1000 z-[8]"
              style={{ filter: atmosphere.bgFilter }}
              draggable={false}
            />

            {/* Layer 8.5: Window exterior sky tint overlay */}
            <div
              className="absolute left-0 top-[14%] w-[15%] h-[50%] pointer-events-none transition-all duration-1000 z-[9]"
              style={{
                background: atmosphere.windowTint,
                mixBlendMode: atmosphere.windowBlend,
                filter: 'blur(2px)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9: Slanted sunbeam / moonbeam through the left window */}
            <div
              className="absolute inset-0 pointer-events-none animate-window-beam transition-all duration-1000 z-[9]"
              style={{
                clipPath: atmosphere.beamClipPath,
                background: atmosphere.beamBackground,
                mixBlendMode: 'screen',
                filter: 'blur(3px)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9: Interior ambient color wash */}
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-1000 z-[9]"
              style={{ background: atmosphere.ambientWash }}
              aria-hidden="true"
            />

            {/* Layer 9: Two ceiling lanterns warm flickering glow */}
            <div
              className="absolute left-[45%] top-[17%] w-[125px] h-[125px] rounded-full pointer-events-none animate-lantern-flicker transition-opacity duration-1000 z-[9]"
              style={{
                opacity: atmosphere.lanternOpacity,
                mixBlendMode: 'screen',
                background:
                  'radial-gradient(circle, rgba(255, 224, 140, 0.85) 0%, rgba(255, 166, 62, 0.42) 38%, rgba(255, 120, 30, 0) 72%)',
              }}
              aria-hidden="true"
            />
            <div
              className="absolute left-[60%] top-[25%] w-[135px] h-[135px] rounded-full pointer-events-none animate-lantern-flicker transition-opacity duration-1000 z-[9]"
              style={{
                opacity: atmosphere.lanternOpacity,
                animationDelay: '1.4s',
                mixBlendMode: 'screen',
                background:
                  'radial-gradient(circle, rgba(255, 224, 140, 0.85) 0%, rgba(255, 166, 62, 0.42) 38%, rgba(255, 120, 30, 0) 72%)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9.5: Time-of-day vignette */}
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-1000 z-[9]"
              style={{ background: atmosphere.vignette }}
              aria-hidden="true"
            />

            {/* Clickable hotspot over Ruveru sprite to open Special/Ruveru settings */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('special');
              }}
              title="執事ルヴェル・お掃除・動物ON/OFFを開く"
              aria-label="ルヴェルの設定画面を開く"
              className="absolute left-[23%] bottom-[38%] w-[62px] h-[78px] z-20 cursor-pointer bg-transparent border-0 p-0 rounded-md hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            />

            {/* Clickable hotspot over Tico sprite to open Processing (Alchemy) screen */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('process');
              }}
              title="ティコの加工画面を開く"
              aria-label="ティコの加工画面を開く"
              className="absolute left-[44%] bottom-[38%] w-[82px] h-[82px] z-20 cursor-pointer bg-transparent border-0 p-0 rounded-md hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            />

            {/* Top-Right Compact Dirt & 1-Tap Clean Button (visible right inside the shop!) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (state.dirt > 0) onCleanDirt();
                else onOpenPanel('special');
              }}
              title={
                state.dirt > 0
                  ? `汚れ ${state.dirt}/100（来客魅力-${Math.floor(state.dirt / 2)}）・タップでお掃除 (HP-5)／25未満キープで月末「清掃賞」Lv+1`
                  : 'お店はピカピカ！25未満キープで月末「清掃賞」Lv+1（タップで掃除＆執事管理へ）'
              }
              data-testid="shop-dirt-btn"
              className={`absolute bottom-1.5 right-1.5 z-20 px-2 py-[3px] rounded-full border text-[10.5px] font-black shadow-md cursor-pointer flex items-center gap-1 leading-none transition-all hover:brightness-110 active:translate-y-[1px] tabular-nums whitespace-nowrap ${
                state.dirt >= 50
                  ? 'bg-[#7f1d1d]/92 border-[#fca5a5] text-[#fee2e2]'
                  : state.dirt >= 25
                    ? 'bg-[#78350f]/92 border-[#fcd34d] text-[#fef3c7]'
                    : 'bg-[#14532d]/88 border-[#86efac]/75 text-[#dcfce7]'
              }`}
            >
              <RpgIcon name="broom" className="w-3 h-3 shrink-0" />
              <span>汚れ {state.dirt}</span>
              {state.dirt >= 1 && <span className="opacity-90">・掃除</span>}
            </button>

            {/* Bottom-Left Status Stack: Active Expedition Badges + Clickable In-Progress Goal Badge */}
            {(activeStatusTags.length > 0 || (!goalEval.isCleared && !goalEval.allCompleted)) && (
              <div className="absolute bottom-1.5 left-1.5 z-20 flex flex-col items-start gap-1 max-w-[90%]">
                {activeStatusTags.length > 0 && (
                  <div className="flex flex-col items-start gap-0.5 max-w-full">
                    {activeStatusTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-[2px] rounded bg-[#241006]/88 border border-amber-300/65 text-amber-200 text-[10.5px] font-bold shadow truncate flex items-center gap-1 max-w-full"
                      >
                        <RpgIcon name="compass" className="w-3 h-3 shrink-0" />
                        <span className="truncate">{tag}</span>
                      </span>
                    ))}
                  </div>
                )}

                {!goalEval.isCleared && !goalEval.allCompleted && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGoalInfo();
                    }}
                    title={`目標「${goalEval.currentGoal?.title}」の進捗を確認（月末会議で達成発表）`}
                    className="px-2 py-0.5 rounded-full border text-[11px] font-extrabold shadow-md cursor-pointer flex items-center gap-1 transition-all hover:brightness-110 active:translate-y-[1px] max-w-full bg-[#241006]/88 border-[#d6a449]/75 text-[#fde68a]"
                  >
                    <RpgIcon name="target" className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {`目標${goalEval.stageNumber}: ${goalEval.overallPct}%`}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Animated Visiting Customer (in front of counter on sunlit wooden floor) */}
            <div
              className={`absolute right-[6%] bottom-[3%] w-[34%] max-w-[108px] transition-all duration-700 ease-out pointer-events-none z-10 ${customerPosClass}`}
            >
              <img
                src={ASSET_PATHS.spriteCustomer}
                alt={visit ? `${visit.customerType}のお客さん` : 'お客さん'}
                referrerPolicy="no-referrer"
                className={`pixel-art w-full h-auto object-contain select-none ${
                  visit && (visit.phase === 'entering' || visit.phase === 'leaving')
                    ? 'animate-customer-bob'
                    : ''
                }`}
                style={{ filter: visit?.tintFilter ?? 'none' }}
                draggable={false}
              />
            </div>

            {/* Layer 11: Autonomous Shop Cat (walks floor, climbs counter & register, reacts when petted!) */}
            <ShopCat
              spriteFilter={atmosphere.spriteFilter}
              customerPresent={Boolean(visit)}
              onCatEvent={handleCatEvent}
            />

            {/* Ambient RPG Speech Bubbles above Tico & Ruveru (hidden while a customer is visiting or negotiating) */}
            {!visit && !pendingOffer && (
              <div
                key={
                  catReaction
                    ? `cat-${catReaction.id}`
                    : `${ambientSpeaker}-${ambientSpeaker === 'tico' ? currentDialogue.tico.slice(0, 10) : currentDialogue.ruveru.slice(0, 10)}`
                }
                data-testid="mugi-comment"
                className={`animate-bubble-pop pointer-events-none absolute z-30 max-w-[88%] top-[6%] ${
                  (catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'right-[3%]' : 'left-[3%]'
                }`}
              >
                <div
                  className={`relative px-2 py-1.5 rounded-[10px] border-2 shadow-lg flex items-start gap-1.5 leading-snug ${
                    (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                      ? 'bg-[#fcf5ff]/95 border-[#6e3a7c] text-[#3a1647]'
                      : 'bg-[#f2f7ff]/95 border-[#1e4b85] text-[#142742]'
                  }`}
                >
                  <img
                    src={
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? ASSET_PATHS.ticoExpressions[catReaction?.ticoMood ?? currentDialogue.ticoMood]
                        : ASSET_PATHS.ruveruExpressions[catReaction?.ruveruMood ?? currentDialogue.ruveruMood]
                    }
                    alt={(catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'ティコ' : 'ルヴェル'}
                    className={`pixel-art w-7 h-7 rounded-[4px] border object-contain shrink-0 bg-white/80 ${
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? 'border-[#6e3a7c]/60'
                        : 'border-[#1e4b85]/60'
                    }`}
                    draggable={false}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-[10px] font-black leading-none mb-0.5 ${
                        (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                          ? 'text-[#6a2182]'
                          : 'text-[#1e4b85]'
                      }`}
                    >
                      {(catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'ティコ' : 'ルヴェル'}
                    </div>
                    <p className="m-0 text-[12px] font-bold leading-snug">
                      {catReaction
                        ? catReaction.text
                        : ambientSpeaker === 'tico'
                          ? currentDialogue.tico
                          : currentDialogue.ruveru}
                    </p>
                  </div>
                  {/* Speech bubble pointer triangle */}
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-[7px] w-3 h-3 rotate-45 border-r-2 border-b-2 ${
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? 'right-[28%] bg-[#fcf5ff] border-[#6e3a7c]'
                        : 'left-[28%] bg-[#f2f7ff] border-[#1e4b85]'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Mugi Dynamic Dialogue Bubble */}
            {visit?.mugiLine && (
              <div
                className="parchment-box absolute top-[12%] left-[4%] z-30 max-w-[86%] px-2.5 py-1 rounded-[9px] text-[13.5px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                {visit.mugiLine}
              </div>
            )}

            {/* Customer Dynamic Dialogue Bubble */}
            {visit?.customerLine && (
              <div
                className="parchment-box absolute top-[28%] right-[4%] z-30 max-w-[86%] px-2.5 py-1 rounded-[9px] text-[13.5px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                <span className="text-[11px] text-[#7c3d0c] mr-1">
                  {visit.isWealthy ? `富裕${visit.customerType}` : visit.customerType}
                </span>
                {visit.customerLine}
              </div>
            )}

            {/* Brief Visiting Customer Reaction to the Shop Cat */}
            {visit && customerCatNote && !visit.customerLine && (
              <div
                key={customerCatNote.id}
                className="animate-bubble-pop parchment-box pointer-events-none absolute right-[4%] bottom-[32%] z-30 max-w-[74%] px-2 py-1 rounded-[8px] text-[11px] font-bold text-[#2c1509] leading-tight shadow-md"
                role="status"
              >
                {customerCatNote.text}
              </div>
            )}

            {/* Floating +Gold Popup on Sale */}
            {visit?.phase === 'bought' && visit.earnedGold && (
              <div
                key={visit.id}
                className="animate-gold-float absolute left-[30%] top-[18%] z-30 px-2.5 py-0.5 rounded-full bg-amber-300/95 border-2 border-[#4a2410] text-[17px] font-extrabold text-[#2c1509] tabular-nums shadow-md pointer-events-none"
              >
                +{visit.earnedGold.toLocaleString()} G
              </div>
            )}

            {/* Manual Price Negotiation Overlay */}
            {pendingOffer && (
              <div className="parchment-box absolute inset-x-1.5 bottom-1.5 z-30 p-2 rounded-[8px] flex flex-col gap-1.5 shadow-xl">
                <div className="flex items-center justify-between gap-1 text-[13px] font-bold text-[#2c1509]">
                  <span className="truncate">
                    {pendingOffer.cart.length === 1
                      ? `${pendingOffer.cart[0].itemName}×${pendingOffer.cart[0].qty}`
                      : `${pendingOffer.cart[0].itemName}ほか計${pendingOffer.cart.length}品(${pendingOffer.totalQty}個)`}
                  </span>
                  <span className="text-[#8c1d18] tabular-nums shrink-0">
                    提示 {pendingOffer.offerTotal.toLocaleString()}G ({pendingOffer.stage}/4)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={onAcceptOffer}
                    className="parchment-pill-btn is-active py-1 px-1 text-[13px] font-bold cursor-pointer"
                  >
                    売る
                  </button>
                  <button
                    type="button"
                    disabled={pendingOffer.stage >= 4}
                    onClick={onNegotiateOffer}
                    className="parchment-pill-btn py-1 px-1 text-[11.5px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    交渉(HP-{getNegotiationHpCost(pendingOffer.totalQty, pendingOffer.offerTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={onDeclineOffer}
                    className="parchment-pill-btn py-1 px-1 text-[13px] font-bold text-[#8c1d18] cursor-pointer"
                  >
                    断る
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: In-Place Pixel-Art Wooden Cabinet (商品棚 ⇄ 倉庫, authentic Lemuore style!) */}
          <div className="wood-shelf-cabinet h-full min-w-0 min-h-0 flex flex-col" data-testid="shop-cabinet">
            {/* Compact Wooden Switcher Header: 商品棚 ⇄ 倉庫 */}
            {(() => {
              const onShelfSet = new Set(state.shelfSlots.filter((id): id is number => id !== null));
              const nonShelfEntries = Object.entries(state.inventory)
                .filter(([idStr]) => !onShelfSet.has(Number(idStr)))
                .map(([idStr, count]) => ({
                  def: getEffectiveItemDef(state, Number(idStr)),
                  count: Math.max(0, count || 0),
                }))
                .filter(
                  (e): e is { def: NonNullable<ReturnType<typeof getEffectiveItemDef>>; count: number } =>
                    Boolean(e.def)
                );
              const filledShelfCount = state.shelfSlots
                .slice(0, state.shelfCount)
                .filter((id) => id !== null).length;

              return (
                <>
                  <div
                    className="shrink-0 h-[30px] px-1.5 bg-gradient-to-b from-[#4a2611] to-[#2e1508] border-b-2 border-[#7c4d28] flex items-center justify-between gap-1.5"
                    role="tablist"
                    aria-label="商品棚と倉庫の切替"
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={cabinetMode === 'shelf'}
                        data-testid="cabinet-tab-shelf"
                        onClick={() => {
                          if (cabinetMode !== 'shelf') playSfx('tab', state.soundEnabled);
                          setCabinetMode('shelf');
                        }}
                        className={`h-[22px] px-2.5 rounded-[5px] border text-[11.5px] font-black leading-none cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                          cabinetMode === 'shelf'
                            ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509] shadow-sm'
                            : 'bg-[#2a1306] border-[#7c4d28]/70 text-amber-100/85 hover:brightness-115'
                        }`}
                      >
                        <RpgIcon name="shelf" className="w-3 h-3 shrink-0" />
                        <span>商品棚</span>
                        <span className="tabular-nums opacity-85 text-[10px]">
                          {filledShelfCount}/{state.shelfCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={cabinetMode === 'warehouse'}
                        data-testid="cabinet-tab-warehouse"
                        onClick={() => {
                          if (cabinetMode !== 'warehouse') playSfx('tab', state.soundEnabled);
                          setCabinetMode('warehouse');
                        }}
                        className={`h-[22px] px-2.5 rounded-[5px] border text-[11.5px] font-black leading-none cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                          cabinetMode === 'warehouse'
                            ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509] shadow-sm'
                            : 'bg-[#2a1306] border-[#7c4d28]/70 text-amber-100/85 hover:brightness-115'
                        }`}
                      >
                        <RpgIcon name="crate" className="w-3 h-3 shrink-0" />
                        <span>倉庫</span>
                        <span className="tabular-nums opacity-85 text-[10px]">
                          {nonShelfEntries.length}品
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      {cabinetMode === 'warehouse' && (
                        <span className="px-2 py-[2px] rounded-full bg-[#1e3a5f] border border-[#fde047]/65 text-[#fef08a] text-[10px] font-black leading-none whitespace-nowrap">
                          棚{state.selectedShelfIndex + 1}へ入替
                        </span>
                      )}
                      <button
                        type="button"
                        data-testid="cabinet-tidy-btn"
                        onClick={() => onTidyShelves()}
                        className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                        title="商品棚の隙間を詰め、在庫あり優先で棚と倉庫を整理整頓（0在庫枠は削除しません）"
                      >
                        <RpgIcon name="sparkle" className="w-3 h-3 shrink-0" />
                        <span>整理整頓</span>
                      </button>
                      {cabinetMode === 'shelf' && (
                        <>
                          <button
                            type="button"
                            data-testid="cabinet-arrange-btn"
                            onClick={() => {
                              onAutoReplaceSoldOut(currentArrange.mode);
                              setArrangeModeIdx((i) => (i + 1) % ARRANGE_MODES.length);
                            }}
                            className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                            title={currentArrange.tip}
                          >
                            <RpgIcon name={currentArrange.iconName} className="w-3 h-3 shrink-0" />
                            <span>{currentArrange.label}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="cabinet-clear-btn"
                            onClick={onClearAllShelves}
                            className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                            title="棚に並んでいる商品をすべて倉庫に下げる"
                          >
                            <RpgIcon name="unload" className="w-3 h-3 shrink-0" />
                            <span>全下げ</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {cabinetMode === 'shelf' ? (
                    <div className="wood-shelf-body flex-1 min-h-0">
                      <div
                        className="grid grid-cols-2 grid-rows-5 grid-flow-col h-full p-[2px] gap-x-[8px] gap-y-[2px]"
                        role="listbox"
                        aria-label="商品棚"
                        data-testid="shop-shelf-grid"
                      >
                        {state.shelfSlots.map((itemId, slotIdx) => {
                          const isUnlocked = slotIdx < state.shelfCount;
                          const isSelected = slotIdx === state.selectedShelfIndex;

                          if (!isUnlocked) {
                            return (
                              <button
                                key={slotIdx}
                                type="button"
                                onClick={() => onOpenPanel('outing')}
                                className="wood-shelf-slot is-locked w-full h-full px-2 flex items-center justify-center text-[14px] font-bold text-amber-100/85 cursor-pointer hover:brightness-110"
                              >
                                <span className="px-2.5 py-0.5 rounded bg-[#231005]/75 border border-[#754723]/60 truncate">
                                  <span className="inline-flex items-center justify-center gap-1">
                                    <RpgIcon name="lock" className="w-3 h-3" />
                                    <span>棚{slotIdx + 1}（大工）</span>
                                  </span>
                                </span>
                              </button>
                            );
                          }

                          if (itemId === null || !SPEC_ITEM_MAP[itemId]) {
                            const isDropTarget = Boolean(shelfDrag?.active && shelfDrag.overSlot === slotIdx && shelfDrag.fromSlot !== slotIdx);
                            return (
                              <button
                                key={slotIdx}
                                type="button"
                                data-shelf-slot={slotIdx}
                                onClick={() => openInPlaceWarehouse(slotIdx)}
                                className={`wood-shelf-slot is-empty w-full h-full px-2 flex items-center justify-center text-[13px] font-bold text-amber-100 cursor-pointer transition-transform ${
                                  isSelected ? 'is-selected' : ''
                                } ${isDropTarget ? 'ring-2 ring-amber-300 brightness-125 scale-[1.02] z-20' : ''}`}
                              >
                                <span className="px-2.5 py-0.5 rounded bg-[#2a1306]/72 border border-amber-200/40">
                                  {isDropTarget ? `ここに移動（棚${slotIdx + 1}）` : `＋ 棚${slotIdx + 1}に並べる`}
                                </span>
                              </button>
                            );
                          }

                          const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
                          const stock = state.inventory[itemId] ?? 0;
                          const sold = state.soldCounts[itemId] ?? 0;
                          const isOutOfStock = stock === 0;
                          const saleEffect = shelfSales.find((s) => s.itemId === itemId) ?? null;
                          const shelfDaysLeft = !isOutOfStock
                            ? getShortestDaysLeft(state.inventoryBatches, itemId, stock)
                            : null;
                          const shelfExp = !isOutOfStock ? formatExpiryStatus(itemId, shelfDaysLeft) : null;
                          const shelfLots = !isOutOfStock
                            ? getLotBreakdown(state.inventoryBatches, itemId, stock)
                            : null;
                          const isShelfDiscounted =
                            !isOutOfStock && isItemDiscountedExpiring(state.inventoryBatches, itemId, stock);
                          const showExpiryBadge = shelfExp !== null && shelfExp.tone !== 'none';
                          const displayPrice = isShelfDiscounted
                            ? Math.max(1, Math.round(def.price * 0.85))
                            : def.price;
                          const shelfBadgeText =
                            shelfExp && shelfLots
                              ? shelfExp.tone === 'today'
                                ? `当日`
                                : isShelfDiscounted
                                  ? shelfLots.hasMultipleLots
                                    ? `見切${shelfLots.urgentQty}`
                                    : '見切'
                                  : shelfLots.hasMultipleLots && shelfLots.soonQty > 0
                                    ? `残2×${shelfLots.soonQty}`
                                    : shelfExp.shortText
                              : '';
                          const isDragSource = Boolean(shelfDrag?.active && shelfDrag.fromSlot === slotIdx);
                          const isDropTarget = Boolean(shelfDrag?.active && shelfDrag.overSlot === slotIdx && shelfDrag.fromSlot !== slotIdx);

                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              data-shelf-slot={slotIdx}
                              role="option"
                              aria-selected={isSelected}
                              onPointerDown={(e) => handleShelfPointerDown(e, slotIdx, itemId)}
                              onPointerMove={handleShelfPointerMove}
                              onPointerUp={(e) => finishShelfPointer(e, false)}
                              onPointerCancel={(e) => finishShelfPointer(e, true)}
                              onClick={() => {
                                if (suppressShelfClickRef.current) {
                                  suppressShelfClickRef.current = false;
                                  return;
                                }
                                if (state.selectedShelfIndex === slotIdx) {
                                  openInPlaceWarehouse(slotIdx);
                                } else {
                                  onSelectShelf(slotIdx);
                                }
                              }}
                              className={`wood-shelf-slot w-full h-full px-1.5 pt-0 pb-[3px] flex items-end justify-center gap-1.5 text-left cursor-grab active:cursor-grabbing touch-none select-none min-w-0 overflow-visible focus-visible:outline-2 focus-visible:outline-amber-400 transition-transform ${
                                isSelected ? 'is-selected' : ''
                              } ${isDragSource ? 'opacity-45 scale-[0.97]' : ''} ${
                                isDropTarget ? 'ring-2 ring-amber-300 brightness-125 scale-[1.02] z-20' : ''
                              } ${saleEffect ? 'animate-shelf-sold-flash z-20' : ''}`}
                            >
                              {/* Floating -N個 +XXG badge when this shelf sells */}
                              {saleEffect && (
                                <span
                                  key={saleEffect.effectId}
                                  className="animate-shelf-badge-float pointer-events-none absolute -top-2.5 right-1 z-30 px-1.5 py-0.5 rounded-full bg-amber-300 border border-[#3d1c0b] text-[#2c1509] text-[11px] font-extrabold tabular-nums leading-none shadow-md whitespace-nowrap"
                                  aria-hidden="true"
                                >
                                  -{saleEffect.qty}個 +{saleEffect.subtotal.toLocaleString()}G
                                </span>
                              )}

                              {/* Item Sprite seated on the 3D wooden shelf deck */}
                              <div className="relative w-[50px] h-[50px] flex items-center justify-center shrink-0">
                                <span
                                  className="absolute bottom-[1px] w-9 h-[5px] rounded-full bg-black/65 blur-[1px]"
                                  aria-hidden="true"
                                />
                                <img
                                  src={def.icon}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className={`item-pixel w-[46px] h-[46px] object-contain select-none shelf-item-shadow relative z-10 ${
                                    isOutOfStock ? 'opacity-35 grayscale-[60%]' : 'opacity-100'
                                  }`}
                                  draggable={false}
                                />
                                {saleEffect && (
                                  <img
                                    key={`ghost-${saleEffect.effectId}`}
                                    src={def.icon}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="item-pixel animate-shelf-item-lift pointer-events-none w-[46px] h-[46px] object-contain select-none absolute inset-0 m-auto z-30"
                                    aria-hidden="true"
                                    draggable={false}
                                  />
                                )}
                                {isSelected && (
                                  <span
                                    className="absolute -top-0.5 -left-1 text-[13px] leading-none text-amber-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] z-20"
                                    aria-hidden="true"
                                  >
                                    <RpgIcon name="play" className="w-3 h-3" />
                                  </span>
                                )}
                                {showExpiryBadge && shelfExp && (
                                  <span
                                    className={`absolute -top-1 -right-1.5 px-1 py-[1px] rounded-[3px] text-[9.5px] font-black leading-none text-white shadow-sm border border-white/60 z-20 whitespace-nowrap ${
                                      shelfExp.tone === 'today' || shelfExp.tone === 'urgent'
                                        ? 'bg-[#dc2626]'
                                        : shelfExp.tone === 'soon'
                                          ? 'bg-[#ea580c]'
                                          : 'bg-[#2563eb]'
                                    }`}
                                    title={getBatchBreakdownText(state.inventoryBatches, itemId, stock) || shelfExp.text}
                                  >
                                    {shelfBadgeText}
                                  </span>
                                )}
                              </div>

                              {/* Spacious Readable Price Plaque */}
                              <div className="wood-price-tag flex-1 min-w-0 h-[92%] px-2 py-[2px] flex flex-col justify-center gap-[2px] overflow-hidden self-center">
                                <div className="flex items-center justify-between gap-1.5 min-w-0">
                                  <span className="text-[16.5px] font-black tracking-tight leading-none truncate text-[#241005]">
                                    {def.name}
                                  </span>
                                  <span className={`text-[16px] font-black tabular-nums leading-none shrink-0 ${isShelfDiscounted ? 'text-[#b91c1c]' : 'text-[#8f3f06]'}`}>
                                    {displayPrice}G
                                  </span>
                                </div>
                                <div className="grid grid-cols-[56px_1fr_auto] items-center gap-1 text-[12.5px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
                                  {isOutOfStock ? (
                                    <span className="justify-self-start bg-[#a8241c] text-white px-1.5 py-[1px] rounded-[3px] text-[11.5px] font-extrabold leading-none">
                                      売切
                                    </span>
                                  ) : (
                                    <span className="text-left">在庫{stock}</span>
                                  )}
                                  <span className="text-left" title={`${sold.toLocaleString()}個`}>
                                    販売{formatShelfSoldCount(sold)}
                                  </span>
                                  <span className="text-right text-[#8a4510]">需要{def.demand}</span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (() => {
                    const sortedEntries = [...nonShelfEntries].sort((a, b) => {
                      const inA = a.count > 0 ? 1 : 0;
                      const inB = b.count > 0 ? 1 : 0;
                      if (inA !== inB) return inB - inA;
                      if (inA > 0) return b.count - a.count || b.def.price - a.def.price;
                      const soldA = state.soldCounts[a.def.id] ?? 0;
                      const soldB = state.soldCounts[b.def.id] ?? 0;
                      return soldB - soldA || b.def.price - a.def.price;
                    });

                    return (
                      <div
                        className="wood-shelf-body flex-1 min-h-0 overflow-y-auto"
                        data-testid="inline-warehouse-body"
                      >
                        {sortedEntries.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-[13.5px] font-bold text-amber-100 px-3 text-center">
                            <span>倉庫に在庫がありません</span>
                          </div>
                        ) : (
                          <div
                            className={`grid grid-cols-2 p-[2px] gap-x-[8px] gap-y-[2px] ${
                              sortedEntries.length <= 10 ? 'grid-rows-5 h-full' : 'auto-rows-[64px]'
                            }`}
                            role="listbox"
                            aria-label="倉庫棚"
                            data-testid="inline-warehouse-grid"
                          >
                            {sortedEntries.map(({ def, count }) => {
                              const useEffect = getItemUseEffect(def);
                              const sold = state.soldCounts[def.id] ?? 0;
                              const isOutOfStock = count <= 0;
                              const whDaysLeft = !isOutOfStock
                                ? getShortestDaysLeft(state.inventoryBatches, def.id, count)
                                : null;
                              const whExpFmt = !isOutOfStock
                                ? formatExpiryStatus(def.id, whDaysLeft)
                                : null;
                              const isWhSelected = isInspectingWh && selectedWhItemId === def.id;
                              return (
                                <div
                                  key={def.id}
                                  role="option"
                                  aria-selected={isWhSelected}
                                  tabIndex={0}
                                  data-testid={`inline-wh-slot-${def.id}`}
                                  onClick={() => {
                                    const now = Date.now();
                                    const prev = lastWhTapRef.current;
                                    if (prev && prev.id === def.id && now - prev.time <= 420) {
                                      lastWhTapRef.current = null;
                                      setSelectedWhItemId(null);
                                      onPlaceOnShelf(state.selectedShelfIndex, def.id);
                                      setCabinetMode('shelf');
                                    } else {
                                      playSfx('cursor', state.soundEnabled);
                                      lastWhTapRef.current = { id: def.id, time: now };
                                      setSelectedWhItemId(def.id);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      if (isWhSelected) {
                                        setSelectedWhItemId(null);
                                        onPlaceOnShelf(state.selectedShelfIndex, def.id);
                                        setCabinetMode('shelf');
                                      } else {
                                        playSfx('cursor', state.soundEnabled);
                                        setSelectedWhItemId(def.id);
                                      }
                                    }
                                  }}
                                  className={`wood-shelf-slot w-full h-full px-1.5 pt-0 pb-[3px] flex items-end justify-center gap-1.5 text-left cursor-pointer select-none min-w-0 overflow-visible hover:brightness-105 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                    isWhSelected ? 'is-selected' : ''
                                  }`}
                                >
                                  <div className="relative w-[46px] h-[46px] flex items-center justify-center shrink-0">
                                    <span
                                      className="absolute bottom-[1px] w-8 h-[4px] rounded-full bg-black/65 blur-[1px]"
                                      aria-hidden="true"
                                    />
                                    <img
                                      src={def.icon}
                                      alt={def.name}
                                      className={`item-pixel w-[40px] h-[40px] object-contain select-none shelf-item-shadow relative z-10 ${
                                        isOutOfStock ? 'opacity-35 grayscale-[60%]' : 'opacity-100'
                                      }`}
                                      draggable={false}
                                    />
                                    {whExpFmt && whExpFmt.tone !== 'none' && (
                                      <span
                                        className={`absolute -top-0.5 -right-1 px-1 py-[1px] rounded-[3px] text-[9px] font-black leading-none text-white border border-white/60 z-20 whitespace-nowrap ${
                                          whExpFmt.tone === 'today' || whExpFmt.tone === 'urgent'
                                            ? 'bg-[#dc2626]'
                                            : whExpFmt.tone === 'soon'
                                              ? 'bg-[#ea580c]'
                                              : 'bg-[#2563eb]'
                                        }`}
                                      >
                                        {whExpFmt.shortText}
                                      </span>
                                    )}
                                  </div>

                                  <div className="wood-price-tag flex-1 min-w-0 h-[90%] px-2 py-[2px] flex flex-col justify-center gap-[2px] overflow-hidden self-center">
                                    <div className="flex items-center justify-between gap-1 min-w-0">
                                      <span className="text-[14.5px] font-black tracking-tight leading-none truncate text-[#241005]">
                                        {def.name}
                                      </span>
                                      <span className="text-[14px] font-black tabular-nums leading-none shrink-0 text-[#8f3f06]">
                                        {def.price.toLocaleString()}G
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
                                      <div className="flex items-center gap-1 min-w-0">
                                        {isOutOfStock ? (
                                          <span className="bg-[#6b7280] text-white px-1 py-[1px] rounded-[3px] text-[10px] font-extrabold leading-none">
                                            枠0
                                          </span>
                                        ) : (
                                          <span className="font-extrabold text-[#2c1509]">
                                            在庫{formatCompactCount(count)}
                                          </span>
                                        )}
                                        <span className="text-[#6e4526] text-[10.5px]">
                                          販{formatCompactCount(sold)}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {useEffect && count > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onUseItem(def.id);
                                            }}
                                            title={useEffect.description}
                                            className="px-1.5 py-[1px] rounded border border-[#166534] bg-[#dcfce7] text-[#14532d] text-[9.5px] font-black leading-none cursor-pointer hover:brightness-95"
                                          >
                                            使う
                                          </button>
                                        )}
                                        {isOutOfStock && onRemoveEmptyInventorySlot && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playSfx('action', state.soundEnabled);
                                              onRemoveEmptyInventorySlot(def.id);
                                            }}
                                            title="空き枠を消す"
                                            className="px-1.5 py-[1px] rounded border border-[#6b7280] bg-[#f3f4f6] text-[#374151] text-[9.5px] font-black leading-none cursor-pointer hover:brightness-95"
                                          >
                                            消
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                            {sortedEntries.length < 10 &&
                              Array.from({ length: 10 - sortedEntries.length }).map((_, i) => (
                                <div
                                  key={`in-wh-empty-${i}`}
                                  className="wood-shelf-slot is-empty w-full h-full px-2 flex items-center justify-center opacity-50"
                                  aria-hidden="true"
                                />
                              ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </div>
        </div>

        <ShopBottomPanel
          state={state}
          activityLog={activityLog}
          cabinetMode={cabinetMode}
          isInspectingWh={isInspectingWh}
          selectedSlotId={selectedSlotId}
          inspectorPage={inspectorPage}
          toggleInspectorPage={toggleInspectorPage}
          confirmDiscardShelf={confirmDiscardShelf}
          setConfirmDiscardShelf={setConfirmDiscardShelf}
          setSelectedWhItemId={setSelectedWhItemId}
          setCabinetMode={setCabinetMode}
          openInPlaceWarehouse={openInPlaceWarehouse}
          onPlaceOnShelf={onPlaceOnShelf}
          onRemoveFromShelf={onRemoveFromShelf}
          onRemoveEmptyInventorySlot={onRemoveEmptyInventorySlot}
          onOpenProcessForItem={onOpenProcessForItem}
          onUseItem={onUseItem}
          onDiscardItem={onDiscardItem}
          onToggleItemAutoRestock={onToggleItemAutoRestock}
        />
      </div>

      {/* 3. CONSOLIDATED 7-BUTTON LARGE RPG COMMAND DOCK */}
      <nav
        aria-label="メインコマンド"
        className="h-[56px] shrink-0 px-2.5 bg-gradient-to-b from-[#4a2511] to-[#2e1508] border-t-[2.5px] border-[#6e3e1c] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={onToggleProceed}
          aria-pressed={state.isRunning}
          className={`h-[42px] px-5 rounded-[8px] border-2 font-extrabold text-[16.5px] whitespace-nowrap cursor-pointer transition-all shadow-md shrink-0 inline-flex items-center justify-center gap-1.5 ${
            state.isRunning
              ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-[#3d1c0a] text-[#2c1509]'
              : 'bg-gradient-to-b from-emerald-500 to-emerald-700 border-[#133b22] text-white hover:brightness-110'
          }`}
        >
          <RpgIcon name={state.isRunning ? 'pause' : 'play'} className="w-3.5 h-3.5" />
          <span>{state.isRunning ? '停止' : '進行'}</span>
        </button>

        <div className="flex-1 grid grid-cols-6 gap-1.5 h-[42px]">
          {DOCK_COMMANDS.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              onClick={() => onOpenPanel(cmd.id)}
              className={`parchment-pill-btn h-full px-2 flex items-center justify-center gap-1.5 text-[15.5px] font-bold leading-none whitespace-nowrap cursor-pointer ${
                activePanel === cmd.id ? 'is-active' : ''
              }`}
            >
              <RpgIcon name={cmd.iconName} className="w-4 h-4" />
              <span className="truncate">{cmd.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Floating drag preview following finger/mouse while swapping shelf slots */}
      {shelfDrag?.active && (() => {
        const dragDef = getEffectiveItemDef(state, shelfDrag.itemId) ?? SPEC_ITEM_MAP[shelfDrag.itemId];
        if (!dragDef) return null;
        return (
          <div
            className="fixed pointer-events-none z-[100] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#241005]/92 border-2 border-amber-300 shadow-[0_10px_24px_rgba(0,0,0,0.65)] scale-105"
            style={{ left: shelfDrag.x, top: shelfDrag.y }}
            aria-hidden="true"
          >
            <img
              src={dragDef.icon}
              alt=""
              className="item-pixel w-9 h-9 object-contain shrink-0"
              draggable={false}
            />
            <span className="text-[14px] font-black text-amber-100 whitespace-nowrap">
              {dragDef.name}
            </span>
          </div>
        );
      })()}
    </section>
  );
};
