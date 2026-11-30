import type { InvitacionEscena } from "../tipos";

/**
 * Tres invitaciones de XV hechas sobre referencias (2026-11-27). Quinceañeras,
 * familias y salones inventados; cuentas inválidas; las direcciones existen
 * para que el mapa muestre algo real. Fotos de Pexels, flores de Redouté
 * (dominio público) y música de partituras de dominio público.
 */
const mapa = (q: string) => `https://maps.google.com/?q=${encodeURIComponent(q)}`;

const A = "/invitaciones/xv-arco";
export const xvArco: InvitacionEscena = {
  slug: "xv-arco",
  origen: "demo",
  estilo: "arco",
  plan: "completa",
  nombres: "Martina",
  volanta: "Mis XV Años",
  fecha: "13 de Marzo 2027",
  musica: `${A}/musica.mp3`,
  frase: "Hay momentos que se guardan para siempre en el corazón. Por eso quiero compartir con vos esta noche tan soñada.",
  diseno: { acento: "#b08a4a", fondo: "#f7f3ec", fuente: "Pinyon Script", opacidadHero: 0 },
  escena: {
    compartir: `${A}/compartir.jpg`,
    evento: "XV de Martina",
    intro: ["Acompañame en este día tan especial junto a"],
    fotos: {
      retrato: { src: `${A}/retrato.webp`, alt: "Martina con su vestido rosa en el jardín", foco: "50% 30%" },
      tiara: { src: `${A}/tiara.webp`, alt: "Martina acomodándose la tiara", foco: "50% 30%" },
      ramo: { src: `${A}/ramo-foto.webp`, alt: "Martina sonriendo con su ramo de rosas", foco: "45% 35%" },
    },
    padres: [
      { titulo: "Mis padres", nombres: ["Rodrigo Álvarez", "Carolina Ríos"] },
      { titulo: "Mis padrinos", nombres: ["Diego Ferrer", "Lucía Paz"] },
    ],
    notas: ["Con cariño te pedimos evitar el rosa pastel: está reservado para la quinceañera."],
    gracias: "¡Te espero!",
  },
  lugares: [
    { tipo: "Ceremonia", titulo: "Basílica del Santísimo Sacramento", hora: "19:00", direccion: "San Martín 1039, Retiro, Buenos Aires", mapa: mapa("San Martín 1039, Buenos Aires") },
    { tipo: "Fiesta", titulo: "Quinta Los Aromos", hora: "21:00", direccion: "Av. del Libertador 14500, Martínez, Buenos Aires", mapa: mapa("Av. del Libertador 14500, Martínez, Buenos Aires") },
  ],
  cronograma: [
    { hora: "21:00", titulo: "Llegada" },
    { hora: "22:00", titulo: "Vals" },
    { hora: "22:30", titulo: "Sesión de fotos" },
    { hora: "23:30", titulo: "Fiesta" },
    { hora: "04:00", titulo: "Despedida" },
  ],
  dressCode: { titulo: "Elegante", detalle: "" },
  regalo: { mensaje: "Tu presencia es mi mejor regalo. Si querés hacerme un detalle, podés hacerlo por transferencia.", banco: "Transferencia bancaria", alias: "martina.mis.xv", cbu: "0000000000000000000000", titular: "Carolina Ríos" },
  cierreRsvp: "20 de Febrero 2027",
};

const M = "/invitaciones/xv-mono";
export const xvMono: InvitacionEscena = {
  slug: "xv-mono",
  origen: "demo",
  estilo: "mono",
  plan: "completa",
  nombres: "Catalina",
  volanta: "Mis XV",
  fecha: "21 de Agosto 2027",
  musica: `${M}/musica.mp3`,
  frase: "Celebremos juntos mi gran noche, con baile, alegría y recuerdos que no se olvidan.",
  diseno: { acento: "#b3164f", fondo: "#ffffff", fuente: "Bodoni Moda", opacidadHero: 0 },
  escena: {
    compartir: `${M}/compartir.jpg`,
    evento: "XV de Catalina",
    intro: ["Estás invitado", "Una noche de alegría, tradición y nuevos comienzos te espera."],
    fotos: {
      portada: { src: `${M}/portada.webp`, alt: "Catalina con su vestido rosa y tiara de cristales", foco: "50% 28%" },
      uno: { src: `${M}/polaroid-1.webp`, alt: "Catalina sonriendo con su tiara", foco: "50% 30%" },
      dos: { src: `${M}/polaroid-2.webp`, alt: "Catalina sentada con su ramo de plumas", foco: "50% 35%" },
    },
    gracias: "¡Nos vemos en la pista!",
  },
  lugares: [
    { tipo: "Fiesta", titulo: "Casa Magnolia", hora: "21:30", direccion: "Av. Figueroa Alcorta 3415, Palermo, Buenos Aires", mapa: mapa("Av. Figueroa Alcorta 3415, Buenos Aires") },
  ],
  dressCode: { titulo: "Elegante", detalle: "El rosa es de la quinceañera" },
  trivia: [
    { q: "¿Qué pide Catalina cada vez que salimos a comer?", opciones: ["Sushi", "Milanesa con papas", "Pizza"], correcta: 0, dato: "Sushi siempre. Y siempre le sobran los palitos." },
    { q: "¿Qué serie vio tres veces seguidas?", opciones: ["Stranger Things", "Bridgerton", "Friends"], correcta: 1, dato: "Bridgerton. De ahí salió la idea del vestido." },
    { q: "¿Qué no puede faltar en su fiesta?", opciones: ["Karaoke", "Mesa de dulces", "Cabina de fotos"], correcta: 2, dato: "La cabina de fotos. Vas a salir en todas." },
  ],
  cierreRsvp: "1 de Agosto 2027",
};

const S = "/invitaciones/xv-sobre";
export const xvSobre: InvitacionEscena = {
  slug: "xv-sobre",
  origen: "demo",
  estilo: "sobre",
  plan: "completa",
  nombres: "Julieta",
  volanta: "Mis XV Años",
  fecha: "17 de Julio 2027",
  musica: `${S}/musica.mp3`,
  frase: "Con gran ilusión, mi familia y yo te invitamos a celebrar",
  diseno: { acento: "#8f7aa8", fondo: "#f3efe4", fuente: "Pinyon Script", opacidadHero: 0 },
  escena: {
    compartir: `${S}/compartir.jpg`,
    evento: "XV de Julieta",
    intro: ["Te espero en"],
    fotos: {
      retrato: { src: `${S}/retrato.webp`, alt: "Julieta con su vestido lila y su ramo", foco: "50% 30%" },
      casa: { src: `${S}/casa.webp`, alt: "Julieta en el jardín de la casona", foco: "50% 40%" },
      espalda: { src: `${S}/espalda.webp`, alt: "Julieta de espaldas, con el moño del vestido", foco: "50% 45%" },
      piso: { src: `${S}/piso.webp`, alt: "Julieta recostada sobre su vestido en el pasto", foco: "50% 50%" },
    },
    monograma: ["J", "M"],
    paleta: [
      { nombre: "Marfil", color: "#f4ead6" },
      { nombre: "Durazno", color: "#ecc4a0" },
      { nombre: "Salvia", color: "#a7b293" },
      { nombre: "Rosa viejo", color: "#e0aeb0" },
      { nombre: "Celeste", color: "#b9cbe0" },
      { nombre: "Caramelo", color: "#c39066" },
      { nombre: "Manteca", color: "#efdc9c" },
    ],
    notas: ["El lila está reservado para Julieta"],
    gracias: "¡Te espero!",
  },
  lugares: [
    { tipo: "Fiesta", titulo: "Casona Santa Inés", hora: "20:00", direccion: "Tucumán 300, Pilar, Buenos Aires", mapa: mapa("Tucumán 300, Pilar, Buenos Aires") },
  ],
  cronograma: [
    { hora: "20:00", titulo: "Cóctel de bienvenida" },
    { hora: "21:00", titulo: "Recepción" },
    { hora: "22:30", titulo: "Vals" },
    { hora: "23:00", titulo: "Apertura de pista" },
    { hora: "02:00", titulo: "Fin de la fiesta" },
  ],
  dressCode: { titulo: "Black Tie", detalle: "Para que todo combine, te sugiero estos tonos" },
  regalo: { mensaje: "Tu compañía es el mejor regalo. Si querés sumar algo, este es el alias.", banco: "Transferencia bancaria", alias: "julieta.xv.lila", cbu: "0000000000000000000000", titular: "Julieta Medina" },
  cierreRsvp: "1 de Julio 2027",
};

/* xvSobre queda sin publicar: se muestra sólo en local hasta que Benjamín lo apruebe. */
export const quince = [xvArco, xvMono];
