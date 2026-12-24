import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCharacterDialogue } from '../data/dialogues.ts';
import { getItemDef } from '../data/items.ts';
import { getPlacesByAdventure, getPlaceById, getObjectState } from '../data/places.ts';
import { getPuzzleById, isPuzzleAnswerCorrect } from '../data/puzzles.ts';
import {
  TOWER_RESTORED_CLUE,
  TOWER_RESTORED_FLAG,
  getTramaProgress,
} from '../data/trama.ts';
import { completePuzzle, createInitialSaveData, setObjectState, unlockStoryFlag } from '../storage.ts';

console.log('Running Terrarkana Step 7 & Torre del Primo Legame tests...');

// 1. Enigmora ora ha 3 luoghi esterni collegati, incluso Faro delle Coordinate
const eniPlaces = getPlacesByAdventure('enigmora');
assert.equal(eniPlaces.length, 3);
const faro = getPlaceById('faro_coordinate')!;
assert.ok(faro, 'Faro delle Coordinate deve esistere');
assert.equal(faro.environmentTheme, 'lighthouse_peak');
assert.equal(faro.viewpoints.length, 1);

// 2. Ipparco presente al faro con dialogo valido e battuta chiave
const ipparcoDlg = getCharacterDialogue('ipparco');
assert.ok(ipparcoDlg, 'Dialogo di Ipparco mancante');
const hasKey = Object.values(ipparcoDlg!.nodes).some((n) => n.lines.some((l) => l.isKeyLine));
assert.ok(hasKey, 'Ipparco deve avere una battuta chiave');

// 3. Enigmi matematici di Enigmora (equazione e volume del parallelepipedo)
const eqPuzzle = getPuzzleById('puzzle_enigmora_equazione')!;
assert.ok(eqPuzzle);
assert.equal(isPuzzleAnswerCorrect(eqPuzzle, '12'), true);
assert.equal(isPuzzleAnswerCorrect(eqPuzzle, '5'), false);

const volPuzzle = getPuzzleById('puzzle_enigmora_volume')!;
assert.ok(volPuzzle);
assert.equal(isPuzzleAnswerCorrect(volPuzzle, '120'), true);
assert.equal(isPuzzleAnswerCorrect(volPuzzle, '60'), false);

// 4. Sequenza di conquista del Nodo della Trama: Enigmora e riunificazione Torre del Primo Legame
let save = createInitialSaveData();
save = completePuzzle(save, eqPuzzle.id, eqPuzzle.rewardItemId);
save = completePuzzle(save, volPuzzle.id, volPuzzle.rewardItemId);
assert.ok(save.inventoryItems.includes('prisma_astrale'));
assert.ok(save.inventoryItems.includes('chiave_stelle_enigmora'));

const altare = faro.viewpoints
  .flatMap((vp) => vp.objects)
  .find((o) => o.id === 'altare_nodo_enigmora')!;
assert.equal(getObjectState(altare, save.objectStates), 'inactive');
save = setObjectState(save, altare.id, altare.stateOnUseItem!, altare.rewardItemId);
assert.equal(getObjectState(altare, save.objectStates), 'active');
assert.ok(save.inventoryItems.includes('nodo_trama_enigmora'));
assert.ok(getItemDef('nodo_trama_enigmora'));

let trama = getTramaProgress(save.inventoryItems, save.storyFlags);
assert.equal(trama.collectedCount, 1);
assert.equal(trama.allCollected, false);

// Aggiungiamo anche i Nodi di Numeralia e Arithmos -> Torre riattivabile
save = setObjectState(save, 'altare_nodo_numeralia', 'active', 'nodo_trama_numeralia');
save = setObjectState(save, 'altare_nodo_arithmos', 'active', 'nodo_trama_arithmos');
trama = getTramaProgress(save.inventoryItems, save.storyFlags);
assert.equal(trama.collectedCount, 3);
assert.equal(trama.allCollected, true);
assert.equal(trama.isTowerRestored, false);

save = unlockStoryFlag(save, TOWER_RESTORED_FLAG, TOWER_RESTORED_CLUE);
trama = getTramaProgress(save.inventoryItems, save.storyFlags);
assert.equal(trama.isTowerRestored, true);
assert.ok(save.unlockedClues.includes(TOWER_RESTORED_CLUE));

// 5. Controllo termini vietati
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
for (const relPath of [
  'src/terrarkana/data/places.ts',
  'src/terrarkana/data/puzzles.ts',
  'src/terrarkana/data/dialogues.ts',
  'src/terrarkana/data/items.ts',
  'src/terrarkana/data/trama.ts',
  'src/terrarkana/components/TorreModal.tsx',
  'src/terrarkana/components/StartScreen.tsx',
  'src/terrarkana/components/DiaryModal.tsx',
  'src/terrarkana/components/KeypadModal.tsx',
  'src/terrarkana/three/sceneBuilders.ts',
]) {
  const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `${relPath} contiene Enigmondo`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `${relPath} contiene termini vietati`);
}

console.log('Terrarkana Step 7 & Torre del Primo Legame tests passed!');
