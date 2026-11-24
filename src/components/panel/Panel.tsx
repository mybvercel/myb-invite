"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parsearFecha } from "@/invitaciones/fecha";
import { metricas, ocupantes, ordenarMomentos, totalesPresupuesto, urgentes, venceTarea } from "@/panel/logica";
import { esPlanCompleto, ETAPAS, MONEDAS, nombreRubro, NOMBRE_PLAN, type DocPanel, type Plan, type Tema } from "@/panel/tipos";
import { descargarXlsx, type Hoja } from "@/panel/xlsx";
import { ElDia, PorFecha } from "./Cronograma";
import { Checklist } from "./Checklist";
import { Equipo } from "./Equipo";
import { Estilo } from "./Estilo";
import { aISO, Fechas, falta, topeConfirmar } from "./Fechas";
import { Icono, type NombreIcono } from "./iconos";
import { Inicio } from "./Inicio";
import { Invitados } from "./Invitados";
import { Links } from "./Links";
import { Menu } from "./Menu";
import { Mesas } from "./Mesas";
import { Presupuesto } from "./Presupuesto";
import { Ranura } from "./Ranura";
import { Salon } from "./Salon";

/** `clave`: cambios seguidos con la misma clave se deshacen de una vez. */
export type Cambiar = (f: (d: DocPanel) => DocPanel, clave?: string) => void;

/** Cada pantalla del panel. Varias pueden ser caras de la misma sección. */
export type Vista = "inicio" | "invitados" | "links" | "mesas" | "salon" | "tareas" | "fechas" | "dia" | "equipo" | "presupuesto" | "estilo";

/**
 * Siete secciones, con un nombre de una palabra cada una. Lo que son dos formas
 * de ver lo mismo (las mesas y su plano, las tareas por etapa y por fecha) va
 * en pestañas adentro de la sección, no como otra opción del menú.
 */
const SECCIONES: { id: string; nombre: string; icono: NombreIcono; vistas: { id: Vista; nombre: string }[] }[] = [
  { id: "inicio", nombre: "Inicio", icono: "inicio", vistas: [{ id: "inicio", nombre: "Inicio" }] },
  { id: "invitados", nombre: "Invitados", icono: "invitados", vistas: [{ id: "invitados", nombre: "Lista" }, { id: "links", nombre: "Links" }] },
  { id: "mesas", nombre: "Mesas", icono: "mesas", vistas: [{ id: "mesas", nombre: "Sentar" }, { id: "salon", nombre: "Salón" }] },
  { id: "tareas", nombre: "Tareas", icono: "tareas", vistas: [{ id: "tareas", nombre: "Por etapa" }, { id: "fechas", nombre: "Por fecha" }] },
  { id: "dia", nombre: "El día", icono: "dia", vistas: [{ id: "dia", nombre: "El día" }] },
  { id: "equipo", nombre: "Equipo", icono: "equipo", vistas: [{ id: "equipo", nombre: "Equipo" }] },
  { id: "presupuesto", nombre: "Presupuesto", icono: "presupuesto", vistas: [{ id: "presupuesto", nombre: "Presupuesto" }] },
];

const ESTILO = { id: "estilo", nombre: "Estilo", vistas: [{ id: "estilo" as Vista, nombre: "Estilo" }] };

/** Las que van en la barra de abajo del celular. */
const EN_EL_PIE = ["inicio", "invitados", "mesas", "tareas"];

const seccionDe = (v: Vista) => [...SECCIONES, ESTILO].find((s) => s.vistas.some((x) => x.id === v)) ?? SECCIONES[0];
const esVista = (v: string): v is Vista => [...SECCIONES, ESTILO].some((s) => s.vistas.some((x) => x.id === v));

type Props = {
  slug: string;
  nombres: string;
  fecha: string;
  /** El texto de la invitación sobre el límite para confirmar. */
  cierre?: string;
  plan: Plan;
  inicial: DocPanel;
  enlaceInvitacion: string;
};

type EstadoGuardado = "guardado" | "pendiente" | "guardando" | "error" | "conflicto";

/** El plan básico no se personaliza: grafito sobre blanco, sin serif. */
const TEMA_SOBRIO: Tema = { acento: "#34403a", base: "blanco", fuente: "montserrat" };

const FUENTES: Record<Tema["fuente"], string> = {
  instrument: "var(--font-instrument), Georgia, serif",
  cormorant: "var(--font-cormorant-panel), Georgia, serif",
  montserrat: "var(--font-montserrat), system-ui, sans-serif",
};

export function Panel({ slug, nombres, fecha, cierre, plan, inicial, enlaceInvitacion }: Props) {
  const completo = esPlanCompleto(plan);
  const [doc, setDoc] = useState(inicial);
  const [vista, setVista] = useState<Vista>(completo ? "inicio" : "invitados");
  const [guardado, setGuardado] = useState<EstadoGuardado>("guardado");
  const [docServidor, setDocServidor] = useState<DocPanel | null>(null);
  const [selSalon, setSelSalon] = useState<string | undefined>();
  const [masAbierto, setMasAbierto] = useState(false);
  const [angosto, setAngosto] = useState(false);
  const [ranura, setRanura] = useState<HTMLElement | null>(null);
  /** La última pestaña vista de cada sección: al volver, se abre ahí. */
  const ultimaDe = useRef<Record<string, Vista>>({});

  /* ── Navegación ─────────────────────────────────────────────
     La pantalla va en el # de la dirección: recargar no te devuelve al inicio
     y el botón "atrás" del celular vuelve a la pantalla anterior. */

  const ir = useCallback((v: Vista) => {
    ultimaDe.current[seccionDe(v).id] = v;
    setVista(v);
    setMasAbierto(false);
    if (window.location.hash !== `#${v}`) window.history.pushState(null, "", `#${v}`);
    window.scrollTo({ top: 0 });
  }, []);

  const irASeccion = useCallback((id: string) => {
    const s = [...SECCIONES, ESTILO].find((x) => x.id === id);
    if (s) ir(ultimaDe.current[id] ?? s.vistas[0].id);
  }, [ir]);

  useEffect(() => {
    if (!completo) return;
    const leer = () => {
      const v = window.location.hash.slice(1);
      setVista(esVista(v) ? v : "inicio");
      setMasAbierto(false);
    };
    leer();
    window.addEventListener("popstate", leer);
    return () => window.removeEventListener("popstate", leer);
  }, [completo]);

  useEffect(() => {
    const cuadro = requestAnimationFrame(() => {
      try {
        setAngosto(localStorage.getItem("pnl-angosto") === "1");
      } catch {
        /* Sin almacenamiento, el menú arranca abierto. */
      }
    });
    return () => cancelAnimationFrame(cuadro);
  }, []);

  const alternarAngosto = () => {
    const n = !angosto;
    setAngosto(n);
    try {
      localStorage.setItem("pnl-angosto", n ? "1" : "0");
    } catch {
      /* Queda como está sólo en esta visita. */
    }
  };

  const irASalon = (id?: string) => {
    setSelSalon(id);
    ir("salon");
  };

  /* ── Autoguardado ───────────────────────────────────────────
     Cada cambio espera 900 ms de calma y se manda el documento entero con la
     versión leída. Si mientras viaja el pedido hubo más cambios, no se pisa
     lo local: se vuelve a guardar después. */

  const version = useRef(inicial.version);
  const docRef = useRef(doc);
  const sucio = useRef(false);
  const enVuelo = useRef(false);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  /* ── Deshacer y rehacer ─────────────────────────────────────
     Cada cambio guarda el documento anterior. Los cambios seguidos con la
     misma `clave` en menos de 700 ms son un solo paso: arrastrar una mesa
     por el plano se deshace de una vez, no centímetro por centímetro. */

  const pasado = useRef<DocPanel[]>([]);
  const futuro = useRef<DocPanel[]>([]);
  const ultimo = useRef<{ clave?: string; t: number }>({ t: 0 });
  const [pilas, setPilas] = useState({ atras: 0, adelante: 0 });
  const contarPilas = () => setPilas({ atras: pasado.current.length, adelante: futuro.current.length });

  const poner = useCallback((n: DocPanel) => {
    docRef.current = n;
    setDoc(n);
    sucio.current = true;
    setGuardado("pendiente");
  }, []);

  const cambiar: Cambiar = useCallback(
    (f, clave) => {
      const d = docRef.current;
      const n = f(d);
      if (n === d) return;
      const ahora = Date.now();
      const mismo = clave !== undefined && clave === ultimo.current.clave && ahora - ultimo.current.t < 700;
      if (!mismo) {
        pasado.current.push(d);
        if (pasado.current.length > 150) pasado.current.shift();
      }
      ultimo.current = { clave, t: ahora };
      futuro.current = [];
      contarPilas();
      poner(n);
    },
    [poner],
  );

  const deshacer = useCallback(() => {
    const previo = pasado.current.pop();
    if (!previo) return;
    futuro.current.push(docRef.current);
    ultimo.current = { t: 0 };
    contarPilas();
    poner(previo);
  }, [poner]);

  const rehacer = useCallback(() => {
    const siguiente = futuro.current.pop();
    if (!siguiente) return;
    pasado.current.push(docRef.current);
    ultimo.current = { t: 0 };
    contarPilas();
    poner(siguiente);
  }, [poner]);

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y en todo el panel. Dentro de un campo de
  // texto manda el deshacer propio del navegador.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        deshacer();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        rehacer();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [deshacer, rehacer]);

  const guardar = useCallback(async () => {
    if (enVuelo.current || !sucio.current) return;
    enVuelo.current = true;
    setGuardado("guardando");
    const enviado = docRef.current;

    try {
      const r = await fetch(`/api/panel/${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: version.current, doc: enviado }),
      });

      if (r.status === 409) {
        const { doc: delServidor } = (await r.json()) as { doc: DocPanel };
        setDocServidor(delServidor);
        setGuardado("conflicto");
        return;
      }
      if (!r.ok) throw new Error(String(r.status));

      const nuevo = (await r.json()) as DocPanel;
      version.current = nuevo.version;

      if (docRef.current === enviado) {
        // Nada cambió mientras tanto: se toma lo del servidor, que trae las
        // confirmaciones nuevas ya cruzadas.
        sucio.current = false;
        setDoc(nuevo);
        setGuardado("guardado");
      } else {
        setGuardado("pendiente");
      }
    } catch {
      setGuardado("error");
    } finally {
      enVuelo.current = false;
    }
  }, [slug]);

  useEffect(() => {
    if (guardado !== "pendiente") return;
    const t = setTimeout(guardar, 900);
    return () => clearTimeout(t);
  }, [doc, guardado, guardar]);

  /* Traer confirmaciones nuevas al volver a la pestaña y cada 45 s, siempre
     que no haya cambios locales sin guardar. */
  const refrescar = useCallback(async () => {
    if (sucio.current || enVuelo.current || document.visibilityState !== "visible") return;
    try {
      const r = await fetch(`/api/panel/${slug}`, { cache: "no-store" });
      if (!r.ok || sucio.current) return;
      const nuevo = (await r.json()) as DocPanel;
      version.current = nuevo.version;
      setDoc(nuevo);
    } catch {
      /* Sin red: se reintenta en la próxima vuelta. */
    }
  }, [slug]);

  useEffect(() => {
    const t = setInterval(refrescar, 45_000);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [refrescar]);

  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (sucio.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, []);

  const traerLoUltimo = () => {
    if (!docServidor) return;
    version.current = docServidor.version;
    sucio.current = false;
    pasado.current = [];
    futuro.current = [];
    contarPilas();
    setDoc(docServidor);
    setDocServidor(null);
    setGuardado("guardado");
  };

  /* ── Excel ─────────────────────────────────────────────────── */

  const exportar = useCallback(() => {
    const m = metricas(doc);
    const mesas = doc.salon.elementos.filter((e) => e.tipo === "mesa");
    const nombreMesa = new Map(mesas.map((x) => [x.id, x.nombre]));
    const estado = { confirmado: "Confirmado", pendiente: "Sin respuesta", "no-viene": "No viene" } as const;

    const orden = [...doc.invitados].sort((a, b) => (a.grupo || "~").localeCompare(b.grupo || "~") || a.nombre.localeCompare(b.nombre));

    const hojas: Hoja[] = [
      {
        nombre: "Invitados",
        columnas: [
          { titulo: "Nombre", ancho: 28 },
          { titulo: "Grupo", ancho: 22 },
          { titulo: "Personas", ancho: 10 },
          { titulo: "Estado", ancho: 15 },
          ...(completo ? [{ titulo: "Mesa", ancho: 12 }] : []),
          { titulo: "Teléfono", ancho: 16 },
          { titulo: "Comidas", ancho: 26 },
          { titulo: "Canción", ancho: 28 },
          { titulo: "Notas", ancho: 30 },
          ...(completo ? [{ titulo: "Link personal", ancho: 50 }] : []),
        ],
        filas: orden.map((i) => [
          i.nombre,
          i.grupo,
          i.personas,
          estado[i.estado],
          ...(completo ? [i.mesa ? (nombreMesa.get(i.mesa) ?? "") : ""] : []),
          i.telefono,
          i.comidas.join(", "),
          i.cancion,
          i.notas,
          ...(completo ? [i.enlace ? `${window.location.origin}/i/${slug}/para/${i.enlace.token}` : ""] : []),
        ]),
      },
    ];

    if (completo && mesas.length) {
      hojas.push({
        nombre: "Mesas",
        columnas: [
          { titulo: "Mesa", ancho: 14 },
          { titulo: "Sillas", ancho: 8 },
          { titulo: "Sentados", ancho: 10 },
          { titulo: "Invitados", ancho: 80 },
        ],
        filas: mesas.map((x) => {
          const aca = ocupantes(doc.invitados, x.id);
          return [
            x.nombre,
            x.capacidad ?? 0,
            aca.reduce((t, o) => t + o.miembros.length, 0),
            aca.map((o) => (o.entera ? (o.inv.personas > 1 ? `${o.inv.nombre} (${o.inv.personas})` : o.inv.nombre) : `${o.inv.nombre}: ${o.miembros.map((m) => m.nombre).join(" y ")}`)).join(", "),
          ];
        }),
      });
    }

    if (doc.tareas.length) {
      const ev = parsearFecha(fecha);
      const resp = new Map(doc.equipo.map((r) => [r.id, r.nombre]));
      hojas.push({
        nombre: "Checklist",
        columnas: [
          { titulo: "Tarea", ancho: 52 },
          { titulo: "Cuándo", ancho: 22 },
          { titulo: "Vence", ancho: 12 },
          { titulo: "Estado", ancho: 10 },
          { titulo: "Quién se encarga", ancho: 24 },
          { titulo: "Notas", ancho: 36 },
        ],
        filas: doc.tareas.map((t) => [
          t.titulo,
          ETAPAS.find((e) => e.id === t.etapa)?.nombre ?? "",
          venceTarea(t, ev).split("-").reverse().join("/"),
          t.hecha ? "Hecha" : "Falta",
          t.responsableId ? (resp.get(t.responsableId) ?? "") : "",
          t.notas,
        ]),
      });
    }

    if (doc.momentos.length) {
      const resp = new Map(doc.equipo.map((r) => [r.id, r.nombre]));
      hojas.push({
        nombre: "Cronograma del día",
        columnas: [
          { titulo: "Hora", ancho: 8 },
          { titulo: "Momento", ancho: 36 },
          { titulo: "Lugar", ancho: 22 },
          { titulo: "Quién", ancho: 30 },
          { titulo: "Notas", ancho: 44 },
        ],
        filas: ordenarMomentos(doc.momentos).map((mo) => [mo.hora, mo.titulo, mo.lugar, mo.responsables.map((r) => resp.get(r) ?? "").filter(Boolean).join(", "), mo.notas]),
      });
    }

    if (doc.equipo.length) {
      hojas.push({
        nombre: "Equipo",
        columnas: [
          { titulo: "Rubro", ancho: 22 },
          { titulo: "Nombre", ancho: 28 },
          { titulo: "Estado", ancho: 12 },
          { titulo: "Contacto", ancho: 24 },
          { titulo: "Teléfono", ancho: 16 },
          { titulo: "Email", ancho: 28 },
          { titulo: "Notas", ancho: 36 },
        ],
        filas: doc.equipo.map((r) => [nombreRubro(r.rubro), r.nombre, r.estado, r.contacto, r.telefono, r.email, r.notas]),
      });
    }

    if (doc.cotizaciones.length || doc.pagos.length) {
      const resp = new Map(doc.equipo.map((r) => [r.id, r.nombre]));
      const tot = totalesPresupuesto(doc);
      hojas.push({
        nombre: "Presupuesto",
        columnas: [
          { titulo: "Rubro", ancho: 22 },
          { titulo: "Proveedor", ancho: 26 },
          { titulo: "Detalle", ancho: 36 },
          { titulo: "Monto", ancho: 14 },
          { titulo: "Moneda", ancho: 9 },
          { titulo: "Elegida", ancho: 9 },
        ],
        filas: [
          ...doc.cotizaciones.map((c): (string | number)[] => [nombreRubro(c.rubro), c.responsableId ? (resp.get(c.responsableId) ?? "") : "", c.descripcion, c.monto, c.moneda, c.elegida ? "Sí" : ""]),
          ...MONEDAS.filter((mo) => tot[mo].hay).flatMap((mo): (string | number)[][] => [
            ["", "", `Total comprometido ${mo}`, tot[mo].comprometido, mo, ""],
            ["", "", `Pagado ${mo}`, tot[mo].pagado, mo, ""],
            ["", "", `Falta pagar ${mo}`, tot[mo].falta, mo, ""],
          ]),
        ],
      });
      hojas.push({
        nombre: "Pagos",
        columnas: [
          { titulo: "Rubro", ancho: 22 },
          { titulo: "Proveedor", ancho: 26 },
          { titulo: "Concepto", ancho: 24 },
          { titulo: "Monto", ancho: 14 },
          { titulo: "Moneda", ancho: 9 },
          { titulo: "Vence", ancho: 12 },
          { titulo: "Pagado", ancho: 9 },
        ],
        filas: doc.pagos.map((p) => [nombreRubro(p.rubro), p.responsableId ? (resp.get(p.responsableId) ?? "") : "", p.concepto, p.monto, p.moneda, p.vence.split("-").reverse().join("/"), p.pagado ? "Sí" : ""]),
      });
    }

    hojas.push({
      nombre: "Catering",
      columnas: [{ titulo: "Restricción", ancho: 26 }, { titulo: "Personas", ancho: 10 }],
      filas: m.comidas.length ? m.comidas : [["Sin restricciones cargadas", 0]],
    });

    hojas.push({
      nombre: "Resumen",
      columnas: [{ titulo: "Dato", ancho: 28 }, { titulo: "Valor", ancho: 12 }],
      filas: [
        ["Personas confirmadas", m.confirmados],
        ["Sin respuesta", m.pendientes],
        ["No vienen", m.noVienen],
        ["Personas esperadas", m.esperados],
        ...(completo
          ? ([
              ["Mesas", m.mesas],
              ["Lugares", m.lugares],
              ["Superficie (m²)", Math.round(m.areaTotal)],
            ] as [string, number][])
          : []),
      ],
    });

    void descargarXlsx(`invitados-${slug}.xlsx`, hojas);
  }, [doc, completo, slug, fecha]);

  /* ── Estilo ─────────────────────────────────────────────────── */

  const tema = completo ? doc.tema : TEMA_SOBRIO;
  const estiloTema = {
    "--acento": tema.acento,
    "--display": FUENTES[tema.fuente],
  } as React.CSSProperties;


  const m = metricas(doc);
  const evento = parsearFecha(fecha);
  const tope = topeConfirmar(doc.ajustes.limite, cierre, evento);
  const lista = completo ? urgentes(doc, evento, tope ? aISO(tope) : "") : [];
  const seccion = seccionDe(vista);

  const secciones = SECCIONES.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    icono: s.icono,
    pendientes: lista.filter((u) => u.seccion === s.id).length || undefined,
  }));

  const textoGuardado: Record<EstadoGuardado, string> = {
    guardado: "Guardado",
    pendiente: "Guardando…",
    guardando: "Guardando…",
    error: "No se pudo guardar",
    conflicto: "Editado en otro dispositivo",
  };

  const ponerLimite = (limite: string) => cambiar((d) => ({ ...d, ajustes: { ...d.ajustes, limite } }), "limite");

  const estado = (
    <span className={`pnl-guardado pnl-guardado--${guardado}`} aria-live="polite">
      {textoGuardado[guardado]}
      {guardado === "error" && (
        <button className="pnl-enlace" onClick={() => setGuardado("pendiente")}>Reintentar</button>
      )}
    </span>
  );

  const historial = (
    <span className="pnl-historial" role="group" aria-label="Historial">
      <button className="pnl-btn pnl-btn--icono" onClick={deshacer} disabled={!pilas.atras} title="Deshacer (Ctrl+Z)" aria-label="Deshacer"><Icono n="deshacer" /></button>
      <button className="pnl-btn pnl-btn--icono" onClick={rehacer} disabled={!pilas.adelante} title="Rehacer (Ctrl+Shift+Z)" aria-label="Rehacer"><Icono n="rehacer" /></button>
    </span>
  );

  const conflicto = guardado === "conflicto" && (
    <div className="pnl-banda" role="alert">
      <p>Alguien editó el panel desde otro dispositivo mientras lo tenías abierto.</p>
      <button className="pnl-btn pnl-btn--lleno" onClick={traerLoUltimo}>Traer lo último</button>
    </div>
  );

  /* El plan básico tiene una sola pantalla: no lleva menú. */
  if (!completo) {
    return (
      <div className={`pnl pnl--base-${tema.base}`} style={estiloTema}>
        <Ranura.Provider value={ranura}>
          <header className="pnl-basico">
            <div className="pnl-basico__quien">
              <h1 className="pnl-basico__titulo">{nombres}</h1>
              <p className="pnl-nota">Plan {NOMBRE_PLAN[plan]}</p>
            </div>
            <div className="pnl-cabeza__der">
              {estado}
              {historial}
              <a className="pnl-btn" href={enlaceInvitacion} target="_blank" rel="noreferrer">Ver invitación</a>
              <button className="pnl-btn" onClick={exportar}>Bajar Excel</button>
              <span className="pnl-ranura" ref={setRanura} />
            </div>
          </header>
          {conflicto}
          <main className="pnl-cuerpo">
            <div className="pnl-tarjeta">
              <Fechas fecha={fecha} cierre={cierre} limite={doc.ajustes.limite} pendientes={m.pendientes} onLimite={ponerLimite} />
            </div>
            <Invitados doc={doc} cambiar={cambiar} completo={false} nombres={nombres} enlaceInvitacion={enlaceInvitacion} />
          </main>
        </Ranura.Provider>
      </div>
    );
  }

  return (
    <div className={`pnl pnl--base-${tema.base}`} style={estiloTema}>
      <div className="pnl-app" data-angosto={angosto || undefined}>
        <Menu
          nombres={nombres}
          fecha={evento ? evento.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(/[.,]/g, "") : undefined}
          falta={evento ? falta(evento).texto.replace(/^./, (c) => c.toUpperCase()) : undefined}
          secciones={secciones}
          principales={EN_EL_PIE}
          actual={seccion.id}
          angosto={angosto}
          masAbierto={masAbierto}
          enlaceInvitacion={enlaceInvitacion}
          onElegir={irASeccion}
          onAngosto={alternarAngosto}
          onMas={setMasAbierto}
          onExcel={exportar}
        />

        <Ranura.Provider value={ranura}>
          <div className="pnl-col" inert={masAbierto}>
            <header className="pnl-cabeza">
              <div className="pnl-cabeza__izq">
                <h1 className="pnl-cabeza__titulo">{vista === "inicio" ? <><span data-en="menu">Inicio</span><span data-en="solo">{nombres}</span></> : seccion.nombre}</h1>
                {seccion.vistas.length > 1 && (
                  <div className="pnl-pestanas" role="group" aria-label={`Formas de ver ${seccion.nombre}`}>
                    {seccion.vistas.map((v) => (
                      <button key={v.id} aria-pressed={vista === v.id} onClick={() => ir(v.id)}>{v.nombre}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="pnl-cabeza__der">
                {estado}
                {historial}
                <span className="pnl-ranura" ref={setRanura} />
              </div>
            </header>

            {conflicto}

            <main className="pnl-cuerpo" key={vista}>
              {vista === "inicio" && (
                <Inicio doc={doc} cambiar={cambiar} evento={evento} urgentes={lista} fecha={fecha} cierre={cierre} onLimite={ponerLimite} ir={ir} />
              )}
              {vista === "invitados" && <Invitados doc={doc} cambiar={cambiar} completo nombres={nombres} enlaceInvitacion={enlaceInvitacion} />}
              {vista === "links" && <Links doc={doc} cambiar={cambiar} slug={slug} nombres={nombres} />}
              {vista === "mesas" && <Mesas doc={doc} cambiar={cambiar} irASalon={irASalon} />}
              {vista === "salon" && <Salon doc={doc} cambiar={cambiar} seleccionInicial={selSalon} />}
              {vista === "tareas" && <Checklist doc={doc} cambiar={cambiar} evento={evento} />}
              {vista === "fechas" && <PorFecha doc={doc} cambiar={cambiar} evento={evento} nombres={nombres} ir={ir} />}
              {vista === "dia" && <ElDia doc={doc} cambiar={cambiar} nombres={nombres} fechaTexto={fecha} />}
              {vista === "equipo" && <Equipo doc={doc} cambiar={cambiar} />}
              {vista === "presupuesto" && <Presupuesto doc={doc} cambiar={cambiar} />}
              {vista === "estilo" && <Estilo tema={doc.tema} nombres={nombres} cambiar={cambiar} />}
            </main>
          </div>
        </Ranura.Provider>
      </div>
    </div>
  );
}
