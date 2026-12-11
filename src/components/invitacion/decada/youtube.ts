"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Música de fondo con el reproductor de YouTube escondido: suena el tema
 * entero desde el segundo 0 para cualquier invitado (no hace falta sesión).
 * El primer sonido sale del toque en la funda; después el disco y el botón
 * redondo pausan o reanudan. Al terminar, vuelve a empezar.
 */

type Jugador = {
  playVideo: () => void; pauseVideo: () => void; seekTo: (s: number, adelante: boolean) => void;
  getPlayerState: () => number; destroy: () => void;
};
type Yt = { Player: new (el: HTMLElement, op: unknown) => Jugador };
declare global { interface Window { YT?: Yt; onYouTubeIframeAPIReady?: () => void } }

const conApi = (fn: (yt: Yt) => void) => {
  if (window.YT?.Player) return fn(window.YT);
  const previo = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { previo?.(); fn(window.YT!); };
  if (!document.querySelector("script[data-yt-api]")) {
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.dataset.ytApi = "";
    document.body.appendChild(s);
  }
};

export function usarYoutube(video?: string) {
  const host = useRef<HTMLDivElement>(null);
  const jugador = useRef<Jugador | null>(null);
  const pendiente = useRef(false);
  const [suena, setSuena] = useState(false);

  useEffect(() => {
    const caja = host.current;
    if (!video || !caja) return;
    let vivo = true;
    const el = document.createElement("div");
    caja.appendChild(el);
    conApi((yt) => {
      if (!vivo) return;
      const j = new yt.Player(el, {
        width: "220", height: "220", videoId: video,
        playerVars: { playsinline: 1, controls: 0, rel: 0, disablekb: 1, fs: 0, modestbranding: 1, iv_load_policy: 3 },
        events: {
          onReady: () => { jugador.current = j; if (pendiente.current) { j.seekTo(0, true); j.playVideo(); } },
          onStateChange: (e: { data: number }) => {
            setSuena(e.data === 1);
            if (e.data === 0) { j.seekTo(0, true); j.playVideo(); }   // terminó: otra vez desde el principio
          },
        },
      });
    });
    return () => { vivo = false; try { jugador.current?.destroy(); } catch { /* ya no existe */ } jugador.current = null; caja.replaceChildren(); };
  }, [video]);

  /** Arranca desde el segundo 0 (se llama desde el toque en la funda). */
  const tocar = useCallback(() => {
    const j = jugador.current;
    if (!j) { pendiente.current = true; return; }
    j.seekTo(0, true); j.playVideo();
  }, []);
  const alternar = useCallback(() => {
    const j = jugador.current;
    if (!j) { pendiente.current = true; return; }
    if (j.getPlayerState() === 1) j.pauseVideo(); else j.playVideo();
  }, []);

  return { host, suena, tocar, alternar };
}
