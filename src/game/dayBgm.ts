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
  echoLp?: BiquadFilterNode;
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

function disconnectNodes(...nodes: Array<AudioNode | null | undefined>): void {
  for (const node of nodes) {
    if (!node) continue;
    try {
      node.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
  }
}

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
  const startT = Math.max(t, ac.currentTime + 0.015);
  const g = ac.createGain();
  g.gain.value = 0;
  g.connect(dryBus);
  g.gain.setValueAtTime(0, startT);

  if (n.type === 'shaker') {
    if (!noise) {
      disconnectNodes(g);
      return;
    }
    const src = ac.createBufferSource();
    const bp = ac.createBiquadFilter();
    src.buffer = noise;
    bp.type = 'bandpass';
    bp.frequency.value = 5600;
    bp.Q.value = 1.6;
    src.connect(bp).connect(g);
    const releaseEnd = startT + n.d + 0.03;
    g.gain.linearRampToValueAtTime(0.013, startT + 0.012);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    src.onended = () => disconnectNodes(src, bp, g);
    src.start(startT);
    src.stop(releaseEnd + 0.01);
    return;
  }

  if (n.type === 'wood') {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(740, startT);
    o.frequency.exponentialRampToValueAtTime(520, startT + 0.045);
    o.connect(g);
    const decayEnd = startT + Math.max(0.02, n.d);
    const releaseEnd = decayEnd + 0.018;
    g.gain.linearRampToValueAtTime(0.036, startT + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    o.onended = () => disconnectNodes(o, g);
    o.start(startT);
    o.stop(releaseEnd + 0.012);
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
    const attackEnd = startT + 0.032;
    const sustainEnd = Math.max(attackEnd + 0.008, startT + n.d * 0.75);
    const releaseEnd = Math.max(sustainEnd + 0.02, startT + n.d + 0.14);

    // やさしいビブラート（連続ランプで開始・終了）
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, startT);
    depth.gain.linearRampToValueAtTime(f * 0.005, Math.min(startT + 0.22, sustainEnd));
    depth.gain.linearRampToValueAtTime(0, releaseEnd);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(startT);
    lfo.stop(releaseEnd + 0.02);

    g.gain.linearRampToValueAtTime(0.105, attackEnd);
    g.gain.linearRampToValueAtTime(0.088, sustainEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    o.onended = () => disconnectNodes(o, lfo, depth, lp, g);
    o.start(startT);
    o.stop(releaseEnd + 0.02);
    return;
  }

  if (n.type === 'harp') {
    o.type = 'triangle';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    o.connect(lp).connect(g);
    const decayEnd = startT + Math.max(0.04, n.d);
    const releaseEnd = decayEnd + 0.03;
    g.gain.linearRampToValueAtTime(0.058, startT + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    o.onended = () => disconnectNodes(o, lp, g);
    o.start(startT);
    o.stop(releaseEnd + 0.015);
    return;
  }

  if (n.type === 'bass') {
    o.type = 'triangle';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;
    o.connect(lp).connect(g);
    const decayEnd = startT + Math.max(0.05, n.d);
    const releaseEnd = decayEnd + 0.035;
    g.gain.linearRampToValueAtTime(0.135, startT + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    o.onended = () => disconnectNodes(o, lp, g);
    o.start(startT);
    o.stop(releaseEnd + 0.015);
    return;
  }

  // pad（連続ランプで段差クリックを完全防止）
  o.type = 'sine';
  o.connect(g);
  const attackEnd = startT + 0.18;
  const sustainEnd = Math.max(attackEnd + 0.04, startT + n.d - 0.18);
  const releaseEnd = Math.max(sustainEnd + 0.04, startT + n.d + 0.16);
  g.gain.linearRampToValueAtTime(0.018, attackEnd);
  g.gain.linearRampToValueAtTime(0.015, sustainEnd);
  g.gain.linearRampToValueAtTime(0, releaseEnd);
  o.onended = () => disconnectNodes(o, g);
  o.start(startT);
  o.stop(releaseEnd + 0.02);
}

function tick(): void {
  if (!ac || !song || ac.state !== 'running') return;
  if (base + song.ev[idx].t < ac.currentTime - 0.15) {
    base = ac.currentTime + 0.08 - song.ev[idx].t;
  }
  for (;;) {
    const t = base + song.ev[idx].t;
    if (t > ac.currentTime + 0.45) break;
    if (t >= ac.currentTime - 0.02) playNote(song.ev[idx], t);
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
      disconnectNodes(oldDry, old.echo, old.echoLp, old.fb, old, old.comp);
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
  const now = ac.currentTime;
  const bus = ac.createGain();
  bus.gain.value = 1;
  const masterGain: OutNode = ac.createGain();
  masterGain.gain.value = 0;
  masterGain.gain.setValueAtTime(0, now);
  masterGain.gain.linearRampToValueAtTime(currentVolume, now + 0.06);
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  bus.connect(masterGain);
  masterGain.connect(comp);
  comp.connect(ac.destination);

  // 店の木の響きをイメージした控えめで温かいエコー (ローパス付き・必ず masterGain を通す！)
  const echo = ac.createDelay(1.5);
  const echoLp = ac.createBiquadFilter();
  const fb = ac.createGain();
  echo.delayTime.value = E * 1.5;
  echoLp.type = 'lowpass';
  echoLp.frequency.value = 3200;
  fb.gain.value = 0.18;
  bus.connect(echo);
  echo.connect(echoLp);
  echoLp.connect(fb);
  fb.connect(echo);
  fb.connect(masterGain);

  masterGain.dry = bus;
  masterGain.echo = echo;
  masterGain.echoLp = echoLp;
  masterGain.fb = fb;
  masterGain.comp = comp;
  dryBus = bus;
  out = masterGain;

  idx = 0;
  base = ac.currentTime + 0.1;
  timer = window.setInterval(tick, 35);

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
