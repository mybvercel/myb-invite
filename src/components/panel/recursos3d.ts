import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/**
 * Los modelos y texturas reales del salón 3D (Poly Haven, CC0; y tres de
 * Amazon Berkeley Objects, CC BY 4.0: ver public/salon3d/CREDITOS.txt).
 *
 * Están en /salon3d, comprimidos (meshopt + WebP, ~170 KB por modelo). Se
 * bajan sólo los que el plano usa, una vez por visita, y quedan guardados:
 * rearmar la escena no los vuelve a bajar ni a subir a la placa de video.
 *
 * Cada modelo queda "normalizado": apoyado en el piso (y = 0), centrado, y
 * mirando hacia −z (en las sillas, el respaldo queda del lado de afuera).
 */

const BASE = "/salon3d";

/** Giro para que el frente quede hacia −z (los de Poly Haven miran a +z). */
const GIROS: Record<string, number> = {
  "silla-comedor": Math.PI,
  "silla-pintada": Math.PI,
  "silla-pintada-2": Math.PI,
  "silla-tapizada": Math.PI,
  "silla-plegable": Math.PI,
  "banqueta-barra": Math.PI,
  sofa: Math.PI,
  "sofa-2": Math.PI,
  "sillon-lounge": Math.PI,
  "sillon-moderno": Math.PI,
  pizarron: Math.PI,
  espejo: Math.PI,
};

/** Cuánto mide de verdad cada textura (metros que cubre una repetición). */
const METROS_TEXTURA: Record<string, number> = {
  porcelanato: 2.4,
  madera: 2,
  espiga: 1.6,
  marmol: 2,
  terrazo: 1.6,
  cemento: 3,
  damero: 1.6,
  pasto: 3,
  deck: 2,
  laja: 2.4,
  adoquin: 1.6,
  ladrillo: 2,
  grava: 1.6,
  arena: 3,
  pared: 3,
  mantel: 0.45,
  terciopelo: 0.8,
  pileta: 1.2,
  pista: 2,
  roble: 1.2,
  nogal: 1.2,
};

/** Las que traen oclusión (las juntas de las baldosas se oscurecen de verdad). */
const CON_AO = new Set(["porcelanato", "marmol", "damero", "pista"]);

/** Las que vienen giradas en la foto: el porcelanato está fotografiado en diagonal. */
const GIRO_TEXTURA: Record<string, number> = { porcelanato: Math.PI / 4 };

export type Parte = { geo: THREE.BufferGeometry; mat: THREE.Material };
export type Modelo = { partes: Parte[]; tam: THREE.Vector3 };
export type TexturaReal = { map: THREE.Texture; normal: THREE.Texture; rugosidad: THREE.Texture; ao: THREE.Texture | null; metros: number };

const modelos = new Map<string, Modelo>();
const texturas = new Map<string, TexturaReal>();
const enCamino = new Map<string, Promise<void>>();
const fallidos = new Set<string>();
let cargador: GLTFLoader | null = null;

/** Lo compartido no se libera al rearmar la escena (vaciar lo saltea). */
const compartir = <T extends { userData: Record<string, unknown> }>(x: T) => {
  x.userData.compartido = true;
  return x;
};

/** Los atributos comprimidos (enteros normalizados) pasan a float: así se pueden mover y escalar sin romperse. */
function aFloat(geo: THREE.BufferGeometry) {
  for (const nombre of Object.keys(geo.attributes)) {
    const a = geo.getAttribute(nombre) as THREE.BufferAttribute;
    if (a.array instanceof Float32Array && !a.normalized) continue;
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
    geo.setAttribute(nombre, new THREE.BufferAttribute(f, a.itemSize));
  }
  return geo;
}

async function bajarModelo(nombre: string) {
  cargador ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await cargador.loadAsync(`${BASE}/modelos/${nombre}.glb`);
  const raiz = gltf.scene;
  raiz.updateMatrixWorld(true);
  const partes: Parte[] = [];
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = aFloat(m.geometry.clone()).applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv", "tangent", "color"].includes(k)) geo.deleteAttribute(k);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const s = mat as THREE.MeshStandardMaterial;
      // Lo que brilla en el modelo (llamas, lamparitas): la vista lo prende de noche.
      if (s.emissiveMap || (s.emissive && s.emissive.getHex() !== 0)) {
        // Si el brillo viene sólo en la imagen, el color tiene que ser blanco para que se vea.
        if (s.emissiveMap && s.emissive.getHex() === 0) s.emissive.setHex(0xffffff);
        s.userData.brillo = 1;
      }
      for (const t of [s.map, s.normalMap, s.roughnessMap, s.metalnessMap, s.emissiveMap, s.aoMap, s.alphaMap]) if (t) compartir(t);
      // Hojas y caladas con transparencia recortada: sin bordes sucios.
      if (s.alphaTest > 0 || s.transparent) s.side = THREE.DoubleSide;
      compartir(s);
    }
    partes.push({ geo: compartir(geo), mat: mats[0] });
  });
  // Apoyado en el piso, centrado y mirando hacia −z.
  const caja = new THREE.Box3();
  for (const p of partes) {
    p.geo.computeBoundingBox();
    caja.union(p.geo.boundingBox!);
  }
  const centro = caja.getCenter(new THREE.Vector3());
  const giro = GIROS[nombre] ?? 0;
  for (const p of partes) {
    p.geo.translate(-centro.x, -caja.min.y, -centro.z);
    if (giro) p.geo.rotateY(giro);
    p.geo.computeBoundingBox();
    p.geo.computeBoundingSphere();
  }
  modelos.set(nombre, { partes, tam: caja.getSize(new THREE.Vector3()) });
}

async function bajarTextura(nombre: string) {
  const l = new THREE.TextureLoader();
  const claves = ["color", "normal", "rugosidad", ...(CON_AO.has(nombre) ? ["ao"] : [])];
  const [map, normal, rugosidad, ao] = await Promise.all(claves.map((k) => l.loadAsync(`${BASE}/texturas/${nombre}_${k}.webp`)));
  const metros = METROS_TEXTURA[nombre] ?? 2;
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normal, rugosidad, ao]) {
    if (!t) continue;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // La máxima que tenga la placa (three la limita): sin borroneo ni brillo que titila en los pisos lejanos.
    t.anisotropy = 16;
    t.repeat.set(1 / metros, 1 / metros);
    t.rotation = GIRO_TEXTURA[nombre] ?? 0;
    compartir(t);
  }
  texturas.set(nombre, { map, normal, rugosidad, ao: ao ?? null, metros });
}

/** Baja lo que falte (modelos y texturas). Lo que no se pudo bajar queda con el dibujo por código. */
export function cargar(lista: { modelos?: string[]; texturas?: string[] }): Promise<boolean> {
  const tareas: Promise<void>[] = [];
  const pedir = (clave: string, hacer: () => Promise<void>) => {
    if (fallidos.has(clave)) return;
    let p = enCamino.get(clave);
    if (!p) {
      p = hacer().catch(() => {
        fallidos.add(clave);
      });
      enCamino.set(clave, p);
    }
    tareas.push(p);
  };
  for (const m of lista.modelos ?? []) if (!modelos.has(m)) pedir(`m:${m}`, () => bajarModelo(m));
  for (const t of lista.texturas ?? []) if (!texturas.has(t)) pedir(`t:${t}`, () => bajarTextura(t));
  return tareas.length ? Promise.all(tareas).then(() => true) : Promise.resolve(false);
}

export const modelo = (nombre: string) => modelos.get(nombre) ?? null;
export const texturaReal = (nombre: string) => texturas.get(nombre) ?? null;
