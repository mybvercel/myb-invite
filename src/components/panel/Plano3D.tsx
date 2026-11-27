"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { pisoDeZona, type Elemento, type Piso, type Salon } from "@/panel/tipos";
import { arbolesDe, sillas } from "./Muebles";

/**
 * El salón en 3D low-poly, como una maqueta vista desde arriba: paredes bajas
 * cortadas (para ver adentro), pisos con su material, mesas con sus sillas y
 * las estructuras como volúmenes simples. Es sólo para mirar: se edita en 2D.
 *
 * Se carga aparte (three.js pesa) y dibuja sólo cuando algo cambia: la cámara
 * se mueve o el plano cambia. Al cerrarse libera todo de la placa de video.
 */

type Props = { salon: Salon; ocupacion?: Map<string, number> };
type Camara = "arriba" | "perspectiva";

/** Lee un color de la hoja de estilos (sirve con oklch, var(), lo que sea). */
function colorCss(el: HTMLElement, variable: string, respaldo: string) {
  const prueba = document.createElement("span");
  prueba.style.color = `var(${variable}, ${respaldo})`;
  el.appendChild(prueba);
  const leido = getComputedStyle(prueba).color;
  prueba.remove();
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return new THREE.Color(respaldo);
  c.fillStyle = respaldo;
  c.fillStyle = leido;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return new THREE.Color(r / 255, g / 255, b / 255);
}

/** Color de base y de juntas de cada piso, en tonos apagados. */
const TONOS: Record<Piso, [string, string]> = {
  porcelanato: ["#ebe7e0", "#d6d0c6"],
  madera: ["#c9a47c", "#a9845e"],
  marmol: ["#f1efeb", "#cfcac2"],
  cemento: ["#c9c7c2", "#b0ada7"],
  damero: ["#eeebe5", "#3b3a38"],
  pasto: ["#9fb98a", "#87a372"],
  deck: ["#b48a62", "#8f6b48"],
  laja: ["#c8c0b2", "#a89f90"],
  adoquin: ["#a7a097", "#8a837a"],
  grava: ["#d3ccc0", "#a69f93"],
};

/** Una textura de piso dibujada en un lienzo: un mosaico de `metros` de lado. */
function texturaPiso(piso: Piso): { tex: THREE.CanvasTexture; metros: number } {
  const px = 256;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = px;
  const c = lienzo.getContext("2d")!;
  const [base, junta] = TONOS[piso];
  c.fillStyle = base;
  c.fillRect(0, 0, px, px);
  c.strokeStyle = junta;
  c.fillStyle = junta;
  c.lineWidth = 2;
  const linea = (x1: number, y1: number, x2: number, y2: number) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  // Un generador fijo: el mismo piso se ve igual cada vez.
  let s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let metros = 1;
  switch (piso) {
    case "porcelanato":
    case "marmol":
      metros = piso === "marmol" ? 1.2 : 1;
      linea(0, 0, px, 0);
      linea(0, 0, 0, px);
      if (piso === "marmol") {
        c.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(azar() * px, azar() * px);
          c.bezierCurveTo(azar() * px, azar() * px, azar() * px, azar() * px, azar() * px, azar() * px);
          c.stroke();
        }
      }
      break;
    case "madera":
    case "deck":
      metros = piso === "deck" ? 1.8 : 1.2;
      for (let f = 0; f < 4; f++) {
        const y = (f * px) / 4;
        linea(0, y, px, y);
        const corte = ((f * 0.37) % 1) * px;
        linea(corte, y, corte, y + px / 4);
        c.globalAlpha = 0.25;
        c.fillRect(0, y + px / 8, px, 1);
        c.globalAlpha = 1;
      }
      break;
    case "cemento":
      metros = 2;
      linea(0, 0, px, 0);
      linea(0, 0, 0, px);
      for (let i = 0; i < 160; i++) c.fillRect(azar() * px, azar() * px, 1.5, 1.5);
      break;
    case "damero":
      c.fillRect(0, 0, px / 2, px / 2);
      c.fillRect(px / 2, px / 2, px / 2, px / 2);
      break;
    case "pasto":
      metros = 0.5;
      for (let i = 0; i < 70; i++) {
        const x = azar() * px;
        const y = azar() * px;
        linea(x, y, x + (azar() - 0.5) * 8, y - 10);
      }
      break;
    case "laja":
      metros = 0.8;
      linea(0, 0, px, 0);
      linea(0, px / 2, px, px / 2);
      linea(0, px / 2, 0, px);
      linea(px / 2, 0, px / 2, px / 2);
      break;
    case "adoquin":
      metros = 0.4;
      linea(0, 0, px, 0);
      linea(0, px / 2, px, px / 2);
      linea(0, 0, 0, px / 2);
      linea(px / 2, px / 2, px / 2, px);
      break;
    case "grava":
      metros = 0.3;
      for (let i = 0; i < 40; i++) {
        c.beginPath();
        c.arc(azar() * px, azar() * px, 3 + azar() * 4, 0, Math.PI * 2);
        c.fill();
      }
      break;
  }
  const tex = new THREE.CanvasTexture(lienzo);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, metros };
}

/** Alto de cada estructura, en metros. */
const ALTO: Partial<Record<Elemento["clase"], number>> = {
  pista: 0.03,
  escenario: 0.45,
  dj: 1.0,
  barra: 1.1,
  dulce: 0.78,
  columna: 3.0,
  bano: 2.4,
  cocina: 2.4,
  entrada: 0.02,
  alfombra: 0.015,
  estructura: 0.9,
};

export function Plano3D({ salon, ocupacion }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const motor = useRef<{
    renderer: THREE.WebGLRenderer;
    escena: THREE.Scene;
    camara: THREE.PerspectiveCamera;
    controles: OrbitControls;
    contenido: THREE.Group;
    dibujar: () => void;
  } | null>(null);
  const [camara, setCamara] = useState<Camara>("perspectiva");
  // Sin WebGL (navegador viejo o placa apagada) se avisa en vez de romper.
  const [error, setError] = useState(() => !document.createElement("canvas").getContext("webgl2"));

  /* Arranca el motor una vez: renderer, luces, cámara y controles. */
  useEffect(() => {
    const el = caja.current;
    if (!el || error) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    } catch {
      queueMicrotask(() => setError(true));
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const escena = new THREE.Scene();
    escena.background = colorCss(el, "--fondo", "#f6f4f0");

    const camara = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    const controles = new OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true;
    controles.maxPolarAngle = Math.PI / 2.15;
    controles.minDistance = 4;
    controles.maxDistance = 160;

    escena.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0005;
    escena.add(sol, sol.target);

    const contenido = new THREE.Group();
    escena.add(contenido);

    let pedido = 0;
    const dibujar = () => {
      if (pedido) return;
      pedido = requestAnimationFrame(() => {
        pedido = 0;
        // El amortiguado necesita unos cuadros más hasta que la cámara se quede quieta.
        if (controles.update()) dibujar();
        renderer.render(escena, camara);
      });
    };
    controles.addEventListener("change", dibujar);

    const medir = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camara.aspect = w / Math.max(1, h);
      camara.updateProjectionMatrix();
      dibujar();
    };
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    medir();

    motor.current = { renderer, escena, camara, controles, contenido, dibujar };
    (escena.userData as { sol: THREE.DirectionalLight }).sol = sol;

    return () => {
      cancelAnimationFrame(pedido);
      obs.disconnect();
      controles.dispose();
      vaciar(contenido);
      renderer.dispose();
      renderer.domElement.remove();
      motor.current = null;
    };
  }, [error]);

  /* Arma la maqueta cada vez que cambia el plano. */
  useEffect(() => {
    const m = motor.current;
    const el = caja.current;
    if (!m || !el) return;
    vaciar(m.contenido);
    construir(m.contenido, salon, ocupacion, {
      marca: colorCss(el, "--marca", "#7a5c48"),
      tinta: colorCss(el, "--tinta", "#2b2925"),
    });
    const sol = (m.escena.userData as { sol: THREE.DirectionalLight }).sol;
    const lado = Math.max(salon.ancho, salon.largo);
    sol.position.set(salon.ancho * 0.2, lado * 1.4, salon.largo * 0.1);
    sol.target.position.set(salon.ancho / 2, 0, salon.largo / 2);
    Object.assign(sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, far: lado * 4 });
    sol.shadow.camera.updateProjectionMatrix();
    m.dibujar();
  }, [salon, ocupacion]);

  /* Ubica la cámara: desde arriba o en diagonal, siempre mirando el centro. */
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const cx = salon.ancho / 2;
    const cz = salon.largo / 2;
    // Distancia justa para que el salón llene el cuadro, sea ancho o angosto.
    const tan = Math.tan(THREE.MathUtils.degToRad(m.camara.fov / 2));
    const aspecto = m.camara.aspect || 1;
    const d = (Math.max(salon.largo, salon.ancho / aspecto) / 2 / tan) * 1.08 + 1;
    m.controles.target.set(cx, 0, cz);
    if (camara === "arriba") m.camara.position.set(cx, d, cz + 0.01);
    else m.camara.position.set(cx + d * 0.32, d * 0.72, cz + d * 0.62);
    m.controles.update();
    m.dibujar();
    // Sólo al cambiar de cámara o de tamaño del salón: no salta si se edita una mesa.
  }, [camara, salon.ancho, salon.largo]);

  if (error)
    return (
      <div className="pnl-3d pnl-3d--cargando" role="status">
        Este navegador no puede mostrar 3D. El plano en 2D sigue igual.
      </div>
    );

  return (
    <div className="pnl-3d">
      <div ref={caja} className="pnl-3d__lienzo" role="img" aria-label={`Vista 3D del salón de ${salon.ancho} por ${salon.largo} metros`} />
      <div className="pnl-filtros pnl-3d__camaras" role="group" aria-label="Cámara">
        <button className="pnl-filtro" aria-pressed={camara === "perspectiva"} onClick={() => setCamara("perspectiva")}>
          Perspectiva
        </button>
        <button className="pnl-filtro" aria-pressed={camara === "arriba"} onClick={() => setCamara("arriba")}>
          Desde arriba
        </button>
      </div>
    </div>
  );
}

/* ── Armado de la maqueta ──────────────────────────────────────── */

/** Saca todo del grupo y libera geometrías, materiales y texturas. */
function vaciar(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      (mat as THREE.MeshStandardMaterial).map?.dispose();
      mat.dispose();
    }
  });
  g.clear();
}

const mate = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra });

function malla(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sombra = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

/** Un plano de piso con su textura, del tamaño exacto en metros. */
function piso(tipo: Piso, w: number, h: number) {
  const { tex, metros } = texturaPiso(tipo);
  tex.repeat.set(w / metros, h / metros);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: tipo === "marmol" ? 0.35 : 0.9 }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

function construir(raiz: THREE.Group, salon: Salon, ocupacion: Map<string, number> | undefined, c: { marca: THREE.Color; tinta: THREE.Color }) {
  const W = salon.ancho;
  const L = salon.largo;

  // Piso del salón y un borde de vereda alrededor.
  const suelo = piso(salon.piso ?? "porcelanato", W, L);
  suelo.position.set(W / 2, 0, L / 2);
  raiz.add(suelo);
  const vereda = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, L + 6), mate("#e4dfd6"));
  vereda.rotation.x = -Math.PI / 2;
  vereda.position.set(W / 2, -0.01, L / 2);
  vereda.receiveShadow = true;
  raiz.add(vereda);

  // Paredes bajas, cortadas como en una maqueta: se ve todo de adentro.
  const pared = mate("#f4f1ec");
  const alto = 1.1;
  const grosor = 0.2;
  for (const [x, z, w, d] of [
    [W / 2, -grosor / 2, W + grosor * 2, grosor],
    [W / 2, L + grosor / 2, W + grosor * 2, grosor],
    [-grosor / 2, L / 2, grosor, L],
    [W + grosor / 2, L / 2, grosor, L],
  ]) {
    raiz.add(malla(new THREE.BoxGeometry(w, alto, d), pared, x, alto / 2, z));
  }

  // Las zonas primero (son piso), después lo demás.
  const orden = [...salon.elementos].sort((a, b) => Number(b.tipo === "zona") - Number(a.tipo === "zona"));
  const sillasLibres: THREE.Matrix4[] = [];
  const sillasOcupadas: THREE.Matrix4[] = [];

  for (const e of orden) {
    const g = new THREE.Group();
    g.position.set(e.x, 0, e.y);
    if (e.giro) g.rotation.y = -Math.PI / 2;
    g.updateMatrixWorld();
    raiz.add(g);

    if (e.tipo === "mesa") {
      mesa(g, e);
      const n = ocupacion?.get(e.id) ?? 0;
      sillas(e).forEach(([x, y], i) => {
        const angulo = e.clase === "redonda" ? Math.atan2(-y, -x) : haciaMesa(e, x, y);
        const local = new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0, y),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -angulo - Math.PI / 2),
          new THREE.Vector3(1, 1, 1),
        );
        (i < n ? sillasOcupadas : sillasLibres).push(new THREE.Matrix4().multiplyMatrices(g.matrixWorld, local));
      });
    } else if (e.tipo === "zona") {
      zona(g, e);
    } else {
      estructura(g, e, c);
    }
  }

  // Todas las sillas en dos dibujos (libres y ocupadas): rinde aunque haya cientos.
  const geoSilla = geometriaSilla();
  for (const [lista, color] of [
    [sillasLibres, "#d9d3ca"],
    [sillasOcupadas, c.marca],
  ] as const) {
    if (!lista.length) continue;
    const inst = new THREE.InstancedMesh(geoSilla.clone(), mate(color), lista.length);
    lista.forEach((mx, i) => inst.setMatrixAt(i, mx));
    inst.castShadow = true;
    inst.receiveShadow = true;
    raiz.add(inst);
  }
  geoSilla.dispose();
}

/** Hacia dónde mira una silla de mesa recta: al punto más cercano del tablero. */
function haciaMesa(e: Elemento, x: number, y: number) {
  const cx = Math.max(-e.ancho / 2, Math.min(e.ancho / 2, x));
  const cy = Math.max(-e.largo / 2, Math.min(e.largo / 2, y));
  return Math.atan2(cy - y, cx - x);
}

/** Silla low-poly: asiento, respaldo hacia afuera y patas, en una sola geometría. */
function geometriaSilla() {
  const partes: THREE.BufferGeometry[] = [];
  const caja = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.translate(x, y, z);
    partes.push(b.toNonIndexed());
    b.dispose();
  };
  caja(0.4, 0.05, 0.4, 0, 0.45, 0);
  caja(0.4, 0.42, 0.05, 0, 0.68, 0.18);
  for (const [x, z] of [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ])
    caja(0.04, 0.45, 0.04, x, 0.225, z);
  const total = partes.reduce((t, p) => t + p.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  let k = 0;
  for (const p of partes) {
    pos.set(p.attributes.position.array as Float32Array, k * 3);
    nor.set(p.attributes.normal.array as Float32Array, k * 3);
    k += p.attributes.position.count;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return geo;
}

function mesa(g: THREE.Group, e: Elemento) {
  const mantel = mate("#fbfaf7");
  const alto = 0.76;
  if (e.clase === "redonda") {
    const r = e.ancho / 2;
    g.add(malla(new THREE.CylinderGeometry(r, r, 0.04, 20), mantel, 0, alto, 0));
    // Mantel que cae hasta el piso.
    g.add(malla(new THREE.CylinderGeometry(r, r * 1.03, alto - 0.02, 20, 1, true), mantel, 0, (alto - 0.02) / 2, 0));
  } else {
    g.add(malla(new THREE.BoxGeometry(e.ancho, 0.04, e.largo), mantel, 0, alto, 0));
    g.add(malla(new THREE.BoxGeometry(e.ancho - 0.04, alto - 0.04, e.largo - 0.04), mantel, 0, (alto - 0.04) / 2, 0));
  }
  // Centro de mesa: un florero bajo.
  if (Math.min(e.ancho, e.largo) >= 0.85) {
    g.add(malla(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 6), mate("#c9d3c0"), 0, alto + 0.12, 0));
    g.add(malla(new THREE.IcosahedronGeometry(0.13, 0), mate("#e9c9c1"), 0, alto + 0.3, 0));
  }
}

function zona(g: THREE.Group, e: Elemento) {
  const p = piso(pisoDeZona(e), e.ancho, e.largo);
  p.position.y = 0.005;
  g.add(p);
  if (e.clase === "exterior") {
    const tronco = mate("#8a6a50");
    const copa = mate("#7f9c6c");
    for (const a of arbolesDe(e)) {
      g.add(malla(new THREE.CylinderGeometry(0.08, 0.11, 1.6, 6), tronco, a.x, 0.8, a.y));
      g.add(malla(new THREE.IcosahedronGeometry(a.r, 0), copa, a.x, 1.6 + a.r * 0.6, a.y));
    }
  } else if (e.clase === "galeria") {
    // Postes en las esquinas y vigas de pérgola arriba.
    const madera = mate("#b49373");
    const h = 2.5;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) g.add(malla(new THREE.BoxGeometry(0.2, h, 0.2), madera, sx * (e.ancho / 2 - 0.15), h / 2, sy * (e.largo / 2 - 0.15)));
    const largoEnX = e.ancho >= e.largo;
    const L = largoEnX ? e.ancho : e.largo;
    const vigas = Math.max(2, Math.floor(L / 0.8));
    for (let i = 0; i <= vigas; i++) {
      const t = -L / 2 + (L / vigas) * i;
      const viga = largoEnX ? new THREE.BoxGeometry(0.08, 0.12, e.largo) : new THREE.BoxGeometry(e.ancho, 0.12, 0.08);
      g.add(malla(viga, madera, largoEnX ? t : 0, h, largoEnX ? 0 : t));
    }
  }
}

function estructura(g: THREE.Group, e: Elemento, c: { marca: THREE.Color; tinta: THREE.Color }) {
  const h = ALTO[e.clase] ?? 0.9;
  const w = e.ancho;
  const d = e.largo;
  switch (e.clase) {
    case "pista": {
      const p = piso("damero", w, d);
      p.position.y = 0.02;
      g.add(p);
      return;
    }
    case "alfombra":
    case "entrada":
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate(e.clase === "alfombra" ? c.marca.clone().lerp(new THREE.Color("#ffffff"), 0.35) : "#d8d1c6"), 0, h / 2, 0, false));
      return;
    case "columna":
      g.add(Math.abs(w - d) < 0.05 ? malla(new THREE.CylinderGeometry(w / 2, w / 2, h, 12), mate("#ece8e1"), 0, h / 2, 0) : malla(new THREE.BoxGeometry(w, h, d), mate("#ece8e1"), 0, h / 2, 0));
      return;
    case "escenario":
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate("#6d5a4a"), 0, h / 2, 0));
      return;
    case "dj":
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate(c.tinta), 0, h / 2, 0));
      g.add(malla(new THREE.BoxGeometry(w * 0.8, 0.04, d * 0.5), mate("#55524c"), 0, h + 0.02, 0));
      return;
    case "barra":
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate("#7b6553"), 0, h / 2, 0));
      g.add(malla(new THREE.BoxGeometry(w + 0.06, 0.05, d + 0.06), mate("#ece8e1"), 0, h + 0.025, 0));
      return;
    case "dulce": {
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate("#fbfaf7"), 0, h / 2, 0));
      // La torta: tres pisos.
      [0.32, 0.24, 0.16].forEach((r, i) => g.add(malla(new THREE.CylinderGeometry(r, r, 0.16, 14), mate("#f3e3dc"), 0, h + 0.08 + i * 0.16, 0)));
      return;
    }
    case "bano":
    case "cocina":
      // Volúmenes cerrados, más bajos que una pared para no tapar el salón.
      g.add(malla(new THREE.BoxGeometry(w, 1.4, d), mate(e.clase === "bano" ? "#dfe3e2" : "#e6e0d6"), 0, 0.7, 0));
      return;
    default:
      g.add(malla(new THREE.BoxGeometry(w, h, d), mate("#d6cfc4"), 0, h / 2, 0));
  }
}
