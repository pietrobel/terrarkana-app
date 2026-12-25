import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CHARACTER_DIALOGUES } from '../data/dialogues.ts';
import { PLACES } from '../data/places.ts';
import { MAP_PUZZLES } from '../data/puzzles.ts';
import {
  DEFAULT_VOICE_PROFILE,
  FEW_VOICES_WARNING_MESSAGE,
  assignVoicesToCharacters,
  getPrincipalVoiceStatus,
  getSortedItalianVoices,
  resetSpeechUnlockForTests,
  resolveLockedVoiceForDialogue,
  resolveVoiceForCharacter,
  selectBestItalianVoice,
  speakDialogueLine,
  unlockSpeechFromUserGesture,
} from '../speech.ts';
import {
  CHARACTER_VOICE_LIST,
  CHARACTER_VOICE_PROFILES,
  PRINCIPAL_VOICE_CHARACTERS,
  clampVoicePitch,
  clampVoiceRate,
  findDuplicateVoiceCombinations,
  isLowVoiceSetting,
  resolveEffectiveVoiceProfile,
} from '../data/voices.ts';
import { PROTAGONISTS } from '../data/protagonists.ts';
import {
  PRELUDIO_COMPLETED_FLAG,
  PRELUDIO_DIARY_FRAGMENT,
  PRELUDIO_ENTRY_TEST,
  PRELUDIO_SKIPPED_FLAG,
  PRELUDIO_STAGES,
  applyPreludioCompletion,
  checkPreludioAnswer,
} from '../data/preludio.ts';
import {
  buildVerificationEntries,
  completeVerificationEntry,
  resetVerificationEntry,
} from '../data/verificationCatalog.ts';
import {
  CHORA_BOAT_FARE,
  CHORA_GAME_LIST,
  CHORA_GAMES,
  CHORA_LEVELS_PER_GAME,
  CHORA_SANCTUARY_ORDER,
  CHORA_STAGES_PER_LEVEL,
  CHORA_TOTAL_STAGES_PER_GAME,
  getChoraCompletedFlag,
  getChoraCompletionFeedback,
  getChoraGameProgressSummary,
  getChoraUnlockFlag,
  isChoraSanctuaryCompleted,
} from '../data/chora.ts';
import {
  addCoins,
  completePuzzle,
  createInitialSaveData,
  loadFromSlot,
  loadTerrarkanaSave,
  markChoraFreeTripUsed,
  recordChoraStageSolved,
  saveChoraStageDraft,
  savePuzzleProgress,
  saveTerrarkanaSave,
  saveToSlot,
  spendCoins,
  TERRARKANA_STORAGE_KEY,
  updateChoraGameLocation,
  updateChoraHintState,
  updateExercisePlaceMeta,
  updateTerrarkanaSettings,
} from '../storage.ts';
import { buildSequenceCampaignStage } from '../../components/games/sequenceData.ts';
import { buildMatrixCampaignStage } from '../../components/games/matrixData.ts';
import { buildVisualEquationCampaignStage } from '../../components/games/visualEquationData.ts';
import { buildBalanceCampaignStage } from '../../components/games/balanceData.ts';
import { buildMagicSquareCampaignStage } from '../../components/games/magicSquareData.ts';
import { buildMatchstickCampaignStage } from '../../components/games/matchstickData.ts';
import { buildSecretCodeCampaignStage } from '../../components/games/secretCodeData.ts';
import { buildSudokuCampaignStage } from '../../components/games/sudokuData.ts';
import { buildNonogramCampaignStage } from '../../components/games/nonogramData.ts';
import { buildTangramCampaignStage } from '../../components/games/tangramData.ts';
import { buildFiveHousesCampaignStage } from '../../components/games/fiveHousesData.ts';
import { buildGridMazeStage } from '../../components/games/logicMazeData.ts';
import { buildInteractiveExit, buildInteractiveObject } from '../three/sceneBuilders.ts';
import {
  buildEnvironmentVegetation,
  buildOrganicTree,
  buildViewpointAmbientProps,
  buildViewpointExitPaths,
  createNonUniformGroundTexture,
  createStoneSlabsTexture,
  createWoodPlankTexture,
  pickTreeSpeciesForTheme,
  resolveTreeCount,
} from '../three/atmosphereAndFoliage.ts';
import { PLACE_VISUAL_SPECS } from '../data/placeVisualSpecs.ts';
import { getPlaceSheet } from '../data/places/index.ts';
import {
  ADVENTURE_MAIN_PLACE_IDS,
  ARGOMENTI_CATALOG,
  COMPLETION_THRESHOLD_PERCENT,
  PLACE_EXERCISE_LEVEL_ORDER,
  PLACE_GUIDE_CHARACTERS,
  checkExerciseAnswer,
  getAdventureGeneratorSummary,
  getPlaceCompletionEffect,
  getPlaceExerciseDeck,
  getPlaceExerciseProgress,
  getPlaceHintsByDifficulty,
  isAdventureNucleoCompleted,
  isPlaceNucleoCompleted,
} from '../data/curriculumRegistry.ts';
import { getPuzzleHintsByDifficulty } from '../data/puzzles.ts';
import {
  FINALE_SEQUENCE_BEATS,
  TRAMA_NODES,
  getTramaProgress,
} from '../data/trama.ts';
import { buildPlaceIdentityArchitecture } from '../three/placeLandmarks.ts';
import {
  EXERCISE_MASTERY_REWARD_COINS,
  completePlaceExerciseSlot,
  saveExerciseDraft,
} from '../storage.ts';
import {
  normalizeAnalogDialValue,
  parseAnalogDialRollers,
} from '../components/consoles/AnalogDialConsole.tsx';
import { ObjectConsoleType } from '../types.ts';

console.log('Running Terrarkana Updates 1-7 tests...');

// AGGIORNAMENTO 1: Alberi organici, >=3 specie, variazione 15-25%, limite maxTrees rispettato
const treeSpeciesSet = new Set<string>();
const scales = new Set<number>();
const rotations = new Set<number>();
for (let i = 0; i < 9; i++) {
  const sp = pickTreeSpeciesForTheme('forest_grove', i);
  treeSpeciesSet.add(sp);
  const tree = buildOrganicTree(sp, `test-seed-${i}`, 0x265836);
  scales.add(Number(tree.scale.y.toFixed(3)));
  rotations.add(Number(tree.rotation.y.toFixed(3)));
  assert.ok(tree.scale.x >= 0.7 && tree.scale.x <= 1.55, 'Scala orizzontale fuori range atteso');
  assert.ok(tree.scale.y >= 0.68 && tree.scale.y <= 1.56, 'Scala verticale fuori range atteso');
}
assert.ok(treeSpeciesSet.size >= 3, 'Devono esistere almeno 3 forme diverse di alberi');
assert.ok(scales.size >= 5, 'Ogni albero deve variare per dimensione');
assert.ok(rotations.size >= 5, 'Ogni albero deve variare per rotazione verticale');

for (const place of PLACES) {
  for (const vp of place.viewpoints) {
    assert.ok(
      typeof vp.maxTrees === 'number' && vp.maxTrees > 0,
      `${place.id}/${vp.id} deve definire maxTrees`
    );
    const resolved = resolveTreeCount(place.environmentTheme, vp.maxTrees);
    assert.ok(resolved <= vp.maxTrees!, 'Numero di alberi risolto non deve superare maxTrees');
  }
}

// Vegetazione per ambiente con varianti multiple
const plazaVeg = buildEnvironmentVegetation('garden_arches', 'test-plaza');
const woodVeg = buildEnvironmentVegetation('forest_grove', 'test-wood');
assert.ok(plazaVeg.group.children.length >= 6);
assert.ok(woodVeg.group.children.length >= 10);

// AGGIORNAMENTO 4 (sfondi più ricchi e profondi): almeno 20 oggetti di contorno naturali, nuovi prop e texture procedurali
const usedPropKinds = new Set<string>();
for (const spec of Object.values(PLACE_VISUAL_SPECS)) {
  for (const kind of spec.propKinds) usedPropKinds.add(kind);
}
for (const reqProp of ['crate', 'barrel', 'woodpile', 'amphora', 'signpost', 'clothesline', 'broken_statue', 'open_book']) {
  assert.ok(usedPropKinds.has(reqProp), `Nuovo prop mancante nelle schede luoghi: ${reqProp}`);
}
const defaultProps = buildViewpointAmbientProps(
  PLACES[0].id,
  PLACES[0].viewpoints[0].id,
  PLACES[0].environmentTheme,
  PLACES[0].viewpoints[0].cameraPosition,
  PLACES[0].viewpoints[0].objects,
  PLACES[0].viewpoints[0].exits
);
assert.ok(defaultProps.propCount >= 20 && defaultProps.propCount <= 40);
assert.ok(createNonUniformGroundTexture(0x456d4c, 'test', false));
assert.ok(createStoneSlabsTexture(0xe2d9c8, 0x475569, 'test'));
assert.ok(createWoodPlankTexture(0x8b5a34, 'test'));

// AGGIORNAMENTO 2 & 3: Verifica sprite manifest, ritratto e regole di dialogo
const spriteManifest = JSON.parse(
  fs.readFileSync('public/assets/sprites/manifest.json', 'utf8')
) as { available: string[] };
for (const req of [
  'eldrin.png',
  'eldrin_ritratto.png',
  'nira.png',
  'nira_ritratto.png',
  'timo.png',
  'timo_ritratto.png',
  'ilde.png',
  'ilde_ritratto.png',
  'aren.png',
  'aren_ritratto.png',
  'aurelia.png',
  'aurelia_ritratto.png',
  'pelagio.png',
  'pelagio_ritratto.png',
  'viandante_grigio.png',
  'viandante_grigio_ritratto.png',
  'ismara.png',
  'ismara_ritratto.png',
  'callisto.png',
  'callisto_ritratto.png',
  'nereo.png',
  'nereo_ritratto.png',
  'archita.png',
  'archita_ritratto.png',
  'ipparco.png',
  'ipparco_ritratto.png',
  'aurel.png',
  'aurel_ritratto.png',
]) {
  assert.ok(spriteManifest.available.includes(req), `Manca sprite richiesto nel manifest: ${req}`);
  assert.ok(
    fs.existsSync(path.resolve(process.cwd(), 'public/assets/sprites', req)),
    `Manca file sprite su disco: ${req}`
  );
}

// AGGIORNAMENTO 4: Profili vocali diversi per personaggio e selezione voce italiana migliore
const voiceKeys = ['eldrin', 'ilde', 'timo', 'viandante_grigio', 'aurelia', 'pelagio'];
const signatures = new Set<string>();
for (const id of voiceKeys) {
  const dlg = CHARACTER_DIALOGUES[id];
  assert.ok(dlg?.voiceProfile, `Manca voiceProfile per ${id}`);
  signatures.add(`${dlg.voiceProfile!.pitch}:${dlg.voiceProfile!.rate}`);
}
assert.equal(signatures.size, voiceKeys.length, 'Ogni personaggio principale deve avere voce propria');
assert.ok(CHARACTER_DIALOGUES.eldrin.voiceProfile!.pitch < 0.45, 'Eldrin deve avere il tono più grave');
assert.ok(
  CHARACTER_DIALOGUES.eldrin.voiceProfile!.rate >= 0.90 && CHARACTER_DIALOGUES.eldrin.voiceProfile!.rate <= 1.05,
  'Eldrin deve avere velocità media'
);
assert.ok(CHARACTER_DIALOGUES.timo.voiceProfile!.pitch >= 1.28, 'Timo deve avere tono acuto');
assert.ok(CHARACTER_DIALOGUES.timo.voiceProfile!.rate >= 1.10, 'Timo deve avere ritmo rapido');
assert.ok(DEFAULT_VOICE_PROFILE.pitch === 1.0);

const fakeVoices = [
  { lang: 'en-US', name: 'English US', localService: true, default: true, voiceURI: 'en' },
  { lang: 'it-IT', name: 'Microsoft Elsa Desktop - Italian', localService: true, default: false, voiceURI: 'it1' },
  { lang: 'it-IT', name: 'Microsoft Isabella Online (Natural) - Italian', localService: false, default: false, voiceURI: 'it2' },
] as unknown as SpeechSynthesisVoice[];
const bestIt = selectBestItalianVoice(fakeVoices);
assert.equal(bestIt?.name, 'Microsoft Isabella Online (Natural) - Italian');
assert.equal(
  selectBestItalianVoice([fakeVoices[0]]),
  null,
  'Senza voci italiane deve restituire null senza errori'
);

// Persistenza impostazioni voce & animazioni in storage
const mockStore = new Map<string, string>();
(globalThis as unknown as { window?: unknown }).window = {
  localStorage: {
    getItem: (k: string) => mockStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockStore.set(k, v);
    },
  },
};
let save = createInitialSaveData();
assert.equal(save.settings.voiceEnabled, true);
assert.equal(save.settings.animationsEnabled, true);
save = updateTerrarkanaSettings(save, { voiceEnabled: false, animationsEnabled: false });
saveTerrarkanaSave(save);
const reloaded = loadTerrarkanaSave();
assert.equal(reloaded.settings.voiceEnabled, false);
assert.equal(reloaded.settings.animationsEnabled, false);
assert.ok(mockStore.has(TERRARKANA_STORAGE_KEY));

// AGGIORNAMENTO 5: Giochi integrati sugli oggetti della scena, salvataggio a metà e nessuna scelta multipla
const VALID_CONSOLE_TYPES: ObjectConsoleType[] = [
  'stele_digits',
  'analog_dial',
  'chalkboard_tiles',
  'combination_lock',
  'parchment_keypad',
  'fraction_pie',
  'number_line',
  'balance_scale',
  'coordinate_grid',
  'order_tiles',
  'measure_ruler',
  'data_table',
];
const seenConsoleTypes = new Set<ObjectConsoleType>();

for (const puzzle of Object.values(MAP_PUZZLES)) {
  assert.ok(
    ['stone_slab', 'parchment', 'chalkboard', 'chess_table', 'loom', 'combination_door'].includes(
      puzzle.surfaceKind
    ),
    `Superficie non valida per ${puzzle.id}: ${puzzle.surfaceKind}`
  );
  assert.ok(
    VALID_CONSOLE_TYPES.includes(puzzle.consoleType),
    `Tipo di console non valido per ${puzzle.id}: ${puzzle.consoleType}`
  );
  seenConsoleTypes.add(puzzle.consoleType);
  assert.ok(puzzle.surfaceLabel.trim().length > 0, `Etichetta superficie mancante per ${puzzle.id}`);
  assert.equal('choices' in puzzle || 'options' in puzzle, false, `Nessuna scelta multipla ammessa in ${puzzle.id}`);
}

const puzzleObjects = PLACES.flatMap((pl) => pl.viewpoints.flatMap((vp) => vp.objects)).filter((o) =>
  Boolean(o.puzzleId)
);
assert.ok(puzzleObjects.length >= 9);
for (const obj of puzzleObjects) {
  assert.ok(obj.description.trim().length > 10, `Descrizione luogo mancante per oggetto gioco ${obj.id}`);
  assert.ok(MAP_PUZZLES[obj.puzzleId!], `Enigma inesistente su oggetto ${obj.id}`);
  assert.ok(
    obj.consoleType && VALID_CONSOLE_TYPES.includes(obj.consoleType),
    `L'oggetto ${obj.id} deve dichiarare consoleType nel proprio codice`
  );
  seenConsoleTypes.add(obj.consoleType!);
}

const exerciseObjects = PLACES.flatMap((pl) => pl.viewpoints.flatMap((vp) => vp.objects)).filter((o) =>
  Boolean(o.exercisePlaceId)
);
for (const obj of exerciseObjects) {
  assert.ok(
    obj.exerciseConsoleType && VALID_CONSOLE_TYPES.includes(obj.exerciseConsoleType),
    `L'oggetto ${obj.id} deve dichiarare exerciseConsoleType nel proprio codice`
  );
  seenConsoleTypes.add(obj.exerciseConsoleType!);

  // FASE 1: ogni luogo principale deve definire almeno 3 tipi diversi di interazione tramite exerciseSlotConfigs
  const slotConfigs = obj.exerciseSlotConfigs ?? {};
  const placeTypes = new Set<ObjectConsoleType>();
  for (const cfg of Object.values(slotConfigs)) {
    if (cfg) {
      assert.ok(
        VALID_CONSOLE_TYPES.includes(cfg.consoleType),
        `exerciseSlotConfigs non valido su ${obj.id}: ${cfg.consoleType}`
      );
      placeTypes.add(cfg.consoleType);
      seenConsoleTypes.add(cfg.consoleType);
    }
  }
  assert.ok(
    placeTypes.size >= 3,
    `Il luogo ${obj.exercisePlaceId} deve avere almeno 3 tipi diversi di interazione (trovati: ${placeTypes.size})`
  );
}

for (const reqType of VALID_CONSOLE_TYPES) {
  assert.ok(seenConsoleTypes.has(reqType), `Tipo console ${reqType} deve essere usato su almeno un oggetto`);
}

// Verifica frazioni equivalenti (pietra circolare delle frazioni)
const ponteFractionSlot = getPlaceExerciseDeck('ponte_multipli', 'numeralia').find(
  (s) => s.slotNumber === 4
)!;
assert.equal(checkExerciseAnswer(ponteFractionSlot.puzzle, '3/6'), true, '3 fette su 6 devono equivalere a 1/2');
assert.equal(checkExerciseAnswer(ponteFractionSlot.puzzle, '2/6'), false, '2 fette su 6 non devono equivalere a 1/2');

assert.deepEqual(parseAnalogDialRollers('31'), [0, 0, 3, 1]);
assert.equal(normalizeAnalogDialValue('0031'), '31');
assert.equal(normalizeAnalogDialValue('0120'), '120');
assert.equal(normalizeAnalogDialValue('0000'), '0');

for (const variant of ['stone_slab', 'chalkboard', 'chess_table', 'loom_frame', 'combination_door'] as const) {
  const reg = buildInteractiveObject(
    {
      id: `test_${variant}`,
      name: `Test ${variant}`,
      description: 'Oggetto di prova nella scena.',
      kind: 'object',
      meshVariant: variant,
      position: [0, 0, 0],
    },
    'courtyard_stone',
    new Set()
  );
  assert.ok(reg.hitMeshes.length >= 3, `Mesh troppo scarna per ${variant}`);
  assert.equal(
    reg.group.children.some((ch) => (ch as { geometry?: { type?: string } }).geometry?.type === 'PlaneGeometry'),
    false,
    `Nessuna etichetta 3D fissa deve apparire sopra ${variant}`
  );
}

let draftSave = createInitialSaveData();
draftSave = savePuzzleProgress(draftSave, 'puzzle_numeralia_espressione', {
  input: '3',
  hintOpened: true,
});
draftSave = saveToSlot(draftSave, 'slot1');
saveTerrarkanaSave(draftSave);
const reloadedDraft = loadTerrarkanaSave();
assert.deepEqual(reloadedDraft.puzzleProgress['puzzle_numeralia_espressione'], {
  input: '3',
  hintOpened: true,
  customState: undefined,
});
const restoredFromSlot = loadFromSlot(
  { ...createInitialSaveData(), slots: draftSave.slots },
  'slot1'
);
assert.equal(restoredFromSlot.puzzleProgress['puzzle_numeralia_espressione']?.input, '3');
const clearedOnSolve = completePuzzle(reloadedDraft, 'puzzle_numeralia_espressione', 'gettone_abaco');
assert.equal(clearedOnSolve.puzzleProgress['puzzle_numeralia_espressione'], undefined);

// AGGIORNAMENTO 7: Argomenti per avventura e per livello, 21 luoghi integrati, ordine 1-1-1-2-2-2-3-3 e soglia 70%
assert.equal(COMPLETION_THRESHOLD_PERCENT, 70);
assert.deepEqual([...PLACE_EXERCISE_LEVEL_ORDER], [1, 1, 1, 2, 2, 2, 3, 3]);

const mainPlaces = PLACES.filter(
  (p) => p.adventureId === 'numeralia' || p.adventureId === 'arithmos' || p.adventureId === 'enigmora'
);
assert.equal(mainPlaces.length, 9, 'Devono esserci 9 luoghi principali con oggetti di gioco integrati');

const mainPlaceObjectsWithExercises = mainPlaces
  .flatMap((pl) => pl.viewpoints.flatMap((vp) => vp.objects))
  .filter((o) => Boolean(o.exercisePlaceId));
assert.equal(
  mainPlaceObjectsWithExercises.length,
  9,
  'Ogni luogo delle 3 avventure principali deve integrare il proprio percorso di prove su un oggetto della scena'
);

const choraSanctuaryGameObjects = PLACES.filter((p) => p.adventureId === 'chora')
  .flatMap((pl) => pl.viewpoints.flatMap((vp) => vp.objects))
  .filter((o) => Boolean(o.choraGameId));
assert.equal(choraSanctuaryGameObjects.length, 12, 'I 12 santuari della Chora devono avere ciascuno un oggetto di gioco');
assert.equal(
  mainPlaceObjectsWithExercises.length + choraSanctuaryGameObjects.length,
  21,
  'Il numero totale di luoghi con oggetti di gioco integrati deve essere 21'
);

const numAllowed = new Set(ARGOMENTI_CATALOG.argomentiPerAvventura.numeralia.ammessi);
const numBanned = new Set(ARGOMENTI_CATALOG.argomentiPerAvventura.numeralia.nonAmmessi);
const ariAllowed = new Set(ARGOMENTI_CATALOG.argomentiPerAvventura.arithmos.ammessi);
const ariBanned = new Set(ARGOMENTI_CATALOG.argomentiPerAvventura.arithmos.nonAmmessi);

for (const pl of mainPlaces) {
  const deck = getPlaceExerciseDeck(pl.id, pl.adventureId);
  assert.equal(deck.length, 8, `${pl.id} deve proporre 8 esercizi ordinati`);
  assert.deepEqual(
    deck.map((s) => s.difficultyLevel),
    [1, 1, 1, 2, 2, 2, 3, 3],
    `${pl.id} deve iniziare dal livello 1 nei primi 3, poi livello 2 nei 3 successivi e livello 3 negli ultimi 2`
  );
  for (const slot of deck) {
    assert.equal(slot.adventureId, pl.adventureId);
    assert.equal(slot.generator.adventureId, pl.adventureId);
    assert.equal(checkExerciseAnswer(slot.puzzle, slot.puzzle.correctAnswer), true);
    if (pl.adventureId === 'numeralia') {
      assert.ok(numAllowed.has(slot.topicTag), `Argomento non ammesso in Numeralia: ${slot.topicTag}`);
      assert.equal(numBanned.has(slot.topicTag), false);
    } else if (pl.adventureId === 'arithmos') {
      assert.ok(ariAllowed.has(slot.topicTag), `Argomento non ammesso in Arithmos: ${slot.topicTag}`);
      assert.equal(ariBanned.has(slot.topicTag), false);
    }
  }
  const wrongAdv = pl.adventureId === 'numeralia' ? 'enigmora' : 'numeralia';
  assert.throws(() => getPlaceExerciseDeck(pl.id, wrongAdv));
}

const genSummary = getAdventureGeneratorSummary();
assert.equal(genSummary.numeralia.total, 31);
assert.equal(genSummary.arithmos.total, 39);
assert.equal(genSummary.enigmora.total, 30);
assert.equal(genSummary.chora.total, 15);

let exSave = createInitialSaveData();
exSave = saveExerciseDraft(exSave, 'sanctuarium_numerorum', 0, '4');
saveTerrarkanaSave(exSave);
const exReloaded = loadTerrarkanaSave();
assert.equal(exReloaded.exerciseDrafts['sanctuarium_numerorum::0'], '4');

for (let idx = 0; idx < 5; idx++) {
  const step = completePlaceExerciseSlot(exSave, 'sanctuarium_numerorum', idx, 'numeralia', 'Sanctuarium Numerorum');
  exSave = step.nextSave;
  assert.equal(step.newlyCompleted70, false);
}
const prog5 = getPlaceExerciseProgress('sanctuarium_numerorum', 'numeralia', exSave.exerciseProgressByPlace['sanctuarium_numerorum']);
assert.equal(prog5.percent, 63);
assert.equal(prog5.completed70, false);

const step6 = completePlaceExerciseSlot(exSave, 'sanctuarium_numerorum', 5, 'numeralia', 'Sanctuarium Numerorum');
exSave = step6.nextSave;
assert.equal(step6.newlyCompleted70, true);
assert.equal(exSave.coins, EXERCISE_MASTERY_REWARD_COINS);
assert.equal(exSave.exerciseDrafts['sanctuarium_numerorum::0'], undefined);
const prog6 = getPlaceExerciseProgress('sanctuarium_numerorum', 'numeralia', exSave.exerciseProgressByPlace['sanctuarium_numerorum']);
assert.equal(prog6.percent, 75);
assert.equal(prog6.completed70, true);

delete (globalThis as unknown as { window?: unknown }).window;

// AGGIORNAMENTO 6: Verifica PWA manifest, icone e service worker terrarkana-v1
const pwaManifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8')) as {
  name: string;
  display: string;
  orientation: string;
  icons: Array<{ src: string; sizes: string; purpose?: string }>;
};
assert.equal(pwaManifest.name, 'Terrarkana');
assert.equal(pwaManifest.display, 'fullscreen');
assert.equal(pwaManifest.orientation, 'landscape');
assert.ok(pwaManifest.icons.some((i) => i.sizes === '192x192'));
assert.ok(pwaManifest.icons.some((i) => i.sizes === '512x512'));
for (const icon of pwaManifest.icons) {
  const localPath = path.resolve(process.cwd(), 'public', icon.src.replace(/^\//, ''));
  assert.ok(fs.existsSync(localPath), `Icona PWA mancante: ${localPath}`);
}

const swSource = fs.readFileSync('public/sw.js', 'utf8');
assert.ok(swSource.includes("const CACHE_NAME = 'terrarkana-v1'"), 'Service worker deve usare cache terrarkana-v1');
assert.ok(swSource.includes('SKIP_WAITING'), 'Service worker deve supportare SKIP_WAITING');

// AGGIORNAMENTO 6 (Chora): Verifica molo di Pelagio, viaggio gratuito, tariffa monete e 12 santuari integrati
const sanctuariumPlace = PLACES.find((p) => p.id === 'sanctuarium_numerorum');
assert.ok(sanctuariumPlace, 'Manca sanctuarium_numerorum');
const moloVp = sanctuariumPlace!.viewpoints[0];
assert.ok(moloVp && moloVp.isPanorama360, 'Manca scena 360° nel Sanctuarium Numerorum');
const choraBoatExit = moloVp!.exits.find((e) => e.id === 'portale_chora_barca');
assert.ok(choraBoatExit && choraBoatExit.style === 'boat' && choraBoatExit.targetPlaceId === 'porto_chora');
assert.ok(
  moloVp!.objects.some((o) => o.id === 'pelagio_molo_sanctuarium' && o.characterId === 'pelagio_sanctuarium'),
  'Pelagio deve essere presente al molo del Sanctuarium'
);
assert.ok(
  moloVp!.objects.some(
    (o) =>
      o.id === 'nereo_molo_sanctuarium' &&
      o.characterId === 'nereo_sanctuarium' &&
      o.spritePath === 'assets/sprites/nereo.png'
  ),
  'Nereo deve essere presente al molo del Sanctuarium insieme a Pelagio'
);
const portoChoraPlace = PLACES.find((p) => p.id === 'porto_chora');
assert.ok(
  portoChoraPlace!.viewpoints[0].objects.some(
    (o) => o.id === 'pelagio_porto_chora' && o.spritePath === 'assets/sprites/pelagio.png'
  ),
  'Pelagio deve comparire anche alla Chora'
);
const agoraPlace = PLACES.find((p) => p.id === 'agora_rapporti');
assert.equal(agoraPlace!.viewpoints[0].name, 'Officina delle Meraviglie');
assert.ok(agoraPlace!.viewpoints[0].objects.some((o) => o.characterId === 'ilde'));

for (const regionId of ['porto_chora', 'bosco_pietra_chora', 'giardino_santuari_chora', 'scogliera_chora']) {
  const regionPlace = PLACES.find((p) => p.id === regionId);
  assert.ok(regionPlace, `Manca zona esterna della Chora: ${regionId}`);
  assert.equal(
    regionPlace!.viewpoints.length,
    1,
    `${regionId} deve avere 1 sola scena a 360 gradi`
  );
}

assert.equal(CHORA_GAME_LIST.length, 12, 'I santuari della Chora devono essere 12');
assert.equal(CHORA_GAMES.sequenze.isStarterSanctuary, true, 'Il primo gioco della Chora deve essere sequenze');
assert.ok(CHORA_GAMES.sequenze.starterHint.trim().length > 20, 'Il primo gioco della Chora deve avere un suggerimento');
assert.equal(CHORA_BOAT_FARE, 15, 'Il costo della barca dopo il primo viaggio deve essere 15 monete');

for (const meta of CHORA_GAME_LIST) {
  const sanctuaryPlace = PLACES.find((p) => p.id === meta.sanctuaryPlaceId);
  const sanctuarySheet = getPlaceSheet(meta.sanctuaryPlaceId);
  assert.ok(sanctuaryPlace, `Manca scheda luogo per santuario ${meta.id}`);
  assert.ok(sanctuarySheet?.layoutKind.startsWith('temple_'), `Il santuario ${meta.id} deve mostrare un tempio`);
  assert.ok((sanctuarySheet?.landmarkName.trim().length ?? 0) > 5);
  const gameObj = sanctuaryPlace!.viewpoints
    .flatMap((vp) => vp.objects)
    .find((obj) => obj.choraGameId === meta.id);
  assert.ok(gameObj, `Manca oggetto di gioco integrato nel santuario ${meta.id}`);
  assert.ok(
    gameObj!.consoleType && VALID_CONSOLE_TYPES.includes(gameObj!.consoleType),
    `Il santuario ${meta.id} deve dichiarare consoleType sul proprio oggetto`
  );
  assert.ok(gameObj!.description.trim().length > 10);
  const hasReturnExit = sanctuaryPlace!.viewpoints.some((vp) =>
    vp.exits.some((ex) => Boolean(ex.targetPlaceId) && ex.targetPlaceId !== sanctuaryPlace!.id)
  );
  assert.ok(hasReturnExit, `Manca uscita di ritorno verso l'isola in ${meta.id}`);
}

let choraSave = createInitialSaveData();
assert.equal(choraSave.coins, 0);
assert.equal(choraSave.choraFreeTripUsed, false);
choraSave = markChoraFreeTripUsed(choraSave);
assert.equal(choraSave.choraFreeTripUsed, true);
assert.ok(choraSave.coins < CHORA_BOAT_FARE, 'Senza monete sufficienti il secondo viaggio è bloccato');
choraSave = addCoins(choraSave, 25);
assert.equal(choraSave.coins, 25);
choraSave = spendCoins(choraSave, CHORA_BOAT_FARE);
assert.equal(choraSave.coins, 10);
choraSave = spendCoins(choraSave, 999);
assert.equal(choraSave.coins, 0);

// Verifica assenza termini vietati e verifica nessun bottone "Aggiorna" fuori dal modal PWA
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
const filesToCheck = [
  'src/App.tsx',
  'src/terrarkana/speech.ts',
  'src/terrarkana/pwa/usePwaManager.ts',
  'src/terrarkana/pwa/PwaModals.tsx',
  'src/terrarkana/three/atmosphereAndFoliage.ts',
  'src/terrarkana/three/sceneBuilders.ts',
  'src/terrarkana/three/TerrarkanaSceneView.tsx',
  'src/terrarkana/spriteRegistry.ts',
  'src/terrarkana/components/PauseMenuModal.tsx',
  'src/terrarkana/components/SettingsModal.tsx',
  'src/terrarkana/components/CharacterCreatorModal.tsx',
  'src/terrarkana/components/DialogueBox.tsx',
  'src/terrarkana/components/StartScreen.tsx',
  'src/terrarkana/components/ChoraSanctuarySurface.tsx',
  'src/terrarkana/data/chora.ts',
  'src/terrarkana/data/choraSanctuaryFactory.ts',
  'src/terrarkana/data/places/porto_chora.ts',
  'src/terrarkana/data/places/bosco_pietra_chora.ts',
  'src/terrarkana/data/places/giardino_santuari_chora.ts',
  'src/terrarkana/data/places/scogliera_chora.ts',
  'src/terrarkana/data/curriculumRegistry.ts',
  'src/terrarkana/data/trama.ts',
  'src/terrarkana/data/voices.ts',
  'src/terrarkana/data/protagonists.ts',
  'src/terrarkana/data/items.ts',
  'src/terrarkana/components/KeypadModal.tsx',
  'src/terrarkana/components/TorreModal.tsx',
  'src/terrarkana/components/FinaleSequenceModal.tsx',
  'src/terrarkana/components/consoles/index.ts',
  'src/terrarkana/components/consoles/SteleDigitsConsole.tsx',
  'src/terrarkana/components/consoles/AnalogDialConsole.tsx',
  'src/terrarkana/components/consoles/ChalkboardTilesConsole.tsx',
  'src/terrarkana/components/consoles/CombinationLockConsole.tsx',
  'src/terrarkana/components/consoles/ParchmentKeypadConsole.tsx',
  'src/terrarkana/components/DiaryModal.tsx',
  'src/generators/curriculumUpdate7Generators.ts',
  'argomenti.json',
  'public/sw.js',
  'public/manifest.webmanifest',
  'index.html',
];
for (const rel of filesToCheck) {
  const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `Trovato nome vietato in ${rel}`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `Trovato termine vietato in ${rel}`);
}

// Verifica assenza di lampeggio segnaposto finché il manifest non è pronto o lo sprite è in cache
const eldrinObj = PLACES[0].viewpoints[0].objects.find((o) => o.characterId === 'eldrin');
assert.ok(eldrinObj, 'Deve esistere Eldrin nella scena iniziale');
const pendingManifestReg = buildInteractiveObject(
  eldrinObj!,
  'courtyard_stone',
  new Set(),
  undefined,
  'default',
  4,
  undefined,
  PLACES[0].id,
  false
);
const pendingBillboard = pendingManifestReg.group.getObjectByName(`billboard_${eldrinObj!.id}`);
assert.ok(pendingBillboard, 'Deve esistere il gruppo billboard');
assert.equal(pendingBillboard!.children[0].visible, false, 'Nessun segnaposto visibile prima del manifest');

const missingSpriteReg = buildInteractiveObject(
  {
    id: 'missing_npc_test',
    name: 'Personaggio Test',
    description: 'Personaggio senza file sprite.',
    kind: 'sprite_character',
    spritePath: 'assets/sprites/npc_inesistente_test.png',
    position: [0, 0, 0],
  },
  'courtyard_stone',
  new Set(['eldrin.png']),
  undefined,
  'default',
  4,
  undefined,
  PLACES[0].id,
  true
);
const missingBillboard = missingSpriteReg.group.getObjectByName('billboard_missing_npc_test');
assert.equal(missingBillboard!.children[0].visible, true, 'Personaggio senza PNG mostra il segnaposto');

// Verifica Ismara al Ponte dei Multipli, scalinate per tema paesaggistico, ali muri/siepi e sentieri continui
const pontePlace = PLACES.find((p) => p.id === 'ponte_multipli');
assert.ok(pontePlace, 'Deve esistere ponte_multipli');
const ismaraObj = pontePlace!.viewpoints[0].objects.find((o) => o.characterId === 'ismara');
assert.ok(ismaraObj, 'Ismara deve comparire vicino al Ponte dei Multipli');
assert.ok(Math.abs(ismaraObj!.position[0]) >= 3.0, 'Ismara non deve stare al centro della scena');
assert.equal(ismaraObj!.spritePath, 'assets/sprites/ismara.png');
assert.ok(CHARACTER_DIALOGUES.ismara, 'Manca il dialogo di Ismara');

const boscoPlace = PLACES.find((p) => p.id === 'bosco_pietre_incise');
const boscoStair = boscoPlace?.viewpoints
  .flatMap((vp) => vp.exits)
  .find((ex) => ex.id === 'portale_ponte_multipli');
assert.ok(boscoStair && boscoStair.position[2] <= -5.2, 'La scalinata del Bosco deve partire dal sentiero verso il bordo');

const forestSteps = buildInteractiveExit(boscoStair!, 'forest_grove', 'bosco_pietre_incise');
assert.ok(forestSteps.group.getObjectByName('steps_forest_earth_roots'));
assert.ok(forestSteps.group.getObjectByName('exit_contact_shadow'));

const cliffSteps = buildInteractiveExit(
  {
    id: 'test_cliff_steps',
    label: 'Falesia',
    description: 'Passerella.',
    targetViewpointId: 'vp_a',
    style: 'steps',
    position: [5.0, 0, -1.5],
  },
  'cliff_overlook',
  'scogliera_segnali'
);
assert.ok(cliffSteps.group.getObjectByName('steps_cliff_wood_rope'));

const templeSteps = buildInteractiveExit(
  {
    id: 'test_temple_steps',
    label: 'Altare',
    description: 'Scalinata in pietra.',
    targetViewpointId: 'vp_a',
    style: 'steps',
    position: [6.0, 0, -1.2],
  },
  'courtyard_stone',
  'sanctuarium_numerorum'
);
assert.ok(templeSteps.group.getObjectByName('steps_temple_stone'));

const archExit = buildInteractiveExit(
  {
    id: 'test_arch',
    label: 'Arco',
    description: 'Arco integrato.',
    targetViewpointId: 'vp_b',
    style: 'arch',
    position: [-5.5, 0, -1.2],
  },
  'garden_arches',
  'giardino_santuari_chora'
);
assert.ok(archExit.group.getObjectByName('exit_integrated_flank_walls'));
assert.ok(archExit.group.getObjectByName('exit_contact_shadow'));

for (const pl of PLACES) {
  for (const vp of pl.viewpoints) {
    const pathRes = buildViewpointExitPaths(pl.id, vp.id, pl.environmentTheme, vp.objects, vp.exits);
    assert.equal(pathRes.pathCount, vp.exits.length, `Ogni uscita in ${pl.id}/${vp.id} deve avere un percorso visibile`);
  }
}

// AGGIORNAMENTO 3 (Terrarkana): 12 giochi Chora completi (10x8=80 prove ciascuno), stato/percentuale, suggerimenti per livello e persistenza bozze
assert.equal(CHORA_LEVELS_PER_GAME, 10);
assert.equal(CHORA_STAGES_PER_LEVEL, 8);
assert.equal(CHORA_TOTAL_STAGES_PER_GAME, 80);

const choraStageBuilders = [
  { id: 'sequenze', build: buildSequenceCampaignStage },
  { id: 'matrici', build: buildMatrixCampaignStage },
  { id: 'equazioni', build: buildVisualEquationCampaignStage },
  { id: 'bilancia', build: buildBalanceCampaignStage },
  { id: 'quadrati', build: buildMagicSquareCampaignStage },
  { id: 'fiammiferi', build: buildMatchstickCampaignStage },
  { id: 'codice', build: buildSecretCodeCampaignStage },
  { id: 'sudoku', build: buildSudokuCampaignStage },
  { id: 'pixelarium', build: buildNonogramCampaignStage },
  { id: 'tangram', build: buildTangramCampaignStage },
  { id: 'cinque_case', build: buildFiveHousesCampaignStage },
  { id: 'labirinto', build: buildGridMazeStage },
] as const;

for (const entry of choraStageBuilders) {
  const meta = CHORA_GAMES[entry.id];
  assert.ok(meta, `Manca ChoraGameMeta per ${entry.id}`);
  for (const lvl of [1, 2, 3] as const) {
    const hint = meta.hintsByDifficulty[lvl];
    assert.ok(hint?.characterId && hint?.characterName && hint?.text.trim().length > 15, `${entry.id} manca hint livello ${lvl}`);
  }
  for (let level = 1; level <= CHORA_LEVELS_PER_GAME; level++) {
    for (let stage = 1; stage <= CHORA_STAGES_PER_LEVEL; stage++) {
      const stageData = entry.build(level, stage);
      assert.ok(stageData && typeof stageData === 'object', `${entry.id} L${level}-P${stage} non valido`);
    }
  }
}

// Verifica Nucleo (6) + Approfondimenti (2) + suggerimenti L1/L2/L3 + dialoghi consigli per tutti i 9 luoghi principali
for (const pl of mainPlaces) {
  const deck = getPlaceExerciseDeck(pl.id, pl.adventureId);
  const nucleo = deck.filter((s) => s.sectionKind === 'nucleo');
  const approfondimenti = deck.filter((s) => s.sectionKind === 'approfondimento');
  assert.equal(nucleo.length, 6, `${pl.id} deve avere 6 prove di nucleo`);
  assert.equal(approfondimenti.length, 2, `${pl.id} deve avere 2 prove di approfondimento`);

  const placeHints = getPlaceHintsByDifficulty(pl.id);
  const guide = PLACE_GUIDE_CHARACTERS[pl.id];
  assert.ok(guide, `Manca guida personaggio per ${pl.id}`);
  for (const lvl of [1, 2, 3] as const) {
    assert.equal(placeHints[lvl].characterId, guide.characterId);
    assert.ok(placeHints[lvl].text.trim().length > 15);
  }
  const dlg = CHARACTER_DIALOGUES[guide.characterId];
  assert.ok(dlg?.nodes['consigli_prove'], `${guide.characterId} deve offrire consigli per livello nel dialogo`);
}

for (const puzzle of Object.values(MAP_PUZZLES)) {
  const pHints = getPuzzleHintsByDifficulty(puzzle);
  for (const lvl of [1, 2, 3] as const) {
    assert.ok(pHints[lvl].characterName.length > 0 && pHints[lvl].text.trim().length > 10);
  }
}

// Persistenza completa Chora (stato, percentuale, bozza per livello/prova, hint e ricaricamento + slot)
const u3Store = new Map<string, string>();
(globalThis as unknown as { window?: unknown }).window = {
  localStorage: {
    getItem: (k: string) => u3Store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      u3Store.set(k, v);
    },
  },
};

let u3Save = createInitialSaveData();
assert.equal(getChoraGameProgressSummary('sequenze', u3Save.choraProgress.sequenze).status, 'non_iniziato');
assert.equal(getChoraGameProgressSummary('sequenze', u3Save.choraProgress.sequenze).percent, 0);

u3Save = updateChoraGameLocation(u3Save, 'sequenze', 2, 3);
u3Save = saveChoraStageDraft(u3Save, 'sequenze', 2, 3, { placed: [14] });
u3Save = updateChoraHintState(u3Save, 'sequenze', true, 2);
u3Save = updateExercisePlaceMeta(u3Save, 'sanctuarium_numerorum', {
  activeSlotIndex: 6,
  hintOpened: true,
  selectedHintLevel: 3,
});
u3Save = saveExerciseDraft(u3Save, 'sanctuarium_numerorum', 6, '42');
u3Save = saveToSlot(u3Save, 'slot2');
saveTerrarkanaSave(u3Save);

const u3Reloaded = loadTerrarkanaSave();
const seqSummaryPartial = getChoraGameProgressSummary('sequenze', u3Reloaded.choraProgress.sequenze);
assert.equal(seqSummaryPartial.status, 'in_corso');
assert.equal(seqSummaryPartial.activeLevelNumber, 2);
assert.equal(seqSummaryPartial.activeStageNumber, 4);
assert.deepEqual(u3Reloaded.choraProgress.sequenze?.stageDrafts?.['2:3'], { placed: [14] });
assert.equal(u3Reloaded.choraProgress.sequenze?.selectedHintLevel, 2);
assert.equal(u3Reloaded.exerciseMetaByPlace['sanctuarium_numerorum']?.activeSlotIndex, 6);
assert.equal(u3Reloaded.exerciseMetaByPlace['sanctuarium_numerorum']?.selectedHintLevel, 3);
assert.equal(u3Reloaded.exerciseDrafts['sanctuarium_numerorum::6'], '42');

const u3SlotRestored = loadFromSlot({ ...createInitialSaveData(), slots: u3Reloaded.slots }, 'slot2');
assert.deepEqual(u3SlotRestored.choraProgress.sequenze?.stageDrafts?.['2:3'], { placed: [14] });
assert.equal(u3SlotRestored.exerciseMetaByPlace['sanctuarium_numerorum']?.activeSlotIndex, 6);

// Completa tutte le 80 prove di un gioco della Chora -> 100%, 10/10 livelli, status completato
for (let lvl = 1; lvl <= CHORA_LEVELS_PER_GAME; lvl++) {
  for (let st = 0; st < CHORA_STAGES_PER_LEVEL; st++) {
    u3Save = recordChoraStageSolved(u3Save, 'sequenze', lvl, st);
  }
}
const seqSummaryDone = getChoraGameProgressSummary('sequenze', u3Save.choraProgress.sequenze);
assert.equal(seqSummaryDone.completedStages, 80);
assert.equal(seqSummaryDone.completedLevels, 10);
assert.equal(seqSummaryDone.percent, 100);
assert.equal(seqSummaryDone.status, 'completato');
assert.equal(u3Save.choraProgress.sequenze?.stageDrafts, undefined);

const numPartialProgress = getPlaceExerciseProgress(
  'sanctuarium_numerorum',
  'numeralia',
  u3Reloaded.exerciseProgressByPlace['sanctuarium_numerorum'],
  true
);
assert.equal(numPartialProgress.status, 'in_corso');
assert.equal(numPartialProgress.nucleoTotal, 6);
assert.equal(numPartialProgress.approfondimentiTotal, 2);

// AGGIORNAMENTO 4 (Terrarkana): Trasformazione 3D luoghi risolti, oggetti/frammenti da approfondimenti, Frammenti Trama + Finale, sblocco santuari Chora
const u4Store = new Map<string, string>();
(globalThis as unknown as { window?: unknown }).window = {
  localStorage: {
    getItem: (k: string) => u4Store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      u4Store.set(k, v);
    },
  },
};

let u4Save = createInitialSaveData();
for (const pid of mainPlaces.map((p) => p.id)) {
  const eff = getPlaceCompletionEffect(pid);
  assert.ok(eff && eff.worldChangeSummary.length > 10 && eff.completionQuote.length > 10, `Manca effetto completamento per ${pid}`);
}

// Nucleo completo Sanctuarium (slot 0..5) -> newlyCompletedNucleo, flag nucleo_completato_sanctuarium_numerorum
for (let s = 0; s < 5; s++) {
  const res = completePlaceExerciseSlot(u4Save, 'sanctuarium_numerorum', s, 'numeralia', 'Sanctuarium Numerorum');
  u4Save = res.nextSave;
  assert.equal(res.newlyCompletedNucleo, false);
}
const nucleoDoneRes = completePlaceExerciseSlot(u4Save, 'sanctuarium_numerorum', 5, 'numeralia', 'Sanctuarium Numerorum');
u4Save = nucleoDoneRes.nextSave;
assert.equal(nucleoDoneRes.newlyCompletedNucleo, true);
assert.equal(
  isPlaceNucleoCompleted(
    'sanctuarium_numerorum',
    'numeralia',
    u4Save.exerciseProgressByPlace['sanctuarium_numerorum'],
    u4Save.storyFlags
  ),
  true
);

// Approfondimento (slot 6) -> oggetto nell'inventario + frammento di storia nel Diario + persistenza
const appRes = completePlaceExerciseSlot(u4Save, 'sanctuarium_numerorum', 6, 'numeralia', 'Sanctuarium Numerorum');
u4Save = appRes.nextSave;
assert.equal(appRes.newlyGrantedApprofondimentoItemId, 'frammento_sanctuarium');
assert.ok(u4Save.inventoryItems.includes('frammento_sanctuarium'));
assert.ok(appRes.newlyAddedStoryFragment && u4Save.storyFragments.includes(appRes.newlyAddedStoryFragment));

saveTerrarkanaSave(u4Save);
const u4Reloaded = loadTerrarkanaSave();
assert.ok(u4Reloaded.inventoryItems.includes('frammento_sanctuarium'));
assert.ok(u4Reloaded.storyFragments.length >= 1);

// Completa gli altri due luoghi di Numeralia -> newlyCompletedAdventureId = 'numeralia' + Frammento Trama di Eldrin
for (const pid of ['bosco_pietre_incise', 'ponte_multipli']) {
  for (let s = 0; s < 6; s++) {
    const r = completePlaceExerciseSlot(u4Save, pid, s, 'numeralia', pid);
    u4Save = r.nextSave;
    if (pid === 'ponte_multipli' && s === 5) {
      assert.equal(r.newlyCompletedAdventureId, 'numeralia');
    }
  }
}
assert.equal(
  isAdventureNucleoCompleted('numeralia', u4Save.exerciseProgressByPlace, u4Save.storyFlags),
  true
);
const tramaOne = getTramaProgress(u4Save.inventoryItems, u4Save.storyFlags);
assert.equal(tramaOne.collectedCount, 1);
assert.ok(tramaOne.activeFragmentIds.includes('trama_frammento_numeralia'));

// Completa anche Arithmos e Enigmora -> Torre pronta per la Sequenza Finale
for (const advId of ['arithmos', 'enigmora'] as const) {
  for (const pid of ADVENTURE_MAIN_PLACE_IDS[advId]) {
    for (let s = 0; s < 6; s++) {
      u4Save = completePlaceExerciseSlot(u4Save, pid, s, advId, pid).nextSave;
    }
  }
}
const tramaAll = getTramaProgress(u4Save.inventoryItems, u4Save.storyFlags);
assert.equal(tramaAll.collectedCount, 3);
assert.equal(tramaAll.allCollected, true);
assert.deepEqual(
  TRAMA_NODES.map((n) => n.keeperName),
  ['Eldrin', 'Ilde', 'Aurelia']
);
assert.ok(FINALE_SEQUENCE_BEATS.length >= 4);

// Architettura 3D: verifica differenza visibile prima/dopo completamento (Agorà, Ponte, Santuario Chora)
const agoraSpec = PLACE_VISUAL_SPECS['agora_rapporti'];
const agoraIncomplete = buildPlaceIdentityArchitecture(agoraSpec, 4, false);
const agoraComplete = buildPlaceIdentityArchitecture(agoraSpec, 4, true);
assert.equal(Boolean(agoraIncomplete.group.getObjectByName('completion_fountain_jet')), false);
assert.equal(Boolean(agoraComplete.group.getObjectByName('completion_fountain_jet')), true);

const ponteSpec = PLACE_VISUAL_SPECS['ponte_multipli'];
const ponteIncomplete = buildPlaceIdentityArchitecture(ponteSpec, 4, false);
const ponteComplete = buildPlaceIdentityArchitecture(ponteSpec, 4, true);
assert.notEqual(
  ponteIncomplete.group.getObjectByName('ponte_keystone_arch')!.rotation.z,
  0
);
assert.equal(ponteComplete.group.getObjectByName('ponte_keystone_arch')!.rotation.z, 0);

const seqSpec = PLACE_VISUAL_SPECS['santuario_sequenze'];
const seqIncomplete = buildPlaceIdentityArchitecture(seqSpec, 4, false);
const seqComplete = buildPlaceIdentityArchitecture(seqSpec, 4, true);
assert.equal(Boolean(seqIncomplete.group.getObjectByName('completion_sanctuary_portal_glow')), false);
assert.equal(Boolean(seqComplete.group.getObjectByName('completion_sanctuary_portal_glow')), true);

// Chora: prima prova risolta cambia stato santuario e sblocca santuario successivo; portali 2..12 richiedono flag
assert.equal(CHORA_SANCTUARY_ORDER.length, 12);
u4Save = recordChoraStageSolved(u4Save, 'sequenze', 1, 0);
assert.equal(Boolean(u4Save.storyFlags[getChoraCompletedFlag('sequenze')]), true);
assert.equal(Boolean(u4Save.storyFlags[getChoraUnlockFlag('matrici')]), true);
assert.equal(
  isChoraSanctuaryCompleted('sequenze', u4Save.choraProgress.sequenze, u4Save.solvedPuzzleIds, u4Save.storyFlags),
  true
);
assert.ok(getChoraCompletionFeedback('sequenze').worldChangeSummary.includes('Tempio delle Matrici'));

const choraPortals = PLACES.flatMap((p) => p.viewpoints.flatMap((v) => v.exits));
const seqPortal = choraPortals.find((ex) => ex.id === 'portale_santuario_sequenze');
assert.equal(seqPortal?.requiresStoryFlag, undefined);
for (const gameId of CHORA_SANCTUARY_ORDER.slice(1)) {
  const portal = choraPortals.find((ex) => ex.id === `portale_santuario_${gameId}`);
  assert.equal(
    portal?.requiresStoryFlag,
    getChoraUnlockFlag(gameId),
    `Il portale di ${gameId} deve sbloccarsi al completamento del santuario precedente`
  );
}

delete (globalThis as unknown as { window?: unknown }).window;

// AGGIORNAMENTO 5 (Terrarkana): Ombre direzionali, ombre di contatto, AO, geometrie/colori imperfetti
{
  const agoraArch = buildPlaceIdentityArchitecture(PLACE_VISUAL_SPECS['agora_rapporti'], 4, false);
  let aoCount = 0;
  let moistureCount = 0;
  let mossCount = 0;
  let chipCount = 0;
  let dirtCount = 0;
  const colWidths = new Set<number>();

  agoraArch.group.traverse((obj) => {
    if (obj.userData.isAo) aoCount += 1;
    if (obj.name === 'moisture_stain_patch') moistureCount += 1;
    if (obj.name === 'basal_moss_tuft' || obj.name === 'moss_patch') mossCount += 1;
    if (obj.name === 'chipped_corner_stone') chipCount += 1;
    if (obj.name === 'crevice_dirt_strip') dirtCount += 1;
    if (obj.name === 'column_drum') {
      const m = obj as unknown as { geometry?: { parameters?: { radiusTop?: number } } };
      if (m.geometry?.parameters?.radiusTop) {
        colWidths.add(Number(m.geometry.parameters.radiusTop.toFixed(4)));
      }
    }
  });
  assert.ok(aoCount >= 4, `L'Agorà deve avere almeno 4 fasce AO (trovate ${aoCount})`);
  assert.ok(moistureCount >= 1, 'Devono esserci macchie di umidità sulle pareti');
  assert.ok(mossCount >= 1, 'Deve esserci muschio alla base');
  assert.ok(chipCount >= 1 || dirtCount >= 1, 'Devono esserci scheggiature o sporco nelle fessure');
  assert.ok(agoraArch.extraDetailMeshes.length > 0, 'extraDetailMeshes popolato per scaling FPS < 30');
  assert.ok(colWidths.size >= 2, `Le colonne devono avere piccole variazioni di diametro (trovate ${colWidths.size})`);

  // Albero con ombra di contatto a terra
  const testTree = buildOrganicTree('wind_cypress', 'test_tree_u5', 0x265836);
  assert.ok(
    Boolean(testTree.getObjectByName('tree_contact_shadow')),
    'Ogni albero deve avere tree_contact_shadow'
  );

  // Oggetti interattivi (personaggio sprite + compositi 3D) con ombra di contatto e ombre direzionali
  const u5Char = buildInteractiveObject(
    {
      id: 'npc_u5',
      kind: 'sprite_character',
      name: 'Nereo',
      description: 'Test',
      position: [0, 0, 0],
      spritePath: 'assets/sprites/nereo.png',
    },
    'harbor_pier',
    new Set()
  );
  assert.ok(Boolean(u5Char.group.getObjectByName('object_contact_shadow')));

  for (const variant of ['runic_stele', 'stone_slab', 'chalkboard', 'chess_table', 'combination_door'] as const) {
    const comp = buildInteractiveObject(
      {
        id: `obj_${variant}`,
        kind: 'object',
        name: variant,
        description: variant,
        position: [0, 0, 0],
        meshVariant: variant,
      },
      'temple_terrace',
      new Set()
    );
    const cs = comp.group.getObjectByName('object_contact_shadow');
    assert.ok(Boolean(cs), `${variant} deve avere object_contact_shadow`);
    assert.equal(cs?.userData.noShadowCast, true);

    let casterCount = 0;
    comp.group.traverse((ch) => {
      const m = ch as unknown as { isMesh?: boolean; castShadow?: boolean; userData: Record<string, unknown> };
      if (m.isMesh && m.castShadow && !m.userData.noShadowCast) casterCount += 1;
    });
    assert.ok(casterCount >= 2, `${variant} deve proiettare ombre direzionali`);
  }

  // Uscite con AO, ombre di contatto e ombre direzionali
  for (const style of ['arch', 'steps', 'boat', 'path'] as const) {
    const ex = buildInteractiveExit(
      {
        id: `ex_${style}`,
        label: style,
        description: style,
        style,
        position: [0, 0, 0],
        targetViewpointId: 'v2',
      },
      'garden_arches',
      'sanctuarium_numerorum'
    );
    assert.ok(Boolean(ex.group.getObjectByName('exit_contact_shadow')));
  }

  // Prop di contorno con inclinazioni naturali e ombre di contatto
  const propsRes = buildViewpointAmbientProps(
    'sanctuarium_numerorum',
    'entrata',
    'temple_terrace',
    [0, 3.2, 8.2],
    [],
    [],
    24
  );
  let tiltedCount = 0;
  let propShadowCount = 0;
  for (const child of propsRes.group.children) {
    if (Math.abs(child.rotation.x) > 0.0001 || Math.abs(child.rotation.z) > 0.0001) {
      tiltedCount += 1;
    }
    if (child.getObjectByName('prop_contact_shadow')) {
      propShadowCount += 1;
    }
  }
  assert.ok(tiltedCount >= 12, `I prop poggiati devono avere piccole inclinazioni (trovati ${tiltedCount})`);
  assert.equal(propShadowCount, propsRes.propCount, 'Ogni prop di contorno deve avere prop_contact_shadow');
}

// AGGIORNAMENTO 6 (Terrarkana): Voci dei personaggi (unicità, preferenze dispositivo, priorità principali/secondari, età, blocco e fallback senza italiano)
{
  const uniqueVoiceIds = new Set<string>();
  const uniquePitchRates = new Set<string>();
  const uniquePitches = new Set<number>();

  assert.equal(CHARACTER_VOICE_LIST.length, 17, 'Tutti i 17 profili (13 principali + 3 Preludio + Narratore) devono avere un profilo vocale nel file dati');
  for (const vp of CHARACTER_VOICE_LIST) {
    assert.ok(vp.voiceId, 'Ogni profilo vocale deve dichiarare voiceId');
    assert.ok(Array.isArray(vp.preferredVoices) && vp.preferredVoices.length >= 3, `${vp.voiceId} deve dichiarare l'ordine di preferenza voci`);
    uniqueVoiceIds.add(vp.voiceId!);
    uniquePitchRates.add(`${vp.pitch}:${vp.rate}`);
    uniquePitches.add(vp.pitch);
  }
  assert.equal(uniqueVoiceIds.size, 17);
  assert.equal(uniquePitchRates.size, 17, 'Ogni personaggio deve distinguersi per tono e velocità propri');
  assert.equal(uniquePitches.size, 17, 'Ogni personaggio deve avere un tono proprio distinto');

  // Coerenza tra istanze dello stesso personaggio
  assert.deepEqual(CHARACTER_DIALOGUES.pelagio.voiceProfile, CHARACTER_VOICE_PROFILES.pelagio);
  assert.deepEqual(CHARACTER_DIALOGUES.pelagio_sanctuarium.voiceProfile, CHARACTER_VOICE_PROFILES.pelagio);
  assert.deepEqual(CHARACTER_DIALOGUES.pelagio_chora_porto.voiceProfile, CHARACTER_VOICE_PROFILES.pelagio);
  assert.deepEqual(CHARACTER_DIALOGUES.nereo_sanctuarium.voiceProfile, CHARACTER_VOICE_PROFILES.nereo);
  assert.deepEqual(CHARACTER_DIALOGUES.pelagio_chora.voiceProfile, CHARACTER_VOICE_PROFILES.nereo);
  assert.deepEqual(CHARACTER_DIALOGUES.compagno_aren.voiceProfile, PROTAGONISTS.aren.voiceProfile);
  assert.deepEqual(CHARACTER_DIALOGUES.compagna_nira.voiceProfile, PROTAGONISTS.nira.voiceProfile);
  assert.deepEqual(CHARACTER_DIALOGUES.aurel.voiceProfile, CHARACTER_VOICE_PROFILES.viandante_grigio);
  assert.equal(CHARACTER_DIALOGUES.aurel.portraitPath, 'assets/sprites/aurel_ritratto.png');
  assert.ok(CHARACTER_DIALOGUES.viandante_grigio.nodes.rivelazione_aurel, 'Manca nodo rivelazione_aurel');

  // Tabella valori predefiniti (tono, velocità): intervalli costanti da Eldrin (0.30) a Timo (1.30)
  // con velocità distinte e alternate (veloce / lenta) partendo da Eldrin (medio-alta: 1.02)
  const expectedDefaults: Record<string, [number, number]> = {
    eldrin: [0.30, 1.02],
    ermete: [0.36, 0.76],
    pelagio: [0.43, 1.05],
    nereo: [0.49, 0.82],
    viandante_grigio: [0.55, 1.07],
    archita: [0.61, 0.78],
    ipparco: [0.68, 1.09],
    callisto: [0.74, 0.84],
    donna_laodice: [0.80, 1.11],
    aurelia: [0.86, 0.80],
    aren: [0.93, 1.04],
    narratore: [0.99, 0.86],
    ismara: [1.05, 1.13],
    tessa: [1.11, 0.88],
    ilde: [1.18, 1.16],
    nira: [1.24, 0.90],
    timo: [1.30, 1.14],
  };
  const orderedProfiles = Object.entries(expectedDefaults).map(([charId, [expPitch, expRate]]) => {
    const profile = CHARACTER_VOICE_PROFILES[charId as keyof typeof CHARACTER_VOICE_PROFILES];
    assert.equal(profile.pitch, expPitch, `${charId} pitch predefinito atteso ${expPitch}`);
    assert.equal(profile.rate, expRate, `${charId} rate predefinito atteso ${expRate}`);
    return profile;
  });
  const uniqueRates = new Set(orderedProfiles.map((p) => p.rate));
  assert.equal(uniqueRates.size, orderedProfiles.length, 'Ogni voce deve avere velocità distinta');
  for (let i = 1; i < orderedProfiles.length; i++) {
    const pitchDiff = Number((orderedProfiles[i].pitch - orderedProfiles[i - 1].pitch).toFixed(2));
    assert.ok(pitchDiff >= 0.06 && pitchDiff <= 0.07, `Passo tono fuori intervallo: ${pitchDiff}`);
    assert.notEqual(
      orderedProfiles[i].rate >= 1.0,
      orderedProfiles[i - 1].rate >= 1.0,
      `Velocità non alternata tra ${orderedProfiles[i - 1].voiceId} e ${orderedProfiles[i].voiceId}`
    );
  }

  const makeMockVoice = (name: string, lang = 'it-IT'): SpeechSynthesisVoice =>
    ({
      name,
      lang,
      localService: false,
      default: false,
      voiceURI: `uri:${name}`,
    }) as unknown as SpeechSynthesisVoice;

  // Con 16 voci italiane installate: 16 assegnazioni tutte diverse rispettando l'ordine di preferenza
  const fullItalianDeviceVoices = [
    makeMockVoice('Microsoft Elsa Online (Natural) - Italian'),
    makeMockVoice('Microsoft Diego Online (Natural) - Italian'),
    makeMockVoice('Microsoft Luca Online (Natural) - Italian'),
    makeMockVoice('Microsoft Isabella Online (Natural) - Italian'),
    makeMockVoice('Microsoft Benigno Online (Natural) - Italian'),
    makeMockVoice('Microsoft Alice Online (Natural) - Italian'),
    makeMockVoice('Microsoft Silvia Online (Natural) - Italian'),
    makeMockVoice('Microsoft Federico Online (Natural) - Italian'),
    makeMockVoice('Microsoft Giulia Online (Natural) - Italian'),
    makeMockVoice('Microsoft Matteo Online (Natural) - Italian'),
    makeMockVoice('Microsoft Paolo Online (Natural) - Italian'),
    makeMockVoice('Microsoft Cosimo Online (Natural) - Italian'),
    makeMockVoice('Microsoft Gianni Online (Natural) - Italian'),
    makeMockVoice('Microsoft Caterina Online (Natural) - Italian'),
    makeMockVoice('Microsoft Sergio Online (Natural) - Italian'),
    makeMockVoice('Microsoft Vittoria Online (Natural) - Italian'),
    makeMockVoice('Microsoft Federica Online (Natural) - Italian'),
  ];
  const fullMap = assignVoicesToCharacters(fullItalianDeviceVoices, CHARACTER_VOICE_LIST);
  assert.equal(fullMap.size, 17);
  const assignedURIs = new Set(Array.from(fullMap.values()).map((v) => v.voiceURI));
  assert.equal(assignedURIs.size, 17, 'Con abbastanza voci italiane nessuna voce si ripete tra personaggi diversi');
  assert.ok(fullMap.get('eldrin')?.name.includes('Diego'));
  assert.ok(fullMap.get('nira')?.name.includes('Elsa'));
  assert.ok(fullMap.get('pelagio')?.name.includes('Luca'));
  assert.ok(fullMap.get('aurelia')?.name.includes('Isabella'));
  assert.ok(fullMap.get('ilde')?.name.includes('Alice'));
  assert.ok(fullMap.get('timo')?.name.includes('Giulia'));

  // Con meno voci dei personaggi (5 voci): principali restano distinti e solo i secondari condividono
  const fiveVoices = fullItalianDeviceVoices.slice(0, 5);
  const compactMap = assignVoicesToCharacters(fiveVoices, CHARACTER_VOICE_LIST);
  assert.equal(compactMap.size, 17);
  const topFivePrincipalURIs = new Set(
    (['nira', 'eldrin', 'pelagio', 'aurelia', 'viandante_grigio'] as const).map(
      (id) => compactMap.get(id)?.voiceURI
    )
  );
  assert.equal(topFivePrincipalURIs.size, 5, 'I primi 5 personaggi principali ricevono tutte e 5 le voci distinte');

  // Blocco a metà dialogo: una volta scelta la voce per la sessione non cambia anche se cambiano le voci di sistema
  const sessionLocks = new Map<string, SpeechSynthesisVoice>();
  const locked1 = resolveLockedVoiceForDialogue(
    sessionLocks,
    [makeMockVoice('Microsoft Elsa Desktop - Italian')],
    CHARACTER_VOICE_PROFILES.eldrin
  );
  const locked2 = resolveLockedVoiceForDialogue(
    sessionLocks,
    fullItalianDeviceVoices,
    CHARACTER_VOICE_PROFILES.eldrin
  );
  assert.equal(locked1?.voiceURI, 'uri:Microsoft Elsa Desktop - Italian');
  assert.equal(locked2?.voiceURI, locked1?.voiceURI, 'La voce non deve cambiare a metà dialogo');

  // Nessuna voce italiana installata -> null e false senza errori
  const englishOnly = [makeMockVoice('Google US English', 'en-US')];
  assert.equal(assignVoicesToCharacters(englishOnly, CHARACTER_VOICE_LIST).size, 0);
  assert.equal(resolveVoiceForCharacter(englishOnly, CHARACTER_VOICE_PROFILES.eldrin), null);
  unlockSpeechFromUserGesture();
  assert.equal(speakDialogueLine('Test senza voce italiana', CHARACTER_VOICE_PROFILES.eldrin, true), false);
  resetSpeechUnlockForTests();

  // Controlli di sicurezza sui limiti consentiti (pitch 0.20-1.30, rate 0.70-1.20)
  assert.equal(PRINCIPAL_VOICE_CHARACTERS.length, 9);
  for (const meta of PRINCIPAL_VOICE_CHARACTERS) {
    const p = CHARACTER_VOICE_PROFILES[meta.voiceId];
    assert.ok(p.pitch >= 0.20 && p.pitch <= 1.30, `${meta.voiceId} pitch ${p.pitch} fuori range 0.20-1.30`);
    assert.ok(p.rate >= 0.70 && p.rate <= 1.20, `${meta.voiceId} rate ${p.rate} fuori range 0.70-1.20`);
  }
  assert.equal(clampVoicePitch(0.05), 0.20);
  assert.equal(clampVoicePitch(2.4), 1.30);
  assert.equal(clampVoiceRate(0.2), 0.70);
  assert.equal(clampVoiceRate(1.9), 1.20);
  const clampedResolved = resolveEffectiveVoiceProfile(CHARACTER_VOICE_PROFILES.nira, {
    nira: { pitch: 9.0, rate: 0.1 },
  });
  assert.equal(clampedResolved.pitch, 1.30);
  assert.equal(clampedResolved.rate, 0.70);

  // Avviso solo se la velocità è troppo lenta (< 0.75) e rilevamento combinazioni duplicate
  assert.equal(isLowVoiceSetting(0.62, 0.72), true);
  assert.equal(isLowVoiceSetting(0.20, 1.00), false);
  assert.equal(isLowVoiceSetting(0.20, 0.96), false);
  assert.equal(isLowVoiceSetting(0.60, 0.74), true);
  assert.equal(isLowVoiceSetting(0.60, 0.75), false);
  // Nereo deve ricevere una voce maschile anche quando ci sono poche voci italiane
  assert.ok(
    /diego|luca|benigno/i.test(compactMap.get('nereo')?.name ?? ''),
    `Nereo deve ricevere una voce maschile, trovata: ${compactMap.get('nereo')?.name}`
  );
  assert.equal(findDuplicateVoiceCombinations({}).length, 0);
  const dupGroups = findDuplicateVoiceCombinations({
    nira: { pitch: 1.30, rate: 1.14 },
  });
  assert.equal(dupGroups.length, 1);
  assert.deepEqual(dupGroups[0].sort(), ['nira', 'timo']);

  // Ordinamento voci naturali/online in testa + avviso poche voci
  const mixedVoices = [
    { ...makeMockVoice('Microsoft Elsa Desktop - Italian'), localService: true },
    { ...makeMockVoice('Microsoft Diego Online (Natural) - Italian'), localService: false },
  ] as unknown as SpeechSynthesisVoice[];
  const sortedMixed = getSortedItalianVoices(mixedVoices);
  assert.equal(sortedMixed[0].name, 'Microsoft Diego Online (Natural) - Italian');
  const statusFew = getPrincipalVoiceStatus(mixedVoices);
  assert.equal(statusFew.hasSharedVoices, true);
  assert.equal(statusFew.warningMessage, FEW_VOICES_WARNING_MESSAGE);

  const statusFull = getPrincipalVoiceStatus(fullItalianDeviceVoices);
  assert.equal(statusFull.hasSharedVoices, false);
  assert.equal(statusFull.warningMessage, null);

  // Override esplicito utente rispettato nell'assegnazione e salvato nello storage
  const overridden = assignVoicesToCharacters(fullItalianDeviceVoices, CHARACTER_VOICE_LIST, {
    eldrin: 'uri:Microsoft Gianni Online (Natural) - Italian',
  });
  assert.equal(overridden.get('eldrin')?.name, 'Microsoft Gianni Online (Natural) - Italian');

  const voiceStore = new Map<string, string>();
  (globalThis as unknown as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => voiceStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        voiceStore.set(k, v);
      },
    },
  };
  let vSave = createInitialSaveData();
  vSave = updateTerrarkanaSettings(vSave, {
    characterVoiceAssignments: {
      eldrin: 'uri:Microsoft Gianni Online (Natural) - Italian',
    },
    characterVoiceTuning: {
      nira: { pitch: 1.5, rate: 0.6 },
      timo: { pitch: 1.25, rate: 1.1 },
    },
  });
  saveTerrarkanaSave(vSave);
  const vReloaded = loadTerrarkanaSave();
  assert.equal(
    vReloaded.settings.characterVoiceAssignments?.eldrin,
    'uri:Microsoft Gianni Online (Natural) - Italian'
  );
  assert.equal(vReloaded.settings.characterVoiceTuning?.nira?.pitch, 1.30);
  assert.equal(vReloaded.settings.characterVoiceTuning?.nira?.rate, 0.70);
  assert.equal(vReloaded.settings.characterVoiceTuning?.timo?.pitch, 1.25);
  assert.equal(vReloaded.settings.characterVoiceTuning?.timo?.rate, 1.1);
  delete (globalThis as unknown as { window?: unknown }).window;
}

// FASE 2: Verifica Preludio (porto/scogliera, una sola frazione 3/5, test d'ingresso e frammento diario)
{
  assert.equal(PRELUDIO_STAGES.length, 4);
  const fractionStages = PRELUDIO_STAGES.filter((s) => s.consoleType === 'fraction_pie');
  assert.equal(fractionStages.length, 1, 'Il Preludio deve contenere una sola frazione');
  assert.equal(fractionStages[0].consoleConfig.totalSlices, 5);
  assert.equal(fractionStages[0].expectedAnswer, '3/5');
  assert.equal(PRELUDIO_ENTRY_TEST.length, 3);
  assert.equal(checkPreludioAnswer('2,6', '2.6'), true);
  assert.equal(checkPreludioAnswer('24', '24'), true);
  assert.equal(checkPreludioAnswer('3/5', '3/5'), true);
  assert.equal(checkPreludioAnswer('3/5', '2/5'), false);

  const baseSave = createInitialSaveData();
  const baseKeys = Object.keys(baseSave).sort();
  const doneByPlay = applyPreludioCompletion(baseSave, false);
  assert.deepEqual(Object.keys(doneByPlay).sort(), baseKeys, 'Nessuna modifica allo schema di salvataggio');
  assert.equal(doneByPlay.storyFlags[PRELUDIO_COMPLETED_FLAG], true);
  assert.equal(doneByPlay.storyFlags[PRELUDIO_SKIPPED_FLAG], undefined);
  assert.ok(doneByPlay.storyFragments.includes(PRELUDIO_DIARY_FRAGMENT));

  const doneByTest = applyPreludioCompletion(baseSave, true);
  assert.equal(doneByTest.storyFlags[PRELUDIO_COMPLETED_FLAG], true);
  assert.equal(doneByTest.storyFlags[PRELUDIO_SKIPPED_FLAG], true);
  assert.ok(doneByTest.inventoryItems.includes('chiave_marea_chora'));
  assert.ok(doneByTest.inventoryItems.includes('chiave_ferro_bosco'));
  assert.ok(doneByTest.inventoryItems.includes('cristallo_trama_numeralia'));
}

// FASE 3: Suggerimenti dei personaggi scritti nei dati del luogo (Spinta, Indizio, Soluzione guidata)
{
  for (const pl of mainPlaces) {
    assert.ok(pl.characterHints, `Il luogo ${pl.id} deve definire characterHints nel proprio file dati`);
    const hints = getPlaceHintsByDifficulty(pl.id);
    assert.equal(hints[1].tier, 'spinta');
    assert.ok(hints[1].text.endsWith('?'), `La spinta di ${pl.id} deve essere una domanda che orienta`);
    assert.equal(hints[2].tier, 'indizio');
    assert.equal(hints[3].tier, 'soluzione_guidata');
  }

  const eldrinHints = getPlaceHintsByDifficulty('sanctuarium_numerorum');
  assert.match(`${eldrinHints[1].text} ${eldrinHints[2].text}`, /mappa|carta|rotta/i);

  const ismaraHints = getPlaceHintsByDifficulty('ponte_multipli');
  assert.match(`${ismaraHints[1].text} ${ismaraHints[2].text}`, /multipl/i);

  const ildeHints = getPlaceHintsByDifficulty('agora_rapporti');
  assert.match(`${ildeHints[1].text} ${ildeHints[2].text}`, /rapporto|proporzione|parametro/i);

  const timoHints = getPlaceHintsByDifficulty('osservatorio_trama');
  assert.match(`${timoHints[1].text} ${timoHints[2].text}`, /ehi|calma|pezzetto/i);

  for (const st of PRELUDIO_STAGES) {
    assert.equal(st.hints[1].tier, 'spinta');
    assert.ok(st.hints[1].text.endsWith('?'));
    assert.equal(st.hints[2].tier, 'indizio');
    assert.equal(st.hints[3].tier, 'soluzione_guidata');
  }
}

// FASE 4: Modalità Verifica (docente) — elenco completo, stato, risposta, Completa e Reset isolato
{
  const initial = createInitialSaveData();
  const entries = buildVerificationEntries(initial);
  assert.equal(entries.length, 97, 'Catalogo verifica: 4 Preludio + 9 enigmi + 72 esercizi + 12 Chora');
  for (const e of entries) {
    assert.ok(['funzionante', 'bloccato', 'non_implementato'].includes(e.status));
    assert.ok(e.interactionLabel.length > 0);
    assert.ok(e.correctAnswer.trim().length > 0, `Risposta mancante su ${e.id}`);
  }

  let s = completeVerificationEntry(initial, 'puzzle:puzzle_mappa_numeralia');
  s = completeVerificationEntry(s, 'puzzle:puzzle_mappa_arithmos');
  s = completeVerificationEntry(s, 'exercise:sanctuarium_numerorum:0');
  s = completeVerificationEntry(s, 'exercise:sanctuarium_numerorum:1');
  assert.ok(s.solvedPuzzleIds.includes('puzzle_mappa_numeralia'));
  assert.ok(s.solvedPuzzleIds.includes('puzzle_mappa_arithmos'));

  // Reset isolato di un solo enigma e di una sola prova
  s = resetVerificationEntry(s, 'puzzle:puzzle_mappa_numeralia');
  assert.equal(s.solvedPuzzleIds.includes('puzzle_mappa_numeralia'), false);
  assert.equal(s.solvedPuzzleIds.includes('puzzle_mappa_arithmos'), true, 'Reset deve toccare un solo gioco');

  s = resetVerificationEntry(s, 'exercise:sanctuarium_numerorum:0');
  assert.deepEqual(s.exerciseProgressByPlace['sanctuarium_numerorum'], [1], 'Reset deve azzerare solo la singola prova');

  // Completa + Reset Chora isolato
  s = completeVerificationEntry(s, 'chora:sequenze');
  assert.equal(s.storyFlags[getChoraCompletedFlag('sequenze')], true);
  s = resetVerificationEntry(s, 'chora:sequenze');
  assert.equal(s.storyFlags[getChoraCompletedFlag('sequenze')], undefined);
  assert.equal(s.choraProgress['sequenze'], undefined);

  // Schema invariato
  assert.deepEqual(Object.keys(s).sort(), Object.keys(initial).sort());
}

console.log('Terrarkana Updates 1-7 + Updates 3-6 tests passed!');
