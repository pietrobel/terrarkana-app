import {
  CompassDirection,
  PlaceData,
  PlaceSheet,
  SceneExitData,
  SceneObjectData,
  Vec3Tuple,
  ViewpointData,
} from '../types.ts';
import { resolveCharacterHeightKey } from './characterHeights.ts';

export const PANORAMA_CENTER: Vec3Tuple = [0, 2.05, 0];
export const PANORAMA_OBJECT_RADIUS = 5.6;
export const PANORAMA_CHARACTER_RADIUS = 4.9;
export const PANORAMA_EXIT_RADIUS = 7.4;

export const COMPASS_ANGLES: Record<CompassDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

export const COMPASS_LABELS_IT: Record<CompassDirection, string> = {
  N: 'Nord',
  NE: 'Nord-Est',
  E: 'Est',
  SE: 'Sud-Est',
  S: 'Sud',
  SW: 'Sud-Ovest',
  W: 'Ovest',
  NW: 'Nord-Ovest',
};

const COMPASS_ORDER: CompassDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function normalizeAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function angularDistanceDeg(a: number, b: number): number {
  const diff = Math.abs(normalizeAngleDeg(a) - normalizeAngleDeg(b));
  return diff > 180 ? 360 - diff : diff;
}

export function angleFromXZ(x: number, z: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
  if (Math.abs(x) < 1e-4 && Math.abs(z) < 1e-4) return 0;
  return normalizeAngleDeg((Math.atan2(x, -z) * 180) / Math.PI);
}

export function positionOnRing(angleDeg: number, radius: number, y = 0): Vec3Tuple {
  const rad = (normalizeAngleDeg(angleDeg) * Math.PI) / 180;
  const x = Number((Math.sin(rad) * radius).toFixed(3));
  const z = Number((-Math.cos(rad) * radius).toFixed(3));
  return [x, y, z];
}

export function facingCenterRotationY(x: number, z: number): number {
  return Number(Math.atan2(-x, -z).toFixed(4));
}

export function nearestCompassDirection(angleDeg: number): CompassDirection {
  const norm = normalizeAngleDeg(angleDeg);
  const idx = Math.round(norm / 45) % 8;
  return COMPASS_ORDER[idx];
}

export function isValidRingAngle(angleDeg: unknown): angleDeg is number {
  return typeof angleDeg === 'number' && Number.isFinite(angleDeg) && angleDeg >= 0 && angleDeg < 360;
}

export function isValidCompassDirection(dir: unknown): dir is CompassDirection {
  return typeof dir === 'string' && dir in COMPASS_ANGLES;
}

export interface PanoramaPlaceReport {
  placeId: string;
  placeName: string;
  originalViewpoints: number;
  removedViewpoints: number;
  objectCount: number;
  characterCount: number;
  exitCount: number;
  exitDirections: Array<{ id: string; label: string; direction: CompassDirection; angleDeg: number }>;
}

/**
 * Converte il nome di un personaggio nel nome del file modello 3D atteso in assets/models/.
 */
export function resolveExpectedModelFilename(obj: SceneObjectData): string | null {
  if (obj.kind !== 'sprite_character') return null;
  if (obj.modelPath && obj.modelPath.trim().length > 0) {
    return obj.modelPath.trim().replace(/^\/?assets\/models\//i, '');
  }
  const stem = resolveCharacterHeightKey(obj.spritePath || obj.characterId || obj.name);
  if (!stem) return null;
  return `${stem}.glb`;
}

/**
 * Distribuisce uniformemente angoli lungo l'anello 360° evitando sovrapposizioni
 * con le direzioni delle uscite già fissate.
 */
function assignRingAngles(
  items: Array<{ id: string; preferredAngle: number }>,
  reservedAngles: number[]
): Map<string, number> {
  const result = new Map<string, number>();
  if (items.length === 0) return result;

  // Riserva una piccola fascia angolare intorno a ogni uscita per mantenere i varchi sempre liberi
  const sortedItems = [...items].sort((a, b) => a.preferredAngle - b.preferredAngle);
  const candidateSlots: number[] = [];
  const slotStep = 10;
  for (let deg = 0; deg < 360; deg += slotStep) {
    const clearOfExits = reservedAngles.every((exDeg) => angularDistanceDeg(deg, exDeg) >= 22);
    if (clearOfExits) {
      candidateSlots.push(deg);
    }
  }

  // Fallback se un luogo ha tantissime uscite
  const pool =
    candidateSlots.length >= sortedItems.length
      ? candidateSlots
      : Array.from({ length: 36 }, (_, i) => i * 10);

  const takenAngles: number[] = [...reservedAngles];
  const minDesiredGap = Math.max(20, Math.min(48, Math.floor(300 / Math.max(1, sortedItems.length + reservedAngles.length))));

  for (const item of sortedItems) {
    let bestDeg = pool[0];
    let bestScore = Infinity;

    for (const deg of pool) {
      const nearestTaken = takenAngles.reduce(
        (minD, t) => Math.min(minD, angularDistanceDeg(deg, t)),
        360
      );
      if (nearestTaken < 14) continue;
      const distFromPref = angularDistanceDeg(deg, item.preferredAngle);
      const crowdingPenalty = nearestTaken < minDesiredGap ? (minDesiredGap - nearestTaken) * 18 : 0;
      const score = distFromPref + crowdingPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestDeg = deg;
      }
    }

    // Se tutti gli slot erano troppo vicini, scegli lo slot più distante in assoluto
    if (bestScore === Infinity) {
      let maxGap = -1;
      for (const deg of pool) {
        const nearestTaken = takenAngles.reduce(
          (minD, t) => Math.min(minD, angularDistanceDeg(deg, t)),
          360
        );
        if (nearestTaken > maxGap) {
          maxGap = nearestTaken;
          bestDeg = deg;
        }
      }
    }

    const norm = normalizeAngleDeg(bestDeg);
    result.set(item.id, norm);
    takenAngles.push(norm);
  }

  return result;
}

/**
 * Assegna a ogni uscita una direzione cardinale/intercardinale fissa distinta sull'anello.
 */
function assignExitDirections(
  exits: SceneExitData[]
): Map<string, { direction: CompassDirection; angleDeg: number }> {
  const result = new Map<string, { direction: CompassDirection; angleDeg: number }>();
  const used = new Set<CompassDirection>();

  for (const ex of exits) {
    const preferredDeg = isValidRingAngle(ex.ringAngleDeg)
      ? ex.ringAngleDeg
      : angleFromXZ(ex.position[0], ex.position[2]);
    const preferredDir =
      ex.direction && isValidCompassDirection(ex.direction)
        ? ex.direction
        : nearestCompassDirection(preferredDeg);

    let chosenDir: CompassDirection = preferredDir;
    if (used.has(chosenDir)) {
      let bestDist = Infinity;
      for (const cand of COMPASS_ORDER) {
        if (used.has(cand)) continue;
        const d = angularDistanceDeg(COMPASS_ANGLES[cand], preferredDeg);
        if (d < bestDist) {
          bestDist = d;
          chosenDir = cand;
        }
      }
    }
    used.add(chosenDir);
    result.set(ex.id, { direction: chosenDir, angleDeg: COMPASS_ANGLES[chosenDir] });
  }

  return result;
}

export function validatePanoramaPlace(place: PlaceData): string[] {
  const warnings: string[] = [];
  const vp = place.viewpoints[0];
  if (!vp) {
    const msg = `[Terrarkana 360°] Il luogo "${place.id}" non ha alcun punto di vista.`;
    warnings.push(msg);
    console.warn(msg);
    return warnings;
  }
  for (const obj of vp.objects) {
    if (!isValidRingAngle(obj.ringAngleDeg)) {
      const msg = `[Terrarkana 360°] Oggetto/personaggio "${obj.id}" in "${place.id}" privo di ringAngleDeg valido.`;
      warnings.push(msg);
      console.warn(msg);
    }
  }
  for (const ex of vp.exits) {
    if (!isValidCompassDirection(ex.direction) || !isValidRingAngle(ex.ringAngleDeg)) {
      const msg = `[Terrarkana 360°] Uscita "${ex.id}" in "${place.id}" priva di direzione valida.`;
      warnings.push(msg);
      console.warn(msg);
    }
  }
  return warnings;
}

/**
 * Unifica tutti i punti di vista di un luogo in una sola scena 360° con:
 * - camera centrale fissa
 * - oggetti e personaggi disposti su un anello rivolti verso il centro
 * - uscite fisse su direzioni cardinali/intercardinali
 */
export function convertPlaceToPanorama360(
  sheet: PlaceSheet,
  placeInitialViewpointMap: Map<string, string>
): { sheet: PlaceSheet; report: PanoramaPlaceReport } {
  const originalViewpoints = sheet.viewpoints.length;
  const removedViewpoints = Math.max(0, originalViewpoints - 1);

  const mergedObjects: SceneObjectData[] = [];
  const seenObjIds = new Set<string>();
  const mergedExits: SceneExitData[] = [];
  const seenExitKeys = new Set<string>();

  let maxTrees = 12;
  const descriptionParts: string[] = [];

  for (const vp of sheet.viewpoints) {
    if (vp.maxTrees && vp.maxTrees > maxTrees) maxTrees = vp.maxTrees;
    if (vp.description && !descriptionParts.includes(vp.description)) {
      descriptionParts.push(vp.description);
    }

    for (const obj of vp.objects) {
      if (seenObjIds.has(obj.id)) continue;
      seenObjIds.add(obj.id);
      mergedObjects.push({ ...obj });
    }

    for (const ex of vp.exits) {
      // Elimina uscite puramente interne al luogo (ora tutto è nello stesso spazio 360°)
      if (!ex.targetPlaceId || ex.targetPlaceId === sheet.id) continue;
      const key = `${ex.targetPlaceId}:${ex.id}`;
      if (seenExitKeys.has(key)) continue;
      seenExitKeys.add(key);

      // Riadatta targetViewpointId al punto di vista unico del luogo di destinazione
      const resolvedTargetVpId =
        placeInitialViewpointMap.get(ex.targetPlaceId) ?? ex.targetViewpointId;
      mergedExits.push({
        ...ex,
        targetViewpointId: resolvedTargetVpId,
      });
    }
  }

  // 1. Assegna direzioni fisse sulle 8 rose dei venti alle uscite tra luoghi
  const exitDirMap = assignExitDirections(mergedExits);
  const placedExits: SceneExitData[] = mergedExits.map((ex) => {
    const dirInfo = exitDirMap.get(ex.id) ?? { direction: 'N' as CompassDirection, angleDeg: 0 };
    const pos = positionOnRing(dirInfo.angleDeg, PANORAMA_EXIT_RADIUS, 0);
    return {
      ...ex,
      direction: dirInfo.direction,
      ringAngleDeg: dirInfo.angleDeg,
      position: pos,
      rotationY: facingCenterRotationY(pos[0], pos[2]),
    };
  });

  // 2. Assegna angoli liberi sull'anello a tutti gli oggetti e personaggi
  const reservedExitAngles = placedExits.map((ex) => ex.ringAngleDeg ?? 0);
  const ringAngleMap = assignRingAngles(
    mergedObjects.map((o) => ({
      id: o.id,
      preferredAngle: isValidRingAngle(o.ringAngleDeg)
        ? o.ringAngleDeg
        : angleFromXZ(o.position[0], o.position[2]),
    })),
    reservedExitAngles
  );

  let characterCount = 0;
  let objectCount = 0;
  const placedObjects: SceneObjectData[] = mergedObjects.map((obj) => {
    const angleDeg = ringAngleMap.get(obj.id) ?? 0;
    const isChar = obj.kind === 'sprite_character';
    if (isChar) characterCount += 1;
    else objectCount += 1;

    const radius = isChar ? PANORAMA_CHARACTER_RADIUS : PANORAMA_OBJECT_RADIUS;
    const pos = positionOnRing(angleDeg, radius, obj.position[1] ?? 0);
    const modelFile = isChar ? resolveExpectedModelFilename(obj) : null;

    return {
      ...obj,
      ringAngleDeg: angleDeg,
      position: pos,
      rotationY: facingCenterRotationY(pos[0], pos[2]),
      ...(modelFile ? { modelPath: `assets/models/${modelFile}` } : {}),
    };
  });

  // Vista iniziale orientata verso il primo oggetto interattivo (preferendo personaggio/gioco)
  const primaryLookTarget =
    placedObjects.find((o) => o.exercisePlaceId || o.choraGameId || o.puzzleId) ??
    placedObjects[0] ??
    placedExits[0];
  const initLookPos: Vec3Tuple = primaryLookTarget
    ? [primaryLookTarget.position[0], 1.55, primaryLookTarget.position[2]]
    : [0, 1.55, -PANORAMA_OBJECT_RADIUS];

  const initialVp =
    sheet.viewpoints.find((v) => v.id === sheet.initialViewpointId) ?? sheet.viewpoints[0];

  const unifiedVp: ViewpointData = {
    id: sheet.initialViewpointId,
    name: initialVp?.name || sheet.name,
    description: descriptionParts.join(' '),
    center: [...PANORAMA_CENTER],
    isPanorama360: true,
    cameraPosition: [...PANORAMA_CENTER],
    cameraLookAt: initLookPos,
    maxTrees,
    objects: placedObjects,
    exits: placedExits,
  };

  const unifiedSheet: PlaceSheet = {
    ...sheet,
    initialViewpointId: unifiedVp.id,
    ringCenter: [...PANORAMA_CENTER],
    ringRadius: PANORAMA_OBJECT_RADIUS,
    removedViewpointsCount: removedViewpoints,
    viewpoints: [unifiedVp],
  };

  validatePanoramaPlace(unifiedSheet);

  return {
    sheet: unifiedSheet,
    report: {
      placeId: sheet.id,
      placeName: sheet.name,
      originalViewpoints,
      removedViewpoints,
      objectCount,
      characterCount,
      exitCount: placedExits.length,
      exitDirections: placedExits.map((e) => ({
        id: e.id,
        label: e.label,
        direction: e.direction ?? 'N',
        angleDeg: e.ringAngleDeg ?? 0,
      })),
    },
  };
}

export function buildPanoramaPlaceSheets(rawSheets: PlaceSheet[]): {
  sheets: PlaceSheet[];
  reports: PanoramaPlaceReport[];
} {
  const initialVpMap = new Map<string, string>();
  for (const s of rawSheets) {
    initialVpMap.set(s.id, s.initialViewpointId);
  }
  const sheets: PlaceSheet[] = [];
  const reports: PanoramaPlaceReport[] = [];
  for (const raw of rawSheets) {
    const converted = convertPlaceToPanorama360(raw, initialVpMap);
    sheets.push(converted.sheet);
    reports.push(converted.report);
  }
  return { sheets, reports };
}

/**
 * Posiziona un compagno dinamico (es. Timo, Aren o Nira) sull'anello 360°
 * mantenendo una fascia libera davanti a ogni uscita e vicino agli altri elementi.
 */
export function placeCompanionOnPanoramaRing(
  preferredPosition: Vec3Tuple | undefined,
  viewpoint: Pick<ViewpointData, 'objects' | 'exits' | 'center'>
): { position: Vec3Tuple; rotationY: number; ringAngleDeg: number } {
  const pref = preferredPosition ?? [1.9, 0, 0.4];
  const preferredDeg = angleFromXZ(pref[0], pref[2]);
  const exitAngles = viewpoint.exits.map((ex) =>
    isValidRingAngle(ex.ringAngleDeg) ? ex.ringAngleDeg : angleFromXZ(ex.position[0], ex.position[2])
  );
  const objectAngles = viewpoint.objects.map((o) =>
    isValidRingAngle(o.ringAngleDeg) ? o.ringAngleDeg : angleFromXZ(o.position[0], o.position[2])
  );

  let bestDeg = preferredDeg;
  let bestScore = Infinity;

  for (let deg = 0; deg < 360; deg += 5) {
    const minExitGap = exitAngles.reduce(
      (minD, a) => Math.min(minD, angularDistanceDeg(deg, a)),
      360
    );
    const minObjGap = objectAngles.reduce(
      (minD, a) => Math.min(minD, angularDistanceDeg(deg, a)),
      360
    );
    // Evita di coprire la visuale o il clic sulle uscite o su altri personaggi/oggetti
    const exitPenalty = minExitGap < 26 ? 1000 + (26 - minExitGap) * 40 : 0;
    const objPenalty = minObjGap < 18 ? 250 + (18 - minObjGap) * 20 : 0;
    const distFromPref = angularDistanceDeg(deg, preferredDeg);
    const score = exitPenalty + objPenalty + distFromPref;
    if (score < bestScore) {
      bestScore = score;
      bestDeg = deg;
    }
  }

  const pos = positionOnRing(bestDeg, PANORAMA_CHARACTER_RADIUS, 0);
  return {
    position: pos,
    rotationY: facingCenterRotationY(pos[0], pos[2]),
    ringAngleDeg: normalizeAngleDeg(bestDeg),
  };
}

