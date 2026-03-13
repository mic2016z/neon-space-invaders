"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

interface LeaderboardProps {
  currentScore?: number;
  currentLevel?: number;
}

// Inner component — only rendered when ConvexProvider is present
function ScoreRows({ currentScore }: { currentScore?: number }) {
  const scores = useQuery(api.scores.getTopScores);

  if (scores === undefined) {
    return <div className="text-center text-xs py-4 opacity-50 neon-cyan">LOADING...</div>;
  }
  if (scores.length === 0) {
    return <div className="text-center text-xs py-4 opacity-50 neon-cyan">NO SCORES YET</div>;
  }
  return (
    <>
      {scores.map((entry: { _id: string; playerName: string; score: number; level: number }, i: number) => {
        const rankColor = i === 0 ? "#ffe600" : i === 1 ? "#aaaaaa" : i === 2 ? "#cd7f32" : "#00fff5";
        const isCurrentScore = currentScore !== undefined && entry.score === currentScore;
        return (
          <div
            key={entry._id}
            className="grid items-center text-xs px-3 py-2"
            style={{
              gridTemplateColumns: "2rem 1fr auto",
              color: rankColor,
              background: isCurrentScore ? "rgba(255,230,0,0.06)" : "transparent",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
              textShadow: `0 0 6px ${rankColor}`,
            }}
          >
            <span className="font-bold">{i + 1}</span>
            <span className="truncate">{entry.playerName || "UNKNOWN"}</span>
            <span className="font-bold tabular-nums">
              {String(entry.score).padStart(6, "0")}
            </span>
          </div>
        );
      })}
    </>
  );
}

export default function Leaderboard({ currentScore, currentLevel }: LeaderboardProps) {
  const convexEnabled = !!process.env.NEXT_PUBLIC_CONVEX_URL;

  return (
    <div className="flex flex-col gap-3 w-full max-w-xs">
      <h2
        className="text-center text-lg font-bold neon-magenta tracking-widest uppercase"
        style={{ letterSpacing: "0.2em" }}
      >
        ▸ Leaderboard ◂
      </h2>

      {currentScore !== undefined && (
        <div
          className="border rounded px-3 py-2 text-center text-sm"
          style={{
            borderColor: "#ffe600",
            color: "#ffe600",
            textShadow: "0 0 8px #ffe600",
            boxShadow: "0 0 12px rgba(255,230,0,0.2)",
          }}
        >
          <div className="text-xs opacity-70 mb-1">YOUR SCORE</div>
          <div className="text-2xl font-bold">{String(currentScore).padStart(6, "0")}</div>
          {currentLevel !== undefined && (
            <div className="text-xs opacity-70 mt-1">LEVEL {currentLevel}</div>
          )}
        </div>
      )}

      <div
        className="border rounded overflow-hidden"
        style={{ borderColor: "#00fff5", boxShadow: "0 0 16px rgba(0,255,245,0.15)" }}
      >
        {/* Header */}
        <div
          className="grid text-xs font-bold px-3 py-2"
          style={{
            gridTemplateColumns: "2rem 1fr auto",
            background: "rgba(0,255,245,0.08)",
            color: "#00fff5",
            borderBottom: "1px solid rgba(0,255,245,0.3)",
          }}
        >
          <span>#</span>
          <span>PLAYER</span>
          <span>SCORE</span>
        </div>

        {convexEnabled ? (
          <ScoreRows currentScore={currentScore} />
        ) : (
          <div className="text-center text-xs py-4 opacity-40 neon-cyan">
            Run <code>npx convex dev</code> to enable
          </div>
        )}
      </div>

      <p className="text-center text-xs opacity-30 neon-cyan">
        {convexEnabled ? "LIVE · REAL-TIME" : "OFFLINE MODE"}
      </p>
    </div>
  );
}
