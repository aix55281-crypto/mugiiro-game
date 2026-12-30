import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_PATHS, GameState } from '../game/gameData';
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
import { SPEC_ITEM_MAP, SPEC_MARKET_ITEMS } from '../game/specCatalog';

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
    if (state.day === 8 || state.day === 18 || state.day === 28) {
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
      tico: '棚の商品を1回タップすると説明が出て、2回タップすると倉庫が開くんだ〜',
      ticoMood: 'normal',
      ruveru: 'よく覚えていましたね！説明欄からは「使う」や「加工」もすぐ呼べますよ。',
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
}) => {
  const [showItemInspector, setShowItemInspector] = useState(false);
  const [confirmDiscardShelf, setConfirmDiscardShelf] = useState(false);
  const [arrangeModeIdx, setArrangeModeIdx] = useState(0);
  const ARRANGE_MODES: Array<{ mode: ShelfArrangeMode; label: string; tip: string }> = [
    { mode: 'soldout', label: '🔄 入替:売切', tip: '売切・空き棚だけ補充（押すたびに 在庫多 → 高価格 → 売れ筋 へ切替）' },
    { mode: 'stock_desc', label: '📦 入替:在庫多', tip: '在庫が多い順に全棚を自動並べ替え（次: 高価格）' },
    { mode: 'price_desc', label: '💰 入替:高価格', tip: '価格が高い順に全棚を自動並べ替え（次: 売れ筋）' },
    { mode: 'demand_desc', label: '🔥 入替:売れ筋', tip: '売れやすい順に全棚を自動並べ替え（次: 売切補充）' },
  ];
  const currentArrange = ARRANGE_MODES[arrangeModeIdx % ARRANGE_MODES.length];

  // Automatically close item description and show live log when progression starts
  useEffect(() => {
    if (state.isRunning) {
      setShowItemInspector(false);
    }
  }, [state.isRunning]);

  const selectedSlotId = state.shelfSlots[state.selectedShelfIndex] ?? null;
  const selectedDef = selectedSlotId !== null ? getEffectiveItemDef(state, selectedSlotId) : null;
  const selectedSold = selectedSlotId !== null ? (state.soldCounts[selectedSlotId] ?? 0) : 0;
  const usedInventory = getUsedInventory(state);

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
      const pool = dialoguesRef.current;
      if (pool.length === 0) return;
      setCurrentDialogue((prev) => {
        const candidates = pool.filter((d) => d.ruveru !== prev.ruveru);
        const list = candidates.length > 0 ? candidates : pool;
        return list[Math.floor(Math.random() * list.length)] ?? prev;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const timePhase = getTimePhase(state.timeMinutes);
  const isEvening = state.timeMinutes >= 960 && state.timeMinutes < 1080;
  const isNight = timePhase === 'night';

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
          <div className="h-[32px] w-[164px] px-2.5 rounded-[6px] bg-[#1a0b04]/92 border border-[#9a6736]/70 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)] flex items-center justify-between gap-1.5 leading-none">
            <span className="flex-1 text-[13px] font-bold text-[#f3e1c0] whitespace-nowrap tabular-nums">
              {formatDateJa(state.year, state.month, state.day)}
            </span>
            <span className="w-[1px] h-3.5 bg-amber-200/25 shrink-0" aria-hidden="true" />
            <span className="w-[48px] text-center font-mono text-[14px] font-extrabold text-[#ffd86b] tracking-normal tabular-nums whitespace-nowrap shrink-0">
              {formatTimeJa(state.timeMinutes)}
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
            src="/assets/game/icons_px/coin_gold.png"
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

      {/* 2. HERO CENTER STAGE: LEFT COUNTER + RIGHT BUILT-IN PIXEL SHELF */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#3a2012] grid grid-cols-[46%_54%]">
        {/* Layer 0: Shop Background (Back shelves & walls) */}
        <img
          src={ASSET_PATHS.shopCounter}
          alt="むぎいろ堂の店内"
          referrerPolicy="no-referrer"
          className="pixel-art absolute inset-0 w-full h-full object-cover object-center block select-none pointer-events-none transition-[filter] duration-1000 z-0"
          style={{
            filter: isNight
              ? 'brightness(0.55) saturate(0.85) hue-rotate(-12deg)'
              : isEvening
                ? 'sepia(0.22) saturate(1.15) brightness(0.92)'
                : 'none',
          }}
          draggable={false}
        />

        {/* Layer 5: Ruveru & Tico standing BEHIND the counter & register (same coordinate space as background) */}
        <img
          src={ASSET_PATHS.spriteRuveru}
          alt="ルヴェル"
          referrerPolicy="no-referrer"
          className="pixel-art absolute left-[19%] bottom-[22%] w-[74px] h-auto object-contain select-none pointer-events-none z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)]"
          draggable={false}
        />
        <img
          src={ASSET_PATHS.spriteMugi}
          alt="店主ティコ"
          referrerPolicy="no-referrer"
          className={`pixel-art absolute left-[28%] bottom-[22%] w-[108px] h-auto object-contain select-none pointer-events-none z-[5] drop-shadow-[0_2px_4px_rgba(16,6,2,0.6)] ${
            visit?.phase === 'bought' ? 'animate-mugi-happy' : ''
          }`}
          draggable={false}
        />

        {/* Layer 8: Counter & Cash Register Foreground Overlay (clips lower bodies naturally behind the counter!) */}
        <img
          src={ASSET_PATHS.shopCounterFg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pixel-art absolute inset-0 w-full h-full object-cover object-center block select-none pointer-events-none transition-[filter] duration-1000 z-[8]"
          style={{
            filter: isNight
              ? 'brightness(0.55) saturate(0.85) hue-rotate(-12deg)'
              : isEvening
                ? 'sepia(0.22) saturate(1.15) brightness(0.92)'
                : 'none',
          }}
          draggable={false}
        />

        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_45%_40%,transparent_42%,rgba(26,10,3,0.46)_100%)] pointer-events-none z-[9]"
          aria-hidden="true"
        />

        {/* LEFT HALF: Cozy Counter Scene + Live Information Ticker Window */}
        <div
          className="relative z-10 h-full min-w-0 flex flex-col justify-between overflow-hidden cursor-pointer"
          data-testid="shop-counter-scene"
          title={state.isRunning ? 'タップで停止' : 'タップで進行'}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            if (!state.isRunning) {
              setShowItemInspector(false);
            }
            onToggleProceed();
          }}
        >
          {/* Upper Shop Floor (Mugi & Customers) */}
          <div className="relative flex-1 min-h-0 overflow-hidden">
            {/* Clickable hotspot over Ruveru sprite to open Special/Ruveru settings */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('special');
              }}
              title="ルヴェルの設定・自動仕入れ画面を開く"
              aria-label="ルヴェルの設定画面を開く"
              className="absolute left-[41%] bottom-[24%] w-[74px] h-[96px] z-20 cursor-pointer bg-transparent border-0 p-0 rounded-md hover:bg-amber-200/10 focus-visible:outline-2 focus-visible:outline-amber-300"
            />
            {/* Active Expedition Status Badges if explorers are out */}
            {activeStatusTags.length > 0 && (
              <div className="absolute top-2 left-2 z-20 flex flex-col gap-1">
                {activeStatusTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-[#241006]/85 border border-amber-300/60 text-amber-200 text-[12px] font-bold shadow"
                  >
                    🧭 {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Animated Visiting Customer (in front of counter) */}
            <div
              className={`absolute right-[8%] bottom-[2%] w-[32%] max-w-[126px] transition-all duration-700 ease-out pointer-events-none z-10 ${customerPosClass}`}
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

            {/* Mugi Dynamic Dialogue Bubble */}
            {visit?.mugiLine && (
              <div
                className="parchment-box absolute top-[8%] left-[4%] z-20 max-w-[74%] px-3 py-1.5 rounded-[10px] text-[15px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                {visit.mugiLine}
              </div>
            )}

            {/* Customer Dynamic Dialogue Bubble */}
            {visit?.customerLine && (
              <div
                className="parchment-box absolute top-[26%] right-[4%] z-20 max-w-[74%] px-3 py-1.5 rounded-[10px] text-[15px] font-bold text-[#2c1509] leading-tight shadow-lg"
                role="status"
              >
                <span className="text-[12px] text-[#7c3d0c] mr-1">
                  {visit.isWealthy ? `富裕${visit.customerType}` : visit.customerType}
                </span>
                {visit.customerLine}
              </div>
            )}

            {/* Floating +Gold Popup on Sale */}
            {visit?.phase === 'bought' && visit.earnedGold && (
              <div
                key={visit.id}
                className="animate-gold-float absolute left-[38%] top-[16%] z-30 px-3 py-0.5 rounded-full bg-amber-300/95 border-2 border-[#4a2410] text-[19px] font-extrabold text-[#2c1509] tabular-nums shadow-md pointer-events-none"
              >
                +{visit.earnedGold.toLocaleString()} G
              </div>
            )}

            {/* Manual Price Negotiation Overlay */}
            {pendingOffer && (
              <div className="parchment-box absolute inset-x-2 bottom-2 z-30 p-2 rounded-[8px] flex flex-col gap-1.5 shadow-xl">
                <div className="flex items-center justify-between text-[14.5px] font-bold text-[#2c1509]">
                  <span className="truncate">
                    {pendingOffer.cart.length === 1
                      ? `${pendingOffer.cart[0].itemName}×${pendingOffer.cart[0].qty}`
                      : `${pendingOffer.cart[0].itemName}ほか計${pendingOffer.cart.length}品(${pendingOffer.totalQty}個)`}
                  </span>
                  <span className="text-[#8c1d18] tabular-nums shrink-0">
                    提示 {pendingOffer.offerTotal.toLocaleString()}G ({pendingOffer.stage}/4)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={onAcceptOffer}
                    className="parchment-pill-btn is-active py-1 px-1 text-[14px] font-bold cursor-pointer"
                  >
                    売る
                  </button>
                  <button
                    type="button"
                    disabled={pendingOffer.stage >= 4}
                    onClick={onNegotiateOffer}
                    className="parchment-pill-btn py-1 px-1 text-[13px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    交渉(HP-{getNegotiationHpCost(pendingOffer.totalQty, pendingOffer.offerTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={onDeclineOffer}
                    className="parchment-pill-btn py-1 px-1 text-[14px] font-bold text-[#8c1d18] cursor-pointer"
                  >
                    断る
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom-Left: Tico & Ruveru Dynamic Expression Comedy Dialogue Box */}
          <div
            className="parchment-box relative z-20 mx-1.5 mb-1 px-2 py-1.5 rounded-[7px] h-[172px] shrink-0 flex items-stretch gap-1.5 text-left shadow-lg overflow-hidden"
            aria-label="ティコとルヴェルの掛け合い"
            data-testid="mugi-comment"
          >
            <div className="flex flex-col items-center justify-center gap-1 shrink-0">
              <div className="pixel-frame w-[76px] h-[76px] rounded-[6px] overflow-hidden bg-gradient-to-b from-[#3b2048] to-[#1e1026] flex items-end justify-center p-0.5">
                <img
                  src={ASSET_PATHS.ticoExpressions[currentDialogue.ticoMood]}
                  alt="店主ティコ"
                  className="pixel-art w-full h-full object-contain block select-none"
                  draggable={false}
                />
              </div>
              <span className="px-1.5 py-[2px] rounded bg-[#4a1c5c] text-[#fdf3df] text-[11px] font-bold leading-none whitespace-nowrap">
                店主 ティコ
              </span>
            </div>

            <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5">
              <div className="flex-1 rounded-[5px] bg-white/65 border border-[#6e3a7c]/30 px-2.5 py-1 text-[14.5px] font-bold leading-snug text-[#3a1647] flex items-center overflow-y-auto">
                <p className="m-0">
                  <span className="text-[#6a2182] mr-1">ティコ:</span>
                  {currentDialogue.tico}
                </p>
              </div>
              <div className="flex-1 rounded-[5px] bg-[#1e3a5f]/12 border border-[#1e3a5f]/35 px-2.5 py-1 text-[14.5px] font-extrabold leading-snug text-[#142742] flex items-center overflow-y-auto">
                <p className="m-0">
                  <span className="text-[#1e4b85] mr-1">ルヴェル:</span>
                  {currentDialogue.ruveru}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPanel('special');
              }}
              title="ルヴェルの設定・自動仕入れ画面を開く"
              aria-label="ルヴェルの設定画面を開く"
              className="flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer bg-transparent border-0 p-0 hover:brightness-110 transition-all"
            >
              <div className="pixel-frame w-[76px] h-[76px] rounded-[6px] overflow-hidden bg-gradient-to-b from-[#1e3050] to-[#101a2e] flex items-end justify-center p-0.5">
                <img
                  src={ASSET_PATHS.ruveruExpressions[currentDialogue.ruveruMood]}
                  alt="ルヴェル"
                  className="pixel-art w-full h-full object-contain block select-none"
                  draggable={false}
                />
              </div>
              <span className="px-1.5 py-[2px] rounded bg-[#1d3b66] text-[#fdf3df] text-[11px] font-bold leading-none whitespace-nowrap">
                ルヴェル
              </span>
            </button>
          </div>
        </div>

        {/* RIGHT HALF: Pixel-Art Wooden Display Shelf + Bottom Panel (Live Log / Item Inspector) */}
        <div className="relative z-10 h-full min-w-0 p-1 pl-1 flex flex-col gap-1">
          <div className="wood-shelf-cabinet flex-1 min-h-0 flex flex-col">
            <div className="wood-shelf-body flex-1 min-h-0">
              <div
                className="grid grid-cols-2 grid-rows-5 grid-flow-col h-full p-[4px] gap-x-[10px] gap-y-[4px]"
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
                      className="wood-shelf-slot is-locked w-full h-full px-1.5 flex items-center justify-center text-[14.5px] font-bold text-amber-100/85 cursor-pointer hover:brightness-110"
                    >
                      <span className="px-2 py-0.5 rounded bg-[#231005]/75 border border-[#754723]/60 truncate">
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
                        if (showItemInspector && state.selectedShelfIndex === slotIdx) {
                          onOpenWarehouseForSlot(slotIdx);
                        } else {
                          onSelectShelf(slotIdx);
                          setShowItemInspector(true);
                        }
                      }}
                      className={`wood-shelf-slot is-empty w-full h-full px-1.5 flex items-center justify-center text-[13px] font-bold text-amber-100 cursor-pointer ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      <span className="px-2 py-0.5 rounded bg-[#2a1306]/72 border border-amber-200/40">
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

                return (
                  <button
                    key={slotIdx}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      if (showItemInspector && state.selectedShelfIndex === slotIdx) {
                        onOpenWarehouseForSlot(slotIdx);
                      } else {
                        onSelectShelf(slotIdx);
                        setShowItemInspector(true);
                      }
                    }}
                    className={`wood-shelf-slot w-full h-full px-1.5 pt-0.5 pb-1.5 flex items-end justify-center gap-1.5 text-left cursor-pointer min-w-0 overflow-visible focus-visible:outline-2 focus-visible:outline-amber-400 ${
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
                        className={`pixel-art w-[48px] h-[48px] object-contain select-none shelf-item-shadow relative z-10 ${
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
                          className="pixel-art animate-shelf-item-lift pointer-events-none w-[48px] h-[48px] object-contain select-none absolute inset-0 m-auto z-30"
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
                    </div>

                    {/* Large Readable Stylish Price Plaque (no overflow) */}
                    <div className="wood-price-tag flex-1 min-w-0 h-[88%] px-2 py-1 flex flex-col justify-center gap-1 overflow-hidden self-center">
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <span className="text-[17.5px] font-black tracking-tight leading-none truncate text-[#241005]">
                          {def.name}
                        </span>
                        <span className="text-[16.5px] font-black tabular-nums leading-none text-[#8f3f06] shrink-0">
                          {def.price}G
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[13.5px] font-bold tabular-nums leading-none text-[#5a3316] whitespace-nowrap">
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

          {/* Bottom-Right Dynamic Panel: Item Inspector (on shelf tap) OR Live Activity Log (default & when running) */}
          {showItemInspector ? (
            <div
              className="parchment-box rounded-[7px] px-3 py-1.5 h-[116px] shrink-0 flex flex-col justify-start gap-1 text-[#2c1509] overflow-hidden"
              data-testid="item-description"
            >
              {selectedDef ? (
                <>
                  <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[15.5px] font-extrabold leading-none truncate">
                        {selectedDef.name}
                      </span>
                      <span className="text-[15px] font-extrabold text-[#7c3d0c] tabular-nums shrink-0 leading-none">
                        {selectedDef.price}G
                      </span>
                      <span className="text-[13.5px] font-bold text-[#6e4526] shrink-0 leading-none">
                        [{selectedDef.category}/{selectedDef.tier}]
                      </span>
                      {getItemUseEffect(selectedDef) && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-700/90 text-white text-[11.5px] font-bold leading-none shrink-0">
                          使用可
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {getItemUseEffect(selectedDef) && (state.inventory[selectedDef.id] ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => onUseItem(selectedDef.id)}
                          title={getItemUseEffect(selectedDef)?.description}
                          className="parchment-pill-btn is-active px-2 py-1 text-[12.5px] font-bold leading-none text-[#14532d] cursor-pointer"
                        >
                          使う
                        </button>
                      )}
                      {selectedDef.processingOutputId !== null && (
                        <button
                          type="button"
                          onClick={() => onOpenProcessForItem(selectedDef.id)}
                          className="parchment-pill-btn is-active px-2 py-1 text-[12.5px] font-bold leading-none cursor-pointer"
                        >
                          ⚗️ 加工
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenWarehouseForSlot(state.selectedShelfIndex)}
                        className="parchment-pill-btn px-2 py-1 text-[12.5px] font-bold leading-none cursor-pointer"
                      >
                        入替
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromShelf(state.selectedShelfIndex)}
                        className="parchment-pill-btn px-2 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer"
                      >
                        外す
                      </button>
                      {(state.inventory[selectedDef.id] ?? 0) > 0 && !confirmDiscardShelf && (
                        <button
                          type="button"
                          onClick={() => setConfirmDiscardShelf(true)}
                          className="parchment-pill-btn px-2 py-1 text-[12.5px] font-bold leading-none text-[#8c1d18] cursor-pointer"
                          title="在庫を捨てる"
                        >
                          捨てる
                        </button>
                      )}
                      {confirmDiscardShelf && (state.inventory[selectedDef.id] ?? 0) > 0 && (
                        <div className="flex items-center gap-1 bg-[#fff1f0] border border-[#c2410c] rounded px-1.5 py-0.5">
                          <span className="text-[11px] font-bold text-[#7f1d1d]">捨:</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDiscardItem(selectedDef.id, 1);
                              if ((state.inventory[selectedDef.id] ?? 0) <= 1) setConfirmDiscardShelf(false);
                            }}
                            className="parchment-pill-btn px-1.5 py-0.5 text-[11px] font-bold text-[#8c1d18] cursor-pointer leading-none"
                          >
                            1個
                          </button>
                          {(state.inventory[selectedDef.id] ?? 0) >= 10 && (
                            <button
                              type="button"
                              onClick={() => {
                                onDiscardItem(selectedDef.id, 10);
                                if ((state.inventory[selectedDef.id] ?? 0) <= 10) setConfirmDiscardShelf(false);
                              }}
                              className="parchment-pill-btn px-1.5 py-0.5 text-[11px] font-bold text-[#8c1d18] cursor-pointer leading-none"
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
                            className="parchment-pill-btn px-1.5 py-0.5 text-[11px] font-extrabold text-[#8c1d18] cursor-pointer leading-none"
                          >
                            全部
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDiscardShelf(false)}
                            className="parchment-pill-btn px-1 py-0.5 text-[11px] font-bold cursor-pointer leading-none"
                          >
                            戻
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDiscardShelf(false);
                          setShowItemInspector(false);
                        }}
                        className="parchment-pill-btn px-1.5 py-1 text-[12.5px] font-bold leading-none cursor-pointer"
                        title="ログ表示へ戻す"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {/* Fixed Single-Line Detailed Status Row + Per-Item Auto-Restock Toggle */}
                  <div className="flex items-center justify-between gap-2 text-[13px] font-bold leading-tight text-[#5a3316] whitespace-nowrap overflow-hidden shrink-0">
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <span>需要:<strong className="text-[#8a4510]">{selectedDef.demand}</strong></span>
                      <span>販売:<strong className="text-[#2c1509] tabular-nums">{selectedSold}個</strong></span>
                      <span>
                        薬{selectedDef.attrs.medicine}/食{selectedDef.attrs.food}/生{selectedDef.attrs.life}/名{selectedDef.attrs.specialty}
                      </span>
                      {selectedDef.processingOutputId !== null ? (
                        <span className="truncate">
                          →<strong className="text-[#2c1509]">{SPEC_ITEM_MAP[selectedDef.processingOutputId]?.name ?? '—'}</strong>
                        </span>
                      ) : (
                        <span className="text-[#7c5333]">加工不可</span>
                      )}
                    </div>
                    {(SPEC_MARKET_ITEMS.some((m) => m.itemId === selectedDef.id) ||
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
                            title="タップで毎朝の自動仕入れ上限数を切り替え (OFF / 20 / 50 / 100 / 200)"
                            className={`parchment-pill-btn px-2 py-0.5 text-[11.5px] font-bold leading-none cursor-pointer shrink-0 ${
                              itemLimit > 0 ? 'is-active' : 'opacity-70'
                            }`}
                          >
                            自動仕入上限:{itemLimit > 0 ? `${itemLimit}個` : 'OFF'}
                          </button>
                        );
                      })()}
                  </div>

                  <div className="text-[13.5px] font-bold leading-snug line-clamp-2 text-[#4a2410]">
                    {selectedDef.description}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-2 text-[14.5px] font-bold h-full">
                  <span className="truncate">空き棚です。商品を並べて販売しましょう！</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {state.selectedShelfIndex < state.shelfCount && (
                      <button
                        type="button"
                        onClick={() => onOpenWarehouseForSlot(state.selectedShelfIndex)}
                        className="parchment-pill-btn is-active px-3 py-1 text-[13px] font-bold cursor-pointer"
                      >
                        商品を並べる
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowItemInspector(false)}
                      className="parchment-pill-btn px-2 py-1 text-[13px] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              className="rounded-[7px] bg-[#210f05]/92 border-2 border-[#a87544]/80 px-3 py-1.5 h-[116px] shrink-0 text-[#fdf3df] shadow-lg flex flex-col justify-start overflow-y-auto"
              data-testid="town-message"
            >
              <div className="flex flex-col gap-1">
                {activityLog.slice(0, 8).map((entry, idx) => (
                  <div
                    key={`${idx}-${entry.slice(0, 12)}`}
                    className={`text-[13.5px] font-bold leading-snug ${
                      idx === 0 ? 'text-[#fff7e2]' : 'text-amber-100/75'
                    }`}
                  >
                    {idx === 0 ? '▶ ' : '・ '}
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. CONSOLIDATED 7-BUTTON LARGE RPG COMMAND DOCK */}
      <nav
        aria-label="メインコマンド"
        className="h-[56px] shrink-0 px-2.5 bg-gradient-to-b from-[#4a2511] to-[#2e1508] border-t-[2.5px] border-[#6e3e1c] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => {
            if (!state.isRunning) {
              setShowItemInspector(false);
            }
            onToggleProceed();
          }}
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
