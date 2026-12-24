import { WalkthroughDocument, WalkthroughSection } from '../data/walkthroughGenerator.ts';

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 44;
const MARGIN_TOP = 50;
const MARGIN_BOTTOM = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const WINANSI_SPECIAL_MAP: Record<number, number> = {
  0x20ac: 0x80, // €
  0x2026: 0x85, // …
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x2122: 0x99, // ™
};

const TEXT_FALLBACK_MAP: Record<string, string> = {
  '−': '-',
  '→': '->',
  '←': '<-',
  '↔': '<->',
  '⇒': '=>',
  '≥': '>=',
  '≤': '<=',
  '≠': '!=',
  '≈': '~=',
  '√': 'radq ',
  'π': 'pi',
  'Δ': 'Delta',
  'α': 'alpha',
  'β': 'beta',
  'θ': 'theta',
  '∞': 'inf',
  '□': '[ ]',
  '✓': '[OK]',
  '★': '*',
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⁰': '^0',
  '¹': '^1',
  '⁴': '^4',
  '⁵': '^5',
  '⁶': '^6',
  '⁷': '^7',
  '⁸': '^8',
  '⁹': '^9',
  '\u00a0': ' ',
  '\u200b': '',
  '\u2009': ' ',
  '\t': ' ',
};

function normalizeTextForPdf(raw: string): string {
  let out = '';
  for (const ch of raw) {
    if (ch === '\r') continue;
    if (TEXT_FALLBACK_MAP[ch] !== undefined) {
      out += TEXT_FALLBACK_MAP[ch];
      continue;
    }
    const code = ch.codePointAt(0) ?? 32;
    if (code >= 0x20 && code <= 0x7e) {
      out += ch;
    } else if (code >= 0xa0 && code <= 0xff) {
      out += ch;
    } else if (WINANSI_SPECIAL_MAP[code] !== undefined) {
      out += String.fromCharCode(WINANSI_SPECIAL_MAP[code]);
    } else if (ch === '\n') {
      out += '\n';
    } else {
      out += ' ';
    }
  }
  return out;
}

function escapePdfLiteralString(winAnsiText: string): string {
  let out = '';
  for (let i = 0; i < winAnsiText.length; i++) {
    const code = winAnsiText.charCodeAt(i);
    if (code === 0x5c) {
      out += '\\\\';
    } else if (code === 0x28) {
      out += '\\(';
    } else if (code === 0x29) {
      out += '\\)';
    } else if (code >= 0x20 && code <= 0x7e) {
      out += winAnsiText[i];
    } else if (code >= 0x80 && code <= 0xff) {
      out += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      out += ' ';
    }
  }
  return out;
}

function estimateCharWidth(code: number, bold: boolean): number {
  const scale = bold ? 1.04 : 1.0;
  if (code === 32) return 0.28 * scale;
  if ('iljtI.,:;!|\'’`'.includes(String.fromCharCode(code))) return 0.26 * scale;
  if ('fr()-[]'.includes(String.fromCharCode(code))) return 0.34 * scale;
  if ('mwMW@%—…'.includes(String.fromCharCode(code))) return 0.80 * scale;
  if (code >= 0x41 && code <= 0x5a) return 0.66 * scale;
  if (code >= 0x30 && code <= 0x39) return 0.56 * scale;
  return 0.52 * scale;
}

function estimateTextWidth(winAnsiText: string, fontSize: number, bold: boolean): number {
  let sum = 0;
  for (let i = 0; i < winAnsiText.length; i++) {
    sum += estimateCharWidth(winAnsiText.charCodeAt(i), bold);
  }
  return sum * fontSize;
}

function wrapWinAnsi(text: string, maxWidth: number, fontSize: number, bold: boolean): string[] {
  const normalized = normalizeTextForPdf(text);
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (estimateTextWidth(candidate, fontSize, bold) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        if (estimateTextWidth(word, fontSize, bold) <= maxWidth) {
          current = word;
        } else {
          // Spezza parole molto lunghe senza mai tagliarle
          let chunk = '';
          for (let i = 0; i < word.length; i++) {
            const next = chunk + word[i];
            if (estimateTextWidth(next, fontSize, bold) > maxWidth && chunk.length > 0) {
              lines.push(chunk);
              chunk = word[i];
            } else {
              chunk = next;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

type RgbColor = [number, number, number];

class PageBuilder {
  public pages: string[] = [];
  private cmds: string[] = [];
  private y = PAGE_HEIGHT - MARGIN_TOP;

  constructor() {
    this.startNewPage();
  }

  public startNewPage(): void {
    if (this.cmds.length > 0) {
      this.pages.push(this.cmds.join('\n'));
    }
    this.cmds = [];
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  public finish(): string[] {
    if (this.cmds.length > 0) {
      this.pages.push(this.cmds.join('\n'));
      this.cmds = [];
    }
    return this.pages;
  }

  public ensureSpace(neededPt: number): void {
    if (this.y - neededPt < MARGIN_BOTTOM) {
      this.startNewPage();
    }
  }

  public addGap(pt: number): void {
    this.y -= pt;
  }

  public drawRule(color: RgbColor = [0.78, 0.82, 0.88], thickness = 0.75): void {
    this.ensureSpace(8);
    this.cmds.push(
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG`,
      `${thickness.toFixed(2)} w`,
      `${MARGIN_X.toFixed(2)} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${this.y.toFixed(2)} l S`
    );
    this.y -= 8;
  }

  public drawBoxText(
    lines: string[],
    fontSize: number,
    leading: number,
    bgColor: RgbColor,
    borderColor: RgbColor,
    textColor: RgbColor,
    bold = false,
    padX = 8,
    padY = 6
  ): void {
    const height = lines.length * leading + padY * 2;
    this.ensureSpace(height + 4);
    const topY = this.y;
    const bottomY = topY - height;
    this.cmds.push(
      `${bgColor[0].toFixed(3)} ${bgColor[1].toFixed(3)} ${bgColor[2].toFixed(3)} rg`,
      `${borderColor[0].toFixed(3)} ${borderColor[1].toFixed(3)} ${borderColor[2].toFixed(3)} RG`,
      `0.8 w`,
      `${MARGIN_X.toFixed(2)} ${bottomY.toFixed(2)} ${CONTENT_WIDTH.toFixed(2)} ${height.toFixed(2)} re B`
    );
    let ty = topY - padY - fontSize;
    const fontKey = bold ? '/F2' : '/F1';
    for (const line of lines) {
      this.cmds.push(
        `BT`,
        `${textColor[0].toFixed(3)} ${textColor[1].toFixed(3)} ${textColor[2].toFixed(3)} rg`,
        `${fontKey} ${fontSize.toFixed(2)} Tf`,
        `${(MARGIN_X + padX).toFixed(2)} ${ty.toFixed(2)} Td`,
        `(${escapePdfLiteralString(line)}) Tj`,
        `ET`
      );
      ty -= leading;
    }
    this.y = bottomY - 6;
  }

  public drawText(
    text: string,
    options: {
      fontSize?: number;
      leading?: number;
      bold?: boolean;
      color?: RgbColor;
      indent?: number;
      gapAfter?: number;
    } = {}
  ): void {
    const fontSize = options.fontSize ?? 9.5;
    const leading = options.leading ?? fontSize * 1.38;
    const bold = options.bold ?? false;
    const color = options.color ?? [0.12, 0.16, 0.23];
    const indent = options.indent ?? 0;
    const gapAfter = options.gapAfter ?? 2;
    const fontKey = bold ? '/F2' : '/F1';

    const wrapped = wrapWinAnsi(text, CONTENT_WIDTH - indent, fontSize, bold);
    for (const line of wrapped) {
      this.ensureSpace(leading + 2);
      if (line.length > 0) {
        const baselineY = this.y - fontSize;
        this.cmds.push(
          `BT`,
          `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg`,
          `${fontKey} ${fontSize.toFixed(2)} Tf`,
          `${(MARGIN_X + indent).toFixed(2)} ${baselineY.toFixed(2)} Td`,
          `(${escapePdfLiteralString(line)}) Tj`,
          `ET`
        );
      }
      this.y -= leading;
    }
    this.y -= gapAfter;
  }

  public drawTocRow(label: string, rightText: string, bold = false): void {
    const fontSize = 9.2;
    const leading = 13.5;
    this.ensureSpace(leading + 2);
    const fontKey = bold ? '/F2' : '/F1';
    const normLabel = normalizeTextForPdf(label);
    const normRight = normalizeTextForPdf(rightText);
    const rightWidth = estimateTextWidth(normRight, fontSize, true);
    const maxLabelWidth = CONTENT_WIDTH - rightWidth - 18;
    const wrapped = wrapWinAnsi(normLabel, maxLabelWidth, fontSize, bold);
    const first = wrapped[0] ?? '';

    const baselineY = this.y - fontSize;
    this.cmds.push(
      `BT`,
      `0.120 0.160 0.230 rg`,
      `${fontKey} ${fontSize.toFixed(2)} Tf`,
      `${MARGIN_X.toFixed(2)} ${baselineY.toFixed(2)} Td`,
      `(${escapePdfLiteralString(first)}) Tj`,
      `ET`,
      `BT`,
      `0.080 0.360 0.450 rg`,
      `/F2 ${fontSize.toFixed(2)} Tf`,
      `${(PAGE_WIDTH - MARGIN_X - rightWidth).toFixed(2)} ${baselineY.toFixed(2)} Td`,
      `(${escapePdfLiteralString(normRight)}) Tj`,
      `ET`
    );
    this.y -= leading;
  }

  public drawHeadingBar(kicker: string, title: string, subtitle?: string): void {
    const kickerLines = wrapWinAnsi(kicker.toUpperCase(), CONTENT_WIDTH - 18, 7.8, true);
    const titleLines = wrapWinAnsi(title, CONTENT_WIDTH - 18, 15, true);
    const subLines = subtitle ? wrapWinAnsi(subtitle, CONTENT_WIDTH - 18, 9.2, false) : [];
    const totalHeight =
      10 +
      kickerLines.length * 10 +
      titleLines.length * 19 +
      subLines.length * 12 +
      10;
    this.ensureSpace(totalHeight + 8);
    const topY = this.y;
    const bottomY = topY - totalHeight;

    this.cmds.push(
      `0.067 0.106 0.180 rg`,
      `${MARGIN_X.toFixed(2)} ${bottomY.toFixed(2)} ${CONTENT_WIDTH.toFixed(2)} ${totalHeight.toFixed(2)} re f`,
      `0.961 0.620 0.043 rg`,
      `${MARGIN_X.toFixed(2)} ${bottomY.toFixed(2)} 4.5 ${totalHeight.toFixed(2)} re f`
    );

    let cy = topY - 12;
    for (const ln of kickerLines) {
      this.cmds.push(
        `BT 0.988 0.827 0.302 rg /F2 7.80 Tf ${(MARGIN_X + 12).toFixed(2)} ${(cy - 7.8).toFixed(2)} Td (${escapePdfLiteralString(ln)}) Tj ET`
      );
      cy -= 10;
    }
    for (const ln of titleLines) {
      this.cmds.push(
        `BT 1.000 1.000 1.000 rg /F2 15.00 Tf ${(MARGIN_X + 12).toFixed(2)} ${(cy - 15).toFixed(2)} Td (${escapePdfLiteralString(ln)}) Tj ET`
      );
      cy -= 19;
    }
    for (const ln of subLines) {
      this.cmds.push(
        `BT 0.800 0.840 0.900 rg /F1 9.20 Tf ${(MARGIN_X + 12).toFixed(2)} ${(cy - 9.2).toFixed(2)} Td (${escapePdfLiteralString(ln)}) Tj ET`
      );
      cy -= 12;
    }
    this.y = bottomY - 10;
  }

  public drawSubheading(title: string): void {
    this.ensureSpace(24);
    this.addGap(4);
    this.drawText(title, {
      fontSize: 11,
      leading: 14,
      bold: true,
      color: [0.07, 0.28, 0.40],
      gapAfter: 1,
    });
    this.drawRule([0.08, 0.46, 0.56], 0.7);
  }
}

function renderSectionPages(section: WalkthroughSection): string[] {
  const pb = new PageBuilder();
  const kicker = `Sezione ${section.sectionNumber} · ${section.adventureName}${section.roleBadge ? ` · ${section.roleBadge}` : ''}`;
  pb.drawHeadingBar(kicker, section.title, section.subtitle);

  if (section.buildingKind) {
    pb.drawText(`Architettura / Tipo: ${section.buildingKind}`, {
      fontSize: 8.8,
      color: [0.35, 0.40, 0.48],
      gapAfter: 4,
    });
  }

  for (const note of section.extraNotes) {
    const wrapped = wrapWinAnsi(`Nota: ${note}`, CONTENT_WIDTH - 16, 8.8, false);
    pb.drawBoxText(wrapped, 8.8, 12, [0.95, 0.97, 0.99], [0.70, 0.80, 0.90], [0.12, 0.24, 0.36], false);
  }

  if (section.viewpoints.length > 0) {
    pb.drawSubheading(`Punti di vista (${section.viewpoints.length})`);
    for (const vp of section.viewpoints) {
      pb.drawText(`• ${vp.name}: ${vp.description}`, {
        fontSize: 9,
        indent: 6,
        gapAfter: 2,
      });
    }
  }

  if (section.objects.length > 0) {
    pb.drawSubheading(`Oggetti e personaggi (${section.objects.length})`);
    for (const obj of section.objects) {
      pb.drawText(`• ${obj.name} — [${obj.functionLabel}]`, {
        fontSize: 9,
        bold: true,
        indent: 6,
        gapAfter: 0.5,
      });
      pb.drawText(obj.description, {
        fontSize: 8.5,
        color: [0.25, 0.30, 0.38],
        indent: 14,
        gapAfter: 1,
      });
      for (const detail of obj.details) {
        pb.drawText(`- ${detail}`, {
          fontSize: 8.2,
          color: [0.30, 0.36, 0.44],
          indent: 18,
          gapAfter: 0.8,
        });
      }
      pb.addGap(2);
    }
  }

  if (section.exercises.length > 0) {
    pb.drawSubheading(`Esercizi, enigmi e soluzioni (${section.exercises.length})`);
    for (const ex of section.exercises) {
      pb.drawText(`${ex.title}`, {
        fontSize: 9.2,
        bold: true,
        color: [0.09, 0.14, 0.24],
        indent: 4,
        gapAfter: 1,
      });
      pb.drawText(ex.prompt, {
        fontSize: 8.6,
        indent: 10,
        gapAfter: 1,
      });
      if (ex.expression) {
        pb.drawText(`Espressione: ${ex.expression}`, {
          fontSize: 8.8,
          bold: true,
          color: [0.15, 0.25, 0.42],
          indent: 10,
          gapAfter: 1,
        });
      }
      const solLines = wrapWinAnsi(`Soluzione: ${ex.solution}`, CONTENT_WIDTH - 16, 8.8, true);
      pb.drawBoxText(
        solLines,
        8.8,
        12,
        [0.996, 0.965, 0.886],
        [0.900, 0.650, 0.200],
        [0.450, 0.250, 0.020],
        true
      );
      if (ex.hint) {
        pb.drawText(`Suggerimento: ${ex.hint}`, {
          fontSize: 8.2,
          color: [0.30, 0.35, 0.42],
          indent: 10,
          gapAfter: 1,
        });
      }
      if (ex.steps && ex.steps.length > 0) {
        for (const st of ex.steps) {
          pb.drawText(`> ${st}`, {
            fontSize: 8.0,
            color: [0.30, 0.36, 0.44],
            indent: 14,
            gapAfter: 0.6,
          });
        }
      }
      if (ex.rewardLabel) {
        pb.drawText(`Ricompensa: ${ex.rewardLabel}`, {
          fontSize: 8.2,
          bold: true,
          color: [0.06, 0.40, 0.28],
          indent: 10,
          gapAfter: 1,
        });
      }
      pb.addGap(3);
    }
  }

  if (section.dialogues.length > 0) {
    pb.drawSubheading(`Dialoghi principali (${section.dialogues.length})`);
    for (const dlg of section.dialogues) {
      pb.drawText(`• ${dlg.characterName} (${dlg.role})`, {
        fontSize: 9,
        bold: true,
        indent: 6,
        gapAfter: 0.6,
      });
      if (dlg.openingLine) {
        pb.drawText(`Apertura: ${dlg.openingLine}`, {
          fontSize: 8.4,
          indent: 14,
          gapAfter: 0.8,
        });
      }
      if (dlg.keyChoices.length > 0) {
        pb.drawText(`Domande principali: ${dlg.keyChoices.join(' | ')}`, {
          fontSize: 8.2,
          color: [0.22, 0.30, 0.40],
          indent: 14,
          gapAfter: 0.8,
        });
      }
      if (dlg.note) {
        pb.drawText(`Nota narrativa: ${dlg.note}`, {
          fontSize: 8.1,
          bold: true,
          color: [0.46, 0.25, 0.05],
          indent: 14,
          gapAfter: 0.8,
        });
      }
      pb.addGap(2);
    }
  }

  if (section.exits.length > 0) {
    pb.drawSubheading(`Uscite e collegamenti (${section.exits.length})`);
    for (const ex of section.exits) {
      const req = ex.requirement ? ` [Bloccata finché: ${ex.requirement}]` : '';
      pb.drawText(`• ${ex.label} (${ex.styleLabel}) -> ${ex.destination}${req}`, {
        fontSize: 8.6,
        indent: 6,
        gapAfter: 1.5,
      });
    }
  }

  return pb.finish();
}

function renderCoverAndTocPages(
  doc: WalkthroughDocument,
  sectionStartPages: number[]
): string[] {
  const pb = new PageBuilder();
  pb.drawHeadingBar(
    'Modalità Verifica — Documento Docente',
    doc.title,
    `${doc.subtitle} · Aggiornato il ${doc.generatedAt}`
  );

  const summaryText =
    `Luoghi: ${doc.totals.places} · Sezioni: ${doc.totals.sections} · Punti di vista: ${doc.totals.viewpoints} · ` +
    `Esercizi/Enigmi: ${doc.totals.exercisesAndPuzzles} · Tappe Chora: ${doc.totals.choraStages} · ` +
    `Oggetti: ${doc.totals.objects} · Dialoghi: ${doc.totals.dialogues}`;
  pb.drawBoxText(
    wrapWinAnsi(summaryText, CONTENT_WIDTH - 16, 8.9, true),
    8.9,
    12.5,
    [0.94, 0.97, 0.99],
    [0.55, 0.72, 0.84],
    [0.08, 0.25, 0.36],
    true
  );

  pb.drawSubheading('Trama aggiornata');
  for (const line of doc.storyHighlights) {
    pb.drawText(`• ${line}`, { fontSize: 8.8, indent: 6, gapAfter: 1.5 });
  }

  pb.drawSubheading('Indice delle sezioni (ogni sezione inizia su una nuova pagina)');
  let lastAdventure = '';
  doc.sections.forEach((sec, idx) => {
    if (sec.adventureName !== lastAdventure) {
      lastAdventure = sec.adventureName;
      pb.addGap(3);
      pb.drawText(lastAdventure.toUpperCase(), {
        fontSize: 8.2,
        bold: true,
        color: [0.46, 0.28, 0.04],
        gapAfter: 1,
      });
    }
    const pageNum = sectionStartPages[idx] ?? 2;
    pb.drawTocRow(`${sec.sectionNumber}. ${sec.title}`, `Pag. ${pageNum}`);
  });

  return pb.finish();
}

function addPageFooter(contentStream: string, pageNumber: number, totalPages: number): string {
  const footerText = normalizeTextForPdf(
    `Terrarkana — Walkthrough Completo · Pagina ${pageNumber} / ${totalPages}`
  );
  const footerWidth = estimateTextWidth(footerText, 8, false);
  const footerX = Math.max(MARGIN_X, (PAGE_WIDTH - footerWidth) / 2);
  return [
    contentStream,
    '0.800 0.840 0.890 RG 0.5 w',
    `${MARGIN_X.toFixed(2)} 34.00 m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} 34.00 l S`,
    `BT 0.400 0.460 0.540 rg /F1 8.00 Tf ${footerX.toFixed(2)} 21.00 Td (${escapePdfLiteralString(footerText)}) Tj ET`,
  ].join('\n');
}

function asciiBytes(str: string): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(str.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

export function buildWalkthroughPdfResult(doc: WalkthroughDocument): {
  blob: Blob;
  pageCount: number;
} {
  // Passaggio 1: genera tutte le pagine delle sezioni (ogni sezione parte da pagina nuova)
  const sectionPageGroups: string[][] = doc.sections.map((sec) => renderSectionPages(sec));

  // Passaggio 2: determina quante pagine servono per copertina + indice e ricalcola numeri pagina esatti
  let tocPageCount = 1;
  let tocPages: string[] = [];
  let sectionStartPages: number[] = [];

  for (let attempt = 0; attempt < 3; attempt++) {
    sectionStartPages = [];
    let cursor = tocPageCount + 1;
    for (const group of sectionPageGroups) {
      sectionStartPages.push(cursor);
      cursor += group.length;
    }
    tocPages = renderCoverAndTocPages(doc, sectionStartPages);
    if (tocPages.length === tocPageCount) break;
    tocPageCount = tocPages.length;
  }

  const allRawPages = [...tocPages, ...sectionPageGroups.flat()];
  const totalPages = allRawPages.length;
  const allPages = allRawPages.map((stream, i) => addPageFooter(stream, i + 1, totalPages));

  // Assembla PDF 1.4 binario con offset byte esatti
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
  const pageObjectIds: number[] = [];
  const contentObjectIds: number[] = [];

  let nextId = 5;
  for (let i = 0; i < allPages.length; i++) {
    pageObjectIds.push(nextId++);
    contentObjectIds.push(nextId++);
  }

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  for (let i = 0; i < allPages.length; i++) {
    const pid = pageObjectIds[i];
    const cid = contentObjectIds[i];
    const stream = allPages[i];
    objects[pid] =
      `${pid} 0 obj\n` +
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>\n` +
      `endobj\n`;
    objects[cid] =
      `${cid} 0 obj\n` +
      `<< /Length ${stream.length} >>\n` +
      `stream\n${stream}\nendstream\n` +
      `endobj\n`;
  }

  const parts: string[] = ['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'];
  const offsets: number[] = [0];
  let bytePos = parts[0].length;

  for (let id = 1; id < objects.length; id++) {
    offsets[id] = bytePos;
    const objStr = objects[id];
    parts.push(objStr);
    bytePos += objStr.length;
  }

  const xrefOffset = bytePos;
  const maxId = objects.length - 1;
  parts.push(`xref\n0 ${maxId + 1}\n`);
  parts.push('0000000000 65535 f \n');
  for (let id = 1; id <= maxId; id++) {
    parts.push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  parts.push(
    `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const bytes = asciiBytes(parts.join(''));
  const blob = new Blob([bytes], { type: 'application/pdf' });
  return { blob, pageCount: totalPages };
}

export function buildWalkthroughPdfBlob(doc: WalkthroughDocument): Blob {
  return buildWalkthroughPdfResult(doc).blob;
}

export function downloadWalkthroughPdf(doc: WalkthroughDocument): { pageCount: number } {
  const { blob, pageCount } = buildWalkthroughPdfResult(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'terrarkana-walkthrough.pdf';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { pageCount };
}
