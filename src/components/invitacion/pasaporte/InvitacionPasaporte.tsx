"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { calcularFaltante, parsearFecha, type Faltante } from "@/invitaciones/fecha";
import type { InvitacionEscena as Datos } from "@/invitaciones/tipos";
import Formulario from "../comun/Formulario";
import { Copiable, DIAS, Llega, MESES, conTeclado, dos, enlaceCalendario, usarArrastre, usarAvance, usarMusica, usarTapa } from "../comun/piezas";
import type { Personal } from "../personal";
import { Abierta } from "../rasgado/abierta";

/**
 * Estilo "Pasaporte": documentación de viaje de primera clase. La entrada es
 * la tapa de un pasaporte de tela azul con el emblema en plata: se desliza y se
 * abre como un libro. Después, cinco pantallas con una idea cada una:
 *  1. apertura con nombres, fecha y cuenta regresiva grande;
 *  2. página de datos del pasaporte (quién invita);
 *  3. tarjeta de embarque: fecha, hora, lugar, vestimenta y los tres botones;
 *  4. itinerario en sellos;
 *  5. cierre con el recordatorio y la confirmación.
 * Mínimos de letra: 16 px lectura, 13 px etiquetas, 24 a 40 px datos clave.
 */

/* ── Utilidades ────────────────────────────────────────────── */

const sinTilde = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const codigo = (s: string) => sinTilde(s).replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase();
const corto = (f: Date) => `${dos(f.getDate())} ${MESES[f.getMonth()].slice(0, 3).toUpperCase()} ${f.getFullYear()}`;

/** El fondo de seguridad de las páginas: ondas entrelazadas como en los billetes. */
const GUILLOCHE = (() => {
  const W = 240, H = 120, lineas: string[] = [];
  for (let k = 0; k < 9; k++) {
    for (const signo of [1, -1]) {
      let d = "";
      for (let x = 0; x <= W; x += 4) {
        const y = H / 2 + signo * (44 * Math.sin((2 * Math.PI * x) / W + (k * Math.PI) / 9) + 14 * Math.sin((6 * Math.PI * x) / W));
        d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
      }
      lineas.push(`<path d='${d}'/>`);
    }
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><g fill='none' stroke='%230b2f63' stroke-width='.5' opacity='.13'>${lineas.join("")}</g></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E").replace(/"/g, "'")}")`;
})();

/* ── El emblema: globo, órbita, avión de papel e iniciales ── */

function Emblema({ iniciales, className = "" }: { iniciales: [string, string]; className?: string }) {
  const id = useId().replace(/:/g, "");
  const r = 62;
  const paralelos = [-42, -21, 0, 21, 42].map((y) => {
    const w = Math.sqrt(r * r - y * y);
    return `M${100 - w} ${100 + y}Q100 ${100 + y + (y === 0 ? 0 : y > 0 ? -5 : 5)} ${100 + w} ${100 + y}`;
  });
  return (
    <svg className={`pa-emblema ${className}`} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--pa-plata-1)" /><stop offset=".45" stopColor="var(--pa-plata-2)" /><stop offset=".55" stopColor="var(--pa-plata-1)" /><stop offset="1" stopColor="var(--pa-plata-3)" />
        </linearGradient>
        {/* El globo no pasa por detrás de las iniciales: se recorta, así sirve sobre cuero o papel. */}
        <mask id={`${id}m`}><rect width="200" height="200" fill="#fff" /><circle cx="100" cy="100" r="31" fill="#000" /></mask>
      </defs>
      <g fill="none" stroke={`url(#${id}p)`} strokeLinecap="round" mask={`url(#${id}m)`}>
        <circle cx="100" cy="100" r={r} strokeWidth="2.2" />
        {[53.7, 31].map((rx) => <ellipse key={rx} cx="100" cy="100" rx={rx} ry={r} strokeWidth="1" />)}
        <path d="M100 38v124" strokeWidth="1" />
        {paralelos.map((d) => <path key={d} d={d} strokeWidth="1" />)}
        <ellipse cx="100" cy="100" rx="94" ry="30" transform="rotate(-22 100 100)" strokeWidth="1.4" />
      </g>
      <circle cx="100" cy="100" r="31" fill="none" stroke={`url(#${id}p)`} strokeWidth="1" />
      <text x="100" y="111" textAnchor="middle" fill={`url(#${id}p)`} className="pa-emblema__letras">{iniciales[0]}<tspan className="pa-emblema__y">&amp;</tspan>{iniciales[1]}</text>
      {/* El avión de papel sobre la órbita, de frente al recorrido. */}
      <path d="M0 0 16 6 0 12 4 6Z M4 6 16 6" transform="translate(170 52) rotate(-38)" fill={`url(#${id}p)`} stroke={`url(#${id}p)`} strokeWidth=".6" strokeLinejoin="round" />
    </svg>
  );
}

const Chip = () => (
  <svg className="pa-chip" viewBox="0 0 40 26" aria-hidden="true">
    <rect x="1" y="1" width="38" height="24" rx="3" /><circle cx="20" cy="13" r="6" /><path d="M1 13h13M26 13h13" />
  </svg>
);

const AVION = "M-7-1.2 4-1.2 7.5 0 4 1.2-7 1.2ZM-1-1.2-4.5-7.5H-2.2L3.5-1.2ZM-1 1.2-4.5 7.5H-2.2L3.5 1.2ZM-6.5-1.2-7.8-4.2H-6.2L-4.5-1.2ZM-6.5 1.2-7.8 4.2H-6.2L-4.5 1.2Z";

/* ── La tapa ───────────────────────────────────────────────── */

function Tapa({ nombres, iniciales, fecha, saludo, alAbrir }: { nombres: string; iniciales: [string, string]; fecha: string; saludo?: string; alAbrir: () => void }) {
  const { estado, abrir } = usarTapa(2900, alAbrir);
  const libro = useRef<HTMLDivElement>(null);
  const [arrastra, setArrastra] = useState(false);
  const fijar = (v: number) => libro.current?.style.setProperty("--abre", v.toFixed(3));
  const abrirYa = () => { setArrastra(false); fijar(1); abrir(); };

  const arrastre = usarArrastre({
    alMover: (dx) => { if (estado !== "cerrada") return; setArrastra(true); fijar(Math.max(0, Math.min(0.75, -dx / 260))); },
    alSoltar: (dx, _dy, toque) => {
      if (estado !== "cerrada") return;
      setArrastra(false);
      if (toque || dx < -50) abrirYa();
      else fijar(0);
    },
  });

  if (estado === "fuera") return null;
  return (
    <div role="button" tabIndex={0} aria-label={`Abrir el pasaporte de ${nombres}`} className="cm-tapa pa-tapa" data-estado={estado} onKeyDown={conTeclado(abrirYa)} {...arrastre}>
      <div ref={libro} className="pa-libro" data-arrastra={arrastra}>
        <div className="pa-libro__hoja">
          <Emblema iniciales={iniciales} className="pa-libro__marca" />
          <p className="pa-libro__bienvenida">Bienvenidos a bordo</p>
          <p className="pa-libro__nombres">{nombres}</p>
        </div>
        <div className="pa-cubierta">
          <div className="pa-cubierta__frente">
            <p className="pa-foil pa-cubierta__arriba">{nombres}</p>
            <Emblema iniciales={iniciales} className="pa-cubierta__emblema" />
            <p className="pa-foil pa-cubierta__titulo">Pasaporte</p>
            <p className="pa-foil pa-cubierta__fecha">{fecha}</p>
            <Chip />
          </div>
          <div className="pa-cubierta__dorso" />
        </div>
      </div>
      <div className="pa-tapa__pie">
        {saludo && <p className="pa-tapa__para">Invitación para {saludo}</p>}
        <p className="cm-tapa__indica">Deslizá la tapa para abrir</p>
      </div>
    </div>
  );
}

/* ── Piezas de adentro ─────────────────────────────────────── */

/** Código de barras que sale del texto: siempre el mismo para la misma pareja. */
function Barras({ texto }: { texto: string }) {
  let x = 0, semilla = [...texto].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const azar = () => ((semilla = (semilla * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const barras: [number, number][] = [];
  while (x < 196) {
    const w = 1 + Math.floor(azar() * 3.2);
    barras.push([x + w / 2, w]);
    x += w + 1 + Math.floor(azar() * 2.4);
  }
  return (
    <svg className="pa-barras" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
      {barras.map(([bx, w], i) => <path key={i} d={`M${bx} 0v40`} strokeWidth={w} />)}
    </svg>
  );
}

type Forma = "circulo" | "rect" | "octogono" | "ovalo" | "estampilla" | "feston";
const FORMAS: Forma[] = ["estampilla", "feston", "estampilla", "circulo", "feston"];
const TINTAS = ["var(--pa-azul)", "var(--pa-petroleo)", "var(--pa-marino)"];

/** Azar con semilla: el mismo sello sale siempre igual (rayas, bordes). */
const semillado = (texto: string) => {
  let x = [...texto].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);
  return () => ((x = (x * 1103515245 + 12345) >>> 0) % 10000) / 10000;
};

/** El dibujo de cada momento, en línea: anillos, copas, plato, notas o avión. */
function Dibujo({ titulo, x, y }: { titulo: string; x: number; y: number }) {
  const t = sinTilde(titulo).toLowerCase();
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let d: React.ReactNode;
  if (/ceremon|civil|iglesia|boda/.test(t)) d = <g {...trazo}><circle cx="-8" cy="4" r="12" /><circle cx="9" cy="4" r="12" /><path d="M-13-12l5-6 5 6z" fill="currentColor" strokeWidth="1.5" /></g>;
  else if (/coctel|brindis|recepcion/.test(t)) d = <g {...trazo}><g transform="rotate(-12)"><path d="M-22-16h14l-2 13a5 5 0 0 1-10 0zM-15 2v14M-21 16h12" /></g><g transform="rotate(12)"><path d="M8-16h14l-2 13a5 5 0 0 1-10 0zM15 2v14M9 16h12" /></g></g>;
  else if (/cena|almuerzo|banquete/.test(t)) d = <g {...trazo}><circle r="13" /><circle r="7" strokeWidth="2" /><path d="M-25-14v28M-28-14v7a3 3 0 0 0 6 0v-7M24-14c5 5 5 13 0 15v13" /></g>;
  else if (/fiesta|baile|pista/.test(t)) d = <g {...trazo}><path d="M-8 10V-14l20-5v24" /><ellipse cx="-12" cy="10" rx="6" ry="4.5" fill="currentColor" /><ellipse cx="8" cy="5" rx="6" ry="4.5" fill="currentColor" /><path d="M-8-8l20-5" /></g>;
  else d = <path d={AVION} transform="rotate(-12) scale(2.6)" fill="currentColor" />;
  return <g transform={`translate(${x} ${y})`}>{d}</g>;
}

/**
 * Un sello de goma o una estampilla vieja: tinta despareja, bordes comidos y
 * rayas finas de uso. Letra grande: se tiene que leer.
 */
function Sello({ forma, titulo, grande, anillo, tinta = "var(--pa-azul)" }: { forma: Forma; titulo: string; grande: string; anillo?: string; tinta?: string }) {
  const id = useId().replace(/:/g, "");
  const ancho = forma === "rect" || forma === "ovalo" ? 220 : 200;
  const alto = forma === "rect" || forma === "ovalo" ? 150 : 200;
  const cx = ancho / 2, cy = alto / 2;
  const largo = grande.length > 5;
  const azar = semillado(titulo + grande + forma);
  const octo = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(" ");
  // Festón: un círculo con ondas, como los sellos postales redondos.
  const feston = (r: number, a: number, n: number) => Array.from({ length: 241 }, (_, i) => {
    const t = (i / 240) * Math.PI * 2, rr = r + a * Math.cos(n * t);
    return `${i ? "L" : "M"}${(cx + rr * Math.cos(t)).toFixed(1)} ${(cy + rr * Math.sin(t)).toFixed(1)}`;
  }).join("") + "Z";
  // Perforado de estampilla: medias lunas mordidas en los cuatro bordes.
  const dientes: [number, number][] = [];
  for (let k = 8; k <= 192; k += 15.33) dientes.push([k, 0], [k, 200], [0, k], [200, k]);
  // Rayas de uso: finas, en diagonal, del color del papel.
  const rayas = Array.from({ length: 9 }, () => {
    const x1 = azar() * ancho, y1 = azar() * alto, l = 20 + azar() * 70, a = -0.5 + azar() * 1.2;
    return { d: `M${x1.toFixed(1)} ${y1.toFixed(1)}l${(l * Math.cos(a)).toFixed(1)} ${(l * Math.sin(a)).toFixed(1)}`, w: (0.8 + azar() * 1.8).toFixed(2) };
  });
  const conDibujo = forma === "estampilla" || forma === "feston";
  const tituloLargo = titulo.length > 7 ? { textLength: ancho * (conDibujo ? 0.56 : forma === "circulo" || forma === "octogono" ? 0.6 : 0.66), lengthAdjust: "spacingAndGlyphs" as const } : {};
  return (
    <svg className={`pa-sello pa-sello--${forma}`} viewBox={`0 0 ${ancho} ${alto}`} style={{ color: tinta }} role="img" aria-label={`${titulo}, ${grande}`}>
      <defs>
        <filter id={`${id}g`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed={Math.floor(azar() * 90)} />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
        {forma === "estampilla" && (
          <mask id={`${id}m`}>
            <rect width="200" height="200" fill="#fff" />
            {dientes.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="5.6" fill="#000" />)}
            <rect x="19" y="19" width="162" height="162" fill="#000" />
          </mask>
        )}
        {forma === "feston" && <clipPath id={`${id}c`}><circle cx={cx} cy={cy} r="74" /></clipPath>}
      </defs>
      <g filter={`url(#${id}g)`}>
        <g fill="none" stroke="currentColor">
          {forma === "circulo" && <><circle cx={cx} cy={cy} r="95" strokeWidth="6" /><circle cx={cx} cy={cy} r="82" strokeWidth="2.4" strokeDasharray="1.5 4" /><path id={`${id}a`} d={`M${cx - 84} ${cy}a84 84 0 1 1 168 0a84 84 0 1 1-168 0`} stroke="none" /></>}
          {forma === "rect" && <><rect x="5" y="5" width="210" height="140" rx="6" strokeWidth="6" /><rect x="15" y="15" width="190" height="120" rx="3" strokeWidth="2.4" /></>}
          {forma === "octogono" && <><polygon points={octo(96)} strokeWidth="6" /><polygon points={octo(85)} strokeWidth="2.4" /></>}
          {forma === "ovalo" && <><ellipse cx={cx} cy={cy} rx="106" ry="70" strokeWidth="6" /><ellipse cx={cx} cy={cy} rx="95" ry="59" strokeWidth="2.4" /></>}
          {forma === "estampilla" && <rect x="26" y="26" width="148" height="148" strokeWidth="2.2" />}
          {forma === "feston" && <><path d={feston(93, 3.4, 34)} strokeWidth="5" /><circle cx={cx} cy={cy} r="80" strokeWidth="2.2" /></>}
        </g>
        {forma === "estampilla" && <rect width="200" height="200" fill="currentColor" mask={`url(#${id}m)`} />}
        {forma === "feston" && <rect x="0" y="124" width="200" height="60" fill="currentColor" clipPath={`url(#${id}c)`} />}
        <g fill="currentColor" textAnchor="middle" className="pa-sello__letras">
          {forma === "circulo" && anillo && <text fontSize="13" letterSpacing="3"><textPath href={`#${id}a`}>{`${anillo} · ${anillo} ·`}</textPath></text>}
          {conDibujo ? (
            <>
              {forma === "feston" ? (
                <>
                  {/* Como los sellos postales redondos: dibujo, hora grande y el nombre calado en la franja. */}
                  <Dibujo titulo={titulo} x={cx} y={52} />
                  <text x={cx} y={114} fontSize={largo ? 40 : 50} fontWeight="700">{grande}</text>
                  <text x={cx} y={153} fontSize="24" fontWeight="700" className="pa-sello__calada" {...(titulo.length > 7 ? { textLength: 104, lengthAdjust: "spacingAndGlyphs" as const } : {})}>{titulo.toUpperCase()}</text>
                </>
              ) : (
                <>
                  <Dibujo titulo={titulo} x={cx} y={62} />
                  <text x={cx} y={112} fontSize="27" fontWeight="700" {...tituloLargo}>{titulo.toUpperCase()}</text>
                  <text x={cx} y={160} fontSize={largo ? 38 : 48} fontWeight="700">{grande}</text>
                </>
              )}
            </>
          ) : (
            <>
              <text x={cx} y={cy - 18} fontSize="32" fontWeight="700" {...tituloLargo}>{titulo.toUpperCase()}</text>
              <text x={cx} y={cy + 40} fontSize={largo ? 44 : 62} fontWeight="700" {...(largo ? { textLength: ancho * 0.68, lengthAdjust: "spacingAndGlyphs" } : {})}>{grande}</text>
            </>
          )}
        </g>
      </g>
      <g className="pa-sello__rayas" fill="none" strokeLinecap="round">
        {rayas.map((r, k) => <path key={k} d={r.d} strokeWidth={r.w} />)}
      </g>
    </svg>
  );
}

/* ── Paisajes grabados ──────────────────────────────────────
   Como las páginas del pasaporte noruego de Neue Design Studio: cada página
   tiene su paisaje dibujado sólo con líneas paralelas finas (grabado en cobre,
   xilografía). Acá, las sierras de Córdoba y un sol rayado. Las líneas de cada
   cordón siguen su forma y tapan a los de atrás. */
type Escena = { alto: number; sol?: [number, number, number]; capas: { base: number; alto: number; paso: number; tinta: number; picos: number }[]; semilla: string };
const ESCENAS: Record<"apertura" | "datos" | "visados", Escena> = {
  apertura: { alto: 860, sol: [78, 118, 40], semilla: "sierras-1", capas: [
    { base: 640, alto: 150, paso: 5.5, tinta: 0.2, picos: 4 },
    { base: 720, alto: 130, paso: 4.4, tinta: 0.27, picos: 5 },
    { base: 800, alto: 95, paso: 3.6, tinta: 0.34, picos: 6 },
  ] },
  datos: { alto: 520, sol: [86, 300, 34], semilla: "sierras-2", capas: [
    { base: 430, alto: 120, paso: 5, tinta: 0.18, picos: 3 },
    { base: 500, alto: 90, paso: 3.8, tinta: 0.24, picos: 5 },
  ] },
  visados: { alto: 1100, sol: [300, 150, 52], semilla: "sierras-3", capas: [
    { base: 760, alto: 300, paso: 6, tinta: 0.12, picos: 3 },
    { base: 900, alto: 260, paso: 5, tinta: 0.16, picos: 4 },
    { base: 1040, alto: 210, paso: 4, tinta: 0.2, picos: 6 },
  ] },
};

function Paisaje({ escena }: { escena: keyof typeof ESCENAS }) {
  const id = useId().replace(/:/g, "");
  const { alto: H, sol, capas, semilla } = ESCENAS[escena];
  const W = 400;
  const azar = semillado(semilla);
  // Cada cordón: picos en forma de carpa con un poco de aspereza.
  const cordones = capas.map((c) => {
    const picos = Array.from({ length: c.picos }, () => ({ x: -40 + azar() * (W + 80), h: 0.45 + azar() * 0.55, w: 70 + azar() * 110 }));
    const ruido = Array.from({ length: 4 }, () => [0.02 + azar() * 0.06, azar() * 6.28] as const);
    const y = (x: number) => {
      const f = Math.max(0.08, ...picos.map((p) => p.h * Math.max(0, 1 - Math.abs(x - p.x) / p.w)));
      const r = ruido.reduce((a, [k, fase]) => a + Math.sin(x * k + fase), 0) * 0.025;
      return c.base - c.alto * (f + r);
    };
    const xs = Array.from({ length: W / 4 + 1 }, (_, i) => i * 4);
    const silueta = `M0 ${H}` + xs.map((x) => `L${x} ${y(x).toFixed(1)}`).join("") + `L${W} ${H}Z`;
    const lineas: string[] = [];
    for (let k = 0; k * c.paso < H - c.base + c.alto + 4; k++) {
      lineas.push(xs.map((x, i) => `${i ? "L" : "M"}${x} ${(y(x) + k * c.paso).toFixed(1)}`).join(""));
    }
    return { silueta, lineas, tinta: c.tinta };
  });
  return (
    <svg className="pa-paisaje" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {sol && (
        <g fill="none" stroke="var(--pa-azul)" strokeWidth="0.6">
          {[1, 2, 3, 4].map((k) => <circle key={k} cx={sol[0]} cy={sol[1]} r={sol[2] + k * 9} opacity={0.16 - k * 0.03} />)}
          <clipPath id={`${id}s`}><circle cx={sol[0]} cy={sol[1]} r={sol[2]} /></clipPath>
          <g clipPath={`url(#${id}s)`} opacity="0.3">
            {Array.from({ length: Math.ceil((sol[2] * 2) / 3.2) }, (_, k) => <path key={k} d={`M${sol[0] - sol[2]} ${(sol[1] - sol[2] + k * 3.2).toFixed(1)}h${sol[2] * 2}`} />)}
          </g>
          <circle cx={sol[0]} cy={sol[1]} r={sol[2]} opacity="0.35" />
        </g>
      )}
      {cordones.map((c, i) => (
        <g key={i}>
          <clipPath id={`${id}c${i}`}><path d={c.silueta} /></clipPath>
          <path d={c.silueta} className="pa-paisaje__tapa" />
          <g clipPath={`url(#${id}c${i})`} fill="none" stroke="var(--pa-azul)" strokeWidth="0.6" opacity={c.tinta}>
            {c.lineas.map((d, k) => <path key={k} d={d} />)}
          </g>
        </g>
      ))}
    </svg>
  );
}

/** La cuenta hasta la hora de la ceremonia. Antes de montar no hay "ahora": queda vacía. */
function usarCuenta(fecha: string, hora = "20:00") {
  const [f, setF] = useState<Faltante | "hoy" | undefined>(undefined);
  useEffect(() => {
    const [h, m] = hora.split(":").map(Number);
    const objetivo = parsearFecha(fecha, h);
    objetivo?.setMinutes(m || 0);
    const medir = () => setF(calcularFaltante(objetivo) ?? "hoy");
    const cuadro = requestAnimationFrame(medir);
    const t = setInterval(medir, 1000);
    return () => { cancelAnimationFrame(cuadro); clearInterval(t); };
  }, [fecha, hora]);
  return f;
}

/** La cuenta con jerarquía: los días enormes, el resto en una línea que corre. */
function Cuenta({ f }: { f: ReturnType<typeof usarCuenta> }) {
  if (f === "hoy") return <p className="pa-cuenta pa-cuenta--hoy">Es hoy</p>;
  return (
    <div className="pa-cuenta" role="timer" aria-label={f ? `Faltan ${f.d} días, ${f.h} horas y ${f.m} minutos` : undefined}>
      <p className="pa-cuenta__dias" aria-hidden="true">
        <b>{f ? f.d : "–"}</b>
        <span>días<br />para despegar</span>
      </p>
      <p className="pa-cuenta__resto" aria-hidden="true">
        <b>{f ? dos(f.h) : "–"}</b> h <i>·</i> <b>{f ? dos(f.m) : "–"}</b> min <i>·</i> <b key={f?.s}>{f ? dos(f.s) : "–"}</b> s
      </p>
    </div>
  );
}

/** Avance de 0 a 1 de un bloque respecto de la mitad de la pantalla, en --b. */
function usarBajada<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const nodo = ref.current;
    if (!nodo) return;
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      const r = nodo.getBoundingClientRect();
      const b = Math.max(0, Math.min(1, (innerHeight * 0.55 - r.top) / r.height));
      nodo.style.setProperty("--b", b.toFixed(4));
    };
    const pedir = () => { pedido ||= requestAnimationFrame(medir); };
    medir();
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir);
    return () => { removeEventListener("scroll", pedir); removeEventListener("resize", pedir); cancelAnimationFrame(pedido); };
  }, []);
  return ref;
}

/** Si el bloque está en pantalla ahora (no una sola vez, como usarVisible). */
function usarEnPantalla<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [en, setEn] = useState(true);
  useEffect(() => {
    const nodo = ref.current;
    if (!nodo) return;
    const o = new IntersectionObserver(([x]) => setEn(x.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    o.observe(nodo);
    return () => o.disconnect();
  }, []);
  return [ref, en] as const;
}

const Icono = ({ d }: { d: string }) => <svg className="pa-icono" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PIN = "M12 21.5s6.5-6 6.5-11.4a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11.4 6.5 11.4ZM12 12.6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z";
const CALENDARIO = "M4.5 6.5h15v13h-15ZM4.5 10.5h15M8.5 4v4M15.5 4v4M8 14h2M11 14h2M14 14h2M8 17h2M11 17h2";
const TILDE = "M5 12.5 9.5 17 19 7.5";

/* ── La invitación ─────────────────────────────────────────── */

export default function InvitacionPasaporte({ invitacion, personal }: { invitacion: Datos; personal?: Personal }) {
  const e = invitacion.escena;
  const [abierta, setAbierta] = useState(false);
  const [verMapa, setVerMapa] = useState(false);
  const [verBanco, setVerBanco] = useState(false);
  const m = usarMusica();
  const fecha = parsearFecha(invitacion.fecha);
  const limite = invitacion.cierreRsvp ? parsearFecha(invitacion.cierreRsvp) : null;
  const lugar = invitacion.lugares![0];
  const cuenta = usarCuenta(invitacion.fecha, lugar.hora);
  const ciudad = lugar.direccion.split(",").pop()?.trim() ?? "";
  const [uno, otra] = invitacion.nombres.split("&").map((x) => x.trim());
  const iniciales: [string, string] = [uno[0], otra[0]];
  const vuelo = `${sinTilde(iniciales.join("")).toUpperCase()}${fecha ? dos(fecha.getDate()) + dos(fecha.getMonth() + 1) : ""}`;
  const dia = fecha ? DIAS[fecha.getDay()] : "";
  const mes = fecha ? MESES[fecha.getMonth()].toLowerCase() : "";
  const fechaLarga = fecha ? `${dia} ${fecha.getDate()} de ${mes} de ${fecha.getFullYear()}` : invitacion.fecha;
  const tapaFecha = fecha ? `${dos(fecha.getDate())} · ${dos(fecha.getMonth() + 1)} · ${fecha.getFullYear()}` : invitacion.fecha;
  const evento = e.evento.split(" de ")[0];
  const q = (() => { try { return new URL(lugar.mapa).searchParams.get("q") ?? `${lugar.titulo}, ${lugar.direccion}`; } catch { return `${lugar.titulo}, ${lugar.direccion}`; } })();
  const comoLlegar = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
  const calendario = enlaceCalendario(invitacion);

  // La barra de arriba muestra la cuenta sólo cuando la grande ya no se ve.
  const [heroRef, heroVisible] = usarEnPantalla<HTMLElement>();

  // El avión de la tarjeta cruza el arco a medida que se baja.
  const arco = useRef<SVGPathElement>(null);
  const avion = useRef<SVGGElement>(null);
  const pase = usarAvance<HTMLDivElement>((s) => {
    const p = arco.current, a = avion.current;
    if (!p || !a) return;
    const L = p.getTotalLength(), t = Math.min(1, s * 1.6) * L;
    const q = p.getPointAtLength(t), r = p.getPointAtLength(Math.min(L, t + 1)), o = p.getPointAtLength(Math.max(0, t - 1));
    a.setAttribute("transform", `translate(${q.x.toFixed(2)} ${q.y.toFixed(2)}) rotate(${((Math.atan2(r.y - o.y, r.x - o.x) * 180) / Math.PI).toFixed(1)})`);
  });
  // El avión del itinerario baja con el scroll: va donde está leyendo el invitado.
  const ruta = usarBajada<HTMLDivElement>();
  // El holograma de la página de datos se mueve con el scroll y con el dedo.
  const datos = usarAvance<HTMLDivElement>();
  const brillo = (ev: React.PointerEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    ev.currentTarget.style.setProperty("--h", ((ev.clientX - r.left) / r.width - 0.5).toFixed(3));
  };

  const foto = (k: string, clase: string, sizes: string, prioridad = false) => {
    const f = e.fotos[k] ?? e.fotos.pasajeros;
    return <div className={clase}><Image src={f.src} alt={f.alt} fill priority={prioridad} sizes={sizes} style={{ objectFit: "cover", objectPosition: f.foco }} /></div>;
  };

  return (
    <Abierta.Provider value={abierta}>
      <main className="inv-columna cm pa" data-abierta={abierta} style={{ "--pa-guilloche": GUILLOCHE } as React.CSSProperties}>
        <Tapa nombres={invitacion.nombres} iniciales={iniciales} fecha={tapaFecha} saludo={personal?.saludo} alAbrir={() => { setAbierta(true); m.tocar(); }} />
        {invitacion.musica && <audio ref={m.audio} src={invitacion.musica} loop preload="auto" onPlay={() => m.setSuena(true)} onPause={() => m.setSuena(false)} />}

        {/* ── Barra fija: cuenta y música ── */}
        <div className="pa-barra" data-cuenta={abierta && !heroVisible}>
          <p className="pa-barra__cuenta" aria-hidden={heroVisible}>
            {cuenta === "hoy" ? <b>Es hoy</b> : cuenta ? <>Faltan <b>{cuenta.d}</b> días <b>{cuenta.h}</b> h <b>{cuenta.m}</b> min</> : null}
          </p>
          {invitacion.musica && (
            <button type="button" className="pa-barra__musica" data-suena={m.suena} aria-label={m.suena ? "Pausar la música" : "Reproducir la música"} onClick={m.alternar}>
              <span aria-hidden="true"><i /><i /><i /></span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
            </button>
          )}
        </div>

        {/* ── 1. Apertura: quiénes, cuándo y cuánto falta ── */}
        <section ref={heroRef} className="pa-hero">
          <Paisaje escena="apertura" />
          <div className="pa-hero__sello" aria-hidden="true">
            <Sello forma="circulo" titulo="Llegada" grande={fecha ? `${dos(fecha.getDate())}.${dos(fecha.getMonth() + 1)}` : ""} anillo={`${ciudad.toUpperCase()} · ${vuelo}`} />
          </div>
          <div className="pa-hero__sello pa-hero__sello--2" aria-hidden="true">
            <Sello forma="feston" titulo="Embarque" grande={lugar.hora} />
          </div>
          <div className="pa-hero__contenido">
            <p className="pa-hero__evento">{invitacion.volanta}</p>
            <h1 className="pa-hero__nombres"><span>{uno}</span><span><i>y</i> {otra}</span></h1>
            <p className="pa-hero__fecha">{fechaLarga}</p>
            <Cuenta f={cuenta} />
          </div>
        </section>

        {/* ── 2. Pasaporte: quién invita ── */}
        <section className="pa-seccion" id="pasaporte">
          <Llega className="pa-pagina pa-datos" margen="-10%">
            <Paisaje escena="datos" />
            <div ref={datos} onPointerMove={brillo}>
              <header className="pa-datos__cabeza">
                <Emblema iniciales={iniciales} className="pa-datos__marca" />
                <p className="pa-datos__doc">Pasaporte</p>
                <p className="pa-campo pa-datos__tipo"><span>N.º</span><b>{vuelo}</b></p>
              </header>
              <div className="pa-datos__cuerpo">
                <figure className="pa-retrato">
                  {foto("pasajeros", "pa-retrato__foto", "(min-width: 30rem) 200px, 45vw", true)}
                  <span className="pa-holo" aria-hidden="true" />
                </figure>
                <div className="pa-campo pa-campo--principal">
                  <span>Titulares</span>
                  <b>{uno}</b>
                  <b><i>y</i> {otra}</b>
                </div>
              </div>
              <dl className="pa-grilla">
                <div className="pa-campo"><dt>Motivo del viaje</dt><dd>{evento}</dd></div>
                <div className="pa-campo"><dt>Destino</dt><dd>Para siempre</dd></div>
                <div className="pa-campo"><dt>Pasajero</dt><dd>{personal?.saludo ?? "Invitado especial"}</dd></div>
                <div className="pa-campo"><dt>Clase</dt><dd>Primera</dd></div>
              </dl>
              <Sello forma="circulo" titulo="Emitido" grande={ciudad.slice(0, 7)} anillo={invitacion.nombres.toUpperCase()} tinta="var(--pa-azul)" />
            </div>
          </Llega>
        </section>

        {/* ── 3. Tarjeta de embarque: cuándo, hora, dónde, vestimenta, confirmar ── */}
        <section className="pa-seccion" id="embarque">
          <h2 className="pa-titulo">Tu embarque</h2>
          <div ref={pase} className="pa-pase">
            <p className="pa-pase__linea"><Emblema iniciales={iniciales} className="pa-pase__marca" /><b>{iniciales.join(" & ")} Airlines</b><span>Primera clase</span></p>
            <div className="pa-pase__ruta">
              <p><b>{codigo(uno)}</b><span>{uno}</span></p>
              <svg viewBox="0 0 120 40" aria-hidden="true">
                <path d="M6 34Q60-6 114 34" className="pa-pase__puntos" />
                <path ref={arco} d="M6 34Q60-6 114 34" pathLength={1} className="pa-pase__recorrido" />
                <g ref={avion} transform="translate(6 34) rotate(-40)"><path d={AVION} /></g>
              </svg>
              <p><b>{codigo(otra)}</b><span>{otra}</span></p>
            </div>
            <p className="pa-pase__vuelo">Vuelo {vuelo} · Sin escalas</p>
            <div className="pa-pase__cuerpo">
              <dl className="pa-pase__principal">
                <div className="pa-campo"><dt>Fecha</dt><dd className="pa-dato pa-dato--fecha">{fecha ? `${dia.slice(0, 3)} ${fecha.getDate()} ${MESES[fecha.getMonth()].slice(0, 3)}` : invitacion.fecha}</dd>{fecha && <dd className="pa-sub">{fecha.getFullYear()}</dd>}</div>
                <div className="pa-campo"><dt>Hora</dt><dd className="pa-dato pa-dato--hora">{lugar.hora} <small>h</small></dd></div>
                <div className="pa-campo"><dt>Lugar</dt><dd className="pa-dato pa-dato--lugar">{lugar.titulo}</dd><dd className="pa-sub">{lugar.direccion}</dd></div>
              </dl>
              <span className="pa-pase__troquel" aria-hidden="true" />
              <dl className="pa-pase__talon">
                <div className="pa-campo"><dt>Vestimenta</dt><dd>{invitacion.dressCode?.titulo}</dd></div>
                {e.entrada && <div className="pa-campo"><dt>Ingreso</dt><dd>{e.entrada}</dd></div>}
                <div className="pa-campo"><dt>Asiento</dt><dd>{personal && personal.cupo > 1 ? `${personal.cupo} lugares` : "Reservado"}</dd></div>
                <Barras texto={`${vuelo}${invitacion.nombres}`} />
              </dl>
            </div>
            {invitacion.dressCode?.detalle && <p className="pa-pase__pie"><b>Vestimenta {invitacion.dressCode.titulo.toLowerCase()}:</b> {invitacion.dressCode.detalle}</p>}
          </div>

          <div className="pa-acciones">
            <a className="pa-boton pa-boton--lleno" href="#confirmar"><Icono d={TILDE} />Confirmar asistencia</a>
            <div className="pa-acciones__par">
              <a className="pa-boton" href={comoLlegar} target="_blank" rel="noopener noreferrer"><Icono d={PIN} />Cómo llegar</a>
              {calendario && <a className="pa-boton" href={calendario} target="_blank" rel="noopener noreferrer"><Icono d={CALENDARIO} />Calendario</a>}
            </div>
            {limite && <p className="pa-texto pa-acciones__limite">Confirmá tu asistencia antes del <b>{limite.getDate()} de {MESES[limite.getMonth()].toLowerCase()}</b>.</p>}
            <button type="button" className="pa-enlace" aria-expanded={verMapa} onClick={() => setVerMapa(!verMapa)}>{verMapa ? "Ocultar el mapa" : "Ver el mapa"}</button>
            <div className="cm-pliegue pa-pliegue" data-abierto={verMapa} inert={!verMapa}>
              <div>
                <div className="pa-mapa">
                  {verMapa && <iframe title={`Mapa de ${lugar.titulo}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=14&hl=es&output=embed`} loading="lazy" referrerPolicy="no-referrer" />}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Postal del destino: el lugar con emoción, entre el dato y el itinerario ── */}
        {e.fotos.mirador && (
          <div className="pa-seccion pa-seccion--postal">
            <Llega className="pa-postal">
              {foto("mirador", "pa-postal__foto pa-tono", "(min-width: 30rem) 430px, 92vw")}
              <div className="pa-postal__sello" aria-hidden="true">
                <Sello forma="estampilla" titulo={ciudad} grande={fecha ? `${dos(fecha.getDate())}.${dos(fecha.getMonth() + 1)}` : vuelo} tinta="var(--pa-azul)" />
              </div>
              <p className="pa-postal__pie"><span>Saludos desde</span> {lugar.titulo}</p>
            </Llega>
          </div>
        )}

        {/* ── 4. Itinerario ── */}
        <section className="pa-seccion">
          <h2 className="pa-titulo">Itinerario</h2>
          <div className="pa-pagina pa-visados">
            <Paisaje escena="visados" />
            <div ref={ruta} className="pa-ruta">
              <span className="pa-ruta__linea" aria-hidden="true"><i /></span>
              <span className="pa-ruta__avion" aria-hidden="true"><svg viewBox="-9 -9 18 18"><path d={AVION} /></svg></span>
              <ol>
                {invitacion.cronograma?.map((h, i) => (
                  <li key={h.hora} className={i % 2 ? "pa-ruta__par" : undefined}>
                    <Llega className="pa-visado" margen="-30%" estilo={{ "--g": `${[-6, 5, -4, 6, -5][i % 5]}deg` } as React.CSSProperties}>
                      <Sello forma={FORMAS[i % FORMAS.length]} titulo={h.titulo} grande={h.hora} tinta={TINTAS[i % 3]} />
                      <span className="pa-visado__punto" aria-hidden="true" />
                      {h.detalle && <p className="pa-visado__texto">{h.detalle}</p>}
                    </Llega>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {e.notas && (
            <>
              <h3 className="pa-subtitulo">A tener en cuenta</h3>
              <ul className="pa-notas">
                {e.notas.map((n) => <li key={n}><svg viewBox="-9 -9 18 18" aria-hidden="true"><path d={AVION} /></svg>{n}</li>)}
              </ul>
            </>
          )}
        </section>

        {/* ── 5. Cierre y confirmación ── */}
        <section className="pa-cierre" id="confirmar">
          {e.fotos.destino && <div className="pa-cierre__foto">{foto("destino", "pa-cierre__img pa-tono", "(min-width: 30rem) 480px, 100vw")}</div>}
          <Llega className="pa-despegue">
            <svg viewBox="0 0 320 60" aria-hidden="true">
              <path d="M10 54C90 52 180 40 300 8" pathLength={1} />
              <g><path d={AVION} transform="translate(300 8) rotate(-15) scale(1.3)" /></g>
            </svg>
          </Llega>
          <h2 className="pa-titulo">Nos vemos a bordo</h2>
          <p className="pa-recordatorio">
            <span>{fecha ? `${dia} ${fecha.getDate()} de ${mes}` : invitacion.fecha}</span>
            <span>{lugar.hora} h</span>
            <span>{lugar.titulo}</span>
          </p>

          <div className="pa-migraciones">
            <h3 className="pa-subtitulo">Confirmación de asistencia</h3>
            {limite && <p className="pa-texto">Te pedimos que confirmes antes del <b>{limite.getDate()} de {MESES[limite.getMonth()].toLowerCase()}</b>.</p>}
            <Formulario
              datos={invitacion}
              personal={personal}
              vos
              textoEnviar="Confirmar asistencia"
              textoNota="Un mensaje para los novios"
              listo={(si, n) => (
                <>
                  <div className="pa-sellado">
                    <Sello forma={si ? "rect" : "ovalo"} titulo={si ? "Confirmado" : "Respuesta"} grande={si ? "A BORDO" : "GRACIAS"} />
                  </div>
                  <p className="pa-listo">{si ? (n === 1 ? "Tu lugar está reservado." : `Reservamos ${n} lugares.`) : "Gracias por avisarnos. Te vamos a extrañar."}</p>
                </>
              )}
            />
          </div>

          {invitacion.regalo && (
            <div className="pa-regalo">
              <p className="pa-texto">Tu presencia es nuestro mejor regalo. Si además deseás hacernos un obsequio, podés colaborar con nuestra luna de miel.</p>
              <button type="button" className="pa-enlace" aria-expanded={verBanco} onClick={() => setVerBanco(!verBanco)}>{verBanco ? "Ocultar los datos" : "Ver los datos bancarios"}</button>
              <div className="cm-pliegue pa-pliegue" data-abierto={verBanco} inert={!verBanco}><div>
                <Copiable etiqueta="Alias" valor={invitacion.regalo.alias} />
                <Copiable etiqueta="CBU" valor={invitacion.regalo.cbu} />
                <p className="pa-texto pa-titular">{invitacion.regalo.titular} · {invitacion.regalo.banco}</p>
              </div></div>
            </div>
          )}

          <Emblema iniciales={iniciales} className="pa-cierre__emblema" />
          <p className="pa-firma">{invitacion.nombres.replace("&", "y")}</p>
        </section>
      </main>
    </Abierta.Provider>
  );
}
