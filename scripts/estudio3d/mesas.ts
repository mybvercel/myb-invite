import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { armarSuelta, necesarios } from "../../src/components/panel/escena3d";
import { cargar } from "../../src/components/panel/recursos3d";
import type { Elemento, Salon } from "../../src/panel/tipos";

// Miniaturas del selector de manteles y de la mesa dulce: la pieza armada con el mismo código
// que el salón (mismas texturas reales, mismos modelos de banco), sola en el estudio.
const W = 360, H = 440;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(2);
r.setSize(W, H);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 0.85;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(r.domElement);
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
const params = new URLSearchParams(location.search);
const lado = params.get("lado") === "atras" ? -1 : 1;

const mesa = (clase: "redonda" | "rectangular", ancho: number, largo: number, capacidad: number) => ({ id: "m", tipo: "mesa", clase, nombre: "Mesa", x: 5, y: 5, ancho, largo, giro: 0, capacidad, etiquetas: [], principal: false }) as unknown as Elemento;
const dulce = { id: "d", tipo: "estructura", clase: "dulce", nombre: "Mesa dulce", x: 5, y: 5, ancho: 3, largo: 1, giro: 0 } as unknown as Elemento;
type Ficha = { id: string; nombre: string; e: Elemento; manteles?: Salon["manteles"]; dist: number; alto: number; lat?: number };
const FICHAS: Ficha[] = [
  { id: "blanco", nombre: "Mantel blanco", e: mesa("redonda", 1.5, 1.5, 8), manteles: "blanco", dist: 4.3, alto: 2.7 },
  { id: "lino", nombre: "Mantel de lino", e: mesa("redonda", 1.5, 1.5, 8), manteles: "lino", dist: 4.3, alto: 2.7 },
  { id: "madera", nombre: "Sin mantel (madera)", e: mesa("rectangular", 2, 1, 6), manteles: "madera", dist: 4.6, alto: 2.8 },
  { id: "dulce", nombre: "Mesa dulce", e: dulce, dist: 3.9, alto: 2.1, lat: 2.6 },
];
const lista = params.get("ids") ? FICHAS.filter((f) => params.get("ids")!.split(",").includes(f.id)) : FICHAS;
const fotos: Record<string, string> = {};
for (const f of lista) {
  const salon = { ancho: 10, largo: 10, elementos: [f.e], manteles: f.manteles, sillas: "chiavari", centros: "bajos" } as unknown as Salon;
  await cargar(necesarios(salon));
  const s = new THREE.Scene();
  s.background = new THREE.Color("#ebe6df");
  s.environment = env;
  s.environmentIntensity = 0.55;
  s.add(new THREE.HemisphereLight(0xfff6ea, 0xb8ad9c, 0.7));
  const sol = new THREE.DirectionalLight(0xfff1df, 2.4);
  sol.position.set(2, 6, 8);
  sol.target.position.set(5, 0, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0003;
  sol.shadow.normalBias = 0.015;
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  s.add(sol, sol.target);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: "#d9d1c4", roughness: 0.8 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(5, 0, 5);
  piso.receiveShadow = true;
  s.add(piso);
  const g = armarSuelta(salon, f.e, { marca: new THREE.Color("#b08a5a") }, 0);
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  s.add(g);
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 50);
  cam.position.set(5 + lado * (f.lat ?? 0.9), f.alto, 5 + lado * f.dist);
  cam.lookAt(5, f.e.clase === "dulce" ? 0.75 : 0.6, 5);
  await r.compileAsync(s, cam);
  r.render(s, cam);
  fotos[f.id] = r.domElement.toDataURL("image/webp", 0.86);
  const img = new Image();
  img.src = fotos[f.id];
  img.style.cssText = `width:${W}px;height:${H}px`;
  const fig = document.createElement("figure");
  fig.style.cssText = "display:inline-block;margin:2px;font:12px sans-serif";
  fig.append(img, Object.assign(document.createElement("figcaption"), { textContent: `${f.id} · ${f.nombre}` }));
  document.getElementById("hoja")!.append(fig);
}
(window as unknown as { __fotos: unknown }).__fotos = fotos;
document.title = "listo";
