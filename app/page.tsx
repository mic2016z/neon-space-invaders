"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Leaderboard from "@/components/Leaderboard";
import NameEntry from "@/components/NameEntry";
import GamePageInner from "@/components/GamePageInner";

// Load Game client-only (uses canvas + requestAnimationFrame)
const Game = dynamic(() => import("@/components/Game"), { ssr: false });

type AppPhase = "playing" | "name-entry" | "leaderboard";

const convexEnabled = !!process.env.NEXT_PUBLIC_CONVEX_URL;

// Shared layout — receives submit handler as prop so it can be swapped
function Layout({
  appPhase,
  finalScore,
  finalLevel,
  onGameOver,
  onNameSubmit,
  onPlayAgain,
}: {
  appPhase: AppPhase;
  finalScore: number | undefined;
  finalLevel: number | undefined;
  onGameOver: (score: number, level: number) => void;
  onNameSubmit: (name: string) => void;
  onPlayAgain: () => void;
}) {
  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center gap-6 p-4"
      style={{ background: "#0a0a0f" }}
    >
      <h1
        className="text-center font-bold tracking-[0.25em] uppercase select-none"
        style={{
          fontFamily: "'Share Tech Mono', monospace",
          fontSize: "clamp(1rem, 3vw, 1.75rem)",
          color: "#00fff5",
          textShadow: "0 0 12px #00fff5, 0 0 30px rgba(0,255,245,0.4)",
        }}
      >
        ◈ Neon Cyberpunk Space Invaders ◈
      </h1>

      <div className="flex flex-col lg:flex-row items-start justify-center gap-6 w-full max-w-6xl">
        {/* Game canvas area */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div style={{ position: "relative", width: "100%", maxWidth: 800 }}>
            <Game onGameOver={onGameOver} />

            {appPhase === "name-entry" && (
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{ background: "rgba(10,10,15,0.85)", backdropFilter: "blur(4px)" }}
              >
                <NameEntry
                  score={finalScore ?? 0}
                  level={finalLevel ?? 1}
                  onSubmit={onNameSubmit}
                />
              </div>
            )}

            {appPhase === "leaderboard" && (
              <div
                className="absolute inset-0 flex flex-col items-center justify-center gap-6"
                style={{ background: "rgba(10,10,15,0.85)", backdropFilter: "blur(4px)" }}
              >
                <div
                  className="text-center"
                  style={{
                    color: "#ffe600",
                    textShadow: "0 0 16px #ffe600",
                    fontFamily: "'Share Tech Mono', monospace",
                  }}
                >
                  <div className="text-sm opacity-70 mb-1">
                    {convexEnabled ? "SCORE SAVED" : "GAME OVER"}
                  </div>
                  <div className="text-4xl font-bold">
                    {String(finalScore ?? 0).padStart(6, "0")}
                  </div>
                </div>
                <button
                  onClick={onPlayAgain}
                  className="rounded px-8 py-3 font-bold tracking-widest uppercase transition-all"
                  style={{
                    fontFamily: "'Share Tech Mono', monospace",
                    background: "transparent",
                    border: "2px solid #00fff5",
                    color: "#00fff5",
                    textShadow: "0 0 8px #00fff5",
                    boxShadow: "0 0 16px rgba(0,255,245,0.25)",
                    cursor: "pointer",
                    fontSize: "1rem",
                  }}
                  onMouseOver={e =>
                    ((e.currentTarget as HTMLButtonElement).style.background = "rgba(0,255,245,0.1)")
                  }
                  onMouseOut={e =>
                    ((e.currentTarget as HTMLButtonElement).style.background = "transparent")
                  }
                >
                  ▶ PLAY AGAIN
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-4 items-center w-full lg:w-72">
          <Leaderboard
            currentScore={appPhase !== "playing" ? finalScore : undefined}
            currentLevel={appPhase !== "playing" ? finalLevel : undefined}
          />

          <div
            className="border rounded-lg px-4 py-3 w-full max-w-xs text-xs"
            style={{
              borderColor: "rgba(57,255,20,0.4)",
              background: "rgba(57,255,20,0.04)",
              color: "#39ff14",
              textShadow: "0 0 6px rgba(57,255,20,0.5)",
              fontFamily: "'Share Tech Mono', monospace",
            }}
          >
            <div className="font-bold mb-2 tracking-widest">CONTROLS</div>
            <div className="flex flex-col gap-1 opacity-80">
              <div className="flex justify-between"><span>Move</span><span>← → / A D</span></div>
              <div className="flex justify-between"><span>Shoot</span><span>SPACE / ↑ / W</span></div>
              <div className="flex justify-between"><span>Start</span><span>ENTER / CLICK</span></div>
            </div>
          </div>

          <div
            className="border rounded-lg px-4 py-3 w-full max-w-xs text-xs"
            style={{
              borderColor: "rgba(255,0,255,0.4)",
              background: "rgba(255,0,255,0.04)",
              fontFamily: "'Share Tech Mono', monospace",
            }}
          >
            <div
              className="font-bold mb-2 tracking-widest"
              style={{ color: "#ff00ff", textShadow: "0 0 6px #ff00ff" }}
            >
              POINTS
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between" style={{ color: "#ff00ff", textShadow: "0 0 4px #ff00ff" }}>
                <span>Top row</span><span>40 pts</span>
              </div>
              <div className="flex justify-between" style={{ color: "#00fff5", textShadow: "0 0 4px #00fff5" }}>
                <span>Middle rows</span><span>20 pts</span>
              </div>
              <div className="flex justify-between" style={{ color: "#39ff14", textShadow: "0 0 4px #39ff14" }}>
                <span>Bottom rows</span><span>10 pts</span>
              </div>
              <div className="flex justify-between" style={{ color: "#ff006e", textShadow: "0 0 4px #ff006e" }}>
                <span>Mystery UFO</span><span>???</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

// Offline fallback — no Convex hooks
function OfflinePage() {
  const [appPhase, setAppPhase] = useState<AppPhase>("playing");
  const [finalScore, setFinalScore] = useState<number | undefined>(undefined);
  const [finalLevel, setFinalLevel] = useState<number | undefined>(undefined);

  const handleGameOver = useCallback((score: number, level: number) => {
    setFinalScore(score); setFinalLevel(level); setAppPhase("name-entry");
  }, []);

  const handleNameSubmit = useCallback(() => {
    setAppPhase("leaderboard");
  }, []);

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

export default function HomePage() {
  if (!convexEnabled) return <OfflinePage />;
  return <GamePageInner Layout={Layout} />;
}
