import { useEffect, useState } from "react";
import { useRemaining } from "../hooks/useCibleSocket";
import { playerColor, playerName } from "../lib/players";
import type { GameState, Out, Player } from "../types";

// ─── Question ─────────────────────────────────────────────────────────────────

export function QuestionCard({ question, onColor = false }: { question: string; onColor?: boolean }) {
  return (
    <section
      className={`rounded-3xl px-5 py-4 ${
        onColor ? "bg-ink text-cream" : "bg-cream text-ink shadow-[0_6px_0_0_var(--color-target)]"
      }`}
    >
      <p className={`text-[11px] font-extrabold uppercase tracking-[0.2em] ${onColor ? "text-cream/60" : "text-target"}`}>
        La question
      </p>
      <p className="mt-1 text-2xl font-extrabold leading-tight text-balance">{question}</p>
    </section>
  );
}

// ─── Joueurs ──────────────────────────────────────────────────────────────────

function playerStatus(state: GameState, p: Player): string {
  const inRound = state.phase === "playing";
  if (!p.connected) return "hors ligne";
  if (inRound) {
    if (p.number === state.turn) return "répond…";
    if (!p.alive) return state.out.some((o) => o.player === p.number) ? "hors jeu" : "prochaine manche";
    return "en lice";
  }
  if (state.phase === "finished" && p.number === state.winner) return "gagnant de la manche";
  return p.number === state.host ? "hôte" : "prêt";
}

export function PlayerList({ state, me }: { state: GameState; me: number | null }) {
  const inRound = state.phase === "playing";
  return (
    <ul className="grid grid-cols-2 gap-2">
      {state.players.map((p) => {
        const color = playerColor(p.number);
        const isTurn = inRound && p.number === state.turn;
        const isOut = inRound && !p.alive;
        return (
          <li
            key={p.number}
            className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 transition-colors ${
              isTurn ? "bg-ink-3" : "border-transparent bg-ink-2"
            } ${isOut ? "opacity-45" : ""}`}
            style={isTurn ? { borderColor: color } : undefined}
          >
            <span
              className="size-3 shrink-0 rounded-full"
              style={p.connected ? { background: color } : { boxShadow: `inset 0 0 0 2px ${color}` }}
            />
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-bold ${isOut ? "line-through" : ""}`}>
                {p.name}
                {p.number === me && <span className="font-normal text-muted"> · toi</span>}
              </span>
              <span className="block truncate text-xs text-muted">{playerStatus(state, p)}</span>
            </span>
            {p.score > 0 && (
              <span className="shrink-0 rounded-full bg-cream/10 px-2 py-0.5 text-xs font-bold" title="Manches gagnées">
                ★ {p.score}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ─── Chrono ───────────────────────────────────────────────────────────────────

const RING_R = 92;
const RING_C = 2 * Math.PI * RING_R;

export function TargetTimer({ state, clockOffset }: { state: GameState; clockOffset: number }) {
  const remaining = useRemaining(state.deadline, clockOffset, true);
  const frac = Math.min(1, Math.max(0, remaining / state.turnMs));
  const ringColor = frac > 0.5 ? "var(--color-cream)" : frac > 0.2 ? "var(--color-amber)" : "var(--color-target)";

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[200px]">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden="true">
        <circle cx="100" cy="100" r="76" fill="none" stroke="var(--color-cream)" strokeOpacity="0.05" strokeWidth="16" />
        <circle cx="100" cy="100" r="52" fill="none" stroke="var(--color-target)" strokeOpacity="0.14" strokeWidth="16" />
        <circle cx="100" cy="100" r="28" fill="none" stroke="var(--color-cream)" strokeOpacity="0.05" strokeWidth="16" />
        <circle cx="100" cy="100" r={RING_R} fill="none" stroke="var(--color-cream)" strokeOpacity="0.08" strokeWidth="8" />
        <circle
          cx="100"
          cy="100"
          r={RING_R}
          fill="none"
          stroke={ringColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - frac)}
          opacity={frac > 0 ? 1 : 0}
          transform="rotate(-90 100 100)"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-5xl font-extrabold tabular-nums" style={{ color: frac > 0.2 ? undefined : "var(--color-target)" }}>
          {formatSeconds(remaining)}
        </span>
      </div>
    </div>
  );
}

export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1).replace(".", ",");
}

// ─── Dernier jugement ─────────────────────────────────────────────────────────

export function describeOut(state: GameState, o: Out): string {
  return o.reason === "timeout"
    ? "pas validé à temps"
    : `réponse refusée par ${playerName(state, o.by ?? 0)}`;
}

// Bandeau éphémère : dernière réponse validée (et par qui) ou dernière élimination.
export function EventToast({ state }: { state: GameState }) {
  const last = state.last;
  const key = `${state.round}-${state.turnId}`;
  const [shownKey, setShownKey] = useState<string | null>(null);

  useEffect(() => {
    if (!last) return;
    setShownKey(key);
    const t = setTimeout(() => setShownKey(null), 3000);
    return () => clearTimeout(t);
  }, [key, last]);

  if (!last || shownKey !== key) return <div className="h-10" />;
  const valid = last.kind === "valid";
  return (
    <div
      key={key}
      className={`flex h-10 animate-pop items-center justify-center gap-2 rounded-full px-4 text-sm ${
        valid ? "bg-go/15" : "bg-target/15"
      }`}
    >
      <span className={`font-extrabold ${valid ? "text-go" : "text-target"}`}>{valid ? "✓" : "✕"}</span>
      <span className="truncate">
        <b>{playerName(state, last.player)}</b>{" "}
        {last.kind === "valid"
          ? `· validé par ${playerName(state, last.by ?? 0)}`
          : `est hors jeu · ${describeOut(state, { player: last.player, reason: last.kind, by: last.by })}`}
      </span>
    </div>
  );
}
