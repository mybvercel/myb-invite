import { CATALOGO, CLASES_AFUERA, CLASES_DECO, CLASES_ESTRUCTURA, CLASES_MESA, capacidadSugerida } from "./logica";
import type { Clase } from "./tipos";

/**
 * El buscador de la paleta del salón. Entiende lo que se escribe a mano:
 * sin tildes, sin mayúsculas, con palabras de más ("la mesa de los novios") y
 * con errores de tipeo ("meza" encuentra la mesa, "baños" y "banos" el baño).
 * Además reconoce sinónimos: "bar" o "tragos" es la barra, "torta" es la mesa
 * dulce, "tarima" es el escenario.
 *
 * Sin estado y sin red: todo se decide acá, así se puede probar sola.
 */

/** Cómo se dice cada cosa además de su nombre. Todo sin tildes y en minúscula. */
const SINONIMOS: Partial<Record<Clase, string[]>> = {
  redonda: ["mesa", "circular", "mesa redonda", "mesa chica"],
  rectangular: ["mesa", "larga", "mesa larga", "mesa rectangular", "mesa de madera", "mesa de roble", "sin mantel"],
  imperial: ["mesa imperial", "principal", "mesa principal", "novios", "mesa de los novios", "mesa de honor", "mesa de familia"],
  pista: ["baile", "bailar", "bailable", "pista de baile", "danza", "pista de danza"],
  escenario: ["tarima", "stage", "tablado", "estrado", "subir"],
  dj: ["cabina", "cabina dj", "musica", "sonido", "consola", "parlantes", "tornamesa"],
  barra: ["bar", "tragos", "barra de tragos", "barra libre", "bebidas", "mostrador", "cantina"],
  dulce: ["mesa dulce", "dulces", "torta", "tortas", "postre", "postres", "candy bar", "mesa de tortas", "mesa de postres", "torta de chocolate", "torta de zanahoria", "cupcakes"],
  columna: ["pilar", "poste", "columnas", "pilares"],
  bano: ["banos", "sanitario", "sanitarios", "toilette", "toilet", "wc", "lavabo", "tocador", "bano de mujeres", "bano de hombres"],
  cocina: ["cocinas", "office", "catering", "lavado", "cocinar"],
  entrada: ["ingreso", "acceso", "hall", "hall de entrada", "recepcion", "bienvenida", "puerta"],
  alfombra: ["alfombrado", "alfombra roja", "pasillo", "camino", "red carpet", "alfombra de pasillo"],
  galeria: ["galeria de fotos", "fotos", "muro de fotos", "pasillo de fotos", "exposicion", "hall de fotos"],
  exterior: ["jardin", "jardin exterior", "afuera", "parque", "patio", "aire libre", "terraza", "quincho"],
  estructura: ["cosa", "objeto", "otro", "caja", "mueble"],
  pileta: ["piscina", "pile", "natatorio", "agua", "pileta de natacion"],
  flores: ["flor", "rosas", "hortensias", "lavanda", "girasoles", "cantero", "arreglo floral", "ramo"],
  planta: ["plantas", "arbol", "olivo", "palmera", "cipres", "maceta", "macetas", "verde", "topiario"],
  luz: ["luces", "farol", "faroles", "candelabro", "antorcha", "velas", "iluminacion", "lampara"],
  arco: ["arco de flores", "altar", "ceremonia", "portico", "aro", "arco floral"],
  living: ["sillones", "sillon", "sofa", "lounge", "puff", "rincon", "estar"],
  mesaalta: ["mesa alta", "cocktail", "coctel", "periquera", "mesa de pie", "mesas altas"],
  escalera: ["escaleras", "escalones", "gradas", "escalinata"],
  cartel: ["bienvenida", "pizarron", "pizarra", "espejo", "letrero", "cartel"],
  fogonero: ["fogon", "fuego", "fogata", "brasero", "hoguera"],
};

/** Palabras que no dicen nada: "mesa DE los novios" es "mesa novios". */
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "y", "en", "con", "para", "al"]);

/** Orden de los grupos de la paleta: a igualdad de parecido, gana el que va primero. */
const ORDEN: Clase[] = [...CLASES_MESA, ...CLASES_ESTRUCTURA, ...CLASES_AFUERA, ...CLASES_DECO];

/** Quita tildes, pasa a minúscula y deja sólo letras y números separados por un espacio. */
export const normalizarBusqueda = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Cuántos cambios (letra de más, de menos, cambiada o traspuesta) separan dos palabras. */
function distancia(a: string, b: string): number {
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    d.push([]);
    for (let j = 0; j <= b.length; j++) d[i][j] = i === 0 ? j : j === 0 ? i : 0;
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Cuántos errores se perdonan según el largo: en palabras cortas, ninguno. */
const tolerancia = (t: string) => (t.length <= 3 ? 0 : t.length <= 7 ? 1 : 2);

/**
 * Qué tan parecida es una palabra escrita a una palabra del catálogo.
 * 0: igual o es el comienzo de ella ("pist" → "pista"). Más alto, más errores.
 * null: no se parece. Un plural cuenta como su singular ("mezas" → "meza").
 */
function parecidoExacto(t: string, w: string): number | null {
  if (w === t) return 0;
  if (t.length >= 2 && w.startsWith(t)) return 0.5;
  const max = tolerancia(t);
  if (!max) return null;
  const d = distancia(t, w);
  return d <= max ? d : null;
}

function parecido(t: string, w: string): number | null {
  const plural = t.length >= 4 && t.endsWith("s") ? parecidoExacto(t.slice(0, -1), w) : null;
  const normal = parecidoExacto(t, w);
  if (plural === null) return normal;
  if (normal === null) return plural + 0.25;
  return Math.min(normal, plural + 0.25);
}

/** Cómo encaja toda la búsqueda con una de las frases de una mesa o estructura. 0 = no encaja. */
function puntajeFrase(q: string, palabras: string[], frase: string): number {
  if (q === frase) return 100;
  if (frase.startsWith(q)) return 92;
  if (frase.split(" ").includes(q)) return 90;
  if (frase.includes(q)) return 85;

  // Cada palabra buscada tiene que parecerse a alguna palabra de la frase.
  let total = 0;
  for (const t of palabras) {
    let mejor: number | null = null;
    for (const w of frase.split(" ")) {
      const x = parecido(t, w);
      if (x !== null && (mejor === null || x < mejor)) mejor = x;
    }
    if (mejor === null) return 0;
    total += mejor;
  }
  return Math.max(0, 80 - total * 12);
}

const frasesDe = (c: Clase) => [normalizarBusqueda(CATALOGO[c].nombre), ...(SINONIMOS[c] ?? []).map(normalizarBusqueda)];

/**
 * Lo que encaja con lo escrito, del más parecido al menos. Vacío si no hay nada
 * que se parezca (sin llegar a 50 puntos).
 */
export function buscarSalon(texto: string): { clase: Clase; puntaje: number }[] {
  const q = normalizarBusqueda(texto);
  if (!q) return [];
  const todas = q.split(" ");
  const palabras = todas.filter((t) => !VACIAS.has(t));
  const usar = palabras.length ? palabras : todas;

  return ORDEN.map((clase) => ({ clase, puntaje: Math.max(...frasesDe(clase).map((f) => puntajeFrase(q, usar, f))) }))
    .filter((r) => r.puntaje >= 50)
    .sort((a, b) => b.puntaje - a.puntaje || ORDEN.indexOf(a.clase) - ORDEN.indexOf(b.clase));
}

/**
 * Cuando no encuentra nada, la palabra del catálogo más cercana a lo que se
 * escribió: "¿Quisiste decir «mesa»?". Null si no hay ninguna parecida.
 */
export function sugerirSalon(texto: string): string | null {
  const palabras = normalizarBusqueda(texto).split(" ").filter((t) => t && !VACIAS.has(t));
  if (!palabras.length) return null;
  let mejor: { palabra: string; costo: number } | null = null;
  for (const clase of ORDEN) {
    for (const frase of frasesDe(clase)) {
      for (const w of frase.split(" ")) {
        if (w.length < 3) continue;
        for (const t of palabras) {
          const x = distancia(t, w);
          if (x <= tolerancia(w) + 1 && (!mejor || x < mejor.costo)) mejor = { palabra: w, costo: x };
        }
      }
    }
  }
  return mejor?.palabra ?? null;
}

/** Un número para mostrar en metros, con coma: 1.5 → "1,5". */
const metros = (n: number) => String(Number(n.toFixed(2))).replace(".", ",");

/**
 * Lo que ocupa la pieza, para que se vea antes de ponerla: "1,5 × 1,5 m", y en
 * las mesas, cuántas sillas entran.
 */
export function medidaSalon(c: Clase) {
  const f = CATALOGO[c];
  const med = `${metros(f.ancho)} × ${metros(f.largo)} m`;
  if (f.tipo !== "mesa") return { med, sillas: null as number | null };
  return { med, sillas: capacidadSugerida(c, f.ancho, f.largo) };
}
