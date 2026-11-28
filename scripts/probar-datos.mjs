/**
 * Prueba de los datos del panel: que un documento viejo se normalice, que el
 * servidor corte lo que no corresponde y que las plantillas no se dupliquen.
 * Correr con `node scripts/probar-datos.mjs`.
 */
import { createJiti } from "jiti";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(raiz, "src") } });

const { docVacio } = await jiti.import("../src/panel/tipos.ts");
const { normalizar, sanearDoc, venceTarea, tareasAtrasadas, progresoChecklist, totalesPresupuesto, proximosPagos, rubrosSinCubrir, formatearMonto, ordenarMomentos, horaSiguiente, miembrosDe, asientos, ocupacion, ocupantes, porSentar, conMiembro, sentar, afinidadesRotas, agenda, urgentes, hoyISO, diasHasta } = await jiti.import("../src/panel/logica.ts");
const { generarIcs } = await jiti.import("../src/panel/ics.ts");
const { buscarSalon, sugerirSalon, medidaSalon } = await jiti.import("../src/panel/buscar.ts");
const { aplicarPlantilla, momentosDe, PLANTILLAS } = await jiti.import("../src/panel/plantillas.ts");

let fallas = 0;
const igual = (nombre, real, esperado) => {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) fallas++;
  console.log(`${ok ? "ok   " : "FALLA"} ${nombre}${ok ? "" : `  → ${JSON.stringify(real)} (esperaba ${JSON.stringify(esperado)})`}`);
};

// 1. Un panel guardado antes de que existieran el checklist y el equipo.
const viejo = { version: 3, actualizado: new Date().toISOString(), invitados: [], salon: { ancho: 20, largo: 10, elementos: [] }, tema: {}, ajustes: {}, descartes: {} };
const n = normalizar(viejo, "#2e6f4e");
igual("doc viejo: sin tareas ni equipo", [n.tareas.length, n.equipo.length, n.plantilla], [0, 0, ""]);

// 2. Plantilla: carga todo y una segunda vez no duplica.
let d = docVacio();
d = aplicarPlantilla(d, "casamiento");
const total = PLANTILLAS.find((p) => p.id === "casamiento").filas.length;
igual("casamiento carga todas las tareas", d.tareas.length, total);
igual("la plantilla queda anotada", d.plantilla, "casamiento");
const dos = aplicarPlantilla(d, "casamiento");
igual("aplicar dos veces no duplica", dos.tareas.length, total);
const mezcla = aplicarPlantilla(d, "quince");
igual("otra plantilla suma sin repetir lo común", mezcla.tareas.length > total && mezcla.tareas.length < total + PLANTILLAS.find((p) => p.id === "quince").filas.length, true);

// 3. El servidor corta y limpia.
const sucio = {
  ...d,
  equipo: [{ id: "e1", rubro: "inventado", nombre: "Estudio Luz", estado: "x", telefono: "1".repeat(100) }, { id: "e2", nombre: "  " }],
  tareas: [
    { id: "t1", titulo: "Contratar fotógrafo", etapa: "9m", responsableId: "e1", rubro: "fotografia", vence: "2026-09-15", hecha: true, hechaEl: "no es fecha" },
    { id: "t2", titulo: "Tarea huérfana", etapa: "mil años", responsableId: "no-existe", vence: "mañana" },
    { id: "t1", titulo: "Id repetido" },
    { titulo: "" },
  ],
  plantilla: "boda-inventada",
};
const s = sanearDoc(sucio, docVacio());
igual("rubro inválido pasa a 'otro'", s.equipo[0].rubro, "otro");
igual("estado inválido pasa a 'contratado'", s.equipo[0].estado, "contratado");
igual("teléfono cortado a 30", s.equipo[0].telefono.length, 30);
igual("una fila con id y sin nombre se conserva", s.equipo.length, 2);
igual("una fila sin id ni nombre se descarta", sanearDoc({ ...d, equipo: [{ nombre: "" }], tareas: [{ titulo: "" }], momentos: [{ titulo: "" }] }, docVacio()).equipo.length, 0);
igual("tareas vacías se descartan", s.tareas.length, 3);
igual("responsable existente se conserva", s.tareas[0].responsableId, "e1");
igual("hechaEl inválida se limpia", s.tareas[0].hechaEl, "");
igual("etapa inválida pasa a 3m", s.tareas[1].etapa, "3m");
igual("responsable inexistente pasa a null", s.tareas[1].responsableId, null);
igual("fecha inválida se limpia", s.tareas[1].vence, "");
igual("ids repetidos se rehacen", new Set(s.tareas.map((t) => t.id)).size, 3);
igual("plantilla inventada se limpia", s.plantilla, "");

// 4. Fechas por etapa.
const evento = new Date(2027, 5, 18, 20);
const t = (etapa, vence = "") => ({ etapa, vence, hecha: false });
igual("12m: un año antes", venceTarea(t("12m"), evento), "2026-06-18");
igual("1m: 30 días antes", venceTarea(t("1m"), evento), "2027-05-19");
igual("el día", venceTarea(t("dia"), evento), "2027-06-18");
igual("después: 14 días", venceTarea(t("despues"), evento), "2027-07-02");
igual("fecha propia gana", venceTarea(t("1m", "2027-01-01"), evento), "2027-01-01");
igual("sin evento ni fecha: nunca vence", venceTarea(t("1m"), null), "");
const pasado = new Date(2020, 0, 1);
igual("atrasadas: las no hechas y vencidas", tareasAtrasadas([t("1m"), { ...t("1m"), hecha: true }], pasado).length, 1);

// 5. Progreso.
igual("progreso", progresoChecklist([{ hecha: true }, { hecha: false }, { hecha: true }, { hecha: false }]), { hechas: 2, total: 4, pct: 50 });
igual("progreso vacío", progresoChecklist([]), { hechas: 0, total: 0, pct: 0 });

// 6. Presupuesto: pesos y dólares por separado.
const base = docVacio();
base.equipo = [{ id: "e1", rubro: "fotografia", nombre: "Estudio Luz", contacto: "", telefono: "", email: "", estado: "contratado", esPersona: false, notas: "" }];
base.cotizaciones = [
  { id: "c1", rubro: "fotografia", responsableId: "e1", descripcion: "", monto: 1200, moneda: "USD", elegida: true, notas: "" },
  { id: "c2", rubro: "fotografia", responsableId: null, descripcion: "", monto: 1500, moneda: "USD", elegida: false, notas: "" },
  { id: "c3", rubro: "catering", responsableId: null, descripcion: "", monto: 6500000, moneda: "ARS", elegida: true, notas: "" },
];
base.pagos = [
  { id: "p1", rubro: "fotografia", responsableId: "e1", concepto: "Seña", monto: 360, moneda: "USD", vence: "2026-10-01", pagado: true, pagadoEl: "2026-10-01" },
  { id: "p2", rubro: "fotografia", responsableId: "e1", concepto: "Saldo", monto: 840, moneda: "USD", vence: "2026-11-20", pagado: false, pagadoEl: "" },
  { id: "p3", rubro: "catering", responsableId: null, concepto: "Seña", monto: 1950000, moneda: "ARS", vence: "", pagado: true, pagadoEl: "2026-10-05" },
];
base.presupuesto = { tope: { ARS: 12000000, USD: 0 }, dolar: 0 };
const tot = totalesPresupuesto(base);
igual("USD comprometido sólo cuenta la elegida", tot.USD.comprometido, 1200);
igual("USD falta pagar", tot.USD.falta, 840);
igual("ARS no se mezcla con USD", [tot.ARS.comprometido, tot.ARS.pagado, tot.ARS.falta], [6500000, 1950000, 4550000]);
igual("tope por moneda", [tot.ARS.tope, tot.USD.tope], [12000000, 0]);
igual("próximos pagos: sólo los no pagados", proximosPagos(base.pagos).map((p) => p.id), ["p2"]);
igual("formato en pesos", formatearMonto(6500000, "ARS").replace(/\s/g, " "), "$ 6.500.000");

const sucio2 = {
  ...base,
  cotizaciones: [
    { id: "x1", rubro: "fotografia", monto: 100, moneda: "EUR", elegida: true, responsableId: "no-existe" },
    { id: "x2", rubro: "fotografia", monto: -50, moneda: "USD", elegida: true },
    { id: "x3", rubro: "salon", monto: "mucho", moneda: "ARS" },
  ],
  pagos: [{ id: "y1", rubro: "otro", monto: 5, moneda: "USD", vence: "pronto", pagado: false, pagadoEl: "2026-01-01" }],
  presupuesto: { tope: { ARS: -1, USD: "x" }, dolar: 1e12 },
};
const s2 = sanearDoc(sucio2, docVacio());
igual("moneda inválida pasa a ARS", s2.cotizaciones[0].moneda, "ARS");
igual("responsable inexistente pasa a null", s2.cotizaciones[0].responsableId, null);
igual("una sola elegida por rubro", s2.cotizaciones.filter((c) => c.elegida).length, 1);
igual("monto negativo pasa a 0", s2.cotizaciones[1].monto, 0);
igual("monto inválido pasa a 0", s2.cotizaciones[2].monto, 0);
igual("fecha de pago inválida se limpia", s2.pagos[0].vence, "");
igual("pagadoEl se limpia si no está pagado", s2.pagos[0].pagadoEl, "");
igual("tope y dólar acotados", [s2.presupuesto.tope.ARS, s2.presupuesto.tope.USD, s2.presupuesto.dolar], [0, 0, 1e7]);
igual("viejo sin presupuesto", normalizar(viejo, "#2e6f4e").presupuesto, { tope: { ARS: 0, USD: 0 }, dolar: 0 });

// 6b. Momentos del día.
const dia = sanearDoc({ ...docVacio(), equipo: [{ id: "e1", nombre: "DJ" }], momentos: [
  { id: "m1", hora: "25:99", titulo: "Hora mala", responsables: ["e1", "fantasma"] },
  { id: "m2", hora: "01:30", titulo: "Madrugada" },
  { id: "m3", hora: "23:00", titulo: "Noche" },
] }, docVacio());
igual("hora inválida pasa a 20:00", dia.momentos[0].hora, "20:00");
igual("responsables filtrados contra el equipo", dia.momentos[0].responsables, ["e1"]);
igual("la madrugada va después de la noche", ordenarMomentos(dia.momentos).map((m) => m.id), ["m1", "m3", "m2"]);
igual("hora siguiente: media hora después de la última", horaSiguiente(dia.momentos), "02:00");
igual("hora siguiente sin momentos", horaSiguiente([]), "20:00");
igual("plantilla del día: casamiento", momentosDe("casamiento").length > 5 && momentosDe("casamiento").every((m) => /^\d\d:\d\d$/.test(m.hora)), true);

// 8. Personas dentro de una fila.
const fila = (id, nombre, personas, extra = {}) => ({ id, nombre, grupo: "", personas, estado: "confirmado", telefono: "", comidas: [], notas: "", mesa: null, miembros: [], origen: "manual", alias: [], rsvp: null, cancion: "", enlace: null, ...extra });
const mesaEl = (id, capacidad, extra = {}) => ({ id, tipo: "mesa", clase: "redonda", nombre: id, x: 0, y: 0, ancho: 1.5, largo: 1.5, giro: 0, capacidad, ...extra });
const gomez = fila("g", "Familia Gómez", 4, { grupo: "Familia Gómez" });
igual("miembros: se completan con Acompañante", miembrosDe(gomez).map((m) => m.nombre), ["Familia Gómez", "Acompañante 2", "Acompañante 3", "Acompañante 4"]);
igual("miembros: ids estables", miembrosDe(gomez).map((m) => m.id), ["g~0", "g~1", "g~2", "g~3"]);
igual("sin mesa: todos en null", [...asientos(gomez)], [[null, 4]]);
const sentadaG = { ...gomez, mesa: "m1" };
igual("sentada entera", [...asientos(sentadaG)], [["m1", 4]]);
const aparte = conMiembro(sentadaG, "g~2", { mesa: "m2" });
igual("una persona aparte: 3 en m1 y 1 en m2", Object.fromEntries(asientos(aparte)), { m2: 1, m1: 3 });
igual("por sentar descuenta a los de aparte", porSentar(aparte), 3);
igual("ocupación suma por persona", Object.fromEntries(ocupacion([aparte, fila("x", "Ana", 2, { mesa: "m2" })])), { m2: 3, m1: 3 });
igual("ocupantes de m2: 1 de la familia y Ana entera", ocupantes([aparte, fila("x", "Ana", 2, { mesa: "m2" })], "m2").map((o) => [o.inv.id, o.miembros.length, o.entera]), [["g", 1, false], ["x", 2, true]]);
igual("no viene no ocupa", [...asientos({ ...aparte, estado: "no-viene" })], []);

const salon2 = { ancho: 20, largo: 20, elementos: [mesaEl("m1", 6), mesaEl("m2", 6), mesaEl("m3", 6)] };
// sentar respeta a quien ya se sentó aparte
const base2 = [conMiembro({ ...gomez }, "g~3", { mesa: "m3" }), fila("p", "Pérez", 2, { grupo: "Pérez" })];
const r2 = sentar(base2, salon2, false, true, []);
igual("sentar: la familia con una persona aparte entra con las otras 3", r2.invitados[0].mesa !== null && ocupacion(r2.invitados).get("m3") >= 1, true);
igual("sentar: nadie se pasa de la capacidad", [...ocupacion(r2.invitados).values()].every((n) => n <= 6), true);
const r3 = sentar(r2.invitados, salon2, true, true, []);
igual("rehacer borra los asientos aparte", r3.invitados.every((i) => i.miembros.every((m) => m.mesa === null)), true);

// afinidades
const A = fila("a", "Ana", 3), Bf = fila("b", "Beto", 3), C = fila("c", "Cora", 3);
const sep = sentar([A, Bf, C], salon2, false, true, [{ id: "1", a: "a", b: "b", tipo: "separados" }]);
const mA = sep.invitados[0].mesa, mB = sep.invitados[1].mesa;
igual("separados: nunca en la misma mesa", mA !== null && mB !== null && mA !== mB, true);
const jun = sentar([fila("a", "Ana", 2), fila("b", "Beto", 2), fila("c", "Cora", 2), fila("d", "Dani", 2)], salon2, false, true, [{ id: "1", a: "a", b: "d", tipo: "juntos" }]);
igual("juntos: comparten mesa si entran", jun.invitados[0].mesa === jun.invitados[3].mesa && jun.invitados[0].mesa !== null, true);
const grandes = sentar([fila("a", "Ana", 5), fila("d", "Dani", 5)], salon2, false, true, [{ id: "1", a: "a", b: "d", tipo: "juntos" }]);
igual("juntos que no entran en una mesa: se sientan por separado igual", grandes.invitados[0].mesa !== null && grandes.invitados[1].mesa !== null && grandes.invitados[0].mesa !== grandes.invitados[1].mesa, true);

const docAf = { ...docVacio(), salon: salon2, invitados: [fila("a", "Ana", 2, { mesa: "m1" }), fila("b", "Beto", 2, { mesa: "m1" }), fila("c", "Cora", 2, { mesa: "m2" })], afinidades: [{ id: "1", a: "a", b: "b", tipo: "separados" }, { id: "2", a: "a", b: "c", tipo: "juntos" }, { id: "3", a: "b", b: "c", tipo: "separados" }] };
const rotas = afinidadesRotas(docAf);
igual("afinidades rotas: 2 de 3", rotas.map((r) => r.af.id), ["1", "2"]);
igual("separados juntos: dice en qué mesa", rotas[0].mesa, "m1");

// sanear
const sucio3 = { ...docAf, invitados: [{ ...fila("a", "Ana", 2), mesa: "m1", miembros: [{ id: "a~0", nombre: "Ana", mesa: "m2" }, { id: "a~1", nombre: "X", mesa: "no-existe" }, { id: "a~2", nombre: "sobra", mesa: null }] }, fila("b", "Beto", 1)], afinidades: [{ id: "1", a: "a", b: "b", tipo: "separados" }, { id: "2", a: "b", b: "a", tipo: "juntos" }, { id: "3", a: "a", b: "a", tipo: "juntos" }, { id: "4", a: "a", b: "fantasma", tipo: "juntos" }] };
const s3 = sanearDoc(sucio3, docVacio());
igual("miembros se recortan a las personas", s3.invitados[0].miembros.length, 2);
igual("mesa de miembro inexistente pasa a null", s3.invitados[0].miembros.map((m) => m.mesa), ["m2", null]);
igual("afinidades: sin repetidos, sin sí mismo ni fantasmas", s3.afinidades.map((a) => a.id), ["1"]);
igual("doc viejo: sin afinidades ni miembros", [normalizar(viejo, "#2e6f4e").afinidades.length], [0]);

// 9. Calendario (.ics).
const ics = generarIcs([
  { uid: "t1", fecha: "2026-12-31", titulo: "Tarea: pagar, llamar; confirmar", detalle: "Quién: Ana\nMonto: $ 1.000" },
  { uid: "p1", fecha: "2027-01-05", titulo: "Pago: seña", aviso: true },
  { uid: "mala", fecha: "pronto", titulo: "no va" },
], "Casamiento", new Date("2026-11-08T12:00:00Z"));
igual("ics: empieza y termina bien", [ics.startsWith("BEGIN:VCALENDAR\r\n"), ics.endsWith("END:VCALENDAR\r\n")], [true, true]);
igual("ics: 2 eventos (la fecha inválida se salta)", (ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
igual("ics: día completo termina al otro día (fin de año)", ics.includes("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101"), true);
igual("ics: escapa comas, punto y coma y saltos", ics.includes("SUMMARY:Tarea: pagar\\, llamar\\; confirmar") && ics.includes("DESCRIPTION:Quién: Ana\\nMonto: $ 1.000"), true);
igual("ics: el pago lleva aviso un día antes", ics.includes("TRIGGER:-P1D"), true);
igual("ics: un solo aviso", (ics.match(/BEGIN:VALARM/g) ?? []).length, 1);

// 10. Agenda y lo urgente.
const masDias = (n) => new Date(Date.parse(hoyISO()) + n * 86400000).toISOString().slice(0, 10);
const tr = (id, vence, hecha = false) => ({ id, titulo: id, hecha, hechaEl: "", etapa: "3m", vence, responsableId: null, rubro: null, notas: "", origen: "manual" });
const pg = (id, vence, pagado = false) => ({ id, rubro: "salon", responsableId: null, concepto: id, monto: 100, moneda: "ARS", vence, pagado, pagadoEl: "" });
const du = { ...docVacio(), tareas: [tr("vieja", masDias(-2)), tr("hecha", masDias(-5), true), tr("futura", masDias(4))], pagos: [pg("vencido", masDias(-1)), pg("pagado", masDias(-9), true), pg("hoy", masDias(0))] };
igual("agenda en orden", agenda(du, null).map((i) => i.id), ["pagado", "hecha", "vieja", "vencido", "hoy", "futura"]);
igual("lo que vence hoy no está atrasado", agenda(du, null).filter((i) => i.atrasado).map((i) => i.id), ["vieja", "vencido"]);
igual("urgente: pago vencido y tarea atrasada, nada más", urgentes(du, null, "").map((u) => [u.seccion, u.detalle]), [["presupuesto", "Venció ayer"], ["tareas", "Venció hace 2 días"]]);
igual("muchas tareas atrasadas se juntan en una", urgentes({ ...docVacio(), tareas: [1, 2, 3, 4, 5].map((n) => tr("t" + n, masDias(-n))) }, null, "").map((u) => u.texto), ["5 tareas atrasadas"]);
const conPend = { ...docVacio(), invitados: [fila("z", "Zoe", 3, { estado: "pendiente" })] };
igual("límite lejano no es urgente", urgentes(conPend, null, masDias(20)).length, 0);
igual("límite cerca sí", urgentes(conPend, null, masDias(3))[0].detalle, "Quedan 3 días para confirmar");
igual("límite pasado", urgentes(conPend, null, masDias(-1))[0].detalle, "Ya pasó la fecha para confirmar");
const pasada = { ...docVacio(), salon: { ancho: 20, largo: 20, elementos: [mesaEl("m1", 4)] }, invitados: [fila("a", "Ana", 6, { mesa: "m1" })] };
igual("mesa pasada es urgente", urgentes(pasada, null, "").map((u) => u.detalle), ["Hay que mover a 2"]);
igual("panel vacío: nada urgente", urgentes(docVacio(), null, "").length, 0);
igual("días hasta hoy", diasHasta(new Date(...hoyISO().split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0)))), 0);

// 11. Buscador de la paleta del salón.
const primera = (q) => buscarSalon(q)[0]?.clase ?? null;
const clases = (q) => buscarSalon(q).map((r) => r.clase);
igual("buscador: 'meza' es una mesa (error de tipeo)", ["redonda", "rectangular", "imperial", "dulce"].includes(primera("meza")), true);
igual("buscador: 'mesa' trae las tres mesas primero", clases("mesa").slice(0, 2), ["redonda", "rectangular"]);
igual("buscador: 'mezas' (plural con error) también", clases("mezas").includes("redonda"), true);
igual("buscador: 'mesa dulce' es la mesa dulce", primera("mesa dulce"), "dulce");
igual("buscador: 'torta' es la mesa dulce", primera("torta"), "dulce");
igual("buscador: 'pista de baile' es la pista", primera("pista de baile"), "pista");
igual("buscador: 'pist' (a medio escribir) es la pista", primera("pist"), "pista");
igual("buscador: 'baños' con acento y sin acento", [primera("baños"), primera("banos"), primera("baño")], ["bano", "bano", "bano"]);
igual("buscador: 'bnaos' (transpuesta) es el baño", primera("bnaos"), "bano");
igual("buscador: 'dj' y 'sonido' van a la cabina", [primera("dj"), primera("sonido")], ["dj", "dj"]);
igual("buscador: 'bar' y 'tragos' van a la barra", [primera("bar"), primera("tragos")], ["barra", "barra"]);
igual("buscador: palabras de más no molestan", primera("la mesa de los novios"), "imperial");
igual("buscador: mayúsculas", primera("MESA IMPERIAL"), "imperial");
igual("buscador: 'tarima' es el escenario", primera("tarima"), "escenario");
igual("buscador: 'afuera' es el jardín", primera("afuera"), "exterior");
igual("buscador: 'fotos' es la galería", primera("fotos"), "galeria");
igual("buscador: 'pasillo' es la alfombra", primera("pasillo"), "alfombra");
igual("buscador: lo que no existe no trae nada", buscarSalon("silla"), []);
igual("buscador: texto vacío no trae nada", buscarSalon("   "), []);
igual("buscador: 'xqzw' no se parece a nada", buscarSalon("xqzw"), []);
igual("buscador: sugerencia al error de tipeo", sugerirSalon("mesaa"), "mesa");
igual("buscador: sin sugerencia cuando no se parece", sugerirSalon("zzz"), null);
igual("medida: mesa redonda de 1,5 m", medidaSalon("redonda").med, "1,5 × 1,5 m");
igual("medida: la mesa dice cuántas sillas entran", medidaSalon("redonda").sillas > 5, true);
igual("medida: una pieza no lleva sillas", medidaSalon("pista").sillas, null);

// 7. Rubros sin cubrir.
const sc = docVacio();
sc.tareas = [{ id: "t", titulo: "a", rubro: "luces" }, { id: "u", titulo: "b", rubro: "fotografia" }, { id: "v", titulo: "c", rubro: "otro" }];
sc.equipo = [{ id: "e", rubro: "fotografia", nombre: "x", estado: "contratado" }];
igual("rubros pedidos sin nadie", rubrosSinCubrir(sc), ["luces"]);
sc.equipo[0].estado = "descartado";
igual("un descartado no cubre", rubrosSinCubrir(sc), ["fotografia", "luces"]);

// Pisos y bloqueo: se guardan sólo si son válidos.
{
  const base = docVacio();
  const z = { id: "z1", tipo: "zona", clase: "exterior", nombre: "Patio", x: 5, y: 5, ancho: 6, largo: 6, giro: 0 };
  const m = { id: "m1", tipo: "mesa", clase: "redonda", nombre: "Mesa 1", x: 3, y: 3, ancho: 1.5, largo: 1.5, giro: 0, capacidad: 10 };
  const sp = sanearDoc({ ...base, salon: { ...base.salon, piso: "madera", elementos: [{ ...z, piso: "deck", bloqueado: true }, { ...m, piso: "pasto", bloqueado: "si" }] } }, docVacio());
  igual("piso del salón válido queda", sp.salon.piso, "madera");
  igual("piso de zona válido queda", sp.salon.elementos[0].piso, "deck");
  igual("bloqueado true queda", sp.salon.elementos[0].bloqueado, true);
  igual("una mesa no lleva piso", sp.salon.elementos[1].piso, undefined);
  igual("bloqueado que no es true se descarta", sp.salon.elementos[1].bloqueado, undefined);
  const malo = sanearDoc({ ...base, salon: { ...base.salon, piso: "lava", elementos: [{ ...z, piso: "lava" }] } }, docVacio());
  igual("piso inventado del salón se descarta", malo.salon.piso, undefined);
  igual("piso inventado de zona se descarta", malo.salon.elementos[0].piso, undefined);
}

// El terreno: lo de afuera va fuera de las paredes; la entrada abre una puerta.
{
  const { agregarPieza, encerrar: enc, ajustarSalon } = await jiti.import("../src/panel/logica.ts");
  const G = await jiti.import("../src/panel/geometria.ts");
  const vacio = { ancho: 20, largo: 12, elementos: [], terreno: { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 } };
  const r = agregarPieza("exterior", vacio);
  igual("un jardín sin terreno hace crecer el terreno", Object.values(r.salon.terreno).some((n) => n > 0), true);
  igual("el jardín queda afuera del salón", G.ladoDe(r.nuevo, r.salon), "afuera");
  const metido = enc({ ...r.nuevo, x: 10, y: 6 }, r.salon);
  igual("arrastrar el jardín adentro lo deja afuera", G.ladoDe(metido, r.salon), "afuera");
  const p = agregarPieza("pileta", r.salon);
  igual("la pileta también va afuera", G.ladoDe(p.nuevo, p.salon), "afuera");
  const mesa = { id: "m9", tipo: "mesa", clase: "redonda", nombre: "Mesa 9", x: 19.9, y: 6, ancho: 1.5, largo: 1.5, giro: 0, capacidad: 10 };
  igual("una mesa no queda atravesando la pared", G.ladoDe(enc(mesa, r.salon), r.salon) !== "cruza", true);
  const puerta = enc({ id: "p1", tipo: "estructura", clase: "entrada", nombre: "Entrada", x: 10, y: 1.5, ancho: 2.5, largo: 0.6, giro: 0 }, vacio);
  igual("la entrada se pega a la pared de arriba", [puerta.x, puerta.y], [10, 0]);
  const conPuerta = { ...vacio, elementos: [puerta] };
  igual("la pared de arriba se parte en dos por la puerta", G.paredesConPuertas(conPuerta).length, 5);
  const ele = { ...vacio, forma: "ele", recorte: { ancho: 8, largo: 5, donde: "ne" } };
  igual("en L el área descuenta el recorte", G.areaPoligono(G.contornoSalon(ele)), 20 * 12 - 8 * 5);
  igual("en L el recorte no es salón", G.dentro([18, 2], G.contornoSalon(ele)), false);
  const u = { ...vacio, forma: "u", recorte: { ancho: 6, largo: 4, donde: "s" } };
  igual("en U el entrante no es salón", G.dentro([10, 10], G.contornoSalon(u)), false);
  const ocho = { ...vacio, forma: "ochavado", ochava: 2 };
  igual("ochavado: la esquina cortada no es salón", G.dentro([0.5, 0.5], G.contornoSalon(ocho)), false);
  // Un doc de antes, con el jardín dibujado en el medio del salón.
  const viejo = sanearDoc({ ...docVacio(), salon: { ancho: 30, largo: 20, elementos: [{ id: "j1", tipo: "zona", clase: "exterior", nombre: "Jardín", x: 15, y: 10, ancho: 10, largo: 8, giro: 0 }] } }, docVacio());
  igual("doc viejo: el jardín sale al terreno", G.ladoDe(viejo.salon.elementos[0], viejo.salon), "afuera");
  const nuevos = sanearDoc({ ...docVacio(), salon: { ancho: 20, largo: 12, forma: "ele", techo: "carpa", luces: "lava", elementos: [{ id: "f1", tipo: "deco", clase: "flores", nombre: "Flores", x: 3, y: 3, ancho: 1, largo: 1, giro: 0, variante: "lavanda", forma: "anillo" }] } }, docVacio());
  igual("forma y techo válidos quedan", [nuevos.salon.forma, nuevos.salon.techo], ["ele", "carpa"]);
  igual("luces inventadas se descartan", nuevos.salon.luces, undefined);
  igual("variante válida queda, forma que no corresponde se descarta", [nuevos.salon.elementos[0].variante, nuevos.salon.elementos[0].forma], ["lavanda", undefined]);
  const achicado = ajustarSalon({ ...r.salon, elementos: [r.nuevo], ancho: 40, largo: 30 });
  igual("si el salón crece sobre el jardín, el jardín sale afuera", G.ladoDe(achicado.elementos[0], achicado), "afuera");
  igual("las piezas con forma tienen su área", Math.round(G.areaPieza({ id: "x", tipo: "estructura", clase: "pista", nombre: "", x: 0, y: 0, ancho: 6, largo: 6, giro: 0, forma: "redonda" })), 28);
}

console.log(fallas ? `\n${fallas} fallas` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
