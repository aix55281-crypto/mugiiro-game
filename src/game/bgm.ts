import { isDayBgmPlaying, setDayBgmVolume, startDayBgm, stopDayBgm } from './dayBgm';
import { isNightBgmPlaying, setNightBgmVolume, startNightBgm, stopNightBgm } from './nightBgm';

let desiredEnabled = false;
let desiredVolume = 0.5;
let desiredIsNight = false;

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.5;
  return Math.min(1, Math.max(0, volume));
}

export function ensureBgmStarted(): void {
  if (!desiredEnabled) return;
  if (desiredIsNight) {
    stopDayBgm();
    if (isNightBgmPlaying()) {
      setNightBgmVolume(desiredVolume);
    } else {
      startNightBgm(desiredVolume);
    }
  } else {
    stopNightBgm();
    if (isDayBgmPlaying()) {
      setDayBgmVolume(desiredVolume);
    } else {
      startDayBgm(desiredVolume);
    }
  }
}

export function syncBgm(enabled: boolean, volume: number, isNight = false, suspended = false): void {
  desiredEnabled = enabled && !suspended;
  desiredVolume = clampVolume(volume);
  desiredIsNight = isNight;

  if (!desiredEnabled) {
    stopDayBgm();
    stopNightBgm();
    return;
  }

  if (desiredIsNight) {
    stopDayBgm();
    if (isNightBgmPlaying()) {
      setNightBgmVolume(desiredVolume);
    } else {
      startNightBgm(desiredVolume);
    }
    return;
  }

  stopNightBgm();
  if (isDayBgmPlaying()) {
    setDayBgmVolume(desiredVolume);
  } else {
    startDayBgm(desiredVolume);
  }
}

const hot = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (hot) {
  hot.dispose(() => {
    stopDayBgm();
    stopNightBgm();
  });
}
