import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { contornoPieza, contornoSalon, dentro, ladoDe, ocupa, paredesConPuertas, puertasDe, terrenoDe, type Pt } from "@/panel/geometria";
import { formaDe, pisoDeZona, varianteDe, type Clase, type Elemento, type Piso, type Salon } from "@/panel/tipos";
import { arbolesDe, puntosEnBorde, sillas } from "./Muebles";
import { metal, pintura, uvMetros } from "./materiales3d";
import { bajoPlato, copa, copaArbol, cristal, cubierto, doradoSilla, follaje, hoja as materialHoja, hojaGeo, hortensia, maderaReal, mantelRecto, mantelRedondo, materialSilla, petalo, plato, porcelana, rosa, servilleta, silla, tela } from "./mobiliario3d";
import { altoPuerta, APERTURA, armarPuerta, type Puerta } from "./puertas3d";
import { modelo, texturaReal } from "./recursos3d";

/**
 * La maqueta 3D del salón, armada con piezas low-poly: el terreno, el piso
 * con su material, las paredes (con puertas y ventanales), el techo, las
 * mesas con sus sillas y la decoración. Todo lo que se repite (sillas, platos,
 * flores, focos) va instanciado: cientos de copias en un solo dibujo.
 *
 * No sabe de la hora del día: devuelve los materiales que brillan y los
 * lugares de donde sale luz, y la vista decide cuánto se prenden.
 */

export const ALTO_PARED = 3.2;
const SALON_Y = 0.12; // el piso del salón está un escalón arriba del terreno
/** Espesor de las paredes: van del contorno hacia afuera (la cara de adentro es el borde del salón). */
const PARED = 0.22;
/** Cuánto queda de pared al bajarla (como fracción del alto total, desde el terreno). */
export const ALTO_BAJA = (0.36 + SALON_Y) / (ALTO_PARED + SALON_Y);

/* ── Texturas dibujadas en un lienzo (una vez por material) ──────────── */

type Textura = { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; metros: number; rugosidad: number };
const texturas = new Map<string, Textura>();

/** Libera las texturas guardadas (al cerrar la vista 3D). */
export function liberarTexturas() {
  for (const t of texturas.values()) {
    t.map.dispose();
    t.normal.dispose();
  }
  texturas.clear();
}

function azar(semilla: number) {
  let s = semilla;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Variación suave de un color: para que cada tabla o baldosa sea un poco distinta. */
const variar = (hex: string, a: () => number, k = 0.06) => {
  const c = new THREE.Color(hex);
  const d = (a() - 0.5) * k;
  c.offsetHSL(0, 0, d);
  return `#${c.getHexString()}`;
};

/** Normal map a partir de un mapa de alturas (blanco arriba, negro las juntas). */
function normalDesdeAlturas(alt: HTMLCanvasElement, fuerza = 2.5) {
  const px = alt.width;
  const datos = alt.getContext("2d")!.getImageData(0, 0, px, px).data;
  const salida = document.createElement("canvas");
  salida.width = salida.height = px;
  const c = salida.getContext("2d")!;
  const img = c.createImageData(px, px);
  const h = (x: number, y: number) => datos[(((y + px) % px) * px + ((x + px) % px)) * 4] / 255;
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza;
      const dy = (h(x, y + 1) - h(x, y - 1)) * fuerza;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * px + x) * 4;
      img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return salida;
}

type Material3D = Piso | "pista" | "pista-led" | "agua" | "afuera" | "mantel" | "terciopelo" | "pared";

function textura(tipo: Material3D): Textura {
  const ya = texturas.get(tipo);
  if (ya) return ya;
  const px = 512;
  const color = document.createElement("canvas");
  const alto = document.createElement("canvas");
  color.width = color.height = alto.width = alto.height = px;
  const c = color.getContext("2d")!;
  const h = alto.getContext("2d")!;
  h.fillStyle = "#fff";
  h.fillRect(0, 0, px, px);
  const a = azar(tipo.length * 977 + tipo.charCodeAt(0) * 13);
  let metros = 1;
  let rugosidad = 0.8;
  let fuerza = 2.5;

  /** Una baldosa: color propio y la junta hundida. */
  const baldosa = (x: number, y: number, w: number, hh: number, col: string, junta: number) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, hh);
    h.fillStyle = "#000";
    h.fillRect(x, y, w, junta);
    h.fillRect(x, y, junta, hh);
    c.fillStyle = "rgba(0,0,0,0.12)";
    c.fillRect(x, y, w, junta);
    c.fillRect(x, y, junta, hh);
  };
  const motas = (n: number, colores: string[], r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      c.fillStyle = colores[Math.floor(a() * colores.length)];
      c.beginPath();
      c.arc(a() * px, a() * px, r0 + a() * (r1 - r0), 0, Math.PI * 2);
      c.fill();
    }
  };

  switch (tipo) {
    case "porcelanato": {
      metros = 2;
      rugosidad = 0.35;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) baldosa(i * 256, j * 256, 256, 256, variar("#e8e3db", a, 0.035), 3);
      break;
    }
    case "marmol": {
      metros = 1.2;
      rugosidad = 0.12;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) baldosa(i * 256, j * 256, 256, 256, variar("#f2f0ec", a, 0.02), 2);
      c.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        c.strokeStyle = `rgba(120,118,125,${0.12 + a() * 0.22})`;
        c.lineWidth = 0.6 + a() * 2.2;
        c.beginPath();
        c.moveTo(a() * px, a() * px);
        c.bezierCurveTo(a() * px, a() * px, a() * px, a() * px, a() * px, a() * px);
        c.stroke();
      }
      break;
    }
    case "madera":
    case "deck": {
      const deck = tipo === "deck";
      metros = deck ? 1.8 : 1.2;
      rugosidad = deck ? 0.8 : 0.5;
      const filas = deck ? 12 : 6;
      const alto = px / filas;
      const tonos = deck ? ["#9c7550", "#a67e57", "#8f6a47", "#b08861"] : ["#c49b70", "#b98f64", "#cfa77c", "#ad845b"];
      for (let f = 0; f < filas; f++) {
        const corte = a() * px;
        for (const [x0, x1] of [[0, corte], [corte, px]]) {
          baldosa(x0, f * alto, x1 - x0, alto, tonos[Math.floor(a() * tonos.length)], deck ? 4 : 2);
          // Vetas
          for (let v = 0; v < 5; v++) {
            c.strokeStyle = `rgba(80,50,25,${0.05 + a() * 0.08})`;
            c.lineWidth = 1;
            const y = f * alto + 4 + a() * (alto - 8);
            c.beginPath();
            c.moveTo(x0, y);
            c.quadraticCurveTo((x0 + x1) / 2, y + (a() - 0.5) * 6, x1, y + (a() - 0.5) * 3);
            c.stroke();
          }
        }
      }
      break;
    }
    case "espiga":
    case "terrazo":
    case "ladrillo":
    case "arena":
    case "mantel":
    case "terciopelo":
    case "pared": {
      // Mientras baja la textura real: el color de base, liso.
      const tono: Record<string, string> = { espiga: "#c49b70", terrazo: "#e7e2da", ladrillo: "#b9785a", arena: "#e2d3b5", mantel: "#f4eee3", terciopelo: "#d9cfc3", pared: "#f3efe8" };
      c.fillStyle = tono[tipo];
      c.fillRect(0, 0, px, px);
      motas(400, ["rgba(0,0,0,0.04)", "rgba(255,255,255,0.05)"], 1, 4);
      break;
    }
    case "cemento": {
      metros = 3;
      rugosidad = 0.7;
      c.fillStyle = "#c8c6c1";
      c.fillRect(0, 0, px, px);
      motas(600, ["rgba(0,0,0,0.04)", "rgba(255,255,255,0.05)"], 2, 14);
      motas(1500, ["rgba(0,0,0,0.08)"], 0.5, 1.4);
      h.fillStyle = "#000";
      h.fillRect(0, 0, px, 3);
      h.fillRect(0, 0, 3, px);
      c.fillStyle = "rgba(0,0,0,0.12)";
      c.fillRect(0, 0, px, 2);
      c.fillRect(0, 0, 2, px);
      break;
    }
    case "damero":
    case "pista":
    case "pista-led": {
      metros = 1;
      rugosidad = tipo === "pista-led" ? 0.3 : 0.22;
      const [claro, oscuro] = tipo === "pista-led" ? ["#2a2530", "#3a3242"] : ["#efebe4", "#2d2b29"];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) baldosa(i * 256, j * 256, 256, 256, (i + j) % 2 ? oscuro : claro, 2);
      break;
    }
    case "pasto":
    case "afuera": {
      metros = tipo === "pasto" ? 2 : 6;
      rugosidad = 0.95;
      fuerza = 1.2;
      c.fillStyle = tipo === "pasto" ? "#7d9a5f" : "#8aa06c";
      c.fillRect(0, 0, px, px);
      motas(240, ["rgba(60,80,40,0.10)", "rgba(170,190,120,0.10)"], 8, 30);
      c.lineCap = "round";
      for (let i = 0; i < 2600; i++) {
        const x = a() * px;
        const y = a() * px;
        c.strokeStyle = ["#6c8a50", "#8eab6f", "#9bb87b", "#5f7c45"][Math.floor(a() * 4)];
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (a() - 0.5) * 4, y - 3 - a() * 5);
        c.stroke();
        h.fillStyle = `rgba(0,0,0,${a() * 0.3})`;
        h.fillRect(x, y, 2, 2);
      }
      break;
    }
    case "laja": {
      metros = 1.6;
      rugosidad = 0.85;
      for (let f = 0; f < 4; f++) {
        const off = f % 2 ? 128 : 0;
        for (let i = -1; i < 2; i++) baldosa(i * 256 + off, f * 128, 256, 128, variar("#c4bcae", a, 0.12), 5);
      }
      motas(900, ["rgba(0,0,0,0.05)", "rgba(255,255,255,0.05)"], 1, 4);
      break;
    }
    case "adoquin": {
      metros = 0.8;
      rugosidad = 0.9;
      for (let f = 0; f < 8; f++) {
        const off = f % 2 ? 64 : 0;
        for (let i = -1; i < 4; i++) baldosa(i * 128 + off, f * 64, 128, 64, variar("#a39b91", a, 0.14), 5);
      }
      break;
    }
    case "grava": {
      metros = 0.6;
      rugosidad = 0.95;
      fuerza = 4;
      c.fillStyle = "#b8b1a5";
      c.fillRect(0, 0, px, px);
      for (let i = 0; i < 900; i++) {
        const x = a() * px;
        const y = a() * px;
        const r = 3 + a() * 7;
        c.fillStyle = variar(["#d6cfc3", "#c4bcae", "#9e968a", "#e2ddd3"][Math.floor(a() * 4)], a, 0.08);
        c.beginPath();
        c.ellipse(x, y, r, r * (0.6 + a() * 0.4), a() * 3, 0, Math.PI * 2);
        c.fill();
        const g = h.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "#fff");
        g.addColorStop(1, "#000");
        h.fillStyle = g;
        h.beginPath();
        h.arc(x, y, r, 0, Math.PI * 2);
        h.fill();
      }
      break;
    }
    case "agua": {
      metros = 3;
      rugosidad = 0.05;
      fuerza = 1;
      const g = c.createLinearGradient(0, 0, px, px);
      g.addColorStop(0, "#3e9db3");
      g.addColorStop(1, "#56b4c4");
      c.fillStyle = g;
      c.fillRect(0, 0, px, px);
      // Cáusticas: una red de líneas claras onduladas.
      c.strokeStyle = "rgba(200,245,250,0.35)";
      c.lineWidth = 2;
      for (let i = 0; i < 26; i++) {
        c.beginPath();
        let x = a() * px;
        let y = a() * px;
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (a() - 0.5) * 90;
          y += (a() - 0.5) * 90;
          c.quadraticCurveTo(x + (a() - 0.5) * 40, y + (a() - 0.5) * 40, x, y);
        }
        c.stroke();
      }
      break;
    }
  }

  const map = new THREE.CanvasTexture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(normalDesdeAlturas(alto, fuerza));
  for (const t of [map, normal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    t.repeat.set(1 / metros, 1 / metros);
  }
  map.userData.compartido = normal.userData.compartido = true;
  const lista = { map, normal, metros, rugosidad };
  texturas.set(tipo, lista);
  return lista;
}

/** Material de piso con su textura (las coordenadas del piso ya están en metros). */
function materialPiso(tipo: Material3D, extra: THREE.MeshStandardMaterialParameters = {}, opciones: { soloRelieve?: boolean; dibujada?: boolean } = {}) {
  // La textura real (foto PBR de Poly Haven) si ya bajó; mientras, la dibujada.
  const real = tipo === "agua" || tipo === "pista-led" || opciones.dibujada ? null : texturaReal(tipo === "afuera" ? "pasto" : tipo);
  if (real) {
    const m = new THREE.MeshStandardMaterial({
      // Telas: sólo el tejido (relieve), con el color que se elija; la foto trae su propio color.
      map: opciones.soloRelieve ? null : real.map,
      normalMap: real.normal,
      roughnessMap: real.rugosidad,
      aoMap: real.ao,
      aoMapIntensity: 0.85,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: tipo === "marmol" ? 1.1 : 1.6,
      metalness: 0,
      ...(tipo === "afuera" ? { color: "#c7d3ba" } : {}),
      ...extra,
    });
    // Variación grande (cada ~9 m) en el tono y el brillo: que no se note la repetición de la foto.
    return conRugosidadMinima(m, tipo === "marmol" || tipo === "pista" ? 0.35 : 0.6, opciones.soloRelieve ? 0 : real.metros);
  }
  const t = textura(tipo);
  const m = new THREE.MeshStandardMaterial({
    map: t.map,
    normalMap: t.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: t.rugosidad,
    metalness: 0,
    ...extra,
  });
  // La pista de damero es lustrada, pero no un espejo: sin el manchón del foco de noche.
  return tipo === "damero" || tipo === "pista" || tipo === "pista-led" ? conRugosidadMinima(m, 0.38) : m;
}

let macro: THREE.CanvasTexture | null = null;
/** Ruido suave y repetible de 256 px: manchas grandes para variar el tono de los pisos. */
function ruidoMacro() {
  if (macro) return macro;
  const px = 256;
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const x = c.getContext("2d")!;
  const img = x.createImageData(px, px);
  const a = azar(4242);
  const capas = [4, 8, 16, 32].map((n) => ({ n, v: Float32Array.from({ length: n * n }, () => a()) }));
  for (let j = 0; j < px; j++) {
    for (let i = 0; i < px; i++) {
      let s = 0;
      let amp = 0.5;
      for (const { n, v } of capas) {
        const fx = (i / px) * n;
        const fy = (j / px) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const ux = tx * tx * (3 - 2 * tx);
        const uy = ty * ty * (3 - 2 * ty);
        const g = (p: number, q: number) => v[((q + n) % n) * n + ((p + n) % n)];
        s += amp * (g(x0, y0) * (1 - ux) * (1 - uy) + g(x0 + 1, y0) * ux * (1 - uy) + g(x0, y0 + 1) * (1 - ux) * uy + g(x0 + 1, y0 + 1) * ux * uy);
        amp *= 0.5;
      }
      const k = (j * px + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.max(0, Math.min(255, (s / 0.9375) * 255));
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  macro = new THREE.CanvasTexture(c);
  macro.wrapS = macro.wrapT = THREE.RepeatWrapping;
  macro.userData.compartido = true;
  return macro;
}

/**
 * Rugosidad mínima garantizada. Los mapas de rugosidad de las fotos traen
 * zonas casi espejadas (0,1-0,2): en un piso, reflejan el sol, la luna o un
 * foco como un punto que el bloom convierte en manchón. Con un piso de
 * verdad (parquet encerado, porcelanato) eso no pasa: nunca baja de `min`.
 */
function conRugosidadMinima<T extends THREE.MeshStandardMaterial>(m: T, min: number, metros = 0) {
  // Variación grande: el mapa de ruido se lee cada ~9 m (las UV de la foto vienen en "repeticiones").
  const k = metros && m.normalMap ? metros / 9 : 0;
  const tex = k ? ruidoMacro() : null;
  m.onBeforeCompile = (sh) => {
    if (tex) {
      sh.uniforms.ruidoMacro = { value: tex };
      sh.fragmentShader = `uniform sampler2D ruidoMacro;\n${sh.fragmentShader}`.replace("#include <map_fragment>", `#include <map_fragment>
	float macroV = texture2D( ruidoMacro, vNormalMapUv * ${k.toFixed(4)} ).r;
	diffuseColor.rgb *= mix( 0.86, 1.1, macroV );`);
    }
    sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
	roughnessFactor = max( roughnessFactor${tex ? " * mix( 0.88, 1.12, macroV )" : ""}, ${min.toFixed(2)} );`);
  };
  m.customProgramCacheKey = () => `rugosidad-minima-${min}-${k.toFixed(4)}`;
  return m;
}

/* ── Piezas sueltas ───────────────────────────────────────────────── */

const mate = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...extra });

/** Un contorno del plano como figura de three.js (y del plano → z del mundo). */
const figura = (pts: Pt[], huecos: Pt[][] = []) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
  for (const h of huecos) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, -y))));
  return s;
};

/** Una lámina horizontal con la forma dada, mirando hacia arriba, a la altura y. */
function lamina(pts: Pt[], mat: THREE.Material, y = 0, huecos: Pt[][] = []) {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(figura(pts, huecos), 24), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

/** Un volumen con la forma dada, desde y hasta y + alto. */
function volumen(pts: Pt[], alto: number, mat: THREE.Material | THREE.Material[], y = 0, huecos: Pt[][] = []) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(figura(pts, huecos), { depth: alto, bevelEnabled: false, curveSegments: 24 }), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function caja(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  // UV en metros: la veta, el revoque o la tela no se estiran con el tamaño de la pieza.
  const m = new THREE.Mesh(uvMetros(new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cilindro(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, lados = 16, r2 = r) {
  const m = new THREE.Mesh(uvMetros(new THREE.CylinderGeometry(r, r2, h, lados)), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Una geometría ya armada (con canto redondeado, torneada…) con UV en metros. */
function malla(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(uvMetros(geo), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const materialesFijos = new Map<string, THREE.Material>();
/** Un material simple que se arma una sola vez (no se libera al rearmar). */
function fijo(clave: string, crear: () => THREE.Material) {
  let m = materialesFijos.get(clave);
  if (!m) {
    m = crear();
    m.userData.compartido = true;
    materialesFijos.set(clave, m);
  }
  return m;
}
/** Cera de vela: mate, con un poco de brillo rasante (la cera deja pasar la luz). */
const cera = () => fijo("cera", () => new THREE.MeshPhysicalMaterial({ color: "#f3ead9", roughness: 0.55, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color("#fff6e6") }));
/** Aluminio de truss y bordes de pista: sin cepillado (en caños finos y lejanos, titila). */
const aluminio = () => fijo("aluminio", () => new THREE.MeshPhysicalMaterial({ color: "#c4c8cc", metalness: 0.9, roughness: 0.38 }));
/** Hierro negro pintado (postes, faroles, cables): satinado. */
const hierroNegro = () => fijo("hierro-negro", () => new THREE.MeshPhysicalMaterial({ color: "#1f1d1b", metalness: 0.5, roughness: 0.55 }));
/**
 * Revoque de pared: el relieve y la rugosidad de la foto real (Poly Haven), en blanco cálido parejo
 * (la foto trae manchas grises que en una pared de salón se ven sucias) con una variación grande y suave.
 */
function revoque(color = "#f3eee6") {
  const real = texturaReal("pared");
  return fijo(`revoque:${color}:${!!real}`, () =>
    real
      ? conRugosidadMinima(new THREE.MeshStandardMaterial({ color, normalMap: real.normal, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: real.rugosidad, roughness: 1.1 }), 0.7, real.metros * 0.6)
      : new THREE.MeshStandardMaterial({ color, roughness: 0.92 }),
  );
}
/** Lona tensada (vela de galería, carpa): se ve de los dos lados. */
const lonaDoble = () => fijo("lona-doble", () => new THREE.MeshPhysicalMaterial({ color: "#f7f5ef", roughness: 0.9, sheen: 0.4, sheenColor: new THREE.Color("#ffffff"), side: THREE.DoubleSide }));
/** Terracota de maceta. */
const terracota = () => fijo("terracota", () => new THREE.MeshStandardMaterial({ color: "#b07a5c", roughness: 0.92 }));
/** Corteza: mate y oscura. */
const corteza = () => fijo("corteza", () => new THREE.MeshStandardMaterial({ color: "#6f5641", roughness: 0.95 }));

/* ── Lo que se repite: instanciado ─────────────────────────────── */

/** Junta las copias de cada pieza repetida y al final arma un solo dibujo por pieza. */
class Lote {
  /** De qué pieza del plano son las copias que se suman ahora (para poder esconderlas al arrastrar). */
  id = "";
  private piezas = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; mx: THREE.Matrix4[]; ids: string[]; sombra: boolean }>();
  private mallas: { m: THREE.InstancedMesh; mx: THREE.Matrix4[]; ids: string[] }[] = [];
  sumar(clave: string, crear: () => [THREE.BufferGeometry, THREE.Material], mx: THREE.Matrix4, sombra = true) {
    let p = this.piezas.get(clave);
    if (!p) {
      const [geo, mat] = crear();
      p = { geo, mat, mx: [], ids: [], sombra };
      this.piezas.set(clave, p);
    }
    p.mx.push(mx);
    p.ids.push(this.id);
  }
  armar(raiz: THREE.Object3D) {
    for (const p of this.piezas.values()) {
      const m = new THREE.InstancedMesh(p.geo, p.mat, p.mx.length);
      p.mx.forEach((x, i) => m.setMatrixAt(i, x));
      m.castShadow = p.sombra;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      raiz.add(m);
      this.mallas.push({ m, mx: p.mx, ids: p.ids });
    }
  }
  /** Un modelo real entero (todas sus partes). False si todavía no bajó: se usa el dibujo por código. */
  sumarModelo(nombre: string, mx: THREE.Matrix4, sombra = true) {
    const m = modelo(nombre);
    if (!m) return false;
    m.partes.forEach((p, i) => this.sumar(`m:${nombre}:${i}`, () => [p.geo, p.mat], mx, sombra));
    return true;
  }
  /** Esconde (o vuelve a mostrar) las copias de una pieza: al arrastrarla se dibuja aparte. */
  ocultar(id: string, si: boolean) {
    const cero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { m, mx, ids } of this.mallas) {
      let toco = false;
      ids.forEach((x, i) => {
        if (x !== id) return;
        m.setMatrixAt(i, si ? cero : mx[i]);
        toco = true;
      });
      if (toco) m.instanceMatrix.needsUpdate = true;
    }
  }
}

const Y = new THREE.Vector3(0, 1, 0);
/** Matriz de una copia: posición dentro de la pieza (que ya tiene su lugar y giro). */
function en(base: THREE.Matrix4, x: number, y: number, z: number, giro = 0, escala: number | [number, number, number] = 1) {
  const s = typeof escala === "number" ? new THREE.Vector3(escala, escala, escala) : new THREE.Vector3(...escala);
  return base.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, giro), s));
}

/** Hacia dónde mira una silla de mesa recta: al punto más cercano del tablero. */
function haciaMesa(e: Elemento, x: number, y: number) {
  if (e.clase === "redonda") return Math.atan2(-y, -x);
  const cx = Math.max(-e.ancho / 2, Math.min(e.ancho / 2, x));
  const cz = Math.max(-e.largo / 2, Math.min(e.largo / 2, y));
  return Math.atan2(cz - y, cx - x);
}

/* ── Flores ─────────────────────────────────────────────────────── */

const PALETAS: Record<string, string[]> = {
  rosas: ["#c95f72", "#e59aa6", "#f1c4c9", "#b84a5f"],
  blancas: ["#fbf8f1", "#efe9dc", "#ffffff", "#f3eee2"],
  hortensias: ["#9db0e0", "#bba9dd", "#aec3e8", "#cbb9e6"],
  lavanda: ["#8d72bf", "#a08ad0", "#7b62ad"],
  girasoles: ["#efbf2f", "#f4cf4f", "#e3a91f"],
  silvestres: ["#e68f9c", "#f2d264", "#9db0e0", "#fbf8f1", "#d98e5b"],
};

/** Una mata de flores sobre un punto: cabezas torneadas (pétalos) y hojas de verdad. */
function flor(lote: Lote, base: THREE.Matrix4, x: number, y: number, z: number, variante: string, k: number, escala = 1) {
  const paleta = PALETAS[variante] ?? PALETAS.rosas;
  const col = paleta[k % paleta.length];
  // Tres hojas abiertas alrededor, levantadas un poco.
  for (let h = 0; h < 3; h++) lote.sumar("hoja", () => [hojaGeo(), materialHoja()], en(base, x, y + 0.02 * escala, z, k * 1.7 + h * 2.09, escala * 1.15).multiply(new THREE.Matrix4().makeRotationX(0.35)));
  if (variante === "lavanda") {
    lote.sumar(`lav-${col}`, () => [new THREE.ConeGeometry(0.02, 0.22, 10).translate(0, 0.11, 0), petalo(col)], en(base, x, y + 0.06, z, k, escala));
    return;
  }
  if (variante === "girasoles") {
    lote.sumar("tallo", () => [new THREE.CylinderGeometry(0.006, 0.008, 0.5, 6).translate(0, 0.25, 0), materialHoja("#56703f")], en(base, x, y, z, 0, escala), false);
    lote.sumar(`gir-${col}`, () => [new THREE.CylinderGeometry(0.09, 0.08, 0.015, 24).rotateX(1.1), petalo(col)], en(base, x, y + 0.5 * escala, z, k, escala));
    lote.sumar("gir-centro", () => [new THREE.SphereGeometry(0.042, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateX(1.1), fijo("girasol-centro", () => new THREE.MeshStandardMaterial({ color: "#4a3018", roughness: 0.95 }))], en(base, x, y + 0.5 * escala + 0.008, z, k, escala));
    return;
  }
  // Cada flor un poco inclinada y girada: nada de fila de fábrica.
  const inclina = new THREE.Matrix4().makeRotationX(((k * 0.37) % 0.6) - 0.3);
  if (variante === "hortensias") lote.sumar(`hort-${col}`, () => [hortensia(), petalo(col)], en(base, x, y + 0.08 * escala, z, k, escala).multiply(inclina));
  else lote.sumar(`rosa-${col}`, () => [rosa(), petalo(col)], en(base, x, y + 0.035 * escala, z, k * 2.3, escala * 1.05).multiply(inclina));
}

/* ── Luces: lo que brilla ───────────────────────────────────────── */

export type Foco = { x: number; y: number; z: number; peso: number };

/** Un material que brilla de noche: la vista ajusta su intensidad. */
function brillo(color: string, k = 1) {
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
  m.userData.brillo = k;
  return m;
}

/** Una guirnalda colgada entre dos puntos, con su panza. Devuelve los focos que puso. */
function guirnalda(lote: Lote, raiz: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, panza: number, focos: number, cable: THREE.Material) {
  const pts: THREE.Vector3[] = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= panza * 4 * t * (1 - t);
    pts.push(p);
  }
  const curva = new THREE.CatmullRomCurve3(pts);
  const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 0.008, 3), cable);
  tubo.userData.id = lote.id;
  raiz.add(tubo);
  const id = new THREE.Matrix4();
  for (let i = 1; i < focos; i++) {
    const p = curva.getPoint(i / focos);
    lote.sumar("foquito", () => [new THREE.SphereGeometry(0.035, 12, 8), brillo("#ffd08a", 1.6)], en(id, p.x, p.y - 0.04, p.z), false);
  }
}

/* ── El armado ──────────────────────────────────────────────────── */

export type Opciones = { marca: THREE.Color; ocupacion?: Map<string, number> };

export type Escena = {
  grupo: THREE.Group;
  /** Cada pared con su normal hacia afuera: la vista baja las que tapan. */
  paredes: { obj: THREE.Object3D; nx: number; nz: number; x: number; z: number }[];
  techo: THREE.Object3D | null;
  focos: Foco[];
  /** Medidas del terreno para encuadrar la cámara y las sombras. */
  caja: { x0: number; z0: number; x1: number; z1: number };
  /** Cajas invisibles para tocar cada pieza (una por pieza, con su id). */
  golpes: THREE.Group;
  /** Esconde una pieza (mientras se arrastra su copia). */
  ocultar: (id: string, si: boolean) => void;
  /** A qué altura está apoyada cada pieza (el salón está un escalón arriba). */
  alturas: Map<string, number>;
  /** Las puertas de las entradas, para animarlas. */
  puertas: Map<string, Puerta>;
};

type Ctx = { salon: Salon; op: Opciones; lote: Lote; focos: Foco[]; contorno: Pt[]; abierto: boolean; puertas: Map<string, Puerta> };

export function armarEscena(salon: Salon, op: Opciones): Escena {
  const grupo = new THREE.Group();
  const lote = new Lote();
  const focos: Foco[] = [];
  const paredes: Escena["paredes"] = [];
  const contorno = contornoSalon(salon);
  const t = terrenoDe(salon);
  const techo = salon.techo ?? "cerrado";
  const abierto = techo === "abierto";
  const carpa = techo === "carpa";

  /* Suelo: el terreno con pasto y, más allá, campo que se pierde en la niebla. */
  // Con un hueco donde está el terreno: dos pisos encimados titilan de lejos.
  const lejos = lamina([[t.x0 - 150, t.y0 - 150], [t.x1 + 150, t.y0 - 150], [t.x1 + 150, t.y1 + 150], [t.x0 - 150, t.y1 + 150]], materialPiso("afuera"), -0.02, [[[t.x0, t.y0], [t.x0, t.y1], [t.x1, t.y1], [t.x1, t.y0]]]);
  grupo.add(lejos);
  const lote0 = lamina([[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]], materialPiso("pasto"), 0);
  grupo.add(lote0);

  /* El salón: una losa con el piso elegido, un escalón arriba del pasto. */
  const losa = volumen(contorno, SALON_Y, [materialPiso(salon.piso ?? "porcelanato"), mate("#d9d4cb")]);
  grupo.add(losa);

  /* Paredes: altas, con ventanales o de lona; en "al aire libre", un borde bajo.
     Van del contorno hacia afuera (lo que se apoya contra la pared no la atraviesa) y
     arrancan del terreno (por fuera no flotan). Las esquinas cierran sin encimarse:
     dos caras en el mismo lugar titilan. */
  const muro = revoque();
  const zocalo = pintura("#e6dfd3", "satinada");
  const vidrio = new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
  const marco = metal("negro");
  const lona = tela("#fbfaf6");
  const piezas = paredesConPuertas(salon);
  const iguales = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3;
  /** Esquina en la punta b de una pared: +1 si es saliente (se alarga), −1 si es entrante (se acorta), 0 si no hay. */
  const esquina = (p: (typeof piezas)[number], punta: "a" | "b") => {
    const q = piezas.find((o) => o !== p && (punta === "b" ? iguales(p.b, o.a) : iguales(p.a, o.b)));
    if (!q) return 0;
    const [sig, ant] = punta === "b" ? [q, p] : [p, q];
    const d = ((sig.b[0] - sig.a[0]) / sig.largo) * ant.nx + ((sig.b[1] - sig.a[1]) / sig.largo) * ant.ny;
    return d < -0.5 ? 1 : d > 0.5 ? -1 : 0;
  };
  /** De qué lado (z de la pieza) queda afuera, para una pieza girada `giro` con la normal (nx, ny). */
  const ladoAfuera = (giro: number, nx: number, ny: number) => (Math.sin(giro) * nx + Math.cos(giro) * ny >= 0 ? 1 : -1);
  for (const p of piezas) {
    const g = new THREE.Group();
    const mx = (p.a[0] + p.b[0]) / 2;
    const mz = (p.a[1] + p.b[1]) / 2;
    g.position.set(mx, 0, mz);
    g.rotation.y = -Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]);
    const s = ladoAfuera(g.rotation.y, p.nx, p.ny);
    const L = p.largo;
    // La pared que llega a una esquina saliente la cierra entera; en una entrante, se corta antes.
    const extB = esquina(p, "b") * PARED;
    const largo = L + extB;
    const cx = extB / 2;
    const zc = s * (PARED / 2);
    const altoTotal = ALTO_PARED + SALON_Y;
    if (abierto) {
      g.add(caja(largo, 0.25 + SALON_Y, PARED - 0.02, zocalo, cx, 0, s * (PARED / 2 - 0.01)));
    } else if (carpa) {
      g.add(caja(L, ALTO_PARED - 0.4, 0.03, lona, 0, SALON_Y, s * 0.015));
    } else if (salon.ventanales) {
      g.add(caja(largo, 0.5 + SALON_Y, PARED, muro, cx, 0, zc));
      g.add(caja(largo, 0.3, PARED, muro, cx, altoTotal - 0.3, zc));
      const panel = caja(L, ALTO_PARED - 0.8, 0.02, vidrio, 0, SALON_Y + 0.5, zc);
      panel.castShadow = false;
      g.add(panel);
      const n = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) g.add(caja(0.06, ALTO_PARED - 0.8, 0.08, marco, Math.max(-L / 2 + 0.03, Math.min(L / 2 - 0.03, -L / 2 + (L * i) / n)), SALON_Y + 0.5, zc));
    } else {
      g.add(caja(largo, altoTotal, PARED, muro, cx, 0, zc));
      // Zócalo de madera pintada, sólo del lado de adentro. En las esquinas salientes se corta
      // donde empieza el de la otra pared (si no, se encimarían).
      const corteA = esquina(p, "a") > 0 ? 0.016 : 0;
      const corteB = esquina(p, "b") < 0 ? PARED + 0.016 : 0;
      g.add(caja(L - corteA - corteB, 0.1, 0.016, zocalo, (corteA - corteB) / 2, SALON_Y, -s * 0.008));
      // Cantonera en el rincón (como las de yeso de verdad): cierra la unión de las dos paredes,
      // donde el mapa de sombras dejaba pasar un hilo de sol.
      if (esquina(p, "b") > 0) g.add(caja(0.028, ALTO_PARED, 0.028, zocalo, L / 2 - 0.014, SALON_Y, -s * 0.014));
    }
    g.userData.bajo = ALTO_BAJA;
    grupo.add(g);
    paredes.push({ obj: g, nx: p.nx, nz: p.ny, x: mx, z: mz });
  }

  /* Puertas: marco y dintel en cada entrada (el dintel se esconde al bajar la pared). */
  for (const pu of puertasDe(salon)) {
    if (abierto) break;
    const g = new THREE.Group();
    g.position.set(pu.x, 0, pu.y);
    if (!pu.horizontal) g.rotation.y = Math.PI / 2;
    const v = varianteDe(salon.elementos.find((x) => x.id === pu.id) ?? { clase: "entrada" });
    const conPuerta = v !== "abierta";
    // La pared más cercana dice de qué lado queda afuera.
    const pared = paredes.reduce((m, q) => (Math.hypot(q.x - pu.x, q.z - pu.y) < Math.hypot(m.x - pu.x, m.z - pu.y) ? q : m), paredes[0]);
    const s = pared ? ladoAfuera(g.rotation.y, pared.nx, pared.nz) : 1;
    // La pared baja hasta el alto de la puerta (cada diseño tiene el suyo).
    const alto = conPuerta ? altoPuerta(v) : 2.5 + SALON_Y;
    if (!conPuerta) {
      g.add(caja(0.12, alto, PARED + 0.04, marco, -pu.ancho / 2, 0, s * (PARED / 2)));
      g.add(caja(0.12, alto, PARED + 0.04, marco, pu.ancho / 2, 0, s * (PARED / 2)));
    }
    if (!carpa) g.add(caja(pu.ancho + (conPuerta ? 0 : 0.24), ALTO_PARED + SALON_Y - alto, PARED, muro, 0, alto, s * (PARED / 2)));
    g.userData.dintel = true;
    grupo.add(g);
    if (pared) paredes.push({ obj: g, nx: pared.nx, nz: pared.nz, x: pu.x, z: pu.y });
  }

  /* Techo (se ve sólo si lo piden). */
  let objTecho: THREE.Object3D | null = null;
  if (!abierto) {
    const gt = new THREE.Group();
    if (carpa) {
      // Carpa con picos: una pirámide de lona cada 6 m, sólo sobre el salón.
      const paso = 6;
      const material = mate("#fbfaf6", { roughness: 1, side: THREE.DoubleSide, flatShading: true });
      for (let x = paso / 2; x < salon.ancho; x += paso) {
        for (let z = paso / 2; z < salon.largo; z += paso) {
          if (!dentro([x, z], contorno)) continue;
          const pico = new THREE.Mesh(new THREE.ConeGeometry(paso / Math.SQRT2, 2.2, 4, 1, true), material);
          pico.rotation.y = Math.PI / 4;
          pico.position.set(x, SALON_Y + ALTO_PARED - 0.4 + 1.1, z);
          pico.castShadow = true;
          gt.add(pico);
        }
      }
    } else {
      const mat =
        techo === "vidrio"
          ? new THREE.MeshPhysicalMaterial({ color: "#d6e8ee", roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false })
          : mate("#a39686", { roughness: 0.9 });
      const tapa = volumen(contorno, 0.18, mat, SALON_Y + ALTO_PARED);
      tapa.castShadow = techo !== "vidrio";
      gt.add(tapa);
      if (techo === "vidrio") {
        for (let x = 0; x <= salon.ancho; x += 2) gt.add(caja(0.06, 0.08, salon.largo, marco, x, SALON_Y + ALTO_PARED + 0.18, salon.largo / 2));
      }
    }
    gt.visible = false;
    grupo.add(gt);
    objTecho = gt;
  }

  /* Luces del salón. */
  const luces = salon.luces ?? "calidas";
  const cable = hierroNegro();
  const altoLuz = SALON_Y + ALTO_PARED - 0.35;
  if (luces === "guirnaldas") {
    const corto = salon.ancho < salon.largo;
    const L = corto ? salon.largo : salon.ancho;
    for (let s = 1.5; s < L; s += 2.4) {
      const a = corto ? new THREE.Vector3(0.2, altoLuz, s) : new THREE.Vector3(s, altoLuz, 0.2);
      const b = corto ? new THREE.Vector3(salon.ancho - 0.2, altoLuz, s) : new THREE.Vector3(s, altoLuz, salon.largo - 0.2);
      // Sólo los tramos que caen adentro del salón (en L o en U no cruzan el hueco).
      const mitad = a.clone().lerp(b, 0.5);
      if (!dentro([mitad.x, mitad.z], contorno)) continue;
      guirnalda(lote, grupo, a, b, 0.6, Math.round(a.distanceTo(b) / 0.5), cable);
    }
  }
  const ARANA: Record<string, string> = { aranas: "arana-1", "aranas-velas": "arana-3", "faroles-colgantes": "arana-faroles" };
  const arana = ARANA[luces] ? modelo(ARANA[luces]) : null;
  if (arana) {
    const id = new THREE.Matrix4();
    const paso = luces === "faroles-colgantes" ? 4 : 6;
    for (let x = paso / 2; x < salon.ancho; x += paso) {
      for (let z = paso / 2; z < salon.largo; z += paso) {
        if (!dentro([x, z], contorno)) continue;
        const y = SALON_Y + ALTO_PARED - 0.1 - arana.tam.y;
        lote.sumarModelo(ARANA[luces], en(id, x, y, z), false);
        // La luz de adentro de las pantallas, para que de noche se vean encendidas.
        lote.sumar("arana-luz", () => [new THREE.SphereGeometry(0.09, 10, 8), brillo("#ffe2b0", 1.4)], en(id, x, y + arana.tam.y * 0.32, z), false);
      }
    }
  } else if (ARANA[luces]) {
    const id = new THREE.Matrix4();
    for (let x = 3; x < salon.ancho; x += 6) {
      for (let z = 3; z < salon.largo; z += 6) {
        if (!dentro([x, z], contorno)) continue;
        lote.sumar("arana-aro", () => [new THREE.TorusGeometry(0.45, 0.02, 8, 48).rotateX(Math.PI / 2), doradoSilla()], en(id, x, altoLuz - 0.5, z));
        lote.sumar("arana-cadena", () => [new THREE.CylinderGeometry(0.008, 0.008, 0.8, 6), doradoSilla()], en(id, x, altoLuz - 0.1, z), false);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          lote.sumar("arana-cristal", () => [new THREE.OctahedronGeometry(0.05), brillo("#fff1d6", 1.2)], en(id, x + Math.cos(a) * 0.45, altoLuz - 0.62, z + Math.sin(a) * 0.45, a, [1, 1.8, 1]), false);
        }
      }
    }
  }
  // Puntos de luz del salón (la vista prende algunos de noche).
  // A la altura del techo: una luz a 1,8 m del mantel blanco lo quema (y el bloom lo hace manchón).
  for (let x = 3; x < salon.ancho; x += 6) for (let z = 3; z < salon.largo; z += 6) if (dentro([x, z], contorno)) focos.push({ x, y: SALON_Y + ALTO_PARED - 0.15, z, peso: luces === "velas" ? 0.6 : 1 });

  /* Cada pieza en su lugar, con una caja invisible para poder tocarla. */
  const puertas = new Map<string, Puerta>();
  const ctx: Ctx = { salon, op, lote, focos, contorno, abierto, puertas };
  const golpes = new THREE.Group();
  const alturas = new Map<string, number>();
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  for (const e of salon.elementos) {
    // Apoyada en el piso, o arriba de la pista, el escenario o la alfombra si está encima (nada se atraviesa).
    const y0 = (ladoDe(e, salon, contorno) === "adentro" ? SALON_Y : 0) + apoyo(e, salon);
    alturas.set(e.id, y0);
    armarPieza(ctx, grupo, e, y0);
    const c = ocupa(e);
    const alto = e.tipo === "zona" ? 0.08 : e.tipo === "mesa" ? 1 : e.clase === "columna" ? ALTO_PARED : e.tipo === "deco" ? 1.6 : 1.1;
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.x1 - c.x0, alto, c.y1 - c.y0), invisible);
    m.position.set((c.x0 + c.x1) / 2, y0 + alto / 2, (c.y0 + c.y1) / 2);
    m.userData.id = e.id;
    // Las zonas son piso: se tocan sólo si no hay otra cosa encima.
    m.userData.zona = e.tipo === "zona";
    m.userData.tipo = e.tipo;
    m.userData.clase = e.clase;
    golpes.add(m);
  }
  grupo.add(golpes);
  lote.armar(grupo);
  const ocultar = (id: string, si: boolean) => {
    lote.ocultar(id, si);
    grupo.traverse((o) => {
      if (o.userData.id === id && o.parent !== golpes) o.visible = !si;
    });
  };
  return { grupo, paredes, techo: objTecho, focos, caja: { x0: t.x0, z0: t.y0, x1: t.x1, z1: t.y1 }, golpes, ocultar, alturas, puertas };
}

/** Distancia de un punto al borde del salón (a la pared más cercana). */
function distanciaAlBorde([x, y]: Pt, c: Pt[]) {
  let m = Infinity;
  for (let i = 0; i < c.length; i++) {
    const [ax, ay] = c[i];
    const [bx, by] = c[(i + 1) % c.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return m;
}

/** Lo que se pisa: si una pieza queda encima, se apoya arriba (a esta altura). */
const PLATAFORMA: Partial<Record<Clase, number>> = { pista: 0.05, escenario: 0.6, alfombra: 0.015 };

/** A qué altura sobre el piso queda una pieza que cae encima de una pista, un escenario o una alfombra. */
function apoyo(e: Elemento, salon: Salon) {
  if (e.tipo === "zona" || e.clase === "entrada" || e.clase === "pista" || e.clase === "escenario") return 0;
  let h = 0;
  for (const o of salon.elementos) {
    const alto = PLATAFORMA[o.clase];
    if (o.id === e.id || alto === undefined || alto <= h || (e.clase === "alfombra" && o.clase === "alfombra")) continue;
    const c = ocupa(o);
    if (e.x > c.x0 && e.x < c.x1 && e.y > c.y0 && e.y < c.y1) h = alto;
  }
  return h;
}

/**
 * Una pieza sola, armada aparte: la copia que se mueve al arrastrar y la de la
 * vista previa que gira. `y0` fuerza la altura de apoyo.
 */
export function armarSuelta(salon: Salon, e: Elemento, op: Opciones, y0?: number) {
  const grupo = new THREE.Group();
  const lote = new Lote();
  const ctx: Ctx = { salon, op, lote, focos: [], contorno: contornoSalon(salon), abierto: (salon.techo ?? "cerrado") === "abierto", puertas: new Map() };
  armarPieza(ctx, grupo, e, y0);
  lote.armar(grupo);
  return grupo;
}

/** Arma una pieza del plano: sus mallas van a `grupo` y lo repetido al lote. */
function armarPieza(ctx: Ctx, grupo: THREE.Group, e: Elemento, y0Forzado?: number) {
  const { salon, op, lote, focos, contorno, abierto } = ctx;
  lote.id = e.id;
  const marca = op.marca;
  const cojin = () => [new THREE.BoxGeometry(0.38, 0.04, 0.36), mate(marca, { roughness: 0.9 })] as [THREE.BufferGeometry, THREE.Material];
  const estilo = salon.sillas ?? "tiffany";
  const centros = salon.centros ?? "bajos";
  const cable = hierroNegro();
  const adentro = ladoDe(e, salon, contorno) === "adentro";
  const y0 = y0Forzado ?? (adentro ? SALON_Y : 0);
  const giro = e.giro ? -Math.PI / 2 : 0;
  const base = new THREE.Matrix4().compose(new THREE.Vector3(e.x, y0, e.y), new THREE.Quaternion().setFromAxisAngle(Y, giro), new THREE.Vector3(1, 1, 1));
  const g = new THREE.Group();
  g.position.set(e.x, y0, e.y);
  g.rotation.y = giro;
  g.userData.id = e.id;
  grupo.add(g);
  const { afuera, hueco } = contornoPieza(e);
  const w = e.ancho;
  const d = e.largo;
  /**
   * Si un punto de la pieza (en sus coordenadas) queda libre: sin otra pieza encima (con margen
   * `r`) y del mismo lado de la pared que la pieza. Lo que sobresale del plano (banquetas, escalones,
   * árboles) se pone sólo si está libre: nada se atraviesa.
   */
  const libre = (x: number, z: number, r: number) => {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(base);
    if (dentro([p.x, p.z], contorno) !== adentro && !abierto) return false;
    if (adentro && distanciaAlBorde([p.x, p.z], contorno) < r * 0.8) return false;
    if (!adentro && distanciaAlBorde([p.x, p.z], contorno) < r * 0.8 + PARED) return false;
    return salon.elementos.every((o) => {
      if (o.id === e.id || o.tipo === "zona") return true;
      const c = ocupa(o);
      return p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.y0 - r || p.z > c.y1 + r;
    });
  };

  if (e.tipo === "mesa") {
    const alto = 0.76;
    const manteles = salon.manteles ?? "blanco";
    const mesaMadera = manteles === "madera" && e.clase === "redonda" ? modelo("mesa-redonda-madera") : null;
    const mesaRecta = manteles === "madera" && e.clase !== "redonda" ? modelo("mesa-rect-roble") : null;
    if (mesaMadera) {
      // Mesa de madera real, al diámetro y la altura de esta mesa.
      lote.sumarModelo("mesa-redonda-madera", en(base, 0, 0, 0, 0, [w / mesaMadera.tam.x, alto / mesaMadera.tam.y, w / mesaMadera.tam.z]));
    } else if (mesaRecta) {
      // Mesas de roble con base de acero (modelo real de ABO). La imperial es una fila de mesas
      // de unos 2 m juntas, como se arma en un salón: cada una casi a su medida, sin estirarla.
      const n = Math.max(1, Math.round(w / 1.95));
      for (let k = 0; k < n; k++) lote.sumarModelo("mesa-rect-roble", en(base, -w / 2 + (k + 0.5) * (w / n), 0, 0, 0, [w / n / mesaRecta.tam.x - 0.002, alto / mesaRecta.tam.y, d / mesaRecta.tam.z]));
    } else if (manteles === "madera") {
      // Tapa de roble barnizado y patas de nogal, con canto redondeado.
      const tabla = maderaReal("roble");
      const pata = maderaReal("nogal");
      if (e.clase === "redonda") g.add(cilindro(w / 2, 0.04, tabla, 0, alto - 0.04, 0, 48));
      else g.add(malla(new RoundedBoxGeometry(w, 0.04, d, 2, 0.008), tabla, 0, alto - 0.02, 0));
      const px = e.clase === "redonda" ? w * 0.3 : w / 2 - 0.08;
      const pz = e.clase === "redonda" ? w * 0.3 : d / 2 - 0.08;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(malla(new RoundedBoxGeometry(0.06, alto - 0.04, 0.06, 2, 0.006), pata, sx * px, (alto - 0.04) / 2, sz * pz));
    } else {
      // Mantel hasta el piso, de tela de verdad (tejido real), con pliegues que se abren hacia abajo.
      const mat = tela(manteles === "lino" ? "#e4d9c6" : "#efebe4");
      const geo = e.clase === "redonda" ? mantelRedondo(w / 2, alto) : mantelRecto(w, d, alto);
      lote.sumar(`mantel:${geo.uuid}:${mat.uuid}`, () => [geo, mat], en(base, 0, 0, 0));
    }
    const n = op.ocupacion?.get(e.id) ?? 0;
    const real = MODELO_SILLA[estilo];
    sillas(e).forEach(([x, z], i) => {
      const ang = haciaMesa(e, x, z);
      const rot = -ang - Math.PI / 2;
      const mx = en(base, x, 0, z, rot);
      if (!(real && lote.sumarModelo(real, mx))) {
        const s = silla(estilo);
        lote.sumar(`silla-${estilo}`, () => [s.marco, materialSilla(estilo)], mx);
        // El almohadón: crudo; en los lugares ya asignados, del color del panel.
        if (s.cojin) lote.sumar(i < n ? "cojin-ocupado" : "cojin-libre", () => [s.cojin!, tela(i < n ? marca : "#ebe4d8")], mx);
      } else if (i < n) lote.sumar("cojin", cojin, en(base, x, 0.47, z, rot));
      // El cubierto delante de cada silla, sobre el mantel: bajo plato, plato, servilleta, copa, tenedor y cuchillo.
      // El plato a 19 cm del borde (no sobre el canto del mantel, donde la tela cae y lo cruzaba).
      const px = x + Math.cos(ang) * 0.465;
      const pz = z + Math.sin(ang) * 0.465;
      const sobre = alto + (manteles === "madera" ? 0 : 0.002);
      lote.sumar("bajo-plato", () => [bajoPlato(), metal("oroViejo")], en(base, px, sobre, pz, rot), false);
      lote.sumar("plato", () => [plato(), porcelana()], en(base, px, sobre + 0.0045, pz, rot), false);
      lote.sumar("servilleta", () => [servilleta(), tela("#f6f3ee")], en(base, px, sobre + 0.0105, pz, rot), false);
      const lx = -Math.sin(ang);
      const lz = Math.cos(ang);
      lote.sumar("tenedor", () => [cubierto(0.19), metal("acero")], en(base, px + lx * 0.165, sobre + 0.0005, pz + lz * 0.165, rot), false);
      lote.sumar("cuchillo", () => [cubierto(0.22), metal("acero")], en(base, px - lx * 0.165, sobre + 0.0005, pz - lz * 0.165, rot), false);
      lote.sumar("copa", () => [copa(), cristal()], en(base, px + Math.cos(ang + 1.25) * 0.19, sobre, pz + Math.sin(ang + 1.25) * 0.19), false);
    });
    // Centro de mesa.
    if (Math.min(w, d) >= 0.85) {
      const cuantos = e.clase === "redonda" ? 1 : Math.max(1, Math.round(Math.max(w, d) / 2));
      const puntos: [number, number][] =
        e.clase === "redonda" ? [[0, 0]] : Array.from({ length: cuantos }, (_, i): [number, number] => (w >= d ? [-w / 2 + (w / cuantos) * (i + 0.5), 0] : [0, -d / 2 + (d / cuantos) * (i + 0.5)]));
      for (const [cx, cz] of puntos) {
        if (centros === "bajos") {
          // Un cuenco bajo de vidrio y una bocha de flores: al centro más alta, hacia afuera más baja.
          // En mesas angostas, más chico: nunca encima de los platos.
          const ec = Math.max(0.55, Math.min(1, (Math.min(w, d) - 0.55) / 0.6));
          lote.sumar("cuenco", () => [new THREE.LatheGeometry([[0.0005, 0], [0.07, 0], [0.11, 0.04], [0.12, 0.075], [0.115, 0.076], [0.105, 0.042], [0.066, 0.006], [0.0005, 0.006]].map(([a, b]) => new THREE.Vector2(a, b)), 28), cristal()], en(base, cx, alto + 0.002, cz, 0, ec), false);
          for (let k = 0; k < 12; k++) {
            const anillo = (k < 1 ? 0 : k < 6 ? 0.075 : 0.14) * ec;
            const a = k * 1.13;
            flor(lote, base, cx + Math.cos(a) * anillo, alto + (0.05 + (0.14 * ec - anillo) * 0.35) * ec, cz + Math.sin(a) * anillo, e.principal ? "blancas" : k % 4 === 3 ? "blancas" : "rosas", k, (1.05 - anillo) * ec);
          }
        } else if (centros === "altos") {
          lote.sumar("pie-alto", () => [new THREE.LatheGeometry([[0.0005, 0], [0.08, 0], [0.085, 0.01], [0.03, 0.05], [0.014, 0.15], [0.012, 0.62], [0.05, 0.68], [0.06, 0.7], [0.0005, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 20).translate(0, -0.35, 0), doradoSilla()], en(base, cx, alto + 0.35, cz), true);
          for (let k = 0; k < 9; k++) flor(lote, base, cx + Math.cos(k * 0.7) * 0.16, alto + 0.68 + (k % 3) * 0.06, cz + Math.sin(k * 0.7) * 0.16, "blancas", k, 1.2);
        } else if (centros === "florero" && modelo("florero-1")) {
        lote.sumarModelo("florero-1", en(base, cx, alto, cz, 0, 0.8), false);
        for (let k = 0; k < 9; k++) flor(lote, base, cx + Math.cos(k * 0.7) * 0.1 * (k % 3 ? 1 : 0.3), alto + 0.31 + (k % 3) * 0.04, cz + Math.sin(k * 0.7) * 0.1 * (k % 3 ? 1 : 0.3), e.principal ? "blancas" : k % 2 ? "rosas" : "blancas", k, 1);
      } else if (centros === "candelabros" && modelo("candelabro")) {
        lote.sumarModelo("candelabro", en(base, cx, alto, cz, w >= d ? 0 : Math.PI / 2, e.clase === "redonda" ? 0.55 : 0.7), false);
        focos.push({ x: e.x, y: y0 + 1.4, z: e.y, peso: 0.4 });
      } else if (centros === "faroles" && modelo("faroles-velas")) {
        lote.sumarModelo("faroles-velas", en(base, cx, alto, cz, 0, 1.1), false);
        for (const ox of [-0.1, 0.1]) lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, cx + ox, alto + 0.12, cz), false);
        focos.push({ x: e.x, y: y0 + 1.2, z: e.y, peso: 0.35 });
      } else if (centros !== "ninguno") {
          for (let k = 0; k < 3; k++) {
            const hx = cx + (k - 1) * 0.12;
            const alto2 = 0.12 + k * 0.05;
            lote.sumar(`vela-${k}`, () => [new THREE.CylinderGeometry(0.03, 0.03, alto2, 20).translate(0, alto2 / 2, 0), cera()], en(base, hx, alto, cz), false);
            lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, hx, alto + alto2 + 0.02, cz), false);
          }
          focos.push({ x: e.x, y: y0 + 1.2, z: e.y, peso: 0.35 });
        }
      }
    }
    return;
  }

  if (e.tipo === "zona") {
    g.add(lamina(afuera, materialPiso(pisoDeZona(e)), 0.008));
    if (e.clase === "exterior") {
      const v = varianteDe(e);
      // Un árbol no puede caer encima de otra pieza (una galería, una mesa) ni cruzar la pared: ese no se planta.
      const galerias = salon.elementos.filter((o) => o.clase === "galeria");
      const bajoGaleria = (x: number, z: number, r: number) => {
        const p = new THREE.Vector3(x, 0, z).applyMatrix4(base);
        return galerias.some((o) => {
          const c = ocupa(o);
          return p.x > c.x0 - r && p.x < c.x1 + r && p.z > c.y0 - r && p.z < c.y1 + r;
        });
      };
      if (v !== "sin") for (const a of arbolesDe(e)) if (dentro([a.x, a.y], afuera) && libre(a.x, a.y, a.r * 0.75) && !bajoGaleria(a.x, a.y, a.r * 0.75)) arbol(lote, base, a.x, a.y, v === "palmeras" ? "palmera" : v === "olivos" ? "olivo" : "copa", a.r);
    } else if (e.clase === "galeria") {
      const madera = maderaReal("roble", "mate");
      const h = 2.6;
      const pilares = puntosEnBorde(afuera.map(([x, y]) => [x * 0.94, y * 0.94]) as [number, number][], 3);
      for (const [x, z] of pilares) g.add(caja(0.18, h, 0.18, madera, x, 0, z));
      const tipo = e.techo ?? "pergola";
      if (tipo === "cubierta") g.add(volumen(afuera, 0.14, maderaReal("nogal", "mate"), h));
      else if (tipo === "lona") {
        const vela = new THREE.Mesh(uvMetros(new THREE.ShapeGeometry(figura([[-w / 2, -d / 2], [w / 2, -d / 2 + d * 0.3], [0, d / 2]]))), lonaDoble());
        vela.rotation.x = -Math.PI / 2 + 0.08;
        vela.position.y = h - 0.1;
        vela.castShadow = true;
        g.add(vela);
      } else {
        const largoEnX = w >= d;
        const L = largoEnX ? w : d;
        for (let s = -L / 2; s <= L / 2 + 1e-6; s += 0.6) g.add(largoEnX ? caja(0.07, 0.14, d, madera, s, h) : caja(w, 0.14, 0.07, madera, 0, h, s));
      }
    }
    lucesZona(lote, g, base, e, afuera, focos, cable);
    return;
  }

  if (e.tipo === "deco") {
    deco(lote, g, base, e, focos);
    return;
  }

  /* Estructuras */
  const forma = formaDe(e);
  switch (e.clase) {
    case "pista": {
      const v = varianteDe(e);
      // El damero: mármol blanco y negro de verdad (foto real llevada a blanco y negro).
      const mat = v === "led" ? materialPiso("pista-led", { emissive: marca, emissiveIntensity: 0.6 }) : materialPiso(v === "madera" ? "madera" : v === "marmol" ? "marmol" : "pista", { roughness: 0.4 });
      if (v === "led") mat.userData.brillo = 0.6;
      // El borde de aluminio (la rampa de las pistas de verdad).
      g.add(volumen(afuera, 0.05, [mat, aluminio()]));
      break;
    }
    case "escenario": {
      const alto = 0.6;
      // Tarima de madera con faldón de tela negra, como las de alquiler.
      const deck = maderaReal("nogal");
      g.add(volumen(afuera, alto, [deck, tela("#1d1b1a")]));
      // Escalones al frente (del lado curvo o del lado +z).
      const zEsc = d / 2 + (forma === "semicirculo" ? d / 2 : 0);
      if (libre(0, zEsc + 0.3, 0.3)) for (let k = 0; k < 2; k++) g.add(malla(new RoundedBoxGeometry(1.4, alto - (k + 1) * 0.2, 0.3, 2, 0.01), deck, 0, (alto - (k + 1) * 0.2) / 2, zEsc + 0.15 + k * 0.3));
      for (const sx of [-1, 1]) g.add(malla(new RoundedBoxGeometry(0.45, 1.1, 0.4, 2, 0.015), pintura("#1c1b1a", "satinada"), sx * (w / 2 - 0.4), alto + 0.55, -d / 2 + 0.4));
      produccion(lote, g, base, varianteDe(e), w, d, alto, marca, focos, e);
      break;
    }
    case "dj": {
      // La cabina y los bafles entran en su lugar del plano (antes los bafles quedaban afuera y podían pisar otra pieza).
      const wb = Math.max(1, w - 1.1);
      g.add(malla(new RoundedBoxGeometry(wb, 1.05, d, 2, 0.012), pintura("#161514", "laca"), 0, 0.525, 0));
      const frente = new THREE.Mesh(new THREE.PlaneGeometry(wb * 0.9, 0.6), brillo(`#${marca.getHexString()}`, 0.5));
      frente.position.set(0, 0.55, d / 2 + 0.005);
      g.add(frente);
      g.add(malla(new RoundedBoxGeometry(wb * 0.6, 0.04, d * 0.4, 2, 0.008), metal("negro"), 0, 1.07, 0));
      for (const sx of [-1, 1]) g.add(malla(new RoundedBoxGeometry(0.5, 1.6, Math.min(0.45, d), 2, 0.015), pintura("#1c1b1a", "satinada"), sx * (w / 2 - 0.25), 0.8, 0));
      focos.push({ x: e.x, y: y0 + 1.5, z: e.y, peso: 0.5 });
      if (varianteDe(e) === "truss") produccion(lote, g, base, "truss", w, d, 0, marca, focos, e);
      break;
    }
    case "barra": {
      // Frente de nogal barnizado y tapa de mármol real, un poco volada.
      g.add(volumen(afuera, 1.05, maderaReal("nogal"), 0, hueco ? [hueco] : []));
      g.add(volumen(afuera.map(([x, y]) => [x * 1.02, y * 1.02]), 0.05, materialPiso("marmol"), 1.05, hueco ? [hueco.map(([x, y]) => [x * 0.98, y * 0.98])] : []));
      // Banquetas reales del lado de los invitados y botellas de verdad atrás.
      if (forma === "rect" && modelo("banqueta-barra")) {
        const n = Math.max(1, Math.floor((w - 0.3) / 0.65));
        for (let i = 0; i < n; i++) {
          const x = -((n - 1) * 0.65) / 2 + i * 0.65;
          if (libre(x, d / 2 + 0.38, 0.2)) lote.sumarModelo("banqueta-barra", en(base, x, 0, d / 2 + 0.38));
        }
      }
      if (forma === "rect" && modelo("botellas")) {
        const n = Math.max(1, Math.floor(w / 0.9));
        for (let i = 0; i < n; i++) lote.sumarModelo("botellas", en(base, -((n - 1) * 0.9) / 2 + i * 0.9, 1.1, -d / 2 + 0.12), false);
      } else if (forma === "rect") {
        for (let i = 0; i < Math.floor(w / 0.18); i++) {
          const col = ["#3f6b4a", "#7a3b2a", "#d9c6a0", "#2f4f6b"][i % 4];
          lote.sumar(`botella-${col}`, () => [new THREE.CylinderGeometry(0.035, 0.04, 0.3, 8).translate(0, 0.15, 0), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.1, transparent: true, opacity: 0.85 })], en(base, -w / 2 + 0.1 + i * 0.18, 1.1, -d / 2 + 0.15), false);
        }
      }
      focos.push({ x: e.x, y: y0 + 2.2, z: e.y, peso: 0.6 });
      break;
    }
    case "dulce": {
      // Mesa vestida con mantel de tela hasta el piso (con pliegues si es recta).
      const vestido = tela("#f3eee7");
      if (forma === "rect") lote.sumar(`mantel-dulce:${w}:${d}`, () => [mantelRecto(w, d, 0.78), vestido], en(base, 0, 0, 0));
      else g.add(volumen(afuera, 0.78, vestido));
      // Torta de tres pisos de fondant, con su cinta dorada.
      const fondant = fijo("fondant", () => new THREE.MeshPhysicalMaterial({ color: "#f6eee6", roughness: 0.6, sheen: 0.35, sheenColor: new THREE.Color("#ffffff") }));
      g.add(cilindro(0.34, 0.012, porcelana(), 0, 0.78, 0, 40));
      [0.3, 0.23, 0.16].forEach((r, i) => {
        g.add(cilindro(r, 0.155, fondant, 0, 0.792 + i * 0.16, 0, 40));
        const cinta = new THREE.Mesh(new THREE.TorusGeometry(r + 0.002, 0.008, 6, 48).rotateX(Math.PI / 2), doradoSilla());
        cinta.position.y = 0.8 + i * 0.16;
        g.add(cinta);
      });
      // A cada lado, una torta real (escaneada, Poly Haven) sobre una tortera baja de vidrio,
      // y más afuera la bandeja de cupcakes si entra en la mesa.
      const xTorta = Math.min(w * 0.26, w / 2 - 0.16);
      const xCup = w * 0.41;
      const entraCup = xCup - xTorta >= 0.3 && xCup + 0.17 <= w / 2;
      for (const sx of [-1, 1]) {
        const torta = modelo(sx < 0 ? "torta-chocolate" : "torta-zanahoria");
        const puesta = !!torta && xTorta - 0.16 > 0.36;
        if (puesta) {
          lote.sumar("tortera", () => [new THREE.LatheGeometry([[0.0005, 0], [0.06, 0], [0.065, 0.008], [0.02, 0.02], [0.018, 0.085], [0.15, 0.09], [0.152, 0.1], [0.0005, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 36), cristal()], en(base, sx * xTorta, 0.78, 0), false);
          lote.sumarModelo(sx < 0 ? "torta-chocolate" : "torta-zanahoria", en(base, sx * xTorta, 0.882, 0, sx * 0.6));
        }
        if (puesta && !entraCup) continue;
        const xc = puesta ? xCup : w * 0.3;
        // Bandeja de pie con cupcakes.
        g.add(malla(new THREE.LatheGeometry([[0.0005, 0], [0.07, 0], [0.075, 0.01], [0.016, 0.03], [0.012, 0.28], [0.0005, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 20), doradoSilla(), sx * xc, 0.78, 0));
        g.add(cilindro(0.16, 0.012, porcelana(), sx * xc, 1.08, 0, 32));
        for (let k = 0; k < 6; k++) {
          const cx = sx * xc + Math.cos(k * 1.05) * 0.1;
          const cz = Math.sin(k * 1.05) * 0.1;
          lote.sumar("cupcake-pirotin", () => [new THREE.CylinderGeometry(0.03, 0.022, 0.035, 14).translate(0, 0.0175, 0), fijo("pirotin", () => new THREE.MeshStandardMaterial({ color: "#d9c3a1", roughness: 0.6, metalness: 0.2 }))], en(base, cx, 1.092, cz), false);
          const glaseado = ["#efb3bf", "#f4dcc0", "#d5e6cf"][k % 3];
          lote.sumar(`cupcake-${glaseado}`, () => [new THREE.SphereGeometry(0.033, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), petalo(glaseado)], en(base, cx, 1.125, cz), false);
        }
      }
      break;
    }
    case "columna": {
      const r = Math.min(w, d) / 2;
      const alto = abierto ? 2.6 : ALTO_PARED;
      const fuste = revoque("#f1ece3");
      const moldura = pintura("#e9e2d6", "satinada");
      g.add(forma === "rect" && Math.abs(w - d) > 0.05 ? caja(w * 0.9, alto, d * 0.9, fuste) : cilindro(r * 0.8, alto, fuste, 0, 0, 0, 32));
      g.add(malla(new RoundedBoxGeometry(w, 0.12, d, 2, 0.012), moldura, 0, 0.06, 0));
      g.add(malla(new RoundedBoxGeometry(w, 0.14, d, 2, 0.012), moldura, 0, alto - 0.07, 0));
      break;
    }
    case "bano":
    case "cocina": {
      g.add(volumen(afuera, 2.4, revoque(e.clase === "bano" ? "#e6e9e8" : "#ece6dc")));
      g.add(malla(new RoundedBoxGeometry(0.9, 2.05, 0.04, 2, 0.006), pintura("#d8d0c4", "satinada"), 0, 1.025, d / 2 + 0.02));
      break;
    }
    case "living":
      living(lote, g, base, varianteDe(e), w, d);
      break;
    case "mesaalta":
      mesaAlta(lote, g, base, varianteDe(e), Math.min(w, d) / 2);
      break;
    case "escalera":
      escalera(g, varianteDe(e), w, d);
      break;
    case "entrada": {
      // La puerta a medida (puertas3d), dentro de la abertura de la pared.
      const v = varianteDe(e);
      const L = Math.max(w, d);
      const lado = new THREE.Vector3(0, 0, 0.8).applyMatrix4(base);
      const sa = dentro([lado.x, lado.z], contorno) ? -1 : 1;
      const puerta = armarPuerta(v, L, sa);
      if (puerta) {
        // La pared va del contorno hacia afuera: la puerta, en el medio de su espesor.
        puerta.grupo.position.z += sa * (PARED / 2);
        puerta.grupo.traverse((o) => (o.userData.id = e.id));
        g.add(puerta.grupo);
        // Como quedó elegida: cerrada, entreabierta o abierta (con su forma, si es telón).
        puerta.abrir(APERTURA[e.estado ?? "cerrada"] ?? 0, e.animacion ?? (puerta.cortina ? "costados" : "gala"));
        ctx.puertas.set(e.id, puerta);
      }
      // Felpudo y dos topiarios a los lados, del lado de afuera (sobre el terreno, sin tocar la puerta).
      const baseSuelo = base.clone().premultiply(new THREE.Matrix4().makeTranslation(0, -y0, 0));
      g.add(caja(Math.max(w, d) * 0.8, 0.02, 0.6, tela("#4f463d", "terciopelo"), 0, -y0, sa * (PARED + 0.34)));
      for (const sx of [-1, 1]) arbol(lote, baseSuelo, sx * (Math.max(w, d) / 2 + 0.25), sa * (PARED + 0.5), "topiario", 0.35);
      break;
    }
    case "alfombra": {
      const tono = marca.clone().lerp(new THREE.Color("#ffffff"), 0.45);
      g.add(caja(w, 0.015, d, tela(tono, "terciopelo")));
      break;
    }
    case "pileta": {
      const k = Math.max(0.5, 1 - 0.6 / Math.min(w, d));
      const agua: Pt[] = afuera.map(([x, y]) => [x * (1 - 0.6 / w), y * k]);
      g.add(volumen(afuera, 0.1, materialPiso("marmol"), 0, [agua]));
      const mat = materialPiso("agua", { roughness: 0.06, metalness: 0.1 });
      const sup = lamina(agua, mat, 0.06);
      g.add(sup);
      break;
    }
    default:
      g.add(volumen(afuera, 0.9, mate("#d6cfc4", { roughness: 0.8 }), 0, hueco ? [hueco] : []));
  }
}

/* ── Árboles y plantas ──────────────────────────────────────────── */

function arbol(lote: Lote, base: THREE.Matrix4, x: number, z: number, tipo: "copa" | "olivo" | "palmera" | "cipres" | "topiario" | "maceta", r: number) {
  const tronco = () => [new THREE.CylinderGeometry(0.06, 0.11, 1, 10).translate(0, 0.5, 0), corteza()] as [THREE.BufferGeometry, THREE.Material];
  const s = r / 0.7;
  switch (tipo) {
    case "palmera": {
      lote.sumar("palma-tronco", () => [new THREE.CylinderGeometry(0.08, 0.13, 1, 10).translate(0, 0.5, 0), corteza()], en(base, x, 0, z, 0, [1, 3.6 * s, 1]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const hojaM = en(base, x, 3.6 * s, z, a).multiply(new THREE.Matrix4().makeRotationX(1.0));
        lote.sumar("palma-hoja", () => [new THREE.ConeGeometry(0.22, 1.6, 6).scale(1, 1, 0.22).translate(0, 0.8, 0), materialHoja("#5a7d45")], hojaM.multiply(new THREE.Matrix4().makeScale(s, s, s)));
      }
      return;
    }
    case "cipres":
      lote.sumar("cipres", () => [copaArbol("#3f5a3c"), follaje("#3f5a3c")], en(base, x, r * 3, z, 0, [r * 0.55, r * 3.4, r * 0.55]));
      return;
    case "topiario":
    case "maceta":
      lote.sumar("maceta", () => [new THREE.CylinderGeometry(0.22, 0.16, 0.4, 20).translate(0, 0.2, 0), terracota()], en(base, x, 0, z, 0, s));
      if (tipo === "topiario") {
        lote.sumar("tronquito", () => [new THREE.CylinderGeometry(0.02, 0.022, 0.6, 8).translate(0, 0.3, 0), corteza()], en(base, x, 0.35 * s, z, 0, s), false);
        lote.sumar("bola", () => [copaArbol("#58784a"), follaje("#58784a")], en(base, x, 1.1 * s, z, 0, s * 0.3));
      } else {
        for (let k = 0; k < 3; k++) lote.sumar("mata", () => [copaArbol("#5f8248"), follaje("#5f8248")], en(base, x + Math.cos(k * 2.1) * 0.08 * s, 0.5 * s + (k % 2) * 0.08, z + Math.sin(k * 2.1) * 0.08 * s, k, s * 0.17));
      }
      return;
    default: {
      const olivo = tipo === "olivo";
      lote.sumar("tronco", tronco, en(base, x, 0, z, 0, [s, (olivo ? 1.3 : 1.8) * s, s]));
      const verde = olivo ? "#8c9a76" : "#6f9058";
      for (let k = 0; k < 4; k++) {
        const ox = Math.cos(k * 1.9) * r * 0.45;
        const oz = Math.sin(k * 1.9) * r * 0.45;
        lote.sumar(`copa-${verde}`, () => [copaArbol(verde), follaje(verde)], en(base, x + ox, (olivo ? 1.5 : 2.1) * s + (k % 2) * r * 0.35, z + oz, k, r * (k ? 0.7 : 0.9)));
      }
    }
  }
}

/* ── Luces de las zonas ───────────────────────────────────────── */

function lucesZona(lote: Lote, g: THREE.Group, base: THREE.Matrix4, e: Elemento, borde: Pt[], focos: Foco[], cable: THREE.Material) {
  if (!e.luces || e.luces === "ninguna") return;
  const poste = () => [new THREE.CylinderGeometry(0.04, 0.05, 1, 12).translate(0, 0.5, 0), hierroNegro()] as [THREE.BufferGeometry, THREE.Material];
  if (e.luces === "faroles") {
    for (const [x, z] of puntosEnBorde(borde, 3)) {
      lote.sumar("poste", poste, en(base, x, 0, z, 0, [1, 1.4, 1]));
      lote.sumar("farol", () => [new THREE.BoxGeometry(0.2, 0.28, 0.2), brillo("#ffcf86", 1.4)], en(base, x, 1.55, z), false);
    }
    focos.push({ x: e.x, y: 1.8, z: e.y, peso: 0.7 });
    return;
  }
  // Guirnaldas en zigzag de un lado al otro, colgadas de postes a 3 m.
  const w = e.ancho;
  const d = e.largo;
  const largoEnX = w >= d;
  const L = largoEnX ? w : d;
  const C = largoEnX ? d : w;
  const tramos = Math.max(2, Math.round(L / 2.5));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= tramos; i++) {
    const t = -L / 2 + 0.4 + ((L - 0.8) * i) / tramos;
    const c = (i % 2 ? 1 : -1) * (C / 2 - 0.4);
    const local = largoEnX ? new THREE.Vector3(t, 3, c) : new THREE.Vector3(c, 3, t);
    pts.push(local.applyMatrix4(base));
    lote.sumar("poste", poste, en(base, local.x, 0, local.z, 0, [1, 3, 1]));
  }
  for (let i = 0; i < pts.length - 1; i++) guirnalda(lote, g.parent ?? g, pts[i], pts[i + 1], 0.45, 10, cable);
  focos.push({ x: e.x, y: 2.6, z: e.y, peso: 0.9 });
}

/* ── Decoración ─────────────────────────────────────────────── */

function deco(lote: Lote, g: THREE.Group, base: THREE.Matrix4, e: Elemento, focos: Foco[]) {
  const v = varianteDe(e);
  const w = e.ancho;
  const d = e.largo;
  const r = Math.min(w, d) / 2;
  const llama = (x: number, y: number, z: number, k = 1) => lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, x, y, z, 0, k), false);
  /** Un modelo real escalado para entrar en la pieza (entre un mínimo y un máximo). */
  const ajustado = (n: string, alto?: number) => {
    const m = modelo(n);
    if (!m) return null;
    const s = alto ? alto / m.tam.y : Math.min(2.5, Math.max(0.5, (Math.min(w, d) * 0.95) / Math.max(m.tam.x, m.tam.z)));
    lote.sumarModelo(n, en(base, 0, 0, 0, 0, s));
    return { m, s };
  };
  // Primero, las variantes que son modelos reales (si ya bajaron).
  const REAL: Record<string, string> = { ficus: "planta-maceta", hojas: "planta-maceta-2", pachira: "pachira", aloe: "planta-maceta-3" };
  if (e.clase === "planta" && REAL[v] && ajustado(REAL[v])) return;
  if (e.clase === "luz") {
    if (v === "farola") {
      const x = ajustado("farola", 2.8);
      if (x) {
        lote.sumar("farola-luz", () => [new THREE.SphereGeometry(0.11, 10, 8), brillo("#ffd08a", 1.6)], en(base, 0, 2.8 * 0.9, 0), false);
        focos.push({ x: e.x, y: 2.6, z: e.y, peso: 0.7 });
        return;
      }
    } else if (v === "farol-madera" || v === "farol-antiguo" || v === "faroles-velas") {
      const n = v === "farol-madera" ? "farol-madera" : v === "farol-antiguo" ? "farol" : "faroles-velas";
      const x = ajustado(n, v === "farol-antiguo" ? 0.55 : v === "farol-madera" ? 0.75 : 0.45);
      if (x) {
        llama(0, x.m.tam.y * x.s * 0.35, 0, 1.6);
        focos.push({ x: e.x, y: 0.8, z: e.y, peso: 0.4 });
        return;
      }
    }
  }
  if (e.clase === "cartel") {
    if (v === "espejo" && modelo("espejo")) {
      // Espejo de bienvenida sobre un atril de madera.
      const m = modelo("espejo")!;
      const s = 1.3 / m.tam.y;
      const ancho = m.tam.x * s;
      // El espejo apoyado sobre el travesaño de un atril, un poco hacia atrás.
      lote.sumarModelo("espejo", en(base, 0, 0.42, -0.04, 0, s).multiply(new THREE.Matrix4().makeRotationX(-0.12)));
      const pata = maderaReal("nogal");
      for (const sx of [-1, 1]) {
        const p = caja(0.045, 1.9, 0.045, pata, sx * (ancho / 2 + 0.05), 0, 0.06);
        p.rotation.x = -0.12;
        g.add(p);
      }
      g.add(caja(ancho + 0.2, 0.05, 0.1, pata, 0, 0.38, 0.02));
      const atras = caja(0.045, 1.8, 0.045, pata, 0, 0, -0.32);
      atras.rotation.x = 0.3;
      g.add(atras);
      return;
    }
    if (ajustado("pizarron", 1.4)) return;
    g.add(caja(Math.max(w, 0.6), 1.2, 0.05, mate("#2a2b2a")));
    return;
  }
  if (e.clase === "fogonero") {
    if (!ajustado("fogonero")) g.add(cilindro(r, 0.35, mate("#a8a39a", { flatShading: true }), 0, 0, 0, 12));
    // Fuego: llamas que brillan de noche.
    // Fuego: lenguas que suman luz (de día casi no se ven, como el fuego de verdad).
    const fuego = (color: string) => () => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      return [new THREE.ConeGeometry(0.09, 0.45, 7).translate(0, 0.22, 0), m] as [THREE.BufferGeometry, THREE.Material];
    };
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const rr = (k % 3) * 0.06;
      lote.sumar(k % 2 ? "fuego-a" : "fuego-b", fuego(k % 2 ? "#ff7a1a" : "#ffc04d"), en(base, Math.cos(a) * rr, 0.14, Math.sin(a) * rr, a, [0.7 + (k % 4) * 0.15, 0.6 + ((k * 7) % 5) * 0.18, 0.7 + (k % 4) * 0.15]), false);
    }
    focos.push({ x: e.x, y: 1.3, z: e.y, peso: 0.6 });
    return;
  }
  switch (e.clase) {
    case "flores": {
      const { afuera } = contornoPieza(e);
      g.add(volumen(afuera, 0.12, mate("#5b4a3a", { roughness: 1 })));
      const n = Math.max(6, Math.min(90, Math.round(w * d * 22)));
      const a = azar(e.id.length * 31 + Math.round(w * 100));
      for (let i = 0, puestas = 0; i < n * 3 && puestas < n; i++) {
        const x = (a() - 0.5) * w * 0.9;
        const z = (a() - 0.5) * d * 0.9;
        if (!dentro([x, z], afuera)) continue;
        flor(lote, base, x, 0.12, z, v, i, 1 + a() * 0.4);
        puestas++;
      }
      return;
    }
    case "planta":
      arbol(lote, base, 0, 0, v === "palmera" ? "palmera" : v === "cipres" ? "cipres" : v === "topiario" ? "topiario" : v === "maceta" ? "maceta" : "olivo", r * (v === "palmera" ? 1.2 : 1));
      return;
    case "luz": {
      const negro = hierroNegro();
      if (v === "velas") {
        for (let k = 0; k < 5; k++) {
          const alto = 0.15 + (k % 3) * 0.12;
          const x = Math.cos(k * 1.26) * r * 0.5;
          const z = Math.sin(k * 1.26) * r * 0.5;
          lote.sumar(`velapiso-${k % 3}`, () => [new THREE.CylinderGeometry(0.05, 0.05, alto, 20).translate(0, alto / 2, 0), cera()], en(base, x, 0, z), false);
          lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, x, alto + 0.02, z), false);
        }
      } else if (v === "antorcha") {
        g.add(cilindro(0.03, 1.6, maderaReal("nogal", "mate"), 0, 0, 0, 10));
        const llama = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 7), brillo("#ff9a3c", 2.4));
        llama.position.y = 1.72;
        g.add(llama);
      } else if (v === "candelabro") {
        g.add(cilindro(0.02, 1.3, doradoSilla(), 0, 0, 0, 12));
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const x = Math.cos(a) * 0.18;
          const z = Math.sin(a) * 0.18;
          lote.sumar("vela-cand", () => [new THREE.CylinderGeometry(0.02, 0.02, 0.16, 14).translate(0, 0.08, 0), cera()], en(base, x, 1.3, z), false);
          lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, x, 1.48, z), false);
        }
      } else {
        g.add(cilindro(0.04, 2.1, negro, 0, 0, 0, 14));
        const farol = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), brillo("#ffd08a", 1.5));
        farol.position.y = 2.25;
        g.add(farol);
        g.add(caja(0.3, 0.05, 0.3, negro, 0, 2.41));
      }
      focos.push({ x: e.x, y: 1.6, z: e.y, peso: 0.5 });
      return;
    }
    case "arco": {
      const madera = maderaReal("roble", "mate");
      const alto = 2.4;
      if (v === "circular") {
        const aro = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.035, 10, 64), doradoSilla());
        aro.position.y = w / 2 + 0.05;
        aro.castShadow = true;
        g.add(aro);
        for (let k = 0; k < 18; k++) {
          const a = Math.PI * 1.05 + (k / 18) * Math.PI * 0.9;
          flor(lote, base, Math.cos(a) * w * 0.5, w / 2 + 0.05 + Math.sin(a) * w * 0.5 - 0.08, 0, "blancas", k, 1.3);
        }
      } else {
        for (const sx of [-1, 1]) g.add(caja(0.12, alto, 0.12, madera, sx * (w / 2 - 0.06), 0, 0));
        if (v === "madera") {
          g.add(caja(w + 0.3, 0.12, 0.14, madera, 0, alto));
          const gasa = new THREE.Mesh(new THREE.PlaneGeometry(0.8, alto * 0.9, 12, 1), fijo("gasa", () => new THREE.MeshPhysicalMaterial({ color: "#fbfaf6", roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color("#ffffff"), side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false })));
          // Pliegues de la gasa colgada.
          const pg = gasa.geometry.getAttribute("position");
          for (let i = 0; i < pg.count; i++) pg.setZ(i, Math.sin(pg.getX(i) * 22) * 0.025);
          gasa.geometry.computeVertexNormals();
          gasa.position.set(-w / 2 + 0.45, alto * 0.55, 0.1);
          g.add(gasa);
        } else {
          const arco = new THREE.Mesh(uvMetros(new THREE.TorusGeometry(w / 2 - 0.06, 0.06, 10, 48, Math.PI)), madera);
          arco.position.y = alto;
          arco.castShadow = true;
          g.add(arco);
          for (let k = 0; k < 22; k++) {
            const a = (k / 21) * Math.PI;
            flor(lote, base, Math.cos(a) * (w / 2 - 0.06), alto + Math.sin(a) * (w / 2 - 0.06) - 0.08, 0, k % 3 ? "rosas" : "blancas", k, 1.3);
          }
        }
      }
      return;
    }
  }
}

/* ── Sillas reales, producción, living, mesa alta y escalera ────────── */

/** Los estilos de silla que son modelos reales. Los demás se dibujan por código. */
const MODELO_SILLA: Record<string, string> = { plegable: "silla-plegable", comedor: "silla-comedor", blanca: "silla-pintada", vintage: "silla-pintada-2", luis: "silla-tapizada" };

const metalTruss = () => aluminio();

/** Un caño de `a` a `b` (en coordenadas de la pieza), instanciado. */
function cano(lote: Lote, base: THREE.Matrix4, clave: string, radio: number, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const largo = dir.length();
  if (largo < 1e-4) return;
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize());
  lote.sumar(clave, () => [new THREE.CylinderGeometry(radio, radio, 1, 8).translate(0, 0.5, 0), metalTruss()], base.clone().multiply(new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, largo, 1))));
}

/** Truss cuadrado de 30 cm, como el de las producciones de verdad: 4 caños y diagonales. */
function truss(lote: Lote, base: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, lado = 0.3) {
  const dir = b.clone().sub(a);
  const L = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().normalize());
  const marco = new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1));
  const m = base.clone().multiply(marco);
  const esq: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const p = (sx: number, sz: number, y: number) => new THREE.Vector3((sx * lado) / 2, y, (sz * lado) / 2);
  for (const [sx, sz] of esq) cano(lote, m, "truss-cordon", 0.024, p(sx, sz, 0), p(sx, sz, L));
  const n = Math.max(1, Math.round(L / lado));
  for (let c = 0; c < 4; c++) {
    const [x1, z1] = esq[c];
    const [x2, z2] = esq[(c + 1) % 4];
    for (let i = 0; i < n; i++) cano(lote, m, "truss-diagonal", 0.011, p(x1, z1, (L * i) / n), p(x2, z2, (L * (i + 1)) / n));
  }
}

/** Escenario o DJ con producción: torres y puente de truss, robóticas con su haz, o pantalla LED. */
function produccion(lote: Lote, g: THREE.Group, base: THREE.Matrix4, v: string, w: number, d: number, alto: number, marca: THREE.Color, focos: Foco[], e: Elemento) {
  if (v !== "truss" && v !== "led") return;
  const H = alto + 3.6;
  const atras = -d / 2 + 0.25;
  if (v === "truss") {
    for (const sx of [-1, 1]) truss(lote, base, new THREE.Vector3(sx * (w / 2 - 0.15), alto, atras), new THREE.Vector3(sx * (w / 2 - 0.15), H, atras));
    truss(lote, base, new THREE.Vector3(-w / 2 + 0.15, H, atras), new THREE.Vector3(w / 2 - 0.15, H, atras));
    // Robóticas colgadas del puente, con el haz de luz del color del panel.
    const n = Math.max(2, Math.round(w / 1.4));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.5 + ((w - 1) * i) / (n - 1);
      lote.sumar("robotica", () => [new THREE.CylinderGeometry(0.12, 0.16, 0.32, 20), hierroNegro()], en(base, x, H - 0.36, atras + 0.25), true);
      lote.sumar("robotica-lente", () => [new THREE.CircleGeometry(0.11, 12).rotateX(Math.PI / 2), brillo(`#${marca.clone().lerp(new THREE.Color("#ffffff"), 0.35).getHexString()}`, 1.6)], en(base, x, H - 0.53, atras + 0.25), false);
      const haz = new THREE.Mesh(new THREE.ConeGeometry(0.9, H - alto - 0.5, 18, 1, true).translate(0, -(H - alto - 0.5) / 2, 0), new THREE.MeshBasicMaterial({ color: marca.clone().lerp(new THREE.Color("#ffffff"), 0.4), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      haz.material.userData.haz = true;
      haz.position.set(x, H - 0.53, atras + 0.25);
      haz.rotation.x = 0.35 * (i % 2 ? 1 : -1) * 0.6;
      haz.rotation.z = (i - (n - 1) / 2) * 0.18;
      haz.userData.id = e.id;
      g.add(haz);
    }
    focos.push({ x: e.x, y: H, z: e.y, peso: 1 });
  } else {
    // Pantalla LED: un degradé del color del panel con su grilla de módulos.
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const x = c.getContext("2d")!;
    const gr = x.createLinearGradient(0, 0, 256, 128);
    gr.addColorStop(0, `#${marca.getHexString()}`);
    gr.addColorStop(1, `#${marca.clone().lerp(new THREE.Color("#ffd9a8"), 0.6).getHexString()}`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 256, 128);
    x.strokeStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i <= 256; i += 16) x.strokeRect(i, 0, 0, 128);
    for (let j = 0; j <= 128; j += 16) x.strokeRect(0, j, 256, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pw = Math.min(w - 0.4, 6);
    g.add(caja(pw + 0.2, 0.3, 0.3, hierroNegro(), 0, alto, atras));
    g.add(caja(pw + 0.2, 2.6, 0.12, hierroNegro(), 0, alto + 0.3, atras - 0.02));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(pw, 2.4), new THREE.MeshStandardMaterial({ map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 }));
    panel.material.userData.brillo = 0.9;
    panel.position.set(0, alto + 0.3 + 1.3, atras + 0.05);
    g.add(panel);
    focos.push({ x: e.x, y: alto + 2, z: e.y, peso: 0.8 });
  }
}

/** Living: sofá, sillones y mesa ratona reales sobre una alfombra de terciopelo. */
function living(lote: Lote, g: THREE.Group, base: THREE.Matrix4, v: string, w: number, d: number) {
  g.add(caja(w, 0.012, d, tela("#cbbfb1", "terciopelo")));
  const poner = (n: string, x: number, z: number, giro: number) => lote.sumarModelo(n, en(base, x, 0.012, z, giro));
  const sofa = v === "chester" ? "sofa-2" : v === "moderno" ? "sillon-lounge" : "sofa";
  const lado = v === "chester" ? "puff" : v === "moderno" ? "sillon-moderno" : "silla-tapizada";
  const ok = [
    // El sofá contra el fondo, mirando al centro.
    poner(sofa, 0, d / 2 - 0.5, 0),
    // Uno a cada costado, mirando al centro.
    poner(lado, -w / 2 + 0.5, 0, -Math.PI / 2),
    poner(lado, w / 2 - 0.5, 0, Math.PI / 2),
    poner("mesa-ratona", 0, -0.1, 0),
  ].every(Boolean);
  if (!ok) {
    // Mientras bajan los modelos: volúmenes simples.
    g.add(malla(new RoundedBoxGeometry(Math.min(2, w * 0.6), 0.75, 0.85, 3, 0.06), tela("#cfc6ba", "terciopelo"), 0, 0.375, d / 2 - 0.5));
  }
  if (v === "moderno" && modelo("planta-maceta")) lote.sumarModelo("planta-maceta", en(base, w / 2 - 0.4, 0.012, d / 2 - 0.4));
}

/** Mesa alta de cóctel: pie, columna y tapa; con funda elástica blanca o de madera. */
function mesaAlta(lote: Lote, g: THREE.Group, base: THREE.Matrix4, v: string, r: number) {
  const H = 1.1;
  if (v === "madera") {
    const negro = hierroNegro();
    g.add(cilindro(0.28, 0.03, negro, 0, 0, 0, 32));
    g.add(cilindro(0.035, H - 0.08, negro, 0, 0.03, 0, 16));
    g.add(cilindro(r, 0.04, maderaReal("roble"), 0, H - 0.04, 0, 48));
  } else {
    // La funda: una curva de reloj de arena girada (como las de lycra de los eventos).
    const perfil = [
      [0.001, 0],
      [0.34, 0.01],
      [0.28, 0.08],
      [0.11, 0.42],
      [0.08, 0.62],
      [0.13, 0.86],
      [r * 0.95, 1.06],
      [r, H - 0.01],
      [r * 0.98, H],
      [0.001, H],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const funda = new THREE.Mesh(new THREE.LatheGeometry(perfil, 48), tela("#f4f1ea"));
    funda.castShadow = funda.receiveShadow = true;
    g.add(funda);
  }
  // Un florero chico con flores.
  if (modelo("florero-2")) lote.sumarModelo("florero-2", en(base, 0, H, 0, 0, 0.5), false);
  for (let k = 0; k < 3; k++) flor(lote, base, Math.cos(k * 2.1) * 0.03, H + 0.2, Math.sin(k * 2.1) * 0.03, "blancas", k, 0.8);
}

/** Escalera con escalones de mármol o madera y baranda dorada; sube hacia −z. */
function escalera(g: THREE.Group, v: string, w: number, d: number) {
  const n = Math.max(3, Math.round(d / 0.3));
  const huella = d / n;
  const alzada = 0.17;
  const mat = materialPiso(v === "madera" ? "madera" : "marmol", { roughness: v === "madera" ? 0.6 : 0.3 });
  const lateral = revoque("#ece7df");
  for (let i = 0; i < n; i++) {
    const z = d / 2 - huella * (i + 0.5);
    const alto = alzada * (i + 1);
    g.add(caja(w, alto - 0.03, huella, lateral, 0, 0, z));
    g.add(caja(w + 0.02, 0.03, huella + 0.02, mat, 0, alto - 0.03, z));
  }
  const oro = doradoSilla();
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.05);
    for (let i = 0; i < n; i += 2) {
      const z = d / 2 - huella * (i + 0.5);
      g.add(cilindro(0.015, 0.9, oro, x, alzada * (i + 1), z, 6));
    }
    // Pasamanos: sigue la pendiente de la escalera.
    const largo = Math.hypot(d, alzada * n);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, largo, 8), oro);
    p.rotation.x = Math.PI / 2 - Math.atan2(alzada * n, d);
    p.position.set(x, 0.9 + (alzada * (n + 1)) / 2, 0);
    p.castShadow = true;
    g.add(p);
  }
}

/** Lo que hay que bajar para este salón: los modelos y texturas reales que usa. */
export function necesarios(salon: Salon): { modelos: string[]; texturas: string[] } {
  const m = new Set<string>();
  const t = new Set<string>(["pasto", "pared"]);
  t.add(salon.piso ?? "porcelanato");
  const silla = MODELO_SILLA[salon.sillas ?? "tiffany"];
  const hayMesas = salon.elementos.some((e) => e.tipo === "mesa");
  if (hayMesas && silla) m.add(silla);
  if (hayMesas && salon.manteles === "madera") {
    m.add("mesa-redonda-madera");
    m.add("mesa-rect-roble");
    t.add("madera");
  }
  // Manteles, almohadones y servilletas: el tejido real; la crossback es de nogal.
  if (hayMesas) t.add("mantel");
  if (hayMesas && (salon.sillas ?? "tiffany") === "crossback") t.add("nogal");
  if (hayMesas && salon.manteles === "madera") ["roble", "nogal"].forEach((x) => t.add(x));
  const centro: Record<string, string> = { florero: "florero-1", candelabros: "candelabro", faroles: "faroles-velas" };
  if (hayMesas && centro[salon.centros ?? ""]) m.add(centro[salon.centros!]);
  const arana: Record<string, string> = { aranas: "arana-1", "aranas-velas": "arana-3", "faroles-colgantes": "arana-faroles" };
  if (arana[salon.luces ?? ""]) m.add(arana[salon.luces!]);
  for (const e of salon.elementos) {
    const v = varianteDe(e);
    if (e.tipo === "zona") t.add(pisoDeZona(e));
    if (e.clase === "pista") t.add(v === "madera" ? "madera" : v === "marmol" ? "marmol" : v === "led" ? "pared" : "pista");
    if (e.clase === "barra") ["banqueta-barra", "botellas"].forEach((x) => m.add(x));
    if (e.clase === "dulce") ["torta-chocolate", "torta-zanahoria"].forEach((x) => m.add(x));
    const tex: Partial<Record<Clase, string[]>> = { barra: ["nogal", "marmol"], escenario: ["nogal", "mantel"], dulce: ["mantel"], galeria: ["roble", "nogal"], alfombra: ["terciopelo"], entrada: ["terciopelo"], mesaalta: ["mantel", "roble"], arco: ["roble"], cartel: ["nogal"], luz: ["nogal"], pileta: ["marmol"] };
    for (const x of tex[e.clase] ?? []) t.add(x);
    if (e.clase === "living") {
      t.add("terciopelo");
      const sofa = v === "chester" ? "sofa-2" : v === "moderno" ? "sillon-lounge" : "sofa";
      const lado = v === "chester" ? "puff" : v === "moderno" ? "sillon-moderno" : "silla-tapizada";
      [sofa, lado, "mesa-ratona", ...(v === "moderno" ? ["planta-maceta"] : [])].forEach((x) => m.add(x));
    }
    if (e.clase === "mesaalta") {
      m.add("florero-2");
      if (v === "madera") t.add("madera");
    }
    if (e.clase === "escalera") t.add(v === "madera" ? "madera" : "marmol");
    if (e.clase === "planta") {
      const n = { ficus: "planta-maceta", hojas: "planta-maceta-2", pachira: "pachira", aloe: "planta-maceta-3" }[v];
      if (n) m.add(n);
    }
    if (e.clase === "luz") {
      const n = { farola: "farola", "farol-madera": "farol-madera", "farol-antiguo": "farol", "faroles-velas": "faroles-velas" }[v];
      if (n) m.add(n);
    }
    if (e.clase === "cartel") m.add(v === "espejo" ? "espejo" : "pizarron");
    if (e.clase === "fogonero") m.add("fogonero");
  }
  return { modelos: [...m], texturas: [...t] };
}
