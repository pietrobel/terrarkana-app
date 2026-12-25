import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  AudioLines,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  GitCompare,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../../../studio-3d/src/components/ConfirmModal.tsx';
import { ControlDock } from '../../../studio-3d/src/components/ControlDock.tsx';
import { GalleryGrid } from '../../../studio-3d/src/components/GalleryGrid.tsx';
import {
  StudioViewport,
  type StudioViewportHandle,
} from '../../../studio-3d/src/components/StudioViewport.tsx';
import {
  TERRARKANA_CHARACTERS,
  canCharacterHaveBeard,
  createDefaultCustomization,
  isHoodWorn,
} from '../../../studio-3d/src/data/characters.ts';
import { downloadFantasyPortraitJPG } from '../../../studio-3d/src/data/fantasyPortraits.ts';
import { buildCharacterModel } from '../../../studio-3d/src/three/characterBuilder.ts';
import {
  exportAllCharactersZIP,
  exportCharacterJSON,
  exportVerifiedSingleGLB,
} from '../../../studio-3d/src/three/exporter.ts';
import {
  downloadPortraitDataURL,
  renderAllCharacterPortraits,
  renderCharacterPortraitDataURL,
  type PortraitBackground,
  type PortraitFraming,
  type PortraitResolution,
} from '../../../studio-3d/src/three/portraitRenderer.ts';
import { parseItalianDescription } from '../../../studio-3d/src/three/textParser.ts';
import type {
  AccessoryTransform,
  AnimationId,
  AppSection,
  BackgroundPresetId,
  CameraPresetId,
  CharacterCustomization,
  CharacterPalette,
  CharacterProfile,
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
} from '../../../studio-3d/src/types/character.ts';
import {
  STUDIO_UPDATED_EVENT,
  applyCharacterToGame,
  clearCharacterGameOverride,
  createCustomCharacterProfile,
  ensure3DPortraitsForIds,
  getAllCanonicalStudioIds,
  getAllStudioCharacters,
  getAppliedGamePortrait,
  getStoredPortraitStyle,
  loadAppliedGameIds,
  loadCustomCharacters,
  loadStored3DPortraits,
  loadStudioCustomizations,
  loadStudioSnapshots,
  notifyStudioUpdated,
  saveCustomCharacters,
  saveStored3DPortrait,
  saveStudioCustomizations,
  saveStudioSnapshots,
} from '../characterStudioBridge.ts';
import { hasCharacter3DModel } from '../modelRegistry.ts';
import {
  CHARACTER_VOICE_LIST,
  CHARACTER_VOICE_PROFILES,
  EDITABLE_VOICE_CHARACTERS,
  VOICE_PITCH_MAX,
  VOICE_PITCH_MIN,
  VOICE_PITCH_STEP,
  VOICE_RATE_MAX,
  VOICE_RATE_MIN,
  VOICE_RATE_STEP,
  clampVoicePitch,
  clampVoiceRate,
  findDuplicateVoiceCombinations,
  isLowVoiceSetting,
  resolveEffectiveVoiceProfile,
} from '../data/voices.ts';
import {
  assignVoicesToCharacters,
  getPrincipalVoiceStatus,
  getSortedItalianVoices,
  getVoiceKey,
  isHighQualityItalianVoice,
  previewItalianVoice,
  stopSpeech,
} from '../speech.ts';
import type { CharacterVoiceOverride, TerrarkanaSettings } from '../types.ts';

const GENERAL_VOICE_SAMPLE_TEXT =
  'Benvenuto in Terrarkana. Ogni luogo di Sommaterra custodisce un filo antico da risvegliare.';

function readAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    return window.speechSynthesis.getVoices() ?? [];
  } catch {
    return [];
  }
}

function normalizeDraftAssignments(raw?: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const char of EDITABLE_VOICE_CHARACTERS) {
    const val = raw[char.voiceId];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[char.voiceId] = val.trim();
    }
  }
  return out;
}

function normalizeDraftTuning(
  raw?: Record<string, CharacterVoiceOverride>
): Record<string, CharacterVoiceOverride> {
  const out: Record<string, CharacterVoiceOverride> = {};
  if (!raw) return out;
  for (const char of EDITABLE_VOICE_CHARACTERS) {
    const entry = raw[char.voiceId];
    if (!entry) continue;
    const base = CHARACTER_VOICE_PROFILES[char.voiceId];
    out[char.voiceId] = {
      pitch: clampVoicePitch(entry.pitch, base.pitch),
      rate: clampVoiceRate(entry.rate, base.rate),
    };
  }
  return out;
}

function findMatchingItalianVoiceKey(
  italianVoices: SpeechSynthesisVoice[],
  targetKey: string | undefined
): string | null {
  if (!targetKey) return null;
  const match = italianVoices.find(
    (v) => getVoiceKey(v) === targetKey || v.name === targetKey
  );
  return match ? getVoiceKey(match) : null;
}

interface CharacterCreatorModalProps {
  initialCharacterId?: string;
  initialMode?: 'studio' | 'voices';
  settings?: TerrarkanaSettings;
  onUpdateSettings?: (patch: Partial<TerrarkanaSettings>) => void;
  onClose: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'gallery', label: 'Galleria' },
  { id: 'generate', label: 'Genera' },
  { id: 'customize', label: 'Personalizza' },
  { id: 'animate', label: 'Animazioni' },
  { id: 'export', label: 'Esporta' },
];

export const CharacterCreatorModal: React.FC<CharacterCreatorModalProps> = ({
  initialCharacterId,
  initialMode = 'studio',
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const viewportRef = useRef<StudioViewportHandle>(null);

  const [customCharacters, setCustomCharacters] = useState<CharacterProfile[]>(() =>
    loadCustomCharacters()
  );
  const allCharacters = useMemo(
    () => [...TERRARKANA_CHARACTERS, ...customCharacters],
    [customCharacters]
  );

  const [customizations, setCustomizations] = useState<Record<string, CharacterCustomization>>(
    () => loadStudioCustomizations(getAllStudioCharacters())
  );
  const [snapshots, setSnapshots] = useState<SavedCharacterSnapshot[]>(() =>
    loadStudioSnapshots()
  );
  const [appliedGameIds, setAppliedGameIds] = useState<string[]>(() => loadAppliedGameIds());
  const [thumbnails, setThumbnails] = useState<Record<string, string>>(() =>
    loadStored3DPortraits()
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    const valid = getAllStudioCharacters();
    if (initialCharacterId && valid.some((c) => c.id === initialCharacterId)) {
      return initialCharacterId;
    }
    return TERRARKANA_CHARACTERS[0].id;
  });

  const [activeSection, setActiveSection] = useState<AppSection>('gallery');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [guidedMode, setGuidedMode] = useState<boolean>(true);
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('shaded');
  const [qualityReport, setQualityReport] = useState<QualityCheckReport | null>(null);

  const [animationId, setAnimationId] = useState<AnimationId>('idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animationSpeed, setAnimationSpeed] = useState<number>(1.0);
  const [turntable, setTurntable] = useState<boolean>(false);

  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>('studio');
  const [lightIntensity, setLightIntensity] = useState<number>(1.0);
  const [backgroundPreset, setBackgroundPreset] = useState<BackgroundPresetId>('obsidian');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('full');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [showPedestal, setShowPedestal] = useState<boolean>(true);

  const [textPrompt, setTextPrompt] = useState<string>(
    'Nira giovane esploratrice, capelli castani legati indietro, mantello verde corto, tunica blu.'
  );
  const [recognizedTraits, setRecognizedTraits] = useState<string[]>([]);
  const [, setMeshStats] = useState<MeshStats>({
    triangles: 0,
    vertices: 0,
    meshes: 0,
    nodes: 0,
  });

  const [portraitSize, setPortraitSize] = useState<PortraitResolution>(512);
  const [portraitFraming, setPortraitFraming] = useState<PortraitFraming>('portrait');
  const [portraitBg, setPortraitBg] = useState<PortraitBackground>('transparent');
  const [regeneratingPortraitId, setRegeneratingPortraitId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportingCardId, setExportingCardId] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [lastVerification, setLastVerification] = useState<GLBVerificationResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Nuove funzionalità di unificazione: creazione, confronto, risorse e voci integrate
  const [editorMode, setEditorMode] = useState<'studio' | 'voices'>(initialMode);
  const [showNewCharModal, setShowNewCharModal] = useState<boolean>(false);
  const [newCharName, setNewCharName] = useState<string>('');
  const [newCharRole, setNewCharRole] = useState<string>('Esploratore di Sommaterra');
  const [newCharTemplateId, setNewCharTemplateId] = useState<string>('nira');
  const [showComparePanel, setShowComparePanel] = useState<boolean>(false);
  const [showResourcesPanel, setShowResourcesPanel] = useState<boolean>(false);

  // Stato editor voci integrato
  const [rawVoices, setRawVoices] = useState<SpeechSynthesisVoice[]>(() => readAvailableVoices());
  const [voicePreviewFeedback, setVoicePreviewFeedback] = useState<string | null>(null);
  const [savedVoiceBaseline, setSavedVoiceBaseline] = useState<{
    assignments: Record<string, string>;
    tuning: Record<string, CharacterVoiceOverride>;
  }>(() => ({
    assignments: normalizeDraftAssignments(settings?.characterVoiceAssignments),
    tuning: normalizeDraftTuning(settings?.characterVoiceTuning),
  }));
  const [draftVoiceAssignments, setDraftVoiceAssignments] = useState<Record<string, string>>(() =>
    normalizeDraftAssignments(settings?.characterVoiceAssignments)
  );
  const [draftVoiceTuning, setDraftVoiceTuning] = useState<Record<string, CharacterVoiceOverride>>(
    () => normalizeDraftTuning(settings?.characterVoiceTuning)
  );
  const [showVoiceUnsavedDialog, setShowVoiceUnsavedDialog] = useState(false);
  const [pendingVoiceLeaveAction, setPendingVoiceLeaveAction] = useState<(() => void) | null>(null);
  const [showVoiceResetAllConfirm, setShowVoiceResetAllConfirm] = useState(false);
  const [voiceStudioRevision, setVoiceStudioRevision] = useState(0);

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
    () => allCharacters.find((c) => c.id === selectedId) ?? allCharacters[0],
    [allCharacters, selectedId]
  );

  const selectedCustomization = useMemo(
    () => customizations[selectedProfile.id] ?? createDefaultCustomization(selectedProfile),
    [customizations, selectedProfile]
  );

  const canonicalBaseline = useMemo(
    () => createDefaultCustomization(selectedProfile),
    [selectedProfile]
  );

  const savedCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const snap of snapshots) {
      map[snap.characterId] = (map[snap.characterId] ?? 0) + 1;
    }
    return map;
  }, [snapshots]);

  // Persistenza automatica condivisa con studio-3d e col gioco principale
  useEffect(() => {
    saveStudioCustomizations(customizations);
  }, [customizations]);

  useEffect(() => {
    saveStudioSnapshots(snapshots);
  }, [snapshots]);

  useEffect(() => {
    saveCustomCharacters(customCharacters);
  }, [customCharacters]);

  const portraitSignaturesRef = useRef<Record<string, string>>({});
  const initialRenderDoneRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((cur) => (cur === message ? null : cur));
    }, 3400);
  }, []);

  // Genera ritratti 3D reali per tutti i personaggi privi di cache all'avvio
  useEffect(() => {
    const id = window.setTimeout(() => {
      const missing = allCharacters.filter((c) => !thumbnails[c.id]);
      if (missing.length > 0) {
        const rendered = renderAllCharacterPortraits(missing, customizations, 512);
        if (Object.keys(rendered).length > 0) {
          setThumbnails((prev) => ({ ...prev, ...rendered }));
          for (const [cid, url] of Object.entries(rendered)) {
            portraitSignaturesRef.current[cid] = JSON.stringify(customizations[cid]);
            saveStored3DPortrait(cid, url);
          }
        }
      }
      for (const p of allCharacters) {
        if (!portraitSignaturesRef.current[p.id]) {
          portraitSignaturesRef.current[p.id] = JSON.stringify(customizations[p.id]);
        }
      }
      initialRenderDoneRef.current = true;
    }, 80);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshThumbnail = useCallback(
    (charId: string, nextCust: CharacterCustomization, size: PortraitResolution = 512) => {
      const profile = allCharacters.find((c) => c.id === charId);
      if (!profile) return null;
      const url = renderCharacterPortraitDataURL(profile, nextCust, {
        size,
        framing: 'portrait',
        background: 'transparent',
      });
      if (url) {
        portraitSignaturesRef.current[charId] = JSON.stringify(nextCust);
        setThumbnails((prev) => ({ ...prev, [charId]: url }));
        saveStored3DPortrait(charId, url);
      }
      return url;
    },
    [allCharacters]
  );

  // Auto-rigenera il ritratto 2D dal modello 3D quando la personalizzazione cambia
  const activeSignature = useMemo(
    () => JSON.stringify(selectedCustomization),
    [selectedCustomization]
  );

  useEffect(() => {
    if (!initialRenderDoneRef.current) return;
    if (portraitSignaturesRef.current[selectedId] === activeSignature) return;
    const timer = window.setTimeout(() => {
      setRegeneratingPortraitId(selectedId);
      try {
        refreshThumbnail(selectedId, selectedCustomization, 512);
      } finally {
        setRegeneratingPortraitId((cur) => (cur === selectedId ? null : cur));
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [activeSignature, refreshThumbnail, selectedCustomization, selectedId]);

  // Caricamento voci italiane e pulizia sintesi alla chiusura
  useEffect(() => {
    const refresh = () => setRawVoices(readAvailableVoices());
    refresh();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refresh);
      return () => {
        synth.removeEventListener('voiceschanged', refresh);
        stopSpeech();
      };
    }
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = refresh;
    return () => {
      synth.onvoiceschanged = prevHandler;
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    const maybeEnsure3D = () => {
      if (getStoredPortraitStyle() !== 'model_3d') return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        ensure3DPortraitsForIds(getAllCanonicalStudioIds(), 512);
      }, 100);
    };
    const onStudioUpdate = () => {
      setVoiceStudioRevision((v) => v + 1);
      maybeEnsure3D();
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    if (editorMode === 'voices') maybeEnsure3D();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    };
  }, [editorMode]);

  const italianVoices = useMemo(() => getSortedItalianVoices(rawVoices), [rawVoices]);
  const hasItalianVoices = italianVoices.length > 0;

  const effectiveVoiceAssignments = useMemo(
    () => assignVoicesToCharacters(rawVoices, CHARACTER_VOICE_LIST, draftVoiceAssignments),
    [rawVoices, draftVoiceAssignments]
  );

  const voiceStatus = useMemo(
    () => getPrincipalVoiceStatus(rawVoices, draftVoiceAssignments),
    [rawVoices, draftVoiceAssignments]
  );

  const duplicateVoiceGroups = useMemo(
    () => findDuplicateVoiceCombinations(draftVoiceTuning),
    [draftVoiceTuning]
  );

  const duplicateVoiceCharIds = useMemo(() => {
    const ids = new Set<string>();
    for (const group of duplicateVoiceGroups) {
      for (const id of group) ids.add(id);
    }
    return ids;
  }, [duplicateVoiceGroups]);

  const duplicateVoiceMessage = useMemo(() => {
    if (duplicateVoiceGroups.length === 0) return null;
    const labels = duplicateVoiceGroups.map((group) =>
      group
        .map((id) => EDITABLE_VOICE_CHARACTERS.find((c) => c.voiceId === id)?.name ?? id)
        .join(', ')
    );
    return `Combinazione di tono e velocità duplicata (${labels.join(
      ' · '
    )}). Ogni personaggio deve avere una combinazione diversa per salvare.`;
  }, [duplicateVoiceGroups]);

  const isVoiceDirty = useMemo(() => {
    for (const char of EDITABLE_VOICE_CHARACTERS) {
      const id = char.voiceId;
      const base = CHARACTER_VOICE_PROFILES[id];
      const savedVoice = savedVoiceBaseline.assignments[id] ?? '';
      const draftVoice = draftVoiceAssignments[id] ?? '';
      if (savedVoice !== draftVoice) return true;
      const savedEff = resolveEffectiveVoiceProfile(base, savedVoiceBaseline.tuning);
      const draftEff = resolveEffectiveVoiceProfile(base, draftVoiceTuning);
      if (savedEff.pitch !== draftEff.pitch || savedEff.rate !== draftEff.rate) {
        return true;
      }
    }
    return false;
  }, [savedVoiceBaseline, draftVoiceAssignments, draftVoiceTuning]);

  const commitVoiceSave = useCallback((): boolean => {
    if (duplicateVoiceGroups.length > 0) {
      setVoicePreviewFeedback(
        'Impossibile salvare: modifica le combinazioni duplicate di tono e velocità.'
      );
      return false;
    }
    const nextAssignments = normalizeDraftAssignments(draftVoiceAssignments);
    const nextTuning = normalizeDraftTuning(draftVoiceTuning);
    onUpdateSettings?.({
      characterVoiceAssignments: nextAssignments,
      characterVoiceTuning: nextTuning,
    });
    setSavedVoiceBaseline({
      assignments: nextAssignments,
      tuning: nextTuning,
    });
    setVoicePreviewFeedback('Impostazioni vocali salvate.');
    showToast('Impostazioni vocali salvate.');
    return true;
  }, [duplicateVoiceGroups.length, draftVoiceAssignments, draftVoiceTuning, onUpdateSettings, showToast]);

  const guardVoiceLeave = useCallback(
    (action: () => void) => {
      if (editorMode === 'voices' && hasItalianVoices && isVoiceDirty && onUpdateSettings) {
        setShowVoiceResetAllConfirm(false);
        setPendingVoiceLeaveAction(() => action);
        setShowVoiceUnsavedDialog(true);
        return;
      }
      stopSpeech();
      action();
    },
    [editorMode, hasItalianVoices, isVoiceDirty, onUpdateSettings]
  );

  const handleRequestClose = useCallback(() => {
    guardVoiceLeave(onClose);
  }, [guardVoiceLeave, onClose]);

  const handleSelectCharacterVoice = (voiceId: string, selectedVoiceKey: string) => {
    if (!hasItalianVoices) return;
    setDraftVoiceAssignments((prev) => ({
      ...prev,
      [voiceId]: selectedVoiceKey,
    }));
  };

  const handleVoicePitchChange = (voiceId: string, rawValue: number) => {
    if (!hasItalianVoices) return;
    const base = CHARACTER_VOICE_PROFILES[voiceId as keyof typeof CHARACTER_VOICE_PROFILES];
    if (!base) return;
    const clampedPitch = clampVoicePitch(rawValue, base.pitch);
    setDraftVoiceTuning((prev) => ({
      ...prev,
      [voiceId]: {
        pitch: clampedPitch,
        rate: clampVoiceRate(prev[voiceId]?.rate ?? base.rate, base.rate),
      },
    }));
  };

  const handleVoiceRateChange = (voiceId: string, rawValue: number) => {
    if (!hasItalianVoices) return;
    const base = CHARACTER_VOICE_PROFILES[voiceId as keyof typeof CHARACTER_VOICE_PROFILES];
    if (!base) return;
    const clampedRate = clampVoiceRate(rawValue, base.rate);
    setDraftVoiceTuning((prev) => ({
      ...prev,
      [voiceId]: {
        pitch: clampVoicePitch(prev[voiceId]?.pitch ?? base.pitch, base.pitch),
        rate: clampedRate,
      },
    }));
  };

  const handleResetCharacterVoice = (voiceId: string, name: string) => {
    if (!hasItalianVoices) return;
    stopSpeech();
    setDraftVoiceAssignments((prev) => {
      const next = { ...prev };
      delete next[voiceId];
      return next;
    });
    setDraftVoiceTuning((prev) => {
      const next = { ...prev };
      delete next[voiceId];
      return next;
    });
    setVoicePreviewFeedback(`${name} riportato ai valori predefiniti. Premi Salva per confermare.`);
  };

  const handleConfirmResetAllVoices = () => {
    if (!hasItalianVoices) return;
    stopSpeech();
    setDraftVoiceAssignments({});
    setDraftVoiceTuning({});
    setShowVoiceResetAllConfirm(false);
    setVoicePreviewFeedback('Tutti i personaggi riportati ai valori predefiniti. Premi Salva per confermare.');
  };

  const handlePreviewDeviceVoice = (voice: SpeechSynthesisVoice) => {
    if (!hasItalianVoices) return;
    const ok = previewItalianVoice(voice, GENERAL_VOICE_SAMPLE_TEXT, { pitch: 1.0, rate: 1.0 });
    setVoicePreviewFeedback(
      ok ? `Riproduzione di prova: ${voice.name}` : 'Riproduzione non disponibile su questo dispositivo.'
    );
  };

  const handlePreviewCharacterVoice = (
    voiceId: keyof typeof CHARACTER_VOICE_PROFILES,
    name: string,
    sampleLine: string
  ) => {
    if (!hasItalianVoices) return;
    const baseProfile = CHARACTER_VOICE_PROFILES[voiceId];
    const draftProfile = resolveEffectiveVoiceProfile(baseProfile, draftVoiceTuning);
    const assigned = effectiveVoiceAssignments.get(voiceId) ?? italianVoices[0] ?? null;
    if (!assigned) {
      setVoicePreviewFeedback('Nessuna voce italiana disponibile sul dispositivo: il gioco usa solo il testo.');
      return;
    }
    const ok = previewItalianVoice(assigned, sampleLine, draftProfile);
    setVoicePreviewFeedback(
      ok
        ? `Prova voce di ${name}: ${assigned.name} (tono ${draftProfile.pitch.toFixed(2)}, velocità ${draftProfile.rate.toFixed(2)})`
        : 'Riproduzione non disponibile su questo dispositivo.'
    );
  };

  // Chiudi con Escape solo se non ci sono sub-modali aperte
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showVoiceUnsavedDialog) {
          setShowVoiceUnsavedDialog(false);
          setPendingVoiceLeaveAction(null);
          return;
        }
        if (showVoiceResetAllConfirm) {
          setShowVoiceResetAllConfirm(false);
          return;
        }
        if (confirmState.open) {
          setConfirmState((s) => ({ ...s, open: false }));
          return;
        }
        if (showNewCharModal) {
          setShowNewCharModal(false);
          return;
        }
        if (showComparePanel) {
          setShowComparePanel(false);
          return;
        }
        if (showResourcesPanel) {
          setShowResourcesPanel(false);
          return;
        }
        handleRequestClose();
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.key === 'h' || e.key === 'H') && editorMode === 'studio') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmState.open,
    editorMode,
    handleRequestClose,
    showComparePanel,
    showNewCharModal,
    showResourcesPanel,
    showVoiceResetAllConfirm,
    showVoiceUnsavedDialog,
  ]);

  const handleNavigate = (section: AppSection) => {
    const doNavigate = () => {
      setEditorMode('studio');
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
    if (editorMode === 'voices') {
      guardVoiceLeave(doNavigate);
    } else {
      doNavigate();
    }
  };

  const handleStepCharacter = (delta: number) => {
    const idx = allCharacters.findIndex((c) => c.id === selectedId);
    const nextIdx = (idx + delta + allCharacters.length) % allCharacters.length;
    setSelectedId(allCharacters[nextIdx].id);
  };

  const handleUpdatePalette = (key: keyof CharacterPalette, color: string) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? createDefaultCustomization(selectedProfile)),
        palette: {
          ...(prev[selectedId]?.palette ?? selectedProfile.defaultPalette),
          [key]: color,
        },
      },
    }));
  };

  const handleUpdateCustomName = (name: string) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? createDefaultCustomization(selectedProfile)),
        customName: name.slice(0, 32),
      },
    }));
  };

  const handleSetHoodWorn = (worn: boolean) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? createDefaultCustomization(selectedProfile)),
        headwear: worn ? 'deep_hood' : 'none',
        showHeadwear: worn,
      },
    }));
  };

  const handleUpdatePart = <
    K extends 'hairStyle' | 'headwear' | 'outfit' | 'cloak' | 'prop' | 'beard',
  >(
    key: K,
    value: CharacterCustomization[K]
  ) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
      const next = { ...current, [key]: value };
      if (key === 'cloak') next.showCloak = value !== 'none';
      if (key === 'prop') next.showProp = value !== 'none';
      if (key === 'headwear') {
        next.showHeadwear = value !== 'none';
        if (value === 'round_glasses') next.showGlasses = true;
      }
      if (!canCharacterHaveBeard(selectedProfile)) {
        next.beard = 'none';
      }
      return { ...prev, [selectedId]: next };
    });
  };

  const handleUpdateQuality = (level: QualityLevel) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? createDefaultCustomization(selectedProfile)),
        qualityLevel: level,
      },
    }));
  };

  const handleUpdateRevision = (revision: ModelRevision) => {
    setCustomizations((prev) => ({
      ...prev,
      [selectedId]: {
        ...(prev[selectedId] ?? createDefaultCustomization(selectedProfile)),
        modelRevision: revision,
      },
    }));
  };

  const handleUpdateProportion = (key: 'height' | 'build' | 'headScale', value: number) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
      return {
        ...prev,
        [selectedId]: {
          ...current,
          proportions: { ...current.proportions, [key]: value },
        },
      };
    });
  };

  const handleToggleOption = (
    key: 'showCloak' | 'showProp' | 'showHeadwear' | 'showGlasses' | 'flatShading' | 'wireframe'
  ) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
      return { ...prev, [selectedId]: { ...current, [key]: !current[key] } };
    });
  };

  const handleUpdateDressingLayer = (key: keyof DressingConfig, mode: LayerMode) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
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
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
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
    patch: Partial<AccessoryTransform>
  ) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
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
            ...current.accessoryTransforms,
            [accessoryId]: { ...existing, ...patch },
          },
        },
      };
    });
  };

  const handleResetAccessoryTransform = (accessoryId: string) => {
    setCustomizations((prev) => {
      const current = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
      const nextTransforms = { ...(current.accessoryTransforms ?? {}) };
      delete nextTransforms[accessoryId];
      return {
        ...prev,
        [selectedId]: { ...current, accessoryTransforms: nextTransforms },
      };
    });
  };

  const handleApplyTextPrompt = () => {
    const parsed = parseItalianDescription(textPrompt, selectedProfile);
    const targetProfile = parsed.baseProfile ?? selectedProfile;
    const targetId = targetProfile.id;
    if (targetId !== selectedId) {
      setSelectedId(targetId);
    }

    setCustomizations((prev) => {
      const next: CharacterCustomization = {
        ...parsed.customization,
        palette: { ...parsed.customization.palette },
        proportions: { ...parsed.customization.proportions },
      };
      if (!canCharacterHaveBeard(targetProfile)) {
        next.beard = 'none';
      }
      return { ...prev, [targetId]: next };
    });

    setRecognizedTraits(parsed.recognized);
    setViewMode('single');
    setCameraPreset('full');
    setCameraTrigger((n) => n + 1);
    showToast(`Applicato a ${targetProfile.name} (${parsed.recognized.length} tratti)`);
  };

  const handleRandomize = () => {
    const paletteHues = ['#2c5a8f', '#234a38', '#8c3f2b', '#4d3d6b', '#575e68', '#b8822a'];
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    setCustomizations((prev) => {
      const cur = prev[selectedId] ?? createDefaultCustomization(selectedProfile);
      return {
        ...prev,
        [selectedId]: {
          ...cur,
          palette: {
            ...cur.palette,
            primary: pick(paletteHues),
            accent: pick(paletteHues),
          },
        },
      };
    });
    showToast(`Variante cromatica generata per ${selectedProfile.name}`);
  };

  const handleSaveVersion = () => {
    const snap: SavedCharacterSnapshot = {
      id: `${selectedId}_${Date.now()}`,
      characterId: selectedId,
      label: `${selectedProfile.name} · v${(savedCounts[selectedId] ?? 0) + 1}`,
      savedAt: new Date().toISOString(),
      customization: JSON.parse(JSON.stringify(selectedCustomization)),
    };
    setSnapshots((prev) => [snap, ...prev]);
    showToast(`Variante salvata: ${snap.label}`);
  };

  const handleResetCharacter = () => {
    setConfirmState({
      open: true,
      title: `Ripristinare ${selectedProfile.name}?`,
      description:
        'Tutte le modifiche verranno riportate alla configurazione canonica originale di Terrarkana.',
      confirmLabel: 'Ripristina originale',
      onConfirm: () => {
        const def = createDefaultCustomization(selectedProfile);
        setCustomizations((prev) => ({ ...prev, [selectedId]: def }));
        clearCharacterGameOverride(selectedId);
        setAppliedGameIds(loadAppliedGameIds());
        refreshThumbnail(selectedId, def, 512);
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`${selectedProfile.name} ripristinato ai valori originali.`);
      },
    });
  };

  const handleCreateCustomCharacter = () => {
    const trimmed = newCharName.trim();
    if (!trimmed) return;
    const created = createCustomCharacterProfile({
      name: trimmed,
      role: newCharRole.trim() || 'Personaggio personalizzato',
      baseTemplateId: newCharTemplateId,
    });
    setCustomCharacters((prev) => [...prev, created.profile]);
    setCustomizations((prev) => ({ ...prev, [created.profile.id]: created.customization }));
    setSelectedId(created.profile.id);
    setShowNewCharModal(false);
    setNewCharName('');
    setViewMode('single');
    setActiveSection('customize');
    refreshThumbnail(created.profile.id, created.customization, 512);
    showToast(`Nuovo personaggio creato: ${created.profile.name}`);
  };

  const handleDuplicateSelected = () => {
    const created = createCustomCharacterProfile({
      name: `${selectedProfile.name} (Variante)`,
      role: selectedProfile.role,
      baseTemplateId: selectedProfile.id,
      species: selectedProfile.species,
    });
    created.customization = JSON.parse(JSON.stringify(selectedCustomization));
    created.customization.customName = created.profile.name;
    setCustomCharacters((prev) => [...prev, created.profile]);
    setCustomizations((prev) => ({ ...prev, [created.profile.id]: created.customization }));
    setSelectedId(created.profile.id);
    refreshThumbnail(created.profile.id, created.customization, 512);
    showToast(`Variante duplicata: ${created.profile.name}`);
  };

  const handleDeleteCustomCharacter = (charId: string) => {
    const target = customCharacters.find((c) => c.id === charId);
    if (!target) return;
    setConfirmState({
      open: true,
      title: `Eliminare ${target.name}?`,
      description: `Questa variante personalizzata verrà rimossa. I ${TERRARKANA_CHARACTERS.length} personaggi canonici non sono toccati.`,
      confirmLabel: 'Elimina',
      onConfirm: () => {
        setCustomCharacters((prev) => prev.filter((c) => c.id !== charId));
        clearCharacterGameOverride(charId);
        setAppliedGameIds(loadAppliedGameIds());
        if (selectedId === charId) setSelectedId(TERRARKANA_CHARACTERS[0].id);
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`${target.name} eliminato.`);
      },
    });
  };

  const handleApplyToGame = () => {
    setRegeneratingPortraitId(selectedProfile.id);
    try {
      const portraitUrl = applyCharacterToGame(selectedProfile, selectedCustomization, {
        portraitSize: 512,
        framing: 'portrait',
        background: 'transparent',
      });
      if (portraitUrl) {
        setThumbnails((prev) => ({ ...prev, [selectedProfile.id]: portraitUrl }));
      }
      setAppliedGameIds(loadAppliedGameIds());
      showToast(`${selectedProfile.name} applicato nel gioco Terrarkana (3D + ritratto 2D)!`);
    } finally {
      setRegeneratingPortraitId(null);
    }
  };

  const handleRegenerateAllPortraits = () => {
    setRegeneratingPortraitId('__all__');
    window.setTimeout(() => {
      try {
        const rendered = renderAllCharacterPortraits(allCharacters, customizations, 512);
        setThumbnails((prev) => ({ ...prev, ...rendered }));
        for (const [cid, url] of Object.entries(rendered)) {
          saveStored3DPortrait(cid, url);
        }
        notifyStudioUpdated();
        showToast(`Rigenerati ${Object.keys(rendered).length} ritratti 2D direttamente dai modelli 3D.`);
      } finally {
        setRegeneratingPortraitId(null);
      }
    }, 40);
  };

  const handleExportSingleGLB = async (withAnimations: boolean) => {
    setExporting(true);
    try {
      const report =
        viewMode === 'single' && viewportRef.current
          ? await viewportRef.current.exportSingleGLB(withAnimations)
          : await (async () => {
              const built = buildCharacterModel(selectedProfile, selectedCustomization, 2);
              try {
                return await exportVerifiedSingleGLB(
                  built.root,
                  `${selectedProfile.id}.glb`,
                  withAnimations ? Object.values(built.clips) : []
                );
              } finally {
                built.dispose();
              }
            })();
      if (report) {
        setLastVerification(report);
        showToast(report.valid ? `GLB verificato: ${report.filename}` : report.message);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleExportCardGLB = async (id: string) => {
    const profile = allCharacters.find((c) => c.id === id);
    if (!profile) return;
    setExportingCardId(id);
    try {
      const built = buildCharacterModel(profile, customizations[id] ?? createDefaultCustomization(profile), 2);
      try {
        const report = await exportVerifiedSingleGLB(
          built.root,
          `${profile.id}.glb`,
          Object.values(built.clips)
        );
        setLastVerification(report);
        showToast(report.valid ? `Esportato ${report.filename}` : report.message);
      } finally {
        built.dispose();
      }
    } finally {
      setExportingCardId(null);
    }
  };

  const handleExportZIP = async () => {
    setExporting(true);
    setZipProgress('Preparazione pacchetto...');
    try {
      const reports = await exportAllCharactersZIP(
        TERRARKANA_CHARACTERS,
        customizations,
        (cur, total, name) => setZipProgress(`${cur}/${total} · ${name}`),
        portraitSize
      );
      const okCount = reports.filter((r) => r.valid).length;
      showToast(`ZIP esportato: ${okCount}/${reports.length} modelli GLB verificati.`);
    } finally {
      setExporting(false);
      setZipProgress(null);
    }
  };

  const handleExportCustomPortraitPNG = (
    charId: string,
    size: PortraitResolution = portraitSize,
    framing: PortraitFraming = portraitFraming,
    bg: PortraitBackground = portraitBg
  ) => {
    const profile = allCharacters.find((c) => c.id === charId);
    if (!profile) return;
    const cust = customizations[charId] ?? createDefaultCustomization(profile);
    const dataUrl = renderCharacterPortraitDataURL(profile, cust, {
      size,
      framing,
      background: bg,
    });
    if (dataUrl) {
      const suffix = framing === 'full_body' ? 'figura' : 'ritratto';
      downloadPortraitDataURL(dataUrl, `${profile.id}_${suffix}_${size}px.png`);
      if (framing === 'portrait' && bg === 'transparent') {
        setThumbnails((prev) => ({ ...prev, [charId]: dataUrl }));
        saveStored3DPortrait(charId, dataUrl);
      }
      showToast(`PNG esportato: ${profile.id}_${suffix}_${size}px.png`);
    }
  };

  // Differenze rispetto alla configurazione canonica originale per "Confronta"
  const diffs = useMemo(() => {
    const list: Array<{ label: string; original: string; current: string }> = [];
    if (selectedCustomization.outfit !== canonicalBaseline.outfit) {
      list.push({ label: 'Abito', original: canonicalBaseline.outfit, current: selectedCustomization.outfit });
    }
    if (selectedCustomization.hairStyle !== canonicalBaseline.hairStyle) {
      list.push({ label: 'Capelli', original: canonicalBaseline.hairStyle, current: selectedCustomization.hairStyle });
    }
    if (selectedCustomization.headwear !== canonicalBaseline.headwear || selectedCustomization.showHeadwear !== canonicalBaseline.showHeadwear) {
      list.push({
        label: 'Copricapo / Cappuccio',
        original: canonicalBaseline.showHeadwear ? canonicalBaseline.headwear : 'nessuno',
        current: selectedCustomization.showHeadwear ? selectedCustomization.headwear : 'nessuno',
      });
    }
    if (selectedCustomization.cloak !== canonicalBaseline.cloak || selectedCustomization.showCloak !== canonicalBaseline.showCloak) {
      list.push({
        label: 'Mantello',
        original: canonicalBaseline.showCloak ? canonicalBaseline.cloak : 'nessuno',
        current: selectedCustomization.showCloak ? selectedCustomization.cloak : 'nessuno',
      });
    }
    if (selectedCustomization.prop !== canonicalBaseline.prop || selectedCustomization.showProp !== canonicalBaseline.showProp) {
      list.push({
        label: 'Oggetto',
        original: canonicalBaseline.showProp ? canonicalBaseline.prop : 'nessuno',
        current: selectedCustomization.showProp ? selectedCustomization.prop : 'nessuno',
      });
    }
    if (selectedCustomization.beard !== canonicalBaseline.beard) {
      list.push({ label: 'Barba', original: canonicalBaseline.beard, current: selectedCustomization.beard });
    }
    if (Math.abs(selectedCustomization.proportions.height - canonicalBaseline.proportions.height) > 0.005) {
      list.push({
        label: 'Altezza',
        original: canonicalBaseline.proportions.height.toFixed(2),
        current: selectedCustomization.proportions.height.toFixed(2),
      });
    }
    if (Math.abs(selectedCustomization.proportions.build - canonicalBaseline.proportions.build) > 0.005) {
      list.push({
        label: 'Corporatura',
        original: canonicalBaseline.proportions.build.toFixed(2),
        current: selectedCustomization.proportions.build.toFixed(2),
      });
    }
    (Object.keys(canonicalBaseline.palette) as Array<keyof CharacterPalette>).forEach((k) => {
      if (selectedCustomization.palette[k].toLowerCase() !== canonicalBaseline.palette[k].toLowerCase()) {
        list.push({
          label: `Colore (${k})`,
          original: canonicalBaseline.palette[k],
          current: selectedCustomization.palette[k],
        });
      }
    });
    return list;
  }, [canonicalBaseline, selectedCustomization]);

  const selectedIsHooded = isHoodWorn(selectedCustomization);
  const selectedDisplayName =
    selectedCustomization.customName?.trim() ||
    (selectedProfile.id === 'viandante_grigio' && !selectedIsHooded ? 'Aurel' : selectedProfile.name);
  const isApplied = appliedGameIds.includes(selectedProfile.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editor Personaggi Terrarkana (3D e Voci)"
      data-testid="character-creator-modal"
      className="fixed inset-0 z-50 flex flex-col bg-[#11151c] text-[#f2efe9] overflow-hidden"
    >
      {/* Header Unificato Nativo: Modelli 3D, Ritratti e Voci (ZERO iframe) */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#11151c] px-3 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleRequestClose}
            data-testid="studio-back-to-game-btn"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Torna al gioco</span>
          </button>

          <span className="hidden sm:inline font-display text-sm sm:text-base font-bold tracking-wide text-[#f2efe9] whitespace-nowrap">
            Editor Personaggi
          </span>
        </div>

        <nav className="flex items-center gap-3 sm:gap-4 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`relative py-1 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                editorMode === 'studio' && activeSection === item.id
                  ? 'text-[#f2efe9] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#d4a259]'
                  : 'text-[#a6aebc] hover:text-[#f2efe9]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setEditorMode('voices');
            }}
            data-testid="studio-tab-voices-btn"
            className={`relative inline-flex items-center gap-1 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              editorMode === 'voices'
                ? 'text-sky-200 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-sky-400'
                : 'text-[#a6aebc] hover:text-sky-200'
            }`}
          >
            <AudioLines className="h-3.5 w-3.5 text-sky-300" />
            <span>Voci{isVoiceDirty ? ' •' : ''}</span>
          </button>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          {editorMode === 'studio' ? (
            <>
              <button
                type="button"
                onClick={() => setShowNewCharModal(true)}
                title="Crea un nuovo personaggio personalizzato"
                className="inline-flex items-center gap-1 rounded-lg border border-white/14 bg-[#191f2a] px-2.5 py-1.5 text-xs font-medium text-[#e7e2d8] hover:border-[#d4a259]/70 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-[#d4a259]" />
                <span className="hidden md:inline">Nuovo</span>
              </button>

              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Duplica il personaggio selezionato come nuova variante"
                className="inline-flex items-center gap-1 rounded-lg border border-white/14 bg-[#191f2a] px-2.5 py-1.5 text-xs font-medium text-[#e7e2d8] hover:border-[#d4a259]/70 cursor-pointer whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5 text-sky-300" />
                <span className="hidden md:inline">Duplica</span>
              </button>

              <button
                type="button"
                onClick={() => setShowComparePanel((v) => !v)}
                title="Confronta le modifiche con l'originale"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  showComparePanel
                    ? 'border-[#d4a259] bg-[#d4a259]/20 text-[#f0cf91]'
                    : 'border-white/14 bg-[#191f2a] text-[#e7e2d8] hover:border-[#d4a259]/70'
                }`}
              >
                <GitCompare className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Confronta ({diffs.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowResourcesPanel(true)}
                title={`Gestione risorse dei ${TERRARKANA_CHARACTERS.length} personaggi`}
                className="inline-flex items-center gap-1 rounded-lg border border-white/14 bg-[#191f2a] px-2.5 py-1.5 text-xs font-medium text-[#e7e2d8] hover:border-[#d4a259]/70 cursor-pointer whitespace-nowrap"
              >
                <Database className="h-3.5 w-3.5 text-emerald-300" />
                <span className="hidden xl:inline">Risorse</span>
              </button>

              <button
                type="button"
                onClick={handleApplyToGame}
                data-testid="studio-apply-to-game-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4a259] px-3 py-1.5 text-xs font-bold text-[#11151c] hover:bg-[#e0b26d] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isApplied ? 'Aggiorna nel gioco' : 'Applica al gioco'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!hasItalianVoices}
                onClick={() => {
                  setShowVoiceUnsavedDialog(false);
                  setShowVoiceResetAllConfirm(true);
                }}
                data-testid="voices-reset-all-btn"
                className="inline-flex items-center gap-1 rounded-lg border border-white/14 bg-[#191f2a] px-2.5 py-1.5 text-xs font-medium text-[#e7e2d8] hover:border-[#d4a259]/70 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#d4a259]" />
                <span className="hidden md:inline">Ripristina tutte</span>
              </button>

              <button
                type="button"
                disabled={!hasItalianVoices || !onUpdateSettings}
                onClick={commitVoiceSave}
                data-testid="voices-save-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#11151c] hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Salva voci</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Area principale */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {editorMode === 'voices' ? (
          <div
            data-testid="studio-voices-panel"
            className="flex h-full flex-col gap-3 p-4 overflow-hidden bg-[#11151c]"
          >
            {!hasItalianVoices ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <div
                  role="alert"
                  data-testid="voices-none-notice"
                  className="max-w-xl rounded-xl border border-amber-400/70 bg-[#151a24] p-6 text-center space-y-3"
                >
                  <AlertTriangle className="mx-auto h-10 w-10 text-amber-300" aria-hidden="true" />
                  <p className="text-base font-semibold text-[#f2efe9] leading-snug">
                    Nessuna voce italiana trovata su questo dispositivo. I dialoghi resteranno leggibili solo come testo, senza errori.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {voiceStatus.warningMessage && (
                  <div
                    role="alert"
                    data-testid="voices-few-warning"
                    className="flex items-center gap-2 rounded-lg border border-amber-400/80 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span>
                      {voiceStatus.warningMessage} ({voiceStatus.availableCount} voci italiane su {voiceStatus.requiredCount} personaggi principali).
                    </span>
                  </div>
                )}

                {duplicateVoiceMessage && (
                  <div
                    role="alert"
                    data-testid="voices-duplicate-warning"
                    className="flex items-center gap-2 rounded-lg border border-rose-400/90 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100"
                  >
                    <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
                    <span>{duplicateVoiceMessage}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 px-1 text-xs">
                  <span className="text-[#a6aebc]">
                    {voicePreviewFeedback ||
                      'Scegli voce, tono e velocità per ogni personaggio (predefinita: Google naturale).'}
                  </span>
                  <span
                    data-testid="voices-dirty-status"
                    className={`font-semibold whitespace-nowrap ${
                      isVoiceDirty ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {isVoiceDirty ? 'Modifiche non salvate' : 'Salvate'}
                  </span>
                </div>

                <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
                  <section
                    aria-label="Voci italiane installate"
                    data-testid="installed-italian-voices-list"
                    className="lg:col-span-4 flex flex-col gap-2 min-h-0 overflow-hidden rounded-xl border border-white/10 bg-[#151a24] p-3"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>Voci italiane ({italianVoices.length})</span>
                      </h3>
                      <span className="text-[11px] text-[#9aa3b2]">Naturali in testa</span>
                    </div>

                    <div className="space-y-1.5 overflow-y-auto pr-1">
                      {italianVoices.map((voice, idx) => {
                        const key = getVoiceKey(voice);
                        const natural = isHighQualityItalianVoice(voice);
                        return (
                          <div
                            key={`${key}-${idx}`}
                            data-testid={`italian-voice-row-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1a2130] px-2.5 py-2"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[#f2efe9]">
                                {voice.name}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-[#9aa3b2]">
                                <span>{voice.lang}</span>
                                {natural && (
                                  <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                    Naturale
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handlePreviewDeviceVoice(voice)}
                              data-testid={`listen-device-voice-${idx}`}
                              className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-[#11151c] hover:bg-sky-400 cursor-pointer shrink-0"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Ascolta</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section
                    aria-label="Assegnazione voci ai personaggi"
                    data-testid="character-voices-list"
                    className="lg:col-span-8 flex flex-col gap-2 min-h-0 overflow-hidden rounded-xl border border-white/10 bg-[#151a24] p-3"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <h3 className="text-xs font-bold text-[#d4a259]">
                        Voci per personaggio ({EDITABLE_VOICE_CHARACTERS.length})
                      </h3>
                      <span className="text-[11px] text-[#9aa3b2]">
                        Include Callisto, Narratore e tutti i protagonisti
                      </span>
                    </div>

                    <div className="space-y-2 overflow-y-auto pr-1">
                      {EDITABLE_VOICE_CHARACTERS.map((char) => {
                        const baseProfile = CHARACTER_VOICE_PROFILES[char.voiceId];
                        const effectiveProfile = resolveEffectiveVoiceProfile(
                          baseProfile,
                          draftVoiceTuning
                        );
                        const assignedVoice = effectiveVoiceAssignments.get(char.voiceId) ?? null;
                        const explicitMatchKey = findMatchingItalianVoiceKey(
                          italianVoices,
                          draftVoiceAssignments[char.voiceId]
                        );
                        const selectValue =
                          explicitMatchKey ?? (assignedVoice ? getVoiceKey(assignedVoice) : '');
                        const hasLowValue = isLowVoiceSetting(
                          effectiveProfile.pitch,
                          effectiveProfile.rate
                        );
                        const hasDuplicate = duplicateVoiceCharIds.has(char.voiceId);
                        const has3DProfile = allCharacters.some((c) => c.id === char.voiceId);
                        const portrait3d =
                          voiceStudioRevision >= 0 ? getAppliedGamePortrait(char.voiceId) : null;
                        const resolvedSrc =
                          portrait3d ?? (char.portraitPath ? `/${char.portraitPath}` : null);

                        return (
                          <div
                            key={char.voiceId}
                            data-testid={`character-voice-row-${char.voiceId}`}
                            className={`rounded-lg border bg-[#1a2130] p-2.5 space-y-2 ${
                              hasDuplicate ? 'border-rose-400/90' : 'border-white/10'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-[#0f131b]">
                                {resolvedSrc ? (
                                  <img
                                    src={resolvedSrc}
                                    alt={`Ritratto di ${char.name}`}
                                    className="h-full w-full object-contain object-bottom"
                                  />
                                ) : (
                                  <AudioLines className="h-5 w-5 text-[#d4a259]" aria-hidden="true" />
                                )}
                              </div>

                              <div className="w-40 min-w-0 shrink-0">
                                <div className="truncate text-xs font-bold text-[#f2efe9]">
                                  {char.name}
                                </div>
                                <div className="truncate text-[11px] text-[#9aa3b2]">
                                  {char.roleLabel}
                                </div>
                              </div>

                              <select
                                aria-label={`Voce per ${char.name}`}
                                data-testid={`voice-select-${char.voiceId}`}
                                value={selectValue}
                                onChange={(e) =>
                                  handleSelectCharacterVoice(char.voiceId, e.target.value)
                                }
                                className="min-w-[160px] flex-1 rounded-md border border-white/15 bg-[#0f131b] px-2 py-1.5 text-xs text-[#f2efe9] cursor-pointer"
                              >
                                {italianVoices.map((voice, idx) => {
                                  const vKey = getVoiceKey(voice);
                                  return (
                                    <option key={`${vKey}-${idx}`} value={vKey}>
                                      {voice.name}
                                      {isHighQualityItalianVoice(voice) ? ' ★' : ''}
                                    </option>
                                  );
                                })}
                              </select>

                              <button
                                type="button"
                                onClick={() =>
                                  handlePreviewCharacterVoice(
                                    char.voiceId,
                                    char.name,
                                    char.sampleLine
                                  )
                                }
                                data-testid={`listen-character-voice-${char.voiceId}`}
                                className="inline-flex items-center gap-1 rounded-md bg-[#d4a259] px-2.5 py-1.5 text-[11px] font-bold text-[#11151c] hover:bg-[#e0b26d] cursor-pointer shrink-0"
                              >
                                <Play className="h-3 w-3" aria-hidden="true" />
                                <span>Ascolta</span>
                              </button>

                              {has3DProfile && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    guardVoiceLeave(() => {
                                      setSelectedId(char.voiceId);
                                      setEditorMode('studio');
                                      setViewMode('single');
                                      setActiveSection('customize');
                                      setDockCollapsed(false);
                                      setCameraPreset('full');
                                      setCameraTrigger((n) => n + 1);
                                    })
                                  }
                                  className="inline-flex items-center rounded-md border border-amber-400/45 bg-amber-500/10 px-2 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer shrink-0"
                                  title={`Apri modello 3D di ${char.name}`}
                                >
                                  3D
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleResetCharacterVoice(char.voiceId, char.name)}
                                data-testid={`reset-character-voice-${char.voiceId}`}
                                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#151a24] px-2 py-1.5 text-[11px] font-semibold text-[#e7e2d8] hover:border-white/35 cursor-pointer shrink-0"
                              >
                                <RotateCcw className="h-3 w-3 text-[#d4a259]" aria-hidden="true" />
                                <span>Ripristina</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-12">
                              <label className="flex items-center gap-2 text-[11px] text-[#d4dae4]">
                                <span className="w-12 font-semibold text-sky-300 shrink-0">
                                  Tono
                                </span>
                                <input
                                  type="range"
                                  aria-label={`Tono per ${char.name}`}
                                  data-testid={`voice-pitch-${char.voiceId}`}
                                  min={VOICE_PITCH_MIN}
                                  max={VOICE_PITCH_MAX}
                                  step={VOICE_PITCH_STEP}
                                  value={effectiveProfile.pitch}
                                  onChange={(e) =>
                                    handleVoicePitchChange(char.voiceId, Number(e.target.value))
                                  }
                                  className="flex-1 min-w-0 accent-sky-400 cursor-pointer"
                                />
                                <span
                                  data-testid={`voice-pitch-value-${char.voiceId}`}
                                  className="w-9 text-right font-mono font-bold text-[#f2efe9] tabular-nums shrink-0"
                                >
                                  {effectiveProfile.pitch.toFixed(2)}
                                </span>
                              </label>

                              <label className="flex items-center gap-2 text-[11px] text-[#d4dae4]">
                                <span className="w-14 font-semibold text-amber-300 shrink-0">
                                  Velocità
                                </span>
                                <input
                                  type="range"
                                  aria-label={`Velocità per ${char.name}`}
                                  data-testid={`voice-rate-${char.voiceId}`}
                                  min={VOICE_RATE_MIN}
                                  max={VOICE_RATE_MAX}
                                  step={VOICE_RATE_STEP}
                                  value={effectiveProfile.rate}
                                  onChange={(e) =>
                                    handleVoiceRateChange(char.voiceId, Number(e.target.value))
                                  }
                                  className="flex-1 min-w-0 accent-amber-400 cursor-pointer"
                                />
                                <span
                                  data-testid={`voice-rate-value-${char.voiceId}`}
                                  className="w-9 text-right font-mono font-bold text-[#f2efe9] tabular-nums shrink-0"
                                >
                                  {effectiveProfile.rate.toFixed(2)}
                                </span>
                              </label>
                            </div>

                            {hasLowValue && (
                              <div
                                role="status"
                                data-testid={`voice-low-warning-${char.voiceId}`}
                                className="flex items-center gap-1.5 pl-12 text-[11px] text-amber-200"
                              >
                                <AlertTriangle
                                  className="h-3.5 w-3.5 text-amber-300 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  Velocità troppo lenta: la voce può risultare distorta su alcuni dispositivi.
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </>
            )}

            {showVoiceUnsavedDialog && (
              <div
                role="alertdialog"
                aria-modal="true"
                data-testid="voices-unsaved-dialog"
                className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4"
              >
                <div className="w-full max-w-md rounded-xl border-2 border-amber-400 bg-[#151a24] p-5 text-center space-y-4 shadow-2xl">
                  <p className="text-base font-bold text-[#f2efe9]">
                    Ci sono modifiche vocali non salvate. Vuoi salvarle?
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const saved = commitVoiceSave();
                        if (!saved) {
                          setShowVoiceUnsavedDialog(false);
                          return;
                        }
                        stopSpeech();
                        const next = pendingVoiceLeaveAction;
                        setPendingVoiceLeaveAction(null);
                        setShowVoiceUnsavedDialog(false);
                        next?.();
                      }}
                      data-testid="voices-unsaved-save-btn"
                      className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-[#11151c] hover:bg-emerald-400 cursor-pointer"
                    >
                      Salva
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        const next = pendingVoiceLeaveAction;
                        setPendingVoiceLeaveAction(null);
                        setShowVoiceUnsavedDialog(false);
                        next?.();
                      }}
                      data-testid="voices-unsaved-discard-btn"
                      className="rounded-lg border border-white/20 bg-[#1e2430] px-5 py-2 text-xs font-semibold text-[#e7e2d8] hover:bg-[#273041] cursor-pointer"
                    >
                      Scarta
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showVoiceResetAllConfirm && (
              <div
                role="alertdialog"
                aria-modal="true"
                data-testid="voices-reset-all-dialog"
                className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4"
              >
                <div className="w-full max-w-md rounded-xl border-2 border-amber-400 bg-[#151a24] p-5 text-center space-y-4 shadow-2xl">
                  <p className="text-base font-bold text-[#f2efe9]">
                    Vuoi ripristinare tutte le voci ai valori predefiniti?
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleConfirmResetAllVoices}
                      data-testid="voices-reset-all-confirm-btn"
                      className="rounded-lg bg-[#d4a259] px-5 py-2 text-xs font-bold text-[#11151c] hover:bg-[#e0b26d] cursor-pointer"
                    >
                      Conferma
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVoiceResetAllConfirm(false)}
                      data-testid="voices-reset-all-cancel-btn"
                      className="rounded-lg border border-white/20 bg-[#1e2430] px-5 py-2 text-xs font-semibold text-[#e7e2d8] hover:bg-[#273041] cursor-pointer"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <GalleryGrid
            characters={allCharacters}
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
              setActiveSection('customize');
              setDockCollapsed(false);
              setCameraPreset('full');
              setCameraTrigger((n) => n + 1);
            }}
            onEdit={(id) => {
              setSelectedId(id);
              setViewMode('single');
              setActiveSection('customize');
              setDockCollapsed(false);
              setCameraPreset('full');
              setCameraTrigger((n) => n + 1);
            }}
            onRegeneratePortrait={(id) => {
              setRegeneratingPortraitId(id);
              try {
                const url = refreshThumbnail(id, customizations[id] ?? createDefaultCustomization(allCharacters.find((c) => c.id === id)!), portraitSize);
                if (url) showToast(`Ritratto 3D rigenerato (${portraitSize}px).`);
              } finally {
                setRegeneratingPortraitId(null);
              }
            }}
            onExportPortraitPNG={(id) => handleExportCustomPortraitPNG(id, portraitSize, portraitFraming, portraitBg)}
            onExportPortraitJPG={(id) => {
              const p = allCharacters.find((c) => c.id === id);
              if (p) void downloadFantasyPortraitJPG(p.id, p.index);
            }}
            onExportGLB={(id) => void handleExportCardGLB(id)}
            onOpenLineup={() => {
              setViewMode('lineup');
              setCameraPreset('gallery');
              setCameraTrigger((n) => n + 1);
            }}
          />
        ) : (
          <div className="relative w-full h-full">
            <StudioViewport
              ref={viewportRef}
              characters={allCharacters}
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
              onSelectCharacter={setSelectedId}
              onSwitchToSingle={() => setViewMode('single')}
              onStatsChange={setMeshStats}
              onQualityReportChange={setQualityReport}
            />

            {/* Badge nome personaggio + frecce laterali */}
            {viewMode === 'single' && (
              <>
                <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-lg border border-white/10 bg-[#11151c]/90 px-3 py-1.5">
                  <span className="font-display text-sm font-bold text-[#f2efe9]">
                    {selectedDisplayName}
                  </span>
                  <span className="text-[11px] text-[#d4a259]">
                    {selectedProfile.canonical ? 'Canonico' : 'Variante'}
                  </span>
                  {isApplied && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Nel gioco
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleStepCharacter(-1)}
                  aria-label="Personaggio precedente"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#11151c]/85 text-[#f2efe9] hover:border-[#d4a259] cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepCharacter(1)}
                  aria-label="Personaggio successivo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#11151c]/85 text-[#f2efe9] hover:border-[#d4a259] cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Barra PNG configurabile (visibile nella sezione Esporta) */}
            {activeSection === 'export' && (
              <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#11151c]/95 px-3 py-2 text-xs shadow-xl">
                <span className="font-semibold text-[#d4a259]">PNG 3D:</span>
                <select
                  value={portraitFraming}
                  onChange={(e) => setPortraitFraming(e.target.value as PortraitFraming)}
                  className="rounded border border-white/15 bg-[#191f2a] px-2 py-1 text-xs text-[#f2efe9]"
                >
                  <option value="portrait">Ritratto</option>
                  <option value="full_body">Figura intera</option>
                </select>
                <select
                  value={portraitBg}
                  onChange={(e) => setPortraitBg(e.target.value as PortraitBackground)}
                  className="rounded border border-white/15 bg-[#191f2a] px-2 py-1 text-xs text-[#f2efe9]"
                >
                  <option value="transparent">Sfondo trasparente α</option>
                  <option value="studio">Studio scuro</option>
                  <option value="parchment">Pergamena</option>
                  <option value="forest">Foresta</option>
                  <option value="night">Notte</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    handleExportCustomPortraitPNG(
                      selectedProfile.id,
                      portraitSize,
                      portraitFraming,
                      portraitBg
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#d4a259] px-2.5 py-1 font-semibold text-[#11151c] hover:bg-[#e0b26d] cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Esporta PNG</span>
                </button>
              </div>
            )}

            <ControlDock
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((v) => !v)}
              activeSection={activeSection}
              onChangeSection={handleNavigate}
              characters={allCharacters}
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
              onSelectCharacter={setSelectedId}
              onChangeViewMode={setViewMode}
              onChangeAnimation={setAnimationId}
              onTogglePlay={() => setIsPlaying((v) => !v)}
              onChangeSpeed={setAnimationSpeed}
              onToggleTurntable={() => setTurntable((v) => !v)}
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
              onRandomize={handleRandomize}
              onSaveVersion={handleSaveVersion}
              onResetCharacter={handleResetCharacter}
              onChangeLighting={setLightingPreset}
              onChangeLightIntensity={setLightIntensity}
              onChangeBackground={setBackgroundPreset}
              onSelectCamera={(id) => {
                setCameraPreset(id);
                setCameraTrigger((n) => n + 1);
              }}
              onTogglePedestal={() => setShowPedestal((v) => !v)}
              onToggleGuidedMode={() => setGuidedMode((v) => !v)}
              portraitUrl={thumbnails[selectedProfile.id]}
              portraitSize={portraitSize}
              regeneratingPortrait={regeneratingPortraitId === selectedProfile.id}
              onChangePortraitSize={setPortraitSize}
              onRegeneratePortrait={() => {
                setRegeneratingPortraitId(selectedProfile.id);
                try {
                  refreshThumbnail(selectedProfile.id, selectedCustomization, portraitSize);
                  showToast('Ritratto 3D aggiornato.');
                } finally {
                  setRegeneratingPortraitId(null);
                }
              }}
              onExportGLB={(withAnim) => void handleExportSingleGLB(withAnim)}
              onExportZIP={() => void handleExportZIP()}
              onExportLineupGLB={() => void viewportRef.current?.exportGalleryGLB()}
              onExportPNG={() => viewportRef.current?.exportPNG()}
              onExportPortraitPNG={(sz) =>
                handleExportCustomPortraitPNG(selectedProfile.id, sz, portraitFraming, portraitBg)
              }
              onExportPortraitJPG={() => void downloadFantasyPortraitJPG(selectedProfile.id, selectedProfile.index)}
              onExportJSON={() => {
                exportCharacterJSON(selectedProfile, selectedCustomization, portraitSize);
                showToast(`JSON esportato per ${selectedProfile.name}`);
              }}
            />
          </div>
        )}
      </div>

      {/* Pannello Confronta modifiche */}
      {showComparePanel && (
        <div className="fixed right-4 top-16 z-40 w-80 max-h-[70vh] overflow-y-auto rounded-xl border border-[#d4a259]/60 bg-[#141923] p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
            <h3 className="font-display text-sm font-bold text-[#f2efe9]">
              Confronta: {selectedProfile.name}
            </h3>
            <button
              type="button"
              onClick={() => setShowComparePanel(false)}
              className="text-[#9aa3b2] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {diffs.length === 0 ? (
            <p className="text-xs text-[#9aa3b2]">
              Nessuna modifica rispetto alla configurazione canonica originale.
            </p>
          ) : (
            <div className="space-y-2">
              {diffs.map((d) => (
                <div
                  key={d.label}
                  className="rounded-lg border border-white/10 bg-[#1a2130] px-2.5 py-1.5 text-xs"
                >
                  <div className="font-semibold text-[#d4a259]">{d.label}</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#9aa3b2] line-through">{d.original}</span>
                    <span className="text-emerald-300 font-medium">{d.current}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modale Crea Nuovo Personaggio */}
      {showNewCharModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#d4a259]/60 bg-[#151a24] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#f2efe9]">
                Nuovo personaggio
              </h2>
              <button
                type="button"
                onClick={() => setShowNewCharModal(false)}
                className="text-[#9aa3b2] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#a6aebc]">
              I {TERRARKANA_CHARACTERS.length} personaggi canonici non vengono sovrascritti: la creazione aggiunge un nuovo personaggio personalizzato.
            </p>
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#e7e2d8]">
                Nome
                <input
                  type="text"
                  value={newCharName}
                  onChange={(e) => setNewCharName(e.target.value)}
                  placeholder="Es. Lyra, Marco, Custode..."
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0f131b] px-3 py-2 text-sm text-[#f2efe9]"
                />
              </label>
              <label className="block text-xs font-medium text-[#e7e2d8]">
                Ruolo
                <input
                  type="text"
                  value={newCharRole}
                  onChange={(e) => setNewCharRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0f131b] px-3 py-2 text-sm text-[#f2efe9]"
                />
              </label>
              <label className="block text-xs font-medium text-[#e7e2d8]">
                Base anatomica di partenza
                <select
                  value={newCharTemplateId}
                  onChange={(e) => setNewCharTemplateId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0f131b] px-3 py-2 text-sm text-[#f2efe9]"
                >
                  {TERRARKANA_CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.role}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCharModal(false)}
                className="rounded-lg border border-white/15 bg-[#1e2430] px-3.5 py-2 text-xs font-medium text-[#e7e2d8] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleCreateCustomCharacter}
                disabled={!newCharName.trim()}
                className="rounded-lg bg-[#d4a259] px-4 py-2 text-xs font-bold text-[#11151c] disabled:opacity-50 cursor-pointer"
              >
                Crea in 3D
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale Gestione Risorse */}
      {showResourcesPanel && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl border border-[#d4a259]/60 bg-[#151a24] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#f2efe9]">
                  Gestione Risorse Unificata — Terrarkana
                </h2>
                <p className="text-xs text-[#a6aebc]">
                  Stato di modelli GLB statici, modelli 3D procedurali live (con 6 animazioni) e ritratti 2D derivati dal 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResourcesPanel(false)}
                className="text-[#9aa3b2] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={regeneratingPortraitId === '__all__'}
                onClick={handleRegenerateAllPortraits}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${regeneratingPortraitId === '__all__' ? 'animate-spin' : ''}`}
                />
                <span>Rigenera tutti i ritratti 3D</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportZIP()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4a259] px-3 py-1.5 text-xs font-bold text-[#11151c] cursor-pointer disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{zipProgress || `Esporta ZIP ${TERRARKANA_CHARACTERS.length} personaggi`}</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#1c2331] text-[#d4a259]">
                  <tr>
                    <th className="px-3 py-2">Personaggio</th>
                    <th className="px-3 py-2">Altezza</th>
                    <th className="px-3 py-2">GLB Statico</th>
                    <th className="px-3 py-2">3D Live</th>
                    <th className="px-3 py-2">Ritratto 3D</th>
                    <th className="px-3 py-2">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {allCharacters.map((c) => {
                    const glbKey = c.id === 'donna_laodice' ? 'laodice.glb' : `${c.id}.glb`;
                    const hasGlb = hasCharacter3DModel(glbKey);
                    const hasPort = Boolean(thumbnails[c.id]);
                    const cust = customizations[c.id] ?? createDefaultCustomization(c);
                    return (
                      <tr key={c.id} className="hover:bg-white/4">
                        <td className="px-3 py-2 font-medium text-[#f2efe9]">
                          {c.name}
                          {!c.canonical && (
                            <span className="ml-1.5 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                              Custom
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-[#a6aebc]">
                          {cust.proportions.height.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          <span className={hasGlb ? 'text-emerald-300' : 'text-amber-300'}>
                            {hasGlb ? 'Presente' : 'Usa 3D Live'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-emerald-300">6 animazioni</td>
                        <td className="px-3 py-2">
                          <span className={hasPort ? 'text-emerald-300' : 'text-[#9aa3b2]'}>
                            {hasPort ? 'Pronto' : 'Da generare'}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleExportCardGLB(c.id)}
                              className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#202735] px-2 py-1 text-[11px] hover:border-[#d4a259] cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              GLB
                            </button>
                            {!c.canonical && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomCharacter(c.id)}
                                className="inline-flex items-center rounded border border-rose-500/40 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                                title="Elimina personaggio personalizzato"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Toast notifica */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] rounded-lg border border-[#d4a259]/70 bg-[#151a24] px-4 py-2 text-xs font-semibold text-[#f0cf91] shadow-2xl"
        >
          {toast}
        </div>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
};
