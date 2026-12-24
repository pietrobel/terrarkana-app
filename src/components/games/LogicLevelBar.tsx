import React from 'react';
import { BookOpen, Lightbulb, RotateCcw, Shield, Sparkles, Clock } from 'lucide-react';
import { LOGIC_LEVELS_PER_GAME, STAGES_PER_LOGIC_LEVEL } from '../../games/campaignTypes.ts';
import { soundFx } from '../../core/sound.ts';
import { TerritoryGlyphSvg } from '../art/FantasySvgArt.tsx';

interface LogicLevelBarProps {
  gameTitle: string;
  territoryIndex: number;
  levelNumber: number; // 1..10
  stageIndex: number; // 0..7
  totalStages?: number;
  stagesClearedMask?: boolean[];
  clearedStagesByLevel?: Record<number, number[]>;
  seconds: number;
  accentTone?: 'amber' | 'cyan' | 'emerald' | 'purple' | 'rose';
  onSelectLevel: (levelNum: number) => void;
  onOpenTutorial?: () => void;
  onToggleHint?: () => void;
  onResetStage?: () => void;
  onGenerateRandom?: () => void;
}

export const LogicLevelBar: React.FC<LogicLevelBarProps> = ({
  gameTitle,
  territoryIndex,
  levelNumber,
  stageIndex,
  totalStages = STAGES_PER_LOGIC_LEVEL,
  stagesClearedMask,
  clearedStagesByLevel,
  seconds,
  accentTone = 'amber',
  onSelectLevel,
  onOpenTutorial,
  onToggleHint,
  onResetStage,
  onGenerateRandom,
}) => {
  const isGuardian = levelNumber === LOGIC_LEVELS_PER_GAME;
  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const accentBorder =
    accentTone === 'cyan'
      ? 'border-cyan-500/35'
      : accentTone === 'emerald'
      ? 'border-emerald-500/35'
      : accentTone === 'purple'
      ? 'border-purple-500/35'
      : accentTone === 'rose'
      ? 'border-rose-500/35'
      : 'border-amber-500/35';

  const activePillBg =
    accentTone === 'cyan'
      ? 'bg-cyan-400 text-slate-950'
      : accentTone === 'emerald'
      ? 'bg-emerald-400 text-slate-950'
      : accentTone === 'purple'
      ? 'bg-purple-400 text-slate-950'
      : accentTone === 'rose'
      ? 'bg-rose-400 text-slate-950'
      : 'bg-amber-400 text-slate-950';

  return (
    <div className={`shrink-0 rounded-xl bg-slate-950/90 border ${accentBorder} px-3 py-2 space-y-2`}>
      {/* Row 1: Game Title + Compact Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <TerritoryGlyphSvg index={territoryIndex} className="w-6 h-6 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-100 leading-snug">{gameTitle}</h3>
              {isGuardian && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-500/60 text-rose-300 text-[10px] font-bold uppercase shrink-0">
                  <Shield className="w-3 h-3" />
                  Guardiano Finale
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono-math text-slate-300">
            <Clock className="w-3 h-3 text-amber-400" />
            {formatTime(seconds)}
          </span>

          {onOpenTutorial && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenTutorial();
              }}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
              title="Regole del gioco"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Regole</span>
            </button>
          )}

          {onToggleHint && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onToggleHint();
              }}
              className="px-2 py-1 rounded bg-amber-950/60 hover:bg-amber-900/70 border border-amber-600/40 text-[11px] font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
              title="Indizio"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Indizio</span>
            </button>
          )}

          {onResetStage && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onResetStage();
              }}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
              title="Azzera prova corrente"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
            </button>
          )}

          {onGenerateRandom && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onGenerateRandom();
              }}
              className="px-2 py-1 rounded bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-600/50 text-[11px] font-semibold text-indigo-200 flex items-center gap-1 cursor-pointer"
              title="Genera nuova variante procedurale"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Variante</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: 10-Level Selector Strip + 8-Stage Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {Array.from({ length: LOGIC_LEVELS_PER_GAME }, (_, idx) => {
            const num = idx + 1;
            const active = num === levelNumber;
            const guardian = num === 10;
            const clearedCount = clearedStagesByLevel?.[num]?.length ?? 0;
            const levelCompleted = clearedCount >= totalStages;
            const levelStarted = clearedCount > 0 && !levelCompleted;
            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onSelectLevel(num);
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                  active
                    ? activePillBg
                    : levelCompleted
                    ? 'bg-emerald-950/75 hover:bg-emerald-900/80 border border-emerald-500/60 text-emerald-200'
                    : levelStarted
                    ? 'bg-amber-950/55 hover:bg-amber-900/65 border border-amber-500/45 text-amber-200'
                    : guardian
                    ? 'bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 text-rose-300'
                    : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300'
                }`}
                title={
                  guardian
                    ? `Livello 10 · Guardiano Finale (${clearedCount}/${totalStages})`
                    : `Livello ${num} (${clearedCount}/${totalStages})`
                }
              >
                {guardian ? 'L10★' : `L${num}`}
                {levelCompleted ? ' ✓' : ''}
              </button>
            );
          })}
        </div>

        {/* 8-Stage Progress Pips */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono-math text-slate-400">
            Prova <strong className="text-slate-100">{Math.min(stageIndex + 1, totalStages)}/{totalStages}</strong>
          </span>
          <div className="flex items-center gap-1 w-28">
            {Array.from({ length: totalStages }).map((_, i) => {
              const cleared = stagesClearedMask?.[i] ?? i < stageIndex;
              const current = i === stageIndex && !cleared;
              return (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-sm transition-colors ${
                    cleared ? 'bg-emerald-400' : current ? 'bg-amber-400' : 'bg-slate-800'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
