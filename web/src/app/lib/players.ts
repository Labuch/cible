import { HTTP_BASE, ROOM_ID_CHARS, ROOM_ID_LENGTH } from "./config";
import type { GameState, Player } from "../types";

const PLAYER_COLORS = [
  "#4dabf7", "#ffd43b", "#69db7c", "#da77f2",
  "#ff922b", "#3bc9db", "#f783ac", "#a9e34b",
];

export function playerColor(n: number): string {
  return PLAYER_COLORS[(n - 1) % PLAYER_COLORS.length] ?? PLAYER_COLORS[0];
}

export function playerName(state: GameState, n: number): string {
  return state.players.find((p) => p.number === n)?.name ?? `Joueur ${n}`;
}

export function findPlayer(state: GameState, n: number | null): Player | undefined {
  return state.players.find((p) => p.number === n);
}

// L'hôte gère la partie ; s'il est déconnecté, tout le monde peut prendre le relais
// (même règle que l'engine).
export function canManage(state: GameState, me: number | null): boolean {
  if (me === null) return false;
  if (me === state.host) return true;
  return !findPlayer(state, state.host)?.connected;
}

// ─── Stockage local ───────────────────────────────────────────────────────────

const NAME_KEY = "cible-name";

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    // stockage indisponible (navigation privée) : le prénom ne sera pas retenu
  }
}

// Le token identifie le joueur dans la room : le garder permet de retrouver
// sa place après un rechargement ou une coupure réseau.
export function roomToken(roomId: string): string {
  const key = `cible-token-${roomId}`;
  const fresh = () => crypto.getRandomValues(new Uint32Array(4)).join("-");
  try {
    let token = localStorage.getItem(key);
    if (!token) {
      token = fresh();
      localStorage.setItem(key, token);
    }
    return token;
  } catch {
    return fresh();
  }
}

// Prénom confirmé dans une room : permet de revenir (rechargement, coupure)
// sans avoir à le ressaisir en pleine manche.
export function loadRoomName(roomId: string): string | null {
  try {
    return localStorage.getItem(`cible-name-${roomId}`);
  } catch {
    return null;
  }
}

export function saveRoomName(roomId: string, name: string) {
  saveName(name);
  try {
    localStorage.setItem(`cible-name-${roomId}`, name.trim());
  } catch {
    // stockage indisponible : il faudra ressaisir le prénom en revenant
  }
}

export function newRoomId(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(ROOM_ID_LENGTH)),
    (b) => ROOM_ID_CHARS[b % ROOM_ID_CHARS.length],
  ).join("");
}

export function normalizeRoomId(raw: string): string {
  return raw
    .toUpperCase()
    .split("")
    .filter((c) => ROOM_ID_CHARS.includes(c))
    .join("")
    .slice(0, ROOM_ID_LENGTH);
}

// Joueur en lice qui répondra après le joueur en cours (même règle que l'engine).
export function nextPlayer(state: GameState): number | null {
  const alive = state.players.filter((p) => p.alive && p.number !== state.turn);
  if (alive.length === 0) return null;
  return (alive.find((p) => p.number > state.turn) ?? alive[0]).number;
}

// Mode de jeu d'une room déjà ouverte ("" si inconnue) : évite de rejoindre
// par erreur une partie d'un autre jeu (ex : Tic Tac Tron).
export async function roomGameMode(roomId: string): Promise<string> {
  try {
    const res = await fetch(`${HTTP_BASE}/room/${roomId}`);
    const info = await res.json();
    return info?.config?.gameMode ?? "";
  } catch {
    return "";
  }
}
