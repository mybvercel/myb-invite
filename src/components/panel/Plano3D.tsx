"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { Salon } from "@/panel/tipos";
import { ALTO_PARED, armarEscena, liberarTexturas, type Escena } from "./escena3d";

/**
 * El salón en 3D, como una maqueta: cielo real de día, atardecer o noche,
 * sol con sombras, focos que brillan, y paredes que se recortan del lado de
 * la cámara (como en los juegos de construir casas) para ver siempre adentro.
 * Es para mirar: se edita en 2D.
 *
 * Dibuja sólo cuando algo cambia. Al cerrarse libera todo de la placa de video.
 */

type Props = { salon: Salon; ocupacion?: Map<string, number> };
type Camara = "perspectiva" | "arriba";
type Momento = "dia" | "atardecer" | "noche";
type Paredes = "recortadas" | "altas" | "bajas";
type Prefs = { momento: Momento; paredes: Paredes; techo: boolean };

const PREFS: Prefs = { momento: "dia", paredes: "recortadas", techo: false };

const MOMENTOS: Record<Momento, { elev: number; azim: number; sol: number; solI: number; cielo: number; suelo: number; hemiI: number; expo: number; env: number; luz: number; bloom: number; niebla: number; turbidez: number; rayleigh: number }> = {
  dia: { elev: 48, azim: 145, sol: 0xfff3e2, solI: 2.4, cielo: 0xdfeaff, suelo: 0xb9ae98, hemiI: 0.85, expo: 0.75, env: 0.35, luz: 0.15, bloom: 0.08, niebla: 0xdbe6ee, turbidez: 4, rayleigh: 1.1 },
  atardecer: { elev: 5, azim: 250, sol: 0xff9a55, solI: 2.2, cielo: 0xffc9a0, suelo: 0x5d4c40, hemiI: 0.5, expo: 0.85, env: 0.22, luz: 1.3, bloom: 0.45, niebla: 0xe9b48e, turbidez: 9, rayleigh: 2.8 },
  noche: { elev: 40, azim: 210, sol: 0x9db0ff, solI: 0.28, cielo: 0x2a3556, suelo: 0x0b0c10, hemiI: 0.3, expo: 1.05, env: 0.08, luz: 3.2, bloom: 0.95, niebla: 0x0c1322, turbidez: 2, rayleigh: 0.2 },
};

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
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

function leerPrefs(): Prefs {
  try {
    return { ...PREFS, ...JSON.parse(localStorage.getItem("pnl-3d") ?? "{}") };
  } catch {
    return PREFS;
  }
}

type Motor = {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  escena: THREE.Scene;
  camara: THREE.PerspectiveCamera;
  controles: OrbitControls;
  sol: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  cielo: Sky;
  estrellas: THREE.Points;
  pmrem: THREE.PMREMGenerator;
  env: THREE.Texture | null;
  luces: THREE.PointLight[];
  armado: Escena | null;
  movil: boolean;
  dibujar: () => void;
};

export function Plano3D({ salon, ocupacion }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const [camara, setCamara] = useState<Camara>("perspectiva");
  const [prefs, setPrefs] = useState<Prefs>(leerPrefs);
  const [error, setError] = useState(() => !document.createElement("canvas").getContext("webgl2"));
  const prefsRef = useRef(prefs);

  const cambiarPrefs = (p: Partial<Prefs>) => {
    const n = { ...prefs, ...p };
    setPrefs(n);
    try {
      localStorage.setItem("pnl-3d", JSON.stringify(n));
    } catch {
      /* Queda sólo en esta visita. */
    }
  };

  /* El motor: renderer con sombras y tono de cine, cielo, luces, bloom. */
  useEffect(() => {
    const el = caja.current;
    if (!el || error) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => setError(true));
      return;
    }
    const movil = matchMedia("(pointer: coarse)").matches || el.clientWidth < 640;
    renderer.setPixelRatio(Math.min(movil ? 1.5 : 2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(40, 1, 0.1, 600);
    const controles = new OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true;
    controles.maxPolarAngle = Math.PI / 2.08;
    controles.minDistance = 3;
    controles.maxDistance = 220;
    controles.screenSpacePanning = false;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    const sol = new THREE.DirectionalLight(0xffffff, 2);
    sol.castShadow = true;
    sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048);
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.03;
    escena.add(hemi, sol, sol.target);

    const cielo = new Sky();
    cielo.scale.setScalar(500);
    escena.add(cielo);

    // Estrellas para la noche: puntos al azar en la cúpula (fijos, para que no titilen al rearmar).
    let s = 12345;
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pos = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const a = azar() * Math.PI * 2;
      const b = Math.acos(azar() * 0.9 + 0.1);
      pos.set([Math.sin(b) * Math.cos(a) * 400, Math.cos(b) * 400, Math.sin(b) * Math.sin(a) * 400], i * 3);
    }
    const geoEstrellas = new THREE.BufferGeometry();
    geoEstrellas.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const estrellas = new THREE.Points(geoEstrellas, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false }));
    escena.add(estrellas);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(escena, camara));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const pmrem = new THREE.PMREMGenerator(renderer);

    let pedido = 0;
    const m: Motor = { renderer, composer, bloom, escena, camara, controles, sol, hemi, cielo, estrellas, pmrem, env: null, luces: [], armado: null, movil, dibujar: () => {} };
    m.dibujar = () => {
      if (pedido) return;
      pedido = requestAnimationFrame(() => {
        pedido = 0;
        // El amortiguado necesita unos cuadros más hasta que la cámara se quede quieta.
        if (controles.update()) m.dibujar();
        recortar(m, prefsRef.current.paredes);
        composer.render();
      });
    };
    controles.addEventListener("change", m.dibujar);

    const medir = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camara.aspect = w / Math.max(1, h);
      camara.updateProjectionMatrix();
      m.dibujar();
    };
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    medir();
    motor.current = m;

    return () => {
      cancelAnimationFrame(pedido);
      obs.disconnect();
      controles.dispose();
      if (m.armado) vaciar(m.armado.grupo);
      for (const l of m.luces) l.dispose();
      geoEstrellas.dispose();
      (estrellas.material as THREE.Material).dispose();
      cielo.geometry.dispose();
      (cielo.material as THREE.Material).dispose();
      m.env?.dispose();
      pmrem.dispose();
      composer.dispose();
      liberarTexturas();
      renderer.dispose();
      renderer.domElement.remove();
      motor.current = null;
    };
  }, [error]);

  /* La maqueta: se arma de nuevo cuando cambia el plano. */
  useEffect(() => {
    const m = motor.current;
    const el = caja.current;
    if (!m || !el) return;
    if (m.armado) {
      m.escena.remove(m.armado.grupo);
      vaciar(m.armado.grupo);
    }
    m.armado = armarEscena(salon, { marca: colorCss(el, "--marca", "#7a5c48"), ocupacion });
    m.escena.add(m.armado.grupo);
    aplicarMomento(m, prefsRef.current);
    m.dibujar();
  }, [salon, ocupacion]);

  /* Hora del día, paredes y techo: sin rearmar la maqueta. */
  useEffect(() => {
    prefsRef.current = prefs;
    const m = motor.current;
    if (!m) return;
    aplicarMomento(m, prefs);
    m.dibujar();
  }, [prefs]);

  /* La cámara: desde arriba o en diagonal, encuadrando el terreno entero. */
  const t = terrenoCaja(salon);
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const cx = (t.x0 + t.x1) / 2;
    const cz = (t.z0 + t.z1) / 2;
    const tan = Math.tan(THREE.MathUtils.degToRad(m.camara.fov / 2));
    const d = (Math.max(t.z1 - t.z0, (t.x1 - t.x0) / (m.camara.aspect || 1)) / 2 / tan) * 1.05 + 1;
    m.controles.target.set(cx, 0, cz);
    if (camara === "arriba") m.camara.position.set(cx, d, cz + 0.01);
    else m.camara.position.set(cx + d * 0.32, d * 0.7, cz + d * 0.64);
    m.controles.update();
    m.dibujar();
    // Sólo al cambiar de cámara o el tamaño del terreno: no salta si se edita una mesa.
  }, [camara, t.x0, t.x1, t.z0, t.z1]);

  if (error)
    return (
      <div className="pnl-3d pnl-3d--cargando" role="status">
        Este navegador no puede mostrar 3D. El plano en 2D sigue igual.
      </div>
    );

  const sinTecho = (salon.techo ?? "cerrado") === "abierto";

  return (
    <div className="pnl-3d" data-momento={prefs.momento}>
      <div ref={caja} className="pnl-3d__lienzo" role="img" aria-label={`Vista 3D del salón de ${salon.ancho} por ${salon.largo} metros`} />
      <div className="pnl-3d__barra">
        <div className="pnl-filtros" role="group" aria-label="Momento del día">
          {(
            [
              ["dia", "Día"],
              ["atardecer", "Atardecer"],
              ["noche", "Noche"],
            ] as [Momento, string][]
          ).map(([id, n]) => (
            <button key={id} className="pnl-filtro" aria-pressed={prefs.momento === id} onClick={() => cambiarPrefs({ momento: id })}>
              {n}
            </button>
          ))}
        </div>
        <div className="pnl-filtros" role="group" aria-label="Paredes">
          {(
            [
              ["recortadas", "Recortadas"],
              ["altas", "Altas"],
              ["bajas", "Bajas"],
            ] as [Paredes, string][]
          ).map(([id, n]) => (
            <button key={id} className="pnl-filtro" aria-pressed={prefs.paredes === id} onClick={() => cambiarPrefs({ paredes: id })} title={id === "recortadas" ? "Se bajan las paredes que tapan la vista" : undefined}>
              {n}
            </button>
          ))}
        </div>
        {!sinTecho && (
          <button className="pnl-interruptor-chico" aria-pressed={prefs.techo} onClick={() => cambiarPrefs({ techo: !prefs.techo })}>
            <span aria-hidden className="pnl-interruptor-chico__marca" />
            Techo
          </button>
        )}
      </div>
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

/* ── Lo que cambia sin rearmar ─────────────────────────────────── */

function terrenoCaja(s: Salon) {
  const t = s.terreno ?? { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 };
  return { x0: -t.izquierda, z0: -t.arriba, x1: s.ancho + t.derecha, z1: s.largo + t.abajo };
}

/** Baja las paredes que quedan entre la cámara y el salón (o todas, o ninguna). */
function recortar(m: Motor, modo: Paredes) {
  if (!m.armado) return;
  const c = m.camara.position;
  for (const p of m.armado.paredes) {
    const tapa = (c.x - p.x) * p.nx + (c.z - p.z) * p.nz > 0;
    const bajar = modo === "bajas" || (modo === "recortadas" && tapa);
    p.obj.scale.y = bajar ? 0.36 / ALTO_PARED : 1;
  }
}

function aplicarMomento(m: Motor, p: Prefs) {
  const k = MOMENTOS[p.momento];
  const noche = p.momento === "noche";
  m.renderer.toneMappingExposure = k.expo;

  // Sol (o luna) y su sombra, ajustada al terreno.
  const t = m.armado?.caja ?? { x0: 0, z0: 0, x1: 20, z1: 20 };
  const cx = (t.x0 + t.x1) / 2;
  const cz = (t.z0 + t.z1) / 2;
  const lado = Math.max(t.x1 - t.x0, t.z1 - t.z0) * 0.75 + 4;
  const dir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - k.elev), THREE.MathUtils.degToRad(k.azim));
  m.sol.position.set(cx + dir.x * lado * 2, dir.y * lado * 2, cz + dir.z * lado * 2);
  m.sol.target.position.set(cx, 0, cz);
  m.sol.color.setHex(k.sol);
  m.sol.intensity = k.solI;
  Object.assign(m.sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, near: 0.5, far: lado * 5 });
  m.sol.shadow.camera.updateProjectionMatrix();
  m.hemi.color.setHex(k.cielo);
  m.hemi.groundColor.setHex(k.suelo);
  m.hemi.intensity = k.hemiI;

  // Cielo: el de verdad de día y al atardecer; azul profundo con estrellas de noche.
  const u = m.cielo.material.uniforms;
  u.turbidity.value = k.turbidez;
  u.rayleigh.value = k.rayleigh;
  u.mieCoefficient.value = 0.005;
  u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(dir);
  m.cielo.visible = !noche;
  m.estrellas.visible = noche;
  m.escena.background = noche ? new THREE.Color(0x0a1120) : null;
  m.escena.fog = new THREE.Fog(k.niebla, 90, 320);

  // Reflejos: un estudio neutro (el cielo de verdad es tan fuerte que quema todo).
  if (!m.env) {
    const estudio = new RoomEnvironment();
    m.env = m.pmrem.fromScene(estudio, 0.04).texture;
    estudio.dispose();
  }
  m.escena.environment = m.env;
  m.escena.environmentIntensity = k.env;

  // Lo que brilla: focos, velas, faroles, la pista LED.
  m.armado?.grupo.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const mat of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const b = (mat as THREE.MeshStandardMaterial).userData?.brillo;
      if (typeof b === "number") (mat as THREE.MeshStandardMaterial).emissiveIntensity = b * k.luz;
    }
  });

  // Luces de verdad (pocas, para que ande en cualquier compu): de los focos más importantes, repartidos.
  for (const l of m.luces) {
    m.escena.remove(l);
    l.dispose();
  }
  m.luces = [];
  if (k.luz >= 1 && m.armado) {
    const max = m.movil ? 4 : 8;
    const elegidos: Escena["focos"] = [];
    const resto = [...m.armado.focos];
    // Muestreo del más lejano: luces repartidas por todo el lugar.
    while (elegidos.length < max && resto.length) {
      let mejor = 0;
      let dist = -1;
      resto.forEach((f, i) => {
        const d = elegidos.length ? Math.min(...elegidos.map((e) => Math.hypot(e.x - f.x, e.z - f.z))) * (0.5 + f.peso) : f.peso;
        if (d > dist) {
          dist = d;
          mejor = i;
        }
      });
      elegidos.push(resto.splice(mejor, 1)[0]);
    }
    for (const f of elegidos) {
      const l = new THREE.PointLight(0xffc27a, (noche ? 16 : 7) * (0.6 + f.peso * 0.6), 0, 2);
      l.position.set(f.x, f.y, f.z);
      m.escena.add(l);
      m.luces.push(l);
    }
  }

  m.bloom.strength = k.bloom;
  m.bloom.threshold = noche ? 0.86 : 0.95;
  m.bloom.radius = 0.35;
  if (m.armado?.techo) m.armado.techo.visible = p.techo;
}

/** Saca todo del grupo y libera geometrías y materiales (las texturas de piso quedan guardadas). */
function vaciar(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) mat.dispose();
  });
  g.clear();
}
