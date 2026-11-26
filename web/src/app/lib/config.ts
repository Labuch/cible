// Serveur ws-game : VITE_WS_URL au build (wss://domaine), sinon backend Go
// local en développement (même machine que la page, pour tester depuis un
// téléphone du réseau local ; port VITE_WS_PORT, 8080 par défaut) et même
// origine en production.
export const WS_BASE: string =
  import.meta.env.VITE_WS_URL ||
  (import.meta.env.DEV
    ? `ws://${location.hostname}:${import.meta.env.VITE_WS_PORT || 8080}`
    : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);

export const HTTP_BASE = WS_BASE.replace(/^ws/, "http");

export const GAME_MODE = "cible";
export const MAX_PLAYERS = 8;
export const ROOM_ID_LENGTH = 6;
// Comme Desamorcage : majuscules et chiffres, sans les caractères ambigus (I, O, 0, 1).
export const ROOM_ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const NAME_MAX_LENGTH = 20;
export const QUESTION_MAX_LENGTH = 140;
