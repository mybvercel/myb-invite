import { formaDe, type Donde, type Elemento, type Salon, type Terreno } from "./tipos";

/**
 * Geometría del lugar: la forma del edificio (rectangular, en L, en U,
 * ochavado), sus paredes con las puertas, el terreno de alrededor y la forma
 * de cada pieza. Lo usan el plano 2D, la vista 3D y las reglas de dónde puede
 * ir cada cosa (un jardín va afuera, una mesa no queda atravesando una pared).
 *
 * Todo en metros, con el origen en la esquina de arriba a la izquierda del
 * edificio. El terreno puede tener coordenadas negativas.
 */

export type Pt = [number, number];
export type Rect = { x0: number; y0: number; x1: number; y1: number };

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/* ── El edificio ───────────────────────────────────────────── */

export const TERRENO_VACIO: Terreno = { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 };

/** El recorte de una L o una U, con medidas que siempre dejan salón alrededor. */
export function recorteDe(s: Salon) {
  const pedido = s.recorte?.donde;
  // Si se pasó de L a U (o al revés), el recorte guardado no sirve: el de siempre.
  const donde: Donde = s.forma === "u" ? (pedido && pedido.length === 1 ? pedido : "n") : pedido && pedido.length === 2 ? pedido : "ne";
  const lado = donde.length === 1;
  // En U el recorte es un entrante en el medio de un lado: deja 2 m a cada costado.
  const maxA = lado ? (donde === "n" || donde === "s" ? s.ancho : s.largo) - 4 : s.ancho - 2;
  const maxL = lado ? (donde === "n" || donde === "s" ? s.largo : s.ancho) - 2 : s.largo - 2;
  return {
    donde,
    ancho: entre(s.recorte?.ancho ?? Math.round((lado ? 0.4 : 0.45) * (donde === "e" || donde === "o" ? s.largo : s.ancho)), 1, Math.max(1, maxA)),
    largo: entre(s.recorte?.largo ?? Math.round((lado ? 0.35 : 0.45) * (donde === "e" || donde === "o" ? s.ancho : s.largo)), 1, Math.max(1, maxL)),
  };
}

/** El contorno del edificio, en sentido horario (con y hacia abajo). */
export function contornoSalon(s: Salon): Pt[] {
  const W = s.ancho;
  const L = s.largo;
  const forma = s.forma ?? "rect";
  if (forma === "ochavado") {
    const c = entre(s.ochava ?? Math.round(Math.min(W, L) * 0.15), 0.5, Math.min(W, L) / 2 - 0.5);
    return [[c, 0], [W - c, 0], [W, c], [W, L - c], [W - c, L], [c, L], [0, L - c], [0, c]];
  }
  if (forma === "ele") {
    const { donde, ancho: a, largo: b } = recorteDe(s);
    // Se arma con el recorte arriba a la derecha y se espeja según la esquina.
    const base: Pt[] = [[0, 0], [W - a, 0], [W - a, b], [W, b], [W, L], [0, L]];
    const ex = donde === "no" || donde === "so";
    const ey = donde === "so" || donde === "se";
    const p = base.map(([x, y]): Pt => [ex ? W - x : x, ey ? L - y : y]);
    return ex !== ey ? p.reverse() : p;
  }
  if (forma === "u") {
    const { donde, ancho: a, largo: b } = recorteDe(s);
    if (donde === "n") return [[0, 0], [(W - a) / 2, 0], [(W - a) / 2, b], [(W + a) / 2, b], [(W + a) / 2, 0], [W, 0], [W, L], [0, L]];
    if (donde === "s") return [[0, 0], [W, 0], [W, L], [(W + a) / 2, L], [(W + a) / 2, L - b], [(W - a) / 2, L - b], [(W - a) / 2, L], [0, L]];
    if (donde === "e") return [[0, 0], [W, 0], [W, (L - a) / 2], [W - b, (L - a) / 2], [W - b, (L + a) / 2], [W, (L + a) / 2], [W, L], [0, L]];
    return [[0, 0], [W, 0], [W, L], [0, L], [0, (L + a) / 2], [b, (L + a) / 2], [b, (L - a) / 2], [0, (L - a) / 2]];
  }
  return [[0, 0], [W, 0], [W, L], [0, L]];
}

export function areaPoligono(p: Pt[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

/** Si un punto cae dentro de un polígono (rayo hacia la derecha). */
export function dentro([x, y]: Pt, p: Pt[]) {
  let si = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si;
  }
  return si;
}

/** El rectángulo del terreno: el edificio más los metros de alrededor. */
export function terrenoDe(s: Salon): Rect {
  const t = s.terreno ?? TERRENO_VACIO;
  return { x0: -t.izquierda, y0: -t.arriba, x1: s.ancho + t.derecha, y1: s.largo + t.abajo };
}

export const hayTerreno = (s: Salon) => {
  const t = s.terreno ?? TERRENO_VACIO;
  return t.arriba + t.abajo + t.izquierda + t.derecha > 0 || (s.forma ?? "rect") !== "rect";
};

/* ── Paredes y puertas ─────────────────────────────────────── */

export type Pared = { a: Pt; b: Pt; largo: number; /** Normal hacia afuera del salón. */ nx: number; ny: number };
export type Puerta = { id: string; x: number; y: number; ancho: number; horizontal: boolean };

function horario(p: Pt[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return a > 0; // con y hacia abajo, positivo es horario
}

/** Los lados del contorno, cada uno con su normal hacia afuera. */
export function ladosSalon(s: Salon): Pared[] {
  const p = contornoSalon(s);
  const h = horario(p);
  return p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const largo = Math.hypot(dx, dy);
    // Horario con y hacia abajo: la normal de afuera es (dy, -dx).
    const nx = (h ? dy : -dy) / largo;
    const ny = (h ? -dx : dx) / largo;
    return { a, b, largo, nx, ny };
  });
}

/** Las puertas: las piezas "Entrada", que siempre van pegadas a una pared. */
export function puertasDe(s: Salon): Puerta[] {
  return s.elementos
    .filter((e) => e.clase === "entrada")
    .map((e) => ({ id: e.id, x: e.x, y: e.y, ancho: Math.max(e.ancho, e.largo), horizontal: e.giro !== 90 }));
}

/** Las paredes partidas donde hay una puerta: lo que de verdad se levanta. */
export function paredesConPuertas(s: Salon): Pared[] {
  const puertas = puertasDe(s);
  const piezas: Pared[] = [];
  for (const l of ladosSalon(s)) {
    const ux = (l.b[0] - l.a[0]) / l.largo;
    const uy = (l.b[1] - l.a[1]) / l.largo;
    const huecos: [number, number][] = [];
    for (const p of puertas) {
      const t = (p.x - l.a[0]) * ux + (p.y - l.a[1]) * uy;
      const d = Math.abs((p.x - l.a[0]) * l.nx + (p.y - l.a[1]) * l.ny);
      const paralela = p.horizontal ? Math.abs(uy) < 0.01 : Math.abs(ux) < 0.01;
      if (paralela && d < 0.1 && t > -0.01 && t < l.largo + 0.01) huecos.push([t - p.ancho / 2, t + p.ancho / 2]);
    }
    huecos.sort((a, b) => a[0] - b[0]);
    let desde = 0;
    for (const [h0, h1] of [...huecos, [l.largo, l.largo] as [number, number]]) {
      const hasta = entre(h0, 0, l.largo);
      if (hasta - desde > 0.05) {
        const a: Pt = [l.a[0] + ux * desde, l.a[1] + uy * desde];
        const b: Pt = [l.a[0] + ux * hasta, l.a[1] + uy * hasta];
        piezas.push({ a, b, largo: hasta - desde, nx: l.nx, ny: l.ny });
      }
      desde = Math.max(desde, entre(h1, 0, l.largo));
    }
  }
  return piezas;
}

/* ── Dónde puede ir cada pieza ─────────────────────────────── */

const medidasDe = (e: Elemento) => (e.giro === 90 ? { w: e.largo, h: e.ancho } : { w: e.ancho, h: e.largo });
const SILLA = 0.55;

/** Lo que ocupa en el piso (las mesas con sus sillas). */
export function ocupa(e: Elemento): Rect {
  const { w, h } = medidasDe(e);
  const m = e.tipo === "mesa" ? SILLA : 0;
  return { x0: e.x - w / 2 - m, y0: e.y - h / 2 - m, x1: e.x + w / 2 + m, y1: e.y + h / 2 + m };
}

/** Si la pieza queda adentro del salón, afuera, o atravesando una pared. */
export function ladoDe(e: Elemento, s: Salon, contorno = contornoSalon(s)): "adentro" | "afuera" | "cruza" {
  const c = ocupa(e);
  const m = 0.06; // apoyada contra la pared no cuenta como atravesarla
  const x0 = c.x0 + m;
  const x1 = c.x1 - m;
  const y0 = c.y0 + m;
  const y1 = c.y1 - m;
  const nx = Math.min(10, Math.max(1, Math.ceil((x1 - x0) / 0.9)));
  const ny = Math.min(10, Math.max(1, Math.ceil((y1 - y0) / 0.9)));
  let adentro = 0;
  let total = 0;
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      total++;
      if (dentro([x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny], contorno)) adentro++;
    }
  }
  return adentro === total ? "adentro" : adentro === 0 ? "afuera" : "cruza";
}

/** Si la pieza entra entera en el terreno. */
export function enTerreno(e: Elemento, s: Salon) {
  const t = terrenoDe(s);
  const c = ocupa(e);
  return c.x0 >= t.x0 - 1e-6 && c.y0 >= t.y0 - 1e-6 && c.x1 <= t.x1 + 1e-6 && c.y1 <= t.y1 + 1e-6;
}

/** Lo que tiene que ir afuera del edificio: zonas y pileta. */
export const vaAfuera = (e: { tipo: string; clase: string }) => e.tipo === "zona" || e.clase === "pileta";

/**
 * Si la pieza está en un lugar posible según su tipo. Con `adentro`, además
 * tiene que quedar dentro del salón (lo que ya estaba adentro no sale solo).
 */
export function lugarValido(e: Elemento, s: Salon, contorno = contornoSalon(s), adentro = false) {
  if (!enTerreno(e, s)) return false;
  const lado = ladoDe(e, s, contorno);
  if (vaAfuera(e)) return lado === "afuera";
  return adentro ? lado === "adentro" : lado !== "cruza";
}

/** Desplazamientos ordenados del más cercano al más lejano (paso de 25 cm, hasta 24 m). */
let cercanos: Pt[] | null = null;
function desplazamientos() {
  if (cercanos) return cercanos;
  const r = 96;
  const l: Pt[] = [];
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (i * i + j * j <= r * r) l.push([i * 0.25, j * 0.25]);
  cercanos = l.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2));
  return cercanos;
}

/** El lugar válido más cercano a donde la dejaron. Null si no hay ninguno cerca. */
export function lugarCercano(e: Elemento, s: Salon, adentro = false): Elemento | null {
  const contorno = contornoSalon(s);
  if (lugarValido(e, s, contorno, adentro)) return e;
  const t = terrenoDe(s);
  const { w, h } = medidasDe(e);
  for (const [dx, dy] of desplazamientos()) {
    const x = e.x + dx;
    const y = e.y + dy;
    if (x - w / 2 < t.x0 || x + w / 2 > t.x1 || y - h / 2 < t.y0 || y + h / 2 > t.y1) continue;
    const q = { ...e, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
    if (lugarValido(q, s, contorno, adentro)) return q;
  }
  return null;
}

/** La entrada se pega a la pared más cercana (sólo paredes rectas), centrada sobre ella. */
export function pegarAPared(e: Elemento, s: Salon): Elemento {
  const ancho = Math.max(e.ancho, e.largo);
  const fondo = Math.min(e.ancho, e.largo);
  let mejor: { d: number; e: Elemento } | null = null;
  for (const l of ladosSalon(s)) {
    const horizontal = Math.abs(l.a[1] - l.b[1]) < 0.01;
    const vertical = Math.abs(l.a[0] - l.b[0]) < 0.01;
    if ((!horizontal && !vertical) || l.largo < ancho + 0.2) continue;
    const t = horizontal
      ? entre(e.x, Math.min(l.a[0], l.b[0]) + ancho / 2 + 0.1, Math.max(l.a[0], l.b[0]) - ancho / 2 - 0.1)
      : entre(e.y, Math.min(l.a[1], l.b[1]) + ancho / 2 + 0.1, Math.max(l.a[1], l.b[1]) - ancho / 2 - 0.1);
    const q: Elemento = horizontal
      ? { ...e, ancho, largo: fondo, giro: 0, x: Math.round(t * 100) / 100, y: l.a[1] }
      : { ...e, ancho, largo: fondo, giro: 90, x: l.a[0], y: Math.round(t * 100) / 100 };
    const d = Math.hypot(q.x - e.x, q.y - e.y);
    if (!mejor || d < mejor.d) mejor = { d, e: q };
  }
  return mejor?.e ?? e;
}

/* ── La forma de cada pieza ───────────────────────────────── */

const semilla = (id: string, k: number) => {
  let h = 2166136261 ^ k;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

function elipse(rx: number, ry: number, n = 40, cy = 0, desde = 0, hasta = Math.PI * 2): Pt[] {
  const l: Pt[] = [];
  const cerrada = hasta - desde >= Math.PI * 2 - 1e-6;
  const pasos = cerrada ? n : n + 1;
  for (let i = 0; i < pasos; i++) {
    const a = desde + ((hasta - desde) * i) / n;
    l.push([Math.round(Math.cos(a) * rx * 1e4) / 1e4, Math.round((cy + Math.sin(a) * ry) * 1e4) / 1e4]);
  }
  return l;
}

/**
 * El contorno de una pieza en sus coordenadas (centrada, sin girar), dentro
 * de su ancho × largo. `hueco` sólo en la barra isla.
 */
export function contornoPieza(e: Elemento): { afuera: Pt[]; hueco?: Pt[] } {
  const w = e.ancho;
  const h = e.largo;
  const forma = e.tipo === "mesa" ? (e.clase === "redonda" ? "redonda" : "rect") : formaDe(e);
  switch (forma) {
    case "redonda":
    case "ovalada":
      return { afuera: elipse(w / 2, h / 2) };
    case "anillo": {
      const g = Math.min(w, h) * 0.22; // ancho del mostrador
      return { afuera: elipse(w / 2, h / 2), hueco: elipse(w / 2 - g, h / 2 - g) };
    }
    case "semicirculo":
      // Lado recto arriba y el frente curvo abajo.
      return { afuera: [[-w / 2, -h / 2], [w / 2, -h / 2], ...elipse(w / 2, h, 24, -h / 2, 0, Math.PI).slice(1, -1)] };
    case "ele": {
      const t = Math.min(w, h) * 0.45;
      return { afuera: [[-w / 2, -h / 2], [-w / 2 + t, -h / 2], [-w / 2 + t, h / 2 - t], [w / 2, h / 2 - t], [w / 2, h / 2], [-w / 2, h / 2]] };
    }
    case "organica": {
      const f1 = semilla(e.id, 1) * Math.PI * 2;
      const f2 = semilla(e.id, 2) * Math.PI * 2;
      const crudo = Array.from({ length: 48 }, (_, i): Pt => {
        const a = (i / 48) * Math.PI * 2;
        const r = 1 + 0.13 * Math.sin(2 * a + f1) + 0.08 * Math.sin(3 * a + f2);
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
      // Se estira para llenar justo el ancho y el largo.
      const xs = crudo.map((p) => p[0]);
      const ys = crudo.map((p) => p[1]);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
      const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const sx = w / (Math.max(...xs) - Math.min(...xs));
      const sy = h / (Math.max(...ys) - Math.min(...ys));
      return { afuera: crudo.map(([x, y]): Pt => [Math.round((x - cx) * sx * 1e4) / 1e4, Math.round((y - cy) * sy * 1e4) / 1e4]) };
    }
    default:
      return { afuera: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] };
  }
}

export const caminoSvg = (p: Pt[]) => `M${p.map(([x, y]) => `${x} ${y}`).join("L")}Z`;

export function areaPieza(e: Elemento) {
  const { afuera, hueco } = contornoPieza(e);
  return areaPoligono(afuera) - (hueco ? areaPoligono(hueco) : 0);
}
