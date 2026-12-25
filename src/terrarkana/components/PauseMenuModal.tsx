import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Compass, Home, Play, RefreshCw, RotateCcw, Save, Sparkles, Users, Volume2, VolumeX } from 'lucide-react';
import { TerrarkanaSettings } from '../types.ts';

interface PauseMenuModalProps {
  adventureName: string;
  currentPlaceName: string;
  startingPlaceName: string;
  settings: TerrarkanaSettings;
  onUpdateSettings: (patch: Partial<TerrarkanaSettings>) => void;
  onSaveGame: () => void;
  onRestart: () => void;
  onResume: () => void;
  onReturnToStartPlace: () => void;
  onOpenDiary: () => void;
  onOpenCharacterCreator?: () => void;
  onBackToTitle: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  adventureName,
  currentPlaceName,
  startingPlaceName,
  settings,
  onUpdateSettings,
  onSaveGame,
  onRestart,
  onResume,
  onReturnToStartPlace,
  onOpenDiary,
  onOpenCharacterCreator,
  onBackToTitle,
}) => {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-title"
      data-testid="pause-menu-modal"
      className="absolute inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-[3cqw]"
    >
      <div className="w-[50cqw] max-w-[90%] rounded-[2cqh] bg-slate-900 border border-slate-700 p-[2.4cqw] shadow-2xl flex flex-col gap-[1.8cqh]">
        <header className="space-y-[0.5cqh] border-b border-slate-800 pb-[1.4cqh]">
          <div className="text-[1.9cqh] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-[0.5cqw]">
            <Compass className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
            <span>{adventureName}</span>
          </div>
          <h2 id="pause-menu-title" className="font-display text-[3.8cqh] font-bold text-slate-50">
            Menu di Pausa
          </h2>
          <p className="text-[2.1cqh] text-slate-300">
            Luogo attuale: <strong className="text-slate-100">{currentPlaceName}</strong>
          </p>
        </header>

        {/* Opzioni rapide salvate nel progresso: Lettura vocale e Animazioni */}
        <div className="grid grid-cols-2 gap-[1.1cqw]">
          <button
            type="button"
            onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
            aria-pressed={settings.voiceEnabled}
            data-testid="pause-toggle-voice"
            className={`min-h-[6.8cqh] px-[1.2cqw] rounded-[1.2cqh] border font-semibold text-[2.05cqh] flex items-center justify-between gap-[0.6cqw] cursor-pointer ${
              settings.voiceEnabled
                ? 'bg-sky-500/20 border-sky-400/75 text-sky-100'
                : 'bg-slate-950/90 border-slate-700 text-slate-300'
            }`}
          >
            <span className="flex items-center gap-[0.55cqw]">
              {settings.voiceEnabled ? (
                <Volume2 className="w-[2.2cqh] h-[2.2cqh] text-sky-300 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-[2.2cqh] h-[2.2cqh] text-slate-400 shrink-0" aria-hidden="true" />
              )}
              <span>Lettura vocale</span>
            </span>
            <span
              className={`px-[0.75cqw] py-[0.25cqh] rounded-[0.7cqh] text-[1.75cqh] font-bold ${
                settings.voiceEnabled ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.voiceEnabled ? 'Attiva' : 'Disattiva'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ animationsEnabled: !settings.animationsEnabled })}
            aria-pressed={settings.animationsEnabled}
            data-testid="pause-toggle-animations"
            className={`min-h-[6.8cqh] px-[1.2cqw] rounded-[1.2cqh] border font-semibold text-[2.05cqh] flex items-center justify-between gap-[0.6cqw] cursor-pointer ${
              settings.animationsEnabled
                ? 'bg-amber-500/20 border-amber-400/75 text-amber-100'
                : 'bg-slate-950/90 border-slate-700 text-slate-300'
            }`}
          >
            <span className="flex items-center gap-[0.55cqw]">
              <Sparkles
                className={`w-[2.2cqh] h-[2.2cqh] shrink-0 ${
                  settings.animationsEnabled ? 'text-amber-300' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>Animazioni</span>
            </span>
            <span
              className={`px-[0.75cqw] py-[0.25cqh] rounded-[0.7cqh] text-[1.75cqh] font-bold ${
                settings.animationsEnabled ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.animationsEnabled ? 'Attive' : 'Disattive'}
            </span>
          </button>
        </div>

        {savedNotice && (
          <div
            role="status"
            data-testid="pause-save-feedback"
            className="rounded-[1.0cqh] bg-emerald-950/90 border border-emerald-400/70 px-[1.2cqw] py-[0.8cqh] text-[1.9cqh] text-emerald-100 font-semibold flex items-center gap-[0.55cqw]"
          >
            <CheckCircle2 className="w-[2.0cqh] h-[2.0cqh] text-emerald-300 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex flex-col gap-[1.0cqh]">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[6.4cqh] px-[1.6cqw] rounded-[1.2cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[2.2cqh] flex items-center justify-center gap-[0.7cqw] cursor-pointer"
          >
            <Play className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            <span>Riprendi esplorazione</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSaveGame();
              const timeStr = new Date().toLocaleTimeString('it-IT', {
                hour: '2-digit',
                minute: '2-digit',
              });
              setSavedNotice(`Stato completo salvato alle ${timeStr} (${currentPlaceName}).`);
            }}
            data-testid="pause-save-game-btn"
            className="w-full min-h-[6.4cqh] px-[1.6cqw] rounded-[1.2cqh] bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-[2.15cqh] flex items-center justify-center gap-[0.7cqw] cursor-pointer"
          >
            <Save className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
            <span>Salva</span>
          </button>

          <button
            type="button"
            onClick={onReturnToStartPlace}
            className="w-full min-h-[6.4cqh] px-[1.6cqw] rounded-[1.2cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[2.1cqh] flex items-center justify-center gap-[0.7cqw] cursor-pointer"
          >
            <RotateCcw className="w-[2.1cqh] h-[2.1cqh] text-sky-300" aria-hidden="true" />
            <span>Torna al luogo di partenza ({startingPlaceName})</span>
          </button>

          <button
            type="button"
            onClick={onOpenDiary}
            className="w-full min-h-[6.4cqh] px-[1.6cqw] rounded-[1.2cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[2.1cqh] flex items-center justify-center gap-[0.7cqw] cursor-pointer"
          >
            <BookOpen className="w-[2.1cqh] h-[2.1cqh] text-amber-300" aria-hidden="true" />
            <span>Diario di viaggio</span>
          </button>

          {onOpenCharacterCreator && (
            <button
              type="button"
              onClick={onOpenCharacterCreator}
              data-testid="pause-open-character-creator-btn"
              className="w-full min-h-[6.4cqh] px-[1.6cqw] rounded-[1.2cqh] bg-slate-800 hover:bg-slate-700 border border-amber-400/55 text-amber-100 font-semibold text-[2.1cqh] flex items-center justify-center gap-[0.7cqw] cursor-pointer"
            >
              <Users className="w-[2.1cqh] h-[2.1cqh] text-amber-300" aria-hidden="true" />
              <span>Editor Personaggi</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-[1.0cqw]">
            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full min-h-[6.4cqh] px-[1.2cqw] rounded-[1.2cqh] bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-[2.05cqh] flex items-center justify-center gap-[0.6cqw] cursor-pointer"
            >
              <Home className="w-[2.0cqh] h-[2.0cqh] text-slate-400" aria-hidden="true" />
              <span>Torna al Menù</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              data-testid="pause-restart-btn"
              className="w-full min-h-[6.4cqh] px-[1.2cqw] rounded-[1.2cqh] bg-slate-950 hover:bg-slate-800 border border-amber-500/55 text-amber-100 font-semibold text-[2.05cqh] flex items-center justify-center gap-[0.6cqw] cursor-pointer"
            >
              <RefreshCw className="w-[2.0cqh] h-[2.0cqh] text-amber-300" aria-hidden="true" />
              <span>Riavvia</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
