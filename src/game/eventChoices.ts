import { ASSET_PATHS, GameState } from './gameData';
import {
  buyLotteryTicket,
  isHerbMarketDay,
  isMarketOrBankOpen,
  getPreferredNewspaperQty,
  isNewspaperOfferUnlocked,
  NEWSPAPER_CONTRACT_DAYS,
  NEWSPAPER_MARKET_ENTRY,
  NEWSPAPER_MAX_DAILY_QTY,
  NEWSPAPER_MIN_DAILY_QTY,
  subscribeNewspaper,
} from './gameEngine';

export type TicoExpression = keyof typeof ASSET_PATHS.ticoExpressions;
export type RuveruExpression = keyof typeof ASSET_PATHS.ruveruExpressions;

export type DialogueLine =
  | { speaker: 'tico'; expression: TicoExpression; text: string }
  | { speaker: 'ruveru'; expression: RuveruExpression; text: string };

export interface EventChoiceOutcome {
  nextState: GameState;
  openPanel?: 'market' | 'outing';
  sfx?: 'coin' | 'alchemy_ok' | 'action' | 'cursor';
}

export interface EventQuantityPickerConfig {
  label: string;
  unit: string;
  min: number;
  max: number;
  defaultQty: number;
  presets: number[];
  unitCost: number;
  summaryText: (qty: number) => string;
}

export interface InteractiveEvent {
  id: string;
  badge: string;
  lines: DialogueLine[];
  choicePrompt: string;
  yesNote?: string;
  yesDisabled?: boolean;
  yesDisabledReason?: string;
  quantityPicker?: EventQuantityPickerConfig;
  yesReaction: DialogueLine;
  noReaction: DialogueLine;
  onYes: (state: GameState, selectedQty?: number) => EventChoiceOutcome;
  onNo: (state: GameState) => EventChoiceOutcome;
}

export function createLotteryEvent(state: GameState): InteractiveEvent {
  const canAfford = state.gold >= 500;
  return {
    id: `lottery_${state.year}_${state.month}`,
    badge: '毎月29日 宝くじ発売',
    lines: [
      {
        speaker: 'ruveru',
        expression: 'happy',
        text: 'ティコ、今日は29日ですよ！街の銀行で今月の「アステリア宝くじ」が発売されました。',
      },
      {
        speaker: 'tico',
        expression: 'surprised',
        text: 'わっ、もう29日！？当たったら1等10,000Gだよね！？借金返済が一気に進むじゃん！',
      },
      {
        speaker: 'ruveru',
        expression: 'normal',
        text: '1枚500Gで、明日の30日に当選発表があります（月末で残券は無効）。今月の宝くじ、購入しますか？',
      },
    ],
    choicePrompt: 'アステリア宝くじ（500G）を購入しますか？',
    yesNote: '500G',
    yesDisabled: !canAfford,
    yesDisabledReason: '所持金が500G足りません',
    yesReaction: {
      speaker: 'tico',
      expression: 'happy',
      text: 'やったー！宝くじ買ったよ！明日の当選発表、今からワクワクするなぁ〜！',
    },
    noReaction: {
      speaker: 'ruveru',
      expression: 'normal',
      text: '堅実な判断ですね。資金は仕入れや返済に大切に使いましょう。',
    },
    onYes: (prev) => ({
      nextState: buyLotteryTicket(prev),
      sfx: 'coin',
    }),
    onNo: (prev) => ({
      nextState: {
        ...prev,
        townMessage: '今月の宝くじは見送ることにした。',
      },
      sfx: 'cursor',
    }),
  };
}

export function createDebtReadyEvent(state: GameState): InteractiveEvent {
  return {
    id: 'debt_ready_prompt',
    badge: '借金完済のチャンス',
    lines: [
      {
        speaker: 'ruveru',
        expression: 'surprised',
        text: `ティコ！所持金と銀行預金を合わせれば、残りの借金（${state.debt.toLocaleString()}G）を完済できる額に届きましたよ！`,
      },
      {
        speaker: 'tico',
        expression: 'happy',
        text: 'えっ、本当！？ついに借金生活とサヨナラできるの！？やったぁ！！',
      },
      {
        speaker: 'ruveru',
        expression: 'happy',
        text: 'すぐ銀行へ行って返済の手続きをしますか？',
      },
    ],
    choicePrompt: '今すぐ銀行（外出メニュー）を開きますか？',
    yesReaction: {
      speaker: 'tico',
      expression: 'happy',
      text: 'うん！今すぐ銀行へ行って、すっきり完済しちゃおう！',
    },
    noReaction: {
      speaker: 'ruveru',
      expression: 'normal',
      text: '承知しました。お店の準備が落ち着いたら銀行へ向かいましょう。',
    },
    onYes: (prev) => ({
      nextState: prev,
      openPanel: 'outing',
      sfx: 'alchemy_ok',
    }),
    onNo: (prev) => ({
      nextState: prev,
      sfx: 'cursor',
    }),
  };
}

export function createFeverEvent(state: GameState): InteractiveEvent {
  return {
    id: `fever_${state.year}_${state.month}_${state.day}`,
    badge: 'フィーバー突入！',
    lines: [
      {
        speaker: 'ruveru',
        expression: 'surprised',
        text: 'ティコ、大変です！むぎいろ堂の評判が街中に広まって、お客さんが押し寄せる「フィーバー状態」に入りました！',
      },
      {
        speaker: 'tico',
        expression: 'happy',
        text: 'うわぁー！すごい人だかり！今が稼ぎどきだね！棚の在庫、大丈夫かな！？',
      },
      {
        speaker: 'ruveru',
        expression: 'happy',
        text: '5日間は売上が大きく伸びますよ。今のうちに市場で仕入れを確認しますか？',
      },
    ],
    choicePrompt: '仕入れのために市場を開きますか？',
    yesReaction: {
      speaker: 'tico',
      expression: 'happy',
      text: 'よしっ、人気商品をどっさり仕入れて大繁盛させるよー！',
    },
    noReaction: {
      speaker: 'ruveru',
      expression: 'normal',
      text: 'わかりました！今の在庫でどんどん売りさばきましょう！',
    },
    onYes: (prev) => ({
      nextState: prev,
      openPanel: 'market',
      sfx: 'action',
    }),
    onNo: (prev) => ({
      nextState: prev,
      sfx: 'cursor',
    }),
  };
}

export function createNewspaperEvent(state: GameState): InteractiveEvent {
  const unitCost = NEWSPAPER_MARKET_ENTRY.buyPrice;
  const defaultQty = getPreferredNewspaperQty(state);
  const basePresets = [5, 10, 15, 20, 30, 50];
  const presets = basePresets.includes(defaultQty)
    ? basePresets
    : [...basePresets, defaultQty].sort((a, b) => a - b);
  return {
    id: `newspaper_contract_${state.year}_${state.month}`,
    badge: 'イシュワルド新聞・1ヵ月契約のご案内',
    lines: [
      {
        speaker: 'ruveru',
        expression: 'happy',
        text: 'ティコ、お店の評判が上がってきたおかげで、イシュワルド新聞社から1ヵ月契約のオファーが届きましたよ！',
      },
      {
        speaker: 'tico',
        expression: 'surprised',
        text: 'わぁっ！市場には売っていない「イシュワルド新聞」をうちのお店でも扱えるようになるの！？',
      },
      {
        speaker: 'ruveru',
        expression: 'normal',
        text: `はい。契約期間（${NEWSPAPER_CONTRACT_DAYS}日間）は毎朝決まった部数（仕入${unitCost}G→売値128G）が届きます。部数は今しか設定できず、途中解約はお金が足りない時だけです。売れ残りは翌朝すべて廃棄されるので気をつけてくださいね。`,
      },
    ],
    choicePrompt: '「イシュワルド新聞」の1ヵ月契約を結びますか？',
    yesNote: `1ヵ月（${NEWSPAPER_CONTRACT_DAYS}日）固定・市場販売なし・翌朝廃棄`,
    quantityPicker: {
      label: '毎朝の仕入れ部数を選択',
      unit: '部',
      min: NEWSPAPER_MIN_DAILY_QTY,
      max: NEWSPAPER_MAX_DAILY_QTY,
      defaultQty,
      presets,
      unitCost,
      summaryText: (qty) =>
        `1日の仕入額 ${(qty * unitCost).toLocaleString()}G（${NEWSPAPER_CONTRACT_DAYS}日間目安 ${(qty * unitCost * NEWSPAPER_CONTRACT_DAYS).toLocaleString()}G）`,
    },
    yesReaction: {
      speaker: 'tico',
      expression: 'happy',
      text: 'お願いしまーす！部数をよく考えて決めたし、棚に並べて毎日売り切るぞー！',
    },
    noReaction: {
      speaker: 'ruveru',
      expression: 'normal',
      text: 'わかりました。こちらからは自由に申し込めないので、また新聞社から案内が来たときに考えましょう。',
    },
    onYes: (prev, selectedQty) => ({
      nextState: prev.newspaperSubscribed
        ? prev
        : subscribeNewspaper(prev, selectedQty ?? defaultQty),
      sfx: 'alchemy_ok',
    }),
    onNo: (prev) => ({
      nextState: prev,
      sfx: 'cursor',
    }),
  };
}

export function createHerbMarketEvent(state: GameState): InteractiveEvent {
  return {
    id: `herb_${state.year}_${state.month}_${state.day}`,
    badge: '特売日「薬草市」開催',
    lines: [
      {
        speaker: 'ruveru',
        expression: 'happy',
        text: `ティコ、今日（${state.day}日）は街の「薬草市」の日ですよ！`,
      },
      {
        speaker: 'tico',
        expression: 'happy',
        text: 'わーい！市場で薬草や素材がお得に並んでいる日だよね！加工の材料も集めたいなぁ。',
      },
      {
        speaker: 'ruveru',
        expression: 'normal',
        text: '売り切れる前に、さっそく市場をのぞいてみますか？',
      },
    ],
    choicePrompt: '薬草市が開催中の市場を開きますか？',
    yesReaction: {
      speaker: 'tico',
      expression: 'happy',
      text: 'うん、行こう行こう！いい薬草をたっぷり仕入れちゃうよ！',
    },
    noReaction: {
      speaker: 'ruveru',
      expression: 'normal',
      text: '承知しました。市場は19時まで開いていますから、後で行くこともできますよ。',
    },
    onYes: (prev) => ({
      nextState: prev,
      openPanel: 'market',
      sfx: 'action',
    }),
    onNo: (prev) => ({
      nextState: prev,
      sfx: 'cursor',
    }),
  };
}

export function detectSpecialEvent(
  state: GameState,
  seenKeys: Set<string>,
  _options?: { newlyFever?: boolean }
): InteractiveEvent | null {
  // 1. 毎月29日: 宝くじ発売（最優先）
  if (state.day === 29 && !state.hasLotteryTicket) {
    const key = `lottery_${state.year}_${state.month}`;
    if (!seenKeys.has(key)) {
      return createLotteryEvent(state);
    }
  }

  // 2. 借金完済可能になったとき
  if (!state.debtPaidOff && state.debt > 0 && state.gold + state.bankDeposit >= state.debt) {
    const key = 'debt_ready_prompt';
    if (!seenKeys.has(key)) {
      return createDebtReadyEvent(state);
    }
  }

  // 3. ある程度進行したら: イシュワルド新聞の仕入れ契約オファー（未契約時）
  if (!state.newspaperSubscribed && isNewspaperOfferUnlocked(state)) {
    const key = `newspaper_contract_${state.year}_${state.month}`;
    if (!seenKeys.has(key)) {
      return createNewspaperEvent(state);
    }
  }

  // 4. 8・18・28日: 薬草市開催日（市場営業中）
  if (isHerbMarketDay(state.day) && isMarketOrBankOpen(state.timeMinutes)) {
    const key = `herb_${state.year}_${state.month}_${state.day}`;
    if (!seenKeys.has(key)) {
      return createHerbMarketEvent(state);
    }
  }

  return null;
}
