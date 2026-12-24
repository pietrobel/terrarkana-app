import { areEquivalentFractions } from './curriculumRegistry.ts';
import {
  CharacterDifficultyHint,
  ObjectConsoleConfig,
  ObjectConsoleType,
  ProtagonistId,
  SceneObjectData,
  TerrarkanaSaveData,
  Vec3Tuple,
} from '../types.ts';

export const PRELUDIO_COMPLETED_FLAG = 'preludio_completato';
export const PRELUDIO_SKIPPED_FLAG = 'preludio_test_superato';

export const PRELUDIO_DIARY_FRAGMENT =
  'Diario di Lumenia — Porto e Scogliera: Sul pontile di partenza Nira e Timo hanno tarato la Bussola delle Maree Antiche, a bordo della barca hanno recuperato la Chiave di Ferro Antica e sulla lanterna della scogliera hanno acceso la pietra a cinque spicchi (3/5) per ottenere il Cristallo della Trama.';

export interface PreludioStageData {
  id: 'pontile' | 'barca' | 'lanterna' | 'sigillo_cristallo';
  locationLabel: string;
  title: string;
  narrativeSpeaker: string;
  narrativePortrait: string;
  narrativeText: string;
  rewardItemId: string;
  rewardItemName: string;
  rewardLine: string;
  consoleType: ObjectConsoleType;
  consoleConfig: ObjectConsoleConfig;
  exercisePrompt: string;
  hintText: string;
  hints: Record<1 | 2 | 3, CharacterDifficultyHint>;
  expectedAnswer: string;
  backdropClass: string;
}

export const PRELUDIO_STAGES: PreludioStageData[] = [
  {
    id: 'pontile',
    locationLabel: 'Pontile di Partenza',
    title: 'La Lastra delle Maree',
    narrativeSpeaker: 'Nira',
    narrativePortrait: 'assets/sprites/nira_ritratto.png',
    narrativeText:
      'All’alba Nira e Timo raggiungono il vecchio pontile di legno affacciato sul mare. Sotto una gomena arrotolata trovano la Bussola delle Maree Antiche: per sbloccarla bisogna segnare il livello più alto fra le tre maree incise sulla lastra del pontile.',
    rewardItemId: 'chiave_marea_chora',
    rewardItemName: 'Bussola delle Maree Antiche',
    rewardLine:
      'Nira: «L’ago ha tremato subito! Questa bussola ci porterà fino alla barca ormeggiata.»',
    consoleType: 'number_line',
    consoleConfig: {
      min: 1,
      max: 4,
      step: 0.1,
      unit: 'm',
    },
    exercisePrompt:
      'Sulla lastra del pontile sono segnate tre altezze di marea: 1,9 m · 2,6 m · 2,3 m. Posiziona il segnalino sulla colonna graduata in corrispondenza del valore maggiore.',
    hintText:
      'Confronta prima la parte intera prima della virgola, poi i decimi dopo la virgola per individuare il valore più alto.',
    hints: {
      1: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'spinta',
        tierLabel: 'Spinta',
        text: 'Quale numero dovremmo confrontare per primo: la parte prima della virgola oppure quella dopo?',
      },
      2: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'indizio',
        tierLabel: 'Indizio',
        text: 'Escludi subito il valore con parte intera più bassa, poi confronta i decimi dei due numeri rimasti.',
      },
      3: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'soluzione_guidata',
        tierLabel: 'Soluzione guidata',
        text: 'Passo 1: 1,9 ha parte intera 1, mentre 2,6 e 2,3 hanno parte intera 2. Passo 2: confronta i decimi 6 e 3. Segna tu sulla colonna il maggiore dei due.',
      },
    },
    expectedAnswer: '2,6',
    backdropClass: 'from-sky-950 via-cyan-950 to-slate-950',
  },
  {
    id: 'barca',
    locationLabel: 'Barca Ormeggiata',
    title: 'Il Telaio della Vela',
    narrativeSpeaker: 'Timo',
    narrativePortrait: 'assets/sprites/timo_ritratto.png',
    narrativeText:
      'Seguendo l’ago della bussola, i due amici salgono sulla barca ormeggiata accanto al pontile. Sul fondo della stiva luccica la Chiave di Ferro Antica, legata al telaio rettangolare della vela. Prima di sciogliere il nodo, occorre misurare il perimetro del telaio.',
    rewardItemId: 'chiave_ferro_bosco',
    rewardItemName: 'Chiave di Ferro Antica',
    rewardLine:
      'Timo: «Presa! È fredda e pesante, ma la porteremo dritta alla torre della lanterna.»',
    consoleType: 'measure_ruler',
    consoleConfig: {
      min: 0,
      max: 40,
      step: 1,
      unit: 'm',
      shapeLabel: 'Telaio rettangolare: base 7 m · altezza 5 m',
    },
    exercisePrompt:
      'Il telaio rettangolare della vela è lungo 7 m e alto 5 m. Scorri il righello d’ottone fino a segnare il perimetro totale del telaio in metri.',
    hintText:
      'In un rettangolo i lati opposti sono uguali: somma base e altezza e moltiplica per due.',
    hints: {
      1: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'spinta',
        tierLabel: 'Spinta',
        text: 'Ehi, un rettangolo ha solo due lati oppure quattro lati a due a due uguali?',
      },
      2: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'indizio',
        tierLabel: 'Indizio',
        text: 'Somma la base con l’altezza e poi raddoppia il risultato per fare tutto il giro del telaio.',
      },
      3: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'soluzione_guidata',
        tierLabel: 'Soluzione guidata',
        text: 'Passo 1: 7 + 5 = 12 m (metà del giro). Passo 2: moltiplica 12 per 2 e porta tu il righello sul numero giusto!',
      },
    },
    expectedAnswer: '24',
    backdropClass: 'from-teal-950 via-slate-900 to-amber-950/60',
  },
  {
    id: 'lanterna',
    locationLabel: 'Lanterna sulla Scogliera',
    title: 'Il Registro delle Lanterne',
    narrativeSpeaker: 'Nira',
    narrativePortrait: 'assets/sprites/nira_ritratto.png',
    narrativeText:
      'Risalendo il sentiero sulla scogliera, Nira e Timo raggiungono la torre della lanterna che guida le barche del porto. Per riaccendere il fuoco occorre completare il registro del custode nella tabella a colonne.',
    rewardItemId: 'sigillo_molo_numeralia',
    rewardItemName: 'Amuleto del Porto',
    rewardLine:
      'Nira: «Il registro torna alla perfezione! Ora possiamo accendere la pietra sulla cima.»',
    consoleType: 'data_table',
    consoleConfig: {
      tableMode: 'columns',
      tableHeaders: ['Centinaia', 'Decine', 'Unità'],
    },
    exercisePrompt:
      'Nel magazzino della lanterna arrivano 3 casse da 48 fiale d’olio ciascuna. Durante la tempesta ne vengono usate 18. Quante fiale restano? Compila le colonne della tabella.',
    hintText:
      'Prima trova il totale delle fiale nelle 3 casse, poi sottrai le fiale già usate durante la tempesta.',
    hints: {
      1: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'spinta',
        tierLabel: 'Spinta',
        text: 'Prima di sottrarre le fiale usate, sai già quante fiale sono arrivate in tutto nelle 3 casse?',
      },
      2: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'indizio',
        tierLabel: 'Indizio',
        text: 'Moltiplica il numero delle casse per le fiale in ogni cassa, poi togli le fiale consumate.',
      },
      3: {
        characterId: 'nira',
        characterName: 'Nira',
        tier: 'soluzione_guidata',
        tierLabel: 'Soluzione guidata',
        text: 'Passo 1: 3 × 48 = 144 fiale iniziali. Passo 2: prepara 144 − 18. Completa tu la sottrazione e scrivi le cifre in tabella.',
      },
    },
    expectedAnswer: '126',
    backdropClass: 'from-indigo-950 via-slate-900 to-amber-950/75',
  },
  {
    id: 'sigillo_cristallo',
    locationLabel: 'Cima della Scogliera',
    title: 'La Pietra dei Cinque Spicchi',
    narrativeSpeaker: 'Timo',
    narrativePortrait: 'assets/sprites/timo_ritratto.png',
    narrativeText:
      'Al centro della lanterna riposa una pietra circolare divisa in cinque parti uguali. È l’ultimo sigillo di Lumenia: solo illuminandone tre quinti il Cristallo della Trama si risveglierà nelle mani di Nira e Timo!',
    rewardItemId: 'cristallo_trama_numeralia',
    rewardItemName: 'Cristallo della Trama',
    rewardLine:
      'Timo: «Guarda come brilla! Nira, adesso il Cristallo della Trama è pronto per Numeralia.»',
    consoleType: 'fraction_pie',
    consoleConfig: {
      totalSlices: 5,
    },
    exercisePrompt:
      'Seleziona direttamente sulla pietra circolare divisa in 5 fette uguali la parte corrispondente a 3/5.',
    hintText:
      'Il numero in basso indica quante fette compongono l’intera pietra, quello in alto quante fette vanno accese.',
    hints: {
      1: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'spinta',
        tierLabel: 'Spinta',
        text: 'Guarda le fette della pietra: sono già divise tutte uguali, quante devi accenderne?',
      },
      2: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'indizio',
        tierLabel: 'Indizio',
        text: 'Il numero sotto indica le 5 parti totali già pronte; il numero sopra ti dice quante selezionarne.',
      },
      3: {
        characterId: 'timo',
        characterName: 'Timo',
        tier: 'soluzione_guidata',
        tierLabel: 'Soluzione guidata',
        text: 'Accendi la prima fetta, poi la seconda, poi un’altra ancora finché in cima leggi il numero giusto sul totale di 5. Tocca tu l’ultima fetta!',
      },
    },
    expectedAnswer: '3/5',
    backdropClass: 'from-amber-950/80 via-indigo-950 to-slate-950',
  },
];

export interface PreludioEntryQuestion {
  id: string;
  label: string;
  prompt: string;
  expectedAnswer: string;
  kind: 'number_line' | 'measure_ruler' | 'fraction_pie';
  consoleConfig: ObjectConsoleConfig;
  placeholder: string;
}

export const PRELUDIO_ENTRY_TEST: PreludioEntryQuestion[] = [
  {
    id: 'test_decimale',
    label: 'Domanda 1 · Decimali sulla colonna graduata',
    prompt: 'Posiziona il segnalino sul numero maggiore tra 1,8 · 2,4 · 2,1.',
    expectedAnswer: '2,4',
    kind: 'number_line',
    consoleConfig: { min: 1, max: 3, step: 0.1, unit: 'm' },
    placeholder: '2,4',
  },
  {
    id: 'test_perimetro',
    label: 'Domanda 2 · Perimetro con il righello',
    prompt: 'Scorri il righello per segnare il perimetro (in metri) di un rettangolo lungo 6 m e alto 4 m.',
    expectedAnswer: '20',
    kind: 'measure_ruler',
    consoleConfig: {
      min: 0,
      max: 30,
      step: 1,
      unit: 'm',
      shapeLabel: 'Rettangolo: base 6 m · altezza 4 m',
    },
    placeholder: '20',
  },
  {
    id: 'test_frazione',
    label: 'Domanda 3 · Pietra circolare',
    prompt: 'Seleziona 3/5 sulla pietra circolare divisa in 5 fette uguali.',
    expectedAnswer: '3/5',
    kind: 'fraction_pie',
    consoleConfig: { totalSlices: 5 },
    placeholder: '3/5',
  },
];

export function checkPreludioAnswer(expected: string, actual: string): boolean {
  const cleanActual = actual.trim().replace(/\s+/g, '').replace('.', ',');
  const cleanExpected = expected.trim().replace(/\s+/g, '').replace('.', ',');
  if (!cleanActual) return false;
  if (cleanActual === cleanExpected) return true;
  if (areEquivalentFractions(cleanActual, cleanExpected)) return true;
  const numA = Number(cleanActual.replace(',', '.'));
  const numE = Number(cleanExpected.replace(',', '.'));
  if (Number.isFinite(numA) && Number.isFinite(numE)) {
    return Math.abs(numA - numE) < 1e-6;
  }
  return false;
}

export function applyPreludioCompletion(
  save: TerrarkanaSaveData,
  skippedByTest: boolean
): TerrarkanaSaveData {
  const nextFlags = {
    ...save.storyFlags,
    [PRELUDIO_COMPLETED_FLAG]: true,
    ...(skippedByTest ? { [PRELUDIO_SKIPPED_FLAG]: true } : {}),
  };

  const nextFragments = save.storyFragments.includes(PRELUDIO_DIARY_FRAGMENT)
    ? save.storyFragments
    : [...save.storyFragments, PRELUDIO_DIARY_FRAGMENT];

  const preludioItems = ['chiave_marea_chora', 'chiave_ferro_bosco', 'cristallo_trama_numeralia'];
  const nextInventory = Array.from(new Set([...save.inventoryItems, ...preludioItems]));
  const prevByAdv = save.inventoryItemsByAdventure ?? {};
  const nextPreludioItems = Array.from(new Set([...(prevByAdv.preludio ?? []), ...preludioItems]));

  return {
    ...save,
    storyFlags: nextFlags,
    storyFragments: nextFragments,
    inventoryItems: nextInventory,
    inventoryItemsByAdventure: {
      ...prevByAdv,
      preludio: nextPreludioItems,
    },
  };
}

// --- FASE 1: Struttura completa del Preludio "Il porto della Lanterna" ---

export const PRELUDIO_COMPLETION_RATIO = 0.7;

export type PreludioPlaceRole = 'core' | 'optional';

export interface PreludioPlaceSpec {
  id: string;
  name: string;
  role: PreludioPlaceRole;
  totalChallenges: 8 | 6;
  requiredToComplete: number;
  characterIds: string[];
  diaryFragment?: string;
}

export const PRELUDIO_CHARACTER_IDS = ['tessa', 'ermete', 'donna_laodice', 'timo'] as const;

export const PRELUDIO_FORBIDDEN_CHARACTER_IDS = [
  'eldrin',
  'ilde',
  'ismara',
  'nereo',
  'pelagio',
  'aurelia',
  'viandante_grigio',
] as const;

export const PRELUDIO_CORE_PLACE_IDS = [
  'molo_porto_lanterna',
  'magazzino_faro',
  'galleria_scogliera',
  'lanterna_faro',
] as const;

export const PRELUDIO_OPTIONAL_PLACE_IDS = [
  'banchina_pescatori',
  'scogliera_gabbiani',
] as const;

export const PRELUDIO_ALL_PLACE_IDS = [
  ...PRELUDIO_CORE_PLACE_IDS,
  ...PRELUDIO_OPTIONAL_PLACE_IDS,
] as const;

export const PRELUDIO_PLACE_SPECS: Record<string, PreludioPlaceSpec> = {
  molo_porto_lanterna: {
    id: 'molo_porto_lanterna',
    name: 'Molo del porto',
    role: 'core',
    totalChallenges: 8,
    requiredToComplete: Math.ceil(8 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['donna_laodice', 'tessa', 'timo_preludio'],
  },
  magazzino_faro: {
    id: 'magazzino_faro',
    name: 'Magazzino del faro',
    role: 'core',
    totalChallenges: 8,
    requiredToComplete: Math.ceil(8 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['donna_laodice', 'ermete'],
  },
  galleria_scogliera: {
    id: 'galleria_scogliera',
    name: 'Galleria e scogliera',
    role: 'core',
    totalChallenges: 8,
    requiredToComplete: Math.ceil(8 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['timo_preludio', 'ermete'],
  },
  lanterna_faro: {
    id: 'lanterna_faro',
    name: 'Lanterna del faro',
    role: 'core',
    totalChallenges: 8,
    requiredToComplete: Math.ceil(8 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['ermete', 'donna_laodice'],
  },
  banchina_pescatori: {
    id: 'banchina_pescatori',
    name: 'Banchina dei pescatori',
    role: 'optional',
    totalChallenges: 6,
    requiredToComplete: Math.ceil(6 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['tessa'],
    diaryFragment:
      'Lumenia — Banchina dei pescatori: Tessa ha raccontato come il porto legga le maree dall’altezza delle bitte e dalle reti asciugate al vento.',
  },
  scogliera_gabbiani: {
    id: 'scogliera_gabbiani',
    name: 'Scogliera dei gabbiani',
    role: 'optional',
    totalChallenges: 6,
    requiredToComplete: Math.ceil(6 * PRELUDIO_COMPLETION_RATIO),
    characterIds: ['timo_preludio', 'tessa'],
    diaryFragment:
      'Lumenia — Scogliera dei gabbiani: lassù tra i nidi bianchi, Timo ha fiutato il vecchio sentiero dei segnali che scruta il mare aperto.',
  },
};

export function isPreludioPlaceCompleted(
  placeId: string,
  solvedIndices: number[] | undefined
): boolean {
  const spec = PRELUDIO_PLACE_SPECS[placeId];
  if (!spec) return false;
  const validSolved = new Set(
    (solvedIndices ?? []).filter(
      (idx) => Number.isInteger(idx) && idx >= 0 && idx < spec.totalChallenges
    )
  );
  return validSolved.size >= spec.requiredToComplete;
}

export function isPreludioFinaleUnlocked(
  exerciseProgressByPlace: Record<string, number[]>
): boolean {
  return PRELUDIO_CORE_PLACE_IDS.every((placeId) =>
    isPreludioPlaceCompleted(placeId, exerciseProgressByPlace[placeId])
  );
}

export function getPreludioProgressSummary(
  save: Pick<TerrarkanaSaveData, 'exerciseProgressByPlace'>
): {
  coreCompletedCount: number;
  coreTotalCount: number;
  optionalCompletedCount: number;
  optionalTotalCount: number;
  finaleUnlocked: boolean;
} {
  const coreCompletedCount = PRELUDIO_CORE_PLACE_IDS.filter((id) =>
    isPreludioPlaceCompleted(id, save.exerciseProgressByPlace[id])
  ).length;
  const optionalCompletedCount = PRELUDIO_OPTIONAL_PLACE_IDS.filter((id) =>
    isPreludioPlaceCompleted(id, save.exerciseProgressByPlace[id])
  ).length;
  return {
    coreCompletedCount,
    coreTotalCount: PRELUDIO_CORE_PLACE_IDS.length,
    optionalCompletedCount,
    optionalTotalCount: PRELUDIO_OPTIONAL_PLACE_IDS.length,
    finaleUnlocked: coreCompletedCount === PRELUDIO_CORE_PLACE_IDS.length,
  };
}

// --- FASE 2: Scelta definitiva del protagonista del Preludio (Nira o Aren) ---

export const PRELUDIO_PROTAGONIST_NIRA_FLAG = 'preludio_protagonista_nira';
export const PRELUDIO_PROTAGONIST_AREN_FLAG = 'preludio_protagonista_aren';
export const PRELUDIO_PROTAGONIST_LOCKED_FLAG = 'preludio_protagonista_definitivo';

export interface PreludioProtagonistChoiceMeta {
  id: ProtagonistId;
  name: string;
  traitLabel: string;
  description: string;
  portraitPath: string;
  accentHex: string;
}

export const PRELUDIO_PROTAGONIST_CHOICES: Record<ProtagonistId, PreludioProtagonistChoiceMeta> = {
  nira: {
    id: 'nira',
    name: 'Nira',
    traitLabel: 'Impulsiva e pratica',
    description:
      'Agisce con istinto e rapidità: si lancia subito lungo il molo e legge gli indizi sul campo insieme a Timo.',
    portraitPath: 'assets/sprites/nira_ritratto.png',
    accentHex: '#ea580c',
  },
  aren: {
    id: 'aren',
    name: 'Aren',
    traitLabel: 'Metodico e osservatore',
    description:
      'Osserva con calma ogni dettaglio: controlla misure, registri e riferimenti prima di muovere il passo successivo.',
    portraitPath: 'assets/sprites/aren_ritratto.png',
    accentHex: '#0ea5e9',
  },
};

export function getPreludioProtagonistId(
  save: Pick<TerrarkanaSaveData, 'storyFlags'>
): ProtagonistId | null {
  if (save.storyFlags[PRELUDIO_PROTAGONIST_AREN_FLAG]) return 'aren';
  if (save.storyFlags[PRELUDIO_PROTAGONIST_NIRA_FLAG]) return 'nira';
  return null;
}

export function isPreludioProtagonistLocked(
  save: Pick<TerrarkanaSaveData, 'storyFlags'>
): boolean {
  return (
    Boolean(save.storyFlags[PRELUDIO_PROTAGONIST_LOCKED_FLAG]) &&
    getPreludioProtagonistId(save) !== null
  );
}

export function lockPreludioProtagonist(
  save: TerrarkanaSaveData,
  protagonistId: ProtagonistId
): TerrarkanaSaveData {
  // La scelta del Preludio è definitiva fino al completamento del Preludio
  if (isPreludioProtagonistLocked(save) && !save.storyFlags[PRELUDIO_COMPLETED_FLAG]) {
    return save;
  }
  return {
    ...save,
    storyFlags: {
      ...save.storyFlags,
      [PRELUDIO_PROTAGONIST_LOCKED_FLAG]: true,
      [PRELUDIO_PROTAGONIST_NIRA_FLAG]: protagonistId === 'nira',
      [PRELUDIO_PROTAGONIST_AREN_FLAG]: protagonistId === 'aren',
    },
  };
}

export function buildTimoPreludioCompanion(
  position: Vec3Tuple = [1.9, 0, 0.4]
): SceneObjectData {
  return {
    id: 'timo_compagno_preludio',
    name: 'Timo',
    description:
      'Timo ti accompagna per tutto il porto della Lanterna, fiutando indizi e passaggi lungo la costa.',
    kind: 'sprite_character',
    characterId: 'timo_preludio',
    spritePath: 'assets/sprites/timo.png',
    placeholderColor: '#7c3aed',
    position,
    rotationY: 0,
  };
}

// --- FASE 4: Finale di Lumenia (Bussola e Lettera per Domus Quinque solo dentro Lumenia) ---

export const LUMENIA_FINALE_UNLOCKED_FLAG = 'lumenia_finale_sbloccato';
export const LUMENIA_FINALE_DIARY_FRAGMENT =
  'Diario di Lumenia — Finale della Lanterna: con i quattro luoghi del nucleo completati, la grande lente del faro si è riaccesa. Donna Laodice ed Ermete hanno affidato la Bussola e la Lettera sigillata per Domus Quinque.';

export const LUMENIA_FINALE_ITEM_IDS = [
  'bussola_domus_quinque',
  'lettera_domus_quinque',
] as const;

export function applyLumeniaFinale(save: TerrarkanaSaveData): TerrarkanaSaveData {
  const prevByAdv = save.inventoryItemsByAdventure ?? {};
  const nextPreludioItems = Array.from(
    new Set([...(prevByAdv.preludio ?? []), ...LUMENIA_FINALE_ITEM_IDS])
  );
  const nextFragments = save.storyFragments.includes(LUMENIA_FINALE_DIARY_FRAGMENT)
    ? save.storyFragments
    : [...save.storyFragments, LUMENIA_FINALE_DIARY_FRAGMENT];

  return {
    ...save,
    storyFlags: {
      ...save.storyFlags,
      [LUMENIA_FINALE_UNLOCKED_FLAG]: true,
      [PRELUDIO_COMPLETED_FLAG]: true,
    },
    storyFragments: nextFragments,
    inventoryItemsByAdventure: {
      ...prevByAdv,
      preludio: nextPreludioItems,
    },
  };
}


