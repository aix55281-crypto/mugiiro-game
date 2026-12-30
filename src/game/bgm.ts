import { isNightBgmPlaying, setNightBgmVolume, startNightBgm, stopNightBgm } from './nightBgm';

export const BGM_SRC = '/bgm.ogg';

let bgmAudio: HTMLAudioElement | null = null;
let desiredEnabled = false;
let desiredVolume = 0.5;
let desiredIsNight = false;
let unlockBound = false;

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.5;
  return Math.min(1, Math.max(0, volume));
}

function getAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!bgmAudio) {
    bgmAudio = new Audio(BGM_SRC);
    bgmAudio.loop = true;
    bgmAudio.preload = 'auto';
  }
  return bgmAudio;
}

function removeUnlockListeners(): void {
  if (!unlockBound || typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleFirstInteraction, true);
  window.removeEventListener('keydown', handleFirstInteraction, true);
  unlockBound = false;
}

function addUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined') return;
  window.addEventListener('pointerdown', handleFirstInteraction, true);
  window.addEventListener('keydown', handleFirstInteraction, true);
  unlockBound = true;
}

function handleFirstInteraction(): void {
  removeUnlockListeners();
  if (!desiredEnabled) return;
  if (desiredIsNight) {
    const audio = getAudio();
    if (audio) audio.pause();
    startNightBgm(desiredVolume);
    return;
  }
  const audio = getAudio();
  if (!audio) return;
  audio.volume = desiredVolume;
  if (audio.paused) {
    audio.play().catch(() => {
      // Ignore if still blocked by browser policy
    });
  }
}

export function syncBgm(enabled: boolean, volume: number, isNight = false, suspended = false): void {
  desiredEnabled = enabled && !suspended;
  desiredVolume = clampVolume(volume);
  desiredIsNight = isNight;

  const audio = getAudio();
  if (audio) {
    audio.volume = desiredVolume;
  }

  if (!desiredEnabled) {
    removeUnlockListeners();
    if (audio) audio.pause();
    stopNightBgm();
    return;
  }

  if (desiredIsNight) {
    removeUnlockListeners();
    if (audio) audio.pause();
    if (isNightBgmPlaying()) {
      setNightBgmVolume(desiredVolume);
    } else {
      startNightBgm(desiredVolume);
    }
    return;
  }

  stopNightBgm();
  if (!audio) return;

  if (audio.paused) {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          removeUnlockListeners();
        })
        .catch(() => {
          if (desiredEnabled && !desiredIsNight) {
            addUnlockListeners();
          }
        });
    }
  }
}
