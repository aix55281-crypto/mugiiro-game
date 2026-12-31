/* ■ ティコ魔法堂 夜BGM v5.1「店主の夜ふかし」
 * 設定画面のBGM ON/OFF・ボリュームと連動するためのモジュール版
 */

interface NightSong {
  name: string;
  bpm: number;
  swing: number;
  lead: keyof typeof TONE;
  arp: string;
  drum: string;
  chords: string;
  mel: string;
}

interface NightEvent {
  t: number;
  type: string;
  m: number;
  d: number;
}

const TIKO_NIGHTS: NightSong[] = [
  {
    name: '店主の夜ふかし',
    bpm: 92,
    swing: 0.25,
    lead: 'box',
    arp: 'r-2-r-1-',
    drum: '----h---',
    chords: 'D Bm G A D F#m G D',
    mel: 'F#6:1 -:1 A6:1 -:1 F#6:2 D6:2|B5:1 D6:1 F#6:2 -:4|G6:1 -:1 B6:1 -:1 G6:2 D6:2|E6:3 C#6:1 A5:4|F#6:1 E6:1 D6:2 A5:4|C#6:1 -:1 F#6:2 A6:4|G6:2 F#6:2 E6:2 B5:2|D6:4 -:4',
  },
];

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (k: string) => (PC[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? 11 : 0)) % 12;
const KIND: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [4, 7, 10],
  m7: [3, 7, 10],
  maj7: [4, 7, 11],
};

// 音色: [波形, 立ち上がり秒, 音量, 減衰型か]
const TONE: Record<string, [OscillatorType, number, number, number?]> = {
  flute: ['sine', 0.1, 0.15],
  box: ['sine', 0.005, 0.14, 1],
  harp: ['triangle', 0.01, 0.2, 1],
  keys: ['triangle', 0.03, 0.16],
  reed: ['square', 0.04, 0.045],
  back: ['triangle', 0.01, 0.08, 1],
  bass: ['triangle', 0.01, 0.2, 1],
  pad: ['sine', 0.8, 0.022],
};

function build(s: NightSong): { ev: NightEvent[]; E: number; len: number } {
  const E = 60 / s.bpm / 2;
  const B = s.arp.length;
  const ev: NightEvent[] = [];
  const add = (step: number, type: string, m: number, d: number) => {
    const swung = step + (step % 2 ? s.swing || 0 : 0);
    ev.push({ t: swung * E, type, m, d });
  };

  s.mel.split('|').forEach((bar, b) => {
    let p = 0;
    bar.split(' ').forEach((x) => {
      const [n, d] = x.split(':');
      if (n !== '-') {
        const match = n.match(/^([A-G][#b]?)(\d)$/);
        if (match) {
          const [, k, oct] = match;
          const m = pc(k) + 12 * (+oct + 1);
          // オルゴールは短い音でも余韻を残す
          add(b * B + p, s.lead, m, s.lead === 'box' ? Math.max(+d * E, 1.4) : +d * E * 0.95);
        }
      }
      p += +d;
    });
  });

  const chords = s.chords.split(' ');
  chords.forEach((c, b) => {
    const match = c.match(/^([A-G][#b]?)(.*)$/);
    if (!match) return;
    const [, k, kind] = match;
    const ch = KIND[kind].map((v) => 55 + ((pc(k) + v + 5) % 12)).sort((a, z) => a - z);
    const o = b * B;
    for (let j = 0; j < B; j++) {
      if (s.arp[j] === 'r') add(o + j, 'bass', 36 + pc(k), 1.4);
      else if (s.arp[j] !== '-') add(o + j, 'back', ch[+s.arp[j]], 1);
      if (s.drum[j] !== '-') add(o + j, s.drum[j], 0, 0.15);
    }
    ch.forEach((m) => add(o, 'pad', m, E * B));
  });

  ev.sort((a, z) => a.t - z.t);
  return { ev, E, len: chords.length * B * E };
}

type OutNode = GainNode & {
  dry?: GainNode;
  echo?: DelayNode;
  fb?: GainNode;
  comp?: DynamicsCompressorNode;
};

const STOP_KEY = '__mugiiroStopNightBgm';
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
let song: { ev: NightEvent[]; E: number; len: number } | null = null;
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
  return clamped <= 0.001 ? 0 : Math.pow(clamped, 1.8) * 1.05;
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

function playNote(n: NightEvent, t: number): void {
  if (!ac || !dryBus || !out) return;
  const startT = Math.max(t, ac.currentTime + 0.015);
  const g = ac.createGain();
  g.gain.value = 0;
  g.connect(dryBus);
  g.gain.setValueAtTime(0, startT);

  if (n.type === 'h') {
    if (!noise) {
      disconnectNodes(g);
      return;
    }
    const src = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    src.buffer = noise;
    f.type = 'highpass';
    f.frequency.value = 6000;
    src.connect(f).connect(g);
    g.gain.linearRampToValueAtTime(0.036, startT + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, startT + 0.08);
    g.gain.linearRampToValueAtTime(0, startT + 0.095);
    src.onended = () => disconnectNodes(src, f, g);
    src.start(startT);
    src.stop(startT + 0.11);
    return;
  }

  const o = ac.createOscillator();
  o.connect(g);
  if (n.type === 'k') {
    o.frequency.setValueAtTime(130, startT);
    o.frequency.exponentialRampToValueAtTime(55, startT + 0.15);
    g.gain.linearRampToValueAtTime(0.28, startT + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, startT + 0.2);
    g.gain.linearRampToValueAtTime(0, startT + 0.22);
    o.onended = () => disconnectNodes(o, g);
    o.start(startT);
    o.stop(startT + 0.235);
    return;
  }

  const [wave, attack, vol, decay] = TONE[n.type];
  const f = 440 * 2 ** ((n.m - 69) / 12);
  o.type = wave;
  o.frequency.value = f;
  const attackEnd = startT + Math.max(0.008, attack);
  g.gain.linearRampToValueAtTime(vol, attackEnd);
  let releaseEnd: number;
  if (decay) {
    const decayEnd = Math.max(attackEnd + 0.02, startT + n.d);
    releaseEnd = decayEnd + 0.03;
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
  } else {
    const sustainEnd = Math.max(attackEnd + 0.01, startT + n.d);
    releaseEnd = sustainEnd + 0.3;
    g.gain.linearRampToValueAtTime(vol, sustainEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
  }

  let lfo: OscillatorNode | null = null;
  let depth: GainNode | null = null;
  if (n.type === 'flute' || n.type === 'reed') {
    // 生演奏らしくするため、少し遅れて揺れを入れる
    lfo = ac.createOscillator();
    depth = ac.createGain();
    lfo.frequency.value = 5;
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, startT);
    depth.gain.linearRampToValueAtTime(f * 0.006, Math.min(startT + 0.6, releaseEnd));
    depth.gain.linearRampToValueAtTime(0, releaseEnd + 0.01);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(startT);
    lfo.stop(releaseEnd + 0.025);
  }

  o.onended = () => disconnectNodes(o, lfo, depth, g);
  o.start(startT);
  o.stop(releaseEnd + 0.025);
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

export function isNightBgmPlaying(): boolean {
  return out !== null;
}

export function setNightBgmVolume(volume: number): void {
  currentVolume = scaledVolume(volume);
  if (out && ac) {
    const now = ac.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(currentVolume, now + 0.03);
  }
}

export function stopNightBgm(): void {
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
    // こだまと予約済みの音が残らないよう、少し後に丸ごと切り離し AudioContext を停止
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

export function startNightBgm(volume: number): void {
  if (typeof window === 'undefined') return;
  currentVolume = scaledVolume(volume);
  if (out) {
    setNightBgmVolume(volume);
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
    noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
    const a = noise.getChannelData(0);
    for (let k = 0; k < a.length; k++) a[k] = Math.random() * 2 - 1;
    bindVisibility();
  }

  song = build(TIKO_NIGHTS[0]);
  const bus = ac.createGain();
  bus.gain.value = 1;
  const masterGain: OutNode = ac.createGain();
  masterGain.gain.value = currentVolume;
  const comp = ac.createDynamicsCompressor();
  bus.connect(masterGain);
  masterGain.connect(comp);
  comp.connect(ac.destination);

  // エコー出力も必ず masterGain を通す！
  const echo = ac.createDelay(2);
  const fb = ac.createGain();
  echo.delayTime.value = song.E * 1.5;
  fb.gain.value = 0.25;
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

(globalThis as Record<string, unknown>)[STOP_KEY] = stopNightBgm;
const hotNight = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (hotNight) {
  hotNight.dispose(() => {
    stopNightBgm();
  });
}
