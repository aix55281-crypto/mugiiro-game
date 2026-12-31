/* ■ むぎいろ堂 昼BGM「むぎいろ堂の昼下がり」
 * 音声ファイル不要・Web Audio API 完全コード生成 (108 BPM / Cメジャー 16小節ループ)
 */

interface DayEvent {
  t: number;
  type: 'flute' | 'harp' | 'bass' | 'pad' | 'shaker' | 'wood';
  m: number;
  d: number;
}

const BPM = 108;
const E = 60 / BPM / 2; // 8分音符の長さ
const STEPS_PER_BAR = 8;

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (k: string) => (PC[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? 11 : 0)) % 12;

const CHORD_KIND: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [4, 7, 10],
  m7: [3, 7, 10],
  maj7: [4, 7, 11],
};

// 明るく親しみやすいRPG商店の16小節進行
const CHORDS = [
  'C', 'G', 'Am', 'Em',
  'F', 'C', 'Dm7', 'G',
  'C', 'F', 'G', 'Am',
  'F', 'G', 'C', 'G',
];

// 各小節の主旋律 (音名:8分音符数)
const MELODY_BARS = [
  'E5:1 G5:1 C6:2 B5:1 G5:1 E5:2',
  'D5:1 G5:1 B5:2 A5:1 G5:1 D5:2',
  'C5:1 E5:1 A5:2 G5:1 E5:1 C5:2',
  'B4:2 E5:2 G5:2 E5:2',
  'A4:1 C5:1 F5:2 E5:1 D5:1 C5:2',
  'E5:1 G5:1 C6:2 G5:2 E5:2',
  'F5:2 A5:1 G5:1 F5:2 D5:2',
  'G5:2 A5:1 B5:1 G5:2 -:2',

  'E5:1 F5:1 G5:2 C6:2 B5:1 A5:1',
  'A5:2 C6:1 B5:1 A5:2 F5:2',
  'G5:1 A5:1 B5:2 D6:2 C6:1 B5:1',
  'A5:2 E5:2 C5:2 -:2',
  'F5:1 A5:1 C6:2 B5:1 A5:1 G5:2',
  'B5:1 D6:1 G6:2 F6:1 E6:1 D6:2',
  'C6:2 G5:1 E5:1 C5:2 E5:1 G5:1',
  'D5:2 G5:2 -:4',
];

const ARP_PATTERN = 'r-2-1-2-';
const SHAKER_PATTERN = 's-s-s-ss';
const WOOD_PATTERN = '--w---w-';

function buildDaySong(): { ev: DayEvent[]; len: number } {
  const ev: DayEvent[] = [];

  MELODY_BARS.forEach((bar, b) => {
    let pos = 0;
    bar.split(' ').forEach((tok) => {
      const [n, dStr] = tok.split(':');
      const dSteps = Number(dStr);
      if (n !== '-') {
        const match = n.match(/^([A-G][#b]?)(\d)$/);
        if (match) {
          const [, k, oct] = match;
          const midi = pc(k) + 12 * (Number(oct) + 1);
          ev.push({
            t: (b * STEPS_PER_BAR + pos) * E,
            type: 'flute',
            m: midi,
            d: dSteps * E * 0.92,
          });
        }
      }
      pos += dSteps;
    });
  });

  CHORDS.forEach((chordStr, b) => {
    const match = chordStr.match(/^([A-G][#b]?)(.*)$/);
    if (!match) return;
    const [, k, kind] = match;
    const intervals = CHORD_KIND[kind] ?? CHORD_KIND[''];
    const notes = intervals
      .map((iv) => 55 + ((pc(k) + iv + 5) % 12))
      .sort((a, z) => a - z);
    const barOffset = b * STEPS_PER_BAR;

    for (let j = 0; j < STEPS_PER_BAR; j++) {
      const t = (barOffset + j) * E;
      if (ARP_PATTERN[j] === 'r') {
        ev.push({ t, type: 'bass', m: 36 + pc(k), d: E * 1.9 });
      } else if (ARP_PATTERN[j] !== '-') {
        const nIdx = Number(ARP_PATTERN[j]) % notes.length;
        ev.push({ t, type: 'harp', m: notes[nIdx] + 12, d: E * 1.6 });
      }
      if (SHAKER_PATTERN[j] === 's') {
        ev.push({ t, type: 'shaker', m: 0, d: 0.045 });
      }
      if (WOOD_PATTERN[j] === 'w' && b % 2 === 1) {
        ev.push({ t, type: 'wood', m: 0, d: 0.06 });
      }
    }

    notes.forEach((m) => {
      ev.push({ t: barOffset * E, type: 'pad', m, d: E * STEPS_PER_BAR });
    });
  });

  ev.sort((a, z) => a.t - z.t);
  return { ev, len: CHORDS.length * STEPS_PER_BAR * E };
}

type OutNode = GainNode & {
  dry?: GainNode;
  echo?: DelayNode;
  fb?: GainNode;
  comp?: DynamicsCompressorNode;
};

const STOP_KEY = '__mugiiroStopDayBgm';
const prevStop = (globalThis as Record<string, unknown>)[STOP_KEY];
if (typeof prevStop === 'function') {
  try {
    (prevStop as () => void)();
  } catch {
    // Ignore stale HMR cleanup errors
  }
}

let ac: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let dryBus: GainNode | null = null;
let out: OutNode | null = null;
let timer: number | undefined;
let song: { ev: DayEvent[]; len: number } | null = null;
let idx = 0;
let base = 0;
let currentVolume = scaledVolume(0.5);
let sessionId = 0;
let visibilityBound = false;
let resumeBound = false;

const GESTURE_EVENTS: Array<keyof WindowEventMap> = ['pointerdown', 'click', 'touchend', 'keydown'];

function removeResumeListeners(): void {
  if (!resumeBound || typeof window === 'undefined') return;
  for (const evt of GESTURE_EVENTS) {
    window.removeEventListener(evt, onFirstResumeGesture, true);
  }
  resumeBound = false;
}

function onFirstResumeGesture(): void {
  if (!ac || !out) {
    removeResumeListeners();
    return;
  }
  if (ac.state === 'running') {
    removeResumeListeners();
    return;
  }
  ac.resume()
    .then(() => {
      if (ac && ac.state === 'running') {
        removeResumeListeners();
      }
    })
    .catch(() => {
      // Keep listeners registered until resume succeeds
    });
}

function bindResumeOnGesture(): void {
  if (resumeBound || typeof window === 'undefined') return;
  for (const evt of GESTURE_EVENTS) {
    window.addEventListener(evt, onFirstResumeGesture, true);
  }
  resumeBound = true;
}

function scaledVolume(volume: number): number {
  const clamped = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.5;
  return clamped <= 0.001 ? 0 : Math.pow(clamped, 1.8) * 0.95;
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) {
      ac.suspend().catch(() => {});
    } else if (out) {
      ac.resume().catch(() => {});
    }
  });
  visibilityBound = true;
}

function midiToFreq(m: number): number {
  return 440 * 2 ** ((m - 69) / 12);
}

function playNote(n: DayEvent, t: number): void {
  if (!ac || !dryBus || !out) return;
  const g = ac.createGain();
  g.connect(dryBus);
  g.gain.setValueAtTime(0.0001, t);

  if (n.type === 'shaker') {
    if (!noise) return;
    const src = ac.createBufferSource();
    const hp = ac.createBiquadFilter();
    src.buffer = noise;
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    src.connect(hp).connect(g);
    g.gain.linearRampToValueAtTime(0.025, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    src.start(t);
    src.stop(t + n.d + 0.02);
    return;
  }

  if (n.type === 'wood') {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(760, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.04);
    o.connect(g);
    g.gain.linearRampToValueAtTime(0.045, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    o.start(t);
    o.stop(t + n.d + 0.02);
    return;
  }

  const o = ac.createOscillator();
  const f = midiToFreq(n.m);
  o.frequency.value = f;

  if (n.type === 'flute') {
    o.type = 'triangle';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    o.connect(lp).connect(g);
    // やさしいビブラート
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.005, t + 0.22);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + n.d + 0.25);

    g.gain.linearRampToValueAtTime(0.11, t + 0.028);
    g.gain.setValueAtTime(0.095, t + Math.max(0.03, n.d * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.d + 0.12);
    o.start(t);
    o.stop(t + n.d + 0.15);
    return;
  }

  if (n.type === 'harp') {
    o.type = 'triangle';
    o.connect(g);
    g.gain.linearRampToValueAtTime(0.065, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    o.start(t);
    o.stop(t + n.d + 0.05);
    return;
  }

  if (n.type === 'bass') {
    o.type = 'triangle';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    o.connect(lp).connect(g);
    g.gain.linearRampToValueAtTime(0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    o.start(t);
    o.stop(t + n.d + 0.05);
    return;
  }

  // pad
  o.type = 'sine';
  o.connect(g);
  g.gain.linearRampToValueAtTime(0.018, t + 0.18);
  g.gain.setValueAtTime(0.016, t + Math.max(0.2, n.d - 0.18));
  g.gain.linearRampToValueAtTime(0.0001, t + n.d + 0.15);
  o.start(t);
  o.stop(t + n.d + 0.2);
}

function tick(): void {
  if (!ac || !song || ac.state !== 'running') return;
  if (base + song.ev[idx].t < ac.currentTime - 0.5) {
    base = ac.currentTime + 0.08;
  }
  for (;;) {
    const t = base + song.ev[idx].t;
    if (t > ac.currentTime + 0.3) break;
    if (t > ac.currentTime - 0.1) playNote(song.ev[idx], t);
    if (++idx === song.ev.length) {
      idx = 0;
      base += song.len;
    }
  }
}

export function isDayBgmPlaying(): boolean {
  return out !== null;
}

export function setDayBgmVolume(volume: number): void {
  currentVolume = scaledVolume(volume);
  if (out && ac) {
    const now = ac.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(currentVolume, now + 0.03);
  }
}

export function stopDayBgm(): void {
  sessionId += 1;
  const mySession = sessionId;
  removeResumeListeners();
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
  const old = out;
  const oldDry = dryBus;
  out = null;
  dryBus = null;
  const ctx = ac;
  if (!ctx) return;
  if (old) {
    const now = ctx.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + 0.04);
    window.setTimeout(() => {
      try {
        oldDry?.disconnect();
        old.echo?.disconnect();
        old.fb?.disconnect();
        old.disconnect();
        old.comp?.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      if (sessionId === mySession && !out && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }, 60);
  } else if (ctx.state === 'running') {
    ctx.suspend().catch(() => {});
  }
}

export function startDayBgm(volume: number): void {
  if (typeof window === 'undefined') return;
  currentVolume = scaledVolume(volume);
  if (out) {
    setDayBgmVolume(volume);
    if (ac && ac.state !== 'running') {
      ac.resume().catch(() => {});
      bindResumeOnGesture();
    }
    return;
  }

  const AudioCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return;

  sessionId += 1;

  if (!ac) {
    ac = new AudioCtor();
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.35), ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
    bindVisibility();
  }

  song = buildDaySong();
  const bus = ac.createGain();
  bus.gain.value = 1;
  const masterGain: OutNode = ac.createGain();
  masterGain.gain.value = currentVolume;
  const comp = ac.createDynamicsCompressor();
  bus.connect(masterGain);
  masterGain.connect(comp);
  comp.connect(ac.destination);

  // 店の木の響きをイメージした控えめなエコー (必ず masterGain を通す！)
  const echo = ac.createDelay(1.5);
  const fb = ac.createGain();
  echo.delayTime.value = E * 1.5;
  fb.gain.value = 0.18;
  bus.connect(echo);
  echo.connect(fb);
  fb.connect(echo);
  fb.connect(masterGain);

  masterGain.dry = bus;
  masterGain.echo = echo;
  masterGain.fb = fb;
  masterGain.comp = comp;
  dryBus = bus;
  out = masterGain;

  idx = 0;
  base = ac.currentTime + 0.1;
  timer = window.setInterval(tick, 50);

  ac.resume()
    .then(() => {
      if (ac && ac.state === 'running' && out) {
        removeResumeListeners();
        tick();
      }
    })
    .catch(() => {
      if (out) bindResumeOnGesture();
    });
  if (ac.state !== 'running') {
    bindResumeOnGesture();
  } else {
    tick();
  }
}

(globalThis as Record<string, unknown>)[STOP_KEY] = stopDayBgm;
const hotDay = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (hotDay) {
  hotDay.dispose(() => {
    stopDayBgm();
  });
}
