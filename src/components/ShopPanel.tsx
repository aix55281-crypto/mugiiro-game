import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_PATHS, GameState } from '../game/gameData';
import { CatEventType, CatSpotId, ShopCat } from './ShopCat';
import {
  formatDateJa,
  formatTimeJa,
  getEffectiveItemDef,
  getItemUseEffect,
  getNegotiationHpCost,
  getTimePhase,
  getUsedInventory,
  NEWSPAPER_ITEM_ID,
  PendingOffer,
  ShelfArrangeMode,
} from '../game/gameEngine';
import {
  formatExpiryStatus,
  getBatchBreakdownText,
  getItemExpiryInfo,
  getLotBreakdown,
  getShortestDaysLeft,
  isItemDiscountedExpiring,
} from '../game/expiration';
import { SPEC_ITEM_MAP, SPEC_MARKET_ITEMS, SpecItemDef } from '../game/specCatalog';
import {
  evaluateGoalProgress,
  getGoalMarketItems,
} from '../game/monthlyGoals';
import { playSfx } from '../game/sfx';
import {
  ADV_EXP_ITEM_MAP,
  getBossUnlockedMarketItems,
  getItemRank,
  RANK_LABELS,
  WEAPON_MAP,
} from '../game/adventureCatalog';

export function formatItemDescription(desc: string): string {
  const trimmed = desc.trim();
  if (!trimmed) return '';
  return /[。！？…」』]$/.test(trimmed) ? trimmed : `${trimmed}。`;
}

type TriviaPack = {
  long: string;   // descLen <= 28 (~42-46 chars)
  medium: string; // descLen 29-48 (~28-33 chars)
  short: string;  // descLen >= 49 (~14-16 chars)
};

function pickTrivia(descLen: number, pack: TriviaPack): string {
  if (descLen <= 28) return pack.long;
  if (descLen <= 48) return pack.medium;
  return pack.short;
}

export function getItemWorldTrivia(def: SpecItemDef): string {
  const n = def.name;
  const len = formatItemDescription(def.description).length;

  if (def.id === NEWSPAPER_ITEM_ID || n.includes('新聞')) {
    return pickTrivia(len, {
      long: '港町のカフェや広場で朝の話題づくりに欠かせず、商人から学生まで毎日目を通す街名物の日刊紙として愛される。',
      medium: '港町のカフェや広場で朝の話題づくりに欠かせない人気の紙面として愛される。',
      short: '毎朝カフェや広場で読まれる街の名物。',
    });
  }
  if (n.includes('チケット') || n.includes('クジ') || n.includes('くじ')) {
    return pickTrivia(len, {
      long: '抽選日には広場の掲示板前に人だかりができ、一攫千金を夢見る街の人や旅人が胸を高鳴らせて結果を待つ。',
      medium: '抽選日には広場の掲示板前に人だかりができ、街中が笑顔で賑わう名物。',
      short: '抽選日に広場の前が賑わう街の名物。',
    });
  }
  if (n.includes('ラヴピース')) {
    return pickTrivia(len, {
      long: 'アステリアの商人の間では幸運の証として珍重され、大切に飾りながら商売繁盛を願う人も多い特別な一品。',
      medium: 'アステリアの商人の間で幸運の証として珍重され、大切に飾られている品。',
      short: '商人の間で幸運の証とされる名品。',
    });
  }
  if (def.category === '武器') {
    if (n.includes('剣') || n.includes('刀') || n.includes('ブレード') || n.includes('サーベル')) {
      return pickTrivia(len, {
        long: '街道や平原へ挑む冒険者が真っ先に手に取る頼もしい一振りで、鍛冶屋でこまめに手入れされて長く使われる。',
        medium: '街道や平原へ挑む冒険者が真っ先に手に取る頼もしい一振りとして評判。',
        short: '冒険者が命を預ける頼もしい一振り。',
      });
    }
    if (n.includes('杖') || n.includes('ワンド') || n.includes('ロッド')) {
      return pickTrivia(len, {
        long: '魔力を扱う職人たちが細部まで丹念に仕立てた品で、魔導士や旅の学者の心強い相棒として広く愛用される。',
        medium: '魔導士や旅の学者に愛用され、長い道中を支えてくれる心強い装備品。',
        short: '魔導士や学者に愛用される心強い相棒。',
      });
    }
    if (n.includes('弓') || n.includes('槍') || n.includes('斧') || n.includes('ハンマー')) {
      return pickTrivia(len, {
        long: '森や山岳の強敵と渡り合う熟練の冒険者に好まれ、一撃の重みや間合いの広さが頼りにされている実戦武器。',
        medium: '森や山岳の強敵と渡り合う熟練の冒険者に好まれる頼もしい実戦装備。',
        short: '強敵に挑む冒険者が頼りにする武器。',
      });
    }
    return pickTrivia(len, {
      long: '魔物の潜む街道や森へ挑む冒険者たちが、命を預けて振るう頼もしい装備品として街中でも広く知られている。',
      medium: '魔物の潜む道へ挑む冒険者たちが命を預けて振るう頼もしい定番の装備。',
      short: '冒険者が命を預けて振るう定番装備。',
    });
  }
  if (n.includes('指南') || n.includes('秘伝') || n.includes('教本') || n.includes('訓練')) {
    return pickTrivia(len, {
      long: '熟練冒険者の手技や戦いの心得がわかりやすく記されており、経験を重ねる人々から大切に読み継がれている。',
      medium: '熟練冒険者の手技や戦いの心得がわかりやすく記されており重宝される。',
      short: '熟練の戦いの心得が記された貴重な品。',
    });
  }
  if (n.includes('ハーブ') || n.includes('薬草') || n.includes('草')) {
    return pickTrivia(len, {
      long: 'お茶に浮かべたり煎じて飲んだりと、街の家庭や旅人の間で昔から親しまれており、とても身近に重宝されている。',
      medium: 'お茶に浮かべたり煎じて飲んだりと、街の家庭や旅人にも重宝されている。',
      short: 'お茶や煎じ薬で親しまれる自然素材。',
    });
  }
  if (
    n.includes('毒消') ||
    n.includes('目薬') ||
    n.includes('傷薬') ||
    n.includes('飲み薬') ||
    n.includes('秘薬') ||
    n.includes('エリクサー') ||
    n.includes('ノド飴') ||
    n.includes('安眠薬') ||
    n.includes('消毒') ||
    n.includes('ポーション')
  ) {
    return pickTrivia(len, {
      long: 'ギルドへ出かける冒険者や忙しい職人たちが懐に忍ばせる定番品で、いざという時に頼られるおなじみの存在。',
      medium: '冒険者や忙しい職人が懐に忍ばせる、いざという時のおなじみ常備品。',
      short: '冒険者や職人が懐に忍ばせる常備品。',
    });
  }
  if (
    n.includes('水') ||
    n.includes('酒') ||
    n.includes('ドリンク') ||
    n.includes('ワイン') ||
    n.includes('エール') ||
    n.includes('茶')
  ) {
    return pickTrivia(len, {
      long: '酒場の常連から長旅の旅人まで喉を潤す一杯として愛され、夕暮れの賑やかな店先には欠かせない存在である。',
      medium: '酒場の常連から旅人まで、喉を潤す一杯として街中で広く愛されている。',
      short: '常連や旅人に愛される人気の一杯。',
    });
  }
  if (
    n.includes('パン') ||
    n.includes('ロール') ||
    n.includes('焼き飯') ||
    n.includes('おむすび') ||
    n.includes('焼き菓子') ||
    n.includes('ケーキ') ||
    n.includes('菓子') ||
    n.includes('クッキー') ||
    n.includes('パイ') ||
    n.includes('豆')
  ) {
    return pickTrivia(len, {
      long: '城下町の朝食やおやつの時間によく並び、香ばしい匂いで子供から大人まで思わず笑顔になるおなじみの味。',
      medium: '城下町の朝食やおやつの時間に並び、世代を問わず愛される庶民の味。',
      short: '朝食やおやつの時間で愛される味。',
    });
  }
  if (n.includes('塩') || n.includes('砂糖') || n.includes('小麦粉') || n.includes('米') || n.includes('粉')) {
    return pickTrivia(len, {
      long: 'パン屋や宿屋の厨房で毎朝のように使われており、家庭の台所でも決して切らすことのできない大切な基本食材。',
      medium: 'パン屋や宿屋の厨房でも毎朝のように使われる、暮らしに必須の食材。',
      short: '街の厨房や台所に欠かせない食材。',
    });
  }
  if (
    n.includes('卵') ||
    n.includes('ミルク') ||
    n.includes('牛乳') ||
    n.includes('ヨーグルト') ||
    n.includes('チーズ')
  ) {
    return pickTrivia(len, {
      long: '宿屋の朝食や菓子職人の仕込みに毎朝欠かさず求められ、新鮮なうちに買っていく常連客も多い牧場の恵み。',
      medium: '宿屋の朝食や菓子職人の仕込みに毎朝欠かせない、人気の牧場の恵み。',
      short: '宿屋や菓子職人に人気の牧場の恵み。',
    });
  }
  if (
    n.includes('リンゴ') ||
    n.includes('蜜柑') ||
    n.includes('オレンジ') ||
    n.includes('レモン') ||
    n.includes('トマト') ||
    n.includes('レタス') ||
    n.includes('苺') ||
    n.includes('果実') ||
    n.includes('ジャム') ||
    n.includes('茸') ||
    n.includes('実')
  ) {
    return pickTrivia(len, {
      long: '店頭に並ぶとすぐ人だかりができる季節の恵みで、そのままでもお菓子作りの彩りとしても大変喜ばれている。',
      medium: '店頭に並ぶとすぐ人だかりができ、料理やお菓子にも喜ばれる季節の恵み。',
      short: '市場で人だかりができる季節の恵み。',
    });
  }
  if (n.includes('蝋燭') || n.includes('ランプ') || n.includes('明かり')) {
    return pickTrivia(len, {
      long: '夕暮れどきの窓辺や夜更かしの書斎で温かな明かりを灯す必需品で、雨の夜にもよく使われて重宝される。',
      medium: '夕暮れの窓辺や書斎で温かな明かりを灯す、暮らしの大切な必需品。',
      short: '夕暮れの窓辺や書斎を照らす必需品。',
    });
  }
  if (
    n.includes('便箋') ||
    n.includes('メモ') ||
    n.includes('日記') ||
    n.includes('本') ||
    n.includes('放浪記') ||
    n.includes('手紙') ||
    n.includes('フィルム')
  ) {
    return pickTrivia(len, {
      long: '旅の思い出を書き留めたり遠くへ便りを送る人々に愛用され、学生や旅の詩人たちからの人気も根強くある。',
      medium: '旅人や学生たちに根強く愛用されており、趣があると評判の人気の品物。',
      short: '旅人や学生に愛される趣のある品。',
    });
  }
  if (n.includes('煙草') || n.includes('葉巻')) {
    return pickTrivia(len, {
      long: '仕事を終えた職人や船乗りたちが、港の潮風にあたりながら一服楽しむおなじみの嗜好品として人気が高い。',
      medium: '仕事終わりの職人や船乗りが潮風の中で楽しむ、街で人気の嗜好品。',
      short: '職人や船乗りが楽しむ人気の嗜好品。',
    });
  }
  if (n.includes('花') || n.includes('香水') || n.includes('香り')) {
    return pickTrivia(len, {
      long: '大切な人への贈り物やお部屋にやさしい香りを添えるお洒落な品として、街中で広く評判を集めている一品。',
      medium: '大切な人への贈り物や部屋飾りとして街中で広く評判の人気アイテム。',
      short: '贈り物や部屋飾りに喜ばれる人気品。',
    });
  }
  if (
    n.includes('砂') ||
    n.includes('貝') ||
    n.includes('石') ||
    n.includes('ガラス') ||
    n.includes('コイン') ||
    n.includes('冠') ||
    n.includes('欠片')
  ) {
    return pickTrivia(len, {
      long: '旅の記念やお守りとして観光客に大変人気があり、光にかざして眺めるコレクターにも長く愛される土産品。',
      medium: '旅の記念やお守りとして観光客に大変人気がある、定番のお土産アイテム。',
      short: '旅の記念やお守りに人気の土産品。',
    });
  }
  if (n.includes('毛') || n.includes('コート') || n.includes('服') || n.includes('皿') || n.includes('杖')) {
    return pickTrivia(len, {
      long: 'アステリアの街角で長く使われる定番の日用品で、丈夫で使い勝手が良く新生活でもよく選ばれている一品。',
      medium: '丈夫で使い勝手が良く、街の暮らしで長く愛用されている定番の日用品。',
      short: '街の暮らしで長く愛される日用品。',
    });
  }
  if (n.includes('種') || n.includes('苗') || n.includes('笛')) {
    return pickTrivia(len, {
      long: '噂好きの旅人やコレクターの間で密かに話題を集めており、思いがけない場面で役立つと語られる珍しい品。',
      medium: '旅人やコレクターの間で密かに話題を集めている、とても珍しい品物。',
      short: '旅人やコレクターに話題の珍しい品。',
    });
  }
  if (def.category === '薬品') {
    return pickTrivia(len, {
      long: '街の薬師や旅人たちが、いざという時の備えとして大切に扱っている信頼の厚いおなじみの常備の薬品類。',
      medium: '街の薬師や旅人がいざという時の備えに大切に持つ、定番の常備品。',
      short: '薬師や旅人が備えに持つ定番の薬品。',
    });
  }
  if (def.category === '食品') {
    return pickTrivia(len, {
      long: 'イシュワルドの食卓や旅の携帯食として日々の暮らしを支えており、親しみやすい味で長く愛され続けている。',
      medium: 'イシュワルドの食卓や旅の携帯食として日々の暮らしを支える一品。',
      short: '食卓や旅のお供に愛される食材品。',
    });
  }
  if (def.category === '生活用品') {
    return pickTrivia(len, {
      long: 'アステリアの街角で暮らす人々の日常をちょっと便利にしてくれ、一家にあると安心と評判のおなじみ定番品。',
      medium: 'アステリアの街角で日々の暮らしを支える、一家にひとつあると安心な品。',
      short: '街の日々の暮らしを支える定番の品。',
    });
  }
  if (def.category === '名産品') {
    return pickTrivia(len, {
      long: 'この土地ならではの風情がぎゅっと詰まっており、遠方からの旅人へのお土産として特に喜ばれている逸品。',
      medium: 'この土地ならではの風情がぎゅっと詰まり、旅人にも喜ばれる逸品。',
      short: '旅人のお土産に喜ばれる名産品。',
    });
  }
  return pickTrivia(len, {
    long: 'アステリアの街で密かに噂を集めているちょっぴり珍しい掘り出し物で、興味を持つお客さんが店先で眺める。',
    medium: '街で密かに噂を集めるちょっぴり珍しい掘り出し物として人気がある。',
    short: '街で話題のちょっぴり珍しい品物。',
  });
}

export type PanelModalId =
  | 'market'
  | 'outing'
  | 'explore'
  | 'process'
  | 'special'
  | 'settings'
  | 'warehouse'
  | 'daily_report'
  | 'animals_scene'
  | 'cave_scene';

export interface CustomerVisit {
  id: number;
  phase: 'entering' | 'talking' | 'bought' | 'leaving';
  customerType: '旅人' | '一般客' | 'おばさん' | '観光客';
  isWealthy: boolean;
  tintFilter: string;
  mugiLine: string | null;
  customerLine: string | null;
  earnedGold: number | null;
}

export interface ShelfSaleEffect {
  effectId: number;
  itemId: number;
  qty: number;
  subtotal: number;
}

interface ShopPanelProps {
  state: GameState;
  visit: CustomerVisit | null;
  pendingOffer: PendingOffer | null;
  activePanel: PanelModalId | null;
  activityLog: string[];
  shelfSales: ShelfSaleEffect[];
  onToggleProceed: () => void;
  onOpenPanel: (panel: PanelModalId) => void;
  onAcceptOffer: () => void;
  onNegotiateOffer: () => void;
  onDeclineOffer: () => void;
  onSelectShelf: (slotIndex: number) => void;
  onOpenWarehouseForSlot: (slotIndex: number) => void;
  onRemoveFromShelf: (slotIndex: number) => void;
  onOpenProcessForItem: (itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onAutoReplaceSoldOut: (mode: ShelfArrangeMode) => void;
  onClearAllShelves: () => void;
  onToggleItemAutoRestock: (itemId: number) => void;
  onOpenGoalInfo: () => void;
}

const DOCK_COMMANDS: Array<{ id: PanelModalId; icon: string; label: string }> = [
  { id: 'market', icon: '🛒', label: '市場' },
  { id: 'outing', icon: '🚪', label: '外出' },
  { id: 'explore', icon: '🧭', label: '探索' },
  { id: 'process', icon: '⚗️', label: '加工' },
  { id: 'special', icon: '🐾', label: '特殊' },
  { id: 'settings', icon: '⚙️', label: '設定・情報' },
];

type TicoMood = keyof typeof ASSET_PATHS.ticoExpressions;
type RuveruMood = keyof typeof ASSET_PATHS.ruveruExpressions;

interface ShopAtmosphere {
  key: 'morning' | 'day' | 'evening' | 'night' | 'late_night';
  icon: string;
  label: string;
  bgFilter: string;
  spriteFilter: string;
  windowTint: string;
  windowBlend: 'screen' | 'multiply';
  beamBackground: string;
  beamClipPath: string;
  ambientWash: string;
  vignette: string;
  lanternOpacity: number;
}

function getShopAtmosphere(timeMinutes: number): ShopAtmosphere {
  if (timeMinutes < 600) {
    return {
      key: 'morning',
      icon: '🌅',
      label: '朝',
      bgFilter: 'brightness(1.03) saturate(1.03) contrast(1.01)',
      spriteFilter: 'brightness(1.02)',
      windowTint:
        'linear-gradient(115deg, rgba(210, 240, 255, 0.34) 0%, rgba(255, 246, 205, 0.24) 65%, transparent 100%)',
      windowBlend: 'screen',
      beamBackground:
        'linear-gradient(122deg, rgba(255, 250, 224, 0.44) 0%, rgba(220, 244, 255, 0.22) 48%, rgba(255, 245, 200, 0) 86%)',
      beamClipPath: 'polygon(0% 14%, 14% 14%, 86% 100%, 14% 100%, 0% 62%)',
      ambientWash:
        'radial-gradient(ellipse at 18% 35%, rgba(225, 245, 255, 0.14) 0%, transparent 62%)',
      vignette:
        'radial-gradient(ellipse at 48% 45%, transparent 48%, rgba(26, 14, 6, 0.36) 100%)',
      lanternOpacity: 0.22,
    };
  }
  if (timeMinutes < 930) {
    return {
      key: 'day',
      icon: '☀️',
      label: '昼',
      bgFilter: 'brightness(1.05) saturate(1.06)',
      spriteFilter: 'brightness(1.03)',
      windowTint:
        'linear-gradient(115deg, rgba(255, 252, 228, 0.36) 0%, rgba(255, 244, 196, 0.20) 65%, transparent 100%)',
      windowBlend: 'screen',
      beamBackground:
        'linear-gradient(116deg, rgba(255, 248, 210, 0.46) 0%, rgba(255, 242, 184, 0.20) 52%, rgba(255, 240, 180, 0) 85%)',
      beamClipPath: 'polygon(0% 14%, 15% 14%, 72% 100%, 8% 100%, 0% 62%)',
      ambientWash:
        'radial-gradient(ellipse at 24% 30%, rgba(255, 246, 206, 0.14) 0%, transparent 64%)',
      vignette:
        'radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(26, 10, 3, 0.34) 100%)',
      lanternOpacity: 0.18,
    };
  }
  if (timeMinutes < 1080) {
    return {
      key: 'evening',
      icon: '🌇',
      label: '夕方',
      bgFilter: 'brightness(0.88) sepia(0.28) saturate(1.30) hue-rotate(-10deg)',
      spriteFilter: 'brightness(0.95) sepia(0.16) saturate(1.12)',
      windowTint:
        'linear-gradient(115deg, rgba(255, 118, 48, 0.56) 0%, rgba(255, 168, 76, 0.32) 68%, transparent 100%)',
      windowBlend: 'screen',
      beamBackground:
        'linear-gradient(128deg, rgba(255, 146, 62, 0.56) 0%, rgba(255, 108, 52, 0.28) 50%, rgba(255, 120, 48, 0) 90%)',
      beamClipPath: 'polygon(0% 15%, 14% 15%, 96% 100%, 22% 100%, 0% 62%)',
      ambientWash:
        'linear-gradient(125deg, rgba(255, 122, 48, 0.22) 0%, rgba(168, 62, 34, 0.14) 60%, rgba(56, 20, 36, 0.24) 100%)',
      vignette:
        'radial-gradient(ellipse at 45% 45%, transparent 40%, rgba(42, 12, 8, 0.54) 100%)',
      lanternOpacity: 0.62,
    };
  }
  if (timeMinutes < 1260) {
    return {
      key: 'night',
      icon: '🌙',
      label: '夜',
      bgFilter: 'brightness(0.56) contrast(1.08) saturate(0.84) hue-rotate(-18deg)',
      spriteFilter: 'brightness(0.76) saturate(0.90)',
      windowTint:
        'linear-gradient(115deg, rgba(16, 32, 82, 0.80) 0%, rgba(36, 64, 130, 0.48) 70%, transparent 100%)',
      windowBlend: 'multiply',
      beamBackground:
        'linear-gradient(124deg, rgba(138, 184, 255, 0.28) 0%, rgba(110, 156, 235, 0.12) 48%, rgba(90, 135, 220, 0) 84%)',
      beamClipPath: 'polygon(0% 15%, 14% 15%, 80% 100%, 14% 100%, 0% 62%)',
      ambientWash:
        'linear-gradient(135deg, rgba(18, 32, 78, 0.34) 0%, rgba(14, 20, 48, 0.24) 65%, rgba(28, 14, 8, 0.22) 100%)',
      vignette:
        'radial-gradient(ellipse at 52% 40%, transparent 32%, rgba(8, 10, 26, 0.68) 100%)',
      lanternOpacity: 0.95,
    };
  }
  return {
    key: 'late_night',
    icon: '✨',
    label: '深夜',
    bgFilter: 'brightness(0.46) contrast(1.12) saturate(0.76) hue-rotate(-22deg)',
    spriteFilter: 'brightness(0.70) saturate(0.84)',
    windowTint:
      'linear-gradient(115deg, rgba(8, 16, 48, 0.88) 0%, rgba(24, 46, 104, 0.56) 70%, transparent 100%)',
    windowBlend: 'multiply',
    beamBackground:
      'linear-gradient(126deg, rgba(164, 206, 255, 0.32) 0%, rgba(120, 166, 245, 0.14) 50%, rgba(90, 135, 220, 0) 86%)',
    beamClipPath: 'polygon(0% 15%, 14% 15%, 84% 100%, 16% 100%, 0% 62%)',
    ambientWash:
      'linear-gradient(135deg, rgba(10, 18, 52, 0.44) 0%, rgba(10, 14, 38, 0.32) 65%, rgba(22, 10, 6, 0.26) 100%)',
    vignette:
      'radial-gradient(ellipse at 52% 38%, transparent 26%, rgba(4, 6, 18, 0.76) 100%)',
    lanternOpacity: 1,
  };
}

interface ShopDialogue {
  tico: string;
  ticoMood: TicoMood;
  ruveru: string;
  ruveruMood: RuveruMood;
}

function buildShopDialogues(state: GameState, usedInventory: number): ShopDialogue[] {
  const lines: ShopDialogue[] = [];
  const timePhase = getTimePhase(state.timeMinutes);

  // 1. Out-of-stock / low-stock shelf items & processing hints
  const soldOutNames: string[] = [];
  const lowStockNames: string[] = [];
  const processReadyItems: Array<{ name: string; outName: string }> = [];
  const processProgressItems: Array<{ name: string; outName: string; remain: number }> = [];
  let emptyShelfCount = 0;

  for (let i = 0; i < state.shelfCount; i++) {
    const id = state.shelfSlots[i];
    if (id === null || !SPEC_ITEM_MAP[id]) {
      emptyShelfCount++;
      continue;
    }
    const def = SPEC_ITEM_MAP[id];
    const stock = state.inventory[id] ?? 0;
    const sold = state.soldCounts[id] ?? 0;
    if (stock === 0) {
      soldOutNames.push(def.name);
    } else if (stock <= 3) {
      lowStockNames.push(def.name);
    }
    if (def.processingOutputId !== null) {
      const outName = SPEC_ITEM_MAP[def.processingOutputId]?.name ?? '加工品';
      if (sold >= 200) {
        processReadyItems.push({ name: def.name, outName });
      } else if (sold >= 10) {
        processProgressItems.push({ name: def.name, outName, remain: 200 - sold });
      }
    }
  }

  if (soldOutNames.length === 1) {
    lines.push({
      tico: `「${soldOutNames[0]}」売り切れた！じゃあ次は空気を売ろうか！`,
      ticoMood: 'happy',
      ruveru: `空気は0Gですよティコ様！早く市場か探索で補充しますよ！`,
      ruveruMood: 'angry',
    });
  } else if (soldOutNames.length > 1) {
    lines.push({
      tico: `「${soldOutNames[0]}」ほか${soldOutNames.length}品も空っぽだ〜。芸術的だね`,
      ticoMood: 'normal',
      ruveru: `芸術にしてる場合ですか！上の「売切自動入替」を押してください！`,
      ruveruMood: 'angry',
    });
  }
  if (lowStockNames.length > 0) {
    lines.push({
      tico: `「${lowStockNames[0]}」あと少しだ…貴重品として飾っておこうかな`,
      ticoMood: 'blush',
      ruveru: `商売してください！今のうちに市場で仕入れておきましょう！`,
      ruveruMood: 'sweat',
    });
  }
  if (processReadyItems.length > 0) {
    const p = processReadyItems[0];
    lines.push({
      tico: `「${p.name}」加工できるね！魔法でドカーンとやっちゃおうか！`,
      ticoMood: 'happy',
      ruveru: `店が吹き飛びますよ！「${p.outName}」にすれば高値で売れるので丁寧に！`,
      ruveruMood: 'surprised',
    });
  }
  if (processProgressItems.length > 0) {
    processProgressItems.sort((a, b) => a.remain - b.remain);
    const p = processProgressItems[0];
    lines.push({
      tico: `「${p.name}」あと${p.remain}個売ったら何か起きるんだっけ…おやつ？`,
      ticoMood: 'normal',
      ruveru: `違います！「${p.outName}」の加工レシピが解禁されるんですよ！`,
      ruveruMood: 'sigh',
    });
  }

  // 2. Empty unlocked shelves & shelf expansion
  if (emptyShelfCount > 0) {
    lines.push({
      tico: `棚が${emptyShelfCount}つ空いてるね。ここにお昼寝スペース作ろうか！`,
      ticoMood: 'happy',
      ruveru: `却下です！せっかくの棚がもったいないので商品を並べてください！`,
      ruveruMood: 'angry',
    });
  }
  if (state.shelfCount < 10 && state.gold >= 1000) {
    lines.push({
      tico: 'お金あるし、大工さんに秘密基地でも作ってもらおうかな〜',
      ticoMood: 'blush',
      ruveru: '秘密基地より売り棚の拡張です！品数が増えれば売上も伸びますよ！',
      ruveruMood: 'sigh',
    });
  }

  // 3. Debt repayment & bank / investment hints
  if (state.debtPaidOff) {
    lines.push({
      tico: '借金完済！今日から毎日高級プリン食べ放題だー！',
      ticoMood: 'happy',
      ruveru: 'すぐ破産しますよ！でも本当にお疲れ様でした、次は大富豪ですね！',
      ruveruMood: 'happy',
    });
  } else if (state.gold + state.bankDeposit >= state.debt) {
    lines.push({
      tico: 'あれルヴェル、計算ミスってない？借金ぜんぶ返せる額あるよ！？',
      ticoMood: 'surprised',
      ruveru: '合ってますよ！ほら、サボらずに今すぐ銀行へ返済しに行きますよ！',
      ruveruMood: 'happy',
    });
  } else if (state.gold >= 1500 && state.debt > 0) {
    lines.push({
      tico: `お金貯まってきた！これ全部でお菓子買ってきてもいい？`,
      ticoMood: 'happy',
      ruveru: `ダメです！残りの借金${state.debt.toLocaleString()}Gを少しでも返しましょう！`,
      ruveruMood: 'angry',
    });
  } else if (!state.debtPaidOff) {
    lines.push({
      tico: `借金あと${state.debt.toLocaleString()}Gかぁ…夜逃げっていう手は…`,
      ticoMood: 'sad',
      ruveru: `ありません！毎日コツコツ売れば返せますから現実逃避しないでください！`,
      ruveruMood: 'angry',
    });
  }
  if (state.investment < 5000 && state.gold >= 1200) {
    lines.push({
      tico: '街に投資すると、わたしの銅像とか建つかなぁ？',
      ticoMood: 'blush',
      ruveru: '建ちません！でも市場の品揃えや防犯が良くなるので余裕があればぜひ！',
      ruveruMood: 'sigh',
    });
  }

  // 4. Animals & Ruveru butler hints
  const totalAnimals = Object.values(state.animals ?? {}).reduce((sum, n) => sum + (n || 0), 0);
  if (totalAnimals === 0) {
    lines.push({
      tico: '動物屋さんで可愛いペット飼いたいな〜。癒やされたい〜',
      ticoMood: 'blush',
      ruveru: '癒やし兼戦力ですね！鶏や牛を飼えば毎朝タマゴやミルクが手に入ります！',
      ruveruMood: 'happy',
    });
  } else {
    if ((state.animals?.guard_dog ?? 0) === 0) {
      lines.push({
        tico: '泥棒が来たらわたしの得意の変顔で撃退するよ！',
        ticoMood: 'angry',
        ruveru: '逆効果な気がします…外出の動物屋で番犬を飼った方が確実ですよ！',
        ruveruMood: 'sweat',
      });
    }
    if ((state.animals?.lucky_cat ?? 0) === 0) {
      lines.push({
        tico: 'お客さんが増えるおまじない、今から踊ろうか？',
        ticoMood: 'happy',
        ruveru: '怪しまれるのでやめてください！幸運猫を飼う方がずっと効果的ですよ！',
        ruveruMood: 'sigh',
      });
    }
  }
  if ((state.ruveruTask ?? 'none') === 'none') {
    lines.push({
      tico: 'ルヴェル、今夜はヒマそうだしトランプでもしようよ〜',
      ticoMood: 'normal',
      ruveru: '働かせてください！「特殊」から私にお掃除や開発を指示できますよ！',
      ruveruMood: 'sweat',
    });
  }

  // 5. Exploration hints
  if (state.firuMission) {
    lines.push({
      tico: `フィル、「${state.firuMission.areaName}」でお弁当ちゃんと食べたかな`,
      ticoMood: 'normal',
      ruveru: `あと${state.firuMission.daysRemaining}日で帰還予定です！レア素材の持ち帰りに期待しましょう！`,
      ruveruMood: 'normal',
    });
  } else if ((state.firuInjuryDays ?? 0) === 0) {
    lines.push({
      tico: 'フィルが暇そうに筋トレしてるね。わたしも混ざろうかな',
      ticoMood: 'happy',
      ruveru: '筋肉痛になる前に「探索」を依頼してください！珍しい素材が必要です！',
      ruveruMood: 'sigh',
    });
  }
  if (state.sioMission) {
    lines.push({
      tico: `シオ、「${state.sioMission.areaName}」で迷子になってないよね…？`,
      ticoMood: 'sad',
      ruveru: `あと${state.sioMission.daysRemaining}日で帰りますよ！信じてお店番を頑張りましょう！`,
      ruveruMood: 'normal',
    });
  } else if ((state.sioInjuryDays ?? 0) === 0) {
    lines.push({
      tico: 'シオがお茶飲んでのんびりしてる。いいなぁ〜',
      ticoMood: 'blush',
      ruveru: '混ぜてもらわないでください！市場にない商品の探索を頼みましょう！',
      ruveruMood: 'sigh',
    });
  }

  // 6. Capacity / HP / Dirt / Fever warnings
  if (state.feverDays > 0) {
    lines.push({
      tico: `うわっお客さんすごい！わたしの人気がついに爆発した！？`,
      ticoMood: 'surprised',
      ruveru: `フィーバー中です(あと${state.feverDays}日)！今のうちに在庫を切らさず稼ぎましょう！`,
      ruveruMood: 'surprised',
    });
  }
  if (usedInventory >= state.maxInventory) {
    lines.push({
      tico: '倉庫の扉が閉まらない！よし、見なかったことにしよう！',
      ticoMood: 'blush',
      ruveru: '閉めてください！大工さんで倉庫を拡張するか、加工して在庫を減らしましょう！',
      ruveruMood: 'angry',
    });
  } else if (state.maxInventory > 0 && usedInventory / state.maxInventory >= 0.85) {
    lines.push({
      tico: '倉庫がギューギューだね。押し入れの詰め込み思い出すなぁ',
      ticoMood: 'normal',
      ruveru: '雪崩が起きる前に加工するか売って整理しましょう！仕入れすぎ注意です！',
      ruveruMood: 'sweat',
    });
  }
  if (state.hp <= 15) {
    lines.push({
      tico: 'うぅ…ちょっと目が回ってきた…星が見えるよルヴェル…',
      ticoMood: 'sad',
      ruveru: '無理しすぎです！交渉を控えて、早めに休んでHPを回復してください！',
      ruveruMood: 'sweat',
    });
  }
  if (state.dirt >= 20) {
    lines.push({
      tico: 'なんだか店の床がフカフカして歩きやすいね〜',
      ticoMood: 'happy',
      ruveru: 'それ全部ホコリです！評判が落ちる前に「特殊」からお掃除してください！',
      ruveruMood: 'sigh',
    });
  }

  // 7. Special market days
  if (state.timeMinutes < 1140) {
    if (state.day === 3 || state.day === 13 || state.day === 23) {
      lines.push({
        tico: '今日は名産市！きらきらしたお土産いっぱい見に行きたいな〜！',
        ticoMood: 'happy',
        ruveru: '名産市限定の商品が並ぶ日ですね！19:00までに市場へ仕入れに行きましょう！',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 5 || state.day === 15 || state.day === 25) {
      lines.push({
        tico: '今日は武器市だー！かっこいい剣を並べて冒険者屋さんになろう！',
        ticoMood: 'happy',
        ruveru: '武器は武器市の日しか買えませんよ！装備強化用にもしっかり確保しましょう！',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 8 || state.day === 18 || state.day === 28) {
      lines.push({
        tico: '今日は薬草市の日！草餅でも作って食べようか！',
        ticoMood: 'happy',
        ruveru: 'おやつじゃなくて薬草の仕入れチャンスです！19:00までに市場へ行きましょう！',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 9 || state.day === 19 || state.day === 29) {
      lines.push({
        tico: '果物市だー！フルーツポンチ食べたいなぁ〜',
        ticoMood: 'happy',
        ruveru: '食べる前に仕入れですよ！19:00までに市場で安く買い込みましょう！',
        ruveruMood: 'surprised',
      });
    }
  }

  // 7b. Game controls, strategy hints & cozy small talk
  lines.push(
    {
      tico: 'カウンターの左側をタップするだけで、時間の進行とストップができるんだね！',
      ticoMood: 'happy',
      ruveru: 'はい、わざわざ下のボタンを押さなくても片手でサクッと切り替えられますよ。',
      ruveruMood: 'normal',
    },
    {
      tico: '棚の商品をタップすると下の情報パネルに詳細が出て、もう1回タップすると倉庫が開くんだ〜',
      ticoMood: 'normal',
      ruveru: 'よく覚えていましたね！詳細欄からは「使う」や「加工」もすぐ呼べますよ。',
      ruveruMood: 'happy',
    },
    {
      tico: 'えへへ、ルヴェルのアイコンをタップするとこっそり仕事を変えられるんでしょ？',
      ticoMood: 'blush',
      ruveru: 'こっそりじゃありません！私のアイコンからいつでも「特殊管理」を開けますよ。',
      ruveruMood: 'sweat',
    },
    {
      tico: '焼き飯とか料理って、売るだけじゃなくて自分で食べてもいいんだよね？',
      ticoMood: 'happy',
      ruveru: 'もちろんです！体力回復や経験値アップなど、アイテムごとに色んな効果がありますよ。',
      ruveruMood: 'normal',
    },
    {
      tico: '夜に棚へ並べておいた商品の「自動仕入れ」、上限を決められるんだね！',
      ticoMood: 'happy',
      ruveru: 'はい！在庫が上限に達したら自動で止まるので、買いすぎの心配もありません。',
      ruveruMood: 'happy',
    },
    {
      tico: '同じアイテムが100個たまったら、倉庫の「★LP継承」を押してみようかな〜',
      ticoMood: 'normal',
      ruveru: 'ラヴピースに能力を継承できますからね。余裕があるときにぜひお試しください！',
      ruveruMood: 'normal',
    },
    {
      tico: '冒険者さんたちに探索を頼むと、市場にない珍しいお宝を拾ってくるよね！',
      ticoMood: 'happy',
      ruveru: '得意なエリアに合わせて派遣すると、より良い素材を持ち帰ってくれますよ。',
      ruveruMood: 'normal',
    },
    {
      tico: '今日の風、なんだか焼きたてパンみたいな甘い匂いがする〜',
      ticoMood: 'blush',
      ruveru: 'お隣のベーカリーですね。…ティコ様、仕事中に買い食いは禁止ですよ？',
      ruveruMood: 'sigh',
    },
    {
      tico: 'ルヴェルっていつも紅茶を淹れるの上手だよね。魔法でも使ってるの？',
      ticoMood: 'happy',
      ruveru: '茶葉の蒸らし時間と温度管理です。錬金術と基本は同じですからね。',
      ruveruMood: 'normal',
    },
    {
      tico: 'お客さんと値切り交渉するとき、ちょっとドキドキするんだよね〜',
      ticoMood: 'blush',
      ruveru: '体力を少し使いますが、成功すれば利益がぐんと増えます。見極めが大事ですね。',
      ruveruMood: 'normal',
    },
    {
      tico: 'アステリアの街って、今日も平和でいい天気だなぁ…',
      ticoMood: 'happy',
      ruveru: 'ええ、こんな日は観光客や旅人さんも増えますから、棚をいっぱいにしておきましょう！',
      ruveruMood: 'happy',
    },
    {
      tico: '毎月29日だけの宝くじ、今月は当たるかなぁ…当たったらお城を買おう！',
      ticoMood: 'happy',
      ruveru: 'お城は維持費が大変ですよ！まずは借金返済とお店の拡張を優先しましょう。',
      ruveruMood: 'sweat',
    },
    {
      tico: 'うちの看板猫モモ、いつの間にかレジの上でお昼寝してるんだよね〜',
      ticoMood: 'happy',
      ruveru: 'モモはお客さんにも大人気ですからね。招き猫としてしっかり働いてくれています。',
      ruveruMood: 'happy',
    },
    {
      tico: 'モモに「おいしいお魚あげるよ〜」って言ったら、尻尾ぴんって立てて寄ってきた！',
      ticoMood: 'blush',
      ruveru: 'ティコ様、モモにお店の食材を勝手に食べさせてはいけませんよ？',
      ruveruMood: 'sweat',
    }
  );

  // 8. Time-of-day & encouragement (including morning animal harvest)
  if (timePhase === 'morning') {
    if (state.lastMorningAnimalNote) {
      lines.unshift({
        tico: `ふぁ〜朝だぁ…あと5分だけ寝かせてルヴェル…`,
        ticoMood: 'sad',
        ruveru: `起きてください！動物から「${state.lastMorningAnimalNote}」が収穫できてますよ！`,
        ruveruMood: 'angry',
      });
    } else {
      lines.push({
        tico: 'ふぁ〜…朝ごはんまだ？パンケーキがいいなぁ',
        ticoMood: 'sad',
        ruveru: '開店前ですよ！棚の確認と市場の仕入れを済ませてから食べましょう！',
        ruveruMood: 'sigh',
      });
    }
  } else if (timePhase === 'open') {
    if (state.isRunning) {
      lines.push({
        tico: 'いらっしゃいませー！今日は笑顔120%でいくよー！',
        ticoMood: 'happy',
        ruveru: 'その調子です！交渉のしすぎで体力切れにならないよう気をつけてくださいね！',
        ruveruMood: 'happy',
      });
    } else {
      lines.push({
        tico: 'ふぅ、ひと休み♪ このまま閉店しちゃおうかな〜',
        ticoMood: 'blush',
        ruveru: 'まだ営業時間中ですよ！準備ができたら「営業再開」を押してください！',
        ruveruMood: 'sigh',
      });
    }
  } else {
    lines.push({
      tico: '夜だぁ…もうパジャマに着替えていい？',
      ticoMood: 'sad',
      ruveru: '24時までは加工や棚の整理ができますよ！寝る前に明日の準備を整えましょう！',
      ruveruMood: 'normal',
    });
  }

  return lines;
}

export const ShopPanel: React.FC<ShopPanelProps> = ({
  state,
  visit,
  pendingOffer,
  activePanel,
  activityLog,
  shelfSales,
  onToggleProceed,
  onOpenPanel,
  onAcceptOffer,
  onNegotiateOffer,
  onDeclineOffer,
  onSelectShelf,
  onOpenWarehouseForSlot,
  onRemoveFromShelf,
  onOpenProcessForItem,
  onUseItem,
  onDiscardItem,
  onAutoReplaceSoldOut,
  onClearAllShelves,
  onToggleItemAutoRestock,
  onOpenGoalInfo,
}) => {
  const [confirmDiscardShelf, setConfirmDiscardShelf] = useState(false);
  const [ambientSpeaker, setAmbientSpeaker] = useState<'tico' | 'ruveru'>('tico');
  const [catReaction, setCatReaction] = useState<{
    id: number;
    speaker: 'tico' | 'ruveru';
    text: string;
    ticoMood: TicoMood;
    ruveruMood: RuveruMood;
  } | null>(null);
  const [customerCatNote, setCustomerCatNote] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const catReactionTimerRef = useRef<number | null>(null);
  const customerCatNoteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (catReactionTimerRef.current !== null) {
        window.clearTimeout(catReactionTimerRef.current);
      }
      if (customerCatNoteTimerRef.current !== null) {
        window.clearTimeout(customerCatNoteTimerRef.current);
      }
    };
  }, []);

  const handleCatEvent = useCallback(
    (event: CatEventType, meta?: { spotId: CatSpotId }) => {
      const pools: Record<
        CatEventType,
        Array<{
          speaker: 'tico' | 'ruveru';
          text: string;
          ticoMood: TicoMood;
          ruveruMood: RuveruMood;
        }>
      > = {
        register: [
          {
            speaker: 'tico',
            text: 'こら〜モモ！レジの上はあたたかいからって占領しちゃだめだよ〜！',
            ticoMood: 'surprised',
            ruveruMood: 'sigh',
          },
          {
            speaker: 'ruveru',
            text: 'モモ、またレジの上ですか…お会計のたびにどいていただくのが大変です。',
            ticoMood: 'happy',
            ruveruMood: 'sigh',
          },
        ],
        counter: [
          {
            speaker: 'ruveru',
            text: 'おっとモモ、薬瓶のそばを歩くときは気をつけてくださいね？',
            ticoMood: 'happy',
            ruveruMood: 'sweat',
          },
          {
            speaker: 'tico',
            text: 'モモ、カウンターのパトロールかな？異常なしだって〜♪',
            ticoMood: 'happy',
            ruveruMood: 'normal',
          },
        ],
        floor: [
          {
            speaker: 'tico',
            text: 'あ、モモが陽だまりのところ歩いてる〜！私もゴロゴロしたいな〜',
            ticoMood: 'blush',
            ruveruMood: 'normal',
          },
          {
            speaker: 'ruveru',
            text: 'モモ、日向ぼっこ日和ですね。お客さんの足元には気をつけてください。',
            ticoMood: 'happy',
            ruveruMood: 'happy',
          },
        ],
        petted: [
          {
            speaker: 'tico',
            text: 'えへへ、モモがゴロゴロ喉鳴らしてる〜！よしよし、いい子いい子♪',
            ticoMood: 'happy',
            ruveruMood: 'happy',
          },
          {
            speaker: 'ruveru',
            text: '…たまにはこうしてモモを撫でてあげるのも、お店の和みになりますね。',
            ticoMood: 'blush',
            ruveruMood: 'happy',
          },
        ],
        customer_startle: [
          {
            speaker: 'tico',
            text: 'あ、お客さんだ！モモ店長もお出迎えありがとう〜！',
            ticoMood: 'happy',
            ruveruMood: 'normal',
          },
        ],
      };

      const pool = pools[event];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (event === 'petted') {
        playSfx('animal', state.soundEnabled);
      }

      if (event === 'customer_startle') {
        const noteText =
          meta?.spotId === 'register'
            ? 'わ、レジの上に看板猫のモモがいる！'
            : Math.random() < 0.5
              ? 'わっ、かわいい看板猫のモモだ♪'
              : 'ここ、モモちゃんがいるお店なんだね〜';
        setCustomerCatNote({
          id: Date.now() + Math.random(),
          text: noteText,
        });
        if (customerCatNoteTimerRef.current !== null) {
          window.clearTimeout(customerCatNoteTimerRef.current);
        }
        customerCatNoteTimerRef.current = window.setTimeout(() => {
          setCustomerCatNote(null);
        }, 2800);
      }

      setCatReaction({
        id: Date.now() + Math.random(),
        ...pick,
      });
      setAmbientSpeaker(pick.speaker);

      if (catReactionTimerRef.current !== null) {
        window.clearTimeout(catReactionTimerRef.current);
      }
      catReactionTimerRef.current = window.setTimeout(() => {
        setCatReaction(null);
      }, 5200);
    },
    [state.soundEnabled]
  );

  const [inspectorPage, setInspectorPage] = useState<1 | 2>(1);
  const toggleInspectorPage = () => {
    playSfx('tab', state.soundEnabled);
    setInspectorPage((p) => (p === 1 ? 2 : 1));
  };
  const [arrangeModeIdx, setArrangeModeIdx] = useState(0);
  const ARRANGE_MODES: Array<{ mode: ShelfArrangeMode; label: string; tip: string }> = [
    { mode: 'soldout', label: '🔄 入替:売切', tip: '売切・空き棚だけ補充（押すたびに 在庫多 → 高価格 → 売れ筋 へ切替）' },
    { mode: 'stock_desc', label: '📦 入替:在庫多', tip: '在庫が多い順に全棚を自動並べ替え（次: 高価格）' },
    { mode: 'price_desc', label: '💰 入替:高価格', tip: '価格が高い順に全棚を自動並べ替え（次: 売れ筋）' },
    { mode: 'demand_desc', label: '🔥 入替:売れ筋', tip: '売れやすい順に全棚を自動並べ替え（次: 売切補充）' },
  ];
  const currentArrange = ARRANGE_MODES[arrangeModeIdx % ARRANGE_MODES.length];

  const selectedSlotId = state.shelfSlots[state.selectedShelfIndex] ?? null;
  const selectedDef = selectedSlotId !== null ? getEffectiveItemDef(state, selectedSlotId) : null;
  const selectedSold = selectedSlotId !== null ? (state.soldCounts[selectedSlotId] ?? 0) : 0;
  const selectedStock = selectedSlotId !== null ? (state.inventory[selectedSlotId] ?? 0) : 0;
  const selectedRank = selectedDef ? getItemRank(selectedDef) : 1;
  const selectedExpiryInfo = selectedDef !== null ? getItemExpiryInfo(selectedDef.id) : null;
  const selectedWeapon = selectedDef ? (WEAPON_MAP[selectedDef.id] ?? null) : null;
  const selectedExpItem = selectedDef ? (ADV_EXP_ITEM_MAP[selectedDef.id] ?? null) : null;
  const selectedUseEffect = selectedDef ? getItemUseEffect(selectedDef) : null;
  const selectedWorldTrivia = selectedDef ? getItemWorldTrivia(selectedDef) : '';
  const usedInventory = getUsedInventory(state);

  // Reset discard confirm when switching shelf slot
  useEffect(() => {
    setConfirmDiscardShelf(false);
  }, [state.selectedShelfIndex]);

  const dialogues = useMemo(
    () => buildShopDialogues(state, usedInventory),
    [
      state.timeMinutes,
      state.isRunning,
      state.gold,
      state.bankDeposit,
      state.investment,
      state.shelfCount,
      state.shelfSlots,
      state.inventory,
      state.soldCounts,
      state.maxInventory,
      state.hp,
      state.dirt,
      state.feverDays,
      state.debt,
      state.debtPaidOff,
      state.day,
      state.animals,
      state.ruveruTask,
      state.firuMission,
      state.sioMission,
      state.firuInjuryDays,
      state.sioInjuryDays,
      usedInventory,
    ]
  );

  const dialoguesRef = useRef<ShopDialogue[]>(dialogues);
  dialoguesRef.current = dialogues;

  const [currentDialogue, setCurrentDialogue] = useState<ShopDialogue>(
    () =>
      getTimePhase(state.timeMinutes) === 'morning' && state.lastMorningAnimalNote
        ? {
            tico: 'ふぁ〜朝だぁ…あと5分だけ寝かせてルヴェル…',
            ticoMood: 'sad',
            ruveru: `起きてください！動物から「${state.lastMorningAnimalNote}」が収穫できてますよ！`,
            ruveruMood: 'angry',
          }
        : (dialogues[0] ?? {
            tico: '今日もお店、のんびり頑張ろうか〜',
            ticoMood: 'happy',
            ruveru: '気合い入れていきますよ！準備はバッチリです！',
            ruveruMood: 'happy',
          })
  );

  // Immediately announce morning animal production right at the start of a new day
  const lastAnnouncedDayRef = useRef<string>(`${state.year}-${state.month}-${state.day}`);
  useEffect(() => {
    const dayKey = `${state.year}-${state.month}-${state.day}`;
    if (dayKey !== lastAnnouncedDayRef.current) {
      lastAnnouncedDayRef.current = dayKey;
      if (state.lastMorningAnimalNote) {
        setCurrentDialogue({
          tico: 'ふぁ〜朝だぁ…あと5分だけ寝かせてルヴェル…',
          ticoMood: 'sad',
          ruveru: `起きてください！動物から「${state.lastMorningAnimalNote}」が収穫できてますよ！`,
          ruveruMood: 'angry',
        });
      }
    }
  }, [state.year, state.month, state.day, state.lastMorningAnimalNote]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAmbientSpeaker((prevSpeaker) => {
        if (prevSpeaker === 'tico') {
          return 'ruveru';
        }
        const pool = dialoguesRef.current;
        if (pool.length > 0) {
          setCurrentDialogue((prev) => {
            const candidates = pool.filter((d) => d.ruveru !== prev.ruveru);
            const list = candidates.length > 0 ? candidates : pool;
            return list[Math.floor(Math.random() * list.length)] ?? prev;
          });
        }
        return 'tico';
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const atmosphere = getShopAtmosphere(state.timeMinutes);
  const goalEval = evaluateGoalProgress(state);

  const customerPosClass = !visit
    ? 'translate-x-[170%] opacity-0'
    : visit.phase === 'entering'
      ? 'translate-x-[85%] opacity-100'
      : visit.phase === 'leaving'
        ? 'translate-x-[170%] opacity-0'
        : 'translate-x-0 opacity-100';

  const activeStatusTags: string[] = [];
  if (state.firuMission) activeStatusTags.push(`フィル:${state.firuMission.areaName}(残${state.firuMission.daysRemaining}日)`);
  if (state.sioMission) activeStatusTags.push(`シオ:${state.sioMission.areaName}(残${state.sioMission.daysRemaining}日)`);

  return (
    <section
      aria-label="むぎいろ堂メイン画面"
      className="w-full h-full flex flex-col bg-[#2b1509] border-[3px] border-[#3d1d0c] overflow-hidden select-none"
    >
      {/* 1. TOP HUD BAR (Crafted JRPG Walnut & Brass Header + High-Contrast Gold Plaque) */}
      <header className="h-[46px] shrink-0 px-2.5 bg-gradient-to-b from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-b-[2.5px] border-[#1c0a03] shadow-[inset_0_1px_0_rgba(255,214,148,0.28),0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2 text-[#fdf3df] tabular-nums">
        {/* Left Group: Calendar & Clock Inset Plaque */}
        <div className="flex items-center gap-1.5 shrink-0" data-testid="town-date">
          <div className="h-[32px] w-[178px] px-2.5 rounded-[6px] bg-[#1a0b04]/92 border border-[#9a6736]/70 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)] flex items-center justify-between gap-1.5 leading-none">
            <span className="flex-1 text-[13px] font-bold text-[#f3e1c0] whitespace-nowrap tabular-nums">
              {formatDateJa(state.year, state.month, state.day)}
            </span>
            <span className="w-[1px] h-3.5 bg-amber-200/25 shrink-0" aria-hidden="true" />
            <span
              className="flex items-center justify-center gap-1 font-mono text-[14px] font-extrabold text-[#ffd86b] tracking-normal tabular-nums whitespace-nowrap shrink-0"
              title={`時間帯: ${atmosphere.label}`}
            >
              <span className="text-[12.5px] leading-none" aria-hidden="true">
                {atmosphere.icon}
              </span>
              <span>{formatTimeJa(state.timeMinutes)}</span>
            </span>
          </div>
        </div>

        {/* Center Group: Compact JRPG Vitals Strip */}
        <div className="h-[32px] flex-1 px-2 rounded-[6px] bg-[#1c0c04]/80 border border-[#8f5b2e]/50 shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)] flex items-center justify-between gap-1.5 leading-none min-w-0">
          {/* Level + EXP Gauge */}
          <div
            className="flex items-center gap-1 shrink-0"
            title={`次のレベルまであと ${Math.max(0, 100 - state.exp)} EXP`}
          >
            <span className="min-w-[30px] text-[13px] font-black text-[#ffd86b] tabular-nums">Lv{state.level}</span>
            <div className="w-6 h-[6px] rounded-full bg-black/65 overflow-hidden border border-amber-200/30">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, state.exp))}%` }}
              />
            </div>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* HP + Mini Health Bar */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-bold text-amber-200/70">HP</span>
            <div className="w-6 h-[6px] rounded-full bg-black/65 overflow-hidden border border-emerald-200/25">
              <div
                className={`h-full transition-all duration-300 ${
                  state.hp <= 15
                    ? 'bg-gradient-to-r from-red-600 to-rose-400'
                    : 'bg-gradient-to-r from-emerald-500 to-lime-300'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, (state.hp / Math.max(1, state.maxHp)) * 100))}%` }}
              />
            </div>
            <span className={`min-w-[44px] text-right text-[12.5px] font-extrabold tabular-nums ${state.hp <= 15 ? 'text-rose-300' : 'text-emerald-200'}`}>
              {state.hp}/{state.maxHp}
            </span>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Fame & Tech */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-amber-200/70">名声</span>
              <span className="min-w-[20px] text-right text-[13px] font-extrabold text-[#fff6e0] tabular-nums">{state.fame}</span>
            </span>
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-sky-200/75">技術</span>
              <span className="min-w-[20px] text-right text-[13px] font-extrabold text-[#d8f1ff] tabular-nums">{state.tech}</span>
            </span>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Inventory Capacity */}
          <span
            className="flex items-baseline gap-0.5 shrink-0"
            data-testid="shop-inventory-cap"
          >
            <span className="text-[11px] font-bold text-amber-200/70">在庫</span>
            <span
              className={`min-w-[42px] text-right text-[12.5px] font-extrabold tabular-nums ${
                usedInventory >= state.maxInventory ? 'text-rose-300' : 'text-[#fff6e0]'
              }`}
            >
              {usedInventory}/{state.maxInventory}
            </span>
          </span>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Shelf quick actions */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onAutoReplaceSoldOut(currentArrange.mode);
                setArrangeModeIdx((i) => (i + 1) % ARRANGE_MODES.length);
              }}
              className="parchment-pill-btn px-1.5 py-1 text-[11.5px] font-bold leading-none shadow-sm cursor-pointer whitespace-nowrap"
              title={currentArrange.tip}
            >
              {currentArrange.label}
            </button>
            <button
              type="button"
              onClick={onClearAllShelves}
              className="parchment-pill-btn px-1.5 py-1 text-[11.5px] font-bold leading-none shadow-sm cursor-pointer whitespace-nowrap"
              title="棚に並んでいる商品をすべて倉庫に下げる"
            >
              📤 全下げ
            </button>
          </div>
        </div>

        {/* Right Group: Signature High-Contrast JRPG Gold Counter Plaque */}
        <div
          className="shrink-0 h-[34px] min-w-[116px] pl-1.5 pr-2.5 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] shadow-[inset_0_1px_4px_rgba(0,0,0,0.85),0_0_8px_rgba(226,170,59,0.28)] flex items-center justify-between gap-1.5 leading-none"
          data-testid="shop-gold"
        >
          <img
            src="./assets/game/icons_px/coin_gold.png"
            alt=""
            className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none"
            draggable={false}
          />
          <div className="flex items-baseline gap-1 ml-auto">
            <span className="text-[18.5px] font-black tracking-wide text-[#fff1b8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
              {state.gold.toLocaleString()}
            </span>
            <span className="text-[12.5px] font-extrabold text-[#e2aa3b]">
              G
            </span>
          </div>
        </div>
      </header>

      {/* 2. HERO CENTER STAGE: TOP (COMPACT SHOP + WIDE SHELF) & BOTTOM (UNIFIED COMMENT + INFO WINDOW) */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#2b1509] p-[3px] flex flex-col gap-[3px]">
        {/* 2A. UPPER ROW: Compact Framed Shop Scene (Left 36fr) + Expanded Wooden Display Shelf (Right 64fr) */}
        <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,36fr)_minmax(0,64fr)] gap-[4px]">
          {/* LEFT: Compact Framed Cozy Counter Scene */}
          <div
            className="relative h-full min-w-0 rounded-[6px] border-[3px] border-[#6b3b19] shadow-[0_0_0_1.5px_#220d03,inset_0_0_10px_rgba(0,0,0,0.55)] overflow-hidden bg-[#3a2012] cursor-pointer"
            data-testid="shop-counter-scene"
            title={state.isRunning ? 'タップで停止' : 'タップで進行'}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              onToggleProceed();
            }}
          >
            {/* Layer 0: Shop Background (Back shelves & walls) */}
            <img
              src={ASSET_PATHS.shopCounter}
              alt="むぎいろ堂の店内"
              referrerPolicy="no-referrer"
              className="pixel-art absolute inset-0 w-full h-full object-cover object-[18%_center] block select-none pointer-events-none transition-[filter] duration-1000 z-0"
              style={{ filter: atmosphere.bgFilter }}
              draggable={false}
            />

            {/* Layer 5: Ruveru & Tico standing BEHIND the counter & register */}
            <img
              key={catReaction?.speaker === 'ruveru' ? `ruveru-${catReaction.id}` : 'ruveru'}
              src={ASSET_PATHS.spriteRuveru}
              alt="ルヴェル"
              referrerPolicy="no-referrer"
              className={`pixel-art absolute left-[24%] bottom-[31%] w-[60px] h-auto object-contain select-none pointer-events-none transition-[filter] duration-1000 z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)] ${
                catReaction?.speaker === 'ruveru' ? 'animate-char-cat-react' : ''
              }`}
              style={{ filter: atmosphere.spriteFilter }}
              draggable={false}
            />
            <img
              key={catReaction?.speaker === 'tico' ? `tico-${catReaction.id}` : 'tico'}
              src={ASSET_PATHS.spriteMugi}
              alt="店主ティコ"
              referrerPolicy="no-referrer"
              className={`pixel-art absolute left-[45%] bottom-[31%] w-[86px] h-auto object-contain select-none pointer-events-none transition-[filter] duration-1000 z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)] ${
                visit?.phase === 'bought'
                  ? 'animate-mugi-happy'
                  : catReaction?.speaker === 'tico'
                    ? 'animate-char-cat-react'
                    : ''
              }`}
              style={{ filter: atmosphere.spriteFilter }}
              draggable={false}
            />

            {/* Layer 8: Counter & Cash Register Foreground Overlay (clips lower bodies naturally behind the counter!) */}
            <img
              src={ASSET_PATHS.shopCounterFg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pixel-art absolute inset-0 w-full h-full object-cover object-[18%_center] block select-none pointer-events-none transition-[filter] duration-1000 z-[8]"
              style={{ filter: atmosphere.bgFilter }}
              draggable={false}
            />

            {/* Layer 8.5: Window exterior sky tint overlay */}
            <div
              className="absolute left-0 top-[14%] w-[15%] h-[50%] pointer-events-none transition-all duration-1000 z-[9]"
              style={{
                background: atmosphere.windowTint,
                mixBlendMode: atmosphere.windowBlend,
                filter: 'blur(2px)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9: Slanted sunbeam / moonbeam through the left window */}
            <div
              className="absolute inset-0 pointer-events-none animate-window-beam transition-all duration-1000 z-[9]"
              style={{
                clipPath: atmosphere.beamClipPath,
                background: atmosphere.beamBackground,
                mixBlendMode: 'screen',
                filter: 'blur(3px)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9: Interior ambient color wash */}
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-1000 z-[9]"
              style={{ background: atmosphere.ambientWash }}
              aria-hidden="true"
            />

            {/* Layer 9: Two ceiling lanterns warm flickering glow */}
            <div
              className="absolute left-[45%] top-[17%] w-[125px] h-[125px] rounded-full pointer-events-none animate-lantern-flicker transition-opacity duration-1000 z-[9]"
              style={{
                opacity: atmosphere.lanternOpacity,
                mixBlendMode: 'screen',
                background:
                  'radial-gradient(circle, rgba(255, 224, 140, 0.85) 0%, rgba(255, 166, 62, 0.42) 38%, rgba(255, 120, 30, 0) 72%)',
              }}
              aria-hidden="true"
            />
            <div
              className="absolute left-[60%] top-[25%] w-[135px] h-[135px] rounded-full pointer-events-none animate-lantern-flicker transition-opacity duration-1000 z-[9]"
              style={{
                opacity: atmosphere.lanternOpacity,
                animationDelay: '1.4s',
                mixBlendMode: 'screen',
                background:
                  'radial-gradient(circle, rgba(255, 224, 140, 0.85) 0%, rgba(255, 166, 62, 0.42) 38%, rgba(255, 120, 30, 0) 72%)',
              }}
              aria-hidden="true"
            />

            {/* Layer 9.5: Time-of-day vignette */}
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-1000 z-[9]"
              style={{ background: atmosphere.vignette }}
              aria-hidden="true"
            />

            {/* Clickable hotspot over Ruveru sprite to open Special/Ruveru settings */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('special');
              }}
              title="ルヴェルの設定・自動仕入れ画面を開く"
              aria-label="ルヴェルの設定画面を開く"
              className="absolute left-[23%] bottom-[38%] w-[62px] h-[78px] z-20 cursor-pointer bg-transparent border-0 p-0 rounded-md hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            />

            {/* Clickable hotspot over Tico sprite to open Processing (Alchemy) screen */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('process');
              }}
              title="ティコの加工画面を開く"
              aria-label="ティコの加工画面を開く"
              className="absolute left-[44%] bottom-[38%] w-[82px] h-[82px] z-20 cursor-pointer bg-transparent border-0 p-0 rounded-md hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            />

            {/* Active Expedition Status Badges if explorers are out */}
            {activeStatusTags.length > 0 && (
              <div className="absolute top-1.5 left-1.5 z-20 flex flex-col gap-1 max-w-[92%]">
                {activeStatusTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded bg-[#241006]/85 border border-amber-300/60 text-amber-200 text-[11px] font-bold shadow truncate"
                  >
                    🧭 {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Clickable Goal Progress Badge (opens goal info view; meetings happen only at month-end) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenGoalInfo();
              }}
              title={
                goalEval.allCompleted
                  ? '全目標達成済み！タップで経営目標情報を確認'
                  : goalEval.isCleared
                    ? '目標達成済み！毎月末（30日終了時）の経営会議でまとめて発表・報酬受取！'
                    : `目標「${goalEval.currentGoal?.title}」の進捗を確認（月末会議で達成発表）`
              }
              className={`absolute bottom-1.5 left-1.5 z-20 px-2 py-0.5 rounded-full border text-[11px] font-extrabold shadow-md cursor-pointer flex items-center gap-1 transition-all hover:brightness-110 active:translate-y-[1px] max-w-[82%] ${
                goalEval.isCleared
                  ? 'bg-gradient-to-r from-[#fef08a] to-[#f59e0b] border-[#fffbeb] text-[#3b1c0a]'
                  : 'bg-[#241006]/88 border-[#d6a449]/75 text-[#fde68a]'
              }`}
            >
              <span className="truncate">
                {goalEval.allCompleted
                  ? '👑 全目標達成'
                  : goalEval.isCleared
                    ? '🎯 達成済(月末発表)'
                    : `🎯 目標${goalEval.stageNumber}: ${goalEval.overallPct}%`}
              </span>
            </button>

            {/* Animated Visiting Customer (in front of counter on sunlit wooden floor) */}
            <div
              className={`absolute right-[6%] bottom-[3%] w-[34%] max-w-[108px] transition-all duration-700 ease-out pointer-events-none z-10 ${customerPosClass}`}
            >
              <img
                src={ASSET_PATHS.spriteCustomer}
                alt={visit ? `${visit.customerType}のお客さん` : 'お客さん'}
                referrerPolicy="no-referrer"
                className={`pixel-art w-full h-auto object-contain select-none ${
                  visit && (visit.phase === 'entering' || visit.phase === 'leaving')
                    ? 'animate-customer-bob'
                    : ''
                }`}
                style={{ filter: visit?.tintFilter ?? 'none' }}
                draggable={false}
              />
            </div>

            {/* Layer 11: Autonomous Shop Cat (walks floor, climbs counter & register, reacts when petted!) */}
            <ShopCat
              spriteFilter={atmosphere.spriteFilter}
              customerPresent={Boolean(visit)}
              onCatEvent={handleCatEvent}
            />

            {/* Ambient RPG Speech Bubbles above Tico & Ruveru (hidden while a customer is visiting or negotiating) */}
            {!visit && !pendingOffer && (
              <div
                key={
                  catReaction
                    ? `cat-${catReaction.id}`
                    : `${ambientSpeaker}-${ambientSpeaker === 'tico' ? currentDialogue.tico.slice(0, 10) : currentDialogue.ruveru.slice(0, 10)}`
                }
                data-testid="mugi-comment"
                className={`animate-bubble-pop pointer-events-none absolute z-30 max-w-[88%] ${
                  activeStatusTags.length > 0 ? 'top-[22%]' : 'top-[7%]'
                } ${(catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'right-[3%]' : 'left-[3%]'}`}
              >
                <div
                  className={`relative px-2 py-1.5 rounded-[10px] border-2 shadow-lg flex items-start gap-1.5 leading-snug ${
                    (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                      ? 'bg-[#fcf5ff]/95 border-[#6e3a7c] text-[#3a1647]'
                      : 'bg-[#f2f7ff]/95 border-[#1e4b85] text-[#142742]'
                  }`}
                >
                  <img
                    src={
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? ASSET_PATHS.ticoExpressions[catReaction?.ticoMood ?? currentDialogue.ticoMood]
                        : ASSET_PATHS.ruveruExpressions[catReaction?.ruveruMood ?? currentDialogue.ruveruMood]
                    }
                    alt={(catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'ティコ' : 'ルヴェル'}
                    className={`pixel-art w-7 h-7 rounded-[4px] border object-contain shrink-0 bg-white/80 ${
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? 'border-[#6e3a7c]/60'
                        : 'border-[#1e4b85]/60'
                    }`}
                    draggable={false}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-[10px] font-black leading-none mb-0.5 ${
                        (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                          ? 'text-[#6a2182]'
                          : 'text-[#1e4b85]'
                      }`}
                    >
                      {(catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'ティコ' : 'ルヴェル'}
                    </div>
                    <p className="m-0 text-[12px] font-bold leading-snug">
                      {catReaction
                        ? catReaction.text
                        : ambientSpeaker === 'tico'
                          ? currentDialogue.tico
                          : currentDialogue.ruveru}
                    </p>
                  </div>
                  {/* Speech bubble pointer triangle */}
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-[7px] w-3 h-3 rotate-45 border-r-2 border-b-2 ${
                      (catReaction?.speaker ?? ambientSpeaker) === 'tico'
                        ? 'right-[28%] bg-[#fcf5ff] border-[#6e3a7c]'
                        : 'left-[28%] bg-[#f2f7ff] border-[#1e4b85]'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Mugi Dynamic Dialogue Bubble */}
            {visit?.mugiLine && (
              <div
                className="parchment-box absolute top-[12%] left-[4%] z-30 max-w-[86%] px-2.5 py-1 rounded-[9px] text-[13.5px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                {visit.mugiLine}
              </div>
            )}

            {/* Customer Dynamic Dialogue Bubble */}
            {visit?.customerLine && (
              <div
                className="parchment-box absolute top-[28%] right-[4%] z-30 max-w-[86%] px-2.5 py-1 rounded-[9px] text-[13.5px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                <span className="text-[11px] text-[#7c3d0c] mr-1">
                  {visit.isWealthy ? `富裕${visit.customerType}` : visit.customerType}
                </span>
                {visit.customerLine}
              </div>
            )}

            {/* Brief Visiting Customer Reaction to the Shop Cat */}
            {visit && customerCatNote && !visit.customerLine && (
              <div
                key={customerCatNote.id}
                className="animate-bubble-pop parchment-box pointer-events-none absolute right-[4%] bottom-[32%] z-30 max-w-[74%] px-2 py-1 rounded-[8px] text-[11px] font-bold text-[#2c1509] leading-tight shadow-md"
                role="status"
              >
                {customerCatNote.text}
              </div>
            )}

            {/* Floating +Gold Popup on Sale */}
            {visit?.phase === 'bought' && visit.earnedGold && (
              <div
                key={visit.id}
                className="animate-gold-float absolute left-[30%] top-[18%] z-30 px-2.5 py-0.5 rounded-full bg-amber-300/95 border-2 border-[#4a2410] text-[17px] font-extrabold text-[#2c1509] tabular-nums shadow-md pointer-events-none"
              >
                +{visit.earnedGold.toLocaleString()} G
              </div>
            )}

            {/* Manual Price Negotiation Overlay */}
            {pendingOffer && (
              <div className="parchment-box absolute inset-x-1.5 bottom-1.5 z-30 p-2 rounded-[8px] flex flex-col gap-1.5 shadow-xl">
                <div className="flex items-center justify-between gap-1 text-[13px] font-bold text-[#2c1509]">
                  <span className="truncate">
                    {pendingOffer.cart.length === 1
                      ? `${pendingOffer.cart[0].itemName}×${pendingOffer.cart[0].qty}`
                      : `${pendingOffer.cart[0].itemName}ほか計${pendingOffer.cart.length}品(${pendingOffer.totalQty}個)`}
                  </span>
                  <span className="text-[#8c1d18] tabular-nums shrink-0">
                    提示 {pendingOffer.offerTotal.toLocaleString()}G ({pendingOffer.stage}/4)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={onAcceptOffer}
                    className="parchment-pill-btn is-active py-1 px-1 text-[13px] font-bold cursor-pointer"
                  >
                    売る
                  </button>
                  <button
                    type="button"
                    disabled={pendingOffer.stage >= 4}
                    onClick={onNegotiateOffer}
                    className="parchment-pill-btn py-1 px-1 text-[11.5px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    交渉(HP-{getNegotiationHpCost(pendingOffer.totalQty, pendingOffer.offerTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={onDeclineOffer}
                    className="parchment-pill-btn py-1 px-1 text-[13px] font-bold text-[#8c1d18] cursor-pointer"
                  >
                    断る
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Expanded Pixel-Art Wooden Display Shelf (64% width) */}
          <div className="wood-shelf-cabinet h-full min-w-0 min-h-0 flex flex-col">
            <div className="wood-shelf-body flex-1 min-h-0">
              <div
                className="grid grid-cols-2 grid-rows-5 grid-flow-col h-full p-[2px] gap-x-[8px] gap-y-[2px]"
                role="listbox"
                aria-label="商品棚"
              >
                {state.shelfSlots.map((itemId, slotIdx) => {
                  const isUnlocked = slotIdx < state.shelfCount;
                  const isSelected = slotIdx === state.selectedShelfIndex;

                  if (!isUnlocked) {
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => onOpenPanel('outing')}
                        className="wood-shelf-slot is-locked w-full h-full px-2 flex items-center justify-center text-[14.5px] font-bold text-amber-100/85 cursor-pointer hover:brightness-110"
                      >
                        <span className="px-2.5 py-0.5 rounded bg-[#231005]/75 border border-[#754723]/60 truncate">
                          🔒 棚{slotIdx + 1}（大工）
                        </span>
                      </button>
                    );
                  }

                  if (itemId === null || !SPEC_ITEM_MAP[itemId]) {
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          if (state.selectedShelfIndex === slotIdx) {
                            onOpenWarehouseForSlot(slotIdx);
                          } else {
                            onSelectShelf(slotIdx);
                          }
                        }}
                        className={`wood-shelf-slot is-empty w-full h-full px-2 flex items-center justify-center text-[13.5px] font-bold text-amber-100 cursor-pointer ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        <span className="px-2.5 py-0.5 rounded bg-[#2a1306]/72 border border-amber-200/40">
                          ＋ 棚{slotIdx + 1}に並べる
                        </span>
                      </button>
                    );
                  }

                  const def = getEffectiveItemDef(state, itemId) ?? SPEC_ITEM_MAP[itemId];
                  const stock = state.inventory[itemId] ?? 0;
                  const sold = state.soldCounts[itemId] ?? 0;
                  const isOutOfStock = stock === 0;
                  const saleEffect = shelfSales.find((s) => s.itemId === itemId) ?? null;
                  const shelfDaysLeft = !isOutOfStock
                    ? getShortestDaysLeft(state.inventoryBatches, itemId, stock)
                    : null;
                  const shelfExp = !isOutOfStock ? formatExpiryStatus(itemId, shelfDaysLeft) : null;
                  const shelfLots = !isOutOfStock
                    ? getLotBreakdown(state.inventoryBatches, itemId, stock)
                    : null;
                  const isShelfDiscounted =
                    !isOutOfStock && isItemDiscountedExpiring(state.inventoryBatches, itemId, stock);
                  const showExpiryBadge = shelfExp !== null && shelfExp.tone !== 'none';
                  const displayPrice = isShelfDiscounted
                    ? Math.max(1, Math.round(def.price * 0.85))
                    : def.price;
                  const shelfBadgeText =
                    shelfExp && shelfLots
                      ? shelfExp.tone === 'today'
                        ? `当日`
                        : isShelfDiscounted
                          ? shelfLots.hasMultipleLots
                            ? `見切${shelfLots.urgentQty}`
                            : '見切'
                          : shelfLots.hasMultipleLots && shelfLots.soonQty > 0
                            ? `残2×${shelfLots.soonQty}`
                            : shelfExp.shortText
                      : '';

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        if (state.selectedShelfIndex === slotIdx) {
                          onOpenWarehouseForSlot(slotIdx);
                        } else {
                          onSelectShelf(slotIdx);
                        }
                      }}
                      className={`wood-shelf-slot w-full h-full px-1.5 pt-0 pb-[3px] flex items-end justify-center gap-1.5 text-left cursor-pointer min-w-0 overflow-visible focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isSelected ? 'is-selected' : ''
                      } ${saleEffect ? 'animate-shelf-sold-flash z-20' : ''}`}
                    >
                      {/* Floating -N個 +XXG badge when this shelf sells */}
                      {saleEffect && (
                        <span
                          key={saleEffect.effectId}
                          className="animate-shelf-badge-float pointer-events-none absolute -top-2.5 right-1 z-30 px-1.5 py-0.5 rounded-full bg-amber-300 border border-[#3d1c0b] text-[#2c1509] text-[11px] font-extrabold tabular-nums leading-none shadow-md whitespace-nowrap"
                          aria-hidden="true"
                        >
                          -{saleEffect.qty}個 +{saleEffect.subtotal.toLocaleString()}G
                        </span>
                      )}

                      {/* Item Sprite seated on the 3D wooden shelf deck */}
                      <div className="relative w-[52px] h-[52px] flex items-center justify-center shrink-0">
                        <span
                          className="absolute bottom-[1px] w-10 h-[5px] rounded-full bg-black/65 blur-[1px]"
                          aria-hidden="true"
                        />
                        <img
                          src={def.icon}
                          alt=""
                          referrerPolicy="no-referrer"
                          className={`item-pixel w-[48px] h-[48px] object-contain select-none shelf-item-shadow relative z-10 ${
                            isOutOfStock ? 'opacity-35 grayscale-[60%]' : 'opacity-100'
                          }`}
                          draggable={false}
                        />
                        {/* Ghost copy gently lifting & fading off the shelf on sale */}
                        {saleEffect && (
                          <img
                            key={`ghost-${saleEffect.effectId}`}
                            src={def.icon}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="item-pixel animate-shelf-item-lift pointer-events-none w-[48px] h-[48px] object-contain select-none absolute inset-0 m-auto z-30"
                            aria-hidden="true"
                            draggable={false}
                          />
                        )}
                        {isSelected && (
                          <span
                            className="absolute -top-0.5 -left-1 text-[13px] leading-none text-amber-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] z-20"
                            aria-hidden="true"
                          >
                            ▶
                          </span>
                        )}
                        {showExpiryBadge && shelfExp && (
                          <span
                            className={`absolute -top-1 -right-1.5 px-1 py-[1px] rounded-[3px] text-[9.5px] font-black leading-none text-white shadow-sm border border-white/60 z-20 whitespace-nowrap ${
                              shelfExp.tone === 'today' || shelfExp.tone === 'urgent'
                                ? 'bg-[#dc2626]'
                                : shelfExp.tone === 'soon'
                                  ? 'bg-[#ea580c]'
                                  : 'bg-[#2563eb]'
                            }`}
                            title={getBatchBreakdownText(state.inventoryBatches, itemId, stock) || shelfExp.text}
                          >
                            {shelfBadgeText}
                          </span>
                        )}
                      </div>

                      {/* Spacious Readable Price Plaque */}
                      <div className="wood-price-tag flex-1 min-w-0 h-[92%] px-2 py-[2px] flex flex-col justify-center gap-[2px] overflow-hidden self-center">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <span className="text-[17px] font-black tracking-tight leading-none truncate text-[#241005]">
                            {def.name}
                          </span>
                          <span className={`text-[16.5px] font-black tabular-nums leading-none shrink-0 ${isShelfDiscounted ? 'text-[#b91c1c]' : 'text-[#8f3f06]'}`}>
                            {displayPrice}G
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[13px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
                          {isOutOfStock ? (
                            <span className="bg-[#a8241c] text-white px-1.5 py-[1px] rounded-[3px] text-[12px] font-extrabold leading-none">
                              売切
                            </span>
                          ) : (
                            <span>在庫{stock}</span>
                          )}
                          <span>販売{sold}</span>
                          <span className="text-[#8a4510]">需要{def.demand}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 2B. UNIFIED FULL-WIDTH BOTTOM WINDOW: Ornate Item Inspector (63%) + Live Shop Log (37%) */}
        <div
          className="rpg-info-window relative z-20 px-3.5 py-2 h-[222px] shrink-0 grid grid-cols-[minmax(0,63fr)_minmax(0,37fr)] gap-3 text-left overflow-hidden"
          aria-label="商品情報とログウィンドウ"
        >
          {/* Decorative Brass Corner Ornaments */}
          <span className="rpg-info-corner top-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner top-[5px] right-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] right-[5px]" aria-hidden="true" />

          {/* Left Side (63%): Always-visible Selected Shelf Item Detail Panel (Sample C: Encyclopedia Card) */}
          <div
            className="min-w-0 h-full flex flex-col justify-between overflow-hidden"
            data-testid="item-description"
          >
            {selectedDef ? (
              <div className="h-full flex flex-col justify-between gap-1.5 min-w-0 overflow-hidden">
                {/* Clickable Upper Info Area toggles 1/2 ⇄ 2/2 */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={toggleInspectorPage}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleInspectorPage();
                    }
                  }}
                  title="タップで 1/2・2/2 ページ切替"
                  className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 rounded-[7px] hover:bg-[#f6e8cc]/35 transition-colors cursor-pointer overflow-hidden text-[#2c1509]"
                >
                  {/* Header: 46px Icon Pedestal + Title/Price & Category/Expiry/Processable Row + Page Toggle Pill */}
                  <div className="flex items-center gap-2.5 shrink-0 min-w-0">
                    <div className="rpg-item-pedestal relative w-[46px] h-[46px] shrink-0 flex items-center justify-center p-0.5">
                      <img
                        src={selectedDef.icon}
                        alt={selectedDef.name}
                        className={`item-pixel w-[36px] h-[36px] object-contain select-none shelf-item-shadow ${
                          selectedStock === 0 ? 'opacity-40 grayscale-[55%]' : ''
                        }`}
                        draggable={false}
                      />
                      <span className="absolute -top-1 -left-1 px-1 py-[1px] rounded bg-[#4a2410] border border-[#e2aa3b] text-[#fde68a] text-[9.5px] font-black leading-none shadow">
                        R{selectedRank}
                      </span>
                      {selectedStock === 0 && (
                        <span className="absolute -bottom-1 px-1 py-[1px] rounded bg-[#a8241c] text-white text-[8.5px] font-black leading-none shadow">
                          売切
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
                      <div className="flex items-baseline justify-between gap-2 min-w-0">
                        <span className="text-[21px] font-black leading-none truncate text-[#241005]">
                          {selectedDef.name}
                        </span>
                        <span className="flex items-baseline gap-0.5 shrink-0 tabular-nums">
                          <span className="text-[22px] font-black leading-none text-[#8f3f06]">
                            {selectedDef.price.toLocaleString()}
                          </span>
                          <span className="text-[13px] font-extrabold text-[#7c3d0c]">G</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0 flex-nowrap overflow-hidden">
                        <span className="px-2 py-[2.5px] rounded-[5px] bg-[#efe0c1] border-[1.5px] border-[#9d7138] text-[#4a2410] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0">
                          {selectedDef.category} / {selectedDef.tier}
                        </span>

                        {inspectorPage === 1 ? (
                          <span
                            className={`px-2 py-[2.5px] rounded-[5px] border-[1.5px] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 ${
                              selectedExpiryInfo?.kind === 'none'
                                ? 'bg-[#ece7dc] border-[#a89a84] text-[#5c4f3d]'
                                : selectedExpiryInfo?.maxDays === 1
                                  ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                                  : selectedExpiryInfo?.kind === 'use_by'
                                    ? 'bg-[#dbeafe] border-[#2563eb] text-[#1e3a8a]'
                                    : 'bg-[#e0f2fe] border-[#0284c7] text-[#075985]'
                            }`}
                          >
                            {selectedExpiryInfo?.kind === 'none'
                              ? '⏳ 期限なし'
                              : selectedExpiryInfo?.maxDays === 1
                                ? '⏳ 当日限り'
                                : selectedExpiryInfo?.kind === 'use_by'
                                  ? `⏳ 消費期限 ${selectedExpiryInfo.maxDays}日`
                                  : `⏳ 賞味期限 ${selectedExpiryInfo?.maxDays}日`}
                          </span>
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#fef3c7] border-[1.5px] border-[#d97706] text-[#78350f] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 tabular-nums">
                            在庫額 {(selectedStock * selectedDef.price).toLocaleString()}G
                          </span>
                        )}

                        {selectedDef.processingOutputId !== null ? (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#eef2ff] border-[1.5px] border-[#4f46e5] text-[#312e81] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0">
                            ⚗ 加工可
                          </span>
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#f1f5f9] border-[1.5px] border-[#94a3b8] text-[#64748b] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0">
                            ✕ 加工不可
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-black leading-none whitespace-nowrap border-[1.5px] shadow-sm shrink-0 ${
                        inspectorPage === 2
                          ? 'bg-gradient-to-b from-[#274a78] to-[#173052] border-[#d8a952] text-[#fef08a]'
                          : 'bg-gradient-to-b from-[#fff9e8] to-[#edd29b] border-[#9c6a27] text-[#3f1d09]'
                      }`}
                    >
                      {inspectorPage === 1 ? '📖 1/2 ステータス ▶' : '◀ 2/2 説明'}
                    </span>
                  </div>

                  {inspectorPage === 1 ? (
                    /* Page 1: Item description + world trivia (no hints, no icon) at large 18.5px up to 3 lines */
                    <div className="rpg-lore-card flex-1 min-h-0 px-3 py-1.5 flex items-center overflow-hidden">
                      <p className="m-0 text-[18.5px] font-bold leading-[1.36] text-[#241005] line-clamp-3">
                        {formatItemDescription(selectedDef.description)}
                        <span className="text-[#5c3314]">{selectedWorldTrivia}</span>
                      </p>
                    </div>
                  ) : (
                    /* Page 2: 4 Big KPI Tiles (basic expiration only, no today's sales) + 4 Equal Attribute Pills */
                    <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
                      <div className="flex-1 min-h-0 grid grid-cols-[0.85fr_1fr_1fr_1.35fr] gap-1.5 tabular-nums">
                        <div className="rounded-[7px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-0">
                          <span className="text-[11px] font-black text-[#6e4526] leading-none">需要</span>
                          <span className="text-[19px] font-black text-[#9a3412] leading-tight">
                            {selectedDef.demand}
                          </span>
                        </div>

                        <div className="rounded-[7px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-0">
                          <span className="text-[11px] font-black text-[#6e4526] leading-none">累計販売</span>
                          <span className="text-[19px] font-black text-[#241005] leading-tight">
                            {selectedSold}
                            <span className="text-[12.5px] font-black ml-[1px]">個</span>
                          </span>
                        </div>

                        <div
                          className={`rounded-[7px] border-[1.5px] px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-0 ${
                            selectedExpiryInfo?.kind === 'none'
                              ? 'bg-[#f5f2eb] border-[#a89a84]'
                              : selectedExpiryInfo?.maxDays === 1
                                ? 'bg-[#fef2f2] border-[#dc2626]'
                                : selectedExpiryInfo?.kind === 'use_by'
                                  ? 'bg-[#eff6ff] border-[#3b82f6]'
                                  : 'bg-[#f0f9ff] border-[#0284c7]'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-black leading-none ${
                              selectedExpiryInfo?.kind === 'none'
                                ? 'text-[#5c4f3d]'
                                : selectedExpiryInfo?.maxDays === 1
                                  ? 'text-[#991b1b]'
                                  : selectedExpiryInfo?.kind === 'use_by'
                                    ? 'text-[#1e40af]'
                                    : 'text-[#075985]'
                            }`}
                          >
                            {selectedExpiryInfo?.kind === 'best_before' ? '賞味期限' : '消費期限'}
                          </span>
                          {selectedExpiryInfo?.kind === 'none' ? (
                            <span className="text-[16px] font-black text-[#5c4f3d] leading-tight whitespace-nowrap">
                              期限なし
                            </span>
                          ) : selectedExpiryInfo?.maxDays === 1 ? (
                            <span className="text-[16.5px] font-black text-[#b91c1c] leading-tight whitespace-nowrap">
                              当日限り
                            </span>
                          ) : (
                            <span
                              className={`text-[19px] font-black leading-tight whitespace-nowrap ${
                                selectedExpiryInfo?.kind === 'use_by' ? 'text-[#1d4ed8]' : 'text-[#0369a1]'
                              }`}
                            >
                              {selectedExpiryInfo?.maxDays}
                              <span className="text-[12.5px] font-black ml-[1px]">日</span>
                            </span>
                          )}
                        </div>

                        <div
                          className={`rounded-[7px] border-[1.5px] px-2 py-1 flex flex-col items-center justify-center gap-0.5 min-w-0 ${
                            selectedWeapon
                              ? 'bg-[#fff1f2] border-[#e11d48]'
                              : selectedExpItem
                                ? 'bg-[#eef2ff] border-[#4f46e5]'
                                : selectedUseEffect
                                  ? 'bg-[#ecfdf5] border-[#10b981]'
                                  : 'bg-[#f8efe0] border-[#c69a58]'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-black leading-none ${
                              selectedWeapon
                                ? 'text-[#9f1239]'
                                : selectedExpItem
                                  ? 'text-[#3730a3]'
                                  : selectedUseEffect
                                    ? 'text-[#065f46]'
                                    : 'text-[#6e4526]'
                            }`}
                          >
                            {selectedWeapon ? '武器効果' : selectedExpItem ? '訓練効果' : '使用効果'}
                          </span>
                          {selectedWeapon ? (
                            <span className="text-[13.5px] font-black text-[#881337] leading-tight truncate max-w-full">
                              ⚔ ATK+{selectedWeapon.atk} 勝+{selectedWeapon.winBonus}%
                            </span>
                          ) : selectedExpItem ? (
                            <span className="text-[13.5px] font-black text-[#312e81] leading-tight truncate max-w-full">
                              📘 EXP+{selectedExpItem.advExpGain} ATK+{selectedExpItem.advAtkGain}
                            </span>
                          ) : selectedUseEffect ? (
                            <span className="text-[13.5px] font-black text-[#065f46] leading-tight truncate max-w-full">
                              ✨ {selectedUseEffect.description}
                            </span>
                          ) : (
                            <span className="text-[14.5px] font-black text-[#7c5333] leading-tight">
                              なし
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 shrink-0 tabular-nums">
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fef2f2] border-[1.5px] border-[#ef4444] text-[#991b1b] text-[13.5px] font-black leading-none">
                          <span>💊</span>
                          <span>薬</span>
                          <span className="text-[15px]">{selectedDef.attrs.medicine}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fff7ed] border-[1.5px] border-[#ea580c] text-[#9a3412] text-[13.5px] font-black leading-none">
                          <span>🍎</span>
                          <span>食</span>
                          <span className="text-[15px]">{selectedDef.attrs.food}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#eff6ff] border-[1.5px] border-[#3b82f6] text-[#1e40af] text-[13.5px] font-black leading-none">
                          <span>🏠</span>
                          <span>生</span>
                          <span className="text-[15px]">{selectedDef.attrs.life}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#f5f3ff] border-[1.5px] border-[#8b5cf6] text-[#5b21b6] text-[13.5px] font-black leading-none">
                          <span>💎</span>
                          <span>名</span>
                          <span className="text-[15px]">{selectedDef.attrs.specialty}</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons + Per-Item Auto-Restock */}
                <div
                  className="flex items-center justify-between gap-1.5 shrink-0 min-w-0 flex-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                    {selectedUseEffect && selectedStock > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseItem(selectedDef.id)}
                        title={selectedUseEffect.description}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none text-[#14532d] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        ✨ 使う
                      </button>
                    )}
                    {selectedDef.processingOutputId !== null && (
                      <button
                        type="button"
                        onClick={() => onOpenProcessForItem(selectedDef.id)}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0"
                      >
                        ⚗ 加工
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenWarehouseForSlot(state.selectedShelfIndex)}
                      className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0"
                    >
                      📦 入替
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFromShelf(state.selectedShelfIndex)}
                      className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      外す
                    </button>
                    {selectedStock > 0 && !confirmDiscardShelf && (
                      <button
                        type="button"
                        onClick={() => setConfirmDiscardShelf(true)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0"
                        title="在庫を捨てる"
                      >
                        🗑 捨てる
                      </button>
                    )}
                    {confirmDiscardShelf && selectedStock > 0 && (
                      <div className="flex items-center gap-1 bg-[#fff1f0] border border-[#c2410c] rounded px-1.5 py-0.5 shrink-0">
                        <span className="text-[10.5px] font-bold text-[#7f1d1d] whitespace-nowrap">捨てる:</span>
                        <button
                          type="button"
                          onClick={() => {
                            onDiscardItem(selectedDef.id, 1);
                            if (selectedStock <= 1) setConfirmDiscardShelf(false);
                          }}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                        >
                          1個
                        </button>
                        {selectedStock >= 10 && (
                          <button
                            type="button"
                            onClick={() => {
                              onDiscardItem(selectedDef.id, 10);
                              if (selectedStock <= 10) setConfirmDiscardShelf(false);
                            }}
                            className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                          >
                            10個
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onDiscardItem(selectedDef.id, 'all');
                            setConfirmDiscardShelf(false);
                          }}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#8c1d18] cursor-pointer leading-none whitespace-nowrap"
                        >
                          全部
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDiscardShelf(false)}
                          className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-bold cursor-pointer leading-none whitespace-nowrap"
                        >
                          戻
                        </button>
                      </div>
                    )}
                  </div>
                  {(SPEC_MARKET_ITEMS.some((m) => m.itemId === selectedDef.id) ||
                    getGoalMarketItems(state.goalStage ?? 0).some((m) => m.itemId === selectedDef.id) ||
                    getBossUnlockedMarketItems(state.defeatedBossAreaIds ?? []).some((m) => m.itemId === selectedDef.id) ||
                    (state.newspaperSubscribed && selectedDef.id === NEWSPAPER_ITEM_ID)) &&
                    (() => {
                      const itemLimit =
                        (state.autoRestockItems?.[selectedDef.id] ?? true) === false
                          ? 0
                          : (state.autoRestockItemLimits?.[selectedDef.id] ?? state.autoRestockLimit);
                      return (
                        <button
                          type="button"
                          onClick={() => onToggleItemAutoRestock(selectedDef.id)}
                          title="毎朝の自動仕入れ上限数 (タップで OFF / 20 / 50 / 100 / 200 を切替)"
                          className={`parchment-pill-btn px-2.5 py-1 text-[12px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                            itemLimit > 0 ? 'is-active' : 'opacity-75'
                          }`}
                        >
                          自動:{itemLimit > 0 ? `${itemLimit}個` : 'OFF'}
                        </button>
                      );
                    })()}
                </div>
              </div>
            ) : (
              <div className="h-full rounded-[7px] bg-[#f5e5c6]/70 border-2 border-dashed border-[#b8925c] px-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="text-[16.5px] font-black text-[#3b1c0a]">
                    棚{state.selectedShelfIndex + 1} は空いています
                  </div>
                  <div className="text-[13px] font-bold text-[#6e4526]">
                    倉庫から商品を並べて、たくさんのお客さんに販売しましょう！
                  </div>
                </div>
                {state.selectedShelfIndex < state.shelfCount && (
                  <button
                    type="button"
                    onClick={() => onOpenWarehouseForSlot(state.selectedShelfIndex)}
                    className="parchment-pill-btn is-active px-4 py-2 text-[14px] font-black cursor-pointer shrink-0"
                  >
                    📦 倉庫から商品を並べる
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Side (37%): Always-visible Live Shop Log */}
          <div
            className="rpg-info-divider min-w-0 h-full pl-3 flex flex-col gap-1 overflow-hidden"
            data-testid="town-message"
          >
            <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
              <span className="text-[12px] font-black text-[#5c3018] whitespace-nowrap">
                📋 お店の記録
              </span>
              <span className="px-2 py-[2px] rounded-full bg-[#3b1c0a]/90 border border-[#d8a952]/70 text-[#fde68a] text-[10.5px] font-extrabold tabular-nums whitespace-nowrap">
                本日 来店 {state.todayVisitors}人 / 購入 {state.todayBuyers}人
              </span>
            </div>
            <div className="rpg-lore-card flex-1 min-h-0 px-2 py-1 text-[#2c1509] overflow-y-auto">
              <div className="flex flex-col gap-1">
                {activityLog.slice(0, 10).map((entry, idx) => (
                  <div
                    key={`${idx}-${entry.slice(0, 12)}`}
                    className={`text-[12.5px] leading-snug ${
                      idx === 0
                        ? 'font-extrabold text-[#241005] bg-[#ffeab3]/65 rounded px-1.5 py-0.5 border border-[#d6a449]/60'
                        : 'font-bold text-[#6e4526]/90 px-1'
                    }`}
                  >
                    {idx === 0 ? '▶ ' : '・ '}
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. CONSOLIDATED 7-BUTTON LARGE RPG COMMAND DOCK */}
      <nav
        aria-label="メインコマンド"
        className="h-[56px] shrink-0 px-2.5 bg-gradient-to-b from-[#4a2511] to-[#2e1508] border-t-[2.5px] border-[#6e3e1c] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={onToggleProceed}
          aria-pressed={state.isRunning}
          className={`h-[42px] px-5 rounded-[8px] border-2 font-extrabold text-[16.5px] whitespace-nowrap cursor-pointer transition-all shadow-md shrink-0 ${
            state.isRunning
              ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-[#3d1c0a] text-[#2c1509]'
              : 'bg-gradient-to-b from-emerald-500 to-emerald-700 border-[#133b22] text-white hover:brightness-110'
          }`}
        >
          {state.isRunning ? '⏸ 停止' : '▶ 進行'}
        </button>

        <div className="flex-1 grid grid-cols-6 gap-1.5 h-[42px]">
          {DOCK_COMMANDS.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              onClick={() => onOpenPanel(cmd.id)}
              className={`parchment-pill-btn h-full px-2 flex items-center justify-center gap-1.5 text-[15.5px] font-bold leading-none whitespace-nowrap cursor-pointer ${
                activePanel === cmd.id ? 'is-active' : ''
              }`}
            >
              <span className="text-[16px]" aria-hidden="true">{cmd.icon}</span>
              <span className="truncate">{cmd.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </section>
  );
};
