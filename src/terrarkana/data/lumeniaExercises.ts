import {
  Difficulty,
  GeneratedPuzzle,
  GeneratorDifficultyLevel,
  IGenerator,
} from '../../core/types.ts';
import type { PlaceExerciseSlot } from './curriculumRegistry.ts';

interface LumeniaExerciseSeed {
  id: string;
  slotNumber: number;
  difficultyLevel: GeneratorDifficultyLevel;
  topicTag: string;
  questionItalian: string;
  correctAnswer: string;
  hintText: string;
  explanationStepsItalian: string[];
}

function difficultyFromLevel(level: GeneratorDifficultyLevel): Difficulty {
  if (level === 1) return 'EASY';
  if (level === 2) return 'MEDIUM';
  return 'HARD';
}

function createLumeniaGenerator(
  placeId: string,
  spec: LumeniaExerciseSeed
): IGenerator {
  const difficulty = difficultyFromLevel(spec.difficultyLevel);
  const puzzle: GeneratedPuzzle = {
    id: spec.id,
    puzzleTypeId: `lumenia_${spec.id}`,
    placeId,
    difficultyLevel: spec.difficultyLevel,
    topicTag: spec.topicTag,
    gradeLevel: 6,
    difficulty,
    curriculumCode: `LUMENIA-${spec.slotNumber}`,
    questionItalian: spec.questionItalian,
    correctAnswer: spec.correctAnswer,
    distractors: ['', '', ''],
    explanationStepsItalian: spec.explanationStepsItalian,
    hintItalian: spec.hintText,
    gameData: {
      adventureId: 'preludio',
      placeId,
      slotNumber: spec.slotNumber,
    },
  };

  return {
    id: `lumenia_${spec.id}`,
    nameItalian: spec.topicTag,
    adventureId: 'numeralia', // metadato tecnico interno richiesto dal tipo IGenerator; isolato dal deck Lumenia
    placeId,
    difficultyLevel: spec.difficultyLevel,
    topicTag: spec.topicTag,
    gradeLevel: 6,
    curriculumCode: `LUMENIA-${spec.slotNumber}`,
    descriptionItalian: spec.questionItalian,
    generate: () => puzzle,
  };
}

export const LUMENIA_EXERCISES_BY_PLACE: Record<string, LumeniaExerciseSeed[]> = {
  // 1) Molo del porto (NUCLEO · 8 prove · decimali, divisioni in parti uguali e confronti · ZERO frazioni)
  molo_porto_lanterna: [
    {
      id: 'molo_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Somma con decimali',
      questionItalian:
        'Sulla lastra del molo Tessa annota due pescate: 12,5 kg e 8,75 kg. Scrivi il peso totale in kg sulla lavagna.',
      correctAnswer: '21,25',
      hintText: 'Allinea le virgole: 12,50 + 8,75.',
      explanationStepsItalian: [
        'Scrivi 12,5 come 12,50 per incolonnare i centesimi.',
        'Somma i decimali: 0,50 + 0,75 = 1,25.',
        'Somma le unità e il riporto: 12 + 8 + 1,25 = 21,25 kg.',
      ],
    },
    {
      id: 'molo_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Divisione in parti uguali',
      questionItalian:
        'Sulla rete Tessa raccoglie 96 euro da dividere in parti uguali tra 4 pescatori. Imposta sul quadrante a rulli quanto riceve ciascuno.',
      correctAnswer: '24',
      hintText: 'Dividi prima 80 per 4 e poi 16 per 4.',
      explanationStepsItalian: [
        '80 : 4 = 20.',
        '16 : 4 = 4.',
        '20 + 4 = 24 euro per pescatore.',
      ],
    },
    {
      id: 'molo_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Confronto tra decimali',
      questionItalian:
        'Sulla lastra del molo compaiono tre altezze di marea: 1,9 m · 2,6 m · 2,3 m. Posiziona il segnalino sul valore maggiore.',
      correctAnswer: '2,6',
      hintText: 'Confronta prima la parte intera, poi i decimi.',
      explanationStepsItalian: [
        '1,9 ha parte intera 1, quindi è minore di 2,6 e 2,3.',
        'Tra 2,6 e 2,3 confronta i decimi: 6 > 3.',
        'La marea più alta è 2,6 m.',
      ],
    },
    {
      id: 'molo_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Somma con decimali',
      questionItalian:
        'Una cassa di sardine pesa 6,4 kg e una cassa di alici pesa 3,85 kg. Quanto pesano insieme in kg?',
      correctAnswer: '10,25',
      hintText: 'Scrivi 6,4 come 6,40 e somma.',
      explanationStepsItalian: [
        '0,40 + 0,85 = 1,25.',
        '6 + 3 + 1,25 = 10,25 kg.',
      ],
    },
    {
      id: 'molo_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Divisione esatta',
      questionItalian:
        'Quattro ceste uguali contengono in tutto 72 pesci. Quanti pesci ci sono in ciascuna cesta?',
      correctAnswer: '18',
      hintText: 'Scomponi 72 in 40 + 32 e dividi per 4.',
      explanationStepsItalian: [
        '40 : 4 = 10 e 32 : 4 = 8.',
        '10 + 8 = 18 pesci per cesta.',
      ],
    },
    {
      id: 'molo_06',
      slotNumber: 6,
      difficultyLevel: 2,
      topicTag: 'Differenza con decimali',
      questionItalian:
        'Alta marea: 3,45 m. Bassa marea: 1,2 m. Qual è la differenza tra i due livelli in metri?',
      correctAnswer: '2,25',
      hintText: 'Scrivi 1,2 come 1,20 e sottrai in colonna.',
      explanationStepsItalian: [
        '3,45 − 1,20 = 2,25 m.',
      ],
    },
    {
      id: 'molo_07',
      slotNumber: 7,
      difficultyLevel: 3,
      topicTag: 'Confronto tra misure',
      questionItalian:
        'Sul pontile ci sono tre cime lunghe 1,3 m · 1,8 m · 1,6 m. Posiziona il segnalino sulla misura della cima più lunga.',
      correctAnswer: '1,8',
      hintText: 'La parte intera è uguale per tutte: guarda la cifra dei decimi.',
      explanationStepsItalian: [
        'Tra 3, 8 e 6 decimi il valore maggiore è 8 decimi.',
        'La cima più lunga misura 1,8 m.',
      ],
    },
    {
      id: 'molo_08',
      slotNumber: 8,
      difficultyLevel: 3,
      topicTag: 'Spartizione del pescato',
      questionItalian:
        'Cinque barche dividono in parti uguali 135 euro del pescato del mattino. Imposta quanto spetta a ogni barca.',
      correctAnswer: '27',
      hintText: '135 = 100 + 35: dividi ciascuna parte per 5.',
      explanationStepsItalian: [
        '100 : 5 = 20 e 35 : 5 = 7.',
        '20 + 7 = 27 euro per barca.',
      ],
    },
  ],

  // 2) Magazzino del faro (NUCLEO · 8 prove · UNICA frazione di Lumenia: 3/5 · perimetro e area di rettangolo e triangolo)
  magazzino_faro: [
    {
      id: 'magazzino_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Ruota dei cinque settori',
      questionItalian:
        'Sulla pietra delle maree Ermete indica una ruota divisa in cinque settori uguali. Seleziona tre quinti delle fette.',
      correctAnswer: '3/5',
      hintText: 'La ruota ha 5 fette uguali: accendine 3.',
      explanationStepsItalian: [
        'Il totale dei settori uguali è 5.',
        'Seleziona 3 settori su 5 per ottenere 3/5.',
      ],
    },
    {
      id: 'magazzino_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Area del triangolo',
      questionItalian:
        'Ermete mostra una vela triangolare con base 4 m e altezza 3 m. Misura con il righello e segna l’area in m².',
      correctAnswer: '6',
      hintText: 'L’area del triangolo è base per altezza, poi diviso 2.',
      explanationStepsItalian: [
        '4 × 3 = 12.',
        '12 : 2 = 6 m².',
      ],
    },
    {
      id: 'magazzino_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Perimetro del rettangolo',
      questionItalian:
        'Il telaio rettangolare di una vela misura 7 m di base e 5 m di altezza. Qual è il suo perimetro in metri?',
      correctAnswer: '24',
      hintText: 'Somma base e altezza, poi raddoppia.',
      explanationStepsItalian: [
        '7 + 5 = 12 m.',
        '12 × 2 = 24 m.',
      ],
    },
    {
      id: 'magazzino_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Area del rettangolo',
      questionItalian:
        'Il pavimento rettangolare del deposito misura 9 m per 4 m. Qual è la sua area in m²?',
      correctAnswer: '36',
      hintText: 'Moltiplica base per altezza.',
      explanationStepsItalian: [
        '9 × 4 = 36 m².',
      ],
    },
    {
      id: 'magazzino_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Perimetro del triangolo',
      questionItalian:
        'Un telo triangolare di copertura ha i lati lunghi 5 m, 6 m e 7 m. Qual è il suo perimetro in metri?',
      correctAnswer: '18',
      hintText: 'Somma la lunghezza dei tre lati.',
      explanationStepsItalian: [
        '5 + 6 + 7 = 18 m.',
      ],
    },
    {
      id: 'magazzino_06',
      slotNumber: 6,
      difficultyLevel: 2,
      topicTag: 'Area del triangolo',
      questionItalian:
        'Una seconda vela triangolare ha base 8 m e altezza 5 m. Qual è la sua area in m²?',
      correctAnswer: '20',
      hintText: 'Moltiplica 8 per 5 e poi dividi per 2.',
      explanationStepsItalian: [
        '8 × 5 = 40.',
        '40 : 2 = 20 m².',
      ],
    },
    {
      id: 'magazzino_07',
      slotNumber: 7,
      difficultyLevel: 3,
      topicTag: 'Perimetro del rettangolo',
      questionItalian:
        'Il bancale rettangolare delle botti d’olio è lungo 11 m e largo 6 m. Quanto misura il suo perimetro in metri?',
      correctAnswer: '34',
      hintText: 'Somma 11 e 6, poi moltiplica per 2.',
      explanationStepsItalian: [
        '11 + 6 = 17 m.',
        '17 × 2 = 34 m.',
      ],
    },
    {
      id: 'magazzino_08',
      slotNumber: 8,
      difficultyLevel: 3,
      topicTag: 'Aree combinate di vele',
      questionItalian:
        'Due vele triangolari uguali hanno ciascuna base 6 m e altezza 4 m. Qual è la somma delle loro aree in m²?',
      correctAnswer: '24',
      hintText: 'Trova prima l’area di una vela (6 × 4 : 2), poi raddoppia.',
      explanationStepsItalian: [
        'Una vela: (6 × 4) : 2 = 12 m².',
        'Due vele: 12 × 2 = 24 m².',
      ],
    },
  ],

  // 3) Galleria e scogliera (NUCLEO · 8 prove · distanze, sequenze, passi e perimetri · ZERO frazioni)
  galleria_scogliera: [
    {
      id: 'galleria_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Conteggio dei gradini',
      questionItalian:
        'Timo conta 3 rampe uguali lungo la galleria, ciascuna formata da 14 gradini. Quanti gradini ci sono in tutto?',
      correctAnswer: '42',
      hintText: 'Moltiplica 14 per 3.',
      explanationStepsItalian: [
        '10 × 3 = 30 e 4 × 3 = 12.',
        '30 + 12 = 42 gradini.',
      ],
    },
    {
      id: 'galleria_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Distanza tra archi',
      questionItalian:
        'Il primo arco si trova a 8 m dall’ingresso della galleria, il terzo a 22 m. Quanti metri li separano?',
      correctAnswer: '14',
      hintText: 'Sottrai 8 da 22.',
      explanationStepsItalian: [
        '22 − 8 = 14 m.',
      ],
    },
    {
      id: 'galleria_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Sequenza di lanterne',
      questionItalian:
        'Le lanterne appese nella galleria seguono i segni: 4 · 8 · 12 · 16 · ? Qual è il numero mancante?',
      correctAnswer: '20',
      hintText: 'Ogni lanterna aggiunge sempre lo stesso numero.',
      explanationStepsItalian: [
        'La regola è +4 a ogni arco.',
        '16 + 4 = 20.',
      ],
    },
    {
      id: 'galleria_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Corda sulla scogliera',
      questionItalian:
        'Da una corda lunga 65 m Ermete taglia 3 tratti da 15 m ciascuno. Quanti metri di corda restano?',
      correctAnswer: '20',
      hintText: 'Trova prima la lunghezza dei 3 tratti insieme, poi sottrai da 65.',
      explanationStepsItalian: [
        '3 × 15 = 45 m usati.',
        '65 − 45 = 20 m rimasti.',
      ],
    },
    {
      id: 'galleria_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Conchiglie sul parapetto',
      questionItalian:
        'Su 4 finestre sul mare brillano 7 conchiglie ciascuna. Il vento ne fa cadere 6. Quante conchiglie restano?',
      correctAnswer: '22',
      hintText: 'Moltiplica 4 per 7 e poi togli 6.',
      explanationStepsItalian: [
        '4 × 7 = 28 conchiglie iniziali.',
        '28 − 6 = 22 conchiglie rimaste.',
      ],
    },
    {
      id: 'galleria_06',
      slotNumber: 6,
      difficultyLevel: 2,
      topicTag: 'Perimetro del belvedere',
      questionItalian:
        'Il belvedere rettangolare sulla roccia misura 12 m di lunghezza e 8 m di larghezza. Qual è il suo perimetro in metri?',
      correctAnswer: '40',
      hintText: 'Somma i due lati e moltiplica per 2.',
      explanationStepsItalian: [
        '12 + 8 = 20 m.',
        '20 × 2 = 40 m.',
      ],
    },
    {
      id: 'galleria_07',
      slotNumber: 7,
      difficultyLevel: 3,
      topicTag: 'Sequenza delle maree',
      questionItalian:
        'Un’incisione sulla roccia mostra la serie: 3 · 6 · 12 · 24 · ? Qual è il valore successivo?',
      correctAnswer: '48',
      hintText: 'Osserva come cambia ogni numero rispetto a quello prima.',
      explanationStepsItalian: [
        'Ogni numero è il doppio del precedente.',
        '24 × 2 = 48.',
      ],
    },
    {
      id: 'galleria_08',
      slotNumber: 8,
      difficultyLevel: 3,
      topicTag: 'Percorso totale alla cima',
      questionItalian:
        'Per salire dalla galleria alla cima si percorrono 18 m, poi il doppio di quella distanza e infine altri 9 m. Quanti metri in tutto?',
      correctAnswer: '63',
      hintText: 'Il doppio di 18 è 36: somma tutti e tre i tratti.',
      explanationStepsItalian: [
        '18 × 2 = 36 m.',
        '18 + 36 + 9 = 63 m.',
      ],
    },
  ],

  // 4) Lanterna del faro (NUCLEO · 8 prove · registri olio, tempi e misure · ZERO frazioni)
  lanterna_faro: [
    {
      id: 'lanterna_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Registro delle fiale',
      questionItalian:
        'Nel faro arrivano 3 casse da 48 fiale d’olio ciascuna. Durante la tempesta ne vengono usate 18. Quante fiale restano?',
      correctAnswer: '126',
      hintText: 'Moltiplica 3 per 48 e poi sottrai 18.',
      explanationStepsItalian: [
        '3 × 48 = 144 fiale iniziali.',
        '144 − 18 = 126 fiale rimaste.',
      ],
    },
    {
      id: 'lanterna_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Giri della lente',
      questionItalian:
        'La grande lente della Lanterna compie 1 giro completo ogni 12 secondi. Quanti giri compie in 60 secondi?',
      correctAnswer: '5',
      hintText: 'Dividi 60 per 12.',
      explanationStepsItalian: [
        '60 : 12 = 5 giri completi.',
      ],
    },
    {
      id: 'lanterna_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Specchi della cupola',
      questionItalian:
        'Ogni specchio della cupola riflette la luce in 4 direzioni. Se gli specchi accesi sono 6, quanti fasci principali si vedono?',
      correctAnswer: '24',
      hintText: 'Moltiplica 6 per 4.',
      explanationStepsItalian: [
        '6 × 4 = 24 fasci luminosi.',
      ],
    },
    {
      id: 'lanterna_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Litri d’olio nel serbatoio',
      questionItalian:
        'Nel serbatoio restano 14,5 litri d’olio e Donna Laodice ne aggiunge 7,25 litri. Quanti litri ci sono ora in totale?',
      correctAnswer: '21,75',
      hintText: 'Allinea le virgole: 14,50 + 7,25.',
      explanationStepsItalian: [
        '0,50 + 0,25 = 0,75.',
        '14 + 7 + 0,75 = 21,75 litri.',
      ],
    },
    {
      id: 'lanterna_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Perimetro del ballatoio',
      questionItalian:
        'Il ballatoio rettangolare intorno alla camera della lente misura 15 m per 9 m. Qual è il suo perimetro in metri?',
      correctAnswer: '48',
      hintText: 'Somma 15 e 9, poi raddoppia.',
      explanationStepsItalian: [
        '15 + 9 = 24 m.',
        '24 × 2 = 48 m.',
      ],
    },
    {
      id: 'lanterna_06',
      slotNumber: 6,
      difficultyLevel: 2,
      topicTag: 'Rintocchi di guardia',
      questionItalian:
        'Durante la guardia notturna la campana della Lanterna rintocca 4 volte ogni ora. Quante volte rintocca in 7 ore?',
      correctAnswer: '28',
      hintText: 'Moltiplica 4 per 7.',
      explanationStepsItalian: [
        '4 × 7 = 28 rintocchi.',
      ],
    },
    {
      id: 'lanterna_07',
      slotNumber: 7,
      difficultyLevel: 3,
      topicTag: 'Candele di scorta',
      questionItalian:
        'Ermete divide 240 candele in 6 scatole uguali e ne prepara 3 scatole per la notte. Quante candele sono pronte?',
      correctAnswer: '120',
      hintText: 'Trova prima quante candele stanno in una scatola (240 : 6).',
      explanationStepsItalian: [
        '240 : 6 = 40 candele per scatola.',
        '40 × 3 = 120 candele pronte.',
      ],
    },
    {
      id: 'lanterna_08',
      slotNumber: 8,
      difficultyLevel: 3,
      topicTag: 'Ultimo giro di controllo',
      questionItalian:
        'Il giro di controllo finale conta 18 passi sul sagrato, 25 sul ballatoio e 32 intorno alla lente. Quanti passi sono in totale?',
      correctAnswer: '75',
      hintText: 'Somma prima 18 e 32 per ottenere una cifra tonda.',
      explanationStepsItalian: [
        '18 + 32 = 50 passi.',
        '50 + 25 = 75 passi totali.',
      ],
    },
  ],

  // 5) Banchina dei pescatori (APPROFONDIMENTO · 6 prove · soglia 70% = 5/6 · ZERO frazioni)
  banchina_pescatori: [
    {
      id: 'banchina_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Pesi con decimali',
      questionItalian:
        'Due ceste di triglie pesano 4,5 kg e 3,25 kg. Scrivi il peso complessivo in kg sulla lavagna.',
      correctAnswer: '7,75',
      hintText: 'Scrivi 4,5 come 4,50 e somma con 3,25.',
      explanationStepsItalian: [
        '0,50 + 0,25 = 0,75.',
        '4 + 3 + 0,75 = 7,75 kg.',
      ],
    },
    {
      id: 'banchina_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Cassette di sardine',
      questionItalian:
        'Tessa sistema 45 sardine in cassette uguali da 9 sardine ciascuna. Quante cassette servono?',
      correctAnswer: '5',
      hintText: 'Pensa alla tabellina del 9.',
      explanationStepsItalian: [
        '45 : 9 = 5 cassette.',
      ],
    },
    {
      id: 'banchina_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Confronto tra pesi',
      questionItalian:
        'Tre ceste sulla riva pesano 2,4 kg · 3,8 kg · 3,2 kg. Posiziona il segnalino sul peso maggiore.',
      correctAnswer: '3,8',
      hintText: 'Escludi il peso con parte intera 2, poi confronta i decimi.',
      explanationStepsItalian: [
        'Tra 3,8 e 3,2 il valore maggiore è 3,8 kg.',
      ],
    },
    {
      id: 'banchina_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Incasso del mattino',
      questionItalian:
        'Tessa vende 6 cassette di pesce a 14 monete ciascuna. Quante monete incassa in totale?',
      correctAnswer: '84',
      hintText: 'Scomponi 14 in 10 + 4 e moltiplica entrambi per 6.',
      explanationStepsItalian: [
        '6 × 10 = 60 e 6 × 4 = 24.',
        '60 + 24 = 84 monete.',
      ],
    },
    {
      id: 'banchina_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Telaio delle reti',
      questionItalian:
        'Il telaio rettangolare per asciugare le reti è lungo 6 m e alto 4 m. Qual è il suo perimetro in metri?',
      correctAnswer: '20',
      hintText: 'Somma 6 e 4 e poi raddoppia.',
      explanationStepsItalian: [
        '6 + 4 = 10 m.',
        '10 × 2 = 20 m.',
      ],
    },
    {
      id: 'banchina_06',
      slotNumber: 6,
      difficultyLevel: 3,
      topicTag: 'Sacco di sale',
      questionItalian:
        'Da un sacco di sale marino da 10,5 kg i pescatori ne prelevano 4,25 kg. Quanti kg restano nel sacco?',
      correctAnswer: '6,25',
      hintText: 'Scrivi 10,5 come 10,50 e sottrai 4,25.',
      explanationStepsItalian: [
        '10,50 − 4,25 = 6,25 kg.',
      ],
    },
  ],

  // 6) Scogliera dei gabbiani (APPROFONDIMENTO · 6 prove · soglia 70% = 5/6 · ZERO frazioni)
  scogliera_gabbiani: [
    {
      id: 'gabbiani_01',
      slotNumber: 1,
      difficultyLevel: 1,
      topicTag: 'Stormi sulla costa',
      questionItalian:
        'Timo conta 3 stormi da 8 gabbiani in volo e altri 5 gabbiani fermi sugli scogli. Quanti gabbiani ci sono in tutto?',
      correctAnswer: '29',
      hintText: 'Moltiplica 3 per 8 e poi aggiungi 5.',
      explanationStepsItalian: [
        '3 × 8 = 24.',
        '24 + 5 = 29 gabbiani.',
      ],
    },
    {
      id: 'gabbiani_02',
      slotNumber: 2,
      difficultyLevel: 1,
      topicTag: 'Rocce numerate',
      questionItalian:
        'Lungo il sentiero compaiono rocce incise con i numeri: 5 · 10 · 15 · 20 · ? Qual è il numero seguente?',
      correctAnswer: '25',
      hintText: 'Si sale sempre di 5 in 5.',
      explanationStepsItalian: [
        '20 + 5 = 25.',
      ],
    },
    {
      id: 'gabbiani_03',
      slotNumber: 3,
      difficultyLevel: 1,
      topicTag: 'Distanza tra segnaventi',
      questionItalian:
        'Il primo paletto segnavento è a 6 m dall’orlo della roccia, il secondo a 15 m. Quanti metri li separano?',
      correctAnswer: '9',
      hintText: 'Sottrai 6 da 15.',
      explanationStepsItalian: [
        '15 − 6 = 9 m.',
      ],
    },
    {
      id: 'gabbiani_04',
      slotNumber: 4,
      difficultyLevel: 2,
      topicTag: 'Area della tavola dei venti',
      questionItalian:
        'Una targa triangolare sulla tavola dei venti ha base 6 m e altezza 4 m. Qual è la sua area in m²?',
      correctAnswer: '12',
      hintText: 'Moltiplica base per altezza e dividi per 2.',
      explanationStepsItalian: [
        '6 × 4 = 24.',
        '24 : 2 = 12 m².',
      ],
    },
    {
      id: 'gabbiani_05',
      slotNumber: 5,
      difficultyLevel: 2,
      topicTag: 'Voli di osservazione',
      questionItalian:
        'Ogni gabbiano compie 2 voli al mattino e 3 voli nel pomeriggio. Quanti voli totali compiono 6 gabbiani in un giorno?',
      correctAnswer: '30',
      hintText: 'Trova prima quanti voli compie un solo gabbiano in un giorno.',
      explanationStepsItalian: [
        '2 + 3 = 5 voli per gabbiano.',
        '5 × 6 = 30 voli in totale.',
      ],
    },
    {
      id: 'gabbiani_06',
      slotNumber: 6,
      difficultyLevel: 3,
      topicTag: 'Piume sui nidi',
      questionItalian:
        'Tra i nidi ci sono 4 gruppi da 7 piume bianche. Se la brezza ne porta via 9, quante piume restano?',
      correctAnswer: '19',
      hintText: 'Calcola prima il totale iniziale (4 × 7), poi togli 9.',
      explanationStepsItalian: [
        '4 × 7 = 28 piume.',
        '28 − 9 = 19 piume rimaste.',
      ],
    },
  ],
};

export function getLumeniaPlaceExerciseDeck(placeId: string): PlaceExerciseSlot[] {
  const seeds = LUMENIA_EXERCISES_BY_PLACE[placeId];
  if (!seeds || seeds.length === 0) return [];
  return seeds.map((spec, idx) => {
    const generator = createLumeniaGenerator(placeId, spec);
    return {
      slotIndex: idx,
      slotNumber: spec.slotNumber,
      difficultyLevel: spec.difficultyLevel,
      sectionKind: spec.difficultyLevel <= 2 ? 'nucleo' : 'approfondimento',
      generatorId: generator.id,
      topicTag: spec.topicTag,
      adventureId: 'preludio',
      generator,
      puzzle: generator.generate(difficultyFromLevel(spec.difficultyLevel), spec.slotNumber),
    };
  });
}
