import React, { useEffect, useRef, useState } from 'react';
import { RpgIcon } from './RpgIcon';
import { ASSET_PATHS, ExpeditionReturnReport, GameState } from '../game/gameData';
import { getAreaQuantityBonus, getExpeditionCost, getExpeditionDays } from '../game/gameEngine';
import { playSfx } from '../game/sfx';
import { SPEC_EXPLORATION_TABLES, SPEC_ITEM_MAP } from '../game/specCatalog';

export type ExpeditionInstruction =
  | { type: 'repeat' }
  | { type: 'custom'; areaId: string; targetDropKey: string | null }
  | { type: 'rest' };

interface ExpeditionReportModalProps {
  report: ExpeditionReturnReport;
  state: GameState;
  onInstruct: (instruction: ExpeditionInstruction) => void;
  onFinish: () => void;
}

type ReportDialogueLine = {
  speaker: 'tico' | 'explorer';
  ticoExpr?: keyof typeof ASSET_PATHS.ticoExpressions;
  expExpr?: string;
  text: string;
};

function buildReportDialogue(report: ExpeditionReturnReport): ReportDialogueLine[] {
  const isFiru = report.explorer === 'firu';
  const mode = report.mode ?? 'explore';
  const lvNoteFiru = report.lvUp > 0 ? `おかげで腕も上がってLv+${report.lvUp}になったよ！` : '';
  const lvNoteSio = report.lvUp > 0 ? `いい鍛錬になった（Lv+${report.lvUp}）。` : '';
  const discNoteFiru = report.newlyDiscovered ? 'しかも初めて見る新発見だよ！' : '';
  const discNoteSio = report.newlyDiscovered ? 'これまで見かけなかった新発見の品だ。' : '';

  // Training mode report
  if (mode === 'train') {
    const expTxt = report.expGained ? `EXP+${report.expGained}` : '';
    const atkTxt = report.trainingAtkGain ? `ATK+${report.trainingAtkGain}` : '';
    const gains = [expTxt, atkTxt].filter(Boolean).join('・') || 'いい汗かいた';
    return isFiru
      ? [
          {
            speaker: 'explorer',
            expExpr: 'happy',
            text: `ただいまーっ！「${report.areaName}」を終えて戻ってきたよ！成果は${gains}！${lvNoteFiru}`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'happy',
            text: `おかえりフィル！どんどん強くなってるね！次の魔物やボスもきっと大丈夫だよ！`,
          },
        ]
      : [
          {
            speaker: 'explorer',
            expExpr: 'normal',
            text: `戻ったぞ。「${report.areaName}」を完了した。成果は${gains}だ。${lvNoteSio}`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'happy',
            text: `お疲れさまですシオさん！強くなった姿、すごく頼もしいです！`,
          },
        ];
  }

  // Boss battle mode report
  if (mode === 'boss') {
    const bossName = report.monsterName ?? 'エリアの主';
    const unlockParts: string[] = [];
    if (report.unlockedRank) unlockParts.push(`R${report.unlockedRank}加工`);
    if (report.unlockedMarketNames && report.unlockedMarketNames.length > 0) {
      unlockParts.push(`市場新武器（${report.unlockedMarketNames.join('・')}）`);
    }
    const unlockNote = unlockParts.length > 0 ? `しかも${unlockParts.join('と')}が解放されたよ！` : '';

    if (report.battleWon) {
      return isFiru
        ? [
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `やったーっ！！「${report.areaName}」のボス「${bossName}」を倒したよ！${lvNoteFiru}`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `ええっ、本当に討伐したの！？すごいよフィル！！${unlockNote}`,
            },
            {
              speaker: 'explorer',
              expExpr: 'blush',
              text: report.bonusItemName
                ? `戦利品で「${report.bonusItemName}×${report.bonusQty ?? 1}」も持ち帰ったよ！次のエリアも任せてね！`
                : `これでアステリアの街も大盛り上がりだね！またいつでも呼んでよ！`,
            },
          ]
        : [
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `戻ったぞ。激戦の末、「${report.areaName}」の主「${bossName}」を討ち果たした。${lvNoteSio}`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `さすがシオさん！街の英雄ですね！！${unlockNote}`,
            },
            {
              speaker: 'explorer',
              expExpr: 'normal',
              text: report.bonusItemName
                ? `討伐報酬として「${report.bonusItemName}×${report.bonusQty ?? 1}」を持ち帰った。役立ててくれ。`
                : `次の難所にも備えておこう。武器や訓練でさらに力を高めてくれ。`,
            },
          ];
    }

    return isFiru
      ? [
          {
            speaker: 'explorer',
            expExpr: 'sweat',
            text: `うぅ…「${report.areaName}」のボス「${bossName}」は強かったよ…今は負けて撤退しちゃった。`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'sad',
            text: `無事で本当によかったよフィル！武器を装備したり訓練や経験値アイテムで鍛えてから再挑戦しよう！`,
          },
        ]
      : [
          {
            speaker: 'explorer',
            expExpr: 'tired',
            text: `すまない、ティコ。「${report.areaName}」の主「${bossName}」は手強かった。一度体制を立て直そう。`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'sad',
            text: `無理しないでくださいねシオさん！しっかり休んで、装備を整えてからリベンジしましょう！`,
          },
        ];
  }

  // Explore monster battle summary snippet
  const injuryNote =
    report.injured !== 'none'
      ? `しかも${report.injured === 'heavy' ? '重傷' : '軽傷'}を負って治療費${(report.medicalCost ?? 0).toLocaleString()}G（休養${report.injuryDays ?? 1}日）になったよ…`
      : '';
  const monsterNote = report.monsterName
    ? report.battleWon
      ? `途中で「${report.monsterName}」と戦って勝利！${report.bonusItemName ? `「${report.bonusItemName}×${report.bonusQty ?? 1}」もゲット！` : ''}`
      : `「${report.monsterName}」に敗北して撤退したよ…${injuryNote}`
    : injuryNote;

  if (report.succeeded && report.foundItemName) {
    // 0個（倉庫の種類枠がいっぱいで持ち帰れなかった）
    if (report.qty <= 0) {
      return isFiru
        ? [
            {
              speaker: 'explorer',
              expExpr: 'sweat',
              text: `ただいまー…ティコ！「${report.areaName}」で「${report.foundItemName}」を見つけたのに、倉庫の種類枠がいっぱいで持ち帰れなかったよ…`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `あっ、本当だ！大工さんに種類枠を増築してもらうか、不要な商品を整理しなきゃね！`,
            },
          ]
        : [
            {
              speaker: 'explorer',
              expExpr: 'sad',
              text: `戻ったぞ。「${report.areaName}」で「${report.foundItemName}」を見つけたが、倉庫の種類枠が満杯で持ち帰れなかった。`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `すみませんシオさん！倉庫を整理するか、大工さんに拡張をお願いしておきますね！`,
            },
          ];
    }

    // 少量（1〜3個）
    if (report.qty <= 3) {
      return isFiru
        ? [
            {
              speaker: 'explorer',
              expExpr: report.newlyDiscovered ? 'happy' : 'sweat',
              text: `ただいまー、ティコ！「${report.areaName}」から「${report.foundItemName}」を${report.qty}個持ち帰ったよ！${discNoteFiru || 'まだ慣れなくて数は控えめだけど、大事に運んできたんだ！'}`,
            },
            {
              speaker: 'tico',
              ticoExpr: report.newlyDiscovered ? 'surprised' : 'happy',
              text: report.newlyDiscovered
                ? `わぁっ、新発見！？${report.qty}個でもすごい収穫だよフィル！次回から狙い撃ちもできるね！`
                : `おかえりフィル！${report.qty}個でも立派な収穫だよ！何度も通えばもっと見つけられるようになるはず！`,
            },
            {
              speaker: 'explorer',
              expExpr: report.battleWon ? 'happy' : 'normal',
              text: `${monsterNote} ${lvNoteFiru}次はもっとたくさん見つけてみせるよ！どこへ行こうか？`.trim(),
            },
          ]
        : [
            {
              speaker: 'explorer',
              expExpr: report.newlyDiscovered ? 'happy' : 'normal',
              text: `戻ったぞ、ティコ。「${report.areaName}」から「${report.foundItemName}」を${report.qty}個確保してきた。${discNoteSio || '数は少ないが品質は悪くない。'}`,
            },
            {
              speaker: 'tico',
              ticoExpr: report.newlyDiscovered ? 'surprised' : 'happy',
              text: report.newlyDiscovered
                ? `わぁ、新発見ですね！少ない数でもすごく貴重です、ありがとうございます！`
                : `おかえりなさい、シオさん！大切に棚に並べて売りますね！`,
            },
            {
              speaker: 'explorer',
              expExpr: report.battleWon ? 'happy' : 'normal',
              text: `${monsterNote} ${lvNoteSio}次の指示を頼む。`.trim(),
            },
          ];
    }

    // ほどほど（4〜9個）
    if (report.qty <= 9) {
      return isFiru
        ? [
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `ただいま戻ったよ、ティコ！「${report.areaName}」から「${report.foundItemName}」を${report.qty}個持ち帰ったよ！${discNoteFiru || 'いい感じに集まってきたね！'}`,
            },
            {
              speaker: 'tico',
              ticoExpr: report.newlyDiscovered ? 'surprised' : 'happy',
              text: `おかえりフィル！${report.qty}個もあればお店でもしっかり売れるね！${report.newlyDiscovered ? 'しかも新発見なんて最高だよ！' : 'ありがとう！'}`,
            },
            {
              speaker: 'explorer',
              expExpr: report.battleWon ? 'happy' : 'normal',
              text: `${monsterNote} ${lvNoteFiru}このまま同じ探索を続ける？それとも他のアイテムを狙う？`.trim(),
            },
          ]
        : [
            {
              speaker: 'explorer',
              expExpr: 'normal',
              text: `ただいま戻った。「${report.areaName}」から「${report.foundItemName}」を${report.qty}個持ち帰ったぞ。${discNoteSio || '順調な成果だ。'}`,
            },
            {
              speaker: 'tico',
              ticoExpr: report.newlyDiscovered ? 'surprised' : 'happy',
              text: `おかえりなさい、シオさん！${report.qty}個もしっかり回収してくれて助かります！${report.newlyDiscovered ? '新発見もうれしいです！' : ''}`,
            },
            {
              speaker: 'explorer',
              expExpr: report.battleWon ? 'happy' : 'normal',
              text: `${monsterNote} ${lvNoteSio}次の指示を聞こう。同じ場所へ向かうか、別の品を狙うか選んでくれ。`.trim(),
            },
          ];
    }

    // たっぷり（10〜19個）
    if (report.qty <= 19) {
      return isFiru
        ? [
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `ただいまーっ！見て見てティコ！「${report.areaName}」で「${report.foundItemName}」をどっさり${report.qty}個も回収してきたよ！袋がパンパン！${discNoteFiru}`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `うわぁ、${report.qty}個も！？すごいよフィル！棚に並べたらお客さんも大喜びだね！`,
            },
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `${monsterNote} ${lvNoteFiru}この調子でどんどん稼いじゃおう！次はどうする？`.trim(),
            },
          ]
        : [
            {
              speaker: 'explorer',
              expExpr: 'happy',
              text: `戻ったぞ、ティコ。「${report.areaName}」の地形もすっかり頭に入った。「${report.foundItemName}」を${report.qty}個持ち帰ったぞ。${discNoteSio}`,
            },
            {
              speaker: 'tico',
              ticoExpr: 'surprised',
              text: `わぁっ、${report.qty}個もですか！？さすがシオさん、頼もしすぎます！`,
            },
            {
              speaker: 'explorer',
              expExpr: 'normal',
              text: `${monsterNote} ${lvNoteSio}まだ余力はある。次の探索先を指示してくれ。`.trim(),
            },
          ];
    }

    // 大豊作（20個以上）
    return isFiru
      ? [
          {
            speaker: 'explorer',
            expExpr: 'happy',
            text: `ただいまー！！大収穫だよティコ！！「${report.areaName}」で「${report.foundItemName}」をなんと${report.qty}個も担いできたよ！もう運びきれないくらい！${discNoteFiru}`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'surprised',
            text: `ええっ！？${report.qty}個も持って帰ってきたの！？フィル、もはや伝説の冒険者だよー！！`,
          },
          {
            speaker: 'explorer',
            expExpr: 'blush',
            text: `${monsterNote} えへへ、褒められちゃった！${lvNoteFiru}よし、次もバッチリ任せてよ！`.trim(),
          },
        ]
      : [
          {
            speaker: 'explorer',
            expExpr: 'happy',
            text: `ただいま戻った。「${report.areaName}」で過去最高クラスの大収穫だ。「${report.foundItemName}」を${report.qty}個運び込んだぞ。${discNoteSio}`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'surprised',
            text: `ひゃぁっ、${report.qty}個！？お店の倉庫が宝の山になっちゃいますね！ありがとうございます！`,
          },
          {
            speaker: 'explorer',
            expExpr: 'happy',
            text: `${monsterNote} ${lvNoteSio}店の繁盛が楽しみだな。次はどう動くか決めてくれ。`.trim(),
          },
        ];
  }

  if (report.injured === 'heavy') {
    return isFiru
      ? [
          {
            speaker: 'explorer',
            expExpr: 'sweat',
            text: `いってて…ただいま、ティコ。「${report.areaName}」でちょっと油断してケガしちゃった…`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'sad',
            text: `うわっ、大丈夫！？無理しないで、しばらくゆっくり休んでてね！`,
          },
        ]
      : [
          {
            speaker: 'explorer',
            expExpr: 'tired',
            text: `すまない、ティコ。「${report.areaName}」で少し深追いして重傷を負ってしまった…休養をもらう。`,
          },
          {
            speaker: 'tico',
            ticoExpr: 'sad',
            text: `大変…！お店のことは大丈夫だから、傷が治るまでしっかり休んでくださいね！`,
          },
        ];
  }

  return isFiru
    ? [
        {
          speaker: 'explorer',
          expExpr: 'sigh',
          text: `ただいまー…ごめん、今回は「${report.areaName}」で目ぼしいものを見つけられなかったよ… ${monsterNote}`.trim(),
        },
        {
          speaker: 'tico',
          ticoExpr: 'normal',
          text: `無事でよかったよ、フィル！気を取り直して次はどうしようか？`,
        },
      ]
    : [
        {
          speaker: 'explorer',
          expExpr: 'sad',
          text: `戻ったぞ。だがすまない、今回は「${report.areaName}」で成果を挙げられなかった。 ${monsterNote}`.trim(),
        },
        {
          speaker: 'tico',
          ticoExpr: 'normal',
          text: `お疲れさまでした、シオさん！次はどこをお願いしましょうか？`,
        },
      ];
}

export const ExpeditionReportModal: React.FC<ExpeditionReportModalProps> = ({
  report,
  state,
  onInstruct,
  onFinish,
}) => {
  const isFiru = report.explorer === 'firu';
  const explorerName = isFiru ? 'フィル' : 'シオ';
  const explorerLv = isFiru ? state.firuLv : state.sioLv;
  const injuryDays = isFiru ? (state.firuInjuryDays ?? 0) : (state.sioInjuryDays ?? 0);
  const areas = SPEC_EXPLORATION_TABLES[report.explorer];
  const unlockedAreas = state.unlockedAreaIds ?? ['cape'];
  const discoveredKeys = state.discoveredDropKeys ?? [];

  const lines = buildReportDialogue(report);
  const [lineIndex, setLineIndex] = useState(0);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [pickedAreaId, setPickedAreaId] = useState(report.areaId);
  const [pickedDropKey, setPickedDropKey] = useState<string | null>(report.targetDropKey);
  const [closingLine, setClosingLine] = useState<ReportDialogueLine | null>(null);
  const autoCancelledRef = useRef(false);

  useEffect(() => {
    setLineIndex(0);
    setShowCustomPicker(false);
    setPickedAreaId(report.areaId);
    setPickedDropKey(report.targetDropKey);
    setClosingLine(null);
    autoCancelledRef.current = false;
    if (report.injured !== 'none') {
      playSfx('injury', state.soundEnabled);
    } else if (report.mode === 'boss' && report.battleWon) {
      playSfx('alchemy_ok', state.soundEnabled);
    } else if (report.mode === 'train') {
      playSfx('exp_item', state.soundEnabled);
    }
  }, [report.id, report.areaId, report.targetDropKey, report.injured, report.mode, report.battleWon, state.soundEnabled]);

  const isAtOrders = closingLine === null && lineIndex >= lines.length - 1;
  const currentLine = closingLine ?? lines[Math.min(lineIndex, lines.length - 1)];

  // Resolve portraits
  let ticoExpr: keyof typeof ASSET_PATHS.ticoExpressions = 'normal';
  let expExpr = 'normal';
  const history = closingLine ? [...lines, closingLine] : lines.slice(0, lineIndex + 1);
  for (const h of history) {
    if (h.speaker === 'tico' && h.ticoExpr) ticoExpr = h.ticoExpr;
    if (h.speaker === 'explorer' && h.expExpr) expExpr = h.expExpr;
  }

  const explorerPortrait = isFiru
    ? ASSET_PATHS.firuExpressions[expExpr as keyof typeof ASSET_PATHS.firuExpressions] ??
      ASSET_PATHS.firuExpressions.normal
    : ASSET_PATHS.sioExpressions[expExpr as keyof typeof ASSET_PATHS.sioExpressions] ??
      ASSET_PATHS.sioExpressions.normal;

  const reportMode = report.mode ?? 'explore';
  const isExploreMode = reportMode === 'explore';
  const reportArea = areas.find((a) => a.id === report.areaId) ?? areas[0];
  const repeatCost = getExpeditionCost(report.explorer, reportArea.areaNumber);
  const unlockedAreaList = areas.filter((a) => unlockedAreas.includes(a.id));
  const minUnlockedAreaCost =
    unlockedAreaList.length > 0
      ? Math.min(...unlockedAreaList.map((a) => getExpeditionCost(report.explorer, a.areaNumber)))
      : repeatCost;
  const cannotAffordAnyArea = state.gold < minUnlockedAreaCost;
  const pickedArea = areas.find((a) => a.id === pickedAreaId) ?? areas[0];
  const pickedAreaDays = getExpeditionDays(explorerLv, pickedArea.areaNumber, state.goalStage ?? 0);
  const pickedCost = getExpeditionCost(report.explorer, pickedArea.areaNumber);
  const foundItemDef = report.foundItemId ? SPEC_ITEM_MAP[report.foundItemId] : null;

  useEffect(() => {
    if (isAtOrders && injuryDays <= 0 && cannotAffordAnyArea && !autoCancelledRef.current) {
      autoCancelledRef.current = true;
      onInstruct({ type: 'rest' });
      setClosingLine({
        speaker: 'explorer',
        expExpr: 'normal',
        text: isFiru
          ? `お金が足りないみたいだから（所持${state.gold.toLocaleString()}G／最安${minUnlockedAreaCost.toLocaleString()}G）、継続の依頼は自動でキャンセルして休んでおくね！`
          : `資金が足りないようだ（所持${state.gold.toLocaleString()}G／最安${minUnlockedAreaCost.toLocaleString()}G）。継続の契約は自動的にキャンセルし、待機しておこう。`,
      });
    }
  }, [isAtOrders, injuryDays, cannotAffordAnyArea, isFiru, state.gold, minUnlockedAreaCost, onInstruct]);

  const handleAdvance = () => {
    if (closingLine) {
      onFinish();
      return;
    }
    if (lineIndex < lines.length - 1) {
      setLineIndex((i) => i + 1);
    }
  };

  const handleOrder = (instruction: ExpeditionInstruction) => {
    if (instruction.type === 'repeat' && state.gold < repeatCost) {
      onInstruct({ type: 'rest' });
      setClosingLine({
        speaker: 'explorer',
        expExpr: 'normal',
        text: isFiru
          ? `おっと、依頼料が足りないみたいだから（${repeatCost.toLocaleString()}G）、今回の継続は自動でキャンセルして休んでおくね！`
          : `依頼料（${repeatCost.toLocaleString()}G）が不足しているため、継続の契約は自動的にキャンセルし、待機しておこう。`,
      });
      return;
    }
    if (instruction.type === 'custom') {
      const targetArea = areas.find((a) => a.id === instruction.areaId) ?? pickedArea;
      const targetCost = getExpeditionCost(report.explorer, targetArea.areaNumber);
      if (state.gold < targetCost) {
        onInstruct({ type: 'rest' });
        setClosingLine({
          speaker: 'explorer',
          expExpr: 'normal',
          text: isFiru
            ? `おっと、依頼料が足りないみたいだから（${targetCost.toLocaleString()}G）、今回の出発は自動でキャンセルして休んでおくね！`
            : `依頼料（${targetCost.toLocaleString()}G）が不足しているため、出発の契約は自動的にキャンセルし、待機しておこう。`,
        });
        return;
      }
      onInstruct(instruction);
      const targetDrop = instruction.targetDropKey
        ? targetArea.drops.find((d) => d.dropKey === instruction.targetDropKey)
        : null;
      const targetLabel = targetDrop ? `「${targetDrop.itemName}」狙いで` : '自由探索で';
      setClosingLine({
        speaker: 'explorer',
        expExpr: 'happy',
        text: isFiru
          ? `オッケー！「${targetArea.name}」へ${targetLabel}出発してくるね！`
          : `承知した。「${targetArea.name}」へ${targetLabel}向かおう。成果を待っていてくれ。`,
      });
      return;
    }
    onInstruct(instruction);
    if (instruction.type === 'repeat') {
      setClosingLine({
        speaker: 'explorer',
        expExpr: 'happy',
        text: isFiru
          ? `了解！それじゃあもう一回「${report.areaName}」へ行ってくるね！`
          : `わかった。再び「${report.areaName}」へ向かおう。任せておけ。`,
      });
    } else {
      setClosingLine({
        speaker: 'explorer',
        expExpr: 'normal',
        text: isFiru
          ? `ありがとうティコ！ちょっと休んでから、またいつでも声をかけてね！`
          : `助かる。しっかり英気を養っておく。必要になったら声をかけてくれ。`,
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (closingLine) {
          e.preventDefault();
          onFinish();
        } else if (lineIndex < lines.length - 1) {
          e.preventDefault();
          setLineIndex((i) => i + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closingLine, lineIndex, lines.length, onFinish]);

  const isTicoSpeaking = currentLine.speaker === 'tico';

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isAtOrders) return;
    if ((e.target as HTMLElement | null)?.closest('button, a, input, select, textarea, label')) return;
    handleAdvance();
  };

  return (
    <div
      className={`absolute inset-0 z-50 bg-black/60 flex flex-col justify-between p-4 select-none ${
        isAtOrders ? '' : 'cursor-pointer'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`${explorerName}の探索帰還報告`}
      onClick={handleOverlayClick}
    >
      {/* Top Badge */}
      <div className="flex justify-center">
        <div className="px-4 py-1 rounded-full bg-gradient-to-b from-[#2b3768] to-[#171f40] border-2 border-[#e2be68] text-[#fde68a] text-[14px] font-extrabold tracking-wide shadow-lg">
          {reportMode === 'train'
            ? `訓練完了報告 — ${explorerName}（Lv${explorerLv}）`
            : reportMode === 'boss'
              ? `ボス討伐報告 — ${explorerName}（Lv${explorerLv}）`
              : `探索帰還報告 — ${explorerName}（Lv${explorerLv}）`}
        </div>
      </div>

      {/* Center Result Card + Instruction Panel */}
      <div className="flex-1 flex flex-col items-center justify-center gap-2.5 my-2 min-h-0">
        {/* Loot / Result Summary Pill */}
        <div className="w-full max-w-[600px] rounded-[10px] bg-gradient-to-r from-[#24160c]/95 via-[#321e10]/95 to-[#24160c]/95 border-2 border-[#d4a459] px-4 py-2.5 flex items-center justify-between gap-3 text-[#fef3c7] shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            {foundItemDef ? (
              <img
                src={foundItemDef.icon}
                alt=""
                className="pixel-art w-10 h-10 object-contain shrink-0 bg-black/25 rounded p-0.5"
              />
            ) : (
              <span className="text-[26px] leading-none shrink-0">
                {reportMode === 'train'
                  ? ''
                  : reportMode === 'boss'
                    ? report.battleWon
                      ? ''
                      : ''
                    : report.injured !== 'none'
                      ? ''
                      : ''}
              </span>
            )}
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="text-[15.5px] font-extrabold truncate">
                {reportMode === 'train'
                  ? `「${report.areaName}」を完了！（${report.expGained ? `EXP+${report.expGained}` : ''}${report.trainingAtkGain ? ` / ATK+${report.trainingAtkGain}` : ''}）`
                  : reportMode === 'boss'
                    ? report.battleWon
                      ? `「${report.monsterName ?? 'ボス'}」討伐成功！`
                      : `「${report.monsterName ?? 'ボス'}」に敗北・撤退`
                    : report.succeeded && report.foundItemName
                      ? `${report.foundItemName} × ${report.qty} を持ち帰った！`
                      : report.injured === 'heavy'
                        ? `「${report.areaName}」で重傷（休養が必要）`
                        : `「${report.areaName}」から帰還（成果なし）`}
              </div>
              <div className="text-[12.5px] font-bold text-[#fde68a]/90 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>場所: {report.areaName}</span>
                {report.newlyDiscovered && <span className="text-amber-300">新発見！</span>}
                {report.lvUp > 0 && <span className="text-emerald-300">⬆Lv+{report.lvUp}</span>}
                {report.expGained && reportMode !== 'train' ? <span className="text-sky-200">EXP+{report.expGained}</span> : null}
                {report.monsterName && reportMode === 'explore' && (
                  <span className={report.battleWon ? 'text-emerald-300' : 'text-rose-300'}>
                    {report.monsterName}に{report.battleWon ? '勝利' : '敗退'}
                  </span>
                )}
                {report.injured !== 'none' && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-900/90 border border-rose-400 text-rose-100 tabular-nums">
                    {report.injured === 'heavy' ? '重傷' : '軽傷'}
                    {report.medicalCost ? ` / 治療-${report.medicalCost.toLocaleString()}G` : ''}
                    {report.injuryDays ? ` / 休養${report.injuryDays}日` : ''}
                  </span>
                )}
                {report.bonusItemName && (
                  <span className="text-yellow-300">
                    戦利品: {report.bonusItemName}×{report.bonusQty ?? 1}
                  </span>
                )}
                {report.unlockedRank && (
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/30 border border-amber-300 text-amber-100">
                    R{report.unlockedRank}加工解禁！
                  </span>
                )}
                {report.unlockedMarketNames && report.unlockedMarketNames.length > 0 && (
                  <span className="text-amber-200">
                    新武器: {report.unlockedMarketNames.join('・')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Center Instruction Menu (appears after dialogue finishes) */}
        {isAtOrders && (
          <div className="w-full max-w-[600px] rounded-[12px] bg-gradient-to-b from-[#1f2952]/95 to-[#121836]/95 border-[2.5px] border-[#e2be68] shadow-[0_14px_38px_rgba(0,0,0,0.75)] px-4 py-3.5 flex flex-col gap-2.5">
            {!showCustomPicker ? (
              <>
                <div className="text-center text-[15.5px] font-extrabold text-[#fde68a]">
                  {explorerName}への次の指示を選んでください
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {isExploreMode && (
                    <button
                      type="button"
                      disabled={injuryDays > 0 || state.gold < repeatCost}
                      onClick={() => handleOrder({ type: 'repeat' })}
                      className="py-2.5 px-4 rounded-[8px] border-2 border-[#f6d97e] bg-gradient-to-b from-[#d97706] to-[#9a3412] text-[#fffbeb] text-[15px] font-extrabold shadow cursor-pointer hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between"
                    >
                      <span><RpgIcon name="refresh" className="w-3.5 h-3.5 mr-1" />もう一度「{report.areaName}」の探索を頼む</span>
                      <span className="text-[12px] text-[#fef3c7] tabular-nums">
                        {injuryDays > 0
                          ? `休養中(あと${injuryDays}日)`
                          : state.gold < repeatCost
                            ? `資金不足(${repeatCost.toLocaleString()}G)`
                            : `依頼料 ${repeatCost.toLocaleString()}G`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={injuryDays > 0 || cannotAffordAnyArea}
                    onClick={() => setShowCustomPicker(true)}
                    className="py-2.5 px-4 rounded-[8px] border-2 border-[#93c5fd] bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] text-[#eff6ff] text-[15px] font-extrabold shadow cursor-pointer hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between"
                  >
                    <span><RpgIcon name="target" className="w-3.5 h-3.5 mr-1" />探索地・アイテムを指定して出発させる</span>
                    <span className="text-[12px] text-[#dbeafe] tabular-nums">
                      {injuryDays > 0
                        ? `休養中(あと${injuryDays}日)`
                        : cannotAffordAnyArea
                          ? `資金不足(最安${minUnlockedAreaCost.toLocaleString()}G)`
                          : 'エリア＆狙い選択'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOrder({ type: 'rest' })}
                    className="py-2 px-4 rounded-[8px] border-2 border-[#cbd5e1]/70 bg-gradient-to-b from-[#334155] to-[#1e293b] text-[#f8fafc] text-[14.5px] font-extrabold shadow cursor-pointer hover:brightness-110 flex items-center justify-between"
                  >
                    <span><RpgIcon name="cup" className="w-3.5 h-3.5 mr-1" />今回は休ませる（待機にして報告を閉じる）</span>
                    <span className="text-[12px] text-[#cbd5e1]">あとで指示可能</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[14.5px] font-extrabold text-[#fde68a]">
                    <RpgIcon name="target" className="w-3.5 h-3.5 mr-1" />探索先と回収したいアイテムを指定
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomPicker(false)}
                    className="px-2.5 py-0.5 rounded bg-slate-700 text-slate-100 text-[12px] font-bold cursor-pointer hover:brightness-110"
                  >
                    戻る
                  </button>
                </div>

                {/* Area selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  {areas.map((area) => {
                    const isUnlocked = unlockedAreas.includes(area.id);
                    const rate = Math.max(5, Math.min(90, explorerLv + area.modifier));
                    const days = getExpeditionDays(explorerLv, area.areaNumber);
                    const areaCost = getExpeditionCost(report.explorer, area.areaNumber);
                    const runs = state.areaExploreCounts?.[area.id] ?? 0;
                    const bonus = getAreaQuantityBonus(runs);
                    const active = area.id === pickedArea.id;
                    return (
                      <button
                        key={area.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => {
                          setPickedAreaId(area.id);
                          setPickedDropKey(null);
                        }}
                        className={`px-2 py-1 rounded-[6px] border text-left text-[12.5px] font-bold truncate ${
                          !isUnlocked
                            ? 'bg-slate-800/60 border-slate-700 text-slate-500 cursor-not-allowed'
                            : active
                              ? 'bg-amber-600/90 border-[#fde68a] text-white cursor-pointer'
                              : 'bg-slate-800/90 border-slate-500/70 text-slate-100 cursor-pointer hover:bg-slate-700'
                        }`}
                      >
                        <div className="truncate">{isUnlocked ? area.name : '？？？'}</div>
                        <div className="text-[10.5px] opacity-85 tabular-nums">
                          {isUnlocked
                            ? `${rate}% / ${days}日 / ${areaCost.toLocaleString()}G${bonus > 0 ? ` (+${bonus})` : ''}`
                            : '未解放'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Target item selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickedDropKey(null)}
                    className={`px-2 py-1 rounded-[6px] border text-left text-[12px] font-bold truncate cursor-pointer ${
                      pickedDropKey === null
                        ? 'bg-emerald-700 border-emerald-300 text-white'
                        : 'bg-slate-800/90 border-slate-600 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {pickedDropKey === null ? '› ' : ''}自由探索（新発見）
                  </button>
                  {pickedArea.drops.map((drop) => {
                    const found = discoveredKeys.includes(drop.dropKey);
                    const active = pickedDropKey === drop.dropKey;
                    return (
                      <button
                        key={drop.dropKey}
                        type="button"
                        disabled={!found}
                        onClick={() => setPickedDropKey(drop.dropKey)}
                        className={`px-2 py-1 rounded-[6px] border text-left text-[12px] font-bold truncate ${
                          !found
                            ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                            : active
                              ? 'bg-emerald-700 border-emerald-300 text-white cursor-pointer'
                              : 'bg-slate-800/90 border-slate-600 text-slate-200 cursor-pointer hover:bg-slate-700'
                        }`}
                      >
                        {active ? '› ' : ''}
                        {found ? drop.itemName : '？？？'}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={state.gold < pickedCost}
                  onClick={() =>
                    handleOrder({
                      type: 'custom',
                      areaId: pickedArea.id,
                      targetDropKey: pickedDropKey,
                    })
                  }
                  className="py-2 px-4 rounded-[8px] border-2 border-[#f6d97e] bg-gradient-to-b from-[#d97706] to-[#9a3412] text-[#fffbeb] text-[14.5px] font-black shadow cursor-pointer hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {state.gold < pickedCost
                    ? `所持金不足（依頼料 ${pickedCost.toLocaleString()}G）`
                    : `「${pickedArea.name}」へ出発させる！（依頼料 ${pickedCost.toLocaleString()}G / 所要 ${pickedAreaDays}日）`}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Portraits & Dialogue Box */}
      <div className="w-full max-w-[780px] mx-auto flex flex-col">
        <div className="flex items-end justify-between px-6 -mb-1 pointer-events-none">
          <div
            className={`transition-all duration-200 ${
              isTicoSpeaking ? 'opacity-100 scale-105 -translate-y-1' : 'opacity-65 scale-95'
            }`}
          >
            <img
              src={ASSET_PATHS.ticoExpressions[ticoExpr]}
              alt="ティコ"
              className="pixel-art w-[82px] h-[82px] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
              draggable={false}
            />
          </div>
          <div
            className={`transition-all duration-200 ${
              !isTicoSpeaking ? 'opacity-100 scale-105 -translate-y-1' : 'opacity-65 scale-95'
            }`}
          >
            <img
              src={explorerPortrait}
              alt={explorerName}
              className="pixel-art w-[82px] h-[82px] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
              draggable={false}
            />
          </div>
        </div>

        <div className={`flex ${isTicoSpeaking ? 'justify-start pl-4' : 'justify-end pr-4'}`}>
          <div className="inline-flex items-center px-4 py-0.5 rounded-t-[8px] bg-[#1a2244] border-2 border-b-0 border-[#e2be68] text-[#fde68a] text-[14.5px] font-extrabold shadow-md">
            {isTicoSpeaking ? 'ティコ' : explorerName}
          </div>
        </div>

        <div
          role={isAtOrders ? undefined : 'button'}
          tabIndex={isAtOrders ? undefined : 0}
          className={`rounded-[10px] bg-gradient-to-b from-[#1a2244] to-[#121731] border-[2.5px] border-[#e2be68] shadow-[0_8px_24px_rgba(0,0,0,0.65),inset_0_0_0_1px_rgba(255,235,170,0.2)] px-6 py-3.5 min-h-[92px] text-[#f8fafc] flex flex-col justify-between relative ${
            isAtOrders ? '' : 'cursor-pointer hover:brightness-105'
          }`}
        >
          <p className="m-0 text-[16.5px] font-bold leading-relaxed pr-8">{currentLine.text}</p>
          <div className="flex items-center justify-between text-[12px] font-bold text-[#cbd5e1]/80 mt-1.5">
            <span>
              {closingLine
                ? '画面タップで閉じる'
                : isAtOrders
                  ? '中央のメニューから次の指示を選んでください'
                  : `報告 ${lineIndex + 1} / ${lines.length}（画面タップで次へ）`}
            </span>
            {!isAtOrders && (
              <span className="text-[14px] text-[#fde68a] animate-bounce" aria-hidden="true">
                ▼
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
