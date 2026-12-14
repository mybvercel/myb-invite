import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { madera, terciopelo, uvMetros } from "./materiales3d";
import { texturaReal } from "./recursos3d";

/**
 * Lo que se ve en cada mesa y alrededor: manteles que caen con pliegues,
 * sillas de evento con piezas torneadas, vajilla, flores, árboles, y los
 * materiales con fotos reales (Poly Haven, CC0) que los visten.
 *
 * Todo se guarda (geometrías y materiales): las mesas iguales comparten la
 * misma geometría y se dibujan instanciadas. Medidas en metros reales.
 */

const materiales = new Map<string, THREE.Material>();
const geometrias = new Map<string, THREE.BufferGeometry>();

/** Lo compartido no se libera al rearmar la escena. */
const compartir = <T extends { userData: Record<string, unknown> }>(x: T) => {
  x.userData.compartido = true;
  return x;
};
function material<T extends THREE.Material>(clave: string, crear: () => T): T {
  let m = materiales.get(clave) as T | undefined;
  if (!m) {
    m = compartir(crear());
    materiales.set(clave, m);
  }
  return m;
}
function geometria(clave: string, crear: () => THREE.BufferGeometry) {
  let g = geometrias.get(clave);
  if (!g) {
    g = compartir(crear());
    g.computeBoundingSphere();
    geometrias.set(clave, g);
  }
  return g;
}

/* ── Materiales ──────────────────────────────────────────────── */

const hex = (c: THREE.ColorRepresentation) => new THREE.Color(c).getHexString();

/**
 * Tela con el tejido real (relieve y rugosidad de la foto) y el color que se
 * elija. El "sheen" da el brillo rasante de la tela: sin él parece plástico.
 */
export function tela(color: THREE.ColorRepresentation, tipo: "mantel" | "terciopelo" = "mantel") {
  const real = texturaReal(tipo);
  return material(`tela:${tipo}:${hex(color)}:${!!real}`, () => {
    if (!real) {
      if (tipo === "terciopelo") return terciopelo(`#${hex(color)}`) as THREE.MeshPhysicalMaterial;
      return new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.5) });
    }
    const c = new THREE.Color(color);
    return new THREE.MeshPhysicalMaterial({
      color: c,
      normalMap: real.normal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: real.rugosidad,
      roughness: tipo === "terciopelo" ? 1.15 : 1.05,
      sheen: tipo === "terciopelo" ? 1 : 0.55,
      sheenRoughness: tipo === "terciopelo" ? 0.4 : 0.6,
      sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), tipo === "terciopelo" ? 0.35 : 0.55),
    });
  });
}

/**
 * Madera de verdad (foto de chapa de roble o nogal) con barniz: el barniz es
 * una capa aparte (clearcoat) y la rugosidad sigue la veta. Mientras baja la
 * foto, la madera dibujada de materiales3d.
 */
export function maderaReal(especie: "roble" | "nogal", acabado: "barniz" | "mate" = "barniz") {
  const real = texturaReal(especie);
  if (!real) return madera(especie, acabado === "barniz" ? "satinado" : "aceite");
  return material(`madera-real:${especie}:${acabado}`, () => {
    return new THREE.MeshPhysicalMaterial({
      map: real.map,
      normalMap: real.normal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: real.rugosidad,
      roughness: acabado === "barniz" ? 0.95 : 1.2,
      clearcoat: acabado === "barniz" ? 0.45 : 0.08,
      clearcoatRoughness: 0.24,
    });
  });
}

/** Porcelana de vajilla: blanca, con su esmalte (clearcoat) y sin brillo de plástico. */
export const porcelana = () =>
  material("porcelana", () => new THREE.MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.06, side: THREE.DoubleSide }));

/** Cristal de copa: fino, casi invisible, con reflejo. */
export const cristal = () =>
  material("cristal", () => new THREE.MeshPhysicalMaterial({ color: "#eef4f4", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, ior: 1.5, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false }));

/**
 * Dorado de silla de evento (resina pintada con laca dorada): metálico, sin
 * normal map de cepillado. En piezas finas y lejanas, el cepillado titila.
 */
export const doradoSilla = () =>
  material("dorado-silla", () => new THREE.MeshPhysicalMaterial({ color: "#c9a35e", metalness: 0.85, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.18 }));

/** Policarbonato de la silla ghost: transparente con borde que brilla. */
export const policarbonato = () =>
  material("policarbonato", () => new THREE.MeshPhysicalMaterial({ color: "#e8eff2", roughness: 0.06, metalness: 0, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.58, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide }));

/** Acero de cubiertos: pulido pero no espejo. */
export const acero = () => material("acero-cubierto", () => new THREE.MeshPhysicalMaterial({ color: "#d4d7da", metalness: 1, roughness: 0.22 }));

/** Pétalos y hojas: algo de sheen (la pelusa de la flor) y nada de especular duro. */
export function petalo(color: string) {
  return material(`petalo:${color}`, () => {
    const c = new THREE.Color(color);
    return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.62, sheen: 0.7, sheenRoughness: 0.5, sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), 0.45), side: THREE.DoubleSide });
  });
}
export const hoja = (color = "#4f6b3c") => material(`hoja:${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color("#a8c08a"), side: THREE.DoubleSide }));

/** Follaje de árbol: color por vértice (más oscuro abajo y adentro), mate. */
export const follaje = (color: string) => material(`follaje:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.88, vertexColors: true }));

/* ── Utilidades de geometría ─────────────────────────────────── */

/** Une piezas con posición, normal y UV (las que no tienen UV la reciben en metros). */
function unir(partes: THREE.BufferGeometry[]) {
  const limpias = partes.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) uvMetros(g);
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    return g;
  });
  const g = mergeGeometries(limpias)!;
  partes.forEach((p) => p.dispose());
  return g;
}

/** Pieza torneada: un perfil (radio, alto) girado. `lados` bajo para lo chico. */
function torneado(perfil: [number, number][], lados = 8) {
  return new THREE.LatheGeometry(
    perfil.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)),
    lados,
  );
}

/** Un caño de A a B (cilindro de pocas caras). */
function barra(a: THREE.Vector3, b: THREE.Vector3, r: number, lados = 6) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), lados, 1, true);
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}

/** Pata de bambú (la de la Chiavari): un tubo con anillos torneados. */
function pataBambu(alto: number, r: number, anillos: number[]) {
  const perfil: [number, number][] = [[0.0005, 0], [r * 1.05, 0], [r, 0.01]];
  for (const y of anillos) perfil.push([r, y - 0.012], [r * 1.35, y - 0.004], [r * 1.35, y + 0.004], [r, y + 0.012]);
  perfil.push([r * 0.95, alto - 0.004], [0.0005, alto]);
  perfil.sort((a, b) => a[1] - b[1]);
  return torneado(perfil, 7);
}

const caja = (w: number, h: number, d: number, x: number, y: number, z: number, radio = 0.006, rx = 0, rz = 0) => {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(radio, w / 2.01, h / 2.01, d / 2.01));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return uvMetros(g);
};

/* ── Manteles ────────────────────────────────────────────────── */

/** Arma una superficie a partir de filas de puntos (cada fila, un anillo cerrado). */
function superficie(filas: THREE.Vector3[][], uvs: [number, number][][]) {
  const n = filas[0].length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  filas.forEach((f, i) => {
    for (let j = 0; j <= n; j++) {
      const p = f[j % n];
      pos.push(p.x, p.y, p.z);
      // La costura: la última columna repite la primera, con su U corrida una vuelta.
      uv.push(uvs[i][j][0], uvs[i][j][1]);
    }
  });
  for (let i = 0; i < filas.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      const b = a + n + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Normales iguales en la costura (si no, se ve una raya).
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < filas.length; i++) {
    const a = i * (n + 1);
    const b = a + n;
    const v = new THREE.Vector3().fromBufferAttribute(nor, a).add(new THREE.Vector3().fromBufferAttribute(nor, b)).normalize();
    nor.setXYZ(a, v.x, v.y, v.z);
    nor.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** Ondas del pliegue: suma de dos senos corridos (para que no queden de fábrica). */
const pliegue = (s: number, largo: number, semilla: number) => {
  const n = Math.max(6, Math.round(largo / 0.21));
  const t = (s / largo) * Math.PI * 2;
  return 0.65 * Math.sin(n * t + 0.8 * Math.sin(3 * t + semilla)) + 0.35 * Math.sin(Math.round(n * 1.7) * t + semilla * 2.3);
};

/**
 * Mantel de mesa redonda hasta el piso: tapa plana, canto redondeado y una
 * falda que se abre y forma pliegues cada vez más marcados hacia abajo.
 * Queda a 1 cm del piso y nunca más de 5 cm afuera del borde de la mesa.
 */
export function mantelRedondo(r: number, alto: number) {
  return geometria(`mantel-redondo:${r.toFixed(3)}:${alto.toFixed(3)}`, () => {
    const lados = Math.max(64, Math.round((Math.PI * 2 * r) / 0.035));
    // Perfil (radio, alto, cuánto pliegue).
    const perfil: [number, number, number][] = [
      [0, alto, 0],
      [r * 0.5, alto, 0],
      [r - 0.025, alto, 0],
      [r - 0.004, alto - 0.003, 0],
      [r + 0.006, alto - 0.014, 0],
      [r + 0.008, alto - 0.035, 0.05],
    ];
    const pasos = 9;
    for (let k = 1; k <= pasos; k++) {
      const t = k / pasos;
      perfil.push([r + 0.008 + 0.02 * Math.pow(t, 1.4), alto - 0.035 - (alto - 0.045) * t, Math.pow(t, 0.75)]);
    }
    const filas: THREE.Vector3[][] = [];
    const uvs: [number, number][][] = [];
    let v = 0;
    perfil.forEach(([rr, y, k], i) => {
      if (i) v += Math.hypot(rr - perfil[i - 1][0], y - perfil[i - 1][1]);
      const fila: THREE.Vector3[] = [];
      const fu: [number, number][] = [];
      for (let j = 0; j <= lados; j++) {
        const a = (j / lados) * Math.PI * 2;
        const rad = rr + k * 0.03 * pliegue(a * r, Math.PI * 2 * r, 1.3);
        if (j < lados) fila.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
        fu.push([a * Math.max(rr, r * 0.5), v]);
      }
      filas.push(fila);
      uvs.push(fu);
    });
    return superficie(filas, uvs);
  });
}

/**
 * Mantel de mesa rectangular (o imperial) hasta el piso. En las esquinas la
 * tela cae en cascada: ahí los pliegues son más hondos.
 */
export function mantelRecto(w: number, d: number, alto: number) {
  return geometria(`mantel-recto:${w.toFixed(3)}:${d.toFixed(3)}:${alto.toFixed(3)}`, () => {
    const rc = 0.03;
    // El contorno de un rectángulo de esquinas redondeadas, con su normal hacia afuera.
    const contorno: { p: THREE.Vector2; n: THREE.Vector2; s: number; esquina: number }[] = [];
    const paso = 0.035;
    const tramos: [THREE.Vector2, THREE.Vector2, number][] = [];
    const hx = w / 2 - rc;
    const hz = d / 2 - rc;
    const centros = [new THREE.Vector2(hx, hz), new THREE.Vector2(-hx, hz), new THREE.Vector2(-hx, -hz), new THREE.Vector2(hx, -hz)];
    let s = 0;
    for (let c = 0; c < 4; c++) {
      const a0 = (c * Math.PI) / 2;
      // Esquina (cuarto de círculo).
      for (let k = 0; k < 4; k++) {
        const a = a0 + (k / 4) * (Math.PI / 2);
        const n = new THREE.Vector2(Math.cos(a), Math.sin(a));
        contorno.push({ p: centros[c].clone().addScaledVector(n, rc), n, s, esquina: 1 });
        s += (rc * Math.PI) / 2 / 4;
      }
      // Lado recto hasta la esquina siguiente.
      const a1 = a0 + Math.PI / 2;
      const n = new THREE.Vector2(Math.cos(a1), Math.sin(a1));
      const desde = centros[c].clone().addScaledVector(n, rc);
      const hasta = centros[(c + 1) % 4].clone().addScaledVector(n, rc);
      tramos.push([desde, hasta, s]);
      const L = desde.distanceTo(hasta);
      const m = Math.max(1, Math.round(L / paso));
      for (let k = 0; k < m; k++) {
        const p = desde.clone().lerp(hasta, k / m);
        contorno.push({ p, n, s, esquina: 0 });
        s += L / m;
      }
    }
    const total = s;
    // Qué tan cerca de una esquina está cada punto (para la cascada).
    for (const q of contorno) {
      const dx = Math.max(0, Math.abs(q.p.x) - (w / 2 - 0.25));
      const dz = Math.max(0, Math.abs(q.p.y) - (d / 2 - 0.25));
      q.esquina = Math.max(q.esquina, Math.min(1, (dx > 0 && dz > 0 ? 1 : 0) + Math.min(dx, dz) * 4));
    }
    const perfil: [number, number, number][] = [
      [-0.03, alto, 0],
      [-0.004, alto - 0.003, 0],
      [0.006, alto - 0.014, 0],
      [0.008, alto - 0.035, 0.05],
    ];
    const pasos = 9;
    for (let k = 1; k <= pasos; k++) {
      const t = k / pasos;
      perfil.push([0.008 + 0.018 * Math.pow(t, 1.4), alto - 0.035 - (alto - 0.045) * t, Math.pow(t, 0.75)]);
    }
    const filas: THREE.Vector3[][] = [];
    const uvs: [number, number][][] = [];
    let v = 0;
    perfil.forEach(([sale, y, k], i) => {
      if (i) v += Math.hypot(sale - perfil[i - 1][0], y - perfil[i - 1][1]);
      const fila: THREE.Vector3[] = [];
      const fu: [number, number][] = [];
      contorno.forEach((q) => {
        const prof = k * 0.026 * (1 + q.esquina * 1.6) * pliegue(q.s, total, 2.1);
        const p = q.p.clone().addScaledVector(q.n, sale + prof);
        fila.push(new THREE.Vector3(p.x, y, p.y));
        fu.push([q.s, v]);
      });
      fu.push([total, v]);
      filas.push(fila);
      uvs.push(fu);
    });
    const falda = superficie(filas, uvs);
    // La tapa: el mismo contorno de la primera fila, triangulado (sin solaparse con la falda).
    const borde = filas[0].map((p) => new THREE.Vector2(p.x, p.z));
    const tris = THREE.ShapeUtils.triangulateShape(borde, []);
    const pos: number[] = [];
    const uv: number[] = [];
    for (const t of tris) {
      // Hacia arriba: el orden de los vértices se da vuelta si hace falta.
      const [a, b, c] = t;
      const cruz = (borde[b].x - borde[a].x) * (borde[c].y - borde[a].y) - (borde[b].y - borde[a].y) * (borde[c].x - borde[a].x);
      for (const i of cruz > 0 ? [a, c, b] : [a, b, c]) {
        pos.push(borde[i].x, alto, borde[i].y);
        uv.push(borde[i].x, borde[i].y);
      }
    }
    const tapa = new THREE.BufferGeometry();
    tapa.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    tapa.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    tapa.computeVertexNormals();
    return unir([tapa, falda.toNonIndexed()]);
  });
}

/** Camino de mesa: una tira de tela que cae por las cabeceras. */
export function camino(largo: number, alto: number) {
  return geometria(`camino:${largo.toFixed(2)}:${alto.toFixed(2)}`, () => {
    const g = new THREE.PlaneGeometry(0.34, largo + 0.36, 2, 24);
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      const fuera = Math.abs(z) - largo / 2;
      // Sobre la mesa queda plano; afuera, cae por el borde.
      if (fuera > 0) {
        p.setY(i, alto + 0.004 - Math.min(fuera, 0.32) - 0.004);
        p.setZ(i, Math.sign(z) * (largo / 2 + 0.012));
      } else p.setY(i, alto + 0.0025);
    }
    g.computeVertexNormals();
    return g;
  });
}

/* ── Vajilla ─────────────────────────────────────────────────── */

/** Plato playo de 27 cm, con su ala y el pie. */
export const plato = () =>
  geometria("plato", () =>
    torneado(
      [
        [0.0005, 0.0015],
        [0.07, 0.0015],
        [0.075, 0],
        [0.08, 0],
        [0.1, 0.004],
        [0.13, 0.011],
        [0.136, 0.014],
        [0.134, 0.016],
        [0.124, 0.0135],
        [0.1, 0.0075],
        [0.085, 0.0055],
        [0.0005, 0.0055],
      ],
      28,
    ),
  );

/** Bajo plato (el de sitio), de 30 cm. */
export const bajoPlato = () => geometria("bajo-plato", () => uvMetros(torneado([[0.0005, 0], [0.143, 0], [0.15, 0.004], [0.146, 0.007], [0.13, 0.004], [0.0005, 0.004]], 48)));

/** Copa de vino: pie, tallo y cáliz abierto. */
export const copa = () =>
  geometria("copa", () =>
    torneado(
      [
        [0.0005, 0],
        [0.034, 0],
        [0.035, 0.002],
        [0.008, 0.006],
        [0.0045, 0.014],
        [0.004, 0.085],
        [0.012, 0.096],
        [0.03, 0.112],
        [0.04, 0.14],
        [0.039, 0.17],
        [0.034, 0.195],
      ],
      18,
    ),
  );

/** Tenedor y cuchillo (de perfil son chatos: una tira redondeada). */
export const cubierto = (largo: number) => geometria(`cubierto:${largo}`, () => caja(0.016, 0.004, largo, 0, 0.002, 0, 0.0018));

/** Servilleta doblada en rectángulo, apoyada sobre el plato. */
export const servilleta = () => geometria("servilleta", () => caja(0.11, 0.014, 0.19, 0, 0.007, 0, 0.006));

/* ── Sillas ──────────────────────────────────────────────────── */

export type PartesSilla = { marco: THREE.BufferGeometry; cojin: THREE.BufferGeometry | null };

/**
 * Las sillas de evento, con el respaldo hacia +z (afuera de la mesa).
 * Asiento a 46 cm, respaldo hasta 92 cm, 41 cm de ancho.
 */
export function silla(estilo: string): PartesSilla {
  const marco = geometria(`silla:${estilo}:marco`, () => marcoSilla(estilo));
  const cojin = estilo === "ghost" ? null : geometria(`silla:${estilo}:cojin`, () => caja(0.39, 0.045, 0.37, 0, 0.47, -0.01, 0.016));
  return { marco, cojin };
}

function marcoSilla(estilo: string): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const inclina = 0.085; // el respaldo se va hacia atrás (desde el piso, como las patas de atrás)
  const zPoste = estilo === "crossback" ? 0.175 : 0.165;
  const atras = (y: number) => zPoste + y * Math.sin(inclina);
  switch (estilo) {
    case "crossback": {
      // Madera: patas cuadradas con canto, travesaños y la X del respaldo.
      const p: THREE.BufferGeometry[] = [];
      for (const sx of [-1, 1]) {
        p.push(caja(0.036, 0.45, 0.036, sx * 0.18, 0.225, -0.17, 0.005));
        const poste = caja(0.036, 0.93, 0.036, 0, 0.465, 0, 0.005);
        poste.rotateX(inclina);
        poste.translate(sx * 0.18, 0, 0.175);
        p.push(poste);
        p.push(caja(0.02, 0.022, 0.33, sx * 0.18, 0.16, 0, 0.004));
      }
      p.push(caja(0.42, 0.045, 0.41, 0, 0.43, 0, 0.008));
      p.push(caja(0.34, 0.022, 0.02, 0, 0.16, -0.17, 0.004));
      p.push(caja(0.36, 0.06, 0.026, 0, 0.88, atras(0.88), 0.008));
      p.push(caja(0.36, 0.03, 0.022, 0, 0.53, atras(0.53), 0.006));
      for (const s of [-1, 1]) {
        const x = caja(0.42, 0.028, 0.016, 0, 0, 0, 0.005, 0, s * 0.82);
        x.rotateX(inclina);
        x.translate(0, 0.705, atras(0.705));
        p.push(x);
      }
      return unir(p);
    }
    case "ghost": {
      // Ghost (Luis XVI de policarbonato): patas finitas cónicas, respaldo oval.
      const p: THREE.BufferGeometry[] = [];
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const pata = torneado([[0.0005, 0], [0.012, 0], [0.013, 0.02], [0.019, 0.42], [0.0005, 0.44]], 10);
          pata.rotateZ(sx * 0.04);
          pata.rotateX(-sz * 0.04);
          pata.translate(sx * 0.17, 0, sz * 0.165);
          p.push(pata);
        }
      p.push(caja(0.42, 0.04, 0.41, 0, 0.44, 0, 0.018));
      const oval = new THREE.Shape();
      oval.absellipse(0, 0, 0.17, 0.2, 0, Math.PI * 2, false, 0);
      const hueco = new THREE.Path();
      hueco.absellipse(0, 0, 0.14, 0.17, 0, Math.PI * 2, true, 0);
      oval.holes.push(hueco);
      const aro = new THREE.ExtrudeGeometry(oval, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 28 });
      aro.rotateX(inclina);
      aro.translate(0, 0.7, atras(0.7));
      p.push(aro);
      const panel = new THREE.ShapeGeometry(new THREE.Shape().absellipse(0, 0, 0.14, 0.17, 0, Math.PI * 2, false, 0), 24);
      panel.rotateX(inclina);
      panel.translate(0, 0.7, atras(0.7) + 0.006);
      p.push(panel);
      for (const sx of [-1, 1]) p.push(barra(V(sx * 0.16, 0.45, 0.17), V(sx * 0.15, 0.56, atras(0.56)), 0.012, 8));
      return unir(p);
    }
    default: {
      // Tiffany/Chiavari: patas de bambú, travesaños finos y respaldo de varillas.
      const p: THREE.BufferGeometry[] = [];
      for (const sx of [-1, 1]) {
        const frente = pataBambu(0.45, 0.0115, [0.14, 0.3]);
        frente.rotateZ(sx * 0.03);
        frente.translate(sx * 0.17, 0, -0.165);
        p.push(frente);
        const poste = pataBambu(0.93, 0.0115, [0.14, 0.3, 0.56, 0.74]);
        poste.rotateX(inclina);
        poste.translate(sx * 0.165, 0, 0.165);
        p.push(poste);
        // Travesaños laterales.
        for (const y of [0.14, 0.3]) p.push(barra(V(sx * 0.168, y, -0.165), V(sx * 0.165, y, 0.165), 0.0065));
      }
      for (const y of [0.14, 0.3]) p.push(barra(V(-0.17, y, -0.165), V(0.17, y, -0.165), 0.0065));
      // Bastidor del asiento (bajo el almohadón).
      p.push(caja(0.4, 0.03, 0.39, 0, 0.432, 0, 0.008));
      // Respaldo: tres travesaños y cinco varillas.
      for (const y of [0.56, 0.74, 0.9]) p.push(barra(V(-0.165, y, atras(y)), V(0.165, y, atras(y)), y > 0.8 ? 0.011 : 0.008, 7));
      for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) p.push(barra(V(x, 0.56, atras(0.56)), V(x, 0.9, atras(0.9)), 0.0055, 5));
      return unir(p);
    }
  }
}

export function materialSilla(estilo: string): THREE.Material {
  if (estilo === "crossback") return maderaReal("nogal");
  if (estilo === "ghost") return policarbonato();
  if (estilo === "plegable") return material("resina-blanca", () => new THREE.MeshPhysicalMaterial({ color: "#efede8", roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
  return doradoSilla();
}

/* ── Flores ──────────────────────────────────────────────────── */

/** Una copa de pétalos (torneada) con el borde ondulado en `n` pétalos. */
function copaPetalos(r: number, h: number, n: number, fase: number, abre: number) {
  const g = torneado(
    [
      [0.0005, 0],
      [r * 0.45, h * 0.12],
      [r * 0.82, h * 0.42],
      [r, h * 0.78],
      [r * (1 + abre), h],
    ],
    20,
  );
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.16 * Math.cos(n * a + fase) * (y / h);
    p.setXYZ(i, x * k, y * (1 + 0.1 * Math.cos(n * a + fase) * (y / h)), z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Rosa abierta: tres capas de pétalos y el pimpollo. ~0,6 mil triángulos. */
export const rosa = () =>
  geometria("rosa", () => unir([copaPetalos(0.042, 0.035, 5, 0, 0.25), copaPetalos(0.03, 0.042, 5, Math.PI / 5, 0.08), copaPetalos(0.017, 0.044, 3, 0.4, -0.15)]));

/** Hortensia: una bocha de florcitas (esfera con relieve). */
export const hortensia = () =>
  geometria("hortensia", () => {
    const g = new THREE.IcosahedronGeometry(0.1, 3);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 140) * Math.sin(v.y * 150) * Math.sin(v.z * 130);
      v.multiplyScalar(1 + 0.06 * n);
      if (v.y < -0.04) v.y = -0.04 + (v.y + 0.04) * 0.3;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  });

/** Hoja: elipse curvada a lo largo, con nervadura (el pliegue del medio). */
export const hojaGeo = () =>
  geometria("hoja", () => {
    const g = new THREE.PlaneGeometry(0.05, 0.1, 4, 6);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const t = y / 0.1 + 0.5;
      const ancho = Math.sin(Math.PI * t) * (1 - 0.3 * t);
      p.setXYZ(i, x * ancho, Math.abs(x) * 0.25 - (t - 0.3) * (t - 0.3) * 0.04, -(y + 0.05));
    }
    g.computeVertexNormals();
    return g;
  });

/* ── Árboles ─────────────────────────────────────────────────── */

/**
 * Copa de árbol: una esfera con bultos (no un poliedro de caras planas) y
 * color por vértice: más oscura abajo y en los huecos, como un follaje real.
 */
export function copaArbol(color: string) {
  return geometria(`copa:${color}`, () => {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.getAttribute("position");
    const col: number[] = [];
    const base = new THREE.Color("#ffffff");
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const b = Math.sin(v.x * 4.1 + 1.3) * Math.sin(v.y * 3.7 + 0.4) * Math.sin(v.z * 4.4 + 2.1);
      const fino = Math.sin(v.x * 13) * Math.sin(v.y * 11) * Math.sin(v.z * 12);
      const k = 1 + 0.16 * b + 0.05 * fino;
      v.multiplyScalar(k);
      p.setXYZ(i, v.x, v.y * 0.88, v.z);
      const luz = 0.62 + 0.28 * (v.y * 0.5 + 0.5) + 0.25 * (k - 1);
      const c = base.clone().multiplyScalar(Math.max(0.45, Math.min(1.05, luz)));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
}
