import { useCallback, useEffect, useRef, useState } from "react";
import { GAME_MODE, MAX_PLAYERS, WS_BASE } from "../lib/config";
import { roomToken } from "../lib/players";
import type { ClientAction, GameState } from "../types";

export type SocketStatus = "connecting" | "online" | "offline";
export type SocketFailure = "full" | "wrong-game";

interface StateEvent {
  action: "state";
  state: GameState;
  serverNow: number;
}

interface Envelope {
  type: "welcome" | "join" | "leave" | "event" | "error";
  playerNumber?: number;
  config?: { gameMode: string; maxPlayers: number };
  state?: GameState;
  payload?: StateEvent;
  message?: string;
}

// Connexion à la room ws-game. Le serveur fait foi : chaque changement est
// diffusé sous forme de state complet, qu'on se contente d'afficher.
// Le joueur n'entre dans la partie (« hello ») qu'une fois son prénom connu.
export function useCibleSocket(roomId: string, name: string | null) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [me, setMe] = useState<number | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [failure, setFailure] = useState<SocketFailure | null>(null);
  // Décalage horloge serveur − horloge locale, pour le compte à rebours.
  const [clockOffset, setClockOffset] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const nameRef = useRef(name);

  const hello = useCallback((ws: WebSocket | null) => {
    if (nameRef.current && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: "hello", name: nameRef.current } satisfies ClientAction));
    }
  }, []);

  // Prénom saisi (ou modifié) après la connexion.
  useEffect(() => {
    nameRef.current = name;
    hello(wsRef.current);
  }, [name, hello]);

  useEffect(() => {
    if (!roomId) return;
    let destroyed = false;
    let retry = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const fail = (f: SocketFailure) => {
      destroyed = true;
      setFailure(f);
      wsRef.current?.close();
    };

    const connect = () => {
      if (destroyed) return;
      const token = encodeURIComponent(roomToken(roomId));
      const ws = new WebSocket(
        `${WS_BASE}/ws/${roomId}?token=${token}&gamemode=${GAME_MODE}&maxplayers=${MAX_PLAYERS}`,
      );
      wsRef.current = ws;
      setStatus("connecting");

      ws.onmessage = (e) => {
        const env: Envelope = JSON.parse(e.data);
        if (env.type === "welcome") {
          if (env.config?.gameMode && env.config.gameMode !== GAME_MODE) {
            fail("wrong-game");
            return;
          }
          retry = 0;
          setMe(env.playerNumber ?? null);
          if (env.state) setState(env.state);
          setStatus("online");
          hello(ws);
        } else if (env.type === "event" && env.payload?.action === "state") {
          setClockOffset(env.payload.serverNow - Date.now());
          setState(env.payload.state);
        } else if (env.type === "error" && env.message === "room is full") {
          fail("full");
        }
      };

      ws.onclose = () => {
        if (destroyed) return;
        setStatus("offline");
        retryTimer = setTimeout(connect, Math.min(1000 * 2 ** retry, 10000));
        retry += 1;
      };
    };

    connect();

    return () => {
      destroyed = true;
      clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [roomId, hello]);

  const send = useCallback((a: ClientAction) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(a));
  }, []);

  return { status, me, state, failure, clockOffset, send };
}

// Temps restant (ms) avant `deadline` (horloge serveur), rafraîchi à chaque frame.
export function useRemaining(deadline: number, clockOffset: number, running: boolean): number {
  const compute = useCallback(
    () => Math.max(0, deadline - (Date.now() + clockOffset)),
    [deadline, clockOffset],
  );
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    setRemaining(compute());
    if (!running) return;
    let raf = 0;
    const tick = () => {
      setRemaining(compute());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [compute, running]);

  return remaining;
}
