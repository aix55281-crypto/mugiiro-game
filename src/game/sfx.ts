let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      audioCtx = new AudioCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainPeak = 0.06, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(
  kind: 'cursor' | 'coin' | 'sale' | 'alchemy_ok' | 'alchemy_fail' | 'action',
  enabled: boolean
) {
  if (!enabled) return;
  try {
    if (kind === 'cursor') {
      playTone(660, 0.06, 'triangle', 0.045);
    } else if (kind === 'coin') {
      playTone(880, 0.08, 'sine', 0.05, 0);
      playTone(1320, 0.14, 'sine', 0.05, 0.06);
    } else if (kind === 'sale') {
      // Crisp, sparkling RPG cash-register "cha-ching!" chime
      playTone(987.77, 0.075, 'triangle', 0.06, 0);       // B5
      playTone(1318.51, 0.09, 'sine', 0.07, 0.045);      // E6
      playTone(1661.22, 0.11, 'sine', 0.065, 0.09);      // G#6
      playTone(1975.53, 0.24, 'sine', 0.08, 0.13);       // B6 register bell
      playTone(2637.02, 0.28, 'sine', 0.032, 0.135);     // E7 shimmering overtone
    } else if (kind === 'alchemy_ok') {
      playTone(523, 0.09, 'triangle', 0.06, 0);
      playTone(659, 0.09, 'triangle', 0.06, 0.07);
      playTone(784, 0.09, 'triangle', 0.06, 0.14);
      playTone(1046, 0.22, 'triangle', 0.06, 0.21);
    } else if (kind === 'alchemy_fail') {
      playTone(330, 0.12, 'sawtooth', 0.04, 0);
      playTone(260, 0.18, 'sawtooth', 0.04, 0.1);
    } else {
      playTone(587, 0.08, 'triangle', 0.05, 0);
      playTone(740, 0.1, 'triangle', 0.05, 0.05);
    }
  } catch {
    // Audio playback is optional
  }
}
