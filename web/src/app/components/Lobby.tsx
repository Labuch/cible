import { useState } from "react";
import { MAX_PLAYERS, QUESTION_MAX_LENGTH } from "../lib/config";
import { canManage, playerName } from "../lib/players";
import { randomQuestion } from "../lib/questions";
import type { ClientAction, GameState } from "../types";
import { describeOut, PlayerList, QuestionCard } from "./GameParts";
import { ActionBar, Button, TargetLogo } from "./ui";

// Salon et écran entre deux manches : choix de la question, invitations, lancement.
export default function Lobby({
  state,
  me,
  roomId,
  send,
}: {
  state: GameState;
  me: number | null;
  roomId: string;
  send: (a: ClientAction) => void;
}) {
  const manage = canManage(state, me);
  const finished = state.phase === "finished";
  const connected = state.players.filter((p) => p.connected).length;

  return (
    <>
      <div className="flex flex-col gap-5 pb-40">
        {finished && <RoundResult state={state} me={me} />}

        <div className="flex flex-col gap-3">
          <QuestionCard question={state.question} />
          {manage && (
            <QuestionPicker
              question={state.question}
              onChange={(question) => send({ action: "setQuestion", question })}
            />
          )}
        </div>

        <Invite roomId={roomId} />

        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted">
            Joueurs · {state.players.length}/{MAX_PLAYERS}
          </h2>
          <PlayerList state={state} me={me} />
        </section>
      </div>

      <ActionBar>
        {manage ? (
          <>
            <Button
              variant="primary"
              className="py-4 text-lg"
              disabled={connected < 2}
              onClick={() => send({ action: "start" })}
            >
              {finished ? "Nouvelle manche" : "Lancer la partie"}
            </Button>
            {connected < 2 && (
              <p className="text-center text-xs text-muted">Il faut au moins 2 joueurs connectés.</p>
            )}
          </>
        ) : (
          <p className="rounded-2xl bg-ink-2 px-4 py-4 text-center text-sm text-muted">
            En attente de <b className="text-cream">{playerName(state, state.host)}</b> pour lancer{" "}
            {finished ? "la manche suivante" : "la partie"}…
          </p>
        )}
      </ActionBar>
    </>
  );
}

function QuestionPicker({ question, onChange }: { question: string; onChange: (q: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (editing) {
    return (
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          onChange(draft);
          setEditing(false);
        }}
      >
        <input
          autoFocus
          value={draft}
          maxLength={QUESTION_MAX_LENGTH}
          placeholder="Cite un…"
          onChange={(e) => setDraft(e.target.value)}
          className="rounded-2xl border border-cream/10 bg-ink-2 px-4 py-3 text-lg outline-none placeholder:text-muted/60 focus:border-target/70"
        />
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={() => setEditing(false)}>
            Annuler
          </Button>
          <Button type="submit" className="flex-1" disabled={!draft.trim()}>
            Choisir
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex gap-2">
      <Button className="flex-1 text-sm" onClick={() => onChange(randomQuestion(question))}>
        ↻ Autre question
      </Button>
      <Button
        className="flex-1 text-sm"
        onClick={() => {
          setDraft("");
          setEditing(true);
        }}
      >
        ✎ Écrire la mienne
      </Button>
    </div>
  );
}

export function Invite({ roomId }: { roomId: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const link = window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copie ce lien pour inviter les joueurs :", link);
    }
  };

  return (
    <section className="flex items-center gap-4 rounded-3xl bg-ink-2 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Code de la partie</p>
        <p className="text-3xl font-extrabold uppercase tracking-[0.18em]">{roomId}</p>
      </div>
      <Button onClick={copy} className={`shrink-0 text-sm ${copied ? "!border-go/60 !text-go" : ""}`}>
        {copied ? "Lien copié !" : "Copier le lien"}
      </Button>
    </section>
  );
}

function RoundResult({ state, me }: { state: GameState; me: number | null }) {
  const title =
    state.winner === 0
      ? "Manche terminée"
      : state.winner === me
        ? "Tu gagnes la manche !"
        : `${playerName(state, state.winner)} gagne la manche !`;
  // Dernier éliminé = 2e, et ainsi de suite.
  const ranking = [...state.out].reverse();

  return (
    <section className="animate-pop rounded-3xl bg-ink-2 p-5 text-center">
      <TargetLogo size={64} className="mx-auto" />
      <h2 className="mt-3 text-3xl font-extrabold leading-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted">
        {state.count} réponse{state.count > 1 ? "s" : ""} validée{state.count > 1 ? "s" : ""}
      </p>
      {ranking.length > 0 && (
        <ol className="mt-4 flex flex-col gap-1.5 text-left text-sm">
          {ranking.map((o, i) => (
            <li key={o.player} className="flex gap-3 rounded-xl bg-ink-3/60 px-3 py-2">
              <span className="w-7 shrink-0 font-extrabold text-muted">{i + 2}e</span>
              <span className="truncate">
                <b>{playerName(state, o.player)}</b> <span className="text-muted">· {describeOut(state, o)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
