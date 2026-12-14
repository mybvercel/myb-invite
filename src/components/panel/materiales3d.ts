import * as THREE from "three";

/**
 * Materiales "de verdad" para los objetos hechos a medida (puertas y lo que
 * venga). Todo se genera por código, sin descargar nada, y se guarda: cada
 * material se arma una sola vez por visita.
 *
 * Lo que evita el aspecto de plástico (ver la skill objetos-3d-eventos):
 *  - La rugosidad nunca es pareja: sigue la veta, el poro, el cepillado.
 *  - La laca tiene su propia capa (clearcoat) con su propia piel de naranja.
 *  - El metal tiene cepillado direccional (anisotropía) y huellas.
 *  - Las telas usan "sheen" (el brillo rasante del terciopelo).
 *  - Las texturas van en metros reales (ver uvMetros): la veta no se estira.
 */

const cache = new Map<string, THREE.Material>();
const N = 512;

/** Lo compartido no se libera al rearmar la escena. */
const compartir = <T extends { userData: Record<string, unknown> }>(x: T) => {
  x.userData.compartido = true;
  return x;
};

/* ── Ruido ────────────────────────────────────────────────────── */

function generador(semilla: number) {
  let s = semilla >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296;
}

/** Ruido de valor suave y repetible (sin costuras en un mosaico de `per`). */
function ruido(semilla: number, per = 64) {
  const a = generador(semilla);
  const t = Float32Array.from({ length: per * per }, () => a());
  const f = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const g = (i: number, j: number) => t[(((j % per) + per) % per) * per + (((i % per) + per) % per)];
    return g(xi, yi) * (1 - u) * (1 - v) + g(xi + 1, yi) * u * (1 - v) + g(xi, yi + 1) * (1 - u) * v + g(xi + 1, yi + 1) * u * v;
  };
  /** Suma de octavas: detalle grande y chico a la vez. */
  return (x: number, y: number, oct = 4) => {
    let s = 0;
    let amp = 0.5;
    let fr = 1;
    for (let o = 0; o < oct; o++) {
      s += f(x * fr, y * fr) * amp;
      amp *= 0.5;
      fr *= 2;
    }
    return s;
  };
}

type Mapas = { color?: Float32Array; rug: Float32Array; alto: Float32Array };

/** Pasa los mapas calculados a texturas (color, rugosidad y normal desde la altura). */
function texturas(m: Mapas, fuerza = 3) {
  const lienzo = (pintar: (img: ImageData) => void) => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const x = c.getContext("2d")!;
    const img = x.createImageData(N, N);
    pintar(img);
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    return compartir(t);
  };
  const color = m.color
    ? lienzo((img) => {
        for (let i = 0; i < N * N; i++) {
          img.data[i * 4] = m.color![i * 3] * 255;
          img.data[i * 4 + 1] = m.color![i * 3 + 1] * 255;
          img.data[i * 4 + 2] = m.color![i * 3 + 2] * 255;
          img.data[i * 4 + 3] = 255;
        }
      })
    : null;
  if (color) color.colorSpace = THREE.SRGBColorSpace;
  const rug = lienzo((img) => {
    for (let i = 0; i < N * N; i++) {
      const v = Math.max(0, Math.min(1, m.rug[i])) * 255;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
  });
  const normal = lienzo((img) => {
    const h = (x: number, y: number) => m.alto[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza;
        const dy = (h(x, y + 1) - h(x, y - 1)) * fuerza;
        const l = Math.hypot(dx, dy, 1);
        const i = (y * N + x) * 4;
        img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
        img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
        img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
  });
  return { color, rug, normal };
}

const rgb = (hex: string) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

/* ── Madera ───────────────────────────────────────────────────── */

export type Especie = "nogal" | "roble" | "wengue" | "pino" | "cerezo" | "decape";
export type Acabado = "laca" | "satinado" | "aceite";

const ESPECIES: Record<Especie, { claro: string; oscuro: string; anillos: number; poros: number; semilla: number }> = {
  nogal: { claro: "#7a5236", oscuro: "#4a2f1f", anillos: 14, poros: 0.6, semilla: 11 },
  roble: { claro: "#a98a66", oscuro: "#7d6246", anillos: 18, poros: 1, semilla: 23 },
  wengue: { claro: "#4a3828", oscuro: "#22180f", anillos: 26, poros: 0.8, semilla: 37 },
  pino: { claro: "#cdb594", oscuro: "#a58a68", anillos: 9, poros: 0.25, semilla: 41 },
  cerezo: { claro: "#a5603c", oscuro: "#6e3a22", anillos: 12, poros: 0.35, semilla: 53 },
  decape: { claro: "#efe9df", oscuro: "#c9b9a3", anillos: 16, poros: 0.9, semilla: 67 },
};

/** Una textura cubre 0,6 m: la veta queda a escala en cualquier pieza. */
export const METROS_MADERA = 0.6;

/**
 * Madera con veta, poro y rugosidad que sigue la veta. `horizontal` gira la
 * veta (para los travesaños: en una puerta de verdad la veta va a lo largo de
 * cada pieza).
 */
export function madera(especie: Especie, acabado: Acabado = "satinado", horizontal = false) {
  const clave = `madera:${especie}:${acabado}:${horizontal}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const e = ESPECIES[especie];
  const n = ruido(e.semilla);
  const n2 = ruido(e.semilla + 7, 32);
  const color = new Float32Array(N * N * 3);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  const c1 = rgb(e.claro);
  const c2 = rgb(e.oscuro);
  const azar = generador(e.semilla * 3);
  // Poros: rayitas oscuras a lo largo de la veta.
  const poros = new Float32Array(N * N);
  for (let k = 0; k < 2600 * e.poros; k++) {
    const x = Math.floor(azar() * N);
    const y0 = Math.floor(azar() * N);
    const largo = 3 + Math.floor(azar() * 9);
    for (let j = 0; j < largo; j++) poros[((y0 + j) % N) * N + x] = 1;
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      // Anillos deformados por el ruido: la "catedral" de la veta.
      const d = u * e.anillos + n(u * 6, v * 1.2) * 3.2 + n2(u * 20, v * 3) * 0.35;
      const anillo = Math.pow(Math.abs(Math.sin(d * Math.PI)), 0.6);
      const tardio = 1 - anillo; // la madera tardía es más oscura y algo más rugosa
      const variacion = n(u * 2 + 9, v * 0.6) * 0.25;
      const p = poros[y * N + x];
      const i = y * N + x;
      const t = Math.min(1, tardio * 0.75 + variacion + p * 0.35);
      for (let c = 0; c < 3; c++) color[i * 3 + c] = c1[c] * (1 - t) + c2[c] * t;
      rug[i] = 0.38 + tardio * 0.13 + p * 0.19 + n2(u * 40, v * 8) * 0.06;
      alto[i] = 1 - p * 0.6 - tardio * 0.15;
    }
  }
  if (especie === "decape") {
    // Decapé: pintura blanca gastada; la madera asoma en la veta.
    for (let i = 0; i < N * N; i++) {
      const m = Math.max(0, Math.min(1, (alto[i] - 0.55) * 3));
      for (let c = 0; c < 3; c++) color[i * 3 + c] = color[i * 3 + c] * (1 - m) + [0.93, 0.91, 0.87][c] * m;
    }
  }
  const t = texturas({ color, rug, alto }, 2.2);
  if (horizontal) for (const x of [t.color!, t.rug, t.normal]) x.rotation = Math.PI / 2;
  for (const x of [t.color!, t.rug, t.normal]) x.repeat.set(1 / METROS_MADERA, 1 / METROS_MADERA);
  const acab = { laca: { cc: 0.9, ccr: 0.06, r: 0.75 }, satinado: { cc: 0.35, ccr: 0.28, r: 0.9 }, aceite: { cc: 0.12, ccr: 0.5, r: 0.95 } }[acabado];
  const mat = new THREE.MeshPhysicalMaterial({
    map: t.color,
    roughnessMap: t.rug,
    roughness: acab.r,
    normalMap: t.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    clearcoat: acab.cc,
    clearcoatRoughness: acab.ccr,
    clearcoatNormalMap: pielDeNaranja(),
    clearcoatNormalScale: new THREE.Vector2(0.08, 0.08),
  });
  cache.set(clave, compartir(mat));
  return mat;
}

/* ── Pintura y laca ───────────────────────────────────────────── */

let piel: THREE.Texture | null = null;
/** La "piel de naranja" de toda laca o pintura: casi invisible, pero mata el brillo de plástico. */
function pielDeNaranja() {
  if (piel) return piel;
  const n = ruido(5, 128);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) alto[y * N + x] = n((x / N) * 48, (y / N) * 48, 2);
  const t = texturas({ rug, alto }, 1.2);
  t.normal.repeat.set(2, 2);
  piel = t.normal;
  return piel;
}

let pincel: ReturnType<typeof texturas> | null = null;
/** Pinceladas finas a lo largo de la pieza (pintura satinada sobre madera). */
function pinceladas() {
  if (pincel) return pincel;
  const n = ruido(17, 64);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = n((x / N) * 90, (y / N) * 3, 3);
      alto[y * N + x] = v;
      rug[y * N + x] = 0.42 + (v - 0.5) * 0.18;
    }
  }
  pincel = texturas({ rug, alto }, 1.4);
  for (const t of [pincel.rug, pincel.normal]) t.repeat.set(1 / METROS_MADERA, 1 / METROS_MADERA);
  return pincel;
}

/** Pintura sobre madera: satinada (pinceladas suaves) o laca (espejada). */
export function pintura(color: string, tipo: "satinada" | "laca" = "satinada") {
  const clave = `pintura:${color}:${tipo}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const p = pinceladas();
  const mat =
    tipo === "laca"
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, clearcoatNormalMap: pielDeNaranja(), clearcoatNormalScale: new THREE.Vector2(0.12, 0.12) })
      : new THREE.MeshPhysicalMaterial({ color, roughness: 1, roughnessMap: p.rug, normalMap: p.normal, normalScale: new THREE.Vector2(0.25, 0.25), clearcoat: 0.25, clearcoatRoughness: 0.35 });
  cache.set(clave, compartir(mat));
  return mat;
}

/* ── Metales ──────────────────────────────────────────────────── */

export type Metal = "bronce" | "laton" | "oro" | "oroViejo" | "hierro" | "acero" | "negro";

let cepillado: ReturnType<typeof texturas> | null = null;
function marcasMetal() {
  if (cepillado) return cepillado;
  const n = ruido(29, 128);
  const huellas = ruido(31, 16);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const raya = n((x / N) * 160, (y / N) * 2, 2);
      const h = huellas((x / N) * 6, (y / N) * 6, 3);
      rug[y * N + x] = 0.22 + raya * 0.14 + Math.max(0, h - 0.55) * 0.5;
      alto[y * N + x] = raya;
    }
  }
  cepillado = texturas({ rug, alto }, 0.8);
  for (const t of [cepillado.rug, cepillado.normal]) t.repeat.set(4, 4);
  return cepillado;
}

let martillado: ReturnType<typeof texturas> | null = null;
/** Hierro forjado: superficie martillada, nada lisa. */
function hierroMartillado() {
  if (martillado) return martillado;
  const n = ruido(43, 64);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = n((x / N) * 24, (y / N) * 24, 4);
      alto[y * N + x] = v;
      rug[y * N + x] = 0.5 + (v - 0.5) * 0.35;
    }
  }
  martillado = texturas({ rug, alto }, 3);
  for (const t of [martillado.rug, martillado.normal]) t.repeat.set(3, 3);
  return martillado;
}

export function metal(tipo: Metal) {
  const clave = `metal:${tipo}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const c = marcasMetal();
  const forja = hierroMartillado();
  const base = { bronce: "#b0814a", laton: "#c9a35a", oro: "#d4ae62", oroViejo: "#a9813f", hierro: "#2a2725", acero: "#c8ccd0", negro: "#1c1b1a" }[tipo];
  const mat =
    tipo === "hierro" || tipo === "negro"
      ? new THREE.MeshPhysicalMaterial({ color: base, metalness: tipo === "negro" ? 0.55 : 0.75, roughness: 1, roughnessMap: forja.rug, normalMap: forja.normal, normalScale: new THREE.Vector2(0.5, 0.5) })
      : tipo === "oroViejo"
        ? // Dorado a la hoja gastado: metálico pero con el brillo apagado y desparejo.
          new THREE.MeshPhysicalMaterial({ color: base, metalness: 0.9, roughness: 1.9, roughnessMap: c.rug, normalMap: c.normal, normalScale: new THREE.Vector2(0.08, 0.08), clearcoat: 0.3, clearcoatRoughness: 0.4 })
        : new THREE.MeshPhysicalMaterial({ color: base, metalness: 1, roughness: 1, roughnessMap: c.rug, normalMap: c.normal, normalScale: new THREE.Vector2(0.15, 0.15), anisotropy: 0.55 });
  cache.set(clave, compartir(mat));
  return mat;
}

/* ── Vidrio, espejo, telas ────────────────────────────────────── */

export function vidrio(tipo: "claro" | "esmerilado" | "espejo" | "bronce") {
  const clave = `vidrio:${tipo}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const mat =
    tipo === "espejo"
      ? new THREE.MeshPhysicalMaterial({ color: "#e9eef0", metalness: 1, roughness: 0.035 })
      : new THREE.MeshPhysicalMaterial({
          color: tipo === "bronce" ? "#c9a983" : tipo === "esmerilado" ? "#f2f5f4" : "#e6f0ee",
          metalness: 0,
          roughness: tipo === "esmerilado" ? 0.55 : 0.03,
          transparent: true,
          opacity: tipo === "esmerilado" ? 0.82 : tipo === "bronce" ? 0.45 : 0.22,
          ior: 1.5,
          specularIntensity: 1,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
  cache.set(clave, compartir(mat));
  return mat;
}

/** Terciopelo: brillo rasante (sheen) más claro que el color, y nada de reflejo especular duro. */
export function terciopelo(color: string) {
  const clave = `terciopelo:${color}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const n = ruido(61, 64);
  const rug = new Float32Array(N * N);
  const alto = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const v = n(((i % N) / N) * 64, (Math.floor(i / N) / N) * 64, 2);
    alto[i] = v;
    rug[i] = 0.85 + (v - 0.5) * 0.2;
  }
  const t = texturas({ rug, alto }, 0.6);
  for (const x of [t.rug, t.normal]) x.repeat.set(3, 3);
  const c = new THREE.Color(color);
  const mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 1, roughnessMap: t.rug, normalMap: t.normal, normalScale: new THREE.Vector2(0.3, 0.3), sheen: 1, sheenRoughness: 0.45, sheenColor: c.clone().lerp(new THREE.Color("#ffffff"), 0.35) });
  cache.set(clave, compartir(mat));
  return mat;
}

/* ── Vitrales ─────────────────────────────────────────────────── */

export type Vitral = "clasico" | "azul" | "rosa";

/** Vitral: vidrios de color con su plomo; brilla de noche con la luz de adentro. */
export function vitral(tipo: Vitral, proporcion = 0.6) {
  const clave = `vitral:${tipo}:${proporcion.toFixed(2)}`;
  const ya = cache.get(clave);
  if (ya) return ya;
  const W = 256;
  const H = Math.round(W / proporcion);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const azar = generador(tipo.length * 97);
  const paleta: Record<Vitral, string[]> = {
    clasico: ["#c8902f", "#e2b65a", "#5f7f3c", "#a63b2a", "#e9d9a8", "#3b6a8a"],
    azul: ["#1f4f9a", "#2e6bc4", "#d8b44a", "#f1e6c2", "#5b8fd6", "#16386f"],
    rosa: ["#d98a9e", "#f0c4cf", "#7fa36a", "#e9d9a8", "#c25d7a", "#b9a3d6"],
  };
  const col = paleta[tipo];
  // Fondo: rombos de vidrio de colores suaves.
  const paso = 42;
  for (let j = -1; j < H / (paso / 2) + 1; j++) {
    for (let i = -1; i < W / paso + 1; i++) {
      const cx = i * paso + (j % 2 ? paso / 2 : 0);
      const cy = j * (paso / 2);
      x.fillStyle = col[Math.floor(azar() * 3) + (tipo === "azul" ? 0 : 1)];
      x.beginPath();
      x.moveTo(cx, cy - paso / 2);
      x.lineTo(cx + paso / 2, cy);
      x.lineTo(cx, cy + paso / 2);
      x.lineTo(cx - paso / 2, cy);
      x.closePath();
      x.fill();
    }
  }
  // Variación dentro de cada vidrio (burbujas y ondas del vidrio soplado).
  for (let k = 0; k < 900; k++) {
    x.fillStyle = `rgba(255,255,255,${azar() * 0.08})`;
    x.beginPath();
    x.arc(azar() * W, azar() * H, 1 + azar() * 4, 0, Math.PI * 2);
    x.fill();
  }
  x.strokeStyle = "#2b2622";
  x.lineWidth = 3;
  for (let j = -1; j < H / (paso / 2) + 1; j++) {
    for (let i = -1; i < W / paso + 1; i++) {
      const cx = i * paso + (j % 2 ? paso / 2 : 0);
      const cy = j * (paso / 2);
      x.beginPath();
      x.moveTo(cx, cy - paso / 2);
      x.lineTo(cx + paso / 2, cy);
      x.lineTo(cx, cy + paso / 2);
      x.lineTo(cx - paso / 2, cy);
      x.closePath();
      x.stroke();
    }
  }
  // Medallón central.
  const mx = W / 2;
  const my = H * 0.42;
  const r = W * 0.36;
  x.fillStyle = col[4];
  x.beginPath();
  x.arc(mx, my, r, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 5;
  x.stroke();
  if (tipo === "azul") {
    // Medallón geométrico: anillos y rayos en dorado sobre azul, sin símbolos.
    x.fillStyle = col[0];
    x.beginPath();
    x.arc(mx, my, r - 8, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = col[2];
    for (const [rr, ancho] of [[0.78, 6], [0.5, 4]] as const) {
      x.lineWidth = ancho;
      x.beginPath();
      x.arc(mx, my, r * rr, 0, Math.PI * 2);
      x.stroke();
    }
    x.lineWidth = 4;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      x.beginPath();
      x.moveTo(mx + Math.cos(a) * r * 0.5, my + Math.sin(a) * r * 0.5);
      x.lineTo(mx + Math.cos(a) * r * 0.78, my + Math.sin(a) * r * 0.78);
      x.stroke();
    }
    x.fillStyle = col[3];
    x.beginPath();
    x.arc(mx, my, r * 0.22, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = "#2b2622";
    x.lineWidth = 3;
    x.stroke();
  } else {
    // Flor de pétalos (clásico: ámbar; rosa: rosado).
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      x.fillStyle = col[k % 2 ? 3 : 0];
      x.beginPath();
      x.ellipse(mx + Math.cos(a) * r * 0.48, my + Math.sin(a) * r * 0.48, r * 0.3, r * 0.15, a, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 3;
      x.stroke();
    }
    x.fillStyle = col[2];
    x.beginPath();
    x.arc(mx, my, r * 0.2, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }
  // Marco de plomo grueso.
  x.lineWidth = 10;
  x.strokeRect(0, 0, W, H);
  const tex = compartir(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.15, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  mat.userData.brillo = 0.25;
  cache.set(clave, compartir(mat));
  return mat;
}

/* ── UV en metros ─────────────────────────────────────────────── */

/**
 * Coordenadas de textura en metros, proyectadas desde el lado al que mira
 * cada cara (como una caja). Así una textura de 0,6 m se ve de 0,6 m en una
 * moldura de 5 cm o en una hoja de 2,4 m, sin estirarse. `corrimiento` hace
 * que cada pieza muestre otra parte de la veta.
 */
export function uvMetros(geo: THREE.BufferGeometry, corrimiento = 0) {
  const p = geo.getAttribute("position");
  const n = geo.getAttribute("normal");
  if (!n) geo.computeVertexNormals();
  const nn = geo.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(nn.getX(i));
    const ay = Math.abs(nn.getY(i));
    const az = Math.abs(nn.getZ(i));
    let u: number;
    let v: number;
    if (az >= ax && az >= ay) {
      u = p.getX(i);
      v = p.getY(i);
    } else if (ax >= ay) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getZ(i);
    }
    uv[i * 2] = u + corrimiento;
    uv[i * 2 + 1] = v + corrimiento * 0.37;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
