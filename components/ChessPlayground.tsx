"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  Copy,
  FlipVertical2,
  Lightbulb,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Undo2,
} from "lucide-react";
import {
  CHESS_SCENARIOS,
  evaluateUserMoveOpening,
  pickBookBotReply,
  type BotOpeningStyle,
  type ChessRepertoire,
  type ChessSide,
  type OpeningScenario,
} from "@/lib/chess-openings";
import {
  ChessEngineClient,
  classifyCpLoss,
  selectCalibratedUciMove,
  uciToMoveObj,
  type BotEloLevel,
  type EngineAnalysisResult,
  type MoveQualityGrade,
} from "@/lib/chess-engine";

export type PlaygroundMode = "drill" | "sparring";

export interface ChessPlaygroundProps {
  initialMode?: PlaygroundMode;
  initialSide?: ChessSide;
  initialRepertoire?: ChessRepertoire;
  initialScenarioId?: string;
  initialBotElo?: BotEloLevel;
  lockLabMode?: boolean;
  onSessionSummaryChange?: (summary: string) => void;
  onSubmitToCoach?: (summary: string) => void;
}

interface MoveLogEntry {
  ply: number;
  actor: "user" | "bot";
  san: string;
  from: string;
  to: string;
  grade?: MoveQualityGrade;
  cpLoss?: number;
  bestMoveSan?: string;
  note: string;
}

interface BaselineEval {
  fen: string;
  evalCp: number;
  bestUci: string;
}

function getRepertoireOptions(side: ChessSide): Array<{ id: ChessRepertoire; label: string }> {
  if (side === "white") {
    return [
      { id: "danish", label: "Danish Gambit (1. e4 e5 2. d4 exd4 3. c3)" },
      { id: "scotch", label: "Scotch Gambit (1. e4 e5 2. Nf3 Nc6 3. d4)" },
    ];
  }
  return [
    { id: "caro-kann", label: "Caro-Kann Defense (1. e4 c6)" },
    { id: "slav-d4", label: "Slav Bridge vs 1. d4 (1. d4 d5 2. c4 c6)" },
  ];
}

function gradeBadgeClass(grade?: MoveQualityGrade): string {
  switch (grade) {
    case "Teori":
    case "Bagus":
      return "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]";
    case "Kurang Tepat":
      return "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]";
    case "Kesalahan":
    case "Blunder":
      return "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]";
    default:
      return "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]";
  }
}

function formatEvalLabel(evalCp: number, mate: number | null): string {
  if (mate !== null) {
    return mate > 0 ? `M${mate}` : `-M${Math.abs(mate)}`;
  }
  const pawns = evalCp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

function computeWhiteBarPct(evalCp: number, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 96 : 4;
  const clamped = Math.max(-700, Math.min(700, evalCp));
  return Math.round(50 + (clamped / 700) * 44);
}

function uciToSanOnFen(fen: string, uci: string): string | null {
  const mv = uciToMoveObj(uci);
  if (!mv) return null;
  try {
    const g = new Chess(fen);
    const res = g.move(mv);
    return res ? res.san : null;
  } catch {
    return null;
  }
}

export function ChessPlayground({
  initialMode = "drill",
  initialSide = "white",
  initialRepertoire,
  initialScenarioId,
  initialBotElo = 1000,
  lockLabMode = false,
  onSessionSummaryChange,
  onSubmitToCoach,
}: ChessPlaygroundProps) {
  const [mode, setMode] = useState<PlaygroundMode>(initialMode);
  const [userSide, setUserSide] = useState<ChessSide>(initialSide);
  const [repertoire, setRepertoire] = useState<ChessRepertoire>(
    initialRepertoire || (initialSide === "white" ? "danish" : "caro-kann")
  );
  const [openingStyle, setOpeningStyle] = useState<BotOpeningStyle>("varied");
  const [botElo, setBotElo] = useState<BotEloLevel>(initialBotElo);
  const [boardOrientation, setBoardOrientation] = useState<ChessSide>(initialSide);

  // Drill state
  const filteredScenarios = useMemo(
    () => CHESS_SCENARIOS.filter((s) => s.side === userSide),
    [userSide]
  );
  const [scenarioId, setScenarioId] = useState<string>(
    initialScenarioId ||
      CHESS_SCENARIOS.find((s) => s.side === initialSide)?.id ||
      CHESS_SCENARIOS[0].id
  );
  const activeScenario: OpeningScenario = useMemo(
    () =>
      CHESS_SCENARIOS.find((s) => s.id === scenarioId) ||
      filteredScenarios[0] ||
      CHESS_SCENARIOS[0],
    [scenarioId, filteredScenarios]
  );
  const [drillStepIdx, setDrillStepIdx] = useState(0);
  const [drillCompletedIds, setDrillCompletedIds] = useState<string[]>([]);
  const [drillFeedback, setDrillFeedback] = useState<{
    tone: "sage" | "amber" | "coral" | "info";
    title: string;
    detail: string;
  } | null>(null);
  const [showDrillHintArrow, setShowDrillHintArrow] = useState(false);

  // Board / Game state
  const [fen, setFen] = useState<string>(() => new Chess().fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMoveSquares, setLastMoveSquares] = useState<{ from: string; to: string } | null>(null);
  const [hintArrow, setHintArrow] = useState<{ from: string; to: string; color: string } | null>(
    null
  );
  const [moveLog, setMoveLog] = useState<MoveLogEntry[]>([]);

  // Sparring engine state
  const engineRef = useRef<ChessEngineClient | null>(null);
  const sessionSeqRef = useRef(0);
  const [botThinking, setBotThinking] = useState(false);
  const [engineEvalCp, setEngineEvalCp] = useState(20);
  const [engineMate, setEngineMate] = useState<number | null>(null);
  const [engineSource, setEngineSource] = useState<"wasm" | "remote" | "fallback" | "book">("book");
  const baselineRef = useRef<BaselineEval | null>(null);
  const [sparringFeedback, setSparringFeedback] = useState<{
    tone: "sage" | "amber" | "coral" | "info";
    headline: string;
    detail: string;
  } | null>(null);
  const [copiedPgn, setCopiedPgn] = useState(false);

  // Lazily create Web Worker engine client on mount & terminate on unmount
  useEffect(() => {
    engineRef.current = new ChessEngineClient();
    return () => {
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  // Keep scenario & repertoire synchronized when switching side
  const handleSelectSide = useCallback(
    (nextSide: ChessSide) => {
      sessionSeqRef.current += 1;
      setUserSide(nextSide);
      setBoardOrientation(nextSide);
      setRepertoire(nextSide === "white" ? "danish" : "caro-kann");
      const firstScenario = CHESS_SCENARIOS.find((s) => s.side === nextSide);
      if (firstScenario) setScenarioId(firstScenario.id);
      setDrillStepIdx(0);
      setDrillFeedback(null);
      setShowDrillHintArrow(false);
      setFen(new Chess().fen());
      setSelectedSquare(null);
      setLastMoveSquares(null);
      setHintArrow(null);
      setMoveLog([]);
      setSparringFeedback(null);
      setBotThinking(false);
      baselineRef.current = null;
    },
    []
  );

  const resetBoard = useCallback(
    (nextMode: PlaygroundMode = mode, nextScenarioId?: string) => {
      sessionSeqRef.current += 1;
      const g = new Chess();
      setFen(g.fen());
      setSelectedSquare(null);
      setLastMoveSquares(null);
      setHintArrow(null);
      setMoveLog([]);
      setBotThinking(false);
      setEngineEvalCp(20);
      setEngineMate(null);
      setEngineSource("book");
      baselineRef.current = null;
      setSparringFeedback(null);
      if (nextScenarioId) setScenarioId(nextScenarioId);
      setDrillStepIdx(0);
      setDrillFeedback(null);
      setShowDrillHintArrow(false);
      setMode(nextMode);
    },
    [mode]
  );

  const game = useMemo(() => new Chess(fen), [fen]);
  const isGameOver = game.isGameOver();
  const userTurnCode = userSide === "white" ? "w" : "b";
  const isUserTurn = !isGameOver && game.turn() === userTurnCode;

  // Compute Drill expected arrow when user asks for hint
  const drillExpectedArrow = useMemo(() => {
    if (mode !== "drill" || !showDrillHintArrow) return null;
    const step = activeScenario.steps[drillStepIdx];
    if (!step || step.actor !== "user") return null;
    try {
      const g = new Chess(fen);
      const mv = g.move(step.san);
      if (mv) return { from: mv.from, to: mv.to, color: "rgba(132, 186, 150, 0.85)" };
    } catch {
      return null;
    }
    return null;
  }, [mode, showDrillHintArrow, activeScenario, drillStepIdx, fen]);

  // Auto-play bot steps in Drill mode
  useEffect(() => {
    if (mode !== "drill") return;
    const step = activeScenario.steps[drillStepIdx];
    if (!step || step.actor !== "bot") return;

    const seq = sessionSeqRef.current;
    const timer = window.setTimeout(() => {
      if (seq !== sessionSeqRef.current) return;
      try {
        const g = new Chess(fen);
        const res = g.move(step.san);
        if (!res) return;
        setFen(g.fen());
        setLastMoveSquares({ from: res.from, to: res.to });
        setHintArrow(null);
        setShowDrillHintArrow(false);
        setMoveLog((prev) => [
          ...prev,
          {
            ply: prev.length + 1,
            actor: "bot",
            san: res.san,
            from: res.from,
            to: res.to,
            note: step.note,
          },
        ]);
        setDrillFeedback({
          tone: "info",
          title: `Musuh gerak ${res.san}`,
          detail: step.note,
        });
        setDrillStepIdx((idx) => idx + 1);
      } catch {
        // ignore invalid transition
      }
    }, 340);

    return () => window.clearTimeout(timer);
  }, [mode, activeScenario, drillStepIdx, fen]);

  // Run background baseline analysis when it becomes user's turn in Sparring mode
  const refreshBaseline = useCallback(async (targetFen: string, seq: number) => {
    if (!engineRef.current) return;
    const res = await engineRef.current.analyze(targetFen, { depth: 8, multiPv: 1, skillLevel: 20 });
    if (seq !== sessionSeqRef.current) return;
    baselineRef.current = {
      fen: targetFen,
      evalCp: res.evalCp,
      bestUci: res.bestMove,
    };
    setEngineEvalCp(res.evalCp);
    setEngineMate(res.mate);
    if (res.source !== "fallback") setEngineSource(res.source);
  }, []);

  // Trigger Bot move in Sparring mode whenever it's bot's turn
  const executeBotSparringTurn = useCallback(
    async (currentFen: string, plyCount: number, seq: number) => {
      const checkGame = new Chess(currentFen);
      if (checkGame.isGameOver()) return;
      const botTurnCode = userSide === "white" ? "b" : "w";
      if (checkGame.turn() !== botTurnCode) return;

      setBotThinking(true);
      try {
        const moveNumber = Math.floor(plyCount / 2) + 1;
        // 1. Prefer curated opening book in the first ~6 moves so user practices actual target lines
        const bookReply =
          plyCount < 12
            ? pickBookBotReply({
                fen: currentFen,
                repertoire,
                style: openingStyle,
                moveNumber,
              })
            : null;

        let chosenMove: { from: string; to: string; promotion?: string } | string | null = null;
        let note = "";
        let sourceLabel: "wasm" | "remote" | "fallback" | "book" = "book";

        if (bookReply) {
          chosenMove = bookReply.san;
          note = bookReply.note;
          await new Promise((r) => window.setTimeout(r, 260));
        } else if (engineRef.current) {
          const depth = botElo === 800 ? 5 : botElo === 1000 ? 7 : 9;
          const analysis = await engineRef.current.analyze(currentFen, {
            depth,
            multiPv: 4,
            skillLevel: 0,
          });
          if (seq !== sessionSeqRef.current) return;

          const pickedUci =
            selectCalibratedUciMove(analysis.lines, botTurnCode, botElo) || analysis.bestMove;
          chosenMove = uciToMoveObj(pickedUci) || pickedUci;
          sourceLabel = analysis.source;
          note = `Bot (${botElo} Elo) memilih langkah sesuai eval ${formatEvalLabel(
            analysis.evalCp,
            analysis.mate
          )}.`;
        }

        if (seq !== sessionSeqRef.current) return;
        const g = new Chess(currentFen);
        let moveRes = null;
        try {
          if (chosenMove) moveRes = g.move(chosenMove);
        } catch {
          moveRes = null;
        }
        if (!moveRes) {
          const legal = g.moves({ verbose: true });
          if (legal.length === 0) return;
          moveRes = g.move(legal[0]);
          note = "Langkah cadangan bot.";
        }

        const nextFen = g.fen();
        setFen(nextFen);
        setLastMoveSquares({ from: moveRes.from, to: moveRes.to });
        setEngineSource(sourceLabel);
        setMoveLog((prev) => [
          ...prev,
          {
            ply: prev.length + 1,
            actor: "bot",
            san: moveRes.san,
            from: moveRes.from,
            to: moveRes.to,
            note,
          },
        ]);

        if (!g.isGameOver()) {
          void refreshBaseline(nextFen, seq);
        }
      } finally {
        if (seq === sessionSeqRef.current) {
          setBotThinking(false);
        }
      }
    },
    [userSide, repertoire, openingStyle, botElo, refreshBaseline]
  );

  // When sparring starts and user chose Black, bot (White) opens automatically!
  useEffect(() => {
    if (mode !== "sparring") return;
    const g = new Chess(fen);
    if (g.history().length === 0 && moveLog.length === 0) {
      if (userSide === "black") {
        void executeBotSparringTurn(fen, 0, sessionSeqRef.current);
      } else {
        void refreshBaseline(fen, sessionSeqRef.current);
      }
    }
  }, [mode, fen, moveLog.length, userSide, executeBotSparringTurn, refreshBaseline]);

  // Handle user attempting a move (from drag-drop or click-to-move)
  const attemptUserMove = useCallback(
    async (sourceSquare: string, targetSquare: string): Promise<boolean> => {
      if (botThinking || isGameOver) return false;

      if (mode === "drill") {
        const expected = activeScenario.steps[drillStepIdx];
        if (!expected || expected.actor !== "user") return false;

        const g = new Chess(fen);
        let moveRes = null;
        try {
          moveRes = g.move({
            from: sourceSquare,
            to: targetSquare,
            promotion: "q",
          });
        } catch {
          return false;
        }
        if (!moveRes) return false;

        const acceptedSans = [expected.san, ...(expected.altSan || [])];
        if (acceptedSans.includes(moveRes.san)) {
          const nextIdx = drillStepIdx + 1;
          const finished = nextIdx >= activeScenario.steps.length;
          setFen(g.fen());
          setLastMoveSquares({ from: moveRes.from, to: moveRes.to });
          setSelectedSquare(null);
          setHintArrow(null);
          setShowDrillHintArrow(false);
          setMoveLog((prev) => [
            ...prev,
            {
              ply: prev.length + 1,
              actor: "user",
              san: moveRes.san,
              from: moveRes.from,
              to: moveRes.to,
              grade: "Teori",
              note: expected.note,
            },
          ]);

          if (finished) {
            setDrillCompletedIds((prev) =>
              prev.includes(activeScenario.id) ? prev : [...prev, activeScenario.id]
            );
            setDrillFeedback({
              tone: "sage",
              title: `Skenario "${activeScenario.title}" Tuntas!`,
              detail: `${expected.note} Semua cabang kunci sudah kamu eksekusi dengan tepat.`,
            });
          } else {
            setDrillFeedback({
              tone: "sage",
              title: `Tepat: ${moveRes.san}`,
              detail: expected.note,
            });
          }
          setDrillStepIdx(nextIdx);
          return true;
        }

        // Legal move, but off-script for this drill scenario
        setSelectedSquare(null);
        setDrillFeedback({
          tone: "amber",
          title: `${moveRes.san} bukan target cabang ini`,
          detail: `Untuk skenario "${activeScenario.title}", langkah yang dicari adalah ${expected.san}. Tekan "Hint Panah" jika butuh petunjuk visual.`,
        });
        return false;
      }

      // SPARRING MODE
      if (!isUserTurn) return false;
      const g = new Chess(fen);
      let moveRes = null;
      try {
        moveRes = g.move({
          from: sourceSquare,
          to: targetSquare,
          promotion: "q",
        });
      } catch {
        return false;
      }
      if (!moveRes) return false;

      const seq = sessionSeqRef.current;
      const fenBefore = fen;
      const fenAfter = g.fen();
      const plyIdx = moveLog.length + 1;

      setFen(fenAfter);
      setLastMoveSquares({ from: moveRes.from, to: moveRes.to });
      setSelectedSquare(null);
      setHintArrow(null);

      // Instant opening book & principle grading
      const openingFeedback = evaluateUserMoveOpening({
        fenBefore,
        sanPlayed: moveRes.san,
        userSide,
        repertoire,
        plyCountBefore: moveLog.length,
      });

      const optimisticGrade: MoveQualityGrade =
        openingFeedback.quality === "theory"
          ? "Teori"
          : openingFeedback.quality === "principle-warning"
            ? "Kurang Tepat"
            : "Bagus";

      setSparringFeedback({
        tone:
          openingFeedback.quality === "theory"
            ? "sage"
            : openingFeedback.quality === "principle-warning"
              ? "amber"
              : "info",
        headline: openingFeedback.headline,
        detail: openingFeedback.detail,
      });

      setMoveLog((prev) => [
        ...prev,
        {
          ply: plyIdx,
          actor: "user",
          san: moveRes.san,
          from: moveRes.from,
          to: moveRes.to,
          grade: optimisticGrade,
          note: openingFeedback.detail,
        },
      ]);

      // Asynchronous Stockfish accuracy audit for this move
      if (engineRef.current) {
        const baseline = baselineRef.current;
        const afterAnalysis: EngineAnalysisResult = await engineRef.current.analyze(fenAfter, {
          depth: 8,
          multiPv: 1,
          skillLevel: 20,
        });
        if (seq !== sessionSeqRef.current) return true;

        setEngineEvalCp(afterAnalysis.evalCp);
        setEngineMate(afterAnalysis.mate);

        if (baseline && baseline.fen === fenBefore) {
          const cpLoss =
            userSide === "white"
              ? Math.max(0, baseline.evalCp - afterAnalysis.evalCp)
              : Math.max(0, afterAnalysis.evalCp - baseline.evalCp);

          const finalGrade = classifyCpLoss(cpLoss, openingFeedback.inBook);
          const bestSan = uciToSanOnFen(fenBefore, baseline.bestUci) || undefined;
          const bestObj = uciToMoveObj(baseline.bestUci);

          if (!openingFeedback.inBook && (finalGrade === "Kurang Tepat" || finalGrade === "Kesalahan" || finalGrade === "Blunder")) {
            setSparringFeedback({
              tone: finalGrade === "Blunder" || finalGrade === "Kesalahan" ? "coral" : "amber",
              headline: `${finalGrade} (${moveRes.san}, -${(cpLoss / 100).toFixed(1)} pion)`,
              detail: bestSan
                ? `Engine menyarankan ${bestSan} di posisi tadi. Cek panah hijau/amber atau teruskan untuk melihat respon bot.`
                : openingFeedback.detail,
            });
            if (bestObj) {
              setHintArrow({
                from: bestObj.from,
                to: bestObj.to,
                color: "rgba(218, 165, 62, 0.85)",
              });
            }
          }

          setMoveLog((prev) =>
            prev.map((item) =>
              item.ply === plyIdx
                ? { ...item, grade: finalGrade, cpLoss, bestMoveSan: bestSan }
                : item
            )
          );
        }
      }

      if (seq !== sessionSeqRef.current) return true;
      if (!g.isGameOver()) {
        await executeBotSparringTurn(fenAfter, moveLog.length + 1, seq);
      } else {
        const resultMsg = g.isCheckmate()
          ? g.turn() === userTurnCode
            ? "Skakmat! Kamu kalah kali ini."
            : "Skakmat! Kamu menang!"
          : "Permainan berakhir remis (Draw).";
        setSparringFeedback({
          tone: g.isCheckmate() && g.turn() !== userTurnCode ? "sage" : "amber",
          headline: "Pertandingan Selesai",
          detail: resultMsg,
        });
      }

      return true;
    },
    [
      botThinking,
      isGameOver,
      mode,
      activeScenario,
      drillStepIdx,
      fen,
      isUserTurn,
      moveLog.length,
      userSide,
      repertoire,
      executeBotSparringTurn,
      userTurnCode,
    ]
  );

  // Support click-to-select & click-to-move for mobile/touch friendliness
  const handleSquareClick = useCallback(
    ({ square }: { piece: { pieceType: string } | null; square: string }) => {
      if (botThinking || isGameOver) return;
      if (mode === "drill") {
        const step = activeScenario.steps[drillStepIdx];
        if (!step || step.actor !== "user") return;
      } else if (!isUserTurn) {
        return;
      }

      if (selectedSquare && selectedSquare !== square) {
        const legalFromSelected = game.moves({
          square: selectedSquare as Square,
          verbose: true,
        });
        if (legalFromSelected.some((m) => m.to === square)) {
          void attemptUserMove(selectedSquare, square);
          return;
        }
      }

      const pieceOnSquare = game.get(square as Square);
      if (pieceOnSquare && pieceOnSquare.color === userTurnCode) {
        setSelectedSquare((cur) => (cur === square ? null : square));
      } else {
        setSelectedSquare(null);
      }
    },
    [
      botThinking,
      isGameOver,
      mode,
      activeScenario,
      drillStepIdx,
      isUserTurn,
      selectedSquare,
      game,
      userTurnCode,
      attemptUserMove,
    ]
  );

  // Square highlights: selected, legal targets, last move, check
  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (lastMoveSquares) {
      styles[lastMoveSquares.from] = { backgroundColor: "rgba(235, 210, 130, 0.34)" };
      styles[lastMoveSquares.to] = { backgroundColor: "rgba(235, 210, 130, 0.48)" };
    }
    if (selectedSquare) {
      styles[selectedSquare] = { backgroundColor: "rgba(235, 210, 130, 0.65)" };
      const legalMoves = game.moves({ square: selectedSquare as Square, verbose: true });
      for (const mv of legalMoves) {
        const isCap = Boolean(mv.captured);
        styles[mv.to] = isCap
          ? {
              background:
                "radial-gradient(circle, transparent 58%, rgba(212, 117, 106, 0.72) 62%, transparent 74%)",
            }
          : {
              background:
                "radial-gradient(circle, rgba(132, 186, 150, 0.7) 20%, transparent 24%)",
            };
      }
    }
    return styles;
  }, [lastMoveSquares, selectedSquare, game]);

  const boardArrows = useMemo(() => {
    const list: Array<{ startSquare: string; endSquare: string; color: string }> = [];
    if (drillExpectedArrow) {
      list.push({
        startSquare: drillExpectedArrow.from,
        endSquare: drillExpectedArrow.to,
        color: drillExpectedArrow.color,
      });
    } else if (hintArrow) {
      list.push({
        startSquare: hintArrow.from,
        endSquare: hintArrow.to,
        color: hintArrow.color,
      });
    }
    return list;
  }, [drillExpectedArrow, hintArrow]);

  const handleShowBestMoveArrow = useCallback(async () => {
    if (mode === "drill") {
      setShowDrillHintArrow(true);
      return;
    }
    if (!engineRef.current || isGameOver) return;
    setBotThinking(true);
    try {
      const res = await engineRef.current.analyze(fen, { depth: 10, multiPv: 1, skillLevel: 20 });
      const mv = uciToMoveObj(res.bestMove);
      const san = uciToSanOnFen(fen, res.bestMove);
      if (mv) {
        setHintArrow({ from: mv.from, to: mv.to, color: "rgba(132, 186, 150, 0.88)" });
        setSparringFeedback({
          tone: "info",
          headline: `Saran Engine: ${san || res.bestMove}`,
          detail: `Evaluasi posisi saat ini ${formatEvalLabel(res.evalCp, res.mate)} (sumber: ${res.source}).`,
        });
      }
    } finally {
      setBotThinking(false);
    }
  }, [mode, isGameOver, fen]);

  const handleUndoSparring = useCallback(() => {
    if (mode !== "sparring" || botThinking || moveLog.length === 0) return;
    sessionSeqRef.current += 1;
    // Undo back to user's previous turn (2 plies if bot already moved, else 1 ply)
    const lastActor = moveLog[moveLog.length - 1]?.actor;
    const dropCount = lastActor === "bot" && moveLog.length >= 2 ? 2 : 1;
    const trimmed = moveLog.slice(0, moveLog.length - dropCount);
    const rebuilt = new Chess();
    for (const entry of trimmed) {
      rebuilt.move(entry.san);
    }
    const nextFen = rebuilt.fen();
    setFen(nextFen);
    setMoveLog(trimmed);
    setSelectedSquare(null);
    setHintArrow(null);
    const prevLast = trimmed[trimmed.length - 1];
    setLastMoveSquares(prevLast ? { from: prevLast.from, to: prevLast.to } : null);
    setSparringFeedback({
      tone: "info",
      headline: "Langkah di-undo",
      detail: "Silakan coba variasi langkah lain di posisi ini.",
    });
    void refreshBaseline(nextFen, sessionSeqRef.current);
  }, [mode, botThinking, moveLog, refreshBaseline]);

  // Compute user accuracy stats & structured report string for Lab submission
  const sessionStats = useMemo(() => {
    const userMoves = moveLog.filter((m) => m.actor === "user");
    const goodCount = userMoves.filter(
      (m) => m.grade === "Teori" || m.grade === "Bagus"
    ).length;
    const inaccuracyCount = userMoves.filter((m) => m.grade === "Kurang Tepat").length;
    const blunderCount = userMoves.filter(
      (m) => m.grade === "Kesalahan" || m.grade === "Blunder"
    ).length;
    const accuracyPct =
      userMoves.length > 0 ? Math.round((goodCount / userMoves.length) * 100) : 0;

    const pgnPairs: string[] = [];
    for (let i = 0; i < moveLog.length; i += 2) {
      const m1 = moveLog[i];
      const m2 = moveLog[i + 1];
      const moveNo = Math.floor(i / 2) + 1;
      pgnPairs.push(m2 ? `${moveNo}. ${m1.san} ${m2.san}` : `${moveNo}. ${m1.san}`);
    }
    const pgnText = pgnPairs.join(" ");

    return {
      userMovesCount: userMoves.length,
      goodCount,
      inaccuracyCount,
      blunderCount,
      accuracyPct,
      pgnText,
    };
  }, [moveLog]);

  const buildLabReportString = useCallback(() => {
    const lines = [
      `Mode: ${mode === "drill" ? "Drill Cabang Opening" : `Sparring Bot (${botElo} Elo)`}`,
      `Warna: ${userSide === "white" ? "Putih" : "Hitam"} | Repertoar: ${repertoire}`,
      mode === "drill"
        ? `Skenario selesai (${drillCompletedIds.length}): ${drillCompletedIds.join(", ") || activeScenario.title}`
        : `Statistik: ${sessionStats.userMovesCount} langkah user | Akurasi ${sessionStats.accuracyPct}% | Kurang Tepat: ${sessionStats.inaccuracyCount} | Kesalahan/Blunder: ${sessionStats.blunderCount}`,
      `Eval akhir: ${formatEvalLabel(engineEvalCp, engineMate)}`,
      `PGN: ${sessionStats.pgnText || "(belum ada langkah)"}`,
    ];
    const notableNotes = moveLog
      .filter((m) => m.actor === "user" && (m.grade === "Kurang Tepat" || m.grade === "Kesalahan" || m.grade === "Blunder" || m.grade === "Teori"))
      .slice(-4)
      .map((m) => `- Langkah ${Math.ceil(m.ply / 2)} (${m.san}) [${m.grade || "Info"}]: ${m.note}`);
    if (notableNotes.length > 0) {
      lines.push("Sorotan Langkah:");
      lines.push(...notableNotes);
    }
    return lines.join("\n");
  }, [
    mode,
    botElo,
    userSide,
    repertoire,
    drillCompletedIds,
    activeScenario.title,
    sessionStats,
    engineEvalCp,
    engineMate,
    moveLog,
  ]);

  useEffect(() => {
    if (!onSessionSummaryChange) return;
    if (moveLog.length === 0 && drillCompletedIds.length === 0) return;
    onSessionSummaryChange(buildLabReportString());
  }, [moveLog.length, drillCompletedIds.length, buildLabReportString, onSessionSummaryChange]);

  const whiteBarPct = computeWhiteBarPct(engineEvalCp, engineMate);

  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-[var(--shadow-card)]">
      {/* Header & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex items-center justify-center text-[var(--amber)]">
            {mode === "drill" ? <Compass className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Chess Opening Playground · Road to 1200
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Latih respon cabang opening atau sparring langsung lawan Stockfish WASM lokal
            </p>
          </div>
        </div>

        {!lockLabMode ? (
          <div className="inline-flex items-center p-1 rounded-full bg-[var(--inset)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => resetBoard("drill")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                mode === "drill"
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Drill Cabang</span>
            </button>
            <button
              type="button"
              onClick={() => resetBoard("sparring")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                mode === "sparring"
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Sparring Bot</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]">
        <div className="space-y-1">
          <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Sisi Kamu
          </span>
          <div className="grid grid-cols-2 gap-1">
            {(["white", "black"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSelectSide(s)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  userSide === s
                    ? "bg-[var(--elevated)] border-[var(--amber)] text-[var(--amber)]"
                    : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {s === "white" ? "Putih" : "Hitam"}
              </button>
            ))}
          </div>
        </div>

        {mode === "drill" ? (
          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="chess-scenario-select"
              className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]"
            >
              Skenario Cabang ("Jika Musuh A -&gt; Respon B")
            </label>
            <select
              id="chess-scenario-select"
              value={activeScenario.id}
              onChange={(e) => resetBoard("drill", e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)] cursor-pointer"
            >
              {filteredScenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {drillCompletedIds.includes(sc.id) ? "✓ " : ""}
                  {sc.title} ({sc.triggerLabel})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <label
                htmlFor="chess-repertoire-select"
                className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]"
              >
                Repertoar Fokus
              </label>
              <select
                id="chess-repertoire-select"
                value={repertoire}
                onChange={(e) => {
                  setRepertoire(e.target.value as ChessRepertoire);
                  resetBoard("sparring");
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)] cursor-pointer"
              >
                {getRepertoireOptions(userSide).map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="chess-style-select"
                className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]"
              >
                Gaya Opening Bot
              </label>
              <select
                id="chess-style-select"
                value={openingStyle}
                onChange={(e) => {
                  setOpeningStyle(e.target.value as BotOpeningStyle);
                  resetBoard("sparring");
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)] cursor-pointer"
              >
                <option value="varied">Acak Sesuai &lt;1200</option>
                <option value="greedy">Serakah / Jebakan</option>
                <option value="disciplined">Disiplin / Schlechter</option>
              </select>
            </div>

            <div className="space-y-1">
              <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Kekuatan Bot
              </span>
              <div className="grid grid-cols-3 gap-1">
                {([800, 1000, 1200] as const).map((elo) => (
                  <button
                    key={elo}
                    type="button"
                    onClick={() => setBotElo(elo)}
                    className={`px-1.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border cursor-pointer transition-colors ${
                      botElo === elo
                        ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
                        : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {elo}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Board + Coach Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_1fr] gap-4 items-start">
        {/* Left: Eval Bar + Chessboard + Action Buttons */}
        <div className="space-y-2.5">
          {mode === "sparring" ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[var(--text-secondary)]">
                  Eval:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatEvalLabel(engineEvalCp, engineMate)}
                  </strong>
                </span>
                <span className="text-[var(--text-muted)]">
                  {botThinking
                    ? "Bot berpikir..."
                    : isGameOver
                      ? "Game Selesai"
                      : isUserTurn
                        ? "Giliran Kamu"
                        : "Giliran Bot"}
                  {" · "}
                  {engineSource === "wasm"
                    ? "Stockfish WASM"
                    : engineSource === "book"
                      ? "Buku Teori"
                      : engineSource === "remote"
                        ? "Stockfish API"
                        : "Lokal"}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#2a2530] border border-[var(--border-default)] overflow-hidden">
                <div
                  className="h-full bg-[#f5efe2] transition-all duration-300"
                  style={{ width: `${whiteBarPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
              <span>
                Progres Drill: {Math.min(drillStepIdx, activeScenario.steps.length)}/
                {activeScenario.steps.length} langkah
              </span>
              <span>Selesai: {drillCompletedIds.length}/{filteredScenarios.length}</span>
            </div>
          )}

          <div className="w-full max-w-[420px] mx-auto lg:mx-0 rounded-2xl overflow-hidden border-2 border-[var(--border-default)] shadow-md">
            <Chessboard
              options={{
                id: `playground-board-${mode}`,
                position: fen,
                boardOrientation,
                allowDragging: !botThinking && !isGameOver,
                allowDrawingArrows: true,
                showNotation: true,
                squareStyles,
                arrows: boardArrows,
                darkSquareStyle: { backgroundColor: "#7e6b54" },
                lightSquareStyle: { backgroundColor: "#eee4d1" },
                onSquareClick: handleSquareClick,
                onPieceDrop: ({ sourceSquare, targetSquare }) => {
                  if (!targetSquare || sourceSquare === targetSquare) return false;
                  void attemptUserMove(sourceSquare, targetSquare);
                  return false;
                },
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => resetBoard(mode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mulai Ulang</span>
            </button>

            {mode === "sparring" ? (
              <button
                type="button"
                onClick={handleUndoSparring}
                disabled={botThinking || moveLog.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleShowBestMoveArrow}
              disabled={botThinking || isGameOver}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-xs font-semibold text-[var(--amber)] disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{mode === "drill" ? "Hint Panah" : "Cek Best Move"}</span>
            </button>

            <button
              type="button"
              onClick={() => setBoardOrientation((o) => (o === "white" ? "black" : "white"))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
              <span>Balik</span>
            </button>
          </div>
        </div>

        {/* Right: Coach Feedback, Concept Reminder & Move History */}
        <div className="space-y-3 min-w-0">
          {/* Core Concept Box */}
          <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--amber)] font-bold">
                {mode === "drill" ? "Inti Skenario Ini" : "Checklist Prinsip Opening"}
              </span>
              {botThinking ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--amber)]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Menganalisis...</span>
                </span>
              ) : null}
            </div>
            {mode === "drill" ? (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {activeScenario.coreIdea}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {userSide === "white"
                  ? repertoire === "danish"
                    ? "Danish: buka diagonal b2 & c4 menuju f7, rokade cepat, jangan tukar Menteri di awal!"
                    : "Scotch Gambit: serang e5 dengan Nf3, buka pusat d4, lalu tekan f7 lewat Bc4 + O-O."
                  : repertoire === "caro-kann"
                    ? "Caro-Kann: d5 dulu, keluarkan Gajah terang (Bf5) SEBELUM e6, lalu serang rantai pion dengan c5!"
                    : "Slav Bridge vs 1. d4: tahan pusat dengan d5 + c6 supaya Gajah c8 tetap bebas keluar."}
              </p>
            )}
          </div>

          {/* Live Feedback Card */}
          {(() => {
            const activeFeedback =
              mode === "drill"
                ? drillFeedback || {
                    tone: "info" as const,
                    title:
                      activeScenario.steps[drillStepIdx]?.actor === "user"
                        ? "Giliran Kamu Melangkah"
                        : "Menunggu Langkah Pembuka Bot...",
                    detail:
                      activeScenario.steps[drillStepIdx]?.actor === "user"
                        ? "Geser atau klik buah di papan untuk mengeksekusi langkah opening yang tepat."
                        : "Bot akan memainkan respon pembuka secara otomatis.",
                  }
                : sparringFeedback || {
                    tone: "info" as const,
                    title:
                      userSide === "white"
                        ? "Mulai Main sebagai Putih"
                        : "Bot Putih Sedang Membuka Permainan",
                    detail:
                      "Setiap langkahmu langsung dinilai oleh buku teori & Stockfish lokal (Teori / Bagus / Kurang Tepat / Blunder).",
                  };

            const boxStyle =
              activeFeedback.tone === "sage"
                ? "bg-[var(--sage-tint)]/55 border-[var(--sage-border)]"
                : activeFeedback.tone === "amber"
                  ? "bg-[var(--amber-tint)]/55 border-[var(--amber-border)]"
                  : activeFeedback.tone === "coral"
                    ? "bg-[var(--coral-tint)]/55 border-[var(--coral-border)]"
                    : "bg-[var(--elevated)] border-[var(--border-default)]";

            return (
              <div className={`rounded-xl border p-3.5 space-y-1 ${boxStyle}`}>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  {activeFeedback.tone === "sage" ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--sage)] shrink-0" />
                  ) : activeFeedback.tone === "amber" || activeFeedback.tone === "coral" ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--amber)] shrink-0" />
                  )}
                  <span>
                    {"headline" in activeFeedback ? activeFeedback.headline : activeFeedback.title}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {activeFeedback.detail}
                </p>
              </div>
            );
          })()}

          {/* Sparring Metrics Summary */}
          {mode === "sparring" && sessionStats.userMovesCount > 0 ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                <div className="text-sm font-mono font-bold text-[var(--sage)]">
                  {sessionStats.accuracyPct}%
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">Akurasi Kamu</div>
              </div>
              <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                <div className="text-sm font-mono font-bold text-[var(--amber)]">
                  {sessionStats.inaccuracyCount}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">Kurang Tepat</div>
              </div>
              <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
                <div className="text-sm font-mono font-bold text-[var(--coral)]">
                  {sessionStats.blunderCount}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">Blunder</div>
              </div>
            </div>
          ) : null}

          {/* Move-by-Move Audit Trail */}
          <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[var(--text-primary)]">
                Log Evaluasi Langkah ({moveLog.length})
              </span>
              {sessionStats.pgnText ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard?.writeText(sessionStats.pgnText);
                      setCopiedPgn(true);
                      window.setTimeout(() => setCopiedPgn(false), 1400);
                    } catch {
                      // ignore clipboard error
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-secondary)] hover:border-[var(--amber-border)] cursor-pointer"
                >
                  <Copy className="w-2.5 h-2.5" />
                  <span>{copiedPgn ? "Disalin!" : "Salin PGN"}</span>
                </button>
              ) : null}
            </div>

            {moveLog.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)] py-3 text-center">
                Belum ada langkah. Klik atau geser bidak di papan untuk memulai.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {[...moveLog].reverse().map((m) => (
                  <div
                    key={`${m.ply}-${m.san}`}
                    className="rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] px-2.5 py-2 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-mono">
                        <span className="text-[var(--text-muted)]">
                          {Math.ceil(m.ply / 2)}
                          {m.ply % 2 === 1 ? "." : "..."}
                        </span>
                        <span className="font-bold text-[var(--text-primary)]">{m.san}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          ({m.actor === "user" ? "Kamu" : "Bot"})
                        </span>
                      </div>
                      {m.grade ? (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${gradeBadgeClass(
                            m.grade
                          )}`}
                        >
                          {m.grade}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                      {m.note}
                      {m.bestMoveSan && m.bestMoveSan !== m.san
                        ? ` (Rekomendasi engine: ${m.bestMoveSan})`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onSubmitToCoach ? (
            <button
              type="button"
              onClick={() => onSubmitToCoach(buildLabReportString())}
              disabled={moveLog.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold disabled:opacity-45 cursor-pointer hover:opacity-95 transition-opacity"
            >
              <Sparkles className="w-4 h-4" />
              <span>Kirim Sesi Ini ke Evaluasi Coach Ciel</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
