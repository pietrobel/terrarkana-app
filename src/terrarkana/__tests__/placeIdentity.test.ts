import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { PLACES } from '../data/places.ts';
import { PLACE_SHEETS, getPlaceSheet } from '../data/places/index.ts';
import { PLACE_VISUAL_SPECS, getPlaceVisualSpec } from '../data/placeVisualSpecs.ts';
import { buildPartnerSceneObject } from '../data/protagonists.ts';
import { buildForegroundDepthLayer, buildViewpointAmbientProps } from '../three/atmosphereAndFoliage.ts';
import { buildPlaceIdentityArchitecture } from '../three/placeLandmarks.ts';

function formatVecKey(v: [number, number, number]): string {
  return `${v[0].toFixed(2)},${v[1].toFixed(2)},${v[2].toFixed(2)}`;
}

function runPlaceIdentityTests(): void {
  const layoutKinds = new Set<string>();
  const landmarkNames = new Set<string>();
  const paletteSignatures = new Set<string>();
  const partnerPositions = new Set<string>();
  const cameraSignatures = new Map<string, string>();
  const layoutSignatures = new Map<string, string>();

  assert.equal(
    PLACE_SHEETS.length,
    PLACES.length,
    'PLACES deve essere generato interamente dalle schede dedicate'
  );

  for (const place of PLACES) {
    // 1. Verifica esistenza file scheda dedicato per ogni luogo
    const schedaFile = path.resolve(
      process.cwd(),
      'src/terrarkana/data/places',
      `${place.id}.ts`
    );
    assert.ok(
      fs.existsSync(schedaFile),
      `Manca il file scheda dedicato per ${place.id}: ${schedaFile}`
    );

    const sheet = getPlaceSheet(place.id);
    assert.equal(sheet.id, place.id);
    assert.ok(sheet.name.length > 0, `Nome mancante per ${place.id}`);
    assert.ok(sheet.buildingKind.length > 0, `buildingKind mancante per ${place.id}`);
    assert.ok(
      sheet.buildingMatchSummary.length > 0,
      `buildingMatchSummary mancante per ${place.id}`
    );

    const spec = PLACE_VISUAL_SPECS[place.id];
    assert.ok(spec, `Manca la scheda visiva per il luogo ${place.id}`);
    assert.equal(getPlaceVisualSpec(place.id).placeId, place.id);

    // 2. Verifica corrispondenza nome -> contenuto architettonico (tre avventure principali)
    const lowerName = sheet.name.toLowerCase();
    if (['numeralia', 'arithmos', 'enigmora'].includes(sheet.adventureId)) {
      if (lowerName.includes('sanctuarium')) {
        assert.equal(sheet.layoutKind, 'temple_sanctuary');
        assert.ok(sheet.landmarkName.toLowerCase().includes('tempio'));
      }
      if (lowerName.includes('osservatorio')) {
        assert.ok(sheet.landmarkName.toLowerCase().includes('osservatorio'));
        assert.ok(sheet.buildingKind.toLowerCase().includes('osservatorio'));
      }
      if (lowerName.includes('ponte')) {
        assert.equal(sheet.layoutKind, 'arched_river_bridge');
      }
      if (lowerName.includes('molo')) {
        assert.equal(sheet.layoutKind, 'harbor_scales_quay');
      }
      if (lowerName.includes('faro')) {
        assert.equal(sheet.layoutKind, 'coordinate_lighthouse');
      }
      if (lowerName.includes('agorà')) {
        assert.equal(sheet.layoutKind, 'market_fountain_plaza');
      }
      if (lowerName.includes('scogliera')) {
        assert.equal(sheet.layoutKind, 'cliff_watchtower');
      }
      if (lowerName.includes('bosco')) {
        assert.equal(sheet.layoutKind, 'milestone_trail');
      }
    }

    assert.ok(
      !layoutKinds.has(spec.layoutKind),
      `Layout duplicato "${spec.layoutKind}" per ${place.id}`
    );
    layoutKinds.add(spec.layoutKind);

    assert.ok(
      !landmarkNames.has(spec.landmarkName),
      `Punto di riferimento duplicato "${spec.landmarkName}" per ${place.id}`
    );
    landmarkNames.add(spec.landmarkName);

    const palSig = `${spec.palette.groundColor}:${spec.palette.pavingPrimary}:${spec.palette.pavingSecondary}:${spec.palette.accentColor}`;
    assert.ok(
      !paletteSignatures.has(palSig),
      `Palette troppo simile o duplicata per ${place.id}`
    );
    paletteSignatures.add(palSig);

    const partnerKey = formatVecKey(sheet.partnerPosition);
    assert.ok(
      !partnerPositions.has(partnerKey),
      `Posizione compagno copiata "${partnerKey}" in ${place.id}`
    );
    partnerPositions.add(partnerKey);

    assert.equal(place.viewpoints.length, 1, `${place.id} deve avere un'unica scena a 360 gradi`);
    assert.ok(place.ringCenter, `${place.id} deve definire ringCenter`);

    for (const vp of place.viewpoints) {
      // 3. Verifica scena panoramica 360° centrata con disposizione unica
      assert.equal(vp.isPanorama360, true, `${place.id}/${vp.id} deve essere marcato come panorama 360°`);
      const centerVec: [number, number, number] = vp.center ?? place.ringCenter!;
      assert.deepEqual(
        vp.cameraPosition,
        centerVec,
        `Camera non centrata in ${place.id}/${vp.id}`
      );
      const camSig = `${formatVecKey(vp.cameraPosition)}->${formatVecKey(vp.cameraLookAt)}`;
      cameraSignatures.set(camSig, place.id);

      const rawVp = sheet.viewpoints[0];
      const elemLayoutSig = [
        ...rawVp.objects.map((o) => `o:${formatVecKey(o.position)}`),
        ...rawVp.exits.map((e) => `e:${formatVecKey(e.position)}`),
      ].join('|');
      const prevLayoutPlace = layoutSignatures.get(elemLayoutSig);
      assert.ok(
        !prevLayoutPlace || prevLayoutPlace === place.id,
        `Disposizione elementi copiata tra ${prevLayoutPlace} e ${place.id}/${vp.id}: ${elemLayoutSig}`
      );
      layoutSignatures.set(elemLayoutSig, place.id);

      // 4. Verifica anello panoramico 360°: oggetti, personaggi e uscite con angolo/direzione validi
      const ringAngles: Array<{ id: string; angleDeg: number; kind: string }> = [];
      for (const obj of vp.objects) {
        assert.ok(
          typeof obj.ringAngleDeg === 'number' && obj.ringAngleDeg >= 0 && obj.ringAngleDeg < 360,
          `Oggetto ${obj.id} in ${place.id} senza ringAngleDeg valido`
        );
        const radius = Math.hypot(obj.position[0] - centerVec[0], obj.position[2] - centerVec[2]);
        assert.ok(
          radius >= 3.5 && radius <= 9.0,
          `Oggetto ${obj.id} in ${place.id} fuori dall'anello 360°: r=${radius.toFixed(2)}`
        );
        // Orientamento verso il centro
        const toCenterX = centerVec[0] - obj.position[0];
        const toCenterZ = centerVec[2] - obj.position[2];
        const len = Math.hypot(toCenterX, toCenterZ);
        const fx = Math.sin(obj.rotationY ?? 0);
        const fz = Math.cos(obj.rotationY ?? 0);
        const dot = (fx * toCenterX + fz * toCenterZ) / len;
        assert.ok(
          dot > 0.99,
          `Elemento ${obj.id} in ${place.id} non è rivolto verso il centro (dot=${dot.toFixed(3)})`
        );
        ringAngles.push({ id: obj.id, angleDeg: obj.ringAngleDeg, kind: obj.kind });
      }

      const usedDirections = new Set<string>();
      for (const ex of vp.exits) {
        assert.ok(
          ex.direction && ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(ex.direction),
          `Uscita ${ex.id} in ${place.id} senza direzione bussola valida`
        );
        assert.ok(
          typeof ex.ringAngleDeg === 'number' && ex.ringAngleDeg >= 0 && ex.ringAngleDeg < 360,
          `Uscita ${ex.id} in ${place.id} senza ringAngleDeg valido`
        );
        assert.ok(
          !usedDirections.has(ex.direction),
          `Direzione duplicata ${ex.direction} per uscita ${ex.id} in ${place.id}`
        );
        usedDirections.add(ex.direction);
        ringAngles.push({ id: ex.id, angleDeg: ex.ringAngleDeg, kind: 'exit' });
      }

      // 5. Verifica nessuna sovrapposizione angolare sull'anello 360°
      for (let i = 0; i < ringAngles.length; i++) {
        for (let j = i + 1; j < ringAngles.length; j++) {
          const a = ringAngles[i];
          const b = ringAngles[j];
          const raw = Math.abs(a.angleDeg - b.angleDeg);
          const angDiff = raw > 180 ? 360 - raw : raw;
          assert.ok(
            angDiff >= 10,
            `Sovrapposizione angolare in ${place.id} tra ${a.id} (${a.angleDeg}°) e ${b.id} (${b.angleDeg}°): ${angDiff.toFixed(1)}°`
          );
        }
      }

      // 7. Verifica 20-40 props di contorno naturali e nessuna collisione col punto di riferimento
      const propsRes = buildViewpointAmbientProps(
        place.id,
        vp.id,
        place.environmentTheme,
        vp.cameraPosition,
        vp.objects,
        vp.exits
      );
      assert.ok(
        propsRes.propCount >= 20 && propsRes.propCount <= 40,
        `Props fuori intervallo 20-40 in ${place.id}/${vp.id}: ${propsRes.propCount}`
      );
      for (const child of propsRes.group.children) {
        const d = Math.hypot(
          child.position.x - spec.landmarkPosition[0],
          child.position.z - spec.landmarkPosition[2]
        );
        assert.ok(
          d >= 2.6,
          `Prop di contorno collide col landmark in ${place.id}/${vp.id}: dist=${d.toFixed(2)}`
        );
      }

      // 7b. Verifica piano di profondità in primo piano (erba, cespugli, sassi, fiori)
      const fgRes = buildForegroundDepthLayer(
        place.id,
        vp.id,
        place.environmentTheme,
        vp.cameraPosition,
        vp.cameraLookAt,
        vp.objects,
        vp.exits
      );
      assert.ok(
        fgRes.foregroundCount >= 2,
        `Primo piano insufficiente in ${place.id}/${vp.id}: ${fgRes.foregroundCount}`
      );
    }

    // 7c. Verifica costruzione architettura dettagliata e tre piani di profondità per il luogo
    const landmarkBuild = buildPlaceIdentityArchitecture(spec);
    assert.ok(
      landmarkBuild.group.children.length >= 4,
      `Architettura incompleta per ${place.id}`
    );
    assert.ok(
      landmarkBuild.extraDetailMeshes.length >= 2,
      `Dettagli architettonici adattivi mancanti per ${place.id}`
    );
  }

  // 8. Controllo rigoroso assenza termini vietati su tutte le schede e file visivi
  const placesDir = path.resolve(process.cwd(), 'src/terrarkana/data/places');
  const placeSheetFiles = fs
    .readdirSync(placesDir)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => path.join(placesDir, f));

  const filesToScan = [
    ...placeSheetFiles,
    path.resolve(process.cwd(), 'src/terrarkana/data/places.ts'),
    path.resolve(process.cwd(), 'src/terrarkana/data/placeVisualSpecs.ts'),
    path.resolve(process.cwd(), 'src/terrarkana/three/placeLandmarks.ts'),
  ];
  const banned = ['enigmondo', 'prima media', 'seconda media', 'terza media', 'classe', 'classi'];
  for (const file of filesToScan) {
    const content = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of banned) {
      assert.equal(
        content.includes(term),
        false,
        `Trovato termine vietato "${term}" in ${file}`
      );
    }
  }

  console.log(
    `OK: verificate ${PLACES.length} scene panoramiche a 360° uniche, 0 disposizioni copiate, orientamento verso il centro e corrispondenza nome-edificio.`
  );
}

runPlaceIdentityTests();
