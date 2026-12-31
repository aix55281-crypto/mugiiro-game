import React from 'react';
import { AnimalId } from '../game/gameData';

export interface AnimalVisualMeta {
  bgClass: string;
  borderClass: string;
  tag: string;
  tagClass: string;
}

export const ANIMAL_META: Record<AnimalId, AnimalVisualMeta> = {
  chicken: {
    bgClass: 'bg-gradient-to-b from-[#fff7db] to-[#f8dfa0]',
    borderClass: 'border-[#b97724]',
    tag: '🥚 毎朝タマゴ',
    tagClass: 'bg-[#fef3c7] text-[#92400e] border-[#f59e0b]/60',
  },
  cow: {
    bgClass: 'bg-gradient-to-b from-[#f0f7ff] to-[#d6e6f8]',
    borderClass: 'border-[#4b6a94]',
    tag: '🥛 毎朝ミルク',
    tagClass: 'bg-[#eff6ff] text-[#1e3a8a] border-[#60a5fa]/60',
  },
  sheep: {
    bgClass: 'bg-gradient-to-b from-[#f7f4ec] to-[#e4dac8]',
    borderClass: 'border-[#8a7558]',
    tag: '🧶 毎朝羊毛',
    tagClass: 'bg-[#f5f5f4] text-[#44403c] border-[#a8a29e]/70',
  },
  guard_dog: {
    bgClass: 'bg-gradient-to-b from-[#f9eadc] to-[#e6c4a0]',
    borderClass: 'border-[#8c4f24]',
    tag: '🛡️ 泥棒撃退',
    tagClass: 'bg-[#ffedd5] text-[#9a3412] border-[#fb923c]/70',
  },
  lucky_cat: {
    bgClass: 'bg-gradient-to-b from-[#fff0f4] to-[#f8d1dc]',
    borderClass: 'border-[#a84a68]',
    tag: '✨ 来客UP',
    tagClass: 'bg-[#fce7f3] text-[#9d174d] border-[#f472b6]/60',
  },
  broom_rabbit: {
    bgClass: 'bg-gradient-to-b from-[#ecfdf3] to-[#c7efd9]',
    borderClass: 'border-[#3c825a]',
    tag: '🧹 自動掃除',
    tagClass: 'bg-[#dcfce7] text-[#166534] border-[#4ade80]/60',
  },
  horse: {
    bgClass: 'bg-gradient-to-b from-[#f5ece0] to-[#dfc6a6]',
    borderClass: 'border-[#7c5024]',
    tag: '💰 毎朝預金',
    tagClass: 'bg-[#fef9c3] text-[#854d0e] border-[#eab308]/70',
  },
  elephant: {
    bgClass: 'bg-gradient-to-b from-[#eef2f7] to-[#cbd5e1]',
    borderClass: 'border-[#52627a]',
    tag: '🦷 毎朝象牙',
    tagClass: 'bg-[#e2e8f0] text-[#334155] border-[#94a3b8]/70',
  },
};

interface AnimalIconProps {
  id: AnimalId;
  className?: string;
}

export const AnimalIcon: React.FC<AnimalIconProps> = ({ id, className = 'w-10 h-10' }) => {
  switch (id) {
    case 'chicken':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Comb */}
          <path d="M16 11 C15 6 20 5 21 9 C22 5 26 7 25 11" fill="#e11d48" stroke="#3b1c0a" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Body */}
          <ellipse cx="20" cy="24" rx="11.5" ry="10.5" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Wing */}
          <path d="M12 24 C15 21 20 22 21 27 C17 30 12 28 12 24 Z" fill="#fde68a" stroke="#3b1c0a" strokeWidth="1.6" />
          {/* Head tuft / blush */}
          <circle cx="24.5" cy="21.5" r="2" fill="#fda4af" opacity="0.85" />
          {/* Eye */}
          <circle cx="22.5" cy="18.5" r="1.8" fill="#2c1509" />
          <circle cx="23.1" cy="17.9" r="0.6" fill="#fff" />
          {/* Beak */}
          <path d="M27.5 18.5 L33 20.5 L27.5 22.5 Z" fill="#f59e0b" stroke="#3b1c0a" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Feet */}
          <path d="M17 34 V37 M15 37 H19 M23 34 V37 M21 37 H25" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'cow':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Horns */}
          <path d="M11 12 L8 6 L15 10" fill="#fde68a" stroke="#3b1c0a" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M29 12 L32 6 L25 10" fill="#fde68a" stroke="#3b1c0a" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Ears */}
          <ellipse cx="7.5" cy="17" rx="4.5" ry="2.8" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="1.8" />
          <ellipse cx="32.5" cy="17" rx="4.5" ry="2.8" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="1.8" />
          {/* Head */}
          <rect x="9" y="10" width="22" height="22" rx="9" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Cow patches */}
          <path d="M10 16 C14 14 17 17 14 21 C12 22 10 20 10 16 Z" fill="#334155" />
          <circle cx="27" cy="15" r="3.5" fill="#334155" />
          {/* Eyes */}
          <circle cx="15.5" cy="20" r="1.9" fill="#2c1509" />
          <circle cx="24.5" cy="20" r="1.9" fill="#2c1509" />
          <circle cx="16.1" cy="19.3" r="0.6" fill="#fff" />
          <circle cx="25.1" cy="19.3" r="0.6" fill="#fff" />
          {/* Snout */}
          <rect x="12" y="24" width="16" height="9.5" rx="4.5" fill="#fbcfe8" stroke="#3b1c0a" strokeWidth="1.8" />
          <circle cx="16.5" cy="28.8" r="1.3" fill="#831843" />
          <circle cx="23.5" cy="28.8" r="1.3" fill="#831843" />
          {/* Bell */}
          <circle cx="20" cy="35.5" r="2.6" fill="#f59e0b" stroke="#3b1c0a" strokeWidth="1.4" />
        </svg>
      );

    case 'sheep':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Fluffy wool clouds */}
          <circle cx="12" cy="16" r="6" fill="#f8f5ef" stroke="#3b1c0a" strokeWidth="1.9" />
          <circle cx="20" cy="12" r="6.5" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="1.9" />
          <circle cx="28" cy="16" r="6" fill="#f8f5ef" stroke="#3b1c0a" strokeWidth="1.9" />
          <circle cx="11" cy="25" r="6" fill="#f1ece1" stroke="#3b1c0a" strokeWidth="1.9" />
          <circle cx="29" cy="25" r="6" fill="#f1ece1" stroke="#3b1c0a" strokeWidth="1.9" />
          <circle cx="20" cy="28" r="7" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="1.9" />
          {/* Smooth interior wool mask */}
          <circle cx="20" cy="21" r="10.5" fill="#fffaf0" />
          {/* Face */}
          <ellipse cx="20" cy="23.5" rx="7.8" ry="6.8" fill="#574336" stroke="#3b1c0a" strokeWidth="1.8" />
          {/* Ears */}
          <ellipse cx="10.5" cy="21.5" rx="3.2" ry="1.8" transform="rotate(-15 10.5 21.5)" fill="#574336" stroke="#3b1c0a" strokeWidth="1.5" />
          <ellipse cx="29.5" cy="21.5" rx="3.2" ry="1.8" transform="rotate(15 29.5 21.5)" fill="#574336" stroke="#3b1c0a" strokeWidth="1.5" />
          {/* Wool bang */}
          <circle cx="20" cy="16.2" r="3.4" fill="#fffaf0" />
          <circle cx="16.5" cy="17.2" r="2.6" fill="#fffaf0" />
          <circle cx="23.5" cy="17.2" r="2.6" fill="#fffaf0" />
          {/* Eyes & blush */}
          <circle cx="17" cy="23" r="1.5" fill="#fff" />
          <circle cx="23" cy="23" r="1.5" fill="#fff" />
          <circle cx="17" cy="23" r="0.8" fill="#1c0d06" />
          <circle cx="23" cy="23" r="0.8" fill="#1c0d06" />
          <path d="M18.5 26.5 Q20 28 21.5 26.5" fill="none" stroke="#fda4af" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'guard_dog':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Pointy ears */}
          <path d="M9 17 L10 6 L17 12 Z" fill="#c27834" stroke="#3b1c0a" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M31 17 L30 6 L23 12 Z" fill="#c27834" stroke="#3b1c0a" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M11 15 L11.5 9.5 L15 12.5 Z" fill="#f3c6a0" />
          <path d="M29 15 L28.5 9.5 L25 12.5 Z" fill="#f3c6a0" />
          {/* Head */}
          <ellipse cx="20" cy="21" rx="11.5" ry="10.2" fill="#d98a42" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Cream muzzle & cheeks */}
          <path d="M11 24 C11 19 29 19 29 24 C29 29 24.5 31 20 31 C15.5 31 11 29 11 24 Z" fill="#fff3dc" />
          {/* Eyebrows (brave guard look) */}
          <path d="M13 16.5 L17 17.5" stroke="#3b1c0a" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M27 16.5 L23 17.5" stroke="#3b1c0a" strokeWidth="1.8" strokeLinecap="round" />
          {/* Eyes */}
          <circle cx="15.5" cy="20" r="1.7" fill="#2c1509" />
          <circle cx="24.5" cy="20" r="1.7" fill="#2c1509" />
          {/* Nose & smile */}
          <ellipse cx="20" cy="23.5" rx="2.4" ry="1.8" fill="#2c1509" />
          <path d="M17.5 26.5 Q20 28.5 22.5 26.5" fill="none" stroke="#3b1c0a" strokeWidth="1.6" strokeLinecap="round" />
          {/* Red guard collar & gold badge */}
          <path d="M12 31.5 Q20 34.5 28 31.5 L27 35 Q20 37.5 13 35 Z" fill="#b91c1c" stroke="#3b1c0a" strokeWidth="1.6" />
          <circle cx="20" cy="35" r="2.6" fill="#fde047" stroke="#3b1c0a" strokeWidth="1.4" />
        </svg>
      );

    case 'lucky_cat':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Ears */}
          <path d="M9 19 L9 7 L18 12 Z" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M31 19 L31 7 L22 12 Z" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M11 16.5 L11 10 L15.8 12.6 Z" fill="#f43f5e" />
          <path d="M29 16.5 L29 10 L24.2 12.6 Z" fill="#f43f5e" />
          {/* Head */}
          <ellipse cx="20" cy="22" rx="12" ry="10.5" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Happy eyes */}
          <path d="M13 20 Q15.5 17 18 20" fill="none" stroke="#2c1509" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 20 Q24.5 17 27 20" fill="none" stroke="#2c1509" strokeWidth="2" strokeLinecap="round" />
          {/* Blush */}
          <circle cx="12" cy="23.5" r="2" fill="#fda4af" opacity="0.8" />
          <circle cx="28" cy="23.5" r="2" fill="#fda4af" opacity="0.8" />
          {/* Nose & mouth */}
          <path d="M18.8 22.2 H21.2 L20 23.8 Z" fill="#e11d48" />
          <path d="M17.5 25 Q19 26.8 20 25 Q21 26.8 22.5 25" fill="none" stroke="#3b1c0a" strokeWidth="1.5" strokeLinecap="round" />
          {/* Raised paw */}
          <circle cx="32.5" cy="27.5" r="4" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="1.8" />
          <circle cx="32.5" cy="27.5" r="1.4" fill="#fda4af" />
          {/* Red collar & golden bell */}
          <path d="M11 31 Q20 34 29 31 L28 34.5 Q20 37 12 34.5 Z" fill="#e11d48" stroke="#3b1c0a" strokeWidth="1.5" />
          <circle cx="20" cy="34.5" r="3" fill="#facc15" stroke="#3b1c0a" strokeWidth="1.5" />
          <line x1="17.5" y1="34.5" x2="22.5" y2="34.5" stroke="#3b1c0a" strokeWidth="1.1" />
        </svg>
      );

    case 'broom_rabbit':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Tall bunny ears */}
          <ellipse cx="14.5" cy="11" rx="3.4" ry="8.5" transform="rotate(-8 14.5 11)" fill="#f8fafc" stroke="#3b1c0a" strokeWidth="1.9" />
          <ellipse cx="25.5" cy="11" rx="3.4" ry="8.5" transform="rotate(8 25.5 11)" fill="#f8fafc" stroke="#3b1c0a" strokeWidth="1.9" />
          <ellipse cx="14.5" cy="11.5" rx="1.6" ry="5.5" transform="rotate(-8 14.5 11.5)" fill="#fbcfe8" />
          <ellipse cx="25.5" cy="11.5" rx="1.6" ry="5.5" transform="rotate(8 25.5 11.5)" fill="#fbcfe8" />
          {/* Head */}
          <ellipse cx="20" cy="25" rx="10.8" ry="9" fill="#fffaf0" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Eyes & blush */}
          <circle cx="15.8" cy="24" r="1.8" fill="#166534" />
          <circle cx="24.2" cy="24" r="1.8" fill="#166534" />
          <circle cx="16.4" cy="23.4" r="0.6" fill="#fff" />
          <circle cx="24.8" cy="23.4" r="0.6" fill="#fff" />
          <circle cx="12.5" cy="26.5" r="1.8" fill="#fda4af" opacity="0.7" />
          <circle cx="27.5" cy="26.5" r="1.8" fill="#fda4af" opacity="0.7" />
          {/* Nose */}
          <path d="M18.8 26.2 H21.2 L20 27.6 Z" fill="#f472b6" />
          <path d="M18.2 29 Q20 30.2 21.8 29" fill="none" stroke="#3b1c0a" strokeWidth="1.4" strokeLinecap="round" />
          {/* Mini broom */}
          <line x1="29" y1="34" x2="36" y2="19" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M26 36 L30 30 L34 32 L31 37 Z" fill="#fbbf24" stroke="#3b1c0a" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );

    case 'horse':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Mane */}
          <path d="M14 9 C18 4 28 7 29 17 L24 19 L14 14 Z" fill="#451a03" stroke="#2c1509" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Ears */}
          <path d="M13 13 L12 6 L17 10 Z" fill="#a16207" stroke="#3b1c0a" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M22 12 L24 5 L27 11 Z" fill="#a16207" stroke="#3b1c0a" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Head & snout */}
          <path d="M13 13 C15 9 25 10 27 16 L30 28 C30 33 25 35 20 34 C14 33 11 28 11 22 Z" fill="#b4692c" stroke="#3b1c0a" strokeWidth="2.1" strokeLinejoin="round" />
          {/* White blaze */}
          <path d="M19 14 L22 14 L23 26 L19 26 Z" fill="#fffaf0" opacity="0.92" />
          {/* Eye */}
          <circle cx="17.5" cy="19.5" r="1.8" fill="#1c0d06" />
          <circle cx="18.1" cy="18.9" r="0.6" fill="#fff" />
          {/* Nostril & bridle */}
          <circle cx="24.5" cy="29.5" r="1.3" fill="#451a03" />
          <path d="M12.5 24.5 L28 24.5" stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20.5" cy="24.5" r="1.8" fill="#fde047" stroke="#3b1c0a" strokeWidth="1.1" />
        </svg>
      );

    case 'elephant':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Big floppy ears */}
          <ellipse cx="9" cy="20" rx="6.5" ry="9" fill="#94a3b8" stroke="#3b1c0a" strokeWidth="2" />
          <ellipse cx="9.5" cy="20" rx="3.8" ry="5.8" fill="#f8d2df" />
          <ellipse cx="31" cy="20" rx="6.5" ry="9" fill="#94a3b8" stroke="#3b1c0a" strokeWidth="2" />
          <ellipse cx="30.5" cy="20" rx="3.8" ry="5.8" fill="#f8d2df" />
          {/* Head */}
          <circle cx="20" cy="19.5" r="10.8" fill="#cbd5e1" stroke="#3b1c0a" strokeWidth="2.1" />
          {/* Eyes */}
          <circle cx="16" cy="18.5" r="1.7" fill="#1e293b" />
          <circle cx="24" cy="18.5" r="1.7" fill="#1e293b" />
          <circle cx="16.5" cy="17.9" r="0.6" fill="#fff" />
          <circle cx="24.5" cy="17.9" r="0.6" fill="#fff" />
          {/* Tusks */}
          <path d="M14 25 Q11 29 14.5 31.5" fill="none" stroke="#fffaf0" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M26 25 Q29 29 25.5 31.5" fill="none" stroke="#fffaf0" strokeWidth="3.2" strokeLinecap="round" />
          {/* Trunk */}
          <path d="M16.5 22.5 C16.5 31 19 36.5 23 36 C25.5 35.5 25.5 32.5 23.5 32 C21.8 31.8 22 28 23.5 22.5" fill="#94a3b8" stroke="#3b1c0a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};
