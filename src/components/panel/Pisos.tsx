import type { Piso } from "@/panel/tipos";

/**
 * Los pisos en planta. Cada uno es un color de base y un patrón de juntas
 * dibujado en metros reales (las tablas del parquet miden 20 × 120 cm, el
 * damero 50 cm), así el piso también sirve de escala.
 *
 * Los patrones van una vez por plano (DefsPisos); el piso se pinta con
 * RellenoPiso, que pone la base y encima las juntas.
 */

export function DefsPisos() {
  return (
    <>
      <pattern id="pnlp-porcelanato" width="1" height="1" patternUnits="userSpaceOnUse">
        <path d="M1 0H0V1" className="pnl-piso__junta" />
      </pattern>
      <pattern id="pnlp-madera" width="1.2" height="0.4" patternUnits="userSpaceOnUse">
        <path d="M0 0H1.2M0 0.2H1.2M0 0V0.2M0.6 0.2V0.4" className="pnl-piso__junta" />
        <path d="M0.08 0.07H0.5M0.7 0.13H1.1M0.15 0.28H0.45M0.75 0.33H1.15" className="pnl-piso__veta" />
      </pattern>
      <pattern id="pnlp-marmol" width="1.2" height="1.2" patternUnits="userSpaceOnUse">
        <path d="M0 0H1.2M0 0.6H1.2M0 0V1.2M0.6 0V1.2" className="pnl-piso__junta" />
        <path d="M0.05 0.2C0.3 0.25 0.35 0.45 0.55 0.5M0.65 0.9C0.85 0.8 0.95 1 1.15 0.95M0.7 0.15C0.8 0.3 1 0.35 1.1 0.5" className="pnl-piso__veta" />
      </pattern>
      <pattern id="pnlp-cemento" width="2" height="2" patternUnits="userSpaceOnUse">
        <path d="M2 0H0V2" className="pnl-piso__junta" />
        <circle cx="0.4" cy="0.7" r="0.02" className="pnl-piso__grano" />
        <circle cx="1.3" cy="0.3" r="0.015" className="pnl-piso__grano" />
        <circle cx="1.6" cy="1.5" r="0.02" className="pnl-piso__grano" />
        <circle cx="0.8" cy="1.7" r="0.015" className="pnl-piso__grano" />
      </pattern>
      <pattern id="pnlp-damero" width="1" height="1" patternUnits="userSpaceOnUse">
        <rect width="0.5" height="0.5" className="pnl-piso__oscuro" />
        <rect x="0.5" y="0.5" width="0.5" height="0.5" className="pnl-piso__oscuro" />
      </pattern>
      <pattern id="pnlp-pasto" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
        <path d="M0.08 0.14l0.03-0.08M0.3 0.36l0.02-0.08M0.4 0.1l-0.03-0.07M0.18 0.42l0.03-0.07" className="pnl-m-brizna" />
      </pattern>
      <pattern id="pnlp-deck" width="1.8" height="0.6" patternUnits="userSpaceOnUse">
        <path d="M0 0H1.8M0 0.15H1.8M0 0.3H1.8M0 0.45H1.8M0.3 0V0.15M1.2 0.15V0.3M0.7 0.3V0.45M1.5 0.45V0.6" className="pnl-piso__junta pnl-piso__junta--gruesa" />
      </pattern>
      <pattern id="pnlp-laja" width="0.8" height="0.4" patternUnits="userSpaceOnUse">
        <path d="M0 0H0.8M0.4 0V0.2M0 0.2H0.8M0 0.2V0.4" className="pnl-piso__junta" />
      </pattern>
      <pattern id="pnlp-adoquin" width="0.4" height="0.2" patternUnits="userSpaceOnUse">
        <path d="M0 0H0.4M0 0.1H0.4M0 0V0.1M0.2 0.1V0.2" className="pnl-piso__junta" />
      </pattern>
      <pattern id="pnlp-espiga" width="0.6" height="0.6" patternUnits="userSpaceOnUse">
        <path d="M0 0.3L0.3 0L0.6 0.3M0 0.6L0.3 0.3L0.6 0.6M0.15 0.15L0.3 0.3M0.45 0.15L0.3 0.3M0.15 0.45L0.3 0.6M0.45 0.45L0.3 0.6" className="pnl-piso__junta" />
      </pattern>
      <pattern id="pnlp-terrazo" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
        <circle cx="0.08" cy="0.1" r="0.018" className="pnl-piso__grano" />
        <circle cx="0.3" cy="0.06" r="0.012" className="pnl-piso__oscuro" />
        <circle cx="0.4" cy="0.3" r="0.02" className="pnl-piso__grano" />
        <circle cx="0.18" cy="0.38" r="0.014" className="pnl-piso__oscuro" />
        <circle cx="0.27" cy="0.22" r="0.01" className="pnl-piso__grano" />
      </pattern>
      <pattern id="pnlp-ladrillo" width="0.5" height="0.2" patternUnits="userSpaceOnUse">
        <path d="M0 0H0.5M0 0.1H0.5M0 0V0.1M0.25 0.1V0.2" className="pnl-piso__junta" />
      </pattern>
      <pattern id="pnlp-arena" width="0.4" height="0.4" patternUnits="userSpaceOnUse">
        <circle cx="0.05" cy="0.08" r="0.008" className="pnl-piso__grano" />
        <circle cx="0.22" cy="0.15" r="0.006" className="pnl-piso__grano" />
        <circle cx="0.33" cy="0.31" r="0.008" className="pnl-piso__grano" />
        <circle cx="0.12" cy="0.3" r="0.006" className="pnl-piso__grano" />
      </pattern>
      <pattern id="pnlp-grava" width="0.3" height="0.3" patternUnits="userSpaceOnUse">
        <circle cx="0.05" cy="0.06" r="0.025" className="pnl-piso__grano" />
        <circle cx="0.18" cy="0.12" r="0.02" className="pnl-piso__grano" />
        <circle cx="0.1" cy="0.23" r="0.022" className="pnl-piso__grano" />
        <circle cx="0.26" cy="0.25" r="0.018" className="pnl-piso__grano" />
      </pattern>
    </>
  );
}

/** Un rectángulo de piso: la base del material y sus juntas encima. */
export function RellenoPiso({ piso, x, y, w, h, rx }: { piso: Piso; x: number; y: number; w: number; h: number; rx?: number }) {
  return (
    <g className={`pnl-piso pnl-piso--${piso}`}>
      <rect x={x} y={y} width={w} height={h} rx={rx} className="pnl-piso__base" />
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={`url(#pnlp-${piso})`} />
    </g>
  );
}
