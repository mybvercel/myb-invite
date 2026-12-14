"use client";

import { useEffect, useRef } from "react";

/**
 * La copa de champagne, en 2.5D: una capa renderizada en 3D (three.js, aparte) con
 * transparencia, que se mueve con el scroll y el mouse.
 */

const P = "/invitaciones/decada";

export default function Sirve({ className = "", children }: { className?: string; children?: React.ReactNode }) {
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
      </div>
      {children}
    </div>
  );
}
