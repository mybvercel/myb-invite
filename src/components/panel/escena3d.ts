import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { contornoPieza, contornoSalon, dentro, ladoDe, ocupa, paredesConPuertas, puertasDe, terrenoDe, type Pt } from "@/panel/geometria";
import { formaDe, pisoDeZona, varianteDe, type Elemento, type Piso, type Salon } from "@/panel/tipos";
import { arbolesDe, puntosEnBorde, sillas } from "./Muebles";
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

type Material3D = Piso | "pista-led" | "agua" | "afuera" | "mantel" | "terciopelo" | "pared";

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
    case "pista-led": {
      metros = 1;
      rugosidad = tipo === "damero" ? 0.22 : 0.3;
      const [claro, oscuro] = tipo === "damero" ? ["#efebe4", "#2d2b29"] : ["#2a2530", "#3a3242"];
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
    t.anisotropy = 8;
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
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: tipo === "marmol" ? 1.1 : 1.6,
      metalness: 0,
      ...(tipo === "afuera" ? { color: "#c7d3ba" } : {}),
      ...extra,
    });
    return conRugosidadMinima(m, tipo === "marmol" ? 0.35 : 0.6);
  }
  const t = textura(tipo);
  return new THREE.MeshStandardMaterial({
    map: t.map,
    normalMap: t.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: t.rugosidad,
    metalness: 0,
    ...extra,
  });
}

/**
 * Rugosidad mínima garantizada. Los mapas de rugosidad de las fotos traen
 * zonas casi espejadas (0,1-0,2): en un piso, reflejan el sol, la luna o un
 * foco como un punto que el bloom convierte en manchón. Con un piso de
 * verdad (parquet encerado, porcelanato) eso no pasa: nunca baja de `min`.
 */
function conRugosidadMinima<T extends THREE.MeshStandardMaterial>(m: T, min: number) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
	roughnessFactor = max( roughnessFactor, ${min.toFixed(2)} );`);
  };
  m.customProgramCacheKey = () => `rugosidad-minima-${min}`;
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
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cilindro(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, lados = 16, r2 = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, lados), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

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

/** Une varias cajas y cilindros en una sola geometría (para instanciar una silla entera). */
function unir(partes: THREE.BufferGeometry[]) {
  const limpias = partes.map((p) => (p.index ? p.toNonIndexed() : p));
  for (const p of limpias) for (const k of Object.keys(p.attributes)) if (k !== "position" && k !== "normal") p.deleteAttribute(k);
  const g = mergeGeometries(limpias)!;
  partes.forEach((p) => p.dispose());
  return g;
}
const bx = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
const cy = (r: number, h: number, x: number, y: number, z: number, lados = 8, r2 = r) => {
  const g = new THREE.CylinderGeometry(r, r2, h, lados);
  g.translate(x, y + h / 2, z);
  return g;
};

/* ── Sillas ─────────────────────────────────────────────────────── */

/** Una silla entera, con el respaldo hacia +z (afuera de la mesa). */
function geometriaSilla(estilo: string): THREE.BufferGeometry {
  const patas = (r: number, alto: number, sep: number) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => cy(r, alto, sx * sep, 0, sz * sep, 6)));
  switch (estilo) {
    case "crossback":
      return unir([
        bx(0.42, 0.04, 0.42, 0, 0.45, 0),
        ...patas(0.018, 0.45, 0.18),
        bx(0.035, 0.5, 0.035, -0.18, 0.47, 0.19),
        bx(0.035, 0.5, 0.035, 0.18, 0.47, 0.19),
        bx(0.4, 0.05, 0.03, 0, 0.92, 0.19),
        bx(0.48, 0.025, 0.02, 0, 0.7, 0.19, 0, 0.75),
        bx(0.48, 0.025, 0.02, 0, 0.7, 0.19, 0, -0.75),
      ]);
    case "ghost":
      return unir([bx(0.42, 0.03, 0.42, 0, 0.45, 0), ...patas(0.02, 0.45, 0.18), bx(0.42, 0.48, 0.03, 0, 0.47, 0.2, -0.12)]);
    case "plegable":
      return unir([
        bx(0.42, 0.035, 0.4, 0, 0.45, 0),
        bx(0.025, 0.85, 0.025, -0.19, 0, 0.17, 0.1),
        bx(0.025, 0.85, 0.025, 0.19, 0, 0.17, 0.1),
        bx(0.025, 0.47, 0.025, -0.19, 0, -0.16, -0.18),
        bx(0.025, 0.47, 0.025, 0.19, 0, -0.16, -0.18),
        bx(0.4, 0.2, 0.025, 0, 0.66, 0.2),
      ]);
    default: {
      // Tiffany: patas finas, respaldo de varillas y un arco arriba.
      const varillas = [-0.12, -0.04, 0.04, 0.12].map((x) => cy(0.01, 0.42, x, 0.48, 0.19, 5));
      return unir([cy(0.21, 0.04, 0, 0.44, 0, 12), ...patas(0.015, 0.45, 0.16), cy(0.014, 0.5, -0.17, 0.45, 0.18, 5), cy(0.014, 0.5, 0.17, 0.45, 0.18, 5), bx(0.36, 0.04, 0.03, 0, 0.92, 0.19), ...varillas]);
    }
  }
}

function materialSilla(estilo: string) {
  switch (estilo) {
    case "crossback":
      return mate("#8b6a4c", { roughness: 0.6 });
    case "ghost":
      return new THREE.MeshPhysicalMaterial({ color: "#e9f1f4", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, depthWrite: false });
    case "plegable":
      return mate("#f3f1ec", { roughness: 0.5 });
    default:
      return mate("#c8a467", { roughness: 0.32, metalness: 0.65 });
  }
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

/** Una mata de flores sobre un punto: cabezas de colores y hojas. */
function flor(lote: Lote, base: THREE.Matrix4, x: number, y: number, z: number, variante: string, k: number, escala = 1) {
  const paleta = PALETAS[variante] ?? PALETAS.rosas;
  const col = paleta[k % paleta.length];
  const verde = () => [new THREE.IcosahedronGeometry(0.09, 0), mate("#5f7a48", { flatShading: true })] as [THREE.BufferGeometry, THREE.Material];
  lote.sumar("hoja", verde, en(base, x, y, z, k, [escala * 1.3, escala * 0.8, escala * 1.3]));
  if (variante === "lavanda") {
    lote.sumar(`lav-${col}`, () => [new THREE.ConeGeometry(0.025, 0.22, 5).translate(0, 0.11, 0), mate(col, { flatShading: true })], en(base, x, y + 0.06, z, k, escala));
    return;
  }
  if (variante === "girasoles") {
    lote.sumar("tallo", () => [new THREE.CylinderGeometry(0.008, 0.01, 0.5, 4).translate(0, 0.25, 0), mate("#5f7a48")], en(base, x, y, z, 0, escala), false);
    lote.sumar(`gir-${col}`, () => [new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).rotateX(1.1), mate(col, { flatShading: true })], en(base, x, y + 0.5 * escala, z, k, escala));
    lote.sumar("gir-centro", () => [new THREE.CylinderGeometry(0.04, 0.04, 0.03, 8).rotateX(1.1), mate("#5a3a1e")], en(base, x, y + 0.5 * escala + 0.01, z, k, escala));
    return;
  }
  const r = variante === "hortensias" ? 0.11 : 0.06;
  lote.sumar(`flor-${col}-${r}`, () => [new THREE.IcosahedronGeometry(r, variante === "hortensias" ? 1 : 0), mate(col, { flatShading: true, roughness: 0.9 })], en(base, x, y + 0.08 * escala, z, k, escala));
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
    lote.sumar("foquito", () => [new THREE.SphereGeometry(0.035, 6, 4), brillo("#ffd08a", 1.6)], en(id, p.x, p.y - 0.04, p.z), false);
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
  const lejos = lamina([[t.x0 - 150, t.y0 - 150], [t.x1 + 150, t.y0 - 150], [t.x1 + 150, t.y1 + 150], [t.x0 - 150, t.y1 + 150]], materialPiso("afuera"), -0.02);
  grupo.add(lejos);
  const lote0 = lamina([[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]], materialPiso("pasto"), 0);
  grupo.add(lote0);

  /* El salón: una losa con el piso elegido, un escalón arriba del pasto. */
  const losa = volumen(contorno, SALON_Y, [materialPiso(salon.piso ?? "porcelanato"), mate("#d9d4cb")]);
  grupo.add(losa);

  /* Paredes: altas, con ventanales o de lona; en "al aire libre", un borde bajo. */
  const muro = mate("#f3efe8", { roughness: 0.9 });
  const zocalo = mate("#d8d1c4");
  const vidrio = new THREE.MeshPhysicalMaterial({ color: "#cfe3ea", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
  const marco = mate("#2f2d2b", { roughness: 0.4, metalness: 0.5 });
  const lona = mate("#fbfaf6", { roughness: 1, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  const revoque = texturaReal("pared");
  /** Revoque real, con la textura repetida a escala de cada pared. */
  const muroDe = (L: number) => {
    if (!revoque) return muro;
    const rep = (t: THREE.Texture) => {
      const c = t.clone();
      c.userData = {};
      c.repeat.set(L / revoque.metros, ALTO_PARED / revoque.metros);
      return c;
    };
    return new THREE.MeshStandardMaterial({ map: rep(revoque.map), normalMap: rep(revoque.normal), normalScale: new THREE.Vector2(0.5, 0.5), color: "#f7f3ec", roughness: 0.95 });
  };
  for (const p of paredesConPuertas(salon)) {
    const g = new THREE.Group();
    const mx = (p.a[0] + p.b[0]) / 2;
    const mz = (p.a[1] + p.b[1]) / 2;
    g.position.set(mx, SALON_Y, mz);
    g.rotation.y = -Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]);
    const L = p.largo;
    if (abierto) {
      g.add(caja(L, 0.25, 0.2, zocalo));
    } else if (carpa) {
      g.add(caja(L, ALTO_PARED - 0.4, 0.03, lona));
    } else if (salon.ventanales) {
      g.add(caja(L, 0.5, 0.22, muro));
      g.add(caja(L, 0.3, 0.22, muro, 0, ALTO_PARED - 0.3));
      const panel = caja(L, ALTO_PARED - 0.8, 0.02, vidrio, 0, 0.5);
      panel.castShadow = false;
      g.add(panel);
      const n = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) g.add(caja(0.06, ALTO_PARED - 0.8, 0.08, marco, -L / 2 + (L * i) / n, 0.5));
    } else {
      g.add(caja(L, ALTO_PARED, 0.22, muroDe(L)));
      g.add(caja(L, 0.12, 0.24, zocalo));
    }
    grupo.add(g);
    paredes.push({ obj: g, nx: p.nx, nz: p.ny, x: mx, z: mz });
  }

  /* Puertas: marco y dintel en cada entrada (el dintel baja con la pared). */
  for (const pu of puertasDe(salon)) {
    if (abierto) break;
    const g = new THREE.Group();
    g.position.set(pu.x, SALON_Y, pu.y);
    if (!pu.horizontal) g.rotation.y = Math.PI / 2;
    const v = varianteDe(salon.elementos.find((x) => x.id === pu.id) ?? { clase: "entrada" });
    const conPuerta = v !== "abierta";
    // La pared baja hasta el alto de la puerta (cada diseño tiene el suyo).
    const alto = conPuerta ? altoPuerta(v) - SALON_Y : 2.5;
    if (!conPuerta) {
      g.add(caja(0.12, alto, 0.26, marco, -pu.ancho / 2, 0));
      g.add(caja(0.12, alto, 0.26, marco, pu.ancho / 2, 0));
    }
    if (!carpa) g.add(caja(pu.ancho + (conPuerta ? 0 : 0.24), ALTO_PARED - alto, 0.22, muroDe(pu.ancho), 0, alto));
    grupo.add(g);
    // La puerta mira hacia donde mire la pared más cercana.
    const pared = paredes.reduce((m, q) => (Math.hypot(q.x - pu.x, q.z - pu.y) < Math.hypot(m.x - pu.x, m.z - pu.y) ? q : m), paredes[0]);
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
  const cable = mate("#2b2823");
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
        lote.sumar("arana-aro", () => [new THREE.TorusGeometry(0.45, 0.025, 6, 20).rotateX(Math.PI / 2), mate("#c8a467", { metalness: 0.7, roughness: 0.3 })], en(id, x, altoLuz - 0.5, z));
        lote.sumar("arana-cadena", () => [new THREE.CylinderGeometry(0.01, 0.01, 0.8, 4), mate("#c8a467", { metalness: 0.7, roughness: 0.3 })], en(id, x, altoLuz - 0.1, z), false);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          lote.sumar("arana-cristal", () => [new THREE.OctahedronGeometry(0.05), brillo("#fff1d6", 1.2)], en(id, x + Math.cos(a) * 0.45, altoLuz - 0.62, z + Math.sin(a) * 0.45, a, [1, 1.8, 1]), false);
        }
      }
    }
  }
  // Puntos de luz del salón (la vista prende algunos de noche).
  for (let x = 3; x < salon.ancho; x += 6) for (let z = 3; z < salon.largo; z += 6) if (dentro([x, z], contorno)) focos.push({ x, y: altoLuz - 0.4, z, peso: luces === "velas" ? 0.6 : 1 });

  /* Cada pieza en su lugar, con una caja invisible para poder tocarla. */
  const puertas = new Map<string, Puerta>();
  const ctx: Ctx = { salon, op, lote, focos, contorno, abierto, puertas };
  const golpes = new THREE.Group();
  const alturas = new Map<string, number>();
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  for (const e of salon.elementos) {
    const y0 = ladoDe(e, salon, contorno) === "adentro" ? SALON_Y : 0;
    alturas.set(e.id, y0);
    armarPieza(ctx, grupo, e);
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
  const cable = mate("#2b2823");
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

  if (e.tipo === "mesa") {
    const alto = 0.76;
    const manteles = salon.manteles ?? "blanco";
    const mesaMadera = manteles === "madera" && e.clase === "redonda" ? modelo("mesa-redonda-madera") : null;
    if (mesaMadera) {
      // Mesa de madera real, al diámetro y la altura de esta mesa.
      lote.sumarModelo("mesa-redonda-madera", en(base, 0, 0, 0, 0, [w / mesaMadera.tam.x, alto / mesaMadera.tam.y, w / mesaMadera.tam.z]));
    } else if (manteles === "madera") {
      const tabla = materialPiso("madera", { roughness: 0.6 });
      const pata = mate("#5b4433", { roughness: 0.6 });
      if (e.clase === "redonda") g.add(cilindro(w / 2, 0.05, tabla, 0, alto - 0.05, 0, 32));
      else g.add(caja(w, 0.05, d, tabla, 0, alto - 0.05));
      const px = e.clase === "redonda" ? w * 0.3 : w / 2 - 0.08;
      const pz = e.clase === "redonda" ? w * 0.3 : d / 2 - 0.08;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(caja(0.06, alto - 0.05, 0.06, pata, sx * px, 0, sz * pz));
    } else {
      // Mantel hasta el piso: blanco liso o de lino real.
      const mantel = manteles === "lino" ? materialPiso("mantel", { color: "#f1ebe0", roughness: 1 }, { soloRelieve: true }) : mate("#fbfaf6", { roughness: 0.95 });
      if (e.clase === "redonda") {
        g.add(cilindro(w / 2, 0.03, mantel, 0, alto - 0.03, 0, 32));
        g.add(cilindro(w / 2 + 0.02, alto - 0.03, mantel, 0, 0, 0, 32, w / 2 + 0.08));
      } else {
        g.add(caja(w, 0.03, d, mantel, 0, alto - 0.03));
        g.add(caja(w - 0.02, alto - 0.03, d - 0.02, mantel));
      }
    }
    const n = op.ocupacion?.get(e.id) ?? 0;
    sillas(e).forEach(([x, z], i) => {
      const ang = haciaMesa(e, x, z);
      const rot = -ang - Math.PI / 2;
      const real = MODELO_SILLA[estilo];
      if (!(real && lote.sumarModelo(real, en(base, x, 0, z, rot)))) lote.sumar(`silla-${estilo}`, () => [geometriaSilla(estilo), materialSilla(estilo)], en(base, x, 0, z, rot));
      if (i < n) lote.sumar("cojin", cojin, en(base, x, 0.47, z, rot));
      // Plato y copa delante de cada silla, sobre el mantel.
      const px = x + Math.cos(ang) * 0.32;
      const pz = z + Math.sin(ang) * 0.32;
      lote.sumar("plato", () => [new THREE.CylinderGeometry(0.13, 0.11, 0.015, 16), mate("#ffffff", { roughness: 0.3 })], en(base, px, alto + 0.008, pz), false);
      lote.sumar("copa", () => [new THREE.CylinderGeometry(0.035, 0.02, 0.16, 8), new THREE.MeshPhysicalMaterial({ color: "#eef5f7", roughness: 0.05, transparent: true, opacity: 0.45 })], en(base, px + Math.cos(ang + 1.2) * 0.17, alto + 0.08, pz + Math.sin(ang + 1.2) * 0.17), false);
    });
    // Centro de mesa.
    if (Math.min(w, d) >= 0.85) {
      const cuantos = e.clase === "redonda" ? 1 : Math.max(1, Math.round(Math.max(w, d) / 2));
      const puntos: [number, number][] =
        e.clase === "redonda" ? [[0, 0]] : Array.from({ length: cuantos }, (_, i): [number, number] => (w >= d ? [-w / 2 + (w / cuantos) * (i + 0.5), 0] : [0, -d / 2 + (d / cuantos) * (i + 0.5)]));
      for (const [cx, cz] of puntos) {
        if (centros === "bajos") {
          for (let k = 0; k < 7; k++) flor(lote, base, cx + Math.cos(k) * 0.1 * (k % 3), alto + 0.02, cz + Math.sin(k) * 0.1 * (k % 3), e.principal ? "blancas" : "rosas", k, 1.1);
        } else if (centros === "altos") {
          lote.sumar("pie-alto", () => [new THREE.CylinderGeometry(0.015, 0.08, 0.7, 8), mate("#c8a467", { metalness: 0.7, roughness: 0.3 })], en(base, cx, alto + 0.35, cz), true);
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
            lote.sumar(`vela-${k}`, () => [new THREE.CylinderGeometry(0.03, 0.03, alto2, 10).translate(0, alto2 / 2, 0), mate("#f6efe0")], en(base, hx, alto, cz), false);
            lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, hx, alto + alto2 + 0.02, cz), false);
          }
          focos.push({ x: e.x, y: y0 + 1.2, z: e.y, peso: 0.35 });
        }
      }
    }
    return;
  }

  if (e.tipo === "zona") {
    g.add(lamina(afuera, materialPiso(pisoDeZona(e)), 0.015));
    if (e.clase === "exterior") {
      const v = varianteDe(e);
      if (v !== "sin") for (const a of arbolesDe(e)) if (dentro([a.x, a.y], afuera)) arbol(lote, base, a.x, a.y, v === "palmeras" ? "palmera" : v === "olivos" ? "olivo" : "copa", a.r);
    } else if (e.clase === "galeria") {
      const madera = mate("#a88462", { roughness: 0.7 });
      const h = 2.6;
      const pilares = puntosEnBorde(afuera.map(([x, y]) => [x * 0.94, y * 0.94]) as [number, number][], 3);
      for (const [x, z] of pilares) g.add(caja(0.18, h, 0.18, madera, x, 0, z));
      const tipo = e.techo ?? "pergola";
      if (tipo === "cubierta") g.add(volumen(afuera, 0.14, mate("#8a7a6a"), h));
      else if (tipo === "lona") {
        const vela = new THREE.Mesh(new THREE.ShapeGeometry(figura([[-w / 2, -d / 2], [w / 2, -d / 2 + d * 0.3], [0, d / 2]])), mate("#fbfaf6", { side: THREE.DoubleSide, roughness: 1 }));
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
      const mat = v === "led" ? materialPiso("pista-led", { emissive: marca, emissiveIntensity: 0.6 }) : materialPiso(v === "madera" ? "madera" : v === "marmol" ? "marmol" : "damero", { roughness: v === "damero" ? 0.22 : 0.4 }, { dibujada: v === "damero" });
      if (v === "led") mat.userData.brillo = 0.6;
      g.add(volumen(afuera, 0.05, [mat, mate("#3a3632")]));
      break;
    }
    case "escenario": {
      const alto = 0.6;
      g.add(volumen(afuera, alto, [mate("#5d4b3d"), mate("#3e322a")]));
      // Escalones al frente (del lado curvo o del lado +z).
      for (let k = 0; k < 2; k++) g.add(caja(1.4, alto - (k + 1) * 0.2, 0.3, mate("#5d4b3d"), 0, 0, d / 2 + (forma === "semicirculo" ? d / 2 : 0) + 0.15 + k * 0.3));
      for (const sx of [-1, 1]) g.add(caja(0.45, 1.1, 0.4, mate("#1e1d1c"), sx * (w / 2 - 0.4), alto, -d / 2 + 0.4));
      produccion(lote, g, base, varianteDe(e), w, d, alto, marca, focos, e);
      break;
    }
    case "dj": {
      g.add(caja(w, 1.05, d, mate("#1f1e1d", { roughness: 0.5 })));
      const frente = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 0.6), brillo(`#${marca.getHexString()}`, 0.5));
      frente.position.set(0, 0.55, d / 2 + 0.005);
      g.add(frente);
      g.add(caja(w * 0.6, 0.04, d * 0.4, mate("#3a3836"), 0, 1.05));
      for (const sx of [-1, 1]) g.add(caja(0.5, 1.6, 0.45, mate("#141414"), sx * (w / 2 + 0.35), 0, 0));
      focos.push({ x: e.x, y: y0 + 1.5, z: e.y, peso: 0.5 });
      if (varianteDe(e) === "truss") produccion(lote, g, base, "truss", w + 1.4, d, 0, marca, focos, e);
      break;
    }
    case "barra": {
      g.add(volumen(afuera, 1.05, mate("#6e5444", { roughness: 0.6 }), 0, hueco ? [hueco] : []));
      g.add(volumen(afuera.map(([x, y]) => [x * 1.02, y * 1.02]), 0.05, mate("#efece6", { roughness: 0.2 }), 1.05, hueco ? [hueco.map(([x, y]) => [x * 0.98, y * 0.98])] : []));
      // Banquetas reales del lado de los invitados y botellas de verdad atrás.
      if (forma === "rect" && modelo("banqueta-barra")) {
        const n = Math.max(1, Math.floor((w - 0.3) / 0.65));
        for (let i = 0; i < n; i++) lote.sumarModelo("banqueta-barra", en(base, -((n - 1) * 0.65) / 2 + i * 0.65, 0, d / 2 + 0.38));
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
      g.add(volumen(afuera, 0.78, mate("#fbfaf6", { roughness: 0.95 })));
      [0.3, 0.23, 0.16].forEach((r, i) => g.add(cilindro(r, 0.16, mate("#f6ebe4"), 0, 0.78 + i * 0.16, 0, 20)));
      for (const sx of [-1, 1]) {
        g.add(cilindro(0.015, 0.3, mate("#c8a467", { metalness: 0.7, roughness: 0.3 }), sx * w * 0.3, 0.78, 0, 6));
        g.add(cilindro(0.16, 0.02, mate("#ffffff"), sx * w * 0.3, 1.08, 0, 16));
        for (let k = 0; k < 5; k++) lote.sumar("cupcake", () => [new THREE.SphereGeometry(0.035, 8, 6), mate(["#e9a6b1", "#f2d0a4", "#c9e0c2"][k % 3])], en(base, sx * w * 0.3 + Math.cos(k * 1.26) * 0.09, 1.12, Math.sin(k * 1.26) * 0.09), false);
      }
      break;
    }
    case "columna": {
      const r = Math.min(w, d) / 2;
      const alto = abierto ? 2.6 : ALTO_PARED;
      g.add(forma === "rect" && Math.abs(w - d) > 0.05 ? caja(w, alto, d, mate("#efebe4")) : cilindro(r * 0.8, alto, mate("#efebe4"), 0, 0, 0, 16));
      g.add(caja(w, 0.12, d, mate("#e1dbd1")));
      g.add(caja(w, 0.14, d, mate("#e1dbd1"), 0, alto - 0.14));
      break;
    }
    case "bano":
    case "cocina": {
      g.add(volumen(afuera, 2.4, mate(e.clase === "bano" ? "#e4e8e7" : "#e8e2d8", { roughness: 0.9 })));
      g.add(caja(0.9, 2.05, 0.04, mate("#8b7a69"), 0, 0, d / 2 + 0.01));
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
      const puerta = armarPuerta(v, L, dentro([lado.x, lado.z], contorno) ? -1 : 1);
      if (puerta) {
        puerta.grupo.traverse((o) => (o.userData.id = e.id));
        g.add(puerta.grupo);
        // Como quedó elegida: cerrada, entreabierta o abierta (con su forma, si es telón).
        puerta.abrir(APERTURA[e.estado ?? "cerrada"] ?? 0, e.animacion ?? (puerta.cortina ? "costados" : "gala"));
        ctx.puertas.set(e.id, puerta);
      }
      // Felpudo y dos topiarios a los lados, del lado de afuera.
      g.add(caja(Math.max(w, d) * 0.8, 0.02, 0.6, mate("#6b5d4f", { roughness: 1 }), 0, 0, 0));
      const prueba = new THREE.Vector3(0, 0, 0.8).applyMatrix4(base);
      const fuera = dentro([prueba.x, prueba.z], contorno) ? -0.75 : 0.75;
      for (const sx of [-1, 1]) arbol(lote, base, sx * (Math.max(w, d) / 2 + 0.2), fuera, "topiario", 0.35);
      break;
    }
    case "alfombra": {
      const tono = marca.clone().lerp(new THREE.Color("#ffffff"), 0.45);
      g.add(caja(w, 0.015, d, mate(tono, { roughness: 1 })));
      break;
    }
    case "pileta": {
      const k = Math.max(0.5, 1 - 0.6 / Math.min(w, d));
      const agua: Pt[] = afuera.map(([x, y]) => [x * (1 - 0.6 / w), y * k]);
      g.add(volumen(afuera, 0.1, mate("#eeebe4", { roughness: 0.8 }), 0, [agua]));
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
  const tronco = () => [new THREE.CylinderGeometry(0.07, 0.11, 1, 6).translate(0, 0.5, 0), mate("#7d5e44", { flatShading: true })] as [THREE.BufferGeometry, THREE.Material];
  const s = r / 0.7;
  switch (tipo) {
    case "palmera": {
      lote.sumar("palma-tronco", () => [new THREE.CylinderGeometry(0.08, 0.13, 1, 7).translate(0, 0.5, 0), mate("#8a7258", { flatShading: true })], en(base, x, 0, z, 0, [1, 3.6 * s, 1]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const hoja = en(base, x, 3.6 * s, z, a).multiply(new THREE.Matrix4().makeRotationX(1.0));
        lote.sumar("palma-hoja", () => [new THREE.ConeGeometry(0.22, 1.6, 4).scale(1, 1, 0.25).translate(0, 0.8, 0), mate("#5f8248", { flatShading: true, side: THREE.DoubleSide })], hoja.multiply(new THREE.Matrix4().makeScale(s, s, s)));
      }
      return;
    }
    case "cipres":
      lote.sumar("cipres", () => [new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0), mate("#3f5a3c", { flatShading: true })], en(base, x, 0, z, 0, [r, r * 6, r]));
      return;
    case "topiario":
    case "maceta":
      lote.sumar("maceta", () => [new THREE.CylinderGeometry(0.22, 0.16, 0.4, 10).translate(0, 0.2, 0), mate("#b7876a", { roughness: 0.9 })], en(base, x, 0, z, 0, s));
      if (tipo === "topiario") {
        lote.sumar("tronquito", () => [new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5).translate(0, 0.3, 0), mate("#7d5e44")], en(base, x, 0.35 * s, z, 0, s), false);
        lote.sumar("bola", () => [new THREE.IcosahedronGeometry(0.3, 1), mate("#58784a", { flatShading: true })], en(base, x, 1.1 * s, z, 0, s));
      } else {
        for (let k = 0; k < 4; k++) lote.sumar("mata", () => [new THREE.IcosahedronGeometry(0.2, 0), mate("#5f8248", { flatShading: true })], en(base, x + Math.cos(k * 1.6) * 0.1 * s, 0.5 * s + (k % 2) * 0.1, z + Math.sin(k * 1.6) * 0.1 * s, k, s));
      }
      return;
    default: {
      const olivo = tipo === "olivo";
      lote.sumar("tronco", tronco, en(base, x, 0, z, 0, [s, (olivo ? 1.3 : 1.8) * s, s]));
      const verde = olivo ? "#8c9a76" : "#6f9058";
      for (let k = 0; k < 4; k++) {
        const ox = Math.cos(k * 1.9) * r * 0.45;
        const oz = Math.sin(k * 1.9) * r * 0.45;
        lote.sumar(`copa-${verde}`, () => [new THREE.IcosahedronGeometry(1, 0), mate(verde, { flatShading: true })], en(base, x + ox, (olivo ? 1.5 : 2.1) * s + (k % 2) * r * 0.35, z + oz, k, r * (k ? 0.7 : 0.9)));
      }
    }
  }
}

/* ── Luces de las zonas ───────────────────────────────────────── */

function lucesZona(lote: Lote, g: THREE.Group, base: THREE.Matrix4, e: Elemento, borde: Pt[], focos: Foco[], cable: THREE.Material) {
  if (!e.luces || e.luces === "ninguna") return;
  const poste = () => [new THREE.CylinderGeometry(0.04, 0.05, 1, 6).translate(0, 0.5, 0), mate("#2b2823", { roughness: 0.5 })] as [THREE.BufferGeometry, THREE.Material];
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
      const pata = mate("#6d5440", { roughness: 0.7 });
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
      const negro = mate("#262321", { roughness: 0.45, metalness: 0.4 });
      if (v === "velas") {
        for (let k = 0; k < 5; k++) {
          const alto = 0.15 + (k % 3) * 0.12;
          const x = Math.cos(k * 1.26) * r * 0.5;
          const z = Math.sin(k * 1.26) * r * 0.5;
          lote.sumar(`velapiso-${k % 3}`, () => [new THREE.CylinderGeometry(0.05, 0.05, alto, 10).translate(0, alto / 2, 0), mate("#f6efe0")], en(base, x, 0, z), false);
          lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, x, alto + 0.02, z), false);
        }
      } else if (v === "antorcha") {
        g.add(cilindro(0.03, 1.6, mate("#9b7d55"), 0, 0, 0, 6));
        const llama = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 7), brillo("#ff9a3c", 2.4));
        llama.position.y = 1.72;
        g.add(llama);
      } else if (v === "candelabro") {
        g.add(cilindro(0.02, 1.3, mate("#c8a467", { metalness: 0.7, roughness: 0.3 }), 0, 0, 0, 6));
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const x = Math.cos(a) * 0.18;
          const z = Math.sin(a) * 0.18;
          lote.sumar("vela-cand", () => [new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8).translate(0, 0.08, 0), mate("#f6efe0")], en(base, x, 1.3, z), false);
          lote.sumar("llama", () => [new THREE.ConeGeometry(0.012, 0.04, 6), brillo("#ffb85c", 2)], en(base, x, 1.48, z), false);
        }
      } else {
        g.add(cilindro(0.04, 2.1, negro, 0, 0, 0, 8));
        const farol = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), brillo("#ffd08a", 1.5));
        farol.position.y = 2.25;
        g.add(farol);
        g.add(caja(0.3, 0.05, 0.3, negro, 0, 2.41));
      }
      focos.push({ x: e.x, y: 1.6, z: e.y, peso: 0.5 });
      return;
    }
    case "arco": {
      const madera = mate("#a88462", { roughness: 0.7 });
      const alto = 2.4;
      if (v === "circular") {
        const aro = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.04, 8, 40), mate("#c8a467", { metalness: 0.7, roughness: 0.3 }));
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
          const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.8, alto * 0.9), mate("#fbfaf6", { side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
          tela.position.set(-w / 2 + 0.45, alto * 0.55, 0.08);
          g.add(tela);
        } else {
          const arco = new THREE.Mesh(new THREE.TorusGeometry(w / 2 - 0.06, 0.06, 6, 24, Math.PI), madera);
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

const metalTruss = () => mate("#c9ccd1", { metalness: 0.8, roughness: 0.35 });

/** Un caño de `a` a `b` (en coordenadas de la pieza), instanciado. */
function cano(lote: Lote, base: THREE.Matrix4, clave: string, radio: number, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const largo = dir.length();
  if (largo < 1e-4) return;
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize());
  lote.sumar(clave, () => [new THREE.CylinderGeometry(radio, radio, 1, 6).translate(0, 0.5, 0), metalTruss()], base.clone().multiply(new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, largo, 1))));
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
      lote.sumar("robotica", () => [new THREE.CylinderGeometry(0.12, 0.16, 0.32, 10), mate("#1b1b1d", { roughness: 0.5 })], en(base, x, H - 0.36, atras + 0.25), true);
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
    g.add(caja(pw + 0.2, 0.3, 0.3, mate("#1b1b1d"), 0, alto, atras));
    g.add(caja(pw + 0.2, 2.6, 0.12, mate("#1b1b1d"), 0, alto + 0.3, atras - 0.02));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(pw, 2.4), new THREE.MeshStandardMaterial({ map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 }));
    panel.material.userData.brillo = 0.9;
    panel.position.set(0, alto + 0.3 + 1.3, atras + 0.05);
    g.add(panel);
    focos.push({ x: e.x, y: alto + 2, z: e.y, peso: 0.8 });
  }
}

/** Living: sofá, sillones y mesa ratona reales sobre una alfombra de terciopelo. */
function living(lote: Lote, g: THREE.Group, base: THREE.Matrix4, v: string, w: number, d: number) {
  g.add(caja(w, 0.012, d, materialPiso("terciopelo", { color: "#cbbfb1", roughness: 1 }, { soloRelieve: true })));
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
    const tela = mate("#cfc6ba", { roughness: 1 });
    g.add(caja(Math.min(2, w * 0.6), 0.75, 0.85, tela, 0, 0, d / 2 - 0.5));
  }
  if (v === "moderno" && modelo("planta-maceta")) lote.sumarModelo("planta-maceta", en(base, w / 2 - 0.4, 0.012, d / 2 - 0.4));
}

/** Mesa alta de cóctel: pie, columna y tapa; con funda elástica blanca o de madera. */
function mesaAlta(lote: Lote, g: THREE.Group, base: THREE.Matrix4, v: string, r: number) {
  const H = 1.1;
  if (v === "madera") {
    const negro = mate("#1f1e1d", { roughness: 0.5, metalness: 0.4 });
    g.add(cilindro(0.28, 0.03, negro, 0, 0, 0, 24));
    g.add(cilindro(0.035, H - 0.08, negro, 0, 0.03, 0, 12));
    g.add(cilindro(r, 0.05, materialPiso("madera", { roughness: 0.55 }), 0, H - 0.05, 0, 32));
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
    const funda = new THREE.Mesh(new THREE.LatheGeometry(perfil, 36), mate("#fbfaf6", { roughness: 0.85 }));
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
  const lateral = mate("#ece7df", { roughness: 0.8 });
  for (let i = 0; i < n; i++) {
    const z = d / 2 - huella * (i + 0.5);
    const alto = alzada * (i + 1);
    g.add(caja(w, alto - 0.03, huella, lateral, 0, 0, z));
    g.add(caja(w + 0.02, 0.03, huella + 0.02, mat, 0, alto - 0.03, z));
  }
  const oro = mate("#c8a467", { metalness: 0.7, roughness: 0.3 });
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
    t.add("madera");
  }
  if (hayMesas && salon.manteles === "lino") t.add("mantel");
  const centro: Record<string, string> = { florero: "florero-1", candelabros: "candelabro", faroles: "faroles-velas" };
  if (hayMesas && centro[salon.centros ?? ""]) m.add(centro[salon.centros!]);
  const arana: Record<string, string> = { aranas: "arana-1", "aranas-velas": "arana-3", "faroles-colgantes": "arana-faroles" };
  if (arana[salon.luces ?? ""]) m.add(arana[salon.luces!]);
  for (const e of salon.elementos) {
    const v = varianteDe(e);
    if (e.tipo === "zona") t.add(pisoDeZona(e));
    if (e.clase === "pista") t.add(v === "madera" ? "madera" : v === "marmol" ? "marmol" : "damero");
    if (e.clase === "barra") ["banqueta-barra", "botellas"].forEach((x) => m.add(x));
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
