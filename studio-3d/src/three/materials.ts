import * as THREE from 'three';
import type { CharacterCustomization, CharacterProfile } from '../types/character';

export interface CharacterMaterialSet {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  faceSkin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  boots: THREE.MeshStandardMaterial;
  leatherDark: THREE.MeshStandardMaterial;
  eyeWhite: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  irisOuter: THREE.MeshStandardMaterial;
  eyePupil: THREE.MeshStandardMaterial;
  eyeGlint: THREE.MeshBasicMaterial;
  mouth: THREE.MeshStandardMaterial;
  lipLine: THREE.MeshStandardMaterial;
  nostrilVoid: THREE.MeshStandardMaterial;
  emblem: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  glowAmber: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshStandardMaterial;
  glowEmerald: THREE.MeshStandardMaterial;
  shadowVoid: THREE.MeshStandardMaterial;
  hoodVoid: THREE.MeshStandardMaterial;
  parchment: THREE.MeshStandardMaterial;
  stripedShirt: THREE.MeshStandardMaterial;
  shadowFaceSkin: THREE.MeshStandardMaterial;
  shadowEyeWhite: THREE.MeshStandardMaterial;
  shadowEyeIris: THREE.MeshStandardMaterial;
  unlitGlass: THREE.MeshStandardMaterial;
  foxGlow: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

const hasCanvas = (): boolean => typeof document !== 'undefined';

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createMicroBumpTexture(
  kind: 'cloth' | 'leather' | 'skin' | 'hair' | 'metal',
  maxAnisotropy = 4,
): THREE.CanvasTexture | null {
  if (!hasCanvas()) return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 128;
      if (kind === 'cloth') {
        const warp = Math.sin(x * 0.85) * 18;
        const weft = Math.sin(y * 0.85) * 18;
        const weave = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 1 : -1) * 10;
        const grit = (seededNoise(x * 13 + y * 57) - 0.5) * 20;
        v = 128 + warp + weft + weave + grit;
      } else if (kind === 'leather') {
        const cell =
          Math.sin(x * 0.34 + Math.sin(y * 0.18) * 1.4) *
          Math.cos(y * 0.31 + Math.cos(x * 0.16) * 1.2) *
          26;
        const pores = (seededNoise(x * 19 + y * 37) - 0.5) * 28;
        v = 128 + cell + pores;
      } else if (kind === 'skin') {
        const fine = (seededNoise(x * 23 + y * 71) - 0.5) * 6;
        const soft = Math.sin(x * 0.14) * Math.cos(y * 0.14) * 3;
        v = 128 + fine + soft;
      } else if (kind === 'hair') {
        const strand = Math.sin(x * 1.35 + Math.sin(y * 0.08) * 1.6) * 34;
        const fine = (seededNoise(x * 41 + y * 5) - 0.5) * 18;
        v = 128 + strand + fine;
      } else {
        const brush = Math.sin(y * 0.95) * 10 + (seededNoise(x * 3 + y * 97) - 0.5) * 24;
        v = 128 + brush;
      }

      const c = Math.max(0, Math.min(255, Math.round(v)));
      const idx = (y * size + x) * 4;
      data[idx] = c;
      data[idx + 1] = c;
      data[idx + 2] = c;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'cloth' ? 3 : 2, kind === 'cloth' ? 3 : 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createFaceToneTexture(
  baseHex: string,
  feminine: boolean,
  maxAnisotropy = 4,
): THREE.CanvasTexture | null {
  if (!hasCanvas()) return null;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = new THREE.Color(baseHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Remember LatheGeometry UV: u=0 and u=1 are center-front face; v=0 is bottom (chin), v=1 is top (crown).
  // Canvas y=0 is top (v=1), y=h is bottom (v=0).
  const drawRadial = (ux: number, vy: number, rx: number, ry: number, color: string, alpha: number) => {
    const cx = ux * w;
    const cy = (1 - vy) * h;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx * w, ry * h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Gentle under-chin & neck AO gradient
  const chinGrad = ctx.createLinearGradient(0, h * 0.68, 0, h);
  chinGrad.addColorStop(0, 'rgba(42, 20, 14, 0)');
  chinGrad.addColorStop(1, 'rgba(42, 20, 14, 0.24)');
  ctx.fillStyle = chinGrad;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  // Subtle soft cheek warmth/blush (mirrored at u ~ 0.085 and u ~ 0.915)
  const blushColor = feminine ? 'rgb(205, 96, 92)' : 'rgb(184, 98, 86)';
  const blushAlpha = feminine ? 0.22 : 0.11;
  drawRadial(0.088, 0.44, 0.068, 0.13, blushColor, blushAlpha);
  drawRadial(0.912, 0.44, 0.068, 0.13, blushColor, blushAlpha);

  // Soft orbital eye-socket ambient occlusion for natural depth
  drawRadial(0.056, 0.565, 0.052, 0.1, 'rgb(70, 38, 28)', 0.17);
  drawRadial(0.944, 0.565, 0.052, 0.1, 'rgb(70, 38, 28)', 0.17);

  // Subtle temple & side-jaw sculpting shadow
  drawRadial(0.18, 0.42, 0.085, 0.28, 'rgb(58, 30, 22)', 0.12);
  drawRadial(0.82, 0.42, 0.085, 0.28, 'rgb(58, 30, 22)', 0.12);

  // Delicate center-nose & forehead soft highlight (wraps across seam u=0 / u=1)
  for (const u of [0, 1]) {
    drawRadial(u, 0.72, 0.075, 0.16, 'rgb(255, 240, 225)', 0.11);
    drawRadial(u, 0.52, 0.025, 0.12, 'rgb(255, 238, 222)', 0.14);
    drawRadial(u, 0.23, 0.036, 0.08, 'rgb(255, 232, 215)', 0.08);
    // Subtle philtrum dip shadow
    drawRadial(u, 0.36, 0.02, 0.05, 'rgb(80, 42, 32)', 0.11);
  }

  // Ultra-fine subtle skin grain variation
  for (let i = 0; i < 420; i++) {
    const x = seededNoise(i * 17.3) * w;
    const y = seededNoise(i * 53.1) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,235,0.03)' : 'rgba(60,30,20,0.035)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createStripedShirtTexture(
  stripeColorHex: string,
  baseColorHex: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture | null {
  if (!hasCanvas()) return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, size, size);

  const stripes = 8;
  const step = size / stripes;
  ctx.fillStyle = stripeColorHex;
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(0, i * step, size, step * 0.48);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function drawEmblemGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: CharacterProfile['emblemGlyph'],
  cx: number,
  cy: number,
  r: number,
  metalColor: string,
  accentColor: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = metalColor;
  ctx.fillStyle = metalColor;
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.stroke();

  switch (glyph) {
    case 'compass': {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.78);
        ctx.lineTo(r * 0.16, 0);
        ctx.lineTo(-r * 0.16, 0);
        ctx.closePath();
        ctx.fillStyle = i === 0 ? accentColor : metalColor;
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = metalColor;
      ctx.fill();
      break;
    }
    case 'gear': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(-r * 0.12, -r * 0.72, r * 0.24, r * 0.28);
        ctx.restore();
      }
      break;
    }
    case 'moon': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0.35 * Math.PI, 1.65 * Math.PI);
      ctx.arc(r * 0.22, 0, r * 0.44, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'multiples': {
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.22 * i, Math.PI, 0);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.24);
      ctx.lineTo(r * 0.7, r * 0.24);
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.26, r * 0.46, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ratio': {
      ctx.strokeRect(-r * 0.56, -r * 0.36, r * 1.12, r * 0.72);
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.36);
      ctx.lineTo(r * 0.12, r * 0.36);
      ctx.moveTo(r * 0.12, 0.06 * r);
      ctx.lineTo(r * 0.56, 0.06 * r);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.12, r * 0.36, r * 0.68, Math.PI, 1.5 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'lighthouse': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, r * 0.6);
      ctx.lineTo(-r * 0.16, -r * 0.28);
      ctx.lineTo(r * 0.16, -r * 0.28);
      ctx.lineTo(r * 0.28, r * 0.6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.42);
      ctx.lineTo(-r * 0.24, -r * 0.28);
      ctx.moveTo(r * 0.65, -r * 0.42);
      ctx.lineTo(r * 0.24, -r * 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.4, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'scales': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(0, r * 0.52);
      ctx.moveTo(-r * 0.55, -r * 0.22);
      ctx.lineTo(r * 0.55, -r * 0.22);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * r * 0.52, r * 0.16, r * 0.2, 0, Math.PI);
        ctx.stroke();
      }
      break;
    }
    case 'flask': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.58);
      ctx.lineTo(r * 0.18, -r * 0.58);
      ctx.moveTo(-r * 0.12, -r * 0.58);
      ctx.lineTo(-r * 0.12, -r * 0.16);
      ctx.lineTo(-r * 0.48, r * 0.46);
      ctx.lineTo(r * 0.48, r * 0.46);
      ctx.lineTo(r * 0.12, -r * 0.16);
      ctx.lineTo(r * 0.12, -r * 0.58);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.24, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'anvil': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.24);
      ctx.lineTo(r * 0.62, -r * 0.24);
      ctx.lineTo(r * 0.28, r * 0.06);
      ctx.lineTo(r * 0.34, r * 0.42);
      ctx.lineTo(-r * 0.34, r * 0.42);
      ctx.lineTo(-r * 0.28, r * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'book': {
      ctx.strokeRect(-r * 0.5, -r * 0.42, r * 0.5, r * 0.84);
      ctx.strokeRect(0, -r * 0.42, r * 0.5, r * 0.84);
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.16);
      ctx.lineTo(-r * 0.16, -r * 0.16);
      ctx.moveTo(r * 0.16, -r * 0.16);
      ctx.lineTo(r * 0.34, -r * 0.16);
      ctx.stroke();
      break;
    }
    case 'leaf': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.6, -r * 0.1, 0, r * 0.6);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.1, 0, -r * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(0, r * 0.58);
      ctx.stroke();
      break;
    }
    case 'herb': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 0.56);
      ctx.lineTo(r * 0.14, -r * 0.56);
      ctx.lineTo(r * 0.14, -r * 0.14);
      ctx.lineTo(r * 0.56, -r * 0.14);
      ctx.lineTo(r * 0.56, r * 0.14);
      ctx.lineTo(r * 0.14, r * 0.14);
      ctx.lineTo(r * 0.14, r * 0.56);
      ctx.lineTo(-r * 0.14, r * 0.56);
      ctx.lineTo(-r * 0.14, r * 0.14);
      ctx.lineTo(-r * 0.56, r * 0.14);
      ctx.lineTo(-r * 0.56, -r * 0.14);
      ctx.lineTo(-r * 0.14, -r * 0.14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.48, -r * 0.36);
      ctx.lineTo(r * 0.36, r * 0.24);
      ctx.lineTo(0, r * 0.64);
      ctx.lineTo(-r * 0.36, r * 0.24);
      ctx.lineTo(-r * 0.48, -r * 0.36);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.4);
      ctx.lineTo(0, r * 0.42);
      ctx.stroke();
      break;
    }
    case 'pack': {
      ctx.strokeRect(-r * 0.42, -r * 0.26, r * 0.84, r * 0.72);
      ctx.beginPath();
      ctx.arc(0, -r * 0.26, r * 0.24, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, 0.04 * r);
      ctx.lineTo(r * 0.42, 0.04 * r);
      ctx.stroke();
      break;
    }
    case 'sun': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46);
        ctx.lineTo(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76);
        ctx.stroke();
      }
      break;
    }
    case 'anchor': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(0, r * 0.56);
      ctx.moveTo(-r * 0.34, -r * 0.22);
      ctx.lineTo(r * 0.34, -r * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.48, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'net': {
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.52, i * r * 0.22);
        ctx.lineTo(r * 0.52, i * r * 0.22 + r * 0.14);
        ctx.moveTo(i * r * 0.22, -r * 0.52);
        ctx.lineTo(i * r * 0.22 + r * 0.14, r * 0.52);
        ctx.stroke();
      }
      break;
    }
    case 'paw': {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.28, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, dy] of [
        [-0.36, -0.14],
        [-0.14, -0.36],
        [0.14, -0.36],
        [0.36, -0.14],
      ]) {
        ctx.beginPath();
        ctx.arc(dx * r, dy * r, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

export function createEmblemTexture(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): THREE.CanvasTexture | null {
  if (!hasCanvas()) return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = customization.palette.primary;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  ctx.strokeStyle = customization.palette.metal;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  drawEmblemGlyph(
    ctx,
    profile.emblemGlyph,
    size / 2,
    size / 2,
    size * 0.3,
    customization.palette.metal,
    customization.palette.accent,
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createPedestalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#2c323d');
  grad.addColorStop(0.75, '#21262f');
  grad.addColorStop(1, '#191d25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * size;
    const y = (Math.cos(i * 47.3) * 0.5 + 0.5) * size;
    const rad = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, rad, rad);
  }

  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(212, 162, 89, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 162, 89, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.34, Math.sin(a) * size * 0.34);
    ctx.lineTo(
      Math.cos(a) * size * (i % 3 === 0 ? 0.46 : 0.42),
      Math.sin(a) * size * (i % 3 === 0 ? 0.46 : 0.42),
    );
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(212, 162, 89, 0.2)';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * size * 0.22;
    const py = Math.sin(a) * size * 0.22;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createCharacterMaterials(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  maxAnisotropy = 4,
): CharacterMaterialSet {
  const { palette, flatShading, wireframe, modelRevision } = customization;
  const isV2 = modelRevision !== 'v1';
  const textures: THREE.Texture[] = [];

  const emblemTex = createEmblemTexture(profile, customization, maxAnisotropy);
  if (emblemTex) textures.push(emblemTex);

  const clothBump = isV2 ? createMicroBumpTexture('cloth', maxAnisotropy) : null;
  const leatherBump = isV2 ? createMicroBumpTexture('leather', maxAnisotropy) : null;
  const skinBump = isV2 ? createMicroBumpTexture('skin', maxAnisotropy) : null;
  const hairBump = isV2 ? createMicroBumpTexture('hair', maxAnisotropy) : null;
  const metalBump = isV2 ? createMicroBumpTexture('metal', maxAnisotropy) : null;
  const isHiddenFace = Boolean(profile.hiddenFace);
  const faceToneTex =
    isV2 && !isHiddenFace
      ? createFaceToneTexture(palette.skin, profile.feminine, maxAnisotropy)
      : null;
  const stripedTex =
    customization.outfit === 'striped_shirt' || profile.id === 'pelagio'
      ? createStripedShirtTexture(palette.secondary || '#2c557d', palette.primary || '#eef1f4', maxAnisotropy)
      : null;

  for (const t of [clothBump, leatherBump, skinBump, hairBump, metalBump, faceToneTex, stripedTex]) {
    if (t) textures.push(t);
  }

  const bootColor = new THREE.Color(palette.boots);
  const leatherDarkColor = bootColor.clone().multiplyScalar(0.68);
  const skinColor = new THREE.Color(palette.skin);
  const mouthColor = skinColor.clone().multiplyScalar(0.62).lerp(new THREE.Color('#a4484b'), 0.62);
  const lipLineColor = mouthColor.clone().multiplyScalar(0.54);
  const nostrilVoidColor = skinColor.clone().multiplyScalar(0.32);
  const irisOuterColor = new THREE.Color(palette.eyes).multiplyScalar(0.52);
  const allowGlowEyes = Boolean(profile.glowingEyes && !isHiddenFace);

  const primary = new THREE.MeshStandardMaterial({
    color: palette.primary,
    roughness: isV2 ? 0.92 : 0.88,
    metalness: 0.02,
    ...(clothBump ? { bumpMap: clothBump, bumpScale: 0.008 } : {}),
    flatShading,
    wireframe,
    side: THREE.DoubleSide,
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: palette.secondary,
    roughness: isV2 ? 0.9 : 0.85,
    metalness: 0.02,
    ...(clothBump ? { bumpMap: clothBump, bumpScale: 0.006 } : {}),
    flatShading,
    wireframe,
    side: THREE.DoubleSide,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: palette.accent,
    roughness: isV2 ? 0.84 : 0.72,
    metalness: 0.04,
    ...(clothBump ? { bumpMap: clothBump, bumpScale: 0.007 } : {}),
    flatShading,
    wireframe,
    side: THREE.DoubleSide,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: palette.skin,
    roughness: isV2 ? 0.66 : 0.62,
    metalness: 0.0,
    ...(skinBump ? { bumpMap: skinBump, bumpScale: 0.001 } : {}),
    flatShading,
    wireframe,
  });

  const faceSkin = new THREE.MeshStandardMaterial({
    color: faceToneTex ? '#ffffff' : palette.skin,
    ...(faceToneTex ? { map: faceToneTex } : {}),
    roughness: isV2 ? 0.64 : 0.62,
    metalness: 0.0,
    ...(skinBump ? { bumpMap: skinBump, bumpScale: 0.0007 } : {}),
    flatShading,
    wireframe,
  });

  const hair = new THREE.MeshStandardMaterial({
    color: palette.hair,
    roughness: isV2 ? 0.82 : 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
    ...(hairBump ? { bumpMap: hairBump, bumpScale: 0.009 } : {}),
    flatShading,
    wireframe,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: palette.metal,
    roughness: isV2 ? 0.3 : 0.26,
    metalness: isV2 ? 0.84 : 0.88,
    ...(metalBump ? { bumpMap: metalBump, bumpScale: 0.004 } : {}),
    flatShading,
    wireframe,
  });

  const boots = new THREE.MeshStandardMaterial({
    color: palette.boots,
    roughness: isV2 ? 0.74 : 0.76,
    metalness: 0.04,
    ...(leatherBump ? { bumpMap: leatherBump, bumpScale: 0.008 } : {}),
    flatShading,
    wireframe,
  });

  const leatherDark = new THREE.MeshStandardMaterial({
    color: leatherDarkColor,
    roughness: isV2 ? 0.7 : 0.68,
    metalness: 0.06,
    ...(leatherBump ? { bumpMap: leatherBump, bumpScale: 0.009 } : {}),
    flatShading,
    wireframe,
  });

  const eyeWhite = new THREE.MeshStandardMaterial({
    color: '#f4f0e8',
    roughness: 0.22,
    metalness: 0.0,
    wireframe,
  });

  const eyeIris = new THREE.MeshStandardMaterial({
    color: palette.eyes,
    roughness: 0.2,
    metalness: 0.04,
    emissive: allowGlowEyes ? new THREE.Color(palette.eyes) : new THREE.Color(0x000000),
    emissiveIntensity: allowGlowEyes ? 1.8 : 0.0,
    wireframe,
  });

  const irisOuter = new THREE.MeshStandardMaterial({
    color: irisOuterColor,
    roughness: 0.24,
    metalness: 0.04,
    wireframe,
  });

  const eyePupil = new THREE.MeshStandardMaterial({
    color: allowGlowEyes ? '#fff6d8' : '#111218',
    roughness: 0.16,
    metalness: 0.0,
    emissive: allowGlowEyes ? new THREE.Color('#ffd37a') : new THREE.Color(0x000000),
    emissiveIntensity: allowGlowEyes ? 2.2 : 0.0,
    wireframe,
  });

  const eyeGlint = new THREE.MeshBasicMaterial({
    color: '#ffffff',
  });

  const mouth = new THREE.MeshStandardMaterial({
    color: mouthColor,
    roughness: 0.58,
    metalness: 0.0,
    flatShading,
    wireframe,
  });

  const lipLine = new THREE.MeshStandardMaterial({
    color: lipLineColor,
    roughness: 0.72,
    metalness: 0.0,
    wireframe,
  });

  const nostrilVoid = new THREE.MeshStandardMaterial({
    color: nostrilVoidColor,
    roughness: 0.94,
    metalness: 0.0,
    wireframe,
  });

  const emblem = new THREE.MeshStandardMaterial({
    color: emblemTex ? '#ffffff' : palette.primary,
    ...(emblemTex ? { map: emblemTex } : {}),
    roughness: 0.82,
    metalness: 0.08,
    flatShading,
    wireframe,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: '#664329',
    roughness: 0.88,
    metalness: 0.02,
    ...(hairBump ? { bumpMap: hairBump, bumpScale: 0.007 } : {}),
    flatShading,
    wireframe,
  });

  const glowAmber = new THREE.MeshStandardMaterial({
    color: '#f5c056',
    emissive: '#e89524',
    emissiveIntensity: 1.35,
    roughness: 0.26,
    metalness: 0.08,
    wireframe,
  });

  const glowCyan = new THREE.MeshStandardMaterial({
    color: '#7ee6e2',
    emissive: '#26a6a0',
    emissiveIntensity: 1.2,
    roughness: 0.24,
    metalness: 0.08,
    wireframe,
  });

  const glowEmerald = new THREE.MeshStandardMaterial({
    color: '#8ee68a',
    emissive: '#38a350',
    emissiveIntensity: 1.2,
    roughness: 0.26,
    metalness: 0.08,
    wireframe,
  });

  const shadowVoid = new THREE.MeshStandardMaterial({
    color: '#14161c',
    roughness: 0.98,
    metalness: 0.0,
    flatShading: true,
    wireframe,
  });

  const hoodVoid = new THREE.MeshStandardMaterial({
    color: '#07080c',
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
    wireframe,
  });

  const parchment = new THREE.MeshStandardMaterial({
    color: '#e5d8ba',
    roughness: 0.94,
    metalness: 0.0,
    ...(clothBump ? { bumpMap: clothBump, bumpScale: 0.003 } : {}),
    flatShading,
    wireframe,
  });

  const stripedShirt = new THREE.MeshStandardMaterial({
    color: stripedTex ? '#ffffff' : palette.primary,
    ...(stripedTex ? { map: stripedTex } : {}),
    roughness: 0.9,
    metalness: 0.02,
    ...(clothBump ? { bumpMap: clothBump, bumpScale: 0.006 } : {}),
    flatShading,
    wireframe,
    side: THREE.DoubleSide,
  });

  const shadowFaceSkin = new THREE.MeshStandardMaterial({
    color: skinColor.clone().multiplyScalar(0.16).lerp(new THREE.Color('#13151b'), 0.72),
    roughness: 0.99,
    metalness: 0.0,
    envMapIntensity: 0.08,
    ...(skinBump ? { bumpMap: skinBump, bumpScale: 0.002 } : {}),
    flatShading,
    wireframe,
  });

  const shadowEyeWhite = new THREE.MeshStandardMaterial({
    color: '#343840',
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.1,
    wireframe,
  });

  const shadowEyeIris = new THREE.MeshStandardMaterial({
    color: '#171b24',
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.1,
    wireframe,
  });

  const unlitGlass = new THREE.MeshStandardMaterial({
    color: '#2d333b',
    roughness: 0.34,
    metalness: 0.16,
    transparent: true,
    opacity: 0.72,
    wireframe,
  });

  const foxGlow = new THREE.MeshStandardMaterial({
    color: '#ffdf73',
    emissive: '#ffae24',
    emissiveIntensity: 1.75,
    roughness: 0.28,
    metalness: 0.02,
    wireframe,
  });

  const list = [
    primary,
    secondary,
    accent,
    skin,
    faceSkin,
    hair,
    metal,
    boots,
    leatherDark,
    eyeWhite,
    eyeIris,
    irisOuter,
    eyePupil,
    eyeGlint,
    mouth,
    lipLine,
    nostrilVoid,
    emblem,
    wood,
    glowAmber,
    glowCyan,
    glowEmerald,
    shadowVoid,
    hoodVoid,
    parchment,
    stripedShirt,
    shadowFaceSkin,
    shadowEyeWhite,
    shadowEyeIris,
    unlitGlass,
    foxGlow,
  ];

  return {
    primary,
    secondary,
    accent,
    skin,
    faceSkin,
    hair,
    metal,
    boots,
    leatherDark,
    eyeWhite,
    eyeIris,
    irisOuter,
    eyePupil,
    eyeGlint,
    mouth,
    lipLine,
    nostrilVoid,
    emblem,
    wood,
    glowAmber,
    glowCyan,
    glowEmerald,
    shadowVoid,
    hoodVoid,
    parchment,
    stripedShirt,
    shadowFaceSkin,
    shadowEyeWhite,
    shadowEyeIris,
    unlitGlass,
    foxGlow,
    textures,
    dispose: () => {
      list.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
