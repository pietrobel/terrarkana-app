import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Scale,
  Trophy,
  Check,
  RotateCcw,
  Undo2,
  Lightbulb,
  BookOpen,
  X,
  ChevronRight,
  Plus,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { soundFx } from '../../core/sound.ts';
import { LOGIC_LEVELS_PER_GAME, STAGES_PER_LOGIC_LEVEL } from '../../games/campaignTypes.ts';
import { LogicLevelBar } from './LogicLevelBar.tsx';
import { LogicItemSvg } from '../art/FantasySvgArt.tsx';
import {
  BalanceItem,
  BalanceLevel,
  HANDCRAFTED_BALANCE_LEVELS,
  buildBalanceCampaignStage,
} from './balanceData.ts';

interface BalanceGameProps {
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
  itemA?: { name: string; emoji: string; weight: number };
  itemB?: { name: string; emoji: string; weight: number };
  total1?: number;
  total2?: number;
}

export const BalanceGame: React.FC<BalanceGameProps> = ({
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
  itemA,
  itemB,
  total1,
  total2,
}) => {
  const isLegacySingle = Boolean(itemA && itemB && total1 && total2);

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

  const [currentLevel, setCurrentLevel] = useState<BalanceLevel>(() => {
    if (isLegacySingle && itemA && itemB) {
      const targetW = itemA.weight;
      const p1 = Math.max(1, Math.floor(targetW / 2));
      const p2 = targetW - p1;
      const e1 = itemB.weight !== targetW ? itemB.weight : p1 + 3;
      const e2 = p1 + 2 !== targetW ? p1 + 2 : p1 + 4;
      const orderedWeights = [
        { id: 'leg_w1', name: `Peso ${p1} kg`, emoji: '🧱', weight: p1 },
        { id: 'leg_w2', name: `Peso ${e1} kg`, emoji: '🧱', weight: e1 },
        { id: 'leg_w3', name: `Peso ${p2} kg`, emoji: '🧱', weight: p2 },
        { id: 'leg_w4', name: `Peso ${e2} kg`, emoji: '🧱', weight: e2 },
      ].sort((a, b) => a.weight - b.weight);

      return {
        id: 'legacy_balance_level',
        nameItalian: 'La Bilancia di Mercatura',
        loreItalian: 'Deduci il peso misterioso dal quesito e bilancia i due piatti.',
        difficulty: 'Medio',
        leftPlateInitial: [
          { id: 'leg_a1', name: itemA.name, emoji: itemA.emoji, weight: targetW, isMystery: true },
        ],
        rightPlateInitial: [],
        availableWeights: orderedWeights,
        targetQuestion: {
          textItalian: `Equilibra 1 ${itemA.name} aggiungendo pesi sul piatto destro.`,
          mysteryItemId: 'leg_a1',
          expectedWeight: targetW,
        },
        ruleExplanationItalian: `1 ${itemA.name} pesa ${targetW} kg. Sommando ${p1} kg + ${p2} kg raggiungi la parità.`,
        hintItalian: `Determina il peso di ${itemA.name} dai dati e scegli due pesi dalla cassa.`,
      };
    }
    return buildBalanceCampaignStage(levelNumber, clampedStartStage + 1);
  });

  const restoreBalancePlates = useCallback(
    (lvl: BalanceLevel, lvlNum: number, sIdx: number): { right: BalanceItem[]; inv: BalanceItem[] } => {
      const baseRight = [...lvl.rightPlateInitial];
      const baseInv = [...lvl.availableWeights];
      if (isLegacySingle) return { right: baseRight, inv: baseInv };
      const raw = draftsCacheRef.current[`${lvlNum}:${sIdx}`];
      if (raw && typeof raw === 'object' && raw !== null) {
        const rightIds = (raw as { rightIds?: unknown }).rightIds;
        if (Array.isArray(rightIds)) {
          const picked: BalanceItem[] = [];
          const pickedSet = new Set<string>();
          for (const id of rightIds) {
            if (typeof id !== 'string' || pickedSet.has(id)) continue;
            const found = baseInv.find((w) => w.id === id);
            if (found) {
              picked.push(found);
              pickedSet.add(id);
            }
          }
          if (picked.length > 0) {
            return {
              right: [...baseRight, ...picked],
              inv: baseInv.filter((w) => !pickedSet.has(w.id)),
            };
          }
        }
      }
      return { right: baseRight, inv: baseInv };
    },
    [isLegacySingle]
  );

  const initialPlates = restoreBalancePlates(currentLevel, levelNumber, clampedStartStage);
  const [leftPlate, setLeftPlate] = useState<BalanceItem[]>(() => [...currentLevel.leftPlateInitial]);
  const [rightPlate, setRightPlate] = useState<BalanceItem[]>(() => initialPlates.right);
  const [inventoryWeights, setInventoryWeights] = useState<BalanceItem[]>(() => initialPlates.inv);
  const [history, setHistory] = useState<{ left: BalanceItem[]; right: BalanceItem[]; inv: BalanceItem[] }[]>([]);
  const [seconds, setSeconds] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(0);
  const [totalLevelAttempts, setTotalLevelAttempts] = useState<number>(0);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [levelFinished, setLevelFinished] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [dragWeight, setDragWeight] = useState<{
    item: BalanceItem;
    source: 'crate' | 'pan';
    pointerId: number;
    startX: number;
    startY: number;
    clientX: number;
    clientY: number;
    moved: boolean;
    overTarget: 'right-pan' | 'crate' | null;
  } | null>(null);

  const rightPanRef = useRef<HTMLDivElement | null>(null);
  const crateRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  const loadLevel = useCallback(
    (lvl: BalanceLevel, targetLvlNum = levelNumber, targetStageIdx = stageIdx, skipRestore = false) => {
      skipDraftSyncRef.current = true;
      setCurrentLevel(lvl);
      const restored = skipRestore
        ? { right: [...lvl.rightPlateInitial], inv: [...lvl.availableWeights] }
        : restoreBalancePlates(lvl, targetLvlNum, targetStageIdx);
      setLeftPlate([...lvl.leftPlateInitial]);
      setRightPlate(restored.right);
      setInventoryWeights(restored.inv);
      setHistory([]);
      setAttempts(0);
      setIsSolved(false);
      setHintMessage(null);
      setValidationError(null);
      setDragWeight(null);
    },
    [levelNumber, stageIdx, restoreBalancePlates]
  );

  const handleSelectLevel = (lvlNum: number) => {
    setLevelNumber(lvlNum);
    setStageIdx(0);
    setClearedStages(buildMaskForLevel(lvlNum));
    setLevelFinished(false);
    setTotalLevelAttempts(0);
    setSeconds(0);
    loadLevel(buildBalanceCampaignStage(lvlNum, 1), lvlNum, 0);
    onLocationChange?.(lvlNum, 0);
  };

  useEffect(() => {
    if (isLegacySingle) return;
    if (skipDraftSyncRef.current) {
      skipDraftSyncRef.current = false;
      return;
    }
    const key = `${levelNumber}:${stageIdx}`;
    const availableIds = new Set(currentLevel.availableWeights.map((w) => w.id));
    const rightIds = rightPlate.filter((item) => availableIds.has(item.id)).map((item) => item.id);
    if (isSolved || rightIds.length === 0) {
      delete draftsCacheRef.current[key];
      onStageDraftChange?.(levelNumber, stageIdx, null);
    } else {
      const payload = { rightIds };
      draftsCacheRef.current[key] = payload;
      onStageDraftChange?.(levelNumber, stageIdx, payload);
    }
  }, [rightPlate, currentLevel.availableWeights, isSolved, isLegacySingle, levelNumber, stageIdx, onStageDraftChange]);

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
    if (levelFinished || (isLegacySingle && isSolved)) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [levelFinished, isLegacySingle, isSolved]);

  const totalLeft = useMemo(() => leftPlate.reduce((sum, item) => sum + item.weight, 0), [leftPlate]);
  const totalRight = useMemo(() => rightPlate.reduce((sum, item) => sum + item.weight, 0), [rightPlate]);
  const weightDifference = totalLeft - totalRight;
  const tiltAngle = useMemo(() => {
    if (weightDifference === 0) return 0;
    return Math.max(-14, Math.min(14, -weightDifference * 1.8));
  }, [weightDifference]);

  const handleAddWeightToRight = useCallback(
    (item: BalanceItem) => {
      if (isSolved || levelFinished) return;
      soundFx.playClick();
      setHistory((prev) => [...prev, { left: [...leftPlate], right: [...rightPlate], inv: [...inventoryWeights] }]);
      setRightPlate((prev) => [...prev, item]);
      setInventoryWeights((prev) => prev.filter((w) => w.id !== item.id));
      setValidationError(null);
    },
    [isSolved, levelFinished, leftPlate, rightPlate, inventoryWeights]
  );

  const handleRemoveFromRight = useCallback(
    (item: BalanceItem) => {
      if (isSolved || (!item.id.startsWith('w_') && !item.id.startsWith('leg_'))) return;
      soundFx.playClick();
      setHistory((prev) => [...prev, { left: [...leftPlate], right: [...rightPlate], inv: [...inventoryWeights] }]);
      setRightPlate((prev) => prev.filter((w) => w.id !== item.id));
      setInventoryWeights((prev) => [...prev, item]);
      setValidationError(null);
    },
    [isSolved, leftPlate, rightPlate, inventoryWeights]
  );

  const hitTestBalanceZone = useCallback((clientX: number, clientY: number): 'right-pan' | 'crate' | null => {
    const pad = 22;
    const panEl = rightPanRef.current;
    if (panEl) {
      const r = panEl.getBoundingClientRect();
      if (clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad) {
        return 'right-pan';
      }
    }
    const crateEl = crateRef.current;
    if (crateEl) {
      const r = crateEl.getBoundingClientRect();
      if (clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad) {
        return 'crate';
      }
    }
    return null;
  }, []);

  useEffect(() => {
    if (!dragWeight) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== dragWeight.pointerId) return;
      const dist = Math.hypot(e.clientX - dragWeight.startX, e.clientY - dragWeight.startY);
      const moved = dragWeight.moved || dist >= 6;
      if (moved) suppressClickRef.current = true;
      const overTarget = moved ? hitTestBalanceZone(e.clientX, e.clientY) : null;
      setDragWeight((prev) =>
        prev && prev.pointerId === e.pointerId
          ? { ...prev, clientX: e.clientX, clientY: e.clientY, moved, overTarget }
          : prev
      );
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== dragWeight.pointerId) return;
      const overTarget = dragWeight.moved ? hitTestBalanceZone(e.clientX, e.clientY) : null;
      const snapshot = dragWeight;
      setDragWeight(null);
      if (!snapshot.moved) return;

      if (snapshot.source === 'crate' && overTarget === 'right-pan') {
        handleAddWeightToRight(snapshot.item);
      } else if (snapshot.source === 'pan' && overTarget !== 'right-pan') {
        handleRemoveFromRight(snapshot.item);
      }
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };

    const onCancel = (e: PointerEvent) => {
      if (e.pointerId !== dragWeight.pointerId) return;
      setDragWeight(null);
      suppressClickRef.current = false;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [dragWeight, hitTestBalanceZone, handleAddWeightToRight, handleRemoveFromRight]);

  const startWeightDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    item: BalanceItem,
    source: 'crate' | 'pan'
  ) => {
    if (isSolved || levelFinished) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    setDragWeight({
      item,
      source,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      moved: false,
      overTarget: null,
    });
  };

  const handleUndo = () => {
    if (history.length === 0 || isSolved) return;
    soundFx.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, h.length - 1));
    setLeftPlate(prev.left);
    setRightPlate(prev.right);
    setInventoryWeights(prev.inv);
    setValidationError(null);
  };

  const handleReset = () => {
    soundFx.playClick();
    setHistory((prev) => [...prev, { left: [...leftPlate], right: [...rightPlate], inv: [...inventoryWeights] }]);
    setLeftPlate([...currentLevel.leftPlateInitial]);
    setRightPlate([...currentLevel.rightPlateInitial]);
    setInventoryWeights([...currentLevel.availableWeights]);
    setHintMessage(null);
    setValidationError(null);
  };

  const handleVerify = () => {
    const nextAtt = attempts + 1;
    setAttempts(nextAtt);
    setTotalLevelAttempts((t) => t + 1);

    if (totalLeft === totalRight) {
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
      const diff = Math.abs(totalLeft - totalRight);
      setValidationError(
        totalLeft > totalRight
          ? `La bilancia pende a sinistra di ${diff} kg: aggiungi altri ${diff} kg a destra.`
          : `La bilancia pende a destra di ${diff} kg: togli ${diff} kg dal piatto destro.`
      );
    }
  };

  const handleNextStage = () => {
    soundFx.playClick();
    if (stageIdx < STAGES_PER_LOGIC_LEVEL - 1) {
      const nextIdx = stageIdx + 1;
      setStageIdx(nextIdx);
      loadLevel(buildBalanceCampaignStage(levelNumber, nextIdx + 1), levelNumber, nextIdx);
      onLocationChange?.(levelNumber, nextIdx);
    } else if (levelNumber < LOGIC_LEVELS_PER_GAME) {
      handleSelectLevel(levelNumber + 1);
    }
  };

  void HANDCRAFTED_BALANCE_LEVELS;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-2.5 text-slate-100 select-none">
      {!isLegacySingle && (
        <LogicLevelBar
          gameTitle={`Libra Mercatoris · ${currentLevel.nameItalian}`}
          territoryIndex={4}
          levelNumber={levelNumber}
          stageIndex={stageIdx}
          stagesClearedMask={clearedStages}
          clearedStagesByLevel={clearedByLevelRef.current}
          seconds={seconds}
          accentTone="cyan"
          onSelectLevel={handleSelectLevel}
          onOpenTutorial={() => setShowTutorial(true)}
          onToggleHint={() =>
            setHintMessage((prev) => (prev ? null : currentLevel.hintItalian))
          }
          onResetStage={handleReset}
          onGenerateRandom={() =>
            loadLevel(buildBalanceCampaignStage(levelNumber, stageIdx + 1, Date.now()), levelNumber, stageIdx, true)
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left: Interactive Beam Balance */}
        <div className="lg:col-span-7 rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800">
            <span className="font-mono-math font-bold text-sky-300">Sx: {totalLeft} kg</span>
            <span
              className={`px-2 py-0.5 rounded font-bold text-[11px] flex items-center gap-1 ${
                weightDifference === 0
                  ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
              }`}
            >
              {weightDifference === 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Equilibrio Perfetto (0°)</span>
                </>
              ) : weightDifference > 0 ? (
                <span>Pende a Sinistra (-{weightDifference} kg)</span>
              ) : (
                <span>Pende a Destra (+{Math.abs(weightDifference)} kg)</span>
              )}
            </span>
            <span className="font-mono-math font-bold text-amber-300">Dx: {totalRight} kg</span>
          </div>

          {/* Beam Apparatus */}
          <div className="relative w-full min-h-[14rem] py-2 flex items-center justify-center overflow-visible">
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
              <div className="relative w-10 h-10 rounded-full bg-slate-900 border-2 border-amber-500/60 flex items-center justify-center -mb-1 z-20">
                <div
                  className="w-1 h-4 bg-amber-400 rounded-full origin-bottom transition-transform duration-500"
                  style={{ transform: `rotate(${tiltAngle * 1.5}deg)` }}
                />
              </div>
              <div className="w-3 h-24 bg-gradient-to-b from-amber-600 to-slate-900 rounded-t" />
              <div className="w-28 h-3 bg-slate-800 rounded border border-amber-500/40" />
            </div>

            <div
              className="absolute top-8 left-1/2 w-[78%] h-3 transition-transform duration-500 origin-center z-10"
              style={{ transform: `translateX(-50%) rotate(${tiltAngle}deg)` }}
            >
              <div className="w-full h-2.5 bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 rounded-full border border-amber-300" />

              {/* Left Pan */}
              <div
                className="absolute -left-2 top-2 flex flex-col items-center transition-transform duration-500 origin-top"
                style={{ transform: `rotate(${-tiltAngle}deg)` }}
              >
                <div className="w-px h-8 bg-amber-400/60" />
                <div className="w-28 min-h-[44px] bg-slate-900 border-b-4 border-x border-amber-500/70 rounded-b-xl p-1 flex flex-wrap items-center justify-center gap-1">
                  {leftPlate.map((item) => (
                    <div key={item.id} className="flex flex-col items-center px-1 py-0.5 rounded bg-slate-950 border border-slate-700">
                      <LogicItemSvg kind={item.name || item.emoji} className="w-5 h-5" />
                      <span className="text-[9px] font-mono-math font-bold text-sky-300">
                        {item.isMystery ? '?' : `${item.weight}kg`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Pan */}
              <div
                className="absolute -right-2 top-2 flex flex-col items-center transition-transform duration-500 origin-top"
                style={{ transform: `rotate(${-tiltAngle}deg)` }}
              >
                <div className="w-px h-8 bg-amber-400/60" />
                <div
                  ref={rightPanRef}
                  data-balance-drop="right-pan"
                  className={`w-28 min-h-[44px] bg-slate-900 border-b-4 border-x rounded-b-xl p-1 flex flex-wrap items-center justify-center gap-1 transition-all ${
                    dragWeight?.moved && dragWeight.overTarget === 'right-pan'
                      ? 'border-cyan-400 bg-cyan-950/50 ring-2 ring-cyan-400/60 scale-105'
                      : dragWeight?.moved && dragWeight.source === 'crate'
                      ? 'border-amber-400 ring-1 ring-amber-400/40'
                      : 'border-amber-500/70'
                  }`}
                >
                  {rightPlate.length === 0 ? (
                    <span className="text-[9px] text-slate-400 py-2">
                      {dragWeight?.moved && dragWeight.source === 'crate' ? 'Rilascia qui' : 'Vuoto'}
                    </span>
                  ) : (
                    rightPlate.map((item) => {
                      const removable = item.id.startsWith('w_') || item.id.startsWith('leg_');
                      const isDraggingThis = dragWeight?.moved && dragWeight.item.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isSolved || !removable}
                          onPointerDown={(e) => {
                            if (removable) startWeightDrag(e, item, 'pan');
                          }}
                          onClick={() => {
                            if (suppressClickRef.current) return;
                            handleRemoveFromRight(item);
                          }}
                          className={`touch-none flex flex-col items-center px-1 py-0.5 rounded bg-slate-950 border border-slate-700 transition-opacity ${
                            removable ? 'hover:border-rose-400 cursor-grab active:cursor-grabbing' : 'opacity-90'
                          } ${isDraggingThis ? 'opacity-30' : ''}`}
                        >
                          <LogicItemSvg kind={item.name || item.emoji} className="w-5 h-5" />
                          <span className="text-[9px] font-mono-math font-bold text-amber-300">
                            {item.weight}kg
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {hintMessage && (
            <div className="p-2 rounded-lg bg-sky-950/45 border border-sky-500/40 text-xs text-sky-200 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{hintMessage}</span>
              </div>
              <button type="button" onClick={() => setHintMessage(null)} className="text-sky-300 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {validationError && (
            <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/45 text-xs text-rose-200 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
              <button type="button" onClick={() => setValidationError(null)} className="text-rose-300 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isSolved && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/60 space-y-2">
              <div className="flex items-start gap-2 text-xs">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-emerald-300">
                    {levelFinished
                      ? `Livello ${levelNumber}/10 Completato!`
                      : `Pesata ${stageIdx + 1}/${STAGES_PER_LOGIC_LEVEL} in equilibrio!`}
                  </div>
                  <p className="text-slate-300">{currentLevel.ruleExplanationItalian}</p>
                </div>
              </div>
              {!isLegacySingle && (!levelFinished || levelNumber < LOGIC_LEVELS_PER_GAME) && (
                <button
                  type="button"
                  onClick={handleNextStage}
                  className="w-full py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {levelFinished
                      ? `Passa al Livello ${levelNumber + 1}`
                      : `Prossima Pesata (${stageIdx + 2}/${STAGES_PER_LOGIC_LEVEL})`}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Weights Inventory + Verify */}
        <div
          ref={crateRef}
          data-balance-drop="crate"
          className={`lg:col-span-5 rounded-xl bg-slate-950 border p-3.5 flex flex-col justify-between gap-3 transition-all ${
            dragWeight?.moved && dragWeight.source === 'pan' && dragWeight.overTarget === 'crate'
              ? 'border-amber-400 ring-2 ring-amber-400/40'
              : 'border-slate-800'
          }`}
        >
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-cyan-400">
              Cassa dei Pesi (trascina sul piatto o tocca)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {inventoryWeights.map((w) => {
                const isDraggingThis = dragWeight?.moved && dragWeight.item.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={isSolved}
                    data-balance-weight={w.id}
                    onPointerDown={(e) => startWeightDrag(e, w, 'crate')}
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      handleAddWeightToRight(w);
                    }}
                    className={`touch-none p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing transition-opacity ${
                      isDraggingThis ? 'opacity-30' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 pointer-events-none">
                      <LogicItemSvg kind="peso" className="w-5 h-5" />
                      <span className="font-mono-math font-bold text-xs text-cyan-300">+{w.weight} kg</span>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-cyan-400 pointer-events-none" />
                  </button>
                );
              })}
            </div>
            {inventoryWeights.length === 0 && (
              <p className="text-[11px] text-slate-400">
                Tutti i pesi sono sul piatto destro; trascinane o cliccane uno per rimuoverlo.
              </p>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <p className="text-xs text-slate-300">{currentLevel.targetQuestion.textItalian}</p>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0 || isSolved}
                className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Annulla</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isSolved}
                className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-40 flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Azzera</span>
              </button>
            </div>

            {!isSolved ? (
              <button
                type="button"
                onClick={handleVerify}
                className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>Verifica Equilibrio</span>
              </button>
            ) : (
              <div className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                <Check className="w-4 h-4" />
                <span>Equilibrio Perfetto</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {showTutorial && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Guida alla Bilancia"
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-slate-900 border border-cyan-500/40 rounded-2xl p-5 shadow-2xl space-y-3 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                <BookOpen className="w-4 h-4" />
                <span>Meccanica della Bilancia</span>
              </div>
              <button
                type="button"
                aria-label="Chiudi guida"
                onClick={() => setShowTutorial(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <p><strong>1. Equilibrio a 0°:</strong> l’ago si allinea al centro quando il peso totale sinistro eguaglia quello destro.</p>
              <p><strong>2. Trascina o clicca:</strong> prendi i pesi dalla cassa e trascinali sul piatto destro (oppure toccali); puoi trascinarli fuori dal piatto per toglierli.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowTutorial(false)}
              className="w-full py-2 rounded-lg bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Torna alla Bilancia
            </button>
          </div>
        </div>
      )}

      {dragWeight?.moved && (
        <div
          className="fixed left-0 top-0 pointer-events-none z-50 px-3 py-1.5 rounded-xl bg-slate-900/95 border-2 border-cyan-400 shadow-2xl flex items-center gap-1.5 text-xs font-mono-math font-bold text-cyan-200"
          style={{
            transform: `translate3d(${dragWeight.clientX}px, ${dragWeight.clientY}px, 0) translate(-50%, -50%) scale(1.06)`,
          }}
        >
          <LogicItemSvg kind="peso" className="w-5 h-5" />
          <span>{dragWeight.item.weight} kg</span>
        </div>
      )}
    </div>
  );
};
