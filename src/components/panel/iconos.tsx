/**
 * Los íconos del panel: trazo fino de 1,6 sobre una grilla de 20, todos del
 * mismo peso. Heredan el color del texto.
 */
const TRAZOS = {
  inicio: "M3.5 9 10 3.5 16.5 9v7a.5.5 0 0 1-.5.5h-4V12H8v4.5H4a.5.5 0 0 1-.5-.5V9Z",
  invitados: "M7.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 16.5c.3-3 2.4-4.5 5.5-4.5s5.2 1.5 5.5 4.5M13 3.8a3 3 0 0 1 0 5.4M15 12.3c1.8.6 2.8 2 3 4.2",
  mesas: "M10 13.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM10 2.6v1M10 16.4v1M3.6 6.3l.9.5M15.5 13.2l.9.5M3.6 13.7l.9-.5M15.5 6.8l.9-.5",
  tareas: "m3 5 1.5 1.5L7 4M3 10l1.5 1.5L7 9M3 15l1.5 1.5L7 14M10 5.5h7M10 10.5h7M10 15.5h7",
  dia: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4.2l2.8 1.8",
  equipo: "M4 6.5h12a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1ZM7 6.5V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5M3 11h14",
  presupuesto: "M3 6a1.5 1.5 0 0 1 1.5-1.5H14V7M3 6v8.5A1.5 1.5 0 0 0 4.5 16h11a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 15.5 7h-11A1.5 1.5 0 0 1 3 6ZM13.5 11.5h.01",
  estilo: "M3 6h7M14 6h3M3 14h3M10 14h7M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  invitacion: "M3 5.5h14v9.5H3V5.5Zm0 .5 7 5 7-5",
  bajar: "M10 3v9M6.5 8.5 10 12l3.5-3.5M3.5 16.5h13",
  plegar: "M3.5 4h13v12h-13V4ZM8 4v12M13.5 8 11.5 10l2 2",
  buscar: "M8.5 14.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM13 13l4 4",
  mas: "M4.5 10h.01M10 10h.01M15.5 10h.01",
  deshacer: "M7 4 3.5 7.5 7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8",
  rehacer: "M13 4l3.5 3.5L13 11M16 7.5H8.5a4.5 4.5 0 0 0 0 9H12",
  sumar: "M10 4v12M4 10h12",
  flecha: "M7.5 4.5 13 10l-5.5 5.5",
  cerrar: "M5 5l10 10M15 5 5 15",
  hecho: "m4.5 10.5 3.5 3.5 7.5-8",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ n, className }: { n: NombreIcono; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`pnl-ico${className ? ` ${className}` : ""}`} aria-hidden focusable="false">
      <path d={TRAZOS[n]} />
    </svg>
  );
}
