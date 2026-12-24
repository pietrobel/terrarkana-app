import assert from 'node:assert/strict';
import {
  getPlaceCompletionEffect,
  getPlaceExerciseDeck,
  getPlaceExerciseProgress,
  getPlaceHintsByDifficulty,
} from '../data/curriculumRegistry.ts';
import {
  LUMENIA_FINALE_ITEM_IDS,
  LUMENIA_FINALE_UNLOCKED_FLAG,
  PRELUDIO_ALL_PLACE_IDS,
  PRELUDIO_COMPLETED_FLAG,
  PRELUDIO_CORE_PLACE_IDS,
  PRELUDIO_OPTIONAL_PLACE_IDS,
  PRELUDIO_PLACE_SPECS,
  applyLumeniaFinale,
  isPreludioFinaleUnlocked,
} from '../data/preludio.ts';
import { CHARACTER_VOICE_PROFILES } from '../data/voices.ts';
import { getPlaceSheet } from '../data/places/index.ts';
import {
  completePlaceExerciseSlot,
  createInitialSaveData,
  getInventoryItemsForAdventure,
} from '../storage.ts';

const FORBIDDEN_TERMS = [
  'prima media',
  'seconda media',
  'terza media',
  'quinta elementare',
  'classe',
  'classi',
];

function runLumeniaTests(): void {
  // 1. Struttura prove: 4 core x 8 prove, 2 opzionali x 6 prove, soglia 70% (6/8 e 5/6)
  for (const placeId of PRELUDIO_CORE_PLACE_IDS) {
    const deck = getPlaceExerciseDeck(placeId, 'preludio');
    assert.equal(deck.length, 8, `${placeId} deve avere 8 prove`);
    const sheet = getPlaceSheet(placeId);
    const exObj = sheet.viewpoints
      .flatMap((vp) => vp.objects)
      .find((o) => o.exercisePlaceId === placeId);
    assert.ok(exObj, `${placeId} deve avere un oggetto 3D con exercisePlaceId`);
    const hints = getPlaceHintsByDifficulty(placeId);
    assert.ok(hints[1].text.endsWith('?'), `Hint spinta in ${placeId} deve finire con ?`);
  }

  for (const placeId of PRELUDIO_OPTIONAL_PLACE_IDS) {
    const deck = getPlaceExerciseDeck(placeId, 'preludio');
    assert.equal(deck.length, 6, `${placeId} deve avere 6 prove`);
    const sheet = getPlaceSheet(placeId);
    const exObj = sheet.viewpoints
      .flatMap((vp) => vp.objects)
      .find((o) => o.exercisePlaceId === placeId);
    assert.ok(exObj, `${placeId} deve avere un oggetto 3D con exercisePlaceId`);
    const hints = getPlaceHintsByDifficulty(placeId);
    assert.ok(hints[1].text.endsWith('?'), `Hint spinta in ${placeId} deve finire con ?`);
  }

  // 2. Verifica che 3/5 sia l'UNICA frazione in tutto Lumenia e zero termini vietati
  const fractionDecks: string[] = [];
  for (const placeId of PRELUDIO_ALL_PLACE_IDS) {
    const deck = getPlaceExerciseDeck(placeId, 'preludio');
    for (const slot of deck) {
      const ans = slot.puzzle.correctAnswer.trim();
      const q = slot.puzzle.questionItalian.toLowerCase();
      if (/^\d+\/\d+$/.test(ans)) {
        fractionDecks.push(`${placeId}#${slot.slotNumber}:${ans}`);
      }
      for (const term of FORBIDDEN_TERMS) {
        assert.ok(!q.includes(term), `Termine vietato "${term}" in ${placeId}#${slot.slotNumber}`);
      }
      assert.ok(!q.includes('preludio'), `Vecchio nome "preludio" in ${placeId}#${slot.slotNumber}`);
    }
  }
  assert.deepEqual(
    fractionDecks,
    ['magazzino_faro#1:3/5'],
    '3/5 nel Magazzino del faro deve essere l’unica frazione di Lumenia'
  );

  // 3. Verifica prove obbligatorie di Tessa (Molo) ed Ermete (Magazzino)
  const moloDeck = getPlaceExerciseDeck('molo_porto_lanterna', 'preludio');
  assert.equal(moloDeck[0].puzzle.correctAnswer, '21,25');
  assert.equal(moloDeck[1].puzzle.correctAnswer, '24');
  assert.equal(
    getPlaceCompletionEffect('molo_porto_lanterna')?.completionQuote,
    '«Il mare non sbaglia, ma i conti sì.»'
  );

  const magDeck = getPlaceExerciseDeck('magazzino_faro', 'preludio');
  assert.equal(magDeck[0].puzzle.correctAnswer, '3/5');
  assert.equal(magDeck[1].puzzle.correctAnswer, '6');
  assert.equal(
    getPlaceCompletionEffect('magazzino_faro')?.completionQuote,
    '«Non è la chiave a fare il guardiano, ma chi sa cosa apre.»'
  );

  // 4. Verifica soglia 70% e sblocco finale con soli 4 luoghi del nucleo (senza opzionali)
  let save = createInitialSaveData();
  for (const placeId of PRELUDIO_CORE_PLACE_IDS) {
    // 5 su 8 = 63% (< 70%)
    for (let i = 0; i < 5; i++) {
      save = completePlaceExerciseSlot(save, placeId, i, 'preludio', placeId).nextSave;
    }
    assert.equal(
      getPlaceExerciseProgress(placeId, 'preludio', save.exerciseProgressByPlace[placeId])
        .completed70,
      false,
      `${placeId} non deve essere completato a 5/8`
    );
    // 6 su 8 = 75% (>= 70%)
    save = completePlaceExerciseSlot(save, placeId, 5, 'preludio', placeId).nextSave;
    assert.equal(
      getPlaceExerciseProgress(placeId, 'preludio', save.exerciseProgressByPlace[placeId])
        .completed70,
      true,
      `${placeId} deve essere completato a 6/8`
    );
  }
  assert.equal(isPreludioFinaleUnlocked(save.exerciseProgressByPlace), true);
  assert.equal(save.storyFlags[LUMENIA_FINALE_UNLOCKED_FLAG], true);

  // Tessa compass & Ermete key isolated inside preludio inventory
  const preludioItemsAfterCore = getInventoryItemsForAdventure(save, 'preludio');
  assert.ok(preludioItemsAfterCore.includes('bussola_porto_lumenia'));
  assert.ok(preludioItemsAfterCore.includes('chiave_ferro_lumenia'));
  assert.equal(getInventoryItemsForAdventure(save, 'numeralia').length, 0);
  assert.equal(getInventoryItemsForAdventure(save, 'arithmos').length, 0);
  assert.equal(getInventoryItemsForAdventure(save, 'enigmora').length, 0);

  // 5. Verifica approfondimento opzionale (5/6 = 83% >= 70%) dà frammento nel Diario
  const optPlace = 'banchina_pescatori';
  for (let i = 0; i < 5; i++) {
    save = completePlaceExerciseSlot(save, optPlace, i, 'preludio', optPlace).nextSave;
  }
  assert.ok(
    save.storyFragments.includes(PRELUDIO_PLACE_SPECS[optPlace].diaryFragment!),
    'Completare un approfondimento opzionale deve aggiungere il frammento al Diario'
  );
  assert.ok(
    getInventoryItemsForAdventure(save, 'preludio').includes('rete_fortunata_lumenia')
  );

  // 6. Verifica Finale di Lumenia: Bussola e Lettera per Domus Quinque SOLO dentro Lumenia
  save = applyLumeniaFinale(save);
  assert.equal(save.storyFlags[PRELUDIO_COMPLETED_FLAG], true);
  for (const itemId of LUMENIA_FINALE_ITEM_IDS) {
    assert.ok(getInventoryItemsForAdventure(save, 'preludio').includes(itemId));
    assert.ok(!getInventoryItemsForAdventure(save, 'numeralia').includes(itemId));
    assert.ok(!getInventoryItemsForAdventure(save, 'arithmos').includes(itemId));
    assert.ok(!getInventoryItemsForAdventure(save, 'enigmora').includes(itemId));
    assert.ok(!getInventoryItemsForAdventure(save, 'chora').includes(itemId));
  }

  // 7. Verifica tono di Ermete sulla scala uniforme (0.30 Eldrin -> 1.30 Timo)
  assert.equal(CHARACTER_VOICE_PROFILES.ermete.pitch, 0.36);

  console.log('LUMENIA_TESTS_OK');
}

runLumeniaTests();
