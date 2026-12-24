import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCharacterModel, type BuiltCharacter } from '../three/characterBuilder';
import {
  exportCanvasPNG,
  exportVerifiedSingleGLB,
} from '../three/exporter';
import { createPedestalTexture } from '../three/materials';
import { runQualityCheck } from '../three/qualityCheck';
import type {
  AnimationId,
  BackgroundPresetId,
  CameraPresetId,
  CharacterCustomization,
  CharacterProfile,
  GLBVerificationResult,
  InspectionMode,
  LightingPresetId,
  MeshStats,
  QualityCheckReport,
  ViewMode,
} from '../types/character';

export interface StudioViewportHandle {
  exportSingleGLB: (includeAnimations: boolean) => Promise<GLBVerificationResult | null>;
  exportGalleryGLB: () => Promise<GLBVerificationResult | null>;
  exportPNG: () => void;
  recheckQuality: () => void;
}

interface StudioViewportProps {
  characters: CharacterProfile[];
  selectedId: string;
  customizations: Record<string, CharacterCustomization>;
  viewMode: ViewMode;
  animationId: AnimationId;
  isPlaying: boolean;
  animationSpeed: number;
  turntable: boolean;
  lightingPreset: LightingPresetId;
  lightIntensity: number;
  backgroundPreset: BackgroundPresetId;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  showPedestal: boolean;
  inspectionMode: InspectionMode;
  onSelectCharacter: (id: string) => void;
  onSwitchToSingle: () => void;
  onStatsChange: (stats: MeshStats) => void;
  onQualityReportChange?: (report: QualityCheckReport) => void;
}

const CAMERA_TARGETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  full: {
    pos: new THREE.Vector3(0.42, 1.44, 3.85),
    target: new THREE.Vector3(0, 0.96, 0),
  },
  bust: {
    pos: new THREE.Vector3(0.18, 1.59, 1.18),
    target: new THREE.Vector3(0, 1.52, 0),
  },
  back: {
    pos: new THREE.Vector3(-0.35, 1.42, -3.55),
    target: new THREE.Vector3(0, 0.98, 0),
  },
  profile: {
    pos: new THREE.Vector3(3.45, 1.38, 0.2),
    target: new THREE.Vector3(0, 0.96, 0),
  },
  profile_left: {
    pos: new THREE.Vector3(-3.45, 1.38, 0.2),
    target: new THREE.Vector3(0, 0.96, 0),
  },
  three_quarter: {
    pos: new THREE.Vector3(2.35, 1.62, 2.75),
    target: new THREE.Vector3(0, 0.96, 0),
  },
  top: {
    pos: new THREE.Vector3(0, 3.65, 0.85),
    target: new THREE.Vector3(0, 0.85, 0),
  },
  gallery: {
    pos: new THREE.Vector3(0, 3.85, 12.2),
    target: new THREE.Vector3(0, 0.9, -0.7),
  },
};

const BACKGROUND_COLORS: Record<BackgroundPresetId, { bg: number; floor: number }> = {
  obsidian: { bg: 0x151a23, floor: 0x1b212b },
  slate: { bg: 0x262f3d, floor: 0x2d3748 },
  parchment: { bg: 0x5c5346, floor: 0x4f463b },
  forest: { bg: 0x182620, floor: 0x1f3028 },
  night: { bg: 0x0d1322, floor: 0x141c30 },
};

const LIGHTING_CONFIGS: Record<
  LightingPresetId,
  {
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  studio: {
    keyColor: 0xfff0d4,
    keyIntensity: 2.3,
    keyPos: [4.5, 6.5, 4.5],
    hemiSky: 0xaec8f0,
    hemiGround: 0x3b3024,
    hemiIntensity: 1.0,
    rimColor: 0x7fb4f2,
    rimIntensity: 1.25,
    exposure: 1.08,
  },
  daylight: {
    keyColor: 0xfffaf0,
    keyIntensity: 2.65,
    keyPos: [3.5, 8.5, 5.0],
    hemiSky: 0xd4e8ff,
    hemiGround: 0x5c5040,
    hemiIntensity: 1.25,
    rimColor: 0xffffff,
    rimIntensity: 0.9,
    exposure: 1.08,
  },
  sunset: {
    keyColor: 0xffb36c,
    keyIntensity: 2.75,
    keyPos: [-5.5, 3.8, 4.2],
    hemiSky: 0xe69c78,
    hemiGround: 0x2b2436,
    hemiIntensity: 0.92,
    rimColor: 0x8ea4d2,
    rimIntensity: 1.15,
    exposure: 1.12,
  },
  moonlight: {
    keyColor: 0xc2d8ff,
    keyIntensity: 1.85,
    keyPos: [3.8, 7.2, 3.5],
    hemiSky: 0x5c7eb8,
    hemiGround: 0x1a1c28,
    hemiIntensity: 0.95,
    rimColor: 0xd4a259,
    rimIntensity: 1.35,
    exposure: 1.15,
  },
};

const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const StudioViewport = forwardRef<StudioViewportHandle, StudioViewportProps>(
  function StudioViewport(
    {
      characters,
      selectedId,
      customizations,
      viewMode,
      animationId,
      isPlaying,
      animationSpeed,
      turntable,
      lightingPreset,
      lightIntensity,
      backgroundPreset,
      cameraPreset,
      cameraTrigger,
      showPedestal,
      inspectionMode,
      onSelectCharacter,
      onSwitchToSingle,
      onStatsChange,
      onQualityReportChange,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement>(null);
    const [contextLost, setContextLost] = useState(false);

    const propsRef = useRef({
      characters,
      selectedId,
      customizations,
      viewMode,
      animationId,
      isPlaying,
      animationSpeed,
      turntable,
      lightingPreset,
      lightIntensity,
      backgroundPreset,
      showPedestal,
      inspectionMode,
      onSelectCharacter,
      onSwitchToSingle,
      onStatsChange,
      onQualityReportChange,
    });
    propsRef.current = {
      characters,
      selectedId,
      customizations,
      viewMode,
      animationId,
      isPlaying,
      animationSpeed,
      turntable,
      lightingPreset,
      lightIntensity,
      backgroundPreset,
      showPedestal,
      inspectionMode,
      onSelectCharacter,
      onSwitchToSingle,
      onStatsChange,
      onQualityReportChange,
    };

    const sceneApiRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      singleGroup: THREE.Group;
      galleryGroup: THREE.Group;
      pedestalGroup: THREE.Group;
      floorMat: THREE.MeshStandardMaterial;
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      singleChar: BuiltCharacter | null;
      singleAction: THREE.AnimationAction | null;
      galleryChars: BuiltCharacter[];
      selectionRing: THREE.Mesh;
      camGoalPos: THREE.Vector3 | null;
      camGoalTarget: THREE.Vector3 | null;
      maxAnisotropy: number;
      rebuildSingle: () => void;
      rebuildGallery: () => void;
      applyLightingAndBg: () => void;
      applyInspectionMode: () => void;
      switchAnimation: (id: AnimationId) => void;
      setCameraGoal: (id: CameraPresetId) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      exportSingleGLB: async (includeAnimations: boolean) => {
        const { selectedId: id, characters: chars, customizations: custs } = propsRef.current;
        const profile = chars.find((c) => c.id === id);
        if (!profile) return null;
        const temp = buildCharacterModel(profile, custs[profile.id], 2);
        try {
          const clips = includeAnimations ? Object.values(temp.clips) : [];
          return await exportVerifiedSingleGLB(
            temp.root,
            `${profile.id}.glb`,
            clips,
          );
        } finally {
          temp.dispose();
        }
      },
      exportGalleryGLB: async () => {
        const exportRoot = new THREE.Group();
        exportRoot.name = 'Terrarkana_Collezione_13_Personaggi';
        const temps: BuiltCharacter[] = [];
        try {
          propsRef.current.characters.forEach((profile, idx) => {
            const built = buildCharacterModel(
              profile,
              propsRef.current.customizations[profile.id],
              1,
            );
            const col = idx % 5;
            const row = Math.floor(idx / 5);
            built.root.position.set((col - 2) * 1.65, 0, row * -1.7);
            exportRoot.add(built.root);
            temps.push(built);
          });
          return await exportVerifiedSingleGLB(
            exportRoot,
            'terrarkana_13_personaggi_scena.glb',
            [],
          );
        } finally {
          temps.forEach((t) => t.dispose());
        }
      },
      exportPNG: () => {
        const api = sceneApiRef.current;
        if (!api) return;
        api.renderer.render(api.scene, api.camera);
        const { selectedId: id, viewMode: mode } = propsRef.current;
        const filename =
          mode === 'lineup' ? 'terrarkana_schieramento_13.png' : `${id}.png`;
        exportCanvasPNG(api.renderer.domElement, filename);
      },
      recheckQuality: () => {
        const api = sceneApiRef.current;
        if (!api || !api.singleChar) return;
        const { selectedId: id, characters: chars, customizations: custs } = propsRef.current;
        const profile = chars.find((c) => c.id === id);
        if (!profile) return;
        const report = runQualityCheck(
          api.singleChar.root,
          profile,
          custs[profile.id],
          api.singleChar.stats,
          Object.values(api.singleChar.clips),
        );
        propsRef.current.onQualityReportChange?.(report);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(width, height);
      container.appendChild(renderer.domElement);

      const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(BACKGROUND_COLORS.obsidian.bg);
      scene.fog = new THREE.Fog(BACKGROUND_COLORS.obsidian.bg, 12, 32);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
      camera.position.copy(CAMERA_TARGETS.full.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(CAMERA_TARGETS.full.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 0.45;
      controls.maxDistance = 22;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.update();

      const hemiLight = new THREE.HemisphereLight(0xaec8f0, 0x3b3024, 1.0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.3);
      keyLight.position.set(4.5, 6.5, 4.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7fb4f2, 1.25);
      rimLight.position.set(-4, 4.5, -5.5);
      scene.add(rimLight);

      const floorGeo = new THREE.CircleGeometry(36, 48);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: BACKGROUND_COLORS.obsidian.floor,
        roughness: 0.92,
        metalness: 0.05,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.14;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      // Pedestal flush at y = 0
      const pedestalGroup = new THREE.Group();
      const pedestalTex = createPedestalTexture(maxAnisotropy);
      const pedestalTopMat = new THREE.MeshStandardMaterial({
        map: pedestalTex,
        roughness: 0.72,
        metalness: 0.14,
      });
      const pedestalSideMat = new THREE.MeshStandardMaterial({
        color: 0x262c36,
        roughness: 0.85,
        metalness: 0.12,
        flatShading: true,
      });
      const pedestalRimMat = new THREE.MeshStandardMaterial({
        color: 0xb88b47,
        roughness: 0.34,
        metalness: 0.84,
      });

      const baseCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08, 1.22, 0.14, 12),
        [pedestalSideMat, pedestalTopMat, pedestalSideMat],
      );
      baseCyl.position.y = -0.07;
      baseCyl.receiveShadow = true;
      pedestalGroup.add(baseCyl);

      const trimRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.09, 0.018, 6, 36),
        pedestalRimMat,
      );
      trimRing.rotation.x = Math.PI / 2;
      trimRing.position.y = -0.008;
      pedestalGroup.add(trimRing);

      const shadowTex = createContactShadowTexture();
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 1.4),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.55,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.002;
      pedestalGroup.add(contactShadow);
      scene.add(pedestalGroup);

      const singleGroup = new THREE.Group();
      scene.add(singleGroup);

      const galleryGroup = new THREE.Group();
      galleryGroup.visible = false;
      scene.add(galleryGroup);

      const galleryStage = new THREE.Mesh(
        new THREE.CylinderGeometry(7.2, 7.6, 0.14, 24),
        new THREE.MeshStandardMaterial({
          color: 0x222833,
          roughness: 0.84,
          metalness: 0.12,
          flatShading: true,
        }),
      );
      galleryStage.position.set(0, -0.07, -0.8);
      galleryStage.receiveShadow = true;
      galleryGroup.add(galleryStage);

      const selectionRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.032, 6, 28),
        new THREE.MeshStandardMaterial({
          color: 0xd4a259,
          emissive: 0xd4a259,
          emissiveIntensity: 0.65,
          roughness: 0.25,
          metalness: 0.85,
        }),
      );
      selectionRing.rotation.x = Math.PI / 2;
      selectionRing.position.y = 0.015;
      galleryGroup.add(selectionRing);

      const applyLightingAndBg = () => {
        const {
          lightingPreset: lp,
          lightIntensity: li,
          backgroundPreset: bp,
        } = propsRef.current;
        const cfg = LIGHTING_CONFIGS[lp];
        const bgCfg = BACKGROUND_COLORS[bp];
        scene.background = new THREE.Color(bgCfg.bg);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.setHex(bgCfg.bg);
        }
        floorMat.color.setHex(bgCfg.floor);
        keyLight.color.setHex(cfg.keyColor);
        keyLight.intensity = cfg.keyIntensity * li;
        keyLight.position.set(...cfg.keyPos);
        hemiLight.color.setHex(cfg.hemiSky);
        hemiLight.groundColor.setHex(cfg.hemiGround);
        hemiLight.intensity = cfg.hemiIntensity * (0.65 + li * 0.35);
        rimLight.color.setHex(cfg.rimColor);
        rimLight.intensity = cfg.rimIntensity * li;
        renderer.toneMappingExposure = cfg.exposure;
      };

      const switchAnimation = (id: AnimationId) => {
        const api = sceneApiRef.current;
        if (!api || !api.singleChar) return;
        const clip = api.singleChar.clips[id];
        if (!clip) return;
        const nextAction = api.singleChar.mixer.clipAction(clip);
        nextAction.reset();
        nextAction.setLoop(THREE.LoopRepeat, Infinity);
        nextAction.timeScale = propsRef.current.animationSpeed;
        if (api.singleAction && api.singleAction !== nextAction) {
          api.singleAction.crossFadeTo(nextAction, 0.22, false);
        }
        nextAction.play();
        api.singleAction = nextAction;
      };

      const clayMat = new THREE.MeshStandardMaterial({
        color: '#b8b2a8',
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const normalMat = new THREE.MeshNormalMaterial({
        side: THREE.DoubleSide,
      });

      const applyInspectionModeToRoot = (root: THREE.Object3D, mode: InspectionMode) => {
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          if (!obj.userData.__origMaterial) {
            obj.userData.__origMaterial = obj.material;
          }
          const orig = obj.userData.__origMaterial as THREE.Material | THREE.Material[];
          if (mode === 'normals') {
            obj.material = normalMat;
          } else if (mode === 'clay') {
            obj.material = clayMat;
          } else {
            obj.material = orig;
            const list = Array.isArray(orig) ? orig : [orig];
            for (const m of list) {
              if ('wireframe' in m) {
                (m as THREE.MeshStandardMaterial).wireframe =
                  mode === 'wireframe' ||
                  Boolean(propsRef.current.customizations[propsRef.current.selectedId]?.wireframe);
              }
            }
          }
        });
      };

      const applyInspectionMode = () => {
        const api = sceneApiRef.current;
        if (!api) return;
        const mode = propsRef.current.inspectionMode;
        if (api.singleChar) applyInspectionModeToRoot(api.singleChar.root, mode);
        api.galleryChars.forEach((g) => applyInspectionModeToRoot(g.root, mode));
      };

      const rebuildSingle = () => {
        const api = sceneApiRef.current;
        if (!api) return;
        if (api.singleChar) {
          api.singleGroup.remove(api.singleChar.root);
          api.singleChar.dispose();
          api.singleChar = null;
          api.singleAction = null;
        }
        const { characters: chars, selectedId: id, customizations: custs, animationId: anim } =
          propsRef.current;
        const profile = chars.find((c) => c.id === id) ?? chars[0];
        const cust = custs[profile.id];
        const built = buildCharacterModel(profile, cust, api.maxAnisotropy);
        api.singleChar = built;
        api.singleGroup.add(built.root);
        api.singleGroup.rotation.y = 0;
        switchAnimation(anim);
        propsRef.current.onStatsChange(built.stats);
        const report = runQualityCheck(
          built.root,
          profile,
          cust,
          built.stats,
          Object.values(built.clips),
        );
        propsRef.current.onQualityReportChange?.(report);
        applyInspectionModeToRoot(built.root, propsRef.current.inspectionMode);
      };

      const rebuildGallery = () => {
        const api = sceneApiRef.current;
        if (!api) return;
        api.galleryChars.forEach((b) => {
          api.galleryGroup.remove(b.root);
          b.dispose();
        });
        api.galleryChars = [];

        const { characters: chars, customizations: custs, selectedId: selId } = propsRef.current;
        let totalTris = 0;
        let totalVerts = 0;
        let totalMeshes = 0;
        let totalNodes = 0;

        // 13 Terrarkana characters arranged by category:
        // Front center: 3 Protagonisti (Nira, Aren, Timo)
        // Mid arc: 7 Personaggi del gioco principale
        // Rear arc: 3 Personaggi del Preludio
        chars.forEach((profile, idx) => {
          const built = buildCharacterModel(profile, custs[profile.id], api.maxAnisotropy);
          totalTris += built.stats.triangles;
          totalVerts += built.stats.vertices;
          totalMeshes += built.stats.meshes;
          totalNodes += built.stats.nodes;

          if (idx < 3) {
            // Protagonisti front hero trio (Timo slightly closer to center-right next to Nira & Aren)
            const xs = [-1.05, 0.05, 0.92];
            const zs = [1.5, 1.45, 1.72];
            built.root.position.set(xs[idx], 0, zs[idx]);
            built.root.rotation.y = (idx - 1) * -0.14;
          } else if (idx < 10) {
            // 7 Gioco principale in balanced arc behind protagonists
            const mIdx = idx - 3;
            const t = (mIdx - 3) / 3; // -1..1
            const angle = t * 0.82;
            built.root.position.set(
              Math.sin(angle) * 5.25,
              0,
              Math.cos(angle) * 0.68 - 1.12,
            );
            built.root.rotation.y = -angle * 0.25;
          } else {
            // 3 Preludio standing proudly behind/center
            const pIdx = idx - 10;
            const t = pIdx - 1; // -1, 0, 1
            built.root.position.set(t * 2.1, 0, -2.55 - (t === 0 ? 0.35 : 0));
            built.root.rotation.y = -t * 0.14;
          }

          if (profile.id === selId) {
            api.selectionRing.position.set(built.root.position.x, 0.015, built.root.position.z);
            api.selectionRing.scale.setScalar(profile.species === 'fox' ? 0.55 : 1.0);
          }

          const action = built.mixer.clipAction(built.clips.idle);
          action.time = (idx * 0.37) % built.clips.idle.duration;
          action.play();

          api.galleryGroup.add(built.root);
          api.galleryChars.push(built);
        });

        if (propsRef.current.viewMode === 'lineup') {
          propsRef.current.onStatsChange({
            triangles: totalTris,
            vertices: totalVerts,
            meshes: totalMeshes,
            nodes: totalNodes,
          });
        }
      };

      const setCameraGoal = (id: CameraPresetId) => {
        const api = sceneApiRef.current;
        if (!api) return;
        const preset = CAMERA_TARGETS[id];
        if (id === 'gallery') {
          api.camGoalPos = preset.pos.clone();
          api.camGoalTarget = preset.target.clone();
          return;
        }
        const { characters: chars, selectedId: selId, customizations: custs } = propsRef.current;
        const profile = chars.find((c) => c.id === selId);
        const cust = profile ? custs[profile.id] : undefined;
        const scale = Math.max(0.28, cust?.proportions.height ?? 1.0);
        if (profile?.species === 'fox' || scale < 0.6) {
          if (id === 'bust') {
            api.camGoalPos = new THREE.Vector3(0.18, scale * 1.24, scale * 2.55);
            api.camGoalTarget = new THREE.Vector3(0, scale * 1.15, 0);
          } else if (id === 'back') {
            api.camGoalPos = new THREE.Vector3(-0.22, scale * 1.25, -scale * 4.4);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.85, 0);
          } else if (id === 'profile') {
            api.camGoalPos = new THREE.Vector3(scale * 4.4, scale * 1.18, 0.2);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.85, 0);
          } else if (id === 'profile_left') {
            api.camGoalPos = new THREE.Vector3(-scale * 4.4, scale * 1.18, 0.2);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.85, 0);
          } else if (id === 'three_quarter') {
            api.camGoalPos = new THREE.Vector3(scale * 3.1, scale * 1.65, scale * 3.5);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.85, 0);
          } else if (id === 'top') {
            api.camGoalPos = new THREE.Vector3(0, scale * 4.8, scale * 1.1);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.72, 0);
          } else {
            api.camGoalPos = new THREE.Vector3(scale * 0.9, scale * 1.48, scale * 4.6);
            api.camGoalTarget = new THREE.Vector3(0, scale * 0.82, 0);
          }
          return;
        }
        api.camGoalPos = preset.pos.clone();
        api.camGoalTarget = preset.target.clone();
      };

      sceneApiRef.current = {
        renderer,
        scene,
        camera,
        controls,
        singleGroup,
        galleryGroup,
        pedestalGroup,
        floorMat,
        keyLight,
        hemiLight,
        rimLight,
        singleChar: null,
        singleAction: null,
        galleryChars: [],
        selectionRing,
        camGoalPos: null,
        camGoalTarget: null,
        maxAnisotropy,
        rebuildSingle,
        rebuildGallery,
        applyLightingAndBg,
        applyInspectionMode,
        switchAnimation,
        setCameraGoal,
      };

      applyLightingAndBg();
      rebuildSingle();
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const handleControlStart = () => {
        if (sceneApiRef.current) {
          sceneApiRef.current.camGoalPos = null;
          sceneApiRef.current.camGoalTarget = null;
        }
      };
      controls.addEventListener('start', handleControlStart);

      let downX = 0;
      let downY = 0;
      const handlePointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const handlePointerUp = (e: PointerEvent) => {
        if (propsRef.current.viewMode !== 'lineup') return;
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (dx * dx + dy * dy > 36) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, camera);
        const hits = _raycaster.intersectObjects(galleryGroup.children, true);
        for (const hit of hits) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur) {
            if (cur.userData && typeof cur.userData.characterId === 'string') {
              const cid = cur.userData.characterId as string;
              propsRef.current.onSelectCharacter(cid);
              selectionRing.position.set(cur.position.x, 0.015, cur.position.z);
              return;
            }
            cur = cur.parent;
          }
        }
      };
      const handleDoubleClick = () => {
        if (propsRef.current.viewMode === 'lineup') {
          propsRef.current.onSwitchToSingle();
        }
      };
      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);
      renderer.domElement.addEventListener('dblclick', handleDoubleClick);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const handleResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);

      let frameId = 0;
      let disposed = false;
      const clock = new THREE.Clock();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;
        const delta = Math.min(clock.getDelta(), 0.08);
        const api = sceneApiRef.current;

        if (api) {
          const {
            viewMode: mode,
            isPlaying: playing,
            animationSpeed: speed,
            turntable: spin,
          } = propsRef.current;

          if (mode === 'single' && api.singleChar) {
            if (playing) api.singleChar.mixer.update(delta * speed);
            if (spin) api.singleGroup.rotation.y += delta * 0.45;
          } else if (mode === 'lineup') {
            if (playing) {
              for (const gc of api.galleryChars) {
                gc.mixer.update(delta * speed * 0.85);
              }
            }
            if (spin) api.galleryGroup.rotation.y += delta * 0.14;
          }

          if (api.camGoalPos && api.camGoalTarget) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, api.camGoalPos.x, 6.5, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, api.camGoalPos.y, 6.5, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, api.camGoalPos.z, 6.5, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, api.camGoalTarget.x, 6.5, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, api.camGoalTarget.y, 6.5, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, api.camGoalTarget.z, 6.5, delta);
            if (
              camera.position.distanceTo(api.camGoalPos) < 0.025 &&
              controls.target.distanceTo(api.camGoalTarget) < 0.025
            ) {
              api.camGoalPos = null;
              api.camGoalTarget = null;
            }
          }

          controls.update();
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = window.requestAnimationFrame(tick);
      };

      tick();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        ro.disconnect();
        controls.removeEventListener('start', handleControlStart);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        renderer.domElement.removeEventListener('dblclick', handleDoubleClick);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        if (sceneApiRef.current?.singleChar) sceneApiRef.current.singleChar.dispose();
        sceneApiRef.current?.galleryChars.forEach((b) => b.dispose());
        pedestalTex.dispose();
        shadowTex.dispose();
        envTex.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        clayMat.dispose();
        normalMat.dispose();
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        sceneApiRef.current = null;
      };
    }, []);

    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      api.singleGroup.visible = viewMode === 'single';
      api.pedestalGroup.visible = viewMode === 'single' && showPedestal;
      api.galleryGroup.visible = viewMode === 'lineup';
      if (viewMode === 'lineup') {
        api.rebuildGallery();
        api.setCameraGoal('gallery');
      } else if (viewMode === 'single') {
        api.rebuildSingle();
        api.setCameraGoal(cameraPreset === 'gallery' ? 'full' : cameraPreset);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewMode]);

    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      api.pedestalGroup.visible = viewMode === 'single' && showPedestal;
    }, [showPedestal, viewMode]);

    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      if (viewMode === 'single') {
        api.rebuildSingle();
      } else if (viewMode === 'lineup') {
        api.rebuildGallery();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedId, customizations[selectedId]]);

    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api || viewMode !== 'single') return;
      api.setCameraGoal(cameraPreset === 'gallery' ? 'full' : cameraPreset);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedId]);

    useEffect(() => {
      sceneApiRef.current?.switchAnimation(animationId);
    }, [animationId]);

    useEffect(() => {
      sceneApiRef.current?.applyLightingAndBg();
    }, [lightingPreset, lightIntensity, backgroundPreset]);

    useEffect(() => {
      if (cameraTrigger === 0) return;
      sceneApiRef.current?.setCameraGoal(cameraPreset);
    }, [cameraPreset, cameraTrigger]);

    useEffect(() => {
      sceneApiRef.current?.applyInspectionMode();
    }, [inspectionMode]);

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#151a23]">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#11151c]/95 p-6 text-center">
            <div className="max-w-md space-y-2 border border-white/10 bg-[#171c25] p-6 rounded-xl">
              <h2 className="text-lg font-semibold text-[#f2efe9]">Contesto 3D interrotto</h2>
              <p className="text-sm text-[#a6aebc]">
                Il renderer WebGL è stato sospeso dal sistema. Ricarica la pagina o attendi il ripristino automatico.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
