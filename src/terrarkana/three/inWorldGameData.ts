import { generateBalancePuzzle } from '../../games/balance/balanceEngine.ts';
import { generateMagicSquare } from '../../games/magicSquare/magicSquareEngine.ts';
import { generateMatchstickPuzzle } from '../../games/matchsticks/matchstickEngine.ts';
import { generateNumberSequence } from '../../games/numberSequences/sequenceEngine.ts';
import { generateVisualEquation } from '../../games/visualEquations/visualEquationEngine.ts';
import { STAGES_PER_LOGIC_LEVEL } from '../../games/campaignTypes.ts';
import {
  ChoraGameId,
  ChoraGameProgressEntry,
  ExercisePlaceMeta,
  ExerciseSlotInteractionConfig,
  KeypadMode,
  MapPuzzleDiagramKind,
  ObjectConsoleConfig,
  ObjectConsoleType,
  ObjectStateId,
  PuzzleData,
  PuzzleProgressEntry,
  PuzzleSurfaceKind,
} from '../types.ts';
import {
  CHORA_GAMES,
  getChoraGameProgressSummary,
} from '../data/chora.ts';
import {
  COMPLETION_THRESHOLD_PERCENT,
  PlaceExerciseSlot,
  formatMathText,
  getPlaceExerciseProgress,
  getPlaceHintsByDifficulty,
} from '../data/curriculumRegistry.ts';
import { getPuzzleHintsByDifficulty } from '../data/puzzles.ts';

export interface Chora3DStageChallenge {
  prompt: string;
  subline?: string;
  boardRows?: string[][];
  choices?: string[];
  answer: string;
  usesKeypad?: boolean;
  hint: string;
}

export interface InWorldGamePayload {
  objectId: string;
  objectName: string;
  objectDescription: string;
  objectState: ObjectStateId;
  canToggleOpen: boolean;
  usableItemName?: string;
  usableItemFeedback?: string | null;

  mode: 'puzzle' | 'exercises' | 'chora';
  hasPuzzle: boolean;
  hasExercises: boolean;

  surfaceKind: PuzzleSurfaceKind;
  surfaceLabel: string;
  consoleType: ObjectConsoleType;
  consoleConfig?: ObjectConsoleConfig;
  keypadMode: KeypadMode;

  title: string;
  badgeText: string;
  progressText?: string;
  prompt: string;
  expression?: string;
  subline?: string;
  diagramKind?: MapPuzzleDiagramKind;
  boardRows?: string[][];
  choices?: string[];

  inputValue: string;
  expectedSteleTokens: string[];
  isSolved: boolean;
  solvedBannerText?: string;
  errorMsg?: string | null;
  statusMsg?: string | null;

  showHint: boolean;
  hintLevel: 1 | 2 | 3;
  hintTierLabel?: string;
  hintCharacterName?: string;
  hintText?: string;

  // Per gli 8 esercizi del luogo
  exerciseSlots?: Array<{
    slotIndex: number;
    slotNumber: number;
    solved: boolean;
    active: boolean;
    isApprofondimento: boolean;
  }>;

  // Per i santuari della Chora
  choraGameId?: ChoraGameId;
  choraLevelNumber?: number;
  choraStageNumber?: number;
  choraStageSolved?: boolean;
}

export interface InWorldControlDef {
  id: string;
  kind: 'button' | 'key' | 'dial_prev' | 'dial_next' | 'slot' | 'tab' | 'back' | 'hint' | 'choice';
  label: string;
  value?: string;
}

function deterministicSeed(gameId: string, levelIndex: number, stageIndex: number): number {
  let h = 2166136261 >>> 0;
  const key = `${gameId}:${levelIndex}:${stageIndex}`;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 999999) + 17;
}

function shuffleChoices(correct: string, distractors: string[], seed: number): string[] {
  const unique = [correct, ...distractors.filter((d) => d !== correct)].slice(0, 4);
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.abs((seed * (i + 7) + 13) % (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}

export function buildChora3DStageChallenge(
  gameId: ChoraGameId,
  levelIndex: number,
  stageIndex: number
): Chora3DStageChallenge {
  const seed = deterministicSeed(gameId, levelIndex, stageIndex);
  const diff = levelIndex < 3 ? 'EASY' : levelIndex < 7 ? 'MEDIUM' : 'HARD';
  const meta = CHORA_GAMES[gameId];
  const hintLevel: 1 | 2 | 3 = levelIndex < 3 ? 1 : levelIndex < 7 ? 2 : 3;
  const baseHint = meta.hintsByDifficulty[hintLevel].text;

  switch (gameId) {
    case 'sequenze': {
      const p = generateNumberSequence(diff, seed);
      const gd = p.gameData as { sequence?: number[]; ruleDesc?: string };
      return {
        prompt: `Completa la sequenza:  ${(gd.sequence ?? []).join('  ·  ')}  ·  ?`,
        subline: 'Individua la regola tra i numeri e incidi il valore mancante.',
        answer: String(p.correctAnswer).trim(),
        usesKeypad: true,
        hint: gd.ruleDesc ?? baseHint,
      };
    }
    case 'equazioni': {
      const p = generateVisualEquation(diff, seed);
      const gd = p.gameData as {
        rows?: Array<{ items: Array<{ emoji: string }>; operator: string; result: number }>;
        targetItem?: { emoji: string; name: string };
      };
      const lines = (gd.rows ?? []).map(
        (r) => `${r.items.map((it) => it.emoji).join(` ${r.operator} `)} = ${r.result}`
      );
      return {
        prompt: lines.join('   |   '),
        subline: `Quanto vale ${gd.targetItem?.emoji ?? '?'} (${gd.targetItem?.name ?? 'simbolo'})?`,
        answer: String(p.correctAnswer).trim(),
        usesKeypad: true,
        hint: baseHint,
      };
    }
    case 'bilancia': {
      const p = generateBalancePuzzle(diff, seed);
      const ansToken = String(p.correctAnswer).replace(/[^0-9]/g, '');
      const cleanDistractors = (p.distractors ?? []).map((d) => String(d).replace(/[^0-9]/g, ''));
      return {
        prompt: p.questionItalian,
        subline: 'Scegli il peso esatto in kg oppure inseriscilo sui rulli.',
        choices: shuffleChoices(ansToken, cleanDistractors, seed),
        answer: ansToken,
        usesKeypad: false,
        hint: p.explanationStepsItalian?.[0] ?? baseHint,
      };
    }
    case 'quadrati': {
      const p = generateMagicSquare(diff, seed);
      const gd = p.gameData as { grid?: Array<Array<number | null>>; magicSum?: number };
      const rows = (gd.grid ?? []).map((r) => r.map((v) => (v === null ? '?' : String(v))));
      return {
        prompt: `Quadrato Magico · Somma di riga, colonna e diagonale = ${gd.magicSum ?? 15}`,
        subline: 'Trova il numero mancante al posto di ?.',
        boardRows: rows,
        answer: String(p.correctAnswer).trim(),
        usesKeypad: true,
        hint: p.explanationStepsItalian?.[1] ?? baseHint,
      };
    }
    case 'fiammiferi': {
      const p = generateMatchstickPuzzle(diff, seed);
      return {
        prompt: p.questionItalian,
        subline: 'Scegli la correzione esatta per rendere vera l’equazione.',
        choices: shuffleChoices(
          String(p.correctAnswer),
          (p.distractors ?? []).map(String),
          seed
        ),
        answer: String(p.correctAnswer),
        usesKeypad: false,
        hint: baseHint,
      };
    }
    case 'matrici': {
      const step = 1 + (stageIndex % 3);
      const base = 2 + (levelIndex % 4) + (stageIndex % 3);
      const grid = [
        [String(base), String(base + step), String(base + 2 * step)],
        [String(base + 2), String(base + 2 + step), String(base + 2 + 2 * step)],
        [String(base + 4), String(base + 4 + step), '?'],
      ];
      const ans = String(base + 4 + 2 * step);
      return {
        prompt: 'Completa la matrice 3×3 osservando righe e colonne.',
        boardRows: grid,
        choices: shuffleChoices(
          ans,
          [String(Number(ans) + 1), String(Number(ans) - 1), String(Number(ans) + step)],
          seed
        ),
        answer: ans,
        usesKeypad: false,
        hint: baseHint,
      };
    }
    case 'codice': {
      const a = 2 + ((levelIndex + stageIndex) % 5);
      const b = 3 + ((levelIndex * 2 + stageIndex) % 6);
      const c = (a + b) % 9;
      const code = `${a}${b}${c}`;
      return {
        prompt: `Decifra la combinazione a 3 cifre: 1ª cifra = ${a} · 2ª = ${b} · 3ª = (1ª + 2ª) mod 9`,
        subline: 'Ruota i cilindri del lucchetto fino al codice esatto.',
        answer: code,
        usesKeypad: true,
        hint: `La terza cifra è il resto di (${a} + ${b}) ÷ 9.`,
      };
    }
    case 'sudoku': {
      const shift = stageIndex % 4;
      const base = [1, 2, 3, 4];
      const row = (r: number) => base.map((_, c) => String(base[(c + r + shift) % 4]));
      const grid = [row(0), row(2), row(1), row(3)];
      const mR = (levelIndex + stageIndex) % 4;
      const mC = (levelIndex * 3 + stageIndex) % 4;
      const ans = grid[mR][mC];
      grid[mR][mC] = '?';
      return {
        prompt: 'Mini-Sudoku 4×4 · Ogni cifra 1–4 appare una sola volta per riga e colonna.',
        boardRows: grid,
        choices: ['1', '2', '3', '4'],
        answer: ans,
        usesKeypad: false,
        hint: `Controlla le cifre già presenti nella riga ${mR + 1} e nella colonna ${mC + 1}.`,
      };
    }
    case 'pixelarium': {
      const count = 2 + ((levelIndex + stageIndex) % 3);
      const grid = [
        ['■', '□', '■'],
        ['□', '■', '□'],
        ['■', '?', '■'],
      ];
      return {
        prompt: `Schema dei Tasselli · Indizio riga 3: ${count === 2 ? '1 · 1' : '3'}`,
        subline: count === 2 ? 'La casella centrale deve essere piena o vuota?' : 'Quante caselle piene restano nella riga?',
        boardRows: grid,
        choices: count === 2 ? ['□', '■', '◇', '○'] : ['■', '□', '◇', '○'],
        answer: count === 2 ? '□' : '■',
        usesKeypad: false,
        hint: baseHint,
      };
    }
    case 'tangram': {
      const pairs = [
        { q: 'Quanti triangoli grandi servono per coprire un quadrato diviso lungo le due diagonali?', a: '4', d: ['2', '3', '6'] },
        { q: 'Un rettangolo 4×2 è formato da quanti quadratini unitari?', a: '8', d: ['6', '10', '12'] },
        { q: 'Con due triangoli rettangoli isosceli uguali puoi comporre sempre un…', a: 'Quadrato', d: ['Cerchio', 'Pentagono', 'Esagono'] },
      ];
      const item = pairs[(levelIndex + stageIndex) % pairs.length];
      return {
        prompt: item.q,
        subline: 'Scegli la configurazione geometrica esatta.',
        choices: shuffleChoices(item.a, item.d, seed),
        answer: item.a,
        usesKeypad: false,
        hint: baseHint,
      };
    }
    case 'cinque_case': {
      const riddles = [
        {
          q: 'Anna sta a sinistra di Bruno. Carlo sta a destra di Bruno. Chi abita nella casa centrale?',
          a: 'Bruno',
          d: ['Anna', 'Carlo', 'Nessuno'],
        },
        {
          q: 'La porta rossa è prima della blu; la verde è dopo la blu. Qual è la prima porta?',
          a: 'Rossa',
          d: ['Blu', 'Verde', 'Bianca'],
        },
        {
          q: 'Marco tiene la lanterna, Chiara la mappa. Chi legge la bussola se resta il terzo viaggiatore Luca?',
          a: 'Luca',
          d: ['Marco', 'Chiara', 'Nereo'],
        },
      ];
      const r = riddles[(levelIndex + stageIndex) % riddles.length];
      return {
        prompt: r.q,
        subline: 'Deduzione: scegli la risposta coerente con tutti gli indizi.',
        choices: shuffleChoices(r.a, r.d, seed),
        answer: r.a,
        usesKeypad: false,
        hint: baseHint,
      };
    }
    case 'labirinto':
    default: {
      const start = 2 + (stageIndex % 4);
      const step = 3 + (levelIndex % 3);
      const target = start + step * 2;
      const grid = [
        ['S', '→', `+${step}`],
        ['·', 'WALL', '↓'],
        ['·', '·', `?`],
      ];
      return {
        prompt: `Parti da ${start} e segui le frecce lungo il percorso (+${step} per ogni porta aperta).`,
        subline: `Che valore raggiungi alla porta ?`,
        boardRows: grid,
        choices: shuffleChoices(
          String(target),
          [String(target - step), String(target + step), String(target + 1)],
          seed
        ),
        answer: String(target),
        usesKeypad: false,
        hint: baseHint,
      };
    }
  }
}

export function buildInWorldPayload(params: {
  objectId: string;
  objectName: string;
  objectDescription: string;
  objectState: ObjectStateId;
  canToggleOpen: boolean;
  usableItemName?: string;
  usableItemFeedback?: string | null;
  objectConsoleType?: ObjectConsoleType;
  puzzle?: PuzzleData;
  puzzleSolved: boolean;
  puzzleProgress?: PuzzleProgressEntry;
  exercisePlaceId?: string;
  exercisePlaceName?: string;
  exerciseAdventureName?: string;
  exerciseSurfaceKind?: PuzzleSurfaceKind;
  exerciseSurfaceLabel?: string;
  exerciseConsoleType?: ObjectConsoleType;
  exerciseSlotConfigs?: Partial<Record<number, ExerciseSlotInteractionConfig>>;
  exerciseDeck: PlaceExerciseSlot[];
  exerciseSolvedIndices: number[];
  exerciseMeta?: ExercisePlaceMeta;
  choraGameId?: ChoraGameId;
  choraSolved: boolean;
  choraProgressEntry?: ChoraGameProgressEntry;
  activeMode: 'puzzle' | 'exercises' | 'chora';
  activeSlotIdx: number;
  inputValue: string;
  showHint: boolean;
  hintLevel: 1 | 2 | 3;
  errorMsg: string | null;
  statusMsg: string | null;
}): InWorldGamePayload {
  const {
    objectId,
    objectName,
    objectDescription,
    objectState,
    canToggleOpen,
    usableItemName,
    usableItemFeedback,
    objectConsoleType,
    puzzle,
    puzzleSolved,
    exercisePlaceId,
    exercisePlaceName,
    exerciseSurfaceKind,
    exerciseSurfaceLabel,
    exerciseConsoleType,
    exerciseSlotConfigs,
    exerciseDeck,
    exerciseSolvedIndices,
    choraGameId,
    choraSolved,
    choraProgressEntry,
    activeMode,
    activeSlotIdx,
    inputValue,
    showHint,
    hintLevel,
    errorMsg,
    statusMsg,
  } = params;

  const allExercisesSolved =
    Boolean(exercisePlaceId && exerciseDeck.length > 0) &&
    exerciseDeck.every((s) => exerciseSolvedIndices.includes(s.slotIndex));
  const hasPuzzle = Boolean(puzzle) && !puzzleSolved;
  const hasExercises = Boolean(exercisePlaceId && exerciseDeck.length > 0) && !allExercisesSolved;

  if (activeMode === 'chora' && choraGameId) {
    const meta = CHORA_GAMES[choraGameId];
    const lvlIdx = choraProgressEntry?.activeLevelIndex ?? 0;
    const stgIdx = choraProgressEntry?.activeStageIndex ?? 0;
    const lvlNum = lvlIdx + 1;
    const stageCleared = Boolean(choraProgressEntry?.clearedByLevel?.[lvlNum]?.includes(stgIdx));
    const challenge = buildChora3DStageChallenge(choraGameId, lvlIdx, stgIdx);
    const summary = getChoraGameProgressSummary(choraGameId, choraProgressEntry, choraSolved);
    const diffHint = meta.hintsByDifficulty[hintLevel];

    return {
      objectId,
      objectName,
      objectDescription,
      objectState,
      canToggleOpen,
      usableItemName,
      usableItemFeedback,
      mode: 'chora',
      hasPuzzle: false,
      hasExercises: false,
      surfaceKind: meta.surfaceKind,
      surfaceLabel: meta.surfaceLabel,
      consoleType: meta.consoleType,
      keypadMode: 'numeric',
      title: `${objectName} — ${meta.title}`,
      badgeText: `Santuario · Livello ${lvlNum} · Prova ${stgIdx + 1}/${STAGES_PER_LOGIC_LEVEL}`,
      progressText: `${summary.completedStages}/${summary.totalStages} (${summary.percent}%)`,
      prompt: challenge.prompt,
      subline: challenge.subline,
      boardRows: challenge.boardRows,
      choices: challenge.choices,
      inputValue,
      expectedSteleTokens: /^[0-9]+$/.test(challenge.answer) ? [challenge.answer] : [],
      isSolved: stageCleared || choraSolved,
      solvedBannerText: stageCleared
        ? 'Prova del santuario risolta!'
        : choraSolved
          ? 'Santuario già risvegliato!'
          : undefined,
      errorMsg,
      statusMsg,
      showHint,
      hintLevel,
      hintTierLabel: hintLevel === 1 ? 'Spinta' : hintLevel === 2 ? 'Indizio' : 'Soluzione guidata',
      hintCharacterName: diffHint.characterName,
      hintText: challenge.hint || diffHint.text,
      choraGameId,
      choraLevelNumber: lvlNum,
      choraStageNumber: stgIdx + 1,
      choraStageSolved: stageCleared,
    };
  }

  if (activeMode === 'puzzle' && puzzle) {
    const hints = getPuzzleHintsByDifficulty(puzzle);
    const activeHint = hints[hintLevel];
    return {
      objectId,
      objectName,
      objectDescription,
      objectState,
      canToggleOpen,
      usableItemName,
      usableItemFeedback,
      mode: 'puzzle',
      hasPuzzle,
      hasExercises,
      surfaceKind: puzzle.surfaceKind,
      surfaceLabel: puzzle.surfaceLabel,
      consoleType: puzzle.consoleType ?? objectConsoleType,
      consoleConfig: puzzle.interactionConfig,
      keypadMode: puzzle.keypadMode,
      title: `${objectName} — ${puzzle.title}`,
      badgeText: 'Enigma del Luogo',
      prompt: puzzle.prompt,
      diagramKind: puzzle.diagramKind,
      inputValue,
      expectedSteleTokens: puzzle.acceptedAnswers.filter((a) => /^[0-9]+$/.test(a.trim())),
      isSolved: puzzleSolved,
      solvedBannerText: puzzleSolved ? puzzle.successFeedback : undefined,
      errorMsg,
      statusMsg,
      showHint,
      hintLevel,
      hintTierLabel: activeHint.tierLabel ?? (hintLevel === 1 ? 'Spinta' : hintLevel === 2 ? 'Indizio' : 'Soluzione guidata'),
      hintCharacterName: activeHint.characterName,
      hintText: activeHint.text,
    };
  }

  const slot = exerciseDeck[activeSlotIdx] ?? exerciseDeck[0];
  const isSlotSolved = Boolean(slot && exerciseSolvedIndices.includes(slot.slotIndex));
  const exProg =
    exercisePlaceId && slot
      ? getPlaceExerciseProgress(exercisePlaceId, slot.adventureId, exerciseSolvedIndices, false)
      : null;
  const exHints = exercisePlaceId ? getPlaceHintsByDifficulty(exercisePlaceId) : null;
  const activeHint = exHints ? exHints[hintLevel] : undefined;

  const slotConfig = slot ? exerciseSlotConfigs?.[slot.slotNumber] : undefined;
  return {
    objectId,
    objectName,
    objectDescription,
    objectState,
    canToggleOpen,
    usableItemName,
    usableItemFeedback,
    mode: 'exercises',
    hasPuzzle,
    hasExercises,
    surfaceKind: exerciseSurfaceKind ?? 'stone_slab',
    surfaceLabel: exerciseSurfaceLabel ?? 'Lastra delle Prove',
    consoleType: slotConfig?.consoleType ?? exerciseConsoleType ?? objectConsoleType ?? 'parchment_keypad',
    consoleConfig: slotConfig?.config,
    keypadMode: 'numeric',
    title: `${objectName} — ${exercisePlaceName ?? 'Prove'}`,
    badgeText: slot
      ? `${slot.sectionKind === 'nucleo' ? 'Nucleo' : 'Approf.'} · Prova ${slot.slotNumber}/${exerciseDeck.length}`
      : 'Prove',
    progressText: exProg
      ? `${exProg.solvedCount}/${exProg.totalCount} (${exProg.percent}% · soglia ${COMPLETION_THRESHOLD_PERCENT}%)`
      : undefined,
    prompt: slot ? formatMathText(slot.puzzle.questionItalian) : objectDescription,
    expression: slot?.puzzle.mathExpressionLatex
      ? formatMathText(slot.puzzle.mathExpressionLatex)
      : undefined,
    subline: slot ? slot.topicTag : undefined,
    inputValue,
    expectedSteleTokens:
      slot && /^[0-9]+$/.test(slot.puzzle.correctAnswer.trim())
        ? [slot.puzzle.correctAnswer.trim()]
        : [],
    isSolved: isSlotSolved,
    solvedBannerText: isSlotSolved ? 'Prova completata!' : undefined,
    errorMsg,
    statusMsg,
    showHint,
    hintLevel,
    hintTierLabel: activeHint?.tierLabel ?? (hintLevel === 1 ? 'Spinta' : hintLevel === 2 ? 'Indizio' : 'Soluzione guidata'),
    hintCharacterName: activeHint?.characterName,
    hintText: activeHint?.text,
    exerciseSlots: exerciseDeck.map((s, idx) => ({
      slotIndex: s.slotIndex,
      slotNumber: s.slotNumber,
      solved: exerciseSolvedIndices.includes(s.slotIndex),
      active: idx === activeSlotIdx,
      isApprofondimento: s.sectionKind === 'approfondimento',
    })),
  };
}
