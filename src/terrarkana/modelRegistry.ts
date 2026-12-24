import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalize3DCharacterHeight } from './data/characterHeights.ts';

let availableModelsSet: Set<string> | null = null;
let manifestPromise: Promise<Set<string>> | null = null;
let manifestSettled = false;

const gltfTemplateCache = new Map<string, Promise<THREE.Group | null>>();
let sharedLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

function normalizeModelFilename(raw: string): string {
  return raw.trim().replace(/^\/?assets\/models\//i, '');
}

export function getAvailableModelsSet(): Set<string> {
  return availableModelsSet ?? new Set<string>();
}

export function isModelManifestSettled(): boolean {
  return manifestSettled;
}

export function hasCharacter3DModel(modelFilename?: string | null): boolean {
  if (!modelFilename || !availableModelsSet) return false;
  const clean = normalizeModelFilename(modelFilename);
  return availableModelsSet.has(clean) || availableModelsSet.has(`assets/models/${clean}`);
}

export function ensureModelManifestLoaded(): Promise<Set<string>> {
  if (manifestPromise) return manifestPromise;
  if (typeof fetch !== 'function' || typeof window === 'undefined') {
    availableModelsSet = new Set<string>();
    manifestSettled = true;
    manifestPromise = Promise.resolve(availableModelsSet);
    return manifestPromise;
  }

  manifestPromise = fetch('/assets/models/manifest.json', { cache: 'no-cache' })
    .then(async (res) => {
      if (!res.ok) {
        return new Set<string>();
      }
      const data = (await res.json()) as { models?: string[] } | string[];
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.models)
        ? data.models
        : [];
      const set = new Set<string>();
      for (const item of list) {
        if (typeof item !== 'string') continue;
        const clean = normalizeModelFilename(item);
        if (!clean) continue;
        set.add(clean);
      }
      return set;
    })
    .catch(() => new Set<string>())
    .then((set) => {
      availableModelsSet = set;
      manifestSettled = true;
      return set;
    });

  return manifestPromise;
}

/**
 * Carica in modo sicuro un modello 3D GLB/GLTF da assets/models/<filename>,
 * restituisce un clone normalizzato in altezza con piedi su y = 0.
 * Se il file manca o fallisce il caricamento, restituisce null senza bloccare il gioco.
 */
export async function loadNormalizedCharacterModel(
  modelFilename: string,
  targetWorldHeight: number
): Promise<THREE.Group | null> {
  const clean = normalizeModelFilename(modelFilename);
  if (!clean || !hasCharacter3DModel(clean)) {
    return null;
  }

  let templatePromise = gltfTemplateCache.get(clean);
  if (!templatePromise) {
    templatePromise = new Promise<THREE.Group | null>((resolve) => {
      try {
        getLoader().load(
          `/assets/models/${clean}`,
          (gltf) => {
            if (!gltf?.scene) {
              resolve(null);
              return;
            }
            gltf.scene.traverse((child) => {
              const mesh = child as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;
              }
            });
            resolve(gltf.scene);
          },
          undefined,
          (err) => {
            console.warn(`[Terrarkana 3D] Impossibile caricare il modello "assets/models/${clean}", uso lo sprite:`, err);
            resolve(null);
          }
        );
      } catch (err) {
        console.warn(`[Terrarkana 3D] Errore caricando "assets/models/${clean}", uso lo sprite:`, err);
        resolve(null);
      }
    });
    gltfTemplateCache.set(clean, templatePromise);
  }

  const template = await templatePromise;
  if (!template) return null;

  const instance = template.clone(true);
  instance.name = `model_3d_${clean}`;
  instance.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.userData.sharedModelResource = true;
    }
  });
  normalize3DCharacterHeight(instance, targetWorldHeight);
  return instance;
}
