import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ADVENTURES, getAdventureById } from '../data/adventures.ts';
import { PLACES, getStartingPlaceForAdventure, getViewpoint } from '../data/places.ts';
import {
  TERRARKANA_STORAGE_KEY,
  createInitialSaveData,
  recordPlaceVisit,
} from '../storage.ts';

console.log('Running Terrarkana Step 0 tests...');

// 1. Verifica delle 3 avventure e dei luoghi di partenza
assert.equal(ADVENTURES.length, 3, 'Devono esistere esattamente 3 avventure');
assert.deepEqual(
  ADVENTURES.map((a) => a.name),
  ['Numeralia', 'Arithmos', 'Enigmora']
);

for (const adv of ADVENTURES) {
  const resolved = getAdventureById(adv.id);
  assert.equal(resolved.id, adv.id);
  const startPlace = getStartingPlaceForAdventure(adv.id);
  assert.equal(startPlace.adventureId, adv.id);
  assert.equal(startPlace.viewpoints.length, 1, `${startPlace.id} deve avere un'unica scena a 360 gradi`);

  const vp1 = getViewpoint(startPlace, startPlace.initialViewpointId);
  assert.equal(vp1.isPanorama360, true, `${startPlace.id} deve essere marcato come panorama 360°`);
  assert.ok(vp1.objects.length >= 1, `${startPlace.id} vp1 deve avere almeno un oggetto cliccabile`);
  assert.ok(vp1.exits.length >= 1, `${startPlace.id} vp1 deve avere almeno un'uscita`);

  // Ogni uscita deve puntare a un luogo/punto di vista valido con almeno un'uscita di ritorno
  for (const exit of vp1.exits) {
    const targetPlace = exit.targetPlaceId
      ? PLACES.find((p) => p.id === exit.targetPlaceId)!
      : startPlace;
    assert.ok(targetPlace, `Destinazione mancante per ${exit.id}`);
    const vpTarget = getViewpoint(targetPlace, exit.targetViewpointId);
    assert.equal(vpTarget.id, targetPlace.initialViewpointId);
    assert.ok(vpTarget.exits.length >= 1, `${vpTarget.id} deve avere un'uscita di ritorno`);
  }
}

// 2. Chiave localStorage terrarkana_v1
assert.equal(TERRARKANA_STORAGE_KEY, 'terrarkana_v1');
const initialSave = createInitialSaveData();
const visitedSave = recordPlaceVisit(initialSave, 'numeralia', PLACES[0].id);
assert.equal(visitedSave.lastAdventureId, 'numeralia');
assert.ok(visitedSave.visitedPlaces.includes(PLACES[0].id));
assert.ok(visitedSave.lastVisitedAt[PLACES[0].id]);

// 3. Controllo assenza termini vietati e zero "Enigmondo" nei file sorgente di Terrarkana
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;

const filesToScan = [
  'index.html',
  'package.json',
  'public/manifest.webmanifest',
  'src/index.css',
  'src/App.tsx',
  'src/terrarkana/types.ts',
  'src/terrarkana/storage.ts',
  'src/terrarkana/data/adventures.ts',
  'src/terrarkana/data/places.ts',
  'src/terrarkana/components/StageShell.tsx',
  'src/terrarkana/components/StartScreen.tsx',
  'src/terrarkana/three/sceneBuilders.ts',
  'src/terrarkana/three/TerrarkanaSceneView.tsx',
];

for (const relPath of filesToScan) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(fullPath, 'utf8');
  assert.equal(
    LEGACY_TITLE_REGEX.test(content),
    false,
    `Trovato riferimento legacy vietato in ${relPath}`
  );
  assert.equal(
    FORBIDDEN_UI_TERMS.test(content),
    false,
    `Trovato termine scolastico vietato in ${relPath}`
  );
}

console.log('Terrarkana Step 0 tests passed!');
