import type { InvitacionEscena } from "../tipos";

/**
 * Los 30 de Valentina, estilo Década (The Golden Decade). Invitación en
 * inglés: la fiesta es en Henley Beach, Adelaida. El mapa apunta al pin
 * exacto que mandó Valentina (maps.app.goo.gl/ovMDtQSNDR34fVSk7).
 * El 3 de enero de 2027 es domingo. Atardecer en Henley ~20:29.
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
      "Your presence is honestly the best gift I could ask for.",
    ],
    fotos: {},
    // "Higher Love" (Kygo y Whitney Houston), audio de estudio sin intro: suena entera desde el segundo 0.
    youtube: "WH-7Gemejd0",
    hasta: "till Valentina says otherwise",
    traer: "Just bring your favourite drinks, swimsuit and best vibes. I'll take care of the rest (hopefully Victoria will help).",
    // Falta el enlace para aportar: al cargarlo en `pago` aparece el botón "Contribute".
    gracias: "See you there",
  },
  cronograma: [
    { hora: "5:00 pm", titulo: "Settle in at the beach house", detalle: "" },
    { hora: "Golden hour", titulo: "Good food & music", detalle: "" },
    { hora: "8:29 pm", titulo: "Sunset over Henley", detalle: "" },
    { hora: "", titulo: "Games, laughs & dancing", detalle: "" },
    { hora: "", titulo: "Till Valentina says otherwise", detalle: "" },
  ],
  lugares: [{ tipo: "Fiesta", titulo: "Henley Beach", hora: "17:00", direccion: "109 Esplanade, Henley Beach South, SA 5022", mapa: mapa("-34.9291485,138.4962196") }],
  diseno: { acento: "#c9a45a", fondo: "#0e0d0b", fuente: "Georgia, serif", opacidadHero: 0.15 },
};
