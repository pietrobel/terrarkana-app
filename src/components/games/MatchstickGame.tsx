import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Sparkles,
  Trophy,
  Check,
  RotateCcw,
  Undo2,
  Lightbulb,
  BookOpen,
  X,
  ChevronRight,
  Flame,
  AlertCircle,
} from 'lucide-react';
import { soundFx } from '../../core/sound.ts';
import { LOGIC_LEVELS_PER_GAME, STAGES_PER_LOGIC_LEVEL } from '../../games/campaignTypes.ts';
import { LogicLevelBar } from './LogicLevelBar.tsx';
import {
  DIGIT_SEGMENTS_MAP,
  segmentsToChar,
  MatchstickLevel,
  HANDCRAFTED_MATCHSTICK_LEVELS,
  buildMatchstickCampaignStage,
} from './matchstickData.ts';

interface MatchstickGameProps {
  initialLevelIndex?: number; // 0..9
  initialStageIndex?: number; // 0..7
  initialClearedStages?: boolean[];
  clearedStagesByLevel?: Record<number, number[]>;
  initialStageDrafts?: Record<string, unknown>;
  onLevelComplete?: (levelNum: number, stagesCompleted: number, starsEarned: number) => void;
  onStageSolved?: (levelNum: number, stageIndex: number) => void;
  onLocationChange?: (levelNum: number, stageIndex: number) => void;
  onStageDraftChange?: (levelNum: number, stageIndex: number, draft: unknown | null) => void;
  onSolveSuccess?: (attempts: number, secondsTaken: number) => void;
  isStandalone?: boolean;
  // Legacy props compatibility
  initialEquation?: string;
  correctEquation?: string;
  matchesToMove?: number;
  trianglesCount?: number;
  matchesNeeded?: number;
}

type TokenKind = 'digit' | 'plus' | 'minus' | 'equals';

interface BoardToken {
  id: string;
  kind: TokenKind;
  segments: boolean[];
}

interface SlotGeometry {
  tokenIdx: number;
  segIdx: number;
  orientation: 'H' | 'V';
  x: number;
  y: number;
  w: number;
  h: number;
  headCx: number;
  headCy: number;
  centerX: number;
  centerY: number;
  hitX: number;
  hitY: number;
  hitW: number;
  hitH: number;
}

interface TokenBoxGeometry {
  tokenIdx: number;
  kind: TokenKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DragMatchState {
  sourceTokenIdx: number;
  sourceSegIdx: number;
  orientation: 'H' | 'V';
  pointerId: number;
  startClientX: number;
  startClientY: number;
  svgX: number;
  svgY: number;
  moved: boolean;
  hoverTarget: { tokenIdx: number; segIdx: number } | null;
}

const DIGIT_SEG_DEFS: ReadonlyArray<{
  idx: number;
  orientation: 'H' | 'V';
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  bx: number;
  by: number;
  bw: number;
  bh: number;
}> = [
  { idx: 0, orientation: 'H', x: 12, y: 6, w: 36, h: 5, cx: 49, cy: 8.5, bx: 8, by: 0, bw: 44, bh: 16 },
  { idx: 5, orientation: 'V', x: 6, y: 12, w: 5, h: 36, cx: 8.5, cy: 11, bx: 0, by: 8, bw: 16, bh: 44 },
  { idx: 1, orientation: 'V', x: 49, y: 12, w: 5, h: 36, cx: 51.5, cy: 11, bx: 44, by: 8, bw: 16, bh: 44 },
  { idx: 6, orientation: 'H', x: 12, y: 47.5, w: 36, h: 5, cx: 49, cy: 50, bx: 8, by: 42, bw: 44, bh: 16 },
  { idx: 4, orientation: 'V', x: 6, y: 52, w: 5, h: 36, cx: 8.5, cy: 51, bx: 0, by: 48, bw: 16, bh: 44 },
  { idx: 2, orientation: 'V', x: 49, y: 52, w: 5, h: 36, cx: 51.5, cy: 51, bx: 44, by: 48, bw: 16, bh: 44 },
  { idx: 3, orientation: 'H', x: 12, y: 89, w: 36, h: 5, cx: 49, cy: 91.5, bx: 8, by: 83, bw: 44, bh: 16 },
];

const SNAP_RADIUS_SVG = 30;
const DRAG_ACTIVATION_PX = 5;

function equationStringToTokens(eqStr: string): BoardToken[] {
  const parts = eqStr.trim().split(/\s+/);
  const parsedTokens: BoardToken[] = [];
  let idCounter = 1;

  parts.forEach((part) => {
    if (part === '+') {
      parsedTokens.push({ id: `tok_${idCounter++}_plus`, kind: 'plus', segments: [true, true] });
    } else if (part === '-') {
      parsedTokens.push({ id: `tok_${idCounter++}_minus`, kind: 'minus', segments: [true, false] });
    } else if (part === '=') {
      parsedTokens.push({ id: `tok_${idCounter++}_equals`, kind: 'equals', segments: [true, true] });
    } else {
      for (const ch of part) {
        const segPattern = DIGIT_SEGMENTS_MAP[ch] || [false, false, false, false, false, false, false];
        parsedTokens.push({
          id: `tok_${idCounter++}_digit_${ch}`,
          kind: 'digit',
          segments: [...segPattern],
        });
      }
    }
  });

  return parsedTokens;
}

export const MatchstickGame: React.FC<MatchstickGameProps> = ({
  initialLevelIndex = 0,
  initialStageIndex = 0,
  initialClearedStages,
  clearedStagesByLevel,
  initialStageDrafts,
  onLevelComplete,
  onStageSolved,
  onLocationChange,
  onStageDraftChange,
  onSolveSuccess,
  initialEquation: legacyEquation,
  correctEquation: legacyCorrectEquation,
  matchesToMove: legacyMatchesToMove,
  trianglesCount,
  matchesNeeded,
}) => {
  const isTriangleChain = Boolean(
    trianglesCount !== undefined ||
      (legacyEquation && (legacyEquation.toLowerCase().includes('triangol') || !legacyEquation.includes('=')))
  );
  const isLegacySingle = Boolean(legacyEquation && !isTriangleChain);

  const clampedStartStage = Math.max(0, Math.min(STAGES_PER_LOGIC_LEVEL - 1, initialStageIndex));
  const [levelNumber, setLevelNumber] = useState<number>(() =>
    Math.max(1, Math.min(LOGIC_LEVELS_PER_GAME, initialLevelIndex + 1))
  );
  const [stageIdx, setStageIdx] = useState<number>(clampedStartStage);
  const clearedByLevelRef = useRef<Record<number, number[]>>(
    clearedStagesByLevel ? { ...clearedStagesByLevel } : {}
  );
  const draftsCacheRef = useRef<Record<string, unknown>>(
    initialStageDrafts ? { ...initialStageDrafts } : {}
  );
  const skipDraftSyncRef = useRef<boolean>(true);

  const buildMaskForLevel = useCallback(
    (lvlNum: number): boolean[] => {
      const savedList = clearedByLevelRef.current[lvlNum] ?? clearedStagesByLevel?.[lvlNum];
      if (savedList && savedList.length > 0) {
        return Array.from({ length: STAGES_PER_LOGIC_LEVEL }, (_, i) => savedList.includes(i));
      }
      if (
        lvlNum === initialLevelIndex + 1 &&
        initialClearedStages &&
        initialClearedStages.length === STAGES_PER_LOGIC_LEVEL
      ) {
        return [...initialClearedStages];
      }
      return Array.from({ length: STAGES_PER_LOGIC_LEVEL }, () => false);
    },
    [clearedStagesByLevel, initialClearedStages, initialLevelIndex]
  );

  const [clearedStages, setClearedStages] = useState<boolean[]>(() =>
    buildMaskForLevel(Math.max(1, Math.min(LOGIC_LEVELS_PER_GAME, initialLevelIndex + 1)))
  );

  const [currentLevel, setCurrentLevel] = useState<MatchstickLevel>(() => {
    if (isLegacySingle && legacyEquation) {
      return {
        id: 'legacy_matchstick_lvl',
        nameItalian: "L'Enigma della Fucina",
        loreItalian: "Sposta il fiammifero per correggere l'uguaglianza.",
        difficulty: 'Medio',
        initialEquation: legacyEquation,
        movesAllowed: legacyMatchesToMove ?? 1,
        validEquations: legacyCorrectEquation ? [legacyCorrectEquation] : [],
        ruleExplanationItalian: "Sposta un fiammifero per rendere vera l'equazione.",
        hintItalian: 'Cerca quale cifra può essere trasformata togliendo o aggiungendo un fiammifero.',
      };
    }
    return buildMatchstickCampaignStage(levelNumber, clampedStartStage + 1);
  });

  const restoreMatchstickState = useCallback(
    (
      lvl: MatchstickLevel,
      lvlNum: number,
      sIdx: number
    ): {
      tokens: BoardToken[];
      matchesInHand: number;
      movesCount: number;
      pickedOrigin: { tokenIdx: number; segIdx: number } | null;
    } => {
      const baseTokens = equationStringToTokens(lvl.initialEquation);
      const fallback = { tokens: baseTokens, matchesInHand: 0, movesCount: 0, pickedOrigin: null };
      if (isLegacySingle || isTriangleChain) return fallback;
      const raw = draftsCacheRef.current[`${lvlNum}:${sIdx}`];
      if (raw && typeof raw === 'object' && raw !== null) {
        const d = raw as {
          segments?: unknown;
          matchesInHand?: unknown;
          movesCount?: unknown;
          pickedOrigin?: { tokenIdx?: unknown; segIdx?: unknown } | null;
        };
        if (Array.isArray(d.segments) && d.segments.length === baseTokens.length) {
          const valid = d.segments.every(
            (segArr, i) => Array.isArray(segArr) && segArr.length === baseTokens[i].segments.length
          );
          if (valid) {
            const restoredTokens = baseTokens.map((t, i) => ({
              ...t,
              segments: (d.segments as unknown[][])[i].map(Boolean),
            }));
            const restoredHand =
              typeof d.matchesInHand === 'number' && (d.matchesInHand === 0 || d.matchesInHand === 1)
                ? d.matchesInHand
                : 0;
            const restoredMoves =
              typeof d.movesCount === 'number' && d.movesCount >= 0 ? d.movesCount : 0;
            const restoredOrigin =
              d.pickedOrigin &&
              typeof d.pickedOrigin.tokenIdx === 'number' &&
              typeof d.pickedOrigin.segIdx === 'number'
                ? { tokenIdx: d.pickedOrigin.tokenIdx, segIdx: d.pickedOrigin.segIdx }
                : null;
            return {
              tokens: restoredTokens,
              matchesInHand: restoredHand,
              movesCount: restoredMoves,
              pickedOrigin: restoredOrigin,
            };
          }
        }
      }
      return fallback;
    },
    [isLegacySingle, isTriangleChain]
  );

  const initialRestored = restoreMatchstickState(currentLevel, levelNumber, clampedStartStage);
  const [tokens, setTokens] = useState<BoardToken[]>(() => initialRestored.tokens);
  const [matchesInHand, setMatchesInHand] = useState<number>(initialRestored.matchesInHand);
  const [movesCount, setMovesCount] = useState<number>(initialRestored.movesCount);
  const [history, setHistory] = useState<{ tokens: BoardToken[]; inHand: number; moves: number }[]>([]);
  const [seconds, setSeconds] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(0);
  const [totalLevelAttempts, setTotalLevelAttempts] = useState<number>(0);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [levelFinished, setLevelFinished] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [highlightedMatches, setHighlightedMatches] = useState<number[]>([]);
  const [triangleAnswer, setTriangleAnswer] = useState<string>('');
  const nTriangles = trianglesCount || parseInt(legacyEquation?.match(/\d+/)?.[0] || '4', 10);
  const totalGeometricMatches = matchesNeeded || 3 + (nTriangles - 1) * 2;
  const [pickedOrigin, setPickedOrigin] = useState<{ tokenIdx: number; segIdx: number } | null>(
    initialRestored.pickedOrigin
  );
  const [dragState, setDragState] = useState<DragMatchState | null>(null);
  const svgBoardRef = useRef<SVGSVGElement | null>(null);

  const loadLevel = useCallback(
    (lvl: MatchstickLevel, targetLvlNum = levelNumber, targetStageIdx = stageIdx, skipRestore = false) => {
      skipDraftSyncRef.current = true;
      setCurrentLevel(lvl);
      const restored = skipRestore
        ? {
            tokens: equationStringToTokens(lvl.initialEquation),
            matchesInHand: 0,
            movesCount: 0,
            pickedOrigin: null,
          }
        : restoreMatchstickState(lvl, targetLvlNum, targetStageIdx);
      setTokens(restored.tokens);
      setMatchesInHand(restored.matchesInHand);
      setMovesCount(restored.movesCount);
      setHistory([]);
      setAttempts(0);
      setIsSolved(false);
      setHintMessage(null);
      setValidationError(null);
      setPickedOrigin(restored.pickedOrigin);
      setDragState(null);
    },
    [levelNumber, stageIdx, restoreMatchstickState]
  );

  const handleSelectLevel = (lvlNum: number) => {
    setLevelNumber(lvlNum);
    setStageIdx(0);
    setClearedStages(buildMaskForLevel(lvlNum));
    setLevelFinished(false);
    setTotalLevelAttempts(0);
    setSeconds(0);
    loadLevel(buildMatchstickCampaignStage(lvlNum, 1), lvlNum, 0);
    onLocationChange?.(lvlNum, 0);
  };

  useEffect(() => {
    if (isLegacySingle || isTriangleChain) return;
    if (skipDraftSyncRef.current) {
      skipDraftSyncRef.current = false;
      return;
    }
    const key = `${levelNumber}:${stageIdx}`;
    const baseline = equationStringToTokens(currentLevel.initialEquation);
    const matchesInitial =
      movesCount === 0 &&
      matchesInHand === 0 &&
      tokens.length === baseline.length &&
      tokens.every((t, i) => t.segments.every((s, si) => s === baseline[i].segments[si]));

    if (isSolved || matchesInitial) {
      delete draftsCacheRef.current[key];
      onStageDraftChange?.(levelNumber, stageIdx, null);
    } else {
      const payload = {
        segments: tokens.map((t) => [...t.segments]),
        matchesInHand,
        movesCount,
        pickedOrigin,
      };
      draftsCacheRef.current[key] = payload;
      onStageDraftChange?.(levelNumber, stageIdx, payload);
    }
  }, [
    tokens,
    matchesInHand,
    movesCount,
    pickedOrigin,
    currentLevel.initialEquation,
    isSolved,
    isLegacySingle,
    isTriangleChain,
    levelNumber,
    stageIdx,
    onStageDraftChange,
  ]);

  useEffect(() => {
    if (!showTutorial) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowTutorial(false);
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [showTutorial]);

  useEffect(() => {
    if (levelFinished || ((isLegacySingle || isTriangleChain) && isSolved)) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [levelFinished, isLegacySingle, isTriangleChain, isSolved]);

  const boardLayout = useMemo(() => {
    const padX = 20;
    const padY = 14;
    const gap = 14;
    let cursorX = padX;
    const tokenBoxes: TokenBoxGeometry[] = [];
    const slots: SlotGeometry[] = [];

    tokens.forEach((token, tokenIdx) => {
      if (token.kind === 'digit') {
        const w = 60;
        const h = 100;
        tokenBoxes.push({ tokenIdx, kind: 'digit', x: cursorX - 4, y: padY - 5, w: w + 8, h: h + 10 });
        DIGIT_SEG_DEFS.forEach((s) => {
          slots.push({
            tokenIdx,
            segIdx: s.idx,
            orientation: s.orientation,
            x: cursorX + s.x,
            y: padY + s.y,
            w: s.w,
            h: s.h,
            headCx: cursorX + s.cx,
            headCy: padY + s.cy,
            centerX: cursorX + s.x + s.w / 2,
            centerY: padY + s.y + s.h / 2,
            hitX: cursorX + s.bx,
            hitY: padY + s.by,
            hitW: s.bw,
            hitH: s.bh,
          });
        });
        cursorX += w + gap;
      } else if (token.kind === 'plus' || token.kind === 'minus') {
        const w = 40;
        const h = 100;
        const opTop = padY + 10;
        tokenBoxes.push({ tokenIdx, kind: token.kind, x: cursorX - 2, y: padY - 5, w: w + 4, h: h + 10 });
        // Vertical bar (segIdx 1)
        slots.push({
          tokenIdx,
          segIdx: 1,
          orientation: 'V',
          x: cursorX + 18,
          y: opTop + 20,
          w: 5,
          h: 40,
          headCx: cursorX + 20.5,
          headCy: opTop + 18,
          centerX: cursorX + 20.5,
          centerY: opTop + 40,
          hitX: cursorX + 11,
          hitY: opTop + 14,
          hitW: 18,
          hitH: 52,
        });
        // Horizontal bar (segIdx 0)
        slots.push({
          tokenIdx,
          segIdx: 0,
          orientation: 'H',
          x: cursorX + 2,
          y: opTop + 37.5,
          w: 36,
          h: 5,
          headCx: cursorX + 39,
          headCy: opTop + 40,
          centerX: cursorX + 20,
          centerY: opTop + 40,
          hitX: cursorX - 1,
          hitY: opTop + 31,
          hitW: 42,
          hitH: 18,
        });
        cursorX += w + gap;
      } else if (token.kind === 'equals') {
        const w = 40;
        const h = 100;
        const opTop = padY + 10;
        tokenBoxes.push({ tokenIdx, kind: 'equals', x: cursorX - 2, y: padY - 5, w: w + 4, h: h + 10 });
        [32, 44].forEach((yPos, idx) => {
          slots.push({
            tokenIdx,
            segIdx: idx,
            orientation: 'H',
            x: cursorX + 2,
            y: opTop + yPos,
            w: 36,
            h: 5,
            headCx: cursorX + 39,
            headCy: opTop + yPos + 2.5,
            centerX: cursorX + 20,
            centerY: opTop + yPos + 2.5,
            hitX: cursorX - 1,
            hitY: opTop + yPos - 5,
            hitW: 42,
            hitH: 15,
          });
        });
        cursorX += w + gap;
      }
    });

    const totalWidth = Math.max(320, cursorX - gap + padX);
    const totalHeight = 128;
    return { totalWidth, totalHeight, tokenBoxes, slots };
  }, [tokens]);

  const clientToSvgCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const svg = svgBoardRef.current;
      if (!svg) return { x: 0, y: 0 };
      const ctm = svg.getScreenCTM();
      if (ctm) {
        try {
          const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
          return { x: pt.x, y: pt.y };
        } catch {
          // Fallback below
        }
      }
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
      const scaleX = boardLayout.totalWidth / rect.width;
      const scaleY = boardLayout.totalHeight / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    },
    [boardLayout.totalWidth, boardLayout.totalHeight]
  );

  const findNearestEmptySlot = useCallback(
    (svgX: number, svgY: number): { tokenIdx: number; segIdx: number } | null => {
      let best: { tokenIdx: number; segIdx: number; dist: number } | null = null;
      for (const slot of boardLayout.slots) {
        const isOccupied = Boolean(tokens[slot.tokenIdx]?.segments[slot.segIdx]);
        if (isOccupied) continue;
        const d = Math.hypot(slot.centerX - svgX, slot.centerY - svgY);
        if (d <= SNAP_RADIUS_SVG && (!best || d < best.dist)) {
          best = { tokenIdx: slot.tokenIdx, segIdx: slot.segIdx, dist: d };
        }
      }
      return best ? { tokenIdx: best.tokenIdx, segIdx: best.segIdx } : null;
    },
    [boardLayout.slots, tokens]
  );

  const handleSegmentClick = (tokenIdx: number, segIdx: number) => {
    if (isSolved || levelFinished) return;
    const token = tokens[tokenIdx];
    if (!token) return;

    const isPresent = token.segments[segIdx];

    if (isPresent) {
      if (matchesInHand > 0) {
        soundFx.playWrongBuzzer();
        setValidationError('Hai già un fiammifero in mano! Posizionalo in una fessura vuota.');
        return;
      }
      if (movesCount >= currentLevel.movesAllowed) {
        soundFx.playWrongBuzzer();
        setValidationError(`Hai già usato tutte le ${currentLevel.movesAllowed} mosse consentite.`);
        return;
      }

      soundFx.playClick();
      setHistory((prev) => [
        ...prev,
        { tokens: tokens.map((t) => ({ ...t, segments: [...t.segments] })), inHand: matchesInHand, moves: movesCount },
      ]);
      setTokens((prev) => {
        const next = prev.map((t) => ({ ...t, segments: [...t.segments] }));
        next[tokenIdx].segments[segIdx] = false;
        return next;
      });
      setPickedOrigin({ tokenIdx, segIdx });
      setMatchesInHand(1);
      setValidationError(null);
    } else if (!isPresent && matchesInHand > 0) {
      soundFx.playClick();
      const isPuttingBackSameSpot =
        pickedOrigin !== null && pickedOrigin.tokenIdx === tokenIdx && pickedOrigin.segIdx === segIdx;

      setHistory((prev) => [
        ...prev,
        { tokens: tokens.map((t) => ({ ...t, segments: [...t.segments] })), inHand: matchesInHand, moves: movesCount },
      ]);
      setTokens((prev) => {
        const next = prev.map((t) => ({ ...t, segments: [...t.segments] }));
        next[tokenIdx].segments[segIdx] = true;
        return next;
      });
      setMatchesInHand(0);
      setPickedOrigin(null);
      if (!isPuttingBackSameSpot) setMovesCount((m) => m + 1);
      setValidationError(null);
    }
  };

  const handleSlotPointerDown = (e: React.PointerEvent<SVGGElement>, slot: SlotGeometry) => {
    if (isSolved || levelFinished) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const isPresent = Boolean(tokens[slot.tokenIdx]?.segments[slot.segIdx]);

    // If user already picked a matchstick with tap/click, tapping/clicking a slot handles placement
    if (matchesInHand > 0 || !isPresent) {
      handleSegmentClick(slot.tokenIdx, slot.segIdx);
      return;
    }

    if (movesCount >= currentLevel.movesAllowed) {
      soundFx.playWrongBuzzer();
      setValidationError(`Hai già usato tutte le ${currentLevel.movesAllowed} mosse consentite.`);
      return;
    }

    const pt = clientToSvgCoords(e.clientX, e.clientY);
    try {
      svgBoardRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }

    setValidationError(null);
    setDragState({
      sourceTokenIdx: slot.tokenIdx,
      sourceSegIdx: slot.segIdx,
      orientation: slot.orientation,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      svgX: pt.x,
      svgY: pt.y,
      moved: false,
      hoverTarget: null,
    });
  };

  const handleBoardPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const distScreen = Math.hypot(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
    const moved = dragState.moved || distScreen >= DRAG_ACTIVATION_PX;
    const hoverTarget = moved ? findNearestEmptySlot(pt.x, pt.y) : null;
    setDragState((prev) =>
      prev && prev.pointerId === e.pointerId
        ? { ...prev, svgX: pt.x, svgY: pt.y, moved, hoverTarget }
        : prev
    );
  };

  const handleBoardPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    try {
      if (svgBoardRef.current?.hasPointerCapture(e.pointerId)) {
        svgBoardRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const currentDrag = dragState;
    setDragState(null);

    // Quick click/tap without dragging -> preserves tap-to-pick fallback
    if (!currentDrag.moved) {
      handleSegmentClick(currentDrag.sourceTokenIdx, currentDrag.sourceSegIdx);
      return;
    }

    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const target = currentDrag.hoverTarget || findNearestEmptySlot(pt.x, pt.y);
    if (!target) {
      // Dropped outside any empty slot -> returns to origin cleanly
      return;
    }

    if (target.tokenIdx === currentDrag.sourceTokenIdx && target.segIdx === currentDrag.sourceSegIdx) {
      return;
    }

    soundFx.playClick();
    setHistory((prev) => [
      ...prev,
      { tokens: tokens.map((t) => ({ ...t, segments: [...t.segments] })), inHand: matchesInHand, moves: movesCount },
    ]);
    setTokens((prev) => {
      const next = prev.map((t) => ({ ...t, segments: [...t.segments] }));
      next[currentDrag.sourceTokenIdx].segments[currentDrag.sourceSegIdx] = false;
      next[target.tokenIdx].segments[target.segIdx] = true;
      return next;
    });
    setMatchesInHand(0);
    setPickedOrigin(null);
    setMovesCount((m) => m + 1);
    setValidationError(null);
  };

  const handleBoardPointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    try {
      if (svgBoardRef.current?.hasPointerCapture(e.pointerId)) {
        svgBoardRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setDragState(null);
  };

  const handleUndo = () => {
    if (history.length === 0 || isSolved) return;
    soundFx.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, h.length - 1));
    setTokens(prev.tokens);
    setMatchesInHand(prev.inHand);
    setMovesCount(prev.moves);
    setPickedOrigin(null);
    setDragState(null);
    setValidationError(null);
  };

  const handleReset = () => {
    soundFx.playClick();
    setPickedOrigin(null);
    setDragState(null);
    loadLevel(currentLevel, levelNumber, stageIdx, true);
  };

  const evaluatedEquationText = useMemo(() => {
    let out = '';
    tokens.forEach((t) => {
      if (t.kind === 'digit') {
        const ch = segmentsToChar(t.segments);
        out += ch ?? '?';
      } else if (t.kind === 'plus' || t.kind === 'minus') {
        if (t.segments[0] && t.segments[1]) out += ' + ';
        else if (t.segments[0] && !t.segments[1]) out += ' - ';
        else out += ' ? ';
      } else if (t.kind === 'equals') {
        out += t.segments[0] && t.segments[1] ? ' = ' : ' ? ';
      }
    });
    return out.replace(/\s+/g, ' ').trim();
  }, [tokens]);

  const checkEquationMath = useCallback((): boolean => {
    if (evaluatedEquationText.includes('?')) return false;
    const normalizedCurrent = evaluatedEquationText.replace(/\s+/g, ' ').trim();
    if (currentLevel.validEquations.some((v) => v.trim() === normalizedCurrent)) return true;

    const sides = normalizedCurrent.split('=');
    if (sides.length !== 2) return false;
    try {
      const leftExpr = sides[0].trim();
      const rightExpr = sides[1].trim();
      if (!/^[0-9+\- ]+$/.test(leftExpr) || !/^[0-9+\- ]+$/.test(rightExpr)) return false;
      const sanitizeExpr = (expr: string) => expr.replace(/\b0+(\d+)/g, '$1');
      // eslint-disable-next-line no-new-func
      const leftVal = Function(`"use strict"; return (${sanitizeExpr(leftExpr)})`)();
      // eslint-disable-next-line no-new-func
      const rightVal = Function(`"use strict"; return (${sanitizeExpr(rightExpr)})`)();
      return Number.isFinite(leftVal) && Number.isFinite(rightVal) && leftVal === rightVal;
    } catch {
      return false;
    }
  }, [evaluatedEquationText, currentLevel.validEquations]);

  const handleVerify = () => {
    const nextAtt = attempts + 1;
    setAttempts(nextAtt);
    setTotalLevelAttempts((t) => t + 1);

    if (matchesInHand > 0) {
      soundFx.playWrongBuzzer();
      setValidationError('Hai ancora un fiammifero in mano! Posizionalo prima di verificare.');
      return;
    }
    if (movesCount === 0) {
      soundFx.playWrongBuzzer();
      setValidationError("Sposta almeno un fiammifero prima di verificare l'uguaglianza!");
      return;
    }

    if (checkEquationMath()) {
      soundFx.playVictoryFanfare();
      setIsSolved(true);
      setValidationError(null);
      if (isLegacySingle) {
        onSolveSuccess?.(nextAtt, seconds);
      } else {
        setClearedStages((prev) => prev.map((v, i) => (i === stageIdx ? true : v)));
        const existingCleared = clearedByLevelRef.current[levelNumber] ?? [];
        if (!existingCleared.includes(stageIdx)) {
          clearedByLevelRef.current[levelNumber] = [...existingCleared, stageIdx].sort((a, b) => a - b);
        }
        onStageSolved?.(levelNumber, stageIdx);
        if (stageIdx === STAGES_PER_LOGIC_LEVEL - 1) {
          setLevelFinished(true);
          const tot = totalLevelAttempts + 1;
          const stars = tot <= 10 ? 3 : tot <= 16 ? 2 : 1;
          onLevelComplete?.(levelNumber, STAGES_PER_LOGIC_LEVEL, stars);
          onSolveSuccess?.(Math.max(1, tot), seconds);
        }
      }
    } else {
      soundFx.playWrongBuzzer();
      setValidationError(
        evaluatedEquationText.includes('?')
          ? 'Una o più cifre non formano un numero valido da 0 a 9.'
          : `L'uguaglianza "${evaluatedEquationText}" non è matematicamente corretta.`
      );
    }
  };

  const handleNextStage = () => {
    soundFx.playClick();
    if (stageIdx < STAGES_PER_LOGIC_LEVEL - 1) {
      const nextIdx = stageIdx + 1;
      setStageIdx(nextIdx);
      loadLevel(buildMatchstickCampaignStage(levelNumber, nextIdx + 1), levelNumber, nextIdx);
      onLocationChange?.(levelNumber, nextIdx);
    } else if (levelNumber < LOGIC_LEVELS_PER_GAME) {
      handleSelectLevel(levelNumber + 1);
    }
  };

  void HANDCRAFTED_MATCHSTICK_LEVELS;

  if (isTriangleChain) {
    const startX = 35;
    const dx = 55;
    const yTop = 30;
    const yBottom = 115;
    const matchEdges: { id: number; x1: number; y1: number; x2: number; y2: number; isShared?: boolean }[] = [];
    let currentMatchId = 1;

    for (let t = 0; t < nTriangles; t++) {
      if (t === 0) {
        const v0 = { x: startX, y: yBottom };
        const v1 = { x: startX + dx, y: yTop };
        const v2 = { x: startX + 2 * dx, y: yBottom };
        matchEdges.push({ id: currentMatchId++, x1: v0.x, y1: v0.y, x2: v1.x, y2: v1.y });
        matchEdges.push({ id: currentMatchId++, x1: v0.x, y1: v0.y, x2: v2.x, y2: v2.y });
        matchEdges.push({ id: currentMatchId++, x1: v1.x, y1: v1.y, x2: v2.x, y2: v2.y, isShared: true });
      } else {
        const k = t;
        if (k % 2 === 1) {
          const vPrevTop = { x: startX + k * dx, y: yTop };
          const vNextTop = { x: startX + (k + 2) * dx, y: yTop };
          const vSharedBottom = { x: startX + (k + 1) * dx, y: yBottom };
          matchEdges.push({ id: currentMatchId++, x1: vPrevTop.x, y1: vPrevTop.y, x2: vNextTop.x, y2: vNextTop.y });
          matchEdges.push({
            id: currentMatchId++,
            x1: vNextTop.x,
            y1: vNextTop.y,
            x2: vSharedBottom.x,
            y2: vSharedBottom.y,
            isShared: t < nTriangles - 1,
          });
        } else {
          const vPrevBottom = { x: startX + k * dx, y: yBottom };
          const vNextBottom = { x: startX + (k + 2) * dx, y: yBottom };
          const vSharedTop = { x: startX + (k + 1) * dx, y: yTop };
          matchEdges.push({ id: currentMatchId++, x1: vPrevBottom.x, y1: vPrevBottom.y, x2: vNextBottom.x, y2: vNextBottom.y });
          matchEdges.push({
            id: currentMatchId++,
            x1: vSharedTop.x,
            y1: vSharedTop.y,
            x2: vNextBottom.x,
            y2: vNextBottom.y,
            isShared: t < nTriangles - 1,
          });
        }
      }
    }

    const svgWidth = Math.max(360, startX * 2 + (nTriangles + 1) * dx);
    return (
      <div className="w-full max-w-xl mx-auto p-4 bg-slate-950/90 rounded-2xl border border-amber-500/40 shadow-2xl space-y-3">
        <div className="text-center space-y-1">
          <span className="text-[11px] font-bold text-amber-400 uppercase tracking-widest flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Costruzione Geometrica con Fiammiferi</span>
          </span>
          <h4 className="text-xs sm:text-sm text-slate-200 font-semibold">
            Fila di <strong className="text-amber-300 font-bold">{nTriangles} triangoli adiacenti</strong>
          </h4>
        </div>
        <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">Selezionati: <strong className="text-amber-300">{highlightedMatches.length}</strong></span>
            <button type="button" onClick={() => setHighlightedMatches([])} className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-xs cursor-pointer">
              Azzera
            </button>
          </div>
          <div className="overflow-x-auto p-2 bg-slate-950 rounded-xl border border-slate-800 flex justify-center">
            <svg viewBox={`0 0 ${svgWidth} 150`} className="h-32 max-w-full select-none">
              {matchEdges.map((edge) => {
                const isSelected = highlightedMatches.includes(edge.id);
                return (
                  <g
                    key={edge.id}
                    onClick={() => {
                      if (isSolved) return;
                      soundFx.playClick();
                      setHighlightedMatches((p) => (p.includes(edge.id) ? p.filter((m) => m !== edge.id) : [...p, edge.id]));
                    }}
                    className="cursor-pointer"
                  >
                    <line x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke="transparent" strokeWidth="20" />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke={isSelected ? '#10b981' : edge.isShared ? '#f59e0b' : '#d97706'}
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
        {validationError && <div className="p-2 rounded bg-rose-950/60 text-xs text-rose-200">{validationError}</div>}
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="numeric"
            value={triangleAnswer}
            disabled={isSolved}
            onChange={(e) => setTriangleAnswer(e.target.value)}
            placeholder="Totale fiammiferi..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm"
          />
          <button
            type="button"
            disabled={isSolved}
            onClick={() => {
              const parsed = parseInt(triangleAnswer.trim(), 10);
              setAttempts((a) => a + 1);
              if (parsed === totalGeometricMatches) {
                soundFx.playVictoryFanfare();
                setIsSolved(true);
                onSolveSuccess?.(attempts + 1, seconds);
              } else {
                soundFx.playWrongBuzzer();
                setValidationError('Conteggio errato: 1° triangolo = 3, ogni triangolo seguente aggiunge 2.');
              }
            }}
            className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Verifica
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-2.5 text-slate-100 select-none">
      {!isLegacySingle && (
        <LogicLevelBar
          gameTitle={`Officina Segmentorum · ${currentLevel.nameItalian}`}
          territoryIndex={6}
          levelNumber={levelNumber}
          stageIndex={stageIdx}
          stagesClearedMask={clearedStages}
          clearedStagesByLevel={clearedByLevelRef.current}
          seconds={seconds}
          accentTone="amber"
          onSelectLevel={handleSelectLevel}
          onOpenTutorial={() => setShowTutorial(true)}
          onToggleHint={() => setHintMessage((prev) => (prev ? null : currentLevel.hintItalian))}
          onResetStage={handleReset}
          onGenerateRandom={() =>
            loadLevel(buildMatchstickCampaignStage(levelNumber, stageIdx + 1, Date.now()), levelNumber, stageIdx, true)
          }
        />
      )}

      {/* Status Row */}
      <div className="rounded-xl bg-slate-950 border border-amber-500/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Stato:</span>
          {dragState?.moved ? (
            <span className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-black">
              {dragState.hoverTarget
                ? 'Rilascia per inserire nella fessura!'
                : 'Trascina verso una fessura vuota'}
            </span>
          ) : matchesInHand > 0 ? (
            <span className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-black">
              1 fiammifero in mano · tocca una fessura spenta
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
              Trascina (o tocca) un fiammifero acceso fino al posto assegnato
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 font-mono-math">
          <span className="text-slate-400">
            Mosse: <strong className="text-amber-300">{movesCount}/{currentLevel.movesAllowed}</strong>
          </span>
          <span className="text-slate-400">
            Letta: <strong className="text-cyan-300">{evaluatedEquationText}</strong>
          </span>
        </div>
      </div>

      {/* Interactive Unified Drag-and-Drop Matchstick Board */}
      <div className="p-2.5 sm:p-4 bg-slate-950 rounded-2xl border border-amber-500/30 flex items-center justify-center overflow-x-auto overflow-y-visible">
        <svg
          ref={svgBoardRef}
          data-testid="matchstick-board"
          viewBox={`0 0 ${boardLayout.totalWidth} ${boardLayout.totalHeight}`}
          onPointerMove={handleBoardPointerMove}
          onPointerUp={handleBoardPointerUp}
          onPointerCancel={handleBoardPointerCancel}
          className="w-full max-w-3xl max-h-40 sm:max-h-48 touch-none select-none overflow-visible"
        >
          {/* Token Backing Cards */}
          {boardLayout.tokenBoxes.map((box) =>
            box.kind === 'digit' ? (
              <rect
                key={`box_${box.tokenIdx}`}
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx={10}
                fill="#0f172a"
                fillOpacity={0.85}
                stroke="#1e293b"
                strokeWidth={1.2}
              />
            ) : null
          )}

          {/* Slots */}
          {boardLayout.slots.map((slot) => {
            const isPresent = Boolean(tokens[slot.tokenIdx]?.segments[slot.segIdx]);
            const isDragOrigin =
              Boolean(dragState?.moved) &&
              dragState?.sourceTokenIdx === slot.tokenIdx &&
              dragState?.sourceSegIdx === slot.segIdx;
            const isHoverTarget =
              Boolean(dragState?.moved) &&
              dragState?.hoverTarget?.tokenIdx === slot.tokenIdx &&
              dragState?.hoverTarget?.segIdx === slot.segIdx;
            const isPickOrigin =
              pickedOrigin?.tokenIdx === slot.tokenIdx && pickedOrigin?.segIdx === slot.segIdx;
            const canDropHere = !isPresent && (Boolean(dragState?.moved) || matchesInHand > 0);
            const showLit = isPresent && !isDragOrigin;

            return (
              <g
                key={`slot_${slot.tokenIdx}_${slot.segIdx}`}
                data-match-token={slot.tokenIdx}
                data-match-seg={slot.segIdx}
                data-match-active={showLit ? 'true' : 'false'}
                onPointerDown={(e) => handleSlotPointerDown(e, slot)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSegmentClick(slot.tokenIdx, slot.segIdx);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`${showLit ? 'Prendi fiammifero' : 'Fessura vuota'} token ${slot.tokenIdx + 1} segmento ${slot.segIdx + 1}`}
                className={
                  isSolved || levelFinished
                    ? 'cursor-default outline-none'
                    : showLit
                    ? 'cursor-grab active:cursor-grabbing outline-none'
                    : canDropHere
                    ? 'cursor-pointer outline-none'
                    : 'cursor-default outline-none'
                }
              >
                <rect x={slot.hitX} y={slot.hitY} width={slot.hitW} height={slot.hitH} fill="transparent" />

                {isHoverTarget && (
                  <rect
                    x={slot.x - 2}
                    y={slot.y - 2}
                    width={slot.w + 4}
                    height={slot.h + 4}
                    rx={3}
                    fill="#f59e0b"
                    fillOpacity={0.25}
                    stroke="#fbbf24"
                    strokeWidth={1.6}
                  />
                )}

                <rect
                  x={slot.x}
                  y={slot.y}
                  width={slot.w}
                  height={slot.h}
                  rx={1.5}
                  fill={
                    showLit
                      ? '#d97706'
                      : isHoverTarget
                      ? '#f59e0b'
                      : isDragOrigin || isPickOrigin
                      ? '#451a03'
                      : '#1e293b'
                  }
                  stroke={
                    showLit
                      ? '#92400e'
                      : isHoverTarget
                      ? '#fde68a'
                      : canDropHere
                      ? '#64748b'
                      : isDragOrigin || isPickOrigin
                      ? '#f59e0b'
                      : '#334155'
                  }
                  strokeWidth={isHoverTarget ? 1.4 : canDropHere ? 1 : 0.7}
                  strokeDasharray={!showLit && (canDropHere || isDragOrigin || isPickOrigin) ? '3 2' : undefined}
                />

                {(showLit || isHoverTarget) && (
                  <circle
                    cx={slot.headCx}
                    cy={slot.headCy}
                    r={3.2}
                    fill={isHoverTarget ? '#f97316' : '#ef4444'}
                    opacity={isHoverTarget ? 0.9 : 1}
                  />
                )}
              </g>
            );
          })}

          {/* Floating Dragged Matchstick */}
          {dragState?.moved && (() => {
            const snappedSlot = dragState.hoverTarget
              ? boardLayout.slots.find(
                  (s) =>
                    s.tokenIdx === dragState.hoverTarget?.tokenIdx &&
                    s.segIdx === dragState.hoverTarget?.segIdx
                )
              : null;
            const orient = snappedSlot ? snappedSlot.orientation : dragState.orientation;
            const gx = snappedSlot ? snappedSlot.centerX : dragState.svgX;
            const gy = snappedSlot ? snappedSlot.centerY : dragState.svgY;
            const stickW = orient === 'H' ? 36 : 5;
            const stickH = orient === 'H' ? 5 : 36;
            const headX = orient === 'H' ? gx + 18 : gx;
            const headY = orient === 'H' ? gy : gy - 18;
            return (
              <g pointerEvents="none" opacity={snappedSlot ? 0.98 : 0.92}>
                {!snappedSlot && (
                  <ellipse cx={gx + 2} cy={gy + 6} rx={orient === 'H' ? 18 : 5} ry={4} fill="#000000" opacity={0.35} />
                )}
                <rect
                  x={gx - stickW / 2}
                  y={gy - stickH / 2}
                  width={stickW}
                  height={stickH}
                  rx={1.5}
                  fill="#f59e0b"
                  stroke="#fef3c7"
                  strokeWidth={0.9}
                />
                <circle cx={headX} cy={headY} r={3.6} fill="#ef4444" stroke="#fecaca" strokeWidth={0.6} />
              </g>
            );
          })()}
        </svg>
      </div>

      {hintMessage && (
        <div className="p-2.5 rounded-xl bg-amber-950/45 border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{hintMessage}</span>
          </div>
          <button type="button" onClick={() => setHintMessage(null)} className="text-amber-300 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {validationError && (
        <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/45 text-xs text-rose-200 flex items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
          <button type="button" onClick={() => setValidationError(null)} className="text-rose-300 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Footer Action Bar */}
      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-300">
          Obiettivo: sposta <strong className="text-amber-300">{currentLevel.movesAllowed}</strong>{' '}
          {currentLevel.movesAllowed === 1 ? 'fiammifero' : 'fiammiferi'} da{' '}
          <code className="text-amber-200 font-mono-math">{currentLevel.initialEquation}</code>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || isSolved}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Annulla</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isSolved}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Azzera</span>
          </button>
          <button
            type="button"
            onClick={handleVerify}
            disabled={isSolved}
            className={`px-4 py-2 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              isSolved ? 'bg-emerald-600 text-white' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {isSolved ? <Check className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
            <span>{isSolved ? 'Uguaglianza Esatta' : 'Verifica'}</span>
          </button>
        </div>
      </div>

      {isSolved && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-300">
                {levelFinished
                  ? `Livello ${levelNumber}/10 Completato!`
                  : `Prova ${stageIdx + 1}/${STAGES_PER_LOGIC_LEVEL} risolta! (${evaluatedEquationText})`}
              </div>
              <p className="text-slate-300">{currentLevel.ruleExplanationItalian}</p>
            </div>
          </div>
          {!isLegacySingle && (!levelFinished || levelNumber < LOGIC_LEVELS_PER_GAME) && (
            <button
              type="button"
              onClick={handleNextStage}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>
                {levelFinished ? `Passa al Livello ${levelNumber + 1}` : `Prossima Prova (${stageIdx + 2}/${STAGES_PER_LOGIC_LEVEL})`}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {showTutorial && (
        <div role="dialog" aria-modal="true" aria-label="Guida ai Fiammiferi" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90">
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-2xl p-5 shadow-2xl space-y-3 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2 font-bold text-sm text-amber-300">
                <BookOpen className="w-4 h-4" />
                <span>Guida ai Fiammiferi</span>
              </div>
              <button type="button" aria-label="Chiudi guida" onClick={() => setShowTutorial(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <p><strong>1. Trascina o Tocca:</strong> prendi un fiammifero acceso e trascinalo fino alla fessura spenta di destinazione (oppure toccalo per prenderlo e tocca la fessura per posarlo).</p>
              <p><strong>2. Trasformazioni:</strong> 6 ↔ 0 ↔ 9, 2 ↔ 3 ↔ 5, + ↔ -, 8 → 0/6/9.</p>
            </div>
            <button type="button" onClick={() => setShowTutorial(false)} className="w-full py-2 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">
              Ho capito
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
