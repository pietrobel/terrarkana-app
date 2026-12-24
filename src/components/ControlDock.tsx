import { useState } from 'react';
import {
  Archive,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Users,
  Wand2,
} from 'lucide-react';
import {
  BEARD_OPTIONS,
  canCharacterHaveBeard,
  CLOAK_OPTIONS,
  HAIR_OPTIONS,
  HEADWEAR_OPTIONS,
  isHoodWorn,
  OUTFIT_OPTIONS,
  PROP_OPTIONS,
} from '../data/characters';
import { FANTASY_PORTRAITS_JPG } from '../data/fantasyPortraits';
import { ANIMATION_PRESETS } from '../three/animations';
import type { PortraitResolution } from '../three/portraitRenderer';
import type {
  AnimationId,
  AppSection,
  BackgroundPresetId,
  BeardStyle,
  CameraPresetId,
  CharacterCustomization,
  CharacterPalette,
  CharacterProfile,
  CloakStyle,
  GLBVerificationResult,
  HairStyle,
  HeadwearType,
  InspectionMode,
  LightingPresetId,
  ModelRevision,
  OutfitStyle,
  AccessoryTransform,
  CloakAccessoryPreset,
  DressingConfig,
  LayerMode,
  PropStyle,
  QualityCheckReport,
  QualityLevel,
  ViewMode,
} from '../types/character';

interface ControlDockProps {
  collapsed: boolean;
  isScaled16x9?: boolean;
  onToggleCollapse: () => void;
  activeSection: AppSection;
  onChangeSection: (section: AppSection) => void;
  characters: CharacterProfile[];
  customizations?: Record<string, CharacterCustomization>;
  selectedProfile: CharacterProfile;
  customization: CharacterCustomization;
  viewMode: ViewMode;
  animationId: AnimationId;
  isPlaying: boolean;
  animationSpeed: number;
  turntable: boolean;
  lightingPreset: LightingPresetId;
  lightIntensity: number;
  backgroundPreset: BackgroundPresetId;
  cameraPreset: CameraPresetId;
  showPedestal: boolean;
  inspectionMode: InspectionMode;
  qualityReport: QualityCheckReport | null;
  guidedMode: boolean;
  exporting: boolean;
  zipProgress: string | null;
  lastVerification: GLBVerificationResult | null;
  textPrompt: string;
  recognizedTraits: string[];
  onChangeTextPrompt: (value: string) => void;
  onApplyTextPrompt: () => void;
  onSelectCharacter: (id: string) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeAnimation: (id: AnimationId) => void;
  onTogglePlay: () => void;
  onChangeSpeed: (v: number) => void;
  onToggleTurntable: () => void;
  onUpdatePalette: (key: keyof CharacterPalette, color: string) => void;
  onUpdateCustomName: (name: string) => void;
  onSetHoodWorn?: (worn: boolean) => void;
  onUpdatePart: <
    K extends 'hairStyle' | 'headwear' | 'outfit' | 'cloak' | 'prop' | 'beard',
  >(
    key: K,
    value: CharacterCustomization[K],
  ) => void;
  onUpdateProportion: (key: 'height' | 'build' | 'headScale', value: number) => void;
  onUpdateQuality: (level: QualityLevel) => void;
  onUpdateRevision: (revision: ModelRevision) => void;
  onChangeInspectionMode: (mode: InspectionMode) => void;
  onToggleOption: (
    key: 'showCloak' | 'showProp' | 'showHeadwear' | 'showGlasses' | 'flatShading' | 'wireframe',
  ) => void;
  onUpdateDressingLayer: (key: keyof DressingConfig, mode: LayerMode) => void;
  onUpdateDressingConfig: (patch: Partial<DressingConfig>) => void;
  onUpdateAccessoryTransform: (accessoryId: string, patch: Partial<AccessoryTransform>) => void;
  onResetAccessoryTransform: (accessoryId: string) => void;
  onRecheckQuality: () => void;
  onRandomize: () => void;
  onSaveVersion: () => void;
  onResetCharacter: () => void;
  onChangeLighting: (id: LightingPresetId) => void;
  onChangeLightIntensity: (v: number) => void;
  onChangeBackground: (id: BackgroundPresetId) => void;
  onSelectCamera: (id: CameraPresetId) => void;
  onTogglePedestal: () => void;
  onToggleGuidedMode: () => void;
  portraitUrl?: string;
  portraitSize: PortraitResolution;
  regeneratingPortrait: boolean;
  onChangePortraitSize: (size: PortraitResolution) => void;
  onRegeneratePortrait: () => void;
  onExportGLB: (withAnimations: boolean) => void;
  onExportZIP: () => void;
  onExportLineupGLB: () => void;
  onExportPNG: () => void;
  onExportPortraitPNG: (size: PortraitResolution) => void;
  onExportPortraitJPG: () => void;
  onExportJSON: () => void;
}

const SECTION_TABS: Array<{ id: AppSection; label: string; icon: typeof Users }> = [
  { id: 'gallery', label: 'Galleria', icon: Users },
  { id: 'generate', label: 'Genera', icon: Wand2 },
  { id: 'customize', label: 'Personalizza', icon: SlidersHorizontal },
  { id: 'animate', label: 'Animazioni', icon: Play },
  { id: 'export', label: 'Esporta', icon: Download },
  { id: 'settings', label: 'Impostazioni', icon: Settings },
];

const COLOR_FIELDS: Array<{ key: keyof CharacterPalette; label: string }> = [
  { key: 'primary', label: 'Abito' },
  { key: 'secondary', label: 'Secondario' },
  { key: 'accent', label: 'Mantello' },
  { key: 'hair', label: 'Capelli' },
  { key: 'eyes', label: 'Occhi' },
  { key: 'skin', label: 'Pelle' },
  { key: 'metal', label: 'Metallo' },
];

const HAIR_COLOR_SWATCHES: Array<{ color: string; label: string }> = [
  { color: '#1b1716', label: 'Nero corvino' },
  { color: '#2a2422', label: 'Bruno scuro' },
  { color: '#5a3825', label: 'Castano caldo' },
  { color: '#8a5631', label: 'Castano ramato' },
  { color: '#b44f2c', label: 'Rosso rame' },
  { color: '#d4b06a', label: 'Biondo miele' },
  { color: '#8f939a', label: 'Grigio ferro' },
  { color: '#e5e7ec', label: 'Bianco argento' },
  { color: '#2e4163', label: 'Blu notte' },
];

const TEXT_EXAMPLES = [
  'Nira giovane esploratrice, capelli castani legati indietro, mantello verde corto, tunica blu.',
  'Pelagio barcaiolo robusto, barba corta, cappello di tela, camicia a righe e remo.',
  'Tessa pescatrice con treccia, giacca cerata gialla, stivali neri e cesto di reti.',
  'Viandante Grigio alto, mantello grigio con cappuccio, viso in penombra e lanterna spenta.',
];

export function ControlDock(props: ControlDockProps) {
  const {
    collapsed,
    onToggleCollapse,
    activeSection,
    onChangeSection,
    characters,
    selectedProfile,
    customization,
    viewMode,
    animationId,
    isPlaying,
    animationSpeed,
    turntable,
    lightingPreset,
    lightIntensity,
    backgroundPreset,
    cameraPreset,
    showPedestal,
    inspectionMode,
    qualityReport,
    guidedMode,
    exporting,
    zipProgress,
    lastVerification,
    textPrompt,
    recognizedTraits,
    portraitUrl,
    portraitSize,
    regeneratingPortrait,
  } = props;

  const isBeardLocked = !canCharacterHaveBeard(selectedProfile);
  const [selectedAccId, setSelectedAccId] = useState<string>(
    selectedProfile.satchel
      ? 'satchel_bag'
      : selectedProfile.backpack
        ? 'backpack'
        : selectedProfile.scrollTube
          ? 'scroll_tube'
          : 'propPivot',
  );
  const accOptions: Array<{ id: string; label: string }> = [
    ...(selectedProfile.satchel ? [{ id: 'satchel_bag', label: 'Sacca laterale' }] : []),
    ...(selectedProfile.backpack ? [{ id: 'backpack', label: 'Zaino' }] : []),
    ...(selectedProfile.scrollTube ? [{ id: 'scroll_tube', label: 'Tubo pergamena' }] : []),
    { id: 'waist_belt', label: 'Cintura' },
    { id: 'capePivot', label: 'Mantello' },
    ...(customization.prop !== 'none' ? [{ id: 'propPivot', label: 'Oggetto in mano' }] : []),
  ];
  const activeAccId = accOptions.some((o) => o.id === selectedAccId)
    ? selectedAccId
    : accOptions[0]?.id ?? 'waist_belt';
  const curTr: AccessoryTransform = customization.accessoryTransforms?.[activeAccId] ?? {
    posX: 0,
    posY: 0,
    posZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 1,
  };
  const dc = customization.dressingConfig ?? {
    satchelLayerMode: 'over_cloak',
    backpackLayerMode: 'over_cloak',
    scrollTubeLayerMode: 'over_cloak',
    preset: 'auto',
    strapWidth: 0.042,
    strapThickness: 0.014,
    strapTension: 0.55,
    showStrap: true,
    showBag: true,
    showBackpack: true,
    showBelt: true,
  };

  const selectClass =
    'rounded-md border border-white/12 bg-[#1b212c] px-2.5 py-1.5 text-xs text-[#f2efe9] outline-none focus:border-[#d4a259] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <div
      className="pointer-events-none absolute bottom-0 left-1/2 z-20 flex max-h-[calc(100%-52px)] sm:max-h-[calc(100%-60px)] w-[min(1120px,calc(100%-12px))] sm:w-[min(1120px,calc(100%-24px))] max-w-full flex-col items-center pb-1.5 sm:pb-3 transition-transform duration-200 ease-out"
      style={{
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
      }}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-0.5 sm:mb-1 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#161b24] px-3 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[#d8d3c8] transition-colors hover:text-[#f2efe9] cursor-pointer whitespace-nowrap shrink-0"
        title="Scorciatoia tastiera: H"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Mostra pannello' : 'Nascondi pannello'}</span>
      </button>

      <section className="pointer-events-auto flex min-h-0 w-full min-w-0 flex-col rounded-xl border border-white/12 bg-[#151a23] shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
        {/* Main 6-Item Menu Bar */}
        <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b border-white/8 px-2 sm:px-3 py-1.5 sm:py-2">
          <div className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto studio-scroll">
            {SECTION_TABS.map(({ id, label, icon: Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeSection(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#d4a259]/20 text-[#f0cf91]'
                      : 'text-[#a6aebc] hover:bg-white/5 hover:text-[#f2efe9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-1 rounded-lg bg-[#0f131a] p-0.5">
            <button
              type="button"
              onClick={() => props.onChangeViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-[#222937] text-[#f2efe9]'
                  : 'text-[#8e96a6] hover:text-[#f2efe9]'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              <span>Schede</span>
            </button>
            <button
              type="button"
              onClick={() => props.onChangeViewMode('single')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewMode === 'single'
                  ? 'bg-[#222937] text-[#f2efe9]'
                  : 'text-[#8e96a6] hover:text-[#f2efe9]'
              }`}
            >
              Singolo
            </button>
            <button
              type="button"
              onClick={() => props.onChangeViewMode('lineup')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewMode === 'lineup'
                  ? 'bg-[#222937] text-[#f2efe9]'
                  : 'text-[#8e96a6] hover:text-[#f2efe9]'
              }`}
            >
              13 in scena
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className={`min-h-0 overflow-y-auto px-3 py-2.5 sm:px-4 sm:py-3 studio-scroll ${
            props.isScaled16x9
              ? 'max-h-[220px]'
              : 'max-h-[min(260px,38dvh)] [@media(max-height:500px)]:max-h-[34dvh]'
          }`}
        >
          {activeSection === 'gallery' && (
            <div className="flex gap-2 overflow-x-auto pb-1.5 studio-scroll">
              {characters.map((char) => {
                const selected = char.id === selectedProfile.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => props.onSelectCharacter(char.id)}
                    className={`flex min-w-[136px] flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer shrink-0 ${
                      selected
                        ? 'border-[#d4a259] bg-[#d4a259]/12'
                        : 'border-white/8 bg-[#1b212c] hover:border-white/24'
                    }`}
                  >
                    <div className="mb-1 flex w-full items-center justify-between gap-2 text-[11px] text-[#98a1b1]">
                      <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                        {String(char.index).padStart(2, '0')} ·{' '}
                        {char.category === 'protagonisti'
                          ? 'Prot.'
                          : char.category === 'preludio'
                            ? 'Prel.'
                            : 'Princ.'}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/20"
                          style={{ backgroundColor: char.defaultPalette.primary }}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/20"
                          style={{ backgroundColor: char.defaultPalette.metal }}
                        />
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-[#f2efe9] whitespace-nowrap">
                      {props.customizations?.[char.id]?.customName?.trim() || char.name}
                    </span>
                    <span className="w-full truncate text-[11px] text-[#a6aebc]">{char.role}</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeSection === 'generate' && (
            <div className="space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={textPrompt}
                  onChange={(e) => props.onChangeTextPrompt(e.target.value)}
                  placeholder="Es: Inventrice fantasy anziana, capelli grigi, vestito medievale verde, cintura con strumenti, mantello marrone."
                  className="flex-1 rounded-lg border border-white/14 bg-[#0f131a] px-3.5 py-2 text-xs text-[#f2efe9] placeholder:text-[#747e90] outline-none focus:border-[#d4a259]"
                />
                <button
                  type="button"
                  onClick={props.onApplyTextPrompt}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#d4a259] px-4 py-2 text-xs font-semibold text-[#11151c] transition-colors hover:bg-[#e0b26d] cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Genera in 3D</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#8e96a6]">Esempi rapidi:</span>
                {TEXT_EXAMPLES.map((ex, i) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => props.onChangeTextPrompt(ex)}
                    className="rounded-md border border-white/10 bg-[#1b212c] px-2.5 py-1 text-[11px] text-[#c7cdd8] hover:border-[#d4a259]/60 cursor-pointer whitespace-nowrap"
                  >
                    Esempio {i + 1}
                  </button>
                ))}
              </div>

              {recognizedTraits.length > 0 && (
                <p className="text-xs text-[#b8c1d1]">
                  <span className="text-[#d4a259] font-medium">Parametri riconosciuti localmente: </span>
                  {recognizedTraits.join(' · ')}
                </p>
              )}
            </div>
          )}

          {activeSection === 'customize' && (
            <div className="space-y-3">
              {/* Character Name Editor */}
              <div className="flex flex-wrap items-center gap-2 border-b border-white/8 pb-2">
                <label className="flex items-center gap-2 text-[11px] text-[#9aa3b2] flex-1 min-w-[200px] max-w-sm">
                  <span className="whitespace-nowrap">Nome personaggio</span>
                  <input
                    type="text"
                    maxLength={32}
                    value={customization.customName ?? ''}
                    placeholder={selectedProfile.name}
                    onChange={(e) => props.onUpdateCustomName(e.target.value)}
                    className="flex-1 min-w-0 rounded-md border border-white/14 bg-[#0f131a] px-2.5 py-1 text-xs text-[#f2efe9] placeholder:text-[#6f7889] outline-none focus:border-[#d4a259]"
                    aria-label="Nome personalizzato del personaggio"
                  />
                </label>
                {Boolean(customization.customName?.trim()) && (
                  <button
                    type="button"
                    onClick={() => props.onUpdateCustomName('')}
                    className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#1b212c] px-2 py-1 text-[10px] text-[#b8bfcc] hover:text-[#f2efe9] cursor-pointer whitespace-nowrap"
                    title={`Ripristina il nome originale (${selectedProfile.name})`}
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>{selectedProfile.name}</span>
                  </button>
                )}

                {selectedProfile.id === 'viandante_grigio' && props.onSetHoodWorn && (
                  <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                    <span className="text-[10px] text-[#9aa3b2] hidden sm:inline">
                      Stesso personaggio:
                    </span>
                    <button
                      type="button"
                      onClick={() => props.onSetHoodWorn?.(true)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        isHoodWorn(customization)
                          ? 'border-[#d4a259] bg-[#d4a259]/18 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#9aa3b2] hover:text-[#f2efe9]'
                      }`}
                    >
                      Viandante (Cappuccio)
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onSetHoodWorn?.(false)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        !isHoodWorn(customization)
                          ? 'border-[#d4a259] bg-[#d4a259]/18 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#9aa3b2] hover:text-[#f2efe9]'
                      }`}
                    >
                      Aurel (Scoperto)
                    </button>
                  </div>
                )}
              </div>

              {/* Row 1: Modular Part Selectors */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>Abito</span>
                  <select
                    value={customization.outfit}
                    onChange={(e) => props.onUpdatePart('outfit', e.target.value as OutfitStyle)}
                    className={selectClass}
                  >
                    {OUTFIT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>Acconciatura</span>
                  <select
                    value={customization.hairStyle}
                    onChange={(e) => props.onUpdatePart('hairStyle', e.target.value as HairStyle)}
                    className={selectClass}
                  >
                    {HAIR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>Cappello</span>
                  <select
                    value={customization.headwear}
                    onChange={(e) => props.onUpdatePart('headwear', e.target.value as HeadwearType)}
                    className={selectClass}
                  >
                    {HEADWEAR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>Mantello</span>
                  <select
                    value={customization.cloak}
                    onChange={(e) => props.onUpdatePart('cloak', e.target.value as CloakStyle)}
                    className={selectClass}
                  >
                    {CLOAK_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>Accessorio</span>
                  <select
                    value={customization.prop}
                    onChange={(e) => props.onUpdatePart('prop', e.target.value as PropStyle)}
                    className={selectClass}
                  >
                    {PROP_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-[#9aa3b2]">
                  <span>{isBeardLocked ? 'Barba (bloccata)' : 'Barba'}</span>
                  <select
                    value={isBeardLocked ? 'none' : customization.beard}
                    disabled={isBeardLocked}
                    onChange={(e) => props.onUpdatePart('beard', e.target.value as BeardStyle)}
                    className={selectClass}
                    title={
                      isBeardLocked
                        ? 'Questo personaggio non prevede barba o ha il volto nascosto'
                        : undefined
                    }
                  >
                    {BEARD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Row 2: Color Pickers & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {COLOR_FIELDS.map(({ key, label }) => (
                    <label
                      key={key}
                      className="inline-flex items-center gap-1.5 text-xs text-[#b8bfcc] cursor-pointer"
                    >
                      <input
                        type="color"
                        value={customization.palette[key]}
                        onChange={(e) => props.onUpdatePalette(key, e.target.value)}
                        className="h-5 w-5 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                        aria-label={`Colore ${label}`}
                      />
                      <span className="whitespace-nowrap">{label}</span>
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={props.onRandomize}
                    className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#1b212c] px-2.5 py-1.5 text-xs font-medium text-[#e7e2d8] hover:border-white/28 cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="h-3 w-3" />
                    <span>Variante</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onSaveVersion}
                    className="inline-flex items-center gap-1 rounded-md bg-[#d4a259] px-2.5 py-1.5 text-xs font-semibold text-[#11151c] hover:bg-[#e0b26d] cursor-pointer whitespace-nowrap"
                  >
                    <Save className="h-3 w-3" />
                    <span>Salva</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onResetCharacter}
                    className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#1b212c] px-2.5 py-1.5 text-xs font-medium text-[#a6aebc] hover:text-[#f2efe9] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Ripristina</span>
                  </button>
                </div>
              </div>

              {/* Quick Hair Color Swatches */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9aa3b2]">
                <span className="whitespace-nowrap">Tonalità capelli:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {HAIR_COLOR_SWATCHES.map((sw) => {
                    const active = customization.palette.hair.toLowerCase() === sw.color.toLowerCase();
                    return (
                      <button
                        key={sw.color}
                        type="button"
                        onClick={() => props.onUpdatePalette('hair', sw.color)}
                        title={sw.label}
                        aria-label={`Capelli: ${sw.label}`}
                        className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                          active
                            ? 'scale-110 border-[#d4a259] ring-1 ring-[#d4a259]/70'
                            : 'border-white/25 hover:scale-110 hover:border-white/60'
                        }`}
                        style={{ backgroundColor: sw.color }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Proportions + toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-2">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-[#a6aebc]">
                    <span>Altezza ({customization.proportions.height.toFixed(2)})</span>
                    <input
                      type="range"
                      min={0.25}
                      max={1.25}
                      step={0.01}
                      value={customization.proportions.height}
                      onChange={(e) => props.onUpdateProportion('height', parseFloat(e.target.value))}
                      className="studio-slider w-20"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#a6aebc]">
                    <span>Corporatura</span>
                    <input
                      type="range"
                      min={0.82}
                      max={1.25}
                      step={0.01}
                      value={customization.proportions.build}
                      onChange={(e) => props.onUpdateProportion('build', parseFloat(e.target.value))}
                      className="studio-slider w-20"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#a6aebc]">
                    <span>Testa</span>
                    <input
                      type="range"
                      min={0.88}
                      max={1.15}
                      step={0.01}
                      value={customization.proportions.headScale}
                      onChange={(e) => props.onUpdateProportion('headScale', parseFloat(e.target.value))}
                      className="studio-slider w-20"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'showCloak' as const, label: 'Mantello' },
                    { key: 'showProp' as const, label: 'Accessorio' },
                    { key: 'showHeadwear' as const, label: 'Cappello' },
                    { key: 'showGlasses' as const, label: 'Occhiali' },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => props.onToggleOption(key)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        customization[key]
                          ? 'border-[#d4a259]/70 bg-[#d4a259]/15 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#8f98a8]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fase 6–7: Modular Dressing, Presets A-F, Ribbon Strap Sliders & Manual Accessory Editor */}
              {selectedProfile.species !== 'fox' && (
                <div className="space-y-2 border-t border-white/8 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-[#d4a259]">Vestizione A–F:</span>
                    <select
                      value={dc.preset ?? 'auto'}
                      onChange={(e) =>
                        props.onUpdateDressingConfig({ preset: e.target.value as CloakAccessoryPreset })
                      }
                      className={selectClass}
                      aria-label="Configurazione mantello e accessori"
                    >
                      <option value="auto">Auto (canonico)</option>
                      <option value="cloak_only">A · Solo mantello</option>
                      <option value="pack_only">B · Zaino senza mantello</option>
                      <option value="pack_over_cloak">C · Zaino sopra mantello</option>
                      <option value="pack_under_cloak">D · Zaino sotto mantello</option>
                      <option value="strap_over_cloak">E · Tracolla sopra mantello</option>
                      <option value="satchel_side_cloak">F · Borsello laterale + mantello</option>
                    </select>

                    {customization.showCloak && customization.cloak !== 'none' && (
                      <>
                        {selectedProfile.satchel && (
                          <button
                            type="button"
                            onClick={() =>
                              props.onUpdateDressingLayer(
                                'satchelLayerMode',
                                (dc.satchelLayerMode ?? 'over_cloak') === 'over_cloak'
                                  ? 'under_cloak'
                                  : 'over_cloak',
                              )
                            }
                            className="rounded-md border border-[#d4a259]/55 bg-[#d4a259]/12 px-2 py-1 text-[11px] text-[#f0cf91] cursor-pointer whitespace-nowrap"
                          >
                            Sacca: {dc.satchelLayerMode === 'under_cloak' ? 'Sotto mantello' : 'Sopra mantello'}
                          </button>
                        )}
                        {selectedProfile.scrollTube && (
                          <button
                            type="button"
                            onClick={() =>
                              props.onUpdateDressingLayer(
                                'scrollTubeLayerMode',
                                (dc.scrollTubeLayerMode ?? 'over_cloak') === 'over_cloak'
                                  ? 'under_cloak'
                                  : 'over_cloak',
                              )
                            }
                            className="rounded-md border border-[#d4a259]/55 bg-[#d4a259]/12 px-2 py-1 text-[11px] text-[#f0cf91] cursor-pointer whitespace-nowrap"
                          >
                            Pergamena: {dc.scrollTubeLayerMode === 'under_cloak' ? 'Sotto mantello' : 'Sopra mantello'}
                          </button>
                        )}
                        {selectedProfile.backpack && (
                          <button
                            type="button"
                            onClick={() =>
                              props.onUpdateDressingLayer(
                                'backpackLayerMode',
                                (dc.backpackLayerMode ?? 'over_cloak') === 'over_cloak'
                                  ? 'under_cloak'
                                  : 'over_cloak',
                              )
                            }
                            className="rounded-md border border-[#d4a259]/55 bg-[#d4a259]/12 px-2 py-1 text-[11px] text-[#f0cf91] cursor-pointer whitespace-nowrap"
                          >
                            Zaino: {dc.backpackLayerMode === 'under_cloak' ? 'Sotto mantello' : 'Sopra mantello'}
                          </button>
                        )}
                      </>
                    )}

                    <div className="flex flex-wrap items-center gap-1 ml-auto">
                      {(
                        [
                          { key: 'showBelt', label: 'Cintura' },
                          { key: 'showStrap', label: 'Tracolla' },
                          ...(selectedProfile.satchel ? [{ key: 'showBag', label: 'Borsa' }] : []),
                          ...(selectedProfile.backpack ? [{ key: 'showBackpack', label: 'Zaino' }] : []),
                        ] as Array<{ key: 'showBelt' | 'showStrap' | 'showBag' | 'showBackpack'; label: string }>
                      ).map((t) => {
                        const on = dc[t.key] ?? true;
                        return (
                          <button
                            key={t.key}
                            type="button"
                            onClick={() => props.onUpdateDressingConfig({ [t.key]: !on })}
                            className={`rounded-md border px-2 py-0.5 text-[11px] cursor-pointer whitespace-nowrap ${
                              on
                                ? 'border-[#d4a259]/65 bg-[#d4a259]/15 text-[#f0cf91]'
                                : 'border-white/10 bg-[#1b212c] text-[#8f98a8]'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Strap Dimensions (Width, Thickness, Tension) */}
                  {(selectedProfile.satchel ||
                    selectedProfile.backpack ||
                    selectedProfile.scrollTube ||
                    customization.prop === 'net_basket') && (
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#a6aebc]">
                      <label className="flex items-center gap-1.5">
                        <span>Largh. tracolla ({Math.round((dc.strapWidth ?? 0.042) * 1000)}mm)</span>
                        <input
                          type="range"
                          min={0.022}
                          max={0.068}
                          step={0.002}
                          value={dc.strapWidth ?? 0.042}
                          onChange={(e) =>
                            props.onUpdateDressingConfig({ strapWidth: parseFloat(e.target.value) })
                          }
                          className="studio-slider w-16"
                        />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span>Spessore ({Math.round((dc.strapThickness ?? 0.014) * 1000)}mm)</span>
                        <input
                          type="range"
                          min={0.008}
                          max={0.024}
                          step={0.001}
                          value={dc.strapThickness ?? 0.014}
                          onChange={(e) =>
                            props.onUpdateDressingConfig({ strapThickness: parseFloat(e.target.value) })
                          }
                          className="studio-slider w-16"
                        />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span>Tensione ({Math.round((dc.strapTension ?? 0.55) * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={dc.strapTension ?? 0.55}
                          onChange={(e) =>
                            props.onUpdateDressingConfig({ strapTension: parseFloat(e.target.value) })
                          }
                          className="studio-slider w-16"
                        />
                      </label>
                    </div>
                  )}

                  {/* Manual Per-Accessory Transform Editor */}
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#a6aebc]">
                    <span className="font-medium text-[#b8bfcc]">Editor manuale:</span>
                    <select
                      value={activeAccId}
                      onChange={(e) => setSelectedAccId(e.target.value)}
                      className={selectClass}
                      aria-label="Seleziona accessorio da modificare"
                    >
                      {accOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    {(
                      [
                        { k: 'posX', label: 'X', min: -0.15, max: 0.15, step: 0.005 },
                        { k: 'posY', label: 'Y', min: -0.15, max: 0.15, step: 0.005 },
                        { k: 'posZ', label: 'Z', min: -0.15, max: 0.15, step: 0.005 },
                        { k: 'rotY', label: 'RotY°', min: -45, max: 45, step: 1 },
                        { k: 'scale', label: 'Scala', min: 0.65, max: 1.45, step: 0.05 },
                      ] as const
                    ).map((s) => (
                      <label key={s.k} className="flex items-center gap-1 tabular-nums">
                        <span>{s.label}</span>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={s.step}
                          value={curTr[s.k]}
                          onChange={(e) =>
                            props.onUpdateAccessoryTransform(activeAccId, {
                              [s.k]: parseFloat(e.target.value),
                            })
                          }
                          className="studio-slider w-14"
                        />
                        <span className="w-8 text-right text-[10px] text-[#c7cdd8]">
                          {s.k === 'rotY' ? curTr[s.k].toFixed(0) : curTr[s.k].toFixed(2)}
                        </span>
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => props.onResetAccessoryTransform(activeAccId)}
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#1b212c] px-2 py-0.5 text-[10px] text-[#c7cdd8] hover:text-[#f2efe9] cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Row 4: Geometric quality tier + Revision (v2 / v1) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#98a1b1] mr-1">Qualità</span>
                  {(
                    [
                      { id: 'standard', label: 'Standard (5–8k)' },
                      { id: 'high', label: 'High (10–18k)' },
                      { id: 'ultra', label: 'Ultra (20–30k)' },
                    ] as Array<{ id: QualityLevel; label: string }>
                  ).map((ql) => (
                    <button
                      key={ql.id}
                      type="button"
                      onClick={() => props.onUpdateQuality(ql.id)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        customization.qualityLevel === ql.id
                          ? 'border-[#d4a259] bg-[#d4a259]/15 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#a6aebc] hover:border-white/25'
                      }`}
                    >
                      {ql.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#98a1b1] mr-1">Revisione</span>
                  {(
                    [
                      { id: 'v2', label: 'v2 Scolpito' },
                      { id: 'v1', label: 'v1 Precedente' },
                    ] as Array<{ id: ModelRevision; label: string }>
                  ).map((rev) => (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => props.onUpdateRevision(rev.id)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        customization.modelRevision === rev.id
                          ? 'border-[#d4a259] bg-[#d4a259]/15 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#a6aebc] hover:border-white/25'
                      }`}
                    >
                      {rev.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'animate' && (
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={props.onTogglePlay}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#d4a259] text-[#11151c] hover:bg-[#e0b26d] cursor-pointer shrink-0"
                  aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </button>
                {ANIMATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => props.onChangeAnimation(preset.id)}
                    title={preset.description}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      animationId === preset.id
                        ? 'border-[#d4a259] bg-[#d4a259]/14 text-[#f0cf91]'
                        : 'border-white/10 bg-[#1b212c] text-[#c7cdd8] hover:border-white/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-[#a6aebc]">
                  <span>Velocità</span>
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    value={animationSpeed}
                    onChange={(e) => props.onChangeSpeed(parseFloat(e.target.value))}
                    className="studio-slider w-24"
                  />
                  <span className="w-8 text-right text-[#f2efe9] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                    {animationSpeed.toFixed(1)}×
                  </span>
                </label>

                <button
                  type="button"
                  onClick={props.onToggleTurntable}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    turntable
                      ? 'border-[#d4a259] bg-[#d4a259]/14 text-[#f0cf91]'
                      : 'border-white/10 bg-[#1b212c] text-[#a6aebc]'
                  }`}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Rotazione</span>
                </button>
              </div>
            </div>
          )}

          {activeSection === 'export' && (
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              {/* Live synced 2D portrait preview */}
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#11151d] p-2 shrink-0">
                <div className="relative h-16 w-16 overflow-hidden rounded-md bg-[radial-gradient(circle_at_50%_40%,#2d374a_0%,#171d27_70%,#10141c_100%)]">
                  {portraitUrl ? (
                    <img
                      src={portraitUrl}
                      alt={`Ritratto 2D di ${customization.customName?.trim() || selectedProfile.name}`}
                      className={`h-full w-full object-contain ${regeneratingPortrait ? 'opacity-40' : 'opacity-100'}`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-[#8e97a6]">
                      ...
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-[#f2efe9]">
                    Ritratto 2D · {portraitSize}×{portraitSize}
                  </p>
                  <div className="flex items-center gap-1">
                    {([512, 1024] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => props.onChangePortraitSize(sz)}
                        className={`rounded border px-1.5 py-0.5 text-[10px] tabular-nums cursor-pointer ${
                          portraitSize === sz
                            ? 'border-[#d4a259] bg-[#d4a259]/20 text-[#f0cf91]'
                            : 'border-white/10 bg-[#1b212c] text-[#9aa3b2]'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {sz}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={regeneratingPortrait}
                      onClick={props.onRegeneratePortrait}
                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/12 bg-[#1b212c] text-[#c7cdd8] hover:border-[#d4a259]/60 cursor-pointer disabled:opacity-50"
                      title="Rigenera ritratto 2D dal modello 3D attuale"
                    >
                      <RefreshCw className={`h-2.5 w-2.5 ${regeneratingPortrait ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => props.onExportGLB(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#d4a259] px-3.5 py-2 text-xs font-semibold text-[#11151c] hover:bg-[#e0b26d] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>GLB animato (6 clip)</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={props.onExportZIP}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#d4a259]/60 bg-[#d4a259]/12 px-3.5 py-2 text-xs font-semibold text-[#f0cf91] hover:bg-[#d4a259]/22 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>{zipProgress ?? 'ZIP 13 cartelle (GLB+PNG+JSON)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onExportPortraitPNG(portraitSize)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/14 bg-[#1b212c] px-3 py-2 text-xs font-medium text-[#f2efe9] hover:border-[#d4a259]/60 cursor-pointer whitespace-nowrap"
                    title="Esporta ritratto trasparente RGBA derivato dal modello 3D"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#d4a259]" />
                    <span>Ritratto {portraitSize}px</span>
                  </button>
                  {FANTASY_PORTRAITS_JPG[selectedProfile.id] && (
                    <button
                      type="button"
                      onClick={props.onExportPortraitJPG}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4a259]/55 bg-[#d4a259]/14 px-3 py-2 text-xs font-medium text-[#f0cf91] hover:bg-[#d4a259]/24 cursor-pointer whitespace-nowrap"
                      title="Scarica il ritratto illustrato 2D fantasy in formato JPEG"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>JPEG 2D Fantasy</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => props.onExportGLB(false)}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/14 bg-[#1b212c] px-3 py-2 text-xs font-medium text-[#f2efe9] hover:border-white/30 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>GLB statico</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={props.onExportLineupGLB}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/14 bg-[#1b212c] px-3 py-2 text-xs font-medium text-[#c7cdd8] hover:border-white/30 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Scena 13 GLB</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onExportPNG}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/14 bg-[#1b212c] px-3 py-2 text-xs font-medium text-[#c7cdd8] hover:border-white/30 cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Vista PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onExportJSON}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/14 bg-[#1b212c] px-3 py-2 text-xs font-medium text-[#c7cdd8] hover:border-white/30 cursor-pointer whitespace-nowrap"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>character-info.json</span>
                  </button>
                </div>

                {lastVerification ? (
                  <div className="flex items-center gap-2 text-xs text-[#9ed6a9]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lastVerification.filename} — {(lastVerification.bytes / 1024).toFixed(1)} KB ·{' '}
                      {lastVerification.message}
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#9aa2b2]">
                    Ogni cartella dello ZIP contiene <span className="text-[#d4dae4]">character.glb</span>,{' '}
                    <span className="text-[#d4dae4]">portrait.png</span> (alfa trasparente {portraitSize}×{portraitSize}) e{' '}
                    <span className="text-[#d4dae4]">character-info.json</span>.
                  </p>
                )}
              </div>
            </div>
          )}

          {activeSection === 'settings' && (
            <div className="space-y-2.5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-[#98a1b1]">
                    <Sun className="h-3.5 w-3.5" /> Luce
                  </span>
                  {(
                    [
                      { id: 'studio', label: 'Studio' },
                      { id: 'daylight', label: 'Giorno' },
                      { id: 'sunset', label: 'Tramonto' },
                      { id: 'moonlight', label: 'Luna' },
                    ] as Array<{ id: LightingPresetId; label: string }>
                  ).map((lp) => (
                    <button
                      key={lp.id}
                      type="button"
                      onClick={() => props.onChangeLighting(lp.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap ${
                        lightingPreset === lp.id
                          ? 'border-[#d4a259] bg-[#d4a259]/14 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#c7cdd8]'
                      }`}
                    >
                      {lp.label}
                    </button>
                  ))}
                  <input
                    type="range"
                    min={0.4}
                    max={1.8}
                    step={0.05}
                    value={lightIntensity}
                    onChange={(e) => props.onChangeLightIntensity(parseFloat(e.target.value))}
                    className="studio-slider w-20 ml-1"
                    aria-label="Intensità luce"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#98a1b1]">Sfondo</span>
                  <select
                    value={backgroundPreset}
                    onChange={(e) => props.onChangeBackground(e.target.value as BackgroundPresetId)}
                    className={selectClass}
                  >
                    <option value="obsidian">Ossidiana</option>
                    <option value="slate">Ardesia</option>
                    <option value="parchment">Pergamena scura</option>
                    <option value="forest">Bosco</option>
                    <option value="night">Notte</option>
                  </select>

                  <span className="ml-1 inline-flex items-center gap-1 text-xs text-[#98a1b1]">
                    <Camera className="h-3.5 w-3.5" /> Vista
                  </span>
                  {(
                    [
                      { id: 'full', label: 'Fronte' },
                      { id: 'back', label: 'Retro' },
                      { id: 'profile', label: 'Lato DX' },
                      { id: 'profile_left', label: 'Lato SX' },
                      { id: 'three_quarter', label: '3/4' },
                      { id: 'top', label: 'Alto' },
                      { id: 'bust', label: 'Volto' },
                    ] as Array<{ id: CameraPresetId; label: string }>
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => props.onSelectCamera(cam.id)}
                      className={`rounded-md border px-2 py-1 text-xs cursor-pointer whitespace-nowrap ${
                        cameraPreset === cam.id
                          ? 'border-[#d4a259] bg-[#d4a259]/14 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#c7cdd8]'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={props.onTogglePedestal}
                    className={`rounded-md border px-2 py-1 text-xs cursor-pointer whitespace-nowrap ${
                      showPedestal ? 'border-[#d4a259]/70 bg-[#d4a259]/14 text-[#f0cf91]' : 'border-white/10 bg-[#1b212c] text-[#8f98a8]'
                    }`}
                  >
                    Piedistallo
                  </button>
                  <button
                    type="button"
                    onClick={props.onToggleGuidedMode}
                    className={`rounded-md border px-2 py-1 text-xs cursor-pointer whitespace-nowrap ${
                      guidedMode ? 'border-[#d4a259]/70 bg-[#d4a259]/14 text-[#f0cf91]' : 'border-white/10 bg-[#1b212c] text-[#8f98a8]'
                    }`}
                  >
                    Guida
                  </button>
                </div>
              </div>

              {/* Row 2: Inspection mode + Quality Control report */}
              <div className="flex flex-col gap-2 border-t border-white/8 pt-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#98a1b1] mr-1">Ispezione</span>
                  {(
                    [
                      { id: 'shaded', label: 'Ombreggiato' },
                      { id: 'wireframe', label: 'Wireframe' },
                      { id: 'normals', label: 'Normali' },
                      { id: 'clay', label: 'Argilla' },
                    ] as Array<{ id: InspectionMode; label: string }>
                  ).map((im) => (
                    <button
                      key={im.id}
                      type="button"
                      onClick={() => props.onChangeInspectionMode(im.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap ${
                        inspectionMode === im.id
                          ? 'border-[#d4a259] bg-[#d4a259]/14 text-[#f0cf91]'
                          : 'border-white/10 bg-[#1b212c] text-[#c7cdd8]'
                      }`}
                    >
                      {im.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => props.onToggleOption('flatShading')}
                    className={`rounded-md border px-2 py-1 text-xs cursor-pointer whitespace-nowrap ${
                      customization.flatShading ? 'border-[#d4a259]/70 bg-[#d4a259]/14 text-[#f0cf91]' : 'border-white/10 bg-[#1b212c] text-[#8f98a8]'
                    }`}
                  >
                    Flat Low-poly
                  </button>
                </div>

                {qualityReport && (
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span
                        className={
                          qualityReport.allPassed
                            ? 'text-[#8fd99c] font-semibold'
                            : 'text-[#f07a6e] font-semibold'
                        }
                      >
                        Controllo: {qualityReport.allPassed ? 'SUPERATO' : 'VERIFICARE'} ·{' '}
                        {qualityReport.intersectionCount ?? 0} errori ·{' '}
                        {qualityReport.warningCount ?? 0} avvisi
                      </span>
                      <button
                        type="button"
                        onClick={props.onRecheckQuality}
                        className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#1b212c] px-2 py-0.5 text-[10px] text-[#e7e2d8] hover:border-[#d4a259]/70 cursor-pointer"
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        <span>Ripeti controllo</span>
                      </button>
                      {qualityReport.items.map((item) => {
                        const st = item.status ?? (item.ok ? 'ok' : 'fail');
                        const cls =
                          st === 'ok'
                            ? 'text-[#8fd99c]'
                            : st === 'warn'
                              ? 'text-[#e9c46a] font-medium'
                              : 'text-[#f07a6e] font-medium';
                        const icon = st === 'ok' ? '●' : st === 'warn' ? '▲' : '✗';
                        const tip = [
                          item.detail,
                          item.location ? `Pos: ${item.location}` : '',
                          item.autoCorrection ? `Fix: ${item.autoCorrection}` : '',
                        ]
                          .filter(Boolean)
                          .join(' | ');
                        return (
                          <span key={item.id} title={tip} className={cls}>
                            {icon} {item.label}
                          </span>
                        );
                      })}
                    </div>
                    {qualityReport.animationCollisions && qualityReport.animationCollisions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#9aa3b2]">
                        <span className="font-medium text-[#b8bfcc]">Animazioni:</span>
                        {qualityReport.animationCollisions.map((ac) => (
                          <span
                            key={ac.id}
                            title={ac.detail}
                            className={
                              ac.status === 'ok'
                                ? 'text-[#8fd99c]'
                                : ac.status === 'warn'
                                  ? 'text-[#e9c46a]'
                                  : 'text-[#f07a6e]'
                            }
                          >
                            {ac.status === 'ok' ? '●' : ac.status === 'warn' ? '▲' : '✗'} {ac.component}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
