import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  PROTAGONISTS,
  PROTAGONIST_LIST,
  buildPartnerSceneObject,
  getPartnerProtagonistDef,
  getProtagonistDef,
} from '../data/protagonists.ts';
import { getCharacterDialogue } from '../data/dialogues.ts';
import {
  createInitialSaveData,
  loadFromSlot,
  saveToSlot,
  setActiveProtagonist,
} from '../storage.ts';
import {
  CHARACTER_VOICE_LIST,
  CHARACTER_VOICE_PROFILES,
  EDITABLE_VOICE_CHARACTERS,
} from '../data/voices.ts';
import { assignVoicesToCharacters } from '../speech.ts';

// 1. Due protagonisti: Aren e Nira, con asset sprite e ritratti registrati
assert.equal(PROTAGONIST_LIST.length, 2);
assert.equal(PROTAGONISTS.aren.name, 'Aren');
assert.equal(PROTAGONISTS.nira.name, 'Nira');

for (const p of PROTAGONIST_LIST) {
  assert.ok(fs.existsSync(`public/${p.spritePath}`), `Manca sprite ${p.spritePath}`);
  assert.ok(fs.existsSync(`public/${p.portraitPath}`), `Manca ritratto ${p.portraitPath}`);
}

const manifest = JSON.parse(fs.readFileSync('public/assets/sprites/manifest.json', 'utf8')) as {
  available: string[];
};
assert.ok(manifest.available.includes('aren.png'));
assert.ok(manifest.available.includes('aren_ritratto.png'));
assert.ok(manifest.available.includes('nira.png'));
assert.ok(manifest.available.includes('nira_ritratto.png'));
assert.ok(manifest.available.includes('ilde.png'));
assert.ok(manifest.available.includes('ilde_ritratto.png'));

// 2. Il personaggio non scelto diventa il compagno NPC in scena e ha un dialogo con opzione di scambio
const partnerForAren = getPartnerProtagonistDef('aren');
assert.equal(partnerForAren.id, 'nira');
const partnerNpcForAren = buildPartnerSceneObject('aren');
assert.equal(partnerNpcForAren.kind, 'sprite_character');
assert.equal(partnerNpcForAren.characterId, 'compagna_nira');
assert.equal(partnerNpcForAren.spritePath, 'assets/sprites/nira.png');

const partnerForNira = getPartnerProtagonistDef('nira');
assert.equal(partnerForNira.id, 'aren');
const partnerNpcForNira = buildPartnerSceneObject('nira');
assert.equal(partnerNpcForNira.kind, 'sprite_character');
assert.equal(partnerNpcForNira.characterId, 'compagno_aren');
assert.equal(partnerNpcForNira.spritePath, 'assets/sprites/aren.png');

for (const charId of ['compagno_aren', 'compagna_nira']) {
  const dlg = getCharacterDialogue(charId);
  assert.ok(dlg, `Manca il dialogo per ${charId}`);
  const rootChoices = dlg.nodes[dlg.initialNodeId].choices ?? [];
  assert.ok(rootChoices.length >= 2 && rootChoices.length <= 4, `Scelte fuori range per ${charId}`);
  const swapChoice = rootChoices.find((c) => c.action === 'swap_protagonist');
  assert.ok(swapChoice, `Manca l'opzione swap_protagonist in ${charId}`);
  assert.ok(dlg.nodes[swapChoice.nextNodeId], `Manca il nodo post-scambio in ${charId}`);
}

// Verifica coerenza dialoghi Ilde (inventrice) vs Nira (protagonista)
const ildeDlg = getCharacterDialogue('ilde');
assert.ok(ildeDlg);
assert.equal(ildeDlg.name, 'Ilde');
assert.equal(ildeDlg.portraitPath, 'assets/sprites/ilde_ritratto.png');
assert.equal(getCharacterDialogue('nira'), undefined);

// 3. Persistenza in memoria e negli slot (Nira predefinita)
let save = createInitialSaveData();
assert.equal(getProtagonistDef(save.activeProtagonist).id, 'nira');
save = setActiveProtagonist(save, 'aren');
assert.equal(save.activeProtagonist, 'aren');
save = saveToSlot(save, 'slot1');
save = setActiveProtagonist(save, 'nira');
assert.equal(save.activeProtagonist, 'nira');
save = loadFromSlot(save, 'slot1');
assert.equal(save.activeProtagonist, 'aren');

// 4. Nessuna stringa vietata nei file di Terrarkana
const banned = ['prima media', 'seconda media', 'terza media', 'classe', 'classi', 'enigmondo', 'li' + 'ra'];
for (const file of [
  'src/terrarkana/data/protagonists.ts',
  'src/terrarkana/data/dialogues.ts',
  'src/terrarkana/data/trama.ts',
  'src/terrarkana/data/places/agora_rapporti.ts',
  'src/terrarkana/components/StartScreen.tsx',
  'src/terrarkana/components/DialogueBox.tsx',
  'src/terrarkana/components/SavesModal.tsx',
  'src/terrarkana/components/DiaryModal.tsx',
  'src/terrarkana/components/TorreModal.tsx',
  'public/assets/sprites/manifest.json',
]) {
  const content = fs.readFileSync(file, 'utf8').toLowerCase();
  for (const term of banned) {
    assert.ok(!content.includes(term), `Termine vietato "${term}" trovato in ${file}`);
  }
}

// 5. Aren ha come voce predefinita Google italiano ed è modificabile nel menu "Voci"
assert.equal(CHARACTER_VOICE_PROFILES.aren.preferredVoices?.[0], 'Google italiano');
assert.ok(
  EDITABLE_VOICE_CHARACTERS.some((c) => c.voiceId === 'aren'),
  'Aren deve comparire tra i personaggi modificabili nel menu Voci'
);
const mockVoicesWithGoogle = [
  { name: 'Microsoft Matteo Online (Natural) - Italian', lang: 'it-IT', localService: false, default: false, voiceURI: 'uri:matteo' },
  { name: 'Google italiano', lang: 'it-IT', localService: false, default: false, voiceURI: 'uri:google-it' },
] as unknown as SpeechSynthesisVoice[];
const assignedWithGoogle = assignVoicesToCharacters(mockVoicesWithGoogle, CHARACTER_VOICE_LIST);
assert.equal(assignedWithGoogle.get('aren')?.name, 'Google italiano');

console.log('PROTAGONISTS TEST: tutti i controlli Aren/Nira e Ilde sono passati.');
