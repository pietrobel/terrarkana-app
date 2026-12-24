import { AdventureId } from '../types.ts';

export interface TramaNodeDef {
  itemId: string;
  fragmentFlag: string;
  adventureId: AdventureId;
  adventureName: string;
  locationHint: string;
  accentHex: string;
  keeperCharacterId: string;
  keeperName: string;
  keeperPortraitPath: string;
  adventureCompletedTitle: string;
  adventureCompletedQuote: string;
}

export interface FinaleSequenceBeat {
  id: string;
  title: string;
  speakerName: string;
  portraitPath: string;
  accentHex: string;
  text: string;
}

export const TRAMA_NODES: TramaNodeDef[] = [
  {
    itemId: 'nodo_trama_numeralia',
    fragmentFlag: 'trama_frammento_numeralia',
    adventureId: 'numeralia',
    adventureName: 'Numeralia',
    locationHint: 'Testata del Ponte dei Multipli o Nucleo di Numeralia',
    accentHex: '#38bdf8',
    keeperCharacterId: 'eldrin',
    keeperName: 'Eldrin',
    keeperPortraitPath: 'assets/sprites/eldrin_ritratto.png',
    adventureCompletedTitle: 'Frammento della Trama di Numeralia risvegliato!',
    adventureCompletedQuote:
      '«Guarda verso la Torre del Primo Legame: le antiche proporzioni dei numeri hanno riacceso il filo azzurro di Numeralia!»',
  },
  {
    itemId: 'nodo_trama_arithmos',
    fragmentFlag: 'trama_frammento_arithmos',
    adventureId: 'arithmos',
    adventureName: 'Arithmos',
    locationHint: 'Santuario della Squadra (Terrazza di Pitagora) o Nucleo di Arithmos',
    accentHex: '#f59e0b',
    keeperCharacterId: 'ilde',
    keeperName: 'Ilde',
    keeperPortraitPath: 'assets/sprites/ilde_ritratto.png',
    adventureCompletedTitle: 'Frammento della Trama di Arithmos risvegliato!',
    adventureCompletedQuote:
      '«Incredibile! Gli ingranaggi, la fontana e le bilance battono all’unisono: il frammento d’oro di Arithmos brilla già nella Torre!»',
  },
  {
    itemId: 'nodo_trama_enigmora',
    fragmentFlag: 'trama_frammento_enigmora',
    adventureId: 'enigmora',
    adventureName: 'Enigmora',
    locationHint: 'Cima della Lanterna (Faro delle Coordinate) o Nucleo di Enigmora',
    accentHex: '#a78bfa',
    keeperCharacterId: 'aurelia',
    keeperName: 'Aurelia',
    keeperPortraitPath: 'assets/sprites/aurelia_ritratto.png',
    adventureCompletedTitle: 'Frammento della Trama di Enigmora risvegliato!',
    adventureCompletedQuote:
      '«Tutti i segnali della costa rispondono al Faro! Il frammento violetto di Enigmora si è unito alla Torre del Primo Legame!»',
  },
];

export const FINALE_SEQUENCE_BEATS: FinaleSequenceBeat[] = [
  {
    id: 'finale_1',
    title: 'I tre fili si congiungono',
    speakerName: 'Nira',
    portraitPath: 'assets/sprites/nira_ritratto.png',
    accentHex: '#38bdf8',
    text: 'Sulla sommità della Torre del Primo Legame i frammenti di Numeralia, Arithmos ed Enigmora convergono in un unico fascio di luce verso il cielo di Sommaterra.',
  },
  {
    id: 'finale_2',
    title: 'Il ritorno dell’armonia antica',
    speakerName: 'Eldrin',
    portraitPath: 'assets/sprites/eldrin_ritratto.png',
    accentHex: '#f59e0b',
    text: '«Le stele del Sanctuarium, i ponti sul fiume e le rotte tra le scogliere tornano a parlarsi. La nebbia che separava le nostre terre si sta dissolvendo.»',
  },
  {
    id: 'finale_3',
    title: 'La forza delle officine e delle vele',
    speakerName: 'Ilde',
    portraitPath: 'assets/sprites/ilde_ritratto.png',
    accentHex: '#f59e0b',
    text: '«Le fontane zampillano, le bilance restano in equilibrio e persino i dodici santuari della Chora salutano Pelagio e Nereo dal mare!»',
  },
  {
    id: 'finale_4',
    title: 'Nuove rotte oltre l’orizzonte',
    speakerName: 'Aurelia',
    portraitPath: 'assets/sprites/aurelia_ritratto.png',
    accentHex: '#a78bfa',
    text: '«Non è la fine dell’esplorazione, ma l’inizio di una nuova cartografia condivisa: ogni luogo di Sommaterra ora è unito nella Trama!»',
  },
  {
    id: 'finale_aurel',
    title: 'Il cappuccio si abbassa',
    speakerName: 'Aurel',
    portraitPath: 'assets/sprites/aurel_ritratto.png',
    accentHex: '#94a3b8',
    text: '«La luce della Torre ha dissolto ogni ombra sul sentiero. Ora posso abbassare il cappuccio: il mio vero nome è Aurel, il Viandante Grigio che ha vegliato sui vostri passi fin dal Bosco delle Pietre Incise.»',
  },
  {
    id: 'finale_5',
    title: 'La Torre del Primo Legame risplende',
    speakerName: 'Aren',
    portraitPath: 'assets/sprites/aren_ritratto.png',
    accentHex: '#10b981',
    text: '«La Trama è salva! Puoi continuare a esplorare ogni santuario della Chora e completare tutti gli approfondimenti per custodire l’intera memoria del regno.»',
  },
];

export const TOWER_RESTORED_FLAG = 'torre_primo_legame_accesa';
export const TOWER_RESTORED_CLUE =
  'Torre del Primo Legame: Nira e Aren hanno riunito i tre Nodi e Frammenti della Trama di Numeralia, Arithmos ed Enigmora, dissipando la nebbia dell’Oblio su Sommaterra!';

export interface TramaProgress {
  collectedNodeIds: string[];
  activeFragmentIds: string[];
  collectedCount: number;
  totalCount: number;
  allCollected: boolean;
  isTowerRestored: boolean;
}

export function getTramaProgress(
  inventoryItems: string[],
  storyFlags: Record<string, boolean>
): TramaProgress {
  const activeNodes = TRAMA_NODES.filter(
    (n) => inventoryItems.includes(n.itemId) || Boolean(storyFlags[n.fragmentFlag])
  );
  const collectedNodeIds = activeNodes.map((n) => n.itemId);
  const activeFragmentIds = TRAMA_NODES.filter((n) => Boolean(storyFlags[n.fragmentFlag])).map(
    (n) => n.fragmentFlag
  );
  const collectedCount = collectedNodeIds.length;
  const totalCount = TRAMA_NODES.length;
  return {
    collectedNodeIds,
    activeFragmentIds,
    collectedCount,
    totalCount,
    allCollected: collectedCount === totalCount,
    isTowerRestored: Boolean(storyFlags[TOWER_RESTORED_FLAG]),
  };
}
