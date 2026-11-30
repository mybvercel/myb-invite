"use client";

import { useEffect, useState } from "react";
import type { Lugar } from "@/invitaciones/tipos";
import { DIAS, MESES, type usarMusica } from "../comun/piezas";

/** Borde de papel rasgado para clip-path: arriba, abajo o los dos. Sin azar: siempre el mismo. */
export function rasgado(lados: "arriba" | "abajo" | "ambos", alto = 3.2, pasos = 34) {
  const r = (i: number) => {
    const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const arriba: string[] = [];
  const abajo: string[] = [];
  for (let i = 0; i <= pasos; i++) {
    const x = (i / pasos) * 100;
    arriba.push(`${x.toFixed(2)}% ${(r(i) * alto).toFixed(2)}%`);
    abajo.push(`${(100 - x).toFixed(2)}% ${(100 - r(i + 50) * alto).toFixed(2)}%`);
  }
  const a = lados === "abajo" ? ["0% 0%", "100% 0%"] : arriba;
  const b = lados === "arriba" ? ["100% 100%", "0% 100%"] : abajo;
  return `polygon(${[...a, ...b].join(", ")})`;
}

export const enlaceMapa = (l: Lugar) => {
  let q = `${l.titulo}, ${l.direccion}`;
  try { q = new URL(l.mapa).searchParams.get("q") ?? q; } catch { /* queda el armado */ }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

/** Pétalos que caen una vez. */
export function Petalos({ cuantos = 22, activo, className = "" }: { cuantos?: number; activo: boolean; className?: string }) {
  if (!activo) return null;
  return (
    <div className={`xv-petalos ${className}`} aria-hidden="true">
      {Array.from({ length: cuantos }, (_, i) => {
        const r = (k: number) => { const x = Math.sin((i + 1) * k) * 1e4; return x - Math.floor(x); };
        return (
          <i
            key={i}
            style={{
              left: `${r(3.1) * 100}%`,
              animationDelay: `${r(7.7) * 1.6}s`,
              animationDuration: `${3.8 + r(5.3) * 2.6}s`,
              "--giro": `${(r(9.1) - 0.5) * 720}deg`,
              "--deriva": `${(r(2.3) - 0.5) * 34}vw`,
              "--t": 0.6 + r(4.4) * 0.8,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}

/** El reproductor "Dale play": es el control real de la música. */
export function Reproductor({ m }: { m: ReturnType<typeof usarMusica> }) {
  const [avance, setAvance] = useState(0);
  useEffect(() => {
    if (!m.suena) return;
    let cuadro = 0;
    const mover = () => {
      const a = m.audio.current;
      if (a?.duration) setAvance(a.currentTime / a.duration);
      cuadro = requestAnimationFrame(mover);
    };
    mover();
    return () => cancelAnimationFrame(cuadro);
  }, [m.suena, m.audio]);
  const saltar = (s: number) => {
    const a = m.audio.current;
    if (!a) return;
    a.currentTime = s < 0 ? 0 : Math.min((a.duration || 0) - 1, a.currentTime + s);
    if (a.paused) m.tocar();
  };
  return (
    <div className="xv-repro">
      <div className="xv-repro__barra" role="progressbar" aria-label="Avance de la canción" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}>
        <span style={{ width: `${avance * 100}%` }} />
        <i style={{ left: `${avance * 100}%` }} />
      </div>
      <div className="xv-repro__botones">
        <svg className="xv-repro__chico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3c5 0 7 10 12 10h3M18 14l3 3-3 3M3 17h3c1.500 0 2.800-.900 3.800-2.200M13.200 9.200C14.200 7.900 15.500 7 18 7h3M18 4l3 3-3 3" /></svg>
        <button type="button" aria-label="Desde el principio" onClick={() => saltar(-1)}><svg viewBox="0 0 24 24"><path d="M7 5v14M19 5 9 12l10 7z" /></svg></button>
        <button type="button" className="xv-repro__play" aria-label={m.suena ? "Pausar la música" : "Reproducir la música"} onClick={m.alternar}>
          {m.suena ? <svg viewBox="0 0 24 24"><path d="M8 5h3v14H8zM13 5h3v14h-3z" /></svg> : <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
        </button>
        <button type="button" aria-label="Adelantar" onClick={() => saltar(15)}><svg viewBox="0 0 24 24"><path d="M17 5v14M5 5l10 7-10 7z" /></svg></button>
        <svg className="xv-repro__chico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3" /></svg>
      </div>
    </div>
  );
}

/** Borde barbado de papel de algodón (deckle) en los cuatro lados, en px: no depende del tamaño. */
export function deckle(semilla = 1, alto = 3.5, pasos = 44) {
  const r = (i: number) => { const x = Math.sin((i + semilla * 97) * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const j = (i: number) => (r(i) * alto + r(i * 3.1) * alto * 0.5).toFixed(1);
  const p: string[] = [];
  for (let i = 0; i < pasos; i++) p.push(`${((i / pasos) * 100).toFixed(2)}% ${j(i)}px`);
  for (let i = 0; i < pasos; i++) p.push(`calc(100% - ${j(i + 200)}px) ${((i / pasos) * 100).toFixed(2)}%`);
  for (let i = 0; i < pasos; i++) p.push(`${(100 - (i / pasos) * 100).toFixed(2)}% calc(100% - ${j(i + 400)}px)`);
  for (let i = 0; i < pasos; i++) p.push(`${j(i + 600)}px ${(100 - (i / pasos) * 100).toFixed(2)}%`);
  return `polygon(${p.join(", ")})`;
}

/**
 * Lo que el invitado viene a buscar, en el orden en que lo busca: el día en
 * palabras, la hora y el lugar. Grande, en tinta oscura; la dirección, chica.
 */
export function Ficha({ fecha, lugares, nombres }: { fecha: Date; lugares: Lugar[]; nombres?: string[] }) {
  return (
    <div className="xv-ficha">
      <p className="xv-ficha__dia">{DIAS[fecha.getDay()]}</p>
      <p className="xv-ficha__fecha">{fecha.getDate()} de {MESES[fecha.getMonth()].toLowerCase()}</p>
      <p className="xv-ficha__anio">de {fecha.getFullYear()}</p>
      {lugares.map((l, i) => (
        <div key={l.titulo} className="xv-ficha__lugar">
          <p className="xv-ficha__hora">{nombres?.[i] && <span>{nombres[i]}</span>}{l.hora} h</p>
          <p className="xv-ficha__sitio">{l.titulo}</p>
          <p className="xv-ficha__dir">{l.direccion}</p>
        </div>
      ))}
    </div>
  );
}
