import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isFaceShadowActive, isHoodWorn } from '../data/characters';
import { buildCharacterModel } from './characterBuilder';
import type { CharacterCustomization, CharacterProfile } from '../types/character';

export type PortraitResolution = 512 | 1024;
export type PortraitFraming = 'portrait' | 'full_body';
export type PortraitBackground = 'transparent' | 'studio' | 'parchment' | 'forest' | 'night';

const PORTRAIT_BG_HEX: Record<Exclude<PortraitBackground, 'transparent'>, number> = {
  studio: 0x1a2230,
  parchment: 0x5c5346,
  forest: 0x182620,
  night: 0x0d1322,
};

export interface PortraitRenderOptions {
  size?: PortraitResolution;
  /** Slight Y rotation in radians (0 = pure front, ~0.18 = subtle 3/4 portrait) */
  yaw?: number;
  /** Head-and-shoulders portrait or full-body PNG export */
  framing?: PortraitFraming;
  /** Transparent alpha=0 or solid studio backdrop */
  background?: PortraitBackground;
}

/**
 * Sets up a dedicated portrait Three.js scene with:
 * - Second dedicated PerspectiveCamera framed tightly on head & shoulders
 * - 3-point portrait studio lighting + soft PMREM environment reflection
 * - Fully transparent background (alpha = 0, no pedestal or backdrop mesh)
 */
function createPortraitRig(size: number) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'default',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(size, size, false);
  renderer.setPixelRatio(1);

  const scene = new THREE.Scene();
  scene.background = null;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();

  // Dedicated second camera tuned for flattering head-and-shoulders portraits
  const portraitCamera = new THREE.PerspectiveCamera(28, 1, 0.04, 24);

  // Portrait 3-point lighting: soft warm key, cool fill, crisp separation rim
  const hemi = new THREE.HemisphereLight(0xd8e6ff, 0x3b3126, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
  keyLight.position.set(2.2, 2.8, 3.6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xb6d2fa, 0.95);
  fillLight.position.set(-2.6, 1.5, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe1b0, 1.35);
  rimLight.position.set(-1.8, 2.6, -3.2);
  scene.add(rimLight);

  const dispose = () => {
    envTarget.dispose();
    renderer.dispose();
  };

  return { renderer, scene, portraitCamera, keyLight, fillLight, rimLight, dispose };
}

/**
 * Frames the dedicated portrait camera on the character's head & shoulders
 * directly from the generated 3D model's world-space bounding box.
 */
function framePortraitCamera(
  camera: THREE.PerspectiveCamera,
  root: THREE.Object3D,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  overrideYaw?: number,
  framing: PortraitFraming = 'portrait',
) {
  const isFox = profile.species === 'fox';
  const isHooded = Boolean(profile.hiddenFace) || isHoodWorn(customization);

  const yaw = overrideYaw ?? (isFox ? 0.28 : isHooded ? 0.09 : 0.18);
  root.rotation.set(0, yaw, 0);

  // Apply rest frame of Idle clip so poseStyle (crouch/stooped/open_arms/composed) matches 3D view
  root.updateMatrixWorld(true);

  const head = root.getObjectByName('head');
  const fullBox = new THREE.Box3().setFromObject(root);
  const fullSize = fullBox.getSize(new THREE.Vector3());

  if (framing === 'full_body') {
    const fullCenter = fullBox.getCenter(new THREE.Vector3());
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const span = Math.max(fullSize.y * 1.12, fullSize.x * 1.25, 0.55);
    const dist = (span * 0.5) / Math.tan(halfFovRad);
    camera.position.set(fullCenter.x + Math.sin(yaw * 0.25) * dist * 0.12, fullCenter.y + span * 0.04, fullCenter.z + dist + 0.12);
    camera.lookAt(fullCenter.x, fullCenter.y, fullCenter.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    return;
  }

  const headBox = head ? new THREE.Box3().setFromObject(head) : fullBox.clone();
  const headCenter = headBox.getCenter(new THREE.Vector3());
  const headSize = headBox.getSize(new THREE.Vector3());

  // Compute ideal head-and-shoulders framing box anchored to the top of the head/hat/hood
  const scale = Math.max(0.28, customization.proportions.height);
  const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
  const skullTop = headBox.max.y;

  let targetX = headCenter.x;
  let targetY: number;
  let targetZ = headCenter.z;
  let visibleSpan: number;

  if (isFox) {
    // Timo (fox creature): show expressive face, pointed ears, honey ruff, and upper chest
    const foxCenter = fullBox.getCenter(new THREE.Vector3());
    const headroom = 0.045;
    targetX = THREE.MathUtils.lerp(foxCenter.x, headCenter.x, 0.78);
    visibleSpan = Math.max(headSize.y * 1.38, headSize.x * 1.36, fullSize.y * 0.72, 0.50);
    targetY = skullTop + headroom - visibleSpan * 0.5;
    targetZ = headCenter.z;
  } else if (isHooded) {
    // Hooded figures (Viandante Grigio / hiddenFace): keep deep hood arch & upper cloak framed cleanly
    const headroom = 0.055 * scale;
    visibleSpan = Math.max(0.74 * scale, headSize.x * 1.18, 0.76);
    targetY = skullTop + headroom - visibleSpan * 0.5;
    targetZ = THREE.MathUtils.lerp(headCenter.z, headBox.max.z - 0.14, 0.55);
  } else {
    // Consistent humanoid head-and-shoulders framing anchored to skullTop so braids/beards never zoom out
    const headroom = 0.055 * scale;
    const bustHeight = Math.max(0.58 * scale, Math.min(headSize.y * 1.08, 0.66 * scale));
    visibleSpan = Math.max(bustHeight + headroom, headSize.x * 1.36, 0.62 * scale);
    targetY = skullTop + headroom - visibleSpan * 0.5;
    targetZ = THREE.MathUtils.lerp(headCenter.z, headBox.max.z - 0.14, 0.35);
  }

  // Push camera back along slightly elevated frontal axis so face & shoulders read clearly
  const dist = (visibleSpan * 0.5) / Math.tan(halfFovRad);
  const frontX = Math.sin(yaw * 0.18) * dist * 0.08;
  const eyeLift = isFox ? visibleSpan * 0.05 : visibleSpan * 0.025;
  const frontPlaneZ = isFox ? targetZ : Math.max(targetZ, headBox.max.z - 0.16);

  camera.position.set(targetX + frontX, targetY + eyeLift, frontPlaneZ + dist + 0.08);
  camera.lookAt(targetX, targetY, targetZ);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/**
 * Renders a single 3D character portrait using the dedicated portrait camera
 * and returns a transparent RGBA PNG (or solid studio backdrop) data URL.
 */
function renderOneIntoRig(
  rig: ReturnType<typeof createPortraitRig>,
  profile: CharacterProfile,
  customization: CharacterCustomization,
  overrideYaw?: number,
  framing: PortraitFraming = 'portrait',
  background: PortraitBackground = 'transparent',
): string {
  const built = buildCharacterModel(profile, customization, 1);
  let mixer: THREE.AnimationMixer | null = null;

  try {
    // Evaluate t=0 of idle clip so stooped/crouched/composed posture matches viewport
    if (built.clips?.idle) {
      mixer = new THREE.AnimationMixer(built.root);
      const action = mixer.clipAction(built.clips.idle);
      action.play();
      mixer.setTime(0);
    }

    // For dark penombra face (Viandante Grigio), give a slightly softer frontal fill
    // so the muted face under the hood stays subtly discernible without glowing
    const isShadow = isFaceShadowActive(profile, customization);
    const isHidden = Boolean(profile.hiddenFace);
    rig.fillLight.intensity = isHidden ? 0.4 : isShadow ? 0.32 : 0.95;
    rig.keyLight.intensity = isHidden ? 2.1 : isShadow ? 1.25 : 2.35;

    rig.scene.add(built.root);
    framePortraitCamera(rig.portraitCamera, built.root, profile, customization, overrideYaw, framing);

    // Clear to transparent alpha=0 or chosen studio preset background
    if (background === 'transparent') {
      rig.renderer.setClearColor(0x000000, 0);
      rig.scene.background = null;
    } else {
      const hex = PORTRAIT_BG_HEX[background] ?? PORTRAIT_BG_HEX.studio;
      rig.renderer.setClearColor(hex, 1);
      rig.scene.background = new THREE.Color(hex);
    }
    rig.renderer.clear(true, true, true);
    rig.renderer.render(rig.scene, rig.portraitCamera);

    return rig.renderer.domElement.toDataURL('image/png');
  } finally {
    mixer?.stopAllAction();
    rig.scene.remove(built.root);
    built.dispose();
  }
}

/**
 * Generates transparent PNG portraits (default 512×512) for all characters
 * using ONE temporary offscreen WebGL context with a dedicated portrait camera.
 */
export function renderAllCharacterPortraits(
  profiles: CharacterProfile[],
  customizations: Record<string, CharacterCustomization>,
  size: PortraitResolution = 512,
): Record<string, string> {
  const results: Record<string, string> = {};
  let rig: ReturnType<typeof createPortraitRig> | null = null;

  try {
    rig = createPortraitRig(size);
    for (const profile of profiles) {
      const cust = customizations[profile.id];
      if (!cust) continue;
      results[profile.id] = renderOneIntoRig(rig, profile, cust);
    }
  } catch {
    // Graceful fallback if WebGL context is unavailable
  } finally {
    rig?.dispose();
  }

  return results;
}

/**
 * Renders a high-resolution transparent PNG portrait (512×512 or 1024×1024)
 * directly from the character's current 3D procedural model.
 */
export function renderCharacterPortraitDataURL(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  options: PortraitRenderOptions = {},
): string | null {
  const size = options.size ?? 512;
  let rig: ReturnType<typeof createPortraitRig> | null = null;

  try {
    rig = createPortraitRig(size);
    return renderOneIntoRig(
      rig,
      profile,
      customization,
      options.yaw,
      options.framing ?? 'portrait',
      options.background ?? 'transparent',
    );
  } catch {
    return null;
  } finally {
    rig?.dispose();
  }
}

/**
 * Exports a transparent PNG portrait data URL to a browser file download.
 */
export function downloadPortraitDataURL(dataURL: string, filename: string): void {
  const [header, base64] = dataURL.split(',');
  const mime = header.match(/:(.*?);/)?.[1] || 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
