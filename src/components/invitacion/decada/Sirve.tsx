"use client";

import { useEffect, useId, useRef } from "react";

/**
 * Botella sirviendo vino de oro en una copa, en 2.5D: dos capas renderizadas
 * en 3D (vidrio, vino, cápsula de foil, etiqueta) con transparencia, que se
 * mueven distinto con el scroll y el mouse. Encima de la copa corren el brillo
 * del chorro, las ondas y las burbujas. Las imágenes salen de un render
 * three.js hecho aparte (copa.webp y botella.webp).
 */

const P = "/invitaciones/decada";
/* El recorrido del chorro y el punto de caída, en el espacio 1000 × 1395 del render. */
const CHORRO = "M319.5 690.4L312.5 697.4L305.5 704.9L298.5 712.9L291.5 721.3L284.5 730.2L277.5 739.6L270.5 749.4L263.6 759.6L256.6 770.4L249.6 781.6L242.7 793.2L235.7 805.3L228.8 817.9L221.8 830.9L214.9 844.4L208.0 858.3L201.0 872.7L194.1 887.6L187.2 902.9L180.3 918.6L173.4 934.8L166.6 951.4L159.7 968.5L152.7 972.6";

/** x, radio, desfase y segundos de subida: tamaños y ritmos distintos, las grandes suben más rápido. */
const BURBUJAS: [number, number, number, number][] = [[117, 3.2, 0, 5.8], [151, 5.6, 1.6, 4.6], [187, 2.6, 3.1, 6.4], [136, 4.2, 4.2, 5.2], [172, 7, 0.9, 4.1], [201, 3.6, 2.2, 5.6], [128, 2.4, 5.0, 6.8], [160, 4.8, 3.6, 4.9]];

export default function Sirve({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  const raiz = useRef<HTMLDivElement>(null);
  // Paralaje: el scroll y el mouse mueven cada capa distinto (--sy y --mx de -1 a 1).
  useEffect(() => {
    const el = raiz.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pedido = 0, mx = 0;
    const medir = () => {
      pedido = 0;
      const r = el.getBoundingClientRect();
      const sy = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));
      el.style.setProperty("--sy", sy.toFixed(3));
      el.style.setProperty("--mx", mx.toFixed(3));
    };
    const pedir = () => { pedido ||= requestAnimationFrame(medir); };
    const mover = (e: PointerEvent) => { mx = (e.clientX / innerWidth - 0.5) * 2; pedir(); };
    medir();
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("pointermove", mover, { passive: true });
    return () => { removeEventListener("scroll", pedir); removeEventListener("pointermove", mover); cancelAnimationFrame(pedido); };
  }, []);
  return (
    <div ref={raiz} className={`dc-sirve ${className}`}>
      <div className="dc-sirve__capa dc-sirve__copa" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${P}/copa.webp`} alt="" width={1000} height={1395} decoding="async" fetchPriority="high" />
        <svg viewBox="0 0 1000 1395">
          <defs>
            {/* Burbuja de gas en vino tinto: centro casi transparente, aro claro que refracta la luz, contorno fino oscuro. */}
            <radialGradient id={`${id}-b`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffe6dc" stopOpacity="0.03" />
              <stop offset="0.62" stopColor="#ffd9cc" stopOpacity="0.1" />
              <stop offset="0.86" stopColor="#ffe9de" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0.15" />
            </radialGradient>
          </defs>
          <g className="dc-sirve__burbujas">
            {BURBUJAS.map(([x, r, d, t], k) => (
              <g key={k} className="b" style={{ animationDuration: `${t}s`, animationDelay: `-${d}s` }}>
                <g className="v" style={{ animationDelay: `-${d * 0.7}s` }}>
                  <circle cx={x} cy={1076} r={r} fill={`url(#${id}-b)`} stroke="#3a0612" strokeOpacity="0.32" strokeWidth={r > 5 ? 0.9 : 0.6} />
                  <ellipse cx={x - r * 0.38} cy={1076 - r * 0.42} rx={r * 0.26} ry={r * 0.17} fill="#fff" fillOpacity="0.95" transform={`rotate(-35 ${x - r * 0.38} ${1076 - r * 0.42})`} />
                  <circle cx={x + r * 0.42} cy={1076 + r * 0.46} r={r * 0.1} fill="#fff" fillOpacity="0.5" />
                </g>
              </g>
            ))}
          </g>
          <g className="dc-sirve__ondas" fill="none" stroke="#fff3d0" strokeWidth="2.4">
            {[0, 1, 2].map((k) => <ellipse key={k} cx={152.7} cy={972.6} rx="100" ry="19.5" style={{ animationDelay: `-${k * 0.9}s` }} />)}
          </g>
          <path className="dc-sirve__brillo" d={CHORRO} fill="none" stroke="#fffaf0" strokeWidth="6" strokeLinecap="round" strokeDasharray="22 70" />
        </svg>
      </div>
      <div className="dc-sirve__capa dc-sirve__botella" aria-hidden="true" style={{ transformOrigin: "31.6% 48.5%" }}>
        <img src={`${P}/botella.webp`} alt="" width={1000} height={1395} decoding="async" />
      </div>
      {children}
    </div>
  );
}
