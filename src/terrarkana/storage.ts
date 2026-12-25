import {
  AdventureId,
  CharacterVoiceOverride,
  ChoraGameId,
  ChoraGameProgressEntry,
  ExercisePlaceMeta,
  ObjectStateId,
  ProtagonistId,
  PuzzleProgressEntry,
  SaveSlotId,
  SaveSlotRecord,
  SaveSlotSnapshot,
  TerrarkanaSaveData,
  TerrarkanaSettings,
} from './types.ts';
import {
  getPlaceCompletionEffect,
  getPlaceExerciseProgress,
  isAdventureNucleoCompleted,
} from './data/curriculumRegistry.ts';
import { TRAMA_NODES } from './data/trama.ts';
import {
  CHORA_GAMES,
  getChoraCompletedFlag,
  getChoraUnlockFlag,
  getNextChoraGameId,
} from './data/chora.ts';
import { clampVoicePitch, clampVoiceRate } from './data/voices.ts';
import {
  LUMENIA_FINALE_UNLOCKED_FLAG,
  PRELUDIO_PLACE_SPECS,
  isPreludioFinaleUnlocked,
} from './data/preludio.ts';

export const TERRARKANA_STORAGE_KEY = 'terrarkana_v1';
export const EXERCISE_MASTERY_REWARD_COINS = 20;

export function normalizeProtagonistId(raw: unknown): ProtagonistId {
  return raw === 'aren' ? 'aren' : 'nira';
}

export function createDefaultSettings(): TerrarkanaSettings {
  return {
    textSpeed: 'normal',
    portraitStyle: 'auto',
    showControlHints: true,
    autoFullscreenOnEnter: true,
    voiceEnabled: true,
    animationsEnabled: true,
    characterVoiceAssignments: {},
    characterVoiceTuning: {},
  };
}

export function createEmptySlots(): Record<SaveSlotId, SaveSlotRecord | null> {
  return {
    slot1: null,
    slot2: null,
    slot3: null,
  };
}

export function createInitialSaveData(): TerrarkanaSaveData {
  return {
    version: 1,
    activeProtagonist: 'nira',
    lastAdventureId: null,
    lastPlaceId: null,
    lastViewpointId: null,
    lastSavedAt: null,
    visitedPlaces: [],
    lastVisitedAt: {},
    inventoryItems: [],
    inventoryItemsByAdventure: {},
    collectedObjectIds: [],
    objectStates: {},
    storyFlags: {},
    unlockedClues: [],
    completedDialogueIds: [],
    storyFragments: [],
    solvedPuzzleIds: [],
    puzzleProgress: {},
    choraProgress: {},
    exerciseProgressByPlace: {},
    exerciseDrafts: {},
    exerciseMetaByPlace: {},
    coins: 0,
    coinsByAdventure: {},
    choraFreeTripUsed: false,
    settings: createDefaultSettings(),
    slots: createEmptySlots(),
  };
}

const VALID_ADVENTURE_IDS = new Set<AdventureId>([
  'numeralia',
  'arithmos',
  'enigmora',
  'chora',
  'preludio',
]);

const ITEM_TO_ADVENTURE: Record<string, AdventureId> = {
  chiave_ferro_bosco: 'numeralia',
  cristallo_trama_numeralia: 'numeralia',
  pacco_pelagio: 'numeralia',
  chiave_marea_chora: 'numeralia',
  sigillo_molo_numeralia: 'numeralia',
  mappa_numeralia: 'numeralia',
  gettone_abaco: 'numeralia',
  chiave_volta_numeralia: 'numeralia',
  nodo_trama_numeralia: 'numeralia',
  frammento_sanctuarium: 'numeralia',
  frammento_bosco: 'numeralia',
  frammento_ponte: 'numeralia',
  contrappeso_bronzo: 'arithmos',
  sigillo_equilibrio: 'arithmos',
  mappa_arithmos: 'arithmos',
  emblema_proporzioni: 'arithmos',
  chiave_equilibrio_arithmos: 'arithmos',
  nodo_trama_arithmos: 'arithmos',
  frammento_agora: 'arithmos',
  frammento_molo: 'arithmos',
  frammento_terrazza: 'arithmos',
  lente_quarzo: 'enigmora',
  mappa_enigmora: 'enigmora',
  prisma_astrale: 'enigmora',
  chiave_stelle_enigmora: 'enigmora',
  nodo_trama_enigmora: 'enigmora',
  frammento_osservatorio: 'enigmora',
  frammento_scogliera: 'enigmora',
  frammento_faro: 'enigmora',
  bussola_porto_lumenia: 'preludio',
  chiave_ferro_lumenia: 'preludio',
  rete_fortunata_lumenia: 'preludio',
  piuma_gabbiano_lumenia: 'preludio',
  bussola_domus_quinque: 'preludio',
  lettera_domus_quinque: 'preludio',
  frammento_chora_sequenze: 'chora',
  frammento_chora_matrici: 'chora',
  frammento_chora_equazioni: 'chora',
  frammento_chora_bilancia: 'chora',
  frammento_chora_quadrati: 'chora',
  frammento_chora_fiammiferi: 'chora',
  frammento_chora_codice: 'chora',
  frammento_chora_sudoku: 'chora',
  frammento_chora_pixelarium: 'chora',
  frammento_chora_tangram: 'chora',
  frammento_chora_cinque_case: 'chora',
  frammento_chora_labirinto: 'chora',
};

export function getItemAdventureId(itemId: string): AdventureId {
  return ITEM_TO_ADVENTURE[itemId] ?? 'numeralia';
}

function normalizeInventoryItemsByAdventure(
  raw: unknown,
  legacyItems: string[] = []
): Partial<Record<AdventureId, string[]>> {
  const result: Partial<Record<AdventureId, string[]>> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
      if (!VALID_ADVENTURE_IDS.has(key as AdventureId) || !Array.isArray(list)) continue;
      const cleaned = Array.from(
        new Set(list.filter((item): item is string => typeof item === 'string' && item.length > 0))
      );
      if (cleaned.length > 0) {
        result[key as AdventureId] = cleaned;
      }
    }
    return result;
  }
  for (const itemId of legacyItems) {
    if (typeof itemId !== 'string' || !itemId) continue;
    const advId = getItemAdventureId(itemId);
    const list = result[advId] ?? [];
    if (!list.includes(itemId)) {
      list.push(itemId);
      result[advId] = list;
    }
  }
  return result;
}

function normalizeCoinsByAdventure(
  raw: unknown,
  legacyCoins = 0,
  legacyAdventureId: AdventureId | null = null
): Partial<Record<AdventureId, number>> {
  const result: Partial<Record<AdventureId, number>> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      if (!VALID_ADVENTURE_IDS.has(key as AdventureId)) continue;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        result[key as AdventureId] = Math.floor(val);
      }
    }
    return result;
  }
  if (legacyCoins > 0) {
    const targetAdv: AdventureId =
      legacyAdventureId && VALID_ADVENTURE_IDS.has(legacyAdventureId)
        ? legacyAdventureId
        : 'numeralia';
    result[targetAdv] = Math.floor(legacyCoins);
  }
  return result;
}

function normalizeExerciseProgressByPlace(raw: unknown): Record<string, number[]> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number[]> = {};
  for (const [placeId, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const cleaned = Array.from(
      new Set(
        list.filter(
          (item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < 8
        )
      )
    ).sort((a, b) => a - b);
    if (cleaned.length > 0) {
      result[placeId] = cleaned;
    }
  }
  return result;
}

function normalizeCompletedDialogueIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0))
  );
}

function normalizeExerciseDrafts(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'string' && val.length > 0) {
      result[key] = val;
    }
  }
  return result;
}

function normalizePuzzleProgress(
  raw: unknown
): Record<string, PuzzleProgressEntry> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, PuzzleProgressEntry> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const entry = val as Partial<PuzzleProgressEntry>;
    result[key] = {
      input: typeof entry.input === 'string' ? entry.input : '',
      hintOpened: typeof entry.hintOpened === 'boolean' ? entry.hintOpened : undefined,
      ...(entry.selectedHintLevel === 1 || entry.selectedHintLevel === 2 || entry.selectedHintLevel === 3
        ? { selectedHintLevel: entry.selectedHintLevel }
        : {}),
      customState: entry.customState,
    };
  }
  return result;
}

const VALID_CHORA_GAME_IDS = new Set<ChoraGameId>([
  'sequenze',
  'matrici',
  'equazioni',
  'bilancia',
  'quadrati',
  'fiammiferi',
  'codice',
  'sudoku',
  'pixelarium',
  'tangram',
  'cinque_case',
  'labirinto',
]);

function normalizeChoraProgress(
  raw: unknown
): Partial<Record<ChoraGameId, ChoraGameProgressEntry>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Partial<Record<ChoraGameId, ChoraGameProgressEntry>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_CHORA_GAME_IDS.has(key as ChoraGameId)) continue;
    if (!val || typeof val !== 'object') continue;
    const rawEntry = val as Partial<ChoraGameProgressEntry>;
    const activeLevelIndex =
      typeof rawEntry.activeLevelIndex === 'number' && Number.isInteger(rawEntry.activeLevelIndex)
        ? Math.max(0, Math.min(9, rawEntry.activeLevelIndex))
        : 0;
    const activeStageIndex =
      typeof rawEntry.activeStageIndex === 'number' && Number.isInteger(rawEntry.activeStageIndex)
        ? Math.max(0, Math.min(7, rawEntry.activeStageIndex))
        : 0;
    const clearedByLevel: Record<number, number[]> = {};
    if (rawEntry.clearedByLevel && typeof rawEntry.clearedByLevel === 'object') {
      for (const [lvlKey, list] of Object.entries(
        rawEntry.clearedByLevel as Record<string, unknown>
      )) {
        const lvlNum = Number(lvlKey);
        if (!Number.isInteger(lvlNum) || lvlNum < 1 || lvlNum > 10 || !Array.isArray(list)) {
          continue;
        }
        const cleaned = Array.from(
          new Set(
            list.filter(
              (s): s is number =>
                typeof s === 'number' && Number.isInteger(s) && s >= 0 && s < 8
            )
          )
        ).sort((a, b) => a - b);
        if (cleaned.length > 0) {
          clearedByLevel[lvlNum] = cleaned;
        }
      }
    }
    const stageDrafts: Record<string, unknown> = {};
    if (rawEntry.stageDrafts && typeof rawEntry.stageDrafts === 'object') {
      for (const [draftKey, draftVal] of Object.entries(
        rawEntry.stageDrafts as Record<string, unknown>
      )) {
        if (/^(?:[1-9]|10):[0-7]$/.test(draftKey) && draftVal !== undefined && draftVal !== null) {
          stageDrafts[draftKey] = draftVal;
        }
      }
    }
    result[key as ChoraGameId] = {
      activeLevelIndex,
      activeStageIndex,
      clearedByLevel,
      ...(Object.keys(stageDrafts).length > 0 ? { stageDrafts } : {}),
      ...(typeof rawEntry.hintOpened === 'boolean' ? { hintOpened: rawEntry.hintOpened } : {}),
      ...(rawEntry.selectedHintLevel === 1 ||
      rawEntry.selectedHintLevel === 2 ||
      rawEntry.selectedHintLevel === 3
        ? { selectedHintLevel: rawEntry.selectedHintLevel }
        : {}),
    };
  }
  return result;
}

function normalizeExerciseMetaByPlace(
  raw: unknown
): Record<string, ExercisePlaceMeta> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, ExercisePlaceMeta> = {};
  for (const [placeId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const entry = val as Partial<ExercisePlaceMeta>;
    const activeSlotIndex =
      typeof entry.activeSlotIndex === 'number' && Number.isInteger(entry.activeSlotIndex)
        ? Math.max(0, Math.min(7, entry.activeSlotIndex))
        : 0;
    result[placeId] = {
      activeSlotIndex,
      ...(typeof entry.hintOpened === 'boolean' ? { hintOpened: entry.hintOpened } : {}),
      ...(entry.selectedHintLevel === 1 ||
      entry.selectedHintLevel === 2 ||
      entry.selectedHintLevel === 3
        ? { selectedHintLevel: entry.selectedHintLevel }
        : {}),
    };
  }
  return result;
}

function normalizeSettings(raw: unknown): TerrarkanaSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const r = raw as Partial<TerrarkanaSettings>;
  return {
    textSpeed:
      r.textSpeed === 'slow' || r.textSpeed === 'normal' || r.textSpeed === 'fast'
        ? r.textSpeed
        : defaults.textSpeed,
    portraitStyle:
      r.portraitStyle === 'auto' ||
      r.portraitStyle === 'fantasy_2d' ||
      r.portraitStyle === 'model_3d'
        ? r.portraitStyle
        : defaults.portraitStyle,
    showControlHints:
      typeof r.showControlHints === 'boolean' ? r.showControlHints : defaults.showControlHints,
    autoFullscreenOnEnter:
      typeof r.autoFullscreenOnEnter === 'boolean'
        ? r.autoFullscreenOnEnter
        : defaults.autoFullscreenOnEnter,
    voiceEnabled:
      typeof r.voiceEnabled === 'boolean' ? r.voiceEnabled : defaults.voiceEnabled,
    animationsEnabled:
      typeof r.animationsEnabled === 'boolean'
        ? r.animationsEnabled
        : defaults.animationsEnabled,
    characterVoiceAssignments: normalizeVoiceAssignments(r.characterVoiceAssignments),
    characterVoiceTuning: normalizeVoiceTuning(r.characterVoiceTuning),
  };
}

function normalizeVoiceAssignments(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (cleanKey && typeof val === 'string' && val.trim().length > 0) {
      out[cleanKey] = val.trim();
    }
  }
  return out;
}

export function normalizeVoiceTuning(raw: unknown): Record<string, CharacterVoiceOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, CharacterVoiceOverride> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const entry = val as Partial<CharacterVoiceOverride>;
    if (typeof entry.pitch !== 'number' && typeof entry.rate !== 'number') continue;
    out[cleanKey] = {
      pitch: clampVoicePitch(entry.pitch ?? 1.0, 1.0),
      rate: clampVoiceRate(entry.rate ?? 1.0, 1.0),
    };
  }
  return out;
}

function normalizeSlots(raw: unknown): Record<SaveSlotId, SaveSlotRecord | null> {
  const empty = createEmptySlots();
  if (!raw || typeof raw !== 'object') return empty;
  const r = raw as Partial<Record<SaveSlotId, SaveSlotRecord | null>>;
  return {
    slot1: r.slot1 && r.slot1.snapshot ? r.slot1 : null,
    slot2: r.slot2 && r.slot2.snapshot ? r.slot2 : null,
    slot3: r.slot3 && r.slot3.snapshot ? r.slot3 : null,
  };
}

export function loadTerrarkanaSave(): TerrarkanaSaveData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialSaveData();
  }
  try {
    const raw = window.localStorage.getItem(TERRARKANA_STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<TerrarkanaSaveData>;
    if (parsed.version !== 1) return createInitialSaveData();
    const legacyInventory = Array.isArray(parsed.inventoryItems) ? parsed.inventoryItems : [];
    const legacyCoins =
      typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0;
    const lastAdvId = parsed.lastAdventureId ?? null;
    return {
      version: 1,
      activeProtagonist: normalizeProtagonistId(parsed.activeProtagonist),
      lastAdventureId: lastAdvId,
      lastPlaceId: typeof parsed.lastPlaceId === 'string' ? parsed.lastPlaceId : null,
      lastViewpointId: typeof parsed.lastViewpointId === 'string' ? parsed.lastViewpointId : null,
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
      visitedPlaces: Array.isArray(parsed.visitedPlaces) ? parsed.visitedPlaces : [],
      lastVisitedAt:
        parsed.lastVisitedAt && typeof parsed.lastVisitedAt === 'object'
          ? parsed.lastVisitedAt
          : {},
      inventoryItems: legacyInventory,
      inventoryItemsByAdventure: normalizeInventoryItemsByAdventure(
        parsed.inventoryItemsByAdventure,
        legacyInventory
      ),
      collectedObjectIds: Array.isArray(parsed.collectedObjectIds)
        ? parsed.collectedObjectIds
        : [],
      objectStates:
        parsed.objectStates && typeof parsed.objectStates === 'object'
          ? parsed.objectStates
          : {},
      storyFlags:
        parsed.storyFlags && typeof parsed.storyFlags === 'object' ? parsed.storyFlags : {},
      unlockedClues: Array.isArray(parsed.unlockedClues) ? parsed.unlockedClues : [],
      completedDialogueIds: normalizeCompletedDialogueIds(parsed.completedDialogueIds),
      storyFragments: Array.isArray(parsed.storyFragments) ? parsed.storyFragments : [],
      solvedPuzzleIds: Array.isArray(parsed.solvedPuzzleIds) ? parsed.solvedPuzzleIds : [],
      puzzleProgress: normalizePuzzleProgress(parsed.puzzleProgress),
      choraProgress: normalizeChoraProgress(parsed.choraProgress),
      exerciseProgressByPlace: normalizeExerciseProgressByPlace(parsed.exerciseProgressByPlace),
      exerciseDrafts: normalizeExerciseDrafts(parsed.exerciseDrafts),
      exerciseMetaByPlace: normalizeExerciseMetaByPlace(parsed.exerciseMetaByPlace),
      coins: legacyCoins,
      coinsByAdventure: normalizeCoinsByAdventure(parsed.coinsByAdventure, legacyCoins, lastAdvId),
      choraFreeTripUsed: Boolean(parsed.choraFreeTripUsed),
      settings: normalizeSettings(parsed.settings),
      slots: normalizeSlots(parsed.slots),
    };
  } catch {
    return createInitialSaveData();
  }
}

export function saveTerrarkanaSave(data: TerrarkanaSaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(TERRARKANA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignora errori di quota storage senza interrompere il gioco
  }
}

export function resetTerrarkanaSave(preserveSettingsAndSlots = false, current?: TerrarkanaSaveData): TerrarkanaSaveData {
  const fresh = createInitialSaveData();
  const next: TerrarkanaSaveData =
    preserveSettingsAndSlots && current
      ? {
          ...fresh,
          settings: current.settings,
          slots: current.slots,
        }
      : fresh;
  saveTerrarkanaSave(next);
  return next;
}

export function updateTerrarkanaSettings(
  save: TerrarkanaSaveData,
  patch: Partial<TerrarkanaSettings>
): TerrarkanaSaveData {
  return {
    ...save,
    settings: {
      ...save.settings,
      ...patch,
      ...(patch.characterVoiceAssignments !== undefined
        ? { characterVoiceAssignments: normalizeVoiceAssignments(patch.characterVoiceAssignments) }
        : {}),
      ...(patch.characterVoiceTuning !== undefined
        ? { characterVoiceTuning: normalizeVoiceTuning(patch.characterVoiceTuning) }
        : {}),
    },
  };
}

export function setActiveProtagonist(
  save: TerrarkanaSaveData,
  protagonistId: ProtagonistId
): TerrarkanaSaveData {
  return {
    ...save,
    activeProtagonist: normalizeProtagonistId(protagonistId),
  };
}

export function extractSaveSnapshot(save: TerrarkanaSaveData): SaveSlotSnapshot {
  return {
    activeProtagonist: normalizeProtagonistId(save.activeProtagonist),
    lastAdventureId: save.lastAdventureId,
    lastPlaceId: save.lastPlaceId ?? null,
    lastViewpointId: save.lastViewpointId ?? null,
    visitedPlaces: [...save.visitedPlaces],
    lastVisitedAt: { ...save.lastVisitedAt },
    inventoryItems: [...save.inventoryItems],
    inventoryItemsByAdventure: normalizeInventoryItemsByAdventure(
      save.inventoryItemsByAdventure,
      save.inventoryItems
    ),
    collectedObjectIds: [...save.collectedObjectIds],
    objectStates: { ...save.objectStates },
    storyFlags: { ...save.storyFlags },
    unlockedClues: [...save.unlockedClues],
    completedDialogueIds: [...save.completedDialogueIds],
    storyFragments: [...save.storyFragments],
    solvedPuzzleIds: [...save.solvedPuzzleIds],
    puzzleProgress: normalizePuzzleProgress(save.puzzleProgress),
    choraProgress: normalizeChoraProgress(save.choraProgress),
    exerciseProgressByPlace: normalizeExerciseProgressByPlace(save.exerciseProgressByPlace),
    exerciseDrafts: normalizeExerciseDrafts(save.exerciseDrafts),
    exerciseMetaByPlace: normalizeExerciseMetaByPlace(save.exerciseMetaByPlace),
    coins: save.coins,
    coinsByAdventure: normalizeCoinsByAdventure(
      save.coinsByAdventure,
      save.coins,
      save.lastAdventureId
    ),
    choraFreeTripUsed: save.choraFreeTripUsed,
  };
}

export function saveToSlot(save: TerrarkanaSaveData, slotId: SaveSlotId): TerrarkanaSaveData {
  const nowIso = new Date().toISOString();
  const stamped: TerrarkanaSaveData = {
    ...save,
    lastSavedAt: nowIso,
  };
  const record: SaveSlotRecord = {
    slotId,
    savedAt: nowIso,
    snapshot: extractSaveSnapshot(stamped),
  };
  return {
    ...stamped,
    slots: {
      ...save.slots,
      [slotId]: record,
    },
  };
}

export function loadFromSlot(save: TerrarkanaSaveData, slotId: SaveSlotId): TerrarkanaSaveData {
  const record = save.slots[slotId];
  if (!record) return save;
  const legacyCoins =
    typeof record.snapshot.coins === 'number' && record.snapshot.coins >= 0
      ? Math.floor(record.snapshot.coins)
      : 0;
  return {
    ...save,
    activeProtagonist: normalizeProtagonistId(record.snapshot.activeProtagonist ?? save.activeProtagonist),
    lastAdventureId: record.snapshot.lastAdventureId,
    lastPlaceId: record.snapshot.lastPlaceId ?? null,
    lastViewpointId: record.snapshot.lastViewpointId ?? null,
    lastSavedAt: record.savedAt,
    visitedPlaces: [...record.snapshot.visitedPlaces],
    lastVisitedAt: { ...record.snapshot.lastVisitedAt },
    inventoryItems: [...record.snapshot.inventoryItems],
    inventoryItemsByAdventure: normalizeInventoryItemsByAdventure(
      record.snapshot.inventoryItemsByAdventure,
      record.snapshot.inventoryItems
    ),
    collectedObjectIds: [...record.snapshot.collectedObjectIds],
    objectStates: { ...record.snapshot.objectStates },
    storyFlags: { ...record.snapshot.storyFlags },
    unlockedClues: [...record.snapshot.unlockedClues],
    completedDialogueIds: normalizeCompletedDialogueIds(record.snapshot.completedDialogueIds),
    storyFragments: Array.isArray(record.snapshot.storyFragments)
      ? [...record.snapshot.storyFragments]
      : [],
    solvedPuzzleIds: [...record.snapshot.solvedPuzzleIds],
    puzzleProgress: normalizePuzzleProgress(record.snapshot.puzzleProgress),
    choraProgress: normalizeChoraProgress(record.snapshot.choraProgress),
    exerciseProgressByPlace: normalizeExerciseProgressByPlace(
      record.snapshot.exerciseProgressByPlace
    ),
    exerciseDrafts: normalizeExerciseDrafts(record.snapshot.exerciseDrafts),
    exerciseMetaByPlace: normalizeExerciseMetaByPlace(record.snapshot.exerciseMetaByPlace),
    coins: legacyCoins,
    coinsByAdventure: normalizeCoinsByAdventure(
      record.snapshot.coinsByAdventure,
      legacyCoins,
      record.snapshot.lastAdventureId
    ),
    choraFreeTripUsed: Boolean(record.snapshot.choraFreeTripUsed),
  };
}

export function deleteSlot(save: TerrarkanaSaveData, slotId: SaveSlotId): TerrarkanaSaveData {
  return {
    ...save,
    slots: {
      ...save.slots,
      [slotId]: null,
    },
  };
}

export function recordPlaceVisit(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  placeId: string,
  viewpointId?: string
): TerrarkanaSaveData {
  const nowIso = new Date().toISOString();
  const visitedPlaces = save.visitedPlaces.includes(placeId)
    ? save.visitedPlaces
    : [...save.visitedPlaces, placeId];

  return {
    ...save,
    lastAdventureId: adventureId,
    lastPlaceId: placeId,
    ...(viewpointId ? { lastViewpointId: viewpointId } : {}),
    lastSavedAt: nowIso,
    visitedPlaces,
    lastVisitedAt: {
      ...save.lastVisitedAt,
      [placeId]: nowIso,
    },
  };
}

export function recordViewpointVisit(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  placeId: string,
  viewpointId: string
): TerrarkanaSaveData {
  return {
    ...save,
    lastAdventureId: adventureId,
    lastPlaceId: placeId,
    lastViewpointId: viewpointId,
    lastSavedAt: new Date().toISOString(),
  };
}

export function saveCompleteState(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  placeId: string,
  viewpointId: string
): TerrarkanaSaveData {
  const nowIso = new Date().toISOString();
  const visitedPlaces = save.visitedPlaces.includes(placeId)
    ? save.visitedPlaces
    : [...save.visitedPlaces, placeId];
  return {
    ...save,
    lastAdventureId: adventureId,
    lastPlaceId: placeId,
    lastViewpointId: viewpointId,
    lastSavedAt: nowIso,
    visitedPlaces,
    lastVisitedAt: {
      ...save.lastVisitedAt,
      [placeId]: nowIso,
    },
    inventoryItemsByAdventure: normalizeInventoryItemsByAdventure(
      save.inventoryItemsByAdventure,
      save.inventoryItems
    ),
    coinsByAdventure: normalizeCoinsByAdventure(
      save.coinsByAdventure,
      save.coins,
      adventureId
    ),
  };
}

export function getInventoryItemsForAdventure(
  save: Pick<TerrarkanaSaveData, 'inventoryItems' | 'inventoryItemsByAdventure'>,
  adventureId: AdventureId
): string[] {
  if (save.inventoryItemsByAdventure) {
    return save.inventoryItemsByAdventure[adventureId] ?? [];
  }
  return save.inventoryItems.filter((itemId) => getItemAdventureId(itemId) === adventureId);
}

export function getCoinsForAdventure(
  save: Pick<TerrarkanaSaveData, 'coins' | 'coinsByAdventure' | 'lastAdventureId'>,
  adventureId: AdventureId
): number {
  if (save.coinsByAdventure) {
    return save.coinsByAdventure[adventureId] ?? 0;
  }
  if (save.lastAdventureId === adventureId) {
    return save.coins;
  }
  return 0;
}

export function addInventoryItemForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  itemId: string
): TerrarkanaSaveData {
  const currentByAdv = save.inventoryItemsByAdventure ?? {};
  const advItems = currentByAdv[adventureId] ?? [];
  const nextAdvItems = advItems.includes(itemId) ? advItems : [...advItems, itemId];
  const nextAggregate = save.inventoryItems.includes(itemId)
    ? save.inventoryItems
    : [...save.inventoryItems, itemId];
  return {
    ...save,
    inventoryItems: nextAggregate,
    inventoryItemsByAdventure: {
      ...currentByAdv,
      [adventureId]: nextAdvItems,
    },
  };
}

export function consumeInventoryItemForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  itemId: string
): TerrarkanaSaveData {
  const currentByAdv = save.inventoryItemsByAdventure ?? {};
  const advItems = currentByAdv[adventureId] ?? [];
  const nextAdvItems = advItems.filter((id) => id !== itemId);
  const nextByAdv: Partial<Record<AdventureId, string[]>> = {
    ...currentByAdv,
    [adventureId]: nextAdvItems,
  };
  const stillOwnedElsewhere = Object.values(nextByAdv).some(
    (list) => Array.isArray(list) && list.includes(itemId)
  );
  const nextAggregate = stillOwnedElsewhere
    ? save.inventoryItems
    : save.inventoryItems.filter((id) => id !== itemId);
  return {
    ...save,
    inventoryItems: nextAggregate,
    inventoryItemsByAdventure: nextByAdv,
  };
}

export function collectSceneObjectForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  objectId: string,
  itemId: string
): TerrarkanaSaveData {
  const collectedObjectIds = save.collectedObjectIds.includes(objectId)
    ? save.collectedObjectIds
    : [...save.collectedObjectIds, objectId];
  return addInventoryItemForAdventure(
    {
      ...save,
      collectedObjectIds,
    },
    adventureId,
    itemId
  );
}

export function setObjectStateForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  objectId: string,
  nextState: ObjectStateId,
  rewardItemId?: string
): TerrarkanaSaveData {
  let next: TerrarkanaSaveData = {
    ...save,
    objectStates: {
      ...save.objectStates,
      [objectId]: nextState,
    },
  };
  if (rewardItemId) {
    next = addInventoryItemForAdventure(next, adventureId, rewardItemId);
  }
  return next;
}

export function completePuzzleForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  puzzleId: string,
  rewardItemId?: string
): TerrarkanaSaveData {
  const solvedPuzzleIds = save.solvedPuzzleIds.includes(puzzleId)
    ? save.solvedPuzzleIds
    : [...save.solvedPuzzleIds, puzzleId];
  const nextProgress = { ...save.puzzleProgress };
  delete nextProgress[puzzleId];
  let next: TerrarkanaSaveData = {
    ...save,
    solvedPuzzleIds,
    puzzleProgress: nextProgress,
  };
  if (rewardItemId) {
    next = addInventoryItemForAdventure(next, adventureId, rewardItemId);
  }
  return next;
}

export function addCoinsForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  amount: number
): TerrarkanaSaveData {
  if (amount <= 0) return save;
  const delta = Math.floor(amount);
  const currentByAdv = save.coinsByAdventure ?? {};
  const prevAdvCoins = currentByAdv[adventureId] ?? 0;
  return {
    ...save,
    coins: save.coins + delta,
    coinsByAdventure: {
      ...currentByAdv,
      [adventureId]: prevAdvCoins + delta,
    },
  };
}

export function spendCoinsForAdventure(
  save: TerrarkanaSaveData,
  adventureId: AdventureId,
  amount: number
): TerrarkanaSaveData {
  if (amount <= 0) return save;
  const delta = Math.floor(amount);
  const currentByAdv = save.coinsByAdventure ?? {};
  const prevAdvCoins = currentByAdv[adventureId] ?? 0;
  const spent = Math.min(prevAdvCoins, delta);
  return {
    ...save,
    coins: Math.max(0, save.coins - spent),
    coinsByAdventure: {
      ...currentByAdv,
      [adventureId]: Math.max(0, prevAdvCoins - delta),
    },
  };
}

export function collectSceneObject(
  save: TerrarkanaSaveData,
  objectId: string,
  itemId: string
): TerrarkanaSaveData {
  const collectedObjectIds = save.collectedObjectIds.includes(objectId)
    ? save.collectedObjectIds
    : [...save.collectedObjectIds, objectId];

  const inventoryItems = save.inventoryItems.includes(itemId)
    ? save.inventoryItems
    : [...save.inventoryItems, itemId];

  return {
    ...save,
    collectedObjectIds,
    inventoryItems,
  };
}

export function grantInventoryItem(
  save: TerrarkanaSaveData,
  itemId: string
): TerrarkanaSaveData {
  if (save.inventoryItems.includes(itemId)) return save;
  return {
    ...save,
    inventoryItems: [...save.inventoryItems, itemId],
  };
}

export function consumeInventoryItem(
  save: TerrarkanaSaveData,
  itemId: string
): TerrarkanaSaveData {
  if (!save.inventoryItems.includes(itemId)) return save;
  return {
    ...save,
    inventoryItems: save.inventoryItems.filter((id) => id !== itemId),
  };
}

export function addCoins(save: TerrarkanaSaveData, amount: number): TerrarkanaSaveData {
  if (amount <= 0) return save;
  return {
    ...save,
    coins: save.coins + Math.floor(amount),
  };
}

export function spendCoins(save: TerrarkanaSaveData, amount: number): TerrarkanaSaveData {
  if (amount <= 0) return save;
  return {
    ...save,
    coins: Math.max(0, save.coins - Math.floor(amount)),
  };
}

export function markChoraFreeTripUsed(save: TerrarkanaSaveData): TerrarkanaSaveData {
  if (save.choraFreeTripUsed) return save;
  return {
    ...save,
    choraFreeTripUsed: true,
  };
}

export function setObjectState(
  save: TerrarkanaSaveData,
  objectId: string,
  nextState: ObjectStateId,
  rewardItemId?: string
): TerrarkanaSaveData {
  const inventoryItems =
    rewardItemId && !save.inventoryItems.includes(rewardItemId)
      ? [...save.inventoryItems, rewardItemId]
      : save.inventoryItems;

  return {
    ...save,
    inventoryItems,
    objectStates: {
      ...save.objectStates,
      [objectId]: nextState,
    },
  };
}

export function unlockStoryFlag(
  save: TerrarkanaSaveData,
  flagId: string,
  clueSummary?: string
): TerrarkanaSaveData {
  const unlockedClues =
    clueSummary && !save.unlockedClues.includes(clueSummary)
      ? [...save.unlockedClues, clueSummary]
      : save.unlockedClues;

  return {
    ...save,
    storyFlags: {
      ...save.storyFlags,
      [flagId]: true,
    },
    unlockedClues,
  };
}

export function markDialogueCompleted(
  save: TerrarkanaSaveData,
  characterId: string
): TerrarkanaSaveData {
  const cleanId = characterId.trim();
  if (!cleanId || save.completedDialogueIds.includes(cleanId)) {
    return save;
  }
  return {
    ...save,
    completedDialogueIds: [...save.completedDialogueIds, cleanId],
  };
}

export function savePuzzleProgress(
  save: TerrarkanaSaveData,
  puzzleId: string,
  progress: PuzzleProgressEntry
): TerrarkanaSaveData {
  const cleanInput = progress.input;
  const hasState =
    cleanInput.length > 0 ||
    Boolean(progress.hintOpened) ||
    (progress.selectedHintLevel !== undefined && progress.selectedHintLevel !== 1) ||
    progress.customState !== undefined;
  const nextProgress = { ...save.puzzleProgress };
  if (hasState) {
    nextProgress[puzzleId] = {
      input: cleanInput,
      hintOpened: progress.hintOpened,
      ...(progress.selectedHintLevel !== undefined
        ? { selectedHintLevel: progress.selectedHintLevel }
        : {}),
      customState: progress.customState,
    };
  } else {
    delete nextProgress[puzzleId];
  }
  return {
    ...save,
    puzzleProgress: nextProgress,
  };
}

export function completePuzzle(
  save: TerrarkanaSaveData,
  puzzleId: string,
  rewardItemId?: string
): TerrarkanaSaveData {
  const solvedPuzzleIds = save.solvedPuzzleIds.includes(puzzleId)
    ? save.solvedPuzzleIds
    : [...save.solvedPuzzleIds, puzzleId];

  const inventoryItems =
    rewardItemId && !save.inventoryItems.includes(rewardItemId)
      ? [...save.inventoryItems, rewardItemId]
      : save.inventoryItems;

  const nextProgress = { ...save.puzzleProgress };
  delete nextProgress[puzzleId];

  return {
    ...save,
    solvedPuzzleIds,
    inventoryItems,
    puzzleProgress: nextProgress,
  };
}

export function makeExerciseDraftKey(placeId: string, slotIndex: number): string {
  return `${placeId}::${slotIndex}`;
}

export function saveExerciseDraft(
  save: TerrarkanaSaveData,
  placeId: string,
  slotIndex: number,
  draftInput: string
): TerrarkanaSaveData {
  const key = makeExerciseDraftKey(placeId, slotIndex);
  const nextDrafts = { ...save.exerciseDrafts };
  if (draftInput.length > 0) {
    nextDrafts[key] = draftInput;
  } else {
    delete nextDrafts[key];
  }
  return {
    ...save,
    exerciseDrafts: nextDrafts,
  };
}

export function addStoryFragment(
  save: TerrarkanaSaveData,
  fragmentText: string
): { nextSave: TerrarkanaSaveData; added: boolean } {
  if (!fragmentText || save.storyFragments.includes(fragmentText)) {
    return { nextSave: save, added: false };
  }
  return {
    nextSave: {
      ...save,
      storyFragments: [...save.storyFragments, fragmentText],
    },
    added: true,
  };
}

export function completePlaceExerciseSlot(
  save: TerrarkanaSaveData,
  placeId: string,
  slotIndex: number,
  adventureId: AdventureId,
  placeName?: string
): {
  nextSave: TerrarkanaSaveData;
  newlyCompleted70: boolean;
  newlyCompletedNucleo: boolean;
  newlyGrantedApprofondimentoItemId: string | null;
  newlyAddedStoryFragment: string | null;
  newlyCompletedAdventureId: AdventureId | null;
} {
  const prevSlots = save.exerciseProgressByPlace[placeId] ?? [];
  const nextSlots = prevSlots.includes(slotIndex)
    ? prevSlots
    : [...prevSlots, slotIndex].sort((a, b) => a - b);

  const nextDrafts = { ...save.exerciseDrafts };
  delete nextDrafts[makeExerciseDraftKey(placeId, slotIndex)];

  let nextSave: TerrarkanaSaveData = {
    ...save,
    exerciseProgressByPlace: {
      ...save.exerciseProgressByPlace,
      [placeId]: nextSlots,
    },
    exerciseDrafts: nextDrafts,
  };

  const progress = getPlaceExerciseProgress(placeId, adventureId, nextSlots);
  const masteryFlag = `exercise_mastery_${placeId}`;
  const newlyCompleted70 = progress.completed70 && !nextSave.storyFlags[masteryFlag];

  if (newlyCompleted70) {
    nextSave = unlockStoryFlag(
      nextSave,
      masteryFlag,
      `${placeName ?? placeId}: raggiunta la soglia del 70% nelle prove del luogo (${progress.solvedCount}/${progress.totalCount}).`
    );
    nextSave = addCoinsForAdventure(nextSave, adventureId, EXERCISE_MASTERY_REWARD_COINS);
  }

  const effect = getPlaceCompletionEffect(placeId);
  const nucleoFlag = `nucleo_completato_${placeId}`;
  const newlyCompletedNucleo =
    progress.nucleoTotal > 0 &&
    progress.nucleoSolved >= progress.nucleoTotal &&
    !nextSave.storyFlags[nucleoFlag];

  if (newlyCompletedNucleo) {
    nextSave = unlockStoryFlag(
      nextSave,
      nucleoFlag,
      effect
        ? `${placeName ?? placeId}: ${effect.worldChangeSummary}`
        : `${placeName ?? placeId}: nucleo completato!`
    );
  }

  let newlyGrantedApprofondimentoItemId: string | null = null;
  let newlyAddedStoryFragment: string | null = null;
  let newlyCompletedAdventureId: AdventureId | null = null;

  if (adventureId === 'preludio') {
    const spec = PRELUDIO_PLACE_SPECS[placeId];
    if (newlyCompleted70 && effect) {
      const advItems = getInventoryItemsForAdventure(nextSave, 'preludio');
      if (!advItems.includes(effect.approfondimentoItemId)) {
        nextSave = addInventoryItemForAdventure(
          nextSave,
          'preludio',
          effect.approfondimentoItemId
        );
        newlyGrantedApprofondimentoItemId = effect.approfondimentoItemId;
      }
      if (spec?.role === 'optional' && spec.diaryFragment) {
        const fragResult = addStoryFragment(nextSave, spec.diaryFragment);
        nextSave = fragResult.nextSave;
        if (fragResult.added) {
          newlyAddedStoryFragment = spec.diaryFragment;
        }
      }
    }
    if (
      isPreludioFinaleUnlocked(nextSave.exerciseProgressByPlace) &&
      !nextSave.storyFlags[LUMENIA_FINALE_UNLOCKED_FLAG]
    ) {
      nextSave = unlockStoryFlag(
        nextSave,
        LUMENIA_FINALE_UNLOCKED_FLAG,
        'Lumenia: i quattro luoghi del nucleo sono completati! Raggiungi la Lanterna del faro per il finale.'
      );
      newlyCompletedAdventureId = 'preludio';
    }
  } else if (effect && (slotIndex === 6 || slotIndex === 7)) {
    const advItems = getInventoryItemsForAdventure(nextSave, adventureId);
    if (!advItems.includes(effect.approfondimentoItemId)) {
      nextSave = addInventoryItemForAdventure(nextSave, adventureId, effect.approfondimentoItemId);
      newlyGrantedApprofondimentoItemId = effect.approfondimentoItemId;
    }
    const fragmentText = effect.approfondimentoFragments[slotIndex === 6 ? 0 : 1];
    const fragResult = addStoryFragment(nextSave, fragmentText);
    nextSave = fragResult.nextSave;
    if (fragResult.added) {
      newlyAddedStoryFragment = fragmentText;
    }
  }

  if (adventureId !== 'chora' && adventureId !== 'preludio') {
    const advFlag = `adventure_nucleo_completed_${adventureId}`;
    if (
      !nextSave.storyFlags[advFlag] &&
      isAdventureNucleoCompleted(adventureId, nextSave.exerciseProgressByPlace, nextSave.storyFlags)
    ) {
      const nodeDef = TRAMA_NODES.find((n) => n.adventureId === adventureId);
      nextSave = unlockStoryFlag(
        nextSave,
        advFlag,
        nodeDef ? `${nodeDef.keeperName}: ${nodeDef.adventureCompletedTitle}` : undefined
      );
      if (nodeDef) {
        nextSave = unlockStoryFlag(nextSave, nodeDef.fragmentFlag);
      }
      newlyCompletedAdventureId = adventureId;
    }
  }

  return {
    nextSave,
    newlyCompleted70,
    newlyCompletedNucleo,
    newlyGrantedApprofondimentoItemId,
    newlyAddedStoryFragment,
    newlyCompletedAdventureId,
  };
}

export function makeChoraStageDraftKey(levelNumber: number, stageIndex: number): string {
  return `${levelNumber}:${stageIndex}`;
}

function getOrCreateChoraEntry(
  save: TerrarkanaSaveData,
  gameId: ChoraGameId
): ChoraGameProgressEntry {
  const existing = save.choraProgress[gameId];
  if (existing) return existing;
  return {
    activeLevelIndex: 0,
    activeStageIndex: 0,
    clearedByLevel: {},
  };
}

export function updateChoraGameLocation(
  save: TerrarkanaSaveData,
  gameId: ChoraGameId,
  levelNumber: number,
  stageIndex: number
): TerrarkanaSaveData {
  const current = getOrCreateChoraEntry(save, gameId);
  const clampedLevelIdx = Math.max(0, Math.min(9, levelNumber - 1));
  const clampedStageIdx = Math.max(0, Math.min(7, stageIndex));
  if (
    current.activeLevelIndex === clampedLevelIdx &&
    current.activeStageIndex === clampedStageIdx &&
    save.choraProgress[gameId]
  ) {
    return save;
  }
  return {
    ...save,
    choraProgress: {
      ...save.choraProgress,
      [gameId]: {
        ...current,
        activeLevelIndex: clampedLevelIdx,
        activeStageIndex: clampedStageIdx,
      },
    },
  };
}

export function recordChoraStageSolved(
  save: TerrarkanaSaveData,
  gameId: ChoraGameId,
  levelNumber: number,
  stageIndex: number
): TerrarkanaSaveData {
  const current = getOrCreateChoraEntry(save, gameId);
  const safeLevel = Math.max(1, Math.min(10, levelNumber));
  const safeStage = Math.max(0, Math.min(7, stageIndex));
  const prevLevelCleared = current.clearedByLevel[safeLevel] ?? [];
  const nextLevelCleared = prevLevelCleared.includes(safeStage)
    ? prevLevelCleared
    : [...prevLevelCleared, safeStage].sort((a, b) => a - b);

  const nextDrafts = { ...(current.stageDrafts ?? {}) };
  delete nextDrafts[makeChoraStageDraftKey(safeLevel, safeStage)];

  let nextSave: TerrarkanaSaveData = {
    ...save,
    choraProgress: {
      ...save.choraProgress,
      [gameId]: {
        ...current,
        activeLevelIndex: safeLevel - 1,
        activeStageIndex: safeStage,
        clearedByLevel: {
          ...current.clearedByLevel,
          [safeLevel]: nextLevelCleared,
        },
        ...(Object.keys(nextDrafts).length > 0 ? { stageDrafts: nextDrafts } : { stageDrafts: undefined }),
      },
    },
  };

  const completedFlag = getChoraCompletedFlag(gameId);
  const meta = CHORA_GAMES[gameId];
  if (!nextSave.storyFlags[completedFlag]) {
    const nextGameId = getNextChoraGameId(gameId);
    const nextMeta = nextGameId ? CHORA_GAMES[nextGameId] : null;
    nextSave = unlockStoryFlag(
      nextSave,
      completedFlag,
      nextMeta
        ? `${meta.title}: prova superata! Il santuario si è acceso e ha aperto il sentiero verso il ${nextMeta.title}.`
        : `${meta.title}: prova superata! Tutti i santuari della Chora risplendono.`
    );
    if (nextGameId) {
      nextSave = unlockStoryFlag(nextSave, getChoraUnlockFlag(nextGameId));
    }
  }
  if (meta?.rewardItemId) {
    nextSave = addInventoryItemForAdventure(nextSave, 'chora', meta.rewardItemId);
  }

  return nextSave;
}

export function saveChoraStageDraft(
  save: TerrarkanaSaveData,
  gameId: ChoraGameId,
  levelNumber: number,
  stageIndex: number,
  draft: unknown
): TerrarkanaSaveData {
  const current = getOrCreateChoraEntry(save, gameId);
  const safeLevel = Math.max(1, Math.min(10, levelNumber));
  const safeStage = Math.max(0, Math.min(7, stageIndex));
  const key = makeChoraStageDraftKey(safeLevel, safeStage);
  const nextDrafts = { ...(current.stageDrafts ?? {}) };

  if (draft === undefined || draft === null) {
    if (!(key in nextDrafts)) return save;
    delete nextDrafts[key];
  } else {
    nextDrafts[key] = draft;
  }

  return {
    ...save,
    choraProgress: {
      ...save.choraProgress,
      [gameId]: {
        ...current,
        activeLevelIndex: safeLevel - 1,
        activeStageIndex: safeStage,
        ...(Object.keys(nextDrafts).length > 0 ? { stageDrafts: nextDrafts } : { stageDrafts: undefined }),
      },
    },
  };
}

export function updateChoraHintState(
  save: TerrarkanaSaveData,
  gameId: ChoraGameId,
  hintOpened: boolean,
  selectedHintLevel?: 1 | 2 | 3
): TerrarkanaSaveData {
  const current = getOrCreateChoraEntry(save, gameId);
  return {
    ...save,
    choraProgress: {
      ...save.choraProgress,
      [gameId]: {
        ...current,
        hintOpened,
        ...(selectedHintLevel ? { selectedHintLevel } : {}),
      },
    },
  };
}

export function updateExercisePlaceMeta(
  save: TerrarkanaSaveData,
  placeId: string,
  patch: Partial<ExercisePlaceMeta>
): TerrarkanaSaveData {
  const prev = save.exerciseMetaByPlace[placeId] ?? { activeSlotIndex: 0 };
  const nextSlot =
    typeof patch.activeSlotIndex === 'number'
      ? Math.max(0, Math.min(7, patch.activeSlotIndex))
      : prev.activeSlotIndex;
  return {
    ...save,
    exerciseMetaByPlace: {
      ...save.exerciseMetaByPlace,
      [placeId]: {
        ...prev,
        ...patch,
        activeSlotIndex: nextSlot,
      },
    },
  };
}

