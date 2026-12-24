import * as THREE from 'three';
import {
  MapPuzzleDiagramKind,
  PuzzleSurfaceKind,
} from '../types.ts';
import {
  InWorldControlDef,
  InWorldGamePayload,
} from './inWorldGameData.ts';

export interface InWorldSurfaceControlHandle {
  def: InWorldControlDef;
  mesh: THREE.Mesh;
  localAnchor: THREE.Vector3;
  baseZ: number;
  baseEmissiveIntensity: number;
  mat: THREE.MeshStandardMaterial;
}

export interface BuiltInWorldGameSurface {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  controls: InWorldSurfaceControlHandle[];
  setHoveredControl: (controlId: string | null) => void;
  dispose: () => void;
}

const SURFACE_WIDTH = 2.58;
const SURFACE_HEIGHT = 1.64;
const FRAME_DEPTH = 0.14;
const CANVAS_W = 1024;
const CANVAS_H = 650;

interface SurfaceTheme {
  frameHex: number;
  trimHex: number;
  bgHex: string;
  bgInnerHex: string;
  textHex: string;
  subTextHex: string;
  accentHex: string;
  rimHex: number;
  keyBgHex: string;
  keyBorderHex: string;
  keyTextHex: string;
}

function getSurfaceTheme(kind: PuzzleSurfaceKind, isSolved: boolean): SurfaceTheme {
  if (isSolved) {
    return {
      frameHex: 0x0f3d2e,
      trimHex: 0x10b981,
      bgHex: '#0b2520',
      bgInnerHex: '#10352d',
      textHex: '#ecfdf5',
      subTextHex: '#a7f3d0',
      accentHex: '#34d399',
      rimHex: 0x10b981,
      keyBgHex: '#114436',
      keyBorderHex: '#34d399',
      keyTextHex: '#ecfdf5',
    };
  }
  switch (kind) {
    case 'chalkboard':
      return {
        frameHex: 0x6b4226,
        trimHex: 0xb47b44,
        bgHex: '#1b2b27',
        bgInnerHex: '#223833',
        textHex: '#f8fafc',
        subTextHex: '#cbd5e1',
        accentHex: '#fde68a',
        rimHex: 0xf59e0b,
        keyBgHex: '#2f453f',
        keyBorderHex: '#e2e8f0',
        keyTextHex: '#f8fafc',
      };
    case 'parchment':
      return {
        frameHex: 0x6d4726,
        trimHex: 0xd99b26,
        bgHex: '#f4e8ce',
        bgInnerHex: '#eadab8',
        textHex: '#2d1c0c',
        subTextHex: '#5b3d20',
        accentHex: '#92400e',
        rimHex: 0xf59e0b,
        keyBgHex: '#d8be92',
        keyBorderHex: '#784e23',
        keyTextHex: '#241406',
      };
    case 'chess_table':
      return {
        frameHex: 0x3b2416,
        trimHex: 0xc9963b,
        bgHex: '#1f1713',
        bgInnerHex: '#2e221b',
        textHex: '#fef3c7',
        subTextHex: '#e2c799',
        accentHex: '#f59e0b',
        rimHex: 0xf59e0b,
        keyBgHex: '#4b3628',
        keyBorderHex: '#d97706',
        keyTextHex: '#fef3c7',
      };
    case 'loom':
      return {
        frameHex: 0x5d3a24,
        trimHex: 0xca8a04,
        bgHex: '#2b1e2e',
        bgInnerHex: '#3b2840',
        textHex: '#f5f3ff',
        subTextHex: '#ddd6fe',
        accentHex: '#fbbf24',
        rimHex: 0xa855f7,
        keyBgHex: '#4c3452',
        keyBorderHex: '#c084fc',
        keyTextHex: '#faf5ff',
      };
    case 'combination_door':
      return {
        frameHex: 0x26323e,
        trimHex: 0xd97706,
        bgHex: '#131d27',
        bgInnerHex: '#1d2b38',
        textHex: '#f1f5f9',
        subTextHex: '#94a3b8',
        accentHex: '#38bdf8',
        rimHex: 0x38bdf8,
        keyBgHex: '#2b3e50',
        keyBorderHex: '#d97706',
        keyTextHex: '#fef3c7',
      };
    case 'stone_slab':
    default:
      return {
        frameHex: 0x3f4752,
        trimHex: 0xd99b26,
        bgHex: '#1e2733',
        bgInnerHex: '#273342',
        textHex: '#f8fafc',
        subTextHex: '#cbd5e1',
        accentHex: '#38bdf8',
        rimHex: 0x38bdf8,
        keyBgHex: '#334155',
        keyBorderHex: '#94a3b8',
        keyTextHex: '#f8fafc',
      };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(0, lines[maxLines - 1].length - 1)) + '…';
          return lines;
        }
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function wrapLinesFull(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function fitWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  startSize: number,
  minSize: number,
  fontWeight: string,
  fontFamily: string,
  lineHeightRatio = 1.24
): { fontSize: number; lineHeight: number; lines: string[] } {
  for (let size = startSize; size >= minSize; size -= 0.5) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const lineHeight = Math.ceil(size * lineHeightRatio);
    const lines = wrapLinesFull(ctx, text, maxWidth);
    const maxLineW = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
    if (lines.length * lineHeight <= maxHeight && maxLineW <= maxWidth + 1) {
      return { fontSize: size, lineHeight, lines };
    }
  }
  ctx.font = `${fontWeight} ${minSize}px ${fontFamily}`;
  const lineHeight = Math.ceil(minSize * lineHeightRatio);
  const lines = wrapLinesFull(ctx, text, maxWidth);
  return { fontSize: minSize, lineHeight, lines };
}

function drawPuzzleDiagram(
  ctx: CanvasRenderingContext2D,
  kind: MapPuzzleDiagramKind,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: SurfaceTheme
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = theme.bgHex === '#f4e8ce' ? 'rgba(120, 78, 35, 0.12)' : 'rgba(15, 23, 42, 0.65)';
  ctx.fill();
  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (kind === 'numeralia_grid') {
    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    const padX = 34;
    const padY = 26;
    const cellW = Math.min(48, (w - padX * 2) / 6);
    const cellH = Math.min(28, (h - padY * 2) / 6);
    const gx = x + (w - cellW * 6) / 2 + 6;
    const gy = y + (h - cellH * 6) / 2 + 8;

    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    cols.forEach((col, c) => {
      ctx.fillStyle = theme.accentHex;
      ctx.fillText(col, gx + c * cellW + cellW / 2, gy - 12);
    });
    for (let r = 0; r < 6; r++) {
      ctx.fillStyle = theme.accentHex;
      ctx.fillText(String(r + 1), gx - 14, gy + r * cellH + cellH / 2);
      for (let c = 0; c < 6; c++) {
        const cx = gx + c * cellW;
        const cy = gy + r * cellH;
        const isStart = c === 1 && r === 1; // B2
        ctx.fillStyle = isStart ? '#f59e0b' : 'rgba(148, 163, 184, 0.16)';
        ctx.fillRect(cx + 1, cy + 1, cellW - 2, cellH - 2);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 1, cy + 1, cellW - 2, cellH - 2);
        if (isStart) {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 13px sans-serif';
          ctx.fillText('B2', cx + cellW / 2, cy + cellH / 2);
        }
      }
    }
    ctx.restore();
    return;
  }

  if (kind === 'arithmos_scale') {
    ctx.fillStyle = theme.textHex;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('4 cm  →  120 passi', x + 28, y + h * 0.34);
    ctx.fillStyle = theme.accentHex;
    ctx.fillRect(x + 28, y + h * 0.46, 120, 14);
    ctx.fillStyle = theme.textHex;
    ctx.fillText('14 cm →  ? passi', x + 28, y + h * 0.72);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 28, y + h * 0.82, Math.min(w - 56, 400), 14);
    ctx.restore();
    return;
  }

  if (kind === 'numeralia_expression') {
    ctx.fillStyle = theme.accentHex;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('3 × (14 − 6) + 28 ÷ 4 = ?', x + w / 2, y + h / 2);
    ctx.restore();
    return;
  }

  if (kind === 'numeralia_fractions') {
    const barW = Math.min(340, w - 80);
    const bx = x + (w - barW) / 2;
    ctx.fillStyle = theme.textHex;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Canaletto 1:  1/3     +     Canaletto 2:  1/6', x + w / 2, y + 32);

    ctx.strokeStyle = theme.subTextHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, y + 58, barW, 38);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx + 2, y + 60, barW / 3 - 2, 34);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx + barW / 3, y + 60, barW / 6, 34);

    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + (barW * i) / 6, y + 58);
      ctx.lineTo(bx + (barW * i) / 6, y + 96);
      ctx.stroke();
    }

    ctx.fillStyle = theme.accentHex;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Totale della vasca =  ? / ?', x + w / 2, y + 132);
    ctx.restore();
    return;
  }

  if (kind === 'enigmora_cartesian') {
    const ox = x + 78;
    const oy = y + h - 28;
    const unitX = Math.min(62, (w - 130) / 4);
    const unitY = Math.min(18, (h - 50) / 8);

    ctx.strokeStyle = theme.subTextHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + unitX * 4, oy);
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox, oy - unitY * 8);
    ctx.stroke();

    const ax = ox + 1 * unitX;
    const ay = oy - 3 * unitY;
    const bx = ox + 3 * unitX;
    const by = oy - 7 * unitY;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    const drawPt = (px: number, py: number, color: string, label: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.textHex;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, px + 10, py + 4);
    };
    drawPt(ax, ay, '#f59e0b', 'A(1; 3)');
    drawPt(bx, by, '#f59e0b', 'B(3; 7)');
    drawPt(mx, my, '#10b981', 'M(? ; ?)');
    ctx.restore();
    return;
  }

  if (kind === 'arithmos_pythagoras') {
    const px = x + w * 0.28;
    const py = y + h - 32;
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 140, py);
    ctx.lineTo(px, py - 95);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeRect(px, py - 14, 14, 14);
    ctx.fillStyle = theme.textHex;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('a² + b² = c²', x + w * 0.68, y + h * 0.52);
    ctx.restore();
    return;
  }

  if (kind === 'arithmos_percent') {
    const bw = Math.min(340, w - 70);
    const bx = x + (w - bw) / 2;
    ctx.strokeStyle = theme.subTextHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, y + h * 0.38, bw, 34);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(bx + 2, y + h * 0.38 + 2, bw * 0.75, 30);
    ctx.fillStyle = theme.textHex;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('0%         ·         Proporzione Percentuale         ·         100%', x + w / 2, y + h * 0.72);
    ctx.restore();
    return;
  }

  if (kind === 'enigmora_volume') {
    const cx = x + w * 0.34;
    const cy = y + h * 0.62;
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 56, cy - 42, 112, 68);
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 42);
    ctx.lineTo(cx - 28, cy - 66);
    ctx.lineTo(cx + 84, cy - 66);
    ctx.lineTo(cx + 56, cy - 42);
    ctx.moveTo(cx + 84, cy - 66);
    ctx.lineTo(cx + 84, cy + 2);
    ctx.lineTo(cx + 56, cy + 26);
    ctx.stroke();
    ctx.fillStyle = theme.textHex;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('V = L × P × H', x + w * 0.56, y + h * 0.52);
    ctx.restore();
    return;
  }

  // enigmora_equation fallback
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ax + b = c   →   x = ?', x + w / 2, y + h / 2);
  ctx.restore();
}

function drawBoardRows(
  ctx: CanvasRenderingContext2D,
  rows: string[][],
  x: number,
  y: number,
  w: number,
  h: number,
  theme: SurfaceTheme
) {
  const numRows = rows.length;
  const numCols = rows[0]?.length ?? 1;
  const cellW = Math.min(82, (w - 24) / numCols);
  const cellH = Math.min(54, (h - 16) / numRows);
  const gx = x + (w - cellW * numCols) / 2;
  const gy = y + (h - cellH * numRows) / 2;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${numRows >= 4 ? 22 : 26}px sans-serif`;

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      const val = rows[r][c] ?? '';
      const cx = gx + c * cellW;
      const cy = gy + r * cellH;
      const isTarget = val === '?';
      const isWall = val === 'WALL';

      drawRoundedRect(ctx, cx + 3, cy + 3, cellW - 6, cellH - 6, 8);
      if (isTarget) {
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
      } else if (isWall) {
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#64748b';
      } else {
        ctx.fillStyle = theme.bgHex === '#f4e8ce' ? '#eadab8' : 'rgba(51, 65, 85, 0.85)';
        ctx.fill();
        ctx.strokeStyle = theme.accentHex;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = theme.textHex;
      }
      ctx.fillText(isWall ? '▪' : val, cx + cellW / 2, cy + cellH / 2 + 1);
    }
  }
  ctx.restore();
}

function createMainSurfaceTexture(
  payload: InWorldGamePayload,
  theme: SurfaceTheme,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  // Sfondo con gradiente e imperfezioni leggere di materiale
  const bgGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bgGrad.addColorStop(0, theme.bgInnerHex);
  bgGrad.addColorStop(1, theme.bgHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Grana/usura sottile
  ctx.fillStyle = theme.bgHex === '#f4e8ce' ? 'rgba(91, 61, 32, 0.05)' : 'rgba(255, 255, 255, 0.025)';
  for (let i = 0; i < 65; i++) {
    const px = ((i * 193) % CANVAS_W);
    const py = ((i * 97) % CANVAS_H);
    ctx.fillRect(px, py, (i % 5) + 2, (i % 3) + 1);
  }

  // Cornice incisa interna
  drawRoundedRect(ctx, 14, 14, CANVAS_W - 28, CANVAS_H - 28, 22);
  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Fascia titolo in alto (spazio a destra riservato al pulsante 3D "←")
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `${payload.surfaceLabel.toUpperCase()}  ·  ${payload.badgeText.toUpperCase()}`,
    36,
    28
  );

  ctx.fillStyle = theme.textHex;
  const titleMaxW = payload.progressText ? 610 : 780;
  const titleFit = fitWrappedLines(ctx, payload.title, titleMaxW, 42, 26, 17, 'bold', 'Georgia, serif', 1.12);
  ctx.font = `bold ${titleFit.fontSize}px Georgia, serif`;
  titleFit.lines.forEach((tl, idx) => {
    ctx.fillText(tl, 36, 48 + idx * titleFit.lineHeight);
  });

  if (payload.progressText) {
    ctx.fillStyle = theme.subTextHex;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(payload.progressText, CANVAS_W - 140, 32);
  }

  // Linea divisoria orizzontale
  ctx.strokeStyle = theme.bgHex === '#f4e8ce' ? 'rgba(120,78,35,0.35)' : 'rgba(148,163,184,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 92);
  ctx.lineTo(CANVAS_W - 32, 92);
  ctx.stroke();

  const isChoicesMode = Boolean(payload.choices && payload.choices.length > 0);
  const contentRight = isChoicesMode ? CANVAS_W - 36 : 596;
  const contentW = contentRight - 36;

  // Calcola prima lo spazio riservato in basso per banner di risposta e riquadro indizio
  const bannerW = isChoicesMode ? CANVAS_W - 72 : contentW;
  const bannerText = payload.isSolved
    ? payload.solvedBannerText ?? 'Enigma risolto! Premi ← per tornare alla scena.'
    : payload.errorMsg ?? payload.statusMsg ?? payload.usableItemFeedback ?? '';
  const bannerFit = bannerText
    ? fitWrappedLines(ctx, bannerText, bannerW - 28, 48, 16.5, 12, 'bold', 'sans-serif', 1.18)
    : null;
  const bannerH = bannerFit ? Math.max(44, bannerFit.lines.length * bannerFit.lineHeight + 16) : 0;
  const bannerY = CANVAS_H - 28 - bannerH;

  const showHintBox = Boolean(payload.showHint && payload.hintText);
  const hintMaxTextH = showHintBox ? (isChoicesMode ? 88 : 112) : 0;
  const hintFit =
    showHintBox && payload.hintText
      ? fitWrappedLines(ctx, payload.hintText, contentW - 24, hintMaxTextH, 15, 10.5, 'normal', 'sans-serif', 1.2)
      : null;
  const hintBoxH = hintFit ? Math.max(54, Math.min(144, 30 + hintFit.lines.length * hintFit.lineHeight + 10)) : 0;
  const hintBoxY = (bannerFit ? bannerY - 8 : CANVAS_H - 28) - hintBoxH;

  const contentBottom = showHintBox ? hintBoxY - 8 : bannerFit ? bannerY - 8 : CANVAS_H - 28;
  const promptTop = 152;
  const totalAvailH = Math.max(120, contentBottom - promptTop);

  const hasDiagramOrBoard =
    Boolean(payload.boardRows && payload.boardRows.length > 0) ||
    Boolean(payload.diagramKind && !isChoicesMode);
  const hasExpression = Boolean(payload.expression);
  const hasSubline = Boolean(payload.subline);

  // Riserva spazio equilibrato per diagramma, espressione e sottotitolo così il testo resta sempre intero
  const exprFit =
    hasExpression && payload.expression
      ? fitWrappedLines(ctx, payload.expression, contentW - 36, 76, 27, 16, 'bold', 'sans-serif', 1.16)
      : null;
  const exprBoxH = exprFit ? Math.max(48, exprFit.lines.length * exprFit.lineHeight + 18) : 0;
  const subFit =
    hasSubline && payload.subline
      ? fitWrappedLines(ctx, payload.subline, contentW, 44, 16, 12, 'italic', 'sans-serif', 1.2)
      : null;
  const subH = subFit ? subFit.lines.length * subFit.lineHeight + 8 : 0;

  const minDiagramH = hasDiagramOrBoard ? (showHintBox ? 116 : 154) : 0;
  const reservedNonPromptH =
    (exprBoxH > 0 ? exprBoxH + 10 : 0) +
    subH +
    (minDiagramH > 0 ? minDiagramH + 8 : 0);
  const promptMaxH = Math.max(
    hasDiagramOrBoard ? 96 : 110,
    Math.min(
      hasDiagramOrBoard ? Math.max(150, totalAvailH - reservedNonPromptH) : totalAvailH - reservedNonPromptH,
      totalAvailH - (exprBoxH > 0 ? exprBoxH + 10 : 0) - subH - (hasDiagramOrBoard ? 98 : 0)
    )
  );

  // Zona testo enigma (100% leggibile, senza tagli)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = theme.textHex;
  const promptStartSize = isChoicesMode ? 23 : hasDiagramOrBoard ? 18.5 : 20.5;
  const promptFit = fitWrappedLines(
    ctx,
    payload.prompt,
    contentW,
    promptMaxH,
    promptStartSize,
    12,
    'bold',
    'sans-serif',
    1.22
  );
  ctx.font = `bold ${promptFit.fontSize}px sans-serif`;
  let cursorY = promptTop;
  for (const line of promptFit.lines) {
    ctx.fillText(line, 36, cursorY);
    cursorY += promptFit.lineHeight;
  }

  if (exprFit && payload.expression) {
    const exprTop = cursorY + 8;
    drawRoundedRect(ctx, 36, exprTop, contentW, exprBoxH, 12);
    ctx.fillStyle = theme.bgHex === '#f4e8ce' ? 'rgba(120, 78, 35, 0.14)' : 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = theme.accentHex;
    ctx.font = `bold ${exprFit.fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const centerX = 36 + contentW / 2;
    exprFit.lines.forEach((el, idx) => {
      const ly = exprTop + exprBoxH / 2 + (idx - (exprFit.lines.length - 1) / 2) * exprFit.lineHeight;
      ctx.fillText(el, centerX, ly);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    cursorY = exprTop + exprBoxH + 8;
  }

  if (subFit && payload.subline) {
    ctx.fillStyle = theme.subTextHex;
    ctx.font = `italic ${subFit.fontSize}px sans-serif`;
    for (const s of subFit.lines) {
      ctx.fillText(s, 36, cursorY + 3);
      cursorY += subFit.lineHeight;
    }
    cursorY += 6;
  }

  // Diagramma dell'enigma o griglia Chora nello spazio residuo
  const remainingH = Math.max(0, contentBottom - cursorY - 6);
  if (payload.boardRows && payload.boardRows.length > 0 && remainingH >= 72) {
    const boardH = Math.min(isChoicesMode ? 175 : 190, remainingH);
    drawBoardRows(ctx, payload.boardRows, 36, cursorY + 4, contentW, boardH, theme);
    cursorY = cursorY + 4 + boardH + 8;
  } else if (payload.diagramKind && !isChoicesMode && remainingH >= 72) {
    const diagH = Math.min(182, remainingH);
    drawPuzzleDiagram(ctx, payload.diagramKind, 36, cursorY + 4, contentW, diagH, theme);
    cursorY = cursorY + 4 + diagH + 8;
  }

  // Indizio sbloccato (testo completo, mai troncato)
  if (showHintBox && hintFit) {
    drawRoundedRect(ctx, 36, hintBoxY, contentW, hintBoxH, 10);
    ctx.fillStyle = theme.bgHex === '#f4e8ce' ? 'rgba(180, 123, 68, 0.22)' : 'rgba(14, 165, 233, 0.16)';
    ctx.fill();
    ctx.strokeStyle = theme.bgHex === '#f4e8ce' ? '#92400e' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = theme.bgHex === '#f4e8ce' ? '#78350f' : '#7dd3fc';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `${(payload.hintTierLabel ?? `Liv. ${payload.hintLevel}`).toUpperCase()} (${payload.hintCharacterName ?? 'Guida'}):`,
      48,
      hintBoxY + 8
    );
    ctx.fillStyle = theme.textHex;
    ctx.font = `${hintFit.fontSize}px sans-serif`;
    hintFit.lines.forEach((hl, i) => {
      ctx.fillText(hl, 48, hintBoxY + 26 + i * hintFit.lineHeight);
    });
  }

  // Display inciso della risposta (destra in alto sopra i tasti 3D per le console numeriche/testuali)
  if (!isChoicesMode && payload.consoleType !== 'combination_lock') {
    const dispX = 626;
    const dispY = 152;
    const dispW = 362;
    const dispH = 66;
    drawRoundedRect(ctx, dispX, dispY, dispW, dispH, 12);
    ctx.fillStyle = theme.bgHex === '#f4e8ce' ? '#2d1c0c' : '#0b1220';
    ctx.fill();
    ctx.strokeStyle = payload.isSolved ? '#10b981' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = payload.isSolved ? '#6ee7b7' : '#fbbf24';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      payload.consoleType === 'analog_dial'
        ? 'VALORE RULLO'
        : payload.consoleType === 'chalkboard_tiles'
          ? 'TESSERE SULLA LAVAGNA'
          : payload.consoleType === 'fraction_pie'
            ? 'FETTE SELEZIONATE'
            : payload.consoleType === 'number_line'
              ? 'SEGNALINO RETTA'
              : payload.consoleType === 'balance_scale'
                ? 'PESO / INCOGNITA'
                : payload.consoleType === 'coordinate_grid'
                  ? 'COORDINATA SCELTA'
                  : payload.consoleType === 'order_tiles'
                    ? 'TESSERE ORDINATE'
                    : payload.consoleType === 'measure_ruler'
                      ? 'MISURA RIGHELLO'
                      : payload.consoleType === 'data_table'
                        ? 'ABACO / TABELLA'
                        : 'RISPOSTA INCISA',
      dispX + 14,
      dispY + 10
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 32px monospace';
    ctx.textAlign = 'right';
    const shownVal = payload.inputValue.trim().length > 0 ? payload.inputValue : '—';
    ctx.fillText(shownVal, dispX + dispW - 16, dispY + 26);
  }

  // Messaggio errore / stato / risolto in basso a sinistra (auto-adattato, mai troncato)
  if (bannerFit) {
    drawRoundedRect(ctx, 36, bannerY, bannerW, bannerH, 10);
    if (payload.isSolved) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.strokeStyle = '#34d399';
    } else if (payload.errorMsg) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.strokeStyle = '#fb7185';
    } else {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
      ctx.strokeStyle = '#fbbf24';
    }
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = payload.isSolved
      ? '#d1fae5'
      : payload.errorMsg
        ? '#ffe4e6'
        : theme.textHex;
    ctx.font = `bold ${bannerFit.fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    bannerFit.lines.forEach((bl, idx) => {
      const ly = bannerY + bannerH / 2 + (idx - (bannerFit.lines.length - 1) / 2) * bannerFit.lineHeight;
      ctx.fillText(bl, 50, ly);
    });
  }

  // Separatore verticale tra zona enigma e console 3D
  if (!isChoicesMode) {
    ctx.strokeStyle = theme.bgHex === '#f4e8ce' ? 'rgba(120,78,35,0.3)' : 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(610, 106);
    ctx.lineTo(610, CANVAS_H - 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createKeyLabelTexture(
  label: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  maxAnisotropy: number,
  fontSize = 64,
  pxW = 128,
  pxH = 64
): THREE.CanvasTexture {
  const aspect = Math.max(0.5, Math.min(8, pxW / Math.max(1, pxH)));
  const c = document.createElement('canvas');
  c.height = 128;
  c.width = Math.round(128 * aspect);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);

  drawRoundedRect(ctx, 8, 8, c.width - 16, c.height - 16, 18);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, c.width / 2, c.height / 2 + 2, c.width - 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function pxToLocalX(px: number): number {
  return (px / CANVAS_W - 0.5) * SURFACE_WIDTH;
}

function pxToLocalY(py: number): number {
  return (0.5 - py / CANVAS_H) * SURFACE_HEIGHT;
}

export function buildInWorldGameSurface(
  payload: InWorldGamePayload,
  maxAnisotropy = 4
): BuiltInWorldGameSurface {
  const group = new THREE.Group();
  group.name = `in_world_game_surface_${payload.objectId}`;
  const theme = getSurfaceTheme(payload.surfaceKind, payload.isSolved);

  const hitMeshes: THREE.Mesh[] = [];
  const controls: InWorldSurfaceControlHandle[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };

  // Corpo solido smussato dell'oggetto/console
  const frameGeo = trackGeo(
    new THREE.BoxGeometry(SURFACE_WIDTH + 0.14, SURFACE_HEIGHT + 0.14, FRAME_DEPTH)
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.frameHex,
      roughness: 0.72,
      metalness: 0.25,
    })
  );
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.position.z = -FRAME_DEPTH / 2;
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // Bordo attivo illuminato (oro/cielo quando attivo, smeraldo quando risolto)
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.rimHex,
      emissive: theme.rimHex,
      emissiveIntensity: payload.isSolved ? 1.15 : 0.75,
      roughness: 0.28,
      metalness: 0.45,
    })
  );
  const rimThickness = 0.04;
  const topRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(SURFACE_WIDTH + 0.18, rimThickness, 0.05)),
    rimMat
  );
  topRim.position.set(0, SURFACE_HEIGHT / 2 + 0.06, 0.005);
  const botRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(SURFACE_WIDTH + 0.18, rimThickness, 0.05)),
    rimMat
  );
  botRim.position.set(0, -SURFACE_HEIGHT / 2 - 0.06, 0.005);
  const leftRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rimThickness, SURFACE_HEIGHT + 0.14, 0.05)),
    rimMat
  );
  leftRim.position.set(-SURFACE_WIDTH / 2 - 0.07, 0, 0.005);
  const rightRim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rimThickness, SURFACE_HEIGHT + 0.14, 0.05)),
    rimMat
  );
  rightRim.position.set(SURFACE_WIDTH / 2 + 0.07, 0, 0.005);
  group.add(topRim, botRim, leftRim, rightRim);

  // Pannello frontale inciso con testo, diagramma e cornice
  const mainTex = trackTex(createMainSurfaceTexture(payload, theme, maxAnisotropy));
  const faceGeo = trackGeo(new THREE.PlaneGeometry(SURFACE_WIDTH, SURFACE_HEIGHT));
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mainTex,
      roughness: payload.surfaceKind === 'parchment' ? 0.85 : 0.55,
      metalness: 0.08,
      emissive: 0xffffff,
      emissiveMap: mainTex,
      emissiveIntensity: 0.28,
    })
  );
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.z = 0.004;
  group.add(faceMesh);

  // Helper per creare un vero pulsante 3D rialzato sulla superficie dell'oggetto
  const addButton3D = (
    def: InWorldControlDef,
    pxCenter: number,
    pyCenter: number,
    pxW: number,
    pxH: number,
    style: {
      bgHex: string;
      borderHex: string;
      textHex: string;
      sideHex?: number;
      emissiveHex?: number;
      emissiveIntensity?: number;
      fontSize?: number;
      depth?: number;
    }
  ) => {
    const w = (pxW / CANVAS_W) * SURFACE_WIDTH;
    const h = (pxH / CANVAS_H) * SURFACE_HEIGHT;
    const depth = style.depth ?? 0.044;
    const tex = trackTex(
      createKeyLabelTexture(
        def.label,
        style.bgHex,
        style.borderHex,
        style.textHex,
        maxAnisotropy,
        style.fontSize ?? (def.label.length <= 2 ? 64 : def.label.length <= 8 ? 50 : 44),
        pxW,
        pxH
      )
    );
    const sideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: style.sideHex ?? 0x1e293b,
        roughness: 0.6,
        metalness: 0.35,
      })
    );
    const frontMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.38,
        metalness: 0.18,
        emissive: style.emissiveHex ?? 0x000000,
        emissiveIntensity: style.emissiveIntensity ?? 0.06,
      })
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, depth)), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      sideMat,
    ]);
    const lx = pxToLocalX(pxCenter);
    const ly = pxToLocalY(pyCenter);
    const baseZ = depth / 2 + 0.008;
    mesh.position.set(lx, ly, baseZ);
    mesh.userData.inWorldControl = def;
    mesh.userData.noShadowCast = true;
    group.add(mesh);

    hitMeshes.push(mesh);
    controls.push({
      def,
      mesh,
      localAnchor: new THREE.Vector3(lx, ly, baseZ + depth / 2),
      baseZ,
      baseEmissiveIntensity: style.emissiveIntensity ?? 0.06,
      mat: frontMat,
    });
  };

  // 1. Pulsante 3D inciso "Torna alla scena" (←) in alto a destra sull'oggetto
  addButton3D(
    { id: 'back', kind: 'back', label: '← Esci' },
    CANVAS_W - 78,
    54,
    112,
    46,
    {
      bgHex: '#0f172a',
      borderHex: '#fbbf24',
      textHex: '#fef3c7',
      sideHex: 0x334155,
      emissiveHex: 0xf59e0b,
      emissiveIntensity: 0.14,
      fontSize: 40,
      depth: 0.052,
    }
  );

  // 2. Pulsanti 3D superiori (Modalità Enigma/Prove, Indizio ?, Apri/Chiudi, Usa oggetto)
  let topBarX = 36;
  if (payload.hasPuzzle && payload.hasExercises) {
    addButton3D(
      { id: 'tab_puzzle', kind: 'tab', label: 'Enigma' },
      topBarX + 58,
      122,
      112,
      38,
      {
        bgHex: payload.mode === 'puzzle' ? '#f59e0b' : theme.keyBgHex,
        borderHex: payload.mode === 'puzzle' ? '#fef3c7' : theme.keyBorderHex,
        textHex: payload.mode === 'puzzle' ? '#0f172a' : theme.keyTextHex,
        fontSize: 40,
      }
    );
    topBarX += 120;
    addButton3D(
      { id: 'tab_exercises', kind: 'tab', label: 'Prove' },
      topBarX + 58,
      122,
      112,
      38,
      {
        bgHex: payload.mode === 'exercises' ? '#f59e0b' : theme.keyBgHex,
        borderHex: payload.mode === 'exercises' ? '#fef3c7' : theme.keyBorderHex,
        textHex: payload.mode === 'exercises' ? '#0f172a' : theme.keyTextHex,
        fontSize: 40,
      }
    );
    topBarX += 122;
  }

  addButton3D(
    {
      id: 'hint_toggle',
      kind: 'hint',
      label: !payload.showHint
        ? '? Aiuto'
        : payload.hintLevel < 3
        ? '? +Aiuto'
        : '? Chiudi',
    },
    topBarX + 64,
    122,
    124,
    38,
    {
      bgHex: payload.showHint ? '#0284c7' : theme.keyBgHex,
      borderHex: '#38bdf8',
      textHex: payload.showHint ? '#ffffff' : theme.keyTextHex,
      fontSize: 34,
    }
  );
  topBarX += 132;

  if (payload.showHint) {
    ([1, 2, 3] as const).forEach((lvl) => {
      addButton3D(
        { id: `hint_lvl_${lvl}`, kind: 'hint', label: `L${lvl}` },
        topBarX + 24,
        122,
        44,
        36,
        {
          bgHex: payload.hintLevel === lvl ? '#38bdf8' : theme.keyBgHex,
          borderHex: '#7dd3fc',
          textHex: payload.hintLevel === lvl ? '#0f172a' : theme.keyTextHex,
          fontSize: 48,
        }
      );
      topBarX += 50;
    });
  }

  if (payload.canToggleOpen) {
    addButton3D(
      { id: 'toggle_open', kind: 'button', label: payload.objectState === 'open' ? 'Chiudi' : 'Apri' },
      topBarX + 48,
      122,
      88,
      36,
      {
        bgHex: '#0f766e',
        borderHex: '#5eead4',
        textHex: '#f0fdfa',
        fontSize: 40,
      }
    );
    topBarX += 96;
  }

  if (payload.usableItemName) {
    addButton3D(
      { id: 'use_item', kind: 'button', label: `Usa` },
      topBarX + 42,
      122,
      78,
      36,
      {
        bgHex: '#b45309',
        borderHex: '#fde68a',
        textHex: '#fffbeb',
        fontSize: 42,
      }
    );
  }

  // 3. Chip 3D delle 8 prove (quando in modalità esercizi del luogo)
  if (payload.mode === 'exercises' && payload.exerciseSlots) {
    payload.exerciseSlots.forEach((slot, idx) => {
      const sx = 60 + idx * 66;
      addButton3D(
        { id: `slot_${idx}`, kind: 'slot', label: slot.solved ? `✓${slot.slotNumber}` : String(slot.slotNumber) },
        sx,
        616,
        56,
        36,
        {
          bgHex: slot.active
            ? '#f59e0b'
            : slot.solved
              ? '#059669'
              : slot.isApprofondimento
                ? '#1e3a8a'
                : theme.keyBgHex,
          borderHex: slot.active
            ? '#fef3c7'
            : slot.solved
              ? '#6ee7b7'
              : slot.isApprofondimento
                ? '#60a5fa'
                : theme.keyBorderHex,
          textHex: slot.active ? '#0f172a' : '#f8fafc',
          fontSize: 52,
        }
      );
    });
  }

  // 4. Console interattiva 3D integrata sulla superficie
  const isChoicesMode = Boolean(payload.choices && payload.choices.length > 0);

  if (isChoicesMode && payload.choices) {
    payload.choices.slice(0, 4).forEach((choiceText, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 278 + col * 468;
      const cy = 446 + row * 72;
      addButton3D(
        { id: `choice_${idx}`, kind: 'choice', label: choiceText, value: choiceText },
        cx,
        cy,
        420,
        58,
        {
          bgHex: payload.isSolved ? '#065f46' : theme.keyBgHex,
          borderHex: payload.isSolved ? '#34d399' : '#fbbf24',
          textHex: theme.keyTextHex,
          fontSize: choiceText.length > 10 ? 34 : 46,
          depth: 0.052,
        }
      );
    });

    if (payload.mode === 'chora' && payload.isSolved) {
      addButton3D(
        { id: 'chora_next', kind: 'button', label: 'Prossima Prova →' },
        CANVAS_W - 150,
        122,
        210,
        40,
        {
          bgHex: '#059669',
          borderHex: '#6ee7b7',
          textHex: '#ecfdf5',
          fontSize: 34,
        }
      );
    }
    return {
      group,
      hitMeshes,
      controls,
      setHoveredControl: (controlId) => applyHover(controls, controlId),
      dispose: () => {
        disposableGeometries.forEach((g) => g.dispose());
        disposableMaterials.forEach((m) => m.dispose());
        disposableTextures.forEach((t) => t.dispose());
      },
    };
  }

  if (payload.consoleType === 'combination_lock') {
    const numWheels = Math.max(3, Math.min(4, payload.expectedSteleTokens[0]?.length || 3));
    const padded = payload.inputValue.padStart(numWheels, '0').slice(0, numWheels);
    const startX = 684;
    const stepX = numWheels === 3 ? 120 : 92;

    for (let i = 0; i < numWheels; i++) {
      const wx = startX + i * stepX;
      // Cilindro rotante 3D del lucchetto a combinazione
      const wheelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.35,
          metalness: 0.72,
        })
      );
      const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 14)), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(pxToLocalX(wx), pxToLocalY(316), 0.02);
      group.add(wheel);

      const digitTex = trackTex(
        createKeyLabelTexture(padded[i] ?? '0', '#0f172a', '#f59e0b', '#fef3c7', maxAnisotropy, 76)
      );
      const digitFace = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.18, 0.18)),
        trackMat(new THREE.MeshStandardMaterial({ map: digitTex, roughness: 0.35 }))
      );
      digitFace.position.set(pxToLocalX(wx), pxToLocalY(316), 0.132);
      group.add(digitFace);

      addButton3D(
        { id: `lock_up_${i}`, kind: 'dial_next', label: '▲', value: String(i) },
        wx,
        246,
        74,
        44,
        { bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 64 }
      );
      addButton3D(
        { id: `lock_down_${i}`, kind: 'dial_prev', label: '▼', value: String(i) },
        wx,
        388,
        74,
        44,
        { bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 64 }
      );
    }

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'APERTO ✓' : 'APRI SERRATURA' },
      808,
      504,
      320,
      58,
      {
        bgHex: payload.isSolved ? '#059669' : '#d97706',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 38,
        depth: 0.056,
      }
    );
  } else if (payload.consoleType === 'analog_dial') {
    // Grande rullo graduato in ottone con tasti incremento/decremento 3D
    const dialCyl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.56, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.78 }))
    );
    dialCyl.rotation.z = Math.PI / 2;
    dialCyl.position.set(pxToLocalX(808), pxToLocalY(282), 0.025);
    group.add(dialCyl);

    const dialValTex = trackTex(
      createKeyLabelTexture(payload.inputValue || '0', '#0b1220', '#fbbf24', '#fef3c7', maxAnisotropy, 74)
    );
    const dialFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.38, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ map: dialValTex, roughness: 0.3 }))
    );
    dialFace.position.set(pxToLocalX(808), pxToLocalY(282), 0.207);
    group.add(dialFace);

    addButton3D({ id: 'dial_minus10', kind: 'dial_prev', label: '−10' }, 678, 366, 82, 54, {
      bgHex: theme.keyBgHex, borderHex: '#fbbf24', textHex: theme.keyTextHex, fontSize: 50,
    });
    addButton3D({ id: 'dial_prev', kind: 'dial_prev', label: '−1' }, 764, 366, 80, 54, {
      bgHex: theme.keyBgHex, borderHex: '#fbbf24', textHex: theme.keyTextHex, fontSize: 56,
    });
    addButton3D({ id: 'dial_next', kind: 'dial_next', label: '+1' }, 850, 366, 80, 54, {
      bgHex: theme.keyBgHex, borderHex: '#fbbf24', textHex: theme.keyTextHex, fontSize: 56,
    });
    addButton3D({ id: 'dial_plus10', kind: 'dial_next', label: '+10' }, 936, 366, 82, 54, {
      bgHex: theme.keyBgHex, borderHex: '#fbbf24', textHex: theme.keyTextHex, fontSize: 50,
    });

    // Mini tastierino rapido sotto il rullo (0–9 + Del) per digitare direttamente numeri grandi
    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Del', 'C'];
    digits.forEach((d, idx) => {
      const col = idx % 6;
      const row = Math.floor(idx / 6);
      const id = d === 'Del' ? 'backspace' : d === 'C' ? 'clear' : `key_${d}`;
      addButton3D({ id, kind: 'key', label: d, value: d }, 658 + col * 60, 434 + row * 48, 54, 42, {
        bgHex: theme.keyBgHex,
        borderHex: theme.keyBorderHex,
        textHex: theme.keyTextHex,
        fontSize: d === 'Del' ? 42 : 56,
      });
    });

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA' },
      808,
      548,
      340,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#d97706',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 48,
        depth: 0.056,
      }
    );
  } else if (payload.keypadMode === 'alphanumeric_grid') {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    letters.forEach((l, i) => {
      addButton3D({ id: `key_${l}`, kind: 'key', label: l, value: l }, 655 + i * 61, 260, 54, 46, {
        bgHex: '#0f4c5c',
        borderHex: '#38bdf8',
        textHex: '#e0f2fe',
        fontSize: 60,
      });
    });
    const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Del', 'C'];
    nums.forEach((n, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const id = n === 'Del' ? 'backspace' : n === 'C' ? 'clear' : `key_${n}`;
      addButton3D({ id, kind: 'key', label: n, value: n }, 655 + col * 61, 316 + row * 54, 54, 46, {
        bgHex: theme.keyBgHex,
        borderHex: theme.keyBorderHex,
        textHex: theme.keyTextHex,
        fontSize: n === 'Del' ? 42 : 58,
      });
    });
    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA COORDINATA' },
      808,
      462,
      354,
      58,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 44,
        depth: 0.056,
      }
    );
  } else if (payload.keypadMode === 'coordinate') {
    const keys = [
      '7', '8', '9', '(',
      '4', '5', '6', ')',
      '1', '2', '3', ';',
      '−', '0', ',', 'Del',
    ];
    keys.forEach((k, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const val = k === '−' ? '-' : k;
      const id = k === 'Del' ? 'backspace' : `key_${val}`;
      addButton3D({ id, kind: 'key', label: k, value: val }, 668 + col * 92, 260 + row * 58, 82, 48, {
        bgHex: /[0-9]/.test(k) ? theme.keyBgHex : '#334155',
        borderHex: /[;()]/.test(k) ? '#38bdf8' : theme.keyBorderHex,
        textHex: theme.keyTextHex,
        fontSize: k === 'Del' ? 46 : 58,
      });
    });
    addButton3D({ id: 'clear', kind: 'key', label: 'C' }, 668, 514, 82, 54, {
      bgHex: '#7f1d1d',
      borderHex: '#fda4af',
      textHex: '#fff1f2',
      fontSize: 58,
    });
    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA' },
      852,
      514,
      264,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 48,
        depth: 0.056,
      }
    );
  } else if (payload.consoleType === 'fraction_pie') {
    const cfg = payload.consoleConfig;
    const matchFrac = /^(\d+)\s*\/\s*(\d+)$/.exec(payload.inputValue.trim());
    const totalSlices = Math.min(12, Math.max(2, matchFrac ? Number(matchFrac[2]) : (cfg?.totalSlices ?? 6)));
    const selectedCount = Math.min(totalSlices, Math.max(0, matchFrac ? Number(matchFrac[1]) : 0));
    const cx = 808;
    const cy = 342;
    const radius = 86;

    // Disco di pietra con fette cliccabili radialmente
    const disc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.48, 0.04, 28)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.72 }))
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(pxToLocalX(cx), pxToLocalY(cy), 0.015);
    group.add(disc);

    for (let i = 0; i < totalSlices; i++) {
      const ang = -Math.PI / 2 + ((i + 0.5) / totalSlices) * Math.PI * 2;
      const bx = cx + Math.cos(ang) * radius * 0.66;
      const by = cy + Math.sin(ang) * radius * 0.66;
      const isLit = i < selectedCount;
      const nextCount = isLit ? selectedCount - 1 : selectedCount + 1;
      const nextFrac = nextCount <= 0 ? '' : `${nextCount}/${totalSlices}`;
      addButton3D(
        { id: `setval_${nextFrac}`, kind: 'key', label: String(i + 1) },
        bx,
        by,
        totalSlices > 8 ? 36 : 44,
        totalSlices > 8 ? 36 : 44,
        {
          bgHex: isLit ? '#f59e0b' : '#44403c',
          borderHex: isLit ? '#fef3c7' : '#d6d3d1',
          textHex: isLit ? '#0f172a' : '#f5f5f4',
          emissiveHex: isLit ? 0xf59e0b : 0x000000,
          emissiveIntensity: isLit ? 0.25 : 0,
          fontSize: 54,
          depth: isLit ? 0.056 : 0.04,
        }
      );
    }

    const decSlices = Math.max(2, totalSlices - 1);
    const incSlices = Math.min(12, totalSlices + 1);
    addButton3D(
      { id: `setval_${Math.min(selectedCount, decSlices)}/${decSlices}`, kind: 'button', label: '− Fetta' },
      692,
      462,
      106,
      40,
      { bgHex: '#334155', borderHex: '#94a3b8', textHex: '#f8fafc', fontSize: 34 }
    );
    addButton3D(
      { id: `setval_`, kind: 'button', label: `${totalSlices} fette` },
      808,
      462,
      108,
      40,
      { bgHex: '#1c1917', borderHex: '#f59e0b', textHex: '#fde68a', fontSize: 32 }
    );
    addButton3D(
      { id: `setval_${selectedCount}/${incSlices}`, kind: 'button', label: '+ Fetta' },
      924,
      462,
      106,
      40,
      { bgHex: '#334155', borderHex: '#94a3b8', textHex: '#f8fafc', fontSize: 34 }
    );

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA FRAZIONE' },
      808,
      526,
      344,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 40,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'number_line') {
    const cfg = payload.consoleConfig;
    const min = cfg?.min ?? 0;
    const max = cfg?.max ?? 20;
    const step = cfg?.step ?? 1;
    const curRaw = Number(payload.inputValue.replace(',', '.'));
    const cur = Number.isFinite(curRaw) ? Math.min(max, Math.max(min, curRaw)) : min;
    const formatNum = (v: number) =>
      step < 1 ? v.toFixed((step.toString().split('.')[1] ?? '').length).replace('.', ',') : String(Math.round(v));

    // Asta graduata 3D
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.75, 0.06, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.5 }))
    );
    bar.position.set(pxToLocalX(808), pxToLocalY(316), 0.02);
    group.add(bar);

    const ratio = max > min ? (cur - min) / (max - min) : 0;
    const markerX = 648 + ratio * 320;
    const marker = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.06, 0.14, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.35 }))
    );
    marker.rotation.z = Math.PI;
    marker.position.set(pxToLocalX(markerX), pxToLocalY(282), 0.055);
    group.add(marker);

    // 7 tacche cliccabili distribuite da min a max
    const tickCount = 6;
    for (let i = 0; i <= tickCount; i++) {
      const rawT = min + ((max - min) * i) / tickCount;
      const snapped = Math.round(rawT / step) * step;
      const lbl = formatNum(snapped);
      const tx = 650 + (i / tickCount) * 316;
      const active = Math.abs(cur - snapped) < step * 0.5;
      addButton3D(
        { id: `setval_${lbl}`, kind: 'key', label: lbl },
        tx,
        360,
        46,
        42,
        {
          bgHex: active ? '#f59e0b' : '#1e293b',
          borderHex: active ? '#fef3c7' : '#38bdf8',
          textHex: active ? '#0f172a' : '#e0f2fe',
          fontSize: 40,
        }
      );
    }

    const bigStep = step * 5 <= max - min ? step * 5 : step;
    const clampVal = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
    addButton3D({ id: `setval_${formatNum(clampVal(cur - bigStep))}`, kind: 'dial_prev', label: `−${formatNum(bigStep)}` }, 678, 434, 78, 46, {
      bgHex: '#334155', borderHex: '#38bdf8', textHex: '#f8fafc', fontSize: 42,
    });
    addButton3D({ id: `setval_${formatNum(clampVal(cur - step))}`, kind: 'dial_prev', label: `−${formatNum(step)}` }, 764, 434, 78, 46, {
      bgHex: '#334155', borderHex: '#38bdf8', textHex: '#f8fafc', fontSize: 44,
    });
    addButton3D({ id: `setval_${formatNum(clampVal(cur + step))}`, kind: 'dial_next', label: `+${formatNum(step)}` }, 852, 434, 78, 46, {
      bgHex: '#334155', borderHex: '#38bdf8', textHex: '#f8fafc', fontSize: 44,
    });
    addButton3D({ id: `setval_${formatNum(clampVal(cur + bigStep))}`, kind: 'dial_next', label: `+${formatNum(bigStep)}` }, 938, 434, 78, 46, {
      bgHex: '#334155', borderHex: '#38bdf8', textHex: '#f8fafc', fontSize: 42,
    });

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'FISSA SEGNALINO' },
      808,
      518,
      344,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 42,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'balance_scale') {
    const cfg = payload.consoleConfig;
    const weights = cfg?.weights ?? [1, 2, 5, 10];
    const min = cfg?.min ?? 0;
    const max = cfg?.max ?? 60;
    const cur = Number(payload.inputValue.replace(',', '.')) || 0;
    const hasEq = typeof cfg?.balanceLeftCoeff === 'number' && typeof cfg?.balanceRightValue === 'number';
    const leftLoad = hasEq ? cfg!.balanceLeftCoeff! * cur + (cfg?.balanceLeftConstant ?? 0) : cur;
    const rightLoad = hasEq ? (cfg?.balanceRightCoeff ?? 0) * cur + cfg!.balanceRightValue! : (cfg?.balanceTarget ?? 0);
    const diff = hasEq || typeof cfg?.balanceTarget === 'number' ? leftLoad - rightLoad : 0;
    const tiltRad = Math.max(-0.22, Math.min(0.22, diff * -0.025));
    const balanced = (hasEq || typeof cfg?.balanceTarget === 'number') && payload.inputValue.trim().length > 0 && Math.abs(diff) < 1e-6;

    // Braccio basculante 3D
    const beam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.58, 0.075, 0.05)),
      trackMat(new THREE.MeshStandardMaterial({ color: balanced ? 0x10b981 : 0xd97706, roughness: 0.35, metalness: 0.72 }))
    );
    beam.rotation.z = tiltRad;
    beam.position.set(pxToLocalX(808), pxToLocalY(282), 0.03);
    group.add(beam);

    const fulcrum = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.11, 0.18, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4, metalness: 0.6 }))
    );
    fulcrum.position.set(pxToLocalX(808), pxToLocalY(310), 0.02);
    group.add(fulcrum);

    weights.slice(0, 4).forEach((w, idx) => {
      const x = 672 + idx * 90;
      const nextAdd = Math.min(max, cur + w);
      const nextSub = Math.max(min, cur - w);
      addButton3D({ id: `setval_${nextAdd}`, kind: 'dial_next', label: `+${w}` }, x, 372, 78, 48, {
        bgHex: '#92400e', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 50,
      });
      addButton3D({ id: `setval_${nextSub}`, kind: 'dial_prev', label: `−${w}` }, x, 434, 78, 44, {
        bgHex: '#334155', borderHex: '#94a3b8', textHex: '#e2e8f0', fontSize: 48,
      });
    });

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'VERIFICA EQUILIBRIO' },
      808,
      518,
      344,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : balanced ? '#10b981' : '#f59e0b',
        borderHex: '#fef3c7',
        textHex: '#0f172a',
        emissiveHex: balanced || payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.25,
        fontSize: 38,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'coordinate_grid') {
    const cfg = payload.consoleConfig;
    const isCart = cfg?.gridMode === 'cartesian';
    const normVal = payload.inputValue.trim().toUpperCase().replace(/[()]/g, '');

    if (isCart) {
      const maxC = 5;
      const startX = 668;
      const startY = 252;
      const gapX = 56;
      const gapY = 38;
      for (let row = 0; row < 6; row++) {
        const y = 7 - row;
        for (let col = 0; col < maxC; col++) {
          const x = col;
          const token = `${x};${y}`;
          const isSel = normVal === token;
          addButton3D(
            { id: `setval_${token}`, kind: 'key', label: isSel ? `${x};${y}` : `${x},${y}` },
            startX + col * gapX,
            startY + row * gapY,
            50,
            32,
            {
              bgHex: isSel ? '#f59e0b' : (x === 1 && y === 3) || (x === 3 && y === 7) ? '#0284c7' : '#1e293b',
              borderHex: isSel ? '#fef3c7' : '#475569',
              textHex: isSel ? '#0f172a' : '#e2e8f0',
              fontSize: 34,
            }
          );
        }
      }
    } else {
      const cols = cfg?.cols ?? ['A', 'B', 'C', 'D', 'E', 'F'];
      const rows = cfg?.rows ?? [1, 2, 3, 4, 5, 6];
      const startX = 656;
      const startY = 248;
      const gapX = 58;
      const gapY = 40;
      rows.forEach((row, rIdx) => {
        cols.forEach((col, cIdx) => {
          const coord = `${col}${row}`;
          const isSel = normVal === coord;
          const isStart = cfg?.startCell?.toUpperCase() === coord;
          addButton3D(
            { id: `setval_${coord}`, kind: 'key', label: coord },
            startX + cIdx * gapX,
            startY + rIdx * gapY,
            52,
            34,
            {
              bgHex: isSel ? '#f59e0b' : isStart ? '#0284c7' : '#1e293b',
              borderHex: isSel ? '#fef3c7' : isStart ? '#7dd3fc' : '#475569',
              textHex: isSel ? '#0f172a' : '#e2e8f0',
              fontSize: 38,
            }
          );
        });
      });
    }

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA COORDINATA' },
      808,
      526,
      344,
      52,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 38,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'measure_ruler') {
    const cfg = payload.consoleConfig;
    const min = cfg?.min ?? 0;
    const max = cfg?.max ?? 60;
    const step = cfg?.step ?? 1;
    const curRaw = Number(payload.inputValue.replace(',', '.'));
    const cur = Number.isFinite(curRaw) ? Math.min(max, Math.max(min, curRaw)) : min;
    const ratio = max > min ? (cur - min) / (max - min) : 0;

    // Asta in ottone 3D + cursore verde mobile
    const ruler = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.78, 0.22, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.72 }))
    );
    ruler.position.set(pxToLocalX(808), pxToLocalY(298), 0.02);
    group.add(ruler);

    const jaw = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.07)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.35 }))
    );
    jaw.position.set(pxToLocalX(650 + ratio * 316), pxToLocalY(298), 0.045);
    group.add(jaw);

    const bigStep = Math.max(step * 5, Math.round((max - min) / 10));
    const clampVal = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
    addButton3D({ id: `setval_${clampVal(cur - bigStep)}`, kind: 'dial_prev', label: `−${bigStep}` }, 672, 390, 82, 48, {
      bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 44,
    });
    addButton3D({ id: `setval_${clampVal(cur - step)}`, kind: 'dial_prev', label: `−${step}` }, 762, 390, 82, 48, {
      bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 46,
    });
    addButton3D({ id: `setval_${clampVal(cur + step)}`, kind: 'dial_next', label: `+${step}` }, 852, 390, 82, 48, {
      bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 46,
    });
    addButton3D({ id: `setval_${clampVal(cur + bigStep)}`, kind: 'dial_next', label: `+${bigStep}` }, 942, 390, 82, 48, {
      bgHex: '#334155', borderHex: '#fbbf24', textHex: '#fef3c7', fontSize: 44,
    });

    // Preset rapidi sulla tacca del righello
    [0.25, 0.5, 0.75, 1].forEach((f, idx) => {
      const val = clampVal(min + (max - min) * f);
      addButton3D({ id: `setval_${val}`, kind: 'key', label: String(val) }, 672 + idx * 90, 450, 78, 38, {
        bgHex: cur === val ? '#10b981' : '#1e293b',
        borderHex: '#6ee7b7',
        textHex: cur === val ? '#0f172a' : '#d1fae5',
        fontSize: 40,
      });
    });

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA MISURA' },
      808,
      518,
      344,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 42,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'data_table') {
    const headers = payload.consoleConfig?.tableHeaders ?? ['Cent.', 'Dec.', 'Unità'];
    const cols = headers.length;
    const cleanDigits = payload.inputValue.replace(/\D/g, '').slice(-cols).padStart(cols, '0');
    const colDigits = cleanDigits.split('').map((d) => Number(d) || 0);
    const gap = Math.min(110, 320 / Math.max(1, cols));
    const startX = 808 - ((cols - 1) * gap) / 2;

    headers.forEach((lbl, idx) => {
      const cx = startX + idx * gap;
      const d = colDigits[idx];
      addButton3D({ id: `tbl_col_${idx}_1`, kind: 'dial_next', label: '▲' }, cx, 268, 72, 42, {
        bgHex: '#065f46', borderHex: '#34d399', textHex: '#ecfdf5', fontSize: 54,
      });
      const valTex = trackTex(createKeyLabelTexture(String(d), '#0f172a', '#10b981', '#fef3c7', maxAnisotropy, 74));
      const valMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.32, 0.32)),
        trackMat(new THREE.MeshStandardMaterial({ map: valTex, roughness: 0.35 }))
      );
      valMesh.position.set(pxToLocalX(cx), pxToLocalY(346), 0.032);
      group.add(valMesh);
      addButton3D({ id: `tbl_col_${idx}_-1`, kind: 'dial_prev', label: '▼' }, cx, 424, 72, 42, {
        bgHex: '#334155', borderHex: '#64748b', textHex: '#f1f5f9', fontSize: 54,
      });
      // Etichetta colonna in alto
      const hdrTex = trackTex(createKeyLabelTexture(lbl.slice(0, 6), '#1e293b', '#34d399', '#a7f3d0', maxAnisotropy, 34));
      const hdrMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.34, 0.14)),
        trackMat(new THREE.MeshStandardMaterial({ map: hdrTex, roughness: 0.6 }))
      );
      hdrMesh.position.set(pxToLocalX(cx), pxToLocalY(232), 0.025);
      group.add(hdrMesh);
    });

    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA TABELLA' },
      808,
      518,
      344,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 40,
        depth: 0.058,
      }
    );
  } else if (payload.consoleType === 'order_tiles') {
    const pool = payload.consoleConfig?.tilePool ?? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '/'];
    const cols = Math.min(4, Math.max(3, Math.ceil(pool.length / 3)));
    const startX = 674;
    const gapX = cols === 3 ? 116 : 90;
    pool.forEach((tok, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const isSelected = payload.inputValue === tok;
      const id = payload.consoleConfig?.orderMode === 'sort_pick_median' ? `setval_${tok}` : `key_${tok}`;
      addButton3D(
        { id, kind: 'key', label: tok, value: tok },
        startX + col * gapX,
        266 + row * 58,
        cols === 3 ? 102 : 78,
        48,
        {
          bgHex: isSelected ? '#f59e0b' : '#292524',
          borderHex: isSelected ? '#fef3c7' : '#2dd4bf',
          textHex: isSelected ? '#0f172a' : '#f5f5f4',
          fontSize: 50,
        }
      );
    });
    addButton3D({ id: 'backspace', kind: 'key', label: 'Del' }, 676, 464, 108, 42, {
      bgHex: '#334155', borderHex: '#94a3b8', textHex: '#f1f5f9', fontSize: 38,
    });
    addButton3D({ id: 'clear', kind: 'key', label: 'Pulisci' }, 808, 464, 126, 42, {
      bgHex: '#7f1d1d', borderHex: '#fda4af', textHex: '#fff1f2', fontSize: 36,
    });
    addButton3D(
      { id: 'submit', kind: 'button', label: payload.isSolved ? 'RISOLTO ✓' : 'CONFERMA TESSERE' },
      808,
      526,
      344,
      52,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 38,
        depth: 0.058,
      }
    );
  } else {
    // stele_digits / chalkboard_tiles / parchment_keypad numerico + frazioni/segno
    const isChalk = payload.consoleType === 'chalkboard_tiles';
    const isStele = payload.consoleType === 'stele_digits';
    const keys = [
      '7', '8', '9', '/',
      '4', '5', '6', ',',
      '1', '2', '3', '−',
      'C', '0', ';', 'Del',
    ];
    keys.forEach((k, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const val = k === '−' ? '-' : k;
      const id = k === 'Del' ? 'backspace' : k === 'C' ? 'clear' : `key_${val}`;
      addButton3D(
        { id, kind: 'key', label: k, value: val },
        668 + col * 92,
        262 + row * 58,
        82,
        48,
        {
          bgHex: isChalk
            ? '#334e47'
            : isStele
              ? '#334155'
              : theme.keyBgHex,
          borderHex: k === 'C' ? '#fb7185' : isStele ? '#38bdf8' : theme.keyBorderHex,
          textHex: k === 'C' ? '#ffe4e6' : theme.keyTextHex,
          fontSize: k === 'Del' ? 46 : 58,
          depth: isChalk ? 0.052 : 0.044,
        }
      );
    });
    addButton3D(
      {
        id: 'submit',
        kind: 'button',
        label: payload.isSolved
          ? 'RISOLTO ✓'
          : isStele
            ? 'INCIDI RISPOSTA'
            : 'CONFERMA',
      },
      806,
      514,
      356,
      54,
      {
        bgHex: payload.isSolved ? '#059669' : '#f59e0b',
        borderHex: payload.isSolved ? '#6ee7b7' : '#fef3c7',
        textHex: payload.isSolved ? '#ecfdf5' : '#0f172a',
        emissiveHex: payload.isSolved ? 0x10b981 : 0xf59e0b,
        emissiveIntensity: 0.2,
        fontSize: 48,
        depth: 0.058,
      }
    );
  }

  if (payload.mode === 'chora' && payload.isSolved) {
    addButton3D(
      { id: 'chora_next', kind: 'button', label: 'Prossima →' },
      806,
      584,
      260,
      44,
      {
        bgHex: '#059669',
        borderHex: '#6ee7b7',
        textHex: '#ecfdf5',
        fontSize: 38,
      }
    );
  }

  return {
    group,
    hitMeshes,
    controls,
    setHoveredControl: (controlId) => applyHover(controls, controlId),
    dispose: () => {
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}

function applyHover(controls: InWorldSurfaceControlHandle[], hoveredId: string | null) {
  for (const ctrl of controls) {
    const isHover = ctrl.def.id === hoveredId;
    ctrl.mesh.position.z = isHover ? ctrl.baseZ + 0.022 : ctrl.baseZ;
    ctrl.mat.emissiveIntensity = isHover
      ? Math.max(0.45, ctrl.baseEmissiveIntensity + 0.35)
      : ctrl.baseEmissiveIntensity;
    if (isHover && ctrl.mat.emissive.getHex() === 0x000000) {
      ctrl.mat.emissive.setHex(0xf59e0b);
    }
  }
}
