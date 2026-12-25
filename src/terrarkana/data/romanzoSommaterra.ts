import { buildWalkthroughDocument, WalkthroughDocument, WalkthroughSection } from './walkthroughGenerator.ts';
import { PRELUDIO_STAGES } from './preludio.ts';
import { TRAMA_NODES, FINALE_SEQUENCE_BEATS } from './trama.ts';
import { MAP_PUZZLES } from './puzzles.ts';

export interface RomanzoChapter {
  id: string;
  numberLabel: string;
  title: string;
  subtitle: string;
  accentHex: string;
  epigraph: string;
  paragraphs: string[];
  keySteps: string[];
  walkthroughSections: WalkthroughSection[];
}

export interface RomanzoBook {
  title: string;
  subtitle: string;
  generatedAt: string;
  chapters: RomanzoChapter[];
  quickSolutions: Array<{ area: string; challenge: string; answer: string; reward: string }>;
  cast: Array<{ name: string; role: string; location: string; note: string }>;
  totals: WalkthroughDocument['totals'];
}

export function buildRomanzoSommaterra(): RomanzoBook {
  const walkthrough = buildWalkthroughDocument();

  const sectionsFor = (adventureId: WalkthroughSection['adventureId']) =>
    walkthrough.sections.filter((s) => s.adventureId === adventureId);

  const chapters: RomanzoChapter[] = [
    {
      id: 'prologo-lumenia',
      numberLabel: 'Prologo',
      title: 'Lumenia — Il Porto della Lanterna',
      subtitle: 'Il risveglio del mare, i primi nodi e l’incontro con Timo',
      accentHex: '#14b8a6',
      epigraph: '«Ogni viaggio comincia con un nodo stretto bene e una lanterna che non si spegne.»',
      paragraphs: [
        'Prima che la nebbia dell’Oblio avvolgesse le antiche torri di Sommaterra, il vento del mattino portava sempre il suono dei gabbiani e il cigolio delle gomene fino al molo di Lumenia. Fu in quel porto di pietra salata che Nira e Aren compresero che le vecchie leggende sui fili della Trama non erano semplici favole da focolare.',
        'Sul pontile di partenza, accanto alle casse del porto e alle reti profumate di salmastro, comparve per la prima volta Timo: una piccola volpe color miele dal ciuffo dorato sulla coda, golosa e un po’ pasticciona, ma capace di percepire ogni vibrazione della magia antica. Fu proprio lui a segnalare la lastra delle maree nascosta sotto le corde.',
        'Nel porto vegliavano tre figure indimenticabili: Tessa, la pescatrice concreta dalla giacca cerata gialla e il cesto di reti sulle spalle, sempre pronta a ricordare che il mare non aspetta gli indecisi; Donna Laodice, la scriba composta che registrava ogni arrivo e ogni partenza con i suoi occhiali da lettura e il grande registro aperto; ed Ermete, il guardiano del faro anziano e pignolo, un po’ curvo sotto il suo pastrano consumato ma fedele custode della lanterna sulla scogliera.',
        'Passo dopo passo, leggendo le maree sulla colonna graduata, misurando il telaio rettangolare della vela, completando il registro delle fiale d’olio nel magazzino e illuminando tre quinti della pietra circolare sulla cima della scogliera, i protagonisti risvegliarono il Cristallo della Trama. La luce si aprì verso il mare, indicando la rotta per le tre grandi regioni di Sommaterra.',
      ],
      keySteps: [
        'Scegli dal menu principale l’avventura facoltativa «Lumenia» (oppure il pulsante Lumenia nella barra superiore).',
        'Esplora i 4 luoghi del nucleo: Molo del Porto della Lanterna, Magazzino del Faro, Galleria della Scogliera e Lanterna del Faro.',
        'Parla con Tessa (Banchina dei Pescatori), Donna Laodice (registro arrivi e partenze) ed Ermete (guardiano del faro) per raccogliere tutti gli indizi e completare i due approfondimenti opzionali.',
        `Risolvi le 4 prove classiche di Lumenia: ${PRELUDIO_STAGES.map((st) => `${st.title} → ${st.expectedAnswer}`).join(' · ')}.`,
        'Raggiungi la cima della scogliera e parla con il compagno per attivare il finale di Lumenia e ottenere il Cristallo della Trama.',
      ],
      walkthroughSections: sectionsFor('preludio'),
    },
    {
      id: 'cap-1-numeralia',
      numberLabel: 'Capitolo I',
      title: 'Numeralia — Le Rovine dei Simboli Antichi',
      subtitle: 'La meridiana di pietra, il bosco silenzioso e il Ponte dei Multipli',
      accentHex: '#38bdf8',
      epigraph: '«Dove le cifre sono incise nella roccia, anche il tempo ricorda come camminare diritto.»',
      paragraphs: [
        'Il Sanctuarium Numerorum si ergeva sopra una scogliera silenziosa, circondato da archi scolpiti e stele coperte di muschio azzurro. Ad attendere i due fratelli c’era Eldrin, il cartografo anziano dalla lunga barba bianca e il mantello verde scuro bordato d’oro. Con un sorriso ironico e la mappa arrotolata stretta in mano, indicò la grande meridiana nel cortile: «I numeri non mentono mai, ragazzi. È solo la nostra fretta che li confonde».',
        'Decifrando le coordinate sulla griglia della meridiana — partendo dal cippo B2, avanzando di tre colonne verso destra e scendendo di tre righe — Nira e Aren trovarono la Mappa di Numeralia nascosta nella casella E5. Dal molo sottostante si udiva il richiamo di Pelagio e Nereo, pronti a spiegare che una barca salpava verso l’isola misteriosa di Chora ton Ainigmaton per chiunque volesse mettere alla prova il proprio ingegno.',
        'Addentrandosi nel Bosco delle Pietre Incise, la luce filtrava obliqua tra i tronchi antichi. Fu lì che incontrò il loro sguardo una figura avvolta in un lungo mantello grigio, con un cappuccio profondo calato sul volto e un bastone bussola stretto in pugno. Non pronunciò il proprio nome, né lasciò intravedere il viso nell’ombra. Si limitò a parlare per enigmi essenziali, suggerendo che ogni nodo risolto avrebbe dissipato un velo della nebbia. Nessuno poteva ancora immaginare la verità che si celava dietro quel silenzio.',
        'Infine giunsero al Ponte dei Multipli. Il ponte levatoio era alzato, sbarrando il passaggio verso la testata opposta. A presidiarlo c’era Ismara, la custode autorevole dalla veste chiara sotto il mantello blu notte, con il bastone cerimoniale coronato da una sfera luminosa. Solo sciogliendo l’Abaco del Ponte (3 × (14 − 6) + 28 ÷ 4 = 31), unendo le frazioni della vasca sulla lapide circolare (1/3 + 1/6 = 1/2) e superando le prove di Numeralia, il pesante ponte di legno si abbassò con un boato solenne. Il Nodo della Trama azzurro si accese nel cielo in direzione della Torre.',
      ],
      keySteps: [
        'Al Sanctuarium Numerorum parla con Eldrin e ispeziona la meridiana incisa: risolvi l’Enigma della Mappa partendo da B2 → 3 colonne a destra, 3 righe in basso → risposta: E5.',
        'Completa gli esercizi del cortile per raccogliere monete e sbloccare gli indizi del diario.',
        'Attraversa l’uscita verso il Bosco delle Pietre Incise: parla con il Viandante Grigio (non rivela il suo nome!) e risolvi le prove sulle pietre runiche.',
        'Raggiungi il Ponte dei Multipli e parla con Ismara. Risolvi L’Abaco del Ponte (risposta: 31 → Gettone dell’Abaco) e La Lapide delle Frazioni (risposta: 1/2 → Chiave della Volta).',
        'Completa le prove del luogo per abbassare il ponte levatoio e risvegliare il Nodo e Frammento della Trama di Numeralia.',
      ],
      walkthroughSections: sectionsFor('numeralia'),
    },
    {
      id: 'cap-2-arithmos',
      numberLabel: 'Capitolo II',
      title: 'Arithmos — Le Terrazze delle Proporzioni',
      subtitle: 'L’officina di Ilde, le bilance del molo e la squadra di Pitagora',
      accentHex: '#f59e0b',
      epigraph: '«Quando due forze si misurano con giustizia, persino il marmo impara a restare sospeso.»',
      paragraphs: [
        'Salendo verso le terrazze soleggiate di Arithmos, l’aria cambiava odore: non più il profumo resinoso del bosco, ma ottone caldo, pietra appena scalpellata e acqua limpida che scorreva lungo canali geometrici. Nell’Agorà dei Rapporti lavorava instancabile Ilde, l’inventrice dell’Officina, con i capelli castani raccolti da spilloni, gli occhiali d’ottone spinti sulla fronte e il grembiule ocra carico di tasche e attrezzi.',
        '«Non fissate il vuoto, controllate la scala!» esclamò porgendo ai viaggiatori la pergamena sul piedistallo. Se quattro centimetri sul disegno valevano centoventi passi reali, un viale lungo quattordici centimetri misurava quattrocentoventi passi esatti. Un clic metallico aprì il leggio e liberò la Mappa di Arithmos.',
        'Discesi al Molo delle Bilance, Nira e Aren scoprirono come mercanti e costruttori usassero pesi proporzionali per tenere in equilibrio i carichi provenienti dalla costa. Ogni esercizio superato faceva scorrere meglio l’acqua nelle vasche e riallineava i contrappesi di bronzo.',
        'L’ultima ascesa li condusse alla Terrazza di Pitagora. Davanti al cantiere di marmo chiaro, due grandi prove attendevano la loro mente: calcolare i 156 blocchi mancanti dopo lo scarico del 35% su 240 totali, e determinare l’ipotenusa di 15 metri per tendere la fune diagonale tra due pilastri distanti 9 e 12 metri. Quando anche l’ultima pietra trovò la sua squadra perfetta, il suono degli ingranaggi di Ilde e il canto delle fontane si fusero in un’unica armonia: il frammento d’oro di Arithmos prese il volo verso la Torre del Primo Legame.',
      ],
      keySteps: [
        'Nell’Agorà dei Rapporti parla con Ilde e apri la Pergamena sul piedistallo: 4 cm = 120 passi → 1 cm = 30 passi → 14 cm = 420 passi (Mappa di Arithmos).',
        'Risolvi le prove di proporzioni, rapporti e tabelle nell’Agorà e poi scendi al Molo delle Bilance per completare gli equilibri del porto commerciale.',
        'Sali alla Terrazza di Pitagora e risolvi la Colonna delle Percentuali (240 − 35% di 240 = 240 − 84 = 156 blocchi → Emblema delle Proporzioni).',
        'Risolvi la Tavola di Pitagora (√(9² + 12²) = √225 = 15 m → Chiave dell’Equilibrio).',
        'Completa gli esercizi della terrazza per accendere il Nodo e Frammento della Trama di Arithmos.',
      ],
      walkthroughSections: sectionsFor('arithmos'),
    },
    {
      id: 'cap-3-enigmora',
      numberLabel: 'Capitolo III',
      title: 'Enigmora — Le Scogliere dell’Osservatorio',
      subtitle: 'La voce di Aurelia, i segnali sulla costa e il Faro delle Coordinate',
      accentHex: '#a78bfa',
      epigraph: '«Chi sa leggere il punto di mezzo tra due stelle non teme nessuna tempesta notturna.»',
      paragraphs: [
        'Oltre le nuvole basse si aprivano le alte scogliere di Enigmora, sospese tra cielo violetto e mare profondo. Sulla terrazza circolare dell’Osservatorio della Trama attendeva Aurelia, figura esile e leggendaria avvolta in una veste lunga bianca e azzurra, con lunghi capelli color argento e una piccola sfera di luce che le fluttuava accanto alla mano.',
        'Sulla lastra stellare era incisa la retta y = 2x + 1 che univa i punti A(1; 3) e B(3; 7). Individuando con precisione il punto medio M(2; 5), i fratelli risvegliarono la Mappa di Enigmora e appresero che la nebbia stava per cedere anche lungo le rotte marine.',
        'Lungo la Scogliera dei Segnali il vento sferzava i bracieri d’orientamento: ogni calcolo sulle formule e sulle coordinate rimetteva in comunicazione le torri costiere, trasformando bagliori incerti in un sentiero luminoso fino al Faro delle Coordinate.',
        'Sulla cima del faro la bilancia delle equazioni attendeva il valore esatto di x nell’uguaglianza 3x − 7 = 2x + 5: dodici esatto! Subito dopo, per stabilizzare la grande lente di cristallo, fu necessario calcolare il volume del prisma rettangolo di 6 × 4 × 5 cm, ottenendo 120 cm³. Al rintocco della lanterna, il terzo e ultimo frammento — violetto come il crepuscolo sul mare — si levò nel cielo verso la Torre del Primo Legame.',
      ],
      keySteps: [
        'All’Osservatorio della Trama parla con Aurelia ed esamina la lastra stellare: punto medio tra A(1;3) e B(3;7) → risposta: 2;5 oppure (2;5) (Mappa di Enigmora).',
        'Raggiungi la Scogliera dei Segnali e completa gli esercizi di geometria analitica e formule per riattivare la linea dei segnali costieri.',
        'Sali al Faro delle Coordinate e risolvi il Quadrante delle Equazioni (3x − 7 = 2x + 5 → x = 12 → Prisma Astrale).',
        'Risolvi L’Altare dei Volumi (6 × 4 × 5 = 120 cm³ → Chiave delle Stelle).',
        'Completa le prove del faro per ottenere il Nodo e Frammento della Trama di Enigmora.',
      ],
      walkthroughSections: sectionsFor('enigmora'),
    },
    {
      id: 'cap-4-chora',
      numberLabel: 'Capitolo IV',
      title: 'Chora ton Ainigmaton — L’Isola dei Dodici Santuari',
      subtitle: 'La traversata di Pelagio e Nereo e la grande scuola di logica',
      accentHex: '#2dd4bf',
      epigraph: '«Dodici templi, un’unica isola: ogni enigma aperto aggiunge una stella alla memoria del regno.»',
      paragraphs: [
        'Per chi desidera spingere la propria mente oltre i confini delle tre regioni principali, dal molo del Sanctuarium Numerorum parte la barca di Pelagio — barcaiolo robusto dal cappello di tela chiaro, maglia a righe bianche e blu e remo appoggiato sulla spalla — affiancato dal fedele nocchiere Nereo.',
        'Oltre la bruma azzurra sorge Chora ton Ainigmaton, un’isola rigogliosa scandita da quattro grandi spazi comuni (il Porto, il Bosco di Pietra, il Giardino dei Santuari e la Scogliera) e da dodici antichi templi dedicati alla logica pura: Sequenze, Matrici, Equilibrio Simbolico, Bilancia, Quadrati Magici, Fiammiferi, Codice Segreto, Sudoku, Pixelarium, Tangram, Cinque Case e Labirinto.',
        'Ogni santuario custodisce dieci livelli da otto prove ciascuno — novecentosessanta sfide complessive — accompagnate dai consigli graduali di Callisto, Nereo e Pelagio. Anche dopo aver riacceso la Torre del Primo Legame, è sempre possibile tornare sull’isola per illuminare tutti i dodici templi.',
      ],
      keySteps: [
        'Raggiungi il molo di Sanctuarium Numerorum e parla con Pelagio o Nereo (costo traversata: 15 monete, guadagnate risolvendo prove ed enigmi).',
        'Esplora Porto della Chora, Bosco di Pietra, Giardino dei Santuari e Scogliera della Chora per accedere ai 12 templi.',
        'Ogni santuario ha 10 livelli × 8 prove (960 tappe totali): usa i suggerimenti graduali (Spinta, Indizio, Soluzione guidata) se serve aiuto.',
        'Ogni tempio completato assegna il proprio Frammento della Chora e apre la strada verso il santuario successivo.',
      ],
      walkthroughSections: sectionsFor('chora'),
    },
    {
      id: 'cap-5-torre-finale',
      numberLabel: 'Capitolo V',
      title: 'La Torre del Primo Legame e la Rivelazione di Aurel',
      subtitle: 'I tre fili riuniti, la dissoluzione della nebbia e il cappuccio che si abbassa',
      accentHex: '#e5b869',
      epigraph: '«La luce non distrugge le ombre: insegna a riconoscerle per nome.»',
      paragraphs: [
        'Quando i tre Nodi di Numeralia, Arithmos ed Enigmora furono finalmente raccolti, dal menu principale e dalla mappa di Sommaterra si risvegliò la Torre del Primo Legame. Nira, Aren e Timo salirono fino alla sommità dove i tre fasci — azzurro, oro e violetto — si intrecciarono in un’unica colonna luminosa lanciata verso l’orizzonte.',
        ...FINALE_SEQUENCE_BEATS.map((beat) => `${beat.speakerName} — «${beat.title}»: ${beat.text}`),
        'Mentre l’ultima scia di nebbia si ritirava dalle vallate di Sommaterra, tutti gli eroi seppero che il regno era salvo. Ma la strada non finiva lì: i dodici santuari della Chora e tutti gli approfondimenti restavano aperti a chiunque volesse continuare a custodire la memoria antica.',
      ],
      keySteps: [
        'Assicurati di possedere tutti e 3 i Nodi della Trama: Numeralia (Eldrin), Arithmos (Ilde), Enigmora (Aurelia).',
        'Apri la finestra «Torre del Legame (3/3)» dal menu principale o dall’HUD durante l’esplorazione.',
        'Premi per riaccendere la Torre del Primo Legame e avviare la sequenza finale.',
        'Assisti alla rivelazione finale: il Viandante Grigio abbassa il cappuccio e si presenta come Aurel!',
      ],
      walkthroughSections: sectionsFor('finale'),
    },
  ];

  const quickSolutions: RomanzoBook['quickSolutions'] = [
    ...PRELUDIO_STAGES.map((st) => ({
      area: 'Lumenia (Prologo)',
      challenge: `${st.locationLabel} — ${st.title}`,
      answer: st.expectedAnswer,
      reward: st.rewardItemName,
    })),
    ...Object.values(MAP_PUZZLES).map((pz) => ({
      area: pz.adventureId.toUpperCase(),
      challenge: pz.title,
      answer: pz.acceptedAnswers.join(' / '),
      reward: pz.rewardItemId ?? 'Avanzamento trama',
    })),
    {
      area: 'FINALE',
      challenge: 'Torre del Primo Legame',
      answer: 'Riunire i 3 Nodi (Numeralia, Arithmos, Enigmora)',
      reward: 'Rivelazione di Aurel e salvezza di Sommaterra',
    },
  ];

  const cast: RomanzoBook['cast'] = [
    { name: 'Nira', role: 'Protagonista · Giovane esploratrice', location: 'Ovunque', note: 'Impulsiva e pratica, capelli castani a coda, tunica blu e mantello verde.' },
    { name: 'Aren', role: 'Protagonista · Fratello di Nira', location: 'Ovunque', note: 'Metodico e osservatore, capelli scuri ordinati, tunica blu chiaro e zaino.' },
    { name: 'Timo', role: 'Custode del Primo Legame', location: 'Lumenia e Sommaterra', note: 'Volpe magica color miele con coda luminosa dorata.' },
    { name: 'Eldrin', role: 'Cartografo saggio e ironico', location: 'Sanctuarium Numerorum', note: 'Barba bianca, mantello verde scuro bordato d’oro e mappa arrotolata.' },
    { name: 'Ilde', role: 'Inventrice dell’Officina', location: 'Agorà dei Rapporti (Arithmos)', note: 'Capelli castani raccolti, occhiali d’ottone e chiave meccanica.' },
    { name: 'Ismara', role: 'Custode del Ponte dei Multipli', location: 'Ponte dei Multipli', note: 'Autorevole, mantello blu notte e bastone con sfera luminosa.' },
    { name: 'Nereo', role: 'Nocchiere del molo', location: 'Molo di Sanctuarium / Chora', note: 'Robusto, barba corta, berretto da marinaio e giubbotto blu.' },
    { name: 'Pelagio', role: 'Barcaiolo verso la Chora', location: 'Molo di Sanctuarium / Chora', note: 'Barba corta, cappello di tela chiaro, maglia a righe e remo.' },
    { name: 'Aurelia', role: 'Custode della memoria della Trama', location: 'Osservatorio della Trama', note: 'Capelli argento lunghi, veste bianco-azzurra e sfera di luce.' },
    { name: 'Viandante Grigio (Aurel)', role: 'Guida enigmatica', location: 'Bosco delle Pietre Incise → Finale', note: 'Unico personaggio: col cappuccio è il Viandante Grigio; senza cappuccio è Aurel.' },
    { name: 'Tessa', role: 'Pescatrice del porto', location: 'Lumenia · Banchina', note: 'Treccia castana, cerata gialla, stivali neri e cesto di reti.' },
    { name: 'Ermete', role: 'Guardiano del faro', location: 'Lumenia · Faro', note: 'Anziano e pignolo, barba grigia, pastrano marrone, cannocchiale e astrolabio.' },
    { name: 'Donna Laodice', role: 'Scriba del porto', location: 'Lumenia · Registro', note: 'Capelli bianchi raccolti, veste ocra, occhiali e registro aperto.' },
    { name: 'Callisto', role: 'Artigiano di Porto Chora', location: 'Porto Chora', note: 'Robusto e sorridente, capelli castano-scuro mossi, barba corta, grembiule blu e fazzoletto azzurro.' },
  ];

  return {
    title: 'Il Romanzo di Sommaterra',
    subtitle: 'Storia completa, cronaca dei 14 protagonisti e walkthrough ufficiale di Terrarkana',
    generatedAt: walkthrough.generatedAt,
    chapters,
    quickSolutions,
    cast,
    totals: walkthrough.totals,
  };
}

export function romanzoToMarkdown(book: RomanzoBook): string {
  const lines: string[] = [];
  lines.push(`# ${book.title}`);
  lines.push(`*${book.subtitle}*`);
  lines.push('');
  lines.push(`> Generato dai dati ufficiali del gioco il ${book.generatedAt}.`);
  lines.push('');
  lines.push(`- **Luoghi**: ${book.totals.places}`);
  lines.push(`- **Punti di vista 360°**: ${book.totals.viewpoints}`);
  lines.push(`- **Prove ed enigmi principali**: ${book.totals.exercisesAndPuzzles}`);
  lines.push(`- **Tappe nei 12 santuari della Chora**: ${book.totals.choraStages}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const ch of book.chapters) {
    lines.push(`## ${ch.numberLabel}: ${ch.title}`);
    lines.push(`### ${ch.subtitle}`);
    lines.push('');
    lines.push(`> ${ch.epigraph}`);
    lines.push('');
    for (const p of ch.paragraphs) {
      lines.push(p);
      lines.push('');
    }
    lines.push(`#### Passi chiave per completare ${ch.numberLabel}`);
    ch.keySteps.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
    lines.push('');

    if (ch.walkthroughSections.length > 0) {
      lines.push(`#### Walkthrough dettagliato — Luoghi, Enigmi ed Esercizi`);
      lines.push('');
      for (const sec of ch.walkthroughSections) {
        lines.push(`##### ${sec.sectionNumber}. ${sec.title} — ${sec.subtitle}`);
        if (sec.extraNotes.length > 0) {
          for (const n of sec.extraNotes) lines.push(`- *Nota:* ${n}`);
        }
        if (sec.exercises.length > 0) {
          lines.push('**Prove e soluzioni:**');
          for (const ex of sec.exercises) {
            lines.push(`- **${ex.title}**: ${ex.prompt}${ex.expression ? ` (${ex.expression})` : ''} → **Soluzione: \`${ex.solution}\`**${ex.rewardLabel ? ` · Ricompensa: ${ex.rewardLabel}` : ''}`);
            if (ex.hint) lines.push(`  - *Suggerimento:* ${ex.hint}`);
          }
        }
        if (sec.exits.length > 0) {
          lines.push('**Uscite:** ' + sec.exits.map((e) => `${e.label} → ${e.destination}${e.requirement ? ` [Req: ${e.requirement}]` : ''}`).join(' | '));
        }
        lines.push('');
      }
    }
    lines.push('---');
    lines.push('');
  }

  lines.push('## Appendice A — Tabella Rapida di Tutte le Soluzioni Principali');
  lines.push('| Regione | Prova | Soluzione | Ricompensa |');
  lines.push('|---|---|---|---|');
  for (const row of book.quickSolutions) {
    lines.push(`| ${row.area} | ${row.challenge} | **${row.answer}** | ${row.reward} |`);
  }
  lines.push('');

  lines.push('## Appendice B — I Tredici Personaggi di Sommaterra');
  for (const c of book.cast) {
    lines.push(`- **${c.name}** (*${c.role}*) — ${c.location}. ${c.note}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function romanzoToPlainText(book: RomanzoBook): string {
  return romanzoToMarkdown(book)
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1');
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function romanzoToHtmlBook(book: RomanzoBook): string {
  const chaptersHtml = book.chapters
    .map(
      (ch) => `
    <section class="chapter" id="${escHtml(ch.id)}">
      <div class="ch-label" style="color:${ch.accentHex}">${escHtml(ch.numberLabel)}</div>
      <h2>${escHtml(ch.title)}</h2>
      <p class="ch-sub">${escHtml(ch.subtitle)}</p>
      <blockquote>${escHtml(ch.epigraph)}</blockquote>
      ${ch.paragraphs.map((p) => `<p>${escHtml(p)}</p>`).join('\n')}
      <div class="steps-box">
        <h3>Guida passo passo</h3>
        <ol>${ch.keySteps.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ol>
      </div>
      ${ch.walkthroughSections
        .map(
          (sec) => `
        <div class="place-box">
          <h4>${sec.sectionNumber}. ${escHtml(sec.title)} — ${escHtml(sec.subtitle)}</h4>
          ${sec.exercises
            .map(
              (ex) =>
                `<div class="ex-row"><strong>${escHtml(ex.title)}:</strong> ${escHtml(ex.prompt)} ${
                  ex.expression ? `<em>(${escHtml(ex.expression)})</em>` : ''
                } <span class="sol">Soluzione: ${escHtml(ex.solution)}</span></div>`
            )
            .join('')}
        </div>`
        )
        .join('')}
    </section>`
    )
    .join('\n');

  const solutionsRows = book.quickSolutions
    .map(
      (r) =>
        `<tr><td>${escHtml(r.area)}</td><td>${escHtml(r.challenge)}</td><td><strong>${escHtml(
          r.answer
        )}</strong></td><td>${escHtml(r.reward)}</td></tr>`
    )
    .join('');

  const castHtml = book.cast
    .map(
      (c) =>
        `<li><strong>${escHtml(c.name)}</strong> (${escHtml(c.role)}) — <em>${escHtml(
          c.location
        )}</em>: ${escHtml(c.note)}</li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escHtml(book.title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; line-height: 1.65; color: #1e293b; background: #faf6ee; max-width: 820px; margin: 0 auto; padding: 36px 24px; }
  header { text-align: center; border-bottom: 2px solid #c9a259; padding-bottom: 24px; margin-bottom: 36px; }
  h1 { font-size: 2.3rem; margin: 0 0 8px; color: #0f172a; }
  .chapter { page-break-before: always; margin-bottom: 44px; }
  .chapter:first-of-type { page-break-before: auto; }
  .ch-label { font-family: system-ui, sans-serif; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; font-size: .85rem; }
  h2 { font-size: 1.7rem; margin: 4px 0; color: #0f172a; }
  .ch-sub { font-style: italic; color: #475569; margin-top: 0; }
  blockquote { border-left: 3px solid #c9a259; margin: 16px 0; padding: 6px 16px; color: #334155; font-style: italic; background: #f4ecdd; }
  .steps-box { background: #fff; border: 1px solid #d6c8ad; border-radius: 10px; padding: 14px 20px; margin: 20px 0; font-family: system-ui, sans-serif; font-size: .92rem; }
  .place-box { border-left: 3px solid #94a3b8; padding-left: 14px; margin: 14px 0; font-family: system-ui, sans-serif; font-size: .88rem; }
  .ex-row { margin: 6px 0; }
  .sol { display: inline-block; background: #fef3c7; color: #78350f; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; font-family: system-ui, sans-serif; font-size: .88rem; margin: 16px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #0f172a; color: #f8fafc; }
  @media print { body { background: #fff; padding: 16px; } }
</style>
</head>
<body>
<header>
  <h1>${escHtml(book.title)}</h1>
  <p><em>${escHtml(book.subtitle)}</em></p>
  <p><small>Generato il ${escHtml(book.generatedAt)} · ${book.totals.places} luoghi · ${book.totals.exercisesAndPuzzles} prove principali · ${book.totals.choraStages} tappe nella Chora</small></p>
</header>
${chaptersHtml}
<section class="chapter">
  <h2>Appendice A — Tutte le Soluzioni Principali</h2>
  <table><thead><tr><th>Regione</th><th>Prova</th><th>Soluzione</th><th>Ricompensa</th></tr></thead><tbody>${solutionsRows}</tbody></table>
  <h2>Appendice B — I Tredici Personaggi</h2>
  <ul>${castHtml}</ul>
</section>
</body>
</html>`;
}

export function triggerTextDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { TRAMA_NODES };
