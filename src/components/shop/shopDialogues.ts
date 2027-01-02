import { RpgIconName } from '../RpgIcon';
import { ASSET_PATHS, GameState } from '../../game/gameData';
import { getShortestDaysLeft } from '../../game/expiration';
import { getTimePhase } from '../../game/gameEngine';
import { SPEC_ITEM_MAP } from '../../game/specCatalog';

export type TicoMood = keyof typeof ASSET_PATHS.ticoExpressions;
export type RuveruMood = keyof typeof ASSET_PATHS.ruveruExpressions;

export interface ShopAtmosphere {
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

export function getShopAtmosphere(timeMinutes: number): ShopAtmosphere {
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

export interface ShopDialogue {
  tico: string;
  ticoMood: TicoMood;
  ruveru: string;
  ruveruMood: RuveruMood;
}

export function buildShopDialogues(state: GameState, usedInventory: number): ShopDialogue[] {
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
