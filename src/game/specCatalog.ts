// Auto-generated from renkin_analysis_full specification data (243 items + 50 weapons + 4 adventurer EXP items)
import { ADVENTURER_EXP_ITEMS, WEAPON_ITEMS } from './adventureCatalog';

export type ItemCategory = '薬品' | '食品' | '生活用品' | '名産品' | string;
export type ItemTier = '下級' | '中級' | '上級' | string;

export interface SpecItemDef {
  id: number;
  name: string;
  category: ItemCategory;
  tier: ItemTier;
  price: number;
  demand: number;
  processingDifficulty: number;
  processingOutputId: number | null;
  attrs: {
    medicine: number;
    food: number;
    life: number;
    specialty: number;
  };
  usable: boolean;
  description: string;
  icon: string;
}

export type MarketFairType = 'normal' | 'herb' | 'fruit' | 'weapon' | 'specialty';

export interface MarketItemDef {
  market: MarketFairType;
  itemId: number;
  name: string;
  buyPrice: number;
}

export interface SpecExplorationDrop {
  dropKey: string;
  itemId: number;
  itemName: string;
  probability: number;
  aptitude: number;
}

export interface SpecExplorationArea {
  id: string;
  areaNumber: number;
  name: string;
  modifier: number;
  treatCost: number;
  drops: SpecExplorationDrop[];
}

export const SPEC_ITEMS: SpecItemDef[] = [
  {
    "id": 80,
    "name": "赤色のハーブ",
    "category": "薬品",
    "tier": "下級",
    "price": 8,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "赤い色をしたハーブね。ちょっとキツい匂いがするわ。",
    "icon": "./assets/game/items_px/item_80.png"
  },
  {
    "id": 90,
    "name": "青色のハーブ",
    "category": "薬品",
    "tier": "下級",
    "price": 11,
    "demand": 25,
    "processingDifficulty": 1,
    "processingOutputId": 91,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "青色のハーブよ。爽やかミントな香りがするわね。",
    "icon": "./assets/game/items_px/item_90.png"
  },
  {
    "id": 91,
    "name": "青色のノド飴",
    "category": "薬品",
    "tier": "下級",
    "price": 44,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "青色のハーブから作ったノド飴よ。一粒食べれば息爽やか、喉スッキリ、ね。",
    "icon": "./assets/game/items_px/item_91.png"
  },
  {
    "id": 95,
    "name": "アコの実",
    "category": "薬品",
    "tier": "下級",
    "price": 35,
    "demand": 45,
    "processingDifficulty": 2,
    "processingOutputId": 96,
    "attrs": {
      "medicine": 1,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "抗菌作用のあるリンゴのような赤い果物ね。食べてよし、塗ってよしのオールラウンダーなフルーツかしら。",
    "icon": "./assets/game/items_px/item_95.png"
  },
  {
    "id": 96,
    "name": "アコの飲み薬",
    "category": "薬品",
    "tier": "中級",
    "price": 140,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "アコの実に薬剤を混ぜて瓶詰めにしたものよ。薬のわりにはおいしいから、評判はいいわね。",
    "icon": "./assets/game/items_px/item_96.png"
  },
  {
    "id": 100,
    "name": "アコの目薬",
    "category": "薬品",
    "tier": "下級",
    "price": 38,
    "demand": 65,
    "processingDifficulty": 2,
    "processingOutputId": 102,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "アコの実を潰して薬にしたものよ。ちなみに、舐めても身体に害はないみたい。",
    "icon": "./assets/game/items_px/item_100.png"
  },
  {
    "id": 102,
    "name": "アコの抗菌目薬",
    "category": "薬品",
    "tier": "中級",
    "price": 125,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "アコの目薬よりも抗菌力の高い目薬ね。眼病予防になるから、多くの人が愛用している薬だわ。",
    "icon": "./assets/game/items_px/item_102.png"
  },
  {
    "id": 110,
    "name": "薬草",
    "category": "薬品",
    "tier": "下級",
    "price": 40,
    "demand": 50,
    "processingDifficulty": 2,
    "processingOutputId": 120,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "超王道薬物といえば、この薬草ね。傷口に塗りつぶすことで傷を癒す効果がある冒険者御用達の薬よ。",
    "icon": "./assets/game/items_px/item_110.png"
  },
  {
    "id": 120,
    "name": "傷薬",
    "category": "薬品",
    "tier": "下級",
    "price": 130,
    "demand": 60,
    "processingDifficulty": 4,
    "processingOutputId": 130,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "薬草から作った塗り薬よ。世界中の冒険者に広く愛されている薬草系の代表格ね。",
    "icon": "./assets/game/items_px/item_120.png"
  },
  {
    "id": 130,
    "name": "高価な傷薬",
    "category": "薬品",
    "tier": "上級",
    "price": 380,
    "demand": 30,
    "processingDifficulty": 6,
    "processingOutputId": 140,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "レベルの高い冒険者にもなると、高価な傷薬を愛用するようになるわ。使用している薬の格で、その人のレベルがわかるってかんじかしら。",
    "icon": "./assets/game/items_px/item_130.png"
  },
  {
    "id": 132,
    "name": "エルフの薬草",
    "category": "薬品",
    "tier": "下級",
    "price": 188,
    "demand": 45,
    "processingDifficulty": 4,
    "processingOutputId": 133,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "森のエルフが使用すると言われている薬草よ。傷口に塗ればたちまち傷が癒される魔法の薬草ね。",
    "icon": "./assets/game/items_px/item_132.png"
  },
  {
    "id": 133,
    "name": "エルフの飲み薬",
    "category": "薬品",
    "tier": "下級",
    "price": 487,
    "demand": 55,
    "processingDifficulty": 6,
    "processingOutputId": 140,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "エルフの薬草を飲み薬にしたのがこれ。透明のビンに入った緑色の液体が、どうも飲む気にさせないのよねぇ…",
    "icon": "./assets/game/items_px/item_133.png"
  },
  {
    "id": 140,
    "name": "エリクサー",
    "category": "薬品",
    "tier": "上級",
    "price": 1200,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 4,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "最高級傷薬よ。…最高級すぎて、いまいち使いづらいのがネックかしらねぇ…",
    "icon": "./assets/game/items_px/item_140.png"
  },
  {
    "id": 142,
    "name": "聖なる薬草",
    "category": "薬品",
    "tier": "中級",
    "price": 260,
    "demand": 30,
    "processingDifficulty": 5,
    "processingOutputId": 144,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "教会で清められた薬草よ。神のお力で傷も全回復…ってわけ。",
    "icon": "./assets/game/items_px/item_142.png"
  },
  {
    "id": 144,
    "name": "聖なる傷薬",
    "category": "薬品",
    "tier": "上級",
    "price": 550,
    "demand": 25,
    "processingDifficulty": 8,
    "processingOutputId": 146,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "教会で清められた傷薬よ。神聖なことからシスターが常備している薬は、決まってこれね。",
    "icon": "./assets/game/items_px/item_144.png"
  },
  {
    "id": 146,
    "name": "万能薬",
    "category": "薬品",
    "tier": "上級",
    "price": 1600,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "その名の通り、万能薬よ。どんな症状にもよく効く、苦い味のする黒玉状の薬ね。",
    "icon": "./assets/game/items_px/item_146.png"
  },
  {
    "id": 150,
    "name": "ハイエリクサー",
    "category": "薬品",
    "tier": "上級",
    "price": 2800,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 5,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "超最高級傷薬ね。よほどのことがない限り、使用することのない幻の薬だわ。",
    "icon": "./assets/game/items_px/item_150.png"
  },
  {
    "id": 160,
    "name": "ファシミア草",
    "category": "薬品",
    "tier": "下級",
    "price": 60,
    "demand": 30,
    "processingDifficulty": 1,
    "processingOutputId": 110,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "ファシミア平原の草よ。中には薬草もまじっているみたい。",
    "icon": "./assets/game/items_px/item_160.png"
  },
  {
    "id": 200,
    "name": "毒消し草",
    "category": "薬品",
    "tier": "下級",
    "price": 45,
    "demand": 40,
    "processingDifficulty": 2,
    "processingOutputId": 210,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "解毒作用のある草よ。薬草と並んで冒険者に人気の商品ね。",
    "icon": "./assets/game/items_px/item_200.png"
  },
  {
    "id": 210,
    "name": "消毒薬",
    "category": "薬品",
    "tier": "下級",
    "price": 145,
    "demand": 45,
    "processingDifficulty": 4,
    "processingOutputId": 215,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "毒消し草から作った解毒作用のある塗り薬よ。危険な毒もこれで緩和できるわ。",
    "icon": "./assets/game/items_px/item_210.png"
  },
  {
    "id": 215,
    "name": "高価な消毒薬",
    "category": "薬品",
    "tier": "上級",
    "price": 400,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "毒は時に死に至ることもある。そんな毒でも治してしまう解毒薬がこれかしら。",
    "icon": "./assets/game/items_px/item_215.png"
  },
  {
    "id": 220,
    "name": "旅人の薬草",
    "category": "薬品",
    "tier": "下級",
    "price": 50,
    "demand": 70,
    "processingDifficulty": 3,
    "processingOutputId": 221,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "いわゆる薬草だけど、傷を直すものではなく、精神的な癒し作用が目的の薬よ。葉は大変、苦いみたい。",
    "icon": "./assets/game/items_px/item_220.png"
  },
  {
    "id": 221,
    "name": "旅人の薬",
    "category": "薬品",
    "tier": "下級",
    "price": 200,
    "demand": 80,
    "processingDifficulty": 4,
    "processingOutputId": 222,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "旅人の薬草から作った飲み薬よ。薬草よりも飲みやすく作られているから、薬の苦手な人でも安心ね。",
    "icon": "./assets/game/items_px/item_221.png"
  },
  {
    "id": 222,
    "name": "知識人の良薬",
    "category": "薬品",
    "tier": "中級",
    "price": 650,
    "demand": 50,
    "processingDifficulty": 7,
    "processingOutputId": 223,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "薬の研究を続ける学者さんたちが考案した旅人用の薬。飲めばたちまち元気になる気力回復薬よ。",
    "icon": "./assets/game/items_px/item_222.png"
  },
  {
    "id": 223,
    "name": "魔女の秘薬",
    "category": "薬品",
    "tier": "上級",
    "price": 2500,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 4,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "私特製のスペシャルブレンドドラッグよ。効果のほどは…うふふ。",
    "icon": "./assets/game/items_px/item_223.png"
  },
  {
    "id": 240,
    "name": "やすらぎ草",
    "category": "薬品",
    "tier": "下級",
    "price": 85,
    "demand": 30,
    "processingDifficulty": 3,
    "processingOutputId": 241,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "匂いを嗅ぐと眠くなる不思議な草ね。",
    "icon": "./assets/game/items_px/item_240.png"
  },
  {
    "id": 241,
    "name": "安眠薬",
    "category": "薬品",
    "tier": "中級",
    "price": 266,
    "demand": 30,
    "processingDifficulty": 5,
    "processingOutputId": 242,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "不眠症の方に最適。１粒飲めば誰でもぐっすり眠れる薬よ。でも使いすぎには注意してね。",
    "icon": "./assets/game/items_px/item_241.png"
  },
  {
    "id": 242,
    "name": "高価な安眠薬",
    "category": "薬品",
    "tier": "上級",
    "price": 555,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "より不眠症に悩む人はこの最高級安眠薬よ。生活リズムを代えたい人にも愛用されている逸品だわ。",
    "icon": "./assets/game/items_px/item_242.png"
  },
  {
    "id": 250,
    "name": "エノワールの雫",
    "category": "薬品",
    "tier": "下級",
    "price": 123,
    "demand": 35,
    "processingDifficulty": 4,
    "processingOutputId": 251,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森、エノワールの滝の雫。街では聖水として利用されているわ。",
    "icon": "./assets/game/items_px/item_250.png"
  },
  {
    "id": 251,
    "name": "エノワールの聖水",
    "category": "薬品",
    "tier": "中級",
    "price": 560,
    "demand": 25,
    "processingDifficulty": 8,
    "processingOutputId": 252,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "エノワールの雫を清めて、本格的に聖水にしたものよ。これを家の屋根にかければ、どんな災厄も怖くないなんて言われているわ。",
    "icon": "./assets/game/items_px/item_251.png"
  },
  {
    "id": 252,
    "name": "エノワールの神水",
    "category": "薬品",
    "tier": "上級",
    "price": 3150,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 5,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "最上級の聖水よ。あまりに高価だからか、一部の限られた上流階級の人のみが利用しているみたい。",
    "icon": "./assets/game/items_px/item_252.png"
  },
  {
    "id": 255,
    "name": "バジリスクの血",
    "category": "薬品",
    "tier": "上級",
    "price": 153,
    "demand": 20,
    "processingDifficulty": 5,
    "processingOutputId": 256,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "猛毒を持つ大蛇バジリスクの生血。この血は使い方によっては薬にもなるの。",
    "icon": "./assets/game/items_px/item_255.png"
  },
  {
    "id": 256,
    "name": "バジリスクの薬",
    "category": "薬品",
    "tier": "上級",
    "price": 502,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "猛毒を持つ大蛇バジリスクの生血を利用して作った薬。肉体疲労、肩こりに効果抜群。",
    "icon": "./assets/game/items_px/item_256.png"
  },
  {
    "id": 260,
    "name": "ダリスの薬草",
    "category": "薬品",
    "tier": "上級",
    "price": 250,
    "demand": 35,
    "processingDifficulty": 5,
    "processingOutputId": 261,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "薬剤師ダリスが発見した薬草ね。効果のほどは確かなのだけど、葉を擦ると物凄い悪臭がする草だから、好みが分かれそうね。私は嫌い。",
    "icon": "./assets/game/items_px/item_260.png"
  },
  {
    "id": 261,
    "name": "ダリスの傷薬",
    "category": "薬品",
    "tier": "上級",
    "price": 738,
    "demand": 50,
    "processingDifficulty": 6,
    "processingOutputId": 262,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "薬剤師ダリスの考案した傷薬ね。市販の傷薬よりも数倍の効果があるのだけれど、腐ったような匂いがするのがちょっと…",
    "icon": "./assets/game/items_px/item_261.png"
  },
  {
    "id": 262,
    "name": "ダリスの秘薬",
    "category": "薬品",
    "tier": "上級",
    "price": 1857,
    "demand": 25,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 4,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "薬剤師ダリスの考案した最高級の塗り薬よ。とっても身体にいいんだけど、物凄く匂いがきついのがタマに傷ねぇ…",
    "icon": "./assets/game/items_px/item_262.png"
  },
  {
    "id": 270,
    "name": "七色の果実",
    "category": "薬品",
    "tier": "上級",
    "price": 277,
    "demand": 65,
    "processingDifficulty": 7,
    "processingOutputId": 271,
    "attrs": {
      "medicine": 2,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "七色の皮に包まれた丸い果実ね。でも、七色なのは皮だけじゃなくて、味も七色の素敵な果実。",
    "icon": "./assets/game/items_px/item_270.png"
  },
  {
    "id": 271,
    "name": "七色の薬",
    "category": "薬品",
    "tier": "上級",
    "price": 816,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "七色の果汁から作った塗り薬。美容にいいことからお顔に塗りたくるのが一般的な使い方ね。",
    "icon": "./assets/game/items_px/item_271.png"
  },
  {
    "id": 280,
    "name": "ロマンティックリーフ",
    "category": "薬品",
    "tier": "上級",
    "price": 226,
    "demand": 40,
    "processingDifficulty": 7,
    "processingOutputId": 281,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "暗い場所で明るく光る不思議な葉。だけど明るいところに照らすとすぐに枯れちゃう不思議な葉。",
    "icon": "./assets/game/items_px/item_280.png"
  },
  {
    "id": 281,
    "name": "ロマンティックポーション",
    "category": "薬品",
    "tier": "上級",
    "price": 777,
    "demand": 45,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "ロマンティックリーフを材料にした塗り薬。…だけど、なにか特別な効果があるわけじゃなくて、単なる信仰道具として利用されているみたいね。",
    "icon": "./assets/game/items_px/item_281.png"
  },
  {
    "id": 330,
    "name": "龍の瞳",
    "category": "薬品",
    "tier": "上級",
    "price": 327,
    "demand": 20,
    "processingDifficulty": 6,
    "processingOutputId": 332,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "幻の巨大生物、ドラゴンの瞳よ。瞳から取れる血は高級健康薬として金持ちに愛されているみたい。",
    "icon": "./assets/game/items_px/item_330.png"
  },
  {
    "id": 332,
    "name": "龍の薬",
    "category": "薬品",
    "tier": "上級",
    "price": 891,
    "demand": 30,
    "processingDifficulty": 7,
    "processingOutputId": 334,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "龍の瞳から取れた血で作られた高級健康薬。飲めばたちまち寿命が数年も伸びるとかなんとか言われているわ。",
    "icon": "./assets/game/items_px/item_332.png"
  },
  {
    "id": 334,
    "name": "龍の秘薬",
    "category": "薬品",
    "tier": "上級",
    "price": 2440,
    "demand": 35,
    "processingDifficulty": 8,
    "processingOutputId": 338,
    "attrs": {
      "medicine": 4,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "龍の薬をより高度に加工して作られた幻の秘薬。どんな病でもたちまち治すと言われている超高級薬ね。",
    "icon": "./assets/game/items_px/item_334.png"
  },
  {
    "id": 338,
    "name": "龍薬ノーブルエリクサー",
    "category": "薬品",
    "tier": "上級",
    "price": 5629,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 5,
      "food": 3,
      "life": 0,
      "specialty": 4
    },
    "usable": false,
    "description": "伝説のアイテムのひとつね。飲めば永遠の若さと美貌を保てる…私もこっそり愛用している超神薬よ。",
    "icon": "./assets/game/items_px/item_338.png"
  },
  {
    "id": 360,
    "name": "体力草",
    "category": "薬品",
    "tier": "下級",
    "price": 1,
    "demand": 5,
    "processingDifficulty": 8,
    "processingOutputId": 361,
    "attrs": {
      "medicine": 1,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "飲めば自然と体力がつく不思議な草よ。貴重な草だから大事に使わないとね。",
    "icon": "./assets/game/items_px/item_360.png"
  },
  {
    "id": 361,
    "name": "名声草",
    "category": "薬品",
    "tier": "下級",
    "price": 1,
    "demand": 1,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "飲むとなぜかお店の名声が上がる謎の草ね。う～ん…",
    "icon": "./assets/game/items_px/item_361.png"
  },
  {
    "id": 362,
    "name": "技術草",
    "category": "薬品",
    "tier": "下級",
    "price": 1,
    "demand": 1,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "飲むとなぜか私の技術力が上がる草ね。う～ん…",
    "icon": "./assets/game/items_px/item_362.png"
  },
  {
    "id": 380,
    "name": "イシュワルド水",
    "category": "食品",
    "tier": "下級",
    "price": 7,
    "demand": 80,
    "processingDifficulty": 1,
    "processingOutputId": 381,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "冷たくておいしいイシュワルド公認のミネラルウォーターよ。",
    "icon": "./assets/game/items_px/item_380.png"
  },
  {
    "id": 381,
    "name": "イシュワルド純水",
    "category": "食品",
    "tier": "下級",
    "price": 24,
    "demand": 70,
    "processingDifficulty": 3,
    "processingOutputId": 382,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルド水の中でも特に純度の優れている水がこれ。水にこだわる水通の人は、こっちの商品を好んで買うみたい。",
    "icon": "./assets/game/items_px/item_381.png"
  },
  {
    "id": 382,
    "name": "イシュワルド酒",
    "category": "食品",
    "tier": "下級",
    "price": 120,
    "demand": 90,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルド純水から作られた量産型のお酒よ。アルコール度は低めで女性にも人気の商品かしら。",
    "icon": "./assets/game/items_px/item_382.png"
  },
  {
    "id": 400,
    "name": "小麦粉",
    "category": "食品",
    "tier": "下級",
    "price": 12,
    "demand": 80,
    "processingDifficulty": 1,
    "processingOutputId": 405,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドでは超ポピュラーな食材ね。老若男女問わず愛されている商品だわ。",
    "icon": "./assets/game/items_px/item_400.png"
  },
  {
    "id": 405,
    "name": "焼き菓子",
    "category": "食品",
    "tier": "下級",
    "price": 41,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "こんがり焼けたおやつよ。小麦粉に甘い砂糖をふりかけて焼けば出来上がりの簡単料理ね。",
    "icon": "./assets/game/items_px/item_405.png"
  },
  {
    "id": 410,
    "name": "イシュワルドパン",
    "category": "食品",
    "tier": "下級",
    "price": 38,
    "demand": 85,
    "processingDifficulty": 4,
    "processingOutputId": 413,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "小麦粉から作った代表食品ね。長細い形をした大きめのパンだから、お腹の空かした冒険者にも人気の食べ物よ。",
    "icon": "./assets/game/items_px/item_410.png"
  },
  {
    "id": 413,
    "name": "イシュワルドロール",
    "category": "食品",
    "tier": "下級",
    "price": 177,
    "demand": 75,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "美しい形をしたパンね。値段はちょっと高いけど、ちょっとしたおシャレなティータイムには、このパンかしら。",
    "icon": "./assets/game/items_px/item_413.png"
  },
  {
    "id": 450,
    "name": "イシュワルド米",
    "category": "食品",
    "tier": "下級",
    "price": 18,
    "demand": 70,
    "processingDifficulty": 2,
    "processingOutputId": 455,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "細長い米でパサパサしているのが特徴のお米ね。あまり米作には適してないからか、他の地域では食されていないみたい。",
    "icon": "./assets/game/items_px/item_450.png"
  },
  {
    "id": 455,
    "name": "焼き飯",
    "category": "食品",
    "tier": "下級",
    "price": 48,
    "demand": 65,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "米を焼いて作ったご飯よ。こんがり焼けていておいしそうね。",
    "icon": "./assets/game/items_px/item_455.png"
  },
  {
    "id": 460,
    "name": "ティコのおむすび",
    "category": "食品",
    "tier": "下級",
    "price": 50,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "私が愛情た～っぷりとかけて作ったおむすびよ。とってもおいしいから是非食べてみてね。",
    "icon": "./assets/game/items_px/item_460.png"
  },
  {
    "id": 465,
    "name": "プチピーナッツ",
    "category": "食品",
    "tier": "下級",
    "price": 6,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "小さいピーナッツね。子供のおやつとして家庭では利用されているわ。",
    "icon": "./assets/game/items_px/item_465.png"
  },
  {
    "id": 467,
    "name": "小さな青リンゴ",
    "category": "食品",
    "tier": "下級",
    "price": 6,
    "demand": 75,
    "processingDifficulty": 1,
    "processingOutputId": 468,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの木々になる小さなリンゴね。一口サイズのおいしいリンゴは、おやつとしても愛されている果物よ。",
    "icon": "./assets/game/items_px/item_467.png"
  },
  {
    "id": 468,
    "name": "青リンゴジャム",
    "category": "食品",
    "tier": "下級",
    "price": 19,
    "demand": 60,
    "processingDifficulty": 2,
    "processingOutputId": 469,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "小さな青リンゴをつぶし、ジャムにしたものよ。価格が安いことからか、一般家庭に多く見られるわね。",
    "icon": "./assets/game/items_px/item_468.png"
  },
  {
    "id": 469,
    "name": "高価な青リンゴジャム",
    "category": "食品",
    "tier": "上級",
    "price": 120,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "青リンゴジャムの入れ物を高価なものにしただけなんだけど…お金持ちはこっちのジャムを買っていくわ。",
    "icon": "./assets/game/items_px/item_469.png"
  },
  {
    "id": 470,
    "name": "イシュワルドトマト",
    "category": "食品",
    "tier": "下級",
    "price": 42,
    "demand": 65,
    "processingDifficulty": 3,
    "processingOutputId": 471,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "真っ赤で甘酸っぱいイシュワルド産のトマト。イシュワルドではトマトはおやつとしても食べられているわよ。",
    "icon": "./assets/game/items_px/item_470.png"
  },
  {
    "id": 471,
    "name": "イシュワルドトマトジャム",
    "category": "食品",
    "tier": "下級",
    "price": 272,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "多くの人に愛されているトマトをジャムにしたものなんだけど、やっぱりトマトをジャムにしても、あまりおいしくないかもね…",
    "icon": "./assets/game/items_px/item_471.png"
  },
  {
    "id": 475,
    "name": "イシュワルドレタス",
    "category": "食品",
    "tier": "下級",
    "price": 65,
    "demand": 50,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "丸い形をしたイシュワルド産のレタスよ。代表的な野菜の１つね。",
    "icon": "./assets/game/items_px/item_475.png"
  },
  {
    "id": 478,
    "name": "イシュワルドレモン",
    "category": "食品",
    "tier": "下級",
    "price": 86,
    "demand": 75,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "黄緑色をしたイシュワルド産のレモンよ。他の地域のレモンよりも酸っぱいのが特徴ね。",
    "icon": "./assets/game/items_px/item_478.png"
  },
  {
    "id": 480,
    "name": "夏蜜柑",
    "category": "食品",
    "tier": "下級",
    "price": 40,
    "demand": 80,
    "processingDifficulty": 1,
    "processingOutputId": 491,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの木々になるオレンジよ。比較的収穫もしやすく利益もあがりやすい果物のひとつね。",
    "icon": "./assets/game/items_px/item_480.png"
  },
  {
    "id": 482,
    "name": "ファシミアンチェリー",
    "category": "食品",
    "tier": "下級",
    "price": 51,
    "demand": 70,
    "processingDifficulty": 3,
    "processingOutputId": 483,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "ファシミアの風を受けて育った青色のさくらんぼよ。甘酸っぱくておいしいわ。",
    "icon": "./assets/game/items_px/item_482.png"
  },
  {
    "id": 483,
    "name": "ファシミアンチェリーソース",
    "category": "食品",
    "tier": "下級",
    "price": 192,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "ファシミアンチェリーをジャムにしたもの。パンに塗って食べたり、ビスケットに塗ったりして食べるポピュラーなジャムね。",
    "icon": "./assets/game/items_px/item_483.png"
  },
  {
    "id": 485,
    "name": "メロウの野苺",
    "category": "食品",
    "tier": "下級",
    "price": 55,
    "demand": 85,
    "processingDifficulty": 2,
    "processingOutputId": 491,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森にだけ育つ紫色の苺よ。イシュワルドでは消費の多い食べ物のひとつね。",
    "icon": "./assets/game/items_px/item_485.png"
  },
  {
    "id": 486,
    "name": "イチゴジャム",
    "category": "食品",
    "tier": "下級",
    "price": 180,
    "demand": 50,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの野苺をジャムにしたものよ。とっても甘いからパンなんかに塗って食べるのに最適ね。",
    "icon": "./assets/game/items_px/item_486.png"
  },
  {
    "id": 487,
    "name": "グリーンオレンジ",
    "category": "食品",
    "tier": "下級",
    "price": 60,
    "demand": 90,
    "processingDifficulty": 3,
    "processingOutputId": 491,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの木々になる緑色のオレンジね。需要が高く人気の果物よ。",
    "icon": "./assets/game/items_px/item_487.png"
  },
  {
    "id": 488,
    "name": "グリーンオレンジジャム",
    "category": "食品",
    "tier": "下級",
    "price": 140,
    "demand": 75,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "グリーンオレンジをジャムにしたものね。ジャムの中でも人気の高い商品よ。",
    "icon": "./assets/game/items_px/item_488.png"
  },
  {
    "id": 490,
    "name": "ベジタリアンドリンク",
    "category": "食品",
    "tier": "下級",
    "price": 198,
    "demand": 65,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "野菜ジュースよ。野菜嫌いな私でもおいしく飲むことができるわ。うふふ。",
    "icon": "./assets/game/items_px/item_490.png"
  },
  {
    "id": 491,
    "name": "フルーツドリンク",
    "category": "食品",
    "tier": "下級",
    "price": 100,
    "demand": 75,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "果物ジュースよ。食事中から遠足まで、幅広く愛されている商品ね。",
    "icon": "./assets/game/items_px/item_491.png"
  },
  {
    "id": 500,
    "name": "イシュワルド海水",
    "category": "食品",
    "tier": "下級",
    "price": 5,
    "demand": 35,
    "processingDifficulty": 1,
    "processingOutputId": 501,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの大海の水よ。当たり前だけど、とってもしょっぱいわ。",
    "icon": "./assets/game/items_px/item_500.png"
  },
  {
    "id": 501,
    "name": "イシュワルド塩",
    "category": "食品",
    "tier": "下級",
    "price": 40,
    "demand": 85,
    "processingDifficulty": 4,
    "processingOutputId": 502,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの大海から取れた塩よ。街の人に広く愛されている素材ね。",
    "icon": "./assets/game/items_px/item_501.png"
  },
  {
    "id": 502,
    "name": "高価なイシュワルド塩",
    "category": "食品",
    "tier": "上級",
    "price": 320,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "特別な手法で取れた塩はこれ。値段もちょっぴり張るけど、味は確かね。",
    "icon": "./assets/game/items_px/item_502.png"
  },
  {
    "id": 510,
    "name": "イシュワルドの卵",
    "category": "食品",
    "tier": "下級",
    "price": 25,
    "demand": 40,
    "processingDifficulty": 1,
    "processingOutputId": 520,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの鶏から生まれた卵ね。",
    "icon": "./assets/game/items_px/item_510.png"
  },
  {
    "id": 520,
    "name": "イシュワルドの温泉卵",
    "category": "食品",
    "tier": "下級",
    "price": 60,
    "demand": 30,
    "processingDifficulty": 2,
    "processingOutputId": 522,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの卵を、観光土産っぽくしたものよ。",
    "icon": "./assets/game/items_px/item_520.png"
  },
  {
    "id": 522,
    "name": "イシュワルドプリン",
    "category": "食品",
    "tier": "下級",
    "price": 152,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "子供に人気の甘いおやつね。個人的にカラメルがなければもっとおいしいと思うんだけど…",
    "icon": "./assets/game/items_px/item_522.png"
  },
  {
    "id": 560,
    "name": "イシュワルドミルク",
    "category": "食品",
    "tier": "中級",
    "price": 30,
    "demand": 80,
    "processingDifficulty": 1,
    "processingOutputId": 570,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの牛から摂れたミルクよ。とっても新鮮で健康的な牛乳はおいしいわね。",
    "icon": "./assets/game/items_px/item_560.png"
  },
  {
    "id": 570,
    "name": "イシュワルドヨーグルト",
    "category": "食品",
    "tier": "中級",
    "price": 100,
    "demand": 60,
    "processingDifficulty": 4,
    "processingOutputId": 580,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドヨーグルトはミルクから作られた健康食品ね。美容にいいことからか女性にも人気。クリーミーな味が客を虜にするわ。",
    "icon": "./assets/game/items_px/item_570.png"
  },
  {
    "id": 580,
    "name": "イシュワルドチーズ",
    "category": "食品",
    "tier": "上級",
    "price": 300,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルド産のチーズよ。ちょっと高価な物だから一般的にはあまり普及してないのだけど、お金持ちの健康食品の一つよね。",
    "icon": "./assets/game/items_px/item_580.png"
  },
  {
    "id": 600,
    "name": "夏魚",
    "category": "食品",
    "tier": "下級",
    "price": 5,
    "demand": 95,
    "processingDifficulty": 1,
    "processingOutputId": 601,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの大海で取れる小魚よ。でも、その中身には、ものすごい栄養が詰まっている庶民のお魚ね。",
    "icon": "./assets/game/items_px/item_600.png"
  },
  {
    "id": 601,
    "name": "夏魚定食",
    "category": "食品",
    "tier": "下級",
    "price": 22,
    "demand": 90,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "働く男の定番定食。今日も一日夏魚定食で元気モリモリ…ね。イシュワルド中の定食屋にある基本メニューよ。",
    "icon": "./assets/game/items_px/item_601.png"
  },
  {
    "id": 605,
    "name": "河童海老",
    "category": "食品",
    "tier": "下級",
    "price": 18,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの大海で取れる海老ね。…私は、ちょっと海老が苦手だから、加工は勘弁よ。",
    "icon": "./assets/game/items_px/item_605.png"
  },
  {
    "id": 610,
    "name": "イシュワルドタコ",
    "category": "食品",
    "tier": "下級",
    "price": 10,
    "demand": 65,
    "processingDifficulty": 1,
    "processingOutputId": 611,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの大海で獲れた大タコよ。食材として広く利用されているわね。",
    "icon": "./assets/game/items_px/item_610.png"
  },
  {
    "id": 611,
    "name": "イシュワルドタコ焼き",
    "category": "食品",
    "tier": "下級",
    "price": 67,
    "demand": 80,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "タコを利用して作ったおやつね。子供から大人まで人気の商品、ほかほかタコ焼き８個入り。",
    "icon": "./assets/game/items_px/item_611.png"
  },
  {
    "id": 630,
    "name": "メロウ水",
    "category": "食品",
    "tier": "下級",
    "price": 16,
    "demand": 80,
    "processingDifficulty": 3,
    "processingOutputId": 631,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森の小川から汲んできた水よ。イシュワルド水よりもミネラルが多いので愛好者は多いわ。",
    "icon": "./assets/game/items_px/item_630.png"
  },
  {
    "id": 631,
    "name": "メロウ純水",
    "category": "食品",
    "tier": "下級",
    "price": 68,
    "demand": 80,
    "processingDifficulty": 6,
    "processingOutputId": 632,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの水より、もぅ１ランク質の良い水ね。",
    "icon": "./assets/game/items_px/item_631.png"
  },
  {
    "id": 632,
    "name": "メロウ酒",
    "category": "食品",
    "tier": "下級",
    "price": 366,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 4,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "メロウ純水から作られた低アルコールのお酒よ。若い女の子なんかに人気みたいだけど、私には軽すぎてあわないわね。",
    "icon": "./assets/game/items_px/item_632.png"
  },
  {
    "id": 635,
    "name": "メロウの甘栗",
    "category": "食品",
    "tier": "下級",
    "price": 36,
    "demand": 50,
    "processingDifficulty": 2,
    "processingOutputId": 636,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森で取れる一般的な栗よ。この近くじゃ、ここでしか栗は取れないのよねぇ。",
    "icon": "./assets/game/items_px/item_635.png"
  },
  {
    "id": 636,
    "name": "焼き甘栗",
    "category": "食品",
    "tier": "下級",
    "price": 206,
    "demand": 60,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの甘栗を焼いて調理したものよ。なかなかいける味だわ。",
    "icon": "./assets/game/items_px/item_636.png"
  },
  {
    "id": 640,
    "name": "アルハン茸",
    "category": "食品",
    "tier": "下級",
    "price": 58,
    "demand": 80,
    "processingDifficulty": 3,
    "processingOutputId": 641,
    "attrs": {
      "medicine": 1,
      "food": 2,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "アルハン山地で取れる健康的な茸ね。街の年寄りに人気があるみたい。",
    "icon": "./assets/game/items_px/item_640.png"
  },
  {
    "id": 641,
    "name": "アルハン茸汁",
    "category": "食品",
    "tier": "中級",
    "price": 279,
    "demand": 85,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 1,
      "food": 3,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "アルハン茸を入れて作った味噌汁よ。茸のヌメヌメ感と素朴な味噌汁が絶妙なハーモニーを奏でるわ。",
    "icon": "./assets/game/items_px/item_641.png"
  },
  {
    "id": 645,
    "name": "アルハン山菜",
    "category": "食品",
    "tier": "下級",
    "price": 100,
    "demand": 55,
    "processingDifficulty": 4,
    "processingOutputId": 646,
    "attrs": {
      "medicine": 2,
      "food": 2,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "アルハン山地で取れる高栄養な山菜よ。健康食品として街の人に親しまれているみたいね。",
    "icon": "./assets/game/items_px/item_645.png"
  },
  {
    "id": 646,
    "name": "アルハン山菜健康定食",
    "category": "食品",
    "tier": "中級",
    "price": 490,
    "demand": 90,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 2,
      "food": 3,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "アルハン山菜をベースにした健康定食。とっても身体にいいけど、なんか爺臭いわ…私は嫌い。",
    "icon": "./assets/game/items_px/item_646.png"
  },
  {
    "id": 650,
    "name": "ワイバーンの卵",
    "category": "食品",
    "tier": "上級",
    "price": 89,
    "demand": 55,
    "processingDifficulty": 4,
    "processingOutputId": 651,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "翼竜ワイバーンが産み落とした卵ね。人間の頭ほどの大きさを持つ巨大卵よ。",
    "icon": "./assets/game/items_px/item_650.png"
  },
  {
    "id": 651,
    "name": "ワイバーンの卵焼き",
    "category": "食品",
    "tier": "上級",
    "price": 519,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "翼竜ワイバーンの卵をゴージャスに卵焼きにしてみました。なんちゃってね。",
    "icon": "./assets/game/items_px/item_651.png"
  },
  {
    "id": 670,
    "name": "妖精の蜜",
    "category": "食品",
    "tier": "上級",
    "price": 235,
    "demand": 45,
    "processingDifficulty": 7,
    "processingOutputId": 671,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "フェアリーが作った特製の蜜よ。透き通ったその透明の蜜は、なんとも言えぬ美味ってわけ。",
    "icon": "./assets/game/items_px/item_670.png"
  },
  {
    "id": 671,
    "name": "天使の蜜",
    "category": "食品",
    "tier": "上級",
    "price": 1222,
    "demand": 45,
    "processingDifficulty": 8,
    "processingOutputId": 672,
    "attrs": {
      "medicine": 0,
      "food": 4,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "妖精の蜜の中でも特に優れた蜜がこの天使の蜜ね。上流階級の家庭料理にも使われたりしているわ。",
    "icon": "./assets/game/items_px/item_671.png"
  },
  {
    "id": 672,
    "name": "精霊の蜜",
    "category": "食品",
    "tier": "上級",
    "price": 2950,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 5,
      "life": 2,
      "specialty": 2
    },
    "usable": false,
    "description": "最高級の蜜ね。何か特別な催しのある時なんかに縁起物として利用されたりもするわ。",
    "icon": "./assets/game/items_px/item_672.png"
  },
  {
    "id": 680,
    "name": "神木の朝露",
    "category": "食品",
    "tier": "上級",
    "price": 240,
    "demand": 65,
    "processingDifficulty": 8,
    "processingOutputId": 681,
    "attrs": {
      "medicine": 1,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "神が宿るとされる樹木から取れた露。まったくの不純物を持ち合わせない超純正の水ってとこかしら。",
    "icon": "./assets/game/items_px/item_680.png"
  },
  {
    "id": 681,
    "name": "聖廃物",
    "category": "食品",
    "tier": "下級",
    "price": 10,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "よ～するに汚れたゴミ。さっさと捨てましょう。",
    "icon": "./assets/game/items_px/item_681.png"
  },
  {
    "id": 682,
    "name": "神酒ジギタリス",
    "category": "食品",
    "tier": "上級",
    "price": 3832,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 4,
      "food": 5,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "伝説のアイテムのひとつね。一口飲めばどんな酒豪でもたちまちに酔いが廻る高アルコールのお酒よ。子供は危険だから絶対に飲んじゃ駄目。",
    "icon": "./assets/game/items_px/item_682.png"
  },
  {
    "id": 700,
    "name": "仙豆",
    "category": "食品",
    "tier": "上級",
    "price": 300,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 1,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "１粒食べるとゆうに１０日間は飢えをしのげるありがたい豆だそうよ。オマケに怪我まで治しちゃうんだから、仙人ってやつは凄いわねぇ…",
    "icon": "./assets/game/items_px/item_700.png"
  },
  {
    "id": 710,
    "name": "鴨牛のお肉",
    "category": "食品",
    "tier": "上級",
    "price": 100,
    "demand": 1,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "フィル君が大好きな食べ物ね。田舎じゃ漁業ばっかりだから、滅多に牛のお肉は食べられなかったそうよ。",
    "icon": "./assets/game/items_px/item_710.png"
  },
  {
    "id": 715,
    "name": "シオのおやつ",
    "category": "食品",
    "tier": "下級",
    "price": 100,
    "demand": 1,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "シオちゃんが大好きな動物型ビスケットよ。ラクダの形をしたやつは特にシオちゃんお気に入り。",
    "icon": "./assets/game/items_px/item_715.png"
  },
  {
    "id": 720,
    "name": "魔法の果実",
    "category": "食品",
    "tier": "下級",
    "price": 500,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "甘い香りが店内から店外へ。その香りに誘われ、客が私のお店にやってくるってわけ。",
    "icon": "./assets/game/items_px/item_720.png"
  },
  {
    "id": 730,
    "name": "ヤヨイの果物種",
    "category": "食品",
    "tier": "上級",
    "price": 188,
    "demand": 55,
    "processingDifficulty": 6,
    "processingOutputId": 731,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "果物を作るための種よ。この種からできる果物は、とてもおいしそうな気がするわ。",
    "icon": "./assets/game/items_px/item_730.png"
  },
  {
    "id": 731,
    "name": "ヤヨイの果物苗",
    "category": "食品",
    "tier": "上級",
    "price": 502,
    "demand": 45,
    "processingDifficulty": 7,
    "processingOutputId": 732,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "種が育ち、苗になった物がこれ。もっと育てれば樹になるわね。",
    "icon": "./assets/game/items_px/item_731.png"
  },
  {
    "id": 732,
    "name": "ヤヨイの果物樹",
    "category": "食品",
    "tier": "上級",
    "price": 1057,
    "demand": 35,
    "processingDifficulty": 8,
    "processingOutputId": 733,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "果物苗が育った物が果物樹よ。実をつける日も遠くないわね。",
    "icon": "./assets/game/items_px/item_732.png"
  },
  {
    "id": 733,
    "name": "ヤヨイフルーツ",
    "category": "食品",
    "tier": "上級",
    "price": 5200,
    "demand": 25,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 5,
      "life": 0,
      "specialty": 0
    },
    "usable": false,
    "description": "ヤヨイちゃん自家製の果物よ。とっても甘く香りのいいこのフルーツは、まさに果物の王様ね。",
    "icon": "./assets/game/items_px/item_733.png"
  },
  {
    "id": 750,
    "name": "蝋燭",
    "category": "生活用品",
    "tier": "下級",
    "price": 25,
    "demand": 65,
    "processingDifficulty": 2,
    "processingOutputId": 760,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "電気の通っていない家では、この蝋燭で夜を過ごすのが日常よ。",
    "icon": "./assets/game/items_px/item_750.png"
  },
  {
    "id": 760,
    "name": "ランプ",
    "category": "生活用品",
    "tier": "下級",
    "price": 45,
    "demand": 90,
    "processingDifficulty": 5,
    "processingOutputId": 770,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "石油を入れた器に火をともす芯をさし、周囲をガラスの火屋でおおったもの。どの家庭にも１つはある、基本的な家庭用具ね。",
    "icon": "./assets/game/items_px/item_760.png"
  },
  {
    "id": 770,
    "name": "高価なランプ",
    "category": "生活用品",
    "tier": "上級",
    "price": 420,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "ランプの入れ物を高価なものにかえたものよ。もっともお金持ちはランプなんかあまり買わないんだけどね。",
    "icon": "./assets/game/items_px/item_770.png"
  },
  {
    "id": 780,
    "name": "イシュワルドの便箋",
    "category": "生活用品",
    "tier": "下級",
    "price": 10,
    "demand": 90,
    "processingDifficulty": 1,
    "processingOutputId": 781,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドで使用されている白い便箋よ。フィル君たちに手紙を送る時、私も利用しているわ。",
    "icon": "./assets/game/items_px/item_780.png"
  },
  {
    "id": 781,
    "name": "旅人のメモ帳",
    "category": "生活用品",
    "tier": "下級",
    "price": 38,
    "demand": 65,
    "processingDifficulty": 2,
    "processingOutputId": 782,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "小さなサイズの手帳よ。旅人が冒険中、メモをとる時に使用するための商品ね。",
    "icon": "./assets/game/items_px/item_781.png"
  },
  {
    "id": 782,
    "name": "旅人の日記",
    "category": "生活用品",
    "tier": "下級",
    "price": 120,
    "demand": 50,
    "processingDifficulty": 4,
    "processingOutputId": 783,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "いわゆる日記帳よ。旅人が自らの軌跡を残すため、日々書き綴る日記帳。私は日記なんて面倒なものつけないけどね…",
    "icon": "./assets/game/items_px/item_782.png"
  },
  {
    "id": 783,
    "name": "旅人の本",
    "category": "生活用品",
    "tier": "中級",
    "price": 420,
    "demand": 45,
    "processingDifficulty": 5,
    "processingOutputId": 784,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "旅人の知恵が詰め込まれた本よ。冒険者御用達のマニュアルってところかしら？",
    "icon": "./assets/game/items_px/item_783.png"
  },
  {
    "id": 784,
    "name": "旅人放浪記",
    "category": "生活用品",
    "tier": "上級",
    "price": 980,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "著名な旅人が記した冒険記録よ。本当に世界ってやつは広いわねぇ。",
    "icon": "./assets/game/items_px/item_784.png"
  },
  {
    "id": 800,
    "name": "煙草",
    "category": "生活用品",
    "tier": "下級",
    "price": 37,
    "demand": 40,
    "processingDifficulty": 2,
    "processingOutputId": 810,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "大人の味、タバコね。食後の一服、目覚めの一服、就寝前の一服…あぁ…たまらないわ。",
    "icon": "./assets/game/items_px/item_800.png"
  },
  {
    "id": 810,
    "name": "葉巻",
    "category": "生活用品",
    "tier": "下級",
    "price": 110,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "煙草よりも少しだけ高級感を出した物よ。値段が高いから、あまり需要はないみたい。私も煙草派ね。",
    "icon": "./assets/game/items_px/item_810.png"
  },
  {
    "id": 840,
    "name": "カナンの花",
    "category": "生活用品",
    "tier": "下級",
    "price": 16,
    "demand": 50,
    "processingDifficulty": 1,
    "processingOutputId": 842,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "紫色の香りのいいお花。イシュワルドではよく見かけるポピュラーなお花ね。",
    "icon": "./assets/game/items_px/item_840.png"
  },
  {
    "id": 842,
    "name": "カナンの香水",
    "category": "生活用品",
    "tier": "下級",
    "price": 60,
    "demand": 40,
    "processingDifficulty": 3,
    "processingOutputId": 845,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "カナンの花を香水にしたものね。甘い香りがする女性向けの香水よ。",
    "icon": "./assets/game/items_px/item_842.png"
  },
  {
    "id": 845,
    "name": "魔よけの香水",
    "category": "生活用品",
    "tier": "下級",
    "price": 280,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 1
    },
    "usable": true,
    "description": "香水に魔よけのおまじないを施した神聖品ね。魔物を遠ざける匂いの香水よ。",
    "icon": "./assets/game/items_px/item_845.png"
  },
  {
    "id": 900,
    "name": "イシュワルドの枝",
    "category": "生活用品",
    "tier": "下級",
    "price": 9,
    "demand": 40,
    "processingDifficulty": 1,
    "processingOutputId": 901,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドに生えている木々の枝よ。これといった特徴のない普通の枝ね。",
    "icon": "./assets/game/items_px/item_900.png"
  },
  {
    "id": 901,
    "name": "木の剣",
    "category": "生活用品",
    "tier": "下級",
    "price": 62,
    "demand": 25,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": true,
    "description": "木で作られた剣ね。斬れ味はほとんどないし、まぁ、ちょっとしたオモチャや飾り物ってかんじかしら。",
    "icon": "./assets/game/items_px/item_901.png"
  },
  {
    "id": 902,
    "name": "木の杖",
    "category": "生活用品",
    "tier": "下級",
    "price": 45,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "年寄りが愛用している杖よ。",
    "icon": "./assets/game/items_px/item_902.png"
  },
  {
    "id": 905,
    "name": "アルローネの花",
    "category": "生活用品",
    "tier": "下級",
    "price": 28,
    "demand": 40,
    "processingDifficulty": 3,
    "processingOutputId": 906,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドによく咲く赤やピンク、青色等の花よ。実は食べることもできるのよね。",
    "icon": "./assets/game/items_px/item_905.png"
  },
  {
    "id": 906,
    "name": "アルローネの花飾り",
    "category": "生活用品",
    "tier": "上級",
    "price": 168,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "綺麗なアルローネの花から作った花飾りね。ちょっとした催しに付けていく女性も多いわ。",
    "icon": "./assets/game/items_px/item_906.png"
  },
  {
    "id": 930,
    "name": "ファシミアの土",
    "category": "生活用品",
    "tier": "下級",
    "price": 25,
    "demand": 25,
    "processingDifficulty": 2,
    "processingOutputId": 931,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "ファシミア平原の質の良い土ね。イシュワルドではこの土を使って様々な日用品を作っているわ。",
    "icon": "./assets/game/items_px/item_930.png"
  },
  {
    "id": 931,
    "name": "ファシミアのお茶碗",
    "category": "生活用品",
    "tier": "下級",
    "price": 90,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "どこの家庭にもあるポピュラーなお茶碗よ。",
    "icon": "./assets/game/items_px/item_931.png"
  },
  {
    "id": 932,
    "name": "ファシミアのお皿",
    "category": "生活用品",
    "tier": "下級",
    "price": 100,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "どこの家庭にもあるポピュラーなお皿よ。",
    "icon": "./assets/game/items_px/item_932.png"
  },
  {
    "id": 933,
    "name": "ファシミアのお箸",
    "category": "生活用品",
    "tier": "中級",
    "price": 66,
    "demand": 85,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "どこの家庭にもあるポピュラーなお箸よ。",
    "icon": "./assets/game/items_px/item_933.png"
  },
  {
    "id": 1000,
    "name": "銅",
    "category": "生活用品",
    "tier": "下級",
    "price": 32,
    "demand": 20,
    "processingDifficulty": 2,
    "processingOutputId": 1001,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "自然銅や輝銅鉱などとして産出する光沢のある赤色の金属ね。貨幣なんかにも使われているし、用途の広い鉱物かしら。",
    "icon": "./assets/game/items_px/item_1000.png"
  },
  {
    "id": 1001,
    "name": "銅の剣",
    "category": "生活用品",
    "tier": "下級",
    "price": 118,
    "demand": 60,
    "processingDifficulty": 4,
    "processingOutputId": 1002,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": true,
    "description": "銅から作られた質素な武器の一つね。相手を斬る、というよりも叩く、という使い方のほうが正解かもね。",
    "icon": "./assets/game/items_px/item_1001.png"
  },
  {
    "id": 1002,
    "name": "青銅の剣",
    "category": "生活用品",
    "tier": "中級",
    "price": 333,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": true,
    "description": "銅の剣よりも斬れ味の鋭い剣ね。駆け出しの冒険者の基本装備の一つだわ。",
    "icon": "./assets/game/items_px/item_1002.png"
  },
  {
    "id": 1010,
    "name": "鉄",
    "category": "生活用品",
    "tier": "下級",
    "price": 180,
    "demand": 15,
    "processingDifficulty": 4,
    "processingOutputId": 1011,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "世界に最も多い鉱物のひとつよ。空気中では錆びやすく強磁性を持つ物質ね。",
    "icon": "./assets/game/items_px/item_1010.png"
  },
  {
    "id": 1011,
    "name": "鉄の剣",
    "category": "生活用品",
    "tier": "中級",
    "price": 360,
    "demand": 70,
    "processingDifficulty": 6,
    "processingOutputId": 1012,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": true,
    "description": "鉄から作られた多くの冒険者・衛兵・騎士に使われているポピュラーな装備品よ。ちょっと重いから女性には利用されないみたい。",
    "icon": "./assets/game/items_px/item_1011.png"
  },
  {
    "id": 1012,
    "name": "鋼鉄の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 1120,
    "demand": 45,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": true,
    "description": "鉄の剣の強度をより磐石にした剣よ。斬れ味もあるのだけど、鉄よりも重いから、あまり利用している人はいないみたい。",
    "icon": "./assets/game/items_px/item_1012.png"
  },
  {
    "id": 1020,
    "name": "銀",
    "category": "生活用品",
    "tier": "上級",
    "price": 500,
    "demand": 10,
    "processingDifficulty": 6,
    "processingOutputId": 1021,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "自然銀・輝銀鉱などとして産出される貴金属のひとつよ。電気・熱の伝導性は金属中最大で希少価値の高い鉱物だわ。",
    "icon": "./assets/game/items_px/item_1020.png"
  },
  {
    "id": 1021,
    "name": "銀の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 1320,
    "demand": 35,
    "processingDifficulty": 7,
    "processingOutputId": 1022,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 4,
      "specialty": 0
    },
    "usable": true,
    "description": "銀から作られた軽く斬れ味の鋭い剣よ。ちょっと値段が高いのが難点ねぇ。",
    "icon": "./assets/game/items_px/item_1021.png"
  },
  {
    "id": 1022,
    "name": "白銀の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 3400,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 0
    },
    "usable": true,
    "description": "銀の剣よりも、より軽く美しく作られた女性向けの剣ね。武器としても部屋のオブジェとしても利用されているわ。",
    "icon": "./assets/game/items_px/item_1022.png"
  },
  {
    "id": 1030,
    "name": "見習錬金術師の錬成破片",
    "category": "生活用品",
    "tier": "上級",
    "price": 50,
    "demand": 20,
    "processingDifficulty": 3,
    "processingOutputId": 1031,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "ルヴェル君の作った駄作。私が協力してあげないとなんにも出来ない男なんだから…",
    "icon": "./assets/game/items_px/item_1030.png"
  },
  {
    "id": 1031,
    "name": "見習錬金術師の錬成塊",
    "category": "生活用品",
    "tier": "上級",
    "price": 160,
    "demand": 20,
    "processingDifficulty": 4,
    "processingOutputId": 1032,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "ルヴェル君の作った駄作。見る目のない客は買っていってくれるでしょうけど…",
    "icon": "./assets/game/items_px/item_1031.png"
  },
  {
    "id": 1032,
    "name": "錬金術師の錬成破片",
    "category": "生活用品",
    "tier": "上級",
    "price": 580,
    "demand": 35,
    "processingDifficulty": 5,
    "processingOutputId": 1033,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "錬金術によって作られた鉄や銀よりも硬い硬物質の破片ね。",
    "icon": "./assets/game/items_px/item_1032.png"
  },
  {
    "id": 1033,
    "name": "錬金術師の錬成塊",
    "category": "生活用品",
    "tier": "上級",
    "price": 1532,
    "demand": 30,
    "processingDifficulty": 6,
    "processingOutputId": 1034,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "錬金術によって作られた鉄や銀よりも硬い硬物質ね。",
    "icon": "./assets/game/items_px/item_1033.png"
  },
  {
    "id": 1034,
    "name": "賢者の欠片",
    "category": "生活用品",
    "tier": "上級",
    "price": 2700,
    "demand": 30,
    "processingDifficulty": 7,
    "processingOutputId": 1035,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 4,
      "specialty": 0
    },
    "usable": false,
    "description": "不思議な光を放つ、石の欠片ね。",
    "icon": "./assets/game/items_px/item_1034.png"
  },
  {
    "id": 1035,
    "name": "賢者の石",
    "category": "生活用品",
    "tier": "上級",
    "price": 4300,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 2
    },
    "usable": false,
    "description": "不思議な光を放つ丸い石。持つ人によってその色が変わる大変珍しい宝石よ。",
    "icon": "./assets/game/items_px/item_1035.png"
  },
  {
    "id": 1050,
    "name": "ドライアドの樹",
    "category": "生活用品",
    "tier": "下級",
    "price": 13,
    "demand": 25,
    "processingDifficulty": 3,
    "processingOutputId": 1051,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森の大木から取れる緑色の太めの枝ね。",
    "icon": "./assets/game/items_px/item_1050.png"
  },
  {
    "id": 1051,
    "name": "ヴァルキリーボーガン",
    "category": "生活用品",
    "tier": "中級",
    "price": 263,
    "demand": 35,
    "processingDifficulty": 5,
    "processingOutputId": 1052,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": true,
    "description": "森の狩りに利用されるポピュラーなボーガンよ。女性にも簡単に扱える軽さも魅力ね。",
    "icon": "./assets/game/items_px/item_1051.png"
  },
  {
    "id": 1052,
    "name": "ハイヴァルキリーボーガン",
    "category": "生活用品",
    "tier": "上級",
    "price": 568,
    "demand": 20,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": true,
    "description": "ヴァルキリーボーガンを、より高精度にしたボーガンよ。狙った獲物は逃がさない、森のスナイパーね。",
    "icon": "./assets/game/items_px/item_1052.png"
  },
  {
    "id": 1060,
    "name": "メロウの大木",
    "category": "生活用品",
    "tier": "下級",
    "price": 72,
    "demand": 40,
    "processingDifficulty": 4,
    "processingOutputId": 1061,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "メロウの森の大木。しっかりした幹からは、優れた家具が作られるわ。",
    "icon": "./assets/game/items_px/item_1060.png"
  },
  {
    "id": 1061,
    "name": "メロウのテーブル",
    "category": "生活用品",
    "tier": "下級",
    "price": 284,
    "demand": 75,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "一般的なテーブルよ。イシュワルドの人たちに広く愛されているわ。",
    "icon": "./assets/game/items_px/item_1061.png"
  },
  {
    "id": 1062,
    "name": "メロウのチェアー",
    "category": "生活用品",
    "tier": "下級",
    "price": 228,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "一般的なイスよ。イシュワルドの人たちに広く愛されているわ。",
    "icon": "./assets/game/items_px/item_1062.png"
  },
  {
    "id": 1070,
    "name": "イフリートの欠片",
    "category": "生活用品",
    "tier": "下級",
    "price": 134,
    "demand": 30,
    "processingDifficulty": 5,
    "processingOutputId": 1071,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "炎の精霊イフリートの身体の一部と言われているわ。とっても高温な物質だから、取り扱いには注意が必要よ。",
    "icon": "./assets/game/items_px/item_1070.png"
  },
  {
    "id": 1071,
    "name": "イフリートの灯",
    "category": "生活用品",
    "tier": "上級",
    "price": 583,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "ランプよりも明るい、画期的なランプがこれ。炎の精霊イフリートの恩恵かしら。",
    "icon": "./assets/game/items_px/item_1071.png"
  },
  {
    "id": 1080,
    "name": "龍の牙",
    "category": "生活用品",
    "tier": "上級",
    "price": 680,
    "demand": 20,
    "processingDifficulty": 7,
    "processingOutputId": 1081,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "幻の巨大生物、ドラゴンの牙よ。鋭いその牙に砕けないものはないとさえ言われている貴重品ね。",
    "icon": "./assets/game/items_px/item_1080.png"
  },
  {
    "id": 1081,
    "name": "龍の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 1888,
    "demand": 15,
    "processingDifficulty": 8,
    "processingOutputId": 1082,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 4,
      "specialty": 0
    },
    "usable": true,
    "description": "龍の牙から作られた龍の鱗をも斬り裂く高品質の剣よ。とっても重いから、バカ力の男にしか扱えないかもね。",
    "icon": "./assets/game/items_px/item_1081.png"
  },
  {
    "id": 1082,
    "name": "神龍の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 4012,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 0
    },
    "usable": true,
    "description": "龍の剣の軽量化に成功した超神力の剣。ありとあらゆる物を斬り裂くことのできる孤高の剣。",
    "icon": "./assets/game/items_px/item_1082.png"
  },
  {
    "id": 1090,
    "name": "アルフレインドの種子",
    "category": "生活用品",
    "tier": "下級",
    "price": 50,
    "demand": 35,
    "processingDifficulty": 3,
    "processingOutputId": 1091,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "樹木を生やすための種ね。",
    "icon": "./assets/game/items_px/item_1090.png"
  },
  {
    "id": 1091,
    "name": "アルフレインドの樹木",
    "category": "生活用品",
    "tier": "上級",
    "price": 821,
    "demand": 40,
    "processingDifficulty": 7,
    "processingOutputId": 1092,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "とっても柔らかい赤色の高級樹木ね。柔らかいから、その使い道は限られている樹よ。",
    "icon": "./assets/game/items_px/item_1091.png"
  },
  {
    "id": 1092,
    "name": "アルフレインドの竪琴",
    "category": "生活用品",
    "tier": "上級",
    "price": 3581,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 4
    },
    "usable": false,
    "description": "有名な詩人アルフレインドが使用していたとされる竪琴。その音色は昔も今も人々を魅了して止まないわ。",
    "icon": "./assets/game/items_px/item_1092.png"
  },
  {
    "id": 1100,
    "name": "イシュワルド毛",
    "category": "生活用品",
    "tier": "下級",
    "price": 68,
    "demand": 70,
    "processingDifficulty": 4,
    "processingOutputId": 1101,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルド羊から取れた毛ね。",
    "icon": "./assets/game/items_px/item_1100.png"
  },
  {
    "id": 1101,
    "name": "イシュワルドコート",
    "category": "生活用品",
    "tier": "上級",
    "price": 480,
    "demand": 50,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 4,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルド毛を利用して作った長めのコート。滅多に寒くならないイシュワルドでもオシャレの１つとしてコートは愛用されているわ。",
    "icon": "./assets/game/items_px/item_1101.png"
  },
  {
    "id": 1105,
    "name": "ファシミア象牙",
    "category": "生活用品",
    "tier": "上級",
    "price": 200,
    "demand": 15,
    "processingDifficulty": 5,
    "processingOutputId": 1106,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "ファシミア象の牙よ。とても高価な物だし、動物愛護団体からは目の敵にされやすい商品ねぇ。",
    "icon": "./assets/game/items_px/item_1105.png"
  },
  {
    "id": 1106,
    "name": "ファシミア麻雀牌",
    "category": "生活用品",
    "tier": "上級",
    "price": 1000,
    "demand": 55,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 3
    },
    "usable": false,
    "description": "ファシミア象牙を利用して作った高級麻雀牌よ。安物の麻雀牌と違って牌と牌の響き方が桁違いにいいわね。",
    "icon": "./assets/game/items_px/item_1106.png"
  },
  {
    "id": 1300,
    "name": "水色のガラス",
    "category": "生活用品",
    "tier": "上級",
    "price": 431,
    "demand": 60,
    "processingDifficulty": 7,
    "processingOutputId": 1301,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "水色をしたガラス。塔内の部屋の窓は、全てこの水色のガラスが使われているの。",
    "icon": "./assets/game/items_px/item_1300.png"
  },
  {
    "id": 1301,
    "name": "青灰色の首飾り",
    "category": "生活用品",
    "tier": "上級",
    "price": 2200,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "女性に人気の高級ブランドアクセサリーね。ガラスが使われているから取り扱いには注意が必要よ。",
    "icon": "./assets/game/items_px/item_1301.png"
  },
  {
    "id": 1310,
    "name": "水色の花",
    "category": "生活用品",
    "tier": "中級",
    "price": 400,
    "demand": 80,
    "processingDifficulty": 8,
    "processingOutputId": 1311,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 0
    },
    "usable": false,
    "description": "カルヴァーンの塔にだけ咲く水色の花。少し風を受け、数枚の花びらが空を舞う、その姿は優美で素敵。",
    "icon": "./assets/game/items_px/item_1310.png"
  },
  {
    "id": 1311,
    "name": "水色の花飾り",
    "category": "生活用品",
    "tier": "上級",
    "price": 2004,
    "demand": 85,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルドの結婚式で花嫁定番の装備品ね。まったく個性ってもんがないのよ。個性ってもんが。",
    "icon": "./assets/game/items_px/item_1311.png"
  },
  {
    "id": 1350,
    "name": "ブラドラドの骨",
    "category": "生活用品",
    "tier": "上級",
    "price": 644,
    "demand": 15,
    "processingDifficulty": 8,
    "processingOutputId": 1351,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "巨龍ブラドラドの骨ね。シオちゃんはブラドラドを倒したって言っていたけど本当かしらねぇ？",
    "icon": "./assets/game/items_px/item_1350.png"
  },
  {
    "id": 1351,
    "name": "ブラドラドの小箱",
    "category": "生活用品",
    "tier": "上級",
    "price": 3323,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": false,
    "description": "ブラドラドの骨で作られた素敵な小箱。小物入れや異性へのプレゼントに最適ね。",
    "icon": "./assets/game/items_px/item_1351.png"
  },
  {
    "id": 1380,
    "name": "首のない藁人形",
    "category": "生活用品",
    "tier": "下級",
    "price": 1000,
    "demand": 5,
    "processingDifficulty": 8,
    "processingOutputId": 1381,
    "attrs": {
      "medicine": 1,
      "food": 1,
      "life": 1,
      "specialty": 1
    },
    "usable": false,
    "description": "誰かが誰かを呪うために使用する藁人形。…ルヴェル君の部屋でも見かけたわね…",
    "icon": "./assets/game/items_px/item_1380.png"
  },
  {
    "id": 1381,
    "name": "首のない泥人形",
    "category": "生活用品",
    "tier": "中級",
    "price": 2000,
    "demand": 5,
    "processingDifficulty": 8,
    "processingOutputId": 1382,
    "attrs": {
      "medicine": 2,
      "food": 2,
      "life": 2,
      "specialty": 2
    },
    "usable": false,
    "description": "藁人形に、より邪力を込めたものがこの泥人形よ。この妖しさがアダルティックでいいわねぇ…",
    "icon": "./assets/game/items_px/item_1381.png"
  },
  {
    "id": 1382,
    "name": "首のない人形",
    "category": "生活用品",
    "tier": "上級",
    "price": 3000,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 3,
      "life": 3,
      "specialty": 3
    },
    "usable": false,
    "description": "相手を呪い殺したい人御用達のオカルトアイテムの最高峰。でも、実は家内安全のお守りにもなるのよ。",
    "icon": "./assets/game/items_px/item_1382.png"
  },
  {
    "id": 1400,
    "name": "水色の晶石",
    "category": "生活用品",
    "tier": "上級",
    "price": 303,
    "demand": 20,
    "processingDifficulty": 6,
    "processingOutputId": 1402,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "カルヴァーンの塔のあちらこちらに落ちている晶石ね。あの塔の建造にはこの晶石も使われたみたい。",
    "icon": "./assets/game/items_px/item_1400.png"
  },
  {
    "id": 1402,
    "name": "晶石の破片",
    "category": "生活用品",
    "tier": "上級",
    "price": 10,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "晶石の破片。…まっ、わかりやすくいえばゴミね。",
    "icon": "./assets/game/items_px/item_1402.png"
  },
  {
    "id": 1404,
    "name": "水色の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 1970,
    "demand": 25,
    "processingDifficulty": 7,
    "processingOutputId": 1402,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 0
    },
    "usable": true,
    "description": "水色をした長剣。見かけに比べ、やたら軽く、女性でも扱うことができる剣だわ。",
    "icon": "./assets/game/items_px/item_1404.png"
  },
  {
    "id": 1406,
    "name": "水色の水晶",
    "category": "生活用品",
    "tier": "上級",
    "price": 2936,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 4,
      "specialty": 0
    },
    "usable": false,
    "description": "水色の水晶。水晶を覗き込めば自分の過去と未来が見えると言われる不思議な水晶。",
    "icon": "./assets/game/items_px/item_1406.png"
  },
  {
    "id": 1408,
    "name": "水晶の剣",
    "category": "生活用品",
    "tier": "上級",
    "price": 4572,
    "demand": 10,
    "processingDifficulty": 8,
    "processingOutputId": 1402,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 0
    },
    "usable": true,
    "description": "水晶で出来た透明の剣。斬れ味抜群。まさに芸術品のような剣ね。",
    "icon": "./assets/game/items_px/item_1408.png"
  },
  {
    "id": 1410,
    "name": "聖剣イシュワルド",
    "category": "生活用品",
    "tier": "上級",
    "price": 8572,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 5,
      "specialty": 5
    },
    "usable": false,
    "description": "伝説のアイテムのひとつね。神がかった斬れ味と綿のような軽さを併せ持つまさに最強の剣よ。",
    "icon": "./assets/game/items_px/item_1410.png"
  },
  {
    "id": 1500,
    "name": "海辺の街の白い砂",
    "category": "名産品",
    "tier": "中級",
    "price": 7,
    "demand": 55,
    "processingDifficulty": 1,
    "processingOutputId": 1501,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた砂ね。サラサラしていて綺麗だわ。",
    "icon": "./assets/game/items_px/item_1500.png"
  },
  {
    "id": 1501,
    "name": "海辺の街の星の砂",
    "category": "名産品",
    "tier": "中級",
    "price": 55,
    "demand": 40,
    "processingDifficulty": 2,
    "processingOutputId": 1502,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた砂。よく見ると砂の形が星の形をしている砂。",
    "icon": "./assets/game/items_px/item_1501.png"
  },
  {
    "id": 1502,
    "name": "海辺の街の青い砂",
    "category": "名産品",
    "tier": "中級",
    "price": 170,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた星の砂に青い着色をしたものよ。海をイメージしているから、青ってわけ。単純かしらね。",
    "icon": "./assets/game/items_px/item_1502.png"
  },
  {
    "id": 1505,
    "name": "海辺の街の小さな貝殻",
    "category": "名産品",
    "tier": "下級",
    "price": 16,
    "demand": 30,
    "processingDifficulty": 1,
    "processingOutputId": 1506,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた貝殻よ。",
    "icon": "./assets/game/items_px/item_1505.png"
  },
  {
    "id": 1506,
    "name": "海辺の街の小さな貝飾り",
    "category": "名産品",
    "tier": "下級",
    "price": 82,
    "demand": 35,
    "processingDifficulty": 3,
    "processingOutputId": 1507,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた貝殻を使って、シャレた首飾りにした商品よ。",
    "icon": "./assets/game/items_px/item_1506.png"
  },
  {
    "id": 1507,
    "name": "海辺の街の小さな波音",
    "category": "名産品",
    "tier": "中級",
    "price": 249,
    "demand": 40,
    "processingDifficulty": 5,
    "processingOutputId": 1508,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた貝殻。耳をあてると波の音が聞こえてくる貝殻。",
    "icon": "./assets/game/items_px/item_1507.png"
  },
  {
    "id": 1508,
    "name": "海辺の街の小さなメロディ",
    "category": "名産品",
    "tier": "中級",
    "price": 402,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "イシュワルドの岬で取れた貝殻。耳をあてると海の音楽が聞こえてくる不思議な貝殻。",
    "icon": "./assets/game/items_px/item_1508.png"
  },
  {
    "id": 1510,
    "name": "海辺の街の青い水",
    "category": "名産品",
    "tier": "下級",
    "price": 18,
    "demand": 45,
    "processingDifficulty": 3,
    "processingOutputId": 1511,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "イシュワルドの大海の水に青色の着色をした観光品よ。部屋のオブジェとして人気ね。",
    "icon": "./assets/game/items_px/item_1510.png"
  },
  {
    "id": 1511,
    "name": "人魚のくちづけ",
    "category": "名産品",
    "tier": "中級",
    "price": 100,
    "demand": 40,
    "processingDifficulty": 5,
    "processingOutputId": 1512,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "イシュワルドの大海の水にピンク色の着色をした観光品よ。入れ物のビンも凝った作りをしているわ。",
    "icon": "./assets/game/items_px/item_1511.png"
  },
  {
    "id": 1512,
    "name": "人魚の贈り物",
    "category": "名産品",
    "tier": "中級",
    "price": 398,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "イシュワルドの大海の水に七色の着色をした観光品よ。とっても綺麗でお土産にはピッタリかもね。",
    "icon": "./assets/game/items_px/item_1512.png"
  },
  {
    "id": 1550,
    "name": "ファシミアの石",
    "category": "名産品",
    "tier": "下級",
    "price": 3,
    "demand": 25,
    "processingDifficulty": 1,
    "processingOutputId": 1551,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "ファシミア平原に転がっている石ころね。特にこれといった特徴はないわ。",
    "icon": "./assets/game/items_px/item_1550.png"
  },
  {
    "id": 1551,
    "name": "ファシミアの綺麗な石",
    "category": "名産品",
    "tier": "中級",
    "price": 80,
    "demand": 35,
    "processingDifficulty": 4,
    "processingOutputId": 1552,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "ファシミア平原に転がっている石ころの中でも丸く、綺麗な石ね。",
    "icon": "./assets/game/items_px/item_1551.png"
  },
  {
    "id": 1552,
    "name": "ファシミアの綺麗な石細工",
    "category": "名産品",
    "tier": "下級",
    "price": 340,
    "demand": 65,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "ファシミアの綺麗な石に紐を通して、首飾りにしたものよ。",
    "icon": "./assets/game/items_px/item_1552.png"
  },
  {
    "id": 1560,
    "name": "ファシミアの風",
    "category": "名産品",
    "tier": "中級",
    "price": 59,
    "demand": 40,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "緑の風が吹く平原ファシミアの空気を缶詰めしたものよ。缶を開ければ透き通ったいい香りが部屋中を包むの。",
    "icon": "./assets/game/items_px/item_1560.png"
  },
  {
    "id": 1600,
    "name": "メロウの石",
    "category": "名産品",
    "tier": "下級",
    "price": 8,
    "demand": 30,
    "processingDifficulty": 2,
    "processingOutputId": 1601,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "メロウの森に落ちていた緑色の石。あまり価値はないわよ。",
    "icon": "./assets/game/items_px/item_1600.png"
  },
  {
    "id": 1601,
    "name": "メロウの綺麗な石",
    "category": "名産品",
    "tier": "中級",
    "price": 122,
    "demand": 40,
    "processingDifficulty": 5,
    "processingOutputId": 1602,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "メロウの森の石を磨いて綺麗にしたものよ。キラキラ光っていて綺麗ね。",
    "icon": "./assets/game/items_px/item_1601.png"
  },
  {
    "id": 1602,
    "name": "メロウの綺麗な石細工",
    "category": "名産品",
    "tier": "上級",
    "price": 436,
    "demand": 70,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "メロウの綺麗な石に紐をつけて、ちょっとしたアクセサリーにしたものがこれね。値段もお手ごろで若い女性に人気のアクセサリーよ。",
    "icon": "./assets/game/items_px/item_1602.png"
  },
  {
    "id": 1610,
    "name": "妖精の涙",
    "category": "名産品",
    "tier": "上級",
    "price": 81,
    "demand": 50,
    "processingDifficulty": 4,
    "processingOutputId": 1611,
    "attrs": {
      "medicine": 0,
      "food": 1,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "フェアリーの流す涙は、実はピリっと辛い香辛料になるの。意外よね。",
    "icon": "./assets/game/items_px/item_1610.png"
  },
  {
    "id": 1611,
    "name": "天使の涙",
    "category": "名産品",
    "tier": "上級",
    "price": 319,
    "demand": 25,
    "processingDifficulty": 7,
    "processingOutputId": 1612,
    "attrs": {
      "medicine": 0,
      "food": 2,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "妖精の涙よりもさらに辛～い香辛料。私は駄目。こんなのいらないわ。",
    "icon": "./assets/game/items_px/item_1611.png"
  },
  {
    "id": 1612,
    "name": "精霊の涙",
    "category": "名産品",
    "tier": "上級",
    "price": 1633,
    "demand": 15,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 3,
      "life": 0,
      "specialty": 4
    },
    "usable": false,
    "description": "最高級の香辛料。ちょっと舐めれば舌も麻痺するほどの辛さよ。暴君、ハバネロもビックリね。",
    "icon": "./assets/game/items_px/item_1612.png"
  },
  {
    "id": 1615,
    "name": "妖精の尾",
    "category": "名産品",
    "tier": "中級",
    "price": 65,
    "demand": 40,
    "processingDifficulty": 3,
    "processingOutputId": 1616,
    "attrs": {
      "medicine": 1,
      "food": 1,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "フェアリーの尾。ちょっとした部屋のオブジェにいいかんじ。また、食べると薬用作用があるみたい。",
    "icon": "./assets/game/items_px/item_1615.png"
  },
  {
    "id": 1616,
    "name": "天使の尾",
    "category": "名産品",
    "tier": "上級",
    "price": 383,
    "demand": 30,
    "processingDifficulty": 7,
    "processingOutputId": 1617,
    "attrs": {
      "medicine": 2,
      "food": 1,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "妖精の尾の中でも、より毛並みの良い物は天使の尾って呼ばれているわけ。",
    "icon": "./assets/game/items_px/item_1616.png"
  },
  {
    "id": 1617,
    "name": "精霊の尾",
    "category": "名産品",
    "tier": "上級",
    "price": 1724,
    "demand": 15,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 3,
      "food": 2,
      "life": 0,
      "specialty": 4
    },
    "usable": false,
    "description": "最高級の尾。精霊の尾で起こした風は、人の血行を良くする作用があると言われているわ。",
    "icon": "./assets/game/items_px/item_1617.png"
  },
  {
    "id": 1650,
    "name": "ユニコーンの角",
    "category": "名産品",
    "tier": "上級",
    "price": 255,
    "demand": 20,
    "processingDifficulty": 5,
    "processingOutputId": 1651,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "神獣ユニコーンの白い角。角なんだけど、先っぽは丸みをおびているから、人に害はなさそうね。",
    "icon": "./assets/game/items_px/item_1650.png"
  },
  {
    "id": 1651,
    "name": "ユニコーンの角笛",
    "category": "名産品",
    "tier": "上級",
    "price": 629,
    "demand": 35,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 4
    },
    "usable": false,
    "description": "神獣ユニコーンから作り上げた角笛よ。とっても不思議な音色を奏でるのは、この角笛だからこそね。",
    "icon": "./assets/game/items_px/item_1651.png"
  },
  {
    "id": 1660,
    "name": "ワイバーンの羽",
    "category": "名産品",
    "tier": "上級",
    "price": 314,
    "demand": 40,
    "processingDifficulty": 6,
    "processingOutputId": 1661,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "翼竜ワイバーンの羽。まだ幼いワイバーンの羽は、しなやかで価値があるとされているわ。",
    "icon": "./assets/game/items_px/item_1660.png"
  },
  {
    "id": 1661,
    "name": "ワイバーンの羽ボウキ",
    "category": "名産品",
    "tier": "上級",
    "price": 1111,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 4
    },
    "usable": false,
    "description": "翼竜ワイバーンから作り上げた羽ボウキ。実用性は皆無なんだけど、高級家具には良く似合う商品ねぇ。",
    "icon": "./assets/game/items_px/item_1661.png"
  },
  {
    "id": 1665,
    "name": "ワイバーンの牙",
    "category": "名産品",
    "tier": "上級",
    "price": 378,
    "demand": 30,
    "processingDifficulty": 7,
    "processingOutputId": 1666,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "翼竜ワイバーンの牙よ。他の生物とは比べものにならないほど鋭利な牙だわ。",
    "icon": "./assets/game/items_px/item_1665.png"
  },
  {
    "id": 1666,
    "name": "ワイバーンソード",
    "category": "名産品",
    "tier": "上級",
    "price": 1792,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 3
    },
    "usable": true,
    "description": "翼竜ワイバーンの牙を加工して作り上げた剣。斬れ味は鋭いのだけれど、この重さはなんとかならないのかしら…",
    "icon": "./assets/game/items_px/item_1666.png"
  },
  {
    "id": 1700,
    "name": "錆びたコイン",
    "category": "名産品",
    "tier": "下級",
    "price": 50,
    "demand": 10,
    "processingDifficulty": 2,
    "processingOutputId": 1701,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "錆びたコイン。汚いコイン…でも磨けば光るかもね？",
    "icon": "./assets/game/items_px/item_1700.png"
  },
  {
    "id": 1701,
    "name": "レッドコイン",
    "category": "名産品",
    "tier": "下級",
    "price": 300,
    "demand": 15,
    "processingDifficulty": 3,
    "processingOutputId": 1702,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "赤色のコインね。カルヴァーンの塔の建設者が趣味で集めていたコインの一つよ。",
    "icon": "./assets/game/items_px/item_1701.png"
  },
  {
    "id": 1702,
    "name": "ブルーコイン",
    "category": "名産品",
    "tier": "中級",
    "price": 572,
    "demand": 20,
    "processingDifficulty": 4,
    "processingOutputId": 1703,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "青色のコインね。赤と青とコインは塔からたくさん見つかる比較的レア度の低いコインかしら。私は興味がないわ。",
    "icon": "./assets/game/items_px/item_1702.png"
  },
  {
    "id": 1703,
    "name": "グリーンコイン",
    "category": "名産品",
    "tier": "中級",
    "price": 1000,
    "demand": 25,
    "processingDifficulty": 5,
    "processingOutputId": 1704,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "緑色のコインね。ちょっとだけ希少価値があるみたい。それでも売値はたかが知れているけど。",
    "icon": "./assets/game/items_px/item_1703.png"
  },
  {
    "id": 1704,
    "name": "シルバーコイン",
    "category": "名産品",
    "tier": "上級",
    "price": 2000,
    "demand": 30,
    "processingDifficulty": 6,
    "processingOutputId": 1705,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "白銀のコインね。希少価値はそこそこなんだけど、綺麗な色をしているからか、好むコレクターも多いみたいよ。",
    "icon": "./assets/game/items_px/item_1704.png"
  },
  {
    "id": 1705,
    "name": "ゴールドコイン",
    "category": "名産品",
    "tier": "上級",
    "price": 3000,
    "demand": 35,
    "processingDifficulty": 7,
    "processingOutputId": 1706,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "金色のコインね。まさに成金の象徴だわ。…まっ、金色なんて中途半端な金持ちが好みそうな色よね。",
    "icon": "./assets/game/items_px/item_1705.png"
  },
  {
    "id": 1706,
    "name": "マナコイン",
    "category": "名産品",
    "tier": "上級",
    "price": 4000,
    "demand": 40,
    "processingDifficulty": 8,
    "processingOutputId": 1707,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 4
    },
    "usable": false,
    "description": "全ての物質の内に存在するというマナ。このコインは、そのマナの力が極めて高いレアなコインよ。",
    "icon": "./assets/game/items_px/item_1706.png"
  },
  {
    "id": 1707,
    "name": "ラヴコイン",
    "category": "名産品",
    "tier": "上級",
    "price": 5000,
    "demand": 50,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 5
    },
    "usable": false,
    "description": "透き通るような桃色のコイン。選ばれた人にしか手に入れることはできないとされるこのコインは人々の憧れね。",
    "icon": "./assets/game/items_px/item_1707.png"
  },
  {
    "id": 1720,
    "name": "悪魔の骨",
    "category": "名産品",
    "tier": "上級",
    "price": 580,
    "demand": 10,
    "processingDifficulty": 7,
    "processingOutputId": 1721,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "紫色をした刺々しい骨ね。魔界に住む悪魔の骨といわれているけど…胡散臭い話よねぇ。",
    "icon": "./assets/game/items_px/item_1720.png"
  },
  {
    "id": 1721,
    "name": "悪魔の杯",
    "category": "名産品",
    "tier": "上級",
    "price": 2641,
    "demand": 15,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 3
    },
    "usable": false,
    "description": "悪魔の骨から作られた杯。昔の人は、この杯で死人の血をすくい飲んでいたらしいわ…あぁ…なにかゾクゾクするわね。",
    "icon": "./assets/game/items_px/item_1721.png"
  },
  {
    "id": 1730,
    "name": "ギャンブルダイス",
    "category": "名産品",
    "tier": "下級",
    "price": 200,
    "demand": 5,
    "processingDifficulty": 8,
    "processingOutputId": 1731,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": true,
    "description": "人生とは自らが切り開く賭けの連続。このサイコロは、そんな人生の縮図のようなものかしら。",
    "icon": "./assets/game/items_px/item_1730.png"
  },
  {
    "id": 1731,
    "name": "イカサマダイス",
    "category": "名産品",
    "tier": "下級",
    "price": 500,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": true,
    "description": "イカサマはバレなきゃイカサマじゃないの。勝つっていうのは、つまり、そ～いうことよね。",
    "icon": "./assets/game/items_px/item_1731.png"
  },
  {
    "id": 1740,
    "name": "死神の角",
    "category": "名産品",
    "tier": "上級",
    "price": 600,
    "demand": 15,
    "processingDifficulty": 8,
    "processingOutputId": 1742,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "赤色に染められたその角は人間の血。魔界からの使者、死神は人を殺めた数だけ角が生えるらしいわ。",
    "icon": "./assets/game/items_px/item_1740.png"
  },
  {
    "id": 1742,
    "name": "魔物の笛",
    "category": "名産品",
    "tier": "上級",
    "price": 1350,
    "demand": 25,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "魔物の笛から奏でるメロディは、人間にとって不快そのもの。それでも魔物は、そのメロディに誘われやってくるみたい。不思議ね。",
    "icon": "./assets/game/items_px/item_1742.png"
  },
  {
    "id": 1744,
    "name": "死神の指輪",
    "category": "名産品",
    "tier": "上級",
    "price": 3870,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "死神が装着していると言われるドクロの指輪ね。彼らは、この指輪を取られると、魔力を失い、息絶えてしまうらしいわ。",
    "icon": "./assets/game/items_px/item_1744.png"
  },
  {
    "id": 1750,
    "name": "カルヴァーンの遺産",
    "category": "名産品",
    "tier": "上級",
    "price": 920,
    "demand": 30,
    "processingDifficulty": 7,
    "processingOutputId": 1751,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 4
    },
    "usable": false,
    "description": "カルヴァーンの塔の建設者が残した大いなる遺産よ。金銀財宝、ありとあらゆる富があの塔には眠っているの。",
    "icon": "./assets/game/items_px/item_1750.png"
  },
  {
    "id": 1751,
    "name": "ガラクタ",
    "category": "名産品",
    "tier": "下級",
    "price": 50,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "なんの役にも立たないルヴェル君のような商品よ。いらないわ。",
    "icon": "./assets/game/items_px/item_1751.png"
  },
  {
    "id": 1752,
    "name": "カルヴァーンの秘宝",
    "category": "名産品",
    "tier": "上級",
    "price": 3366,
    "demand": 40,
    "processingDifficulty": 8,
    "processingOutputId": 1751,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 5
    },
    "usable": false,
    "description": "遺産の中から稀に見つかるカルヴァーンの宝物よ。まったく成金カルヴァーン様はどんな輩だったのかしら。",
    "icon": "./assets/game/items_px/item_1752.png"
  },
  {
    "id": 1755,
    "name": "亡王の冠カルヴァーン",
    "category": "名産品",
    "tier": "上級",
    "price": 7777,
    "demand": 10,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 5
    },
    "usable": false,
    "description": "伝説のアイテムのひとつね。カルヴァーンが愛用していたとされる冠。いたるところに宝石が散りばめられている、下品な冠かもね。",
    "icon": "./assets/game/items_px/item_1755.png"
  },
  {
    "id": 1780,
    "name": "ボーナスチケット",
    "category": "名産品",
    "tier": "下級",
    "price": 1,
    "demand": 1,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": true,
    "description": "いわゆるクジ引き券のことね。",
    "icon": "./assets/game/items_px/item_1780.png"
  },
  {
    "id": 1800,
    "name": "古代魔法学入門",
    "category": "名産品",
    "tier": "上級",
    "price": 480,
    "demand": 10,
    "processingDifficulty": 6,
    "processingOutputId": 1801,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 2
    },
    "usable": false,
    "description": "古代魔法に関する基礎知識の書かれた魔法書ね。専門的な知識がないと読めないわ。",
    "icon": "./assets/game/items_px/item_1800.png"
  },
  {
    "id": 1801,
    "name": "古代魔法学上位本",
    "category": "名産品",
    "tier": "上級",
    "price": 1750,
    "demand": 15,
    "processingDifficulty": 7,
    "processingOutputId": 1802,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 2,
      "specialty": 3
    },
    "usable": false,
    "description": "古代魔法に関する内容の本よ。これだけ分厚い本だと読むだけで何日もかかっちゃうわねぇ…",
    "icon": "./assets/game/items_px/item_1801.png"
  },
  {
    "id": 1802,
    "name": "古代魔法学高等技術本",
    "category": "名産品",
    "tier": "上級",
    "price": 3980,
    "demand": 10,
    "processingDifficulty": 8,
    "processingOutputId": 1803,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 3,
      "specialty": 4
    },
    "usable": false,
    "description": "古代魔法に関する高等技術の書かれた本よ。こんなものを読む人はよっぽどのオタクね。",
    "icon": "./assets/game/items_px/item_1802.png"
  },
  {
    "id": 1803,
    "name": "古代魔法学漆黒の書",
    "category": "名産品",
    "tier": "上級",
    "price": 8320,
    "demand": 5,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 5
    },
    "usable": false,
    "description": "古代魔法に関するありとあらゆる知識の書かれた辞書よ。私も愛用しているわ。",
    "icon": "./assets/game/items_px/item_1803.png"
  },
  {
    "id": 1820,
    "name": "なにかのフィルム",
    "category": "名産品",
    "tier": "下級",
    "price": 111,
    "demand": 30,
    "processingDifficulty": 6,
    "processingOutputId": 1821,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 1
    },
    "usable": false,
    "description": "なにかのフィルム…ね。",
    "icon": "./assets/game/items_px/item_1820.png"
  },
  {
    "id": 1821,
    "name": "シオの写真",
    "category": "名産品",
    "tier": "中級",
    "price": 320,
    "demand": 80,
    "processingDifficulty": 7,
    "processingOutputId": 1822,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 2
    },
    "usable": false,
    "description": "誰が撮ったのか知らないけど、可愛く撮れているシオちゃんの写真よ。",
    "icon": "./assets/game/items_px/item_1821.png"
  },
  {
    "id": 1822,
    "name": "シオの写真集",
    "category": "名産品",
    "tier": "中級",
    "price": 780,
    "demand": 90,
    "processingDifficulty": 8,
    "processingOutputId": 1823,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "街のアイドル、シオちゃんをおさめた写真が本になっていよいよ登場。老若男女問わず人気の彼女は売れること間違いなしよ。",
    "icon": "./assets/game/items_px/item_1822.png"
  },
  {
    "id": 1823,
    "name": "シオのサイン入り写真集",
    "category": "名産品",
    "tier": "中級",
    "price": 980,
    "demand": 95,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 3
    },
    "usable": false,
    "description": "街のアイドル、シオちゃんのサイン入り写真集が遂に登場。写真集に直筆サインを加えたファン限定販売商品よ。",
    "icon": "./assets/game/items_px/item_1823.png"
  },
  {
    "id": 2000,
    "name": "イシュワルド新聞",
    "category": "生活用品",
    "tier": "下級",
    "price": 128,
    "demand": 95,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "イシュワルド社が発行している新聞ね。様々な記事が載っている市民の情報源よ。",
    "icon": "./assets/game/items_px/item_2000.png"
  },
  {
    "id": 2010,
    "name": "月末ジャンボ宝クジ",
    "category": "生活用品",
    "tier": "下級",
    "price": 60,
    "demand": 90,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 1,
      "specialty": 0
    },
    "usable": false,
    "description": "市が運営している宝クジね。毎月１回当選発表をしていて、当たれば大金の出る庶民の夢ってやつよ。",
    "icon": "./assets/game/items_px/item_2010.png"
  },
  {
    "id": 2080,
    "name": "ラヴピース",
    "category": "",
    "tier": "動的",
    "price": 10,
    "demand": 30,
    "processingDifficulty": 9999,
    "processingOutputId": null,
    "attrs": {
      "medicine": 0,
      "food": 0,
      "life": 0,
      "specialty": 0
    },
    "usable": true,
    "description": "クリックが製作した古代魔法品ね。不思議な光は見ている人を和まし、思わず見惚れさせてしまう芸術品よ。",
    "icon": "./assets/game/items_px/item_2080.png"
  }
];

SPEC_ITEMS.push(...WEAPON_ITEMS, ...ADVENTURER_EXP_ITEMS);

export const SPEC_ITEM_MAP: Record<number, SpecItemDef> = Object.fromEntries(
  SPEC_ITEMS.map((it) => [it.id, it])
);

export const SPEC_MARKET_ITEMS: MarketItemDef[] = [
  // 日用品（normal: 毎日常設）
  {
    "market": "normal",
    "itemId": 380,
    "name": "イシュワルド水",
    "buyPrice": 5
  },
  {
    "market": "normal",
    "itemId": 400,
    "name": "小麦粉",
    "buyPrice": 8
  },
  {
    "market": "normal",
    "itemId": 450,
    "name": "イシュワルド米",
    "buyPrice": 14
  },
  {
    "market": "normal",
    "itemId": 750,
    "name": "蝋燭",
    "buyPrice": 20
  },
  {
    "market": "normal",
    "itemId": 800,
    "name": "煙草",
    "buyPrice": 28
  },
  // 武器市（weapon: 5・15・25日のみ）
  {
    "market": "weapon",
    "itemId": 3001,
    "name": "木の短剣",
    "buyPrice": 58
  },
  {
    "market": "weapon",
    "itemId": 3002,
    "name": "見習いの棍棒",
    "buyPrice": 64
  },
  {
    "market": "weapon",
    "itemId": 3003,
    "name": "錆びた小剣",
    "buyPrice": 74
  },
  {
    "market": "weapon",
    "itemId": 3004,
    "name": "旅人の杖",
    "buyPrice": 80
  },
  {
    "market": "weapon",
    "itemId": 3005,
    "name": "狩人の木弓",
    "buyPrice": 89
  },
  // 名産市（specialty: 3・13・23日のみ）
  {
    "market": "specialty",
    "itemId": 1500,
    "name": "海辺の街の白い砂",
    "buyPrice": 6
  },
  {
    "market": "specialty",
    "itemId": 1505,
    "name": "海辺の街の小さな貝殻",
    "buyPrice": 14
  },
  {
    "market": "specialty",
    "itemId": 1510,
    "name": "海辺の街の青い水",
    "buyPrice": 16
  },
  {
    "market": "specialty",
    "itemId": 1560,
    "name": "ファシミアの風",
    "buyPrice": 52
  },
  // 薬草市（herb: 8・18・28日のみ）
  {
    "market": "herb",
    "itemId": 90,
    "name": "青色のハーブ",
    "buyPrice": 7
  },
  {
    "market": "herb",
    "itemId": 95,
    "name": "アコの実",
    "buyPrice": 28
  },
  {
    "market": "herb",
    "itemId": 110,
    "name": "薬草",
    "buyPrice": 34
  },
  {
    "market": "herb",
    "itemId": 200,
    "name": "毒消し草",
    "buyPrice": 36
  },
  {
    "market": "herb",
    "itemId": 240,
    "name": "やすらぎ草",
    "buyPrice": 75
  },
  {
    "market": "fruit",
    "itemId": 465,
    "name": "プチピーナッツ",
    "buyPrice": 5
  },
  {
    "market": "fruit",
    "itemId": 480,
    "name": "夏蜜柑",
    "buyPrice": 35
  },
  {
    "market": "fruit",
    "itemId": 470,
    "name": "イシュワルドトマト",
    "buyPrice": 37
  },
  {
    "market": "fruit",
    "itemId": 487,
    "name": "グリーンオレンジ",
    "buyPrice": 53
  },
  {
    "market": "fruit",
    "itemId": 475,
    "name": "イシュワルドレタス",
    "buyPrice": 57
  },
  {
    "market": "fruit",
    "itemId": 478,
    "name": "イシュワルドレモン",
    "buyPrice": 76
  }
];

export const SPEC_EXPLORATION_TABLES: {
  firu: SpecExplorationArea[];
  sio: SpecExplorationArea[];
} = {
  "firu": [
    {
      "id": "cape",
      "areaNumber": 1,
      "name": "イシュワルドの岬",
      "modifier": 80,
      "treatCost": 40,
      "drops": [
        {
          "dropKey": "firu_1_0",
          "itemId": 600,
          "itemName": "夏魚",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_1_1",
          "itemId": 605,
          "itemName": "河童海老",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_1_2",
          "itemId": 900,
          "itemName": "イシュワルドの枝",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "firu_1_3",
          "itemId": 500,
          "itemName": "イシュワルド海水",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "firu_1_4",
          "itemId": 610,
          "itemName": "イシュワルドタコ",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "plains",
      "areaNumber": 2,
      "name": "ファシミア平原",
      "modifier": 60,
      "treatCost": 100,
      "drops": [
        {
          "dropKey": "firu_2_0",
          "itemId": 840,
          "itemName": "カナンの花",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_2_1",
          "itemId": 467,
          "itemName": "小さな青リンゴ",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_2_2",
          "itemId": 480,
          "itemName": "夏蜜柑",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "firu_2_3",
          "itemId": 905,
          "itemName": "アルローネの花",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "firu_2_4",
          "itemId": 930,
          "itemName": "ファシミアの土",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "forest",
      "areaNumber": 3,
      "name": "メロウの森",
      "modifier": 40,
      "treatCost": 300,
      "drops": [
        {
          "dropKey": "firu_3_0",
          "itemId": 630,
          "itemName": "メロウ水",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_3_1",
          "itemId": 485,
          "itemName": "メロウの野苺",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_3_2",
          "itemId": 635,
          "itemName": "メロウの甘栗",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "firu_3_3",
          "itemId": 1050,
          "itemName": "ドライアドの樹",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "firu_3_4",
          "itemId": 1060,
          "itemName": "メロウの大木",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "mountain",
      "areaNumber": 4,
      "name": "アルハン山地",
      "modifier": 0,
      "treatCost": 2000,
      "drops": [
        {
          "dropKey": "firu_4_0",
          "itemId": 1010,
          "itemName": "鉄",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_4_1",
          "itemId": 1070,
          "itemName": "イフリートの欠片",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "firu_4_2",
          "itemId": 640,
          "itemName": "アルハン茸",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "firu_4_3",
          "itemId": 645,
          "itemName": "アルハン山菜",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "firu_4_4",
          "itemId": 650,
          "itemName": "ワイバーンの卵",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "cave",
      "areaNumber": 5,
      "name": "イシュワルドの洞窟",
      "modifier": -20,
      "treatCost": 5000,
      "drops": [
        {
          "dropKey": "firu_5_0",
          "itemId": 1020,
          "itemName": "銀",
          "probability": 30,
          "aptitude": 90
        },
        {
          "dropKey": "firu_5_1",
          "itemId": 1080,
          "itemName": "龍の牙",
          "probability": 10,
          "aptitude": 90
        },
        {
          "dropKey": "firu_5_2",
          "itemId": 1090,
          "itemName": "アルフレインドの種子",
          "probability": 30,
          "aptitude": 85
        },
        {
          "dropKey": "firu_5_3",
          "itemId": 670,
          "itemName": "妖精の蜜",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "firu_5_4",
          "itemId": 680,
          "itemName": "神木の朝露",
          "probability": 10,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "tower",
      "areaNumber": 6,
      "name": "水色の塔",
      "modifier": -50,
      "treatCost": 10000,
      "drops": [
        {
          "dropKey": "firu_6_0",
          "itemId": 1300,
          "itemName": "水色のガラス",
          "probability": 25,
          "aptitude": 90
        },
        {
          "dropKey": "firu_6_1",
          "itemId": 1310,
          "itemName": "水色の花",
          "probability": 25,
          "aptitude": 90
        },
        {
          "dropKey": "firu_6_2",
          "itemId": 1350,
          "itemName": "ブラドラドの骨",
          "probability": 25,
          "aptitude": 85
        },
        {
          "dropKey": "firu_6_3",
          "itemId": 1380,
          "itemName": "首のない藁人形",
          "probability": 10,
          "aptitude": 80
        },
        {
          "dropKey": "firu_6_4",
          "itemId": 1400,
          "itemName": "水色の晶石",
          "probability": 15,
          "aptitude": 75
        }
      ]
    }
  ],
  "sio": [
    {
      "id": "cape",
      "areaNumber": 1,
      "name": "イシュワルドの岬",
      "modifier": 80,
      "treatCost": 50,
      "drops": [
        {
          "dropKey": "sio_1_0",
          "itemId": 80,
          "itemName": "赤色のハーブ",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_1_1",
          "itemId": 90,
          "itemName": "青色のハーブ",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_1_2",
          "itemId": 1500,
          "itemName": "海辺の街の白い砂",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "sio_1_3",
          "itemId": 1505,
          "itemName": "海辺の街の小さな貝殻",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "sio_1_4",
          "itemId": 1510,
          "itemName": "海辺の街の青い水",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "plains",
      "areaNumber": 2,
      "name": "ファシミア平原",
      "modifier": 60,
      "treatCost": 150,
      "drops": [
        {
          "dropKey": "sio_2_0",
          "itemId": 160,
          "itemName": "ファシミア草",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_2_1",
          "itemId": 1560,
          "itemName": "ファシミアの風",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_2_2",
          "itemId": 110,
          "itemName": "薬草",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "sio_2_3",
          "itemId": 95,
          "itemName": "アコの実",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "sio_2_4",
          "itemId": 1550,
          "itemName": "ファシミアの石",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "forest",
      "areaNumber": 3,
      "name": "メロウの森",
      "modifier": 40,
      "treatCost": 450,
      "drops": [
        {
          "dropKey": "sio_3_0",
          "itemId": 240,
          "itemName": "やすらぎ草",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_3_1",
          "itemId": 132,
          "itemName": "エルフの薬草",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_3_2",
          "itemId": 1615,
          "itemName": "妖精の尾",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "sio_3_3",
          "itemId": 1610,
          "itemName": "妖精の涙",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "sio_3_4",
          "itemId": 1600,
          "itemName": "メロウの石",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "mountain",
      "areaNumber": 4,
      "name": "アルハン山地",
      "modifier": 0,
      "treatCost": 2500,
      "drops": [
        {
          "dropKey": "sio_4_0",
          "itemId": 255,
          "itemName": "バジリスクの血",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_4_1",
          "itemId": 250,
          "itemName": "エノワールの雫",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_4_2",
          "itemId": 1650,
          "itemName": "ユニコーンの角",
          "probability": 20,
          "aptitude": 85
        },
        {
          "dropKey": "sio_4_3",
          "itemId": 1660,
          "itemName": "ワイバーンの羽",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "sio_4_4",
          "itemId": 1665,
          "itemName": "ワイバーンの牙",
          "probability": 20,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "cave",
      "areaNumber": 5,
      "name": "イシュワルドの洞窟",
      "modifier": -20,
      "treatCost": 6000,
      "drops": [
        {
          "dropKey": "sio_5_0",
          "itemId": 142,
          "itemName": "聖なる薬草",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_5_1",
          "itemId": 260,
          "itemName": "ダリスの薬草",
          "probability": 20,
          "aptitude": 90
        },
        {
          "dropKey": "sio_5_2",
          "itemId": 280,
          "itemName": "ロマンティックリーフ",
          "probability": 30,
          "aptitude": 85
        },
        {
          "dropKey": "sio_5_3",
          "itemId": 270,
          "itemName": "七色の果実",
          "probability": 20,
          "aptitude": 80
        },
        {
          "dropKey": "sio_5_4",
          "itemId": 330,
          "itemName": "龍の瞳",
          "probability": 10,
          "aptitude": 75
        }
      ]
    },
    {
      "id": "tower",
      "areaNumber": 6,
      "name": "水色の塔",
      "modifier": -50,
      "treatCost": 12500,
      "drops": [
        {
          "dropKey": "sio_6_0",
          "itemId": 1700,
          "itemName": "錆びたコイン",
          "probability": 40,
          "aptitude": 90
        },
        {
          "dropKey": "sio_6_1",
          "itemId": 1720,
          "itemName": "悪魔の骨",
          "probability": 15,
          "aptitude": 90
        },
        {
          "dropKey": "sio_6_2",
          "itemId": 1730,
          "itemName": "ギャンブルダイス",
          "probability": 25,
          "aptitude": 85
        },
        {
          "dropKey": "sio_6_3",
          "itemId": 1740,
          "itemName": "死神の角",
          "probability": 15,
          "aptitude": 80
        },
        {
          "dropKey": "sio_6_4",
          "itemId": 1750,
          "itemName": "カルヴァーンの遺産",
          "probability": 5,
          "aptitude": 75
        }
      ]
    }
  ]
};
