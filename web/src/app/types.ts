// Miroir du state de l'engine Go (backend/goServer/internal/cible/engine.go).

export type Phase = "lobby" | "playing" | "finished";

export interface Player {
  number: number;
  name: string;
  connected: boolean;
  alive: boolean; // encore en lice dans la manche
  score: number; // manches gagnées
}

export interface Out {
  player: number;
  reason: "timeout" | "error"; // personne n'a validé à temps / réponse refusée
  by?: number;
}

// Dernier jugement de la manche, affiché brièvement sur tous les écrans.
export interface GameEvent {
  kind: "valid" | "timeout" | "error";
  player: number; // joueur qui répondait
  by?: number; // joueur qui a validé ou refusé
}

export interface GameState {
  phase: Phase;
  host: number;
  players: Player[];
  question: string;
  turnMs: number;
  round: number;
  turn: number; // joueur qui doit répondre
  turnId: number;
  deadline: number; // ms epoch, horloge serveur
  count: number;
  last: GameEvent | null;
  out: Out[];
  winner: number;
}

export type ClientAction =
  | { action: "hello"; name: string }
  | { action: "setQuestion"; question: string }
  | { action: "start" }
  // Jugement par un autre joueur que celui qui répond.
  | { action: "validate"; turnId: number }
  | { action: "reject"; turnId: number }
  | { action: "abort" };
