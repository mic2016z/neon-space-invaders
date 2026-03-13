"use client";

import { useState, useCallback } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

type AppPhase = "playing" | "name-entry" | "leaderboard";

interface LayoutProps {
  appPhase: AppPhase;
  finalScore: number | undefined;
  finalLevel: number | undefined;
  onGameOver: (score: number, level: number) => void;
  onNameSubmit: (name: string) => void;
  onPlayAgain: () => void;
}

// This component holds useMutation — only rendered when ConvexProvider is present
export default function GamePageInner({
  Layout,
}: {
  Layout: React.ComponentType<LayoutProps>;
}) {
  const [appPhase, setAppPhase] = useState<AppPhase>("playing");
  const [finalScore, setFinalScore] = useState<number | undefined>(undefined);
  const [finalLevel, setFinalLevel] = useState<number | undefined>(undefined);
  const submitScore = useMutation(api.scores.submitScore);

  const handleGameOver = useCallback((score: number, level: number) => {
    setFinalScore(score); setFinalLevel(level); setAppPhase("name-entry");
  }, []);

  const handleNameSubmit = useCallback(
    async (name: string) => {
      if (name && finalScore !== undefined && finalLevel !== undefined) {
        await submitScore({ playerName: name, score: finalScore, level: finalLevel });
      }
      setAppPhase("leaderboard");
    },
    [finalScore, finalLevel, submitScore]
  );

  const handlePlayAgain = useCallback(() => {
    setFinalScore(undefined); setFinalLevel(undefined); setAppPhase("playing");
  }, []);

  return (
    <Layout
      appPhase={appPhase}
      finalScore={finalScore}
      finalLevel={finalLevel}
      onGameOver={handleGameOver}
      onNameSubmit={handleNameSubmit}
      onPlayAgain={handlePlayAgain}
    />
  );
}
