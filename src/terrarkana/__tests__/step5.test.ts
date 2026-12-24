import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCharacterDialogue } from '../data/dialogues.ts';
import { getItemDef } from '../data/items.ts';
import { getPlacesByAdventure, getPlaceById, getObjectState } from '../data/places.ts';
import { getPuzzleById, isPuzzleAnswerCorrect } from '../data/puzzles.ts';
import { completePuzzle, createInitialSaveData, setObjectState } from '../storage.ts';

console.log('Running Terrarkana Step 5 tests...');

// 1. Numeralia ora ha 3 luoghi esterni collegati, incluso Ponte dei Multipli
const numPlaces = getPlacesByAdventure('numeralia');
assert.equal(numPlaces.length, 3);
const ponte = getPlaceById('ponte_multipli')!;
assert.ok(ponte, 'Ponte dei Multipli deve esistere');
assert.equal(ponte.environmentTheme, 'river_bridge');
assert.equal(ponte.viewpoints.length, 1);

// 2. Ismara presente sul ponte con dialogo valido e battuta chiave
const ismaraDlg = getCharacterDialogue('ismara');
assert.ok(ismaraDlg, 'Dialogo di Ismara mancante');
const hasKey = Object.values(ismaraDlg!.nodes).some((n) => n.lines.some((l) => l.isKeyLine));
assert.ok(hasKey, 'Ismara deve avere una battuta chiave');

// 3. Enigmi matematici di Numeralia (espressione e frazioni)
const exprPuzzle = getPuzzleById('puzzle_numeralia_espressione')!;
assert.ok(exprPuzzle);
assert.equal(isPuzzleAnswerCorrect(exprPuzzle, '31'), true);
assert.equal(isPuzzleAnswerCorrect(exprPuzzle, '52'), false);

const fracPuzzle = getPuzzleById('puzzle_numeralia_frazioni')!;
assert.ok(fracPuzzle);
assert.equal(isPuzzleAnswerCorrect(fracPuzzle, '1/2'), true);
assert.equal(isPuzzleAnswerCorrect(fracPuzzle, '3/6'), true);
assert.equal(isPuzzleAnswerCorrect(fracPuzzle, '2/6'), false);

// 4. Sequenza di conquista del Nodo della Trama: Numeralia
let save = createInitialSaveData();
save = completePuzzle(save, exprPuzzle.id, exprPuzzle.rewardItemId);
save = completePuzzle(save, fracPuzzle.id, fracPuzzle.rewardItemId);
assert.ok(save.inventoryItems.includes('gettone_abaco'));
assert.ok(save.inventoryItems.includes('chiave_volta_numeralia'));

const altare = ponte.viewpoints
  .flatMap((vp) => vp.objects)
  .find((o) => o.id === 'altare_nodo_numeralia')!;
assert.equal(getObjectState(altare, save.objectStates), 'inactive');
save = setObjectState(save, altare.id, altare.stateOnUseItem!, altare.rewardItemId);
assert.equal(getObjectState(altare, save.objectStates), 'active');
assert.ok(save.inventoryItems.includes('nodo_trama_numeralia'));
assert.ok(getItemDef('nodo_trama_numeralia'));

// 5. Controllo termini vietati
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
for (const relPath of [
  'src/terrarkana/data/places.ts',
  'src/terrarkana/data/puzzles.ts',
  'src/terrarkana/data/dialogues.ts',
  'src/terrarkana/data/items.ts',
  'src/terrarkana/three/sceneBuilders.ts',
]) {
  const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `${relPath} contiene Enigmondo`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `${relPath} contiene termini vietati`);
}

console.log('Terrarkana Step 5 tests passed!');
