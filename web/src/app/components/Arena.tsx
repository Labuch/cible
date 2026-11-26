import { useCallback, useEffect, useState } from "react";
import { useRemaining } from "../hooks/useCibleSocket";
import { findPlayer, nextPlayer, playerColor, playerName } from "../lib/players";
import type { ClientAction, GameState } from "../types";
import { EventToast, formatSeconds, PlayerList, QuestionCard, TargetTimer } from "./GameParts";
import { ActionBar, Button } from "./ui";

// Manche en cours. Comme dans Desamorcage, chaque téléphone affiche l'écran
// de son joueur : « À toi ! » plein écran pour celui qui doit répondre (à voix
// haute), Valider / Erreur pour les autres, qui jugent sa réponse.
export default function Arena({
  state,
  me,
  clockOffset,
  send,
}: {
  state: GameState;
  me: number | null;
  clockOffset: number;
  send: (a: ClientAction) => void;
}) {
  const myTurn = state.turn === me;

  useEffect(() => {
    if (myTurn) navigator.vibrate?.(120);
  }, [myTurn, state.turnId]);

  return myTurn ? (
    <MyTurnView state={state} clockOffset={clockOffset} />
  ) : (
    <JudgeView state={state} me={me} clockOffset={clockOffset} send={send} />
  );
}

// ─── C'est à moi de répondre ──────────────────────────────────────────────────

// Plein écran, lisible de loin : la couleur de fond suit le temps restant.
function MyTurnView({ state, clockOffset }: { state: GameState; clockOffset: number }) {
  const remaining = useRemaining(state.deadline, clockOffset, true);
  const frac = Math.min(1, remaining / state.turnMs);
  const bg = frac > 0.5 ? "bg-go" : frac > 0.2 ? "bg-amber" : "bg-target";

  return (
    <div className={`fixed inset-0 z-10 flex justify-center px-4 text-ink transition-colors duration-300 ${bg}`}>
      <div className="flex w-full max-w-md flex-col pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <QuestionCard question={state.question} onColor />

        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="animate-pop text-8xl font-extrabold leading-none">À toi !</p>
          <p className="mt-6 text-7xl font-extrabold tabular-nums">{formatSeconds(remaining)}</p>
          <div className="mt-3 h-3 w-56 overflow-hidden rounded-full bg-ink/15">
            <div className="h-full rounded-full bg-ink" style={{ width: `${frac * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Juger la réponse d'un autre ──────────────────────────────────────────────

function JudgeView({
  state,
  me,
  clockOffset,
  send,
}: {
  state: GameState;
  me: number | null;
  clockOffset: number;
  send: (a: ClientAction) => void;
}) {
  // Un seul jugement par tour : les boutons se réactivent au tour suivant.
  const [judgedTurn, setJudgedTurn] = useState<number | null>(null);
  const judged = judgedTurn === state.turnId;

  const judge = useCallback(
    (action: "validate" | "reject") => {
      if (judged) return;
      setJudgedTurn(state.turnId);
      send({ action, turnId: state.turnId });
    },
    [judged, state.turnId, send],
  );

  // Espace ou Entrée valident aussi (pratique sur ordinateur).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        judge("validate");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [judge]);

  const mePlayer = findPlayer(state, me);
  const isOut = state.out.some((o) => o.player === me);
  const imNext = mePlayer?.alive && nextPlayer(state) === me;
  const answering = playerName(state, state.turn);

  return (
    <>
      <div className="flex flex-col gap-4 pb-44">
        <QuestionCard question={state.question} />

        <div className="flex flex-col items-center text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-muted">Au tour de</p>
          <p className="max-w-full truncate text-5xl font-extrabold" style={{ color: playerColor(state.turn) }}>
            {answering}
          </p>
        </div>

        <TargetTimer state={state} clockOffset={clockOffset} />

        {imNext ? (
          <p className="animate-pop rounded-full bg-go/15 px-4 py-2 text-center text-sm font-extrabold text-go">
            Prépare-toi, tu es le prochain !
          </p>
        ) : (
          <EventToast state={state} />
        )}

        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.15em] text-muted">
          <span>Manche {state.round}</span>
          <span>
            {isOut && <span className="mr-3 text-target">Hors jeu</span>}
            {state.count} réponse{state.count > 1 ? "s" : ""}
          </span>
        </div>

        <PlayerList state={state} me={me} />
      </div>

      <ActionBar>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button variant="danger" className="h-20 text-lg" disabled={judged} onClick={() => judge("reject")}>
            Erreur
          </Button>
          <Button variant="go" className="h-20 text-2xl uppercase tracking-wider" disabled={judged} onClick={() => judge("validate")}>
            Valider
          </Button>
        </div>
        {(judged || (!mePlayer?.alive && !isOut)) && (
          <p className="text-center text-xs text-muted">
            {judged ? "Jugement envoyé." : "Tu joueras à la prochaine manche."}
          </p>
        )}
      </ActionBar>
    </>
  );
}
