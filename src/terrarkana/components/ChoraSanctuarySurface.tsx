import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Coins, Lightbulb, Sparkles } from 'lucide-react';
import { BalanceGame } from '../../components/games/BalanceGame.tsx';
import { FiveHousesGame } from '../../components/games/FiveHousesGame.tsx';
import { LogicMatrixGame } from '../../components/games/LogicMatrixGame.tsx';
import { LogicMazeGame } from '../../components/games/LogicMazeGame.tsx';
import { MagicSquareGame } from '../../components/games/MagicSquareGame.tsx';
import { MatchstickGame } from '../../components/games/MatchstickGame.tsx';
import { NonogramGame } from '../../components/games/NonogramGame.tsx';
import { NumberSequenceGame } from '../../components/games/NumberSequenceGame.tsx';
import { SecretCodeGame } from '../../components/games/SecretCodeGame.tsx';
import { SudokuMiniGame } from '../../components/games/SudokuMiniGame.tsx';
import { TangramGame } from '../../components/games/TangramGame.tsx';
import { VisualEquationGame } from '../../components/games/VisualEquationGame.tsx';
import { STAGES_PER_LOGIC_LEVEL } from '../../games/campaignTypes.ts';
import {
  CHORA_GAMES,
  CHORA_SANCTUARY_REWARD_COINS,
  ChoraGameMeta,
  getChoraGameProgressSummary,
} from '../data/chora.ts';
import { getItemDef } from '../data/items.ts';
import {
  ChoraGameId,
  ChoraGameProgressEntry,
  PuzzleProgressEntry,
  PuzzleSurfaceKind,
} from '../types.ts';
import { CONSOLE_TYPE_LABELS } from './consoles/index.ts';

interface ChoraSavedCustomState {
  levelIndex?: number;
  stageIndex?: number;
  clearedStages?: boolean[];
}

interface ChoraSanctuarySurfaceProps {
  gameId: ChoraGameId;
  objectName: string;
  objectDescription: string;
  isSolved: boolean;
  initialProgress?: PuzzleProgressEntry;
  choraProgressEntry?: ChoraGameProgressEntry;
  onProgressChange?: (puzzleId: string, progress: PuzzleProgressEntry) => void;
  onLocationChange?: (gameId: ChoraGameId, levelNumber: number, stageIndex: number) => void;
  onStageSolved?: (gameId: ChoraGameId, levelNumber: number, stageIndex: number) => void;
  onStageDraftChange?: (
    gameId: ChoraGameId,
    levelNumber: number,
    stageIndex: number,
    draft: unknown | null
  ) => void;
  onHintStateChange?: (
    gameId: ChoraGameId,
    hintOpened: boolean,
    selectedHintLevel: 1 | 2 | 3
  ) => void;
  onSanctuarySolved: (meta: ChoraGameMeta) => void;
  onClose: () => void;
}

function getSurfaceFrameClasses(surfaceKind: PuzzleSurfaceKind): {
  shell: string;
  headerBorder: string;
  surfaceTag: string;
} {
  switch (surfaceKind) {
    case 'parchment':
      return {
        shell: 'bg-amber-950/94 border-amber-300/75 text-amber-50',
        headerBorder: 'border-amber-700/60',
        surfaceTag: 'bg-amber-300 text-slate-950',
      };
    case 'chalkboard':
      return {
        shell: 'bg-emerald-950/94 border-emerald-400/70 text-emerald-50',
        headerBorder: 'border-emerald-700/60',
        surfaceTag: 'bg-emerald-300 text-slate-950',
      };
    case 'chess_table':
      return {
        shell: 'bg-stone-900/95 border-amber-400/75 text-stone-100',
        headerBorder: 'border-amber-800/60',
        surfaceTag: 'bg-amber-400 text-slate-950',
      };
    case 'loom':
      return {
        shell: 'bg-indigo-950/94 border-fuchsia-400/70 text-slate-100',
        headerBorder: 'border-fuchsia-800/60',
        surfaceTag: 'bg-fuchsia-300 text-slate-950',
      };
    case 'combination_door':
      return {
        shell: 'bg-slate-900/95 border-cyan-400/75 text-slate-100',
        headerBorder: 'border-cyan-800/60',
        surfaceTag: 'bg-cyan-300 text-slate-950',
      };
    case 'stone_slab':
    default:
      return {
        shell: 'bg-slate-900/95 border-teal-400/75 text-slate-100',
        headerBorder: 'border-teal-800/60',
        surfaceTag: 'bg-teal-300 text-slate-950',
      };
  }
}

function parseSavedCustomState(entry?: PuzzleProgressEntry): ChoraSavedCustomState {
  if (!entry?.customState || typeof entry.customState !== 'object') {
    return {};
  }
  return entry.customState as ChoraSavedCustomState;
}

export const ChoraSanctuarySurface: React.FC<ChoraSanctuarySurfaceProps> = ({
  gameId,
  objectName,
  objectDescription,
  isSolved,
  initialProgress,
  choraProgressEntry,
  onProgressChange,
  onLocationChange,
  onStageSolved,
  onStageDraftChange,
  onHintStateChange,
  onSanctuarySolved,
  onClose,
}) => {
  const meta = CHORA_GAMES[gameId];
  const surfaceStyles = getSurfaceFrameClasses(meta.surfaceKind);
  const initialCustom = useMemo(() => parseSavedCustomState(initialProgress), [initialProgress]);

  const [showHint, setShowHint] = useState<boolean>(
    () =>
      choraProgressEntry?.hintOpened ??
      initialProgress?.hintOpened ??
      Boolean(meta.isStarterSanctuary)
  );
  const [selectedHintLevel, setSelectedHintLevel] = useState<1 | 2 | 3>(
    () => choraProgressEntry?.selectedHintLevel ?? initialProgress?.selectedHintLevel ?? 1
  );
  const [justCompletedBanner, setJustCompletedBanner] = useState<boolean>(false);

  const initialLevelIndex = choraProgressEntry?.activeLevelIndex ?? initialCustom.levelIndex ?? 0;
  const initialStageIndex = choraProgressEntry?.activeStageIndex ?? initialCustom.stageIndex ?? 0;

  const [clearedMask, setClearedMask] = useState<boolean[]>(() => {
    const lvlNum = initialLevelIndex + 1;
    const savedList = choraProgressEntry?.clearedByLevel?.[lvlNum];
    if (savedList && savedList.length > 0) {
      return Array.from({ length: STAGES_PER_LOGIC_LEVEL }, (_, i) => savedList.includes(i));
    }
    return Array.isArray(initialCustom.clearedStages) &&
      initialCustom.clearedStages.length === STAGES_PER_LOGIC_LEVEL
      ? [...initialCustom.clearedStages]
      : Array.from({ length: STAGES_PER_LOGIC_LEVEL }, () => false);
  });

  const summary = useMemo(
    () => getChoraGameProgressSummary(gameId, choraProgressEntry, isSolved),
    [gameId, choraProgressEntry, isSolved]
  );

  const rewardDef = useMemo(() => getItemDef(meta.rewardItemId), [meta.rewardItemId]);
  const activeDifficultyHint = meta.hintsByDifficulty[selectedHintLevel];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleToggleHint = () => {
    const next = !showHint;
    setShowHint(next);
    onHintStateChange?.(gameId, next, selectedHintLevel);
    onProgressChange?.(meta.puzzleId, {
      input: initialProgress?.input ?? '',
      hintOpened: next,
      selectedHintLevel,
      customState: {
        levelIndex: initialLevelIndex,
        stageIndex: initialStageIndex,
        clearedStages: clearedMask,
      },
    });
  };

  const handleSelectHintLevel = (lvl: 1 | 2 | 3) => {
    setSelectedHintLevel(lvl);
    onHintStateChange?.(gameId, showHint, lvl);
    onProgressChange?.(meta.puzzleId, {
      input: initialProgress?.input ?? '',
      hintOpened: showHint,
      selectedHintLevel: lvl,
      customState: {
        levelIndex: initialLevelIndex,
        stageIndex: initialStageIndex,
        clearedStages: clearedMask,
      },
    });
  };

  const handleStageSolved = (levelNum: number, stageIndex: number) => {
    const updatedMask = clearedMask.map((v, i) => (i === stageIndex ? true : v));
    setClearedMask(updatedMask);
    onStageSolved?.(gameId, levelNum, stageIndex);
    if (!isSolved) {
      setJustCompletedBanner(true);
    }
    onSanctuarySolved(meta);
  };

  const commonProps = {
    initialLevelIndex,
    initialStageIndex,
    initialClearedStages: clearedMask,
    clearedStagesByLevel: choraProgressEntry?.clearedByLevel,
    initialStageDrafts: choraProgressEntry?.stageDrafts,
    onLocationChange: (lvl: number, sIdx: number) => {
      onLocationChange?.(gameId, lvl, sIdx);
    },
    onStageDraftChange: (lvl: number, sIdx: number, draft: unknown | null) => {
      onStageDraftChange?.(gameId, lvl, sIdx, draft);
    },
    onStageSolved: handleStageSolved,
    onSolveSuccess: () => onSanctuarySolved(meta),
  };

  const renderGame = () => {
    switch (gameId) {
      case 'sequenze':
        return <NumberSequenceGame {...commonProps} />;
      case 'matrici':
        return <LogicMatrixGame {...commonProps} />;
      case 'equazioni':
        return <VisualEquationGame {...commonProps} />;
      case 'bilancia':
        return <BalanceGame {...commonProps} />;
      case 'quadrati':
        return <MagicSquareGame {...commonProps} />;
      case 'fiammiferi':
        return <MatchstickGame {...commonProps} />;
      case 'codice':
        return <SecretCodeGame {...commonProps} />;
      case 'sudoku':
        return <SudokuMiniGame {...commonProps} />;
      case 'pixelarium':
        return <NonogramGame {...commonProps} />;
      case 'tangram':
        return <TangramGame {...commonProps} />;
      case 'cinque_case':
        return <FiveHousesGame {...commonProps} />;
      case 'labirinto':
        return <LogicMazeGame {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chora-surface-title"
      data-testid="chora-sanctuary-surface"
      data-console-type={meta.consoleType}
      className="pointer-events-auto absolute inset-0 z-40 scene-penumbra-vignette flex items-center justify-center p-[1.4cqw]"
    >
      <div
        className={`w-[92cqw] max-w-[96%] max-h-[89cqh] rounded-[1.8cqh] border-2 px-[1.4cqw] py-[1.2cqh] shadow-2xl flex flex-col gap-[0.9cqh] overflow-hidden ${surfaceStyles.shell}`}
      >
        <header
          className={`flex flex-wrap items-center justify-between gap-[0.8cqw] border-b pb-[0.8cqh] shrink-0 ${surfaceStyles.headerBorder}`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[0.55cqw]">
              <span
                className={`px-[0.75cqw] py-[0.2cqh] rounded-[0.65cqh] text-[1.55cqh] font-bold uppercase tracking-wider ${surfaceStyles.surfaceTag}`}
              >
                {meta.surfaceLabel}
              </span>
              <span className="px-[0.65cqw] py-[0.18cqh] rounded-[0.6cqh] bg-slate-950/75 border border-amber-400/45 text-amber-200 text-[1.45cqh] font-semibold">
                {CONSOLE_TYPE_LABELS[meta.consoleType]}
              </span>
              <span className="text-[1.75cqh] font-semibold text-amber-200">
                {objectName}
              </span>
              <span
                data-testid="chora-progress-status-badge"
                className={`px-[0.65cqw] py-[0.18cqh] rounded-[0.6cqh] border text-[1.45cqh] font-bold ${
                  summary.status === 'completato'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : summary.status === 'in_corso'
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900/80 border-slate-600 text-slate-300'
                }`}
              >
                {summary.statusLabel}
              </span>
              <span
                data-testid="chora-progress-percent-badge"
                className="px-[0.65cqw] py-[0.18cqh] rounded-[0.6cqh] bg-slate-950/85 border border-slate-700 text-slate-200 text-[1.45cqh] font-semibold"
              >
                {summary.completedStages}/{summary.totalStages} prove ({summary.percent}%) · Livelli{' '}
                {summary.completedLevels}/{summary.totalLevels}
              </span>
              {isSolved && (
                <span
                  data-testid="chora-sanctuary-solved-badge"
                  className="inline-flex items-center gap-[0.35cqw] px-[0.75cqw] py-[0.2cqh] rounded-[0.65cqh] bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-[1.45cqh] font-bold"
                >
                  <CheckCircle2 className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                  <span>
                    Santuario illuminato{rewardDef ? ` · ${rewardDef.name}` : ''}
                  </span>
                </span>
              )}
            </div>
            <h2
              id="chora-surface-title"
              className="font-display text-[2.7cqh] font-bold text-slate-50 leading-tight mt-[0.25cqh]"
            >
              {meta.title}
            </h2>
          </div>

          <div className="flex items-center gap-[0.7cqw] shrink-0">
            <button
              type="button"
              onClick={handleToggleHint}
              data-testid="chora-hint-btn"
              className={`min-h-[5.4cqh] px-[1.0cqw] rounded-[0.95cqh] border text-[1.8cqh] font-semibold flex items-center gap-[0.4cqw] cursor-pointer ${
                showHint
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-950/75 hover:bg-slate-800 border-amber-400/55 text-amber-200'
              }`}
            >
              <Lightbulb className="w-[1.85cqh] h-[1.85cqh]" aria-hidden="true" />
              <span>{showHint ? 'Nascondi suggerimento' : 'Suggerimento'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              data-testid="chora-back-to-scene-btn"
              className="min-h-[5.4cqh] px-[1.1cqw] rounded-[0.95cqh] bg-slate-800 hover:bg-slate-700 border border-slate-500 text-slate-100 text-[1.85cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer"
            >
              <ArrowLeft className="w-[1.85cqh] h-[1.85cqh]" aria-hidden="true" />
              <span>Torna alla scena</span>
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-[0.4cqw] space-y-[0.9cqh]">
          <p className="text-[1.75cqh] text-slate-200 leading-snug">
            {objectDescription}
          </p>

          {showHint && (
            <div
              data-testid="chora-starter-hint"
              className="rounded-[1.0cqh] bg-amber-950/65 border border-amber-400/55 px-[1.0cqw] py-[0.8cqh] text-[1.75cqh] text-amber-100 space-y-[0.55cqh]"
            >
              <div className="flex flex-wrap items-center justify-between gap-[0.6cqw]">
                <div className="flex items-center gap-[0.45cqw] font-bold text-amber-200">
                  <Lightbulb className="w-[1.85cqh] h-[1.85cqh] text-amber-300 shrink-0" aria-hidden="true" />
                  <span data-testid="chora-hint-character">
                    Consiglio di {activeDifficultyHint.characterName} (Livello {selectedHintLevel})
                  </span>
                </div>
                <div className="flex items-center gap-[0.35cqw]">
                  {([1, 2, 3] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      data-testid={`chora-hint-level-${lvl}`}
                      onClick={() => handleSelectHintLevel(lvl)}
                      className={`min-h-[3.6cqh] px-[0.7cqw] rounded-[0.65cqh] border text-[1.45cqh] font-bold cursor-pointer ${
                        selectedHintLevel === lvl
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900/80 hover:bg-slate-800 text-amber-200 border-amber-500/45'
                      }`}
                    >
                      Livello {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <p data-testid="chora-hint-text" className="leading-snug">
                {activeDifficultyHint.text}
              </p>
              {meta.isStarterSanctuary && selectedHintLevel === 1 && (
                <p className="text-[1.58cqh] text-amber-200/90 border-t border-amber-400/25 pt-[0.4cqh]">
                  {meta.starterHint}
                </p>
              )}
            </div>
          )}

          {justCompletedBanner && (
            <div
              data-testid="chora-reward-banner"
              className="rounded-[1.0cqh] bg-emerald-950/80 border border-emerald-400/70 px-[1.0cqw] py-[0.75cqh] text-[1.85cqh] text-emerald-100 flex items-center justify-between gap-[0.8cqw]"
            >
              <div className="flex items-center gap-[0.5cqw] font-semibold">
                <Sparkles className="w-[1.9cqh] h-[1.9cqh] text-amber-300 shrink-0" aria-hidden="true" />
                <span>
                  {summary.status === 'completato'
                    ? `Santuario completato al 100%! Hai ottenuto ${CHORA_SANCTUARY_REWARD_COINS} monete${rewardDef ? ` e ${rewardDef.name}` : ''}.`
                    : `Santuario risvegliato! Hai ottenuto ${CHORA_SANCTUARY_REWARD_COINS} monete${rewardDef ? ` e ${rewardDef.name}` : ''}.`}
                </span>
              </div>
              <span className="inline-flex items-center gap-[0.3cqw] font-bold text-amber-300">
                <Coins className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
                +{CHORA_SANCTUARY_REWARD_COINS}
              </span>
            </div>
          )}

          <div className="rounded-[1.2cqh] bg-slate-950/80 border border-slate-800/90 p-[0.9cqw] overflow-x-auto">
            {renderGame()}
          </div>
        </div>
      </div>
    </div>
  );
};

