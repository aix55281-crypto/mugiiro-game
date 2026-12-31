export type SfxKind =
  | 'cursor'
  | 'tab'
  | 'open'
  | 'close'
  | 'coin'
  | 'sale'
  | 'alchemy_ok'
  | 'alchemy_fail'
  | 'action'
  | 'equip'
  | 'exp_item'
  | 'explore_depart'
  | 'boss_depart'
  | 'injury'
  | 'animal'
  | 'clean'
  | 'error';

interface AudioBundle {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
}

const UNLOCK_EVENTS: Array<keyof WindowEventMap> = ['pointerdown', 'keydown'];

let audioCtx: AudioContext | null = null;
let masterOut: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let unlockBound = false;
let visibilityBound = false;

function removeUnlockListeners(): void {
  if (!unlockBound || typeof window === 'undefined') return;
  for (const evt of UNLOCK_EVENTS) {
    window.removeEventListener(evt, handleUnlockGesture, true);
  }
  unlockBound = false;
}

function handleUnlockGesture(): void {
  const res = ensureAudio();
  if (!res) return;
  if (res.ctx.state === 'running') {
    removeUnlockListeners();
    return;
  }
  res.ctx
    .resume()
    .then(() => {
      if (res.ctx.state === 'running') removeUnlockListeners();
    })
    .catch(() => {
      // Keep listener until browser grants audio unlock
    });
}

function bindUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined') return;
  for (const evt of UNLOCK_EVENTS) {
    window.addEventListener(evt, handleUnlockGesture, { capture: true, passive: true });
  }
  unlockBound = true;
}

function bindVisibilityListener(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  });
  visibilityBound = true;
}

function ensureAudio(): AudioBundle | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    masterOut = audioCtx.createGain();
    masterOut.gain.value = 1.0;
    masterOut.connect(comp);
    comp.connect(audioCtx.destination);

    noiseBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.45), audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    bindVisibilityListener();
  }
  if (!masterOut || !noiseBuf) return null;
  return { ctx: audioCtx, out: masterOut, noise: noiseBuf };
}

function playTone(
  res: AudioBundle,
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.22,
  delay = 0,
  endFreq?: number
) {
  const { ctx, out } = res;
  const now = ctx.currentTime + 0.005 + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playNoise(
  res: AudioBundle,
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  gainPeak: number,
  delay = 0,
  q = 1.2
) {
  const { ctx, out, noise } = res;
  const now = ctx.currentTime + 0.005 + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(now);
  src.stop(now + duration + 0.025);
}

function dispatchSfx(kind: SfxKind, res: AudioBundle) {
  switch (kind) {
    case 'cursor':
      // 柔らかい木製クリック＋明瞭な高音
      playTone(res, 560, 0.068, 'triangle', 0.2, 0, 420);
      playTone(res, 1120, 0.048, 'sine', 0.14, 0.005);
      break;
    case 'tab':
      // 羊皮紙めくり風の軽いスウィープ
      playNoise(res, 0.075, 'bandpass', 2400, 0.18, 0, 1.5);
      playTone(res, 720, 0.07, 'triangle', 0.18, 0.01, 880);
      break;
    case 'open':
      playTone(res, 440, 0.09, 'triangle', 0.22, 0);
      playTone(res, 659.25, 0.13, 'sine', 0.24, 0.045);
      break;
    case 'close':
      playTone(res, 587.33, 0.085, 'triangle', 0.2, 0);
      playTone(res, 392, 0.11, 'sine', 0.2, 0.04);
      break;
    case 'coin':
      // 金属感のある硬貨チャリン
      playTone(res, 1174.66, 0.085, 'sine', 0.24, 0);
      playTone(res, 1567.98, 0.11, 'triangle', 0.22, 0.045);
      playTone(res, 2349.32, 0.18, 'sine', 0.18, 0.065);
      break;
    case 'sale':
      // 華やかなレジスター音
      playTone(res, 987.77, 0.09, 'triangle', 0.24, 0);
      playTone(res, 1318.51, 0.11, 'sine', 0.26, 0.042);
      playTone(res, 1661.22, 0.13, 'sine', 0.24, 0.085);
      playTone(res, 1975.53, 0.26, 'sine', 0.28, 0.125);
      playTone(res, 2637.02, 0.26, 'sine', 0.16, 0.13);
      break;
    case 'alchemy_ok':
      // 錬金成功の澄んだアルペジオ＋倍音シマー
      playNoise(res, 0.14, 'highpass', 3600, 0.14, 0);
      playTone(res, 523.25, 0.11, 'triangle', 0.22, 0);
      playTone(res, 659.25, 0.11, 'triangle', 0.22, 0.065);
      playTone(res, 783.99, 0.13, 'triangle', 0.24, 0.13);
      playTone(res, 1046.5, 0.28, 'sine', 0.28, 0.195);
      playTone(res, 1567.98, 0.24, 'sine', 0.16, 0.215);
      break;
    case 'alchemy_fail':
      // 釜のボフッというノイズ＋低音下降
      playNoise(res, 0.24, 'lowpass', 560, 0.26, 0, 0.8);
      playTone(res, 290, 0.16, 'sawtooth', 0.18, 0, 180);
      playTone(res, 215, 0.24, 'sawtooth', 0.16, 0.09, 125);
      break;
    case 'equip':
      // 金属のカキン＋革装着音
      playNoise(res, 0.06, 'bandpass', 1800, 0.22, 0, 2.2);
      playTone(res, 1046.5, 0.1, 'square', 0.14, 0, 740);
      playTone(res, 1480, 0.15, 'triangle', 0.24, 0.04, 1975);
      break;
    case 'exp_item':
      // 育成・訓練の上昇キラキラチャイム
      playTone(res, 587.33, 0.095, 'sine', 0.22, 0);
      playTone(res, 783.99, 0.095, 'sine', 0.22, 0.05);
      playTone(res, 987.77, 0.11, 'sine', 0.24, 0.1);
      playTone(res, 1174.66, 0.14, 'triangle', 0.24, 0.15);
      playTone(res, 1567.98, 0.24, 'sine', 0.2, 0.2);
      break;
    case 'explore_depart':
      // 軽快な冒険出発ファンファーレ
      playTone(res, 392, 0.1, 'triangle', 0.22, 0);
      playTone(res, 523.25, 0.11, 'triangle', 0.24, 0.075);
      playTone(res, 659.25, 0.2, 'triangle', 0.26, 0.15);
      playTone(res, 783.99, 0.26, 'sine', 0.2, 0.15);
      break;
    case 'boss_depart':
      // 重厚なボス出撃音（ティンパニ＋低音ブラス）
      playTone(res, 115, 0.3, 'triangle', 0.34, 0, 62);
      playNoise(res, 0.2, 'lowpass', 460, 0.24, 0);
      playTone(res, 146.83, 0.26, 'sawtooth', 0.16, 0.08);
      playTone(res, 220, 0.28, 'sawtooth', 0.15, 0.08);
      playTone(res, 293.66, 0.32, 'triangle', 0.22, 0.2);
      break;
    case 'injury':
      // 鈍い衝撃音＋切ない下降マイナーコード
      playTone(res, 145, 0.18, 'triangle', 0.32, 0, 48);
      playNoise(res, 0.16, 'lowpass', 920, 0.22, 0);
      playTone(res, 349.23, 0.18, 'sine', 0.22, 0.08);
      playTone(res, 311.13, 0.18, 'sine', 0.22, 0.18);
      playTone(res, 261.63, 0.3, 'sine', 0.2, 0.28);
      break;
    case 'animal':
      // 明るく可愛いベル＆チャープ音
      playTone(res, 740, 0.09, 'sine', 0.22, 0, 1180);
      playTone(res, 1174.66, 0.13, 'triangle', 0.22, 0.08, 1568);
      break;
    case 'clean':
      // ホウキのサッサッ＋キラッ音
      playNoise(res, 0.1, 'bandpass', 2000, 0.22, 0, 1.3);
      playNoise(res, 0.1, 'bandpass', 2600, 0.2, 0.1, 1.4);
      playTone(res, 1318.5, 0.18, 'sine', 0.2, 0.18);
      playTone(res, 1975.5, 0.22, 'sine', 0.16, 0.21);
      break;
    case 'error':
      // 控えめな木製ブザー
      playTone(res, 220, 0.1, 'triangle', 0.24, 0, 175);
      playTone(res, 185, 0.13, 'triangle', 0.22, 0.075, 145);
      break;
    case 'action':
    default:
      playTone(res, 587.33, 0.09, 'triangle', 0.22, 0);
      playTone(res, 783.99, 0.12, 'triangle', 0.24, 0.05);
      break;
  }
}

export function playSfx(kind: SfxKind, enabled = true) {
  if (!enabled) return;
  try {
    const res = ensureAudio();
    if (!res) return;
    if (res.ctx.state === 'running') {
      dispatchSfx(kind, res);
    } else {
      bindUnlockListeners();
      res.ctx
        .resume()
        .then(() => {
          if (res.ctx.state === 'running') {
            removeUnlockListeners();
            dispatchSfx(kind, res);
          }
        })
        .catch(() => {
          // Audio playback is optional when blocked by browser policy
        });
    }
  } catch {
    // Audio playback is optional
  }
}

if (typeof window !== 'undefined') {
  bindUnlockListeners();
}
