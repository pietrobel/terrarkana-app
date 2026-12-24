import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCharacterDialogue } from '../data/dialogues.ts';
import { getItemDef } from '../data/items.ts';
import { getPlacesByAdventure, getPlaceById, getObjectState } from '../data/places.ts';
import { getPuzzleById, isPuzzleAnswerCorrect } from '../data/puzzles.ts';
import { completePuzzle, createInitialSaveData, setObjectState } from '../storage.ts';

console.log('Running Terrarkana Step 6 tests...');

// 1. Arithmos ora ha 3 luoghi esterni collegati, inclusa Terrazza di Pitagora
const ariPlaces = getPlacesByAdventure('arithmos');
assert.equal(ariPlaces.length, 3);
const terrazza = getPlaceById('terrazza_pitagora')!;
assert.ok(terrazza, 'Terrazza di Pitagora deve esistere');
assert.equal(terrazza.environmentTheme, 'temple_terrace');
assert.equal(terrazza.viewpoints.length, 1);

// 2. Archita presente sulla terrazza con dialogo valido e battuta chiave
const architaDlg = getCharacterDialogue('archita');
assert.ok(architaDlg, 'Dialogo di Archita mancante');
const hasKey = Object.values(architaDlg!.nodes).some((n) => n.lines.some((l) => l.isKeyLine));
assert.ok(hasKey, 'Archita deve avere una battuta chiave');

// 3. Enigmi matematici di Arithmos (percentuali e Teorema di Pitagora)
const pctPuzzle = getPuzzleById('puzzle_arithmos_percentuali')!;
assert.ok(pctPuzzle);
assert.equal(isPuzzleAnswerCorrect(pctPuzzle, '156'), true);
assert.equal(isPuzzleAnswerCorrect(pctPuzzle, '84'), false);

const pythPuzzle = getPuzzleById('puzzle_arithmos_pitagora')!;
assert.ok(pythPuzzle);
assert.equal(isPuzzleAnswerCorrect(pythPuzzle, '15'), true);
assert.equal(isPuzzleAnswerCorrect(pythPuzzle, '21'), false);

// 4. Sequenza di conquista del Nodo della Trama: Arithmos
let save = createInitialSaveData();
save = completePuzzle(save, pctPuzzle.id, pctPuzzle.rewardItemId);
save = completePuzzle(save, pythPuzzle.id, pythPuzzle.rewardItemId);
assert.ok(save.inventoryItems.includes('emblema_proporzioni'));
assert.ok(save.inventoryItems.includes('chiave_equilibrio_arithmos'));

const altare = terrazza.viewpoints
  .flatMap((vp) => vp.objects)
  .find((o) => o.id === 'altare_nodo_arithmos')!;
assert.equal(getObjectState(altare, save.objectStates), 'inactive');
save = setObjectState(save, altare.id, altare.stateOnUseItem!, altare.rewardItemId);
assert.equal(getObjectState(altare, save.objectStates), 'active');
assert.ok(save.inventoryItems.includes('nodo_trama_arithmos'));
assert.ok(getItemDef('nodo_trama_arithmos'));

// 5. Controllo termini vietati
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
for (const relPath of [
  'src/terrarkana/data/places.ts',
  'src/terrarkana/data/puzzles.ts',
  'src/terrarkana/data/dialogues.ts',
  'src/terrarkana/data/items.ts',
  'src/terrarkana/three/sceneBuilders.ts',
  'src/terrarkana/components/KeypadModal.tsx',
]) {
  const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `${relPath} contiene Enigmondo`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `${relPath} contiene termini vietati`);
}

console.log('Terrarkana Step 6 tests passed!');
