import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CHORA_SANCTUARY_ORDER, getChoraUnlockFlag } from '../data/chora.ts';
import { CHARACTER_DIALOGUES, getCharacterDialogue } from '../data/dialogues.ts';
import { PLACES } from '../data/places.ts';
import { createInitialSaveData, unlockStoryFlag } from '../storage.ts';

console.log('Running Terrarkana Step 3 tests...');

const allUnlockedFlags = new Set<string>();

// 1. Verifica che ogni personaggio sprite nelle scene abbia un dialogo valido
for (const place of PLACES) {
  for (const vp of place.viewpoints) {
    for (const obj of vp.objects) {
      if (obj.kind === 'sprite_character') {
        assert.ok(obj.characterId, `Personaggio ${obj.id} in ${place.id} deve avere characterId`);
        const dlg = getCharacterDialogue(obj.characterId!);
        assert.ok(dlg, `Dialogo mancante per characterId="${obj.characterId}"`);
      }
    }
  }
}

// 2. Verifica struttura dialoghi stile Indiana Jones (2-4 scelte, battute chiave, nessun esercizio matematico)
const MATH_EXERCISE_REGEX = /=|calcola|risolvi|equazione|percentuale|moltiplica|dividi|\d+\s*[+\-*/]\s*\d+/i;

for (const [charId, dlg] of Object.entries(CHARACTER_DIALOGUES)) {
  assert.ok(dlg.nodes[dlg.initialNodeId], `${charId}: initialNodeId non valido`);
  assert.ok(dlg.portraitPath.startsWith('assets/sprites/'), `${charId}: portraitPath deve stare in assets/sprites/`);

  let keyLinesCount = 0;
  for (const [nodeId, node] of Object.entries(dlg.nodes)) {
    assert.ok(node.lines.length >= 1, `${charId}.${nodeId}: almeno 1 battuta richiesta`);
    for (const line of node.lines) {
      if (line.isKeyLine) {
        keyLinesCount += 1;
        assert.ok(line.unlocksFlag, `${charId}.${nodeId}: battuta chiave deve definire unlocksFlag`);
        assert.ok(line.clueSummary, `${charId}.${nodeId}: battuta chiave deve definire clueSummary`);
        allUnlockedFlags.add(line.unlocksFlag!);
      }
    }
    if (node.choices && node.choices.length > 0) {
      assert.ok(
        node.choices.length >= 2 && node.choices.length <= 4,
        `${charId}.${nodeId}: le scelte devono essere tra 2 e 4 (trovate ${node.choices.length})`
      );
      for (const ch of node.choices) {
        assert.ok(dlg.nodes[ch.nextNodeId], `${charId}.${nodeId}: nextNodeId inesistente (${ch.nextNodeId})`);
        assert.equal(
          MATH_EXERCISE_REGEX.test(ch.label),
          false,
          `Scelta dialogo "${ch.label}" non deve contenere esercizi di matematica`
        );
      }
    }
  }

  assert.ok(keyLinesCount >= 1, `${charId}: deve avere almeno una battuta chiave`);
}

const validChoraUnlockFlags = new Set(
  CHORA_SANCTUARY_ORDER.slice(1).map((id) => getChoraUnlockFlag(id))
);
const validLevelUnlockFlags = new Set(['ponte_multipli_levatoio_abbassato']);

// 3. Verifica che ogni uscita bloccata da requiresStoryFlag sia sbloccabile da un dialogo, santuario Chora o prova del luogo
for (const place of PLACES) {
  for (const vp of place.viewpoints) {
    for (const exit of vp.exits) {
      if (exit.requiresStoryFlag) {
        assert.ok(
          allUnlockedFlags.has(exit.requiresStoryFlag) ||
            validChoraUnlockFlags.has(exit.requiresStoryFlag) ||
            validLevelUnlockFlags.has(exit.requiresStoryFlag),
          `Flag "${exit.requiresStoryFlag}" richiesto su ${exit.id} ma mai sbloccato nei dialoghi, santuari o prove`
        );
        assert.ok(exit.lockedHint, `Uscita ${exit.id} richiede lockedHint`);
      }
    }
  }
}

// 4. Verifica persistenza flag e indizi nel salvataggio
let save = createInitialSaveData();
save = unlockStoryFlag(save, 'numeralia_sentiero_bosco', 'Indizio di Eldrin');
save = unlockStoryFlag(save, 'numeralia_sentiero_bosco', 'Indizio di Eldrin');
assert.equal(save.storyFlags['numeralia_sentiero_bosco'], true);
assert.equal(save.unlockedClues.length, 1);

// 5. Controllo termini vietati
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
for (const relPath of [
  'src/terrarkana/data/dialogues.ts',
  'src/terrarkana/components/DialogueBox.tsx',
  'src/terrarkana/components/DiaryModal.tsx',
  'src/terrarkana/data/places.ts',
  'src/App.tsx',
]) {
  const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `${relPath} contiene Enigmondo`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `${relPath} contiene termini vietati`);
}

console.log('Terrarkana Step 3 tests passed!');
