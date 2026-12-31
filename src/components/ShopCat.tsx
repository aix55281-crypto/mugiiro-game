import React, { useEffect, useRef, useState } from 'react';
import { ASSET_PATHS } from '../game/gameData';

export type CatEventType =
  | 'register'
  | 'counter'
  | 'floor'
  | 'petted'
  | 'customer_startle';

export type CatSpotId =
  | 'floor_left'
  | 'floor_center'
  | 'floor_right'
  | 'counter_left'
  | 'register'
  | 'counter_right';

type CatAction = 'idle' | 'sit' | 'walk' | 'jump' | 'surprised';
type CatFacing = 'front' | 'back' | 'left' | 'right';

interface CatSpot {
  id: CatSpotId;
  leftPct: number;
  bottomPct: number;
  widthPx: number;
  surface: 'floor' | 'counter' | 'register';
  defaultFacing: CatFacing;
}

// Coordinates pixel-calibrated to shop_counter_bg.jpg with object-cover object-[18%_center]
const CAT_SPOTS: Record<CatSpotId, CatSpot> = {
  floor_left: {
    id: 'floor_left',
    leftPct: 22,
    bottomPct: 14,
    widthPx: 46,
    surface: 'floor',
    defaultFacing: 'right',
  },
  floor_center: {
    id: 'floor_center',
    leftPct: 46,
    bottomPct: 9,
    widthPx: 48,
    surface: 'floor',
    defaultFacing: 'front',
  },
  floor_right: {
    id: 'floor_right',
    leftPct: 76,
    bottomPct: 13,
    widthPx: 46,
    surface: 'floor',
    defaultFacing: 'left',
  },
  counter_left: {
    id: 'counter_left',
    leftPct: 35,
    bottomPct: 41,
    widthPx: 39,
    surface: 'counter',
    defaultFacing: 'front',
  },
  register: {
    id: 'register',
    leftPct: 50,
    bottomPct: 49,
    widthPx: 38,
    surface: 'register',
    defaultFacing: 'front',
  },
  counter_right: {
    id: 'counter_right',
    leftPct: 73,
    bottomPct: 41,
    widthPx: 39,
    surface: 'counter',
    defaultFacing: 'left',
  },
};

const SPOT_LIST: CatSpotId[] = [
  'floor_left',
  'floor_center',
  'floor_right',
  'counter_left',
  'register',
  'counter_right',
];

const PET_EMOTES = ['♪', 'にゃ〜！', 'ごろごろ…', '♡', 'なぁに？'];

interface ShopCatProps {
  spriteFilter: string;
  customerPresent: boolean;
  onCatEvent?: (event: CatEventType, meta?: { spotId: CatSpotId }) => void;
}

export const ShopCat: React.FC<ShopCatProps> = ({
  spriteFilter,
  customerPresent,
  onCatEvent,
}) => {
  const [spotId, setSpotId] = useState<CatSpotId>('floor_center');
  const [action, setAction] = useState<CatAction>('sit');
  const [facing, setFacing] = useState<CatFacing>('front');
  const [walkFrame, setWalkFrame] = useState<0 | 1>(0);
  const [moveDurationMs, setMoveDurationMs] = useState<number>(1800);
  const [emote, setEmote] = useState<{ id: number; text: string } | null>(null);

  const spotRef = useRef<CatSpotId>(spotId);
  const onCatEventRef = useRef(onCatEvent);
  const customerPresentRef = useRef(customerPresent);
  const prevCustomerRef = useRef(customerPresent);
  const busyUntilRef = useRef<number>(0);
  const firstMoveDoneRef = useRef<boolean>(false);
  const petTimerRef = useRef<number | null>(null);

  spotRef.current = spotId;
  onCatEventRef.current = onCatEvent;
  customerPresentRef.current = customerPresent;

  useEffect(() => {
    return () => {
      if (petTimerRef.current !== null) {
        window.clearTimeout(petTimerRef.current);
      }
    };
  }, []);

  const showEmote = (text: string) => {
    setEmote({ id: Date.now() + Math.random(), text });
  };

  // Frame toggle during walk (5 FPS retro pixel walk cycle)
  useEffect(() => {
    if (action !== 'walk') return;
    const id = window.setInterval(() => {
      setWalkFrame((f) => (f === 0 ? 1 : 0));
    }, 200);
    return () => window.clearInterval(id);
  }, [action]);

  // React briefly when a customer enters the shop
  useEffect(() => {
    const justEntered = customerPresent && !prevCustomerRef.current;
    prevCustomerRef.current = customerPresent;
    if (!justEntered) return;

    busyUntilRef.current = Date.now() + 1800;
    setAction('surprised');
    setFacing('front');
    showEmote('!');
    onCatEventRef.current?.('customer_startle', { spotId: spotRef.current });

    const t = window.setTimeout(() => {
      setAction('sit');
    }, 1150);
    return () => window.clearTimeout(t);
  }, [customerPresent]);

  // Autonomous cozy wandering: floor strolls, hopping onto counter, sitting on the register!
  useEffect(() => {
    let alive = true;
    let timerId: number | null = null;
    let finishTimerId: number | null = null;

    const scheduleNext = (delayMs: number) => {
      timerId = window.setTimeout(() => {
        if (!alive) return;
        if (Date.now() < busyUntilRef.current) {
          scheduleNext(2200);
          return;
        }

        const curId = spotRef.current;
        const curSpot = CAT_SPOTS[curId];

        // Choose next spot: first move hops straight to the register so players notice it right away
        const candidates = SPOT_LIST.filter(
          (id) =>
            id !== curId && !(customerPresentRef.current && id === 'floor_right')
        );
        let nextId: CatSpotId;
        if (!firstMoveDoneRef.current && curId !== 'register') {
          firstMoveDoneRef.current = true;
          nextId = 'register';
        } else if (curId !== 'register' && Math.random() < 0.3) {
          nextId = 'register';
        } else {
          nextId = candidates[Math.floor(Math.random() * candidates.length)];
        }
        const nextSpot = CAT_SPOTS[nextId];

        const sameSurface = curSpot.surface === nextSpot.surface;
        const dist = Math.hypot(
          nextSpot.leftPct - curSpot.leftPct,
          nextSpot.bottomPct - curSpot.bottomPct
        );

        if (sameSurface) {
          const dir: CatFacing =
            nextSpot.leftPct < curSpot.leftPct
              ? 'left'
              : nextSpot.leftPct > curSpot.leftPct
                ? 'right'
                : 'front';
          const dur = Math.max(1200, Math.min(2600, Math.round(dist * 58)));
          setMoveDurationMs(dur);
          setFacing(dir);
          setAction('walk');
          setSpotId(nextId);

          finishTimerId = window.setTimeout(() => {
            if (!alive) return;
            setFacing(nextSpot.defaultFacing);
            const restPose: CatAction = Math.random() < 0.65 ? 'sit' : 'idle';
            setAction(restPose);
            if (nextSpot.surface === 'floor' && Math.random() < 0.35) {
              showEmote('♪');
              onCatEventRef.current?.('floor', { spotId: nextId });
            }
          }, dur + 80);

          scheduleNext(dur + 4200 + Math.random() * 3400);
        } else {
          // Hop up onto the counter / register or jump back down to the wooden floor
          const dur = 580;
          setMoveDurationMs(dur);
          setFacing(nextSpot.leftPct < curSpot.leftPct ? 'left' : 'right');
          setAction('jump');
          setSpotId(nextId);

          finishTimerId = window.setTimeout(() => {
            if (!alive) return;
            setFacing(nextSpot.defaultFacing);
            if (nextId === 'register') {
              setAction('sit');
              showEmote('ごろごろ…');
              onCatEventRef.current?.('register', { spotId: nextId });
            } else if (nextSpot.surface === 'counter') {
              setAction(Math.random() < 0.5 ? 'idle' : 'sit');
              onCatEventRef.current?.('counter', { spotId: nextId });
            } else {
              setAction('sit');
              onCatEventRef.current?.('floor', { spotId: nextId });
            }
          }, dur + 80);

          scheduleNext(
            nextId === 'register'
              ? 7800 + Math.random() * 3200
              : 4600 + Math.random() * 3400
          );
        }
      }, delayMs);
    };

    // First playful move shortly after entering the shop (hops straight onto the register!)
    scheduleNext(3200);

    return () => {
      alive = false;
      if (timerId !== null) window.clearTimeout(timerId);
      if (finishTimerId !== null) window.clearTimeout(finishTimerId);
    };
  }, []);

  const handlePet = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    busyUntilRef.current = Date.now() + 2600;
    setAction('surprised');
    setFacing('front');
    showEmote(PET_EMOTES[Math.floor(Math.random() * PET_EMOTES.length)]);
    onCatEventRef.current?.('petted', { spotId: spotRef.current });

    if (petTimerRef.current !== null) {
      window.clearTimeout(petTimerRef.current);
    }
    petTimerRef.current = window.setTimeout(() => {
      setAction('sit');
      petTimerRef.current = null;
    }, 1050);
  };

  const spot = CAT_SPOTS[spotId];

  // Pick crisp frame from the sliced character sheet
  let spriteSrc: string = ASSET_PATHS.catSprites.sitting;
  if (action === 'surprised') {
    spriteSrc = ASSET_PATHS.catSprites.surprised;
  } else if (action === 'sit') {
    spriteSrc = ASSET_PATHS.catSprites.sitting;
  } else if (action === 'walk') {
    if (facing === 'left') {
      spriteSrc =
        walkFrame === 0
          ? ASSET_PATHS.catSprites.leftWalk1
          : ASSET_PATHS.catSprites.leftWalk2;
    } else if (facing === 'right') {
      spriteSrc =
        walkFrame === 0
          ? ASSET_PATHS.catSprites.rightWalk1
          : ASSET_PATHS.catSprites.rightWalk2;
    } else {
      spriteSrc =
        walkFrame === 0
          ? ASSET_PATHS.catSprites.frontWalk1
          : ASSET_PATHS.catSprites.frontWalk2;
    }
  } else if (action === 'jump') {
    spriteSrc =
      facing === 'left'
        ? ASSET_PATHS.catSprites.leftWalk1
        : ASSET_PATHS.catSprites.rightWalk1;
  } else {
    if (facing === 'left') spriteSrc = ASSET_PATHS.catSprites.leftIdle;
    else if (facing === 'right') spriteSrc = ASSET_PATHS.catSprites.rightIdle;
    else if (facing === 'back') spriteSrc = ASSET_PATHS.catSprites.backIdle;
    else spriteSrc = ASSET_PATHS.catSprites.frontIdle;
  }

  return (
    <div
      className="pointer-events-none absolute z-[22] -translate-x-1/2"
      style={{
        left: `${spot.leftPct}%`,
        bottom: `${spot.bottomPct}%`,
        width: `${spot.widthPx}px`,
        transitionProperty: 'left, bottom, width',
        transitionDuration: `${moveDurationMs}ms`,
        transitionTimingFunction:
          action === 'jump'
            ? 'cubic-bezier(0.22, 1, 0.36, 1)'
            : 'ease-in-out',
      }}
      data-testid="shop-cat"
    >
      {/* Floating emote bubble above cat */}
      {emote && (
        <span
          key={emote.id}
          aria-hidden="true"
          className="animate-cat-emote pointer-events-none absolute left-1/2 -top-5 whitespace-nowrap rounded-full bg-[#fffaf0]/95 border border-[#7c4d25]/80 px-1.5 py-0.5 text-[10px] font-black text-[#4a2410] shadow-sm z-20"
        >
          {emote.text}
        </span>
      )}

      {/* Grounded contact shadow on register / counter / sunlit floor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[2px] w-[72%] h-[7px] rounded-full bg-[#1d0b03]/45 blur-[1.5px]"
      />

      {/* Interactive cat sprite button (tap to pet!) */}
      <button
        type="button"
        onClick={handlePet}
        title="看板猫をなでる"
        aria-label="看板猫をなでる"
        className="pointer-events-auto relative block w-full cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-md"
      >
        <img
          src={spriteSrc}
          alt="お店の看板猫"
          draggable={false}
          className={`item-pixel relative block w-full h-auto select-none transition-[filter] duration-1000 drop-shadow-[0_2px_3px_rgba(20,8,2,0.5)] ${
            action === 'jump'
              ? 'animate-cat-hop'
              : action === 'surprised'
                ? 'animate-char-cat-react'
                : action === 'idle' || action === 'sit'
                  ? 'animate-cat-breathe'
                  : ''
          }`}
          style={{ filter: spriteFilter }}
        />
      </button>
    </div>
  );
};
