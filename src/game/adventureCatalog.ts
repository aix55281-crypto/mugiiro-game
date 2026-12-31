import type { SpecItemDef } from './specCatalog';

export type WeaponCategory = '剣' | '短剣' | '槍' | '斧' | '弓' | '杖' | '魔導書' | '聖剣';

export interface WeaponDef extends SpecItemDef {
  isWeapon: true;
  rank: 1 | 2 | 3 | 4 | 5 | 6;
  atk: number;
  winBonus: number;
  weaponCategory: WeaponCategory;
}

export interface AdventurerExpItemDef extends SpecItemDef {
  isAdventurerExpItem: true;
  advExpGain: number;
  advAtkGain: number;
}

export interface AreaMonsterDef {
  id: string;
  name: string;
  power: number;
  expGain: number;
  bonusDrops: number[];
}

export interface AreaBossDef {
  areaId: string;
  areaName: string;
  bossName: string;
  title: string;
  power: number;
  cost: number;
  unlockRank: 2 | 3 | 4 | 5 | 6 | null; // null = tower final boss (all process rate +15%)
  unlockPerkLabel: string;
  unlockMarketItems: Array<{ itemId: number; name: string; buyPrice: number }>;
  rewardGold: number;
  rewardFame: number;
  rewardTech: number;
  rewardItems: Array<{ itemId: number; qty: number }>;
}

export type TrainingCourseId = 'basic' | 'combat' | 'weapon';

export interface TrainingCourseDef {
  id: TrainingCourseId;
  name: string;
  days: number;
  cost: number;
  expGain: number;
  atkGain: number;
  desc: string;
}

export const RANK_TECH_REQUIREMENTS: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
  1: 0,
  2: 15,
  3: 35,
  4: 60,
  5: 95,
  6: 140,
};

export const RANK_LABELS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: 'R1 初級',
  2: 'R2 良質',
  3: 'R3 熟練',
  4: 'R4 名品',
  5: 'R5 秘宝',
  6: 'R6 伝説',
};

const TIER_BY_RANK: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: '下級',
  2: '下級',
  3: '中級',
  4: '中級',
  5: '上級',
  6: '上級',
};

function makeWeapon(
  id: number,
  name: string,
  rank: 1 | 2 | 3 | 4 | 5 | 6,
  weaponCategory: WeaponCategory,
  atk: number,
  winBonus: number,
  price: number,
  demand: number,
  icon: string,
  description: string,
  processingOutputId: number | null = null,
  processingDifficulty = 9999
): WeaponDef {
  return {
    id,
    name,
    category: '武器',
    tier: TIER_BY_RANK[rank],
    price,
    demand,
    processingDifficulty,
    processingOutputId,
    attrs: {
      medicine: 0,
      food: 0,
      life: Math.min(3, Math.ceil(rank / 2)),
      specialty: Math.min(5, Math.max(1, rank - 1)),
    },
    usable: false,
    description: `${description}（装備時 ATK+${atk} / 勝率+${winBonus}%）`,
    icon,
    isWeapon: true,
    rank,
    atk,
    winBonus,
    weaponCategory,
  };
}

/**
 * 50 Weapon Items (ID 3001..3050) across Ranks 1..6.
 * Can be sold on shop shelves, processed into stronger weapons, OR equipped by Firu/Sio!
 */
export const WEAPON_ITEMS: WeaponDef[] = [
  // Rank 1 (8)
  makeWeapon(3001, '木の短剣', 1, '短剣', 4, 2, 65, 65, './assets/game/items_px/item_3001.png', '軽くて扱いやすい冒険者入門の短剣。', 3009, 1),
  makeWeapon(3002, '見習いの棍棒', 1, '斧', 5, 2, 72, 60, './assets/game/items_px/item_3002.png', '硬い木を削り出した頑丈な棍棒。', 3011, 1),
  makeWeapon(3003, '錆びた小剣', 1, '剣', 6, 3, 85, 58, './assets/game/items_px/item_3003.png', '磨き直せばまだまだ使える古い小剣。', 3010, 1),
  makeWeapon(3004, '旅人の杖', 1, '杖', 6, 3, 92, 62, './assets/game/items_px/item_3004.png', '歩きやすく魔力も少し通す旅の杖。', 3013, 1),
  makeWeapon(3005, '狩人の木弓', 1, '弓', 7, 3, 102, 60, './assets/game/items_px/item_3005.png', '森の狩人が使うしなやかな木製の弓。', 3012, 1),
  makeWeapon(3006, '鉄のダガー', 1, '短剣', 8, 4, 118, 66, './assets/game/items_px/item_3006.png', 'よく研がれた鉄製の護身用ダガー。', 3014, 2),
  makeWeapon(3007, '訓練用の槍', 1, '槍', 9, 4, 128, 56, './assets/game/items_px/item_3007.png', '基本の突きを覚えるための軽い槍。', 3020, 2),
  makeWeapon(3008, '古い魔導書', 1, '魔導書', 10, 5, 140, 60, './assets/game/items_px/item_3008.png', '基礎魔法が記されたボロボロの書物。', 3017, 2),

  // Rank 2 (9)
  makeWeapon(3009, 'ブロンズソード', 2, '剣', 12, 6, 185, 68, './assets/game/items_px/item_3009.png', '青銅を鍛え直した頼れる片手剣。', 3018, 2),
  makeWeapon(3010, '海風のカットラス', 2, '剣', 13, 6, 210, 65, './assets/game/items_px/item_3010.png', '港町の船乗りに愛される湾曲刀。', 3019, 2),
  makeWeapon(3011, '銅の戦斧', 2, '斧', 14, 6, 225, 60, './assets/game/items_px/item_3011.png', 'ずっしりと重い銅刃のバトルアックス。', 3021, 2),
  makeWeapon(3012, '狩人の長弓', 2, '弓', 15, 7, 245, 66, './assets/game/items_px/item_3012.png', '遠距離から魔物を狙い撃つ長弓。', 3022, 2),
  makeWeapon(3013, '見習い賢者の杖', 2, '杖', 16, 8, 270, 64, './assets/game/items_px/item_3013.png', '小さな宝石を埋め込んだ魔杖。', 3024, 3),
  makeWeapon(3014, 'スチールロングソード', 2, '剣', 18, 8, 310, 72, './assets/game/items_px/item_3014.png', '鋼で鍛え上げた切れ味抜群の長剣。', 3023, 3),
  makeWeapon(3015, '銀の細剣', 2, '短剣', 19, 9, 345, 66, './assets/game/items_px/item_3015.png', '素早い連撃に長けた美しいレイピア。', 3027, 3),
  makeWeapon(3016, '疾風の弓', 2, '弓', 20, 9, 380, 68, './assets/game/items_px/item_3016.png', '風の加護を宿し矢が鋭く飛ぶ名弓。', 3022, 3),
  makeWeapon(3017, '潮騒の魔導書', 2, '魔導書', 22, 10, 420, 65, './assets/game/items_px/item_3017.png', '海の精霊の術が刻まれた青表紙の書。', 3026, 3),

  // Rank 3 (9)
  makeWeapon(3018, '騎士のブロードソード', 3, '剣', 24, 11, 490, 70, './assets/game/items_px/item_3018.png', '王国の騎士団で支給される幅広の剣。', 3028, 3),
  makeWeapon(3019, '草原のサーベル', 3, '剣', 26, 12, 540, 68, './assets/game/items_px/item_3019.png', '風のように軽やかに振れる曲刀。', 3032, 4),
  makeWeapon(3020, '白銀の槍', 3, '槍', 28, 12, 600, 65, './assets/game/items_px/item_3020.png', '魔除けの銀を穂先に使った長槍。', 3030, 4),
  makeWeapon(3021, '剛力のバトルアックス', 3, '斧', 30, 13, 660, 62, './assets/game/items_px/item_3021.png', '大岩も砕く威力を誇る重戦斧。', 3031, 4),
  makeWeapon(3022, '風精のコンポジットボウ', 3, '弓', 32, 14, 720, 70, './assets/game/items_px/item_3022.png', '複合材で強化された風精の剛弓。', 3033, 4),
  makeWeapon(3023, 'ミスリルブレード', 3, '剣', 34, 15, 810, 74, './assets/game/items_px/item_3023.png', '軽く強靭なミスリル銀の魔剣。', 3038, 4),
  makeWeapon(3024, '翠玉の魔杖', 3, '杖', 35, 15, 870, 66, './assets/game/items_px/item_3024.png', 'エメラルドの結晶が魔力を高める杖。', 3029, 4),
  makeWeapon(3025, '森精の賢杖', 3, '杖', 37, 16, 920, 68, './assets/game/items_px/item_3025.png', 'メロウの森の霊木から削り出した杖。', 3029, 4),
  makeWeapon(3026, '精霊の魔導書', 3, '魔導書', 38, 17, 980, 66, './assets/game/items_px/item_3026.png', '自然の精霊を呼び覚ます上位魔導書。', 3037, 5),

  // Rank 4 (8)
  makeWeapon(3027, 'ミスリルダガー', 4, '短剣', 42, 18, 1180, 68, './assets/game/items_px/item_3027.png', '音もなく急所を貫くミスリルの短剣。', 3036, 5),
  makeWeapon(3028, '蒼氷の魔剣', 4, '剣', 45, 19, 1320, 70, './assets/game/items_px/item_3028.png', '永遠の氷を閉じ込めた冷気の魔剣。', 3038, 5),
  makeWeapon(3029, '古樹の聖杖', 4, '杖', 48, 20, 1480, 68, './assets/game/items_px/item_3029.png', '千年樹の恵みを宿した神聖な杖。', 3039, 5),
  makeWeapon(3030, '戦乙女のハルバード', 4, '槍', 50, 21, 1650, 66, './assets/game/items_px/item_3030.png', '斧刃と槍穂を兼ねた華麗なる長柄武器。', 3042, 5),
  makeWeapon(3031, '雷鳴の戦斧', 4, '斧', 53, 21, 1820, 62, './assets/game/items_px/item_3031.png', '振るうたびに雷光を放つ豪快な大斧。'),
  makeWeapon(3032, '紅蓮の炎剣', 4, '剣', 56, 22, 2020, 72, './assets/game/items_px/item_3032.png', '炎の魔力を纏って敵を焼き切る魔剣。', 3035, 5),
  makeWeapon(3033, '月光の長弓', 4, '弓', 59, 23, 2200, 68, './assets/game/items_px/item_3033.png', '月明かりの矢で闇を切り裂く霊弓。', 3040, 6),
  makeWeapon(3034, '竜鱗の大槍', 4, '槍', 62, 24, 2400, 68, './assets/game/items_px/item_3034.png', '飛竜の鱗を鍛え込んだ貫通力抜群の槍。', 3042, 6),

  // Rank 5 (8)
  makeWeapon(3035, 'イフリートブレイド', 5, '剣', 66, 25, 2850, 70, './assets/game/items_px/item_3035.png', '火精霊王の欠片を宿す灼熱の大剣。', 3044, 6),
  makeWeapon(3036, '竜牙の短剣', 5, '短剣', 70, 26, 3250, 68, './assets/game/items_px/item_3036.png', '古竜の牙から削り出した鋭利な短剣。', 3045, 7),
  makeWeapon(3037, '賢者の大魔導書', 5, '魔導書', 74, 27, 3680, 66, './assets/game/items_px/item_3037.png', '失われた古代錬金術を網羅した大書。', 3046, 7),
  makeWeapon(3038, '銀翼のグレートソード', 5, '剣', 78, 28, 4150, 70, './assets/game/items_px/item_3038.png', '銀の翼を模した騎士憧れの巨大剣。', 3048, 7),
  makeWeapon(3039, '深淵の魔杖', 5, '杖', 81, 29, 4600, 65, './assets/game/items_px/item_3039.png', '深海の魔力を引き出す漆黒の賢杖。', 3043, 7),
  makeWeapon(3040, '星辰の聖弓', 5, '弓', 85, 30, 5100, 68, './assets/game/items_px/item_3040.png', '星の軌道をなぞる必中の光弓。'),
  makeWeapon(3041, 'オリハルコンソード', 5, '剣', 89, 31, 5650, 72, './assets/game/items_px/item_3041.png', '伝説の金属で鍛え上げられた至高の剣。', 3050, 7),
  makeWeapon(3042, '覇王の戦槍', 5, '槍', 92, 32, 6200, 66, './assets/game/items_px/item_3042.png', '数多の戦場を制した覇王の象徴たる槍。', 3047, 7),

  // Rank 6 (8)
  makeWeapon(3043, '星詠みの大杖', 6, '杖', 96, 33, 7200, 64, './assets/game/items_px/item_3043.png', '星々の声を受信する神代の大杖。'),
  makeWeapon(3044, '古竜殺しの大剣', 6, '聖剣', 101, 34, 8400, 68, './assets/game/items_px/item_3044.png', '太古の竜を討ち果たした伝説の剛剣。'),
  makeWeapon(3045, '星屑の双剣', 6, '短剣', 106, 34, 9600, 66, './assets/game/items_px/item_3045.png', '流星のように閃く一対の神造双剣。'),
  makeWeapon(3046, 'アビスグリモア', 6, '魔導書', 110, 35, 10800, 62, './assets/game/items_px/item_3046.png', '深淵の真理を封じた禁断の魔導書。'),
  makeWeapon(3047, '神雷のグングニル', 6, '槍', 115, 36, 12200, 64, './assets/game/items_px/item_3047.png', '放たれた瞬間に雷と化す神の魔槍。'),
  makeWeapon(3048, '蒼穹の聖剣', 6, '聖剣', 120, 37, 13600, 68, './assets/game/items_px/item_3048.png', '水色の塔を統べる光が宿った聖剣。'),
  makeWeapon(3049, '天界の賢者杖', 6, '杖', 124, 37, 14800, 62, './assets/game/items_px/item_3049.png', '天界の知恵を授けると伝わる王杖。'),
  makeWeapon(3050, '聖剣アステリア改', 6, '聖剣', 130, 38, 16000, 72, './assets/game/items_px/item_3050.png', 'むぎいろ堂の技術を注いだ最強の聖剣。'),
];

/**
 * 4 Exclusive Adventurer EXP Items (ID 3101..3104)
 * NOT sold in the market! Only obtainable from monster battle victories, boss kills, or goals.
 */
export const ADVENTURER_EXP_ITEMS: AdventurerExpItemDef[] = [
  {
    id: 3101,
    name: '見習い冒険記',
    category: '名産品',
    tier: '下級',
    price: 180,
    demand: 35,
    processingDifficulty: 9999,
    processingOutputId: null,
    attrs: { medicine: 0, food: 0, life: 1, specialty: 2 },
    usable: false,
    description: '【限定品】先輩冒険者の手記。冒険者に使うと EXP+45・ATK+1！',
    icon: './assets/game/items_px/item_3101.png',
    isAdventurerExpItem: true,
    advExpGain: 45,
    advAtkGain: 1,
  },
  {
    id: 3102,
    name: '熟練の戦術書',
    category: '名産品',
    tier: '中級',
    price: 450,
    demand: 35,
    processingDifficulty: 9999,
    processingOutputId: null,
    attrs: { medicine: 0, food: 0, life: 1, specialty: 3 },
    usable: false,
    description: '【限定品】魔物討伐の極意書。冒険者に使うと EXP+110・ATK+2！',
    icon: './assets/game/items_px/item_3102.png',
    isAdventurerExpItem: true,
    advExpGain: 110,
    advAtkGain: 2,
  },
  {
    id: 3103,
    name: '英雄の修行秘薬',
    category: '薬品',
    tier: '上級',
    price: 980,
    demand: 35,
    processingDifficulty: 9999,
    processingOutputId: null,
    attrs: { medicine: 3, food: 0, life: 0, specialty: 2 },
    usable: false,
    description: '【限定品】勇者の力を引き出す秘薬。冒険者に使うと EXP+230・ATK+4！',
    icon: './assets/game/items_px/item_3103.png',
    isAdventurerExpItem: true,
    advExpGain: 230,
    advAtkGain: 4,
  },
  {
    id: 3104,
    name: '伝説の竜血結晶',
    category: '名産品',
    tier: '上級',
    price: 2200,
    demand: 40,
    processingDifficulty: 9999,
    processingOutputId: null,
    attrs: { medicine: 2, food: 0, life: 0, specialty: 4 },
    usable: false,
    description: '【限定品】古竜の力が結晶化した秘宝。冒険者に使うと EXP+450・ATK+8！',
    icon: './assets/game/items_px/item_3104.png',
    isAdventurerExpItem: true,
    advExpGain: 450,
    advAtkGain: 8,
  },
];

export const WEAPON_MAP: Record<number, WeaponDef> = Object.fromEntries(
  WEAPON_ITEMS.map((w) => [w.id, w])
);

export const ADV_EXP_ITEM_MAP: Record<number, AdventurerExpItemDef> = Object.fromEntries(
  ADVENTURER_EXP_ITEMS.map((it) => [it.id, it])
);

export function isWeaponItem(itemId: number): boolean {
  return Boolean(WEAPON_MAP[itemId]);
}

export function getWeaponDef(itemId: number | null | undefined): WeaponDef | null {
  if (!itemId) return null;
  return WEAPON_MAP[itemId] ?? null;
}

export function isAdventurerExpItem(itemId: number): boolean {
  return Boolean(ADV_EXP_ITEM_MAP[itemId]);
}

export function getAdventurerExpItemDef(itemId: number): AdventurerExpItemDef | null {
  return ADV_EXP_ITEM_MAP[itemId] ?? null;
}

export const TRAINING_COURSES: TrainingCourseDef[] = [
  {
    id: 'basic',
    name: '基礎鍛錬',
    days: 1,
    cost: 250,
    expGain: 45,
    atkGain: 2,
    desc: '素振りと体力作りで安全に成長！',
  },
  {
    id: 'combat',
    name: '実戦模擬',
    days: 2,
    cost: 650,
    expGain: 105,
    atkGain: 4,
    desc: 'ギルド教官との模擬戦で経験大幅UP！',
  },
  {
    id: 'weapon',
    name: '武器熟練',
    days: 2,
    cost: 1100,
    expGain: 130,
    atkGain: 7,
    desc: '武器の扱いを極めて攻撃力を一気に強化！',
  },
];

export const AREA_MONSTERS: Record<string, AreaMonsterDef[]> = {
  cape: [
    { id: 'cape_crab', name: '岩甲ガニ', power: 11, expGain: 22, bonusDrops: [600, 605, 3001, 3003, 3101] },
    { id: 'cape_slime', name: '潮スライム', power: 13, expGain: 24, bonusDrops: [500, 1505, 3002, 3004, 3101] },
    { id: 'cape_bird', name: '海辺の暴れカモメ', power: 15, expGain: 28, bonusDrops: [610, 1510, 3005, 3101] },
  ],
  plains: [
    { id: 'plains_boar', name: '草原イノシシ', power: 28, expGain: 34, bonusDrops: [467, 480, 3006, 3009, 3101] },
    { id: 'plains_goblin', name: '平原ゴブリン', power: 34, expGain: 38, bonusDrops: [95, 110, 3007, 3010, 3012, 3102] },
    { id: 'plains_wolf', name: '風駆けるオオカミ', power: 40, expGain: 42, bonusDrops: [840, 160, 3011, 3013, 3102] },
  ],
  forest: [
    { id: 'forest_bee', name: 'メロウ大蜂', power: 62, expGain: 48, bonusDrops: [485, 635, 3014, 3015, 3102] },
    { id: 'forest_treant', name: '迷いの木霊', power: 72, expGain: 54, bonusDrops: [1050, 240, 3016, 3017, 3018, 3102] },
    { id: 'forest_bear', name: '森番のツキノワグマ', power: 84, expGain: 62, bonusDrops: [1060, 1610, 3019, 3020, 3103] },
  ],
  mountain: [
    { id: 'mtn_golem', name: '鉄岩ゴーレム', power: 102, expGain: 68, bonusDrops: [1010, 640, 3021, 3022, 3103] },
    { id: 'mtn_ifrit', name: '炎の小魔人', power: 118, expGain: 78, bonusDrops: [1070, 255, 3023, 3024, 3025, 3103] },
    { id: 'mtn_wyvern', name: '幼ワイバーン', power: 132, expGain: 88, bonusDrops: [650, 1660, 3027, 3028, 3103] },
  ],
  cave: [
    { id: 'cave_gargoyle', name: '銀翼ガーゴイル', power: 152, expGain: 95, bonusDrops: [1020, 260, 3030, 3032, 3103] },
    { id: 'cave_drake', name: '洞窟ドレイク', power: 170, expGain: 108, bonusDrops: [1080, 270, 3033, 3035, 3036, 3104] },
    { id: 'cave_witch', name: '古の影魔術師', power: 186, expGain: 120, bonusDrops: [330, 680, 3037, 3039, 3104] },
  ],
  tower: [
    { id: 'tower_knight', name: '蒼氷の番騎士', power: 215, expGain: 130, bonusDrops: [1300, 1310, 3040, 3041, 3104] },
    { id: 'tower_reaper', name: '塔の死神使い', power: 240, expGain: 145, bonusDrops: [1720, 1740, 3042, 3044, 3046, 3104] },
    { id: 'tower_automaton', name: '古代機兵', power: 265, expGain: 160, bonusDrops: [1400, 1750, 3045, 3047, 3104] },
  ],
};

export const AREA_BOSSES: AreaBossDef[] = [
  {
    areaId: 'cape',
    areaName: 'イシュワルドの岬',
    bossName: '大海蛇リヴァイア',
    title: '岬の主',
    power: 42,
    cost: 600,
    unlockRank: 2,
    unlockPerkLabel: 'Rank 2（良質）加工が完全解放！',
    unlockMarketItems: [
      { itemId: 3006, name: '鉄のダガー', buyPrice: 95 },
      { itemId: 3009, name: 'ブロンズソード', buyPrice: 150 },
    ],
    rewardGold: 1200,
    rewardFame: 8,
    rewardTech: 6,
    rewardItems: [
      { itemId: 3010, qty: 1 },
      { itemId: 3101, qty: 2 },
    ],
  },
  {
    areaId: 'plains',
    areaName: 'ファシミア平原',
    bossName: '疾風のグリフォン王',
    title: '平原の覇者',
    power: 78,
    cost: 1200,
    unlockRank: 3,
    unlockPerkLabel: 'Rank 3（熟練）加工が完全解放！',
    unlockMarketItems: [
      { itemId: 3014, name: 'スチールロングソード', buyPrice: 255 },
      { itemId: 3016, name: '疾風の弓', buyPrice: 310 },
    ],
    rewardGold: 2800,
    rewardFame: 12,
    rewardTech: 9,
    rewardItems: [
      { itemId: 3018, qty: 1 },
      { itemId: 3102, qty: 2 },
    ],
  },
  {
    areaId: 'forest',
    areaName: 'メロウの森',
    bossName: '古樹の守護者トレントロード',
    title: '深森の番人',
    power: 120,
    cost: 2200,
    unlockRank: 4,
    unlockPerkLabel: 'Rank 4（名品）加工が完全解放！',
    unlockMarketItems: [
      { itemId: 3023, name: 'ミスリルブレード', buyPrice: 670 },
      { itemId: 3025, name: '森精の賢杖', buyPrice: 760 },
    ],
    rewardGold: 5500,
    rewardFame: 16,
    rewardTech: 12,
    rewardItems: [
      { itemId: 3028, qty: 1 },
      { itemId: 3103, qty: 2 },
    ],
  },
  {
    areaId: 'mountain',
    areaName: 'アルハン山地',
    bossName: '紅蓮ワイバーン・イグニス',
    title: '灼熱の飛竜',
    power: 170,
    cost: 3500,
    unlockRank: 5,
    unlockPerkLabel: 'Rank 5（秘宝）加工が完全解放！',
    unlockMarketItems: [
      { itemId: 3032, name: '紅蓮の炎剣', buyPrice: 1680 },
      { itemId: 3034, name: '竜鱗の大槍', buyPrice: 1980 },
    ],
    rewardGold: 10000,
    rewardFame: 22,
    rewardTech: 16,
    rewardItems: [
      { itemId: 3035, qty: 1 },
      { itemId: 3103, qty: 3 },
    ],
  },
  {
    areaId: 'cave',
    areaName: 'イシュワルドの洞窟',
    bossName: '深淵の古竜アビスドラゴン',
    title: '地下の支配者',
    power: 230,
    cost: 5200,
    unlockRank: 6,
    unlockPerkLabel: 'Rank 6（伝説）加工が完全解放！',
    unlockMarketItems: [
      { itemId: 3041, name: 'オリハルコンソード', buyPrice: 4650 },
      { itemId: 3043, name: '星詠みの大杖', buyPrice: 5900 },
    ],
    rewardGold: 18000,
    rewardFame: 28,
    rewardTech: 22,
    rewardItems: [
      { itemId: 3044, qty: 1 },
      { itemId: 3104, qty: 2 },
    ],
  },
  {
    areaId: 'tower',
    areaName: '水色の塔',
    bossName: '蒼穹の機神アステリア',
    title: '塔の守護神',
    power: 300,
    cost: 8000,
    unlockRank: null,
    unlockPerkLabel: '全加工の成功率 +15% ボーナス＆伝説武器流通！',
    unlockMarketItems: [
      { itemId: 3048, name: '蒼穹の聖剣', buyPrice: 11200 },
      { itemId: 3049, name: '天界の賢者杖', buyPrice: 12200 },
    ],
    rewardGold: 35000,
    rewardFame: 45,
    rewardTech: 30,
    rewardItems: [
      { itemId: 3050, qty: 1 },
      { itemId: 3104, qty: 4 },
    ],
  },
];

export const AREA_BOSS_MAP: Record<string, AreaBossDef> = Object.fromEntries(
  AREA_BOSSES.map((b) => [b.areaId, b])
);

/** All 10 drop keys (5 Firu + 5 Sio) for each exploration area */
const AREA_INDEX_MAP: Record<string, number> = {
  cape: 1,
  plains: 2,
  forest: 3,
  mountain: 4,
  cave: 5,
  tower: 6,
};

export function getAreaAllDropKeys(areaId: string): string[] {
  const num = AREA_INDEX_MAP[areaId];
  if (!num) return [];
  const keys: string[] = [];
  for (let i = 0; i < 5; i++) {
    keys.push(`firu_${num}_${i}`);
    keys.push(`sio_${num}_${i}`);
  }
  return keys;
}

export function getItemRank(def: SpecItemDef | undefined): 1 | 2 | 3 | 4 | 5 | 6 {
  if (!def) return 1;
  const w = WEAPON_MAP[def.id];
  if (w) return w.rank;
  const price = def.price;
  const diff = def.processingDifficulty < 9999 ? def.processingDifficulty : 1;
  if (price >= 2800 || diff >= 8) return 6;
  if (price >= 1100 || diff >= 7) return 5;
  if (price >= 450 || diff >= 5) return 4;
  if (price >= 190 || diff >= 4) return 3;
  if (price >= 80 || diff >= 2) return 2;
  return 1;
}

export function getRequiredBossForRank(rank: number): AreaBossDef | null {
  if (rank <= 1) return null;
  if (rank === 2) return AREA_BOSS_MAP.cape ?? null;
  if (rank === 3) return AREA_BOSS_MAP.plains ?? null;
  if (rank === 4) return AREA_BOSS_MAP.forest ?? null;
  if (rank === 5) return AREA_BOSS_MAP.mountain ?? null;
  return AREA_BOSS_MAP.cave ?? null;
}

export function getBossUnlockedMarketItems(defeatedBossAreaIds: string[]) {
  const defeated = new Set(defeatedBossAreaIds ?? []);
  const items: Array<{ market: 'weapon'; itemId: number; name: string; buyPrice: number; bossName: string }> = [];
  for (const boss of AREA_BOSSES) {
    if (defeated.has(boss.areaId)) {
      for (const m of boss.unlockMarketItems) {
        items.push({
          market: 'weapon',
          itemId: m.itemId,
          name: m.name,
          buyPrice: m.buyPrice,
          bossName: boss.bossName,
        });
      }
    }
  }
  return items;
}

export function getBossMarketUnlockMap(): Record<number, string> {
  const map: Record<number, string> = {};
  for (const boss of AREA_BOSSES) {
    for (const m of boss.unlockMarketItems) {
      map[m.itemId] = boss.areaName;
    }
  }
  return map;
}

export const AREA_RECOMMENDED_LV: Record<string, number> = {
  cape: 1,
  plains: 8,
  forest: 18,
  mountain: 30,
  cave: 44,
  tower: 58,
};

export const AREA_INJURY_SCALE: Record<string, number> = {
  cape: 0.45,
  plains: 0.65,
  forest: 0.8,
  mountain: 0.9,
  cave: 1.0,
  tower: 1.0,
};

export type AreaDangerTier = 'safe' | 'suitable' | 'risky' | 'dangerous';

export interface AreaDangerAssessment {
  recommendedLv: number;
  avgMonsterPower: number;
  tier: AreaDangerTier;
  dangerLabel: string;
  estimatedInjuryRateOnLoss: number;
  explorerMood: 'happy' | 'normal' | 'sweat' | 'sigh' | 'surprised' | 'tired';
  explorerLine: string;
}

export function assessAreaDanger(
  explorer: 'firu' | 'sio',
  areaId: string,
  areaName: string,
  lv: number,
  totalPower: number,
  hasWeapon: boolean
): AreaDangerAssessment {
  const recommendedLv = AREA_RECOMMENDED_LV[areaId] ?? 5;
  const monsters = AREA_MONSTERS[areaId] ?? [];
  const avgMonsterPower =
    monsters.length > 0
      ? Math.round(monsters.reduce((sum, m) => sum + m.power, 0) / monsters.length)
      : recommendedLv * 3 + 6;
  const effectiveScore = (lv - recommendedLv) + Math.round((totalPower - avgMonsterPower) / 6);

  let tier: AreaDangerTier;
  let dangerLabel: string;
  let baseInjuryRate: number;

  if (effectiveScore >= 6) {
    tier = 'safe';
    dangerLabel = '余裕';
    baseInjuryRate = 8;
  } else if (effectiveScore >= -2) {
    tier = 'suitable';
    dangerLabel = '適正';
    baseInjuryRate = 20;
  } else if (effectiveScore >= -10) {
    tier = 'risky';
    dangerLabel = 'やや危険';
    baseInjuryRate = 42;
  } else {
    tier = 'dangerous';
    dangerLabel = '危険';
    baseInjuryRate = 65;
  }

  const areaScale = AREA_INJURY_SCALE[areaId] ?? 1.0;
  const estimatedInjuryRateOnLoss = Math.max(3, Math.round(baseInjuryRate * areaScale));

  const weaponHintFiru = !hasWeapon && (tier === 'risky' || tier === 'dangerous') ? ' 武器があると安心かも！' : '';
  const weaponHintSio = !hasWeapon && (tier === 'risky' || tier === 'dangerous') ? ' 武器を支給してくれると助かる。' : '';

  let explorerMood: AreaDangerAssessment['explorerMood'] = 'normal';
  let explorerLine = '';

  if (explorer === 'firu') {
    if (tier === 'safe') {
      explorerMood = 'happy';
      explorerLine = `「${areaName}」なら鼻歌まじりで回れるよ！どっさり拾ってくるね！`;
    } else if (tier === 'suitable') {
      explorerMood = 'normal';
      explorerLine = `うん、今の僕なら「${areaName}」はちょうどいい手応えだね！任せて！`;
    } else if (tier === 'risky') {
      explorerMood = 'sweat';
      explorerLine = `えっと…「${areaName}」の魔物、ちょっと強いかも。油断したらケガしそう…${weaponHintFiru}`;
    } else {
      explorerMood = 'surprised';
      explorerLine = `うわっ、「${areaName}」は今の僕にはかなりムチャだよ！治療費も心配だし先に訓練しようよ…${weaponHintFiru}`;
    }
  } else {
    if (tier === 'safe') {
      explorerMood = 'happy';
      explorerLine = `「${areaName}」は問題ない。万全の態勢で確実に成果を持ち帰ろう。`;
    } else if (tier === 'suitable') {
      explorerMood = 'normal';
      explorerLine = `「${areaName}」は今の実力に見合っている。気を引き締めて向かおう。`;
    } else if (tier === 'risky') {
      explorerMood = 'sigh';
      explorerLine = `「${areaName}」はやや分が悪いな。負ければ負傷してしばらく休養になるかもしれん。${weaponHintSio}`;
    } else {
      explorerMood = 'tired';
      explorerLine = `正直に言おう。「${areaName}」は今の私には荷が重すぎる。鍛えるか装備を整えるべきだ。${weaponHintSio}`;
    }
  }

  return {
    recommendedLv,
    avgMonsterPower,
    tier,
    dangerLabel,
    estimatedInjuryRateOnLoss,
    explorerMood,
    explorerLine,
  };
}
