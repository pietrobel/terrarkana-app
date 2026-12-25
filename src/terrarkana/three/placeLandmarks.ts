import * as THREE from 'three';
import { PlaceVisualSpec } from '../types.ts';
import {
  createNonUniformGroundTexture,
  createNonUniformWallTexture,
  createSeededRng,
  createStoneSlabsTexture,
  createWoodPlankTexture,
  getLinearAoTexture,
  getSoftContactShadowTexture,
  getWearStainTexture,
  jitterLowPolyStoneGeometry,
  makeTonalColor,
} from './atmosphereAndFoliage.ts';

function createFallbackTex(hex = '#cbd5e1'): THREE.DataTexture {
  const c = new THREE.Color(hex);
  const tex = new THREE.DataTexture(
    new Uint8Array([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255]),
    1,
    1
  );
  tex.needsUpdate = true;
  return tex;
}

function createEngravedPlateTexture(
  label: string,
  bgHex: string,
  fgHex: string,
  borderHex: string
): THREE.Texture {
  if (typeof document === 'undefined') return createFallbackTex(bgHex);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 58px Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMosaicTileTexture(
  lightHex: string,
  blueHex: string,
  goldHex: string,
  maxAnisotropy: number
): THREE.Texture {
  if (typeof document === 'undefined') return createFallbackTex(lightHex);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cells = 8;
    const size = 512 / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const isBlue = (r + c) % 2 === 1;
        ctx.fillStyle = isBlue ? blueHex : lightHex;
        ctx.fillRect(c * size, r * size, size, size);

        // Sottile fuga e giunto visibile tra le tessere del mosaico
        ctx.strokeStyle = isBlue ? 'rgba(248, 250, 252, 0.32)' : 'rgba(29, 78, 216, 0.25)';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * size + 2, r * size + 2, size - 4, size - 4);
      }
    }
    ctx.strokeStyle = goldHex;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 500, 500);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createParchmentTexture(): THREE.Texture {
  if (typeof document === 'undefined') return createFallbackTex('#f3e7c8');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f3e7c8';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#9a6b39';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 180);
    ctx.fillStyle = '#5b3c22';
    for (let row = 0; row < 5; row++) {
      ctx.fillRect(28, 32 + row * 28, 175 - (row % 2) * 35, 8);
    }
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(200, 134, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEngravedTriangleTexture(): THREE.Texture {
  if (typeof document === 'undefined') return createFallbackTex('#475569');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 236);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(212, 206);
    ctx.lineTo(44, 206);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 92);
    ctx.lineTo(170, 180);
    ctx.lineTo(86, 180);
    ctx.closePath();
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh && !m.userData.noShadowCast) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

function addCornerAoStrip(
  parent: THREE.Group,
  width: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  opacity = 0.36
) {
  const tex = getSoftContactShadowTexture();
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  pad.name = 'corner_ao_pad';
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, y, z);
  pad.userData.noShadowCast = true;
  pad.userData.isAo = true;
  parent.add(pad);
}

/** Occlusione ambientale leggera sotto sporgenze, architravi, cornicioni e falde */
function addOverhangAoBand(
  parent: THREE.Group,
  width: number,
  dropHeight: number,
  x: number,
  yTop: number,
  z: number,
  rotY = 0,
  opacity = 0.34
) {
  const band = new THREE.Mesh(
    new THREE.PlaneGeometry(width, dropHeight),
    new THREE.MeshBasicMaterial({
      map: getLinearAoTexture(),
      transparent: true,
      depthWrite: false,
      opacity,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  band.name = 'overhang_ao_band';
  band.position.set(x, yTop - dropHeight * 0.5, z);
  band.rotation.y = rotY;
  band.userData.noShadowCast = true;
  band.userData.isAo = true;
  parent.add(band);
}

/** Occlusione ambientale lungo la linea d'incontro tra due superfici (muri, balaustre, basamenti) */
function addWallFloorSeamAo(
  parent: THREE.Group,
  length: number,
  spreadDepth: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  opacity = 0.34
) {
  const seam = new THREE.Mesh(
    new THREE.PlaneGeometry(length, spreadDepth),
    new THREE.MeshBasicMaterial({
      map: getLinearAoTexture(),
      transparent: true,
      depthWrite: false,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  seam.name = 'seam_ao_strip';
  seam.rotation.order = 'YXZ';
  seam.rotation.y = rotY;
  seam.rotation.x = -Math.PI / 2;
  seam.position.set(x, y, z);
  seam.userData.noShadowCast = true;
  seam.userData.isAo = true;
  parent.add(seam);
}

/** Macchie di umidità sulle pareti e sporco alla base degli angoli */
function addWallMoisturePatch(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  width: number,
  height: number,
  opacity = 0.42,
  extraDetailMeshes?: THREE.Object3D[]
) {
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: getWearStainTexture(),
      transparent: true,
      depthWrite: false,
      opacity,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  patch.name = 'moisture_stain_patch';
  patch.position.set(x, y, z);
  patch.rotation.y = rotY;
  patch.userData.noShadowCast = true;
  patch.userData.isImperfectionDetail = true;
  parent.add(patch);
  if (extraDetailMeshes) {
    extraDetailMeshes.push(patch);
  }
}

/** Colonna scolpita con leggere variazioni di diametro, geometria low-poly non uniforme, muschio e AO alla base */
function addDetailedColumn(
  parent: THREE.Group,
  x: number,
  yBase: number,
  z: number,
  shaftHeight: number,
  radius: number,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  capAccentMat: THREE.Material,
  extraDetailMeshes: THREE.Object3D[],
  rng?: () => number
) {
  const jitterSeed = x * 13.7 + z * 7.3 + shaftHeight;
  const colRandA = rng ? rng() : ((Math.sin(jitterSeed) * 0.5) + 0.5);
  const colRandB = rng ? rng() : ((Math.cos(jitterSeed * 1.4) * 0.5) + 0.5);
  const rVaried = radius * (0.91 + colRandA * 0.18);
  const hVaried = shaftHeight * (0.97 + colRandB * 0.06);

  const plinthGeo = jitterLowPolyStoneGeometry(
    new THREE.BoxGeometry(rVaried * 2.6, 0.22, rVaried * 2.6),
    jitterSeed,
    0.045,
    0.03
  );
  const plinth = new THREE.Mesh(plinthGeo, trimMat);
  plinth.position.set(x, yBase + 0.11, z);
  plinth.rotation.y = (colRandA - 0.5) * 0.04;

  const torusGeo = jitterLowPolyStoneGeometry(
    new THREE.CylinderGeometry(rVaried * 1.08, rVaried * 1.24, 0.14, 10),
    jitterSeed + 2.1,
    0.04,
    0.025
  );
  const torusBase = new THREE.Mesh(torusGeo, stoneMat);
  torusBase.position.set(x, yBase + 0.29, z);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(rVaried * (0.83 + colRandB * 0.06), rVaried, hVaried, 10),
    stoneMat
  );
  shaft.name = 'column_drum';
  shaft.position.set(x, yBase + 0.36 + hVaried / 2, z);
  shaft.rotation.z = (colRandA - 0.5) * 0.018;
  shaft.rotation.x = (colRandB - 0.5) * 0.018;

  // Anello di collarino e capitello a echino + abaco
  const neckRing = new THREE.Mesh(
    new THREE.TorusGeometry(rVaried * 0.9, 0.035, 6, 12),
    capAccentMat
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(x, yBase + 0.36 + hVaried - 0.06, z);

  const echinus = new THREE.Mesh(
    new THREE.CylinderGeometry(rVaried * 1.25, rVaried * 0.88, 0.18, 10),
    trimMat
  );
  echinus.position.set(x, yBase + 0.45 + hVaried, z);

  const abacusGeo = jitterLowPolyStoneGeometry(
    new THREE.BoxGeometry(rVaried * 2.55, 0.16, rVaried * 2.55),
    jitterSeed + 4.9,
    0.035,
    0.02
  );
  const abacus = new THREE.Mesh(abacusGeo, capAccentMat);
  abacus.position.set(x, yBase + 0.62 + hVaried, z);

  addCornerAoStrip(parent, rVaried * 4.4, rVaried * 4.4, x, yBase + 0.015, z, 0.44);
  addOverhangAoBand(
    parent,
    rVaried * 2.45,
    0.26,
    x,
    yBase + 0.54 + hVaried,
    z + rVaried * 1.26,
    0,
    0.24
  );
  parent.add(plinth, torusBase, shaft, neckRing, echinus, abacus);
  extraDetailMeshes.push(neckRing, echinus);
}

/** Nicchia incassata nella pietra con arco superiore e piccola anfora/busto */
function addWallNiche(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  frameMat: THREE.Material,
  recessMat: THREE.Material,
  relicMat: THREE.Material,
  extraDetailMeshes: THREE.Object3D[]
) {
  const niche = new THREE.Group();
  niche.position.set(x, y, z);
  niche.rotation.y = rotY;

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.12), recessMat);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.2), frameMat);
  frameL.position.set(-0.32, 0, 0.04);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.2), frameMat);
  frameR.position.set(0.32, 0, 0.04);
  const archHead = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.24), frameMat);
  archHead.position.set(0, 0.54, 0.05);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.24), frameMat);
  sill.position.set(0, -0.48, 0.06);

  const miniUrn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.34, 8), relicMat);
  miniUrn.position.set(0, -0.24, 0.07);
  miniUrn.rotation.z = 0.05;

  addOverhangAoBand(niche, 0.62, 0.36, 0, 0.45, 0.09, 0, 0.32);
  niche.add(back, frameL, frameR, archHead, sill, miniUrn);
  parent.add(niche);
  extraDetailMeshes.push(niche);
}

/** Pietre sporgenti, angoli scheggiati, crepe, sporco nelle fessure, umidità e muschio alla base */
function addMasonryWearAndVines(
  parent: THREE.Group,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  spreadX: number,
  spreadY: number,
  stoneMat: THREE.Material,
  darkCrackMat: THREE.Material,
  vineMat: THREE.Material,
  rng: () => number,
  extraDetailMeshes: THREE.Object3D[]
) {
  // Pietre sporgenti irregolari sfalsate
  for (let i = 0; i < 3; i++) {
    const protrudingGeo = jitterLowPolyStoneGeometry(
      new THREE.BoxGeometry(0.32 + rng() * 0.2, 0.18 + rng() * 0.1, 0.24),
      i * 5.7 + anchorX,
      0.08,
      0.06
    );
    const protruding = new THREE.Mesh(protrudingGeo, stoneMat);
    protruding.position.set(
      anchorX + (rng() - 0.5) * spreadX,
      anchorY + 0.2 + rng() * spreadY,
      anchorZ + (rng() - 0.5) * 0.22
    );
    protruding.rotation.set((rng() - 0.5) * 0.08, (rng() - 0.5) * 0.22, (rng() - 0.5) * 0.08);
    protruding.userData.isImperfectionDetail = true;
    parent.add(protruding);
    extraDetailMeshes.push(protruding);
  }

  // Angolo scheggiato e scagliatura di pietra alla base
  const chippedCorner = new THREE.Mesh(
    jitterLowPolyStoneGeometry(new THREE.DodecahedronGeometry(0.15 + rng() * 0.06, 0), anchorX + 3.3, 0.14, 0.1),
    stoneMat
  );
  chippedCorner.name = 'chipped_corner_stone';
  chippedCorner.position.set(
    anchorX + (rng() - 0.5) * 0.35,
    anchorY + 0.07,
    anchorZ + 0.24
  );
  chippedCorner.scale.set(1.2, 0.62, 0.9);
  chippedCorner.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI, (rng() - 0.5) * 0.2);
  chippedCorner.userData.isImperfectionDetail = true;
  parent.add(chippedCorner);
  extraDetailMeshes.push(chippedCorner);

  // Sporco scuro nella fessura di base
  const creviceDirt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.12), darkCrackMat);
  creviceDirt.name = 'crevice_dirt_strip';
  creviceDirt.position.set(anchorX, anchorY + 0.02, anchorZ + 0.18);
  creviceDirt.rotation.y = (rng() - 0.5) * 0.16;
  creviceDirt.userData.isImperfectionDetail = true;
  parent.add(creviceDirt);
  extraDetailMeshes.push(creviceDirt);

  // Crepa scura nella muratura
  const crack = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.55 + rng() * 0.35, 0.065), darkCrackMat);
  crack.position.set(
    anchorX + (rng() - 0.5) * spreadX * 0.7,
    anchorY + 0.3 + rng() * spreadY * 0.7,
    anchorZ + 0.16
  );
  crack.rotation.z = (rng() - 0.5) * 0.45;
  crack.userData.isImperfectionDetail = true;
  parent.add(crack);
  extraDetailMeshes.push(crack);

  // Macchia di umidità sulla parete bassa
  addWallMoisturePatch(
    parent,
    anchorX + (rng() - 0.5) * 0.25,
    anchorY + 0.38,
    anchorZ + 0.22,
    0,
    0.85 + rng() * 0.35,
    0.65 + rng() * 0.25,
    0.44,
    extraDetailMeshes
  );

  // Muschio alla base + tralci rampicanti
  for (let v = 0; v < 4; v++) {
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16 + rng() * 0.1, 0),
      vineMat
    );
    leaf.name = v === 0 ? 'basal_moss_tuft' : 'vine_leaf';
    leaf.position.set(
      anchorX + (v - 1.5) * 0.22 + (rng() - 0.5) * 0.15,
      anchorY + (v === 0 ? 0.08 : 0.18 + v * 0.32),
      anchorZ + 0.2
    );
    leaf.scale.set(v === 0 ? 1.45 : 1.2, v === 0 ? 0.55 : 0.78, 0.7);
    leaf.rotation.y = rng() * Math.PI;
    leaf.userData.isImperfectionDetail = true;
    parent.add(leaf);
    extraDetailMeshes.push(leaf);
  }
}

/** Travi in legno e file di tegole in terracotta per coperture e porticati con AO sotto la sporgenza */
function addTerracottaTilesAndBeams(
  parent: THREE.Group,
  width: number,
  depth: number,
  centerY: number,
  centerZ: number,
  tiltX: number,
  tileMat: THREE.Material,
  beamMat: THREE.Material,
  extraDetailMeshes: THREE.Object3D[]
) {
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, centerY, centerZ);
  roofGroup.rotation.x = tiltX;

  // Travi portanti sotto la falda
  const beamCount = 3;
  for (let b = 0; b < beamCount; b++) {
    const bx = ((b / (beamCount - 1)) - 0.5) * (width * 0.78);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, depth + 0.18), beamMat);
    beam.position.set(bx, -0.06, 0);
    roofGroup.add(beam);
    extraDetailMeshes.push(beam);
  }

  // File sovrapposte di tegole in terracotta
  const rowCount = 4;
  for (let r = 0; r < rowCount; r++) {
    const rz = ((r / (rowCount - 1)) - 0.5) * (depth * 0.72);
    const row = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, 0.09, depth / rowCount + 0.08),
      tileMat
    );
    row.position.set(0, 0.06 + r * 0.025, rz);
    row.rotation.x = -0.08;
    roofGroup.add(row);
  }

  addOverhangAoBand(roofGroup, width * 0.94, 0.28, 0, -0.06, depth * 0.44, 0, 0.3);
  parent.add(roofGroup);
}

/** Gradini consumati non perfettamente uguali con fessure scure, schegge e ombreggiatura di base */
function addWornSteps(
  parent: THREE.Group,
  width: number,
  count: number,
  startY: number,
  startZ: number,
  stepHeight: number,
  stepDepth: number,
  stoneLightMat: THREE.Material,
  stoneMidMat: THREE.Material,
  rng: () => number,
  extraDetailMeshes: THREE.Object3D[]
) {
  for (let s = 0; s < count; s++) {
    const stepW = (width - s * 0.16) * (0.97 + (rng() - 0.5) * 0.05);
    const hVar = stepHeight * (0.94 + rng() * 0.12);
    const dVar = (stepDepth + 0.06) * (0.95 + rng() * 0.1);
    const stepGeo = jitterLowPolyStoneGeometry(
      new THREE.BoxGeometry(stepW, hVar, dVar),
      s * 4.7 + width,
      0.032,
      0.025
    );
    const step = new THREE.Mesh(stepGeo, s % 2 === 0 ? stoneLightMat : stoneMidMat);
    step.position.set(
      (rng() - 0.5) * 0.05,
      startY + hVar / 2 + s * stepHeight,
      startZ - s * stepDepth
    );
    step.rotation.set((rng() - 0.5) * 0.012, (rng() - 0.5) * 0.022, (rng() - 0.5) * 0.014);
    parent.add(step);

    // Sporco nella fessura sotto l'alzata del gradino
    const riserGrime = new THREE.Mesh(
      new THREE.PlaneGeometry(stepW * 0.92, Math.max(0.08, stepHeight * 0.55)),
      new THREE.MeshBasicMaterial({
        map: getLinearAoTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.32,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    riserGrime.position.set(step.position.x, startY + s * stepHeight + stepHeight * 0.25, startZ - s * stepDepth + dVar * 0.51);
    riserGrime.userData.noShadowCast = true;
    riserGrime.userData.isAo = true;
    parent.add(riserGrime);

    // Pietra d'angolo scheggiata/consumata sul bordo del gradino
    const chip = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.24, stepHeight * 0.65, 0.16), s * 9.1, 0.1, 0.06),
      stoneMidMat
    );
    chip.name = 'chipped_step_corner';
    chip.position.set(
      (s % 2 === 0 ? 1 : -1) * (stepW * 0.44),
      startY + s * stepHeight + 0.06,
      startZ - s * stepDepth + stepDepth * 0.42
    );
    chip.rotation.y = (rng() - 0.5) * 0.28;
    chip.userData.isImperfectionDetail = true;
    parent.add(chip);
    extraDetailMeshes.push(chip);
  }
  addCornerAoStrip(parent, width + 0.5, stepDepth * count + 0.6, 0, startY + 0.012, startZ - (stepDepth * count) * 0.4, 0.4);
}

/** Tre piani di profondità sullo sfondo: colline intermedie e catene montuose chiare sfumate dalla nebbia */
function buildHorizonSilhouettes(
  spec: PlaceVisualSpec,
  rng: () => number,
  exitAngles: number[] = []
): THREE.Group {
  const g = new THREE.Group();
  g.name = `horizon_${spec.layoutKind}`;
  const { palette } = spec;
  const horizonColor = new THREE.Color(palette.skyHorizonHex);

  const nudgeAwayFromPaths = (angle: number, minGapRad = 0.24): number => {
    if (exitAngles.length === 0) return angle;
    let adjusted = angle;
    for (let pass = 0; pass < 3; pass++) {
      for (const ea of exitAngles) {
        let diff = Math.atan2(Math.sin(adjusted - ea), Math.cos(adjusted - ea));
        if (Math.abs(diff) < minGapRad) {
          const sign = diff >= 0 ? 1 : -1;
          adjusted = ea + sign * minGapRad;
        }
      }
    }
    return adjusted;
  };

  const midHillColor = new THREE.Color(
    spec.layoutKind === 'milestone_trail' ? palette.foliageBaseColor : palette.stoneMid
  ).lerp(horizonColor, 0.52);

  const farMountainColor = new THREE.Color(palette.stoneLight).lerp(horizonColor, 0.74);

  const midHillMat = new THREE.MeshStandardMaterial({
    color: midHillColor,
    roughness: 0.95,
    flatShading: true,
  });
  const farMountainMat = new THREE.MeshStandardMaterial({
    color: farMountainColor,
    roughness: 0.98,
    flatShading: true,
  });

  if (
    spec.layoutKind === 'harbor_scales_quay' ||
    spec.layoutKind === 'cliff_watchtower' ||
    spec.layoutKind === 'coordinate_lighthouse' ||
    spec.layoutKind === 'chora_harbor_quay' ||
    spec.layoutKind === 'chora_sea_cliff' ||
    spec.layoutKind === 'preludio_harbor_dock' ||
    spec.layoutKind === 'preludio_lighthouse_warehouse' ||
    spec.layoutKind === 'preludio_cliff_gallery' ||
    spec.layoutKind === 'preludio_beacon_tower' ||
    spec.layoutKind === 'preludio_fishers_quay' ||
    spec.layoutKind === 'preludio_gulls_cliff'
  ) {
    // Promontori lontani nella foschia marina + faraglioni e velieri
    const rockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.stoneDark).lerp(horizonColor, 0.38),
      roughness: 0.92,
      flatShading: true,
    });
    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 8; i++) {
      const a = nudgeAwayFromPaths((i / 8) * Math.PI * 2 + 0.25, 0.22);
      const midDist = 31 + (i % 2) * 6;
      const stack = new THREE.Mesh(
        new THREE.ConeGeometry(3.2 + rng() * 2.0, 4.4 + (i % 3) * 1.8, 7),
        rockMat
      );
      stack.position.set(Math.cos(a) * midDist, 1.4, Math.sin(a) * midDist);
      stack.rotation.y = rng() * Math.PI;
      g.add(stack);

      // Catena di montagne costiere lontane sfumate dalla nebbia
      const farDist = 54 + (i % 2) * 8;
      const farRidge = new THREE.Mesh(
        new THREE.ConeGeometry(12.5 + rng() * 4.5, 9.2 + (i % 3) * 3.2, 8),
        farMountainMat
      );
      farRidge.position.set(Math.cos(a + 0.18) * farDist, 3.6, Math.sin(a + 0.18) * farDist);
      farRidge.scale.set(1.5, 0.85, 0.95);
      farRidge.rotation.y = a;
      g.add(farRidge);

      if (i % 2 === 0) {
        const boatAngle = nudgeAwayFromPaths(a + 0.34, 0.2);
        const boatX = Math.cos(boatAngle) * 25;
        const boatZ = Math.sin(boatAngle) * 25;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 6), rockMat);
        mast.position.set(boatX, 1.2, boatZ);
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), sailMat);
        sail.position.set(boatX + 0.45, 1.5, boatZ);
        sail.rotation.y = boatAngle;
        g.add(mast, sail);
      }
    }
    return g;
  }

  // Secondo piano: colline morbide di media distanza (lasciano valli aperte lungo i sentieri in uscita)
  const hillCount = spec.layoutKind === 'milestone_trail' ? 12 : 10;
  for (let i = 0; i < hillCount; i++) {
    const a = nudgeAwayFromPaths((i / hillCount) * Math.PI * 2 + 0.16, 0.26);
    const dist = 34 + (i % 3) * 3.5;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(7.2 + (i % 3) * 1.8, 3.8 + (i % 3) * 1.4, 8),
      midHillMat
    );
    hill.position.set(Math.cos(a) * dist, 1.15, Math.sin(a) * dist);
    hill.rotation.y = a * 0.6;
    hill.scale.set(1.35, 0.85 + (i % 2) * 0.2, 1.0);
    g.add(hill);
  }

  // Terzo piano: catene montuose più chiare, sfumate dalla foschia all'orizzonte
  const peakCount = 12;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.32;
    const dist = 54 + (i % 2) * 7;
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(13.5 + (i % 3) * 3.2, 9.8 + (i % 4) * 2.6, 8),
      farMountainMat
    );
    mountain.position.set(Math.cos(a) * dist, 4.1, Math.sin(a) * dist);
    mountain.rotation.y = a * 0.45;
    mountain.scale.set(1.45, 0.92, 0.9);
    g.add(mountain);
  }
  return g;
}

export function buildPlaceIdentityArchitecture(
  spec: PlaceVisualSpec,
  maxAnisotropy = 4,
  isCompleted = false,
  viewpointId?: string,
  exitAngles: number[] = []
): {
  group: THREE.Group;
  extraDetailMeshes: THREE.Object3D[];
} {
  const rng = createSeededRng(`arch:${spec.placeId}`);
  const group = new THREE.Group();
  group.name = `place_architecture_${spec.placeId}`;
  const extraDetailMeshes: THREE.Object3D[] = [];
  const { palette } = spec;

  const addCompletionBrazier = (
    parent: THREE.Object3D,
    bx: number,
    by: number,
    bz: number,
    flameHex = 0xfbbf24,
    lit = isCompleted
  ) => {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.18, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45, metalness: 0.65 })
    );
    bowl.position.set(bx, by + 0.14, bz);
    parent.add(bowl);
    if (lit) {
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({
          color: flameHex,
          emissive: flameHex,
          emissiveIntensity: 1.55,
          roughness: 0.2,
        })
      );
      flame.scale.set(0.9, 1.45, 0.9);
      flame.position.set(bx, by + 0.48, bz);
      flame.name = 'completion_lit_flame';
      flame.userData.noShadowCast = true;
      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.04, 6, 16),
        new THREE.MeshBasicMaterial({ color: flameHex, transparent: true, opacity: 0.55 })
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(bx, by + 0.32, bz);
      glowRing.userData.noShadowCast = true;
      parent.add(flame, glowRing);
    }
  };

  const isWaterPlace = Boolean(palette.waterColor !== undefined && spec.layoutKind !== 'market_fountain_plaza');
  const groundTex = createNonUniformGroundTexture(
    palette.groundColor,
    spec.placeId,
    isWaterPlace,
    maxAnisotropy
  );
  const basePlane = new THREE.Mesh(
    new THREE.CircleGeometry(72, 48),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: groundTex,
      roughness: isWaterPlace ? 0.24 : 0.94,
      metalness: isWaterPlace ? 0.22 : 0.0,
    })
  );
  basePlane.rotation.x = -Math.PI / 2;
  basePlane.position.y = isWaterPlace ? -0.36 : -0.05;
  basePlane.receiveShadow = true;
  group.add(basePlane);

  const stoneSlabTex = createStoneSlabsTexture(
    palette.pavingPrimary,
    palette.stoneDark,
    spec.placeId,
    5,
    maxAnisotropy
  );
  const woodPlankTex = createWoodPlankTexture(
    palette.pavingPrimary,
    spec.placeId,
    3,
    4,
    maxAnisotropy
  );

  // Chiazze naturali di erba diversa e terra battuta sui luoghi non interamente d'acqua
  if (!isWaterPlace) {
    const patchColors = [
      new THREE.Color(palette.foliageBaseColor).offsetHSL(0.02, 0.04, 0.06).getHex(),
      new THREE.Color(palette.foliageBaseColor).offsetHSL(-0.02, -0.03, -0.05).getHex(),
      0x8b7350,
    ];
    for (let p = 0; p < 12; p++) {
      const a = (p / 12) * Math.PI * 2 + rng() * 0.4;
      const rad = 11.4 + rng() * 8.5;
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(1.4 + rng() * 1.6, 10),
        new THREE.MeshStandardMaterial({
          color: patchColors[p % patchColors.length],
          roughness: 0.96,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      patch.rotation.x = -Math.PI / 2;
      patch.scale.set(1.3, 0.78 + rng() * 0.4, 1);
      patch.rotation.z = rng() * Math.PI;
      patch.position.set(Math.cos(a) * rad, -0.022, Math.sin(a) * rad);
      patch.receiveShadow = true;
      group.add(patch);
      if (p >= 6) extraDetailMeshes.push(patch);
    }
  }

  const wallTexLight = createNonUniformWallTexture(palette.stoneLight, `${spec.placeId}:light`, 2, 2, maxAnisotropy);
  const wallTexMid = createNonUniformWallTexture(palette.stoneMid, `${spec.placeId}:mid`, 2, 2, maxAnisotropy);
  const wallTexDark = createNonUniformWallTexture(palette.stoneDark, `${spec.placeId}:dark`, 2, 2, maxAnisotropy);

  const stoneLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTexLight,
    roughness: 0.8,
    metalness: 0.04,
  });
  const stoneMidMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTexMid,
    roughness: 0.85,
    metalness: 0.05,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTexDark,
    roughness: 0.88,
    metalness: 0.08,
  });
  const makeStoneVariantMat = (baseHex: number, lShift: number, mapTex?: THREE.Texture) =>
    new THREE.MeshStandardMaterial({
      color: makeTonalColor(mapTex ? 0xffffff : baseHex, (rng() - 0.5) * 0.012, -0.02, lShift),
      map: mapTex,
      roughness: 0.84,
      metalness: 0.05,
    });
  const slabPavingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneSlabTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const pavingSecondaryMat = new THREE.MeshStandardMaterial({
    color: palette.pavingSecondary,
    map: wallTexMid,
    roughness: 0.78,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accentColor,
    emissive: palette.accentColor,
    emissiveIntensity: isCompleted ? 1.15 : 0.42,
    roughness: 0.3,
    metalness: 0.35,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodPlankTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const timberBeamMat = new THREE.MeshStandardMaterial({
    color: 0x5c361d,
    roughness: 0.9,
    metalness: 0.04,
  });
  const terracottaTileMat = new THREE.MeshStandardMaterial({
    color: 0xb95432,
    map: createNonUniformWallTexture(0xb95432, `${spec.placeId}:tile`, 2, 1, maxAnisotropy),
    roughness: 0.8,
    metalness: 0.04,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: palette.foliageBaseColor,
    roughness: 0.88,
    flatShading: true,
  });
  const crackMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.96,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.32,
    metalness: 0.78,
  });

  switch (spec.layoutKind) {
    case 'temple_sanctuary': {
      const isFullSanctuariumDock =
        spec.placeId === 'sanctuarium_numerorum' && viewpointId === 'vp_molo_sanctuarium';

      // Punto di vista Molo del Sanctuarium (legacy): bacino d'acqua reale, banchina in pietra e rampa sul pontile
      if (isFullSanctuariumDock) {
        const dockWaterMat = new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          roughness: 0.16,
          metalness: 0.28,
        });
        const dockWater = new THREE.Mesh(new THREE.PlaneGeometry(140, 86), dockWaterMat);
        dockWater.name = 'sanctuarium_pier_water';
        dockWater.rotation.x = -Math.PI / 2;
        dockWater.position.set(0, -0.26, -44.2);
        dockWater.receiveShadow = true;
        dockWater.userData.noShadowCast = true;
        group.add(dockWater);

        // Strisce di riflesso / spuma marina lungo la banchina
        const foamMat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        });
        const quayFoam = new THREE.Mesh(new THREE.PlaneGeometry(34, 0.85), foamMat);
        quayFoam.name = 'sanctuarium_water_foam';
        quayFoam.rotation.x = -Math.PI / 2;
        quayFoam.position.set(0, -0.23, -1.62);
        quayFoam.userData.noShadowCast = true;
        group.add(quayFoam);

        for (let w = 0; w < 6; w++) {
          const wave = new THREE.Mesh(new THREE.PlaneGeometry(4.5 + (w % 3) * 2.2, 0.26), foamMat);
          wave.rotation.x = -Math.PI / 2;
          wave.position.set(-10 + w * 4.4, -0.235, -4.5 - (w % 3) * 3.8);
          wave.userData.noShadowCast = true;
          group.add(wave);
        }

        // Banchina asciutta in pietra sul lato sud (z >= -1.2)
        const quayDeck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.56, 15.5), slabPavingMat);
        quayDeck.name = 'sanctuarium_quay_deck';
        quayDeck.position.set(0, -0.26, 6.55);
        quayDeck.receiveShadow = true;
        group.add(quayDeck);

        // Muro di sponda che scende in acqua + cordolo in pietra chiaro
        const quayWall = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.9, 0.85), stoneDarkMat);
        quayWall.name = 'sanctuarium_quay_wall';
        quayWall.position.set(0, -0.34, -1.15);
        quayWall.castShadow = true;
        quayWall.receiveShadow = true;
        group.add(quayWall);

        const quayCoping = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.14, 0.96), stoneLightMat);
        quayCoping.position.set(0, 0.06, -1.15);
        quayCoping.receiveShadow = true;
        group.add(quayCoping);

        // Rampa/passerella di raccordo in legno dalla banchina fino al pontile (x=1.85, z=-3.55)
        const approachRamp = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 2.35), woodMat);
        approachRamp.name = 'sanctuarium_pier_bridge_ramp';
        approachRamp.position.set(1.2, 0.14, -1.8);
        approachRamp.rotation.y = -0.45;
        approachRamp.castShadow = true;
        approachRamp.receiveShadow = true;
        group.add(approachRamp);

        // Bitte di ormeggio in ferro/legno sulla banchina
        for (const bx of [-4.2, -1.4, 2.9, 5.4]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.56, 8), timberBeamMat);
          bollard.position.set(bx, 0.3, -1.15);
          bollard.castShadow = true;
          bollard.receiveShadow = true;
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.1, 8), brassMat);
          cap.position.set(bx, 0.6, -1.15);
          group.add(bollard, cap);
        }

        // Promontori/faraglioni lontani nell'acqua oltre la barca
        const cliffMat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.92,
          flatShading: true,
        });
        for (const [rx, rz, rr, rh] of [
          [-16, -24, 5.5, 5.8],
          [11, -30, 7.2, 7.6],
          [-2, -40, 8.8, 6.4],
          [24, -22, 4.8, 4.4],
        ] as Array<[number, number, number, number]>) {
          const rock = new THREE.Mesh(new THREE.ConeGeometry(rr, rh, 7), cliffMat);
          rock.position.set(rx, rh * 0.36 - 0.5, rz);
          rock.rotation.y = rx * 0.3;
          group.add(rock);
        }

        // Muro del santuario che raccorda la scalinata verso il cortile (uscita_molo_torna_cortile)
        const rearWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.5, 0.9), stoneMidMat);
        rearWall.position.set(9.2, 1.25, 3.8);
        rearWall.rotation.y = -0.78;
        rearWall.castShadow = true;
        rearWall.receiveShadow = true;
        group.add(rearWall);

        // Nascondi il terreno erboso sotto il bacino d'acqua sul lato nord
        basePlane.visible = false;
        const drySouthGrass = new THREE.Mesh(
          new THREE.PlaneGeometry(140, 68),
          new THREE.MeshStandardMaterial({
            color: palette.groundColor,
            roughness: 0.94,
          })
        );
        drySouthGrass.rotation.x = -Math.PI / 2;
        drySouthGrass.position.set(0, -0.32, 32.8);
        drySouthGrass.receiveShadow = true;
        group.add(drySouthGrass);

        // Lanterna di segnalazione del molo (si accende se il luogo è completato)
        addCompletionBrazier(group, -1.4, 0.06, -0.7, 0x38bdf8, isCompleted);
        addCompletionBrazier(group, 2.9, 0.06, -0.7, 0xfbbf24, isCompleted);
        break;
      }

      // Nel panorama 360° unificato di Sanctuarium Numerorum, il pontile della barca a Nord (z = -7.4)
      // affaccia su una vera insenatura d'acqua mantenendo asciutti cortile e sentiero NE verso il bosco.
      const hasNorthCove = spec.placeId === 'sanctuarium_numerorum';
      if (hasNorthCove) {
        const dockWaterMat = new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          roughness: 0.16,
          metalness: 0.28,
        });
        const dockWater = new THREE.Mesh(new THREE.PlaneGeometry(92, 66), dockWaterMat);
        dockWater.name = 'sanctuarium_pier_water';
        dockWater.rotation.x = -Math.PI / 2;
        dockWater.position.set(-14, -0.22, -40.2);
        dockWater.receiveShadow = true;
        dockWater.userData.noShadowCast = true;
        group.add(dockWater);

        const foamMat = new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        });
        const quayFoam = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.72), foamMat);
        quayFoam.name = 'sanctuarium_water_foam';
        quayFoam.rotation.x = -Math.PI / 2;
        quayFoam.position.set(-4.2, -0.18, -7.25);
        quayFoam.userData.noShadowCast = true;
        group.add(quayFoam);

        for (let w = 0; w < 5; w++) {
          const wave = new THREE.Mesh(new THREE.PlaneGeometry(4.2 + (w % 3) * 1.9, 0.24), foamMat);
          wave.rotation.x = -Math.PI / 2;
          wave.position.set(-9 + w * 3.8, -0.19, -11.5 - (w % 3) * 3.4);
          wave.userData.noShadowCast = true;
          group.add(wave);
        }

        // Banchina e cordolo lungo il margine nord del cortile (varco libero al centro per la barca)
        for (const [wx, ww] of [
          [-6.4, 8.2],
          [3.65, 3.3],
        ] as Array<[number, number]>) {
          const qWall = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.75, 0.72), stoneDarkMat);
          qWall.name = 'sanctuarium_quay_wall';
          qWall.position.set(wx, -0.24, -6.9);
          qWall.castShadow = true;
          qWall.receiveShadow = true;
          const qCap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.14, 0.14, 0.84), stoneLightMat);
          qCap.position.set(wx, 0.12, -6.9);
          qCap.receiveShadow = true;
          group.add(qWall, qCap);
        }

        for (const bx of [-3.4, -1.75, 1.85, 3.4]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.56, 8), timberBeamMat);
          bollard.position.set(bx, 0.28, -6.88);
          bollard.castShadow = true;
          bollard.receiveShadow = true;
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.09, 8), brassMat);
          cap.position.set(bx, 0.58, -6.88);
          group.add(bollard, cap);
        }

        // Sponda erbosa orientale (x >= 4.2) per mantenere asciutto il sentiero NE verso il Bosco
        const eastShoreMat = new THREE.MeshStandardMaterial({
          color: palette.groundColor,
          roughness: 0.94,
        });
        const eastShore = new THREE.Mesh(new THREE.BoxGeometry(58, 0.5, 68), eastShoreMat);
        eastShore.name = 'sanctuarium_east_forest_shore';
        eastShore.position.set(34.2, -0.22, -39.5);
        eastShore.receiveShadow = true;
        group.add(eastShore);

        // Promontori lontani nella baia nord
        const cliffMat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.92,
          flatShading: true,
        });
        for (const [rx, rz, rr, rh] of [
          [-16, -24, 5.2, 5.6],
          [-2, -38, 8.2, 6.4],
          [-26, -30, 6.4, 5.2],
        ] as Array<[number, number, number, number]>) {
          const rock = new THREE.Mesh(new THREE.ConeGeometry(rr, rh, 7), cliffMat);
          rock.position.set(rx, rh * 0.34 - 0.45, rz);
          rock.rotation.y = rx * 0.3;
          group.add(rock);
        }

        // Nascondi il disco di terra circolare sotto la baia nord e usa terra ferma a sud/est
        basePlane.visible = false;
        const dryMainGround = new THREE.Mesh(new THREE.PlaneGeometry(148, 82), eastShoreMat);
        dryMainGround.rotation.x = -Math.PI / 2;
        dryMainGround.position.set(0, -0.05, 34.1);
        dryMainGround.receiveShadow = true;
        group.add(dryMainGround);
      }

      // Cortile rettangolare di lastre di pietra bianca con giunti visibili e fasce ocra
      const courtBase = new THREE.Mesh(
        new THREE.BoxGeometry(19.5, 0.24, hasNorthCove ? 15.8 : 18.5),
        slabPavingMat
      );
      courtBase.position.set(0, -0.1, hasNorthCove ? 0.9 : -0.5);
      courtBase.receiveShadow = true;
      group.add(courtBase);

      // Runner e cornici ocra sul pavimento
      const runnerZ = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.04, 15.8),
        new THREE.MeshStandardMaterial({
          color: palette.pavingSecondary,
          roughness: 0.72,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      runnerZ.position.set(0, 0.03, -0.5);
      runnerZ.receiveShadow = true;
      const runnerX = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.04, 2.4), runnerZ.material);
      runnerX.position.set(0, 0.03, -1.2);
      runnerX.receiveShadow = true;
      group.add(runnerZ, runnerX);

      // Balustrade laterali in pietra bianca con giunti di AO, nicchie, crepe, umidità e rampicanti
      for (const side of [-1, 1] as const) {
        const railMat = makeStoneVariantMat(palette.stoneLight, side * -0.04, wallTexLight);
        const rail = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.62, 0.78, 13.5), side * 3.1, 0.025, 0.02),
          railMat
        );
        rail.position.set(side * 9.1, 0.39, -0.4);
        const cap = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.76, 0.14, 13.7), side * 5.2, 0.02, 0.02),
          pavingSecondaryMat
        );
        cap.position.set(side * 9.1, 0.85, -0.4);
        addCornerAoStrip(group, 1.35, 13.8, side * 9.1, 0.025, -0.4, 0.38);
        addWallFloorSeamAo(group, 13.5, 0.55, side * 8.65, 0.03, -0.4, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0.32);
        addWallMoisturePatch(group, side * 8.76, 0.36, -0.4, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.2, 0.62, 0.36, extraDetailMeshes);
        enableShadows(rail);
        enableShadows(cap);
        group.add(rail, cap);

        addWallNiche(
          group,
          side * 8.78,
          0.52,
          -2.2,
          side > 0 ? -Math.PI / 2 : Math.PI / 2,
          stoneMidMat,
          stoneDarkMat,
          brassMat,
          extraDetailMeshes
        );
        addMasonryWearAndVines(
          group,
          side * 8.92,
          0.1,
          1.4,
          0.3,
          0.6,
          stoneMidMat,
          crackMat,
          vineMat,
          rng,
          extraDetailMeshes
        );
      }

      // PUNTO DI RIFERIMENTO: Tempio di pietra bianca con colonne numerate non identiche, capitelli, cornice, tegole, gradini consumati e AO
      const temple = new THREE.Group();
      temple.name = 'landmark_temple_sanctuary';
      temple.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      temple.rotation.y = spec.landmarkRotationY;

      const podium1 = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(5.8, 0.32, 3.8), 1.7, 0.02, 0.02),
        stoneMidMat
      );
      podium1.position.set(0, 0.16, 0);
      const podium2 = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(5.1, 0.28, 3.1), 2.9, 0.02, 0.02),
        stoneLightMat
      );
      podium2.position.set(0, 0.46, -0.1);
      addCornerAoStrip(temple, 6.4, 4.4, 0, 0.02, 0, 0.46);
      addWallFloorSeamAo(temple, 5.7, 0.6, 0, 0.025, 1.92, 0, 0.36);
      addWallMoisturePatch(temple, -1.6, 0.26, 1.92, 0, 1.4, 0.42, 0.36, extraDetailMeshes);
      temple.add(podium1, podium2);

      // Scalinata centrale consumata
      addWornSteps(temple, 2.35, 3, 0.02, 1.98, 0.17, 0.38, stoneLightMat, pavingSecondaryMat, rng, extraDetailMeshes);

      // 4 colonne bianche con leggere variazioni di diametro/tono, capitelli e targhe numerate incise in ocra
      const numerals = ['I', 'II', 'III', 'V'];
      const colXs = [-2.05, -0.82, 0.82, 2.05];
      colXs.forEach((cx, idx) => {
        const colStone = makeStoneVariantMat(palette.stoneLight, (idx - 1.5) * 0.025, wallTexLight);
        addDetailedColumn(temple, cx, 0.6, 0.85, 2.25, 0.24, colStone, stoneMidMat, stoneDarkMat, extraDetailMeshes, rng);
        const plaqueTex = createEngravedPlateTexture(numerals[idx], '#faf7f0', '#b45309', '#d99126');
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.24),
          new THREE.MeshBasicMaterial({ map: plaqueTex })
        );
        plaque.position.set(cx, 2.05, 1.12);
        plaque.userData.noShadowCast = true;
        temple.add(plaque);
      });

      // Architrave, AO sotto la sporgenza, dentelli della cornice, frontone e grondaia a travi/tegole
      const architrave = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.42, 1.45), stoneLightMat);
      architrave.position.set(0, 3.68, 0.3);
      addOverhangAoBand(temple, 5.1, 0.38, 0, 3.47, 1.03, 0, 0.34);
      for (let d = -4; d <= 4; d++) {
        const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.18), stoneDarkMat);
        dentil.position.set(d * 0.54, 3.92, 1.02);
        temple.add(dentil);
        extraDetailMeshes.push(dentil);
      }
      const pediment = new THREE.Mesh(new THREE.ConeGeometry(3.15, 1.15, 4), stoneDarkMat);
      pediment.rotation.y = Math.PI / 4;
      pediment.scale.set(1.2, 0.8, 0.52);
      pediment.position.set(0, 4.38, 0.3);
      const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 16), accentMat);
      sunDisc.rotation.x = Math.PI / 2;
      sunDisc.position.set(0, 4.2, 1.02);
      temple.add(architrave, pediment, sunDisc);
      addTerracottaTilesAndBeams(temple, 5.4, 1.9, 4.02, 0.05, -0.18, terracottaTileMat, timberBeamMat, extraDetailMeshes);

      // Altare interno con iscrizioni
      const altarBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 0.8), stoneLightMat);
      altarBase.position.set(0, 1.05, -0.35);
      const altarTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.92), pavingSecondaryMat);
      altarTop.position.set(0, 1.58, -0.35);
      addOverhangAoBand(temple, 1.32, 0.24, 0, 1.5, 0.06, 0, 0.32);
      const inscrTex = createEngravedPlateTexture('I · II · III', '#efe3c8', '#7c4a1e', '#d99126');
      const altarInscr = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.44),
        new THREE.MeshBasicMaterial({ map: inscrTex })
      );
      altarInscr.position.set(0, 1.08, 0.07);
      altarInscr.userData.noShadowCast = true;
      temple.add(altarBase, altarTop, altarInscr);

      addCompletionBrazier(temple, -2.55, 0.32, 1.45, 0xfbbf24, isCompleted);
      addCompletionBrazier(temple, 2.55, 0.32, 1.45, 0xfbbf24, isCompleted);
      if (isCompleted) {
        const altarBeacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.72, 4.2, 16, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        altarBeacon.position.set(0, 3.7, -0.35);
        altarBeacon.name = 'completion_sanctuary_beam';
        altarBeacon.userData.noShadowCast = true;
        temple.add(altarBeacon);
      }

      addMasonryWearAndVines(temple, -2.35, 0.2, 1.35, 0.35, 0.5, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      enableShadows(temple);
      group.add(temple);
      break;
    }

    case 'milestone_trail': {
      // Sentiero in terra battuta con bordi in pietra e chiazze erbose naturali
      const earthMat = new THREE.MeshStandardMaterial({ color: palette.pavingPrimary, roughness: 0.96 });
      const trailPoints: Array<[number, number, number]> = [
        [2.6, 5.4, 0.2],
        [1.4, 3.1, -0.35],
        [-0.9, -1.2, -0.45],
        [-2.4, -4.4, -0.4],
        [-4.2, -6.5, -0.5],
      ];
      for (let i = 0; i < trailPoints.length - 1; i++) {
        const [x1, z1] = trailPoints[i];
        const [x2, z2] = trailPoints[i + 1];
        const len = Math.hypot(x2 - x1, z2 - z1) + 0.9;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.04, len), earthMat);
        seg.position.set((x1 + x2) / 2, 0.015, (z1 + z2) / 2);
        seg.rotation.y = Math.atan2(x2 - x1, z2 - z1);
        seg.receiveShadow = true;
        group.add(seg);
      }

      // Diramazione del sentiero verso la scalinata di terra del Ponte dei Multipli e i varchi laterali
      const forkBranches: Array<[number, number, number, number]> = [
        [-0.9, -1.2, 1.1, -4.75],
        [-0.9, -1.2, -4.85, -0.75],
        [0.45, 0.8, 4.15, -0.85],
      ];
      for (const [fx1, fz1, fx2, fz2] of forkBranches) {
        const fLen = Math.hypot(fx2 - fx1, fz2 - fz1) + 0.7;
        const fork = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.036, fLen), earthMat);
        fork.position.set((fx1 + fx2) / 2, 0.014, (fz1 + fz2) / 2);
        fork.rotation.y = Math.atan2(fx2 - fx1, fz2 - fz1);
        fork.receiveShadow = true;
        group.add(fork);
      }

      // Massi muschiosi irregolari con variazioni di tono, crepe e rampicanti lungo la radura
      const boulderCoords: Array<[number, number, number]> = [
        [-6.2, 3.8, 1.1],
        [5.8, 3.6, 0.95],
        [6.1, -4.2, 1.2],
        [-6.6, -4.8, 1.05],
        [2.2, -7.8, 0.9],
      ];
      boulderCoords.forEach(([bx, bz, bs], idx) => {
        const boulderMat = makeStoneVariantMat(palette.stoneMid, (idx - 2) * 0.035, wallTexMid);
        const boulder = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.DodecahedronGeometry(0.95 * bs, 0), idx * 6.3, 0.14, 0.1),
          boulderMat
        );
        boulder.position.set(bx, 0.42 * bs, bz);
        boulder.scale.set(1.25, 0.72, 1.0);
        boulder.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
        enableShadows(boulder);
        addCornerAoStrip(group, 2.2 * bs, 1.9 * bs, bx, 0.014, bz, 0.44);
        group.add(boulder);
        addMasonryWearAndVines(group, bx, 0.08, bz + 0.4, 0.45, 0.5, stoneDarkMat, crackMat, vineMat, rng, extraDetailMeshes);
      });

      // PUNTO DI RIFERIMENTO: Sentiero delle pietre miliari numerate con basi irregolari, inclinazioni e muschio
      const trailGroup = new THREE.Group();
      trailGroup.name = 'landmark_milestone_trail';
      const milestonePlacements: Array<{ pos: [number, number]; label: string; scale: number }> = [
        { pos: [3.2, 4.9], label: 'I', scale: 0.95 },
        { pos: [1.7, 3.1], label: 'II', scale: 0.95 },
        { pos: [-0.9, -1.2], label: 'III', scale: 1.18 },
        { pos: [-2.6, -4.6], label: 'V', scale: 1.02 },
        { pos: [-4.8, -6.4], label: 'VIII', scale: 1.0 },
      ];
      milestonePlacements.forEach((ms, idx) => {
        const stone = new THREE.Group();
        stone.position.set(ms.pos[0], 0, ms.pos[1]);
        stone.scale.setScalar(ms.scale);
        stone.rotation.z = (rng() - 0.5) * 0.045;
        stone.rotation.x = (rng() - 0.5) * 0.045;

        const plinth = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.58, 0.7, 0.24, 7), idx * 3.9, 0.06, 0.04),
          stoneDarkMat
        );
        plinth.position.y = 0.12;
        const shaftMat = makeStoneVariantMat(palette.stoneLight, (idx - 2) * 0.03, wallTexLight);
        const shaft = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.36, 0.44, 1.48, 7), idx * 5.1, 0.045, 0.03),
          shaftMat
        );
        shaft.position.y = 0.96;
        const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 7), pavingSecondaryMat);
        goldBand.position.y = 1.45;
        const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), accentMat);
        crown.position.y = 1.88;

        const plateTex = createEngravedPlateTexture(ms.label, '#3f493b', '#facc15', '#eab308');
        const faceFront = new THREE.Mesh(
          new THREE.PlaneGeometry(0.46, 0.3),
          new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide })
        );
        faceFront.position.set(0, 1.05, 0.41);
        faceFront.userData.noShadowCast = true;
        const faceBack = faceFront.clone();
        faceBack.position.set(0, 1.05, -0.41);
        faceBack.rotation.y = Math.PI;
        faceBack.userData.noShadowCast = true;

        addCornerAoStrip(stone, 1.55, 1.55, 0, 0.015, 0, 0.42);
        addOverhangAoBand(stone, 0.72, 0.24, 0, 1.38, 0.39, 0, 0.26);
        stone.add(plinth, shaft, goldBand, crown, faceFront, faceBack);
        if (isCompleted) {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.55, 0.045, 6, 18),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75 })
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 1.88;
          halo.userData.noShadowCast = true;
          stone.add(halo);
        }
        enableShadows(stone);
        trailGroup.add(stone);
      });
      if (isCompleted) {
        addCompletionBrazier(trailGroup, -0.9, 0, -2.2, 0x34d399, true);
      }
      group.add(trailGroup);
      break;
    }

    case 'arched_river_bridge': {
      const bankMat = new THREE.MeshStandardMaterial({ color: 0x3b6e47, roughness: 0.92 });
      for (const side of [-1, 1] as const) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 64), bankMat);
        bank.position.set(side * 16.5, 0.1, 0);
        bank.receiveShadow = true;
        group.add(bank);
      }

      // Ponte diviso con vera campata levatoia mobile al centro (sponda sud + sponda nord + ponte levatoio)
      const southDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 10.6), slabPavingMat);
      southDeck.position.set(0, -0.16, 3.7);
      southDeck.receiveShadow = true;
      group.add(southDeck);

      const northDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 5.6), slabPavingMat);
      northDeck.position.set(0, -0.16, -8.3);
      northDeck.receiveShadow = true;
      group.add(northDeck);

      // Fossa d'acqua più scura visibile sotto il ponte levatoio alzato
      const riverGapMat = new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        roughness: 0.25,
        metalness: 0.35,
      });
      const riverGap = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 4.4), riverGapMat);
      riverGap.rotation.x = -Math.PI / 2;
      riverGap.position.set(0, -0.78, -3.55);
      riverGap.userData.noShadowCast = true;
      group.add(riverGap);

      // Campata del Ponte Levatoio incernierata a z = -1.55 (si alza ruotando verso sud/alto, si abbassa a 0°)
      const drawbridgePivot = new THREE.Group();
      drawbridgePivot.name = 'ponte_levatoio_pivot';
      drawbridgePivot.position.set(0, -0.02, -1.55);
      const leafWoodMat = new THREE.MeshStandardMaterial({
        color: 0x6b472b,
        roughness: 0.88,
        metalness: 0.05,
      });
      const leafDarkMat = new THREE.MeshStandardMaterial({
        color: 0x3b2617,
        roughness: 0.92,
      });
      const leafIronMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.48,
        metalness: 0.72,
      });
      const leafLen = 3.95;
      const leafWidth = 9.4;
      const leafDeck = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth, 0.28, leafLen),
        leafWoodMat
      );
      leafDeck.position.set(0, 0, -leafLen / 2);
      leafDeck.castShadow = true;
      leafDeck.receiveShadow = true;
      drawbridgePivot.add(leafDeck);

      for (let i = 0; i < 6; i++) {
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(leafWidth + 0.06, 0.08, 0.48),
          i % 2 === 0 ? leafDarkMat : leafWoodMat
        );
        plank.position.set(0, 0.16, -0.4 - i * 0.63);
        plank.receiveShadow = true;
        drawbridgePivot.add(plank);
      }
      for (const side of [-1, 1] as const) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.44, leafLen),
          leafIronMat
        );
        rail.position.set(side * (leafWidth / 2 - 0.12), 0.24, -leafLen / 2);
        drawbridgePivot.add(rail);

        const hinge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.95, 10),
          brassMat
        );
        hinge.rotation.z = Math.PI / 2;
        hinge.position.set(side * (leafWidth / 2 - 0.4), 0.05, 0);
        drawbridgePivot.add(hinge);

        const chainAnchor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 4.6, 6),
          leafIronMat
        );
        chainAnchor.position.set(side * (leafWidth / 2 - 0.12), 2.1, -leafLen + 0.42);
        chainAnchor.rotation.x = 0.25;
        drawbridgePivot.add(chainAnchor);
      }

      drawbridgePivot.rotation.x = isCompleted ? 0 : 1.05;
      group.add(drawbridgePivot);
      group.userData.drawbridgePivot = drawbridgePivot;

      for (const side of [-1, 1] as const) {
        const wall = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.68, 0.96, 19.5), side * 4.4, 0.025, 0.02),
          makeStoneVariantMat(palette.stoneLight, side * 0.03, wallTexLight)
        );
        wall.position.set(side * 5.45, 0.4, -1.2);
        const coping = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 19.6), stoneMidMat);
        coping.position.set(side * 5.45, 0.94, -1.2);
        addCornerAoStrip(group, 1.2, 19.4, side * 5.45, 0.06, -1.2, 0.36);
        addWallFloorSeamAo(group, 19.2, 0.55, side * 5.05, 0.062, -1.2, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0.32);
        addWallMoisturePatch(group, side * 5.08, 0.4, -1.2, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.8, 0.7, 0.4, extraDetailMeshes);
        enableShadows(wall);
        enableShadows(coping);
        group.add(wall, coping);

        addMasonryWearAndVines(group, side * 5.1, 0.1, 1.2, 0.2, 0.65, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      }

      // PUNTO DI RIFERIMENTO: Grande Ponte ad Arcate sul Fiume con nicchie, AO sotto l'arco, umidità sui pilastri e tegole
      const bridgeLandmark = new THREE.Group();
      bridgeLandmark.name = 'landmark_arched_bridge';

      const archZ = -5.2;
      for (const side of [-1, 1] as const) {
        const pier = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.15, 3.6, 1.25), side * 8.1, 0.03, 0.02),
          makeStoneVariantMat(palette.stoneMid, side * -0.04, wallTexMid)
        );
        pier.position.set(side * 5.3, 1.8, archZ);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.48), brassMat);
        cap.position.set(side * 5.3, 3.68, archZ);
        addCornerAoStrip(bridgeLandmark, 1.9, 1.9, side * 5.3, 0.065, archZ, 0.45);
        addWallMoisturePatch(bridgeLandmark, side * 4.71, 0.75, archZ, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1.05, 1.15, 0.45, extraDetailMeshes);
        bridgeLandmark.add(pier, cap);
        addWallNiche(
          bridgeLandmark,
          side * 4.72,
          1.45,
          archZ,
          side > 0 ? -Math.PI / 2 : Math.PI / 2,
          stoneLightMat,
          stoneDarkMat,
          accentMat,
          extraDetailMeshes
        );
      }
      const spanBeam = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.56, 0.95), stoneLightMat);
      spanBeam.position.set(0, 3.92, archZ);
      addOverhangAoBand(bridgeLandmark, 11.4, 0.42, 0, 3.64, archZ + 0.48, 0, 0.32);
      const archCrown = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.62, 1.05),
        isCompleted ? accentMat : brassMat
      );
      archCrown.name = 'ponte_keystone_arch';
      archCrown.position.set(0, isCompleted ? 4.35 : 4.18, isCompleted ? archZ : archZ + 0.16);
      archCrown.rotation.z = isCompleted ? 0 : 0.14;
      const archTex = createEngravedPlateTexture('2 · 4 · 6 · 8', '#1e293b', '#facc15', '#d97706');
      const archSignF = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.46),
        new THREE.MeshBasicMaterial({ map: archTex })
      );
      archSignF.position.set(0, archCrown.position.y, archCrown.position.z + 0.54);
      archSignF.rotation.z = archCrown.rotation.z;
      archSignF.userData.noShadowCast = true;
      const archSignB = archSignF.clone();
      archSignB.position.set(0, archCrown.position.y, archCrown.position.z - 0.54);
      archSignB.rotation.y = Math.PI;
      archSignB.rotation.z = -archCrown.rotation.z;
      archSignB.userData.noShadowCast = true;

      for (const pz of [-8.0, 2.6]) {
        for (const side of [-1, 1] as const) {
          const buttress = new THREE.Mesh(
            jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.46, 0.58, 2.2, 8), pz + side * 3, 0.04, 0.025),
            stoneDarkMat
          );
          buttress.position.set(side * 5.75, 0.9, pz);
          bridgeLandmark.add(buttress);
        }
      }

      addCompletionBrazier(bridgeLandmark, -5.3, 3.85, archZ, 0x38bdf8, isCompleted);
      addCompletionBrazier(bridgeLandmark, 5.3, 3.85, archZ, 0x38bdf8, isCompleted);

      bridgeLandmark.add(spanBeam, archCrown, archSignF, archSignB);
      addTerracottaTilesAndBeams(bridgeLandmark, 12.2, 1.35, 4.3, archZ, 0, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      enableShadows(bridgeLandmark);
      group.add(bridgeLandmark);
      break;
    }

    case 'market_fountain_plaza': {
      // Piazza ottagonale a lastre di pietra con giunti visibili
      const plazaOct = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.6, 0.24, 8), slabPavingMat);
      plazaOct.position.y = -0.1;
      plazaOct.receiveShadow = true;
      const borderRing = new THREE.Mesh(
        new THREE.RingGeometry(8.6, 9.6, 8),
        new THREE.MeshStandardMaterial({
          color: palette.pavingSecondary,
          roughness: 0.78,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      borderRing.rotation.x = -Math.PI / 2;
      borderRing.position.y = 0.028;
      group.add(plazaOct, borderRing);

      // 4 Bancarelle con travi in legno e tegole in terracotta
      const stallCoords: Array<{ pos: [number, number]; rotY: number; sign: string }> = [
        { pos: [-7.2, -5.8], rotY: 0.7, sign: 'SPEZIE' },
        { pos: [7.0, -5.8], rotY: -0.7, sign: 'STOFFE' },
        { pos: [-7.6, 4.4], rotY: 2.1, sign: 'VASI' },
        { pos: [7.4, 4.8], rotY: -2.2, sign: 'FRUTTA' },
      ];
      for (const st of stallCoords) {
        const stall = new THREE.Group();
        stall.position.set(st.pos[0], 0, st.pos[1]);
        stall.rotation.y = st.rotY;

        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.88, 1.1), woodMat);
        counter.position.set(0, 0.44, 0);
        for (const sx of [-1.22, 1.22]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 6), timberBeamMat);
          post.position.set(sx, 1.18, -0.35);
          stall.add(post);
        }
        addTerracottaTilesAndBeams(stall, 3.05, 1.72, 2.32, 0.04, 0.24, terracottaTileMat, timberBeamMat, extraDetailMeshes);

        const signTex = createEngravedPlateTexture(st.sign, '#7c2d12', '#fef3c7', '#e09f3e');
        const signBoard = new THREE.Mesh(
          new THREE.PlaneGeometry(1.4, 0.42),
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
        );
        signBoard.position.set(0, 2.66, -0.32);
        signBoard.userData.noShadowCast = true;

        addCornerAoStrip(stall, 3.1, 1.5, 0, 0.02, 0, 0.4);
        addOverhangAoBand(stall, 2.7, 0.24, 0, 0.4, 0.56, 0, 0.28);
        stall.add(counter, signBoard);
        enableShadows(stall);
        group.add(stall);
        extraDetailMeshes.push(stall);
      }

      // PUNTO DI RIFERIMENTO: Fontana Centrale dell'Agorà
      const fountain = new THREE.Group();
      fountain.name = 'landmark_market_fountain';
      fountain.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);

      const rimBase = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(1.75, 1.92, 0.56, 8), 7.7, 0.035, 0.025),
        stoneLightMat
      );
      rimBase.position.y = 0.28;
      const waterMat = new THREE.MeshStandardMaterial({
        color: isCompleted ? 0x38bdf8 : (palette.waterColor ?? 0x2299cc),
        emissive: isCompleted ? 0x0ea5e9 : 0x000000,
        emissiveIntensity: isCompleted ? 0.55 : 0,
        roughness: 0.14,
        metalness: 0.25,
      });
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, isCompleted ? 0.48 : 0.16, 8), waterMat);
      pool.position.y = isCompleted ? 0.34 : 0.16;
      pool.userData.noShadowCast = true;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.45, 8), stoneDarkMat);
      pillar.position.y = 1.05;
      const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.42, 0.36, 8), stoneLightMat);
      topBowl.position.y = 1.82;
      const spout = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), accentMat);
      spout.position.y = 2.34;

      if (isCompleted) {
        const topWater = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.12, 8), waterMat);
        topWater.position.y = 1.98;
        topWater.userData.noShadowCast = true;
        const jetMat = new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.68,
        });
        const centralJet = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 1.55, 10), jetMat);
        centralJet.position.y = 3.05;
        centralJet.name = 'completion_fountain_jet';
        centralJet.userData.noShadowCast = true;
        const sprayRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 18), jetMat);
        sprayRingTop.rotation.x = Math.PI / 2;
        sprayRingTop.position.y = 2.08;
        sprayRingTop.userData.noShadowCast = true;
        const sprayRingLow = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.07, 6, 20), jetMat);
        sprayRingLow.rotation.x = Math.PI / 2;
        sprayRingLow.position.y = 0.6;
        sprayRingLow.userData.noShadowCast = true;
        fountain.add(topWater, centralJet, sprayRingTop, sprayRingLow);
      }

      addCornerAoStrip(fountain, 4.3, 4.3, 0, 0.025, 0, 0.44);
      addWallMoisturePatch(fountain, 0, 0.28, 1.86, 0, 1.2, 0.46, 0.42, extraDetailMeshes);
      addMasonryWearAndVines(fountain, 1.45, 0.04, 1.25, 0.3, 0.25, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      fountain.add(rimBase, pool, pillar, topBowl, spout);
      enableShadows(fountain);
      group.add(fountain);

      // Loggia colonnata sul lato nord dell'Agorà con colonne leggermente diverse, AO, travi, tegole e rampicanti
      const loggia = new THREE.Group();
      loggia.name = 'agora_colonnade_loggia';
      const colPositionsX = [-4.8, -2.4, 0, 2.4, 4.8];
      colPositionsX.forEach((lx, idx) => {
        const colMat = makeStoneVariantMat(palette.stoneLight, (idx - 2) * 0.025, wallTexLight);
        addDetailedColumn(loggia, lx, 0, -8.4, 2.75, 0.26, colMat, stoneMidMat, stoneDarkMat, extraDetailMeshes, rng);
      });
      const loggiaCornice = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.38, 0.92), stoneDarkMat);
      loggiaCornice.position.set(0, 3.62, -8.4);
      addOverhangAoBand(loggia, 10.6, 0.34, 0, 3.43, -7.93, 0, 0.32);
      loggia.add(loggiaCornice);
      addTerracottaTilesAndBeams(loggia, 11.2, 1.35, 3.92, -8.4, 0.14, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      addMasonryWearAndVines(loggia, -4.8, 0.1, -8.4, 0.25, 0.9, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      enableShadows(loggia);
      group.add(loggia);
      break;
    }

    case 'harbor_scales_quay': {
      const quay = new THREE.Mesh(new THREE.BoxGeometry(16, 0.54, 11.5), slabPavingMat);
      quay.position.set(0, -0.22, 0.6);
      quay.receiveShadow = true;
      const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.32, 13.0), woodMat);
      pierDeck.position.set(0, -0.1, -2.8);
      pierDeck.receiveShadow = true;
      group.add(quay, pierDeck);

      // Ponte basculante con travi in legno e ombreggiatura di contatto
      const bascule = new THREE.Group();
      bascule.position.set(-5.6, 0.18, -3.5);
      const basculeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 4.4), woodMat);
      basculeDeck.rotation.x = -0.26;
      basculeDeck.position.set(0, 0.55, -0.4);
      const beamL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), timberBeamMat);
      beamL.position.set(-1.45, 1.1, 1.3);
      const beamR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), timberBeamMat);
      beamR.position.set(1.45, 1.1, 1.3);
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 0.26), brassMat);
      crossBeam.position.set(0, 2.15, 1.3);
      bascule.add(basculeDeck, beamL, beamR, crossBeam);
      enableShadows(bascule);
      group.add(bascule);

      const cargoMat = new THREE.MeshStandardMaterial({ color: 0xc8b288, roughness: 0.92 });
      const cargoClusters: Array<[number, number]> = [
        [-4.8, 3.2],
        [4.9, 2.8],
        [-3.4, -7.2],
      ];
      for (const [cx, cz] of cargoClusters) {
        addCornerAoStrip(group, 1.9, 1.5, cx, 0.06, cz, 0.42);
        for (let k = 0; k < 3; k++) {
          const sackMat = makeStoneVariantMat(0xc8b288, (k - 1) * 0.045);
          const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), sackMat);
          sack.position.set(cx + (k - 1) * 0.48, 0.28 + (k === 1 ? 0.26 : 0), cz + (k % 2) * 0.35);
          sack.scale.set(1.0, 1.25, 0.9);
          sack.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI, (rng() - 0.5) * 0.16);
          enableShadows(sack);
          group.add(sack);
        }
      }

      // PUNTO DI RIFERIMENTO: Grandi Bilance del Porto con tettoia a travi, tegole, AO e usura di salsedine
      const scales = new THREE.Group();
      scales.name = 'landmark_harbor_scales';
      scales.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      scales.rotation.y = spec.landmarkRotationY;

      const sBase = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(3.6, 0.32, 1.5), 4.2, 0.025, 0.02),
        stoneDarkMat
      );
      sBase.position.y = 0.16;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32), timberBeamMat);
      postL.position.set(-1.35, 1.85, 0);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32), timberBeamMat);
      postR.position.set(1.35, 1.85, 0);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 0.42), stoneDarkMat);
      topBeam.position.set(0, 3.65, 0);
      addOverhangAoBand(scales, 3.4, 0.3, 0, 3.49, 0.22, 0, 0.32);
      addTerracottaTilesAndBeams(scales, 3.8, 1.35, 3.92, 0, 0.12, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      addWallMoisturePatch(scales, 0, 0.22, 0.77, 0, 2.2, 0.34, 0.38, extraDetailMeshes);
      const scaleArm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), brassMat);
      scaleArm.position.set(0, 3.25, 0.32);
      scaleArm.rotation.z = isCompleted ? 0 : 0.1;

      for (const side of [-1, 1] as const) {
        const yOffset = isCompleted ? 0 : side * 0.16;
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), brassMat);
        rope.position.set(side * 1.65, 2.55 + yOffset, 0.32);
        const pan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.48, 0.18, 10),
          isCompleted ? accentMat : pavingSecondaryMat
        );
        pan.position.set(side * 1.65, 1.85 + yOffset, 0.32);
        const weight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), makeStoneVariantMat(0xc8b288, side * 0.04));
        weight.position.set(side * 1.65, 2.15 + yOffset, 0.32);
        scales.add(rope, pan, weight);
      }
      addCompletionBrazier(scales, 0, 4.02, 0, 0xfbbf24, isCompleted);

      addCornerAoStrip(scales, 4.2, 2.2, 0, 0.065, 0, 0.44);
      addWallFloorSeamAo(scales, 3.6, 0.48, 0, 0.068, 0.78, 0, 0.34);
      scales.add(sBase, postL, postR, topBeam, scaleArm);
      enableShadows(scales);
      group.add(scales);
      break;
    }

    case 'mosaic_quad_terrace': {
      // Basamento a lastre di pietra con giunti visibili + pavimento a mosaico di quadrati bianchi e blu
      const plinthOuter = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.28, 19.6), slabPavingMat);
      plinthOuter.position.set(0, -0.14, -1.6);
      plinthOuter.receiveShadow = true;

      const mosaicTex = createMosaicTileTexture('#f8fafc', '#1d4ed8', '#eab308', maxAnisotropy);
      const mosaicFloor = new THREE.Mesh(
        new THREE.BoxGeometry(16.8, 0.12, 16.8),
        new THREE.MeshStandardMaterial({
          map: mosaicTex,
          roughness: 0.48,
          metalness: 0.08,
        })
      );
      mosaicFloor.position.set(0, -0.02, -1.6);
      mosaicFloor.receiveShadow = true;
      group.add(plinthOuter, mosaicFloor);

      // PUNTO DI RIFERIMENTO: Sala quadrata con 4 colonne con capitelli, architrave blu-oro, gradino consumato e frontone
      const hall = new THREE.Group();
      hall.name = 'landmark_mosaic_quad_hall';
      const quadCols: Array<[number, number]> = [
        [-3.8, -5.8],
        [3.8, -5.8],
        [-3.8, 2.2],
        [3.8, 2.2],
      ];
      quadCols.forEach(([cx, cz], idx) => {
        const colMat = makeStoneVariantMat(palette.stoneLight, (idx - 1.5) * 0.025, wallTexLight);
        addDetailedColumn(hall, cx, 0.04, cz, 3.45, 0.34, colMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
      });

      const beamBack = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, 0.72), stoneDarkMat);
      beamBack.position.set(0, 4.38, -5.8);
      const beamFront = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, 0.72), stoneDarkMat);
      beamFront.position.set(0, 4.38, 2.2);
      const beamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 8.6), stoneDarkMat);
      beamLeft.position.set(-3.8, 4.38, -1.8);
      const beamRight = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 8.6), stoneDarkMat);
      beamRight.position.set(3.8, 4.38, -1.8);
      addOverhangAoBand(hall, 8.2, 0.32, 0, 4.17, 2.57, 0, 0.28);
      addOverhangAoBand(hall, 8.2, 0.32, 0, 4.17, -5.43, 0, 0.28);

      const sanctuaryPediment = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.35, 4), stoneLightMat);
      sanctuaryPediment.rotation.y = Math.PI / 4;
      sanctuaryPediment.scale.set(1.35, 0.85, 0.35);
      sanctuaryPediment.position.set(0, 5.15, -5.8);
      const sanctuaryStep = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(8.2, 0.24, 1.5), 9.4, 0.02, 0.02),
        stoneMidMat
      );
      sanctuaryStep.position.set(0, 0.12, -5.8);
      addWallFloorSeamAo(hall, 8.0, 0.55, 0, 0.048, -5.03, 0, 0.34);
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 0.65, 4),
        isCompleted ? accentMat : brassMat
      );
      crest.rotation.y = Math.PI / 4;
      crest.position.set(0, 5.95, -5.8);

      if (isCompleted) {
        addCompletionBrazier(hall, -4.6, 0.04, 2.4, 0xfbbf24, true);
        addCompletionBrazier(hall, 4.6, 0.04, 2.4, 0xfbbf24, true);
        const mosaicHalo = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.05, 4),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
        );
        mosaicHalo.rotation.x = -Math.PI / 2;
        mosaicHalo.rotation.z = Math.PI / 4;
        mosaicHalo.position.set(0, 0.08, -1.8);
        mosaicHalo.userData.noShadowCast = true;
        hall.add(mosaicHalo);
      }

      addWornSteps(hall, 4.6, 2, 0.04, -4.9, 0.12, 0.35, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(hall, -3.8, 0.1, -5.8, 0.4, 0.9, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      hall.add(
        beamBack,
        beamFront,
        beamLeft,
        beamRight,
        sanctuaryPediment,
        sanctuaryStep,
        crest
      );
      enableShadows(hall);
      group.add(hall);
      break;
    }

    case 'open_scriptorium': {
      // Biblioteca all'aperto: terrazza a lastre di pietra con giunti + pedana in tavole di legno
      const deckBase = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.24, 18.0), slabPavingMat);
      deckBase.position.set(0, -0.1, -0.6);
      deckBase.receiveShadow = true;
      const timberInlay = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.06, 11.4), woodMat);
      timberInlay.position.set(0, 0.01, -0.8);
      timberInlay.receiveShadow = true;
      group.add(deckBase, timberInlay);

      const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xf4e8cb, roughness: 0.78 });
      const parchmentTex = createParchmentTexture();

      const buildLibraryAlcove = (
        pos: [number, number, number],
        rotY: number,
        withObservatoryDome: boolean
      ) => {
        const alcove = new THREE.Group();
        alcove.position.set(pos[0], pos[1], pos[2]);
        alcove.rotation.y = rotY;

        if (withObservatoryDome) {
          const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.85, 0.45, 8), stoneDarkMat);
          obsBase.position.set(0, 0.22, -0.35);
          addCornerAoStrip(alcove, 6.2, 6.2, 0, 0.045, -0.35, 0.45);
          alcove.add(obsBase);

          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.35;
            const px = Math.cos(a) * 2.15;
            const pz = -0.35 + Math.sin(a) * 2.15;
            const colMat = makeStoneVariantMat(palette.stoneLight, (i % 3 - 1) * 0.03, wallTexLight);
            addDetailedColumn(alcove, px, 0.45, pz, 2.35, 0.17, colMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
          }

          const domeRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 8, 24), brassMat);
          domeRing.rotation.x = Math.PI / 2;
          domeRing.position.set(0, 3.36, -0.35);
          alcove.add(domeRing);

          for (let r = 0; r < 4; r++) {
            const rib = new THREE.Mesh(
              new THREE.TorusGeometry(2.12, 0.08, 6, 20, Math.PI),
              stoneDarkMat
            );
            rib.position.set(0, 3.38, -0.35);
            rib.rotation.y = (r / 4) * Math.PI;
            alcove.add(rib);
          }

          const armillaryRingA = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 24), brassMat);
          armillaryRingA.position.set(0, 4.18, -0.35);
          armillaryRingA.rotation.set(0.45, 0.2, 0.3);
          const armillaryRingB = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.05, 8, 24), accentMat);
          armillaryRingB.position.set(0, 4.18, -0.35);
          armillaryRingB.rotation.set(-0.55, 0.7, 0);

          const astroScope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.35, 12), brassMat);
          astroScope.position.set(0.25, 4.08, -0.15);
          astroScope.rotation.set(Math.PI / 2 - 0.48, 0.15, 0);
          const astroLens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), accentMat);
          astroLens.position.set(0.08, 4.6, -1.12);
          astroLens.rotation.set(Math.PI / 2 - 0.48, 0.15, 0);

          alcove.add(armillaryRingA, armillaryRingB, astroScope, astroLens);
        } else {
          // Piccola tettoia a travi e tegole sopra lo scrittoio secondario
          addTerracottaTilesAndBeams(alcove, 3.6, 1.5, 2.55, -0.88, 0.18, terracottaTileMat, timberBeamMat, extraDetailMeshes);
        }

        for (const sx of [-1.25, 1.25]) {
          const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.3, 0.48), woodMat);
          shelfFrame.position.set(sx, 1.32, -0.95);
          alcove.add(shelfFrame);
          for (let row = 0; row < 3; row++) {
            const y = 0.72 + row * 0.64;
            const shelfPlank = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.54), timberBeamMat);
            shelfPlank.position.set(sx, y, -0.92);
            alcove.add(shelfPlank);
            const colors = [0x991b1b, 0x1e40af, 0xb45309, 0x166534];
            for (let b = 0; b < 3; b++) {
              const book = new THREE.Mesh(
                new THREE.BoxGeometry(0.26, 0.4, 0.34),
                new THREE.MeshStandardMaterial({
                  color: colors[(b + row) % colors.length],
                  roughness: 0.75,
                })
              );
              book.position.set(sx - 0.44 + b * 0.42, y + 0.22, -0.88);
              alcove.add(book);
            }
          }
        }

        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 1.05), woodMat);
        tableTop.position.set(0, 0.96, 0.55);
        for (const lx of [-1.02, 1.02]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.82), stoneDarkMat);
          leg.position.set(lx, 0.46, 0.55);
          alcove.add(leg);
        }
        const scrollOpen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.92, 0.64),
          new THREE.MeshBasicMaterial({ map: parchmentTex })
        );
        scrollOpen.rotation.x = -Math.PI / 2;
        scrollOpen.position.set(-0.32, 1.04, 0.55);

        const rolledScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8), parchmentMat);
        rolledScroll.rotation.z = Math.PI / 2;
        rolledScroll.position.set(0.52, 1.1, 0.45);

        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.36, 6), accentMat);
        lantern.position.set(0.88, 1.21, 0.62);
        if (isCompleted && withObservatoryDome) {
          addCompletionBrazier(alcove, 0, 4.75, -0.35, 0x38bdf8, true);
        }

        addCornerAoStrip(alcove, 2.7, 1.3, 0, 0.045, 0.55, 0.38);
        alcove.add(tableTop, scrollOpen, rolledScroll, lantern);
        enableShadows(alcove);
        return alcove;
      };

      const mainObservatory = buildLibraryAlcove(
        spec.landmarkPosition,
        spec.landmarkRotationY,
        true
      );
      mainObservatory.name = 'landmark_open_scriptorium';
      const secondaryDesk = buildLibraryAlcove([4.4, 0, 4.6], -2.45, false);
      extraDetailMeshes.push(secondaryDesk);
      addMasonryWearAndVines(group, -6.2, 0.05, -2.5, 0.35, 0.5, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      group.add(mainObservatory, secondaryDesk);
      break;
    }

    case 'cliff_watchtower': {
      const cliffRock = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 14.8, 1.6, 9), stoneDarkMat);
      cliffRock.position.set(0, -0.82, -0.8);
      cliffRock.receiveShadow = true;
      const cliffTop = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.4, 0.24, 9), slabPavingMat);
      cliffTop.position.set(0, -0.08, -0.8);
      cliffTop.receiveShadow = true;
      group.add(cliffRock, cliffTop);

      const triTex = createEngravedTriangleTexture();
      const slabMat = new THREE.MeshStandardMaterial({ map: triTex, roughness: 0.75 });
      const cliffEdgeCoords: Array<{ pos: [number, number]; rotY: number }> = [
        { pos: [-7.8, -5.2], rotY: 0.65 },
        { pos: [7.6, -5.0], rotY: -0.65 },
        { pos: [-8.4, 2.6], rotY: 1.4 },
      ];
      cliffEdgeCoords.forEach((ce, idx) => {
        const monolith = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(1.15, 1.45, 0.55), idx * 4.4, 0.055, 0.04),
          slabMat
        );
        monolith.position.set(ce.pos[0], 0.72, ce.pos[1]);
        monolith.rotation.set((rng() - 0.5) * 0.05, ce.rotY, (rng() - 0.5) * 0.05);
        addCornerAoStrip(group, 1.55, 1.15, ce.pos[0], 0.045, ce.pos[1], 0.44);
        enableShadows(monolith);
        group.add(monolith);
      });

      // PUNTO DI RIFERIMENTO: Torre di osservazione con nicchia, pietre sporgenti, AO sotto il terrazzo, umidità e rampicanti
      const tower = new THREE.Group();
      tower.name = 'landmark_cliff_watchtower';
      tower.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      tower.rotation.y = spec.landmarkRotationY;

      const tBase = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(3.2, 1.4, 3.2), 3.3, 0.03, 0.02),
        stoneDarkMat
      );
      tBase.position.y = 0.7;
      const tMid = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.2, 2.55), slabMat);
      tMid.position.y = 2.45;
      const tDeck = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.28, 3.15), stoneLightMat);
      tDeck.position.y = 3.65;
      const azureBand = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.18, 2.72), accentMat);
      azureBand.position.y = 3.42;

      addOverhangAoBand(tower, 2.8, 0.36, 0, 3.51, 1.32, 0, 0.34);
      addWallFloorSeamAo(tower, 3.25, 0.65, 0, 0.048, 1.62, 0, 0.38);
      addWallMoisturePatch(tower, -0.75, 0.55, 1.62, 0, 1.35, 0.95, 0.44, extraDetailMeshes);
      addWallNiche(tower, 0, 0.78, 1.58, 0, stoneLightMat, stoneDarkMat, brassMat, extraDetailMeshes);
      addMasonryWearAndVines(tower, -1.45, 0.25, 1.45, 0.35, 1.1, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(tower, 3.9, 3.9, 0, 0.045, 0, 0.45);

      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 0.85, 3), stoneDarkMat);
      tripod.position.set(0, 4.18, 0.25);
      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.85, 12), brassMat);
      scopeTube.rotation.x = Math.PI / 2 - 0.18;
      scopeTube.position.set(0, 4.72, 0.05);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12), accentMat);
      lens.rotation.x = Math.PI / 2 - 0.18;
      lens.position.set(0, 4.88, -0.84);

      if (isCompleted) {
        const signalBeam = new THREE.Mesh(
          new THREE.ConeGeometry(0.85, 6.2, 12, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.25,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        signalBeam.rotation.x = -Math.PI / 2 - 0.18;
        signalBeam.position.set(0, 5.2, -3.8);
        signalBeam.name = 'completion_cliff_beam';
        signalBeam.userData.noShadowCast = true;
        tower.add(signalBeam);
        addCompletionBrazier(tower, 0, 3.78, 1.15, 0x38bdf8, true);
      }

      tower.add(tBase, tMid, tDeck, azureBand, tripod, scopeTube, lens);
      enableShadows(tower);
      group.add(tower);

      const coveBoat = new THREE.Group();
      coveBoat.name = 'cove_moored_boat';
      coveBoat.position.set(-9.2, -0.22, 9.6);
      coveBoat.rotation.y = 0.68;
      const boatHull = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.48, 2.9), woodMat);
      boatHull.position.y = 0.2;
      const boatProw = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.95, 4), woodMat);
      boatProw.rotation.x = -Math.PI / 2;
      boatProw.rotation.y = Math.PI / 4;
      boatProw.position.set(0, 0.24, -1.85);
      const boatMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.85, 8), stoneMidMat);
      boatMast.position.set(0, 1.1, -0.15);
      const boatLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
      boatLamp.position.set(0, 2.1, -0.15);
      coveBoat.add(boatHull, boatProw, boatMast, boatLamp);
      enableShadows(coveBoat);
      group.add(coveBoat);
      break;
    }

    case 'chora_harbor_quay': {
      const quayStone = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.72, 13.5), slabPavingMat);
      quayStone.position.set(0, -0.32, 0.2);
      quayStone.receiveShadow = true;

      // Bordo del molo diviso a ovest ed est per lasciare un varco libero verso l'uscita nord
      const seawallWest = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 0.75), stoneDarkMat);
      seawallWest.position.set(-6.1, 0.08, -6.25);
      const seawallEast = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 0.75), stoneDarkMat);
      seawallEast.position.set(6.1, 0.08, -6.25);

      const plankDeck = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 5.4), woodMat);
      plankDeck.position.set(-5.2, -0.04, -8.6);
      plankDeck.receiveShadow = true;
      group.add(quayStone, seawallWest, seawallEast, plankDeck);

      // Bitte di ormeggio spostate ai lati fuori dalla scalinata nord (x ∈ [-1.85, +1.85] libero)
      for (const bx of [-6.8, -4.4, 3.0, 5.6]) {
        const bitt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), timberBeamMat);
        bitt.position.set(bx, 0.42, -6.3);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 8), brassMat);
        cap.position.set(bx, 0.88, -6.3);
        group.add(bitt, cap);
      }

      // Passaggio in pietra continuo verso nord fino all'orizzonte (Santuario delle Sequenze)
      const northCauseway = new THREE.Group();
      northCauseway.name = 'chora_north_causeway';
      northCauseway.userData.nonInteractive = true;
      const horizonColor = new THREE.Color(palette.skyHorizonHex);
      const causewayMidMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(palette.stoneMid).lerp(horizonColor, 0.22),
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const causewayFarMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(palette.stoneMid).lerp(horizonColor, 0.54),
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      const causewayNear = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 15.0), slabPavingMat);
      causewayNear.position.set(0, -0.11, -13.6);
      causewayNear.receiveShadow = true;
      const causewayMid = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.3, 18.0), causewayMidMat);
      causewayMid.position.set(0, -0.13, -30.0);
      causewayMid.receiveShadow = true;
      const causewayFar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.26, 22.0), causewayFarMat);
      causewayFar.position.set(0, -0.15, -49.8);
      northCauseway.add(causewayNear, causewayMid, causewayFar);

      for (const side of [-1, 1] as const) {
        const kerbNear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 14.8), stoneLightMat);
        kerbNear.position.set(side * 1.56, 0.14, -13.6);
        kerbNear.receiveShadow = true;
        const kerbMid = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 17.8), causewayMidMat);
        kerbMid.position.set(side * 1.38, 0.11, -30.0);
        northCauseway.add(kerbNear, kerbMid);
      }

      for (let pz = -10; pz >= -36; pz -= 6.5) {
        for (const side of [-1, 1] as const) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 6), stoneDarkMat);
          pier.position.set(side * 1.35, -0.35, pz);
          northCauseway.add(pier);
        }
      }

      // Promontorio e sagoma del santuario all'orizzonte nord per dare continuità visiva alla salita
      const northHeadland = new THREE.Mesh(
        new THREE.ConeGeometry(8.5, 4.2, 8),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(palette.stoneMid).lerp(horizonColor, 0.45),
          roughness: 0.95,
          flatShading: true,
        })
      );
      northHeadland.position.set(0, 1.35, -52);
      northHeadland.scale.set(1.4, 0.85, 0.95);
      northCauseway.add(northHeadland);
      group.add(northCauseway);

      const harborDepot = new THREE.Group();
      harborDepot.name = 'landmark_chora_harbor_quay';
      // Spostata a ovest per non sovrapporsi alla scalinata nord del Santuario delle Sequenze
      const depotX = Math.min(spec.landmarkPosition[0], -5.85);
      harborDepot.position.set(depotX, spec.landmarkPosition[1], spec.landmarkPosition[2]);
      harborDepot.rotation.y = spec.landmarkRotationY;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.46, 3.8), stoneDarkMat);
      plinth.position.y = 0.23;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 0.48), stoneMidMat);
      backWall.position.set(0, 1.82, -1.15);
      [-2.4, -0.8, 0.8, 2.4].forEach((cx, idx) => {
        const colMat = makeStoneVariantMat(palette.stoneLight, (idx - 1.5) * 0.025, wallTexLight);
        addDetailedColumn(harborDepot, cx, 0.44, 0.85, 2.25, 0.18, colMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
      });
      const frieze = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.36, 2.75), pavingSecondaryMat);
      frieze.position.set(0, 3.5, -0.15);
      addOverhangAoBand(harborDepot, 5.6, 0.34, 0, 3.32, 1.24, 0, 0.32);
      addTerracottaTilesAndBeams(harborDepot, 6.2, 2.95, 3.92, -0.15, 0.18, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      addWallNiche(harborDepot, 0, 1.65, -0.86, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWornSteps(harborDepot, 3.4, 2, 0.02, 1.75, 0.16, 0.38, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(harborDepot, -2.55, 0.45, -0.86, 0.35, 1.1, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(harborDepot, 6.8, 4.4, 0, 0.045, 0, 0.44);
      addWallMoisturePatch(harborDepot, 1.4, 0.95, -0.88, 0, 1.65, 1.1, 0.42, extraDetailMeshes);
      harborDepot.add(plinth, backWall, frieze);
      enableShadows(harborDepot);
      group.add(harborDepot);

      const ferryBoat = new THREE.Group();
      ferryBoat.name = 'chora_ferry_boat';
      ferryBoat.position.set(-5.4, -0.22, -11.9);
      ferryBoat.rotation.y = 0.15;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 4.1), woodMat);
      hull.position.y = 0.25;
      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 4), timberBeamMat);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.y = Math.PI / 4;
      prow.position.set(0, 0.28, 2.65);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.7, 8), timberBeamMat);
      mast.position.set(0, 1.55, -0.1);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 0.06), stoneLightMat);
      sail.position.set(0, 1.85, 0.02);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
      lantern.position.set(0, 3.05, -0.1);
      ferryBoat.add(hull, prow, mast, sail, lantern);
      enableShadows(ferryBoat);
      group.add(ferryBoat);
      break;
    }

    case 'chora_stone_woods': {
      const forestFloor = new THREE.Mesh(new THREE.CircleGeometry(13.2, 16), slabPavingMat);
      forestFloor.rotation.x = -Math.PI / 2;
      forestFloor.position.set(0, -0.02, -0.6);
      forestFloor.receiveShadow = true;
      group.add(forestFloor);

      for (let m = 0; m < 8; m++) {
        const a = (m / 8) * Math.PI * 2 + 0.35;
        const rad = 8.4 + (m % 2) * 1.4;
        const mh = 1.65 + (m % 3) * 0.45;
        const mMat = makeStoneVariantMat(m % 2 === 0 ? palette.stoneMid : palette.stoneDark, (m % 3 - 1) * 0.04, wallTexMid);
        const monolith = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.76, mh, 0.56), m * 3.7, 0.06, 0.04),
          mMat
        );
        monolith.position.set(Math.cos(a) * rad, mh / 2, Math.sin(a) * rad - 0.6);
        monolith.rotation.set((rng() - 0.5) * 0.06, a + Math.PI / 2, (rng() - 0.5) * 0.06);
        addCornerAoStrip(group, 1.2, 1.0, monolith.position.x, 0.02, monolith.position.z, 0.4);
        enableShadows(monolith);
        group.add(monolith);
      }

      const stonePortal = new THREE.Group();
      stonePortal.name = 'landmark_chora_stone_woods';
      stonePortal.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      stonePortal.rotation.y = spec.landmarkRotationY;

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.42, 8), stoneDarkMat);
      dais.position.y = 0.21;
      addDetailedColumn(stonePortal, -1.65, 0.42, 0, 2.7, 0.32, makeStoneVariantMat(palette.stoneLight, -0.02, wallTexLight), stoneMidMat, accentMat, extraDetailMeshes, rng);
      addDetailedColumn(stonePortal, 1.65, 0.42, 0, 2.7, 0.32, makeStoneVariantMat(palette.stoneLight, 0.03, wallTexLight), stoneMidMat, accentMat, extraDetailMeshes, rng);
      const lintel = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(4.65, 0.62, 1.15), 2.2, 0.03, 0.025),
        stoneMidMat
      );
      lintel.position.set(0, 3.72, 0);
      addOverhangAoBand(stonePortal, 4.4, 0.38, 0, 3.41, 0.58, 0, 0.34);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
      crest.position.set(0, 4.42, 0);
      addMasonryWearAndVines(stonePortal, -1.45, 0.45, 0.38, 0.3, 1.4, stoneLightMat, crackMat, vineMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(stonePortal, 1.45, 0.55, 0.38, 0.3, 1.4, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addWornSteps(stonePortal, 3.8, 2, 0.02, 2.4, 0.14, 0.4, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addCornerAoStrip(stonePortal, 5.2, 3.6, 0, 0.045, 0, 0.44);
      stonePortal.add(dais, lintel, crest);
      enableShadows(stonePortal);
      group.add(stonePortal);
      break;
    }

    case 'chora_sanctuary_garden': {
      const lawnCourt = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 13.0, 0.22, 24), slabPavingMat);
      lawnCourt.position.set(0, -0.09, -0.5);
      lawnCourt.receiveShadow = true;
      const borderRing = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.28, 6, 32), pavingSecondaryMat);
      borderRing.rotation.x = Math.PI / 2;
      borderRing.position.set(0, 0.08, -0.5);
      group.add(lawnCourt, borderRing);

      const gazebo = new THREE.Group();
      gazebo.name = 'landmark_chora_sanctuary_garden';
      gazebo.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      gazebo.rotation.y = spec.landmarkRotationY;

      const podium = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.75, 0.44, 12), stoneLightMat);
      podium.position.y = 0.22;
      const poolWater = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.18, metalness: 0.2 })
      );
      poolWater.position.y = 0.44;
      poolWater.userData.noShadowCast = true;
      for (let c = 0; c < 6; c++) {
        const a = (c / 6) * Math.PI * 2;
        const colMat = makeStoneVariantMat(palette.stoneLight, (c % 3 - 1) * 0.025, wallTexLight);
        addDetailedColumn(
          gazebo,
          Math.cos(a) * 2.55,
          0.42,
          Math.sin(a) * 2.55,
          2.45,
          0.18,
          colMat,
          stoneMidMat,
          brassMat,
          extraDetailMeshes,
          rng
        );
      }
      const canopyRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.22, 8, 24), stoneMidMat);
      canopyRing.rotation.x = Math.PI / 2;
      canopyRing.position.y = 3.55;
      const dome = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.25, 12), terracottaTileMat);
      dome.position.y = 4.25;
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), accentMat);
      finial.position.y = 5.05;
      addWornSteps(gazebo, 2.8, 2, 0.02, 3.35, 0.14, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(gazebo, -2.2, 0.42, 1.1, 0.35, 1.0, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(gazebo, 6.2, 6.2, 0, 0.045, 0, 0.42);
      gazebo.add(podium, poolWater, canopyRing, dome, finial);
      enableShadows(gazebo);
      group.add(gazebo);
      break;
    }

    case 'chora_sea_cliff': {
      const cliffBase = new THREE.Mesh(new THREE.CylinderGeometry(12.0, 14.6, 1.5, 10), stoneDarkMat);
      cliffBase.position.set(0, -0.78, -0.8);
      cliffBase.receiveShadow = true;
      const cliffDeck = new THREE.Mesh(new THREE.CylinderGeometry(11.3, 11.6, 0.22, 10), slabPavingMat);
      cliffDeck.position.set(0, -0.08, -0.8);
      cliffDeck.receiveShadow = true;
      group.add(cliffBase, cliffDeck);

      [-7.5, 7.5].forEach((px, idx) => {
        const parapet = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(2.8, 0.95, 0.52), idx * 5.2, 0.04, 0.03),
          makeStoneVariantMat(palette.stoneMid, idx === 0 ? -0.03 : 0.03, wallTexMid)
        );
        parapet.position.set(px, 0.44, -6.2);
        parapet.rotation.y = px < 0 ? 0.38 : -0.38;
        addCornerAoStrip(group, 2.9, 0.85, px, 0.035, -6.2, 0.36);
        enableShadows(parapet);
        group.add(parapet);
      });

      const cliffMonument = new THREE.Group();
      cliffMonument.name = 'landmark_chora_sea_cliff';
      cliffMonument.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      cliffMonument.rotation.y = spec.landmarkRotationY;

      const base = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(4.4, 0.5, 3.2), 6.1, 0.025, 0.02),
        stoneDarkMat
      );
      base.position.y = 0.25;
      addDetailedColumn(cliffMonument, -1.45, 0.5, 0, 2.55, 0.22, makeStoneVariantMat(palette.stoneLight, -0.02, wallTexLight), stoneMidMat, accentMat, extraDetailMeshes, rng);
      addDetailedColumn(cliffMonument, 1.45, 0.5, 0, 2.55, 0.22, makeStoneVariantMat(palette.stoneLight, 0.02, wallTexLight), stoneMidMat, accentMat, extraDetailMeshes, rng);
      const archBridge = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.46, 0.92), stoneLightMat);
      archBridge.position.set(0, 3.72, 0);
      addOverhangAoBand(cliffMonument, 3.9, 0.34, 0, 3.49, 0.47, 0, 0.32);
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.42, 8), brassMat);
      brazier.position.set(0, 4.16, 0);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      flame.position.set(0, 4.65, 0);
      flame.userData.noShadowCast = true;
      addWallNiche(cliffMonument, 0, 1.35, -0.95, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addMasonryWearAndVines(cliffMonument, 1.4, 0.52, 0.35, 0.35, 1.0, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(cliffMonument, 5.2, 3.8, 0, 0.045, 0, 0.44);
      cliffMonument.add(base, archBridge, brazier, flame);
      enableShadows(cliffMonument);
      group.add(cliffMonument);
      break;
    }

    case 'temple_sequences':
    case 'temple_matrices':
    case 'temple_equations':
    case 'temple_balance':
    case 'temple_magic_squares':
    case 'temple_segments':
    case 'temple_secret_code':
    case 'temple_order_grid':
    case 'temple_pixelarium':
    case 'temple_figures':
    case 'temple_five_houses':
    case 'temple_logic_maze': {
      // Cortile cerimoniale dedicato al santuario del gioco
      const isMosaicFloor =
        spec.layoutKind === 'temple_magic_squares' ||
        spec.layoutKind === 'temple_order_grid' ||
        spec.layoutKind === 'temple_pixelarium';
      const floorMat = isMosaicFloor
        ? new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: createMosaicTileTexture(
              `#${palette.pavingPrimary.toString(16).padStart(6, '0')}`,
              `#${palette.pavingSecondary.toString(16).padStart(6, '0')}`,
              `#${palette.accentColor.toString(16).padStart(6, '0')}`,
              maxAnisotropy
            ),
            roughness: 0.72,
            metalness: 0.08,
          })
        : slabPavingMat;

      const sanctCourt = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.24, 16.4), floorMat);
      sanctCourt.position.set(0, -0.1, -0.8);
      sanctCourt.receiveShadow = true;
      const sanctBorder = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.12, 16.8), pavingSecondaryMat);
      sanctBorder.position.set(0, -0.14, -0.8);
      group.add(sanctBorder, sanctCourt);

      // Muretti perimetrali ai lati del cortile dove si innestano scale e accessi
      for (const side of [-1, 1] as const) {
        const sideWall = new THREE.Mesh(
          jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.56, 0.92, 13.8), side * 6.4, 0.025, 0.02),
          makeStoneVariantMat(palette.stoneMid, side * 0.03, wallTexMid)
        );
        sideWall.position.set(side * 8.45, 0.42, -0.8);
        const sideCoping = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 14.0), stoneLightMat);
        sideCoping.position.set(side * 8.45, 0.94, -0.8);
        addWallFloorSeamAo(group, 13.6, 0.55, side * 8.05, 0.028, -0.8, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0.32);
        addWallMoisturePatch(group, side * 8.15, 0.4, -0.8, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.2, 0.65, 0.38, extraDetailMeshes);
        enableShadows(sideWall);
        enableShadows(sideCoping);
        group.add(sideWall, sideCoping);
      }

      // Elementi di contorno del piazzale differenziati per singolo santuario
      if (spec.layoutKind === 'temple_sequences') {
        for (let m = 0; m < 4; m++) {
          const stone = new THREE.Mesh(
            jitterLowPolyStoneGeometry(new THREE.BoxGeometry(0.65, 0.65 + m * 0.14, 0.45), m * 2.9, 0.06, 0.04),
            makeStoneVariantMat(palette.stoneMid, (m - 1.5) * 0.04, wallTexMid)
          );
          stone.position.set(-5.8 + m * 1.15, (0.65 + m * 0.14) / 2, -2.1 + (m % 2) * 0.5);
          stone.rotation.y = (rng() - 0.5) * 0.15;
          enableShadows(stone);
          addCornerAoStrip(group, 0.9, 0.75, stone.position.x, 0.025, stone.position.z, 0.35);
          group.add(stone);
        }
      } else if (spec.layoutKind === 'temple_logic_maze') {
        const hedgeMat = new THREE.MeshStandardMaterial({ color: palette.foliageBaseColor, roughness: 0.9 });
        for (const hx of [-6.8, 6.8]) {
          const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.55, 8.2), hedgeMat);
          hedge.position.set(hx, 0.78, -2.0);
          enableShadows(hedge);
          addCornerAoStrip(group, 1.55, 8.5, hx, 0.025, -2.0, 0.36);
          group.add(hedge);
        }
      } else if (spec.layoutKind === 'temple_five_houses') {
        for (let h = 0; h < 5; h++) {
          const shrineMat = makeStoneVariantMat(h % 2 === 0 ? palette.stoneMid : palette.pavingSecondary, (h - 2) * 0.03, wallTexMid);
          const shrine = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.65), shrineMat);
          shrine.position.set(-5.6 + h * 2.8, 0.55, -7.2);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 4), terracottaTileMat);
          cap.rotation.y = Math.PI / 4;
          cap.position.set(-5.6 + h * 2.8, 1.31, -7.2);
          enableShadows(shrine);
          enableShadows(cap);
          addCornerAoStrip(group, 1.05, 0.95, -5.6 + h * 2.8, 0.025, -7.2, 0.35);
          group.add(shrine, cap);
        }
      }

      // PUNTO DI RIFERIMENTO VISIBILE: Il Tempio del Santuario
      const temple = new THREE.Group();
      temple.name = `landmark_${spec.layoutKind}`;
      temple.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      temple.rotation.y = spec.landmarkRotationY;

      const podiumW = spec.layoutKind === 'temple_five_houses' ? 6.6 : 5.6;
      const podium = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(podiumW, 0.52, 4.1), 5.5, 0.02, 0.02),
        stoneDarkMat
      );
      podium.position.y = 0.26;
      const cella = new THREE.Mesh(new THREE.BoxGeometry(podiumW - 1.5, 2.55, 1.85), stoneMidMat);
      cella.position.set(0, 1.78, -0.75);
      const colPositions =
        spec.layoutKind === 'temple_five_houses'
          ? [-2.55, -1.28, 0, 1.28, 2.55]
          : [-2.15, -0.72, 0.72, 2.15];
      colPositions.forEach((cx, idx) => {
        const colMat = makeStoneVariantMat(palette.stoneLight, (idx - 1.5) * 0.025, wallTexLight);
        addDetailedColumn(temple, cx, 0.52, 1.28, 2.25, 0.2, colMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
      });
      const entablature = new THREE.Mesh(new THREE.BoxGeometry(podiumW + 0.1, 0.44, 3.65), stoneLightMat);
      entablature.position.set(0, 3.55, 0.18);
      addOverhangAoBand(temple, podiumW - 0.1, 0.36, 0, 3.33, 1.98, 0, 0.34);
      const friezeAccent = new THREE.Mesh(new THREE.BoxGeometry(podiumW - 0.15, 0.18, 3.74), accentMat);
      friezeAccent.position.set(0, 3.56, 0.18);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(podiumW * 0.62, 1.18, 4), terracottaTileMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.08, 1.0, 0.74);
      roof.position.set(0, 4.36, 0.18);

      // Motivo scultoreo distintivo sul frontone del tempio
      if (spec.layoutKind === 'temple_balance') {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.16), brassMat);
        beam.position.set(0, 4.28, 1.72);
        const panL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.14, 10), accentMat);
        panL.position.set(-1.05, 3.98, 1.72);
        const panR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.14, 10), accentMat);
        panR.position.set(1.05, 3.98, 1.72);
        temple.add(beam, panL, panR);
      } else if (spec.layoutKind === 'temple_secret_code') {
        const gemColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
        for (let gIdx = 0; gIdx < 4; gIdx++) {
          const gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.2, 0),
            new THREE.MeshStandardMaterial({ color: gemColors[gIdx], emissive: gemColors[gIdx], emissiveIntensity: 0.45 })
          );
          gem.position.set(-1.05 + gIdx * 0.7, 3.58, 2.08);
          temple.add(gem);
        }
      } else {
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), accentMat);
        crest.position.set(0, 4.18, 1.65);
        temple.add(crest);
      }

      addWallNiche(temple, 0, 1.55, 0.24, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWornSteps(temple, 3.6, 3, 0.02, 2.38, 0.15, 0.38, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(temple, -2.0, 0.55, 0.3, 0.35, 1.35, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(temple, podiumW + 0.8, 4.8, 0, 0.045, 0, 0.46);
      addWallFloorSeamAo(temple, podiumW - 1.4, 0.52, 0, 0.525, 0.22, 0, 0.32);
      addCompletionBrazier(temple, -2.45, 0.52, 2.05, palette.accentColor, isCompleted);
      addCompletionBrazier(temple, 2.45, 0.52, 2.05, palette.accentColor, isCompleted);
      if (isCompleted) {
        const openArchGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.7, 2.1),
          new THREE.MeshBasicMaterial({
            color: palette.accentColor,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide,
          })
        );
        openArchGlow.position.set(0, 1.62, 0.22);
        openArchGlow.name = 'completion_sanctuary_portal_glow';
        openArchGlow.userData.noShadowCast = true;
        temple.add(openArchGlow);
      } else {
        const sealedBar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.2, 0.16), stoneDarkMat);
        sealedBar.position.set(0, 1.48, 0.26);
        temple.add(sealedBar);
      }
      temple.add(podium, cella, entablature, friezeAccent, roof);
      enableShadows(temple);
      group.add(temple);
      break;
    }

    case 'preludio_harbor_dock': {
      const quayStone = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.78, 13.0), slabPavingMat);
      quayStone.position.set(0, -0.36, 0.6);
      quayStone.receiveShadow = true;
      const seawall = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.34, 0.85), stoneDarkMat);
      seawall.position.set(0, 0.12, -5.85);
      const timberPier = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.24, 6.2), woodMat);
      timberPier.position.set(0.2, -0.02, -9.1);
      timberPier.receiveShadow = true;
      group.add(quayStone, seawall, timberPier);

      for (const bx of [-5.2, -2.4, 2.4, 5.2]) {
        const bitt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.9, 8), timberBeamMat);
        bitt.position.set(bx, 0.44, -5.9);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.15, 8), brassMat);
        cap.position.set(bx, 0.92, -5.9);
        group.add(bitt, cap);
      }

      const dockArch = new THREE.Group();
      dockArch.name = 'landmark_preludio_harbor_dock';
      dockArch.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      dockArch.rotation.y = spec.landmarkRotationY;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 3.2), stoneDarkMat);
      plinth.position.y = 0.25;
      [-2.1, 2.1].forEach((cx, idx) => {
        const colMat = makeStoneVariantMat(palette.stoneLight, idx * 0.03 - 0.015, wallTexLight);
        addDetailedColumn(dockArch, cx, 0.48, 0, 2.95, 0.28, colMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.52, 1.45), stoneMidMat);
      lintel.position.set(0, 3.68, 0);
      addOverhangAoBand(dockArch, 5.2, 0.3, 0, 3.4, 0.9, 0, 0.3);
      addTerracottaTilesAndBeams(dockArch, 5.8, 3.45, 2.4, 0, 0.2, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.72, 6), accentMat);
      lanternBody.position.set(0, 3.05, 0.18);
      const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.38, 6), brassMat);
      lanternCap.position.set(0, 3.55, 0.18);
      addWornSteps(dockArch, 3.2, 2, 0.02, 1.4, 0.16, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(dockArch, -2.35, 0.5, 0.45, 0.35, 1.2, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(dockArch, 6.2, 3.8, 0, 0.04, 0, 0.44);
      dockArch.add(plinth, lintel, lanternBody, lanternCap);
      enableShadows(dockArch);
      group.add(dockArch);

      const boat = new THREE.Group();
      boat.position.set(-1.6, -0.18, -12.6);
      boat.rotation.y = 0.22;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 4.2), woodMat);
      hull.position.y = 0.26;
      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.25, 4), timberBeamMat);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.y = Math.PI / 4;
      prow.position.set(0, 0.3, 2.7);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.0, 8), timberBeamMat);
      mast.position.set(0, 1.75, -0.15);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.75, 0.06), stoneLightMat);
      sail.position.set(0, 2.0, -0.05);
      const bowLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
      bowLamp.position.set(0, 0.9, 2.4);
      boat.add(hull, prow, mast, sail, bowLamp);
      enableShadows(boat);
      group.add(boat);
      break;
    }

    case 'preludio_lighthouse_warehouse': {
      const court = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.44, 15.0), slabPavingMat);
      court.position.set(0, -0.22, -0.2);
      court.receiveShadow = true;
      group.add(court);

      const warehouse = new THREE.Group();
      warehouse.name = 'landmark_preludio_lighthouse_warehouse';
      warehouse.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      warehouse.rotation.y = spec.landmarkRotationY;

      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.62, 4.8), stoneDarkMat);
      base.position.y = 0.31;
      const mainHall = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(6.6, 3.3, 4.2), 3.1, 0.02, 0.015),
        stoneMidMat
      );
      mainHall.position.set(0, 2.24, -0.1);
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 0.28), stoneDarkMat);
      doorFrame.position.set(0, 1.55, 2.05);
      const doubleDoor = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.05, 0.16), timberBeamMat);
      doubleDoor.position.set(0, 1.48, 2.12);
      [-2.85, 2.85].forEach((px, idx) => {
        const pilMat = makeStoneVariantMat(palette.stoneLight, idx * 0.025, wallTexLight);
        addDetailedColumn(warehouse, px, 0.62, 2.02, 2.8, 0.22, pilMat, stoneMidMat, brassMat, extraDetailMeshes, rng);
      });
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.36, 4.65), pavingSecondaryMat);
      cornice.position.set(0, 3.98, -0.1);
      addOverhangAoBand(warehouse, 6.8, 0.34, 0, 3.74, 2.18, 0, 0.32);
      addTerracottaTilesAndBeams(warehouse, 7.3, 3.92, 4.95, -0.1, 0.2, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      addWallNiche(warehouse, -1.8, 2.05, 2.02, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWallNiche(warehouse, 1.8, 2.05, 2.02, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWornSteps(warehouse, 3.0, 2, 0.02, 2.55, 0.18, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addWallMoisturePatch(warehouse, 2.1, 1.2, 1.98, 0, 1.3, 0.9, 0.38, extraDetailMeshes);
      addCornerAoStrip(warehouse, 7.8, 5.4, 0, 0.04, 0, 0.44);
      warehouse.add(base, mainHall, doorFrame, doubleDoor, cornice);
      enableShadows(warehouse);
      group.add(warehouse);

      // Casse e barili laterali lungo il piazzale del magazzino
      const cratePositions: Array<[number, number, number]> = [
        [-5.2, 0.42, -3.4],
        [-4.2, 0.36, -3.8],
        [4.8, 0.46, -3.2],
      ];
      cratePositions.forEach(([cx, cy, cz], idx) => {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.84 + (idx % 2) * 0.2, cy * 2, 0.84),
          idx === 1 ? timberBeamMat : woodMat
        );
        crate.position.set(cx, cy, cz);
        crate.rotation.y = idx * 0.32;
        enableShadows(crate);
        group.add(crate);
      });
      break;
    }

    case 'preludio_cliff_gallery': {
      const rockShelf = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.85, 13.5), slabPavingMat);
      rockShelf.position.set(0, -0.44, -0.5);
      rockShelf.receiveShadow = true;
      const cliffEdge = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.35, 1.1), stoneDarkMat);
      cliffEdge.position.set(0, 0.08, -6.9);
      group.add(rockShelf, cliffEdge);

      const gallery = new THREE.Group();
      gallery.name = 'landmark_preludio_cliff_gallery';
      gallery.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      gallery.rotation.y = spec.landmarkRotationY;

      const cliffWall = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.BoxGeometry(8.8, 4.6, 3.6), 5.4, 0.08, 0.06),
        stoneDarkMat
      );
      cliffWall.position.set(0, 2.3, -1.2);
      const archBaseL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.9, 1.65), stoneMidMat);
      archBaseL.position.set(-1.6, 1.45, 0.5);
      const archBaseR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.9, 1.65), stoneMidMat);
      archBaseR.position.set(1.6, 1.45, 0.5);
      const archCrown = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.36, 6, 12, Math.PI), stoneLightMat);
      archCrown.position.set(0, 2.68, 0.55);
      const portalGlow = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.6, 0.25), accentMat);
      portalGlow.position.set(0, 1.32, 0.28);
      portalGlow.userData.noShadowCast = true;
      [-3.1, 3.1].forEach((ax, idx) => {
        const colMat = makeStoneVariantMat(palette.stoneMid, idx * 0.04 - 0.02, wallTexMid);
        addDetailedColumn(gallery, ax, 0.0, 0.72, 2.65, 0.24, colMat, stoneDarkMat, brassMat, extraDetailMeshes, rng);
      });
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.38, 1.4), pavingSecondaryMat);
      parapet.position.set(0, 4.65, -0.35);
      addOverhangAoBand(gallery, 6.2, 0.36, 0, 3.2, 0.95, 0, 0.36);
      addMasonryWearAndVines(gallery, -2.6, 0.45, 0.75, 0.4, 1.3, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(gallery, 2.5, 0.65, 0.75, -0.3, 1.1, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addWornSteps(gallery, 3.4, 3, 0.02, 1.55, 0.16, 0.38, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addCornerAoStrip(gallery, 8.6, 4.6, 0, 0.04, -0.2, 0.46);
      gallery.add(cliffWall, archBaseL, archBaseR, archCrown, portalGlow, parapet);
      enableShadows(gallery);
      group.add(gallery);
      break;
    }

    case 'preludio_beacon_tower': {
      const cliffRock = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 14.2, 1.5, 9), stoneDarkMat);
      cliffRock.position.set(0, -0.78, -0.8);
      cliffRock.receiveShadow = true;
      const courtDisk = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 11.0, 0.28, 9), slabPavingMat);
      courtDisk.position.set(0, -0.06, -0.8);
      courtDisk.receiveShadow = true;
      group.add(cliffRock, courtDisk);

      const beacon = new THREE.Group();
      beacon.name = 'landmark_preludio_beacon_tower';
      beacon.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      beacon.rotation.y = spec.landmarkRotationY;

      const plinth = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(2.1, 2.45, 1.25, 8), 9.4, 0.03, 0.02),
        stoneDarkMat
      );
      plinth.position.y = 0.62;
      const shaftLower = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.95, 2.35, 8), stoneMidMat);
      shaftLower.position.y = 2.4;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 0.42, 8), stoneLightMat);
      band.position.y = 3.55;
      const shaftUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.6, 1.65, 8), stoneLightMat);
      shaftUpper.position.y = 4.55;
      const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.48, 0.34, 8), brassMat);
      balcony.position.y = 5.45;
      addOverhangAoBand(beacon, 2.8, 0.36, 0, 5.26, 1.6, 0, 0.36);
      const lensCore = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.28, 8), accentMat);
      lensCore.position.y = 6.26;
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.18, 8), stoneDarkMat);
      roofCone.position.y = 7.45;
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), brassMat);
      finial.position.y = 8.18;
      const beaconHalo = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 2.45, 20),
        new THREE.MeshBasicMaterial({
          color: palette.accentColor,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beaconHalo.position.set(0, 6.26, 0);
      beaconHalo.userData.noShadowCast = true;
      addWallNiche(beacon, 0, 1.7, 1.98, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWornSteps(beacon, 2.8, 2, 0.02, 2.38, 0.16, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(beacon, -1.75, 0.45, 1.25, 0.55, 1.15, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(beacon, 5.2, 5.2, 0, 0.04, 0, 0.45);
      beacon.add(plinth, shaftLower, band, shaftUpper, balcony, lensCore, roofCone, finial, beaconHalo);
      enableShadows(beacon);
      group.add(beacon);
      break;
    }

    case 'preludio_fishers_quay': {
      const quayBase = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.68, 12.2), slabPavingMat);
      quayBase.position.set(0, -0.34, 0.4);
      quayBase.receiveShadow = true;
      const plankDeck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 4.8), woodMat);
      plankDeck.position.set(0, -0.02, -7.8);
      plankDeck.receiveShadow = true;
      group.add(quayBase, plankDeck);

      const rack = new THREE.Group();
      rack.name = 'landmark_preludio_fishers_quay';
      rack.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      rack.rotation.y = spec.landmarkRotationY;

      const shackBase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.4, 3.6), stoneDarkMat);
      shackBase.position.y = 0.2;
      const shackWalls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.55, 3.0), woodMat);
      shackWalls.position.set(-0.2, 1.65, -0.1);
      addTerracottaTilesAndBeams(rack, 5.8, 2.92, 3.85, -0.1, 0.2, terracottaTileMat, timberBeamMat, extraDetailMeshes);
      [-2.1, 0.4, 2.6].forEach((px, idx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.5, 7), timberBeamMat);
        post.position.set(px, 1.45, 1.65);
        extraDetailMeshes.push(post);
        rack.add(post);
        if (idx < 2) {
          const cross = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), timberBeamMat);
          cross.position.set(px + 1.2, 2.55, 1.65);
          rack.add(cross);
          const netPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(2.15, 1.75),
            new THREE.MeshStandardMaterial({
              color: 0xd6c7a9,
              roughness: 0.92,
              transparent: true,
              opacity: 0.88,
              side: THREE.DoubleSide,
            })
          );
          netPanel.position.set(px + 1.2, 1.6, 1.68);
          rack.add(netPanel);
        }
      });
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), accentMat);
      lantern.position.set(2.6, 2.92, 1.65);
      addWornSteps(rack, 2.6, 2, 0.02, 1.6, 0.14, 0.34, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addCornerAoStrip(rack, 6.2, 4.2, 0, 0.04, 0, 0.4);
      rack.add(shackBase, shackWalls, lantern);
      enableShadows(rack);
      group.add(rack);

      // Barili da pesce e boa d'ormeggio
      const barrelCoords: Array<[number, number]> = [
        [-4.2, -3.6],
        [-3.4, -3.2],
        [4.1, -3.9],
      ];
      barrelCoords.forEach(([bx, bz], i) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.82, 8), i === 1 ? brassMat : timberBeamMat);
        barrel.position.set(bx, 0.41, bz);
        enableShadows(barrel);
        group.add(barrel);
      });
      break;
    }

    case 'preludio_gulls_cliff': {
      const cliffTop = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 14.8, 1.2, 10), stoneMidMat);
      cliffTop.position.set(0, -0.62, -0.4);
      cliffTop.receiveShadow = true;
      const stoneRing = new THREE.Mesh(new THREE.CylinderGeometry(11.1, 11.5, 0.24, 10), slabPavingMat);
      stoneRing.position.set(0, -0.04, -0.4);
      stoneRing.receiveShadow = true;
      group.add(cliffTop, stoneRing);

      const ridge = new THREE.Group();
      ridge.name = 'landmark_preludio_gulls_cliff';
      ridge.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      ridge.rotation.y = spec.landmarkRotationY;

      const spireMain = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.ConeGeometry(2.1, 5.2, 7), 11.7, 0.14, 0.09),
        stoneLightMat
      );
      spireMain.position.set(-0.6, 2.55, -0.4);
      const spireSide = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.ConeGeometry(1.55, 3.6, 7), 14.2, 0.12, 0.08),
        stoneMidMat
      );
      spireSide.position.set(1.85, 1.75, 0.15);
      const weatherPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.0, 8), timberBeamMat);
      weatherPost.position.set(0.35, 2.4, 1.1);
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), brassMat);
      crossArm.position.set(0.35, 3.55, 1.1);
      const windVane = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.9, 4), accentMat);
      windVane.rotation.z = -Math.PI / 2;
      windVane.position.set(1.05, 3.55, 1.1);
      addWallNiche(ridge, 0.35, 1.25, 1.26, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addMasonryWearAndVines(ridge, -1.35, 0.4, 0.9, 0.4, 1.2, stoneMidMat, crackMat, vineMat, rng, extraDetailMeshes);
      addWornSteps(ridge, 2.8, 2, 0.02, 1.55, 0.16, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addCornerAoStrip(ridge, 5.8, 4.2, 0.2, 0.04, 0.1, 0.42);
      ridge.add(spireMain, spireSide, weatherPost, crossArm, windVane);
      enableShadows(ridge);
      group.add(ridge);

      // Piccoli gabbiani stilizzati in volo sopra lo sperone
      for (let b = 0; b < 3; b++) {
        const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.16), stoneLightMat);
        wingL.position.set(-1.8 + b * 2.1, 5.2 + (b % 2) * 0.75, -2.5 + b * 0.8);
        wingL.rotation.z = 0.28;
        const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.16), stoneLightMat);
        wingR.position.set(wingL.position.x + 0.56, wingL.position.y, wingL.position.z);
        wingR.rotation.z = -0.28;
        group.add(wingL, wingR);
      }
      break;
    }

    case 'coordinate_lighthouse':
    default: {
      const rockShelf = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 15.2, 1.4, 8), stoneDarkMat);
      rockShelf.position.set(0, -0.76, -1.0);
      rockShelf.receiveShadow = true;
      const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.8, 0.24, 8), slabPavingMat);
      terrace.position.set(0, -0.08, -1.0);
      terrace.receiveShadow = true;
      group.add(rockShelf, terrace);

      // PUNTO DI RIFERIMENTO: Grande Torre del Faro delle Coordinate con nicchia, AO sotto la galleria, umidità e rampicanti
      const lighthouse = new THREE.Group();
      lighthouse.name = 'landmark_coordinate_lighthouse';
      lighthouse.position.set(spec.landmarkPosition[0], spec.landmarkPosition[1], spec.landmarkPosition[2]);
      lighthouse.rotation.y = spec.landmarkRotationY;

      const base = new THREE.Mesh(
        jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(1.75, 2.15, 1.35, 8), 8.2, 0.035, 0.02),
        stoneDarkMat
      );
      base.position.y = 0.68;
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.68, 2.25, 8), stoneMidMat);
      tier1.position.y = 2.45;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.48, 0.45, 8), stoneLightMat);
      stripe.position.y = 3.0;
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.42, 0.34, 8), brassMat);
      gallery.position.y = 3.74;
      addOverhangAoBand(lighthouse, 2.6, 0.34, 0, 3.56, 1.46, 0, 0.34);
      const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 1.15, 8), accentMat);
      lanternCore.position.y = 4.48;
      const cupola = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.1, 8), stoneDarkMat);
      cupola.position.y = 5.56;

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.07, 8, 28), isCompleted ? accentMat : brassMat);
      ring1.position.y = 4.48;
      ring1.rotation.set(0.55, 0.35, 0);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.06, 8, 28), isCompleted ? accentMat : brassMat);
      ring2.position.y = 4.48;
      ring2.rotation.set(-0.65, -0.45, 0.4);

      if (isCompleted) {
        const seaBeam = new THREE.Mesh(
          new THREE.ConeGeometry(1.6, 11.5, 14, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        seaBeam.rotation.x = Math.PI / 2 - 0.12;
        seaBeam.position.set(0, 4.35, 5.8);
        seaBeam.name = 'completion_lighthouse_beam';
        seaBeam.userData.noShadowCast = true;
        lighthouse.add(seaBeam);
      }

      addWallNiche(lighthouse, 0, 0.72, 1.85, 0, stoneLightMat, stoneDarkMat, accentMat, extraDetailMeshes);
      addWornSteps(lighthouse, 2.2, 2, 0.04, 2.35, 0.14, 0.36, stoneLightMat, stoneMidMat, rng, extraDetailMeshes);
      addMasonryWearAndVines(lighthouse, -1.6, 0.18, 1.35, 0.35, 0.9, stoneLightMat, crackMat, vineMat, rng, extraDetailMeshes);
      addCornerAoStrip(lighthouse, 4.6, 4.6, 0, 0.045, 0, 0.46);
      addWallMoisturePatch(lighthouse, 0.9, 0.65, 1.75, 0.4, 1.15, 0.9, 0.42, extraDetailMeshes);

      lighthouse.add(base, tier1, stripe, gallery, lanternCore, cupola, ring1, ring2);
      enableShadows(lighthouse);
      group.add(lighthouse);
      break;
    }
  }

  group.add(buildHorizonSilhouettes(spec, rng, exitAngles));
  return { group, extraDetailMeshes };
}
