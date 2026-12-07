import type { InvitacionEscena } from "../tipos";

/**
 * Demo del estilo Pasaporte: pasaporte de primera clase y tarjeta de embarque.
 * Pareja, salón y cuentas inventados; la dirección existe para que el mapa
 * muestre algo real. Fotos de Pexels (licencia libre).
 */

const P = "/invitaciones/pasaporte";
const mapa = (q: string) => `https://maps.google.com/?q=${encodeURIComponent(q)}`;

export const pasaporte: InvitacionEscena = {
  slug: "pasaporte",
  origen: "demo",
  estilo: "pasaporte",
  plan: "completa",
  nombres: "Clara & Martín",
  volanta: "Nos casamos",
  fecha: "13 de Noviembre 2027",
  musica: `${P}/musica.mp3`,
  frase: "Comenzamos el viaje más importante de nuestras vidas y queremos que nos acompañes.",
  escena: {
    compartir: `${P}/compartir.jpg`,
    evento: "Casamiento de Clara y Martín",
    intro: [],
    entrada: "Portón principal",
    fotos: {
      pasajeros: { src: `${P}/pasajeros.webp`, alt: "Clara y Martín abrazados frente a la montaña", foco: "50% 30%" },
      destino: { src: `${P}/destino.webp`, alt: "Clara y Martín abrazados en lo alto de la sierra", foco: "50% 40%" },
      mirador: { src: `${P}/mirador.webp`, alt: "Clara y Martín mirando las sierras al atardecer", foco: "40% 60%" },
    },
    paleta: [
      { nombre: "Azul rey", color: "#0b2f63" },
      { nombre: "Petróleo", color: "#0f4c5c" },
      { nombre: "Plata", color: "#b9bfc8" },
      { nombre: "Gris piedra", color: "#8a8f94" },
      { nombre: "Negro", color: "#16181c" },
    ],
    notas: [
      "La celebración es exclusivamente para adultos.",
      "El salón cuenta con estacionamiento propio.",
      "Habrá traslado de regreso a Córdoba a las 4:30.",
    ],
    bebidas: ["Vino", "Espumante", "Cerveza", "Tragos", "Sin alcohol"],
    gracias: "Te esperamos a bordo",
  },
  cronograma: [
    { hora: "19:30", titulo: "Ceremonia", detalle: "Les pedimos puntualidad" },
    { hora: "20:30", titulo: "Cóctel", detalle: "Recepción en la terraza" },
    { hora: "22:00", titulo: "Cena", detalle: "Salón principal" },
    { hora: "00:30", titulo: "Fiesta", detalle: "Apertura de la pista" },
    { hora: "04:30", titulo: "Cierre", detalle: "Desayuno y traslado de regreso" },
  ],
  lugares: [{ tipo: "Fiesta", titulo: "Estancia La Cumbre", hora: "19:30", direccion: "Camino a La Calera km 8, Córdoba", mapa: mapa("La Calera, Córdoba, Argentina") }],
  dressCode: { titulo: "Elegante", detalle: "Traje oscuro. Vestido largo o de cóctel." },
  regalo: { mensaje: "", banco: "Banco Nación", alias: "clara.martin.viaje", cbu: "0000000000000000000000", titular: "Clara Ferreyra" },
  cierreRsvp: "15 de Octubre 2027",
  diseno: { acento: "#0b2f63", fondo: "#f4f5f2", fuente: "Georgia, serif", opacidadHero: 0.15 },
};
