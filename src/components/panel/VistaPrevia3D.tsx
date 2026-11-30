"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { medidaSalon } from "@/panel/buscar";
import { CATALOGO, capacidadSugerida } from "@/panel/logica";
import type { Clase, Elemento, Salon } from "@/panel/tipos";
import { armarSuelta, necesarios } from "./escena3d";
import { cargar } from "./recursos3d";
import { colorCss } from "./Plano3D";

/**
 * La ficha que aparece al pasar por una pieza de la paleta con el 3D
 * prendido: la pieza sola, girando despacio (una vuelta cada 14 s), con su
 * nombre y sus medidas. Con el dedo, se ve manteniendo apretado.
 *
 * Un solo renderer chico para todas las piezas, vivo mientras está el 3D:
 * cambiar de pieza no crea otro contexto de la placa de video.
 */

export type Previa = { clase: Clase; ancla: DOMRect };

const LADO = 236; // px del cuadro 3D
const VUELTA = 14; // segundos por vuelta

/** La pieza tal como entra al plano, centrada en el origen. */
function muestra(clase: Clase): Elemento {
  const f = CATALOGO[clase];
  return {
    id: `previa-${clase}`,
    tipo: f.tipo,
    clase,
    nombre: f.nombre,
    x: 0,
    y: 0,
    ancho: f.ancho,
    largo: f.largo,
    giro: 0,
    ...(f.tipo === "mesa" ? { capacidad: capacidadSugerida(clase, f.ancho, f.largo) } : {}),
  };
}

/** Sombra suave en el piso, para que la pieza no flote. */
function sombraPiso(radio: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, "rgba(0,0,0,0.32)");
  d.addColorStop(0.6, "rgba(0,0,0,0.12)");
  d.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radio * 2.4, radio * 2.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

function vaciar(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.compartido) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (mat.userData.compartido) continue;
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map && !map.userData.compartido) map.dispose();
      mat.dispose();
    }
  });
}

export function VistaPrevia3D({ previa, salon }: { previa: Previa | null; salon: Salon }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<{ renderer: THREE.WebGLRenderer; escena: THREE.Scene; camara: THREE.PerspectiveCamera; env: THREE.Texture } | null>(null);
  // La pieza que ya giró su primer cuadro (hasta entonces, un brillo de carga).
  const [lista, setLista] = useState<Clase | null>(null);
  const clase = previa?.clase ?? null;

  /* El renderer: uno solo, transparente, mientras exista la ficha. */
  useEffect(() => {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(LADO, LADO, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    renderer.domElement.className = "pnl-previa__lienzo";
    const escena = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const estudio = new RoomEnvironment();
    const env = pmrem.fromScene(estudio, 0.04).texture;
    estudio.dispose();
    pmrem.dispose();
    escena.environment = env;
    escena.environmentIntensity = 0.45;
    escena.add(new THREE.HemisphereLight(0xfff7ee, 0xc9bfb0, 1.1));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2);
    sol.position.set(4, 8, 5);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    sol.shadow.bias = -0.0005;
    escena.add(sol);
    const camara = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
    motor.current = { renderer, escena, camara, env };
    return () => {
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      motor.current = null;
    };
  }, []);

  /* La pieza: se arma, se encuadra y gira mientras la ficha está abierta. */
  useEffect(() => {
    const m = motor.current;
    const caja = lienzo.current;
    if (!m || !clase || !caja) return;
    caja.appendChild(m.renderer.domElement);
    let vivo = true;
    let cuadro = 0;
    let soporte: THREE.Group | null = null;
    const e = muestra(clase);
    // Primero bajan los modelos reales de esta pieza (con el estilo de sillas y centros del salón).
    void cargar(necesarios({ ...salon, elementos: [e] })).then(() => {
      if (!vivo) return;
      soporte = mostrar();
    });
    const mostrar = () => {
    const pieza = armarSuelta(salon, e, { marca: colorCss(caja, "--marca", "#7a5c48") }, 0);
    const soporte = new THREE.Group();
    soporte.add(pieza);
    // Encuadre: la pieza entera, vista un poco desde arriba.
    const b = new THREE.Box3().setFromObject(pieza);
    const centro = b.getCenter(new THREE.Vector3());
    const tam = b.getSize(new THREE.Vector3());
    const radio = Math.max(0.4, Math.hypot(tam.x, tam.z) / 2, tam.y * 0.6);
    pieza.position.set(-centro.x, 0, -centro.z);
    soporte.add(sombraPiso(radio));
    m.escena.add(soporte);
    const d = radio / Math.tan(THREE.MathUtils.degToRad(15)) * 1.08;
    m.camara.position.set(0, d * 0.55 + tam.y * 0.3, d * 0.85);
    m.camara.lookAt(0, tam.y * 0.38, 0);

    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let antes = performance.now();
    // Compilar antes de mostrar: la primera vuelta no se traba.
    void m.renderer.compileAsync(m.escena, m.camara).then(() => {
      if (!vivo) return;
      setLista(clase);
      const girar = (ahora: number) => {
        if (!vivo) return;
        const dt = Math.min(0.05, (ahora - antes) / 1000);
        antes = ahora;
        if (!quieto) soporte.rotation.y += (dt * Math.PI * 2) / VUELTA;
        m.renderer.render(m.escena, m.camara);
        cuadro = requestAnimationFrame(girar);
      };
      soporte.rotation.y = -0.6;
      cuadro = requestAnimationFrame(girar);
    });
    return soporte;
    };
    return () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      if (soporte) {
        m.escena.remove(soporte);
        vaciar(soporte);
      }
    };
  }, [clase, salon]);

  if (!previa) return null;
  const f = CATALOGO[previa.clase];
  const { med, sillas } = medidaSalon(previa.clase);
  // Dónde aparece: a la derecha de la pieza, o arriba si no hay lugar (celular).
  const r = previa.ancla;
  const ancho = LADO + 24;
  const alto = LADO + 96;
  const enDer = r.right + 14 + ancho < window.innerWidth - 8;
  const left = enDer ? r.right + 14 : Math.min(Math.max(8, r.left + r.width / 2 - ancho / 2), window.innerWidth - ancho - 8);
  const top = enDer ? Math.min(Math.max(8, r.top + r.height / 2 - alto / 2), window.innerHeight - alto - 8) : Math.max(8, r.top - alto - 12);
  return (
    <div
      className={`pnl-previa pnl-previa--${enDer ? "der" : "arriba"}`}
      style={{ left, top, ["--flecha" as string]: `${Math.min(alto - 20, Math.max(20, r.top + r.height / 2 - top))}px` }}
      role="tooltip"
      aria-label={`${f.nombre} en 3D`}
    >
      <div ref={lienzo} className={`pnl-previa__cuadro${lista === previa.clase ? " es-lista" : ""}`} style={{ width: LADO, height: LADO }} />
      <div className="pnl-previa__datos">
        <b>{f.nombre}</b>
        <span>
          {med}
          {sillas ? ` · ${sillas} sillas` : ""}
        </span>
      </div>
      <p className="pnl-previa__ayuda">Tocá para sumarla o arrastrala al plano</p>
    </div>
  );
}
