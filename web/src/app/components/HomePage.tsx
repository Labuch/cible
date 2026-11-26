import { useNavigate } from "react-router";
import { newRoomId } from "../lib/players";
import { Button, Screen, TargetLogo } from "./ui";

const RULES = [
  "Une question pour tout le monde, par exemple « Cite une capitale européenne ».",
  "Chacun son tour : 5 secondes pour répondre à voix haute.",
  "Ce sont les autres joueurs qui valident la réponse sur leur téléphone.",
  "Réponse refusée, ou pas validée à temps : hors jeu.",
  "Le dernier joueur en lice remporte la manche.",
];

export default function HomePage() {
  const navigate = useNavigate();

  return (
    <Screen>
      <main className="flex flex-1 flex-col justify-center gap-8 py-10">
        <header className="flex flex-col items-center text-center">
          <TargetLogo size={112} className="animate-pop" />
          <h1 className="mt-4 text-6xl font-extrabold tracking-tight">Cible</h1>
          <p className="mt-2 text-muted">Une question. 5 secondes. Le dernier debout gagne.</p>
        </header>

        <div className="flex flex-col gap-3">
          <Button variant="primary" className="py-4 text-lg" onClick={() => navigate(`/room/${newRoomId()}`)}>
            Créer une partie
          </Button>
          <Button onClick={() => navigate("/join")}>Rejoindre une partie</Button>
          <p className="text-center text-xs text-muted">De 2 à 8 joueurs, chacun sur son téléphone.</p>
        </div>

        <section className="rounded-3xl bg-ink-2 p-5">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Règles</h2>
          <ol className="mt-3 flex flex-col gap-2.5 text-sm leading-snug">
            {RULES.map((rule, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-target text-xs font-extrabold text-ink">
                  {i + 1}
                </span>
                <span className="pt-0.5 text-cream/85">{rule}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </Screen>
  );
}
