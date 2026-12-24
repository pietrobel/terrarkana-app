import { CONSOLE_TYPE_LABELS } from '../components/consoles/index.ts';
import {
  AdventureId,
  ChoraGameId,
  ObjectConsoleType,
  TerrarkanaSaveData,
} from '../types.ts';
import { CHORA_GAME_LIST, CHORA_GAMES, getChoraCompletedFlag } from './chora.ts';
import { getPlaceExerciseDeck } from './curriculumRegistry.ts';
import { PLACES } from './places.ts';
import {
  PRELUDIO_COMPLETED_FLAG,
  PRELUDIO_DIARY_FRAGMENT,
  PRELUDIO_SKIPPED_FLAG,
  PRELUDIO_STAGES,
  applyPreludioCompletion,
} from './preludio.ts';
import { MAP_PUZZLES } from './puzzles.ts';
import {
  completePlaceExerciseSlot,
  completePuzzle,
  makeExerciseDraftKey,
  recordChoraStageSolved,
} from '../storage.ts';
import { buildChora3DStageChallenge } from '../three/inWorldGameData.ts';

export type VerificationStatus = 'funzionante' | 'bloccato' | 'non_implementato';
export type VerificationCategory = 'preludio' | 'enigma' | 'esercizio' | 'chora';

export interface VerificationEntry {
  id: string;
  category: VerificationCategory;
  categoryLabel: string;
  areaLabel: string;
  title: string;
  status: VerificationStatus;
  statusLabel: string;
  consoleType: ObjectConsoleType;
  interactionLabel: string;
  correctAnswer: string;
  isCompleted: boolean;
  hasDraft: boolean;
  meta:
    | { kind: 'preludio'; stageId: string }
    | { kind: 'puzzle'; puzzleId: string; rewardItemId?: string }
    | {
        kind: 'exercise';
        placeId: string;
        placeName: string;
        adventureId: AdventureId;
        slotIndex: number;
      }
    | { kind: 'chora'; gameId: ChoraGameId; levelNumber: number; stageIndex: number };
}

function formatStatusLabel(status: VerificationStatus): string {
  if (status === 'funzionante') return 'Funzionante';
  if (status === 'bloccato') return 'Bloccato';
  return 'Non implementato';
}

export function buildVerificationEntries(save: TerrarkanaSaveData): VerificationEntry[] {
  const entries: VerificationEntry[] = [];

  // 1. Preludio (4 tappe)
  const preludioDone = Boolean(save.storyFlags[PRELUDIO_COMPLETED_FLAG]);
  for (const stage of PRELUDIO_STAGES) {
    entries.push({
      id: `preludio:${stage.id}`,
      category: 'preludio',
      categoryLabel: 'Lumenia',
      areaLabel: `Porto e Scogliera · ${stage.locationLabel}`,
      title: stage.title,
      status: 'funzionante',
      statusLabel: formatStatusLabel('funzionante'),
      consoleType: stage.consoleType,
      interactionLabel: CONSOLE_TYPE_LABELS[stage.consoleType] ?? stage.consoleType,
      correctAnswer: stage.expectedAnswer,
      isCompleted: preludioDone,
      hasDraft: false,
      meta: { kind: 'preludio', stageId: stage.id },
    });
  }

  // 2. Enigmi di storia (MAP_PUZZLES)
  for (const puzzle of Object.values(MAP_PUZZLES)) {
    const placeName =
      PLACES.find((p) => p.id === puzzle.placeId)?.name ?? puzzle.placeId ?? puzzle.adventureId;
    const consoleType: ObjectConsoleType = puzzle.consoleType ?? 'parchment_keypad';
    const isCompleted = save.solvedPuzzleIds.includes(puzzle.id);
    const hasDraft = Boolean(save.puzzleProgress[puzzle.id]?.input?.length);
    entries.push({
      id: `puzzle:${puzzle.id}`,
      category: 'enigma',
      categoryLabel: 'Enigma',
      areaLabel: `${puzzle.adventureId} · ${placeName}`,
      title: puzzle.title,
      status: 'funzionante',
      statusLabel: formatStatusLabel('funzionante'),
      consoleType,
      interactionLabel: CONSOLE_TYPE_LABELS[consoleType] ?? consoleType,
      correctAnswer: puzzle.acceptedAnswers.join(' / '),
      isCompleted,
      hasDraft,
      meta: {
        kind: 'puzzle',
        puzzleId: puzzle.id,
        rewardItemId: puzzle.rewardItemId,
      },
    });
  }

  // 3. Esercizi integrati dei 9 luoghi principali (9 × 8 = 72)
  const mainPlaces = PLACES.filter(
    (p) => p.adventureId === 'numeralia' || p.adventureId === 'arithmos' || p.adventureId === 'enigmora'
  );
  for (const place of mainPlaces) {
    const hostObj = place.viewpoints
      .flatMap((vp) => vp.objects)
      .find((o) => o.exercisePlaceId === place.id);
    const deck = getPlaceExerciseDeck(place.id, place.adventureId);
    const solvedSlots = save.exerciseProgressByPlace[place.id] ?? [];

    for (const slot of deck) {
      const slotCfg = hostObj?.exerciseSlotConfigs?.[slot.slotNumber];
      const consoleType: ObjectConsoleType =
        slotCfg?.consoleType ??
        hostObj?.exerciseConsoleType ??
        hostObj?.consoleType ??
        'parchment_keypad';
      const draftKey = makeExerciseDraftKey(place.id, slot.slotIndex);
      entries.push({
        id: `exercise:${place.id}:${slot.slotIndex}`,
        category: 'esercizio',
        categoryLabel: 'Esercizio',
        areaLabel: `${place.adventureId} · ${place.name}`,
        title: `Prova ${slot.slotNumber} (L${slot.difficultyLevel}) · ${slot.topicTag}`,
        status: 'funzionante',
        statusLabel: formatStatusLabel('funzionante'),
        consoleType,
        interactionLabel: CONSOLE_TYPE_LABELS[consoleType] ?? consoleType,
        correctAnswer: slot.puzzle.correctAnswer,
        isCompleted: solvedSlots.includes(slot.slotIndex),
        hasDraft: Boolean(save.exerciseDrafts[draftKey]?.length),
        meta: {
          kind: 'exercise',
          placeId: place.id,
          placeName: place.name,
          adventureId: place.adventureId,
          slotIndex: slot.slotIndex,
        },
      });
    }
  }

  // 4. Santuari della Chora (12 giochi)
  for (const meta of CHORA_GAME_LIST) {
    const gameId = meta.id;
    const progress = save.choraProgress[gameId];
    const activeLevelIdx = progress?.activeLevelIndex ?? 0;
    const activeStageIdx = progress?.activeStageIndex ?? 0;
    const challenge = buildChora3DStageChallenge(gameId, activeLevelIdx, activeStageIdx);
    const isCompleted =
      Boolean(save.storyFlags[getChoraCompletedFlag(gameId)]) ||
      save.solvedPuzzleIds.includes(meta.puzzleId);
    const hasDraft = Boolean(
      progress?.stageDrafts && Object.keys(progress.stageDrafts).length > 0
    );

    entries.push({
      id: `chora:${gameId}`,
      category: 'chora',
      categoryLabel: 'Chora',
      areaLabel: `Chora · L${activeLevelIdx + 1} P${activeStageIdx + 1}`,
      title: meta.title,
      status: 'funzionante',
      statusLabel: formatStatusLabel('funzionante'),
      consoleType: meta.consoleType,
      interactionLabel: CONSOLE_TYPE_LABELS[meta.consoleType] ?? meta.consoleType,
      correctAnswer: challenge.answer || 'Soluzione interattiva del santuario',
      isCompleted,
      hasDraft,
      meta: {
        kind: 'chora',
        gameId,
        levelNumber: activeLevelIdx + 1,
        stageIndex: activeStageIdx,
      },
    });
  }

  return entries;
}

export function completeVerificationEntry(
  save: TerrarkanaSaveData,
  entryId: string
): TerrarkanaSaveData {
  const entry = buildVerificationEntries(save).find((e) => e.id === entryId);
  if (!entry) return save;

  if (entry.meta.kind === 'preludio') {
    return applyPreludioCompletion(save, false);
  }
  if (entry.meta.kind === 'puzzle') {
    return completePuzzle(save, entry.meta.puzzleId, entry.meta.rewardItemId);
  }
  if (entry.meta.kind === 'exercise') {
    return completePlaceExerciseSlot(
      save,
      entry.meta.placeId,
      entry.meta.slotIndex,
      entry.meta.adventureId,
      entry.meta.placeName
    ).nextSave;
  }
  // Chora
  const meta = CHORA_GAMES[entry.meta.gameId];
  const withStage = recordChoraStageSolved(
    save,
    entry.meta.gameId,
    entry.meta.levelNumber,
    entry.meta.stageIndex
  );
  return completePuzzle(withStage, meta.puzzleId);
}

export function resetVerificationEntry(
  save: TerrarkanaSaveData,
  entryId: string
): TerrarkanaSaveData {
  const entry = buildVerificationEntries(save).find((e) => e.id === entryId);
  if (!entry) return save;
  const meta = entry.meta;

  if (meta.kind === 'preludio') {
    const nextFlags = { ...save.storyFlags };
    delete nextFlags[PRELUDIO_COMPLETED_FLAG];
    delete nextFlags[PRELUDIO_SKIPPED_FLAG];
    return {
      ...save,
      storyFlags: nextFlags,
      storyFragments: save.storyFragments.filter((f) => f !== PRELUDIO_DIARY_FRAGMENT),
    };
  }

  if (meta.kind === 'puzzle') {
    const targetPuzzleId = meta.puzzleId;
    const nextProgress = { ...save.puzzleProgress };
    delete nextProgress[targetPuzzleId];
    return {
      ...save,
      solvedPuzzleIds: save.solvedPuzzleIds.filter((id) => id !== targetPuzzleId),
      puzzleProgress: nextProgress,
    };
  }

  if (meta.kind === 'exercise') {
    const targetSlotIndex = meta.slotIndex;
    const prevSlots = save.exerciseProgressByPlace[meta.placeId] ?? [];
    const nextSlots = prevSlots.filter((idx) => idx !== targetSlotIndex);
    const nextProgressByPlace = { ...save.exerciseProgressByPlace };
    if (nextSlots.length > 0) {
      nextProgressByPlace[meta.placeId] = nextSlots;
    } else {
      delete nextProgressByPlace[meta.placeId];
    }
    const nextDrafts = { ...save.exerciseDrafts };
    delete nextDrafts[makeExerciseDraftKey(meta.placeId, targetSlotIndex)];
    return {
      ...save,
      exerciseProgressByPlace: nextProgressByPlace,
      exerciseDrafts: nextDrafts,
    };
  }

  // Chora: azzera solo questo santuario
  const choraMeta = CHORA_GAMES[meta.gameId];
  const nextChoraProgress = { ...save.choraProgress };
  delete nextChoraProgress[meta.gameId];
  const nextFlags = { ...save.storyFlags };
  delete nextFlags[getChoraCompletedFlag(meta.gameId)];
  return {
    ...save,
    choraProgress: nextChoraProgress,
    storyFlags: nextFlags,
    solvedPuzzleIds: save.solvedPuzzleIds.filter((id) => id !== choraMeta.puzzleId),
  };
}
