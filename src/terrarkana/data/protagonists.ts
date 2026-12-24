import { ProtagonistId, SceneObjectData, Vec3Tuple, VoiceProfile } from '../types.ts';
import { CHARACTER_VOICE_PROFILES } from './voices.ts';

export interface ProtagonistDef {
  id: ProtagonistId;
  name: string;
  title: string;
  bio: string;
  spritePath: string;
  portraitPath: string;
  accentHex: string;
  npcCharacterId: string;
  npcObjectId: string;
  voiceProfile: VoiceProfile;
}

export const PROTAGONISTS: Record<ProtagonistId, ProtagonistDef> = {
  aren: {
    id: 'aren',
    name: 'Aren',
    title: 'Esploratore della Trama',
    bio: 'Attento osservatore delle rovine di Sommaterra, porta la bussola azzurra al petto e ama decifrare ogni iscrizione.',
    spritePath: 'assets/sprites/aren.png',
    portraitPath: 'assets/sprites/aren_ritratto.png',
    accentHex: '#0ea5e9',
    npcCharacterId: 'compagno_aren',
    npcObjectId: 'compagno_aren_scena',
    voiceProfile: CHARACTER_VOICE_PROFILES.aren,
  },
  nira: {
    id: 'nira',
    name: 'Nira',
    title: 'Esploratrice della Trama',
    bio: 'Giovane esploratrice di circa 16 anni che trova la bussola e viaggia nel regno di Sommaterra al fianco di Aren per riaccendere i collegamenti della Trama.',
    spritePath: 'assets/sprites/nira.png',
    portraitPath: 'assets/sprites/nira_ritratto.png',
    accentHex: '#ea580c',
    npcCharacterId: 'compagna_nira',
    npcObjectId: 'compagna_nira_scena',
    voiceProfile: CHARACTER_VOICE_PROFILES.nira,
  },
};

export const PROTAGONIST_LIST: ProtagonistDef[] = [PROTAGONISTS.nira, PROTAGONISTS.aren];

export function getProtagonistDef(id: ProtagonistId): ProtagonistDef {
  return PROTAGONISTS[id] ?? PROTAGONISTS.nira;
}

export function getPartnerProtagonistDef(activeId: ProtagonistId): ProtagonistDef {
  return activeId === 'aren' ? PROTAGONISTS.nira : PROTAGONISTS.aren;
}

export function buildPartnerSceneObject(
  activeId: ProtagonistId,
  position: Vec3Tuple = [1.9, 0, 0.4]
): SceneObjectData {
  const partner = getPartnerProtagonistDef(activeId);
  return {
    id: partner.npcObjectId,
    name: partner.name,
    description: `${partner.name} ti affianca nell'esplorazione di Sommaterra. Parla con ${
      partner.id === 'aren' ? 'lui' : 'lei'
    } per confrontarvi o scambiare il ruolo di guida.`,
    kind: 'sprite_character',
    characterId: partner.npcCharacterId,
    spritePath: partner.spritePath,
    placeholderColor: partner.accentHex,
    position,
    rotationY: 0,
  };
}
