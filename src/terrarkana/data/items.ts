import { InventoryItemDef } from '../types.ts';

export const INVENTORY_ITEMS: Record<string, InventoryItemDef> = {
  chiave_ferro_bosco: {
    id: 'chiave_ferro_bosco',
    name: 'Chiave di Ferro Antica',
    description:
      'Una chiave forgiata con simboli di Numeralia. Sembra adatta a una vecchia serratura del bosco.',
    iconKind: 'key',
    accentHex: '#f59e0b',
  },
  cristallo_trama_numeralia: {
    id: 'cristallo_trama_numeralia',
    name: 'Cristallo della Trama',
    description:
      'Una gemma azzurra trovata nel forziere del bosco. Vibra quando si avvicina alle stele antiche.',
    iconKind: 'crystal',
    accentHex: '#38bdf8',
  },
  pacco_pelagio: {
    id: 'pacco_pelagio',
    name: 'Pacco Sigillato di Pelagio',
    description:
      'Un involto legato con spago cerato e timbrato da Pelagio. Va consegnato a Callisto, artigiano del Porto della Chora.',
    iconKind: 'package',
    accentHex: '#14b8a6',
  },
  chiave_marea_chora: {
    id: 'chiave_marea_chora',
    name: 'Bussola delle Maree Antiche',
    description:
      'Uno strumento ricevuto da Callisto sulla Chora in cambio del pacco di Pelagio. Apre il Cofano del Molo al Sanctuarium Numerorum.',
    iconKind: 'compass',
    accentHex: '#2dd4bf',
  },
  sigillo_molo_numeralia: {
    id: 'sigillo_molo_numeralia',
    name: 'Amuleto del Faro di Numeralia',
    description:
      'Una reliquia dorata recuperata nel Cofano del Molo al Sanctuarium Numerorum grazie alla Bussola delle Maree Antiche.',
    iconKind: 'crystal',
    accentHex: '#fbbf24',
  },
  contrappeso_bronzo: {
    id: 'contrappeso_bronzo',
    name: 'Contrappeso di Bronzo',
    description:
      'Un peso calibrato recuperato al Molo delle Bilance, utile per riattivare la stadera dell’agorà.',
    iconKind: 'weight',
    accentHex: '#f59e0b',
  },
  sigillo_equilibrio: {
    id: 'sigillo_equilibrio',
    name: 'Sigillo dell’Equilibrio',
    description:
      'Un medaglione dorato liberato dalla bilancia di Arithmos.',
    iconKind: 'crystal',
    accentHex: '#fbbf24',
  },
  lente_quarzo: {
    id: 'lente_quarzo',
    name: 'Lente di Quarzo',
    description:
      'Una lente trasparente incastonata in ottone, capace di mettere a fuoco i raggi sui quadranti solari.',
    iconKind: 'lens',
    accentHex: '#a78bfa',
  },
  mappa_numeralia: {
    id: 'mappa_numeralia',
    name: 'Mappa di Numeralia',
    description:
      'Una carta antica di Numeralia. Aprendola dall’inventario puoi spostarti direttamente tra i luoghi già raggiunti.',
    iconKind: 'map',
    accentHex: '#38bdf8',
    mapAdventureId: 'numeralia',
  },
  mappa_arithmos: {
    id: 'mappa_arithmos',
    name: 'Mappa di Arithmos',
    description:
      'Una carta in scala di Arithmos. Aprendola dall’inventario puoi viaggiare subito tra i luoghi già visitati.',
    iconKind: 'map',
    accentHex: '#f59e0b',
    mapAdventureId: 'arithmos',
  },
  mappa_enigmora: {
    id: 'mappa_enigmora',
    name: 'Mappa di Enigmora',
    description:
      'Una carta astronomica di Enigmora. Aprendola dall’inventario puoi raggiungere subito i luoghi già esplorati.',
    iconKind: 'map',
    accentHex: '#a78bfa',
    mapAdventureId: 'enigmora',
  },
  gettone_abaco: {
    id: 'gettone_abaco',
    name: 'Gettone dell’Abaco',
    description:
      'Un disco di bronzo inciso con il valore 31, conquistato sull’Abaco di Pietra del Ponte dei Multipli.',
    iconKind: 'weight',
    accentHex: '#38bdf8',
  },
  chiave_volta_numeralia: {
    id: 'chiave_volta_numeralia',
    name: 'Chiave della Volta',
    description:
      'Una chiave d’argento e smalto azzurro liberata dalla Lapide delle Frazioni sul Ponte dei Multipli.',
    iconKind: 'key',
    accentHex: '#38bdf8',
  },
  nodo_trama_numeralia: {
    id: 'nodo_trama_numeralia',
    name: 'Nodo della Trama: Numeralia',
    description:
      'Un nucleo luminoso che racchiude i collegamenti ristabiliti tra i luoghi di Numeralia.',
    iconKind: 'crystal',
    accentHex: '#38bdf8',
  },
  emblema_proporzioni: {
    id: 'emblema_proporzioni',
    name: 'Emblema delle Proporzioni',
    description:
      'Un sigillo d’oro inciso con il valore 156, conquistato alla Colonna delle Percentuali sulla Terrazza di Pitagora.',
    iconKind: 'weight',
    accentHex: '#f59e0b',
  },
  chiave_equilibrio_arithmos: {
    id: 'chiave_equilibrio_arithmos',
    name: 'Chiave dell’Equilibrio',
    description:
      'Una chiave di bronzo lucido liberata dalla Tavola di Pitagora sulla Terrazza di Pitagora.',
    iconKind: 'key',
    accentHex: '#f59e0b',
  },
  nodo_trama_arithmos: {
    id: 'nodo_trama_arithmos',
    name: 'Nodo della Trama: Arithmos',
    description:
      'Un nucleo dorato che racchiude i rapporti e gli equilibri ristabiliti tra i luoghi di Arithmos.',
    iconKind: 'crystal',
    accentHex: '#f59e0b',
  },
  prisma_astrale: {
    id: 'prisma_astrale',
    name: 'Prisma Astrale',
    description:
      'Un prisma violaceo inciso con il numero 12, conquistato al Quadrante delle Equazioni del Faro.',
    iconKind: 'lens',
    accentHex: '#a78bfa',
  },
  chiave_stelle_enigmora: {
    id: 'chiave_stelle_enigmora',
    name: 'Chiave delle Stelle',
    description:
      'Una chiave di cristallo stellare liberata dall’Altare dei Volumi in cima al Faro delle Coordinate.',
    iconKind: 'key',
    accentHex: '#a78bfa',
  },
  nodo_trama_enigmora: {
    id: 'nodo_trama_enigmora',
    name: 'Nodo della Trama: Enigmora',
    description:
      'Un nucleo violetto che racchiude coordinate, formule e rotte ristabilite in tutta Enigmora.',
    iconKind: 'crystal',
    accentHex: '#a78bfa',
  },
  frammento_sanctuarium: {
    id: 'frammento_sanctuarium',
    name: 'Sigillo Solare del Sanctuarium',
    description:
      'Un medaglione dorato ottenuto dagli approfondimenti di Eldrin nel Sanctuarium Numerorum.',
    iconKind: 'crystal',
    accentHex: '#f59e0b',
  },
  frammento_bosco: {
    id: 'frammento_bosco',
    name: 'Runa della Selva Antica',
    description:
      'Una scheggia di pietra runica ottenuta negli approfondimenti del Bosco delle Pietre Incise.',
    iconKind: 'crystal',
    accentHex: '#10b981',
  },
  frammento_ponte: {
    id: 'frammento_ponte',
    name: 'Chiave d’Arcata del Ponte',
    description:
      'Un piccolo arco d’ottone inciso donato da Ismara dopo gli approfondimenti del Ponte dei Multipli.',
    iconKind: 'key',
    accentHex: '#38bdf8',
  },
  frammento_agora: {
    id: 'frammento_agora',
    name: 'Ampolla delle Proporzioni',
    description:
      'Una fiala d’acqua cristallina e bronzo ottenuta nell’Officina dell’Agorà dei Rapporti con Ilde.',
    iconKind: 'lens',
    accentHex: '#f59e0b',
  },
  frammento_molo: {
    id: 'frammento_molo',
    name: 'Stadera d’Oro del Molo',
    description:
      'Un contrappeso miniaturizzato d’oro lucido guadagnato negli approfondimenti del Molo delle Bilance.',
    iconKind: 'weight',
    accentHex: '#fbbf24',
  },
  frammento_terrazza: {
    id: 'frammento_terrazza',
    name: 'Squadra del Mosaico Sacro',
    description:
      'Uno strumento geometrico d’ottone inciso custodito da Archita nella Terrazza di Pitagora.',
    iconKind: 'compass',
    accentHex: '#3b82f6',
  },
  frammento_osservatorio: {
    id: 'frammento_osservatorio',
    name: 'Astrolabio dell’Osservatorio',
    description:
      'Un piccolo astrolabio stellare recuperato negli approfondimenti dell’Osservatorio della Trama.',
    iconKind: 'compass',
    accentHex: '#a78bfa',
  },
  frammento_scogliera: {
    id: 'frammento_scogliera',
    name: 'Faro di Quarzo della Scogliera',
    description:
      'Un cristallo prismatico di segnalazione ottenuto con Aurelia alla Scogliera dei Segnali.',
    iconKind: 'lens',
    accentHex: '#38bdf8',
  },
  frammento_faro: {
    id: 'frammento_faro',
    name: 'Sestante Stellare del Faro',
    description:
      'Un sestante celeste inciso a mano ottenuto da Ipparco al Faro delle Coordinate.',
    iconKind: 'compass',
    accentHex: '#c084fc',
  },
  // --- Oggetti esclusivi di Lumenia ---
  bussola_porto_lumenia: {
    id: 'bussola_porto_lumenia',
    name: 'Bussola di Tessa',
    description:
      'Una bussola marinara d’ottone consegnata da Tessa sul Molo del porto: «Il mare non sbaglia, ma i conti sì.»',
    iconKind: 'compass',
    accentHex: '#0d9488',
  },
  chiave_ferro_lumenia: {
    id: 'chiave_ferro_lumenia',
    name: 'Chiave di ferro antica',
    description:
      'Una pesante chiave consegnata da Ermete nel Magazzino del faro: «Non è la chiave a fare il guardiano, ma chi sa cosa apre.»',
    iconKind: 'key',
    accentHex: '#b45309',
  },
  rete_fortunata_lumenia: {
    id: 'rete_fortunata_lumenia',
    name: 'Nodo della Banchina',
    description:
      'Un intreccio di spago marino donato da Tessa alla Banchina dei pescatori come ricordo dell’approfondimento completato.',
    iconKind: 'package',
    accentHex: '#ea580c',
  },
  piuma_gabbiano_lumenia: {
    id: 'piuma_gabbiano_lumenia',
    name: 'Piuma Bianca della Scogliera',
    description:
      'Una piuma raccolta da Timo sulla Scogliera dei gabbiani come ricordo dell’approfondimento completato.',
    iconKind: 'lens',
    accentHex: '#34d399',
  },
  bussola_domus_quinque: {
    id: 'bussola_domus_quinque',
    name: 'Bussola per Domus Quinque',
    description:
      'Una bussola antica affidata alla luce della Lanterna: indica la rotta verso Domus Quinque.',
    iconKind: 'compass',
    accentHex: '#f59e0b',
  },
  lettera_domus_quinque: {
    id: 'lettera_domus_quinque',
    name: 'Lettera per Domus Quinque',
    description:
      'Una lettera sigillata da Donna Laodice ed Ermete al termine di Lumenia, indirizzata a Domus Quinque.',
    iconKind: 'package',
    accentHex: '#fbbf24',
  },
  // --- Reliquie e frammenti dei 12 santuari della Chora ton Ainigmaton ---
  frammento_chora_sequenze: {
    id: 'frammento_chora_sequenze',
    name: 'Frammento delle Sequenze',
    description:
      'Una pietra runica verde incisa con la catena numerica del Tempio delle Sequenze nella Chora ton Ainigmaton.',
    iconKind: 'crystal',
    accentHex: '#10b981',
  },
  frammento_chora_matrici: {
    id: 'frammento_chora_matrici',
    name: 'Tessera delle Matrici',
    description:
      'Un tassello di pietra incisa conquistato nel Tempio delle Matrici osservando righe e colonne.',
    iconKind: 'lens',
    accentHex: '#059669',
  },
  frammento_chora_equazioni: {
    id: 'frammento_chora_equazioni',
    name: 'Sigillo dell’Equilibrio Simbolico',
    description:
      'Un sigillo dorato con i glifi del Tempio dell’Equilibrio Simbolico nella Selva di Pietra.',
    iconKind: 'weight',
    accentHex: '#f59e0b',
  },
  frammento_chora_bilancia: {
    id: 'frammento_chora_bilancia',
    name: 'Contrappeso della Chora',
    description:
      'Un peso calibrato in bronzo e smalto azzurro ricevuto al Tempio delle Bilance.',
    iconKind: 'weight',
    accentHex: '#0ea5e9',
  },
  frammento_chora_quadrati: {
    id: 'frammento_chora_quadrati',
    name: 'Lastra del Quadrato Magico',
    description:
      'Una piccola tavola azzurra con somma costante conquistata al Tempio dei Quadrati.',
    iconKind: 'crystal',
    accentHex: '#3b82f6',
  },
  frammento_chora_fiammiferi: {
    id: 'frammento_chora_fiammiferi',
    name: 'Stilo dei Segmenti',
    description:
      'Una verga di bronzo scolpita ottenuta risolvendo le figure del Tempio dei Segmenti.',
    iconKind: 'key',
    accentHex: '#ea580c',
  },
  frammento_chora_codice: {
    id: 'frammento_chora_codice',
    name: 'Cifrario dei Quarti',
    description:
      'Un disco di decrittazione violetto guadagnato alla serratura del Tempio dei Codici.',
    iconKind: 'key',
    accentHex: '#8b5cf6',
  },
  frammento_chora_sudoku: {
    id: 'frammento_chora_sudoku',
    name: 'Talismano dell’Ordine',
    description:
      'Un amuleto inciso con la griglia sacra del Tempio dell’Ordine.',
    iconKind: 'compass',
    accentHex: '#14b8a6',
  },
  frammento_chora_pixelarium: {
    id: 'frammento_chora_pixelarium',
    name: 'Tessera del Pixelarium',
    description:
      'Un mosaico lucente ricomposto sul telaio del Tempio del Pixelarium.',
    iconKind: 'lens',
    accentHex: '#ec4899',
  },
  frammento_chora_tangram: {
    id: 'frammento_chora_tangram',
    name: 'Sigillo delle Sette Figure',
    description:
      'Un emblema composto dai sette tasselli geometrici del Tempio delle Figure.',
    iconKind: 'compass',
    accentHex: '#f43f5e',
  },
  frammento_chora_cinque_case: {
    id: 'frammento_chora_cinque_case',
    name: 'Pergamena delle Cinque Dimore',
    description:
      'Un rotolo sigillato che custodisce la soluzione logica del Tempio delle Cinque Dimore.',
    iconKind: 'package',
    accentHex: '#d97706',
  },
  frammento_chora_labirinto: {
    id: 'frammento_chora_labirinto',
    name: 'Chiave del Labirinto Logico',
    description:
      'Una chiave d’indaco che apre tutti i varchi del Tempio del Labirinto sulla Falesia dei Venti.',
    iconKind: 'key',
    accentHex: '#6366f1',
  },
};

export function getItemDef(itemId: string): InventoryItemDef | undefined {
  return INVENTORY_ITEMS[itemId];
}
