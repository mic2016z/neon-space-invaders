"use client";

import { useState, useEffect, useRef } from "react";

interface NameEntryProps {
  score: number;
  level: number;
  onSubmit: (name: string) => void;
}

export default function NameEntry({ score, level, onSubmit }: NameEntryProps) {
  const [name, setName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(name.trim() || "UNKNOWN");
  };

  return (
    <div
      className="flex flex-col items-center gap-5 border rounded-lg p-6 w-full max-w-xs"
      style={{
        borderColor: "#ff006e",
        boxShadow: "0 0 30px rgba(255,0,110,0.3), 0 0 60px rgba(255,0,110,0.1)",
        background: "rgba(10,10,15,0.95)",
      }}
    >
      <h2
        className="text-xl font-bold tracking-widest uppercase"
        style={{ color: "#ff006e", textShadow: "0 0 12px #ff006e" }}
      >
        GAME OVER
      </h2>

      <div className="text-center">
        <div className="text-sm opacity-60 neon-cyan mb-1">FINAL SCORE</div>
        <div
          className="text-3xl font-bold tabular-nums"
          style={{ color: "#ffe600", textShadow: "0 0 16px #ffe600" }}
        >
          {String(score).padStart(6, "0")}
        </div>
        <div className="text-xs opacity-50 neon-cyan mt-1">LEVEL {level}</div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 w-full">
        <label className="text-xs neon-cyan opacity-70 tracking-widest uppercase">
          Enter your name
        </label>
        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={e => setName(e.target.value.toUpperCase().slice(0, 12))}
          placeholder="PLAYER1"
          maxLength={12}
          className="w-full rounded px-3 py-2 text-center text-lg font-bold tracking-widest uppercase outline-none"
          style={{
            background: "#0a0a0f",
            border: "2px solid #00fff5",
            color: "#00fff5",
            textShadow: "0 0 8px #00fff5",
            boxShadow: "0 0 12px rgba(0,255,245,0.2)",
            caretColor: "#00fff5",
          }}
        />
        <button
          type="submit"
          className="w-full rounded py-2 font-bold tracking-widest uppercase transition-all"
          style={{
            background: "transparent",
            border: "2px solid #39ff14",
            color: "#39ff14",
            textShadow: "0 0 8px #39ff14",
            boxShadow: "0 0 12px rgba(57,255,20,0.2)",
            cursor: "pointer",
          }}
          onMouseOver={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(57,255,20,0.1)";
          }}
          onMouseOut={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "transparent";
          }}
        >
          SUBMIT SCORE
        </button>
        <button
          type="button"
          onClick={() => onSubmit("")}
          className="w-full text-xs opacity-40 hover:opacity-70 transition-opacity neon-cyan"
          style={{ background: "none", border: "none", cursor: "pointer" }}
        >
          skip
        </button>
      </form>
    </div>
  );
}
