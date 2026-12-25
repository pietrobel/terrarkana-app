import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ExitStyleIcon } from '../components/ExitStyleIcon.tsx';
import {
  ExitStyle,
  ObjectStateId,
  PlaceData,
  SceneObjectData,
  Vec3Tuple,
  ViewpointData,
} from '../types.ts';
import { formatExitDestinationLabel, getObjectState, isReturnExit } from '../data/places.ts';
import { COMPASS_LABELS_IT, PANORAMA_CENTER } from '../data/panorama360.ts';
import {
  AnimatedDecorHandles,
  buildDecorativeAnimations,
  buildForegroundDepthLayer,
  buildViewpointAmbientProps,
  buildViewpointExitPaths,
  getSoftContactShadowTexture,
  QualityTier,
  resolveTreeCount,
} from './atmosphereAndFoliage.ts';
import {
  buildEnvironmentShell,
  buildInteractiveExit,
  buildInteractiveObject,
  InteractionMetadata,
  InteractiveRegistration,
} from './sceneBuilders.ts';
import {
  ensureSpriteManifestLoaded,
  getAvailableSpritesSet,
  isSpriteManifestSettled,
} from '../spriteRegistry.ts';
import { ensureModelManifestLoaded, isModelManifestSettled } from '../modelRegistry.ts';
import { InWorldControlDef, InWorldGamePayload } from './inWorldGameData.ts';
import { buildInWorldGameSurface, BuiltInWorldGameSurface } from './inWorldGameSurface.ts';
import { STUDIO_UPDATED_EVENT } from '../characterStudioBridge.ts';

type EnvironmentShell = ReturnType<typeof buildEnvironmentShell>;

interface ProjectedExitMarker {
  id: string;
  name: string;
  style: ExitStyle;
  isReturn: boolean;
  isLocked: boolean;
  xPct: number;
  yPct: number;
  isPlacePortal: boolean;
}

interface ProjectedObjectMarker {
  id: string;
  name: string;
  xPct: number;
  topYPct: number;
  isSolved: boolean;
}

interface ProjectedTargetCoord {
  xPct: number;
  yPct: number;
  topYPct: number;
  inFront: boolean;
}

interface ProjectedObjectBox {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ProjectedOverlaySnapshot {
  exitMarkers: ProjectedExitMarker[];
  objectMarkers: ProjectedObjectMarker[];
  targetsById: Record<string, ProjectedTargetCoord>;
  objectBoxes: ProjectedObjectBox[];
}

interface ProjectedHoverPlacement {
  xPct: number;
  yPct: number;
  placeAbove: boolean;
  compact: boolean;
}

export interface TerrarkanaSceneViewProps {
  place: PlaceData;
  viewpoint: ViewpointData;
  collectedObjectIds: string[];
  objectStates: Record<string, ObjectStateId>;
  animationsEnabled?: boolean;
  viewpointExitPos?: Vec3Tuple | null;
  exitApproach?: { position: Vec3Tuple; nonce: number } | null;
  lookAtExitTarget?: { exitId: string; position: Vec3Tuple; nonce: number } | null;
  focusedObject?: SceneObjectData | null;
  solvedObjectIds?: string[];
  lockedExitIds?: string[];
  previousViewpointTarget?: { placeId: string; viewpointId: string } | null;
  inWorldPayload?: InWorldGamePayload | null;
  onInWorldControl?: (controlId: string) => void;
  isPlaceCompleted?: boolean;
  completionEffectLabel?: string;
  onSelectObject: (obj: SceneObjectData) => void;
  onSelectExit: (exit: {
    id: string;
    label: string;
    description: string;
    style: ExitStyle;
    position: Vec3Tuple;
    targetPlaceId?: string;
    targetViewpointId: string;
    requiresStoryFlag?: string;
    lockedHint?: string;
  }) => void;
}

const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _camFromPos = new THREE.Vector3();
const _camViaPos = new THREE.Vector3();
const _camToPos = new THREE.Vector3();
const _lookFrom = new THREE.Vector3();
const _lookVia = new THREE.Vector3();
const _lookTo = new THREE.Vector3();
const _lookCurrent = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _topProjVec = new THREE.Vector3();
const _worldPos = new THREE.Vector3();

const PANO_MIN_PITCH = THREE.MathUtils.degToRad(-18);
const PANO_MAX_PITCH = THREE.MathUtils.degToRad(32);
const PANO_DEFAULT_PITCH = THREE.MathUtils.degToRad(-4);
const PANO_LOOK_DIST = 6.0;
const PANO_DRAG_THRESHOLD_PX = 12;
const PANO_TOUCH_DRAG_THRESHOLD_PX = 16;

function normalizeYawRad(rad: number): number {
  let r = rad % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function shortestYawDeltaRad(fromRad: number, toRad: number): number {
  return normalizeYawRad(toRad - fromRad);
}

function yawFromDirection(dx: number, dz: number): number {
  return normalizeYawRad(Math.atan2(dx, -dz));
}

function pitchFromDelta(dy: number, horizDist: number): number {
  return THREE.MathUtils.clamp(
    Math.atan2(dy, Math.max(0.001, horizDist)),
    PANO_MIN_PITCH,
    PANO_MAX_PITCH
  );
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function rectOverlapArea(
  a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number }
): number {
  const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return ox * oy;
}

export const TerrarkanaSceneView: React.FC<TerrarkanaSceneViewProps> = ({
  place,
  viewpoint,
  collectedObjectIds,
  objectStates,
  animationsEnabled = true,
  viewpointExitPos = null,
  exitApproach = null,
  lookAtExitTarget = null,
  focusedObject = null,
  solvedObjectIds = [],
  lockedExitIds = [],
  previousViewpointTarget = null,
  inWorldPayload = null,
  onInWorldControl,
  isPlaceCompleted = false,
  completionEffectLabel = '',
  onSelectObject,
  onSelectExit,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<InteractionMetadata | null>(null);
  const [touchPreviewExitId, setTouchPreviewExitId] = useState<string | null>(null);
  const [overlaySnapshot, setOverlaySnapshot] = useState<ProjectedOverlaySnapshot>({
    exitMarkers: [],
    objectMarkers: [],
    targetsById: {},
    objectBoxes: [],
  });
  const currentViewpointKey = `${place.id}:${viewpoint.id}`;
  const [settledViewpointKey, setSettledViewpointKey] = useState<string>(currentViewpointKey);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const placeRef = useRef(place);
  const onSelectObjectRef = useRef(onSelectObject);
  const onSelectExitRef = useRef(onSelectExit);
  const onInWorldControlRef = useRef(onInWorldControl);
  const viewpointRef = useRef(viewpoint);
  const collectedRef = useRef(collectedObjectIds);
  const statesRef = useRef(objectStates);
  const solvedObjectIdsRef = useRef<string[]>(solvedObjectIds);
  const lockedExitIdsRef = useRef<string[]>(lockedExitIds);
  const previousViewpointTargetRef = useRef<{ placeId: string; viewpointId: string } | null>(
    previousViewpointTarget
  );
  const inWorldPayloadRef = useRef<InWorldGamePayload | null>(inWorldPayload);
  const animationsEnabledRef = useRef(animationsEnabled);
  const viewpointExitPosRef = useRef<Vec3Tuple | null>(viewpointExitPos);
  const focusedObjectRef = useRef<SceneObjectData | null>(focusedObject);
  const isPlaceCompletedRef = useRef<boolean>(isPlaceCompleted);
  const completionEffectLabelRef = useRef<string>(completionEffectLabel);
  const touchPreviewExitIdRef = useRef<string | null>(null);
  const suppressNextExitNavRef = useRef<string | null>(null);
  const exitBtnDownRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const lastExitActivateRef = useRef<{ id: string; ts: number }>({ id: '', ts: 0 });

  placeRef.current = place;
  onSelectObjectRef.current = onSelectObject;
  onSelectExitRef.current = onSelectExit;
  onInWorldControlRef.current = onInWorldControl;
  viewpointRef.current = viewpoint;
  collectedRef.current = collectedObjectIds;
  statesRef.current = objectStates;
  solvedObjectIdsRef.current = solvedObjectIds;
  lockedExitIdsRef.current = lockedExitIds;
  previousViewpointTargetRef.current = previousViewpointTarget;
  inWorldPayloadRef.current = inWorldPayload;
  animationsEnabledRef.current = animationsEnabled;
  viewpointExitPosRef.current = viewpointExitPos;
  focusedObjectRef.current = focusedObject;
  isPlaceCompletedRef.current = isPlaceCompleted;
  completionEffectLabelRef.current = completionEffectLabel;

  const prevViewpointIdRef = useRef<string>(viewpoint.id);
  const prevPlaceIdRef = useRef<string>('');
  const prevFocusedObjectIdRef = useRef<string | null>(focusedObject?.id ?? null);
  const prevPlaceCompletedRef = useRef<boolean>(isPlaceCompleted);

  const engineRef = useRef<{
    loadPlace: (pl: PlaceData, vp: ViewpointData, collectedIds: string[], states: Record<string, ObjectStateId>) => void;
    refreshCompletionVisuals: (pl: PlaceData, vp: ViewpointData, completed: boolean) => void;
    transitionTo: (pl: PlaceData, vp: ViewpointData, animate: boolean, viaExitPos?: Vec3Tuple | null) => void;
    focusOnObject: (vp: ViewpointData, obj: SceneObjectData | null) => void;
    syncInWorldSurface: (payload: InWorldGamePayload | null, vp: ViewpointData, obj: SceneObjectData | null) => void;
    approachExit: (exitPos: Vec3Tuple) => void;
    lookAtExit: (vp: ViewpointData, exitPos: Vec3Tuple) => void;
    hoverTargetById: (id: string | null) => void;
    activateExitById: (id: string) => void;
    selectObject: (obj: SceneObjectData) => void;
    setAnimationsActive: (enabled: boolean) => void;
    syncInteractiveContent: (
      pl: PlaceData,
      vp: ViewpointData,
      collectedIds: string[],
      states: Record<string, ObjectStateId>,
      solvedIds?: string[]
    ) => void;
  } | null>(null);

  // Inizializzazione singola del WebGLRenderer, RoomEnvironment (PMREM) e loop di rendering
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId: number | null = null;
    let paceTimeoutId: number | null = null;
    let needsRender = true;
    let animStartMs = 0;
    let animActive = false;
    let animMode: 'camera_move' | 'yaw_pitch' = 'yaw_pitch';
    let animHasVia = false;
    let animDurationMs = 500;
    let animTargetKey = `${placeRef.current.id}:${viewpointRef.current.id}`;
    let animOnComplete: (() => void) | null = null;
    const TRANSITION_DURATION_MS = 460;

    // Stato camera panoramica 360° fissa al centro
    const centerPos = new THREE.Vector3(PANORAMA_CENTER[0], PANORAMA_CENTER[1], PANORAMA_CENTER[2]);
    let panoYaw = 0; // rad: 0 = Nord (-Z), +PI/2 = Est (+X), PI = Sud (+Z), -PI/2 = Ovest (-X)
    let panoPitch = PANO_DEFAULT_PITCH;
    let yawFrom = 0;
    let yawTo = 0;
    let pitchFrom = PANO_DEFAULT_PITCH;
    let pitchTo = PANO_DEFAULT_PITCH;

    const applyPanoramaCamera = () => {
      camera.position.copy(centerPos);
      const cosP = Math.cos(panoPitch);
      const dirX = Math.sin(panoYaw) * cosP;
      const dirY = Math.sin(panoPitch);
      const dirZ = -Math.cos(panoYaw) * cosP;
      _lookCurrent.set(
        centerPos.x + dirX * PANO_LOOK_DIST,
        centerPos.y + dirY * PANO_LOOK_DIST,
        centerPos.z + dirZ * PANO_LOOK_DIST
      );
      camera.lookAt(_lookCurrent);
    };

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    const isSoftwareGl = detectSoftwareGl(probeGl);
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(1920, 1080, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 160);
    applyPanoramaCamera();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const spriteTextureCache = new Map<string, THREE.Texture>();
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const placeStaticGroup = new THREE.Group();
    placeStaticGroup.name = 'place_static_environment';
    scene.add(placeStaticGroup);

    const exitPathsGroup = new THREE.Group();
    exitPathsGroup.name = 'viewpoint_exit_paths';
    scene.add(exitPathsGroup);

    const ambientPropsGroup = new THREE.Group();
    ambientPropsGroup.name = 'viewpoint_ambient_props';
    scene.add(ambientPropsGroup);

    const foregroundGroup = new THREE.Group();
    foregroundGroup.name = 'viewpoint_foreground_depth';
    scene.add(foregroundGroup);

    const interactiveGroup = new THREE.Group();
    interactiveGroup.name = 'interactive_viewpoint_items';
    scene.add(interactiveGroup);

    const inWorldSurfaceGroup = new THREE.Group();
    inWorldSurfaceGroup.name = 'in_world_game_surface_host';
    scene.add(inWorldSurfaceGroup);

    let currentShell: EnvironmentShell | null = null;
    let currentKeyLight: THREE.DirectionalLight | null = null;
    let currentDecorController: AnimatedDecorHandles | null = null;
    let currentInWorldSurface: BuiltInWorldGameSurface | null = null;
    let drawbridgePivot: THREE.Object3D | null = null;
    let drawbridgeAnimActive = false;
    let drawbridgeAnimStartMs = 0;
    let drawbridgeFromRot = 0;
    let drawbridgeTargetRot = 0;
    const DRAWBRIDGE_ANIM_DURATION_MS = 1600;
    let lastShellViewpointKey = '';
    let propExtraMeshes: THREE.Object3D[] = [];
    let foregroundExtraMeshes: THREE.Object3D[] = [];
    let currentQuality: QualityTier = isSoftwareGl ? 'balanced' : 'high';
    let lowFpsStreak = 0;
    let highFpsStreak = 0;
    let fpsFrameCount = 0;
    let fpsWindowStart = performance.now();
    let lastMeasuredFps = isSoftwareGl ? 30 : 60;
    let lastFrameMs = performance.now();
    const animOriginMs = performance.now();

    const registrations: InteractiveRegistration[] = [];
    const hitMeshes: THREE.Mesh[] = [];
    const availableSprites = getAvailableSpritesSet();
    let lastPropsViewpointKey = '';
    const landmarkAnchorVec = new THREE.Vector3();

    const glCtx = renderer.getContext();
    const waitSoftwareGpuIdle = (onDone: () => void) => {
      if (disposed) return;
      if (glCtx && 'fenceSync' in glCtx) {
        const gl2 = glCtx as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
            if (status === gl2.UNSIGNALED) {
              paceTimeoutId = window.setTimeout(poll, 8);
            } else {
              gl2.deleteSync(sync);
              paceTimeoutId = window.setTimeout(onDone, 65);
            }
          };
          paceTimeoutId = window.setTimeout(poll, 8);
          return;
        }
      }
      paceTimeoutId = window.setTimeout(onDone, 65);
    };

    const disposeGroupResources = (target: THREE.Group) => {
      const studioDisposers: Array<() => void> = [];
      target.traverse((child) => {
        const fn = child.userData?.disposeStudioModel;
        if (typeof fn === 'function') {
          studioDisposers.push(fn as () => void);
          child.userData.disposeStudioModel = undefined;
          child.userData.animationMixer = undefined;
        }
      });
      for (const disposeFn of studioDisposers) {
        try {
          disposeFn();
        } catch {
          // Ignora errori durante la pulizia delle risorse WebGL
        }
      }
      const cachedTexSet = new Set<THREE.Texture>(spriteTextureCache.values());
      cachedTexSet.add(getSoftContactShadowTexture());
      target.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          if (mesh.userData?.sharedModelResource) return;
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            const std = mat as THREE.MeshStandardMaterial;
            if (std.map && !cachedTexSet.has(std.map) && !std.map.userData?.persistent) {
              std.map.dispose();
            }
            mat.dispose();
          }
          if (mesh.customDepthMaterial) {
            mesh.customDepthMaterial.dispose();
          }
        }
      });
      target.clear();
    };

    const applyQualityTier = (tier: QualityTier) => {
      currentQuality = tier;
      const enableShadows = !isSoftwareGl && tier !== 'low';
      renderer.shadowMap.enabled = enableShadows;
      if (currentKeyLight) {
        currentKeyLight.castShadow = enableShadows;
        currentKeyLight.shadow.radius = tier === 'low' ? 1.0 : tier === 'balanced' ? 2.1 : 2.8;
      }

      const showExtra = tier !== 'low';
      if (currentShell) {
        for (const m of currentShell.extraDetailMeshes) {
          m.visible = showExtra;
        }
      }
      for (const m of propExtraMeshes) {
        m.visible = showExtra;
      }
      for (const m of foregroundExtraMeshes) {
        m.visible = showExtra;
      }

      // Sotto 30 fps riduce anche le ombre sugli oggetti secondari e sui ciuffi d'erba/pietre piccole
      ambientPropsGroup.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && !mesh.userData.noShadowCast) {
          mesh.castShadow = showExtra;
        }
      });
      foregroundGroup.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && !mesh.userData.noShadowCast) {
          mesh.castShadow = showExtra;
        }
      });

      currentDecorController?.setQualityTier(tier);
      needsRender = true;
    };

    const evaluateFpsSample = (fps: number) => {
      lastMeasuredFps = Math.round(fps);
      if (fps < 30) {
        lowFpsStreak += 1;
        highFpsStreak = 0;
        if (lowFpsStreak >= 2 && currentQuality !== 'low') {
          applyQualityTier('low');
        }
      } else {
        highFpsStreak += 1;
        lowFpsStreak = 0;
        const recoveryTier: QualityTier = isSoftwareGl ? 'balanced' : 'high';
        if (highFpsStreak >= 2 && currentQuality !== recoveryTier) {
          applyQualityTier(recoveryTier);
        }
      }
    };

    let lastOverlayHash = '';
    const syncProjectedOverlays = () => {
      if (disposed) return;
      camera.updateMatrixWorld();
      const exitMarkers: ProjectedExitMarker[] = [];
      const objectMarkers: ProjectedObjectMarker[] = [];
      const targetsById: Record<string, ProjectedTargetCoord> = {};
      const objectBoxes: ProjectedObjectBox[] = [];

      for (const reg of registrations) {
        _projVec.copy(reg.worldAnchor).project(camera);
        _topProjVec.copy(reg.topWorldAnchor).project(camera);
        const xPct = ((_projVec.x + 1) / 2) * 100;
        const yPct = ((-_projVec.y + 1) / 2) * 100;
        const topYPct = ((-_topProjVec.y + 1) / 2) * 100;
        const inFront = _projVec.z > -1 && _projVec.z < 1;

        targetsById[reg.metadata.id] = { xPct, yPct, topYPct, inFront };

        if (reg.metadata.kind === 'exit') {
          if (inFront && xPct >= 2 && xPct <= 98 && yPct >= 9 && yPct <= 94) {
            const matchedExit = viewpointRef.current.exits.find((e) => e.id === reg.metadata.id);
            const isReturn = matchedExit
              ? isReturnExit(
                  matchedExit,
                  placeRef.current.id,
                  viewpointRef.current.id,
                  placeRef.current.initialViewpointId,
                  previousViewpointTargetRef.current
                )
              : false;
            exitMarkers.push({
              id: reg.metadata.id,
              name: formatExitDestinationLabel({
                label: reg.metadata.name,
                style: reg.metadata.exitStyle ?? 'path',
              }),
              style: reg.metadata.exitStyle ?? 'path',
              isReturn,
              isLocked: lockedExitIdsRef.current.includes(reg.metadata.id),
              xPct,
              yPct,
              isPlacePortal: Boolean(reg.metadata.targetPlaceId),
            });
          }
        } else if (inFront && xPct >= -12 && xPct <= 112) {
          objectBoxes.push({
            id: reg.metadata.id,
            left: xPct - 6.2,
            right: xPct + 6.2,
            top: Math.min(topYPct - 1.5, yPct - 8.5),
            bottom: Math.max(yPct + 6.5, topYPct + 4),
          });
          if (xPct >= 3 && xPct <= 97) {
            const markerTop = Math.max(10.5, Math.min(86, topYPct - 2.2));
            objectMarkers.push({
              id: reg.metadata.id,
              name: reg.metadata.name,
              xPct,
              topYPct: markerTop,
              isSolved: solvedObjectIdsRef.current.includes(reg.metadata.id),
            });
          }
        }
      }

      const nextHash =
        exitMarkers
          .map((m) => `${m.id}:${m.xPct.toFixed(1)},${m.yPct.toFixed(1)},${m.isReturn ? 'R' : 'F'}${m.isLocked ? 'L' : 'U'}`)
          .join('|') +
        '#' +
        objectMarkers
          .map((m) => `${m.id}:${m.xPct.toFixed(1)},${m.topYPct.toFixed(1)},${m.isSolved ? 1 : 0}`)
          .join('|') +
        '#' +
        objectBoxes
          .map((b) => `${b.id}:${b.left.toFixed(1)},${b.top.toFixed(1)}`)
          .join('|') +
        '#' +
        Object.entries(targetsById)
          .map(([id, c]) => `${id}:${c.xPct.toFixed(1)},${c.yPct.toFixed(1)},${c.topYPct.toFixed(1)},${c.inFront ? 1 : 0}`)
          .join('|');

      if (nextHash !== lastOverlayHash) {
        lastOverlayHash = nextHash;
        setOverlaySnapshot({ exitMarkers, objectMarkers, targetsById, objectBoxes });
      }
    };

    const updateBillboards = () => {
      scene.updateMatrixWorld(true);
      for (const reg of registrations) {
        if (!reg.billboardTarget) continue;
        reg.billboardTarget.getWorldPosition(_worldPos);
        const yaw = Math.atan2(
          camera.position.x - _worldPos.x,
          camera.position.z - _worldPos.z
        );
        reg.billboardTarget.rotation.y = yaw - reg.group.rotation.y;
      }
      interactiveGroup.updateMatrixWorld(true);
    };

    const scheduleNextFrame = () => {
      if (disposed) return;
      if (animActive || drawbridgeAnimActive) {
        if (isSoftwareGl) {
          if (paceTimeoutId === null) {
            waitSoftwareGpuIdle(() => {
              paceTimeoutId = null;
              if (!disposed && rafId === null) {
                rafId = window.requestAnimationFrame(tick);
              }
            });
          }
        } else if (rafId === null) {
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }
      if (!isSoftwareGl && animationsEnabledRef.current && currentQuality !== 'low') {
        if (rafId === null) {
          rafId = window.requestAnimationFrame(tick);
        }
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (disposed) return;

      const dtSeconds = Math.max(0.001, (now - lastFrameMs) / 1000);
      lastFrameMs = now;

      if (!isSoftwareGl && (animActive || animationsEnabledRef.current)) {
        fpsFrameCount += 1;
        const winElapsed = now - fpsWindowStart;
        if (winElapsed >= 1000) {
          const fps = (fpsFrameCount * 1000) / winElapsed;
          fpsFrameCount = 0;
          fpsWindowStart = now;
          evaluateFpsSample(fps);
        }
      }

      if (animActive) {
        const elapsed = now - animStartMs;
        const rawT = Math.min(1, elapsed / animDurationMs);
        const eased = rawT * rawT * (3 - 2 * rawT);

        if (animMode === 'yaw_pitch') {
          panoYaw = normalizeYawRad(yawFrom + shortestYawDeltaRad(yawFrom, yawTo) * eased);
          panoPitch = THREE.MathUtils.clamp(
            pitchFrom + (pitchTo - pitchFrom) * eased,
            PANO_MIN_PITCH,
            PANO_MAX_PITCH
          );
          applyPanoramaCamera();
        } else {
          if (animHasVia) {
            const inv = 1 - eased;
            camera.position.set(
              inv * inv * _camFromPos.x +
                2 * inv * eased * _camViaPos.x +
                eased * eased * _camToPos.x,
              inv * inv * _camFromPos.y +
                2 * inv * eased * _camViaPos.y +
                eased * eased * _camToPos.y,
              inv * inv * _camFromPos.z +
                2 * inv * eased * _camViaPos.z +
                eased * eased * _camToPos.z
            );
            _lookCurrent.set(
              inv * inv * _lookFrom.x +
                2 * inv * eased * _lookVia.x +
                eased * eased * _lookTo.x,
              inv * inv * _lookFrom.y +
                2 * inv * eased * _lookVia.y +
                eased * eased * _lookTo.y,
              inv * inv * _lookFrom.z +
                2 * inv * eased * _lookVia.z +
                eased * eased * _lookTo.z
            );
          } else {
            camera.position.lerpVectors(_camFromPos, _camToPos, eased);
            _lookCurrent.lerpVectors(_lookFrom, _lookTo, eased);
          }
          camera.lookAt(_lookCurrent);
        }
        updateBillboards();
        syncProjectedOverlays();
        needsRender = true;

        if (rawT >= 1) {
          animActive = false;
          animHasVia = false;
          const finishCb = animOnComplete;
          animOnComplete = null;
          setSettledViewpointKey(animTargetKey);
          setIsTransitioning(false);
          syncProjectedOverlays();
          if (finishCb) {
            finishCb();
          }
        }
      }

      if (drawbridgeAnimActive && drawbridgePivot) {
        const dtBridge = Math.min(1, (now - drawbridgeAnimStartMs) / DRAWBRIDGE_ANIM_DURATION_MS);
        const easedBridge = dtBridge * dtBridge * (3 - 2 * dtBridge);
        drawbridgePivot.rotation.x =
          drawbridgeFromRot + (drawbridgeTargetRot - drawbridgeFromRot) * easedBridge;
        needsRender = true;
        if (dtBridge >= 1) {
          drawbridgeAnimActive = false;
        }
      }

      if (animationsEnabledRef.current && currentQuality !== 'low') {
        if (currentDecorController) {
          currentDecorController.update(dtSeconds, (now - animOriginMs) / 1000, currentQuality);
          needsRender = true;
        }
        for (const reg of registrations) {
          const mixer = reg.group.userData?.animationMixer as THREE.AnimationMixer | undefined;
          if (mixer) {
            mixer.update(Math.min(0.05, dtSeconds));
            needsRender = true;
          }
        }
      }

      if (needsRender) {
        needsRender = false;
        renderer.render(scene, camera);
      }

      scheduleNextFrame();
    };

    const requestRender = () => {
      if (disposed) return;
      needsRender = true;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const setAnimationsActive = (enabled: boolean) => {
      currentDecorController?.setAnimationsEnabled(enabled);
      fpsFrameCount = 0;
      fpsWindowStart = performance.now();
      requestRender();
    };

    const syncInteractiveContent = (
      pl: PlaceData,
      vp: ViewpointData,
      collectedIds: string[],
      states: Record<string, ObjectStateId>,
      solvedIds: string[] = solvedObjectIdsRef.current
    ) => {
      const nextShellVariant =
        pl.id === 'sanctuarium_numerorum' && vp.id === 'vp_molo_sanctuarium'
          ? `${pl.id}:dock`
          : `${pl.id}:main`;
      if (lastShellViewpointKey !== nextShellVariant) {
        buildStaticPlaceShell(pl, vp.id, isPlaceCompletedRef.current, vp.exits);
      }

      if (currentShell) {
        const allowedTrees = resolveTreeCount(pl.environmentTheme, vp.maxTrees);
        currentShell.trees.forEach((tree, idx) => {
          tree.visible = idx < allowedTrees;
        });
      }

      const propsKey = `${pl.id}:${vp.id}`;
      if (propsKey !== lastPropsViewpointKey) {
        lastPropsViewpointKey = propsKey;
        disposeGroupResources(exitPathsGroup);
        disposeGroupResources(ambientPropsGroup);
        disposeGroupResources(foregroundGroup);
        const builtPaths = buildViewpointExitPaths(
          pl.id,
          vp.id,
          pl.environmentTheme,
          vp.objects,
          vp.exits
        );
        exitPathsGroup.add(builtPaths.group);

        const builtProps = buildViewpointAmbientProps(
          pl.id,
          vp.id,
          pl.environmentTheme,
          vp.cameraPosition,
          vp.objects,
          vp.exits,
          26
        );
        ambientPropsGroup.add(builtProps.group);

        const builtForeground = buildForegroundDepthLayer(
          pl.id,
          vp.id,
          pl.environmentTheme,
          vp.cameraPosition,
          vp.cameraLookAt,
          vp.objects,
          vp.exits
        );
        foregroundGroup.add(builtForeground.group);

        propExtraMeshes = builtProps.extraDetailMeshes;
        foregroundExtraMeshes = builtForeground.extraDetailMeshes;
        const showExtra = currentQuality !== 'low';
        for (const m of propExtraMeshes) {
          m.visible = showExtra;
        }
        for (const m of foregroundExtraMeshes) {
          m.visible = showExtra;
        }
      }

      disposeGroupResources(interactiveGroup);
      registrations.length = 0;
      hitMeshes.length = 0;

      for (const obj of vp.objects) {
        if (collectedIds.includes(obj.id)) continue;
        const baseState = getObjectState(obj, states);
        const isSolvedObj = solvedIds.includes(obj.id);
        const effectiveState: ObjectStateId =
          isSolvedObj && baseState !== 'open' ? 'active' : baseState;
        const reg = buildInteractiveObject(
          obj,
          pl.environmentTheme,
          availableSprites,
          requestRender,
          effectiveState,
          maxAnisotropy,
          spriteTextureCache,
          pl.id,
          isSpriteManifestSettled()
        );
        if (isSolvedObj) {
          reg.group.userData.isSolvedObject = true;
        }
        interactiveGroup.add(reg.group);
        registrations.push(reg);
        hitMeshes.push(...reg.hitMeshes);
      }

      for (const exit of vp.exits) {
        const reg = buildInteractiveExit(exit, pl.environmentTheme, pl.id);
        interactiveGroup.add(reg.group);
        registrations.push(reg);
        hitMeshes.push(...reg.hitMeshes);
      }

      updateBillboards();
      syncProjectedOverlays();
      requestRender();
    };

    const startYawPitchAnim = (
      targetYaw: number,
      targetPitch: number,
      durationMs: number,
      onDone?: () => void
    ) => {
      yawFrom = panoYaw;
      yawTo = normalizeYawRad(targetYaw);
      pitchFrom = panoPitch;
      pitchTo = THREE.MathUtils.clamp(targetPitch, PANO_MIN_PITCH, PANO_MAX_PITCH);
      animMode = 'yaw_pitch';
      animHasVia = false;
      animDurationMs = durationMs;
      animStartMs = performance.now();
      animOnComplete = onDone ?? null;
      animActive = true;
      setIsTransitioning(true);
      requestRender();
    };

    const rotateAndSelectObject = (obj: SceneObjectData) => {
      const dx = obj.position[0] - centerPos.x;
      const dz = obj.position[2] - centerPos.z;
      const targetYaw = yawFromDirection(dx, dz);
      const yawDiffDeg = THREE.MathUtils.radToDeg(Math.abs(shortestYawDeltaRad(panoYaw, targetYaw)));
      const targetPitch = pitchFromDelta(
        (obj.kind === 'sprite_character' ? 1.35 : 1.25) - centerPos.y,
        Math.hypot(dx, dz)
      );
      if (yawDiffDeg > 14) {
        setHoveredTarget(null);
        applyHoverVisual(null);
        startYawPitchAnim(targetYaw, targetPitch, 320, () => {
          onSelectObjectRef.current(obj);
        });
      } else {
        onSelectObjectRef.current(obj);
      }
    };

    const transitionTo = (
      pl: PlaceData,
      vp: ViewpointData,
      animate: boolean,
      _viaExitPos?: Vec3Tuple | null
    ) => {
      animTargetKey = `${pl.id}:${vp.id}`;
      animOnComplete = null;
      const cPos = vp.center ?? pl.ringCenter ?? PANORAMA_CENTER;
      centerPos.set(cPos[0], cPos[1], cPos[2]);

      // Se si arriva da un altro luogo, orienta la camera lontano dall'uscita di ritorno
      let initialYaw = yawFromDirection(
        vp.cameraLookAt[0] - centerPos.x,
        vp.cameraLookAt[2] - centerPos.z
      );
      const prev = previousViewpointTargetRef.current;
      if (prev && prev.placeId !== pl.id) {
        const retExit = vp.exits.find((ex) => ex.targetPlaceId === prev.placeId);
        if (retExit) {
          const retYaw = yawFromDirection(
            retExit.position[0] - centerPos.x,
            retExit.position[2] - centerPos.z
          );
          initialYaw = normalizeYawRad(retYaw + Math.PI);
        }
      }
      const initialPitch = PANO_DEFAULT_PITCH;

      if (!animate) {
        panoYaw = initialYaw;
        panoPitch = initialPitch;
        applyPanoramaCamera();
        updateBillboards();
        syncProjectedOverlays();
        animActive = false;
        animHasVia = false;
        setSettledViewpointKey(animTargetKey);
        setIsTransitioning(false);
        requestRender();
        return;
      }

      startYawPitchAnim(initialYaw, initialPitch, TRANSITION_DURATION_MS);
    };

    const approachExit = (exitPos: Vec3Tuple) => {
      const targetYaw = yawFromDirection(exitPos[0] - centerPos.x, exitPos[2] - centerPos.z);
      startYawPitchAnim(targetYaw, PANO_DEFAULT_PITCH, 260);
    };

    let currentHoveredId: string | null = null;
    const applyHoverVisual = (hoverId: string | null) => {
      if (currentHoveredId === hoverId) return;
      currentHoveredId = hoverId;

      for (const reg of registrations) {
        const isHover = reg.metadata.id === hoverId;
        if (reg.hoverArrowTarget) {
          reg.hoverArrowTarget.visible = isHover;
        }
        reg.emissiveMaterials.forEach((mat, idx) => {
          const base = reg.baseEmissives[idx] ?? 0;
          if (isHover) {
            if (mat.emissive.getHex() === 0x000000) {
              mat.emissive.setHex(0x38bdf8);
            }
            mat.emissiveIntensity = Math.max(0.35, base + 0.45);
          } else {
            mat.emissiveIntensity = base;
            if (base === 0) {
              mat.emissive.setHex(0x000000);
            }
          }
        });
      }

      renderer.domElement.style.cursor = hoverId ? 'pointer' : 'grab';
      requestRender();
    };

    const lookAtExit = (vp: ViewpointData, exitPos: Vec3Tuple) => {
      const dx = exitPos[0] - centerPos.x;
      const dz = exitPos[2] - centerPos.z;
      const targetYaw = yawFromDirection(dx, dz);
      const targetPitch = pitchFromDelta(1.3 - centerPos.y, Math.hypot(dx, dz));
      animTargetKey = `${placeRef.current.id}:${vp.id}`;
      touchPreviewExitIdRef.current = null;
      setTouchPreviewExitId(null);
      applyHoverVisual(null);
      setHoveredTarget(null);
      startYawPitchAnim(targetYaw, targetPitch, 420);
    };

    const computeSurfacePose = (_vp: ViewpointData, obj: SceneObjectData) => {
      const objX = obj.position[0];
      const objY = obj.position[1];
      const objZ = obj.position[2];
      const anchorY = obj.meshVariant === 'pickup_item' ? 1.15 : 1.62;
      let dx = centerPos.x - objX;
      let dz = centerPos.z - objZ;
      const horizLen = Math.hypot(dx, dz) || 1;
      dx /= horizLen;
      dz /= horizLen;
      const surfX = objX + dx * 1.42;
      const surfY = objY + anchorY;
      const surfZ = objZ + dz * 1.42;
      const camDist = 2.68;
      const camPos = new THREE.Vector3(
        surfX + dx * camDist,
        surfY + 0.06,
        surfZ + dz * camDist
      );
      const lookPos = new THREE.Vector3(surfX, surfY, surfZ);
      return { surfPos: new THREE.Vector3(surfX, surfY, surfZ), camPos, lookPos };
    };

    const disposeInWorldSurface = () => {
      if (currentInWorldSurface) {
        currentInWorldSurface.dispose();
        currentInWorldSurface = null;
      }
      inWorldSurfaceGroup.clear();
    };

    const syncInWorldSurface = (
      payload: InWorldGamePayload | null,
      vp: ViewpointData,
      obj: SceneObjectData | null
    ) => {
      disposeInWorldSurface();
      if (!payload || !obj) {
        requestRender();
        return;
      }
      const built = buildInWorldGameSurface(payload, maxAnisotropy);
      const pose = computeSurfacePose(vp, obj);
      built.group.position.copy(pose.surfPos);
      built.group.lookAt(pose.camPos);
      inWorldSurfaceGroup.add(built.group);
      currentInWorldSurface = built;
      inWorldSurfaceGroup.updateMatrixWorld(true);
      requestRender();
    };

    const focusOnObject = (vp: ViewpointData, obj: SceneObjectData | null) => {
      animOnComplete = null;
      _camFromPos.copy(camera.position);
      _lookFrom.copy(_lookCurrent);
      animMode = 'camera_move';
      animHasVia = false;
      animDurationMs = TRANSITION_DURATION_MS;
      animTargetKey = `${placeRef.current.id}:${vp.id}`;

      if (obj) {
        // Aggiorna yaw/pitch di riferimento così al ritorno restiamo orientati sull'oggetto
        const dx = obj.position[0] - centerPos.x;
        const dz = obj.position[2] - centerPos.z;
        panoYaw = yawFromDirection(dx, dz);
        panoPitch = pitchFromDelta(1.4 - centerPos.y, Math.hypot(dx, dz));
        const pose = computeSurfacePose(vp, obj);
        _camToPos.copy(pose.camPos);
        _lookTo.copy(pose.lookPos);
      } else {
        _camToPos.copy(centerPos);
        const cosP = Math.cos(panoPitch);
        _lookTo.set(
          centerPos.x + Math.sin(panoYaw) * cosP * PANO_LOOK_DIST,
          centerPos.y + Math.sin(panoPitch) * PANO_LOOK_DIST,
          centerPos.z - Math.cos(panoYaw) * cosP * PANO_LOOK_DIST
        );
      }

      animStartMs = performance.now();
      animActive = true;
      setIsTransitioning(true);
      setHoveredTarget(null);
      applyHoverVisual(null);
      requestRender();
    };

    const buildStaticPlaceShell = (
      pl: PlaceData,
      vpId: string,
      completed: boolean,
      exits: ViewpointData['exits'] = []
    ) => {
      disposeGroupResources(placeStaticGroup);
      lastShellViewpointKey =
        pl.id === 'sanctuarium_numerorum' && vpId === 'vp_molo_sanctuarium'
          ? `${pl.id}:dock`
          : `${pl.id}:main`;

      const maxTreesAtPlaceStart = pl.viewpoints.reduce(
        (max, item) => Math.max(max, item.maxTrees ?? 12),
        0
      );
      const shell = buildEnvironmentShell(pl.environmentTheme, {
        maxTrees: maxTreesAtPlaceStart,
        seed: pl.id,
        placeId: pl.id,
        viewpointId: vpId,
        maxAnisotropy,
        isCompleted: completed,
        exits,
      });
      currentShell = shell;
      drawbridgePivot = (shell.group.userData.drawbridgePivot as THREE.Object3D | undefined) ?? null;
      if (drawbridgePivot) {
        const found = shell.group.getObjectByName('ponte_levatoio_pivot');
        if (found) drawbridgePivot = found;
      } else {
        drawbridgePivot = shell.group.getObjectByName('ponte_levatoio_pivot') ?? null;
      }
      drawbridgeAnimActive = false;
      scene.background = new THREE.Color(shell.skyColor);
      scene.fog = new THREE.FogExp2(shell.fogColor, shell.fogDensity);
      placeStaticGroup.add(shell.group);

      landmarkAnchorVec.set(
        shell.landmarkAnchor[0],
        shell.landmarkAnchor[1],
        shell.landmarkAnchor[2]
      );

      const atm = shell.atmosphereConfig;
      const hemiLight = new THREE.HemisphereLight(
        atm.hemiSkyColor,
        atm.hemiGroundColor,
        atm.hemiIntensity
      );
      placeStaticGroup.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(atm.sunColor, atm.sunIntensity);
      keyLight.position.set(atm.sunPosition[0], atm.sunPosition[1], atm.sunPosition[2]);
      keyLight.castShadow = !isSoftwareGl && currentQuality !== 'low';
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 72;
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 26;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -26;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.022;
      keyLight.shadow.radius = 2.8;
      currentKeyLight = keyLight;
      placeStaticGroup.add(keyLight);

      const rimLight = new THREE.DirectionalLight(
        atm.isOutdoorWarm ? 0xbae6fd : 0xc7d2fe,
        0.4
      );
      rimLight.position.set(-16, 6.5, -16);
      placeStaticGroup.add(rimLight);

      const decorAnim = buildDecorativeAnimations(pl.environmentTheme, pl.id, pl.id);
      placeStaticGroup.add(decorAnim.group);
      currentDecorController = decorAnim.controller;
      currentDecorController.setAnimationsEnabled(animationsEnabledRef.current);

      applyQualityTier(currentQuality);
    };

    const refreshCompletionVisuals = (pl: PlaceData, vp: ViewpointData, completed: boolean) => {
      const hadPivot = Boolean(drawbridgePivot);
      const prevRot = drawbridgePivot ? drawbridgePivot.rotation.x : completed ? 0 : 1.05;
      buildStaticPlaceShell(pl, vp.id, completed, vp.exits);
      if (completed && pl.id === 'ponte_multipli' && drawbridgePivot && hadPivot && prevRot > 0.05) {
        drawbridgeFromRot = prevRot;
        drawbridgeTargetRot = 0;
        drawbridgePivot.rotation.x = prevRot;
        drawbridgeAnimStartMs = performance.now();
        drawbridgeAnimActive = true;
      }
      requestRender();
    };

    const loadPlace = (
      pl: PlaceData,
      vp: ViewpointData,
      collectedIds: string[],
      states: Record<string, ObjectStateId>
    ) => {
      if (paceTimeoutId !== null) {
        window.clearTimeout(paceTimeoutId);
        paceTimeoutId = null;
      }
      animActive = false;
      animHasVia = false;
      lastPropsViewpointKey = '';
      propExtraMeshes = [];
      foregroundExtraMeshes = [];
      disposeInWorldSurface();

      buildStaticPlaceShell(pl, vp.id, isPlaceCompletedRef.current, vp.exits);
      syncInteractiveContent(pl, vp, collectedIds, states, solvedObjectIdsRef.current);
      transitionTo(pl, vp, false);
      touchPreviewExitIdRef.current = null;
      setTouchPreviewExitId(null);
      applyHoverVisual(null);
      setHoveredTarget(null);
    };

    const hoverTargetById = (id: string | null) => {
      if (!id) {
        applyHoverVisual(null);
        setHoveredTarget(null);
        return;
      }
      const reg = registrations.find((r) => r.metadata.id === id);
      if (!reg) return;
      if (reg.metadata.kind === 'object' && solvedObjectIdsRef.current.includes(reg.metadata.id)) {
        applyHoverVisual(null);
        setHoveredTarget(null);
        return;
      }
      applyHoverVisual(reg.metadata.id);
      setHoveredTarget(reg.metadata);
    };

    const activateExitById = (exitId: string) => {
      const nowTs = performance.now();
      if (
        lastExitActivateRef.current.id === exitId &&
        nowTs - lastExitActivateRef.current.ts < 260
      ) {
        return;
      }
      lastExitActivateRef.current = { id: exitId, ts: nowTs };
      const foundExit = viewpointRef.current.exits.find((ex) => ex.id === exitId);
      touchPreviewExitIdRef.current = null;
      suppressNextExitNavRef.current = null;
      setTouchPreviewExitId(null);
      applyHoverVisual(null);
      setHoveredTarget(null);
      if (foundExit) {
        onSelectExitRef.current({
          id: foundExit.id,
          label: foundExit.label,
          description: foundExit.description,
          style: foundExit.style,
          position: foundExit.position,
          targetPlaceId: foundExit.targetPlaceId,
          targetViewpointId: foundExit.targetViewpointId,
          requiresStoryFlag: foundExit.requiresStoryFlag,
          lockedHint: foundExit.lockedHint,
        });
      }
    };

    engineRef.current = {
      loadPlace,
      refreshCompletionVisuals,
      transitionTo,
      focusOnObject,
      syncInWorldSurface,
      approachExit,
      lookAtExit,
      hoverTargetById,
      activateExitById,
      selectObject: rotateAndSelectObject,
      setAnimationsActive,
      syncInteractiveContent,
    };

    // Caricamento iniziale del luogo corrente con manifest condiviso
    prevPlaceIdRef.current = placeRef.current.id;
    prevViewpointIdRef.current = viewpointRef.current.id;
    prevPlaceCompletedRef.current = isPlaceCompletedRef.current;
    loadPlace(placeRef.current, viewpointRef.current, collectedRef.current, statesRef.current);

    if (!isSpriteManifestSettled()) {
      ensureSpriteManifestLoaded().then(() => {
        if (disposed || !engineRef.current) return;
        engineRef.current.syncInteractiveContent(
          placeRef.current,
          viewpointRef.current,
          collectedRef.current,
          statesRef.current
        );
      });
    }
    if (!isModelManifestSettled()) {
      ensureModelManifestLoaded().then((models) => {
        if (disposed || !engineRef.current || models.size === 0) return;
        engineRef.current.syncInteractiveContent(
          placeRef.current,
          viewpointRef.current,
          collectedRef.current,
          statesRef.current
        );
      });
    }

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const pickInteraction = (clientX: number, clientY: number): InteractionMetadata | null => {
      if (!updatePointerNdc(clientX, clientY)) return null;
      camera.updateMatrixWorld();
      interactiveGroup.updateMatrixWorld(true);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const meta = hits[0].object.userData?.interaction as InteractionMetadata | undefined;
      return meta ?? null;
    };

    const pickInWorldControl = (clientX: number, clientY: number): InWorldControlDef | null => {
      if (!currentInWorldSurface) return null;
      if (!updatePointerNdc(clientX, clientY)) return null;
      camera.updateMatrixWorld();
      inWorldSurfaceGroup.updateMatrixWorld(true);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(currentInWorldSurface.hitMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData?.inWorldControl as InWorldControlDef | undefined) ?? null;
    };

    // Controlli di rotazione panoramica 360° (mouse drag, touch 1 o 2 dita, frecce tastiera)
    let isDragging = false;
    let didDragBeyondThreshold = false;
    let dragPointerId: number | null = null;
    let dragPointerType = 'mouse';
    let dragStartX = 0;
    let dragStartY = 0;
    let dragLastX = 0;
    let dragLastY = 0;
    let dragStartMeta: InteractionMetadata | null = null;

    let multiTouchActive = false;
    let lastMultiTouchMidX: number | null = null;
    let lastMultiTouchMidY: number | null = null;

    const getDragThreshold = (pointerType: string) =>
      pointerType === 'mouse' ? PANO_DRAG_THRESHOLD_PX : PANO_TOUCH_DRAG_THRESHOLD_PX;

    const rotateByPixels = (dx: number, dy: number) => {
      if (focusedObjectRef.current) return;
      if (animActive && animMode === 'yaw_pitch') {
        animActive = false;
        animOnComplete = null;
        setIsTransitioning(false);
      }
      const rect = renderer.domElement.getBoundingClientRect();
      const scale = Math.max(360, rect.width || 960);
      const yawSpeed = (Math.PI * 1.45) / scale;
      const pitchSpeed = (Math.PI * 0.85) / scale;
      panoYaw = normalizeYawRad(panoYaw - dx * yawSpeed);
      panoPitch = THREE.MathUtils.clamp(panoPitch + dy * pitchSpeed, PANO_MIN_PITCH, PANO_MAX_PITCH);
      applyPanoramaCamera();
      updateBillboards();
      syncProjectedOverlays();
      requestRender();
    };

    const activatePickedMeta = (meta: InteractionMetadata) => {
      if (meta.kind === 'object') {
        if (solvedObjectIdsRef.current.includes(meta.id)) {
          return;
        }
        const foundObj = viewpointRef.current.objects.find((o) => o.id === meta.id);
        if (foundObj) {
          rotateAndSelectObject(foundObj);
        }
      } else if (meta.kind === 'exit') {
        activateExitById(meta.id);
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (focusedObjectRef.current) {
        if (currentInWorldSurface && e.pointerType === 'mouse') {
          const ctrl = pickInWorldControl(e.clientX, e.clientY);
          currentInWorldSurface.setHoveredControl(ctrl?.id ?? null);
          renderer.domElement.style.cursor = ctrl ? 'pointer' : 'default';
          requestRender();
        }
        return;
      }

      if (multiTouchActive && e.pointerType !== 'mouse') {
        return;
      }

      if (isDragging && dragPointerId === e.pointerId) {
        const dx = e.clientX - dragLastX;
        const dy = e.clientY - dragLastY;
        dragLastX = e.clientX;
        dragLastY = e.clientY;
        if (
          Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) >
          getDragThreshold(dragPointerType)
        ) {
          didDragBeyondThreshold = true;
          renderer.domElement.style.cursor = 'grabbing';
          touchPreviewExitIdRef.current = null;
          setTouchPreviewExitId(null);
          applyHoverVisual(null);
          setHoveredTarget(null);
        }
        if (didDragBeyondThreshold) {
          rotateByPixels(dx, dy);
        }
        return;
      }

      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const meta = pickInteraction(e.clientX, e.clientY);
      if (meta && meta.kind === 'object' && solvedObjectIdsRef.current.includes(meta.id)) {
        touchPreviewExitIdRef.current = null;
        setTouchPreviewExitId(null);
        applyHoverVisual(null);
        setHoveredTarget(null);
        return;
      }
      touchPreviewExitIdRef.current = null;
      setTouchPreviewExitId(null);
      applyHoverVisual(meta ? meta.id : null);
      setHoveredTarget(meta);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (focusedObjectRef.current) {
        if (currentInWorldSurface) {
          const ctrl = pickInWorldControl(e.clientX, e.clientY);
          if (ctrl) {
            currentInWorldSurface.setHoveredControl(ctrl.id);
            requestRender();
          }
        }
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) {
        return;
      }
      if (multiTouchActive && e.pointerType !== 'mouse') {
        return;
      }
      isDragging = true;
      didDragBeyondThreshold = false;
      dragPointerId = e.pointerId;
      dragPointerType = e.pointerType;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      dragStartMeta = pickInteraction(e.clientX, e.clientY);

      if (e.pointerType !== 'mouse') {
        touchPreviewExitIdRef.current = null;
        suppressNextExitNavRef.current = null;
        setTouchPreviewExitId(null);
        if (
          dragStartMeta &&
          !(dragStartMeta.kind === 'object' && solvedObjectIdsRef.current.includes(dragStartMeta.id))
        ) {
          applyHoverVisual(dragStartMeta.id);
          setHoveredTarget(dragStartMeta);
        } else {
          applyHoverVisual(null);
          setHoveredTarget(null);
        }
      }
    };

    const onPointerLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const related = e.relatedTarget as HTMLElement | null;
      if (related && related.closest('[data-exit-marker-overlay="true"]')) {
        return;
      }
      applyHoverVisual(null);
      setHoveredTarget(null);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (isDragging && dragPointerId === e.pointerId) {
        isDragging = false;
        didDragBeyondThreshold = false;
        dragPointerId = null;
        dragStartMeta = null;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (focusedObjectRef.current) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const ctrl = pickInWorldControl(e.clientX, e.clientY);
        if (ctrl) {
          currentInWorldSurface?.setHoveredControl(null);
          onInWorldControlRef.current?.(ctrl.id);
          requestRender();
        }
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const wasDraggingThisPointer = isDragging && dragPointerId === e.pointerId;
      const exceededDrag =
        didDragBeyondThreshold ||
        (wasDraggingThisPointer &&
          Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) >
            getDragThreshold(e.pointerType));
      const startMeta = dragStartMeta;

      if (wasDraggingThisPointer) {
        isDragging = false;
        didDragBeyondThreshold = false;
        dragPointerId = null;
        dragStartMeta = null;
        renderer.domElement.style.cursor = 'grab';
      }

      if (multiTouchActive && e.pointerType !== 'mouse') {
        return;
      }
      if (exceededDrag) {
        return;
      }

      const meta = pickInteraction(e.clientX, e.clientY) ?? startMeta;
      if (!meta) {
        if (e.pointerType !== 'mouse') {
          touchPreviewExitIdRef.current = null;
          suppressNextExitNavRef.current = null;
          setTouchPreviewExitId(null);
          applyHoverVisual(null);
          setHoveredTarget(null);
        }
        return;
      }

      activatePickedMeta(meta);
    };

    const getTouchMidpoint = (touches: TouchList): { x: number; y: number } => {
      return {
        x: (touches[0].clientX + touches[1].clientX) * 0.5,
        y: (touches[0].clientY + touches[1].clientY) * 0.5,
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (focusedObjectRef.current) return;
      if (e.touches.length >= 2) {
        multiTouchActive = true;
        isDragging = false;
        didDragBeyondThreshold = true;
        dragPointerId = null;
        dragStartMeta = null;
        const mid = getTouchMidpoint(e.touches);
        lastMultiTouchMidX = mid.x;
        lastMultiTouchMidY = mid.y;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (focusedObjectRef.current || e.touches.length < 2) return;
      multiTouchActive = true;
      const mid = getTouchMidpoint(e.touches);
      if (lastMultiTouchMidX !== null && lastMultiTouchMidY !== null) {
        const dx = mid.x - lastMultiTouchMidX;
        const dy = mid.y - lastMultiTouchMidY;
        e.preventDefault();
        rotateByPixels(dx, dy);
      }
      lastMultiTouchMidX = mid.x;
      lastMultiTouchMidY = mid.y;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        multiTouchActive = false;
        lastMultiTouchMidX = null;
        lastMultiTouchMidY = null;
      } else {
        const mid = getTouchMidpoint(e.touches);
        lastMultiTouchMidX = mid.x;
        lastMultiTouchMidY = mid.y;
      }
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      if (isDragging && dragPointerId === e.pointerId) {
        const moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
        const canRecoverExitClick =
          !didDragBeyondThreshold &&
          moved <= getDragThreshold(e.pointerType) &&
          dragStartMeta?.kind === 'exit' &&
          !(
            e.target instanceof Element &&
            e.target.closest('header, [role="dialog"], [data-testid="scene-description-panel"]')
          );
        const recoveryExitId = canRecoverExitClick ? dragStartMeta!.id : null;

        isDragging = false;
        didDragBeyondThreshold = false;
        dragPointerId = null;
        dragStartMeta = null;
        renderer.domElement.style.cursor = 'grab';

        if (recoveryExitId && e.type === 'pointerup') {
          activateExitById(recoveryExitId);
        }
      }
    };

    const onKeyDownRotate = (e: KeyboardEvent) => {
      if (focusedObjectRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        rotateByPixels(65, 0);
      } else if (e.key === 'ArrowRight') {
        rotateByPixels(-65, 0);
      } else if (e.key === 'ArrowUp') {
        rotateByPixels(0, 45);
      } else if (e.key === 'ArrowDown') {
        rotateByPixels(0, -45);
      }
    };

    const canvas = renderer.domElement;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    window.addEventListener('keydown', onKeyDownRotate);

    const win = window as unknown as {
      __TERRARKANA_SCENE_HELPER__?: {
        getProjectedTargets: () => Array<{
          id: string;
          kind: 'object' | 'exit';
          name: string;
          exitStyle?: ExitStyle;
          targetPlaceId?: string;
          targetViewpointId?: string;
          clientX: number;
          clientY: number;
        }>;
        isExitArrowVisible: (exitId: string) => boolean;
        getCameraPosition: () => Vec3Tuple;
        getCameraLookAt: () => Vec3Tuple;
        getCameraAngles: () => { yawDeg: number; pitchDeg: number };
        rotateCameraTo: (yawDeg: number, pitchDeg?: number) => void;
        getFocusedObjectId: () => string | null;
        getSceneStats: () => {
          visibleTrees: number;
          ambientPropCount: number;
          foregroundCount: number;
          shadowsEnabled: boolean;
          measuredFps: number;
          qualityTier: QualityTier;
          animationsEnabled: boolean;
          directionalShadowConfigured: boolean;
          shadowCastMeshCount: number;
          contactShadowCount: number;
          aoPatchCount: number;
          totalExtraDetailCount: number;
          visibleExtraDetailCount: number;
        };
        reportFpsSampleForTest?: (fps: number) => void;
        getInWorldSurfaceActive: () => boolean;
        getInWorldControls: () => Array<{
          id: string;
          kind: string;
          label: string;
          value?: string;
          clientX: number;
          clientY: number;
        }>;
        hasSanctuariumPierWater: () => boolean;
        isObjectSolvedVisual: (objectId: string) => boolean;
        getPlaceVisualStatus: () => {
          placeId: string;
          layoutKind: string;
          landmarkName: string;
          landmarkInView: boolean;
          landmarkNdc: Vec3Tuple;
          skyHex: string;
          groundHex: string;
          isPlaceCompleted: boolean;
          completionEffectLabel: string;
        };
      };
    };

    win.__TERRARKANA_SCENE_HELPER__ = {
      getProjectedTargets: () => {
        const rect = canvas.getBoundingClientRect();
        camera.updateMatrixWorld();
        return registrations.map((reg) => {
          _projVec.copy(reg.worldAnchor).project(camera);
          return {
            id: reg.metadata.id,
            kind: reg.metadata.kind,
            name: reg.metadata.name,
            exitStyle: reg.metadata.exitStyle,
            targetPlaceId: reg.metadata.targetPlaceId,
            targetViewpointId: reg.metadata.targetViewpointId,
            clientX: rect.left + ((_projVec.x + 1) / 2) * rect.width,
            clientY: rect.top + ((-_projVec.y + 1) / 2) * rect.height,
          };
        });
      },
      isExitArrowVisible: (exitId: string) => {
        const reg = registrations.find((r) => r.metadata.id === exitId);
        return Boolean(reg?.hoverArrowTarget?.visible);
      },
      getCameraPosition: () => [camera.position.x, camera.position.y, camera.position.z],
      getCameraLookAt: () => [_lookCurrent.x, _lookCurrent.y, _lookCurrent.z],
      getCameraAngles: () => ({
        yawDeg: ((THREE.MathUtils.radToDeg(panoYaw) % 360) + 360) % 360,
        pitchDeg: THREE.MathUtils.radToDeg(panoPitch),
      }),
      rotateCameraTo: (yawDeg: number, pitchDeg?: number) => {
        panoYaw = THREE.MathUtils.degToRad(yawDeg);
        if (typeof pitchDeg === 'number' && Number.isFinite(pitchDeg)) {
          panoPitch = THREE.MathUtils.clamp(
            THREE.MathUtils.degToRad(pitchDeg),
            PANO_MIN_PITCH,
            PANO_MAX_PITCH
          );
        }
        animActive = false;
        animOnComplete = null;
        setIsTransitioning(false);
        applyPanoramaCamera();
        syncProjectedOverlays();
        requestRender();
      },
      getFocusedObjectId: () => focusedObjectRef.current?.id ?? null,
      getSceneStats: () => {
        let shadowCastMeshCount = 0;
        let contactShadowCount = 0;
        let aoPatchCount = 0;
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          // Salta nodi dentro gruppi nascosti o invisibili
          let cur: THREE.Object3D | null = mesh;
          while (cur) {
            if (!cur.visible) return;
            cur = cur.parent;
          }
          if (mesh.castShadow && !mesh.userData.noShadowCast) {
            shadowCastMeshCount += 1;
          }
          if (mesh.userData.isContactShadow || mesh.name.endsWith('_contact_shadow')) {
            contactShadowCount += 1;
          }
          if (mesh.userData.isAo) {
            aoPatchCount += 1;
          }
        });
        const allExtra = [
          ...(currentShell?.extraDetailMeshes ?? []),
          ...propExtraMeshes,
          ...foregroundExtraMeshes,
        ];
        const visibleExtraDetailCount = allExtra.filter((m) => m.visible).length;

        return {
          visibleTrees: currentShell ? currentShell.trees.filter((t) => t.visible).length : 0,
          ambientPropCount: ambientPropsGroup.children.reduce(
            (acc, g) => acc + g.children.length,
            0
          ),
          foregroundCount: foregroundGroup.children.reduce(
            (acc, g) => acc + g.children.length,
            0
          ),
          shadowsEnabled: renderer.shadowMap.enabled,
          measuredFps: lastMeasuredFps,
          qualityTier: currentQuality,
          animationsEnabled: animationsEnabledRef.current,
          directionalShadowConfigured: Boolean(
            currentKeyLight &&
              currentKeyLight.shadow.mapSize.x >= 2048 &&
              renderer.shadowMap.type === THREE.PCFSoftShadowMap
          ),
          shadowCastMeshCount,
          contactShadowCount,
          aoPatchCount,
          totalExtraDetailCount: allExtra.length,
          visibleExtraDetailCount,
        };
      },
      reportFpsSampleForTest: (fps: number) => {
        evaluateFpsSample(fps);
        requestRender();
      },
      getInWorldSurfaceActive: () => Boolean(currentInWorldSurface),
      getInWorldControls: () => {
        if (!currentInWorldSurface) return [];
        const rect = canvas.getBoundingClientRect();
        camera.updateMatrixWorld();
        inWorldSurfaceGroup.updateMatrixWorld(true);
        const worldPt = new THREE.Vector3();
        return currentInWorldSurface.controls.map((ctrl) => {
          worldPt.copy(ctrl.localAnchor).applyMatrix4(currentInWorldSurface!.group.matrixWorld);
          _projVec.copy(worldPt).project(camera);
          return {
            id: ctrl.def.id,
            kind: ctrl.def.kind,
            label: ctrl.def.label,
            value: ctrl.def.value,
            clientX: rect.left + ((_projVec.x + 1) / 2) * rect.width,
            clientY: rect.top + ((-_projVec.y + 1) / 2) * rect.height,
          };
        });
      },
      hasSanctuariumPierWater: () => {
        let found = false;
        placeStaticGroup.traverse((obj) => {
          if (obj.name === 'sanctuarium_pier_water') found = true;
        });
        return found;
      },
      isObjectSolvedVisual: (objectId: string) => {
        const reg = registrations.find((r) => r.metadata.id === objectId);
        return Boolean(reg?.group.userData?.isSolvedObject);
      },
      getPlaceVisualStatus: () => {
        camera.updateMatrixWorld();
        _projVec.copy(landmarkAnchorVec).project(camera);
        const inView =
          Math.abs(_projVec.x) <= 0.92 &&
          Math.abs(_projVec.y) <= 0.92 &&
          _projVec.z > -1 &&
          _projVec.z < 1;
        return {
          placeId: placeRef.current.id,
          layoutKind: currentShell?.layoutKind ?? 'temple_sanctuary',
          landmarkName: currentShell?.landmarkName ?? placeRef.current.name,
          landmarkInView: inView,
          landmarkNdc: [_projVec.x, _projVec.y, _projVec.z],
          skyHex: `#${(currentShell?.skyColor ?? 0).toString(16).padStart(6, '0')}`,
          groundHex: `#${(currentShell?.groundColor ?? 0).toString(16).padStart(6, '0')}`,
          isPlaceCompleted: Boolean(isPlaceCompletedRef.current),
          completionEffectLabel: completionEffectLabelRef.current ?? '',
        };
      },
    };

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (paceTimeoutId !== null) window.clearTimeout(paceTimeoutId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      window.removeEventListener('keydown', onKeyDownRotate);
      delete win.__TERRARKANA_SCENE_HELPER__;

      disposeInWorldSurface();
      disposeGroupResources(interactiveGroup);
      disposeGroupResources(foregroundGroup);
      disposeGroupResources(ambientPropsGroup);
      disposeGroupResources(exitPathsGroup);
      disposeGroupResources(placeStaticGroup);
      for (const tex of spriteTextureCache.values()) {
        tex.dispose();
      }
      spriteTextureCache.clear();
      envTarget.dispose();
      renderer.dispose();
      engineRef.current = null;
      setHoveredTarget(null);
    };
  }, []);

  const skipNextSyncRef = useRef<boolean>(false);

  // Cambio luogo senza distruggere il contesto WebGL o rigenerare RoomEnvironment
  useEffect(() => {
    if (!engineRef.current) return;
    if (prevPlaceIdRef.current === place.id) {
      skipNextSyncRef.current = true;
      return;
    }
    prevPlaceIdRef.current = place.id;
    prevViewpointIdRef.current = viewpoint.id;
    prevFocusedObjectIdRef.current = null;
    prevPlaceCompletedRef.current = isPlaceCompleted;
    skipNextSyncRef.current = true;
    engineRef.current.loadPlace(place, viewpoint, collectedObjectIds, objectStates);
  }, [place.id]);

  // Rigenera l'architettura della scena quando il luogo viene appena completato
  useEffect(() => {
    if (!engineRef.current) return;
    if (prevPlaceIdRef.current !== place.id) return;
    if (prevPlaceCompletedRef.current === isPlaceCompleted) return;
    prevPlaceCompletedRef.current = isPlaceCompleted;
    engineRef.current.refreshCompletionVisuals(place, viewpoint, isPlaceCompleted);
  }, [place, viewpoint, isPlaceCompleted]);

  // Transizione di ~0,5 s al cambio punto di vista e sincronizzazione oggetti
  useEffect(() => {
    if (!engineRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    if (prevPlaceIdRef.current !== place.id) return;
    const viewpointChanged = prevViewpointIdRef.current !== viewpoint.id;
    prevViewpointIdRef.current = viewpoint.id;
    if (viewpointChanged) {
      prevFocusedObjectIdRef.current = null;
    }
    engineRef.current.syncInteractiveContent(
      place,
      viewpoint,
      collectedObjectIds,
      objectStates,
      solvedObjectIds
    );
    if (viewpointChanged) {
      engineRef.current.transitionTo(place, viewpoint, true, viewpointExitPosRef.current);
    }
  }, [place, viewpoint, collectedObjectIds, objectStates, solvedObjectIds, lockedExitIds]);

  // Ricarica istantaneamente i personaggi 3D nella scena quando applicati dal Character Creator
  useEffect(() => {
    const onStudioUpdate = () => {
      if (!engineRef.current) return;
      engineRef.current.syncInteractiveContent(
        place,
        viewpoint,
        collectedObjectIds,
        objectStates,
        solvedObjectIds
      );
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    return () => window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
  }, [place, viewpoint, collectedObjectIds, objectStates, solvedObjectIds]);

  // Avvicinamento camera di 0,5 s sulla superficie dell'oggetto di gioco e ritorno al punto di vista
  useEffect(() => {
    if (!engineRef.current) return;
    const nextId = focusedObject?.id ?? null;
    if (prevFocusedObjectIdRef.current === nextId) return;
    prevFocusedObjectIdRef.current = nextId;
    engineRef.current.focusOnObject(viewpointRef.current, focusedObject);
  }, [focusedObject?.id]);

  // Sincronizzazione superficie 3D diegetica montata direttamente sull'oggetto di gioco
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.syncInWorldSurface(inWorldPayload, viewpointRef.current, focusedObject);
  }, [inWorldPayload, focusedObject]);

  // Movimento camera verso l'uscita quando si parte verso un altro luogo
  useEffect(() => {
    if (!exitApproach || !engineRef.current) return;
    engineRef.current.approachExit(exitApproach.position);
  }, [exitApproach]);

  // Sposta e orienta la camera verso l'uscita selezionata dal Diario ("Uscite da qui")
  useEffect(() => {
    if (!lookAtExitTarget || !engineRef.current) return;
    engineRef.current.lookAtExit(viewpointRef.current, lookAtExitTarget.position);
  }, [lookAtExitTarget]);

  // Aggiorna l'attivazione delle animazioni ambientali dal menu senza ricostruire la scena
  useEffect(() => {
    engineRef.current?.setAnimationsActive(animationsEnabled);
  }, [animationsEnabled]);

  const effectiveTransitioning = isTransitioning || settledViewpointKey !== currentViewpointKey;

  const hoverPlacement = useMemo<ProjectedHoverPlacement | null>(() => {
    if (!hoveredTarget || focusedObject) return null;
    const coord = overlaySnapshot.targetsById[hoveredTarget.id];
    const displayText =
      hoveredTarget.kind === 'exit'
        ? formatExitDestinationLabel({
            label: hoveredTarget.name,
            style: hoveredTarget.exitStyle ?? 'path',
          })
        : hoveredTarget.name;

    if (!coord || !coord.inFront) {
      return { xPct: 50, yPct: 16, placeAbove: false, compact: false };
    }

    const buildPlacement = (compact: boolean): ProjectedHoverPlacement & { overlap: number } => {
      const estW = compact
        ? Math.min(23, Math.max(10, displayText.length * 0.8 + 4.8))
        : Math.min(29, Math.max(12, displayText.length * 0.96 + 5.8));
      const estH = compact ? 5.2 : 6.4;
      const halfW = estW / 2;
      const clampedX = Math.max(halfW + 2.5, Math.min(100 - halfW - 2.5, coord.xPct));

      const evalCandidate = (topEdge: number, placeAbove: boolean) => {
        const clampedTop = Math.max(10.5, Math.min(82 - estH, topEdge));
        const box = {
          left: clampedX - halfW,
          right: clampedX + halfW,
          top: clampedTop,
          bottom: clampedTop + estH,
        };
        let overlap = 0;
        for (const objBox of overlaySnapshot.objectBoxes) {
          if (objBox.id === hoveredTarget.id) continue;
          overlap += rectOverlapArea(box, objBox);
        }
        return {
          xPct: clampedX,
          yPct: placeAbove ? clampedTop + estH : clampedTop,
          placeAbove,
          compact,
          overlap,
        };
      };

      const aboveBase = Math.min(coord.yPct - 4.2, coord.topYPct - 0.8) - estH;
      const aboveCandidate = evalCandidate(aboveBase, true);
      const belowCandidate = evalCandidate(coord.yPct + 3.8, false);

      if (hoveredTarget.kind === 'exit') {
        if (belowCandidate.overlap === 0 && coord.yPct + 3.8 + estH <= 81) {
          return belowCandidate;
        }
        if (aboveCandidate.overlap <= belowCandidate.overlap) {
          return aboveCandidate;
        }
        return belowCandidate;
      }

      return aboveCandidate.overlap <= belowCandidate.overlap ? aboveCandidate : belowCandidate;
    };

    const normal = buildPlacement(false);
    if (normal.overlap <= 0.1) {
      return normal;
    }
    const compact = buildPlacement(true);
    return compact.overlap <= normal.overlap ? compact : normal;
  }, [hoveredTarget, focusedObject, overlaySnapshot]);

  const hoveredLabelText = hoveredTarget
    ? hoveredTarget.kind === 'exit'
      ? (() => {
          const exData = viewpoint.exits.find((ex) => ex.id === hoveredTarget.id);
          const dirPrefix = exData?.direction ? `${COMPASS_LABELS_IT[exData.direction]} · ` : '';
          const lockedSuffix = lockedExitIds.includes(hoveredTarget.id) ? ' (Bloccata)' : '';
          return `${dirPrefix}${formatExitDestinationLabel({
            label: hoveredTarget.name,
            style: hoveredTarget.exitStyle ?? 'path',
          })}${lockedSuffix}`;
        })()
      : solvedObjectIds.includes(hoveredTarget.id)
      ? `${hoveredTarget.name} (Esaurito)`
      : hoveredTarget.name
    : '';

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      data-testid="terrarkana-3d-scene"
      data-place-id={place.id}
      data-viewpoint-id={viewpoint.id}
      data-focused-object={focusedObject?.id ?? ''}
      data-transitioning={effectiveTransitioning ? 'true' : 'false'}
    >
      <div
        ref={hostRef}
        className="terrarkana-three-host w-full h-full"
        aria-label={`Scena 3D di ${place.name} - ${viewpoint.name}`}
      />

      {/* Penombra perimetrale leggera quando la camera si avvicina a un oggetto di gioco (lascia nitidi l'oggetto 3D e il luogo) */}
      {focusedObject && (
        <div
          aria-hidden="true"
          data-testid="scene-penumbra-vignette"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(ellipse 68% 66% at 50% 50%, rgba(2, 6, 23, 0.0) 0%, rgba(2, 6, 23, 0.24) 70%, rgba(2, 6, 23, 0.56) 100%)',
          }}
        />
      )}

      {/* Icona di interazione: piccolo cerchio luminoso sopra ogni oggetto interattivo (grigia e non cliccabile se esaurito) */}
      {!focusedObject && !effectiveTransitioning && overlaySnapshot.objectMarkers.map((marker) => {
        const isHovered = !marker.isSolved && hoveredTarget?.id === marker.id;
        return (
          <button
            key={marker.id}
            type="button"
            disabled={marker.isSolved}
            aria-disabled={marker.isSolved}
            data-object-marker-overlay="true"
            data-testid={`object-marker-${marker.id}`}
            data-solved={marker.isSolved ? 'true' : 'false'}
            aria-label={marker.isSolved ? `${marker.name} (Esaurito)` : marker.name}
            style={{
              left: `${marker.xPct}%`,
              top: `${marker.topYPct}%`,
            }}
            onPointerEnter={(e) => {
              if (marker.isSolved || e.pointerType !== 'mouse') return;
              engineRef.current?.hoverTargetById(marker.id);
            }}
            onPointerMove={(e) => {
              if (marker.isSolved || e.pointerType !== 'mouse') return;
              if (hoveredTarget?.id !== marker.id) {
                engineRef.current?.hoverTargetById(marker.id);
              }
            }}
            onPointerLeave={(e) => {
              if (marker.isSolved || e.pointerType !== 'mouse') return;
              engineRef.current?.hoverTargetById(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (marker.isSolved) return;
              const foundObj = viewpoint.objects.find((o) => o.id === marker.id);
              if (foundObj) {
                if (engineRef.current) {
                  engineRef.current.selectObject(foundObj);
                } else {
                  onSelectObject(foundObj);
                }
              }
            }}
            className={`absolute z-14 -translate-x-1/2 -translate-y-1/2 w-[2.6cqh] h-[2.6cqh] rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              marker.isSolved
                ? 'pointer-events-none cursor-default'
                : isHovered
                ? 'cursor-pointer scale-125'
                : 'cursor-pointer hover:scale-115'
            }`}
          >
            <span
              className={`w-[1.25cqh] h-[1.25cqh] rounded-full border transition-colors ${
                marker.isSolved
                  ? 'bg-slate-500/80 border-slate-400/60 shadow-none'
                  : 'bg-amber-200 border-white shadow-[0_0_10px_2px_rgba(251,191,36,0.9)]'
              } ${!marker.isSolved && animationsEnabled ? 'animate-pulse' : ''}`}
            />
          </button>
        );
      })}

      {/* Solo due icone per le uscite: freccia di uscita in avanti e freccia di ritorno (etichette solo su hover/touch) */}
      {!focusedObject && settledViewpointKey === currentViewpointKey && overlaySnapshot.exitMarkers.map((marker) => {
        const isHovered = hoveredTarget?.id === marker.id;
        return (
          <button
            key={marker.id}
            type="button"
            data-exit-marker-overlay="true"
            data-testid={`exit-marker-${marker.id}`}
            data-exit-direction={marker.isReturn ? 'return' : 'forward'}
            data-exit-locked={marker.isLocked ? 'true' : 'false'}
            aria-label={marker.isLocked ? `${marker.name} (Bloccata)` : marker.name}
            style={{
              left: `${marker.xPct}%`,
              top: `${marker.yPct}%`,
              touchAction: 'manipulation',
            }}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return;
              engineRef.current?.hoverTargetById(marker.id);
            }}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              if (hoveredTarget?.id !== marker.id) {
                engineRef.current?.hoverTargetById(marker.id);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return;
              engineRef.current?.hoverTargetById(null);
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              e.stopPropagation();
              exitBtnDownRef.current = { id: marker.id, x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              const down = exitBtnDownRef.current;
              exitBtnDownRef.current = null;
              if (down && down.id === marker.id) {
                e.stopPropagation();
                if (Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 22) {
                  engineRef.current?.activateExitById(marker.id);
                }
              }
            }}
            onPointerCancel={() => {
              exitBtnDownRef.current = null;
            }}
            onClick={(e) => {
              e.stopPropagation();
              engineRef.current?.activateExitById(marker.id);
            }}
            className="absolute z-15 -translate-x-1/2 -translate-y-1/2 w-[9.5cqh] h-[9.5cqh] rounded-full flex items-center justify-center bg-transparent border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <span
              className={`w-[5.0cqh] h-[5.0cqh] rounded-full flex items-center justify-center border shadow-md transition-transform duration-150 ${
                marker.isLocked
                  ? isHovered
                    ? 'scale-105 bg-slate-500/90 text-slate-100 border-slate-300'
                    : 'bg-slate-700/85 text-slate-400 border-slate-400/60'
                  : isHovered
                  ? 'scale-110 bg-amber-500 text-slate-950 border-amber-200'
                  : marker.isReturn
                  ? 'bg-slate-950/80 text-slate-200 border-slate-300/70 hover:scale-105'
                  : marker.isPlacePortal
                  ? 'bg-slate-950/80 text-sky-300 border-sky-300/65 hover:scale-105'
                  : 'bg-slate-950/80 text-amber-300 border-amber-300/65 hover:scale-105'
              }`}
            >
              <ExitStyleIcon isReturn={marker.isReturn} className="w-[2.4cqh] h-[2.4cqh]" />
            </span>
          </button>
        );
      })}

      {/* Unica etichetta ancorata in 3D al passaggio del mouse o al tocco su smartphone */}
      {hoveredTarget && hoverPlacement && !focusedObject && (
        <div
          data-testid="hover-label"
          data-compact={hoverPlacement.compact ? 'true' : 'false'}
          data-placement={hoverPlacement.placeAbove ? 'above' : 'below'}
          style={{
            left: `${hoverPlacement.xPct}%`,
            top: `${hoverPlacement.yPct}%`,
            transform: hoverPlacement.placeAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
          }}
          onClick={
            hoveredTarget.kind === 'exit' && touchPreviewExitId === hoveredTarget.id
              ? () => engineRef.current?.activateExitById(hoveredTarget.id)
              : undefined
          }
          className={`absolute z-25 rounded-[1.0cqh] bg-slate-950/94 border border-amber-400/80 text-slate-50 font-semibold shadow-2xl flex items-center gap-[0.55cqw] whitespace-nowrap ${
            hoveredTarget.kind === 'exit' && touchPreviewExitId === hoveredTarget.id
              ? 'pointer-events-auto cursor-pointer'
              : 'pointer-events-none'
          } ${
            hoverPlacement.compact
              ? 'px-[0.95cqw] py-[0.5cqh] text-[2.65cqh]'
              : 'px-[1.2cqw] py-[0.72cqh] text-[3.0cqh]'
          }`}
        >
          {hoveredTarget.kind === 'exit' ? (
            <>
              <span
                data-testid="hover-exit-arrow"
                className="inline-flex items-center shrink-0 text-amber-300"
              >
                <ExitStyleIcon
                  isReturn={Boolean(
                    overlaySnapshot.exitMarkers.find((m) => m.id === hoveredTarget.id)?.isReturn
                  )}
                  className={hoverPlacement.compact ? 'w-[2.4cqh] h-[2.4cqh]' : 'w-[2.7cqh] h-[2.7cqh]'}
                />
              </span>
              <span>{hoveredLabelText}</span>
            </>
          ) : (
            <span>{hoveredLabelText}</span>
          )}
        </div>
      )}
    </div>
  );
};
