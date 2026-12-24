import {
  AdventureId,
  ObjectStateId,
  PlaceData,
  SceneExitData,
  SceneObjectData,
  ViewpointData,
} from '../types.ts';
import { PLACE_SHEETS } from './places/index.ts';
import { buildPanoramaPlaceSheets, PanoramaPlaceReport } from './panorama360.ts';

export function formatExitDestinationLabel(
  exit: Pick<SceneExitData, 'label' | 'style'>
): string {
  return exit.label
    .trim()
    .replace(/^(?:uscita\s*:\s*|(?:sentiero|arco|porta|scalinata|molo)\s+verso\s+|verso\s+)/i, '')
    .trim();
}

export function isReturnExit(
  exit: Pick<SceneExitData, 'targetPlaceId' | 'targetViewpointId' | 'description'>,
  currentPlaceId: string,
  currentViewpointId: string,
  initialViewpointId: string,
  previousTarget?: { placeId: string; viewpointId: string } | null
): boolean {
  const destPlaceId = exit.targetPlaceId ?? currentPlaceId;
  if (
    previousTarget &&
    destPlaceId === previousTarget.placeId &&
    (exit.targetViewpointId === previousTarget.viewpointId ||
      destPlaceId !== currentPlaceId)
  ) {
    return true;
  }
  if (/^(?:torna|rientra|ritorna)\b/i.test(exit.description.trim())) {
    return true;
  }
  if (
    destPlaceId === currentPlaceId &&
    currentViewpointId !== initialViewpointId &&
    exit.targetViewpointId === initialViewpointId
  ) {
    return true;
  }
  return false;
}

const PANORAMA_COMPILED = buildPanoramaPlaceSheets(PLACE_SHEETS);

// Ogni luogo è compilato in una scena unica a 360 gradi con camera centrale e oggetti/uscite sull'anello
export const PLACES: PlaceData[] = PANORAMA_COMPILED.sheets;
export const PANORAMA_PLACE_REPORTS: PanoramaPlaceReport[] = PANORAMA_COMPILED.reports;

export function getPlaceById(placeId: string): PlaceData | undefined {
  return PLACES.find((p) => p.id === placeId);
}

export function getPlacesByAdventure(adventureId: AdventureId): PlaceData[] {
  return PLACES.filter((p) => p.adventureId === adventureId);
}

export function getStartingPlaceForAdventure(adventureId: AdventureId): PlaceData {
  return PLACES.find((p) => p.adventureId === adventureId) ?? PLACES[0];
}

export function getViewpoint(place: PlaceData, viewpointId: string): ViewpointData {
  return place.viewpoints.find((vp) => vp.id === viewpointId) ?? place.viewpoints[0];
}

export function getObjectState(
  obj: SceneObjectData,
  objectStates: Record<string, ObjectStateId>
): ObjectStateId {
  return objectStates[obj.id] ?? obj.initialState ?? 'default';
}

export function getObjectDescription(
  obj: SceneObjectData,
  state: ObjectStateId
): string {
  return obj.stateDescriptions?.[state] ?? obj.description;
}

export function getObjectStateLabel(obj: SceneObjectData, state: ObjectStateId): string | null {
  if (obj.portable) return 'Raccoglibile';
  switch (state) {
    case 'closed':
      return 'Chiuso';
    case 'open':
      return 'Aperto';
    case 'inactive':
      return 'Spento';
    case 'active':
      return 'Attivo';
    default:
      return null;
  }
}
