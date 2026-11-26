import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { GAME_MODE, ROOM_ID_LENGTH } from "../lib/config";
import { normalizeRoomId, roomGameMode } from "../lib/players";
import { BackLink, Button, Screen } from "./ui";

export default function JoinGame() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  const ready = code.length === ROOM_ID_LENGTH;

  const join = async () => {
    if (!ready || checking) return;
    setChecking(true);
    const mode = await roomGameMode(code);
    setChecking(false);
    if (mode && mode !== GAME_MODE) {
      setError("Ce code correspond à une partie d'un autre jeu.");
      return;
    }
    navigate(`/room/${code}`);
  };

  return (
    <Screen>
      <div className="pt-5">
        <BackLink />
      </div>
      <main className="flex flex-1 flex-col justify-center gap-6 pb-16">
        <h1 className="text-4xl font-extrabold">Rejoindre une partie</h1>

        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Code de la partie</span>
            <div className="relative grid grid-cols-6 gap-2" onClick={() => codeRef.current?.focus()}>
              {Array.from({ length: ROOM_ID_LENGTH }, (_, i) => (
                <div
                  key={i}
                  className={`flex h-14 items-center justify-center rounded-xl border-2 text-2xl font-extrabold ${
                    i < code.length
                      ? "border-target/70 bg-target/10 text-cream"
                      : i === code.length
                        ? "border-cream/30 bg-ink-2"
                        : "border-cream/10 bg-ink-2"
                  }`}
                >
                  {code[i] ?? ""}
                </div>
              ))}
              {/* Champ réel, transparent au-dessus des cases */}
              <input
                ref={codeRef}
                value={code}
                aria-label="Code de la partie"
                autoCapitalize="characters"
                autoFocus
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                className="absolute inset-0 opacity-0"
                onChange={(e) => {
                  setCode(normalizeRoomId(e.target.value));
                  setError("");
                }}
              />
            </div>
          </div>

          {error && <p className="text-sm text-target">{error}</p>}

          <Button type="submit" variant="primary" disabled={!ready || checking} className="py-4 text-lg">
            {checking ? "Vérification…" : "Rejoindre"}
          </Button>
        </form>
      </main>
    </Screen>
  );
}
