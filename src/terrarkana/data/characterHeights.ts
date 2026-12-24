import * as THREE from 'three';
import rawHeights from './personaggi.json' with { type: 'json' };

/**
 * Altezza base di riferimento nel mondo 3D di Terrarkana per un adulto medio (1.00 in personaggi.json).
 */
export const ADULT_CHARACTER_BASE_HEIGHT = 2.28;
export const DEFAULT_CHARACTER_HEIGHT_UNITS = 1.0;

export const CHARACTER_HEIGHTS: Record<string, number> = rawHeights as Record<string, number>;

const CHARACTER_KEY_ALIASES: Record<string, string> = {
  donna_laodice: 'laodice',
  'donna laodice': 'laodice',
  timo_preludio: 'timo',
  timo_compagno_preludio: 'timo',
  compagno_aren: 'aren',
  compagno_aren_scena: 'aren',
  compagna_nira: 'nira',
  compagna_nira_scena: 'nira',
  pelagio_sanctuarium: 'pelagio',
  pelagio_chora: 'pelagio',
  pelagio_chora_porto: 'pelagio',
  nereo_sanctuarium: 'nereo',
  callisto_chora: 'callisto',
  viandante: 'viandante_grigio',
  'viandante grigio': 'viandante_grigio',
};

export function resolveCharacterHeightKey(idOrPathOrName?: string | null): string {
  if (!idOrPathOrName) return '';
  let raw = idOrPathOrName.trim().toLowerCase();
  if (raw.includes('/')) {
    raw = raw.split('/').pop() || raw;
  }
  if (raw.endsWith('.png')) {
    raw = raw.slice(0, -4);
  }
  if (raw.endsWith('_ritratto')) {
    raw = raw.slice(0, -9);
  }
  if (raw in CHARACTER_HEIGHTS) {
    return raw;
  }
  if (raw in CHARACTER_KEY_ALIASES) {
    return CHARACTER_KEY_ALIASES[raw];
  }
  const byPrefix = Object.keys(CHARACTER_HEIGHTS).find(
    (key) => raw.startsWith(`${key}_`) || raw.startsWith(`${key} `)
  );
  return byPrefix ?? raw;
}

export function getCharacterHeightFactor(idOrPathOrName?: string | null): number {
  const key = resolveCharacterHeightKey(idOrPathOrName);
  const value = key ? CHARACTER_HEIGHTS[key] : undefined;
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : DEFAULT_CHARACTER_HEIGHT_UNITS;
}

export function getCharacterWorldHeight(
  idOrPathOrName?: string | null,
  baseAdultHeight: number = ADULT_CHARACTER_BASE_HEIGHT
): number {
  return getCharacterHeightFactor(idOrPathOrName) * baseAdultHeight;
}

export interface SpriteVisibleMetrics {
  width: number;
  height: number;
  visibleTopFrac: number;
  visibleBottomFrac: number;
  visibleHeightFrac: number;
}

const spriteMetricsCache = new Map<string, SpriteVisibleMetrics>();

/**
 * Misura l'altezza reale visibile (pixel non trasparenti, alpha > 24) dello sprite
 * tramite canvas 2D fuori schermo, con fallback sicuro alle dimensioni naturali in ambienti non-browser.
 */
export function measureSpriteVisibleMetrics(img: unknown): SpriteVisibleMetrics {
  const imageLike = img as
    | {
        src?: string;
        width?: number;
        height?: number;
        naturalWidth?: number;
        naturalHeight?: number;
      }
    | null
    | undefined;
  const width = imageLike?.naturalWidth || imageLike?.width || 0;
  const height = imageLike?.naturalHeight || imageLike?.height || 0;
  if (!width || !height || width <= 0 || height <= 0) {
    return {
      width: 2,
      height: 3,
      visibleTopFrac: 0,
      visibleBottomFrac: 1,
      visibleHeightFrac: 1,
    };
  }

  const cacheKey = imageLike?.src ? `${imageLike.src}:${width}x${height}` : '';
  if (cacheKey && spriteMetricsCache.has(cacheKey)) {
    return spriteMetricsCache.get(cacheKey)!;
  }

  let visibleTopFrac = 0;
  let visibleBottomFrac = 1;

  if (typeof document !== 'undefined' && typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) {
    try {
      const sampleMax = 256;
      const scale = Math.min(1, sampleMax / Math.max(width, height));
      const sw = Math.max(1, Math.round(width * scale));
      const sh = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.clearRect(0, 0, sw, sh);
        ctx.drawImage(img, 0, 0, sw, sh);
        const data = ctx.getImageData(0, 0, sw, sh).data;
        let minY = sh;
        let maxY = -1;
        for (let y = 0; y < sh; y++) {
          let rowHasOpaque = false;
          const rowOffset = y * sw * 4;
          for (let x = 0; x < sw; x++) {
            if (data[rowOffset + x * 4 + 3] > 24) {
              rowHasOpaque = true;
              break;
            }
          }
          if (rowHasOpaque) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
        if (maxY >= minY) {
          visibleTopFrac = minY / sh;
          visibleBottomFrac = (maxY + 1) / sh;
        }
      }
    } catch {
      // Fallback alle dimensioni naturali dell'immagine
    }
  }

  const visibleHeightFrac = Math.max(0.05, visibleBottomFrac - visibleTopFrac);
  const metrics: SpriteVisibleMetrics = {
    width,
    height,
    visibleTopFrac,
    visibleBottomFrac,
    visibleHeightFrac,
  };
  if (cacheKey) {
    spriteMetricsCache.set(cacheKey, metrics);
  }
  return metrics;
}

/**
 * Ridimensiona il piano dello sprite in base all'altezza reale dell'immagine visibile
 * e poggia i piedi esattamente su y = 0.
 */
export function fitSpriteCardToTargetHeight(
  card: THREE.Mesh,
  img: unknown,
  targetVisibleHeight: number
): { planeWidth: number; planeHeight: number; centerY: number } {
  const metrics = measureSpriteVisibleMetrics(img);
  const planeHeight = targetVisibleHeight / metrics.visibleHeightFrac;
  const planeWidth = planeHeight * (metrics.width / metrics.height);
  const bottomTransparentFrac = 1 - metrics.visibleBottomFrac;
  const centerY = planeHeight / 2 - bottomTransparentFrac * planeHeight;

  card.geometry.dispose();
  card.geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
  card.position.y = centerY;

  return { planeWidth, planeHeight, centerY };
}

/**
 * Normalizza un modello 3D di personaggio (THREE.Group) usando la sua altezza reale Box3
 * e lo appoggia esattamente al suolo (min.y = 0).
 */
export function normalize3DCharacterHeight(
  group: THREE.Object3D,
  targetHeight: number
): number {
  group.scale.setScalar(1);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y > 1e-4) {
    const factor = targetHeight / size.y;
    group.scale.setScalar(factor);
    group.updateMatrixWorld(true);
    const adjusted = new THREE.Box3().setFromObject(group);
    const center = new THREE.Vector3();
    adjusted.getCenter(center);
    group.position.x -= center.x;
    group.position.z -= center.z;
    group.position.y -= adjusted.min.y;
    return targetHeight;
  }
  return size.y;
}
