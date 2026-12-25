import * as THREE from 'three';
import {
  TERRARKANA_CHARACTERS,
  canCharacterHaveBeard,
  createDefaultCustomization,
} from '../../studio-3d/src/data/characters.ts';
import { buildCharacterModel } from '../../studio-3d/src/three/characterBuilder.ts';
import {
  renderCharacterPortraitDataURL,
  type PortraitBackground,
  type PortraitFraming,
  type PortraitResolution,
} from '../../studio-3d/src/three/portraitRenderer.ts';
import type {
  CharacterCustomization,
  CharacterProfile,
  SavedCharacterSnapshot,
} from '../../studio-3d/src/types/character.ts';
import { normalize3DCharacterHeight } from './data/characterHeights.ts';

export const STUDIO_CUSTOMIZATIONS_KEY = 'terrarkana_customizations_v1';
export const STUDIO_SNAPSHOTS_KEY = 'terrarkana_snapshots_v1';
export const STUDIO_CUSTOM_CHARS_KEY = 'terrarkana_custom_characters_v1';
export const STUDIO_PORTRAITS_3D_KEY = 'terrarkana_portraits_3d_v2';
export const STUDIO_APPLIED_GAME_KEY = 'terrarkana_applied_game_ids_v1';
export const STUDIO_PORTRAIT_STYLE_KEY = 'terrarkana_portrait_style_v1';
export const STUDIO_UPDATED_EVENT = 'terrarkana:studio-updated';

export type StoredPortraitStyle = 'auto' | 'fantasy_2d' | 'model_3d';

export function getStoredPortraitStyle(): StoredPortraitStyle {
  if (!canUseStorage()) return 'auto';
  try {
    const raw = window.localStorage.getItem(STUDIO_PORTRAIT_STYLE_KEY);
    if (raw === 'fantasy_2d' || raw === 'model_3d' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignora errori storage
  }
  return 'auto';
}

export function setStoredPortraitStyle(style: StoredPortraitStyle): void {
  if (!canUseStorage()) return;
  try {
    const prev = window.localStorage.getItem(STUDIO_PORTRAIT_STYLE_KEY);
    window.localStorage.setItem(STUDIO_PORTRAIT_STYLE_KEY, style);
    if (prev !== style) {
      notifyStudioUpdated();
    }
  } catch {
    // Ignora errori quota
  }
}

export function getAllCanonicalStudioIds(): string[] {
  return TERRARKANA_CHARACTERS.map((c) => c.id);
}

const GAME_ALIAS_TO_STUDIO_ID: Record<string, string> = {
  nira: 'nira',
  compagna_nira: 'nira',
  compagna_nira_scena: 'nira',
  aren: 'aren',
  compagno_aren: 'aren',
  compagno_aren_scena: 'aren',
  timo: 'timo',
  timo_preludio: 'timo',
  timo_compagno_preludio: 'timo',
  eldrin: 'eldrin',
  ilde: 'ilde',
  ismara: 'ismara',
  nereo: 'nereo',
  nereo_sanctuarium: 'nereo',
  pelagio: 'pelagio',
  pelagio_sanctuarium: 'pelagio',
  pelagio_chora: 'pelagio',
  pelagio_chora_porto: 'pelagio',
  aurelia: 'aurelia',
  viandante_grigio: 'viandante_grigio',
  viandante: 'viandante_grigio',
  'viandante grigio': 'viandante_grigio',
  aurel: 'viandante_grigio',
  tessa: 'tessa',
  ermete: 'ermete',
  donna_laodice: 'donna_laodice',
  'donna laodice': 'donna_laodice',
  laodice: 'donna_laodice',
  callisto: 'callisto',
  callisto_chora: 'callisto',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function notifyStudioUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
  }
}

export function resolveStudioCharacterId(idOrPathOrName?: string | null): string | null {
  if (!idOrPathOrName) return null;
  let raw = idOrPathOrName.trim().toLowerCase();
  if (raw.includes('/')) {
    raw = raw.split('/').pop() || raw;
  }
  raw = raw.replace(/\.(png|jpg|jpeg|glb|gltf)$/i, '');
  if (raw.endsWith('_ritratto')) {
    raw = raw.slice(0, -9);
  }
  if (raw in GAME_ALIAS_TO_STUDIO_ID) {
    return GAME_ALIAS_TO_STUDIO_ID[raw];
  }
  const byPrefix = Object.keys(GAME_ALIAS_TO_STUDIO_ID).find(
    (k) => raw.startsWith(`${k}_`) || raw.startsWith(`${k} `)
  );
  return byPrefix ? GAME_ALIAS_TO_STUDIO_ID[byPrefix] : null;
}

export function loadCustomCharacters(): CharacterProfile[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_CUSTOM_CHARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CharacterProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomCharacters(list: CharacterProfile[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STUDIO_CUSTOM_CHARS_KEY, JSON.stringify(list));
  } catch {
    // Ignora errori quota
  }
}

export function getAllStudioCharacters(): CharacterProfile[] {
  return [...TERRARKANA_CHARACTERS, ...loadCustomCharacters()];
}

export function loadStudioCustomizations(
  profiles: CharacterProfile[] = getAllStudioCharacters()
): Record<string, CharacterCustomization> {
  const base: Record<string, CharacterCustomization> = {};
  for (const profile of profiles) {
    base[profile.id] = createDefaultCustomization(profile);
  }
  if (!canUseStorage()) return base;
  try {
    const raw = window.localStorage.getItem(STUDIO_CUSTOMIZATIONS_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Record<string, Partial<CharacterCustomization>>;
    for (const profile of profiles) {
      const override = saved[profile.id];
      if (!override) continue;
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

    // Migrazione una tantum: rimuove le vecchie lanterne predefinite (il gioco è ambientato di giorno)
    const DAYTIME_PROPS_MIGRATION_KEY = 'terrarkana_daytime_props_v1';
    if (!window.localStorage.getItem(DAYTIME_PROPS_MIGRATION_KEY)) {
      const daytimeReplacements: Record<string, CharacterCustomization['prop']> = {
        viandante_grigio: 'compass_staff',
        ermete: 'astrolabe_spyglass',
        callisto: 'gear_wrench',
      };
      let changed = false;
      for (const [charId, nextProp] of Object.entries(daytimeReplacements)) {
        const entry = base[charId];
        if (!entry) continue;
        if (
          entry.prop === 'unlit_lantern' ||
          entry.prop === 'hand_lantern' ||
          entry.prop === 'lantern_staff'
        ) {
          base[charId] = { ...entry, prop: nextProp };
          removeStored3DPortrait(charId);
          changed = true;
        }
      }
      if (changed) {
        window.localStorage.setItem(STUDIO_CUSTOMIZATIONS_KEY, JSON.stringify(base));
      }
      window.localStorage.setItem(DAYTIME_PROPS_MIGRATION_KEY, '1');
    }

    // Migrazione una tantum: aumenta il contrasto tra il volto di Aurelia e i capelli bianco-argento
    const AURELIA_CONTRAST_KEY = 'terrarkana_aurelia_contrast_v1';
    if (!window.localStorage.getItem(AURELIA_CONTRAST_KEY)) {
      const aur = base['aurelia'];
      if (aur && aur.palette) {
        const oldSkin = aur.palette.skin?.toLowerCase();
        const oldHair = aur.palette.hair?.toLowerCase();
        if (oldSkin === '#f2d9c8' || oldHair === '#d5dbe5') {
          base['aurelia'] = {
            ...aur,
            palette: {
              ...aur.palette,
              skin: oldSkin === '#f2d9c8' ? '#d49c79' : aur.palette.skin,
              hair: oldHair === '#d5dbe5' ? '#e8edf5' : aur.palette.hair,
            },
          };
          removeStored3DPortrait('aurelia');
          window.localStorage.setItem(STUDIO_CUSTOMIZATIONS_KEY, JSON.stringify(base));
        }
      }
      window.localStorage.setItem(AURELIA_CONTRAST_KEY, '1');
    }
  } catch {
    // Ignora JSON corrotto
  }
  return base;
}

export function saveStudioCustomizations(
  customizations: Record<string, CharacterCustomization>
): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STUDIO_CUSTOMIZATIONS_KEY, JSON.stringify(customizations));
  } catch {
    // Ignora errori quota
  }
}

export function loadStudioSnapshots(): SavedCharacterSnapshot[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCharacterSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveStudioSnapshots(snapshots: SavedCharacterSnapshot[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STUDIO_SNAPSHOTS_KEY, JSON.stringify(snapshots));
  } catch {
    // Ignora errori quota
  }
}

export function loadAppliedGameIds(): string[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_APPLIED_GAME_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function saveAppliedGameIds(ids: string[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STUDIO_APPLIED_GAME_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignora errori quota
  }
}

export function loadStored3DPortraits(): Record<string, string> {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(STUDIO_PORTRAITS_3D_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveStored3DPortrait(characterId: string, dataUrl: string): void {
  if (!canUseStorage()) return;
  try {
    const current = loadStored3DPortraits();
    current[characterId] = dataUrl;
    window.localStorage.setItem(STUDIO_PORTRAITS_3D_KEY, JSON.stringify(current));
  } catch {
    // Se il localStorage è pieno, ignora silenziosamente senza bloccare il gioco
  }
}

export function removeStored3DPortrait(characterId: string): void {
  if (!canUseStorage()) return;
  try {
    const current = loadStored3DPortraits();
    delete current[characterId];
    window.localStorage.setItem(STUDIO_PORTRAITS_3D_KEY, JSON.stringify(current));
  } catch {
    // Ignora errori quota
  }
}

/**
 * Restituisce il ritratto 2D derivato dal modello 3D in base alla preferenza nelle Impostazioni:
 * - 'fantasy_2d': restituisce sempre null (usa i ritratti 2D fantasy originali).
 * - 'auto' (predefinito): usa il ritratto 3D SOLO se il personaggio è stato personalizzato e applicato al gioco.
 * - 'model_3d': usa il ritratto 3D salvato per tutti i personaggi.
 */
export function getAppliedGamePortrait(
  idOrPathOrName?: string | null,
  styleOverride?: StoredPortraitStyle
): string | null {
  const studioId = resolveStudioCharacterId(idOrPathOrName);
  if (!studioId) return null;
  const style = styleOverride ?? getStoredPortraitStyle();
  if (style === 'fantasy_2d') return null;
  if (style === 'auto' && !loadAppliedGameIds().includes(studioId)) {
    return null;
  }
  const portraits = loadStored3DPortraits();
  return portraits[studioId] ?? null;
}

/**
 * Genera e memorizza su richiesta i ritratti 2D derivati dai nuovi modelli 3D
 * per gli ID indicati (es. Nira, Aren e Timo sulla schermata iniziale).
 */
export function ensure3DPortraitsForIds(
  ids: string[],
  size: PortraitResolution = 512
): Record<string, string> {
  if (typeof document === 'undefined') return {};
  const cached = loadStored3DPortraits();
  const missingIds = ids.filter((id) => !cached[id]);
  if (missingIds.length === 0) return cached;

  const profiles = getAllStudioCharacters();
  const customizations = loadStudioCustomizations(profiles);
  let changed = false;
  for (const id of missingIds) {
    const profile = profiles.find((c) => c.id === id);
    if (!profile) continue;
    const cust = customizations[profile.id] ?? createDefaultCustomization(profile);
    try {
      const dataUrl = renderCharacterPortraitDataURL(profile, cust, {
        size,
        framing: 'portrait',
        background: 'transparent',
      });
      if (dataUrl) {
        cached[id] = dataUrl;
        saveStored3DPortrait(id, dataUrl);
        changed = true;
      }
    } catch {
      // Fallisce silenziosamente se il browser non ha contesto WebGL disponibile
    }
  }
  if (changed) notifyStudioUpdated();
  return cached;
}

/**
 * Applica immediatamente un personaggio (modello 3D + ritratto 2D derivato dal 3D) al gioco Terrarkana.
 */
export function applyCharacterToGame(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  options?: {
    portraitDataUrl?: string | null;
    portraitSize?: PortraitResolution;
    framing?: PortraitFraming;
    background?: PortraitBackground;
  }
): string | null {
  const allCustomizations = loadStudioCustomizations();
  allCustomizations[profile.id] = customization;
  saveStudioCustomizations(allCustomizations);

  const applied = loadAppliedGameIds();
  if (!applied.includes(profile.id)) {
    saveAppliedGameIds([...applied, profile.id]);
  }

  let portraitUrl = options?.portraitDataUrl ?? null;
  if (!portraitUrl) {
    portraitUrl = renderCharacterPortraitDataURL(profile, customization, {
      size: options?.portraitSize ?? 512,
      framing: options?.framing ?? 'portrait',
      background: options?.background ?? 'transparent',
    });
  }
  if (portraitUrl) {
    saveStored3DPortrait(profile.id, portraitUrl);
  }

  notifyStudioUpdated();
  return portraitUrl;
}

/**
 * Ripristina l'aspetto predefinito nel gioco per un personaggio canonico.
 */
export function clearCharacterGameOverride(characterId: string): void {
  const applied = loadAppliedGameIds().filter((id) => id !== characterId);
  saveAppliedGameIds(applied);
  removeStored3DPortrait(characterId);
  notifyStudioUpdated();
}

export function isCharacterAppliedToGame(characterId: string): boolean {
  return loadAppliedGameIds().includes(characterId);
}

/**
 * Restituisce true se un personaggio ha un modello 3D procedurale generabile in tempo reale
 * dallo studio integrato (tutti i canonici + quelli creati dall'utente).
 */
export function hasProceduralStudioModel(idOrPathOrName?: string | null): boolean {
  const studioId = resolveStudioCharacterId(idOrPathOrName);
  if (!studioId) return false;
  return TERRARKANA_CHARACTERS.some((c) => c.id === studioId);
}

export interface BuiltGameCharacter3D {
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  clips: Record<string, THREE.AnimationClip>;
  studioId: string;
  dispose: () => void;
}

/**
 * Costruisce un modello 3D procedurale normalizzato in altezza (con piedi esattamente a y = 0)
 * e dotato di AnimationMixer e 6 clip (Idle, Walk, Run, Talk, Greeting, Turn) per il mondo 3D di Terrarkana.
 * Rispetta automaticamente la regola del cappuccio di Viandante Grigio / Aurel.
 */
export function buildUnifiedGameCharacter3D(
  idOrPathOrName: string,
  targetWorldHeight: number,
  maxAnisotropy = 4
): BuiltGameCharacter3D | null {
  if (typeof document === 'undefined') return null;
  const studioId = resolveStudioCharacterId(idOrPathOrName);
  if (!studioId) return null;

  const profile = getAllStudioCharacters().find((c) => c.id === studioId);
  if (!profile) return null;

  const allCust = loadStudioCustomizations([profile]);
  const rawCust = allCust[profile.id] ?? createDefaultCustomization(profile);

  // Aurel e Viandante Grigio condividono lo stesso personaggio canonico: cambia solo il cappuccio!
  const lower = idOrPathOrName.trim().toLowerCase();
  const isExplicitAurel = lower.includes('aurel') && !lower.includes('aurelia');
  const cust: CharacterCustomization =
    profile.id === 'viandante_grigio' && isExplicitAurel
      ? {
          ...rawCust,
          headwear: 'deep_hood',
          showHeadwear: false,
        }
      : rawCust;

  try {
    const built = buildCharacterModel(profile, cust, maxAnisotropy);
    normalize3DCharacterHeight(built.root, targetWorldHeight);
    built.root.name = `studio_3d_${studioId}`;

    // Avvia animazione Idle fluida di default
    if (built.clips.idle) {
      const idleAction = built.mixer.clipAction(built.clips.idle);
      idleAction.play();
    }

    return {
      group: built.root,
      mixer: built.mixer,
      clips: built.clips,
      studioId,
      dispose: built.dispose,
    };
  } catch (err) {
    console.warn(`[Terrarkana Studio] Fallback sprite per "${idOrPathOrName}":`, err);
    return null;
  }
}

/**
 * Crea un nuovo personaggio personalizzato a partire da un template (es. Nira o Aren)
 * senza mai sovrascrivere i personaggi canonici.
 */
export function createCustomCharacterProfile(options: {
  name: string;
  role: string;
  baseTemplateId?: string;
  species?: 'human' | 'fox';
}): { profile: CharacterProfile; customization: CharacterCustomization } {
  const existing = getAllStudioCharacters();
  const base =
    existing.find((c) => c.id === options.baseTemplateId) ?? TERRARKANA_CHARACTERS[0];
  const slug = options.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const uniqueId = `custom_${slug || 'eroe'}_${Date.now().toString(36).slice(-4)}`;
  const nextIndex = existing.length + 1;

  const profile: CharacterProfile = {
    ...base,
    id: uniqueId,
    index: nextIndex,
    name: options.name.trim() || `Nuovo Personaggio ${nextIndex}`,
    role: options.role.trim() || 'Personaggio personalizzato',
    canonical: false,
    species: options.species ?? base.species ?? 'human',
    description: `Variante personalizzata creata nel Character Creator a partire da ${base.name}.`,
    traits: ['Personalizzato', `Base: ${base.name}`],
    defaultPalette: { ...base.defaultPalette },
    defaultProportions: { ...base.defaultProportions },
  };

  const baseCust = loadStudioCustomizations([base])[base.id] ?? createDefaultCustomization(base);
  const customization: CharacterCustomization = {
    ...baseCust,
    customName: profile.name,
    palette: { ...baseCust.palette },
    proportions: { ...baseCust.proportions },
    dressingConfig: baseCust.dressingConfig ? { ...baseCust.dressingConfig } : undefined,
    accessoryTransforms: baseCust.accessoryTransforms
      ? { ...baseCust.accessoryTransforms }
      : undefined,
  };

  return { profile, customization };
}
