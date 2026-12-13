"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * El destello al confirmar: la luz que agarra el oro (un golpe cálido, una raya
 * de lente y estrellas) y pan de oro que salta y cae girando. Un canvas encima
 * de la página, 4 segundos, sin tapar los toques. Sigue al título si se scrollea.
 */

const ORO = ["#7d5c20", "#b28a3b", "#dcb866", "#f7e3a6"];
const DURA = 4400;
/* [cuándo arranca (ms), x, y desde el título, radio] de cada estrella. */
const ESTRELLAS = [[0, 0, 0, 190], [280, -112, -30, 34], [560, 120, 16, 44], [950, -74, 38, 26], [1350, 94, -44, 32], [1900, -128, 4, 26], [2450, 46, -56, 22]];
const sale = (t: number) => 1 - (1 - t) ** 3;

function estrella(g: CanvasRenderingContext2D, x: number, y: number, r: number, alfa: number) {
  g.save();
  g.translate(x, y);
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = alfa;
  const nucleo = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.32);
  nucleo.addColorStop(0, "rgba(255,250,232,0.95)");
  nucleo.addColorStop(0.3, "rgba(255,222,140,0.4)");
  nucleo.addColorStop(1, "rgba(255,200,90,0)");
  g.fillStyle = nucleo;
  g.fillRect(-r, -r, r * 2, r * 2);
  // Cuatro rayos finos que se afinan hasta la punta, como la luz en una lente.
  for (const [giro, largo] of [[0, 1], [Math.PI / 2, 0.6], [Math.PI / 4, 0.22], [-Math.PI / 4, 0.22]]) {
    g.save();
    g.rotate(giro);
    const l = r * largo;
    const rayo = g.createLinearGradient(-l, 0, l, 0);
    rayo.addColorStop(0, "rgba(255,214,130,0)");
    rayo.addColorStop(0.5, "rgba(255,250,235,1)");
    rayo.addColorStop(1, "rgba(255,214,130,0)");
    g.fillStyle = rayo;
    g.beginPath();
    g.moveTo(-l, 0); g.lineTo(0, -Math.max(0.8, r * 0.014)); g.lineTo(l, 0); g.lineTo(0, Math.max(0.8, r * 0.014));
    g.fill();
    g.restore();
  }
  g.restore();
}

export default function Destello({ ancla }: { ancla: React.RefObject<HTMLElement | null> }) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lienzo.current, titulo = ancla.current;
    const g = c?.getContext("2d");
    if (!c || !g || !titulo) return;
    // El formulario era mucho más alto que el aviso: se vuelve a poner a la vista.
    titulo.parentElement?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = W * dpr; c.height = H * dpr;
    const hojas = Array.from({ length: 130 }, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.7, v = 3 + Math.random() * 10;
      return {
        x: (Math.random() - 0.5) * 80, y: (Math.random() - 0.5) * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        t: 2.5 + Math.random() ** 2 * 5.5, giro: Math.random() * 6.28, vg: 0.07 + Math.random() * 0.2,
        plano: Math.random() * 6.28, vp: (Math.random() - 0.5) * 0.1, tono: Math.random() < 0.5 ? 1 : 2,
        punta: [0.6 + Math.random() * 0.6, 0.5 + Math.random() * 0.7, 0.6 + Math.random() * 0.6, 0.4 + Math.random() * 0.7],
      };
    });

    let inicio = 0, antes = 0, pedido = 0;
    const cuadro = (ahora: number) => {
      inicio ||= ahora;
      const ms = ahora - inicio, k = Math.min(3, (ahora - (antes || ahora - 16.7)) / 16.7);
      antes = ahora;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (ms > DURA) return;
      const caja = titulo.getBoundingClientRect();
      const x = caja.left + caja.width / 2, y = caja.top + caja.height / 2;

      // Golpe de luz cálida y la raya horizontal.
      const golpe = ms / 1300;
      if (golpe < 1) {
        const r = 30 + sale(golpe) * W * 0.85;
        g.globalCompositeOperation = "lighter";
        const luz = g.createRadialGradient(x, y, 0, x, y, r);
        luz.addColorStop(0, `rgba(255,214,128,${0.42 * (1 - golpe)})`);
        luz.addColorStop(1, "rgba(255,190,80,0)");
        g.fillStyle = luz;
        g.fillRect(0, 0, W, H);
        const largo = sale(golpe) * W;
        const raya = g.createLinearGradient(x - largo, 0, x + largo, 0);
        raya.addColorStop(0, "rgba(255,220,150,0)");
        raya.addColorStop(0.5, `rgba(255,248,225,${0.9 * (1 - golpe)})`);
        raya.addColorStop(1, "rgba(255,220,150,0)");
        g.fillStyle = raya;
        g.fillRect(x - largo, y - (1.6 - golpe), largo * 2, (1.6 - golpe) * 2);
        g.globalCompositeOperation = "source-over";
      }

      // Pan de oro: cada hojita gira sobre sí misma y cambia de brillo al darse vuelta.
      g.globalAlpha = Math.min(1, (DURA - ms) / 1300);
      for (const h of hojas) {
        h.vx *= 0.94 ** k;
        h.vy = h.vy * 0.94 ** k + 0.14 * k;
        h.giro += h.vg * k;
        h.plano += h.vp * k;
        h.x += (h.vx + Math.sin(h.giro * 0.5) * 0.6) * k;
        h.y += h.vy * k;
        const cara = Math.cos(h.giro), brilla = Math.cos(h.giro - 0.8) > 0.97;
        g.save();
        g.translate(x + h.x, y + h.y);
        g.rotate(h.plano);
        g.scale(1, Math.max(0.1, Math.abs(cara)));
        g.fillStyle = brilla ? "#fffaea" : ORO[cara > 0 ? h.tono + (cara > 0.7 ? 1 : 0) : h.tono - 1];
        const [a, b, d, e] = h.punta;
        g.beginPath();
        g.moveTo(-h.t * a, 0); g.lineTo(0, -h.t * b); g.lineTo(h.t * d, 0); g.lineTo(0, h.t * e);
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;

      for (const [desde, dx, dy, r] of ESTRELLAS) {
        const t = (ms - desde) / (r > 100 ? 1200 : 750);
        if (t > 0 && t < 1) estrella(g, x + dx, y + dy, r * (0.45 + 0.55 * sale(t)), Math.sin(Math.PI * t) ** 1.3 * (r > 100 ? 0.85 : 1));
      }
      pedido = requestAnimationFrame(cuadro);
    };
    pedido = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(pedido);
  }, [ancla]);

  return createPortal(<canvas ref={lienzo} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 60 }} />, document.body);
}
