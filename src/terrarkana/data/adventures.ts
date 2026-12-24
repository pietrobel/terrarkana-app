import { AdventureId, AdventureMeta } from '../types.ts';

export const ADVENTURES: AdventureMeta[] = [
  {
    id: 'numeralia',
    name: 'Numeralia',
    subtitle: 'Le Rovine dei Simboli Antichi',
    description:
      'Esplora i cortili di pietra di Sommaterra dove i numeri incisi custodiscono i primi fili della Trama.',
    accentHex: '#38bdf8',
    startingPlaceId: 'sanctuarium_numerorum',
  },
  {
    id: 'arithmos',
    name: 'Arithmos',
    subtitle: 'Le Terrazze delle Proporzioni',
    description:
      'Attraversa le piazze luminose e i porticati dove misure, scale ed equilibri tengono unito il regno.',
    accentHex: '#f59e0b',
    startingPlaceId: 'agora_rapporti',
  },
  {
    id: 'enigmora',
    name: 'Enigmora',
    subtitle: 'Le Scogliere dell’Osservatorio',
    description:
      'Raggiungi le alture affacciate sul mare dove formule e direzioni guidano chi cerca la Torre del Primo Legame.',
    accentHex: '#a78bfa',
    startingPlaceId: 'osservatorio_trama',
  },
];

export const CHORA_ADVENTURE: AdventureMeta = {
  id: 'chora',
  name: 'Chora ton Ainigmaton',
  subtitle: 'L’Isola dei Dodici Santuari',
  description:
    'Un’isola antica raggiungibile in barca dal molo di Sanctuarium Numerorum, dove dodici santuari custodiscono le prove di logica.',
  accentHex: '#2dd4bf',
  startingPlaceId: 'porto_chora',
};

export const PRELUDIO_ADVENTURE: AdventureMeta = {
  id: 'preludio',
  name: 'Lumenia',
  subtitle: 'Il porto della Lanterna',
  description:
    'Avventura facoltativa al porto e alla scogliera: esplora quattro luoghi del nucleo e due approfondimenti opzionali con Tessa, Ermete, Donna Laodice e Timo.',
  accentHex: '#14b8a6',
  startingPlaceId: 'molo_porto_lanterna',
};

export function getAdventureById(id: AdventureId): AdventureMeta {
  if (id === 'chora') return CHORA_ADVENTURE;
  if (id === 'preludio') return PRELUDIO_ADVENTURE;
  return ADVENTURES.find((adv) => adv.id === id) ?? ADVENTURES[0];
}
