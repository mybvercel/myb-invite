"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { contornoSalon, dentro, ocupa } from "@/panel/geometria";
import { encerrar } from "@/panel/logica";
import type { Clase, Elemento, Salon } from "@/panel/tipos";
import { armarEscena, armarSuelta, liberarTexturas, necesarios, type Escena } from "./escena3d";
import { APERTURA, curva, DURACION } from "./puertas3d";
import { cargar } from "./recursos3d";

/**
 * El salón en 3D, como una maqueta: cielo real de día, atardecer o noche,
 * sol con sombras, focos que brillan, y paredes que se recortan del lado de
 * la cámara (como en los juegos de construir casas) para ver siempre adentro.
 *
 * Se edita igual que el 2D: tocar una pieza la elige (y se edita en la ficha
 * de al lado), arrastrarla la mueve por el piso con las mismas reglas, y las
 * piezas de la paleta se pueden soltar directo en el lugar.
 *
 * Dibuja sólo cuando algo cambia. Al cerrarse libera todo de la placa de video.
 */

type Props = {
  salon: Salon;
  ocupacion?: Map<string, number>;
  seleccion?: Set<string>;
  onSeleccionar?: (id: string | null, sumar?: boolean) => void;
  onMover?: (e: Elemento) => void;
  /** Una pieza de la paleta soltada sobre el 3D, en metros del plano. */
  onSoltar?: (clase: Clase, x: number, y: number) => void;
  /** Ver una puerta abrirse: la cámara va frente a ella y se reproduce su animación. */
  reproducir?: { id: string; n: number } | null;
};
type Camara = "perspectiva" | "arriba";
type Momento = "dia" | "atardecer" | "noche";
type Paredes = "recortadas" | "altas" | "bajas";
type Prefs = { momento: Momento; paredes: Paredes; techo: boolean };

const PREFS: Prefs = { momento: "dia", paredes: "recortadas", techo: false };

/** Lo más brillante que puede dar el cielo; el umbral del bloom de día queda por encima. */
const CIELO_MAX = 1.15;
/** El cielo de three viene en valores muy altos: se baja de escala (conserva el degradé) antes de limitarlo. */
const CIELO_ESCALA = 0.16;

/** Siempre la misma cantidad de luces: cambiar cuántas hay obliga a recompilar todo (y se traba). */
const LUCES = 8;

const MOMENTOS: Record<Momento, { elev: number; azim: number; sol: number; solI: number; cielo: number; suelo: number; hemiI: number; expo: number; env: number; luz: number; bloom: number; niebla: number; turbidez: number; rayleigh: number }> = {
  dia: { elev: 48, azim: 145, sol: 0xfff3e2, solI: 2.4, cielo: 0xdfeaff, suelo: 0xb9ae98, hemiI: 0.85, expo: 0.75, env: 0.35, luz: 0.15, bloom: 0.08, niebla: 0xdbe6ee, turbidez: 4, rayleigh: 1.1 },
  atardecer: { elev: 8, azim: 250, sol: 0xffa566, solI: 2, cielo: 0xffd2b0, suelo: 0x5d4c40, hemiI: 0.55, expo: 0.72, env: 0.22, luz: 1.3, bloom: 0.3, niebla: 0xd9b597, turbidez: 8, rayleigh: 2.2 },
  noche: { elev: 40, azim: 210, sol: 0x9db0ff, solI: 0.28, cielo: 0x2a3556, suelo: 0x0b0c10, hemiI: 0.3, expo: 1.05, env: 0.08, luz: 3.2, bloom: 0.95, niebla: 0x0c1322, turbidez: 2, rayleigh: 0.2 },
};

/** Lee un color de la hoja de estilos (sirve con oklch, var(), lo que sea). */
export function colorCss(el: HTMLElement, variable: string, respaldo: string) {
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

type Arrastre = { id: string; e: Elemento; y: number; inicio: THREE.Vector3; movido: boolean; fantasma: THREE.Group | null; ultimo: Elemento };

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
  niebla: THREE.Fog;
  env: THREE.Texture;
  luces: THREE.PointLight[];
  marcas: THREE.Group;
  armado: Escena | null;
  arrastre: Arrastre | null;
  /** El arrastre que terminó: su copia se saca cuando llega el plano nuevo. */
  pendiente: Arrastre | null;
  marca: THREE.Color;
  movil: boolean;
  radio: number;
  dibujar: () => void;
};

export function Plano3D({ salon, ocupacion, seleccion, onSeleccionar, onMover, onSoltar, reproducir }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const [camara, setCamara] = useState<Camara>("perspectiva");
  const [prefs, setPrefs] = useState<Prefs>(leerPrefs);
  const [error, setError] = useState(() => !document.createElement("canvas").getContext("webgl2"));
  const [soltando, setSoltando] = useState(false);
  /** Sube cada vez que terminan de bajar modelos o texturas reales: se rearma con ellos. */
  const [bajados, setBajados] = useState(0);
  const [bajando, setBajando] = useState(false);
  const prefsRef = useRef(prefs);
  // Lo último que llegó por props, para los eventos del lienzo (que se atan una sola vez).
  const vivo = useRef({ salon, ocupacion, seleccion, onSeleccionar, onMover, onSoltar });
  useEffect(() => {
    vivo.current = { salon, ocupacion, seleccion, onSeleccionar, onMover, onSoltar };
  });

  const cambiarPrefs = (p: Partial<Prefs>) => {
    const n = { ...prefs, ...p };
    setPrefs(n);
    try {
      localStorage.setItem("pnl-3d", JSON.stringify(n));
    } catch {
      /* Queda sólo en esta visita. */
    }
  };

  /* El motor: renderer con sombras y tono de cine, cielo, luces, bloom, y tocar/arrastrar piezas. */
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
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    el.appendChild(renderer.domElement);

    const escena = new THREE.Scene();
    // El plano cercano a 30 cm (la cámara nunca se acerca a menos de 3 m): mucha más precisión de
    // profundidad lejos, así dos superficies cercanas (una alfombra y el piso) no titilan.
    const camara = new THREE.PerspectiveCamera(40, 1, 0.3, 900);
    const controles = new OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true;
    controles.maxPolarAngle = Math.PI / 2.08;
    controles.minDistance = 3;
    controles.maxDistance = 160;
    controles.screenSpacePanning = false;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    const sol = new THREE.DirectionalLight(0xffffff, 2);
    sol.castShadow = true;
    // 4096 en la compu: con 2048 la sombra de una pared de 22 cm dejaba pasar una franja de luz en las esquinas.
    sol.shadow.mapSize.set(movil ? 1024 : 4096, movil ? 1024 : 4096);
    sol.shadow.bias = -0.0004;
    // Corrimiento chico: con 3 cm se colaba una franja de sol en las esquinas de las paredes.
    sol.shadow.normalBias = 0.015;
    escena.add(hemi, sol, sol.target);

    // Luces de los focos: siempre las mismas, apagadas de día (así los materiales no se recompilan).
    const luces = Array.from({ length: LUCES }, () => {
      const l = new THREE.PointLight(0xffc27a, 0, 0, 2);
      l.position.set(0, -50, 0);
      escena.add(l);
      return l;
    });

    const cielo = new Sky();
    cielo.scale.setScalar(800);
    // El disco solar del cielo de three llega a ~60.000 veces el blanco (760 × hasta 80): casi el
    // máximo de los cuadros intermedios. El bloom lo desparrama y, con el sol bajo del atardecer a
    // la altura de la vista, lava la pantalla entera. Se limita en el origen: el sol se ve blanco y
    // con halo, pero nunca por encima de CIELO_MAX: así el bloom (umbral más alto) toma sólo
    // las fuentes de luz de la escena (focos, velas, faroles) y jamás el cielo.
    cielo.material.fragmentShader = cielo.material.fragmentShader.replace(/gl_FragColor\s*=\s*vec4\(\s*texColor\s*,\s*1\.0\s*\);/, `gl_FragColor = vec4( min( texColor * ${CIELO_ESCALA.toFixed(3)}, vec3( ${CIELO_MAX.toFixed(2)} ) ), 1.0 );`);
    cielo.material.needsUpdate = true;
    escena.add(cielo);

    // Estrellas para la noche: fijas, para que no cambien al rearmar.
    let s = 12345;
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pos = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const a = azar() * Math.PI * 2;
      const b = Math.acos(azar() * 0.9 + 0.1);
      pos.set([Math.sin(b) * Math.cos(a) * 700, Math.cos(b) * 700, Math.sin(b) * Math.sin(a) * 700], i * 3);
    }
    const geoEstrellas = new THREE.BufferGeometry();
    geoEstrellas.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const estrellas = new THREE.Points(geoEstrellas, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false }));
    escena.add(estrellas);

    // La niebla acompaña a la cámara: nunca tapa el terreno, sólo el campo de más allá.
    const niebla = new THREE.Fog(0xffffff, 100, 400);
    escena.fog = niebla;

    // Con antialiasing de verdad (MSAA): el composer dibuja en su propio destino, que sin muestras
    // deja los bordes en serrucho y hace "caminar" las líneas finas al mover la cámara.
    const destino = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: movil ? 2 : 4 });
    const composer = new EffectComposer(renderer, destino);
    composer.addPass(new RenderPass(escena, camara));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.35, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // Reflejos: un cielo suave (arriba celeste, horizonte cálido, suelo oscuro) sin focos duros.
    // Un estudio con paneles de luz se refleja en el piso como manchones blancos al mirar rasante.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const cupula = cielosuave();
    const env = pmrem.fromScene(cupula, 0.04).texture;
    cupula.traverse((o) => {
      const mm = o as THREE.Mesh;
      mm.geometry?.dispose();
      (mm.material as THREE.Material | undefined)?.dispose();
    });
    pmrem.dispose();
    escena.environment = env;

    const marcas = new THREE.Group();
    escena.add(marcas);

    let pedido = 0;
    const m: Motor = {
      renderer, composer, bloom, escena, camara, controles, sol, hemi, cielo, estrellas, niebla, env, luces, marcas,
      armado: null, arrastre: null, pendiente: null, marca: colorCss(el, "--marca", "#7a5c48"), movil, radio: 20, dibujar: () => {},
    };
    m.dibujar = () => {
      if (pedido) return;
      pedido = requestAnimationFrame(() => {
        pedido = 0;
        // El amortiguado necesita unos cuadros más hasta que la cámara se quede quieta.
        if (controles.update()) m.dibujar();
        recortar(m, prefsRef.current.paredes);
        const d = camara.position.distanceTo(controles.target);
        niebla.near = d + m.radio * 1.2;
        niebla.far = d + m.radio * 1.2 + 320;
        composer.render();
      });
    };
    controles.addEventListener("change", m.dibujar);

    /* ── Tocar y arrastrar ── */
    const rayo = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const apuntar = (ev: { clientX: number; clientY: number }) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      rayo.setFromCamera(ndc, camara);
    };
    const tocada = (ev: PointerEvent) => {
      if (!m.armado) return null;
      apuntar(ev);
      const hits = rayo.intersectObjects(m.armado.golpes.children, false);
      // Lo que está encima gana: una mesa sobre el jardín se toca a ella, no al jardín.
      const h = hits.find((x) => !x.object.userData.zona) ?? hits[0];
      return (h?.object.userData.id as string | undefined) ?? null;
    };
    const enPiso = (ev: { clientX: number; clientY: number }, y: number) => {
      apuntar(ev);
      const p = new THREE.Vector3();
      return rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
    };
    let bajoVacio: { x: number; y: number } | null = null;

    const bajar = (ev: PointerEvent) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      const id = tocada(ev);
      if (!id) {
        bajoVacio = { x: ev.clientX, y: ev.clientY };
        return;
      }
      // La pieza es nuestra: la cámara no gira.
      ev.stopPropagation();
      ev.preventDefault();
      const v = vivo.current;
      const sumar = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      v.onSeleccionar?.(id, sumar);
      const e = v.salon.elementos.find((x) => x.id === id);
      if (sumar || !e || e.bloqueado || !v.onMover) return;
      const y = m.armado?.alturas.get(id) ?? 0;
      const inicio = enPiso(ev, y);
      if (!inicio) return;
      m.arrastre = { id, e, y, inicio, movido: false, fantasma: null, ultimo: e };
      el.setPointerCapture(ev.pointerId);
    };
    const mover = (ev: PointerEvent) => {
      const a = m.arrastre;
      if (!a) {
        // Sin arrastrar: la mano avisa que la pieza se puede agarrar.
        if (ev.pointerType === "mouse" && !ev.buttons) el.style.cursor = tocada(ev) ? "pointer" : "";
        return;
      }
      const p = enPiso(ev, a.y);
      if (!p) return;
      const dx = p.x - a.inicio.x;
      const dz = p.z - a.inicio.z;
      if (!a.movido && Math.hypot(dx, dz) < 0.08) return;
      const v = vivo.current;
      if (!a.movido && m.armado) {
        a.movido = true;
        el.style.cursor = "grabbing";
        // La pieza se esconde del armado y se mueve una copia suya (sin rearmar todo en cada paso).
        m.armado.ocultar(a.id, true);
        a.fantasma = armarSuelta(v.salon, a.e, { marca: m.marca, ocupacion: v.ocupacion }, a.y);
        escena.add(a.fantasma);
      }
      // Las mismas reglas que en 2D: sin atravesar paredes, lo de afuera afuera.
      a.ultimo = encerrar({ ...a.e, x: a.e.x + dx, y: a.e.y + dz }, v.salon);
      a.fantasma?.position.set(a.ultimo.x - a.e.x, 0, a.ultimo.y - a.e.y);
      marcar(m, v.salon, new Set([a.id]), a.ultimo);
      m.dibujar();
    };
    const soltar = (ev: PointerEvent) => {
      const a = m.arrastre;
      m.arrastre = null;
      if (a) {
        el.style.cursor = "";
        if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
        if (a.movido && (a.ultimo.x !== a.e.x || a.ultimo.y !== a.e.y)) {
          // El plano nuevo llega por props y al rearmar se saca la copia.
          m.pendiente = a;
          vivo.current.onMover?.(a.ultimo);
        } else {
          quitarFantasma(m, a);
          marcar(m, vivo.current.salon, vivo.current.seleccion);
          m.dibujar();
        }
        return;
      }
      // Un toque en el piso (sin girar la cámara) deja de elegir.
      if (bajoVacio && Math.hypot(ev.clientX - bajoVacio.x, ev.clientY - bajoVacio.y) < 5) vivo.current.onSeleccionar?.(null);
      bajoVacio = null;
    };
    el.addEventListener("pointerdown", bajar, { capture: true });
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", soltar);

    /* Soltar una pieza de la paleta sobre el 3D. */
    const sobre = (ev: DragEvent) => {
      if (!ev.dataTransfer?.types.includes("text/x-pieza")) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "copy";
      setSoltando(true);
    };
    const fuera = () => setSoltando(false);
    const caer = (ev: DragEvent) => {
      setSoltando(false);
      const clase = ev.dataTransfer?.getData("text/x-pieza") as Clase | undefined;
      if (!clase) return;
      ev.preventDefault();
      const p = enPiso(ev, 0);
      if (p) vivo.current.onSoltar?.(clase, p.x, p.z);
    };
    el.addEventListener("dragover", sobre);
    el.addEventListener("dragleave", fuera);
    el.addEventListener("drop", caer);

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
    // Para revisar en desarrollo desde la consola.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __pnl3d?: Motor }).__pnl3d = m;

    return () => {
      cancelAnimationFrame(pedido);
      obs.disconnect();
      el.removeEventListener("pointerdown", bajar, { capture: true });
      el.removeEventListener("pointermove", mover);
      el.removeEventListener("pointerup", soltar);
      el.removeEventListener("pointercancel", soltar);
      el.removeEventListener("dragover", sobre);
      el.removeEventListener("dragleave", fuera);
      el.removeEventListener("drop", caer);
      controles.dispose();
      if (m.armado) vaciar(m.armado.grupo);
      vaciar(marcas);
      for (const l of luces) l.dispose();
      geoEstrellas.dispose();
      (estrellas.material as THREE.Material).dispose();
      cielo.geometry.dispose();
      (cielo.material as THREE.Material).dispose();
      env.dispose();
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
    if (m.pendiente?.fantasma) {
      m.escena.remove(m.pendiente.fantasma);
      vaciar(m.pendiente.fantasma);
    }
    m.pendiente = null;
    if (m.armado) {
      m.escena.remove(m.armado.grupo);
      vaciar(m.armado.grupo);
    }
    m.marca = colorCss(el, "--marca", "#7a5c48");
    m.armado = armarEscena(salon, { marca: m.marca, ocupacion });
    m.escena.add(m.armado.grupo);
    aplicarMomento(m, prefsRef.current);
    marcar(m, salon, vivo.current.seleccion);
    // Los materiales nuevos se compilan en paralelo antes de dibujar (si no, la página se congela un rato).
    const r = m.renderer;
    void r
      .compileAsync(m.escena, m.camara)
      .catch(() => undefined)
      .then(() => motor.current === m && m.dibujar());
    // Lo real que falte (sillas, arañas, texturas) baja aparte; mientras, se ve lo dibujado por código.
    let vigente = true;
    const p = cargar(necesarios(salon));
    queueMicrotask(() => vigente && setBajando(true));
    void p.then((nuevo) => {
      if (!vigente) return;
      setBajando(false);
      if (nuevo) setBajados((n) => n + 1);
    });
    return () => {
      vigente = false;
    };
  }, [salon, ocupacion, bajados]);

  /* Ver la apertura: la cámara vuela frente a la puerta (del lado del salón), se abre, espera y vuelve a como estaba. */
  useEffect(() => {
    const m = motor.current;
    if (!m || !reproducir) return;
    const e = vivo.current.salon.elementos.find((x) => x.id === reproducir.id);
    if (!e) return;
    const puerta = () => m.armado?.puertas.get(e.id);
    const cortina = !!puerta()?.cortina;
    const modo = e.animacion ?? (cortina ? "costados" : "gala");
    const dur = DURACION[modo] ?? 3.4;
    const desde = APERTURA[e.estado ?? "cerrada"] ?? 0;
    const hasta = desde > 0.99 ? 0 : 1;
    const centro = new THREE.Vector3(e.x, 1.45, e.y);
    const normal = e.giro ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    if (!dentro([e.x + normal.x * 1.5, e.y + normal.z * 1.5], contornoSalon(vivo.current.salon))) normal.negate();
    const destino = centro.clone().addScaledVector(normal, 5.4).add(new THREE.Vector3(normal.z * 0.7, 0.35, normal.x * 0.7));
    const camIni = m.camara.position.clone();
    const tarIni = m.controles.target.clone();
    const vuelo = 1.2;
    const espera = 1.8;
    const vuelta = 1.3;
    const t0 = performance.now();
    let cuadro = 0;
    const paso = () => {
      const s = (performance.now() - t0) / 1000;
      const kv = curva("gala", s / vuelo);
      m.camara.position.lerpVectors(camIni, destino, kv);
      m.controles.target.lerpVectors(tarIni, centro, kv);
      const p = puerta();
      const sa = s - vuelo - 0.25;
      if (p && sa > 0 && sa <= dur) p.abrir(desde + (hasta - desde) * curva(modo, sa / dur), modo);
      const sv = sa - dur - espera;
      if (p && sv > 0) p.abrir(hasta + (desde - hasta) * curva("gala", sv / vuelta), modo);
      m.controles.update();
      m.dibujar();
      if (sv < vuelta) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
    // Sólo cuando llega un pedido nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reproducir?.n]);

  /* La pieza elegida: un marco en el piso del color del panel. */
  useEffect(() => {
    const m = motor.current;
    if (!m || m.arrastre?.movido) return;
    marcar(m, salon, seleccion);
    m.dibujar();
    // El salón ya lo marca el rearmado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccion]);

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
    m.radio = Math.hypot(t.x1 - t.x0, t.z1 - t.z0) / 2;
    // Alejarse tiene tope: más allá no se ve nada útil.
    m.controles.maxDistance = Math.max(40, m.radio * 4);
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
    <div className={`pnl-3d${soltando ? " es-soltando" : ""}`} data-momento={prefs.momento}>
      <div ref={caja} className="pnl-3d__lienzo" role="img" aria-label={`Vista 3D del salón de ${salon.ancho} por ${salon.largo} metros. Tocá una pieza para elegirla y arrastrala para moverla.`} />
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
      {soltando && <p className="pnl-3d__aviso">Soltala donde la quieras</p>}
      {bajando && (
        <p className="pnl-3d__bajando" role="status">
          Cargando muebles y texturas…
        </p>
      )}
      <p className="pnl-3d__creditos">
        Modelos y texturas: <a href="https://polyhaven.com" target="_blank" rel="noopener noreferrer">Poly Haven</a> (CC0) · <a href="https://amazon-berkeley-objects.s3.amazonaws.com/index.html" target="_blank" rel="noopener noreferrer">Amazon Berkeley Objects</a> (CC BY 4.0)
      </p>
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

/** Escena de entorno para los reflejos: una cúpula con degradé, sin puntos calientes. */
function cielosuave() {
  const escena = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const colores: number[] = [];
  const p = geo.getAttribute("position");
  const arriba = new THREE.Color(0.75, 0.82, 0.95);
  const horizonte = new THREE.Color(1.15, 1.05, 0.92);
  const suelo = new THREE.Color(0.32, 0.29, 0.25);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    const c = y >= 0 ? horizonte.clone().lerp(arriba, Math.pow(y, 0.6)) : horizonte.clone().lerp(suelo, Math.min(1, -y * 4));
    colores.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colores, 3));
  escena.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return escena;
}

/* ── Lo que cambia sin rearmar ─────────────────────────────────── */

function terrenoCaja(s: Salon) {
  const t = s.terreno ?? { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 };
  return { x0: -t.izquierda, z0: -t.arriba, x1: s.ancho + t.derecha, z1: s.largo + t.abajo };
}

function quitarFantasma(m: Motor, a: Arrastre) {
  if (!a.fantasma) return;
  m.escena.remove(a.fantasma);
  vaciar(a.fantasma);
  a.fantasma = null;
  m.armado?.ocultar(a.id, false);
}

/**
 * Marca las piezas elegidas con un marco en el piso. `movida` es la posición
 * provisoria mientras se arrastra.
 */
function marcar(m: Motor, salon: Salon, ids?: Set<string>, movida?: Elemento) {
  vaciar(m.marcas);
  if (!ids?.size) return;
  for (const id of ids) {
    const e = movida?.id === id ? movida : salon.elementos.find((x) => x.id === id);
    if (!e) continue;
    const c = ocupa(e);
    const g = 0.14; // margen del marco
    const a = 0.09; // ancho de la línea
    const y = (m.armado?.alturas.get(id) ?? 0) + 0.03;
    const forma = new THREE.Shape([
      new THREE.Vector2(c.x0 - g - a, -(c.y0 - g - a)),
      new THREE.Vector2(c.x1 + g + a, -(c.y0 - g - a)),
      new THREE.Vector2(c.x1 + g + a, -(c.y1 + g + a)),
      new THREE.Vector2(c.x0 - g - a, -(c.y1 + g + a)),
    ]);
    forma.holes.push(
      new THREE.Path([
        new THREE.Vector2(c.x0 - g, -(c.y0 - g)),
        new THREE.Vector2(c.x0 - g, -(c.y1 + g)),
        new THREE.Vector2(c.x1 + g, -(c.y1 + g)),
        new THREE.Vector2(c.x1 + g, -(c.y0 - g)),
      ]),
    );
    const color = e.bloqueado ? new THREE.Color("#8a8580") : m.marca;
    const marco = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false }));
    marco.rotation.x = -Math.PI / 2;
    marco.position.y = y;
    marco.renderOrder = 5;
    m.marcas.add(marco);
  }
}

/** Baja las paredes que quedan entre la cámara y el salón (o todas, o ninguna). */
function recortar(m: Motor, modo: Paredes) {
  if (!m.armado) return;
  const c = m.camara.position;
  for (const p of m.armado.paredes) {
    const tapa = (c.x - p.x) * p.nx + (c.z - p.z) * p.nz > 0;
    const bajar = modo === "bajas" || (modo === "recortadas" && tapa);
    // El dintel de una puerta no se achica (quedaría flotando cruzado sobre la puerta): se esconde.
    if (p.obj.userData.dintel) p.obj.visible = !bajar;
    else p.obj.scale.y = bajar ? (p.obj.userData.bajo as number) : 1;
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
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.75;
  u.sunPosition.value.copy(dir);
  m.cielo.visible = !noche;
  m.estrellas.visible = noche;
  m.escena.background = noche ? new THREE.Color(0x0a1120) : null;
  m.niebla.color.setHex(k.niebla);
  m.escena.environmentIntensity = k.env;

  // Lo que brilla: focos, velas, faroles, la pista LED; y los haces de las robóticas (sólo con poca luz).
  m.armado?.grupo.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const mat of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const b = (mat as THREE.MeshStandardMaterial).userData?.brillo;
      if (typeof b === "number") (mat as THREE.MeshStandardMaterial).emissiveIntensity = b * k.luz;
      if (mat.userData?.haz) mat.opacity = k.luz >= 1 ? 0.018 * k.luz : 0;
    }
  });

  // Las luces de verdad: de los focos más importantes, repartidos por todo el lugar.
  const elegidos: Escena["focos"] = [];
  if (k.luz >= 1 && m.armado) {
    const max = m.movil ? 4 : LUCES;
    const resto = [...m.armado.focos];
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
  }
  m.luces.forEach((l, i) => {
    const f = elegidos[i];
    // Las luces bajas (fogonero, faroles en el piso) alumbran menos: si no, queman el piso de al lado.
    l.intensity = f ? (noche ? 16 : 4) * (0.6 + f.peso * 0.6) * Math.min(1, Math.max(0.25, f.y / 2.6)) : 0;
    // La fuente nunca pegada al piso (si no, un charco quemado al lado): alumbra desde 2,4 m o más.
    if (f) l.position.set(f.x, Math.max(f.y, 2.4), f.z);
  });

  m.bloom.strength = k.bloom;
  // De noche no hay cielo: umbral bajo para que brillen los focos. De día y al atardecer,
  // por encima de lo que puede dar el cielo (CIELO_MAX): sólo brillan las fuentes de luz.
  // De noche, por encima de un mantel blanco bien iluminado (~1): brillan sólo focos, velas y LED.
  m.bloom.threshold = noche ? 1.05 : CIELO_MAX + 0.15;
  if (m.armado?.techo) m.armado.techo.visible = p.techo;
}

/**
 * Saca todo del grupo y libera lo propio de este armado. Lo compartido (los
 * modelos y texturas reales, las texturas dibujadas) queda guardado.
 */
function vaciar(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.compartido) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (mat.userData.compartido) continue;
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !v.userData.compartido) v.dispose();
      mat.dispose();
    }
  });
  g.clear();
}
