export type HairStyle =
  | 'ponytail'
  | 'neat_short'
  | 'bun_pins'
  | 'hooded_short'
  | 'royal_braid'
  | 'scholar_gray'
  | 'rugged_short'
  | 'wavy_bob'
  | 'helmet_crop'
  | 'forest_braid'
  | 'bard_swept'
  | 'wild_ram'
  | 'astronomer_long'
  | 'forge_tied'
  | 'runner_spiky'
  | 'serene_long'
  | 'curly';

export type HeadwearType =
  | 'none'
  | 'brass_goggles'
  | 'deep_hood'
  | 'sailor_cap'
  | 'canvas_hat'
  | 'multiples_crown'
  | 'scholar_beret'
  | 'lighthouse_cap'
  | 'merchant_hat'
  | 'alchemist_hood'
  | 'forge_bandana'
  | 'round_glasses'
  | 'leaf_crown'
  | 'healer_veil'
  | 'captain_helm'
  | 'traveler_hat'
  | 'sage_circlet';

export type OutfitStyle =
  | 'adventurer'
  | 'inventor'
  | 'wanderer'
  | 'guardian'
  | 'scholar'
  | 'sailor_jacket'
  | 'striped_shirt'
  | 'oilskin_jacket'
  | 'greatcoat'
  | 'geographer'
  | 'merchant'
  | 'alchemist'
  | 'blacksmith'
  | 'librarian'
  | 'druid'
  | 'healer'
  | 'captain'
  | 'peddler'
  | 'sage';

export type CloakStyle =
  | 'none'
  | 'short_cape'
  | 'long_cloak'
  | 'split_mantle'
  | 'shoulder_drape'
  | 'leaf_cape'
  | 'scarf_only';

export type PropStyle =
  | 'none'
  | 'rolled_map'
  | 'gear_wrench'
  | 'orb_staff'
  | 'oar'
  | 'light_orb'
  | 'unlit_lantern'
  | 'net_basket'
  | 'hand_lantern'
  | 'open_ledger'
  | 'compass_staff'
  | 'lantern_staff'
  | 'multiples_scepter'
  | 'proportion_staff'
  | 'astrolabe_spyglass'
  | 'merchant_ledger'
  | 'alchemist_flasks'
  | 'forge_hammer'
  | 'tome_book'
  | 'druid_staff'
  | 'healer_staff'
  | 'captain_sword'
  | 'peddler_staff'
  | 'sage_staff_book';

export type BeardStyle = 'none' | 'short_beard' | 'long_wise' | 'pointed';

export type PoseStyle = 'neutral' | 'crouch' | 'open_arms' | 'stooped' | 'composed';

export type CharacterCategory = 'protagonisti' | 'principale' | 'preludio';

export type QualityLevel = 'standard' | 'high' | 'ultra';

export type ModelRevision = 'v2' | 'v1';

export type InspectionMode = 'shaded' | 'wireframe' | 'normals' | 'clay';

export type LayerMode = 'over_cloak' | 'under_cloak';

export type CloakAccessoryPreset =
  | 'auto'
  | 'cloak_only'
  | 'pack_only'
  | 'pack_over_cloak'
  | 'pack_under_cloak'
  | 'strap_over_cloak'
  | 'satchel_side_cloak';

export type AnchorPointId =
  | 'shoulder_left'
  | 'shoulder_right'
  | 'chest'
  | 'back'
  | 'waist'
  | 'hip_left'
  | 'hip_right'
  | 'hand_left'
  | 'hand_right';

export interface AccessoryTransform {
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  anchor?: AnchorPointId;
}

export interface DressingConfig {
  satchelLayerMode: LayerMode;
  backpackLayerMode: LayerMode;
  scrollTubeLayerMode: LayerMode;
  preset?: CloakAccessoryPreset;
  strapWidth?: number;
  strapThickness?: number;
  strapTension?: number;
  showStrap?: boolean;
  showBag?: boolean;
  showBackpack?: boolean;
  showBelt?: boolean;
}

export interface IntersectionCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  minClearance?: number;
  component?: string;
  location?: string;
  type?: string;
  autoCorrection?: string;
}

export interface CharacterPalette {
  primary: string;
  secondary: string;
  accent: string;
  hair: string;
  skin: string;
  metal: string;
  boots: string;
  eyes: string;
}

export interface CharacterProportions {
  height: number; // 0.25 to 1.25 (Timo = 0.35, Viandante Grigio = 1.08)
  build: number; // 0.80 to 1.28
  headScale: number; // 0.88 to 1.35
}

export interface CharacterCustomization {
  palette: CharacterPalette;
  proportions: CharacterProportions;
  hairStyle: HairStyle;
  headwear: HeadwearType;
  outfit: OutfitStyle;
  cloak: CloakStyle;
  prop: PropStyle;
  beard: BeardStyle;
  qualityLevel: QualityLevel;
  modelRevision: ModelRevision;
  showCloak: boolean;
  showProp: boolean;
  showHeadwear: boolean;
  showGlasses: boolean;
  flatShading: boolean;
  wireframe: boolean;
  customName?: string;
  dressingConfig?: DressingConfig;
  accessoryTransforms?: Record<string, AccessoryTransform>;
}

export interface CharacterProfile {
  id: string;
  index: number;
  name: string;
  role: string;
  canonical: boolean;
  category: CharacterCategory;
  ageLabel?: string;
  faction: string;
  description: string;
  traits: string[];
  species?: 'human' | 'fox';
  poseStyle?: PoseStyle;
  hairStyle: HairStyle;
  headwear: HeadwearType;
  outfit: OutfitStyle;
  cloak: CloakStyle;
  prop: PropStyle;
  beard: BeardStyle;
  allowBeard?: boolean;
  feminine: boolean;
  hasEmblem: boolean;
  emblemGlyph:
    | 'compass'
    | 'gear'
    | 'moon'
    | 'multiples'
    | 'ratio'
    | 'lighthouse'
    | 'scales'
    | 'flask'
    | 'anvil'
    | 'book'
    | 'leaf'
    | 'herb'
    | 'shield'
    | 'pack'
    | 'sun'
    | 'anchor'
    | 'net'
    | 'paw';
  faceShadow?: boolean;
  hiddenFace?: boolean;
  glowingEyes?: boolean;
  backpack?: boolean;
  bigPack?: boolean;
  satchel?: boolean;
  scrollTube?: boolean;
  keyRing?: boolean;
  goldTrim?: boolean;
  gloves?: boolean;
  glassesDefault?: boolean;
  skirtLength?: 'none' | 'short' | 'long' | 'tabard';
  defaultPalette: CharacterPalette;
  defaultProportions: CharacterProportions;
}

export type AnimationId = 'idle' | 'walk' | 'run' | 'talk' | 'greeting' | 'turn';

export type LightingPresetId = 'studio' | 'sunset' | 'moonlight' | 'daylight';

export type BackgroundPresetId = 'obsidian' | 'slate' | 'parchment' | 'forest' | 'night';

export type CameraPresetId =
  | 'full'
  | 'bust'
  | 'back'
  | 'profile'
  | 'profile_left'
  | 'three_quarter'
  | 'top'
  | 'gallery';

export type AppSection =
  | 'gallery'
  | 'generate'
  | 'customize'
  | 'animate'
  | 'export'
  | 'settings';

export type ViewMode = 'grid' | 'single' | 'lineup';

export interface MeshStats {
  triangles: number;
  vertices: number;
  meshes: number;
  nodes: number;
}

export interface QualityCheckItem {
  id: string;
  label: string;
  ok: boolean;
  status?: 'ok' | 'warn' | 'fail';
  detail: string;
  component?: string;
  location?: string;
  type?: string;
  autoCorrection?: string;
}

export interface QualityCheckReport {
  characterId: string;
  characterName: string;
  qualityLevel: QualityLevel;
  modelRevision: ModelRevision;
  triangles: number;
  minTarget: number;
  maxTarget: number;
  allPassed: boolean;
  items: QualityCheckItem[];
  intersectionCount?: number;
  warningCount?: number;
  animationCollisions?: IntersectionCheckItem[];
}

export interface GLBVerificationResult {
  filename: string;
  valid: boolean;
  bytes: number;
  meshes: number;
  animations: string[];
  message: string;
}

export interface SavedCharacterSnapshot {
  id: string;
  characterId: string;
  label: string;
  savedAt: string;
  customization: CharacterCustomization;
}
