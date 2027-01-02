import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_PATHS, formatCompactCount, GameState } from '../game/gameData';
import { CatEventType, CatSpotId, ShopCat } from './ShopCat';
import { RpgIcon, RpgIconName } from './RpgIcon';
import {
  AUTO_RESTOCK_LIMIT_STEPS,
  AUTO_RESTOCK_UNLOCK_SOLD,
  INSTANT_RESTOCK_UNLOCK_SOLD,
  canItemAutoRestock,
  formatDateJa,
  formatDailyAvgSales,
  formatTimeJa,
  getDirectWholesaleUnitPrice,
  getEffectiveItemAutoRestockLimit,
  getEffectiveItemDef,
  getItemDailyAverageSales,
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
  onSwapShelfSlots: (fromIndex: number, toIndex: number) => void;
  onOpenWarehouseForSlot: (slotIndex: number) => void;
  onPlaceOnShelf: (slotIndex: number, itemId: number) => void;
  onRemoveFromShelf: (slotIndex: number) => void;
  onRemoveEmptyInventorySlot?: (itemId: number) => void;
  onOpenProcessForItem: (itemId: number) => void;
  onUseItem: (itemId: number) => void;
  onDiscardItem: (itemId: number, qty: number | 'all') => void;
  onAutoReplaceSoldOut: (mode: ShelfArrangeMode) => void;
  onClearAllShelves: () => void;
  onTidyShelves: () => void;
  onToggleItemAutoRestock: (itemId: number, mode?: 'cycle' | 'inc' | 'dec') => void;
  onCleanDirt: () => void;
  onOpenGoalInfo: () => void;
}

const DOCK_COMMANDS: Array<{ id: PanelModalId; iconName: RpgIconName; label: string }> = [
  { id: 'market', iconName: 'market', label: '市場' },
  { id: 'outing', iconName: 'door', label: '外出' },
  { id: 'explore', iconName: 'compass', label: '探索' },
  { id: 'process', iconName: 'alchemy', label: '加工' },
  { id: 'special', iconName: 'paw', label: '特殊' },
  { id: 'settings', iconName: 'gear', label: '設定・情報' },
];

type TicoMood = keyof typeof ASSET_PATHS.ticoExpressions;
type RuveruMood = keyof typeof ASSET_PATHS.ruveruExpressions;

interface ShopAtmosphere {
  key: 'morning' | 'day' | 'evening' | 'night' | 'late_night';
  iconName: RpgIconName;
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
      iconName: 'dawn',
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
      iconName: 'sun',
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
      iconName: 'sunset',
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
      iconName: 'moon',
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
    iconName: 'night_star',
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

  // 1. Out-of-stock / low-stock / expiring-soon / processing hints
  const soldOutNames: string[] = [];
  const lowStockNames: string[] = [];
  const expiringSoonNames: string[] = [];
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
    } else {
      if (stock <= 3) {
        lowStockNames.push(def.name);
      }
      const daysLeft = getShortestDaysLeft(state.inventoryBatches, id, stock);
      if (daysLeft !== null && daysLeft <= 2) {
        expiringSoonNames.push(def.name);
      }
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
      tico: `あっ、「${soldOutNames[0]}」すっからかんだ！看板に「売り切れ御免」って書こうかな`,
      ticoMood: 'surprised',
      ruveru: '書く前に仕入れますよ！上の「入替」ボタンで控えの商品へ差し替えてもOKです。',
      ruveruMood: 'sigh',
    });
  } else if (soldOutNames.length > 1) {
    lines.push({
      tico: `うわぁ、「${soldOutNames[0]}」たち${soldOutNames.length}品も空っぽ！ミニチュア飾ろうかな`,
      ticoMood: 'blush',
      ruveru: '棚の空きは売上ダウンです！上の「入替」を売切モードにして一気に補充しましょう。',
      ruveruMood: 'angry',
    });
  }
  if (lowStockNames.length > 0) {
    lines.push({
      tico: `「${lowStockNames[0]}」もうちょっとでなくなるね。記念に最後の1個とっておく？`,
      ticoMood: 'normal',
      ruveru: '売り切りましょう！下の「自動」上限を調整するか、今のうちに市場で補充を。',
      ruveruMood: 'sweat',
    });
  }
  if (expiringSoonNames.length > 0) {
    lines.push({
      tico: `「${expiringSoonNames[0]}」の期限、そろそろ近いみたい！おやつにしちゃおっか？`,
      ticoMood: 'happy',
      ruveru: '残1日なら見切り品15% OFFで早く売れます。傷む前に「加工」で作り変える手も！',
      ruveruMood: 'normal',
    });
  }
  if (processReadyItems.length > 0) {
    const p = processReadyItems[0];
    lines.push({
      tico: `「${p.name}」の調合が解禁されてるよ！キラキラの「${p.outName}」作ってみない？`,
      ticoMood: 'happy',
      ruveru: 'ぜひ！「加工」で作れば単価も跳ね上がりますし、自動加工にも向きます。',
      ruveruMood: 'happy',
    });
    if ((state.autoProcessItemIds?.length ?? 0) === 0) {
      lines.push({
        tico: '夜って眠くて鍋の前でコックリしちゃうんだよね〜、自動で動かないかな',
        ticoMood: 'sad',
        ruveru: '「加工」に自動加工枠がありますよ！解禁品を登録すれば自動で仕上がります。',
        ruveruMood: 'happy',
      });
    }
  }
  if (processProgressItems.length > 0) {
    processProgressItems.sort((a, b) => a.remain - b.remain);
    const p = processProgressItems[0];
    lines.push({
      tico: `ねぇルヴェル、「${p.name}」をたくさん売るといいことあるんだっけ？`,
      ticoMood: 'normal',
      ruveru: `あと${p.remain}個売れば合計200個達成で、「${p.outName}」の加工レシピが開きますよ！`,
      ruveruMood: 'happy',
    });
  }

  // 2. Empty unlocked shelves & shelf expansion
  if (emptyShelfCount > 0) {
    lines.push({
      tico: `あいた棚が${emptyShelfCount}つあるから、季節の置物コーナーにしよっかな〜`,
      ticoMood: 'happy',
      ruveru: 'まずは商品です！棚をタップすれば倉庫からすぐ並べられますよ。',
      ruveruMood: 'sigh',
    });
  }
  if (state.shelfCount < 10 && state.gold >= 1000) {
    lines.push({
      tico: 'お財布がちょっと重たくなってきた！今夜はピザパーティー決定かな？',
      ticoMood: 'happy',
      ruveru: '「外出」から大工さんにお願いして、売り棚を広げるのが先ですよ！',
      ruveruMood: 'sigh',
    });
  }

  // 3. Debt repayment & bank / investment hints
  if (state.debtPaidOff) {
    lines.push({
      tico: '借金ゼロって響き、なんか羽が生えそうなくらい軽いよね〜！',
      ticoMood: 'happy',
      ruveru: '本当にお見事です。ここからは街への投資や加工設備の増築で高みを目指しましょう！',
      ruveruMood: 'happy',
    });
  } else if (state.gold + state.bankDeposit >= state.debt) {
    lines.push({
      tico: 'ちょっ、ちょっと見てルヴェル！帳簿のお金、借金ぜんぶに届いてるよ！？',
      ticoMood: 'surprised',
      ruveru: '間違いありません！今すぐ銀行へ行って、すっきり完済してしまいましょう！',
      ruveruMood: 'happy',
    });
  } else if (state.gold >= 1500 && state.debt > 0) {
    lines.push({
      tico: '金貨がジャラジャラ増えてきた〜。お揃いのティーカップ買ってもいい？',
      ticoMood: 'blush',
      ruveru: `我慢です！残りの借金${state.debt.toLocaleString()}Gを銀行で少しでも減らしておきましょう。`,
      ruveruMood: 'sweat',
    });
  } else if (!state.debtPaidOff) {
    lines.push({
      tico: `まだ${state.debt.toLocaleString()}Gあるのかぁ…宝の地図とか落ちてないかなぁ`,
      ticoMood: 'sad',
      ruveru: 'まずはコツコツ商売です！月末の目標達成ボーナスや加工品販売が強いですよ。',
      ruveruMood: 'normal',
    });
  }
  if (state.investment < 5000 && state.gold >= 1200) {
    lines.push({
      tico: '街にちょっとずつ投資したら、お祭りの特等席とかもらえるのかな？',
      ticoMood: 'happy',
      ruveru: '特等席はともかく、市場の品揃えや街の治安が良くなって商売がぐっと楽になります！',
      ruveruMood: 'happy',
    });
  }

  // 4. Animals & Ruveru butler hints
  const totalAnimals = Object.values(state.animals ?? {}).reduce((sum, n) => sum + (n || 0), 0);
  if (totalAnimals === 0) {
    lines.push({
      tico: '朝からあったかい卵焼きとミルクがあったら最高なのにね〜',
      ticoMood: 'blush',
      ruveru: 'それなら動物屋さんで鶏や牛を飼いましょう。毎朝新鮮な食材が収穫できますよ！',
      ruveruMood: 'happy',
    });
  } else {
    if ((state.animals?.guard_dog ?? 0) === 0) {
      lines.push({
        tico: '夜中に物音がしたら、私の魔道具で追い払えるかな…ちょっと怖いかも',
        ticoMood: 'sad',
        ruveru: '防犯なら「外出」の動物屋さんで番犬をお迎えするのが一番安心ですよ。',
        ruveruMood: 'normal',
      });
    }
    if ((state.animals?.lucky_cat ?? 0) === 0) {
      lines.push({
        tico: 'もっとお客さんがわいわい来るお店にしたいなぁ、呼び込み歌でも作ろうか？',
        ticoMood: 'happy',
        ruveru: '歌より動物屋さんの幸運猫がおすすめですよ。自然と来店客が増えてくれます。',
        ruveruMood: 'sigh',
      });
    }
  }
  if ((state.ruveruTask ?? 'none') === 'none') {
    lines.push({
      tico: 'ルヴェル、今日の空き時間は何してるの？一緒にお昼寝レースでもする？',
      ticoMood: 'happy',
      ruveru: 'いえ、お仕事をお任せください！「特殊」から掃除や研究を割り振れますよ。',
      ruveruMood: 'sweat',
    });
  }

  // 5. Exploration hints
  if (state.firuMission) {
    lines.push({
      tico: `フィル、「${state.firuMission.areaName}」で強そうな魔物に出会ってないかな…`,
      ticoMood: 'normal',
      ruveru: `あと${state.firuMission.daysRemaining}日で戻る予定です。装備を整えてあればきっと頼もしいお土産を持ち帰ります！`,
      ruveruMood: 'normal',
    });
  } else if ((state.firuInjuryDays ?? 0) === 0) {
    lines.push({
      tico: 'フィルが剣をピカピカに磨いてるよ、なんだかウズウズしてそう！',
      ticoMood: 'happy',
      ruveru: '元気なうちに「探索」をお願いしましょう。市場で並ばない素材が狙い目です！',
      ruveruMood: 'happy',
    });
  }
  if (state.sioMission) {
    lines.push({
      tico: `シオ、「${state.sioMission.areaName}」の帰り道でお茶屋さん見つけたりしないよね？`,
      ticoMood: 'blush',
      ruveru: `帰還まであと${state.sioMission.daysRemaining}日です。無事に着いたら温かい紅茶で迎えてあげましょう。`,
      ruveruMood: 'happy',
    });
  } else if ((state.sioInjuryDays ?? 0) === 0) {
    lines.push({
      tico: 'シオが地図を広げてニコニコしてるよ。お散歩日和みたいだね〜',
      ticoMood: 'happy',
      ruveru: '準備万端ですね！ボスに挑む前は武器や訓練で鍛えておくと安全ですよ。',
      ruveruMood: 'normal',
    });
  }

  // 6. Capacity / HP / Dirt / Fever warnings
  if (state.feverDays > 0) {
    lines.push({
      tico: 'きゃっ、ドアベルが鳴りっぱなしだよ〜！今日はお祭りみたいだね！',
      ticoMood: 'surprised',
      ruveru: `フィーバー中です(あと${state.feverDays}日)！在庫切れがもったいないので高単価の棚を厚めに！`,
      ruveruMood: 'surprised',
    });
  }
  if (usedInventory >= state.maxInventory) {
    lines.push({
      tico: '倉庫の箱が積み上がりすぎて、もう天井にキスしちゃいそう…！',
      ticoMood: 'surprised',
      ruveru: '大工で倉庫を広げるか、加工や販売で減らしましょう！自動仕入れの上限見直しも◎',
      ruveruMood: 'angry',
    });
  } else if (state.maxInventory > 0 && usedInventory / state.maxInventory >= 0.85) {
    lines.push({
      tico: '倉庫のすき間がそろそろ減ってきたね。かくれんぼするなら今かも？',
      ticoMood: 'blush',
      ruveru: '埋もれますよ！今のうちに加工してまとめるか、売れる物をどんどん出しましょう。',
      ruveruMood: 'sweat',
    });
  }
  if (state.hp <= 15) {
    lines.push({
      tico: 'あれれ、なんだかペンが二重に見えるよ〜…ちょっと休憩しよっかな',
      ticoMood: 'sad',
      ruveru: '体力が危険水域です！値切り交渉は控えて、アイテムを使うか早めに休みましょう。',
      ruveruMood: 'sweat',
    });
  }
  if (state.dirt >= 20) {
    lines.push({
      tico: '光が差し込んだら、ホコリがきらきらダンスしててちょっと綺麗だね〜',
      ticoMood: 'happy',
      ruveru: '現実逃避しないでください！評判が落ちる前に「特殊」からお掃除しましょう。',
      ruveruMood: 'angry',
    });
  }

  // 7. Special market days
  if (state.timeMinutes < 1140) {
    if (state.day === 3 || state.day === 13 || state.day === 23) {
      lines.push({
        tico: '今日は名産市の日！旅気分が味わえる珍しいものがあるんだよね〜',
        ticoMood: 'happy',
        ruveru: '普段並ばない限定品が狙えますよ。19:00で閉まるので早めの仕入れを！',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 5 || state.day === 15 || state.day === 25) {
      lines.push({
        tico: '今日は武器市だね！キラキラの剣、お店の飾りにも映えそうだなぁ〜',
        ticoMood: 'happy',
        ruveru: '武器が買えるのは5・15・25日だけです！探索の強化用に19:00までに確認を。',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 8 || state.day === 18 || state.day === 28) {
      lines.push({
        tico: '薬草市だ〜！今日はお店じゅうがいい香りのハーブだらけになるね',
        ticoMood: 'happy',
        ruveru: '調合の材料を安く揃えるチャンスです！19:00までに市場をのぞきましょう。',
        ruveruMood: 'surprised',
      });
    } else if (state.day === 9 || state.day === 19 || state.day === 29) {
      lines.push({
        tico: '果物市の日〜！タルトとかジャムとか、聞くだけでお腹鳴っちゃうよ',
        ticoMood: 'blush',
        ruveru: '加工してもよく売れますよ！19:00までに市場でまとめて仕入れておきましょう。',
        ruveruMood: 'happy',
      });
    }
  }

  // 7b. Fresh casual banter woven with accurate, practical gameplay tips
  lines.push(
    {
      tico: '棚の並べ替えって、毎日パズルみたいでちょっと楽しくない？',
      ticoMood: 'happy',
      ruveru: '上の「入替」を押すごとに売切・在庫多・高価格・売れ筋と切り替わって便利ですよ。',
      ruveruMood: 'happy',
    },
    {
      tico: '片手に紅茶カップ持ったままでも、お店の操作ってできるの〜？',
      ticoMood: 'blush',
      ruveru: '店画面タップで進行/停止、私で特殊管理、ティコ様で加工画面がすぐ開きますよ。',
      ruveruMood: 'normal',
    },
    {
      tico: 'あれ、同じ棚をポンポンって2回タップしたら別の画面になった！',
      ticoMood: 'surprised',
      ruveru: '1回目で下の詳細、2回目で倉庫が開くんですよ。「1/2 ステータス」で裏面も見られます。',
      ruveruMood: 'happy',
    },
    {
      tico: '賞味期限があと1日のパン、捨てるしかないのかなってしょんぼりしてたんだ…',
      ticoMood: 'sad',
      ruveru: '残1日で自動的に見切り品15% OFFになり売れやすくなります。加工で生まれ変わる手も！',
      ruveruMood: 'happy',
    },
    {
      tico: 'お休みのあいだに勝手に商品ができてたら、夢みたいだよね〜',
      ticoMood: 'happy',
      ruveru: '「加工」に自動加工登録すれば毎晩作れますよ。枠は大工さんで増築できます。',
      ruveruMood: 'normal',
    },
    {
      tico: 'もっとすご〜い錬金アイテム、私もいつかパパッと作れるかな？',
      ticoMood: 'blush',
      ruveru: '200個販売で加工レシピが解禁されますし、技術を上げれば上位の段階も狙えますよ！',
      ruveruMood: 'happy',
    },
    {
      tico: '今月の作戦会議っていつだっけ？お菓子いっぱい用意しなくちゃ！',
      ticoMood: 'happy',
      ruveru: '月末30日終了時の月末会議ですよ。進捗や報酬は左下の「目標」バッジで確認できます。',
      ruveruMood: 'normal',
    },
    {
      tico: '武器市の5・15・25日って、毎回ちょっとワクワクしちゃうよね〜',
      ticoMood: 'happy',
      ruveru: '探索のボスに勝つと市場に新しい武器が増えますよ。訓練と装備でしっかり準備を！',
      ruveruMood: 'happy',
    },
    {
      tico: 'つい気持ちよくなって仕入れすぎたら、倉庫のドアが閉まらなくなっちゃった…',
      ticoMood: 'sad',
      ruveru: '下の「自動」で毎朝の仕入れ上限をOFF〜500個まで10刻み等で設定できるのでご安心を。',
      ruveruMood: 'sigh',
    },
    {
      tico: '同じ商品が毎日ずら〜っと売れると、なんだか名物屋さんみたいで嬉しいな！',
      ticoMood: 'happy',
      ruveru: '100個販売で自動仕入れが解放、999個で「図鑑」からいつでも再仕入れできますよ！',
      ruveruMood: 'happy',
    },
    {
      tico: 'お料理が美味しそうすぎて、つい売り物につまみ食いしたくなっちゃう…',
      ticoMood: 'blush',
      ruveru: '「使う」で食べればHP回復や経験値アップなどの効果が得られますよ。使い分けが肝心です。',
      ruveruMood: 'normal',
    },
    {
      tico: '値切り交渉のとき、ちょっと強気に言いすぎるとドキドキするよね〜',
      ticoMood: 'normal',
      ruveru: '体力を少し使うぶん利益は大きいです。HPに余裕があるときだけ勝負しましょう。',
      ruveruMood: 'normal',
    },
    {
      tico: '同じ商品をずら〜っと100個集めたら、コレクションみたいで自慢できそう！',
      ticoMood: 'happy',
      ruveru: '実は100個で倉庫の「★LP継承」が使えますよ。ラヴピース強化の近道ですね。',
      ruveruMood: 'happy',
    },
    {
      tico: '29日の月末ジャンボ宝くじ、当たったらお庭に噴水作っちゃおうかな〜',
      ticoMood: 'happy',
      ruveru: '夢がありますね！でも本命は堅実な返済と街への投資です。品揃えも良くなりますよ。',
      ruveruMood: 'sigh',
    },
    {
      tico: '次の探索エリアってちょっと暗そうだけど、2人とも平気かな…',
      ticoMood: 'sad',
      ruveru: '出発前に危険度と推奨レベルを見て、怪我を防ぐために訓練と装備を整えてあげましょう。',
      ruveruMood: 'normal',
    },
    {
      tico: '今日は紅茶の香りがふわ〜っといい感じ！お店の中がぽかぽかするね',
      ticoMood: 'happy',
      ruveru: '掃除で清潔さを保ち目標を達成すると名声が上がり、富裕なお客さんも来やすくなります。',
      ruveruMood: 'happy',
    },
    {
      tico: '売れやすい定番と高〜いお宝、どっちを並べるのが正解なのかな？',
      ticoMood: 'normal',
      ruveru: '棚の「需要」を見ながら、回転の良い定番と高単価の加工品を組み合わせるのがコツです！',
      ruveruMood: 'happy',
    },
    {
      tico: 'お掃除したあとはモモもごきげんで、レジのそばですやすや丸くなるんだ〜',
      ticoMood: 'blush',
      ruveru: '居心地の良い店は人も集まりますからね。汚れをためず棚を満たしておくのが一番です。',
      ruveruMood: 'happy',
    }
  );

  // 8. Time-of-day & encouragement (including morning animal harvest)
  if (timePhase === 'morning') {
    if (state.lastMorningAnimalNote) {
      lines.unshift({
        tico: 'ん〜…あと3分だけお布団とお話しさせてルヴェル…',
        ticoMood: 'sad',
        ruveru: `おはようございます！動物たちから「${state.lastMorningAnimalNote}」が届いてますよ！`,
        ruveruMood: 'happy',
      });
    } else {
      lines.push({
        tico: 'ふぁ〜いい朝！今日のお昼ごはん、今から考えちゃおうかな〜',
        ticoMood: 'happy',
        ruveru: 'その前に開店準備です！棚の残数と今日の特市日をチェックしておきましょう。',
        ruveruMood: 'normal',
      });
    }
  } else if (timePhase === 'open') {
    if (state.isRunning) {
      lines.push({
        tico: 'よしっ、今日のお客さんとも楽しくお話ししながら売っちゃおう〜！',
        ticoMood: 'happy',
        ruveru: 'いい意気込みですね。在庫切れとHPの減り具合だけときどき確認してください！',
        ruveruMood: 'happy',
      });
    } else {
      lines.push({
        tico: 'ひと呼吸おいてお茶タイム〜♪ ゆっくり準備できるのがいいよね',
        ticoMood: 'blush',
        ruveru: '仕入れや棚の入れ替えが済んだら、画面タップか「進行」で営業を再開しましょう。',
        ruveruMood: 'normal',
      });
    }
  } else {
    lines.push({
      tico: '外もすっかり夜空だね〜、星を見ながらゆっくりしたいなぁ',
      ticoMood: 'blush',
      ruveru: '24時までは加工や棚整理ができます。明日の売れ筋を並べてから休みましょう！',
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
  onSwapShelfSlots,
  onOpenWarehouseForSlot,
  onPlaceOnShelf,
  onRemoveFromShelf,
  onRemoveEmptyInventorySlot,
  onOpenProcessForItem,
  onUseItem,
  onDiscardItem,
  onAutoReplaceSoldOut,
  onClearAllShelves,
  onTidyShelves,
  onToggleItemAutoRestock,
  onCleanDirt,
  onOpenGoalInfo,
}) => {
  void onOpenWarehouseForSlot;
  const [confirmDiscardShelf, setConfirmDiscardShelf] = useState(false);
  const [cabinetMode, setCabinetMode] = useState<'shelf' | 'warehouse'>('shelf');
  const [selectedWhItemId, setSelectedWhItemId] = useState<number | null>(null);
  const lastWhTapRef = useRef<{ id: number; time: number } | null>(null);
  const openInPlaceWarehouse = useCallback(
    (slotIndex: number) => {
      playSfx('tab', state.soundEnabled);
      onSelectShelf(slotIndex);
      setSelectedWhItemId(null);
      setCabinetMode('warehouse');
    },
    [onSelectShelf, state.soundEnabled]
  );
  const [shelfDrag, setShelfDrag] = useState<{
    fromSlot: number;
    itemId: number;
    pointerId: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    overSlot: number | null;
  } | null>(null);
  const shelfDragRef = useRef<typeof shelfDrag>(null);
  const suppressShelfClickRef = useRef(false);

  const findShelfSlotAtPoint = (clientX: number, clientY: number): number | null => {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const target = el.closest?.('[data-shelf-slot]') as HTMLElement | null;
      if (target) {
        const parsed = Number(target.dataset.shelfSlot);
        if (Number.isInteger(parsed) && parsed >= 0 && parsed < state.shelfCount) {
          return parsed;
        }
      }
    }
    return null;
  };

  const handleShelfPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    slotIdx: number,
    itemId: number
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported
    }
    const next = {
      fromSlot: slotIdx,
      itemId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      overSlot: slotIdx,
    };
    shelfDragRef.current = next;
    setShelfDrag(next);
  };

  const handleShelfPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const cur = shelfDragRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
    const active = cur.active || dist >= 8;
    const overSlot = active ? findShelfSlotAtPoint(e.clientX, e.clientY) : cur.fromSlot;
    const next = { ...cur, x: e.clientX, y: e.clientY, active, overSlot };
    shelfDragRef.current = next;
    setShelfDrag(next);
  };

  const finishShelfPointer = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const cur = shelfDragRef.current;
    if (!cur || cur.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    if (!cancelled && cur.active) {
      suppressShelfClickRef.current = true;
      const dropSlot = findShelfSlotAtPoint(e.clientX, e.clientY) ?? cur.overSlot;
      if (dropSlot !== null && dropSlot !== cur.fromSlot && dropSlot < state.shelfCount) {
        onSwapShelfSlots(cur.fromSlot, dropSlot);
      }
    } else if (cancelled && cur.active) {
      suppressShelfClickRef.current = true;
    }
    shelfDragRef.current = null;
    setShelfDrag(null);
  };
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
  const nextAutoCatSpeechAllowedRef = useRef<number>(Date.now() + 18000);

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
      if (event === 'floor') {
        return;
      }

      if (event === 'customer_startle') {
        if (Math.random() >= 0.45) {
          return;
        }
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
        }, 2600);
        return;
      }

      const now = Date.now();
      if (event === 'register' || event === 'counter') {
        if (now < nextAutoCatSpeechAllowedRef.current) {
          return;
        }
        const chance = event === 'register' ? 0.35 : 0.15;
        if (Math.random() >= chance) {
          return;
        }
        nextAutoCatSpeechAllowedRef.current = now + 30000;
      }

      const pools: Record<
        'register' | 'counter' | 'petted',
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
            text: 'あっモモ、レジの上あったかいからってお昼寝スポットにしないで〜！',
            ticoMood: 'surprised',
            ruveruMood: 'sigh',
          },
          {
            speaker: 'ruveru',
            text: 'モモ、またレジの上ですか…お会計のたびにどいてもらうのが大変です。',
            ticoMood: 'happy',
            ruveruMood: 'sigh',
          },
        ],
        counter: [
          {
            speaker: 'ruveru',
            text: 'おっとモモ、薬瓶のそばを歩くときは尻尾に気をつけてくださいね？',
            ticoMood: 'happy',
            ruveruMood: 'sweat',
          },
          {
            speaker: 'tico',
            text: 'モモ店長、カウンターの巡回かな？今日も異常なしだって〜♪',
            ticoMood: 'happy',
            ruveruMood: 'normal',
          },
        ],
        petted: [
          {
            speaker: 'tico',
            text: 'えへへ、モモがゴロゴロ喉鳴らしてる〜！よしよし、いい子だね♪',
            ticoMood: 'happy',
            ruveruMood: 'happy',
          },
          {
            speaker: 'ruveru',
            text: '…こうしてモモを撫でてあげるひとときも、お店の大切な和みですね。',
            ticoMood: 'blush',
            ruveruMood: 'happy',
          },
        ],
      };

      const pool = pools[event];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (event === 'petted') {
        playSfx('animal', state.soundEnabled);
      }

      setCatReaction({
        id: now + Math.random(),
        ...pick,
      });

      if (catReactionTimerRef.current !== null) {
        window.clearTimeout(catReactionTimerRef.current);
      }
      catReactionTimerRef.current = window.setTimeout(() => {
        setCatReaction(null);
      }, event === 'petted' ? 3400 : 3600);
    },
    [state.soundEnabled]
  );

  const [inspectorPage, setInspectorPage] = useState<1 | 2>(1);
  const toggleInspectorPage = () => {
    playSfx('tab', state.soundEnabled);
    setInspectorPage((p) => (p === 1 ? 2 : 1));
  };
  const [arrangeModeIdx, setArrangeModeIdx] = useState(0);
  const ARRANGE_MODES: Array<{ mode: ShelfArrangeMode; iconName: RpgIconName; label: string; tip: string }> = [
    { mode: 'soldout', iconName: 'refresh', label: '入替:売切', tip: '売切・空き棚だけ補充（押すたびに 在庫多 → 高価格 → 売れ筋 へ切替）' },
    { mode: 'stock_desc', iconName: 'crate', label: '入替:在庫多', tip: '在庫が多い順に全棚を自動並べ替え（次: 高価格）' },
    { mode: 'price_desc', iconName: 'coin', label: '入替:高価格', tip: '価格が高い順に全棚を自動並べ替え（次: 売れ筋）' },
    { mode: 'demand_desc', iconName: 'flame', label: '入替:売れ筋', tip: '売れやすい順に全棚を自動並べ替え（次: 売切補充）' },
  ];
  const currentArrange = ARRANGE_MODES[arrangeModeIdx % ARRANGE_MODES.length];

  const isInspectingWh =
    cabinetMode === 'warehouse' &&
    selectedWhItemId !== null &&
    Object.prototype.hasOwnProperty.call(state.inventory, selectedWhItemId);
  const selectedSlotId = isInspectingWh
    ? selectedWhItemId
    : (state.shelfSlots[state.selectedShelfIndex] ?? null);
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

  // Reset discard confirm when switching shelf slot or inspected warehouse item
  useEffect(() => {
    setConfirmDiscardShelf(false);
  }, [state.selectedShelfIndex, selectedWhItemId, cabinetMode]);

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
      state.inventoryBatches,
      state.autoProcessItemIds,
      usedInventory,
    ]
  );

  const dialoguesRef = useRef<ShopDialogue[]>(dialogues);
  dialoguesRef.current = dialogues;

  const [currentDialogue, setCurrentDialogue] = useState<ShopDialogue>(
    () =>
      getTimePhase(state.timeMinutes) === 'morning' && state.lastMorningAnimalNote
        ? {
            tico: 'ん〜…あと3分だけお布団とお話しさせてルヴェル…',
            ticoMood: 'sad',
            ruveru: `おはようございます！動物たちから「${state.lastMorningAnimalNote}」が届いてますよ！`,
            ruveruMood: 'happy',
          }
        : (dialogues[Math.floor(Math.random() * dialogues.length)] ?? {
            tico: 'さぁ今日も開店準備バッチリ！楽しく商売しよっか〜',
            ticoMood: 'happy',
            ruveru: 'ええ、棚の補充も市場チェックも私にお任せください！',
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
          tico: 'ん〜…あと3分だけお布団とお話しさせてルヴェル…',
          ticoMood: 'sad',
          ruveru: `おはようございます！動物たちから「${state.lastMorningAnimalNote}」が届いてますよ！`,
          ruveruMood: 'happy',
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
      <header className="h-[46px] shrink-0 px-2 bg-gradient-to-b from-[#542a14] via-[#3e1d0b] to-[#2c1306] border-b-[2.5px] border-[#1c0a03] shadow-[inset_0_1px_0_rgba(255,214,148,0.28),0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-between gap-1.5 text-[#fdf3df] tabular-nums">
        {/* Left Group: Calendar & Clock Inset Plaque (auto-fits date + time with zero overflow!) */}
        <div className="flex items-center shrink-0" data-testid="town-date">
          <div className="h-[32px] w-auto shrink-0 px-2 rounded-[6px] bg-[#1a0b04]/92 border border-[#9a6736]/70 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)] flex items-center gap-1.5 leading-none">
            <span className="text-[12.5px] font-bold text-[#f3e1c0] whitespace-nowrap tabular-nums">
              {formatDateJa(state.year, state.month, state.day)}
            </span>
            <span className="w-[1px] h-3.5 bg-amber-200/25 shrink-0" aria-hidden="true" />
            <span
              className="flex items-center gap-1 font-mono text-[13px] font-extrabold text-[#ffd86b] tracking-normal tabular-nums whitespace-nowrap shrink-0"
              title={`時間帯: ${atmosphere.label}`}
            >
              <RpgIcon name={atmosphere.iconName} className="w-3.5 h-3.5 shrink-0" />
              <span>{formatTimeJa(state.timeMinutes)}</span>
            </span>
          </div>
        </div>

        {/* Center Group: Compact JRPG Vitals Strip */}
        <div className="h-[32px] flex-1 px-1.5 rounded-[6px] bg-[#1c0c04]/80 border border-[#8f5b2e]/50 shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)] flex items-center justify-between gap-1 leading-none min-w-0">
          {/* Level + EXP Gauge */}
          <div
            className="flex items-center gap-1 shrink-0"
            title={`次のレベルまであと ${Math.max(0, 100 - state.exp)} EXP`}
          >
            <span className="min-w-[28px] text-[12.5px] font-black text-[#ffd86b] tabular-nums">Lv{state.level}</span>
            <div className="w-5 h-[6px] rounded-full bg-black/65 overflow-hidden border border-amber-200/30">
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
            <div className="w-5 h-[6px] rounded-full bg-black/65 overflow-hidden border border-emerald-200/25">
              <div
                className={`h-full transition-all duration-300 ${
                  state.hp <= 15
                    ? 'bg-gradient-to-r from-red-600 to-rose-400'
                    : 'bg-gradient-to-r from-emerald-500 to-lime-300'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, (state.hp / Math.max(1, state.maxHp)) * 100))}%` }}
              />
            </div>
            <span className={`min-w-[40px] text-right text-[12px] font-extrabold tabular-nums ${state.hp <= 15 ? 'text-rose-300' : 'text-emerald-200'}`}>
              {state.hp}/{state.maxHp}
            </span>
          </div>

          <span className="w-[1px] h-4 bg-amber-200/18 shrink-0" aria-hidden="true" />

          {/* Fame & Tech */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-amber-200/70">名声</span>
              <span className="min-w-[18px] text-right text-[12.5px] font-extrabold text-[#fff6e0] tabular-nums">{state.fame}</span>
            </span>
            <span className="flex items-baseline gap-0.5">
              <span className="text-[11px] font-bold text-sky-200/75">技術</span>
              <span className="min-w-[18px] text-right text-[12.5px] font-extrabold text-[#d8f1ff] tabular-nums">{state.tech}</span>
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
              className={`min-w-[38px] text-right text-[12px] font-extrabold tabular-nums ${
                usedInventory >= state.maxInventory ? 'text-rose-300' : 'text-[#fff6e0]'
              }`}
            >
              {usedInventory}/{state.maxInventory}
            </span>
          </span>
        </div>

        {/* Right Group: Signature High-Contrast JRPG Gold Counter Plaque */}
        <div
          className="shrink-0 h-[34px] min-w-[108px] pl-1.5 pr-2 rounded-[7px] bg-gradient-to-b from-[#1e0d04] to-[#120702] border-2 border-[#e2aa3b] shadow-[inset_0_1px_4px_rgba(0,0,0,0.85),0_0_8px_rgba(226,170,59,0.28)] flex items-center justify-between gap-1 leading-none"
          data-testid="shop-gold"
        >
          <img
            src="./assets/game/icons_px/coin_gold.png"
            alt=""
            className="w-6 h-6 object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none"
            draggable={false}
          />
          <div className="flex items-baseline gap-1 ml-auto">
            <span className="text-[18px] font-black tracking-wide text-[#fff1b8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] tabular-nums">
              {state.gold.toLocaleString()}
            </span>
            <span className="text-[12px] font-extrabold text-[#e2aa3b]">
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

            {/* Top-Right Compact Dirt & 1-Tap Clean Button (visible right inside the shop!) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (state.dirt > 0) onCleanDirt();
                else onOpenPanel('special');
              }}
              title={
                state.dirt > 0
                  ? `汚れ ${state.dirt}/100（来客魅力-${Math.floor(state.dirt / 2)}）・タップでお掃除 (HP-5)／25未満キープで月末「清掃賞」Lv+1`
                  : 'お店はピカピカ！25未満キープで月末「清掃賞」Lv+1（タップで掃除＆執事管理へ）'
              }
              data-testid="shop-dirt-btn"
              className={`absolute bottom-1.5 right-1.5 z-20 px-2 py-[3px] rounded-full border text-[10.5px] font-black shadow-md cursor-pointer flex items-center gap-1 leading-none transition-all hover:brightness-110 active:translate-y-[1px] tabular-nums whitespace-nowrap ${
                state.dirt >= 50
                  ? 'bg-[#7f1d1d]/92 border-[#fca5a5] text-[#fee2e2]'
                  : state.dirt >= 25
                    ? 'bg-[#78350f]/92 border-[#fcd34d] text-[#fef3c7]'
                    : 'bg-[#14532d]/88 border-[#86efac]/75 text-[#dcfce7]'
              }`}
            >
              <RpgIcon name="broom" className="w-3 h-3 shrink-0" />
              <span>汚れ {state.dirt}</span>
              {state.dirt >= 1 && <span className="opacity-90">・掃除</span>}
            </button>

            {/* Bottom-Left Status Stack: Active Expedition Badges + Clickable In-Progress Goal Badge */}
            {(activeStatusTags.length > 0 || (!goalEval.isCleared && !goalEval.allCompleted)) && (
              <div className="absolute bottom-1.5 left-1.5 z-20 flex flex-col items-start gap-1 max-w-[90%]">
                {activeStatusTags.length > 0 && (
                  <div className="flex flex-col items-start gap-0.5 max-w-full">
                    {activeStatusTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-[2px] rounded bg-[#241006]/88 border border-amber-300/65 text-amber-200 text-[10.5px] font-bold shadow truncate flex items-center gap-1 max-w-full"
                      >
                        <RpgIcon name="compass" className="w-3 h-3 shrink-0" />
                        <span className="truncate">{tag}</span>
                      </span>
                    ))}
                  </div>
                )}

                {!goalEval.isCleared && !goalEval.allCompleted && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGoalInfo();
                    }}
                    title={`目標「${goalEval.currentGoal?.title}」の進捗を確認（月末会議で達成発表）`}
                    className="px-2 py-0.5 rounded-full border text-[11px] font-extrabold shadow-md cursor-pointer flex items-center gap-1 transition-all hover:brightness-110 active:translate-y-[1px] max-w-full bg-[#241006]/88 border-[#d6a449]/75 text-[#fde68a]"
                  >
                    <RpgIcon name="target" className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {`目標${goalEval.stageNumber}: ${goalEval.overallPct}%`}
                    </span>
                  </button>
                )}
              </div>
            )}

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
                className={`animate-bubble-pop pointer-events-none absolute z-30 max-w-[88%] top-[6%] ${
                  (catReaction?.speaker ?? ambientSpeaker) === 'tico' ? 'right-[3%]' : 'left-[3%]'
                }`}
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

          {/* RIGHT: In-Place Pixel-Art Wooden Cabinet (商品棚 ⇄ 倉庫, authentic Lemuore style!) */}
          <div className="wood-shelf-cabinet h-full min-w-0 min-h-0 flex flex-col" data-testid="shop-cabinet">
            {/* Compact Wooden Switcher Header: 商品棚 ⇄ 倉庫 */}
            {(() => {
              const onShelfSet = new Set(state.shelfSlots.filter((id): id is number => id !== null));
              const nonShelfEntries = Object.entries(state.inventory)
                .filter(([idStr]) => !onShelfSet.has(Number(idStr)))
                .map(([idStr, count]) => ({
                  def: getEffectiveItemDef(state, Number(idStr)),
                  count: Math.max(0, count || 0),
                }))
                .filter(
                  (e): e is { def: NonNullable<ReturnType<typeof getEffectiveItemDef>>; count: number } =>
                    Boolean(e.def)
                );
              const filledShelfCount = state.shelfSlots
                .slice(0, state.shelfCount)
                .filter((id) => id !== null).length;

              return (
                <>
                  <div
                    className="shrink-0 h-[30px] px-1.5 bg-gradient-to-b from-[#4a2611] to-[#2e1508] border-b-2 border-[#7c4d28] flex items-center justify-between gap-1.5"
                    role="tablist"
                    aria-label="商品棚と倉庫の切替"
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={cabinetMode === 'shelf'}
                        data-testid="cabinet-tab-shelf"
                        onClick={() => {
                          if (cabinetMode !== 'shelf') playSfx('tab', state.soundEnabled);
                          setCabinetMode('shelf');
                        }}
                        className={`h-[22px] px-2.5 rounded-[5px] border text-[11.5px] font-black leading-none cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                          cabinetMode === 'shelf'
                            ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509] shadow-sm'
                            : 'bg-[#2a1306] border-[#7c4d28]/70 text-amber-100/85 hover:brightness-115'
                        }`}
                      >
                        <RpgIcon name="shelf" className="w-3 h-3 shrink-0" />
                        <span>商品棚</span>
                        <span className="tabular-nums opacity-85 text-[10px]">
                          {filledShelfCount}/{state.shelfCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={cabinetMode === 'warehouse'}
                        data-testid="cabinet-tab-warehouse"
                        onClick={() => {
                          if (cabinetMode !== 'warehouse') playSfx('tab', state.soundEnabled);
                          setCabinetMode('warehouse');
                        }}
                        className={`h-[22px] px-2.5 rounded-[5px] border text-[11.5px] font-black leading-none cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                          cabinetMode === 'warehouse'
                            ? 'bg-gradient-to-b from-[#fde68a] to-[#e2aa3b] border-[#3d1c0a] text-[#2c1509] shadow-sm'
                            : 'bg-[#2a1306] border-[#7c4d28]/70 text-amber-100/85 hover:brightness-115'
                        }`}
                      >
                        <RpgIcon name="crate" className="w-3 h-3 shrink-0" />
                        <span>倉庫</span>
                        <span className="tabular-nums opacity-85 text-[10px]">
                          {nonShelfEntries.length}品
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      {cabinetMode === 'warehouse' && (
                        <span className="px-2 py-[2px] rounded-full bg-[#1e3a5f] border border-[#fde047]/65 text-[#fef08a] text-[10px] font-black leading-none whitespace-nowrap">
                          棚{state.selectedShelfIndex + 1}へ入替
                        </span>
                      )}
                      <button
                        type="button"
                        data-testid="cabinet-tidy-btn"
                        onClick={() => onTidyShelves()}
                        className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                        title="商品棚の隙間を詰め、在庫あり優先で棚と倉庫を整理整頓（0在庫枠は削除しません）"
                      >
                        <RpgIcon name="sparkle" className="w-3 h-3 shrink-0" />
                        <span>整理整頓</span>
                      </button>
                      {cabinetMode === 'shelf' && (
                        <>
                          <button
                            type="button"
                            data-testid="cabinet-arrange-btn"
                            onClick={() => {
                              onAutoReplaceSoldOut(currentArrange.mode);
                              setArrangeModeIdx((i) => (i + 1) % ARRANGE_MODES.length);
                            }}
                            className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                            title={currentArrange.tip}
                          >
                            <RpgIcon name={currentArrange.iconName} className="w-3 h-3 shrink-0" />
                            <span>{currentArrange.label}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="cabinet-clear-btn"
                            onClick={onClearAllShelves}
                            className="parchment-pill-btn h-[22px] px-2 text-[10.5px] font-black leading-none shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                            title="棚に並んでいる商品をすべて倉庫に下げる"
                          >
                            <RpgIcon name="unload" className="w-3 h-3 shrink-0" />
                            <span>全下げ</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {cabinetMode === 'shelf' ? (
                    <div className="wood-shelf-body flex-1 min-h-0">
                      <div
                        className="grid grid-cols-2 grid-rows-5 grid-flow-col h-full p-[2px] gap-x-[8px] gap-y-[2px]"
                        role="listbox"
                        aria-label="商品棚"
                        data-testid="shop-shelf-grid"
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
                                className="wood-shelf-slot is-locked w-full h-full px-2 flex items-center justify-center text-[14px] font-bold text-amber-100/85 cursor-pointer hover:brightness-110"
                              >
                                <span className="px-2.5 py-0.5 rounded bg-[#231005]/75 border border-[#754723]/60 truncate">
                                  <span className="inline-flex items-center justify-center gap-1">
                                    <RpgIcon name="lock" className="w-3 h-3" />
                                    <span>棚{slotIdx + 1}（大工）</span>
                                  </span>
                                </span>
                              </button>
                            );
                          }

                          if (itemId === null || !SPEC_ITEM_MAP[itemId]) {
                            const isDropTarget = Boolean(shelfDrag?.active && shelfDrag.overSlot === slotIdx && shelfDrag.fromSlot !== slotIdx);
                            return (
                              <button
                                key={slotIdx}
                                type="button"
                                data-shelf-slot={slotIdx}
                                onClick={() => openInPlaceWarehouse(slotIdx)}
                                className={`wood-shelf-slot is-empty w-full h-full px-2 flex items-center justify-center text-[13px] font-bold text-amber-100 cursor-pointer transition-transform ${
                                  isSelected ? 'is-selected' : ''
                                } ${isDropTarget ? 'ring-2 ring-amber-300 brightness-125 scale-[1.02] z-20' : ''}`}
                              >
                                <span className="px-2.5 py-0.5 rounded bg-[#2a1306]/72 border border-amber-200/40">
                                  {isDropTarget ? `ここに移動（棚${slotIdx + 1}）` : `＋ 棚${slotIdx + 1}に並べる`}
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
                          const isDragSource = Boolean(shelfDrag?.active && shelfDrag.fromSlot === slotIdx);
                          const isDropTarget = Boolean(shelfDrag?.active && shelfDrag.overSlot === slotIdx && shelfDrag.fromSlot !== slotIdx);

                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              data-shelf-slot={slotIdx}
                              role="option"
                              aria-selected={isSelected}
                              onPointerDown={(e) => handleShelfPointerDown(e, slotIdx, itemId)}
                              onPointerMove={handleShelfPointerMove}
                              onPointerUp={(e) => finishShelfPointer(e, false)}
                              onPointerCancel={(e) => finishShelfPointer(e, true)}
                              onClick={() => {
                                if (suppressShelfClickRef.current) {
                                  suppressShelfClickRef.current = false;
                                  return;
                                }
                                if (state.selectedShelfIndex === slotIdx) {
                                  openInPlaceWarehouse(slotIdx);
                                } else {
                                  onSelectShelf(slotIdx);
                                }
                              }}
                              className={`wood-shelf-slot w-full h-full px-1.5 pt-0 pb-[3px] flex items-end justify-center gap-1.5 text-left cursor-grab active:cursor-grabbing touch-none select-none min-w-0 overflow-visible focus-visible:outline-2 focus-visible:outline-amber-400 transition-transform ${
                                isSelected ? 'is-selected' : ''
                              } ${isDragSource ? 'opacity-45 scale-[0.97]' : ''} ${
                                isDropTarget ? 'ring-2 ring-amber-300 brightness-125 scale-[1.02] z-20' : ''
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
                              <div className="relative w-[50px] h-[50px] flex items-center justify-center shrink-0">
                                <span
                                  className="absolute bottom-[1px] w-9 h-[5px] rounded-full bg-black/65 blur-[1px]"
                                  aria-hidden="true"
                                />
                                <img
                                  src={def.icon}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className={`item-pixel w-[46px] h-[46px] object-contain select-none shelf-item-shadow relative z-10 ${
                                    isOutOfStock ? 'opacity-35 grayscale-[60%]' : 'opacity-100'
                                  }`}
                                  draggable={false}
                                />
                                {saleEffect && (
                                  <img
                                    key={`ghost-${saleEffect.effectId}`}
                                    src={def.icon}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="item-pixel animate-shelf-item-lift pointer-events-none w-[46px] h-[46px] object-contain select-none absolute inset-0 m-auto z-30"
                                    aria-hidden="true"
                                    draggable={false}
                                  />
                                )}
                                {isSelected && (
                                  <span
                                    className="absolute -top-0.5 -left-1 text-[13px] leading-none text-amber-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)] z-20"
                                    aria-hidden="true"
                                  >
                                    <RpgIcon name="play" className="w-3 h-3" />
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
                                  <span className="text-[16.5px] font-black tracking-tight leading-none truncate text-[#241005]">
                                    {def.name}
                                  </span>
                                  <span className={`text-[16px] font-black tabular-nums leading-none shrink-0 ${isShelfDiscounted ? 'text-[#b91c1c]' : 'text-[#8f3f06]'}`}>
                                    {displayPrice}G
                                  </span>
                                </div>
                                <div className="grid grid-cols-[62px_1fr_auto] items-center gap-1 text-[12.5px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
                                  {isOutOfStock ? (
                                    <span className="justify-self-start bg-[#a8241c] text-white px-1.5 py-[1px] rounded-[3px] text-[11.5px] font-extrabold leading-none">
                                      売切
                                    </span>
                                  ) : (
                                    <span className="text-left">在庫{stock}</span>
                                  )}
                                  <span className="text-left" title={`${sold.toLocaleString()}個`}>
                                    販売{formatCompactCount(sold)}
                                  </span>
                                  <span className="text-right text-[#8a4510]">需要{def.demand}</span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (() => {
                    const sortedEntries = [...nonShelfEntries].sort((a, b) => {
                      const inA = a.count > 0 ? 1 : 0;
                      const inB = b.count > 0 ? 1 : 0;
                      if (inA !== inB) return inB - inA;
                      if (inA > 0) return b.count - a.count || b.def.price - a.def.price;
                      const soldA = state.soldCounts[a.def.id] ?? 0;
                      const soldB = state.soldCounts[b.def.id] ?? 0;
                      return soldB - soldA || b.def.price - a.def.price;
                    });

                    return (
                      <div
                        className="wood-shelf-body flex-1 min-h-0 overflow-y-auto"
                        data-testid="inline-warehouse-body"
                      >
                        {sortedEntries.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-[13.5px] font-bold text-amber-100 px-3 text-center">
                            <span>倉庫に在庫がありません</span>
                          </div>
                        ) : (
                          <div
                            className={`grid grid-cols-2 p-[2px] gap-x-[8px] gap-y-[2px] ${
                              sortedEntries.length <= 10 ? 'grid-rows-5 h-full' : 'auto-rows-[64px]'
                            }`}
                            role="listbox"
                            aria-label="倉庫棚"
                            data-testid="inline-warehouse-grid"
                          >
                            {sortedEntries.map(({ def, count }) => {
                              const useEffect = getItemUseEffect(def);
                              const sold = state.soldCounts[def.id] ?? 0;
                              const isOutOfStock = count <= 0;
                              const whDaysLeft = !isOutOfStock
                                ? getShortestDaysLeft(state.inventoryBatches, def.id, count)
                                : null;
                              const whExpFmt = !isOutOfStock
                                ? formatExpiryStatus(def.id, whDaysLeft)
                                : null;
                              const isWhSelected = isInspectingWh && selectedWhItemId === def.id;
                              return (
                                <div
                                  key={def.id}
                                  role="option"
                                  aria-selected={isWhSelected}
                                  tabIndex={0}
                                  data-testid={`inline-wh-slot-${def.id}`}
                                  onClick={() => {
                                    const now = Date.now();
                                    const prev = lastWhTapRef.current;
                                    if (prev && prev.id === def.id && now - prev.time <= 420) {
                                      lastWhTapRef.current = null;
                                      setSelectedWhItemId(null);
                                      onPlaceOnShelf(state.selectedShelfIndex, def.id);
                                      setCabinetMode('shelf');
                                    } else {
                                      playSfx('cursor', state.soundEnabled);
                                      lastWhTapRef.current = { id: def.id, time: now };
                                      setSelectedWhItemId(def.id);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      if (isWhSelected) {
                                        setSelectedWhItemId(null);
                                        onPlaceOnShelf(state.selectedShelfIndex, def.id);
                                        setCabinetMode('shelf');
                                      } else {
                                        playSfx('cursor', state.soundEnabled);
                                        setSelectedWhItemId(def.id);
                                      }
                                    }
                                  }}
                                  className={`wood-shelf-slot w-full h-full px-1.5 pt-0 pb-[3px] flex items-end justify-center gap-1.5 text-left cursor-pointer select-none min-w-0 overflow-visible hover:brightness-105 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                    isWhSelected ? 'is-selected' : ''
                                  }`}
                                >
                                  <div className="relative w-[46px] h-[46px] flex items-center justify-center shrink-0">
                                    <span
                                      className="absolute bottom-[1px] w-8 h-[4px] rounded-full bg-black/65 blur-[1px]"
                                      aria-hidden="true"
                                    />
                                    <img
                                      src={def.icon}
                                      alt={def.name}
                                      className={`item-pixel w-[40px] h-[40px] object-contain select-none shelf-item-shadow relative z-10 ${
                                        isOutOfStock ? 'opacity-35 grayscale-[60%]' : 'opacity-100'
                                      }`}
                                      draggable={false}
                                    />
                                    {whExpFmt && whExpFmt.tone !== 'none' && (
                                      <span
                                        className={`absolute -top-0.5 -right-1 px-1 py-[1px] rounded-[3px] text-[9px] font-black leading-none text-white border border-white/60 z-20 whitespace-nowrap ${
                                          whExpFmt.tone === 'today' || whExpFmt.tone === 'urgent'
                                            ? 'bg-[#dc2626]'
                                            : whExpFmt.tone === 'soon'
                                              ? 'bg-[#ea580c]'
                                              : 'bg-[#2563eb]'
                                        }`}
                                      >
                                        {whExpFmt.shortText}
                                      </span>
                                    )}
                                  </div>

                                  <div className="wood-price-tag flex-1 min-w-0 h-[90%] px-2 py-[2px] flex flex-col justify-center gap-[2px] overflow-hidden self-center">
                                    <div className="flex items-center justify-between gap-1 min-w-0">
                                      <span className="text-[14.5px] font-black tracking-tight leading-none truncate text-[#241005]">
                                        {def.name}
                                      </span>
                                      <span className="text-[14px] font-black tabular-nums leading-none shrink-0 text-[#8f3f06]">
                                        {def.price.toLocaleString()}G
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
                                      <div className="flex items-center gap-1 min-w-0">
                                        {isOutOfStock ? (
                                          <span className="bg-[#6b7280] text-white px-1 py-[1px] rounded-[3px] text-[10px] font-extrabold leading-none">
                                            枠0
                                          </span>
                                        ) : (
                                          <span className="font-extrabold text-[#2c1509]">
                                            在庫{formatCompactCount(count)}
                                          </span>
                                        )}
                                        <span className="text-[#6e4526] text-[10.5px]">
                                          販{formatCompactCount(sold)}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {useEffect && count > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onUseItem(def.id);
                                            }}
                                            title={useEffect.description}
                                            className="px-1.5 py-[1px] rounded border border-[#166534] bg-[#dcfce7] text-[#14532d] text-[9.5px] font-black leading-none cursor-pointer hover:brightness-95"
                                          >
                                            使う
                                          </button>
                                        )}
                                        {isOutOfStock && onRemoveEmptyInventorySlot && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playSfx('action', state.soundEnabled);
                                              onRemoveEmptyInventorySlot(def.id);
                                            }}
                                            title="空き枠を消す"
                                            className="px-1.5 py-[1px] rounded border border-[#6b7280] bg-[#f3f4f6] text-[#374151] text-[9.5px] font-black leading-none cursor-pointer hover:brightness-95"
                                          >
                                            消
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                            {sortedEntries.length < 10 &&
                              Array.from({ length: 10 - sortedEntries.length }).map((_, i) => (
                                <div
                                  key={`in-wh-empty-${i}`}
                                  className="wood-shelf-slot is-empty w-full h-full px-2 flex items-center justify-center opacity-50"
                                  aria-hidden="true"
                                />
                              ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </div>
        </div>

        {/* 2B. UNIFIED FULL-WIDTH BOTTOM WINDOW: Live Shop Log (37%) + Ornate Item Inspector (63%) */}
        <div
          className="rpg-info-window relative z-20 px-3.5 py-2 h-[222px] shrink-0 grid grid-cols-[minmax(0,37fr)_minmax(0,63fr)] gap-3 text-left overflow-hidden"
          aria-label="商品情報とログウィンドウ"
        >
          {/* Decorative Brass Corner Ornaments */}
          <span className="rpg-info-corner top-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner top-[5px] right-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] left-[5px]" aria-hidden="true" />
          <span className="rpg-info-corner bottom-[5px] right-[5px]" aria-hidden="true" />

          {/* Left Side (37%): Always-visible Live Shop Log */}
          <div
            className="min-w-0 h-full flex flex-col gap-1 overflow-hidden"
            data-testid="town-message"
          >
            <div className="h-[24px] flex items-center justify-between gap-2 shrink-0 px-0.5">
              <span className="text-[12.5px] font-black leading-none text-[#5c3018] whitespace-nowrap inline-flex items-center gap-1">
                <RpgIcon name="clipboard" className="w-3.5 h-3.5" />
                <span>お店の記録</span>
              </span>
              <span className="h-[22px] px-2 rounded-full bg-[#3b1c0a]/90 border border-[#d8a952]/70 text-[#fde68a] text-[10.5px] font-extrabold leading-none tabular-nums whitespace-nowrap inline-flex items-center">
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
                    {idx === 0 ? '› ' : '・ '}
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side (63%): Always-visible Selected Shelf Item Detail Panel (Sample C: Encyclopedia Card) */}
          <div
            className="rpg-info-divider min-w-0 h-full pl-3 flex flex-col justify-between overflow-hidden"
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
                  {/* Header: 46px Icon Pedestal + Title/Price/Status top row + full-width Category/Expiry/Processable bottom row */}
                  <div className="flex items-start gap-2.5 shrink-0 min-w-0">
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

                    <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                      <div className="h-[24px] flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isInspectingWh && (
                            <span
                              data-testid="inspector-wh-badge"
                              className="px-1.5 py-[2px] rounded bg-[#1e3a5f] text-[#fef08a] text-[10.5px] font-black leading-none shrink-0 whitespace-nowrap"
                            >
                              倉庫
                            </span>
                          )}
                          <span className="text-[20px] font-black leading-none truncate text-[#241005]">
                            {selectedDef.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="flex items-baseline gap-0.5 tabular-nums leading-none">
                            <span className="text-[20px] font-black leading-none text-[#8f3f06]">
                              {selectedDef.price.toLocaleString()}
                            </span>
                            <span className="text-[12.5px] font-extrabold leading-none text-[#7c3d0c]">G</span>
                          </span>
                          <span
                            className={`h-[22px] px-2.5 rounded-full text-[11.5px] font-black leading-none whitespace-nowrap border-[1.5px] shadow-sm shrink-0 inline-flex items-center justify-center gap-1 ${
                              inspectorPage === 2
                                ? 'bg-gradient-to-b from-[#274a78] to-[#173052] border-[#d8a952] text-[#fef08a]'
                                : 'bg-gradient-to-b from-[#fff9e8] to-[#edd29b] border-[#9c6a27] text-[#3f1d09]'
                            }`}
                          >
                            {inspectorPage === 1 ? (
                              <>
                                <RpgIcon name="book" className="w-3 h-3" />
                                <span>1/2 ステータス ›</span>
                              </>
                            ) : (
                              <span>‹ 2/2 説明</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0 flex-nowrap overflow-hidden">
                        <span className="px-2 py-[2.5px] rounded-[5px] bg-[#efe0c1] border-[1.5px] border-[#9d7138] text-[#4a2410] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0">
                          {selectedDef.category} / {selectedDef.tier}
                        </span>

                        {inspectorPage === 1 ? (
                          selectedExpiryInfo && selectedExpiryInfo.kind !== 'none' ? (
                            <span
                              className={`px-2 py-[2.5px] rounded-[5px] border-[1.5px] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                                selectedExpiryInfo.maxDays === 1
                                  ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                                  : selectedExpiryInfo.kind === 'use_by'
                                    ? 'bg-[#dbeafe] border-[#2563eb] text-[#1e3a8a]'
                                    : 'bg-[#e0f2fe] border-[#0284c7] text-[#075985]'
                              }`}
                            >
                              <RpgIcon name="hourglass" className="w-3 h-3" />
                              <span>
                                {selectedExpiryInfo.maxDays === 1
                                  ? '当日限り'
                                  : selectedExpiryInfo.kind === 'use_by'
                                    ? `消費期限 ${selectedExpiryInfo.maxDays}日`
                                    : `賞味期限 ${selectedExpiryInfo.maxDays}日`}
                              </span>
                            </span>
                          ) : null
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#fef3c7] border-[1.5px] border-[#d97706] text-[#78350f] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 tabular-nums">
                            在庫額 {(selectedStock * selectedDef.price).toLocaleString()}G
                          </span>
                        )}

                        {selectedDef.processingOutputId !== null ? (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#eef2ff] border-[1.5px] border-[#4f46e5] text-[#312e81] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                            <RpgIcon name="alchemy" className="w-3 h-3" />
                            <span>加工可</span>
                          </span>
                        ) : (
                          <span className="px-2 py-[2.5px] rounded-[5px] bg-[#f1f5f9] border-[1.5px] border-[#94a3b8] text-[#64748b] text-[11.5px] font-black leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                            <RpgIcon name="cross" className="w-2.5 h-2.5" />
                            <span>加工不可</span>
                          </span>
                        )}
                      </div>
                    </div>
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
                    /* Page 2: Compact 2-Row KPI Grid (with automatic 1日平均!) + 4 Equal Attribute Pills */
                    <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 overflow-hidden">
                      {(() => {
                        const avgDaily = getItemDailyAverageSales(state, selectedDef.id);
                        const avgDailyText = formatDailyAvgSales(avgDaily);
                        const histDays = state.itemDailySalesHistory?.[selectedDef.id]?.length ?? 0;
                        const avgTooltip =
                          histDays > 0
                            ? `直近${Math.min(30, histDays)}日分の販売実績から自動計算した1日あたりの平均販売個数`
                            : 'これまでの販売実績から自動計算した1日あたりの平均販売個数';
                        return (
                          <div className="flex-1 min-h-0 grid grid-cols-3 grid-rows-2 gap-1 tabular-nums">
                            {/* Row 1: 需要 / 累計販売 / 1日平均 */}
                            <div className="rounded-[6px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0">
                              <span className="text-[10.5px] font-black text-[#6e4526] leading-none whitespace-nowrap">需要</span>
                              <span className="text-[15.5px] font-black text-[#9a3412] leading-none whitespace-nowrap">
                                {selectedDef.demand}
                              </span>
                            </div>

                            <div className="rounded-[6px] bg-[#fffdf7] border-[1.5px] border-[#c69a58] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0" title={`${selectedSold.toLocaleString()}個`}>
                              <span className="text-[10.5px] font-black text-[#6e4526] leading-none whitespace-nowrap">累計販売</span>
                              <span className="text-[15.5px] font-black text-[#241005] leading-none whitespace-nowrap">
                                {formatCompactCount(selectedSold)}
                                <span className="text-[10.5px] font-black ml-[1px]">個</span>
                              </span>
                            </div>

                            <div
                              title={avgTooltip}
                              className="rounded-[6px] bg-[#fffbeb] border-[1.5px] border-[#d97706] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0"
                            >
                              <span className="text-[10.5px] font-black text-[#92400e] leading-none whitespace-nowrap">1日平均</span>
                              <span className="text-[15.5px] font-black text-[#b45309] leading-none whitespace-nowrap">
                                {avgDailyText}
                                {avgDaily !== null && (
                                  <span className="text-[10.5px] font-black ml-[1px]">個</span>
                                )}
                              </span>
                            </div>

                            {/* Row 2: 消費期限 / 使用効果 (2-col wide) */}
                            <div
                              className={`rounded-[6px] border-[1.5px] px-2 py-0.5 flex items-center justify-between gap-1 min-w-0 ${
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
                                className={`text-[10.5px] font-black leading-none whitespace-nowrap ${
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
                                <span className="text-[13px] font-black text-[#5c4f3d] leading-none whitespace-nowrap">
                                  期限なし
                                </span>
                              ) : selectedExpiryInfo?.maxDays === 1 ? (
                                <span className="text-[13px] font-black text-[#b91c1c] leading-none whitespace-nowrap">
                                  当日限り
                                </span>
                              ) : (
                                <span
                                  className={`text-[15.5px] font-black leading-none whitespace-nowrap ${
                                    selectedExpiryInfo?.kind === 'use_by' ? 'text-[#1d4ed8]' : 'text-[#0369a1]'
                                  }`}
                                >
                                  {selectedExpiryInfo?.maxDays}
                                  <span className="text-[10.5px] font-black ml-[1px]">日</span>
                                </span>
                              )}
                            </div>

                            <div
                              className={`col-span-2 rounded-[6px] border-[1.5px] px-2.5 py-0.5 flex items-center justify-between gap-2 min-w-0 ${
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
                                className={`text-[10.5px] font-black leading-none whitespace-nowrap shrink-0 ${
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
                                <span className="text-[13px] font-black text-[#881337] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="sword" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">ATK+{selectedWeapon.atk} 勝+{selectedWeapon.winBonus}%</span>
                                </span>
                              ) : selectedExpItem ? (
                                <span className="text-[13px] font-black text-[#312e81] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="book" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">EXP+{selectedExpItem.advExpGain} ATK+{selectedExpItem.advAtkGain}</span>
                                </span>
                              ) : selectedUseEffect ? (
                                <span className="text-[13px] font-black text-[#065f46] leading-none truncate min-w-0 inline-flex items-center gap-1">
                                  <RpgIcon name="sparkle" className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{selectedUseEffect.description}</span>
                                </span>
                              ) : (
                                <span className="text-[13px] font-black text-[#7c5333] leading-none whitespace-nowrap">
                                  なし
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-4 gap-1.5 shrink-0 tabular-nums">
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fef2f2] border-[1.5px] border-[#ef4444] text-[#991b1b] text-[13.5px] font-black leading-none">
                          <RpgIcon name="medicine" className="w-3.5 h-3.5" />
                          <span>薬</span>
                          <span className="text-[15px]">{selectedDef.attrs.medicine}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#fff7ed] border-[1.5px] border-[#ea580c] text-[#9a3412] text-[13.5px] font-black leading-none">
                          <RpgIcon name="food" className="w-3.5 h-3.5" />
                          <span>食</span>
                          <span className="text-[15px]">{selectedDef.attrs.food}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#eff6ff] border-[1.5px] border-[#3b82f6] text-[#1e40af] text-[13.5px] font-black leading-none">
                          <RpgIcon name="home" className="w-3.5 h-3.5" />
                          <span>生</span>
                          <span className="text-[15px]">{selectedDef.attrs.life}</span>
                        </span>
                        <span className="rounded-[6px] py-1 px-1.5 flex items-center justify-center gap-1 bg-[#f5f3ff] border-[1.5px] border-[#8b5cf6] text-[#5b21b6] text-[13.5px] font-black leading-none">
                          <RpgIcon name="gem" className="w-3.5 h-3.5" />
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
                    {isInspectingWh && (
                      <button
                        type="button"
                        data-testid="inspector-place-wh-btn"
                        onClick={() => {
                          onPlaceOnShelf(state.selectedShelfIndex, selectedDef.id);
                          setSelectedWhItemId(null);
                          setCabinetMode('shelf');
                        }}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-black leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="shelf" className="w-3.5 h-3.5" />
                        <span>棚{state.selectedShelfIndex + 1}に並べる</span>
                      </button>
                    )}
                    {selectedUseEffect && selectedStock > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseItem(selectedDef.id)}
                        title={selectedUseEffect.description}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none text-[#14532d] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="sparkle" className="w-3.5 h-3.5" />
                        <span>使う</span>
                      </button>
                    )}
                    {selectedDef.processingOutputId !== null && (
                      <button
                        type="button"
                        onClick={() => onOpenProcessForItem(selectedDef.id)}
                        className="parchment-pill-btn is-active px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                      >
                        <RpgIcon name="alchemy" className="w-3.5 h-3.5" />
                        <span>加工</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="inspector-swap-btn"
                      onClick={() => {
                        if (cabinetMode === 'warehouse') {
                          playSfx('tab', state.soundEnabled);
                          setSelectedWhItemId(null);
                          setCabinetMode('shelf');
                        } else {
                          openInPlaceWarehouse(state.selectedShelfIndex);
                        }
                      }}
                      className={`parchment-pill-btn px-2.5 py-1 text-[12.5px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                        cabinetMode === 'warehouse' ? 'is-active' : ''
                      }`}
                    >
                      <RpgIcon name={cabinetMode === 'warehouse' ? 'shelf' : 'crate'} className="w-3.5 h-3.5" />
                      <span>{cabinetMode === 'warehouse' ? '棚に戻る' : '入替'}</span>
                    </button>
                    {!isInspectingWh && (
                      <button
                        type="button"
                        onClick={() => onRemoveFromShelf(state.selectedShelfIndex)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        外す
                      </button>
                    )}
                    {selectedStock <= 0 && onRemoveEmptyInventorySlot && (
                      <button
                        type="button"
                        data-testid="inspector-remove-slot-btn"
                        onClick={() => {
                          onRemoveEmptyInventorySlot(selectedDef.id);
                          if (isInspectingWh) setSelectedWhItemId(null);
                        }}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        title="この商品の枠を棚・倉庫から完全に削除する"
                      >
                        <RpgIcon name="trash" className="w-3.5 h-3.5" />
                        <span>枠を消す</span>
                      </button>
                    )}
                    {selectedStock > 0 && !confirmDiscardShelf && (
                      <button
                        type="button"
                        data-testid="inspector-discard-btn"
                        onClick={() => setConfirmDiscardShelf(true)}
                        className="parchment-pill-btn px-2.5 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        title="在庫を捨てる・枠ごと削除"
                      >
                        <RpgIcon name="trash" className="w-3.5 h-3.5" />
                        <span>捨てる</span>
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
                        {onRemoveEmptyInventorySlot && (
                          <button
                            type="button"
                            data-testid="inspector-discard-remove-slot-btn"
                            onClick={() => {
                              onDiscardItem(selectedDef.id, 'all');
                              onRemoveEmptyInventorySlot(selectedDef.id);
                              setConfirmDiscardShelf(false);
                              if (isInspectingWh) setSelectedWhItemId(null);
                            }}
                            className="parchment-pill-btn px-1.5 py-0.5 text-[10.5px] font-extrabold bg-[#fee2e2] text-[#7f1d1d] cursor-pointer leading-none whitespace-nowrap"
                            title="在庫をすべて捨てて、棚・倉庫から枠ごと消す"
                          >
                            枠ごと消す
                          </button>
                        )}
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
                  {(() => {
                    if (confirmDiscardShelf) return null;
                    if (selectedDef.id === NEWSPAPER_ITEM_ID) {
                      const label = state.newspaperSubscribed
                        ? `契約:${state.newspaperDailyQty ?? 10}部/日(残${state.newspaperContractDaysLeft ?? 0}日)`
                        : '契約限定品';
                      return (
                        <button
                          type="button"
                          disabled
                          title="新聞の毎朝仕入れ部数は1ヵ月契約時のみ設定できます（市場販売なし・途中変更不可）"
                          className="px-2 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[10.5px] font-bold leading-none whitespace-nowrap shrink-0 tabular-nums cursor-not-allowed select-none"
                        >
                          {label}
                        </button>
                      );
                    }
                    const restockUnlocked = canItemAutoRestock(state, selectedDef.id);
                    if (restockUnlocked) {
                      const itemLimit = getEffectiveItemAutoRestockLimit(state, selectedDef.id);
                      const restockCost = getDirectWholesaleUnitPrice(state, selectedDef.id);
                      const maxRestockStep = AUTO_RESTOCK_LIMIT_STEPS[AUTO_RESTOCK_LIMIT_STEPS.length - 1];
                      const instantUnlocked = selectedSold >= INSTANT_RESTOCK_UNLOCK_SOLD;
                      return (
                        <div className="inline-flex items-center gap-0.5 shrink-0">
                          {!confirmDiscardShelf && (
                            <button
                              type="button"
                              disabled={itemLimit <= 0}
                              onClick={() => onToggleItemAutoRestock(selectedDef.id, 'dec')}
                              aria-label="自動発注を減らす"
                              className="parchment-pill-btn px-1.5 py-1 text-[12px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleItemAutoRestock(selectedDef.id, 'cycle')}
                            title={
                              instantUnlocked
                                ? `単価 ${restockCost.toLocaleString()}G・売切で即日補充`
                                : `単価 ${restockCost.toLocaleString()}G`
                            }
                            className={`parchment-pill-btn px-2 py-1 text-[12px] font-extrabold leading-none cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                              itemLimit > 0 ? 'is-active' : 'opacity-75'
                            }`}
                          >
                            {instantUnlocked ? '即日' : '自動'}:{itemLimit > 0 ? `${itemLimit}個` : 'OFF'}
                          </button>
                          {!confirmDiscardShelf && (
                            <button
                              type="button"
                              disabled={itemLimit >= maxRestockStep}
                              onClick={() => onToggleItemAutoRestock(selectedDef.id, 'inc')}
                              aria-label="自動発注を増やす"
                              className="parchment-pill-btn px-1.5 py-1 text-[12px] font-black leading-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          )}
                        </div>
                      );
                    }
                    if (!confirmDiscardShelf) {
                      return (
                        <button
                          type="button"
                          disabled
                          title={`累計${AUTO_RESTOCK_UNLOCK_SOLD}個販売すると自動仕入れが解放されます（現在 ${selectedSold}/${AUTO_RESTOCK_UNLOCK_SOLD}個）`}
                          className="px-2 py-1 rounded-[5px] border border-[#9ca3af] bg-[#d1d5db] text-[#6b7280] text-[11px] font-bold leading-none whitespace-nowrap shrink-0 tabular-nums cursor-not-allowed select-none"
                        >
                          自動({selectedSold}/{AUTO_RESTOCK_UNLOCK_SOLD})
                        </button>
                      );
                    }
                    return null;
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
                    onClick={() => openInPlaceWarehouse(state.selectedShelfIndex)}
                    className="parchment-pill-btn is-active px-4 py-2 text-[14px] font-black cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                  >
                    <RpgIcon name="crate" className="w-4 h-4" />
                    <span>倉庫から商品を並べる</span>
                  </button>
                )}
              </div>
            )}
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
          className={`h-[42px] px-5 rounded-[8px] border-2 font-extrabold text-[16.5px] whitespace-nowrap cursor-pointer transition-all shadow-md shrink-0 inline-flex items-center justify-center gap-1.5 ${
            state.isRunning
              ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-[#3d1c0a] text-[#2c1509]'
              : 'bg-gradient-to-b from-emerald-500 to-emerald-700 border-[#133b22] text-white hover:brightness-110'
          }`}
        >
          <RpgIcon name={state.isRunning ? 'pause' : 'play'} className="w-3.5 h-3.5" />
          <span>{state.isRunning ? '停止' : '進行'}</span>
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
              <RpgIcon name={cmd.iconName} className="w-4 h-4" />
              <span className="truncate">{cmd.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Floating drag preview following finger/mouse while swapping shelf slots */}
      {shelfDrag?.active && (() => {
        const dragDef = getEffectiveItemDef(state, shelfDrag.itemId) ?? SPEC_ITEM_MAP[shelfDrag.itemId];
        if (!dragDef) return null;
        return (
          <div
            className="fixed pointer-events-none z-[100] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#241005]/92 border-2 border-amber-300 shadow-[0_10px_24px_rgba(0,0,0,0.65)] scale-105"
            style={{ left: shelfDrag.x, top: shelfDrag.y }}
            aria-hidden="true"
          >
            <img
              src={dragDef.icon}
              alt=""
              className="item-pixel w-9 h-9 object-contain shrink-0"
              draggable={false}
            />
            <span className="text-[14px] font-black text-amber-100 whitespace-nowrap">
              {dragDef.name}
            </span>
          </div>
        );
      })()}
    </section>
  );
};
