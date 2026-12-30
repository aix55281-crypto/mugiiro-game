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

type OutNode = GainNode & { fb?: GainNode };

let ac: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let out: OutNode | null = null;
let timer: number | undefined;
let song: { ev: NightEvent[]; E: number; len: number } | null = null;
let idx = 0;
let base = 0;
let currentVolume = 0.5;
let visibilityBound = false;
let resumeBound = false;

function onFirstResumeGesture(): void {
  if (resumeBound && typeof window !== 'undefined') {
    window.removeEventListener('pointerdown', onFirstResumeGesture, true);
    window.removeEventListener('keydown', onFirstResumeGesture, true);
    resumeBound = false;
  }
  if (ac && out && ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }
}

function bindResumeOnGesture(): void {
  if (resumeBound || typeof window === 'undefined') return;
  window.addEventListener('pointerdown', onFirstResumeGesture, true);
  window.addEventListener('keydown', onFirstResumeGesture, true);
  resumeBound = true;
}

function scaledVolume(volume: number): number {
  const clamped = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.5;
  return clamped * 1.4; // 元スクリプトの out.gain.value = 0.8 (基準音量 ~0.55-0.8) とバランスを合わせる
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

function playNote(n: NightEvent, t: number): void {
  if (!ac || !out) return;
  const g = ac.createGain();
  g.connect(out);
  g.gain.setValueAtTime(0, t);

  if (n.type === 'h') {
    if (!noise) return;
    const src = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    src.buffer = noise;
    f.type = 'highpass';
    f.frequency.value = 6000;
    src.connect(f).connect(g);
    g.gain.linearRampToValueAtTime(0.04, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.start(t);
    src.stop(t + 0.1);
    return;
  }

  const o = ac.createOscillator();
  o.connect(g);
  if (n.type === 'k') {
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
    g.gain.linearRampToValueAtTime(0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.start(t);
    o.stop(t + 0.22);
    return;
  }

  const [wave, attack, vol, decay] = TONE[n.type];
  const f = 440 * 2 ** ((n.m - 69) / 12);
  o.type = wave;
  o.frequency.value = f;
  g.gain.linearRampToValueAtTime(vol, t + attack);
  if (decay) {
    g.gain.exponentialRampToValueAtTime(0.001, t + n.d);
  } else {
    g.gain.setValueAtTime(vol, t + Math.max(n.d, attack));
    g.gain.linearRampToValueAtTime(0, t + n.d + 0.3);
  }

  if (n.type === 'flute' || n.type === 'reed') {
    // 生演奏らしくするため、少し遅れて揺れを入れる
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.006, t + 0.6);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + n.d + 0.4);
  }

  o.start(t);
  o.stop(t + n.d + 0.4);
}

function tick(): void {
  if (!ac || !song) return;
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

export function isNightBgmPlaying(): boolean {
  return out !== null;
}

export function setNightBgmVolume(volume: number): void {
  currentVolume = scaledVolume(volume);
  if (out && ac) {
    out.gain.setTargetAtTime(currentVolume, ac.currentTime, 0.04);
  }
}

export function stopNightBgm(): void {
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
  if (!out || !ac) return;
  const old = out;
  out = null;
  const ctx = ac;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  // こだまと予約済みの音が残らないよう、少し後に丸ごと切り離す
  window.setTimeout(() => {
    try {
      old.disconnect();
      old.fb?.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
  }, 400);
}

export function startNightBgm(volume: number): void {
  if (typeof window === 'undefined') return;
  currentVolume = scaledVolume(volume);
  if (out) {
    setNightBgmVolume(volume);
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
      bindResumeOnGesture();
    }
    return;
  }

  const AudioCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return;

  if (!ac) {
    ac = new AudioCtor();
    noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
    const a = noise.getChannelData(0);
    for (let k = 0; k < a.length; k++) a[k] = Math.random() * 2 - 1;
    bindVisibility();
  }

  ac.resume().catch(() => {});
  if (ac.state === 'suspended') {
    bindResumeOnGesture();
  }
  song = build(TIKO_NIGHTS[0]);
  const gainNode: OutNode = ac.createGain();
  gainNode.gain.value = currentVolume;
  gainNode.connect(ac.destination);

  const echo = ac.createDelay(2);
  const fb = ac.createGain();
  echo.delayTime.value = song.E * 1.5;
  fb.gain.value = 0.25;
  gainNode.connect(echo);
  echo.connect(fb).connect(echo);
  fb.connect(ac.destination);
  gainNode.fb = fb;
  out = gainNode;

  idx = 0;
  base = ac.currentTime + 0.1;
  timer = window.setInterval(tick, 50);
  tick();
}
