import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { ControlDock } from './components/ControlDock';
import { GalleryGrid } from './components/GalleryGrid';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { StudioViewport, type StudioViewportHandle } from './components/StudioViewport';
import { TopBar } from './components/TopBar';
import {
  canCharacterHaveBeard,
  createDefaultCustomization,
  isHoodWorn,
  TERRARKANA_CHARACTERS,
} from './data/characters';
import { downloadFantasyPortraitJPG } from './data/fantasyPortraits';
import { buildCharacterModel } from './three/characterBuilder';
import {
  exportAllCharactersZIP,
  exportCharacterJSON,
  exportVerifiedSingleGLB,
} from './three/exporter';
import { parseItalianDescription } from './three/textParser';
import {
  downloadPortraitDataURL,
  renderAllCharacterPortraits,
  renderCharacterPortraitDataURL,
  type PortraitResolution,
} from './three/portraitRenderer';
import type {
  AccessoryTransform,
  AnimationId,
  AppSection,
  BackgroundPresetId,
  CameraPresetId,
  CharacterCustomization,
  CharacterPalette,
  DressingConfig,
  GLBVerificationResult,
  InspectionMode,
  LayerMode,
  LightingPresetId,
  MeshStats,
  ModelRevision,
  QualityCheckReport,
  QualityLevel,
  SavedCharacterSnapshot,
  ViewMode,
} from './types/character';

const STORAGE_KEY = 'terrarkana_customizations_v1';
const SNAPSHOTS_KEY = 'terrarkana_snapshots_v1';

function buildInitialCustomizations(): Record<string, CharacterCustomization> {
  const base: Record<string, CharacterCustomization> = {};
  for (const profile of TERRARKANA_CHARACTERS) {
    base[profile.id] = createDefaultCustomization(profile);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Record<string, Partial<CharacterCustomization>>;
    for (const profile of TERRARKANA_CHARACTERS) {
      const override = saved[profile.id];
      if (override) {
        const merged: CharacterCustomization = {
          ...base[profile.id],
          ...override,
          qualityLevel: override.qualityLevel ?? 'high',
          modelRevision: override.modelRevision ?? 'v2',
          palette: {
            ...base[profile.id].palette,
            ...(override.palette ?? {}),
          },
          proportions: {
            ...base[profile.id].proportions,
            ...(override.proportions ?? {}),
          },
          dressingConfig: {
            ...(base[profile.id].dressingConfig ?? {
              satchelLayerMode: 'over_cloak',
              backpackLayerMode: 'over_cloak',
              scrollTubeLayerMode: 'over_cloak',
            }),
            ...(override.dressingConfig ?? {}),
          },
        };
        if (!canCharacterHaveBeard(profile)) {
          merged.beard = 'none';
        }
        if (profile.hiddenFace) {
          merged.headwear = 'deep_hood';
          merged.showHeadwear = true;
          merged.showGlasses = false;
        }
        base[profile.id] = merged;
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return base;
}

function loadInitialSnapshots(): SavedCharacterSnapshot[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCharacterSnapshot[]) : [];
  } catch {
    return [];
  }
}

function randomHexHSL(
  hueMin: number,
  hueMax: number,
  satMin: number,
  satMax: number,
  lMin: number,
  lMax: number,
): string {
  const h = hueMin + Math.random() * (hueMax - hueMin);
  const s = (satMin + Math.random() * (satMax - satMin)) / 100;
  const l = (lMin + Math.random() * (lMax - lMin)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

const GUIDED_HINTS: Record<AppSection, string> = {
  gallery:
    'Passo 1: Scegli uno dei 13 personaggi di Terrarkana (Protagonisti, Gioco principale o Preludio). Usa Modello 3D, Modifica, PNG o JPG.',
  generate:
    'Passo 2: Scrivi una descrizione in italiano (es. Nira, Eldrin, Viandante Grigio, Tessa) e premi Genera in 3D in locale.',
  customize:
    'Passo 3: Cambia abito, acconciatura, cappello, occhiali, barba (solo Eldrin, Nereo, Pelagio, Ermete), colori, vestizione e altezza.',
  animate:
    'Passo 4: Testa tutte le 6 animazioni standardizzate (Idle, Walk, Run, Talk, Greeting, Turn) pronte per Terrarkana.',
  export:
    'Passo 5: Esporta un singolo GLB verificato oppure il pacchetto ZIP completo con tutti i 13 personaggi in cartelle individuali.',
  settings:
    'Impostazioni: Regola luce, sfondo, inquadrature e ispezione qualità. Ottimizzato per schede grafiche integrate.',
};

export default function App() {
  const viewportRef = useRef<StudioViewportHandle>(null);
  const rootRef = useRef<HTMLElement>(null);

  const [customizations, setCustomizations] = useState<Record<string, CharacterCustomization>>(
    () => buildInitialCustomizations(),
  );
  const [snapshots, setSnapshots] = useState<SavedCharacterSnapshot[]>(() => loadInitialSnapshots());
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  const [selectedId, setSelectedId] = useState<string>(TERRARKANA_CHARACTERS[0].id);
  const [activeSection, setActiveSection] = useState<AppSection>('gallery');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 900 || window.innerHeight <= 540;
  });
  const [guidedMode, setGuidedMode] = useState(true);
  const [aspect16x9, setAspect16x9] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageBounds, setStageBounds] = useState<{
    frameW: number;
    frameH: number;
    logicalW: number;
    logicalH: number;
    scale: number;
  }>({
    frameW: 0,
    frameH: 0,
    logicalW: 1024,
    logicalH: 576,
    scale: 1,
  });
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('shaded');
  const [qualityReport, setQualityReport] = useState<QualityCheckReport | null>(null);

  const [animationId, setAnimationId] = useState<AnimationId>('idle');
  const [isPlaying, setIsPlaying] = useState(true);
  const [animationSpeed, setAnimationSpeed] = useState(1.0);
  const [turntable, setTurntable] = useState(false);

  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>('studio');
  const [lightIntensity, setLightIntensity] = useState(1.0);
  const [backgroundPreset, setBackgroundPreset] = useState<BackgroundPresetId>('obsidian');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('full');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [showPedestal, setShowPedestal] = useState(true);

  const [textPrompt, setTextPrompt] = useState(
    'Nira giovane esploratrice, capelli castani legati indietro, mantello verde corto, tunica blu.',
  );
  const [recognizedTraits, setRecognizedTraits] = useState<string[]>([]);

  const [meshStats, setMeshStats] = useState<MeshStats>({
    triangles: 0,
    vertices: 0,
    meshes: 0,
    nodes: 0,
  });

  const wasPortraitRef = useRef<boolean>(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const computeBounds = () => {
      const cs = window.getComputedStyle(el);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const availW = Math.max(0, el.clientWidth - padX);
      const availH = Math.max(0, el.clientHeight - padY);
      if (availW <= 0 || availH <= 0) return;

      const targetRatio = 16 / 9;
      let frameW = availW;
      let frameH = frameW / targetRatio;
      if (frameH > availH) {
        frameH = availH;
        frameW = frameH * targetRatio;
      }

      const baseW = 1024;
      const baseH = 576;
      if (frameW < baseW) {
        setStageBounds({
          frameW: Math.floor(frameW),
          frameH: Math.floor(frameH),
          logicalW: baseW,
          logicalH: baseH,
          scale: frameW / baseW,
        });
      } else {
        setStageBounds({
          frameW: Math.floor(frameW),
          frameH: Math.floor(frameH),
          logicalW: Math.floor(frameW),
          logicalH: Math.floor(frameH),
          scale: 1,
        });
      }
    };

    const handleCompactViewport = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      if (wasPortraitRef.current && !isPortrait) {
        setAspect16x9(true);
      }
      wasPortraitRef.current = isPortrait;
      computeBounds();
      if (window.innerHeight <= 500 && !aspect16x9) {
        setDockCollapsed(true);
      }
    };

    computeBounds();
    const ro = new ResizeObserver(computeBounds);
    ro.observe(el);
    window.addEventListener('orientationchange', handleCompactViewport);
    window.addEventListener('resize', handleCompactViewport);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', handleCompactViewport);
      window.removeEventListener('resize', handleCompactViewport);
    };
  }, [aspect16x9]);
  const [portraitSize, setPortraitSize] = useState<PortraitResolution>(512);
  const [regeneratingPortraitId, setRegeneratingPortraitId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingCardId, setExportingCardId] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [lastVerification, setLastVerification] = useState<GLBVerificationResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Conferma',
    onConfirm: () => {},
  });

  const selectedProfile = useMemo(
    () => TERRARKANA_CHARACTERS.find((c) => c.id === selectedId) ?? TERRARKANA_CHARACTERS[0],
    [selectedId],
  );
  const selectedCustomization = customizations[selectedProfile.id];

  const savedCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const snap of snapshots) {
      map[snap.characterId] = (map[snap.characterId] ?? 0) + 1;
    }
    return map;
  }, [snapshots]);

  // Persist customizations & snapshots locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(customizations));
    } catch {
      // Storage unavailable
    }
  }, [customizations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
    } catch {
      // Storage unavailable
    }
  }, [snapshots]);

  const portraitSignaturesRef = useRef<Record<string, string>>({});
  const initialPortraitsRenderedRef = useRef(false);

  // Generate real 3D transparent 512×512 portraits for all 13 characters on mount (single offscreen context)
  useEffect(() => {
    const id = window.setTimeout(() => {
      const rendered = renderAllCharacterPortraits(TERRARKANA_CHARACTERS, customizations, 512);
      for (const p of TERRARKANA_CHARACTERS) {
        portraitSignaturesRef.current[p.id] = JSON.stringify(customizations[p.id]);
      }
      initialPortraitsRenderedRef.current = true;
      setThumbnails(rendered);
    }, 60);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshThumbnail = useCallback(
    (charId: string, nextCust: CharacterCustomization) => {
      const profile = TERRARKANA_CHARACTERS.find((c) => c.id === charId);
      if (!profile) return;
      const url = renderCharacterPortraitDataURL(profile, nextCust, { size: 512 });
      if (url) {
        portraitSignaturesRef.current[charId] = JSON.stringify(nextCust);
        setThumbnails((prev) => ({ ...prev, [charId]: url }));
      }
    },
    [],
  );

  // Auto-regenerate the 2D portrait whenever a character's 3D customization changes
  const activeCustomizationSignature = useMemo(
    () => JSON.stringify(selectedCustomization),
    [selectedCustomization],
  );

  useEffect(() => {
    if (!initialPortraitsRenderedRef.current) return;
    if (portraitSignaturesRef.current[selectedId] === activeCustomizationSignature) return;

    const timer = window.setTimeout(() => {
      setRegeneratingPortraitId(selectedId);
      try {
        refreshThumbnail(selectedId, selectedCustomization);
      } finally {
        setRegeneratingPortraitId((cur) => (cur === selectedId ? null : cur));
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [activeCustomizationSignature, refreshThumbnail, selectedCustomization, selectedId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (viewMode !== 'grid' && e.key === 'ArrowRight') {
        const idx = TERRARKANA_CHARACTERS.findIndex((c) => c.id === selectedId);
        setSelectedId(TERRARKANA_CHARACTERS[(idx + 1) % TERRARKANA_CHARACTERS.length].id);
      } else if (viewMode !== 'grid' && e.key === 'ArrowLeft') {
        const idx = TERRARKANA_CHARACTERS.findIndex((c) => c.id === selectedId);
        setSelectedId(
          TERRARKANA_CHARACTERS[
            (idx - 1 + TERRARKANA_CHARACTERS.length) % TERRARKANA_CHARACTERS.length
          ].id,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, viewMode]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      const orientation = (
        screen as Screen & {
          orientation?: { lock?: (mode: string) => Promise<void>; unlock?: () => void };
        }
      ).orientation;
      if (document.fullscreenElement) {
        orientation?.unlock?.();
        await document.exitFullscreen();
      } else {
        setAspect16x9(true);
        const el = rootRef.current ?? document.documentElement;
        await el.requestFullscreen();
        orientation?.lock?.('landscape')?.catch(() => {});
      }
    } catch {
      // Fullscreen unavailable in restricted iframe
    }
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3400);
  }, []);

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    setDockCollapsed(false);
    if (section === 'gallery') {
      setViewMode('grid');
    } else if (viewMode === 'grid') {
      setViewMode('single');
      setCameraPreset('full');
      setCameraTrigger((n) => n + 1);
    }
  };

  const handleStepCharacter = (delta: number) => {
    const idx = TERRARKANA_CHARACTERS.findIndex((c) => c.id === selectedId);
    const nextIdx = (idx + delta + TERRARKANA_CHARACTERS.length) % TERRARKANA_CHARACTERS.length;
    setSelectedId(TERRARKANA_CHARACTERS[nextIdx].id);
  };

  const handleUpdatePalette = (key: keyof CharacterPalette, color: string) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        palette: {
          ...prev[selectedId].palette,
          [key]: color,
        },
      },
    }));
  };

  const handleUpdateCustomName = (name: string) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        customName: name.slice(0, 32),
      },
    }));
  };

  const handleSetHoodWorn = (worn: boolean) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        headwear: worn ? 'deep_hood' : 'none',
        showHeadwear: worn,
      },
    }));
  };

  const selectedIsHooded = isHoodWorn(selectedCustomization);
  const selectedDisplayName =
    selectedCustomization.customName?.trim() ||
    (selectedProfile.id === 'viandante_grigio' && !selectedIsHooded
      ? 'Aurel'
      : selectedProfile.name);

  const handleUpdatePart = <
    K extends 'hairStyle' | 'headwear' | 'outfit' | 'cloak' | 'prop' | 'beard',
  >(
    key: K,
    value: CharacterCustomization[K],
  ) => {
    const profile = TERRARKANA_CHARACTERS.find((c) => c.id === selectedId);
    setCustomizations((prev) => {
      const next = { ...prev[selectedId], [key]: value };
      if (key === 'cloak') next.showCloak = value !== 'none';
      if (key === 'prop') next.showProp = value !== 'none';
      if (key === 'headwear') {
        next.showHeadwear = value !== 'none';
        if (value === 'round_glasses') next.showGlasses = true;
      }
      if (profile && !canCharacterHaveBeard(profile)) {
        next.beard = 'none';
      }
      return { ...prev, [selectedId]: next };
    });
  };

  const handleUpdateQuality = (level: QualityLevel) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        qualityLevel: level,
      },
    }));
  };

  const handleUpdateRevision = (revision: ModelRevision) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        modelRevision: revision,
      },
    }));
  };

  const handleUpdateProportion = (key: 'height' | 'build' | 'headScale', value: number) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        proportions: {
          ...prev[selectedId].proportions,
          [key]: value,
        },
      },
    }));
  };

  const handleToggleOption = (
    key: 'showCloak' | 'showProp' | 'showHeadwear' | 'showGlasses' | 'flatShading' | 'wireframe',
  ) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        [key]: !prev[selectedId][key],
      },
    }));
  };

  const handleUpdateDressingLayer = (key: keyof DressingConfig, mode: LayerMode) => {
    setCustomizations((prev) => {
      const current = prev[selectedId];
      return {
        ...prev,
        [selectedId]: {
          ...current,
          dressingConfig: {
            satchelLayerMode: current.dressingConfig?.satchelLayerMode ?? 'over_cloak',
            backpackLayerMode: current.dressingConfig?.backpackLayerMode ?? 'over_cloak',
            scrollTubeLayerMode: current.dressingConfig?.scrollTubeLayerMode ?? 'over_cloak',
            ...current.dressingConfig,
            [key]: mode,
          },
        },
      };
    });
  };

  const handleUpdateDressingConfig = (patch: Partial<DressingConfig>) => {
    setCustomizations((prev) => {
      const current = prev[selectedId];
      return {
        ...prev,
        [selectedId]: {
          ...current,
          dressingConfig: {
            satchelLayerMode: current.dressingConfig?.satchelLayerMode ?? 'over_cloak',
            backpackLayerMode: current.dressingConfig?.backpackLayerMode ?? 'over_cloak',
            scrollTubeLayerMode: current.dressingConfig?.scrollTubeLayerMode ?? 'over_cloak',
            ...current.dressingConfig,
            ...patch,
          },
        },
      };
    });
  };

  const handleUpdateAccessoryTransform = (
    accessoryId: string,
    patch: Partial<AccessoryTransform>,
  ) => {
    setCustomizations((prev) => {
      const current = prev[selectedId];
      const existing = current.accessoryTransforms?.[accessoryId] ?? {
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scale: 1,
      };
      return {
        ...prev,
        [selectedId]: {
          ...current,
          accessoryTransforms: {
            ...(current.accessoryTransforms ?? {}),
            [accessoryId]: { ...existing, ...patch },
          },
        },
      };
    });
  };

  const handleResetAccessoryTransform = (accessoryId: string) => {
    setCustomizations((prev) => {
      const current = prev[selectedId];
      const next = { ...(current.accessoryTransforms ?? {}) };
      delete next[accessoryId];
      return {
        ...prev,
        [selectedId]: {
          ...current,
          accessoryTransforms: next,
        },
      };
    });
  };

  const applyVariantColors = (charId: string) => {
    const primaryHue = Math.random() * 360;
    const accentHue = (primaryHue + 135 + Math.random() * 60) % 360;
    setCustomizations((prev) => {
      const nextCust: CharacterCustomization = {
        ...prev[charId],
        palette: {
          ...prev[charId].palette,
          primary: randomHexHSL(primaryHue - 10, primaryHue + 10, 32, 60, 24, 46),
          secondary: randomHexHSL(25, 48, 22, 42, 70, 86),
          accent: randomHexHSL(accentHue - 10, accentHue + 10, 38, 65, 32, 52),
          hair: randomHexHSL(16, 42, 20, 58, 14, 48),
          metal: randomHexHSL(34, 48, 45, 76, 54, 72),
        },
      };
      window.setTimeout(() => refreshThumbnail(charId, nextCust), 40);
      return { ...prev, [charId]: nextCust };
    });
  };

  const handleRegeneratePortrait = useCallback(
    (charId: string) => {
      const profile = TERRARKANA_CHARACTERS.find((c) => c.id === charId);
      if (!profile) return;
      setRegeneratingPortraitId(charId);
      window.setTimeout(() => {
        try {
          refreshThumbnail(charId, customizations[charId]);
          showToast(`Ritratto 2D di ${profile.name} rigenerato dal modello 3D.`);
        } finally {
          setRegeneratingPortraitId((cur) => (cur === charId ? null : cur));
        }
      }, 20);
    },
    [customizations, refreshThumbnail, showToast],
  );

  const handleExportPortraitPNG = useCallback(
    (charId: string, size: PortraitResolution = portraitSize) => {
      const profile = TERRARKANA_CHARACTERS.find((c) => c.id === charId);
      if (!profile) return;
      const url = renderCharacterPortraitDataURL(profile, customizations[charId], { size });
      if (url) {
        downloadPortraitDataURL(url, `${profile.id}.png`);
        if (size === 512) {
          portraitSignaturesRef.current[charId] = JSON.stringify(customizations[charId]);
          setThumbnails((prev) => ({ ...prev, [charId]: url }));
        }
        showToast(`Ritratto trasparente ${size}×${size} PNG di ${profile.name} esportato.`);
      } else {
        showToast(`Impossibile renderizzare il ritratto di ${profile.name}.`);
      }
    },
    [customizations, portraitSize, showToast],
  );

  const handleExportPortraitJPG = useCallback(
    async (charId: string) => {
      const profile = TERRARKANA_CHARACTERS.find((c) => c.id === charId);
      if (!profile) return;
      const ok = await downloadFantasyPortraitJPG(profile.id, profile.index);
      showToast(
        ok
          ? `Ritratto JPEG 2D fantasy di ${profile.name} scaricato.`
          : `Ritratto 2D fantasy non ancora disponibile per ${profile.name}.`,
      );
    },
    [showToast],
  );

  const handleSaveSnapshot = () => {
    const performSave = () => {
      const snap: SavedCharacterSnapshot = {
        id: `${selectedId}_${Date.now()}`,
        characterId: selectedId,
        label: `${selectedProfile.name} · v${(savedCounts[selectedId] ?? 0) + 1}`,
        savedAt: new Date().toISOString(),
        customization: JSON.parse(JSON.stringify(selectedCustomization)),
      };
      setSnapshots((prev) => [snap, ...prev]);
      refreshThumbnail(selectedId, selectedCustomization);
      showToast(`Versione salvata localmente per ${selectedProfile.name}.`);
    };

    if ((savedCounts[selectedId] ?? 0) > 0) {
      setConfirmState({
        open: true,
        title: `Salvare nuova versione di ${selectedProfile.name}?`,
        description: `Esistono già ${savedCounts[selectedId]} versioni salvate per ${selectedProfile.name}. Vuoi aggiungere una nuova istantanea locale?`,
        confirmLabel: 'Salva versione',
        onConfirm: () => {
          setConfirmState((s) => ({ ...s, open: false }));
          performSave();
        },
      });
    } else {
      performSave();
    }
  };

  const handleResetCharacter = () => {
    setConfirmState({
      open: true,
      title: `Ripristinare ${selectedProfile.name}?`,
      description:
        'Le personalizzazioni correnti verranno sostituite dai parametri originali predefiniti di Terrarkana.',
      confirmLabel: 'Ripristina originale',
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        const restored = createDefaultCustomization(selectedProfile);
        setCustomizations((prev) => ({ ...prev, [selectedId]: restored }));
        window.setTimeout(() => refreshThumbnail(selectedId, restored), 40);
        showToast(`Aspetto originale di ${selectedProfile.name} ripristinato.`);
      },
    });
  };

  const handleApplyTextPrompt = () => {
    const parsed = parseItalianDescription(textPrompt, selectedProfile);
    setRecognizedTraits(parsed.recognized);
    setSelectedId(parsed.baseProfile.id);
    setCustomizations((prev) => ({
      ...prev,
      [parsed.baseProfile.id]: parsed.customization,
    }));
    setViewMode('single');
    setCameraPreset('full');
    setCameraTrigger((n) => n + 1);
    window.setTimeout(() => refreshThumbnail(parsed.baseProfile.id, parsed.customization), 60);
    showToast(`Generato da testo su base ${parsed.baseProfile.name}.`);
  };

  const handleSelectCamera = (id: CameraPresetId) => {
    if (id === 'gallery') {
      setViewMode('lineup');
      setCameraPreset('gallery');
    } else {
      setViewMode('single');
      setCameraPreset(id);
    }
    setCameraTrigger((n) => n + 1);
  };

  const handleExportSingleGLB = async (withAnimations: boolean) => {
    if (exporting) return;
    setExporting(true);
    try {
      let report: GLBVerificationResult | null = null;
      if (viewportRef.current && viewMode !== 'grid') {
        report = await viewportRef.current.exportSingleGLB(withAnimations);
      } else {
        const temp = buildCharacterModel(selectedProfile, selectedCustomization, 2);
        try {
          report = await exportVerifiedSingleGLB(
            temp.root,
            `${selectedProfile.id}.glb`,
            withAnimations ? Object.values(temp.clips) : [],
          );
        } finally {
          temp.dispose();
        }
      }
      if (report) {
        setLastVerification(report);
        showToast(
          report.valid
            ? `${selectedProfile.name} esportato e verificato (${(report.bytes / 1024).toFixed(0)} KB).`
            : report.message,
        );
      }
    } catch {
      showToast('Errore durante la generazione o verifica del GLB.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCardGLB = async (charId: string) => {
    const profile = TERRARKANA_CHARACTERS.find((c) => c.id === charId);
    if (!profile || exportingCardId) return;
    setExportingCardId(charId);
    const temp = buildCharacterModel(profile, customizations[charId], 2);
    try {
      const report = await exportVerifiedSingleGLB(
        temp.root,
        `${profile.id}.glb`,
        Object.values(temp.clips),
      );
      setLastVerification(report);
      showToast(
        report.valid
          ? `${profile.name}.glb verificato e scaricato.`
          : report.message,
      );
    } catch {
      showToast(`Errore esportazione GLB di ${profile.name}.`);
    } finally {
      temp.dispose();
      setExportingCardId(null);
    }
  };

  const handleExportZIP = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const reports = await exportAllCharactersZIP(
        TERRARKANA_CHARACTERS,
        customizations,
        (cur, total, name) => setZipProgress(`ZIP ${cur}/${total}: ${name}`),
        portraitSize,
      );
      const validCount = reports.filter((r) => r.valid).length;
      if (reports[0]) setLastVerification(reports[0]);
      showToast(
        `Pacchetto ZIP (${portraitSize}px) completato: ${validCount}/${reports.length} GLB e ritratti verificati.`,
      );
    } catch {
      showToast('Errore durante la creazione del pacchetto ZIP.');
    } finally {
      setZipProgress(null);
      setExporting(false);
    }
  };

  const handleExportLineupGLB = async () => {
    if (!viewportRef.current || exporting) return;
    setExporting(true);
    try {
      const report = await viewportRef.current.exportGalleryGLB();
      if (report) {
        setLastVerification(report);
        showToast(
          report.valid
            ? `Scena 13 personaggi esportata (${(report.bytes / 1024).toFixed(0)} KB).`
            : report.message,
        );
      }
    } catch {
      showToast('Errore esportazione scena GLB.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPNG = () => {
    if (viewMode === 'grid') {
      handleExportPortraitPNG(selectedProfile.id, portraitSize);
      return;
    }
    viewportRef.current?.exportPNG();
    showToast('Vista 3D PNG salvata in locale.');
  };

  const handleExportJSON = () => {
    exportCharacterJSON(selectedProfile, selectedCustomization, portraitSize);
    showToast(`File character-info.json di ${selectedDisplayName} scaricato.`);
  };

  const isScaled16x9 = aspect16x9 && stageBounds.frameW > 0 && stageBounds.scale !== 1;

  return (
    <main
      ref={rootRef}
      className="flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#0a0d12]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
      }}
    >
      <div
        className={`relative shrink-0 overflow-hidden ${
          aspect16x9 ? 'shadow-[0_0_80px_rgba(0,0,0,0.75)]' : 'h-full w-full'
        }`}
        style={
          aspect16x9 && stageBounds.frameW > 0
            ? {
                width: `${stageBounds.frameW}px`,
                height: `${stageBounds.frameH}px`,
              }
            : undefined
        }
      >
        <div
          className="relative overflow-hidden bg-[#11151c]"
          style={
            isScaled16x9
              ? {
                  width: `${stageBounds.logicalW}px`,
                  height: `${stageBounds.logicalH}px`,
                  transform: `scale(${stageBounds.scale})`,
                  transformOrigin: 'top left',
                }
              : {
                  width: '100%',
                  height: '100%',
                }
          }
        >
        <TopBar
          activeSection={activeSection}
          exporting={exporting}
          aspect16x9={aspect16x9}
          isFullscreen={isFullscreen}
          onNavigate={handleNavigate}
          onToggleAspect16x9={() => setAspect16x9((v) => !v)}
          onToggleFullscreen={handleToggleFullscreen}
          onQuickExportGLB={() => handleExportSingleGLB(true)}
        />

        {/* Primary Workspace: Initial 13-Card Gallery Grid OR Live 3D Viewer */}
        {viewMode === 'grid' ? (
          <GalleryGrid
            characters={TERRARKANA_CHARACTERS}
            customizations={customizations}
            thumbnails={thumbnails}
            selectedId={selectedId}
            savedCounts={savedCounts}
            exportingId={exportingCardId}
            regeneratingId={regeneratingPortraitId}
            portraitSize={portraitSize}
            onChangePortraitSize={setPortraitSize}
            onView={(id) => {
              setSelectedId(id);
              setViewMode('single');
              setActiveSection('animate');
              setCameraPreset('full');
              setCameraTrigger((n) => n + 1);
            }}
            onEdit={(id) => {
              setSelectedId(id);
              setViewMode('single');
              setActiveSection('customize');
              setCameraPreset('full');
              setCameraTrigger((n) => n + 1);
            }}
            onRegeneratePortrait={handleRegeneratePortrait}
            onExportPortraitPNG={(id) => handleExportPortraitPNG(id, portraitSize)}
            onExportPortraitJPG={(id) => void handleExportPortraitJPG(id)}
            onExportGLB={handleExportCardGLB}
            onOpenLineup={() => {
              setViewMode('lineup');
              setCameraPreset('gallery');
              setCameraTrigger((n) => n + 1);
            }}
          />
        ) : (
          <div className="h-full w-full pt-12 sm:pt-14">
            <StudioViewport
              ref={viewportRef}
              characters={TERRARKANA_CHARACTERS}
              selectedId={selectedId}
              customizations={customizations}
              viewMode={viewMode}
              animationId={animationId}
              isPlaying={isPlaying}
              animationSpeed={animationSpeed}
              turntable={turntable}
              lightingPreset={lightingPreset}
              lightIntensity={lightIntensity}
              backgroundPreset={backgroundPreset}
              cameraPreset={cameraPreset}
              cameraTrigger={cameraTrigger}
              showPedestal={showPedestal}
              inspectionMode={inspectionMode}
              onSelectCharacter={(id) => setSelectedId(id)}
              onSwitchToSingle={() => {
                setViewMode('single');
                setCameraPreset('full');
                setCameraTrigger((n) => n + 1);
              }}
              onStatsChange={setMeshStats}
              onQualityReportChange={setQualityReport}
            />
          </div>
        )}

        {/* Minimal Top-Left Character Readout in 3D modes */}
        {viewMode !== 'grid' && !dockCollapsed && (
          <aside className="pointer-events-none absolute left-3 top-14 sm:left-6 sm:top-20 z-10 max-w-[60%] sm:max-w-sm">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-[#c7cdd8]">
              <span className="text-[#d4a259] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {String(selectedProfile.index).padStart(2, '0')} / {TERRARKANA_CHARACTERS.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {selectedProfile.category === 'protagonisti'
                  ? 'Protagonista'
                  : selectedProfile.category === 'preludio'
                    ? 'Preludio'
                    : 'Gioco principale'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                h {selectedCustomization.proportions.height.toFixed(2)}
              </span>
            </div>
            <h1
              className="mt-0.5 sm:mt-1 text-xl sm:text-4xl [@media(max-height:500px)]:text-lg font-semibold tracking-tight text-[#f2efe9]"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              title={
                selectedCustomization.customName?.trim()
                  ? `Nome originale: ${selectedProfile.name}`
                  : undefined
              }
            >
              {selectedDisplayName}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#d4a259]">{selectedProfile.role}</p>
            <p className="mt-2 hidden sm:block [@media(max-height:500px)]:hidden text-xs leading-relaxed text-[#b8bfcc]">
              {selectedProfile.description}
            </p>
            <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStepCharacter(-1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#151a23]/92 text-[#d8d3c8] hover:border-[#d4a259]/70 cursor-pointer"
                aria-label="Personaggio precedente"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepCharacter(1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#151a23]/92 text-[#d8d3c8] hover:border-[#d4a259]/70 cursor-pointer"
                aria-label="Personaggio successivo"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedProfile.id === 'viandante_grigio' && (
                <button
                  type="button"
                  onClick={() => handleSetHoodWorn(!selectedIsHooded)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d4a259]/55 bg-[#151a23]/92 px-2.5 text-[11px] font-medium text-[#f0cf91] hover:bg-[#d4a259]/18 cursor-pointer whitespace-nowrap"
                  title="Stesso personaggio, stesso abito e stesse scelte: attiva o togli solo il cappuccio"
                >
                  <span>
                    {selectedIsHooded ? 'Togli cappuccio → Aurel' : 'Metti cappuccio → Viandante'}
                  </span>
                </button>
              )}
            </div>
          </aside>
        )}

        {/* Subtle Top-Right Geometry Spec + Quality Indicator + Guided Hint */}
        {viewMode !== 'grid' && !dockCollapsed && (
          <div
            className="pointer-events-none absolute right-6 top-20 z-10 hidden sm:flex items-center gap-3 text-xs text-[#9ca5b5] tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span>{meshStats.triangles.toLocaleString('it-IT')} tri</span>
            <span aria-hidden="true">·</span>
            <span>{selectedCustomization.qualityLevel.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedCustomization.modelRevision}</span>
            {qualityReport && (
              <>
                <span aria-hidden="true">·</span>
                <span className={qualityReport.allPassed ? 'text-[#8fd99c]' : 'text-[#e59b6d]'}>
                  {qualityReport.allPassed ? 'CQ OK' : 'CQ !'}
                </span>
              </>
            )}
          </div>
        )}

        {guidedMode && !dockCollapsed && viewMode !== 'grid' && (
          <div className="pointer-events-none absolute right-6 top-28 z-10 hidden lg:block max-w-xs rounded-lg border border-white/10 bg-[#151a23]/92 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#c7cdd8]">
            {GUIDED_HINTS[activeSection]}
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none absolute left-1/2 top-16 z-40 -translate-x-1/2 rounded-lg border border-[#d4a259]/45 bg-[#161b24] px-4 py-2 text-xs font-medium text-[#f2efe9] shadow-xl"
          >
            {toast}
          </div>
        )}

        <ControlDock
          collapsed={dockCollapsed}
          isScaled16x9={isScaled16x9}
          onToggleCollapse={() => setDockCollapsed((p) => !p)}
          activeSection={activeSection}
          onChangeSection={handleNavigate}
          characters={TERRARKANA_CHARACTERS}
          customizations={customizations}
          selectedProfile={selectedProfile}
          customization={selectedCustomization}
          viewMode={viewMode}
          animationId={animationId}
          isPlaying={isPlaying}
          animationSpeed={animationSpeed}
          turntable={turntable}
          lightingPreset={lightingPreset}
          lightIntensity={lightIntensity}
          backgroundPreset={backgroundPreset}
          cameraPreset={cameraPreset}
          showPedestal={showPedestal}
          inspectionMode={inspectionMode}
          qualityReport={qualityReport}
          guidedMode={guidedMode}
          exporting={exporting}
          zipProgress={zipProgress}
          lastVerification={lastVerification}
          textPrompt={textPrompt}
          recognizedTraits={recognizedTraits}
          onChangeTextPrompt={setTextPrompt}
          onApplyTextPrompt={handleApplyTextPrompt}
          onSelectCharacter={(id) => {
            setSelectedId(id);
            if (viewMode === 'grid') setViewMode('single');
          }}
          onChangeViewMode={(mode) => {
            setViewMode(mode);
            if (mode === 'lineup') {
              setCameraPreset('gallery');
              setCameraTrigger((n) => n + 1);
            } else if (mode === 'single') {
              setCameraPreset('full');
              setCameraTrigger((n) => n + 1);
            }
          }}
          onChangeAnimation={setAnimationId}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onChangeSpeed={setAnimationSpeed}
          onToggleTurntable={() => setTurntable((t) => !t)}
          onUpdatePalette={handleUpdatePalette}
          onUpdateCustomName={handleUpdateCustomName}
          onSetHoodWorn={handleSetHoodWorn}
          onUpdatePart={handleUpdatePart}
          onUpdateProportion={handleUpdateProportion}
          onUpdateQuality={handleUpdateQuality}
          onUpdateRevision={handleUpdateRevision}
          onChangeInspectionMode={setInspectionMode}
          onToggleOption={handleToggleOption}
          onUpdateDressingLayer={handleUpdateDressingLayer}
          onUpdateDressingConfig={handleUpdateDressingConfig}
          onUpdateAccessoryTransform={handleUpdateAccessoryTransform}
          onResetAccessoryTransform={handleResetAccessoryTransform}
          onRecheckQuality={() => viewportRef.current?.recheckQuality()}
          onRandomize={() => applyVariantColors(selectedId)}
          onSaveVersion={handleSaveSnapshot}
          onResetCharacter={handleResetCharacter}
          onChangeLighting={setLightingPreset}
          onChangeLightIntensity={setLightIntensity}
          onChangeBackground={setBackgroundPreset}
          onSelectCamera={handleSelectCamera}
          onTogglePedestal={() => setShowPedestal((p) => !p)}
          onToggleGuidedMode={() => setGuidedMode((g) => !g)}
          portraitUrl={thumbnails[selectedProfile.id]}
          portraitSize={portraitSize}
          regeneratingPortrait={regeneratingPortraitId === selectedProfile.id}
          onChangePortraitSize={setPortraitSize}
          onRegeneratePortrait={() => handleRegeneratePortrait(selectedProfile.id)}
          onExportGLB={handleExportSingleGLB}
          onExportZIP={handleExportZIP}
          onExportLineupGLB={handleExportLineupGLB}
          onExportPNG={handleExportPNG}
          onExportPortraitPNG={(size) => handleExportPortraitPNG(selectedProfile.id, size)}
          onExportPortraitJPG={() => void handleExportPortraitJPG(selectedProfile.id)}
          onExportJSON={handleExportJSON}
        />

        <ConfirmModal
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
        />
        </div>
      </div>

      <RotateDeviceOverlay
        active={aspect16x9}
        onDisableAspect16x9={() => setAspect16x9(false)}
      />
    </main>
  );
}
