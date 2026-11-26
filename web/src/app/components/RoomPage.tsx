import { useState } from "react";
import { Navigate, useParams } from "react-router";
import { useCibleSocket, type SocketFailure } from "../hooks/useCibleSocket";
import { NAME_MAX_LENGTH, ROOM_ID_LENGTH } from "../lib/config";
import { canManage, loadName, loadRoomName, normalizeRoomId, playerColor, saveRoomName } from "../lib/players";
import Arena from "./Arena";
import Lobby, { Invite } from "./Lobby";
import { BackLink, Button, GameHeader, Screen } from "./ui";

// /room/:code — même parcours que Desamorcage : on rejoint la room, chacun
// entre son prénom sur son téléphone, l'hôte lance la partie.
export default function RoomPage() {
  const { code = "" } = useParams<{ code: string }>();
  const roomId = normalizeRoomId(code);

  if (roomId.length !== ROOM_ID_LENGTH) return <Navigate to="/" replace />;
  if (roomId !== code) return <Navigate to={`/room/${roomId}`} replace />;
  return <Room key={roomId} roomId={roomId} />;
}

function Room({ roomId }: { roomId: string }) {
  const [name, setName] = useState(() => loadRoomName(roomId));
  const { status, me, state, failure, clockOffset, send } = useCibleSocket(roomId, name);

  if (failure) return <FailureScreen failure={failure} />;

  const joined = name !== null && !!state?.players.some((p) => p.number === me);

  if (me === null || (name !== null && !joined)) {
    return (
      <Screen>
        <GameHeader roomId={roomId} />
        <div className="flex flex-1 items-center justify-center pb-20 text-muted">
          {status === "offline" ? "Serveur injoignable, nouvel essai…" : "Connexion à la partie…"}
        </div>
      </Screen>
    );
  }

  if (!joined || !state) {
    return (
      <NameEntry
        roomId={roomId}
        playerNumber={me}
        onSubmit={(n) => {
          saveRoomName(roomId, n);
          setName(n.trim());
        }}
      />
    );
  }

  const inRound = state.phase === "playing";
  const abort = () => {
    if (window.confirm("Arrêter la manche et revenir au salon ?")) send({ action: "abort" });
  };

  return (
    <Screen>
      <GameHeader
        roomId={roomId}
        extra={
          inRound && canManage(state, me) ? (
            <button onClick={abort} className="text-sm text-muted hover:text-cream">
              Arrêter
            </button>
          ) : null
        }
      />
      {status !== "online" && (
        <p className="mb-3 rounded-2xl bg-amber/15 px-4 py-2 text-sm text-amber">Connexion perdue, reconnexion…</p>
      )}
      {inRound ? (
        <Arena state={state} me={me} clockOffset={clockOffset} send={send} />
      ) : (
        <Lobby state={state} me={me} roomId={roomId} send={send} />
      )}
    </Screen>
  );
}

function NameEntry({
  roomId,
  playerNumber,
  onSubmit,
}: {
  roomId: string;
  playerNumber: number;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(loadName);
  return (
    <Screen>
      <GameHeader roomId={roomId} />
      <div className="flex flex-1 flex-col gap-5 pb-10">
        <Invite roomId={roomId} />
        <form
          className="flex flex-col items-center gap-4 rounded-3xl bg-ink-2 p-6 text-center"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onSubmit(name);
          }}
        >
          <span
            className="flex size-14 items-center justify-center rounded-2xl text-2xl font-extrabold text-ink"
            style={{ background: playerColor(playerNumber) }}
          >
            {playerNumber}
          </span>
          <div>
            <p className="text-sm text-muted">Joueur {playerNumber}</p>
            <h1 className="text-2xl font-extrabold">Comment tu t'appelles ?</h1>
          </div>
          <input
            autoFocus
            value={name}
            maxLength={NAME_MAX_LENGTH}
            placeholder="Ton prénom"
            autoComplete="given-name"
            aria-label="Ton prénom"
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-cream/10 bg-ink-3 px-4 py-4 text-center text-xl outline-none placeholder:text-muted/60 focus:border-target/70"
          />
          <Button type="submit" variant="primary" className="w-full py-4 text-lg" disabled={!name.trim()}>
            Je suis prêt
          </Button>
        </form>
      </div>
    </Screen>
  );
}

function FailureScreen({ failure }: { failure: SocketFailure }) {
  return (
    <Screen>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-20 text-center">
        <h1 className="text-3xl font-extrabold">
          {failure === "full" ? "Partie complète" : "Mauvaise partie"}
        </h1>
        <p className="text-muted">
          {failure === "full"
            ? "Cette partie a déjà 8 joueurs."
            : "Ce code correspond à une partie d'un autre jeu."}
        </p>
        <BackLink>Retour à l'accueil</BackLink>
      </div>
    </Screen>
  );
}
