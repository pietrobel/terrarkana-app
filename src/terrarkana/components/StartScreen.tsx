import React, { useEffect, useState } from 'react';
import { Anchor, BookOpen, CheckCircle2, Compass, Flame, HardDrive, Play, RotateCcw, Settings, Sparkles, Users } from 'lucide-react';
import { ADVENTURES, PRELUDIO_ADVENTURE } from '../data/adventures.ts';
import { PROTAGONIST_LIST } from '../data/protagonists.ts';
import { TramaProgress } from '../data/trama.ts';
import { PWAInstallButton } from '../pwa/PwaModals.tsx';
import { AdventureId, ProtagonistId } from '../types.ts';
import {
  STUDIO_UPDATED_EVENT,
  ensure3DPortraitsForIds,
  getAppliedGamePortrait,
  getStoredPortraitStyle,
} from '../characterStudioBridge.ts';
import { StartScreenHero3D } from './StartScreenHero3D.tsx';

interface StartScreenProps {
  hasActiveProgress: boolean;
  activeAdventureName?: string;
  lastSavePlaceName?: string;
  lastSavedAt?: string | null;
  activeProtagonist: ProtagonistId;
  tramaProgress: TramaProgress;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onSelectProtagonist: (protagonistId: ProtagonistId) => void;
  onContinueAdventure: () => void;
  onNewGame?: () => void;
  onSelectAdventure: (adventureId: AdventureId) => void;
  onOpenSettings: () => void;
  onOpenSaves: () => void;
  onOpenTower: () => void;
  onOpenCharacterCreator?: () => void;
  onOpenRomanzo?: () => void;
  preludioCompleted?: boolean;
}

function formatLastSaveDate(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const StartScreen: React.FC<StartScreenProps> = ({
  hasActiveProgress,
  activeAdventureName,
  lastSavePlaceName,
  lastSavedAt,
  activeProtagonist,
  tramaProgress,
  canInstallApp = false,
  onInstallApp,
  onSelectProtagonist,
  onContinueAdventure,
  onNewGame,
  onSelectAdventure,
  onOpenSettings,
  onOpenSaves,
  onOpenTower,
  onOpenCharacterCreator,
  onOpenRomanzo,
  preludioCompleted = false,
}) => {
  const [confirmNewGameOpen, setConfirmNewGameOpen] = useState(false);
  const [studioRevision, setStudioRevision] = useState(0);
  useEffect(() => {
    let timer: number | null = null;
    const maybeEnsure3D = () => {
      if (getStoredPortraitStyle() !== 'model_3d') return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        ensure3DPortraitsForIds(['nira', 'aren', 'timo'], 512);
      }, 80);
    };
    const onStudioUpdate = () => {
      setStudioRevision((v) => v + 1);
      maybeEnsure3D();
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    maybeEnsure3D();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    };
  }, []);
  const formattedSaveDate = formatLastSaveDate(lastSavedAt);
  const continueMeta = [lastSavePlaceName ?? activeAdventureName, formattedSaveDate]
    .filter(Boolean)
    .join(' · ');
  return (
    <div
      data-testid="main-menu-screen"
      className="w-full h-full flex flex-col justify-between px-[4.2cqw] pt-[1.8cqh] pb-[2.2cqh] text-slate-100"
    >
      {/* Barra superiore del Menù 16:9 (lascia libero l'angolo in alto a destra per Schermo intero) */}
      <nav
        aria-label="Azioni del menù principale"
        className="flex items-center justify-between pr-[19cqw]"
      >
        <div className="flex flex-wrap items-center gap-[0.65cqw]">
          <button
            type="button"
            onClick={onOpenSettings}
            data-testid="open-settings-btn"
            className="min-h-[5.4cqh] px-[1.05cqw] py-[0.55cqh] rounded-[1.0cqh] bg-slate-900/95 hover:bg-slate-800 border border-slate-600/85 text-slate-100 text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Settings className="w-[1.95cqh] h-[1.95cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <span>Impostazioni</span>
          </button>

          {onOpenCharacterCreator && (
            <button
              type="button"
              onClick={onOpenCharacterCreator}
              data-testid="open-character-creator-btn"
              className="min-h-[5.4cqh] px-[1.05cqw] py-[0.55cqh] rounded-[1.0cqh] bg-slate-900/95 hover:bg-slate-800 border border-amber-400/65 text-amber-100 text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Apri l’Editor Personaggi unificato (modelli 3D, ritratti e voci)"
            >
              <Users className="w-[1.95cqh] h-[1.95cqh] text-amber-300 shrink-0" aria-hidden="true" />
              <span>Editor Personaggi</span>
            </button>
          )}

          {onOpenRomanzo && (
            <button
              type="button"
              onClick={onOpenRomanzo}
              data-testid="open-romanzo-btn"
              className="min-h-[5.4cqh] px-[1.05cqw] py-[0.55cqh] rounded-[1.0cqh] bg-amber-950/90 hover:bg-amber-900 border border-amber-400/70 text-amber-100 text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-300"
              title="Leggi e scarica il Romanzo di Sommaterra con la guida completa al gioco"
            >
              <BookOpen className="w-[1.95cqh] h-[1.95cqh] text-amber-300 shrink-0" aria-hidden="true" />
              <span>Romanzo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSaves}
            data-testid="open-saves-btn"
            className="min-h-[5.4cqh] px-[1.05cqw] py-[0.55cqh] rounded-[1.0cqh] bg-slate-900/95 hover:bg-slate-800 border border-slate-600/85 text-slate-100 text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <HardDrive className="w-[1.95cqh] h-[1.95cqh] text-sky-300 shrink-0" aria-hidden="true" />
            <span>Salvataggi</span>
          </button>

          <button
            type="button"
            onClick={onOpenTower}
            data-testid="open-tower-btn"
            className={`min-h-[5.4cqh] px-[1.0cqw] py-[0.55cqh] rounded-[1.0cqh] border text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400 ${
              tramaProgress.isTowerRestored
                ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400/80 text-emerald-100'
                : tramaProgress.allCollected
                ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400 text-amber-200'
                : 'bg-slate-900/95 hover:bg-slate-800 border-slate-600/85 text-slate-100'
            }`}
          >
            <Flame className="w-[1.95cqh] h-[1.95cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <span>
              Torre ({tramaProgress.collectedCount}/{tramaProgress.totalCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectAdventure(PRELUDIO_ADVENTURE.id)}
            data-testid="nav-lumenia-btn"
            className={`min-h-[5.4cqh] px-[1.0cqw] py-[0.55cqh] rounded-[1.0cqh] border text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-teal-300 ${
              preludioCompleted
                ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400/75 text-emerald-100'
                : 'bg-teal-950/95 hover:bg-teal-900 border-teal-400/75 text-teal-100'
            }`}
            title={PRELUDIO_ADVENTURE.description}
          >
            <Anchor className="w-[1.95cqh] h-[1.95cqh] text-teal-300 shrink-0" aria-hidden="true" />
            <span>{preludioCompleted ? 'Lumenia ✓' : 'Lumenia'}</span>
          </button>

          {hasActiveProgress && (
            <button
              type="button"
              onClick={onContinueAdventure}
              data-testid="continue-adventure-btn"
              className="min-h-[5.4cqh] px-[1.05cqw] py-[0.4cqh] rounded-[1.0cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-white"
            >
              <Play className="w-[1.85cqh] h-[1.85cqh] shrink-0" aria-hidden="true" />
              <span className="flex flex-col items-start leading-tight text-left">
                <span className="text-[1.7cqh] font-bold">Continua</span>
                {continueMeta && (
                  <span className="text-[1.2cqh] font-semibold text-slate-900/90 max-w-[13cqw] truncate">
                    {continueMeta}
                  </span>
                )}
              </span>
            </button>
          )}

          {onNewGame && (
            <button
              type="button"
              onClick={() => {
                if (hasActiveProgress) {
                  setConfirmNewGameOpen(true);
                } else {
                  onNewGame();
                }
              }}
              data-testid="new-game-btn"
              className="min-h-[5.4cqh] px-[1.0cqw] py-[0.55cqh] rounded-[1.0cqh] bg-slate-900/95 hover:bg-slate-800 border border-rose-500/60 text-rose-100 text-[1.75cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              <RotateCcw className="w-[1.85cqh] h-[1.85cqh] text-rose-300 shrink-0" aria-hidden="true" />
              <span>Nuova partita</span>
            </button>
          )}

          {onInstallApp && (
            <PWAInstallButton canInstall={canInstallApp} onInstall={onInstallApp} />
          )}
        </div>
      </nav>

      {/* Intestazione compatta affiancata ai nuovi personaggi 3D animati */}
      <header className="grid grid-cols-12 items-center gap-[2cqw] py-[0.2cqh]">
        <div className="col-span-6 flex flex-col items-start text-left gap-[0.55cqh]">
          <div className="inline-flex items-center gap-[0.6cqw] px-[1.1cqw] py-[0.35cqh] rounded-[0.85cqh] bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[1.75cqh] font-semibold">
            <Compass className="w-[1.85cqh] h-[1.85cqh] text-amber-300" aria-hidden="true" />
            <span>Il Regno di Sommaterra</span>
          </div>

          <h1 className="font-display text-[5.4cqh] font-black tracking-[0.06em] text-slate-50 leading-none">
            Terrarkana
          </h1>

          <p className="text-[1.95cqh] text-slate-300 leading-snug">
            Scegli chi guida la spedizione e poi entra in una delle tre avventure per ristabilire i fili della Trama.
          </p>
        </div>

        <div className="col-span-6">
          <StartScreenHero3D activeProtagonist={activeProtagonist} />
        </div>
      </header>

      {/* Selezione del protagonista: Aren o Nira */}
      <section
        aria-label="Scelta del protagonista"
        data-testid="protagonist-selector"
        className="flex flex-col gap-[0.8cqh]"
      >
        <div className="flex items-center justify-between text-[1.85cqh] text-slate-300 px-[0.2cqw]">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Protagonista in gioco
          </span>
          <span className="text-slate-400">
            L’altro personaggio resterà al tuo fianco nella storia e potrete scambiarvi di ruolo parlando insieme.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-[1.8cqw]">
          {PROTAGONIST_LIST.map((p) => {
            const isSelected = activeProtagonist === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProtagonist(p.id)}
                aria-pressed={isSelected}
                data-testid={`select-protagonist-${p.id}`}
                className={`min-h-[12.5cqh] rounded-[1.8cqh] px-[1.5cqw] py-[1.1cqh] border-2 text-left flex items-center gap-[1.3cqw] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isSelected
                    ? 'bg-slate-900 border-amber-400 shadow-xl'
                    : 'bg-slate-900/65 hover:bg-slate-900/90 border-slate-700/80'
                }`}
              >
                <div
                  className="w-[9.5cqh] h-[9.5cqh] rounded-[1.2cqh] border border-slate-600/80 bg-radial from-slate-800 to-slate-950 overflow-hidden shrink-0 flex items-end justify-center pt-[0.4cqh]"
                >
                  <img
                    src={
                      studioRevision >= 0
                        ? getAppliedGamePortrait(p.id) ?? `/${p.portraitPath}`
                        : `/${p.portraitPath}`
                    }
                    alt={`Ritratto di ${p.name}`}
                    className="w-full h-full object-contain object-bottom"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-[0.35cqh]">
                  <div className="flex items-center justify-between gap-[0.8cqw]">
                    <div className="flex items-center gap-[0.6cqw]">
                      <span
                        className="inline-block w-[1.5cqh] h-[1.5cqh] rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: p.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-display text-[2.9cqh] font-bold text-slate-50 leading-none">
                        {p.name}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-[0.35cqw] px-[0.8cqw] py-[0.3cqh] rounded-[0.7cqh] text-[1.75cqh] font-bold ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 border border-slate-600'
                      }`}
                    >
                      {isSelected && (
                        <CheckCircle2 className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
                      )}
                      <span>{isSelected ? 'Alla guida' : 'Compagno nella storia'}</span>
                    </span>
                  </div>

                  <div className="text-[1.85cqh] font-semibold text-amber-300 leading-tight">
                    {p.title}
                  </div>
                  <p className="text-[1.85cqh] text-slate-300 leading-snug line-clamp-2">
                    {p.bio}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tre avventure principali + Lumenia facoltativa come quarta scelta */}
      <section
        aria-label="Scelta dell'avventura"
        className="grid grid-cols-4 gap-[1.3cqw] items-stretch py-[0.6cqh]"
      >
        {ADVENTURES.map((adv) => (
          <article
            key={adv.id}
            className="flex flex-col justify-between rounded-[2.0cqh] bg-slate-900/90 border border-slate-700/80 p-[1.5cqw] shadow-xl hover:border-amber-400/60 transition-colors"
          >
            <div className="space-y-[0.8cqh]">
              <div className="flex items-center justify-between gap-[0.8cqw]">
                <span
                  className="inline-block w-[2.1cqh] h-[2.1cqh] rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: adv.accentHex }}
                  aria-hidden="true"
                />
                <span className="text-[1.7cqh] font-semibold uppercase tracking-wider text-slate-400">
                  Avventura
                </span>
              </div>

              <h2 className="font-display text-[3.1cqh] font-bold text-slate-50 leading-tight">
                {adv.name}
              </h2>

              <p className="text-[1.9cqh] font-semibold text-amber-300 leading-snug">
                {adv.subtitle}
              </p>

              <p className="text-[1.8cqh] text-slate-300 leading-snug">
                {adv.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSelectAdventure(adv.id)}
              aria-label={`Entra in ${adv.name}`}
              className="mt-[1.4cqh] w-full min-h-[6.4cqh] px-[1.2cqw] py-[0.85cqh] rounded-[1.2cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[2.05cqh] flex items-center justify-center gap-[0.6cqw] cursor-pointer shadow-md focus-visible:outline-2 focus-visible:outline-white"
            >
              <Sparkles className="w-[2.1cqh] h-[2.1cqh] shrink-0" aria-hidden="true" />
              <span>Entra in {adv.name}</span>
            </button>
          </article>
        ))}

        {/* Quarta scelta: Lumenia "Il porto della Lanterna" (avventura facoltativa con icona diversa) */}
        <article
          key={PRELUDIO_ADVENTURE.id}
          data-testid="preludio-adventure-card"
          className="flex flex-col justify-between rounded-[2.0cqh] bg-teal-950/85 border border-teal-500/65 p-[1.5cqw] shadow-xl hover:border-teal-300 transition-colors"
        >
          <div className="space-y-[0.8cqh]">
            <div className="flex items-center justify-between gap-[0.8cqw]">
              <span
                className="inline-flex items-center justify-center w-[3.2cqh] h-[3.2cqh] rounded-full bg-teal-500/20 border border-teal-300/60 shrink-0"
                aria-hidden="true"
              >
                <Anchor className="w-[1.9cqh] h-[1.9cqh] text-teal-200" aria-hidden="true" />
              </span>
              <span className="text-[1.65cqh] font-semibold uppercase tracking-wider text-teal-200">
                Facoltativa
              </span>
            </div>

            <h2 className="font-display text-[3.1cqh] font-bold text-slate-50 leading-tight">
              {PRELUDIO_ADVENTURE.name}
            </h2>

            <p className="text-[1.9cqh] font-semibold text-teal-300 leading-snug">
              {PRELUDIO_ADVENTURE.subtitle}
            </p>

            <p className="text-[1.8cqh] text-slate-200 leading-snug">
              {PRELUDIO_ADVENTURE.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectAdventure(PRELUDIO_ADVENTURE.id)}
            aria-label={`Entra in ${PRELUDIO_ADVENTURE.name}`}
            data-testid="enter-preludio-adventure-btn"
            className="mt-[1.4cqh] w-full min-h-[6.4cqh] px-[1.2cqw] py-[0.85cqh] rounded-[1.2cqh] bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-[2.05cqh] flex items-center justify-center gap-[0.6cqw] cursor-pointer shadow-md focus-visible:outline-2 focus-visible:outline-white"
          >
            <Anchor className="w-[2.1cqh] h-[2.1cqh] shrink-0" aria-hidden="true" />
            <span>Entra in {PRELUDIO_ADVENTURE.name}</span>
          </button>
        </article>
      </section>

      {/* Piè di pagina essenziale */}
      <footer className="flex items-center justify-center text-[1.85cqh] text-slate-400">
        <span>Clicca sugli oggetti, sui compagni e sulle uscite nella scena 3D per esplorare Sommaterra.</span>
      </footer>

      {confirmNewGameOpen && onNewGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-new-game-title"
          data-testid="confirm-new-game-modal"
          className="absolute inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-[3cqw]"
        >
          <div className="w-[46cqw] max-w-[92%] rounded-[1.8cqh] bg-slate-900 border-2 border-rose-500/70 p-[2.2cqw] shadow-2xl space-y-[1.6cqh]">
            <h2
              id="confirm-new-game-title"
              className="font-display text-[3.1cqh] font-bold text-slate-50"
            >
              Iniziare una nuova partita?
            </h2>
            <p className="text-[2.0cqh] text-slate-200 leading-snug">
              Il salvataggio automatico attuale
              {continueMeta ? ` (${continueMeta})` : ''} verrà cancellato. Le impostazioni, le voci e gli slot manuali resteranno salvati.
            </p>
            <div className="flex items-center justify-end gap-[1.0cqw] pt-[0.6cqh]">
              <button
                type="button"
                onClick={() => setConfirmNewGameOpen(false)}
                data-testid="cancel-new-game-btn"
                className="min-h-[6.0cqh] px-[1.5cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[2.0cqh] font-semibold cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNewGameOpen(false);
                  onNewGame();
                }}
                data-testid="confirm-new-game-btn"
                className="min-h-[6.0cqh] px-[1.6cqw] rounded-[1.0cqh] bg-rose-600 hover:bg-rose-500 text-white text-[2.0cqh] font-bold cursor-pointer shadow"
              >
                Cancella e inizia
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
