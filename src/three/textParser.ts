import {
  canCharacterHaveBeard,
  createDefaultCustomization,
  TERRARKANA_CHARACTERS,
} from '../data/characters';
import type {
  BeardStyle,
  CharacterCustomization,
  CharacterProfile,
  CloakStyle,
  HairStyle,
  HeadwearType,
  OutfitStyle,
  PropStyle,
} from '../types/character';

export interface ParsedTextResult {
  baseProfile: CharacterProfile;
  customization: CharacterCustomization;
  recognized: string[];
  suggestedName: string;
}

const COLOR_MAP: Array<{ words: string[]; hex: string; label: string }> = [
  { words: ['verde scuro', 'verde bosco', 'smeraldo'], hex: '#234a36', label: 'verde scuro' },
  { words: ['grigio-verde', 'salvia'], hex: '#586e63', label: 'grigio-verde' },
  { words: ['verde', 'verdi'], hex: '#346e48', label: 'verde' },
  { words: ['marrone', 'marroni', 'cuoio', 'terra'], hex: '#6e472b', label: 'marrone' },
  { words: ['argento', 'argentati', 'argentato'], hex: '#c8cdd6', label: 'argento' },
  { words: ['grigio', 'grigi', 'grigia', 'cenere'], hex: '#686e78', label: 'grigio' },
  { words: ['bianco', 'bianchi', 'bianca', 'candido', 'avorio'], hex: '#ece9e1', label: 'bianco' },
  { words: ['blu notte', 'notte', 'indaco'], hex: '#1c2b52', label: 'blu notte' },
  { words: ['blu chiaro', 'azzurro', 'celeste', 'ceruleo'], hex: '#5b8fb9', label: 'blu chiaro' },
  { words: ['blu', 'marino'], hex: '#29548a', label: 'blu' },
  { words: ['ocra', 'senape'], hex: '#c28c32', label: 'ocra' },
  { words: ['giallo', 'gialla', 'oro', 'dorato', 'dorata', 'miele'], hex: '#d9b02e', label: 'giallo / miele' },
  { words: ['rosso', 'rossi', 'rossa', 'scarlatto'], hex: '#943030', label: 'rosso' },
  { words: ['castano', 'castani', 'castana'], hex: '#593622', label: 'castano' },
  { words: ['nero', 'neri', 'nera', 'scuro', 'scuri'], hex: '#24262e', label: 'nero' },
];

function findColorAfter(text: string, anchorWords: string[]): { hex: string; label: string } | null {
  for (const anchor of anchorWords) {
    const idx = text.indexOf(anchor);
    if (idx === -1) continue;
    const windowText = text.slice(idx, idx + 42);
    for (const entry of COLOR_MAP) {
      if (entry.words.some((w) => windowText.includes(w))) {
        return { hex: entry.hex, label: entry.label };
      }
    }
  }
  return null;
}

export function parseItalianDescription(
  rawText: string,
  fallbackProfile: CharacterProfile = TERRARKANA_CHARACTERS[0],
): ParsedTextResult {
  const text = rawText.toLowerCase().trim();
  const recognized: string[] = [];

  // 1. Base archetype detection (all 13 Terrarkana characters)
  let baseProfile = fallbackProfile;
  const archetypeRules: Array<{ keywords: string[]; id: string; label: string }> = [
    { keywords: ['nira', 'esploratric', 'protagonist'], id: 'nira', label: 'Archetipo Nira' },
    { keywords: ['aren', 'fratello', 'osservator'], id: 'aren', label: 'Archetipo Aren' },
    { keywords: ['timo', 'volpe', 'creatura', 'primo legame'], id: 'timo', label: 'Archetipo Timo' },
    { keywords: ['eldrin', 'cartograf', 'mappa'], id: 'eldrin', label: 'Archetipo Eldrin' },
    { keywords: ['ilde', 'inventric', 'officina', 'attrezz'], id: 'ilde', label: 'Archetipo Ilde' },
    { keywords: ['ismara', 'ponte dei multipli', 'custode del ponte'], id: 'ismara', label: 'Archetipo Ismara' },
    { keywords: ['nereo', 'nocchier', 'marinai', 'molo'], id: 'nereo', label: 'Archetipo Nereo' },
    { keywords: ['pelagio', 'barcaiol', 'traghett', 'remo', 'chora'], id: 'pelagio', label: 'Archetipo Pelagio' },
    { keywords: ['aurelia', 'trama', 'sfera di luce'], id: 'aurelia', label: 'Archetipo Aurelia' },
    { keywords: ['viandante', 'lanterna spenta', 'penombra', 'incappucciato'], id: 'viandante_grigio', label: 'Archetipo Viandante Grigio' },
    { keywords: ['tessa', 'pescatric', 'cerata', 'cesto'], id: 'tessa', label: 'Archetipo Tessa' },
    { keywords: ['ermete', 'guardiano del faro', 'faro', 'pastrano', 'chiavi'], id: 'ermete', label: 'Archetipo Ermete' },
    { keywords: ['laodice', 'scriba', 'registro'], id: 'donna_laodice', label: 'Archetipo Donna Laodice' },
  ];

  for (const rule of archetypeRules) {
    if (rule.keywords.some((k) => text.includes(k))) {
      const found = TERRARKANA_CHARACTERS.find((c) => c.id === rule.id);
      if (found) {
        baseProfile = found;
        recognized.push(rule.label);
        break;
      }
    }
  }

  const customization = createDefaultCustomization(baseProfile);

  // 2. Hair color & style
  const hairColor = findColorAfter(text, ['capelli', 'chioma', 'pelo']);
  if (hairColor) {
    if (baseProfile.species === 'fox') {
      customization.palette.primary = hairColor.hex;
    } else {
      customization.palette.hair = hairColor.hex;
    }
    recognized.push(`Capelli/pelo ${hairColor.label}`);
  }

  const hairStyles: Array<{ kw: string[]; style: HairStyle; label: string }> = [
    { kw: ['coda', 'legati indietro'], style: 'ponytail', label: 'Legati indietro' },
    { kw: ['chignon', 'raccolti'], style: 'bun_pins', label: 'Capelli raccolti' },
    { kw: ['trecci'], style: 'royal_braid', label: 'Treccia' },
    { kw: ['ordinat', 'corti'], style: 'neat_short', label: 'Capelli corti ordinati' },
    { kw: ['lunghi', 'sciolti'], style: 'serene_long', label: 'Capelli lunghi' },
    { kw: ['ricci'], style: 'curly', label: 'Capelli ricci' },
  ];
  for (const hs of hairStyles) {
    if (hs.kw.some((k) => text.includes(k))) {
      customization.hairStyle = hs.style;
      recognized.push(hs.label);
      break;
    }
  }

  // 3. Beard (strictly locked to Eldrin, Nereo, Pelagio, Ermete)
  if (canCharacterHaveBeard(baseProfile)) {
    const beardRules: Array<{ kw: string[]; beard: BeardStyle; label: string }> = [
      { kw: ['senza barba'], beard: 'none', label: 'Senza barba' },
      { kw: ['barba bianca', 'barba lunga'], beard: 'long_wise', label: 'Barba lunga' },
      { kw: ['pizzetto'], beard: 'pointed', label: 'Pizzetto' },
      { kw: ['barba corta', 'barba grigia', 'barba'], beard: 'short_beard', label: 'Barba corta' },
    ];
    for (const br of beardRules) {
      if (br.kw.some((k) => text.includes(k))) {
        customization.beard = br.beard;
        recognized.push(br.label);
        break;
      }
    }
  } else {
    customization.beard = 'none';
  }

  // 4. Outfit & Clothing color
  const outfitColor = findColorAfter(text, ['tunica', 'veste', 'giubbotto', 'giacca', 'camicia', 'grembiule', 'pastrano']);
  if (outfitColor) {
    customization.palette.primary = outfitColor.hex;
    recognized.push(`Abito ${outfitColor.label}`);
  }

  const outfitMap: Array<{ kw: string[]; outfit: OutfitStyle; label: string }> = [
    { kw: ['giacca cerata', 'cerata'], outfit: 'oilskin_jacket', label: 'Giacca cerata' },
    { kw: ['giubbotto'], outfit: 'sailor_jacket', label: 'Giubbotto da marinaio' },
    { kw: ['righe', 'camicia'], outfit: 'striped_shirt', label: 'Camicia a righe' },
    { kw: ['pastrano'], outfit: 'greatcoat', label: 'Pastrano consumato' },
    { kw: ['grembiule'], outfit: 'inventor', label: 'Grembiule con tasche' },
    { kw: ['veste lunga'], outfit: 'librarian', label: 'Veste lunga' },
  ];
  for (const o of outfitMap) {
    if (o.kw.some((k) => text.includes(k))) {
      customization.outfit = o.outfit;
      recognized.push(o.label);
      break;
    }
  }

  // 5. Cloak
  if (text.includes('senza mantello')) {
    customization.showCloak = false;
    customization.cloak = 'none';
    recognized.push('Senza mantello');
  } else if (text.includes('mantello') || text.includes('mantellina')) {
    customization.showCloak = true;
    const cloakColor = findColorAfter(text, ['mantello', 'mantellina']);
    if (cloakColor) {
      customization.palette.accent = cloakColor.hex;
      recognized.push(`Mantello ${cloakColor.label}`);
    }
    const cloakStyle: CloakStyle = text.includes('lung') ? 'long_cloak' : 'short_cape';
    customization.cloak = cloakStyle;
  }

  // 6. Headwear & Glasses
  if (text.includes('occhiali da lettura') || (text.includes('occhiali') && !text.includes('fronte'))) {
    customization.showGlasses = true;
    recognized.push('Occhiali da lettura');
  }
  const hwRules: Array<{ kw: string[]; hw: HeadwearType; label: string }> = [
    { kw: ['occhiali sulla fronte', 'lenti'], hw: 'brass_goggles', label: 'Occhiali sulla fronte' },
    { kw: ['berretto da marinaio', 'berretto'], hw: 'sailor_cap', label: 'Berretto da marinaio' },
    { kw: ['cappello di tela', 'tela'], hw: 'canvas_hat', label: 'Cappello di tela' },
    { kw: ['cappuccio'], hw: 'deep_hood', label: 'Cappuccio' },
  ];
  for (const hr of hwRules) {
    if (hr.kw.some((k) => text.includes(k))) {
      customization.headwear = hr.hw;
      customization.showHeadwear = true;
      recognized.push(hr.label);
      break;
    }
  }

  // 7. Props
  const propRules: Array<{ kw: string[]; prop: PropStyle; label: string }> = [
    { kw: ['mappa'], prop: 'rolled_map', label: 'Mappa arrotolata' },
    { kw: ['attrezz', 'chiave inglese'], prop: 'gear_wrench', label: 'Attrezzo da officina' },
    { kw: ['bastone con una sfera', 'bastone'], prop: 'orb_staff', label: 'Bastone con sfera' },
    { kw: ['remo'], prop: 'oar', label: 'Remo' },
    { kw: ['sfera di luce'], prop: 'light_orb', label: 'Sfera di luce' },
    { kw: ['lanterna spenta'], prop: 'unlit_lantern', label: 'Lanterna spenta' },
    { kw: ['lanterna'], prop: 'hand_lantern', label: 'Lanterna' },
    { kw: ['cesto di reti', 'reti'], prop: 'net_basket', label: 'Cesto di reti' },
    { kw: ['registro'], prop: 'open_ledger', label: 'Registro aperto' },
  ];
  for (const pr of propRules) {
    if (pr.kw.some((k) => text.includes(k))) {
      customization.prop = pr.prop;
      customization.showProp = true;
      recognized.push(pr.label);
      break;
    }
  }

  // 8. Build
  if (text.includes('robust')) {
    customization.proportions.build = 1.18;
    recognized.push('Corporatura robusta');
  } else if (text.includes('esil') || text.includes('snell')) {
    customization.proportions.build = 0.88;
    recognized.push('Corporatura esile');
  }

  const suggestedName = `${baseProfile.name} (Variante)`;
  if (recognized.length === 0) {
    recognized.push(`Base: ${baseProfile.name}`);
  }

  return { baseProfile, customization, recognized, suggestedName };
}
