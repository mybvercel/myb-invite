import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { madera, metal, pintura, terciopelo, uvMetros, vidrio, vitral, type Metal, type Vitral } from "./materiales3d";

/**
 * Puertas a medida para la entrada del salón, hechas por código como se hace
 * una puerta de carpintería: montantes (veta vertical) y travesaños (veta
 * horizontal), tableros realzados con bisel, molduras con perfil, vidrio
 * repartido, herrajes torneados, contramarco y cornisa. Ver la skill
 * objetos-3d-eventos (investigación de estilos y reglas de realismo).
 *
 * Todas se arman en coordenadas de la abertura: x a lo largo de la pared
 * (centro en 0), y hacia arriba desde el piso, z perpendicular a la pared
 * (0 = el plano de la pared, `afuera` dice hacia qué lado queda la calle).
 */

/** Alto de la abertura de cada puerta (la pared llega a 3,2 m). */
export const ALTO_PUERTA: Record<string, number> = {
  provenzal: 2.3,
  "nogal-tableros": 2.4,
  "francesa-simple": 2.4,
  "vidrio-pivotante": 2.6,
  "espejada-dorada": 2.4,
  "francesa-doble": 2.5,
  "boiserie-doble": 2.8,
  "capitone-doble": 2.7,
  "laca-negra": 2.8,
  industrial: 2.6,
  "dorada-palacio": 2.9,
  "hierro-vidrio": 2.7,
  "vitral-clasico": 2.7,
  "vitral-azul": 2.7,
  "arco-madera": 2.95,
  "arco-hierro": 2.95,
  princesa: 2.95,
  "pivotante-madera": 2.9,
  granero: 2.5,
  "granero-doble": 2.6,
  cortinado: 2.95,
};
export const altoPuerta = (id: string) => ALTO_PUERTA[id] ?? 2.5;

const E = 0.055; // espesor de hoja
const PARED = 0.22;

let sem = 1;
const otro = () => ((sem = (sem * 9301 + 49297) % 233280) / 233280) * 3;

/* ── Piezas básicas ───────────────────────────────────────────── */

function malla(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, sombra = true, uvPropio = false) {
  // Texturas en metros (la veta no se estira); los vitrales usan su imagen entera.
  if (!uvPropio) uvMetros(geo, otro());
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

/** Una tabla de cantos apenas redondeados (nada en el mundo tiene aristas perfectas). */
function tabla(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, radio = 0.004, uvPropio = false) {
  const r = Math.max(0.0005, Math.min(radio, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return malla(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, true, uvPropio);
}

const rect = (w: number, h: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();
  return s;
};
const rectHueco = (w: number, h: number) => {
  const p = new THREE.Path();
  p.moveTo(-w / 2, -h / 2);
  p.lineTo(-w / 2, h / 2);
  p.lineTo(w / 2, h / 2);
  p.lineTo(w / 2, -h / 2);
  p.closePath();
  return p;
};

/** Mira hacia +z o −z (las dos caras de una hoja). */
const cara = (geo: THREE.BufferGeometry, lado: number) => (lado < 0 ? geo.rotateY(Math.PI) : geo);

/** Moldura de marco con perfil redondeado, apoyada sobre la cara `zCara`. */
function moldura(w: number, h: number, ancho: number, mat: THREE.Material, x: number, y: number, zCara: number, lado: number) {
  const s = rect(w, h);
  s.holes.push(rectHueco(w - 2 * ancho, h - 2 * ancho));
  const t = 0.008;
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: t, bevelSize: ancho * 0.32, bevelSegments: 3, curveSegments: 4 });
  geo.translate(0, 0, t);
  return malla(cara(geo, lado), mat, x, y, zCara);
}

/** Tablero realzado: campo plano con bisel ancho hacia los bordes (el clásico de las puertas de época). */
function tableroRealzado(w: number, h: number, mat: THREE.Material, x: number, y: number, zCara: number, lado: number) {
  const b = Math.min(0.04, w * 0.14, h * 0.14);
  const geo = new THREE.ExtrudeGeometry(rect(w - 2 * b, h - 2 * b), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.008, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, 0.008);
  return malla(cara(geo, lado), mat, x, y, zCara);
}

/** Medallón torneado (rosetón) para el centro de un tablero. */
function roseton(r: number, mat: THREE.Material, x: number, y: number, zCara: number, lado: number) {
  // Medallón chato tallado (no una bola): aro, bisel y botón central bajo.
  const pts = [
    [0, 0],
    [r, 0],
    [r, 0.002],
    [r * 0.9, 0.004],
    [r * 0.78, 0.0025],
    [r * 0.62, 0.005],
    [r * 0.4, 0.004],
    [r * 0.22, 0.007],
    [0, 0.0075],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const geo = new THREE.LatheGeometry(pts, 24).rotateX(Math.PI / 2);
  return malla(cara(geo, lado), mat, x, y, zCara, false);
}

/* ── Herrajes ─────────────────────────────────────────────────── */

type Herraje = "pomo" | "palanca" | "tirador" | "argolla" | "ninguno";

function pomo(mat: THREE.Material, lado: number) {
  const pts = [
    [0, 0],
    [0.03, 0],
    [0.03, 0.005],
    [0.012, 0.01],
    [0.009, 0.028],
    [0.024, 0.042],
    [0.028, 0.056],
    [0.02, 0.068],
    [0, 0.071],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  return cara(new THREE.LatheGeometry(pts, 28).rotateX(Math.PI / 2), lado);
}

/** Herraje en las dos caras de una hoja: en el lado de la cerradura, a 1 m del piso. */
function herrajes(g: THREE.Group, tipo: Herraje, met: Metal, w: number, hCentro: number, bisagra: number, largoTirador = 0.9) {
  if (tipo === "ninguno") return;
  const m = metal(met);
  const x = -bisagra * (w / 2 - (tipo === "tirador" ? 0.1 : 0.075));
  for (const lado of [1, -1]) {
    const z = lado * (E / 2);
    if (tipo === "pomo") g.add(malla(pomo(m, lado), m, x, hCentro, z, false));
    if (tipo === "palanca") {
      g.add(malla(cara(new THREE.CylinderGeometry(0.03, 0.032, 0.008, 28).rotateX(Math.PI / 2), lado), m, x, hCentro, z + lado * 0.004, false));
      g.add(malla(cara(new THREE.CylinderGeometry(0.009, 0.011, 0.05, 16).rotateX(Math.PI / 2), lado), m, x, hCentro, z + lado * 0.03, false));
      const brazo = new RoundedBoxGeometry(0.13, 0.017, 0.02, 2, 0.007);
      g.add(malla(brazo, m, x + bisagra * 0.06, hCentro, z + lado * 0.055, false));
      // Bocallave debajo.
      g.add(malla(new RoundedBoxGeometry(0.03, 0.06, 0.004, 2, 0.0015), m, x, hCentro - 0.1, z + lado * 0.002, false));
    }
    if (tipo === "tirador") {
      const L = largoTirador;
      g.add(malla(new THREE.CylinderGeometry(0.013, 0.013, L, 20), m, x, hCentro, z + lado * 0.055, false));
      for (const sy of [-1, 1]) g.add(malla(new THREE.CylinderGeometry(0.009, 0.009, 0.055, 14).rotateX(Math.PI / 2), m, x, hCentro + sy * (L / 2 - 0.06), z + lado * 0.0275, false));
    }
    if (tipo === "argolla") {
      g.add(malla(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 24).rotateX(Math.PI / 2), m, x, hCentro, z + lado * 0.005, false));
      const aro = new THREE.TorusGeometry(0.06, 0.009, 10, 32);
      g.add(malla(aro, m, x, hCentro - 0.05, z + lado * 0.02, false));
    }
  }
}

function bisagras(g: THREE.Group, w: number, h: number, bisagra: number, met: Metal = "laton") {
  const m = metal(met);
  for (const y of [0.25, h / 2, h - 0.25]) g.add(malla(new THREE.CylinderGeometry(0.011, 0.011, 0.11, 16), m, bisagra * (w / 2 + 0.004), y, E / 2 - 0.004, false));
}

/* ── Hoja de carpintería ──────────────────────────────────────── */

type Zona = { tipo: "tablero" | "vidrio" | "espejo" | "vitral" | "liso"; alto: number; cols?: number; grilla?: [number, number]; vidrio?: "claro" | "esmerilado" | "bronce"; vitral?: Vitral; roseton?: boolean };

type Hoja = {
  base: THREE.Material;
  /** La misma madera con la veta acostada, para los travesaños. */
  baseH?: THREE.Material;
  moldura?: THREE.Material;
  zonas: Zona[];
  herraje: Herraje;
  metal: Metal;
  montante?: number;
  abajo?: number;
  arriba?: number;
  /** Varillas del vidrio repartido (si no, las de la misma madera). */
  varilla?: THREE.Material;
};

/**
 * Una hoja de puerta de bastidor y tableros, de `w` × `h`, con la base en y = 0.
 * `bisagra` = −1 si las bisagras van a la izquierda, 1 a la derecha.
 */
function hoja(o: Hoja, w: number, h: number, bisagra: number) {
  const g = new THREE.Group();
  const s = o.montante ?? Math.min(0.13, w * 0.15);
  const abajo = o.abajo ?? 0.22;
  const arriba = o.arriba ?? 0.14;
  const medio = 0.1;
  const baseH = o.baseH ?? o.base;
  // Montantes.
  for (const sx of [-1, 1]) g.add(tabla(s, h, E, o.base, sx * (w / 2 - s / 2), h / 2, 0));
  const wi = w - 2 * s;
  const libre = h - abajo - arriba - medio * (o.zonas.length - 1);
  const total = o.zonas.reduce((t, z) => t + z.alto, 0);
  let y = abajo;
  g.add(tabla(wi, abajo, E, baseH, 0, abajo / 2, 0));
  o.zonas.forEach((z, k) => {
    const hz = (libre * z.alto) / total;
    const cols = z.cols ?? 1;
    const parante = 0.09;
    const wc = (wi - parante * (cols - 1)) / cols;
    for (let c = 0; c < cols; c++) {
      const cx = -wi / 2 + wc / 2 + c * (wc + parante);
      const cy = y + hz / 2;
      if (c > 0) g.add(tabla(parante, hz, E, o.base, cx - wc / 2 - parante / 2, cy, 0));
      celda(g, o, z, wc, hz, cx, cy);
    }
    y += hz;
    g.add(tabla(wi, k === o.zonas.length - 1 ? arriba : medio, E, baseH, 0, y + (k === o.zonas.length - 1 ? arriba : medio) / 2, 0));
    y += medio;
  });
  herrajes(g, o.herraje, o.metal, w, 1.02, bisagra, Math.min(1.2, h * 0.4));
  bisagras(g, w, h, bisagra, o.metal);
  return g;
}

/** Lo que va dentro de cada hueco del bastidor. */
function celda(g: THREE.Group, o: Hoja, z: Zona, w: number, h: number, x: number, y: number) {
  const zc = 0.006; // el tablero queda hundido respecto del bastidor
  const mold = o.moldura ?? o.base;
  if (z.tipo === "tablero" || z.tipo === "liso") {
    g.add(tabla(w, h, 0.012, o.base, x, y, 0, 0.002));
    if (z.tipo === "tablero") {
      for (const lado of [1, -1]) {
        g.add(tableroRealzado(w - 0.02, h - 0.02, o.base, x, y, lado * zc, lado));
        g.add(moldura(w, h, 0.028, mold, x, y, lado * (E / 2 - 0.004), lado));
        if (z.roseton) g.add(roseton(Math.min(0.09, Math.min(w, h) * 0.16), mold, x, y, lado * (zc + 0.011), lado));
      }
    } else {
      g.add(tabla(w, h, E * 0.9, o.base, x, y, 0));
    }
    return;
  }
  if (z.tipo === "espejo") {
    for (const lado of [1, -1]) {
      g.add(tabla(w, h, 0.006, vidrio("espejo"), x, y, lado * 0.012, 0.001));
      g.add(moldura(w, h, 0.03, mold, x, y, lado * (E / 2 - 0.004), lado));
    }
    g.add(tabla(w, h, 0.016, o.base, x, y, 0, 0.001));
    return;
  }
  if (z.tipo === "vitral") {
    g.add(tabla(w, h, 0.008, vitral(z.vitral ?? "clasico", w / h), x, y, 0, 0.001, true));
    for (const lado of [1, -1]) g.add(moldura(w, h, 0.024, mold, x, y, lado * (E / 2 - 0.006), lado));
    return;
  }
  // Vidrio repartido: el vidrio y sus varillas en las dos caras.
  const vid = tabla(w, h, 0.006, vidrio(z.vidrio ?? "claro"), x, y, 0, 0.001);
  vid.castShadow = false;
  g.add(vid);
  const [cc, rr] = z.grilla ?? [1, 1];
  const var_ = o.varilla ?? o.base;
  const a = 0.024;
  for (const lado of [1, -1]) {
    for (let i = 1; i < cc; i++) g.add(tabla(a, h, 0.016, var_, x - w / 2 + (w * i) / cc, y, lado * 0.011, 0.003));
    for (let j = 1; j < rr; j++) g.add(tabla(w, a, 0.016, var_, x, y - h / 2 + (h * j) / rr, lado * 0.011, 0.003));
    g.add(moldura(w, h, 0.018, mold, x, y, lado * 0.008, lado));
  }
}

/* ── Marco, contramarco, cornisa y arco ───────────────────────── */

type Marco = { mat: THREE.Material; cornisa?: THREE.Material; ancho?: number; arco?: boolean };

/**
 * Marco dentro de la abertura y contramarco en las dos caras de la pared.
 * Con `cornisa`, un remate clásico arriba (molduras escalonadas).
 */
function marco(A: number, H: number, o: Marco) {
  const g = new THREE.Group();
  const ca = o.ancho ?? 0.09;
  const jamba = 0.04;
  const prof = PARED + 0.04;
  for (const sx of [-1, 1]) g.add(tabla(jamba, H, prof, o.mat, sx * (A / 2 - jamba / 2), H / 2, 0));
  g.add(tabla(A, jamba, prof, o.mat, 0, H - jamba / 2, 0));
  for (const lado of [1, -1]) {
    const z = lado * (PARED / 2 + 0.012);
    for (const sx of [-1, 1]) g.add(tabla(ca, H + ca, 0.024, o.mat, sx * (A / 2 + ca / 2 - 0.01), (H + ca) / 2, z, 0.008));
    g.add(tabla(A + 2 * ca - 0.02, ca, 0.024, o.mat, 0, H + ca / 2 - 0.01, z, 0.008));
    // Junquillo interior: el detalle que separa un marco de carpintería de una caja.
    for (const sx of [-1, 1]) g.add(malla(new THREE.CylinderGeometry(0.008, 0.008, H, 10), o.mat, sx * (A / 2 + 0.006), H / 2, z + lado * 0.012, false));
    if (o.cornisa) {
      const base = H + ca;
      const capas: [number, number, number][] = [
        [A + 2 * ca + 0.02, 0.03, 0.03],
        [A + 2 * ca + 0.08, 0.05, 0.05],
        [A + 2 * ca + 0.14, 0.035, 0.08],
      ];
      let yy = base;
      for (const [w, h, d] of capas) {
        g.add(tabla(w, h, d, o.cornisa, 0, yy + h / 2, z + lado * (d / 2 - 0.012), 0.01));
        yy += h;
      }
    }
  }
  return g;
}

/** El tímpano de un arco: la pared que completa las esquinas por arriba del medio punto. */
function timpano(A: number, H: number, mat: THREE.Material) {
  const R = A / 2;
  const s = new THREE.Shape();
  s.moveTo(-R, 0);
  s.lineTo(-R, R);
  s.lineTo(R, R);
  s.lineTo(R, 0);
  s.absarc(0, 0, R - 0.001, 0, Math.PI, false);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: PARED, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -PARED / 2);
  return malla(geo, mat, 0, H - R, 0);
}

/** Arco de medio punto: aro de madera y abanico de vidrio con radios. */
function abanico(A: number, yBase: number, mat: THREE.Material, panel: THREE.Material, radios = 7) {
  const g = new THREE.Group();
  const R = A / 2;
  const media = new THREE.CircleGeometry(R - 0.05, 40, 0, Math.PI);
  g.add(malla(media, panel, 0, yBase, 0, false, true));
  const aro = new THREE.Shape();
  aro.absarc(0, 0, R, 0, Math.PI, false);
  aro.lineTo(-R + 0.07, 0);
  aro.absarc(0, 0, R - 0.07, Math.PI, 0, true);
  aro.closePath();
  const geo = new THREE.ExtrudeGeometry(aro, { depth: E, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 40 });
  geo.translate(0, 0, -E / 2);
  g.add(malla(geo, mat, 0, yBase, 0));
  g.add(tabla(A, 0.08, E, mat, 0, yBase - 0.04, 0));
  for (let i = 1; i < radios; i++) {
    const a = (i / radios) * Math.PI;
    const barra = tabla(0.022, R - 0.1, 0.02, mat, 0, 0, 0, 0.004);
    barra.position.set((Math.cos(a) * (R - 0.05)) / 2, yBase + (Math.sin(a) * (R - 0.05)) / 2, 0);
    barra.rotation.z = a - Math.PI / 2;
    g.add(barra);
  }
  // Clave del arco.
  g.add(tabla(0.09, 0.14, E + 0.02, mat, 0, yBase + R - 0.02, 0, 0.01));
  return g;
}

/* ── Hierro forjado ───────────────────────────────────────────── */

/** Voluta en C: una espiral que se cierra, como las de herrería. */
function voluta(radio: number, mat: THREE.Material, x: number, y: number, z: number, giro = 0, espejo = 1) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2.6;
    const r = radio * Math.exp(-0.22 * t);
    pts.push(new THREE.Vector3(espejo * Math.cos(t + giro) * r, Math.sin(t + giro) * r, 0));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.007, 8, false);
  const m = malla(geo, mat, x, y, z, false);
  return m;
}

/** Barrote con punta de lanza. */
function barrote(h: number, mat: THREE.Material, x: number, y: number, z: number, punta = true) {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.011, 0.011, h, 10), mat, x, y + h / 2, z, false));
  if (punta) g.add(malla(new THREE.ConeGeometry(0.022, 0.08, 8), mat, x, y + h + 0.04, z, false));
  return g;
}

/* ── Las puertas ──────────────────────────────────────────────── */

/**
 * Lo que se mueve de una puerta. `abrir(t)` la deja entre cerrada (0) y
 * abierta (1); `orden` sirve para abrir "una hoja por vez".
 */
type Movil = { abrir: (t: number, modo: string) => void; orden: number };

type Contexto = { A: number; H: number; afuera: number; pared: THREE.Material; moviles: Movil[] };

/**
 * Cuelga una hoja de su eje: gira hacia adentro del salón. `lado` = 1 si el
 * eje está a la derecha de la hoja. `eje` es la distancia del centro de la
 * hoja al eje (w/2 en las de bisagra; menos en las pivotantes).
 */
function batiente(c: Contexto, hojaObj: THREE.Object3D, xCentro: number, w: number, lado: number, orden: number, angulo = 1.66, eje = w / 2) {
  const piv = new THREE.Group();
  piv.position.x = xCentro + lado * eje;
  hojaObj.position.x = -lado * eje;
  piv.add(hojaObj);
  const max = -c.afuera * lado * angulo;
  c.moviles.push({ orden, abrir: (t) => (piv.rotation.y = max * t) });
  return piv;
}

/** Dos hojas iguales que se encuentran en el medio. `extra` decora cada hoja (en sus coordenadas). */
function doble(c: Contexto, o: Hoja, alto = c.H - 0.04, ancho = c.A - 0.08, extra?: (hoja: THREE.Group, w: number, h: number, sx: number) => void) {
  const g = new THREE.Group();
  const w = ancho / 2 - 0.003;
  for (const sx of [-1, 1]) {
    const h = hoja(o, w, alto, sx);
    if (sx > 0) tapajuntas(h, o.base, alto, -w / 2 - 0.003);
    extra?.(h, w, alto, sx);
    g.add(batiente(c, h, sx * (w / 2 + 0.003), w, sx, sx > 0 ? 0 : 1));
  }
  return g;
}

/** El tapajuntas: la varilla que tapa la luz entre las dos hojas (va pegada a una de ellas). */
function tapajuntas(g: THREE.Group, mat: THREE.Material, alto: number, x = 0) {
  for (const lado of [1, -1]) g.add(tabla(0.032, alto - 0.01, 0.012, mat, x, alto / 2, lado * (E / 2 + 0.005), 0.005));
}

function simple(c: Contexto, o: Hoja, alto = c.H - 0.04) {
  const g = new THREE.Group();
  const w = c.A - 0.08;
  g.add(batiente(c, hoja(o, w, alto, -1), 0, w, -1, 0));
  return g;
}

const BLANCO = "#f2eee6";

const DISENOS: Record<string, (c: Contexto) => THREE.Group> = {
  provenzal: (c) => {
    const p = pintura(BLANCO);
    const g = simple(c, { base: p, zonas: [{ tipo: "tablero", alto: 0.38, cols: 2 }, { tipo: "tablero", alto: 0.62, cols: 2 }], herraje: "pomo", metal: "laton" });
    g.add(marco(c.A, c.H, { mat: p, cornisa: p }));
    return g;
  },
  "nogal-tableros": (c) => {
    const m = madera("nogal", "satinado");
    const mh = madera("nogal", "satinado", true);
    const g = simple(c, { base: m, baseH: mh, zonas: [0, 1, 2, 3].map(() => ({ tipo: "tablero", alto: 0.25 })), herraje: "palanca", metal: "bronce" });
    g.add(marco(c.A, c.H, { mat: m }));
    return g;
  },
  "francesa-simple": (c) => {
    const p = pintura(BLANCO);
    const g = simple(c, { base: p, zonas: [{ tipo: "tablero", alto: 0.26 }, { tipo: "vidrio", alto: 0.74, grilla: [3, 5] }], herraje: "pomo", metal: "laton" });
    g.add(marco(c.A, c.H, { mat: p }));
    return g;
  },
  "vidrio-pivotante": (c) => {
    const g = new THREE.Group();
    const acero = metal("acero");
    const w = c.A - 0.06;
    const h = c.H - 0.03;
    const hj = new THREE.Group();
    const v = tabla(w, h, 0.012, vidrio("claro"), 0, h / 2, 0, 0.003);
    v.castShadow = false;
    hj.add(v);
    // Herrajes de vidrio templado: zapatas arriba y abajo (en el eje) y un tirador largo.
    for (const y of [0.04, h - 0.04]) hj.add(tabla(0.2, 0.08, 0.04, acero, -w / 2 + 0.12, y, 0, 0.006));
    herrajes(hj, "tirador", "acero", w, 1.05, -1, 1.2);
    g.add(batiente(c, hj, 0, w, -1, 0, 1.45, w / 2 - 0.12));
    for (const sx of [-1, 1]) g.add(tabla(0.03, c.H, PARED + 0.02, acero, sx * (c.A / 2 - 0.015), c.H / 2, 0, 0.004));
    g.add(tabla(c.A, 0.03, PARED + 0.02, acero, 0, c.H - 0.015, 0, 0.004));
    return g;
  },
  "espejada-dorada": (c) => {
    const oro = metal("oro");
    const p = pintura("#efe8dc");
    const g = simple(c, { base: oro, moldura: oro, montante: 0.07, abajo: 0.12, arriba: 0.08, zonas: [{ tipo: "espejo", alto: 1 }], herraje: "pomo", metal: "oro" });
    g.add(marco(c.A, c.H, { mat: p, cornisa: oro }));
    return g;
  },
  "francesa-doble": (c) => {
    const p = pintura(BLANCO);
    const g = doble(c, { base: p, zonas: [{ tipo: "tablero", alto: 0.25 }, { tipo: "vidrio", alto: 0.75, grilla: [2, 5] }], herraje: "pomo", metal: "laton" });
    g.add(marco(c.A, c.H, { mat: p, cornisa: p }));
    return g;
  },
  "boiserie-doble": (c) => {
    const p = pintura("#ede6da");
    const oro = metal("oro");
    const g = doble(c, { base: p, moldura: oro, zonas: [{ tipo: "tablero", alto: 0.3 }, { tipo: "tablero", alto: 0.7, roseton: true }], herraje: "palanca", metal: "laton" });
    g.add(marco(c.A, c.H, { mat: p, cornisa: p, ancho: 0.12 }));
    return g;
  },
  "capitone-doble": (c) => {
    const g = new THREE.Group();
    const tela = terciopelo("#5c1a2a");
    const laton = metal("laton");
    const laca = pintura("#2a1218", "laca");
    const w = (c.A - 0.08) / 2 - 0.003;
    const h = c.H - 0.04;
    for (const sx of [-1, 1]) {
      const hj = new THREE.Group();
      const botones: THREE.Matrix4[] = [];
      const tachas: THREE.Matrix4[] = [];
      hj.add(tabla(w, h, E * 0.7, laca, 0, h / 2, 0, 0.01));
      for (const lado of [1, -1]) {
        hj.add(capitone(w - 0.08, h - 0.08, tela, 0, h / 2, lado * (E * 0.35), lado, botones));
        // Tachas de bronce en todo el borde.
        const borde = (w - 0.05) * 2 + (h - 0.05) * 2;
        for (let d = 0; d < borde; d += 0.035) {
          let px: number;
          let py: number;
          if (d < w - 0.05) [px, py] = [-w / 2 + 0.025 + d, 0.025];
          else if (d < w - 0.05 + h - 0.05) [px, py] = [w / 2 - 0.025, 0.025 + (d - (w - 0.05))];
          else if (d < 2 * (w - 0.05) + h - 0.05) [px, py] = [w / 2 - 0.025 - (d - (w - 0.05) - (h - 0.05)), h - 0.025];
          else [px, py] = [-w / 2 + 0.025, h - 0.025 - (d - 2 * (w - 0.05) - (h - 0.05))];
          tachas.push(new THREE.Matrix4().makeTranslation(px, py, lado * (E * 0.35 + 0.004)));
        }
      }
      hj.add(instancias(new THREE.SphereGeometry(0.014, 10, 8), tela, botones));
      hj.add(instancias(new THREE.SphereGeometry(0.0075, 10, 6), laton, tachas));
      herrajes(hj, "tirador", "laton", w, 1.05, sx, 0.8);
      if (sx > 0) tapajuntas(hj, laca, h, -w / 2 - 0.003);
      g.add(batiente(c, hj, sx * (w / 2 + 0.003), w, sx, sx > 0 ? 0 : 1));
    }
    g.add(marco(c.A, c.H, { mat: laca, cornisa: laton }));
    return g;
  },
  "laca-negra": (c) => {
    const g = new THREE.Group();
    const laca = pintura("#141313", "laca");
    const oro = metal("oro");
    const w = (c.A - 0.08) / 2 - 0.003;
    const h = c.H - 0.04;
    for (const sx of [-1, 1]) {
      const hj = new THREE.Group();
      hj.add(tabla(w, h, E, laca, 0, h / 2, 0, 0.006));
      // Bruñas: líneas que dibujan la hoja.
      for (const lado of [1, -1]) for (const y of [h * 0.28, h * 0.72]) hj.add(tabla(w - 0.16, 0.006, 0.004, oro, 0, y, lado * (E / 2), 0.001));
      herrajes(hj, "tirador", "oro", w, 1.1, sx, 1.4);
      if (sx > 0) tapajuntas(hj, laca, h, -w / 2 - 0.003);
      g.add(batiente(c, hj, sx * (w / 2 + 0.003), w, sx, sx > 0 ? 0 : 1));
    }
    g.add(marco(c.A, c.H, { mat: laca, ancho: 0.06 }));
    return g;
  },
  industrial: (c) => {
    const n = metal("negro");
    const g = doble(c, { base: n, varilla: n, moldura: n, montante: 0.05, abajo: 0.1, arriba: 0.05, zonas: [{ tipo: "vidrio", alto: 1, grilla: [2, 6] }], herraje: "tirador", metal: "negro" });
    g.add(marco(c.A, c.H, { mat: n, ancho: 0.05 }));
    return g;
  },
  "dorada-palacio": (c) => {
    const dorado = metal("oroViejo");
    const oro = metal("oro");
    const g = doble(c, { base: dorado, moldura: oro, zonas: [{ tipo: "tablero", alto: 0.25, roseton: true }, { tipo: "tablero", alto: 0.45, roseton: true }, { tipo: "tablero", alto: 0.3, roseton: true }], herraje: "palanca", metal: "oro" });
    g.add(marco(c.A, c.H, { mat: pintura("#efe6d6"), cornisa: oro, ancho: 0.13 }));
    return g;
  },
  "hierro-vidrio": (c) => {
    const h = metal("hierro");
    // Reja de volutas sobre el vidrio, del lado de afuera: va pegada a cada hoja.
    const reja = (hj: THREE.Group, w: number, alto: number) => {
      const z = c.afuera * (E / 2 + 0.012);
      for (let k = 0; k < 4; k++) {
        const y = 0.5 + k * ((alto - 0.96) / 3.2);
        hj.add(voluta(0.13, h, -0.12, y, z, 0, 1));
        hj.add(voluta(0.13, h, 0.12, y, z, Math.PI, -1));
      }
      for (const dx of [-0.25, 0, 0.25]) hj.add(malla(new THREE.CylinderGeometry(0.01, 0.01, alto - 0.36, 8), h, dx * (w / 0.7), alto / 2, z, false));
    };
    const g = doble(c, { base: h, varilla: h, moldura: h, montante: 0.07, abajo: 0.16, arriba: 0.07, zonas: [{ tipo: "vidrio", alto: 1, vidrio: "esmerilado" }], herraje: "palanca", metal: "hierro" }, undefined, undefined, reja);
    g.add(marco(c.A, c.H, { mat: h, ancho: 0.07 }));
    return g;
  },
  "vitral-clasico": (c) => {
    const m = madera("cerezo", "satinado");
    const g = doble(c, { base: m, baseH: madera("cerezo", "satinado", true), zonas: [{ tipo: "tablero", alto: 0.3 }, { tipo: "vitral", alto: 0.7, vitral: "clasico" }], herraje: "palanca", metal: "bronce" });
    g.add(marco(c.A, c.H, { mat: m, cornisa: m }));
    return g;
  },
  "vitral-azul": (c) => {
    const m = madera("nogal", "satinado");
    const g = doble(c, { base: m, baseH: madera("nogal", "satinado", true), zonas: [{ tipo: "tablero", alto: 0.3 }, { tipo: "vitral", alto: 0.7, vitral: "azul" }], herraje: "palanca", metal: "laton" });
    g.add(marco(c.A, c.H, { mat: m, cornisa: metal("laton") }));
    return g;
  },
  "arco-madera": (c) => {
    const m = madera("nogal", "laca");
    const R = (c.A - 0.08) / 2;
    const resorte = c.H - R - 0.04;
    const g = doble(c, { base: m, baseH: madera("nogal", "laca", true), zonas: [{ tipo: "tablero", alto: 0.38 }, { tipo: "vidrio", alto: 0.62, grilla: [2, 3] }], herraje: "palanca", metal: "bronce" }, resorte);
    g.add(abanico(c.A - 0.08, resorte + 0.08, m, vidrio("claro")));
    g.add(timpano(c.A, c.H, c.pared));
    g.add(marco(c.A, c.H, { mat: m }));
    return g;
  },
  "arco-hierro": (c) => {
    const g = new THREE.Group();
    const h = metal("hierro");
    const R = (c.A - 0.08) / 2;
    const resorte = c.H - R - 0.04;
    const ancho = c.A - 0.08;
    for (const sx of [-1, 1]) {
      const w = ancho / 2 - 0.01;
      const hj = new THREE.Group();
      // Bastidor de planchuela y barrotes.
      for (const y of [0.08, 0.95, resorte - 0.04]) hj.add(tabla(w, 0.04, 0.03, h, 0, y, 0, 0.004));
      for (const dx of [-1, 1]) hj.add(tabla(0.04, resorte, 0.03, h, dx * (w / 2 - 0.02), resorte / 2, 0, 0.004));
      const n = Math.max(4, Math.round(w / 0.11));
      for (let i = 1; i < n; i++) hj.add(barrote(resorte - 0.06, h, -w / 2 + (w * i) / n, 0.04, 0, false));
      // Banda de volutas a la altura de la mano.
      for (let i = 0; i < n - 1; i++) hj.add(voluta(0.045, h, -w / 2 + (w * (i + 1)) / n + w / n / 2, 0.75, 0, (i % 2) * Math.PI, i % 2 ? -1 : 1));
      g.add(batiente(c, hj, sx * (w / 2 + 0.01), w, sx, sx > 0 ? 0 : 1, 1.5));
    }
    // El arco (fijo): aro de hierro, radios y volutas grandes.
    const arcoPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI;
      arcoPts.push(new THREE.Vector3(Math.cos(a) * R, resorte + Math.sin(a) * R, 0));
    }
    g.add(malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcoPts), 80, 0.02, 10), h, 0, 0, 0));
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      const b = barrote(R - 0.05, h, 0, 0, 0, false);
      b.position.set(0, resorte, 0);
      b.rotation.z = a - Math.PI / 2;
      g.add(b);
    }
    for (const sx of [-1, 1]) g.add(voluta(0.22, h, sx * 0.32, resorte + 0.25, 0, sx > 0 ? 0 : Math.PI, sx));
    g.add(timpano(c.A, c.H, c.pared));
    g.add(marco(c.A, c.H, { mat: c.pared, ancho: 0.1 }));
    return g;
  },
  princesa: (c) => {
    const rosa = pintura("#e7c3c6", "laca");
    const oro = metal("oro");
    const R = (c.A - 0.08) / 2;
    const resorte = c.H - R - 0.04;
    const g = doble(c, { base: rosa, moldura: oro, zonas: [{ tipo: "tablero", alto: 0.35, roseton: true }, { tipo: "tablero", alto: 0.65, roseton: true }], herraje: "pomo", metal: "oro" }, resorte);
    g.add(abanico(c.A - 0.08, resorte + 0.08, rosa, vitral("rosa", 2), 9));
    g.add(timpano(c.A, c.H, c.pared));
    g.add(marco(c.A, c.H, { mat: pintura("#f6efe8"), cornisa: oro }));
    return g;
  },
  "pivotante-madera": (c) => {
    const g = new THREE.Group();
    const roble = madera("roble", "aceite");
    const nucleo = pintura("#2a241f");
    const w = c.A - 0.06;
    const h = c.H - 0.03;
    const hj = new THREE.Group();
    hj.add(tabla(w, h, E * 0.6, nucleo, 0, h / 2, 0));
    // Listones verticales con buña entre ellos.
    const n = Math.max(6, Math.round(w / 0.075));
    const lw = w / n - 0.012;
    for (const lado of [1, -1]) for (let i = 0; i < n; i++) hj.add(tabla(lw, h, 0.022, roble, -w / 2 + (w / n) * (i + 0.5), h / 2, lado * (E * 0.3 + 0.008), 0.003));
    herrajes(hj, "tirador", "negro", w, 1.1, -1, 1.8);
    // El eje a un cuarto del ancho: la hoja gira sobre sí misma.
    g.add(batiente(c, hj, 0, w, -1, 0, 1.4, w / 2 - w * 0.25));
    g.add(marco(c.A, c.H, { mat: metal("negro"), ancho: 0.04 }));
    return g;
  },
  granero: (c) => {
    const g = new THREE.Group();
    const pino = madera("pino", "aceite");
    const w = c.A + 0.24;
    const h = c.H + 0.06;
    const z = -c.afuera * (PARED / 2 + 0.045);
    const hj = graneroHoja(w, h, pino, "z");
    hj.position.set(0, 0, z);
    g.add(hj);
    // Corre hacia la derecha por el riel hasta dejar la abertura libre.
    c.moviles.push({ orden: 0, abrir: (t) => (hj.position.x = t * (c.A + 0.06)) });
    riel(g, 2 * c.A + 0.7, h + 0.1, z, c.A / 2);
    return g;
  },
  "granero-doble": (c) => {
    const g = new THREE.Group();
    const decape = madera("decape", "aceite");
    const w = c.A / 2 + 0.12;
    const h = c.H + 0.06;
    const z = -c.afuera * (PARED / 2 + 0.045);
    for (const sx of [-1, 1]) {
      const hj = graneroHoja(w, h, decape, "x");
      hj.position.set(sx * (w / 2), 0, z);
      g.add(hj);
      c.moviles.push({ orden: sx > 0 ? 0 : 1, abrir: (t) => (hj.position.x = sx * (w / 2 + t * (w - 0.1))) });
    }
    riel(g, 2 * c.A + 0.8, h + 0.1, z, 0);
    return g;
  },
  cortinado: (c) => {
    const g = new THREE.Group();
    const tela = terciopelo("#c4ab82");
    const oro = metal("oro");
    const H = c.H;
    const z = -c.afuera * (PARED / 2 + 0.06);
    for (const lado of [-1, 1]) {
      const k = cortina(c.A / 2 + 0.12, H - 0.18, lado, c.A, tela, z);
      g.add(k.malla);
      c.moviles.push({ orden: lado > 0 ? 0 : 1, abrir: k.abrir });
    }
    // Cenefa plisada arriba, barral y alzapaños dorados.
    const cen = new THREE.PlaneGeometry(c.A + 0.5, 0.36, 60, 2);
    const p = cen.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 40) * 0.02);
    cen.computeVertexNormals();
    g.add(malla(cen, tela, 0, H - 0.1, -c.afuera * (PARED / 2 + 0.1), false));
    for (const lado of [-1, 1]) {
      g.add(malla(new THREE.TorusGeometry(0.05, 0.012, 8, 20), oro, lado * (c.A / 2 + 0.02), 1.15, -c.afuera * (PARED / 2 + 0.1), false));
      g.add(malla(new THREE.ConeGeometry(0.035, 0.16, 12), oro, lado * (c.A / 2 + 0.02), 1.0, -c.afuera * (PARED / 2 + 0.1), false));
    }
    g.add(malla(new THREE.CylinderGeometry(0.018, 0.018, c.A + 0.6, 12).rotateZ(Math.PI / 2), oro, 0, H - 0.02, -c.afuera * (PARED / 2 + 0.07), false));
    return g;
  },
};

/** Tela tapizada en capitoné: almohadillas entre botones en rombo. */
function capitone(w: number, h: number, mat: THREE.Material, x: number, y: number, zCara: number, lado: number, botones: THREE.Matrix4[]) {
  const sx = 0.17;
  const sy = 0.2;
  const geo = new THREE.PlaneGeometry(w, h, Math.round(w / 0.012), Math.round(h / 0.012));
  const p = geo.getAttribute("position");
  const pts: [number, number][] = [];
  for (let j = 1; j * sy < h; j++) for (let i = 0; i * sx <= w + 1e-6; i++) pts.push([-w / 2 + i * sx + (j % 2 ? sx / 2 : 0), -h / 2 + j * sy]);
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i);
    const vy = p.getY(i);
    let d = Infinity;
    for (const [bx, by] of pts) d = Math.min(d, Math.hypot((vx - bx) / sx, (vy - by) / sy));
    const borde = Math.min(1, (w / 2 - Math.abs(vx)) / 0.04, (h / 2 - Math.abs(vy)) / 0.04);
    p.setZ(i, 0.032 * Math.pow(Math.min(1, d * 1.7), 0.5) * Math.max(0, borde));
  }
  geo.computeVertexNormals();
  for (const [bx, by] of pts) if (Math.abs(bx) < w / 2 - 0.03) botones.push(new THREE.Matrix4().makeTranslation(x + bx, y + by, zCara + lado * 0.004));
  return malla(cara(geo, lado), mat, x, y, zCara);
}

function instancias(geo: THREE.BufferGeometry, mat: THREE.Material, mx: THREE.Matrix4[]) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, mx.length));
  mx.forEach((x, i) => m.setMatrixAt(i, x));
  m.count = mx.length;
  m.castShadow = false;
  m.receiveShadow = true;
  return m;
}

/** Hoja de granero: tablas verticales con travesaños y cruz (Z o X), con sus ruedas arriba. */
function graneroHoja(w: number, h: number, mat: THREE.Material, refuerzo: "z" | "x") {
  const g = new THREE.Group();
  const n = Math.max(4, Math.round(w / 0.15));
  const tw = w / n;
  for (let i = 0; i < n; i++) g.add(tabla(tw - 0.006, h, 0.035, mat, -w / 2 + tw * (i + 0.5), h / 2, 0, 0.003));
  const t = 0.13;
  for (const lado of [1, -1]) {
    const z = lado * 0.03;
    for (const y of [t / 2 + 0.05, h - t / 2 - 0.05]) g.add(tabla(w, t, 0.028, mat, 0, y, z, 0.004));
    for (const sx of [-1, 1]) g.add(tabla(t, h - 0.1, 0.028, mat, sx * (w / 2 - t / 2), h / 2, z, 0.004));
    const diag = (desde: [number, number], hasta: [number, number]) => {
      const L = Math.hypot(hasta[0] - desde[0], hasta[1] - desde[1]);
      const d = tabla(t * 0.9, L, 0.026, mat, (desde[0] + hasta[0]) / 2, (desde[1] + hasta[1]) / 2, z, 0.004);
      d.rotation.z = Math.atan2(hasta[1] - desde[1], hasta[0] - desde[0]) - Math.PI / 2;
      g.add(d);
    };
    const x0 = -w / 2 + t;
    const x1 = w / 2 - t;
    const y0 = t + 0.05;
    const y1 = h - t - 0.05;
    diag([x0, y0], [x1, y1]);
    if (refuerzo === "x") diag([x1, y0], [x0, y1]);
  }
  herrajes(g, "tirador", "negro", w, 1.05, 1, 0.45);
  // Ruedas y planchuelas: viajan con la hoja.
  const negro = metal("negro");
  for (const sx of [-1, 1]) {
    const rx = sx * (w / 2 - 0.15);
    g.add(malla(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24).rotateX(Math.PI / 2), negro, rx, h + 0.13, 0, false));
    g.add(tabla(0.04, 0.22, 0.012, negro, rx, h + 0.03, 0.006, 0.003));
  }
  return g;
}

/** El riel del granero (fijo a la pared). */
function riel(g: THREE.Group, largo: number, y: number, z: number, xCentro: number) {
  g.add(tabla(largo, 0.035, 0.012, metal("negro"), xCentro, y, z - Math.sign(z) * 0.0, 0.003));
}

/**
 * Una cortina de terciopelo con pliegues. Se calcula en tres formas:
 * cerrada (cuelga recta y tapa media abertura), recogida a su costado con el
 * alzapaño, y subida (telón que sube). `abrir(t, modo)` pasa de una a otra.
 */
function cortina(w: number, h: number, lado: number, A: number, mat: THREE.Material, z: number) {
  const geo = new THREE.PlaneGeometry(1, 1, 40, 60);
  const p = geo.getAttribute("position");
  const n = p.count;
  const cerrada = new Float32Array(n * 3);
  const costados = new Float32Array(n * 3);
  const sube = new Float32Array(n * 3);
  const atado = 0.6; // a qué altura (desde arriba) se recoge
  const borde = lado * (A / 2 + 0.12);
  for (let i = 0; i < n; i++) {
    const u = p.getX(i) + 0.5; // 0 = borde de afuera, 1 = centro de la puerta
    const v = 0.5 - p.getY(i); // 0 arriba, 1 abajo
    const pl = (k: number) => Math.sin(u * Math.PI * 14) * 0.035 * k;
    // Cerrada: tapa desde su costado hasta pasar un poco el centro.
    cerrada.set([borde - lado * u * (w + 0.04), (1 - v) * h, pl(0.8)], i * 3);
    // Recogida con alzapaño.
    const f = v < atado ? 1 - 0.72 * Math.pow(v / atado, 1.4) : 0.28 + 0.4 * ((v - atado) / (1 - atado));
    costados.set([borde - lado * u * w * f, (1 - v) * h, pl(0.6 + 0.4 * (1 - f))], i * 3);
    // Subida: se junta arriba en ondas (como un telón a la italiana).
    const y = h - v * h * 0.16;
    sube.set([borde - lado * u * (w + 0.04), y, pl(1.2) + Math.sin(v * Math.PI * 5) * 0.05], i * 3);
  }
  const pos = p.array as Float32Array;
  const abrir = (t: number, modo: string) => {
    const meta = modo === "sube" ? sube : costados;
    for (let k = 0; k < n * 3; k++) pos[k] = cerrada[k] + (meta[k] - cerrada[k]) * t;
    p.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  abrir(0, "costados");
  const m = malla(geo, mat, 0, 0, z);
  (m.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  return { malla: m, abrir };
}

/* ── Estados y animaciones ───────────────────────────────────── */

/** Cuánto de abierta queda cada estado. */
export const APERTURA: Record<string, number> = { cerrada: 0, entreabierta: 0.32, abierta: 1 };

/** Duración (segundos) de cada animación de apertura. */
export const DURACION: Record<string, number> = { gala: 3.4, una: 4, lenta: 6.5, rapida: 1.4, costados: 3.6, sube: 4.2 };

/** Curva de la animación: lenta al empezar y al terminar (la de gala tiene un respiro al final). */
export function curva(modo: string, x: number) {
  const t = Math.min(1, Math.max(0, x));
  if (modo === "rapida") return 1 - Math.pow(1 - t, 3);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export type Puerta = { grupo: THREE.Group; abrir: (t: number, modo?: string) => void; cortina: boolean };

/**
 * Arma la puerta `id` para una abertura de `ancho` metros. `afuera` (1 o −1)
 * es el lado de la calle en z. Devuelve null para "abierta" (sin puerta).
 * `abrir(t, modo)` la deja entre cerrada (0) y abierta (1); con modo "una",
 * las hojas se abren de a una.
 */
export function armarPuerta(id: string, ancho: number, afuera = 1, pared?: THREE.Material): Puerta | null {
  const d = DISENOS[id];
  if (!d) return null;
  sem = id.length * 131 + 7;
  const c: Contexto = { A: Math.max(0.9, ancho), H: altoPuerta(id), afuera: afuera >= 0 ? 1 : -1, pared: pared ?? pintura("#f3efe8"), moviles: [] };
  const grupo = d(c);
  const cuantas = Math.max(1, ...c.moviles.map((m) => m.orden + 1));
  const abrir = (t: number, modo = "gala") => {
    for (const m of c.moviles) {
      // "Una por vez": cada hoja tiene su tramo del tiempo, con un poco de solapamiento.
      const tk = modo === "una" && cuantas > 1 ? Math.min(1, Math.max(0, (t * (cuantas + 0.4) - m.orden * 1) / 1.4)) : t;
      m.abrir(tk, modo);
    }
  };
  return { grupo, abrir, cortina: id === "cortinado" };
}
