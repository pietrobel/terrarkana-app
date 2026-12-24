import {
  renderAllCharacterPortraits,
  renderCharacterPortraitDataURL,
  type PortraitResolution,
} from './portraitRenderer';
import type { CharacterCustomization, CharacterProfile } from '../types/character';

/**
 * Wrappers routing gallery thumbnails through the unified dedicated
 * 3D portrait renderer so gallery previews, PNG exports, and ZIP packs
 * are guaranteed 100% visually identical and transparent (RGBA 512x512+).
 */
export function renderAllCharacterThumbnails(
  profiles: CharacterProfile[],
  customizations: Record<string, CharacterCustomization>,
  size: PortraitResolution = 512,
): Record<string, string> {
  return renderAllCharacterPortraits(profiles, customizations, size);
}

export function renderCharacterSnapshotDataURL(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  size: PortraitResolution = 512,
): string | null {
  return renderCharacterPortraitDataURL(profile, customization, { size });
}
