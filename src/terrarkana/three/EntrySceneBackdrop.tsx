import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildDriftingCloudsLayer,
  buildOrganicTree,
  createNonUniformGroundTexture,
  createNonUniformWallTexture,
  createSeededRng,
  createStoneSlabsTexture,
  createTreeMaterialPalette,
  createWoodPlankTexture,
  getSoftContactShadowTexture,
  jitterLowPolyStoneGeometry,
  pickTreeSpeciesForTheme,
} from './atmosphereAndFoliage.ts';
import { getPreloadedSpriteImage, preloadSpriteImage } from '../spriteRegistry.ts';
import {
  fitSpriteCardToTargetHeight,
  getCharacterWorldHeight,
} from '../data/characterHeights.ts';
import {
  STUDIO_UPDATED_EVENT,
  buildUnifiedGameCharacter3D,
  type BuiltGameCharacter3D,
} from '../characterStudioBridge.ts';

const ENTRY_ADULT_CHARACTER_HEIGHT = 1.92;

const ORBIT_PERIOD_SECONDS = 60;
const ORBIT_ANGULAR_SPEED = (Math.PI * 2) / ORBIT_PERIOD_SECONDS;
const START_ANGLE = 0.34;
const ORBIT_RADIUS = 25.5;
const CAMERA_HEIGHT = 10.4;
const LOOK_Y = 4.8;
const TOWER_RIGHT_OFFSET = 5.2;

// Pre-allocated math helpers (zero GC in render loop)
const _up = new THREE.Vector3(0, 1, 0);
const _towerCenter = new THREE.Vector3(0, LOOK_Y, 0);
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const param = ext.UNMASKED_RENDERER_WEBGL;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createTwilightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#2b6da8'); // cielo sereno diurno in alto
    grad.addColorStop(0.28, '#5ea2d8'); // azzurro luminoso
    grad.addColorStop(0.46, '#9fd0ea'); // azzurro chiaro verso l'orizzonte
    grad.addColorStop(0.57, '#e7e0cb'); // luce calda solare all'orizzonte
    grad.addColorStop(0.7, '#c7d3db'); // foschia marina leggera
    grad.addColorStop(1.0, '#7294ad');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftGlowTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, innerRgba);
    grad.addColorStop(0.35, midRgba);
    grad.addColorStop(1.0, outerRgba);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRomanPlateTexture(
  label: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d353b';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#d49a3a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 62px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.noShadowCast) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

function buildTowerOfFirstBond(
  wallTexLight: THREE.Texture,
  wallTexMid: THREE.Texture,
  slabTex: THREE.Texture,
  haloTex: THREE.Texture
): {
  group: THREE.Group;
  ring1: THREE.Mesh;
  ring2: THREE.Mesh;
  haloInner: THREE.Sprite;
  haloOuter: THREE.Sprite;
  lanternLight: THREE.PointLight;
  coreMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'entry_tower_first_bond';

  const stoneLightMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3,
    map: wallTexLight,
    roughness: 0.85,
    metalness: 0.04,
  });
  const stoneMidMat = new THREE.MeshStandardMaterial({
    color: 0xbcb5a8,
    map: wallTexMid,
    roughness: 0.88,
    metalness: 0.05,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({
    color: 0x6f7582,
    map: slabTex,
    roughness: 0.9,
    metalness: 0.06,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x45607e,
    roughness: 0.62,
    metalness: 0.14,
    flatShading: true,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29345,
    roughness: 0.34,
    metalness: 0.84,
  });
  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xffa833,
    emissiveIntensity: 2.35,
    roughness: 0.2,
    metalness: 0.05,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffcb78,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.05,
  });

  // Ground contact shadow pad
  const shadowPad = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 11.5),
    new THREE.MeshBasicMaterial({
      map: getSoftContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadowPad.rotation.x = -Math.PI / 2;
  shadowPad.position.y = 0.03;
  shadowPad.userData.noShadowCast = true;
  group.add(shadowPad);

  // Two-tier stepped sanctuary podium
  const podium1 = new THREE.Mesh(
    jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(4.2, 4.75, 0.55, 8), 1.3, 0.025, 0.015),
    stoneDarkMat
  );
  podium1.position.y = 0.275;
  const podium2 = new THREE.Mesh(
    jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(3.45, 3.85, 0.48, 8), 2.7, 0.02, 0.015),
    stoneMidMat
  );
  podium2.position.y = 0.79;
  group.add(podium1, podium2);

  // Sanctuary steps facing the pier (+Z)
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(2.6 - s * 0.16, 0.24, 0.65),
      s % 2 === 0 ? stoneLightMat : stoneMidMat
    );
    step.position.set(0, 0.12 + s * 0.24, 4.35 - s * 0.48);
    group.add(step);
  }

  // First story: Sanctuary colonnade around inner drum
  const baseDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.38, 3.1, 8), stoneMidMat);
  baseDrum.position.y = 2.58;
  group.add(baseDrum);

  const colCount = 8;
  for (let i = 0; i < colCount; i++) {
    const a = (i / colCount) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * 2.95;
    const cz = Math.sin(a) * 2.95;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.64), stoneDarkMat);
    plinth.position.set(cx, 1.17, cz);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 2.65, 8), stoneLightMat);
    shaft.position.set(cx, 2.63, cz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.66), brassMat);
    cap.position.set(cx, 4.02, cz);
    group.add(plinth, shaft, cap);
  }

  // Ground doorway facing south (+Z) with warm interior glow
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.25, 0.45), stoneDarkMat);
  doorFrame.position.set(0, 2.15, 2.26);
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.72, 0.16), windowGlowMat);
  doorGlow.position.set(0, 1.98, 2.42);
  group.add(doorFrame, doorGlow);

  // First story cornice & entablature
  const cornice1 = new THREE.Mesh(new THREE.CylinderGeometry(3.48, 3.2, 0.46, 8), stoneLightMat);
  cornice1.position.y = 4.35;
  const trim1 = new THREE.Mesh(new THREE.CylinderGeometry(3.56, 3.56, 0.16, 8), brassMat);
  trim1.position.y = 4.58;
  group.add(cornice1, trim1);

  // Second story: Tapering octagonal shaft with buttresses & warm lancet windows
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 2.24, 3.55, 8), stoneMidMat);
  tier2.position.y = 6.42;
  group.add(tier2);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.56, 3.2, 0.72), stoneDarkMat);
    buttress.position.set(Math.cos(a) * 2.18, 6.18, Math.sin(a) * 2.18);
    buttress.rotation.y = -a + Math.PI / 2;
    group.add(buttress);

    const winAngle = (i / 4) * Math.PI * 2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.28, 0.18), windowGlowMat);
    win.position.set(Math.cos(winAngle) * 2.02, 6.55, Math.sin(winAngle) * 2.02);
    win.rotation.y = -winAngle + Math.PI / 2;
    group.add(win);
  }

  // Second cornice band
  const band2 = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.05, 0.42, 8), stoneLightMat);
  band2.position.y = 8.35;
  group.add(band2);

  // Third story: Upper belfry shaft with glowing slit windows
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.72, 2.75, 8), stoneLightMat);
  tier3.position.y = 9.9;
  group.add(tier3);

  for (let i = 0; i < 4; i++) {
    const wa = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const upperWin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.16), windowGlowMat);
    upperWin.position.set(Math.cos(wa) * 1.56, 9.98, Math.sin(wa) * 1.56);
    upperWin.rotation.y = -wa + Math.PI / 2;
    group.add(upperWin);
  }

  // Cantilevered brass lantern gallery & balustrade posts
  const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 1.65, 0.36, 8), brassMat);
  galleryDeck.position.y = 11.42;
  const galleryRail = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.075, 8, 16), brassMat);
  galleryRail.rotation.x = Math.PI / 2;
  galleryRail.position.y = 11.98;
  group.add(galleryDeck, galleryRail);

  for (let p = 0; p < 8; p++) {
    const pa = (p / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.56, 6), stoneDarkMat);
    post.position.set(Math.cos(pa) * 2.02, 11.74, Math.sin(pa) * 2.02);
    group.add(post);
  }

  // Lit Lantern Core in cima
  const lanternCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.55, 8),
    lanternCoreMat
  );
  lanternCore.position.y = 12.35;
  lanternCore.userData.noShadowCast = true;
  group.add(lanternCore);

  // Dark vertical lantern cage bars
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.72, 0.09), stoneDarkMat);
    bar.position.set(Math.cos(ba) * 1.05, 12.36, Math.sin(ba) * 1.05);
    group.add(bar);
  }

  // Rotating brass armillary rings around the lantern
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.065, 8, 32), brassMat);
  ring1.position.y = 12.36;
  ring1.rotation.set(0.55, 0.3, 0);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.055, 8, 32), brassMat);
  ring2.position.y = 12.36;
  ring2.rotation.set(-0.65, -0.4, 0.38);
  group.add(ring1, ring2);

  // Conical stone cupola & brass finial
  const cupola = new THREE.Mesh(new THREE.ConeGeometry(1.58, 1.82, 8), slateRoofMat);
  cupola.position.y = 14.08;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 0.95, 6), brassMat);
  finial.position.y = 15.32;
  const finialGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), lanternCoreMat);
  finialGem.position.y = 15.88;
  finialGem.userData.noShadowCast = true;
  group.add(cupola, finial, finialGem);

  // Soft warm ochre halo around the lantern
  const haloInner = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffd07d,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  haloInner.position.set(0, 12.36, 0);
  haloInner.scale.set(7.6, 7.6, 1);
  haloInner.userData.noShadowCast = true;

  const haloOuter = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  haloOuter.position.set(0, 12.36, 0);
  haloOuter.scale.set(15.5, 15.5, 1);
  haloOuter.userData.noShadowCast = true;
  group.add(haloInner, haloOuter);

  // Warm ochre lantern light
  const lanternLight = new THREE.PointLight(0xffb84d, 58, 48, 1.45);
  lanternLight.position.set(0, 12.45, 0);
  group.add(lanternLight);

  enableShadows(group);
  return {
    group,
    ring1,
    ring2,
    haloInner,
    haloOuter,
    lanternLight,
    coreMat: lanternCoreMat,
  };
}

function buildNumberedMilestone(
  label: string,
  stoneLightMat: THREE.Material,
  stoneDarkMat: THREE.Material,
  brassMat: THREE.Material,
  seedIdx: number,
  maxAnisotropy: number
): THREE.Group {
  const stone = new THREE.Group();
  stone.name = `entry_milestone_${label}`;

  const plinth = new THREE.Mesh(
    jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.56, 0.68, 0.24, 7), seedIdx * 3.9, 0.06, 0.04),
    stoneDarkMat
  );
  plinth.position.y = 0.12;
  const shaft = new THREE.Mesh(
    jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(0.35, 0.43, 1.42, 7), seedIdx * 5.1, 0.045, 0.03),
    stoneLightMat
  );
  shaft.position.y = 0.94;
  const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.15, 7), brassMat);
  goldBand.position.y = 1.42;
  const crown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  crown.position.y = 1.82;

  const plateTex = createRomanPlateTexture(label, maxAnisotropy);
  const faceMat = new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide });
  const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), faceMat);
  faceFront.position.set(0, 1.0, 0.4);
  faceFront.userData.noShadowCast = true;
  const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), faceMat);
  faceBack.position.set(0, 1.0, -0.4);
  faceBack.rotation.y = Math.PI;
  faceBack.userData.noShadowCast = true;

  const shadowPad = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({
      map: getSoftContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    })
  );
  shadowPad.rotation.x = -Math.PI / 2;
  shadowPad.position.y = 0.02;
  shadowPad.userData.noShadowCast = true;

  stone.add(plinth, shaft, goldBand, crown, faceFront, faceBack, shadowPad);
  enableShadows(stone);
  return stone;
}

function buildPierAndBoat(
  woodTex: THREE.Texture,
  haloTex: THREE.Texture
): {
  group: THREE.Group;
  boatGroup: THREE.Group;
  rippleRing: THREE.Mesh;
  pierLight: THREE.PointLight;
} {
  const group = new THREE.Group();
  group.name = 'entry_lantern_pier';

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c5739,
    map: woodTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x452d1d,
    roughness: 0.92,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x62432b,
    roughness: 0.86,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29345,
    roughness: 0.36,
    metalness: 0.82,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xa48c68,
    roughness: 0.94,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xffa833,
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });

  // Main wooden pier deck extending from the shore into the sea (+Z)
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 6.6), woodMat);
  pierDeck.position.set(0, 0.42, 13.0);
  group.add(pierDeck);

  // Shore access ramp connecting stone landing to pier deck
  const shoreRamp = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 1.45), woodMat);
  shoreRamp.position.set(0, 0.38, 9.65);
  shoreRamp.rotation.x = 0.06;
  group.add(shoreRamp);

  // Cross planks for tactile wooden silhouette
  for (let p = 0; p < 9; p++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(3.02, 0.06, 0.56),
      p % 2 === 0 ? woodMat : trimMat
    );
    plank.position.set(0, 0.53, 10.1 + p * 0.72);
    group.add(plank);
  }

  // Timber pilings descending deep into water
  const pilingCoords: Array<[number, number]> = [
    [-1.32, 10.6],
    [1.32, 10.6],
    [-1.32, 13.0],
    [1.32, 13.0],
    [-1.32, 15.8],
    [1.32, 15.8],
  ];
  for (const [px, pz] of pilingCoords) {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.35, 8), darkWoodMat);
    pile.position.set(px, -0.05, pz);
    group.add(pile);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.09, 8), brassMat);
    cap.position.set(px, 1.15, pz);
    group.add(cap);
  }

  // Pier lantern post at end of dock
  const postPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), darkWoodMat);
  postPole.position.set(-1.32, 2.15, 15.8);
  const postArm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), darkWoodMat);
  postArm.position.set(-1.02, 3.16, 15.8);
  const pierLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
  pierLantern.position.set(-0.74, 2.88, 15.8);
  pierLantern.userData.noShadowCast = true;
  group.add(postPole, postArm, pierLantern);

  const pierHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffc86b,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  pierHalo.position.set(-0.74, 2.88, 15.8);
  pierHalo.scale.set(3.4, 3.4, 1);
  pierHalo.userData.noShadowCast = true;
  group.add(pierHalo);

  const pierLight = new THREE.PointLight(0xffb44d, 16, 16, 1.7);
  pierLight.position.set(-0.74, 2.9, 15.8);
  group.add(pierLight);

  // Warm water reflection under pier lantern
  const reflection = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.set(-0.74, -0.31, 15.8);
  reflection.userData.noShadowCast = true;
  group.add(reflection);

  // Moored boat matching project's moored_boat silhouette
  const boatGroup = new THREE.Group();
  boatGroup.name = 'entry_moored_boat';
  boatGroup.position.set(2.65, -0.18, 14.35);
  boatGroup.rotation.y = -0.22;

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.56, 2.95), woodMat);
  hull.position.set(0, 0.22, 0);
  const gunwale = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 3.02), darkWoodMat);
  gunwale.position.set(0, 0.52, 0);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.05, 4), woodMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.position.set(0, 0.3, 1.92);
  const thwart1 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.32), trimMat);
  thwart1.position.set(0, 0.53, -0.42);
  const thwart2 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.32), trimMat);
  thwart2.position.set(0, 0.53, 0.6);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 2.25, 8), darkWoodMat);
  mast.position.set(0, 1.38, -0.15);
  const boatLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glowMat);
  boatLantern.position.set(0, 2.55, -0.15);
  boatLantern.userData.noShadowCast = true;

  const boatHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffc86b,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  boatHalo.position.set(0, 2.55, -0.15);
  boatHalo.scale.set(2.4, 2.4, 1);
  boatHalo.userData.noShadowCast = true;

  const rippleRing = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.72, 32),
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.scale.set(0.68, 1.24, 1);
  rippleRing.position.set(0, -0.09, 0.08);
  rippleRing.userData.noShadowCast = true;

  boatGroup.add(hull, gunwale, prow, thwart1, thwart2, mast, boatLantern, boatHalo, rippleRing);
  group.add(boatGroup);

  // Mooring ropes connecting pier bollards to boat
  for (const rz of [13.0, 15.5]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.35, 6), ropeMat);
    rope.rotation.z = Math.PI / 2 - 0.14;
    rope.rotation.y = rz > 14 ? -0.18 : 0.18;
    rope.position.set(1.88, 0.56, rz);
    group.add(rope);
  }

  enableShadows(group);
  return { group, boatGroup, rippleRing, pierLight };
}

function buildDistantTravelerBillboard(
  spritePath: string,
  position: [number, number, number],
  height: number,
  spriteTextures: THREE.Texture[],
  disposedRef: { current: boolean },
  onTextureReady: () => void
): THREE.Group {
  const root = new THREE.Group();
  root.position.set(position[0], position[1], position[2]);

  const shadowScale = Math.max(0.42, Math.min(1.25, height / ENTRY_ADULT_CHARACTER_HEIGHT));
  const shadowPad = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15 * shadowScale, 1.15 * shadowScale),
    new THREE.MeshBasicMaterial({
      map: getSoftContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadowPad.rotation.x = -Math.PI / 2;
  shadowPad.position.y = 0.02;
  shadowPad.userData.noShadowCast = true;
  root.add(shadowPad);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    transparent: true,
    alphaTest: 0.2,
    depthWrite: true,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.35,
    side: THREE.DoubleSide,
  });

  const card = new THREE.Mesh(new THREE.PlaneGeometry(height * 0.66, height), mat);
  card.position.y = height / 2;
  card.visible = false;
  card.userData.noShadowCast = true;
  root.add(card);

  const applyImage = (img: HTMLImageElement) => {
    if (disposedRef.current) return;
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    spriteTextures.push(tex);
    mat.map = tex;
    mat.needsUpdate = true;
    fitSpriteCardToTargetHeight(card, img, height);
    card.visible = true;
    onTextureReady();
  };

  const cached = getPreloadedSpriteImage(spritePath);
  if (cached) {
    applyImage(cached);
  } else {
    void preloadSpriteImage(spritePath).then((img) => {
      if (img) applyImage(img);
    });
  }

  return root;
}

export const EntrySceneBackdrop: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!probeGl) return;
      const isSoftwareProbe = detectSoftwareGl(probeGl);
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareProbe,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, host.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, host.clientHeight || window.innerHeight || 720);
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x5282ad);
    scene.fog = new THREE.FogExp2(0x889dad, 0.0135);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 220);

    // Local procedural textures created for this scene (disposed on unmount)
    const skyTex = createTwilightSkyTexture();
    const haloTex = createSoftGlowTexture(
      'rgba(255, 232, 168, 0.95)',
      'rgba(245, 168, 56, 0.44)',
      'rgba(245, 158, 11, 0)'
    );
    const moteTex = createSoftGlowTexture(
      'rgba(255, 245, 200, 0.98)',
      'rgba(125, 211, 252, 0.55)',
      'rgba(56, 189, 248, 0)'
    );

    // Reused project procedural textures (balanced dawn palette)
    const waterTex = createNonUniformGroundTexture(0x19506e, 'entry_dawn_sea', true, maxAnisotropy);
    const grassTex = createNonUniformGroundTexture(0x34583c, 'entry_dawn_grass', false, maxAnisotropy);
    const slabTex = createStoneSlabsTexture(0x9b9790, 0x565c66, 'entry_slabs', 4, maxAnisotropy);
    const wallTexLight = createNonUniformWallTexture(0xccc4b8, 'entry_wall_l', 2, 2, maxAnisotropy);
    const wallTexMid = createNonUniformWallTexture(0x948d83, 'entry_wall_m', 2, 2, maxAnisotropy);
    const woodTex = createWoodPlankTexture(0x7c593c, 'entry_pier_wood', 2, 4, maxAnisotropy);

    // 1. Twilight Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(118, 28, 18),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    skyDome.name = 'entry_twilight_sky';
    scene.add(skyDome);

    // Nuvole diurne in movimento lento nel cielo limpido
    const rng = createSeededRng('entry-daytime-scene-v2');
    const clouds = buildDriftingCloudsLayer('entry-daytime-clouds', {
      count: 14,
      radiusMin: 48,
      radiusMax: 84,
      heightMin: 18,
      heightMax: 36,
      baseScale: 1.55,
      topColorHex: 0xfdfeff,
      bottomColorHex: 0xd4e6f5,
      opacity: 0.9,
      driftSpeedScale: 1.0,
    });
    scene.add(clouds.group);

    // 2. Lighting rig (sole diurno luminoso + cielo terso)
    const hemiLight = new THREE.HemisphereLight(0xaac8e8, 0x465242, 0.85);
    scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(0xffe1b5, 1.48);
    moonKey.position.set(-22, 28, 20);
    moonKey.castShadow = !isSoftwareGl;
    moonKey.shadow.mapSize.width = 1024;
    moonKey.shadow.mapSize.height = 1024;
    moonKey.shadow.camera.near = 2;
    moonKey.shadow.camera.far = 90;
    moonKey.shadow.camera.left = -26;
    moonKey.shadow.camera.right = 26;
    moonKey.shadow.camera.top = 26;
    moonKey.shadow.camera.bottom = -26;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
    scene.add(moonKey);

    const rimLight = new THREE.DirectionalLight(0x8ec5ea, 0.58);
    rimLight.position.set(24, 14, -24);
    scene.add(rimLight);

    // 3. Calm Dawn Water
    const waterGeo = new THREE.CircleGeometry(105, 64);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1c597a,
      map: waterTex,
      roughness: 0.22,
      metalness: 0.22,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -0.34;
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // 4. Coastal Rocky Island Shelf & Landing
    const rockDarkMat = new THREE.MeshStandardMaterial({
      color: 0x57565a,
      roughness: 0.92,
      flatShading: true,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x3a6140,
      map: grassTex,
      roughness: 0.93,
      flatShading: true,
    });
    const islandRock = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(12.2, 16.4, 2.2, 12), 4.2, 0.1, 0.06),
      rockDarkMat
    );
    islandRock.position.set(0, -0.78, -0.4);
    islandRock.scale.set(1.12, 1.0, 1.08);
    islandRock.receiveShadow = true;
    scene.add(islandRock);

    const islandTop = new THREE.Mesh(
      jitterLowPolyStoneGeometry(new THREE.CylinderGeometry(10.8, 12.1, 0.48, 12), 7.1, 0.08, 0.03),
      grassMat
    );
    islandTop.position.set(0, 0.2, -0.5);
    islandTop.scale.set(1.08, 1.0, 1.06);
    islandTop.receiveShadow = true;
    scene.add(islandTop);

    // Small coastal stone quay connecting pier to stone trail
    const stoneLandingMat = new THREE.MeshStandardMaterial({
      color: 0x9b9790,
      map: slabTex,
      roughness: 0.86,
    });
    const quayLanding = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 3.6), stoneLandingMat);
    quayLanding.position.set(0, 0.26, 8.7);
    quayLanding.receiveShadow = true;
    quayLanding.castShadow = true;
    scene.add(quayLanding);

    // 5. Torre del Primo Legame (origin)
    const tower = buildTowerOfFirstBond(wallTexLight, wallTexMid, slabTex, haloTex);
    tower.group.position.set(0, 0.44, -0.8);
    scene.add(tower.group);

    // 6. Stone Path & Two Numbered Milestones (I, II) between pier and tower
    const stoneLightMat = new THREE.MeshStandardMaterial({
      color: 0xaaa69d,
      map: wallTexLight,
      roughness: 0.88,
    });
    const stoneDarkMat = new THREE.MeshStandardMaterial({
      color: 0x45495c,
      roughness: 0.92,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc29345,
      roughness: 0.36,
      metalness: 0.82,
    });

    const paverCoords: Array<[number, number, number]> = [
      [0.0, 8.0, 1.05],
      [-0.32, 6.75, 0.98],
      [0.18, 5.55, 0.96],
      [-0.14, 4.35, 1.0],
      [0.02, 3.25, 1.08],
    ];
    paverCoords.forEach(([px, pz, s], idx) => {
      const slab = new THREE.Mesh(
        jitterLowPolyStoneGeometry(
          new THREE.CylinderGeometry(0.76 * s, 0.86 * s, 0.14, 7),
          14.3 + idx * 2.1,
          0.07,
          0.02
        ),
        stoneLandingMat
      );
      slab.position.set(px, 0.46, pz);
      slab.scale.set(1.22, 1, 0.86);
      slab.rotation.y = (idx % 3 - 1) * 0.22;
      slab.receiveShadow = true;
      slab.castShadow = true;
      scene.add(slab);
    });

    const milestoneI = buildNumberedMilestone('I', stoneLightMat, stoneDarkMat, brassMat, 1, maxAnisotropy);
    milestoneI.position.set(-1.68, 0.44, 6.9);
    milestoneI.rotation.y = 0.28;
    const milestoneII = buildNumberedMilestone('II', stoneLightMat, stoneDarkMat, brassMat, 2, maxAnisotropy);
    milestoneII.position.set(1.62, 0.44, 4.95);
    milestoneII.rotation.y = -0.24;
    scene.add(milestoneI, milestoneII);

    // 7. Foreground Pier & Moored Boat
    const pier = buildPierAndBoat(woodTex, haloTex);
    scene.add(pier.group);

    // 8. Low-poly trees around the island ridge (existing organic builder)
    const treePalette = createTreeMaterialPalette(0x356140);
    const treeSpots: Array<[number, number, number]> = [
      [-6.8, 0.4, 2.2],
      [-8.2, 0.36, -1.8],
      [-6.1, 0.4, -5.8],
      [-2.8, 0.4, -7.8],
      [2.9, 0.4, -7.9],
      [6.4, 0.4, -5.4],
      [8.3, 0.36, -1.4],
      [6.9, 0.4, 2.5],
      [-4.9, 0.42, 4.8],
      [5.2, 0.42, 4.6],
    ];
    treeSpots.forEach(([tx, ty, tz], idx) => {
      const species = pickTreeSpeciesForTheme('forest_grove', idx);
      const tree = buildOrganicTree(species, `entry_tree_${idx}`, 0x356140, treePalette);
      tree.position.set(tx, ty, tz);
      tree.scale.multiplyScalar(0.88 + rng() * 0.24);
      scene.add(tree);
    });

    // 9. Distant Low-Poly Hills fading into the dawn horizon fog
    const hillMatNear = new THREE.MeshStandardMaterial({
      color: 0x3e585f,
      roughness: 0.94,
      flatShading: true,
    });
    const hillMatFar = new THREE.MeshStandardMaterial({
      color: 0x557389,
      roughness: 0.96,
      flatShading: true,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.14;
      const nearDist = 36 + (i % 3) * 4;
      const hill = new THREE.Mesh(
        jitterLowPolyStoneGeometry(
          new THREE.ConeGeometry(7.8 + (i % 3) * 1.9, 5.2 + (i % 3) * 1.8, 7),
          3.1 + i * 1.4,
          0.1,
          0.06
        ),
        hillMatNear
      );
      hill.position.set(Math.cos(a) * nearDist, 1.35, Math.sin(a) * nearDist);
      hill.scale.set(1.38, 0.85 + (i % 2) * 0.22, 1.0);
      hill.rotation.y = a * 0.6;
      scene.add(hill);

      const farDist = 58 + (i % 2) * 8;
      const ridge = new THREE.Mesh(
        new THREE.ConeGeometry(13.5 + (i % 3) * 3.2, 9.6 + (i % 4) * 2.4, 8),
        hillMatFar
      );
      ridge.position.set(Math.cos(a + 0.2) * farDist, 3.3, Math.sin(a + 0.2) * farDist);
      ridge.scale.set(1.5, 0.9, 0.92);
      ridge.rotation.y = a * 0.4;
      scene.add(ridge);
    }

    // 10. Nuovi personaggi 3D procedurali animati su molo, banchina, pietre e scalini della Torre
    const disposedRef = { current: false };
    const spriteTextures: THREE.Texture[] = [];
    let needsStaticTick = false;
    const characterSpecs: Array<{
      characterId: string;
      spritePath: string;
      position: [number, number, number];
      phase: number;
      yaw: number;
    }> = [
      { characterId: 'nira', spritePath: 'assets/sprites/nira.png', position: [-1.35, 0.47, 8.9], phase: 0.0, yaw: 0.34 },
      { characterId: 'aren', spritePath: 'assets/sprites/aren.png', position: [-2.35, 0.47, 8.2], phase: 0.85, yaw: 0.52 },
      { characterId: 'timo', spritePath: 'assets/sprites/timo.png', position: [1.35, 0.47, 8.6], phase: 1.5, yaw: -0.18 },
      { characterId: 'donna_laodice', spritePath: 'assets/sprites/donna_laodice.png', position: [-2.95, 0.44, 6.0], phase: 2.1, yaw: 0.42 },
      { characterId: 'eldrin', spritePath: 'assets/sprites/eldrin.png', position: [2.35, 0.44, 3.35], phase: 2.8, yaw: -0.35 },
      { characterId: 'ermete', spritePath: 'assets/sprites/ermete.png', position: [-0.58, 0.56, 14.35], phase: 3.4, yaw: 0.62 },
      { characterId: 'tessa', spritePath: 'assets/sprites/tessa.png', position: [0.78, 0.56, 12.55], phase: 4.1, yaw: -0.28 },
    ];

    const characterLayer = new THREE.Group();
    characterLayer.name = 'entry_characters_3d';
    scene.add(characterLayer);

    interface EntryCharacterNode {
      wrapper: THREE.Group;
      built3D: BuiltGameCharacter3D | null;
      shadowPad: THREE.Mesh | null;
      phase: number;
      isBillboardFallback: boolean;
    }

    let characterNodes: EntryCharacterNode[] = [];

    const disposeEntryCharacters = () => {
      for (const entry of characterNodes) {
        characterLayer.remove(entry.wrapper);
        if (entry.built3D) {
          try {
            entry.built3D.dispose();
          } catch {
            // Ignora errori durante cleanup
          }
        }
        if (entry.shadowPad) {
          entry.shadowPad.geometry.dispose();
          (entry.shadowPad.material as THREE.Material).dispose();
        }
      }
      characterNodes = [];
    };

    const loadEntryCharacters = () => {
      disposeEntryCharacters();
      for (const spec of characterSpecs) {
        const targetHeight = getCharacterWorldHeight(spec.spritePath, ENTRY_ADULT_CHARACTER_HEIGHT);
        const built = buildUnifiedGameCharacter3D(spec.characterId, targetHeight, maxAnisotropy);
        if (built) {
          const wrapper = new THREE.Group();
          wrapper.name = `entry_actor_3d_${spec.characterId}`;
          wrapper.position.set(spec.position[0], spec.position[1], spec.position[2]);
          wrapper.rotation.y = spec.yaw;

          built.group.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = !isSoftwareGl;
              mesh.receiveShadow = !isSoftwareGl;
            }
          });
          // Offset iniziale diverso per evitare respiro sincronizzato
          built.mixer.update(spec.phase);
          wrapper.add(built.group);

          const shadowScale = Math.max(0.42, Math.min(1.25, targetHeight / ENTRY_ADULT_CHARACTER_HEIGHT));
          const shadowPad = new THREE.Mesh(
            new THREE.PlaneGeometry(1.12 * shadowScale, 1.12 * shadowScale),
            new THREE.MeshBasicMaterial({
              map: getSoftContactShadowTexture(),
              transparent: true,
              depthWrite: false,
              opacity: 0.48,
            })
          );
          shadowPad.rotation.x = -Math.PI / 2;
          shadowPad.position.y = 0.015;
          shadowPad.userData.noShadowCast = true;
          wrapper.add(shadowPad);

          characterLayer.add(wrapper);
          characterNodes.push({
            wrapper,
            built3D: built,
            shadowPad,
            phase: spec.phase,
            isBillboardFallback: false,
          });
        } else {
          // Solo in caso di emergenza se il builder 3D fallisse
          const fallbackNode = buildDistantTravelerBillboard(
            spec.spritePath,
            spec.position,
            targetHeight,
            spriteTextures,
            disposedRef,
            () => {
              needsStaticTick = true;
            }
          );
          characterLayer.add(fallbackNode);
          characterNodes.push({
            wrapper: fallbackNode,
            built3D: null,
            shadowPad: null,
            phase: spec.phase,
            isBillboardFallback: true,
          });
        }
      }
    };

    loadEntryCharacters();
    const onStudioUpdated = () => {
      if (!disposedRef.current) loadEntryCharacters();
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdated);

    // 11. Rising Luminous Trama Motes from the pier
    const moteCount = 68;
    const motePositions = new Float32Array(moteCount * 3);
    const moteColors = new Float32Array(moteCount * 3);
    const moteSeeds = new Float32Array(moteCount);
    const moteBaseX = new Float32Array(moteCount);
    const moteBaseZ = new Float32Array(moteCount);
    const moteSpeeds = new Float32Array(moteCount);

    const warmColor = new THREE.Color(0xfbbf24);
    const tramaCyan = new THREE.Color(0x7dd3fc);
    for (let i = 0; i < moteCount; i++) {
      const bx = (rng() - 0.5) * 6.5;
      const bz = 9.5 + rng() * 6.8;
      const by = rng() * 10.5;
      moteBaseX[i] = bx;
      moteBaseZ[i] = bz;
      moteSeeds[i] = rng() * Math.PI * 2;
      moteSpeeds[i] = 0.42 + rng() * 0.55;
      motePositions[i * 3] = bx;
      motePositions[i * 3 + 1] = by;
      motePositions[i * 3 + 2] = bz;
      const c = i % 3 === 0 ? tramaCyan : warmColor;
      moteColors[i * 3] = c.r;
      moteColors[i * 3 + 1] = c.g;
      moteColors[i * 3 + 2] = c.b;
    }
    const moteGeo = new THREE.BufferGeometry();
    const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
    moteGeo.setAttribute('position', motePosAttr);
    moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.48,
      map: moteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    motes.name = 'entry_trama_motes';
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize handling
    const handleResize = () => {
      if (disposedRef.current) return;
      const w = Math.max(1, host.clientWidth || window.innerWidth || 1280);
      const h = Math.max(1, host.clientHeight || window.innerHeight || 720);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', handleResize);

    // Animation loop (paced properly on software WebGL)
    let frameId = 0;
    let startTime = performance.now();
    let lastTickMs = startTime;
    let waterOffsetX = 0;
    let waterOffsetY = 0;

    function afterDraw(cb: () => void) {
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl2.fenceSync ? gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl2.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposedRef.current) {
          gl2.deleteSync(sync);
          return;
        }
        const state = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
        if (state === gl2.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl2.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposedRef.current) return;
      const now = performance.now();
      const elapsed = Math.max(0, (now - startTime) * 0.001);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) * 0.001));
      lastTickMs = now;

      // Slow 60-second camera orbit around the Torre del Primo Legame
      const angle = START_ANGLE + elapsed * ORBIT_ANGULAR_SPEED;
      camera.position.set(
        Math.sin(angle) * ORBIT_RADIUS,
        CAMERA_HEIGHT + Math.sin(elapsed * 0.22) * 0.24,
        Math.cos(angle) * ORBIT_RADIUS - 0.6
      );

      // Shift look target left of tower in camera space so the tower rests central-right
      _forward.subVectors(_towerCenter, camera.position).normalize();
      _right.crossVectors(_forward, _up).normalize();
      _lookTarget.copy(_towerCenter).addScaledVector(_right, -TOWER_RIGHT_OFFSET);
      camera.lookAt(_lookTarget);

      // Animazione Idle reale sui nuovi personaggi 3D (senza ruotarli come figurine piatte)
      for (let i = 0; i < characterNodes.length; i++) {
        const entry = characterNodes[i];
        if (entry.built3D) {
          entry.built3D.mixer.update(dt);
        } else if (entry.isBillboardFallback) {
          entry.wrapper.lookAt(camera.position.x, entry.wrapper.position.y, camera.position.z);
          entry.wrapper.scale.y = 1 + Math.sin(elapsed * 1.25 + entry.phase) * 0.008;
        }
      }

      // Boat bobbing & ripple breathing
      pier.boatGroup.position.y = -0.18 + Math.sin(elapsed * 0.95) * 0.055;
      pier.boatGroup.rotation.z = Math.sin(elapsed * 0.72) * 0.025;
      pier.boatGroup.rotation.x = Math.cos(elapsed * 0.6) * 0.014;
      const ripplePulse = 1 + Math.sin(elapsed * 1.1) * 0.04;
      pier.rippleRing.scale.set(0.68 * ripplePulse, 1.24 * ripplePulse, 1);

      // Subtle daytime water drift & moving clouds
      clouds.update(elapsed);
      waterOffsetX = (elapsed * 0.012) % 1;
      waterOffsetY = (elapsed * 0.008) % 1;
      waterTex.offset.set(waterOffsetX, waterOffsetY);

      // Tower lantern rings & warm breathing glow
      tower.ring1.rotation.y = elapsed * 0.22;
      tower.ring2.rotation.x = -0.65 + elapsed * 0.14;
      const pulse = 0.94 + Math.sin(elapsed * 1.65) * 0.08;
      tower.lanternLight.intensity = 58 * pulse;
      tower.coreMat.emissiveIntensity = 2.35 * pulse;
      tower.haloInner.scale.set(7.6 * pulse, 7.6 * pulse, 1);
      tower.haloOuter.scale.set(15.5 * (0.96 + Math.sin(elapsed * 1.1) * 0.05), 15.5 * (0.96 + Math.sin(elapsed * 1.1) * 0.05), 1);

      // Rising Trama motes from the pier
      const posArr = motePosAttr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const y = ((elapsed * moteSpeeds[i] + s * 1.7) % 11.2) + 0.35;
        posArr[i * 3] = moteBaseX[i] + Math.sin(elapsed * 0.55 + s) * 0.75;
        posArr[i * 3 + 1] = y;
        posArr[i * 3 + 2] = moteBaseZ[i] + Math.cos(elapsed * 0.42 + s) * 0.65;
      }
      motePosAttr.needsUpdate = true;
      needsStaticTick = false;

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    // Start animation immediately
    startTime = performance.now();
    tick();

    return () => {
      disposedRef.current = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdated);

      // Rimuovi e libera prima i personaggi 3D procedurali dedicati
      disposeEntryCharacters();
      scene.remove(characterLayer);

      // Keep shared procedural textures alive, dispose local scene resources
      const persistentTextures = new Set<THREE.Texture>([
        waterTex,
        grassTex,
        slabTex,
        wallTexLight,
        wallTexMid,
        woodTex,
        getSoftContactShadowTexture(),
      ]);

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        for (const mat of mats) {
          const stdMat = mat as THREE.MeshStandardMaterial;
          if (stdMat.map && !persistentTextures.has(stdMat.map) && !stdMat.map.userData?.persistent) {
            stdMat.map.dispose();
          }
          mat.dispose();
        }
      });

      skyTex.dispose();
      haloTex.dispose();
      moteTex.dispose();
      spriteTextures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      void needsStaticTick;
    };
  }, []);

  return <div ref={hostRef} className="w-full h-full" aria-hidden="true" />;
};
