import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  KeyRound,
  MapPin,
  Navigation,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ADVENTURES, CHORA_ADVENTURE, PRELUDIO_ADVENTURE } from '../data/adventures.ts';
import { CHORA_GAME_LIST, getChoraGameProgressSummary } from '../data/chora.ts';
import { getPlaceExerciseProgress } from '../data/curriculumRegistry.ts';
import { formatExitDestinationLabel, getPlacesByAdventure } from '../data/places.ts';
import {
  LUMENIA_FINALE_UNLOCKED_FLAG,
  PRELUDIO_ALL_PLACE_IDS,
  PRELUDIO_COMPLETED_FLAG,
  PRELUDIO_PLACE_SPECS,
  getPreludioProgressSummary,
} from '../data/preludio.ts';
import { getProtagonistDef } from '../data/protagonists.ts';
import { getTramaProgress } from '../data/trama.ts';
import { getCoinsForAdventure } from '../storage.ts';
import { AdventureId, SceneExitData, TerrarkanaSaveData } from '../types.ts';
import { ExitStyleIcon } from './ExitStyleIcon.tsx';

interface DiaryModalProps {
  saveData: TerrarkanaSaveData;
  activeAdventureId?: AdventureId;
  activeAdventureName?: string;
  activeAdventureCoins?: number;
  currentPlaceName: string;
  currentViewpointName: string;
  currentExits: SceneExitData[];
  onFocusExit: (exit: SceneExitData) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

type BookChapterId =
  | 'indice'
  | 'numeralia'
  | 'arithmos'
  | 'enigmora'
  | 'preludio'
  | 'chora'
  | 'frammenti'
  | 'indizi';

const CHAPTER_TABS: Array<{ id: BookChapterId; label: string; accent: string }> = [
  { id: 'indice', label: 'Indice', accent: '#b45309' },
  { id: 'numeralia', label: 'Numeralia', accent: '#0284c7' },
  { id: 'arithmos', label: 'Arithmos', accent: '#d97706' },
  { id: 'enigmora', label: 'Enigmora', accent: '#7c3aed' },
  { id: 'preludio', label: PRELUDIO_ADVENTURE.name, accent: '#0f766e' },
  { id: 'chora', label: 'Chora', accent: '#0d9488' },
  { id: 'frammenti', label: 'Frammenti', accent: '#0369a1' },
  { id: 'indizi', label: 'Indizi', accent: '#92400e' },
];

const ITEMS_PER_SPREAD = 6;

function formatVisitDate(iso?: string): string {
  if (!iso) return 'Non ancora visitato';
  try {
    return new Date(iso).toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Visitato';
  }
}

export const DiaryModal: React.FC<DiaryModalProps> = ({
  saveData,
  activeAdventureId,
  activeAdventureName,
  activeAdventureCoins,
  currentPlaceName,
  currentViewpointName,
  currentExits,
  onFocusExit,
  onResetProgress,
  onClose,
}) => {
  const [chapter, setChapter] = useState<BookChapterId>('indice');
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const trama = getTramaProgress(saveData.inventoryItems, saveData.storyFlags);
  const resolvedAdvId: AdventureId = activeAdventureId ?? saveData.lastAdventureId ?? 'numeralia';
  const displayCoins =
    activeAdventureCoins ?? getCoinsForAdventure(saveData, resolvedAdvId);
  const guideName = getProtagonistDef(saveData.activeProtagonist).name;

  const selectChapter = (next: BookChapterId) => {
    setChapter(next);
    setPageIdx(0);
  };

  const chapterIndex = CHAPTER_TABS.findIndex((t) => t.id === chapter);

  const choraSolvedCount = useMemo(
    () => CHORA_GAME_LIST.filter((g) => saveData.solvedPuzzleIds.includes(g.puzzleId)).length,
    [saveData.solvedPuzzleIds]
  );

  const renderPlaceCard = (pl: ReturnType<typeof getPlacesByAdventure>[number]) => {
    const visited = saveData.visitedPlaces.includes(pl.id);
    const hasPlaceDraft = Object.entries(saveData.exerciseDrafts).some(
      ([k, v]) => k.startsWith(`${pl.id}::`) && v.length > 0
    );
    const preludioSpec = PRELUDIO_PLACE_SPECS[pl.id];
    const exProg = getPlaceExerciseProgress(
      pl.id,
      pl.adventureId,
      saveData.exerciseProgressByPlace[pl.id],
      hasPlaceDraft
    );
    const solvedCount = preludioSpec
      ? new Set(
          (saveData.exerciseProgressByPlace[pl.id] ?? []).filter(
            (i) => Number.isInteger(i) && i >= 0 && i < preludioSpec.totalChallenges
          )
        ).size
      : exProg.solvedCount;
    const totalCount = preludioSpec ? preludioSpec.totalChallenges : exProg.totalCount;
    const pct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

    return (
      <li
        key={pl.id}
        data-testid={`diary-place-card-${pl.id}`}
        className={`rounded-[0.9cqh] border px-[1.0cqw] py-[0.85cqh] ${
          visited
            ? 'bg-[#fbf6e9] border-[#b79458] text-[#2c1e12] shadow-sm'
            : 'bg-[#ede2c8]/80 border-[#cbb896] text-[#6b563e]'
        }`}
      >
        <div className="flex items-start justify-between gap-[0.5cqw]">
          <div className="flex items-center gap-[0.45cqw] min-w-0">
            <MapPin
              className={`w-[1.9cqh] h-[1.9cqh] shrink-0 ${
                visited ? 'text-amber-700' : 'text-[#9b8667]'
              }`}
              aria-hidden="true"
            />
            <span className="font-display text-[2.0cqh] font-bold truncate">
              {pl.name}
            </span>
          </div>
          {preludioSpec && (
            <span
              className={`text-[1.35cqh] font-bold uppercase tracking-wide px-[0.55cqw] py-[0.15cqh] rounded-[0.45cqh] shrink-0 ${
                preludioSpec.role === 'core'
                  ? 'bg-teal-900/15 text-teal-900 border border-teal-800/30'
                  : 'bg-amber-900/15 text-amber-900 border border-amber-800/30'
              }`}
            >
              {preludioSpec.role === 'core' ? 'Nucleo' : 'Opzionale'}
            </span>
          )}
        </div>

        <p className="text-[1.55cqh] text-[#5a412d] mt-[0.25cqh] leading-snug">
          {visited
            ? `Ultima visita: ${formatVisitDate(saveData.lastVisitedAt[pl.id])}`
            : 'Non ancora raggiunto'}
        </p>

        {totalCount > 0 && (
          <div className="mt-[0.45cqh] space-y-[0.25cqh]">
            <div className="flex items-center justify-between text-[1.48cqh] font-semibold text-[#473322]">
              <span>
                Prove: {solvedCount}/{totalCount}
              </span>
              <span className={pct >= 70 ? 'text-emerald-800 font-bold' : 'text-amber-800'}>
                {pct}%{pct >= 70 ? ' · Completato' : ''}
              </span>
            </div>
            <div className="w-full h-[0.65cqh] rounded-full bg-[#d8c7a7] overflow-hidden">
              <div
                className={`h-full ${pct >= 70 ? 'bg-emerald-700' : 'bg-amber-600'}`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            {!preludioSpec && exProg.nucleoTotal > 0 && (
              <div className="text-[1.38cqh] text-[#6a503a]">
                Nucleo {exProg.nucleoSolved}/{exProg.nucleoTotal} · Approfondimenti{' '}
                {exProg.approfondimentiSolved}/{exProg.approfondimentiTotal}
              </div>
            )}
          </div>
        )}
      </li>
    );
  };

  const renderAdventureSpread = (advId: AdventureId) => {
    const meta =
      advId === 'preludio'
        ? PRELUDIO_ADVENTURE
        : ADVENTURES.find((a) => a.id === advId) ?? ADVENTURES[0];
    const places = getPlacesByAdventure(advId);
    const orderedPlaces =
      advId === 'preludio'
        ? PRELUDIO_ALL_PLACE_IDS.map((id) => places.find((p) => p.id === id)).filter(
            (p): p is NonNullable<typeof p> => Boolean(p)
          )
        : places;
    const splitIdx = Math.ceil(orderedPlaces.length / 2);
    const leftPlaces = orderedPlaces.slice(0, splitIdx);
    const rightPlaces = orderedPlaces.slice(splitIdx);
    const visitedCount = orderedPlaces.filter((p) => saveData.visitedPlaces.includes(p.id)).length;

    return {
      left: (
        <div className="flex flex-col gap-[1.1cqh] h-full">
          <div className="border-b-2 border-[#c8b28a] pb-[0.8cqh]">
            <div className="flex items-center gap-[0.55cqw] text-[1.55cqh] font-bold uppercase tracking-wider text-amber-800">
              {advId === 'preludio' ? (
                <Anchor className="w-[1.8cqh] h-[1.8cqh] text-teal-800" aria-hidden="true" />
              ) : (
                <Compass className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
              )}
              <span>{advId === 'preludio' ? 'Avventura facoltativa' : 'Capitolo del Regno'}</span>
            </div>
            <h3 className="font-display text-[3.1cqh] font-bold text-[#26190e] leading-tight mt-[0.2cqh]">
              {meta.name}
            </h3>
            <p className="text-[1.75cqh] italic text-[#5e442f] leading-snug">
              {meta.subtitle}
            </p>
            <div className="text-[1.55cqh] font-semibold text-[#4b3523] mt-[0.35cqh]">
              Luoghi visitati: {visitedCount}/{orderedPlaces.length}
            </div>
            {advId === 'preludio' && (() => {
              const lumSummary = getPreludioProgressSummary(saveData);
              const finaleDone = Boolean(saveData.storyFlags[PRELUDIO_COMPLETED_FLAG]);
              const finaleUnlocked =
                lumSummary.finaleUnlocked || Boolean(saveData.storyFlags[LUMENIA_FINALE_UNLOCKED_FLAG]);
              return (
                <div
                  data-testid="diary-lumenia-summary"
                  className="text-[1.45cqh] font-semibold text-teal-900 mt-[0.25cqh]"
                >
                  Nucleo {lumSummary.coreCompletedCount}/{lumSummary.coreTotalCount} · Opzionali{' '}
                  {lumSummary.optionalCompletedCount}/{lumSummary.optionalTotalCount} · Finale:{' '}
                  {finaleDone
                    ? 'Completato (Domus Quinque)'
                    : finaleUnlocked
                    ? 'Sbloccato alla Lanterna'
                    : 'Da sbloccare'}
                </div>
              );
            })()}
          </div>

          <ul className="space-y-[0.85cqh] overflow-y-auto pr-[0.3cqw]">
            {leftPlaces.map(renderPlaceCard)}
          </ul>
        </div>
      ),
      right: (
        <div className="flex flex-col gap-[1.1cqh] h-full">
          <div className="border-b border-[#d4c19e] pb-[0.7cqh]">
            <p className="text-[1.72cqh] text-[#533c29] leading-snug">
              {meta.description}
            </p>
          </div>
          {rightPlaces.length > 0 ? (
            <ul className="space-y-[0.85cqh] overflow-y-auto pr-[0.3cqw]">
              {rightPlaces.map(renderPlaceCard)}
            </ul>
          ) : (
            <p className="text-[1.75cqh] italic text-[#6e563e]">
              Tutti i luoghi di questo capitolo sono annotati nella pagina a sinistra.
            </p>
          )}
        </div>
      ),
    };
  };

  const renderSpread = () => {
    if (chapter === 'indice') {
      return {
        left: (
          <div className="flex flex-col justify-between gap-[1.2cqh] h-full">
            <div className="space-y-[0.8cqh]">
              <div className="border-b-2 border-[#c8b28a] pb-[0.85cqh]">
                <div className="text-[1.5cqh] font-bold uppercase tracking-widest text-amber-800">
                  Cronache del Viaggio
                </div>
                <h3 className="font-display text-[3.1cqh] font-bold text-[#26190e] leading-tight">
                  Indice del Diario
                </h3>
                <p className="text-[1.75cqh] text-[#563e2a] mt-[0.2cqh]">
                  Alla guida: <strong>{guideName}</strong> · Luoghi visitati:{' '}
                  <strong>{saveData.visitedPlaces.length}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-[0.75cqw]">
                <div className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#c8b28a] px-[0.9cqw] py-[0.75cqh]">
                  <div className="text-[1.45cqh] uppercase tracking-wider font-bold text-amber-800">
                    Nodi della Trama
                  </div>
                  <div className="font-display text-[2.5cqh] font-bold text-[#26190e]">
                    {trama.collectedCount}/{trama.totalCount}
                  </div>
                </div>
                <div className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#c8b28a] px-[0.9cqw] py-[0.75cqh]">
                  <div className="text-[1.45cqh] uppercase tracking-wider font-bold text-amber-800 flex items-center gap-[0.3cqw]">
                    <Coins className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                    <span>Monete</span>
                  </div>
                  <div className="font-display text-[2.5cqh] font-bold text-[#26190e]">
                    {displayCoins}
                  </div>
                  {activeAdventureName && (
                    <div className="text-[1.35cqh] text-[#6b533b] truncate">
                      {activeAdventureName}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-[0.55cqh] pt-[0.3cqh]">
                <div className="text-[1.55cqh] font-bold uppercase tracking-wider text-[#5f442c]">
                  Capitoli
                </div>
                <div className="grid grid-cols-2 gap-[0.6cqw]">
                  {[...ADVENTURES, PRELUDIO_ADVENTURE].map((adv) => {
                    const pls = getPlacesByAdventure(adv.id);
                    const vis = pls.filter((p) => saveData.visitedPlaces.includes(p.id)).length;
                    return (
                      <button
                        key={adv.id}
                        type="button"
                        onClick={() => selectChapter(adv.id as BookChapterId)}
                        className="rounded-[0.8cqh] bg-[#fbf6e9] hover:bg-white border border-[#bfa476] px-[0.85cqw] py-[0.65cqh] text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-[0.4cqw]">
                          <span className="font-display text-[1.95cqh] font-bold text-[#26190e] truncate">
                            {adv.name}
                          </span>
                          <span
                            className="w-[1.35cqh] h-[1.35cqh] rounded-full shrink-0"
                            style={{ backgroundColor: adv.accentHex }}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="text-[1.42cqh] text-[#6b533b]">
                          {vis}/{pls.length} luoghi
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[1.52cqh] text-[#6a523b] border-t border-[#d8c5a2] pt-[0.65cqh]">
              <span>Frammenti: {saveData.storyFragments.length}</span>
              <span>Indizi: {saveData.unlockedClues.length}</span>
              <span>Chora: {choraSolvedCount}/{CHORA_GAME_LIST.length}</span>
            </div>
          </div>
        ),
        right: (
          <div className="flex flex-col gap-[1.0cqh] h-full">
            <section
              data-testid="diary-exits-section"
              className="flex flex-col gap-[0.85cqh] flex-1 min-h-0"
            >
              <div className="border-b-2 border-[#c8b28a] pb-[0.75cqh]">
                <div className="flex items-center gap-[0.45cqw] text-[1.55cqh] font-bold uppercase tracking-wider text-amber-800">
                  <Navigation className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
                  <span>Uscite da qui</span>
                </div>
                <p className="text-[1.75cqh] text-[#4b3523] mt-[0.2cqh]">
                  <strong>{currentPlaceName}</strong> · {currentViewpointName}
                </p>
              </div>

              {currentExits.length === 0 ? (
                <p className="text-[1.8cqh] italic text-[#6b533b]">
                  Nessun passaggio diretto visibile da questo punto di vista.
                </p>
              ) : (
                <div className="space-y-[0.75cqh] overflow-y-auto pr-[0.3cqw]">
                  {currentExits.map((exit) => {
                    const destName = formatExitDestinationLabel(exit);
                    return (
                      <button
                        key={exit.id}
                        type="button"
                        data-testid={`diary-exit-btn-${exit.id}`}
                        onClick={() => onFocusExit(exit)}
                        className="w-full min-h-[5.4cqh] px-[1.0cqw] py-[0.65cqh] rounded-[0.85cqh] bg-[#fbf6e9] hover:bg-white border border-[#b79458] text-[#26190e] font-semibold text-[1.85cqh] flex items-center justify-between gap-[0.6cqw] cursor-pointer text-left shadow-sm"
                      >
                        <span className="flex items-center gap-[0.55cqw] min-w-0">
                          <ExitStyleIcon
                            style={exit.style}
                            className="w-[1.9cqh] h-[1.9cqh] text-amber-800 shrink-0"
                          />
                          <span className="truncate">{destName}</span>
                        </span>
                        <span className="flex items-center gap-[0.25cqw] text-[1.5cqh] text-sky-900 font-bold shrink-0">
                          <span>Guarda</span>
                          <ArrowRight className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ),
      };
    }

    if (
      chapter === 'numeralia' ||
      chapter === 'arithmos' ||
      chapter === 'enigmora' ||
      chapter === 'preludio'
    ) {
      return renderAdventureSpread(chapter);
    }

    if (chapter === 'chora') {
      const leftGames = CHORA_GAME_LIST.slice(0, 6);
      const rightGames = CHORA_GAME_LIST.slice(6);
      const renderChoraCard = (g: (typeof CHORA_GAME_LIST)[number]) => {
        const solved = saveData.solvedPuzzleIds.includes(g.puzzleId);
        const summary = getChoraGameProgressSummary(
          g.id,
          saveData.choraProgress[g.id],
          solved
        );
        return (
          <div
            key={g.id}
            data-testid={`diary-chora-card-${g.id}`}
            className={`rounded-[0.8cqh] border px-[0.9cqw] py-[0.6cqh] ${
              summary.status === 'completato' || solved
                ? 'bg-emerald-900/12 border-emerald-700/50 text-emerald-950'
                : summary.status === 'in_corso'
                ? 'bg-sky-900/10 border-sky-700/45 text-sky-950'
                : 'bg-[#ede2c8]/80 border-[#cbb896] text-[#6b563e]'
            }`}
          >
            <div className="flex items-center justify-between gap-[0.4cqw] font-display text-[1.75cqh] font-bold">
              <span className="truncate">{g.title}</span>
              <span className="font-sans text-[1.35cqh] font-bold shrink-0">
                {summary.statusLabel}
              </span>
            </div>
            <div className="text-[1.42cqh] mt-[0.15cqh]">
              {summary.completedStages}/{summary.totalStages} ({summary.percent}%) · Livelli{' '}
              {summary.completedLevels}/{summary.totalLevels}
            </div>
          </div>
        );
      };

      return {
        left: (
          <div className="flex flex-col gap-[0.9cqh] h-full">
            <div className="border-b-2 border-[#c8b28a] pb-[0.7cqh]">
              <h3 className="font-display text-[2.9cqh] font-bold text-[#26190e]">
                {CHORA_ADVENTURE.name}
              </h3>
              <p className="text-[1.6cqh] text-[#5c432d]">
                Santuari superati: {choraSolvedCount}/{CHORA_GAME_LIST.length}
              </p>
            </div>
            <div className="space-y-[0.65cqh] overflow-y-auto pr-[0.2cqw]">
              {leftGames.map(renderChoraCard)}
            </div>
          </div>
        ),
        right: (
          <div className="flex flex-col gap-[0.9cqh] h-full">
            <div className="border-b border-[#d4c19e] pb-[0.7cqh] text-[1.65cqh] italic text-[#5e442f]">
              Santuari della logica (seguito)
            </div>
            <div className="space-y-[0.65cqh] overflow-y-auto pr-[0.2cqw]">
              {rightGames.map(renderChoraCard)}
            </div>
          </div>
        ),
      };
    }

    if (chapter === 'frammenti') {
      const totalPages = Math.max(1, Math.ceil(saveData.storyFragments.length / ITEMS_PER_SPREAD));
      const safePage = Math.min(pageIdx, totalPages - 1);
      const start = safePage * ITEMS_PER_SPREAD;
      const slice = saveData.storyFragments.slice(start, start + ITEMS_PER_SPREAD);
      const leftSlice = slice.slice(0, 3);
      const rightSlice = slice.slice(3, 6);

      return {
        left: (
          <section data-testid="diary-story-fragments-section" className="flex flex-col gap-[0.95cqh] h-full">
            <div className="border-b-2 border-[#c8b28a] pb-[0.75cqh]">
              <div className="flex items-center gap-[0.45cqw] text-[1.5cqh] font-bold uppercase tracking-wider text-sky-900">
                <Sparkles className="w-[1.75cqh] h-[1.75cqh]" aria-hidden="true" />
                <span>Approfondimenti</span>
              </div>
              <h3 className="font-display text-[2.9cqh] font-bold text-[#26190e]">
                Frammenti di Storia
              </h3>
              <p className="text-[1.55cqh] text-[#5c432d]">
                {saveData.storyFragments.length} sbloccati
                {totalPages > 1 ? ` · Pagina ${safePage + 1} di ${totalPages}` : ''}
              </p>
            </div>

            {saveData.storyFragments.length === 0 ? (
              <p className="text-[1.8cqh] italic text-[#6b533b] leading-relaxed">
                Completa gli approfondimenti nei vari luoghi per raccogliere qui i frammenti di storia e i relativi ricordi.
              </p>
            ) : (
              <ul className="space-y-[0.8cqh] overflow-y-auto pr-[0.2cqw]">
                {leftSlice.map((frag, i) => (
                  <li
                    key={start + i}
                    data-testid={`diary-story-fragment-${start + i}`}
                    className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#b79458] px-[1.0cqw] py-[0.8cqh] text-[1.68cqh] text-[#2d1e12] leading-snug"
                  >
                    {frag}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ),
        right: (
          <div className="flex flex-col justify-between gap-[0.9cqh] h-full">
            <div className="space-y-[0.8cqh] overflow-y-auto pr-[0.2cqw]">
              {rightSlice.map((frag, i) => (
                <div
                  key={start + 3 + i}
                  data-testid={`diary-story-fragment-${start + 3 + i}`}
                  className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#b79458] px-[1.0cqw] py-[0.8cqh] text-[1.68cqh] text-[#2d1e12] leading-snug"
                >
                  {frag}
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#d4c19e] pt-[0.65cqh]">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                  className="px-[0.9cqw] py-[0.45cqh] rounded-[0.7cqh] bg-[#e9dcc0] hover:bg-[#dfd0ae] disabled:opacity-40 text-[#26190e] text-[1.55cqh] font-bold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                  <span>Precedente</span>
                </button>
                <span className="text-[1.5cqh] font-semibold text-[#5e442f]">
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-[0.9cqw] py-[0.45cqh] rounded-[0.7cqh] bg-[#e9dcc0] hover:bg-[#dfd0ae] disabled:opacity-40 text-[#26190e] text-[1.55cqh] font-bold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
                >
                  <span>Successiva</span>
                  <ChevronRight className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        ),
      };
    }

    // indizi
    const totalCluePages = Math.max(1, Math.ceil(saveData.unlockedClues.length / ITEMS_PER_SPREAD));
    const safeCluePage = Math.min(pageIdx, totalCluePages - 1);
    const clueStart = safeCluePage * ITEMS_PER_SPREAD;
    const clueSlice = saveData.unlockedClues.slice(clueStart, clueStart + ITEMS_PER_SPREAD);
    const leftClues = clueSlice.slice(0, 3);
    const rightClues = clueSlice.slice(3, 6);

    return {
      left: (
        <div className="flex flex-col gap-[0.95cqh] h-full">
          <div className="border-b-2 border-[#c8b28a] pb-[0.75cqh]">
            <div className="flex items-center gap-[0.45cqw] text-[1.5cqh] font-bold uppercase tracking-wider text-amber-800">
              <KeyRound className="w-[1.75cqh] h-[1.75cqh]" aria-hidden="true" />
              <span>Appunti</span>
            </div>
            <h3 className="font-display text-[2.9cqh] font-bold text-[#26190e]">
              Indizi e Battute Chiave
            </h3>
            <p className="text-[1.55cqh] text-[#5c432d]">
              {saveData.unlockedClues.length} annotati
              {totalCluePages > 1 ? ` · Pagina ${safeCluePage + 1} di ${totalCluePages}` : ''}
            </p>
          </div>
          {saveData.unlockedClues.length === 0 ? (
            <p className="text-[1.8cqh] italic text-[#6b533b] leading-relaxed">
              Parla con i personaggi nei diversi luoghi per annotare qui le informazioni decisive.
            </p>
          ) : (
            <ul className="space-y-[0.8cqh] overflow-y-auto pr-[0.2cqw]">
              {leftClues.map((clue, i) => (
                <li
                  key={clueStart + i}
                  className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#c8b28a] px-[1.0cqw] py-[0.8cqh] text-[1.68cqh] text-[#2d1e12] leading-snug"
                >
                  {clue}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
      right: (
        <div className="flex flex-col justify-between gap-[0.9cqh] h-full">
          <div className="space-y-[0.8cqh] overflow-y-auto pr-[0.2cqw]">
            {rightClues.map((clue, i) => (
              <div
                key={clueStart + 3 + i}
                className="rounded-[0.85cqh] bg-[#fbf6e9] border border-[#c8b28a] px-[1.0cqw] py-[0.8cqh] text-[1.68cqh] text-[#2d1e12] leading-snug"
              >
                {clue}
              </div>
            ))}
          </div>
          {totalCluePages > 1 && (
            <div className="flex items-center justify-between border-t border-[#d4c19e] pt-[0.65cqh]">
              <button
                type="button"
                disabled={safeCluePage === 0}
                onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                className="px-[0.9cqw] py-[0.45cqh] rounded-[0.7cqh] bg-[#e9dcc0] hover:bg-[#dfd0ae] disabled:opacity-40 text-[#26190e] text-[1.55cqh] font-bold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                <span>Precedente</span>
              </button>
              <span className="text-[1.5cqh] font-semibold text-[#5e442f]">
                {safeCluePage + 1}/{totalCluePages}
              </span>
              <button
                type="button"
                disabled={safeCluePage >= totalCluePages - 1}
                onClick={() => setPageIdx((p) => Math.min(totalCluePages - 1, p + 1))}
                className="px-[0.9cqw] py-[0.45cqh] rounded-[0.7cqh] bg-[#e9dcc0] hover:bg-[#dfd0ae] disabled:opacity-40 text-[#26190e] text-[1.55cqh] font-bold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
              >
                <span>Successiva</span>
                <ChevronRight className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ),
    };
  };

  const spread = renderSpread();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diary-title"
      data-testid="diary-modal"
      className="absolute inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[2.2cqw]"
    >
      {/* Copertina in pelle del libro aperto */}
      <div className="w-[86cqw] h-[88cqh] rounded-[2.0cqh] bg-[#3b2516] border-[3px] border-[#8b6331] shadow-[0_24px_60px_rgba(0,0,0,0.65)] p-[1.2cqw] flex flex-col gap-[0.9cqh]">
        {/* Intestazione sul bordo superiore della rilegatura */}
        <header className="flex items-center justify-between gap-[1.2cqw] px-[0.6cqw]">
          <div className="flex items-center gap-[0.75cqw] min-w-0">
            <BookOpen className="w-[2.9cqh] h-[2.9cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="diary-title"
                className="font-display text-[2.9cqh] font-bold text-amber-100 leading-none truncate"
              >
                Diario di Terrarkana
              </h2>
            </div>
          </div>

          {/* Segnalibri dei capitoli */}
          <nav
            aria-label="Capitoli del diario"
            className="flex items-center gap-[0.35cqw] overflow-x-auto"
          >
            {CHAPTER_TABS.map((tab) => {
              const active = chapter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectChapter(tab.id)}
                  aria-pressed={active}
                  data-testid={`diary-tab-${tab.id}`}
                  className={`min-h-[4.2cqh] px-[0.85cqw] rounded-t-[0.8cqh] rounded-b-[0.3cqh] border text-[1.48cqh] font-bold flex items-center gap-[0.3cqw] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#f6eedc] border-[#d6c29d] text-[#26190e] shadow'
                      : 'bg-[#2a1a0f] hover:bg-[#4e321e] border-[#6e4e2a] text-amber-100/90'
                  }`}
                >
                  <Bookmark
                    className="w-[1.45cqh] h-[1.45cqh] shrink-0"
                    style={{ color: active ? tab.accent : '#f5c77e' }}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi diario"
            className="min-h-[4.6cqh] px-[1.1cqw] rounded-[0.9cqh] bg-[#2a1a0f] hover:bg-[#4e321e] border border-[#8b6331] text-amber-100 text-[1.75cqh] font-semibold flex items-center gap-[0.4cqw] cursor-pointer shrink-0"
          >
            <X className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        {/* Doppia pagina aperta di pergamena con piega centrale */}
        <div className="relative flex-1 min-h-0 rounded-[1.1cqh] bg-[#ede2c8] border border-[#a98b5c] shadow-inner grid grid-cols-2 overflow-hidden">
          {/* Pagina sinistra */}
          <div className="relative h-full overflow-hidden bg-gradient-to-r from-[#ede2c8] via-[#f6eedc] to-[#f2e6cb] px-[2.1cqw] py-[1.6cqh] flex flex-col">
            <div className="flex-1 min-h-0 overflow-hidden">{spread.left}</div>
            <div className="text-[1.4cqh] font-display text-[#8b7355] pt-[0.4cqh] text-left">
              {chapterIndex * 2 + 1}
            </div>
          </div>

          {/* Ombra centrale della rilegatura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3.2cqw] bg-gradient-to-r from-transparent via-[#52341b]/28 to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-[#6a4829]/45 z-10"
          />

          {/* Pagina destra */}
          <div className="relative h-full overflow-hidden bg-gradient-to-l from-[#ede2c8] via-[#f6eedc] to-[#f2e6cb] px-[2.1cqw] py-[1.6cqh] flex flex-col">
            <div className="flex-1 min-h-0 overflow-hidden">{spread.right}</div>
            <div className="text-[1.4cqh] font-display text-[#8b7355] pt-[0.4cqh] text-right">
              {chapterIndex * 2 + 2}
            </div>
          </div>
        </div>

        {/* Bordo inferiore della copertina con cambio capitolo e azzeramento sicuro */}
        <footer className="flex items-center justify-between gap-[1.0cqw] px-[0.6cqw]">
          <div className="flex items-center gap-[0.55cqw]">
            <button
              type="button"
              disabled={chapterIndex <= 0}
              onClick={() => selectChapter(CHAPTER_TABS[Math.max(0, chapterIndex - 1)].id)}
              className="min-h-[4.4cqh] px-[1.0cqw] rounded-[0.8cqh] bg-[#2a1a0f] hover:bg-[#4e321e] disabled:opacity-40 border border-[#7c5930] text-amber-100 text-[1.6cqh] font-semibold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
              <span>Capitolo prec.</span>
            </button>
            <button
              type="button"
              disabled={chapterIndex >= CHAPTER_TABS.length - 1}
              onClick={() =>
                selectChapter(CHAPTER_TABS[Math.min(CHAPTER_TABS.length - 1, chapterIndex + 1)].id)
              }
              className="min-h-[4.4cqh] px-[1.0cqw] rounded-[0.8cqh] bg-[#2a1a0f] hover:bg-[#4e321e] disabled:opacity-40 border border-[#7c5930] text-amber-100 text-[1.6cqh] font-semibold flex items-center gap-[0.3cqw] cursor-pointer disabled:cursor-default"
            >
              <span>Capitolo succ.</span>
              <ChevronRight className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
            </button>
          </div>

          <span className="text-[1.6cqh] text-amber-200/80 hidden md:inline">
            I progressi si salvano automaticamente all’uscita dal luogo e dal pulsante Salva nel menu.
          </span>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[4.4cqh] px-[1.0cqw] rounded-[0.8cqh] bg-rose-950/90 hover:bg-rose-900 border border-rose-700/80 text-rose-100 text-[1.6cqh] font-semibold flex items-center gap-[0.4cqw] cursor-pointer"
            >
              <Trash2 className="w-[1.7cqh] h-[1.7cqh]" aria-hidden="true" />
              <span>Azzera diario</span>
            </button>
          ) : (
            <div className="flex items-center gap-[0.5cqw]">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[4.4cqh] px-[0.9cqw] rounded-[0.8cqh] bg-[#2a1a0f] border border-[#7c5930] text-amber-100 text-[1.55cqh] font-semibold cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetProgress();
                }}
                className="min-h-[4.4cqh] px-[1.0cqw] rounded-[0.8cqh] bg-rose-600 hover:bg-rose-500 text-white text-[1.55cqh] font-bold cursor-pointer"
              >
                Conferma
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
