"use client";

import { useId } from "react";

/**
 * Los objetos de las tres invitaciones de XV, por código: tiara, corona, moño de
 * satén, mariposa, borla, lacre e íconos. Personas nunca (van en foto).
 */

const sinDosPuntos = (s: string) => s.replace(/:/g, "");

/* ── Tiara de plata (Arco) ─────────────────────────────────── */
export function Tiara({ className = "" }: { className?: string }) {
  const id = sinDosPuntos(useId());
  const picos = [
    { x: 30, y: 74, h: 16 }, { x: 52, y: 64, h: 24 }, { x: 76, y: 56, h: 32 },
    { x: 100, y: 52, h: 46 }, { x: 124, y: 56, h: 32 }, { x: 148, y: 64, h: 24 }, { x: 170, y: 74, h: 16 },
  ];
  return (
    <svg className={`xv-tiara ${className}`} viewBox="0 0 200 104" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#b9bec8" />
          <stop offset=".7" stopColor="#f2f3f6" />
          <stop offset="1" stopColor="#8d939e" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor="#e9f1ff" />
          <stop offset="1" stopColor="#9fb0c9" />
        </radialGradient>
      </defs>
      <g fill="none" stroke={`url(#${id}p)`} strokeLinecap="round">
        {/* Banda */}
        <path d="M14 92 Q100 64 186 92" strokeWidth="5" />
        <path d="M18 98 Q100 71 182 98" strokeWidth="2" />
        {/* Filigrana: arcos entre picos */}
        {picos.slice(0, -1).map((p, i) => {
          const q = picos[i + 1];
          const mx = (p.x + q.x) / 2;
          return <path key={i} d={`M${p.x} ${p.y + 8} Q${mx} ${Math.min(p.y, q.y) - 6} ${q.x} ${q.y + 8}`} strokeWidth="2.2" />;
        })}
        {picos.map((p, i) => (
          <path key={`v${i}`} d={`M${p.x - 7} ${p.y + 12} Q${p.x} ${p.y - p.h * 0.35} ${p.x} ${p.y - p.h} Q${p.x} ${p.y - p.h * 0.35} ${p.x + 7} ${p.y + 12}`} strokeWidth="2.4" />
        ))}
        {picos.map((p, i) => (
          <path key={`c${i}`} d={`M${p.x - 4} ${p.y + 6} Q${p.x} ${p.y - 6} ${p.x + 4} ${p.y + 6}`} strokeWidth="1.6" />
        ))}
      </g>
      {/* Perlas sobre la banda */}
      {Array.from({ length: 15 }, (_, i) => {
        const t = (i + 0.5) / 15;
        const x = 14 + 172 * t;
        const y = 92 - 28 * 4 * t * (1 - t) * 0.98;
        return <circle key={i} cx={x} cy={y - 0.5} r="2.6" fill={`url(#${id}g)`} />;
      })}
      {/* Piedras */}
      {picos.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y - p.h - 3.5} r={i === 3 ? 5.5 : 3.4} fill={`url(#${id}g)`} stroke="#c9ced8" strokeWidth=".8" />
      ))}
      <path d="M100 62 l7 9 -7 11 -7-11z" fill={`url(#${id}g)`} stroke="#c9ced8" strokeWidth=".8" />
      {/* Destellos */}
      {[[100, 30], [62, 50], [140, 46], [30, 60]].map(([x, y], i) => (
        <path key={i} className="xv-destello" style={{ "--i": i } as React.CSSProperties} d={`M${x} ${y - 7} L${x + 1.4} ${y - 1.4} ${x + 7} ${y} ${x + 1.4} ${y + 1.4} ${x} ${y + 7} ${x - 1.4} ${y + 1.4} ${x - 7} ${y} ${x - 1.4} ${y - 1.4}z`} fill="#fff" />
      ))}
    </svg>
  );
}

/* ── Corona dorada (Moño) ──────────────────────────────────── */
export function Corona({ className = "" }: { className?: string }) {
  const id = sinDosPuntos(useId());
  return (
    <svg className={`xv-corona ${className}`} viewBox="0 0 160 120" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b8" />
          <stop offset=".3" stopColor="#e9b949" />
          <stop offset=".55" stopColor="#b9801f" />
          <stop offset=".75" stopColor="#f3cf6a" />
          <stop offset="1" stopColor="#8f5c12" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8d978" />
          <stop offset=".5" stopColor="#c58e27" />
          <stop offset="1" stopColor="#7d4f0e" />
        </linearGradient>
        <radialGradient id={`${id}e`} cx=".35" cy=".35" r=".7">
          <stop offset="0" stopColor="#fff9df" />
          <stop offset="1" stopColor="#d49a2c" />
        </radialGradient>
      </defs>
      <path d="M18 90 L10 30 L46 62 L80 14 L114 62 L150 30 L142 90 Z" fill={`url(#${id}o)`} stroke="#9a6716" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M46 62 L80 14 L80 90 L46 90 Z" fill="#fff" opacity=".16" />
      <path d="M10 30 L46 62 L30 90 L18 90 Z" fill="#000" opacity=".08" />
      <rect x="16" y="86" width="128" height="22" rx="4" fill={`url(#${id}b)`} stroke="#8a5a12" strokeWidth="1" />
      <path d="M20 91 H140" stroke="#fff5c9" strokeWidth="1.5" opacity=".7" />
      {[10, 80, 150].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 12 : 28} r="7" fill={`url(#${id}e)`} stroke="#9a6716" strokeWidth="1" />)}
      {[38, 80, 122].map((x, i) => <ellipse key={x} cx={x} cy="97" rx={i === 1 ? 7 : 5} ry="5" fill={i === 1 ? "#d23a6e" : "#f5d7e2"} stroke="#8a5a12" strokeWidth=".8" />)}
    </svg>
  );
}

/* ── Moño de satén (Moño) ──────────────────────────────────── */
export function Mono({ className = "", tono = "rosa" }: { className?: string; tono?: "rosa" | "marfil" | "lila" }) {
  const id = sinDosPuntos(useId());
  const c = {
    rosa: ["#f4e0e1", "#e6bfc4", "#cf9aa3", "#a86f7b"],
    marfil: ["#fffdf6", "#f1e7d2", "#dccbac", "#bfa983"],
    lila: ["#f3ebfa", "#d7c4ea", "#b49bd0", "#8d73ad"],
  }[tono];
  return (
    <svg className={`xv-mono ${className}`} viewBox="0 0 240 150" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c[0]} />
          <stop offset=".38" stopColor={c[1]} />
          <stop offset=".7" stopColor={c[2]} />
          <stop offset="1" stopColor={c[1]} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c[1]} />
          <stop offset=".5" stopColor={c[2]} />
          <stop offset="1" stopColor={c[3]} />
        </linearGradient>
        <radialGradient id={`${id}n`} cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor={c[0]} />
          <stop offset=".6" stopColor={c[1]} />
          <stop offset="1" stopColor={c[3]} />
        </radialGradient>
        <pattern id={`${id}t`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <rect width="2.4" height="1.1" fill="#fff" opacity=".1" />
        </pattern>
        <filter id={`${id}s`} x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#5a3a2a" floodOpacity=".18" />
        </filter>
      </defs>
      <g filter={`url(#${id}s)`}>
        {/* Colas */}
        <path d="M112 72 C100 96 84 118 66 140 L86 146 L92 130 L104 138 C112 112 116 92 118 76 Z" fill={`url(#${id}b)`} />
        <path d="M128 72 C140 96 156 118 174 140 L154 146 L148 130 L136 138 C128 112 124 92 122 76 Z" fill={`url(#${id}b)`} />
        {/* Lazos */}
        <path d="M118 62 C96 34 58 10 30 22 C8 32 12 72 30 90 C52 108 92 92 118 78 Z" fill={`url(#${id}a)`} />
        <path d="M122 62 C144 34 182 10 210 22 C232 32 228 72 210 90 C188 108 148 92 122 78 Z" fill={`url(#${id}a)`} />
        {/* Pliegues interiores */}
        <path d="M116 64 C92 52 62 46 40 54 C60 60 88 66 116 72 Z" fill={c[3]} opacity=".35" />
        <path d="M124 64 C148 52 178 46 200 54 C180 60 152 66 124 72 Z" fill={c[3]} opacity=".35" />
        {/* Nudo */}
        <path d="M106 56 C114 50 126 50 134 56 C138 66 138 78 134 86 C126 92 114 92 106 86 C102 76 102 66 106 56 Z" fill={`url(#${id}n)`} />
      </g>
      {/* Trama de la tela y brillo apagado de la seda */}
      <g fill={`url(#${id}t)`}>
        <path d="M118 62 C96 34 58 10 30 22 C8 32 12 72 30 90 C52 108 92 92 118 78 Z" />
        <path d="M122 62 C144 34 182 10 210 22 C232 32 228 72 210 90 C188 108 148 92 122 78 Z" />
      </g>
      <g fill="none" stroke="#fff" strokeLinecap="round" opacity=".26">
        <path d="M36 30 C58 22 86 36 108 56" strokeWidth="3" />
        <path d="M204 30 C182 22 154 36 132 56" strokeWidth="3" />
        <path d="M30 76 C50 88 78 84 104 74" strokeWidth="1.6" opacity=".6" />
        <path d="M112 60 C118 57 124 57 128 60" strokeWidth="2" />
      </g>
    </svg>
  );
}

/** Una cinta de satén de lado a lado con el moño en el medio. */
export function CintaMono({ tono = "rosa", className = "" }: { tono?: "rosa" | "marfil" | "lila"; className?: string }) {
  return (
    <div className={`xv-cinta xv-cinta--${tono} ${className}`} aria-hidden="true">
      <span className="xv-cinta__banda" />
      <Mono tono={tono} />
    </div>
  );
}

/* ── Mariposa (Moño) ───────────────────────────────────────── */
export function Mariposa({ className = "", estilo }: { className?: string; estilo?: React.CSSProperties }) {
  const id = sinDosPuntos(useId());
  return (
    <span className={`xv-mariposa ${className}`} style={estilo} aria-hidden="true">
      <svg viewBox="0 0 100 80">
        <defs>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f7e3e4" />
            <stop offset=".55" stopColor="#dba6b0" />
            <stop offset="1" stopColor="#a96877" />
          </linearGradient>
        </defs>
        <g className="xv-mariposa__ala xv-mariposa__ala--i">
          <path d="M49 38 C40 14 22 2 8 8 C-2 14 6 34 22 40 C10 46 8 64 20 70 C32 74 44 58 49 44 Z" fill={`url(#${id}a)`} opacity=".92" />
          <path d="M47 38 C38 24 26 14 14 12 M47 40 C34 38 22 36 14 30 M47 44 C38 50 28 58 22 64" stroke="#fff" strokeWidth="1" fill="none" opacity=".7" />
        </g>
        <g className="xv-mariposa__ala xv-mariposa__ala--d">
          <path d="M51 38 C60 14 78 2 92 8 C102 14 94 34 78 40 C90 46 92 64 80 70 C68 74 56 58 51 44 Z" fill={`url(#${id}a)`} opacity=".92" />
          <path d="M53 38 C62 24 74 14 86 12 M53 40 C66 38 78 36 86 30 M53 44 C62 50 72 58 78 64" stroke="#fff" strokeWidth="1" fill="none" opacity=".7" />
        </g>
        <path d="M50 30 C52 40 52 54 50 64 C48 54 48 40 50 30 Z" fill="#7a3550" />
        <path d="M50 31 C48 24 44 20 40 18 M50 31 C52 24 56 20 60 18" stroke="#7a3550" strokeWidth="1" fill="none" />
      </svg>
    </span>
  );
}

/* ── Borla (Sobre) ─────────────────────────────────────────── */
export function Borla({ className = "" }: { className?: string }) {
  const id = sinDosPuntos(useId());
  return (
    <svg className={`xv-borla ${className}`} viewBox="0 0 60 190" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7c5f9c" />
          <stop offset=".45" stopColor="#c7b0e0" />
          <stop offset="1" stopColor="#7c5f9c" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6e5290" />
          <stop offset=".4" stopColor="#d9c8ee" />
          <stop offset=".7" stopColor="#a68bc6" />
          <stop offset="1" stopColor="#5f4580" />
        </linearGradient>
      </defs>
      {/* Cordón */}
      <path d="M30 0 C26 20 34 40 30 62" stroke="#a48cc2" strokeWidth="2.4" fill="none" />
      <path d="M30 0 C26 20 34 40 30 62" stroke="#e7dcf3" strokeWidth=".8" fill="none" strokeDasharray="3 3" />
      {/* Hilos */}
      <g stroke={`url(#${id}h)`} strokeWidth="1.3" strokeLinecap="round">
        {Array.from({ length: 19 }, (_, i) => {
          const x = 18 + i * (24 / 18);
          const fin = 22 + (x - 30) * 1.4;
          return <path key={i} d={`M${x} 84 Q${(x + 30 + fin) / 2 - 15} 140 ${30 + fin - 22 + (i % 3)} ${182 - (i % 4) * 2}`} fill="none" />;
        })}
      </g>
      {/* Cabeza */}
      <path d="M22 62 C22 56 38 56 38 62 L40 78 C40 84 20 84 20 78 Z" fill={`url(#${id}c)`} />
      <ellipse cx="30" cy="84" rx="13" ry="4" fill={`url(#${id}c)`} />
      <path d="M21 70 H39 M21 74 H39" stroke="#f1e9fa" strokeWidth=".7" opacity=".8" />
    </svg>
  );
}

/* ── Lacre (Sobre) ─────────────────────────────────────────── */
export function Lacre({ letras, className = "", partido = false }: { letras: string; className?: string; partido?: boolean }) {
  const id = sinDosPuntos(useId());
  const borde = "M60 4 C74 3 86 10 95 18 C106 26 116 38 116 54 C118 70 112 84 104 94 C94 106 80 116 62 116 C46 117 30 112 20 102 C9 92 4 76 4 60 C3 44 10 30 20 20 C30 10 44 5 60 4 Z";
  const cara = (
    <>
      <path d={borde} fill={`url(#${id}w)`} />
      <circle cx="60" cy="60" r="40" fill="none" stroke="#6f5590" strokeWidth="2.5" opacity=".55" />
      <circle cx="60" cy="60" r="40" fill="none" stroke="#efe6f8" strokeWidth="1" opacity=".55" transform="translate(-1 -1)" />
      <circle cx="60" cy="60" r="34" fill={`url(#${id}i)`} />
      <text x="60.8" y="73.8" textAnchor="middle" className="xv-lacre__letras" fill="#f4ecfb" opacity=".7">{letras}</text>
      <text x="60" y="73" textAnchor="middle" className="xv-lacre__letras" fill="#4f3870">{letras}</text>
      <path d="M26 34 C34 22 48 16 60 15" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".45" fill="none" />
    </>
  );
  return (
    <svg className={`xv-lacre ${className}`} data-partido={partido} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}w`} cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor="#ddcdf0" />
          <stop offset=".5" stopColor="#ab92cc" />
          <stop offset="1" stopColor="#6f5592" />
        </radialGradient>
        <radialGradient id={`${id}i`} cx=".6" cy=".65" r=".75">
          <stop offset="0" stopColor="#c8b4e2" />
          <stop offset="1" stopColor="#9a7fbf" />
        </radialGradient>
        <clipPath id={`${id}L`}><path d="M0 0 H62 L56 30 L66 52 L54 78 L63 120 H0Z" /></clipPath>
        <clipPath id={`${id}R`}><path d="M120 0 H62 L56 30 L66 52 L54 78 L63 120 H120Z" /></clipPath>
      </defs>
      <g className="xv-lacre__mitad xv-lacre__mitad--i" clipPath={`url(#${id}L)`}>{cara}</g>
      <g className="xv-lacre__mitad xv-lacre__mitad--d" clipPath={`url(#${id}R)`}>{cara}</g>
    </svg>
  );
}

/* ── Íconos de línea ───────────────────────────────────────── */
const ICONOS: Record<string, React.ReactNode> = {
  iglesia: <><path d="M12 2v4M10 4h4M12 6l-6 5v10h12V11z" /><path d="M10 21v-5a2 2 0 0 1 4 0v5M4 21h16" /></>,
  copas: <><path d="M6 3h5l-.6 5a2 2 0 0 1-3.8 0zM13 3h5l-.6 5a2 2 0 0 1-3.8 0zM8.5 10v9M15.5 10v9M6 19h5M13 19h5" /><path d="M11 6l2-1" /></>,
  regalo: <><rect x="3" y="9" width="18" height="12" rx="1" /><path d="M2 9h20v-3H2zM12 6v15M12 6C10 2 6 2 7 5s5 1 5 1M12 6c2-4 6-4 5-1s-5 1-5 1" /></>,
  sobre: <><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m3.5 6 8.5 7 8.5-7" /></>,
  calendario: <><rect x="3" y="5" width="18" height="16" rx="1.5" /><path d="M3 9h18M8 3v4M16 3v4" /><path d="M12 18s-3.5-2.200-3.5-4.200A1.800 1.800 0 0 1 12 13a1.800 1.800 0 0 1 3.500.800C15.500 15.800 12 18 12 18z" /></>,
  tiara: <><path d="M4 17c5-2 11-2 16 0M5 16l-1-6 4 3 4-6 4 6 4-3-1 6" /><circle cx="12" cy="6" r="1" /></>,
  vals: <><path d="M9 18V6l10-2v12" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="16.500" cy="16" r="2.500" /></>,
  camara: <><path d="M3 8h4l2-3h6l2 3h4v12H3z" /><circle cx="12" cy="13.500" r="3.500" /></>,
  bola: <><circle cx="12" cy="13" r="7" /><path d="M5 13h14M12 6v14M7 8.500c3 1.500 7 1.500 10 0M7 17.500c3-1.500 7-1.500 10 0M12 2v4" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  coctel: <><path d="M5 4h14l-7 8zM12 12v8M8 20h8M15 4l3-2" /></>,
  cubiertos: <><path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2.500 1-4 4-4 8h4" /></>,
  luna: <><path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z" /></>,
  traje: <><path d="M8 3h8l4 4-3 2v12H7V9L4 7z" /><path d="m10 3 2 5 2-5M12 8v13" /></>,
  vestido: <><path d="M9 3h6l-1 5 5 13H5l5-13z" /><path d="M10 8h4" /></>,
};
export function Icono({ nombre, className = "" }: { nombre: keyof typeof ICONOS | string; className?: string }) {
  return (
    <svg className={`xv-icono ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      {ICONOS[nombre] ?? ICONOS.reloj}
    </svg>
  );
}

/** Ícono por hito del cronograma, por palabra clave. */
export const iconoDe = (titulo: string) => {
  const t = titulo.toLowerCase();
  if (t.includes("cóctel") || t.includes("coctel")) return "coctel";
  if (t.includes("llegada")) return "tiara";
  if (t.includes("vals")) return "vals";
  if (t.includes("foto")) return "camara";
  if (t.includes("recep") || t.includes("cena")) return "cubiertos";
  if (t.includes("pista") || t.includes("fiesta") && !t.includes("fin")) return "bola";
  if (t.includes("fin") || t.includes("despedida")) return "luna";
  return "reloj";
};
