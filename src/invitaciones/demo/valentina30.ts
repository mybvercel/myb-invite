import type { InvitacionEscena } from "../tipos";

/**
 * Los 30 de Valentina, estilo Década (The Golden Decade). Invitación en
 * inglés: la fiesta es en Henley Beach, Adelaida. La casa exacta se confirma
 * más cerca de la fecha, por eso el mapa apunta al barrio.
 * El 3 de enero de 2027 es domingo. Atardecer en Henley ~20:29, amanecer ~6:05.
 */

const P = "/invitaciones/decada";
const mapa = (q: string) => `https://maps.google.com/?q=${encodeURIComponent(q)}`;

export const valentina30: InvitacionEscena = {
  slug: "valentina-30",
  origen: "cliente",
  estilo: "decada",
  plan: "completa",
  nombres: "Valentina",
  volanta: "Welcome to my golden decade",
  fecha: "3 de Enero 2027",
  escena: {
    compartir: `${P}/compartir.jpg`,
    evento: "Valentina's 30th · The Golden Decade",
    intro: [
      "Okay guys, we have a celebration! To celebrate my 30th birthday, I've decided to bring my favourite people together at a beautiful house in Henley Beach.",
      "For me, the most important thing is the moment itself and being surrounded by the people who have been there for me. Your presence is genuinely the biggest birthday gift I could ask for.",
    ],
    fotos: {},
    // "I Need Your Love" (Calvin Harris y Ellie Goulding), audio de estudio sin intro: suena entera desde el segundo 0.
    youtube: "e3atZ1OXfHU",
    traer: "Your favourite drinks and your best vibes",
    aportes: [
      { titulo: "The celebration", monto: "50", detalle: "Food, music, games and the whole night with us." },
      { titulo: "Celebration + overnight", monto: "80", detalle: "Just $30 extra to stay the night. The house has 9 beds.", duerme: true },
    ],
    gracias: "Let's make it one to remember",
  },
  cronograma: [
    { hora: "4:00 pm", titulo: "Doors open", detalle: "Settle in at the beach house" },
    { hora: "Golden hour", titulo: "Good food & music", detalle: "" },
    { hora: "8:29 pm", titulo: "Sunset over Henley", detalle: "" },
    { hora: "Late", titulo: "Games, laughs & dancing", detalle: "" },
    { hora: "6:05 am", titulo: "Until the sun rises again", detalle: "" },
  ],
  lugares: [{ tipo: "Fiesta", titulo: "Henley Beach", hora: "16:00", direccion: "Beach house · exact location to come", mapa: mapa("Henley Beach SA 5022, Australia") }],
  diseno: { acento: "#c9a45a", fondo: "#0e0d0b", fuente: "Georgia, serif", opacidadHero: 0.15 },
};
