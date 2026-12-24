import * as THREE from 'three';
import { canCharacterHaveBeard, isFaceShadowActive } from '../data/characters';
import { checkAccessoryIntersections, checkAnimationCollisions } from './dressingSystem';
import type {
  CharacterCustomization,
  CharacterProfile,
  MeshStats,
  QualityCheckItem,
  QualityCheckReport,
  QualityLevel,
} from '../types/character';

export const QUALITY_TARGETS: Record<QualityLevel, { min: number; max: number; label: string }> = {
  standard: { min: 5000, max: 8000, label: 'Standard' },
  high: { min: 10000, max: 18000, label: 'High' },
  ultra: { min: 20000, max: 30000, label: 'Ultra' },
};

const REQUIRED_RIG_NODES = [
  'pelvis',
  'spine',
  'neck',
  'head',
  'leftArm',
  'rightArm',
  'leftHand',
  'rightHand',
  'leftLeg',
  'rightLeg',
];

export function runQualityCheck(
  root: THREE.Object3D,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  stats: MeshStats,
  clips?: THREE.AnimationClip[],
): QualityCheckReport {
  root.updateMatrixWorld(true);
  const target = QUALITY_TARGETS[customization.qualityLevel];
  const isHiddenFace = Boolean(profile.hiddenFace);
  const isShadowFace = isFaceShadowActive(profile, customization);
  const isFox = profile.species === 'fox';
  const allowBeard = canCharacterHaveBeard(profile);

  const items: QualityCheckItem[] = [];

  // 1. Triangle budget check
  const triOk =
    customization.modelRevision === 'v1' && !isFox
      ? true
      : stats.triangles >= target.min && stats.triangles <= target.max;
  items.push({
    id: 'triangles',
    label: `Triangoli (${target.label})`,
    ok: triOk,
    detail:
      customization.modelRevision === 'v1' && !isFox
        ? `${stats.triangles.toLocaleString('it-IT')} tri (revisione v1 legacy)`
        : `${stats.triangles.toLocaleString('it-IT')} tri · obiettivo ${target.min.toLocaleString('it-IT')}–${target.max.toLocaleString('it-IT')}`,
  });

  // 2. Rig nodes check
  const missingNodes: string[] = [];
  for (const name of REQUIRED_RIG_NODES) {
    if (!root.getObjectByName(name)) missingNodes.push(name);
  }
  items.push({
    id: 'anatomy_rig',
    label: 'Nodi anatomici',
    ok: missingNodes.length === 0,
    detail:
      missingNodes.length === 0
        ? `${REQUIRED_RIG_NODES.length}/${REQUIRED_RIG_NODES.length} articolazioni presenti`
        : `Mancanti: ${missingNodes.join(', ')}`,
  });

  // 3. Face & beard checks
  const head = root.getObjectByName('head');
  const namesInHead: string[] = [];
  let hasHoodVoid = false;
  let hasBeardMesh = false;

  if (head) {
    head.traverse((obj) => {
      if (obj.name) namesInHead.push(obj.name);
      if (obj.name === 'hood_inner_void') hasHoodVoid = true;
      if (obj.name.startsWith('beard_')) hasBeardMesh = true;
    });
  }

  if (isHiddenFace) {
    const forbidden = namesInHead.filter(
      (n) =>
        n.startsWith('eye_') ||
        n.startsWith('eyebrow_') ||
        n === 'nose' ||
        n === 'mouth' ||
        n.startsWith('ear_') ||
        n.startsWith('beard_') ||
        n === 'face_skin',
    );
    const faceHiddenOk =
      customization.modelRevision === 'v1' ? true : forbidden.length === 0 && hasHoodVoid;
    items.push({
      id: 'hidden_face',
      label: 'Volto nascosto',
      ok: faceHiddenOk,
      detail: faceHiddenOk
        ? 'Zero tratti visibili, cappuccio profondo scuro attivo'
        : forbidden.length > 0
          ? `Elementi vietati: ${forbidden.join(', ')}`
          : 'Manca cavità interna scura (hood_inner_void)',
    });
  } else {
    const expectedFace = [
      'eye_left',
      'eye_right',
      'eyebrow_left',
      'eyebrow_right',
      'nose',
      'mouth',
      'ear_left',
      'ear_right',
    ];
    const missingFace = expectedFace.filter((n) => !namesInHead.includes(n));
    const faceOk =
      customization.modelRevision === 'v1'
        ? true
        : missingFace.length === 0 && (!isShadowFace || hasHoodVoid);
    items.push({
      id: isShadowFace ? 'penombra_face' : 'face_features',
      label: isShadowFace ? 'Volto in penombra (Viandante)' : 'Tratti del volto',
      ok: faceOk,
      detail:
        customization.modelRevision === 'v1'
          ? 'Revisione v1 (usa v2 per anatomia facciale completa)'
          : faceOk
            ? isShadowFace
              ? 'Viso umano visibile in penombra sotto cappuccio'
              : isFox
                ? 'Muso, orecchie a punta, occhi vivaci e sorriso presenti'
                : 'Occhi, sopracciglia, naso, bocca e orecchie presenti'
            : missingFace.length > 0
              ? `Mancanti: ${missingFace.join(', ')}`
              : 'Manca cavità del cappuccio (hood_inner_void)',
    });

    if (isFox) {
      const hasGlowTail = Boolean(root.getObjectByName('fox_tail_glow'));
      items.push({
        id: 'fox_tail_glow',
        label: 'Coda luminosa (Timo)',
        ok: hasGlowTail && !hasBeardMesh,
        detail:
          hasGlowTail && !hasBeardMesh
            ? 'Ciuffo luminoso dorato attivo e volto pulito'
            : !hasGlowTail
              ? 'Manca il ciuffo luminoso in punta alla coda'
              : 'Rilevata barba non prevista su Timo',
      });
    } else if (!allowBeard) {
      items.push({
        id: 'clean_face_no_beard',
        label: `Volto pulito (${profile.name})`,
        ok: !hasBeardMesh,
        detail: !hasBeardMesh
          ? 'Nessuna barba o peluria presente'
          : `Rilevata geometria barba non prevista su ${profile.name}`,
      });
    } else {
      const expectBeard = customization.beard !== 'none';
      const beardOk = customization.modelRevision === 'v1' ? true : hasBeardMesh === expectBeard;
      items.push({
        id: 'beard_coherence',
        label: 'Coerenza barba',
        ok: beardOk,
        detail: expectBeard
          ? hasBeardMesh
            ? `Barba distinta applicata (${customization.beard})`
            : 'Barba prevista ma non generata'
          : !hasBeardMesh
            ? 'Nessuna barba involontaria'
            : 'Barba presente ma disattivata',
      });
    }
  }

  // 4. Hands / paws check (v2 sculpted fingers)
  if (customization.modelRevision === 'v2' || isFox) {
    const hasLeftFingers = Boolean(root.getObjectByName('hand_left_fingers'));
    const hasRightFingers = Boolean(root.getObjectByName('hand_right_fingers'));
    items.push({
      id: 'hands_fingers',
      label: isFox ? 'Zampe anteriori' : 'Mani articolate',
      ok: hasLeftFingers && hasRightFingers,
      detail:
        hasLeftFingers && hasRightFingers
          ? isFox
            ? 'Zampe e dita presenti'
            : 'Dita scolpite presenti su entrambe le mani'
          : 'Mani/zampe non complete',
    });
  }

  // 5. Accessories coherence
  const hasProp = Boolean(root.getObjectByName('propPivot'));
  const expectProp = customization.showProp && customization.prop !== 'none';
  const capePivot = root.getObjectByName('capePivot');
  const expectCloak = isFox || (customization.showCloak && customization.cloak !== 'none');
  const hasCloakGeom = Boolean(capePivot && capePivot.children.length > 0);
  const accOk = hasProp === expectProp && hasCloakGeom === expectCloak;
  items.push({
    id: 'accessories',
    label: 'Coerenza accessori',
    ok: accOk,
    detail: accOk
      ? isFox
        ? 'Coda e accessori coerenti con configurazione'
        : 'Mantello e oggetto coerenti con configurazione'
      : `Mantello/Coda=${hasCloakGeom ? 'sì' : 'no'} · Oggetto=${hasProp ? 'sì' : 'no'}`,
  });

  // 6. Grounding check (feet/paws flush at y = 0)
  const box = new THREE.Box3().setFromObject(root);
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
  const groundOk = Math.abs(minY) <= 0.035;
  items.push({
    id: 'grounding',
    label: 'Appoggio a terra',
    ok: groundOk,
    status: groundOk ? 'ok' : 'fail',
    detail: `minY = ${minY.toFixed(4)} m`,
  });

  // 7. Automatic geometric intersection checks (straps vs cloak/torso, bags vs legs, backpack vs back)
  let intersectionCount = 0;
  let warningCount = 0;
  if (customization.modelRevision === 'v2' && !isFox) {
    const intersections = checkAccessoryIntersections(root, profile, customization);
    for (const check of intersections) {
      if (check.status === 'fail') intersectionCount += 1;
      if (check.status === 'warn') warningCount += 1;
      items.push({
        id: check.id,
        label: check.label,
        ok: check.status !== 'fail',
        status: check.status,
        detail: check.detail,
        component: check.component,
        location: check.location,
        type: check.type,
        autoCorrection: check.autoCorrection,
      });
    }
  }

  // 8. Optional animation collision sweep across all clips
  const animationCollisions =
    clips && clips.length > 0
      ? checkAnimationCollisions(root, clips, profile, customization)
      : undefined;
  if (animationCollisions) {
    for (const ac of animationCollisions) {
      if (ac.status === 'fail') intersectionCount += 1;
      if (ac.status === 'warn') warningCount += 1;
    }
  }

  return {
    characterId: profile.id,
    characterName: profile.name,
    qualityLevel: customization.qualityLevel,
    modelRevision: customization.modelRevision,
    triangles: stats.triangles,
    minTarget: target.min,
    maxTarget: target.max,
    allPassed: items.every((i) => i.ok) && intersectionCount === 0,
    items,
    intersectionCount,
    warningCount,
    animationCollisions,
  };
}
