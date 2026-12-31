import React from 'react';

export type RpgIconName =
  | 'dawn'
  | 'sun'
  | 'sunset'
  | 'moon'
  | 'night_star'
  | 'play'
  | 'pause'
  | 'market'
  | 'door'
  | 'compass'
  | 'alchemy'
  | 'paw'
  | 'gear'
  | 'refresh'
  | 'unload'
  | 'crate'
  | 'coin'
  | 'flame'
  | 'lock'
  | 'unlock'
  | 'sparkle'
  | 'trash'
  | 'book'
  | 'clipboard'
  | 'hourglass'
  | 'target'
  | 'crown'
  | 'sword'
  | 'medicine'
  | 'food'
  | 'home'
  | 'gem'
  | 'cross'
  | 'check'
  | 'sound_on'
  | 'sound_off'
  | 'bell'
  | 'save'
  | 'trophy'
  | 'hammer'
  | 'bank'
  | 'broom'
  | 'chart'
  | 'shield'
  | 'alert'
  | 'bulb'
  | 'herb'
  | 'fruit'
  | 'ticket'
  | 'newspaper'
  | 'monster'
  | 'bandage'
  | 'flag'
  | 'shelf'
  | 'hat'
  | 'cup'
  | 'dumbbell';

interface RpgIconProps {
  name: RpgIconName;
  className?: string;
}

const I = '#2a1206'; // warm dark ink outline

const ICON_MAP: Record<RpgIconName, React.ReactNode> = {
  dawn: (
    <>
      <rect x="1" y="10" width="14" height="4" fill="#d97736" />
      <rect x="1" y="11" width="14" height="2" fill="#f5b041" />
      <rect x="4" y="6" width="8" height="4" fill="#f5c542" />
      <rect x="5" y="5" width="6" height="5" fill="#fff0a6" />
      <rect x="7" y="2" width="2" height="2" fill="#ffd86b" />
      <rect x="3" y="4" width="1" height="2" fill="#ffd86b" />
      <rect x="12" y="4" width="1" height="2" fill="#ffd86b" />
      <rect x="1" y="10" width="14" height="1" fill={I} />
    </>
  ),
  sun: (
    <>
      <rect x="7" y="1" width="2" height="2" fill="#ffd86b" />
      <rect x="7" y="13" width="2" height="2" fill="#ffd86b" />
      <rect x="1" y="7" width="2" height="2" fill="#ffd86b" />
      <rect x="13" y="7" width="2" height="2" fill="#ffd86b" />
      <rect x="3" y="3" width="1" height="1" fill="#f5b041" />
      <rect x="12" y="3" width="1" height="1" fill="#f5b041" />
      <rect x="3" y="12" width="1" height="1" fill="#f5b041" />
      <rect x="12" y="12" width="1" height="1" fill="#f5b041" />
      <rect x="5" y="4" width="6" height="8" fill="#e08a2e" />
      <rect x="4" y="5" width="8" height="6" fill="#e08a2e" />
      <rect x="5" y="5" width="6" height="6" fill="#f5c542" />
      <rect x="6" y="5" width="3" height="2" fill="#fff5cc" />
    </>
  ),
  sunset: (
    <>
      <rect x="1" y="10" width="14" height="4" fill="#8c331d" />
      <rect x="1" y="11" width="14" height="2" fill="#c95b30" />
      <rect x="4" y="6" width="8" height="4" fill="#e86a33" />
      <rect x="5" y="7" width="6" height="3" fill="#ffad42" />
      <rect x="2" y="4" width="3" height="1" fill="#e87a4a" />
      <rect x="11" y="5" width="3" height="1" fill="#e87a4a" />
      <rect x="1" y="10" width="14" height="1" fill={I} />
    </>
  ),
  moon: (
    <>
      <rect x="5" y="2" width="5" height="1" fill={I} />
      <rect x="4" y="3" width="6" height="10" fill="#f5c542" />
      <rect x="3" y="5" width="8" height="6" fill="#f5c542" />
      <rect x="5" y="13" width="5" height="1" fill={I} />
      <rect x="7" y="4" width="5" height="8" fill="#1a0b04" />
      <rect x="8" y="3" width="5" height="10" fill="#1a0b04" />
      <rect x="11" y="3" width="2" height="2" fill="#fff5cc" />
      <rect x="13" y="6" width="1" height="1" fill="#ffd86b" />
    </>
  ),
  night_star: (
    <>
      <rect x="7" y="1" width="2" height="14" fill="#f5c542" />
      <rect x="1" y="7" width="14" height="2" fill="#f5c542" />
      <rect x="5" y="5" width="6" height="6" fill="#ffd86b" />
      <rect x="6" y="6" width="4" height="4" fill="#fff8d6" />
      <rect x="3" y="3" width="1" height="1" fill="#9cc9ff" />
      <rect x="12" y="12" width="1" height="1" fill="#9cc9ff" />
    </>
  ),
  play: (
    <>
      <polygon points="3,2 14,8 3,14" fill="#fff5dc" stroke={I} strokeWidth="1" strokeLinejoin="miter" />
      <polygon points="4.5,4 11.5,8 4.5,12" fill="#f5c542" />
    </>
  ),
  pause: (
    <>
      <rect x="3" y="2" width="4" height="12" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="9" y="2" width="4" height="12" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="4" y="3" width="2" height="10" fill="#f5c542" />
      <rect x="10" y="3" width="2" height="10" fill="#f5c542" />
    </>
  ),
  market: (
    <>
      <rect x="1" y="3" width="3" height="2" fill={I} />
      <rect x="3" y="3" width="2" height="7" fill={I} />
      <rect x="4" y="4" width="10" height="6" fill="#e08a2e" stroke={I} strokeWidth="1" />
      <rect x="5" y="5" width="8" height="2" fill="#f5c542" />
      <rect x="4" y="10" width="10" height="1" fill={I} />
      <rect x="5" y="11" width="2" height="2" fill="#6b3b19" stroke={I} strokeWidth="0.7" />
      <rect x="11" y="11" width="2" height="2" fill="#6b3b19" stroke={I} strokeWidth="0.7" />
    </>
  ),
  door: (
    <>
      <rect x="3" y="1" width="10" height="14" fill="#6b3b19" stroke={I} strokeWidth="1" />
      <rect x="5" y="3" width="6" height="4" fill="#8b5228" />
      <rect x="5" y="8" width="6" height="5" fill="#8b5228" />
      <rect x="10" y="8" width="1.5" height="1.5" fill="#f5c542" />
    </>
  ),
  compass: (
    <>
      <rect x="3" y="2" width="10" height="12" fill="#d9a14a" stroke={I} strokeWidth="1" />
      <rect x="2" y="3" width="12" height="10" fill="#d9a14a" stroke={I} strokeWidth="1" />
      <rect x="4" y="4" width="8" height="8" fill="#fff5dc" />
      <polygon points="8,4 10,8 8,8" fill="#d94848" />
      <polygon points="8,4 6,8 8,8" fill="#b83232" />
      <polygon points="8,12 10,8 8,8" fill="#4da6e8" />
      <polygon points="8,12 6,8 8,8" fill="#2e6ea6" />
      <rect x="7" y="7" width="2" height="2" fill={I} />
    </>
  ),
  alchemy: (
    <>
      <rect x="6" y="1" width="4" height="2" fill="#c79e6b" stroke={I} strokeWidth="0.7" />
      <rect x="6" y="3" width="4" height="3" fill="#d8f1ff" stroke={I} strokeWidth="0.7" />
      <polygon points="6,6 10,6 14,14 2,14" fill="#d8f1ff" stroke={I} strokeWidth="1" />
      <polygon points="4.5,10 11.5,10 13,13 3,13" fill="#9b6be0" />
      <rect x="5" y="11" width="2" height="1" fill="#e2c8ff" />
      <rect x="9" y="8" width="1" height="1" fill="#fff5dc" />
    </>
  ),
  paw: (
    <>
      <rect x="3" y="3" width="2" height="3" fill="#f0c896" stroke={I} strokeWidth="0.6" />
      <rect x="6" y="2" width="2" height="3" fill="#f0c896" stroke={I} strokeWidth="0.6" />
      <rect x="9" y="2" width="2" height="3" fill="#f0c896" stroke={I} strokeWidth="0.6" />
      <rect x="12" y="4" width="2" height="3" fill="#f0c896" stroke={I} strokeWidth="0.6" />
      <rect x="4" y="7" width="8" height="6" fill="#d98b5b" stroke={I} strokeWidth="0.9" />
      <rect x="5" y="8" width="6" height="4" fill="#f0c896" />
    </>
  ),
  gear: (
    <>
      <rect x="6" y="1" width="4" height="14" fill="#9aa8b8" stroke={I} strokeWidth="0.7" />
      <rect x="1" y="6" width="14" height="4" fill="#9aa8b8" stroke={I} strokeWidth="0.7" />
      <rect x="3" y="3" width="10" height="10" fill="#b8c4d1" stroke={I} strokeWidth="0.8" />
      <rect x="6" y="6" width="4" height="4" fill="#4a2410" stroke={I} strokeWidth="0.6" />
    </>
  ),
  refresh: (
    <>
      <path d="M12 5A5 5 0 1 0 13 9" fill="none" stroke={I} strokeWidth="3.2" />
      <path d="M12 5A5 5 0 1 0 13 9" fill="none" stroke="#4da6e8" strokeWidth="1.6" />
      <polygon points="10,2 14.5,5.5 9.5,7" fill="#4da6e8" stroke={I} strokeWidth="0.7" />
    </>
  ),
  unload: (
    <>
      <rect x="2" y="9" width="12" height="5" fill="#b87a3d" stroke={I} strokeWidth="1" />
      <rect x="3" y="10" width="10" height="2" fill="#e0a45e" />
      <rect x="7" y="2" width="2" height="5" fill="#fff5dc" stroke={I} strokeWidth="0.6" />
      <polygon points="4,5 12,5 8,9" fill="#d94848" stroke={I} strokeWidth="0.7" />
    </>
  ),
  crate: (
    <>
      <rect x="2" y="2" width="12" height="12" fill="#b87a3d" stroke={I} strokeWidth="1" />
      <rect x="3" y="3" width="10" height="10" fill="#d99d55" />
      <rect x="2" y="7" width="12" height="2" fill="#8b5228" />
      <rect x="7" y="2" width="2" height="12" fill="#8b5228" />
      <rect x="4" y="4" width="2" height="2" fill="#f5d198" />
    </>
  ),
  coin: (
    <>
      <rect x="4" y="2" width="8" height="12" fill="#e08a2e" stroke={I} strokeWidth="0.9" />
      <rect x="2" y="4" width="12" height="8" fill="#e08a2e" stroke={I} strokeWidth="0.9" />
      <rect x="4" y="4" width="8" height="8" fill="#f5c542" />
      <rect x="6" y="5" width="4" height="6" fill="#fff0a6" />
      <rect x="7" y="6" width="2" height="4" fill="#d98b24" />
    </>
  ),
  flame: (
    <>
      <polygon points="8,1 13,8 12,13 8,15 4,13 3,8" fill="#d94848" stroke={I} strokeWidth="0.9" />
      <polygon points="8,4 11,9 10,13 8,14 6,13 5,9" fill="#f59e0b" />
      <polygon points="8,8 10,11 8,13 6,11" fill="#fff5cc" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="2" width="6" height="5" fill="none" stroke="#c8d1db" strokeWidth="2" />
      <rect x="3" y="6" width="10" height="8" fill="#b87a3d" stroke={I} strokeWidth="1" />
      <rect x="4" y="7" width="8" height="6" fill="#e2aa3b" />
      <rect x="7" y="9" width="2" height="3" fill={I} />
    </>
  ),
  unlock: (
    <>
      <path d="M5 7V4a3 3 0 0 1 6 0" fill="none" stroke="#c8d1db" strokeWidth="2" />
      <rect x="3" y="7" width="10" height="7" fill="#2da866" stroke={I} strokeWidth="1" />
      <rect x="7" y="9" width="2" height="3" fill={I} />
    </>
  ),
  sparkle: (
    <>
      <polygon points="8,1 10,6 15,8 10,10 8,15 6,10 1,8 6,6" fill="#f5c542" stroke={I} strokeWidth="0.8" />
      <rect x="7" y="6" width="2" height="4" fill="#fff8d6" />
    </>
  ),
  trash: (
    <>
      <rect x="3" y="4" width="10" height="10" fill="#8b95a1" stroke={I} strokeWidth="1" />
      <rect x="2" y="2" width="12" height="2" fill="#b0bac4" stroke={I} strokeWidth="0.8" />
      <rect x="6" y="1" width="4" height="1.5" fill="#d94848" />
      <rect x="5" y="6" width="1.5" height="6" fill="#4f565e" />
      <rect x="9.5" y="6" width="1.5" height="6" fill="#4f565e" />
    </>
  ),
  book: (
    <>
      <rect x="2" y="2" width="12" height="12" fill="#6b3b19" stroke={I} strokeWidth="1" />
      <rect x="3" y="3" width="4.5" height="10" fill="#fff5dc" />
      <rect x="8.5" y="3" width="4.5" height="10" fill="#f0dfb8" />
      <rect x="4" y="5" width="3" height="1" fill="#8b5228" />
      <rect x="4" y="7" width="3" height="1" fill="#8b5228" />
      <rect x="9.5" y="5" width="2.5" height="1" fill="#8b5228" />
      <rect x="9.5" y="7" width="2.5" height="1" fill="#8b5228" />
    </>
  ),
  clipboard: (
    <>
      <rect x="3" y="3" width="10" height="12" fill="#b87a3d" stroke={I} strokeWidth="1" />
      <rect x="4" y="4" width="8" height="10" fill="#fff5dc" />
      <rect x="6" y="1.5" width="4" height="3" fill="#e2aa3b" stroke={I} strokeWidth="0.7" />
      <rect x="5" y="6" width="6" height="1" fill="#6b3b19" />
      <rect x="5" y="8.5" width="6" height="1" fill="#6b3b19" />
      <rect x="5" y="11" width="4" height="1" fill="#6b3b19" />
    </>
  ),
  hourglass: (
    <>
      <rect x="3" y="1" width="10" height="2" fill="#8b5228" stroke={I} strokeWidth="0.7" />
      <rect x="3" y="13" width="10" height="2" fill="#8b5228" stroke={I} strokeWidth="0.7" />
      <polygon points="4,3 12,3 8,8" fill="#d8f1ff" stroke={I} strokeWidth="0.8" />
      <polygon points="8,8 12,13 4,13" fill="#d8f1ff" stroke={I} strokeWidth="0.8" />
      <polygon points="5.5,4 10.5,4 8,7" fill="#f5c542" />
      <polygon points="6,12 10,12 8,10" fill="#e08a2e" />
    </>
  ),
  target: (
    <>
      <rect x="2" y="2" width="12" height="12" rx="6" fill="#d94848" stroke={I} strokeWidth="1" />
      <rect x="4" y="4" width="8" height="8" rx="4" fill="#fff5dc" />
      <rect x="6" y="6" width="4" height="4" rx="2" fill="#d94848" />
      <rect x="7.2" y="7.2" width="1.6" height="1.6" fill="#f5c542" />
    </>
  ),
  crown: (
    <>
      <polygon points="1,12 2,4 5.5,8 8,2 10.5,8 14,4 15,12" fill="#f5c542" stroke={I} strokeWidth="1" />
      <rect x="2" y="12" width="12" height="2" fill="#d98b24" stroke={I} strokeWidth="0.8" />
      <rect x="7" y="8" width="2" height="2" fill="#d94848" />
      <rect x="3.5" y="9" width="1.5" height="1.5" fill="#4da6e8" />
      <rect x="11" y="9" width="1.5" height="1.5" fill="#2da866" />
    </>
  ),
  sword: (
    <>
      <polygon points="12,1 15,1 15,4 8,11 5,8" fill="#d8f1ff" stroke={I} strokeWidth="0.9" />
      <rect x="4" y="7" width="5" height="2" transform="rotate(-45 6.5 8)" fill="#f5c542" stroke={I} strokeWidth="0.6" />
      <polygon points="5,10 6,11 3,15 1,13" fill="#6b3b19" stroke={I} strokeWidth="0.8" />
    </>
  ),
  medicine: (
    <>
      <rect x="5" y="2" width="6" height="12" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="2" y="5" width="12" height="6" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="6.5" y="3.5" width="3" height="9" fill="#d94848" />
      <rect x="3.5" y="6.5" width="9" height="3" fill="#d94848" />
    </>
  ),
  food: (
    <>
      <rect x="7" y="1" width="2" height="3" fill="#6b3b19" />
      <rect x="9" y="2" width="3" height="2" fill="#2da866" />
      <rect x="3" y="4" width="10" height="9" rx="3" fill="#d94848" stroke={I} strokeWidth="1" />
      <rect x="5" y="6" width="2" height="3" fill="#ff9e9e" />
    </>
  ),
  home: (
    <>
      <polygon points="8,1 15,7 1,7" fill="#c95b30" stroke={I} strokeWidth="1" />
      <rect x="3" y="7" width="10" height="7" fill="#f0dfb8" stroke={I} strokeWidth="1" />
      <rect x="6.5" y="9" width="3" height="5" fill="#6b3b19" />
      <rect x="4.5" y="9" width="1.5" height="2" fill="#4da6e8" />
    </>
  ),
  gem: (
    <>
      <polygon points="5,2 11,2 15,6 8,14 1,6" fill="#4da6e8" stroke={I} strokeWidth="1" />
      <polygon points="5,3 11,3 13,6 8,6" fill="#a8e0ff" />
      <polygon points="8,6 13,6 8,13" fill="#2e6ea6" />
    </>
  ),
  cross: (
    <>
      <polygon points="3,1 8,6 13,1 15,3 10,8 15,13 13,15 8,10 3,15 1,13 6,8 1,3" fill="#d94848" stroke={I} strokeWidth="0.7" />
    </>
  ),
  check: (
    <>
      <polygon points="2,8 6,12 14,3 15.5,4.5 6,14.5 0.5,9.5" fill="#2da866" stroke={I} strokeWidth="0.7" />
    </>
  ),
  sound_on: (
    <>
      <polygon points="2,6 5,6 9,2 9,14 5,10 2,10" fill="#f5c542" stroke={I} strokeWidth="0.9" />
      <path d="M11 5.5A4 4 0 0 1 11 10.5M12.8 3.5A7 7 0 0 1 12.8 12.5" fill="none" stroke="#4da6e8" strokeWidth="1.5" />
    </>
  ),
  sound_off: (
    <>
      <polygon points="2,6 5,6 9,2 9,14 5,10 2,10" fill="#8b95a1" stroke={I} strokeWidth="0.9" />
      <polygon points="10.5,5 15,11 13.5,11 10.5,6.5" fill="#d94848" />
      <path d="M10.5 5.5l4 5M14.5 5.5l-4 5" stroke="#d94848" strokeWidth="1.6" />
    </>
  ),
  bell: (
    <>
      <polygon points="8,2 12,5 13,12 3,12 4,5" fill="#f5c542" stroke={I} strokeWidth="1" />
      <rect x="6" y="12" width="4" height="2" fill="#d98b24" stroke={I} strokeWidth="0.7" />
      <rect x="6" y="4" width="1.5" height="5" fill="#fff5cc" />
    </>
  ),
  save: (
    <>
      <rect x="2" y="2" width="12" height="12" fill="#3a6ea5" stroke={I} strokeWidth="1" />
      <rect x="4" y="2" width="7" height="5" fill="#d8e4f0" stroke={I} strokeWidth="0.6" />
      <rect x="4" y="9" width="8" height="5" fill="#fff5dc" />
      <rect x="8.5" y="3" width="1.5" height="3" fill={I} />
    </>
  ),
  trophy: (
    <>
      <rect x="4" y="2" width="8" height="6" fill="#f5c542" stroke={I} strokeWidth="1" />
      <rect x="2" y="3" width="2" height="3" fill="#e2aa3b" stroke={I} strokeWidth="0.6" />
      <rect x="12" y="3" width="2" height="3" fill="#e2aa3b" stroke={I} strokeWidth="0.6" />
      <rect x="7" y="8" width="2" height="4" fill="#d98b24" />
      <rect x="4" y="12" width="8" height="2" fill="#6b3b19" stroke={I} strokeWidth="0.8" />
    </>
  ),
  hammer: (
    <>
      <rect x="3" y="2" width="10" height="4" fill="#9aa8b8" stroke={I} strokeWidth="1" />
      <rect x="7" y="6" width="2" height="8" fill="#8b5228" stroke={I} strokeWidth="0.8" />
      <rect x="4" y="3" width="4" height="1" fill="#e2e8f0" />
    </>
  ),
  bank: (
    <>
      <polygon points="8,1 15,5 1,5" fill="#d9a14a" stroke={I} strokeWidth="0.9" />
      <rect x="2" y="5" width="12" height="8" fill="#f0dfb8" stroke={I} strokeWidth="0.9" />
      <rect x="4" y="6" width="1.5" height="6" fill="#8b5228" />
      <rect x="7.2" y="6" width="1.5" height="6" fill="#8b5228" />
      <rect x="10.5" y="6" width="1.5" height="6" fill="#8b5228" />
      <rect x="1" y="12.5" width="14" height="2" fill="#6b3b19" stroke={I} strokeWidth="0.8" />
    </>
  ),
  broom: (
    <>
      <rect x="10" y="1" width="2" height="9" transform="rotate(28 11 5)" fill="#8b5228" stroke={I} strokeWidth="0.7" />
      <polygon points="2,13 7,8 10,11 5,15" fill="#f5c542" stroke={I} strokeWidth="0.9" />
      <rect x="6.5" y="8" width="4" height="1.5" transform="rotate(45 8 8.5)" fill="#d94848" />
    </>
  ),
  chart: (
    <>
      <rect x="1" y="2" width="14" height="12" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="3" y="9" width="2" height="4" fill="#4da6e8" />
      <rect x="7" y="6" width="2" height="7" fill="#2da866" />
      <rect x="11" y="4" width="2" height="9" fill="#e08a2e" />
    </>
  ),
  shield: (
    <>
      <polygon points="2,2 14,2 14,8 8,14 2,8" fill="#4da6e8" stroke={I} strokeWidth="1" />
      <polygon points="4,4 12,4 12,8 8,12 4,8" fill="#a8e0ff" />
      <rect x="7.2" y="4" width="1.6" height="8" fill="#2e6ea6" />
    </>
  ),
  alert: (
    <>
      <polygon points="8,1 15,14 1,14" fill="#f5c542" stroke={I} strokeWidth="1" />
      <rect x="7.2" y="5" width="1.6" height="5" fill={I} />
      <rect x="7.2" y="11" width="1.6" height="1.6" fill={I} />
    </>
  ),
  bulb: (
    <>
      <rect x="4" y="2" width="8" height="8" rx="4" fill="#ffd86b" stroke={I} strokeWidth="0.9" />
      <rect x="5" y="3" width="3" height="3" fill="#fff8d6" />
      <rect x="6" y="10" width="4" height="4" fill="#9aa8b8" stroke={I} strokeWidth="0.8" />
    </>
  ),
  herb: (
    <>
      <polygon points="8,2 14,5 12,11 8,14 4,11 2,5" fill="#2da866" stroke={I} strokeWidth="0.9" />
      <rect x="7.3" y="4" width="1.4" height="10" fill="#1b6b3e" />
    </>
  ),
  fruit: (
    <>
      <rect x="7" y="1" width="2" height="2" fill="#2da866" />
      <rect x="2" y="3" width="12" height="11" rx="5.5" fill="#ea580c" stroke={I} strokeWidth="1" />
      <rect x="4.5" y="5.5" width="2.5" height="2.5" fill="#ffd89e" />
    </>
  ),
  ticket: (
    <>
      <rect x="1" y="4" width="14" height="8" fill="#f5c542" stroke={I} strokeWidth="1" />
      <rect x="3" y="6" width="10" height="4" fill="#fff5dc" />
      <rect x="7.2" y="6" width="1.6" height="4" fill="#d94848" />
    </>
  ),
  newspaper: (
    <>
      <rect x="2" y="2" width="12" height="12" fill="#f0dfb8" stroke={I} strokeWidth="1" />
      <rect x="4" y="4" width="8" height="2" fill="#6b3b19" />
      <rect x="4" y="7.5" width="3.5" height="4.5" fill="#8b95a1" />
      <rect x="9" y="7.5" width="3" height="1" fill="#4a2410" />
      <rect x="9" y="9.5" width="3" height="1" fill="#4a2410" />
    </>
  ),
  monster: (
    <>
      <rect x="3" y="3" width="10" height="10" rx="2" fill="#9b6be0" stroke={I} strokeWidth="1" />
      <polygon points="3,4 5,1 6,4" fill="#f5c542" stroke={I} strokeWidth="0.6" />
      <polygon points="10,4 11,1 13,4" fill="#f5c542" stroke={I} strokeWidth="0.6" />
      <rect x="5" y="6" width="2" height="2" fill="#fff5cc" />
      <rect x="9" y="6" width="2" height="2" fill="#fff5cc" />
      <rect x="5" y="10" width="6" height="1.5" fill={I} />
    </>
  ),
  bandage: (
    <>
      <rect x="2" y="5" width="12" height="6" rx="2" fill="#f0c896" stroke={I} strokeWidth="1" />
      <rect x="6" y="6" width="4" height="4" fill="#fff5dc" />
      <rect x="4" y="7.5" width="1" height="1" fill="#c98d56" />
      <rect x="11" y="7.5" width="1" height="1" fill="#c98d56" />
    </>
  ),
  flag: (
    <>
      <rect x="3" y="1" width="1.8" height="14" fill="#6b3b19" stroke={I} strokeWidth="0.5" />
      <polygon points="5,2 14,5 5,9" fill="#d94848" stroke={I} strokeWidth="0.9" />
      <rect x="6" y="4" width="3" height="1.5" fill="#ffd86b" />
    </>
  ),
  shelf: (
    <>
      <rect x="2" y="2" width="12" height="12" fill="#6b3b19" stroke={I} strokeWidth="1" />
      <rect x="3" y="4" width="10" height="3" fill="#b87a3d" />
      <rect x="3" y="9" width="10" height="3" fill="#b87a3d" />
      <rect x="4" y="3" width="2" height="2" fill="#4da6e8" />
      <rect x="8" y="3" width="3" height="2" fill="#f5c542" />
      <rect x="5" y="8" width="2" height="2" fill="#d94848" />
    </>
  ),
  hat: (
    <>
      <rect x="2" y="11" width="12" height="3" fill="#3b1c0a" stroke={I} strokeWidth="0.7" />
      <rect x="4" y="3" width="8" height="8" fill="#4a2410" stroke={I} strokeWidth="0.9" />
      <rect x="4" y="9" width="8" height="2" fill="#e2aa3b" />
    </>
  ),
  cup: (
    <>
      <rect x="3" y="5" width="8" height="8" fill="#fff5dc" stroke={I} strokeWidth="1" />
      <rect x="11" y="6" width="2.5" height="5" fill="none" stroke={I} strokeWidth="1.2" />
      <rect x="4" y="6" width="6" height="2" fill="#c95b30" />
      <rect x="5" y="2" width="1" height="2" fill="#f0dfb8" />
      <rect x="8" y="1.5" width="1" height="2.5" fill="#f0dfb8" />
    </>
  ),
  dumbbell: (
    <>
      <rect x="1" y="5" width="3" height="6" fill="#6e7785" stroke={I} strokeWidth="0.8" />
      <rect x="12" y="5" width="3" height="6" fill="#6e7785" stroke={I} strokeWidth="0.8" />
      <rect x="4" y="7" width="8" height="2" fill="#b8c4d1" stroke={I} strokeWidth="0.6" />
    </>
  ),
};

export const RpgIcon: React.FC<RpgIconProps> = ({ name, className = 'w-4 h-4' }) => {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 align-middle ${className}`}
      aria-hidden="true"
    >
      {ICON_MAP[name]}
    </svg>
  );
};
