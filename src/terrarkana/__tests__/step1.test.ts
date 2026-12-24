import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ADVENTURES } from '../data/adventures.ts';
import {
  PLACES,
  formatExitDestinationLabel,
  getPlaceById,
  getPlacesByAdventure,
  getStartingPlaceForAdventure,
  getViewpoint,
} from '../data/places.ts';

console.log('Running Terrarkana Step 1 tests...');

// 1. Ogni avventura ha almeno 2 luoghi esterni collegati tra loro e ritorno coerente
const exitStylesSeen = new Set<string>();
for (const adv of ADVENTURES) {
  const advPlaces = getPlacesByAdventure(adv.id);
  assert.ok(advPlaces.length >= 2, `${adv.id} deve avere almeno 2 luoghi collegati`);

  // Verifica raggiungibilità bidirezionale tra i luoghi dell'avventura tramite BFS
  const start = getStartingPlaceForAdventure(adv.id);
  const visited = new Set<string>([start.id]);
  const queue = [start.id];

  while (queue.length > 0) {
    const currId = queue.shift()!;
    const currPlace = getPlaceById(currId)!;
    for (const vp of currPlace.viewpoints) {
      for (const exit of vp.exits) {
        if (exit.targetPlaceId && !visited.has(exit.targetPlaceId)) {
          visited.add(exit.targetPlaceId);
          queue.push(exit.targetPlaceId);
        }
      }
    }
  }

  for (const pl of advPlaces) {
    assert.ok(visited.has(pl.id), `Il luogo ${pl.id} deve essere raggiungibile dalla partenza`);
    if (pl.id !== start.id) {
      const hasReturnToPrevPlace = pl.viewpoints.some((vp) =>
        vp.exits.some((ex) => ex.targetPlaceId && ex.targetPlaceId !== pl.id)
      );
      assert.ok(hasReturnToPrevPlace, `${pl.id} deve avere almeno un'uscita verso il luogo precedente`);
    }
  }
}

// 2. Ogni luogo ha 1 scena unica a 360°; ogni uscita ha direzione fissa e ritorno con stile coerente
for (const place of PLACES) {
  assert.equal(
    place.viewpoints.length,
    1,
    `${place.id} deve avere 1 sola scena a 360 gradi (trovati ${place.viewpoints.length})`
  );

  for (const vp of place.viewpoints) {
    assert.equal(vp.isPanorama360, true, `${place.id}/${vp.id} deve essere una scena 360°`);
    assert.ok(
      vp.objects.length + vp.exits.length >= 1,
      `${place.id}/${vp.id} non può essere vuoto`
    );
    assert.ok(vp.exits.length >= 1, `${place.id}/${vp.id} deve avere almeno un'uscita`);

    for (const obj of vp.objects) {
      assert.ok(
        typeof obj.ringAngleDeg === 'number' && obj.ringAngleDeg >= 0 && obj.ringAngleDeg < 360,
        `Oggetto ${obj.id} in ${place.id} senza ringAngleDeg valido`
      );
    }

    for (const exit of vp.exits) {
      exitStylesSeen.add(exit.style);
      assert.ok(
        exit.direction && ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(exit.direction),
        `Uscita ${exit.id} in ${place.id} senza direzione valida`
      );
      const formattedLabel = formatExitDestinationLabel(exit);
      assert.ok(
        formattedLabel.length > 0 && !/^(uscita:|sentiero verso|arco verso|porta verso|scalinata verso|molo verso)/i.test(formattedLabel),
        `L'etichetta uscita deve mostrare solo il nome breve della destinazione: trovato "${formattedLabel}"`
      );

      const targetPlace = exit.targetPlaceId ? getPlaceById(exit.targetPlaceId) : place;
      assert.ok(targetPlace, `Destinazione inesistente per uscita ${exit.id}`);
      const targetVp = getViewpoint(targetPlace!, exit.targetViewpointId);
      assert.equal(
        targetVp.id,
        exit.targetViewpointId,
        `Punto di vista destinazione non trovato per uscita ${exit.id}`
      );

      const reverseExit = targetVp.exits.find((rex) => {
        const rexTargetPlaceId = rex.targetPlaceId ?? targetPlace!.id;
        return rexTargetPlaceId === place.id && rex.targetViewpointId === vp.id;
      });
      assert.ok(
        reverseExit,
        `Manca uscita di ritorno coerente da ${targetPlace!.id}/${targetVp.id} a ${place.id}/${vp.id}`
      );
      assert.equal(
        reverseExit!.style,
        exit.style,
        `Stile incoerente tra ${exit.id} (${exit.style}) e ritorno ${reverseExit!.id} (${reverseExit!.style})`
      );
    }
  }
}

for (const requiredStyle of ['path', 'arch', 'door', 'steps', 'boat']) {
  assert.ok(exitStylesSeen.has(requiredStyle), `Manca lo stile di uscita fisico "${requiredStyle}"`);
}

// 3. Verifica assenza termini vietati anche nei nuovi file di Step 1
const FORBIDDEN_UI_TERMS = /\b(prima media|seconda media|terza media|classe|classi)\b/i;
const LEGACY_TITLE_REGEX = /enigmondo/i;
const step1Files = [
  'src/App.tsx',
  'src/terrarkana/types.ts',
  'src/terrarkana/storage.ts',
  'src/terrarkana/data/places.ts',
  'src/terrarkana/components/PauseMenuModal.tsx',
  'src/terrarkana/components/DiaryModal.tsx',
  'src/terrarkana/three/sceneBuilders.ts',
  'src/terrarkana/three/TerrarkanaSceneView.tsx',
];

for (const relPath of step1Files) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(fullPath, 'utf8');
  assert.equal(LEGACY_TITLE_REGEX.test(content), false, `Trovato nome vietato in ${relPath}`);
  assert.equal(FORBIDDEN_UI_TERMS.test(content), false, `Trovato termine vietato in ${relPath}`);
}

console.log('Terrarkana Step 1 tests passed!');
