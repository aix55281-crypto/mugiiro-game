import { NEWSPAPER_ITEM_ID } from '../../game/gameEngine';
import { SpecItemDef } from '../../game/specCatalog';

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
