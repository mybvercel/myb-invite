/**
 * La forma del panel del organizador: invitados, salón, mesas y estilo.
 *
 * Todo el estado de un evento es UN documento. Se guarda entero cada vez, con
 * número de versión: si dos personas editan a la vez desde dos celulares, el
 * servidor rechaza la versión vieja en vez de pisar cambios en silencio.
 *
 * Este módulo lo importan el servidor y el navegador: nada de `node:` acá.
 */

/* ── Planes ────────────────────────────────────────────────────
   Esencial y Completa llevan la lista de invitados sola. Completa + suma el
   salón, las mesas y el estilo del panel. */

export type Plan = "esencial" | "completa" | "completa-plus";

export const NOMBRE_PLAN: Record<Plan, string> = {
  esencial: "Esencial",
  completa: "Completa",
  "completa-plus": "Completa +",
};

export const esPlanCompleto = (p: Plan) => p === "completa-plus";

/* ── Invitados ─────────────────────────────────────────────── */

export type Estado = "pendiente" | "confirmado" | "no-viene";

export const ESTADOS: { id: Estado; nombre: string }[] = [
  { id: "pendiente", nombre: "Sin respuesta" },
  { id: "confirmado", nombre: "Confirmado" },
  { id: "no-viene", nombre: "No viene" },
];

/**
 * Una persona dentro de una fila de invitados. Una familia de cuatro es una
 * fila con cuatro miembros. Sólo hace falta guardarlos cuando tienen nombre
 * propio o se sientan aparte; el resto se deduce de `personas`.
 */
export type Miembro = {
  id: string;
  nombre: string;
  /** null: se sienta con su fila (`Invitado.mesa`). Con valor: en esa mesa, aparte. */
  mesa: string | null;
};

/** Dos filas que se sientan juntas o que se tienen que sentar lejos. */
export type Afinidad = {
  id: string;
  a: string;
  b: string;
  tipo: "juntos" | "separados";
};

export type Invitado = {
  id: string;
  nombre: string;
  /** Familia o grupo: "Familia Pérez", "Amigos de la facu". Se sientan juntos. */
  grupo: string;
  /** Cuántas personas representa esta fila. Una familia puede ser una fila. */
  personas: number;
  estado: Estado;
  telefono: string;
  comidas: string[];
  notas: string;
  /** Id de la mesa (un elemento del salón) o null si todavía no tiene lugar. */
  mesa: string | null;
  /** Las personas de la fila, con su nombre y, si se sientan aparte, su mesa. */
  miembros: Miembro[];
  /** "manual" si lo cargó el organizador; "rsvp" si apareció al confirmar. */
  origen: "manual" | "rsvp";
  /**
   * Nombres normalizados con los que este invitado confirmó o puede confirmar.
   * Así, si "Caro" confirma y el organizador la renombra a "Carolina Gómez",
   * la próxima confirmación sigue cayendo en la misma fila.
   */
  alias: string[];
  /** ISO de la última confirmación aplicada. Las más viejas se ignoran. */
  rsvp: string | null;
  cancion: string;
  /** Su invitación personal, si tiene. Ver `Enlace`. */
  enlace: Enlace | null;
};

/**
 * Una invitación personal: la misma invitación, con un link propio que dice
 * "Te esperamos, Familia Gómez" y sólo pregunta si vienen, cuántos y qué
 * comen. El token es el final de la URL: /i/<slug>/para/<token>.
 */
export type Enlace = {
  token: string;
  /** La línea grande. Ej: "Te esperamos, Familia Gómez". */
  saludo: string;
  /** Una línea chica opcional debajo. Ej: "Los esperamos también en la ceremonia". */
  nota: string;
  /** Hasta cuántas personas pueden confirmar con este link. */
  cupo: number;
};

/* ── Salón ─────────────────────────────────────────────────────
   Todo en metros. Las posiciones son del CENTRO del elemento: una mesa
   redonda se ubica por su centro y girar un rectángulo no lo desplaza. */

export type Clase =
  // Mesas
  | "redonda"
  | "rectangular"
  | "imperial"
  // Estructuras: ocupan lugar y no se pueden poner mesas encima
  | "pista"
  | "escenario"
  | "dj"
  | "barra"
  | "dulce"
  | "columna"
  | "bano"
  | "cocina"
  | "entrada"
  | "alfombra"
  | "living"
  | "mesaalta"
  | "escalera"
  | "estructura"
  // Afuera: van en el terreno, fuera de las paredes del salón
  | "exterior"
  | "galeria"
  | "pileta"
  // Decoración: no ocupan lugar ni chocan con nada
  | "flores"
  | "planta"
  | "luz"
  | "arco"
  | "cartel"
  | "fogonero";

export type Tipo = "mesa" | "estructura" | "zona" | "deco";

/** La forma de una pieza vista desde arriba, dentro de su ancho × largo. */
export type FormaPieza = "rect" | "redonda" | "ovalada" | "ele" | "semicirculo" | "organica" | "anillo";

export const NOMBRE_FORMA: Record<FormaPieza, string> = {
  rect: "Rectangular",
  redonda: "Redonda",
  ovalada: "Ovalada",
  ele: "En L",
  semicirculo: "Frente curvo",
  organica: "Orgánica",
  anillo: "Isla redonda",
};

/** Qué formas tiene cada pieza. La primera es la de siempre. */
export const FORMAS_DE: Partial<Record<Clase, FormaPieza[]>> = {
  pista: ["rect", "redonda", "ovalada"],
  escenario: ["rect", "semicirculo"],
  barra: ["rect", "ele", "anillo"],
  dulce: ["rect", "semicirculo"],
  estructura: ["rect", "redonda", "ovalada", "ele", "semicirculo"],
  exterior: ["rect", "ovalada", "organica", "ele"],
  galeria: ["rect", "ele"],
  pileta: ["rect", "ovalada", "organica"],
  flores: ["rect", "redonda", "ovalada"],
};

/* ── Puertas a medida ─────────────────────────────────────────
   Diseñadas por código (src/components/panel/puertas3d.ts) con la skill
   objetos-3d-eventos. `ancho` es el de la abertura que mejor le queda. */

export type Evento = "casamiento" | "xv" | "barmitzva";
export type GrupoPuerta = "simple" | "doble" | "arco" | "rustica";
export type FichaPuerta = { id: string; nombre: string; grupo: GrupoPuerta; ancho: number; eventos: Evento[] };

export const PUERTAS: FichaPuerta[] = [
  { id: "provenzal", nombre: "Provenzal blanca", grupo: "simple", ancho: 1, eventos: ["casamiento", "xv"] },
  { id: "nogal-tableros", nombre: "Nogal con tableros", grupo: "simple", ancho: 1, eventos: ["casamiento", "barmitzva"] },
  { id: "francesa-simple", nombre: "Francesa de vidrio repartido", grupo: "simple", ancho: 1, eventos: ["casamiento", "xv"] },
  { id: "vidrio-pivotante", nombre: "Vidrio templado pivotante", grupo: "simple", ancho: 1.2, eventos: ["casamiento", "xv", "barmitzva"] },
  { id: "espejada-dorada", nombre: "Espejada con marco dorado", grupo: "simple", ancho: 1, eventos: ["xv"] },
  { id: "francesa-doble", nombre: "Francesa doble", grupo: "doble", ancho: 2, eventos: ["casamiento", "xv"] },
  { id: "boiserie-doble", nombre: "Palaciega con boiserie", grupo: "doble", ancho: 2.2, eventos: ["casamiento", "xv", "barmitzva"] },
  { id: "capitone-doble", nombre: "Capitoné de terciopelo", grupo: "doble", ancho: 2.2, eventos: ["casamiento", "xv"] },
  { id: "laca-negra", nombre: "Laca negra y tiradores dorados", grupo: "doble", ancho: 2.2, eventos: ["casamiento", "barmitzva"] },
  { id: "industrial", nombre: "Hierro negro y vidrio", grupo: "doble", ancho: 2, eventos: ["casamiento", "xv", "barmitzva"] },
  { id: "dorada-palacio", nombre: "Dorada de palacio", grupo: "doble", ancho: 2.2, eventos: ["xv", "casamiento"] },
  { id: "hierro-vidrio", nombre: "Hierro forjado y vidrio", grupo: "doble", ancho: 2, eventos: ["casamiento"] },
  { id: "vitral-clasico", nombre: "Con vitral clásico", grupo: "doble", ancho: 2, eventos: ["casamiento", "barmitzva"] },
  { id: "vitral-azul", nombre: "Vitral azul y dorado", grupo: "doble", ancho: 2, eventos: ["barmitzva", "casamiento"] },
  { id: "arco-madera", nombre: "Arco de madera con abanico", grupo: "arco", ancho: 2, eventos: ["casamiento", "barmitzva"] },
  { id: "arco-hierro", nombre: "Portón de hierro en arco", grupo: "arco", ancho: 2.2, eventos: ["casamiento"] },
  { id: "princesa", nombre: "Princesa rosa y dorada", grupo: "arco", ancho: 2, eventos: ["xv"] },
  { id: "pivotante-madera", nombre: "Pivotante de listones", grupo: "arco", ancho: 1.6, eventos: ["casamiento", "barmitzva"] },
  { id: "granero", nombre: "Granero corrediza", grupo: "rustica", ancho: 1.4, eventos: ["casamiento", "xv"] },
  { id: "granero-doble", nombre: "Granero doble en X", grupo: "rustica", ancho: 2.2, eventos: ["casamiento"] },
  { id: "cortinado", nombre: "Cortinado de terciopelo", grupo: "rustica", ancho: 2.4, eventos: ["casamiento", "xv", "barmitzva"] },
];
const PUERTAS_LISTA = () => PUERTAS.map((p) => ({ id: p.id, nombre: p.nombre }));

/** Variantes de cada pieza (qué flor, qué planta, qué luz). La primera es la de siempre. */
export const VARIANTES: Partial<Record<Clase, { id: string; nombre: string }[]>> = {
  flores: [
    { id: "rosas", nombre: "Rosas" },
    { id: "blancas", nombre: "Jardín blanco" },
    { id: "hortensias", nombre: "Hortensias" },
    { id: "lavanda", nombre: "Lavanda" },
    { id: "girasoles", nombre: "Girasoles" },
    { id: "silvestres", nombre: "Silvestres" },
  ],
  planta: [
    { id: "olivo", nombre: "Olivo" },
    { id: "palmera", nombre: "Palmera" },
    { id: "cipres", nombre: "Ciprés" },
    { id: "topiario", nombre: "Topiario en maceta" },
    { id: "maceta", nombre: "Maceta con verde" },
    { id: "ficus", nombre: "Planta alta en maceta de barro" },
    { id: "hojas", nombre: "Planta de hojas grandes" },
    { id: "pachira", nombre: "Pachira" },
    { id: "aloe", nombre: "Aloe en maceta blanca" },
  ],
  luz: [
    { id: "farol", nombre: "Farol de pie" },
    { id: "farola", nombre: "Farola antigua" },
    { id: "farol-madera", nombre: "Farol de madera en el piso" },
    { id: "farol-antiguo", nombre: "Farol de aceite" },
    { id: "faroles-velas", nombre: "Faroles con velas" },
    { id: "candelabro", nombre: "Candelabro" },
    { id: "antorcha", nombre: "Antorcha" },
    { id: "velas", nombre: "Velas en el piso" },
  ],
  arco: [
    { id: "floral", nombre: "Arco floral" },
    { id: "madera", nombre: "Pórtico de madera" },
    { id: "circular", nombre: "Aro con flores" },
  ],
  exterior: [
    { id: "arboles", nombre: "Árboles" },
    { id: "olivos", nombre: "Olivos" },
    { id: "palmeras", nombre: "Palmeras" },
    { id: "sin", nombre: "Sin árboles" },
  ],
  pista: [
    { id: "damero", nombre: "Damero" },
    { id: "led", nombre: "Luces LED" },
    { id: "madera", nombre: "Madera" },
    { id: "marmol", nombre: "Mármol" },
  ],
  entrada: [{ id: "abierta", nombre: "Abertura sin puerta" }, ...PUERTAS_LISTA()],
  escenario: [
    { id: "simple", nombre: "Tarima" },
    { id: "truss", nombre: "Con truss y luces" },
    { id: "led", nombre: "Con pantalla LED" },
  ],
  dj: [
    { id: "cabina", nombre: "Cabina" },
    { id: "truss", nombre: "Cabina con truss y luces" },
  ],
  living: [
    { id: "clasico", nombre: "Clásico" },
    { id: "chester", nombre: "Chester negro" },
    { id: "moderno", nombre: "Moderno" },
  ],
  mesaalta: [
    { id: "funda", nombre: "Con funda blanca" },
    { id: "madera", nombre: "De madera" },
  ],
  escalera: [
    { id: "marmol", nombre: "Mármol" },
    { id: "madera", nombre: "Madera" },
  ],
  cartel: [
    { id: "pizarron", nombre: "Pizarrón de bienvenida" },
    { id: "espejo", nombre: "Espejo de bienvenida" },
  ],
};

export const varianteDe = (e: { clase: Clase; variante?: string }) => e.variante ?? VARIANTES[e.clase]?.[0]?.id ?? "";
export const formaDe = (e: { clase: Clase; forma?: FormaPieza }): FormaPieza => e.forma ?? FORMAS_DE[e.clase]?.[0] ?? "rect";

/** Cómo queda la puerta en el plano, y cómo se anima al verla abrirse. */
export type EstadoPuerta = "cerrada" | "entreabierta" | "abierta";
export const ESTADOS_PUERTA: { id: EstadoPuerta; nombre: string }[] = [
  { id: "cerrada", nombre: "Cerrada" },
  { id: "entreabierta", nombre: "Entreabierta" },
  { id: "abierta", nombre: "Abierta de par en par" },
];
export const ANIMACIONES_PUERTA: { id: string; nombre: string }[] = [
  { id: "gala", nombre: "Apertura de gala (juntas)" },
  { id: "una", nombre: "Una hoja por vez" },
  { id: "lenta", nombre: "Lenta y dramática" },
  { id: "rapida", nombre: "Rápida" },
];
export const ANIMACIONES_TELON: { id: string; nombre: string }[] = [
  { id: "costados", nombre: "Telón que se abre a los costados" },
  { id: "sube", nombre: "Telón que sube" },
];

export type LucesZona = "ninguna" | "guirnaldas" | "faroles";
export const LUCES_ZONA: { id: LucesZona; nombre: string }[] = [
  { id: "ninguna", nombre: "Sin luces" },
  { id: "guirnaldas", nombre: "Guirnaldas de focos" },
  { id: "faroles", nombre: "Faroles en el borde" },
];

export type TechoGaleria = "pergola" | "cubierta" | "lona";
export const TECHOS_GALERIA: { id: TechoGaleria; nombre: string }[] = [
  { id: "pergola", nombre: "Pérgola de vigas" },
  { id: "cubierta", nombre: "Techada" },
  { id: "lona", nombre: "Velas de lona" },
];

export type Elemento = {
  id: string;
  tipo: Tipo;
  clase: Clase;
  nombre: string;
  /** Centro, en metros desde la esquina superior izquierda del plano. */
  x: number;
  y: number;
  /** En redondas, ancho = largo = diámetro. */
  ancho: number;
  largo: number;
  giro: 0 | 90;
  /** Sólo mesas. */
  capacidad?: number;
  /**
   * Sólo mesas: las familias o grupos de esta mesa ("Familia Gómez"). Si está
   * prendido `porEtiqueta`, quien confirme siendo de ese grupo cae acá solo.
   */
  etiquetas?: string[];
  /** Sólo mesas: la de los novios. Va primera y se marca distinto. */
  principal?: boolean;
  /** No se mueve al arrastrar ni con las flechas hasta que se desbloquee. */
  bloqueado?: boolean;
  /** Sólo zonas: de qué es el piso. Si falta, el de siempre de esa zona. */
  piso?: Piso;
  /** Forma vista desde arriba (ver FORMAS_DE). Si falta, la de siempre. */
  forma?: FormaPieza;
  /** Qué flor, planta o luz es (ver VARIANTES). */
  variante?: string;
  /** Sólo zonas: luces colgadas o faroles. */
  luces?: LucesZona;
  /** Sólo galerías: qué la cubre. */
  techo?: TechoGaleria;
  /** Sólo entradas con puerta: cómo queda y cómo se anima. */
  estado?: EstadoPuerta;
  animacion?: string;
};

/* ── Pisos ─────────────────────────────────────────────────────
   El del salón y el de cada zona (jardín, galería). Se dibujan en el plano y
   en la vista 3D con el mismo patrón. */

export type Piso = "porcelanato" | "madera" | "espiga" | "marmol" | "terrazo" | "cemento" | "damero" | "pasto" | "deck" | "laja" | "adoquin" | "ladrillo" | "grava" | "arena";

export const PISOS: { id: Piso; nombre: string; afuera: boolean }[] = [
  { id: "porcelanato", nombre: "Porcelanato", afuera: false },
  { id: "madera", nombre: "Parquet de madera", afuera: false },
  { id: "espiga", nombre: "Parquet en espiga", afuera: false },
  { id: "marmol", nombre: "Mármol", afuera: false },
  { id: "terrazo", nombre: "Terrazo", afuera: false },
  { id: "cemento", nombre: "Cemento alisado", afuera: false },
  { id: "damero", nombre: "Calcáreo damero", afuera: false },
  { id: "pasto", nombre: "Pasto", afuera: true },
  { id: "deck", nombre: "Deck de madera", afuera: true },
  { id: "laja", nombre: "Laja de piedra", afuera: true },
  { id: "adoquin", nombre: "Adoquín", afuera: true },
  { id: "ladrillo", nombre: "Ladrillo", afuera: true },
  { id: "grava", nombre: "Piedra partida", afuera: true },
  { id: "arena", nombre: "Arena (playa)", afuera: true },
];

/** El piso que tiene una zona cuando nadie lo eligió. */
export const pisoDeZona = (e: { clase: Clase; piso?: Piso }): Piso => e.piso ?? (e.clase === "galeria" ? "laja" : "pasto");

/** Forma del edificio: rectangular, en L, en U u ochavado (esquinas cortadas). */
export type FormaSalon = "rect" | "ele" | "u" | "ochavado";
export const FORMAS_SALON: { id: FormaSalon; nombre: string }[] = [
  { id: "rect", nombre: "Rectangular" },
  { id: "ele", nombre: "En L" },
  { id: "u", nombre: "En U" },
  { id: "ochavado", nombre: "Ochavado" },
];

/** Dónde está el recorte: una esquina (en L) o un lado (en U). n = arriba, s = abajo, o = izquierda, e = derecha. */
export type Donde = "no" | "ne" | "so" | "se" | "n" | "s" | "e" | "o";

export type Recorte = { ancho: number; largo: number; donde: Donde };

/** Metros de terreno alrededor del salón: ahí van el jardín, la galería y la pileta. */
export type Terreno = { arriba: number; abajo: number; izquierda: number; derecha: number };

export type TechoSalon = "cerrado" | "vidrio" | "carpa" | "abierto";
export const TECHOS_SALON: { id: TechoSalon; nombre: string }[] = [
  { id: "cerrado", nombre: "Techo cerrado" },
  { id: "vidrio", nombre: "Techo de vidrio" },
  { id: "carpa", nombre: "Carpa con picos" },
  { id: "abierto", nombre: "Al aire libre" },
];

export type LucesSalon = "calidas" | "guirnaldas" | "aranas" | "velas" | "aranas-velas" | "faroles-colgantes";
export const LUCES_SALON: { id: LucesSalon; nombre: string }[] = [
  { id: "calidas", nombre: "Luz cálida general" },
  { id: "guirnaldas", nombre: "Guirnaldas de focos" },
  { id: "aranas", nombre: "Arañas de cristal" },
  { id: "velas", nombre: "Velas en las mesas" },
  { id: "aranas-velas", nombre: "Arañas de velas" },
  { id: "faroles-colgantes", nombre: "Faroles colgantes" },
];

export type EstiloSilla = "tiffany" | "crossback" | "ghost" | "plegable" | "comedor" | "blanca" | "vintage" | "luis";
export const SILLAS: { id: EstiloSilla; nombre: string }[] = [
  { id: "tiffany", nombre: "Tiffany dorada" },
  { id: "crossback", nombre: "Crossback de madera" },
  { id: "ghost", nombre: "Ghost transparente" },
  { id: "plegable", nombre: "Plegable blanca" },
  { id: "comedor", nombre: "Tapizada de cuero" },
  { id: "blanca", nombre: "Madera blanca" },
  { id: "vintage", nombre: "Vintage celeste" },
  { id: "luis", nombre: "Luis XV tapizada" },
];

export type Centro = "bajos" | "altos" | "velas" | "florero" | "faroles" | "candelabros" | "ninguno";
export const CENTROS: { id: Centro; nombre: string }[] = [
  { id: "bajos", nombre: "Flores bajas" },
  { id: "altos", nombre: "Arreglos altos" },
  { id: "florero", nombre: "Florero con flores" },
  { id: "candelabros", nombre: "Candelabros de bronce" },
  { id: "faroles", nombre: "Faroles con velas" },
  { id: "velas", nombre: "Velas" },
  { id: "ninguno", nombre: "Sin centro" },
];

export type Mantel = "blanco" | "lino" | "madera";
export const MANTELES: { id: Mantel; nombre: string }[] = [
  { id: "blanco", nombre: "Mantel blanco" },
  { id: "lino", nombre: "Mantel de lino" },
  { id: "madera", nombre: "Sin mantel (madera)" },
];

export type Salon = {
  /** Metros: el rectángulo que encierra al salón (el edificio, sin el terreno). */
  ancho: number;
  largo: number;
  elementos: Elemento[];
  /** El piso del salón. Si falta, porcelanato. */
  piso?: Piso;
  forma?: FormaSalon;
  /** En L y en U: el pedazo que no es salón (en L puede ser jardín). */
  recorte?: Recorte;
  /** Ochavado: cuántos metros se cortan en cada esquina. */
  ochava?: number;
  terreno?: Terreno;
  techo?: TechoSalon;
  luces?: LucesSalon;
  sillas?: EstiloSilla;
  centros?: Centro;
  manteles?: Mantel;
  /** Paredes con ventanales de vidrio. */
  ventanales?: boolean;
};

/* ── Estilo del panel ──────────────────────────────────────── */

export type Base = "papel" | "blanco" | "noche";
export type Fuente = "instrument" | "cormorant" | "montserrat";

export type Tema = {
  acento: string;
  base: Base;
  fuente: Fuente;
};

/* ── Equipo: quién se encarga de qué ─────────────────────────── */

export type Rubro =
  | "salon"
  | "catering"
  | "fotografia"
  | "video"
  | "musica"
  | "luces"
  | "ambientacion"
  | "torta"
  | "vestuario"
  | "belleza"
  | "ceremonia"
  | "show"
  | "cotillon"
  | "souvenirs"
  | "transporte"
  | "alojamiento"
  | "organizacion"
  | "otro";

export const RUBROS: { id: Rubro; nombre: string }[] = [
  { id: "salon", nombre: "Salón" },
  { id: "catering", nombre: "Catering" },
  { id: "fotografia", nombre: "Fotografía" },
  { id: "video", nombre: "Video" },
  { id: "musica", nombre: "DJ y música" },
  { id: "luces", nombre: "Luces y sonido" },
  { id: "ambientacion", nombre: "Ambientación y flores" },
  { id: "torta", nombre: "Torta y mesa dulce" },
  { id: "vestuario", nombre: "Vestuario" },
  { id: "belleza", nombre: "Maquillaje y peinado" },
  { id: "ceremonia", nombre: "Ceremonia" },
  { id: "show", nombre: "Show y animación" },
  { id: "cotillon", nombre: "Cotillón" },
  { id: "souvenirs", nombre: "Souvenirs" },
  { id: "transporte", nombre: "Traslados" },
  { id: "alojamiento", nombre: "Alojamiento" },
  { id: "organizacion", nombre: "Organización" },
  { id: "otro", nombre: "Otro" },
];

export const nombreRubro = (r: Rubro | null) => RUBROS.find((x) => x.id === r)?.nombre ?? "";

export type EstadoProveedor = "buscando" | "cotizando" | "contratado" | "descartado";

/** Un proveedor o alguien del entorno (la tía que hace los souvenirs). */
export type Responsable = {
  id: string;
  rubro: Rubro;
  nombre: string;
  contacto: string;
  telefono: string;
  email: string;
  estado: EstadoProveedor;
  /** true si es alguien del entorno y no un proveedor que cobra. */
  esPersona: boolean;
  notas: string;
};

/* ── Checklist ─────────────────────────────────────────────── */

export type Etapa = "12m" | "9m" | "6m" | "3m" | "1m" | "semana" | "dia" | "despues";

/** Cuántos días antes del evento vence cada etapa (negativo: después). */
export const ETAPAS: { id: Etapa; nombre: string; dias: number }[] = [
  { id: "12m", nombre: "Un año antes o más", dias: 365 },
  { id: "9m", nombre: "Nueve meses antes", dias: 270 },
  { id: "6m", nombre: "Seis meses antes", dias: 180 },
  { id: "3m", nombre: "Tres meses antes", dias: 90 },
  { id: "1m", nombre: "El último mes", dias: 30 },
  { id: "semana", nombre: "La última semana", dias: 7 },
  { id: "dia", nombre: "El día", dias: 0 },
  { id: "despues", nombre: "Después", dias: -14 },
];

export type Plantilla = "casamiento" | "quince" | "cumple" | "empresa";

export type Tarea = {
  id: string;
  titulo: string;
  hecha: boolean;
  /** ISO de cuándo se tildó. */
  hechaEl: string;
  etapa: Etapa;
  /** "AAAA-MM-DD". Vacío: sale de la etapa y la fecha del evento. */
  vence: string;
  responsableId: string | null;
  rubro: Rubro | null;
  notas: string;
  origen: "plantilla" | "manual";
};

/* ── Presupuesto ─────────────────────────────────────────────
   Pesos y dólares conviven: cada cotización y cada pago lleva su moneda y se
   suman por separado. El dólar de referencia es opcional y sólo sirve para
   mostrar un total en pesos. */

export type Moneda = "ARS" | "USD";

export const MONEDAS: Moneda[] = ["ARS", "USD"];

/** Una cotización que pasó un proveedor. Una sola por rubro es la elegida. */
export type Cotizacion = {
  id: string;
  rubro: Rubro;
  responsableId: string | null;
  descripcion: string;
  monto: number;
  moneda: Moneda;
  elegida: boolean;
  notas: string;
};

export type Pago = {
  id: string;
  rubro: Rubro;
  responsableId: string | null;
  concepto: string;
  monto: number;
  moneda: Moneda;
  /** "AAAA-MM-DD" o "". */
  vence: string;
  pagado: boolean;
  /** "AAAA-MM-DD" o "". */
  pagadoEl: string;
};

export type Presupuesto = {
  /** Lo máximo que quieren gastar, por moneda. 0 = sin tope. */
  tope: Record<Moneda, number>;
  /** Cuántos pesos vale un dólar para sumar todo en pesos. 0 = no se suma. */
  dolar: number;
};

/* ── Cronograma del día ──────────────────────────────────────── */

/** Un momento de la fiesta, minuto a minuto. Es lo que se le pasa al DJ, al fotógrafo y al salón. */
export type Momento = {
  id: string;
  /** "HH:MM". */
  hora: string;
  titulo: string;
  lugar: string;
  /** Ids del equipo que tienen que estar atentos a este momento. */
  responsables: string[];
  notas: string;
};

/* ── Ajustes ─────────────────────────────────────────────────
   Todo lo automático es opcional: hay parejas que quieren decidir silla por
   silla, y el panel no puede decidir por ellas sin permiso. */

export type Ajustes = {
  /** Quien confirma va solo a una mesa con lugar. */
  autoSentar: boolean;
  /** Quien confirma y es de un grupo etiquetado va a la mesa de ese grupo. */
  porEtiqueta: boolean;
  /** Evento cerrado: sólo confirma quien tiene su link personal. */
  cerrado: boolean;
  /** ISO. Las confirmaciones posteriores son "novedades" sin ver. */
  vistoHasta: string;
  /** "AAAA-MM-DD": hasta cuándo pueden confirmar. Vacío: sale del texto de la invitación. */
  limite: string;
};

export const AJUSTES_INICIALES: Ajustes = {
  autoSentar: false,
  porEtiqueta: true,
  cerrado: false,
  vistoHasta: new Date(0).toISOString(),
  limite: "",
};

/* ── El documento ──────────────────────────────────────────── */

export type DocPanel = {
  version: number;
  actualizado: string;
  invitados: Invitado[];
  salon: Salon;
  tema: Tema;
  ajustes: Ajustes;
  /**
   * Confirmaciones descartadas: nombre normalizado → ISO. Las confirmaciones
   * de ese nombre hasta esa fecha no vuelven a aparecer. Sin esto, borrar a
   * alguien que confirmó sería inútil: reaparecería en la próxima lectura.
   */
  descartes: Record<string, string>;
  /** Proveedores y personas que se encargan de algo. */
  equipo: Responsable[];
  tareas: Tarea[];
  /** Qué plantilla de checklist se cargó. Vacío: todavía no eligieron. */
  plantilla: Plantilla | "";
  cotizaciones: Cotizacion[];
  pagos: Pago[];
  presupuesto: Presupuesto;
  momentos: Momento[];
  afinidades: Afinidad[];
};

export const docVacio = (acento = "#2e6f4e"): DocPanel => ({
  version: 0,
  actualizado: new Date(0).toISOString(),
  invitados: [],
  salon: { ancho: 24, largo: 16, elementos: [] },
  tema: { acento, base: "papel", fuente: "instrument" },
  ajustes: { ...AJUSTES_INICIALES },
  descartes: {},
  equipo: [],
  tareas: [],
  plantilla: "",
  cotizaciones: [],
  pagos: [],
  presupuesto: { tope: { ARS: 0, USD: 0 }, dolar: 0 },
  momentos: [],
  afinidades: [],
});
