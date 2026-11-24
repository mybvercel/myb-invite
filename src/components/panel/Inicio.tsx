"use client";

import { useState } from "react";
import { agenda, diasHasta, formatearMonto, hoyISO, metricas, novedades, progresoChecklist, totalesPresupuesto, type ItemAgenda, type Urgente } from "@/panel/logica";
import { MONEDAS, type DocPanel } from "@/panel/tipos";
import { Fechas } from "./Fechas";
import { Icono } from "./iconos";
import type { Cambiar, Vista } from "./Panel";

type Props = {
  doc: DocPanel;
  cambiar: Cambiar;
  evento: Date | null;
  urgentes: Urgente[];
  fecha: string;
  cierre?: string;
  onLimite: (iso: string) => void;
  ir: (v: Vista) => void;
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const corta = (iso: string) => `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1]}`;

/**
 * La primera pantalla responde, en orden: qué hay que resolver hoy, cómo viene
 * cada cosa y qué sigue. Lo demás está en su sección.
 */
export function Inicio({ doc, cambiar, evento, urgentes, fecha, cierre, onLimite, ir }: Props) {
  const [todas, setTodas] = useState(false);
  const m = metricas(doc);
  const prog = progresoChecklist(doc.tareas);
  const plata = totalesPresupuesto(doc);
  const nuevas = novedades(doc);
  const items = agenda(doc, evento);
  const proximos = items.filter((i) => !i.hecho && !i.atrasado && i.tipo !== "evento").slice(0, 5);
  const canciones = doc.invitados.filter((i) => i.cancion);
  const total = m.confirmados + m.pendientes + m.noVienen;
  const visibles = todas ? urgentes : urgentes.slice(0, 5);

  const tildar = (i: ItemAgenda) =>
    cambiar((d) =>
      i.tipo === "tarea"
        ? { ...d, tareas: d.tareas.map((t) => (t.id === i.id ? { ...t, hecha: !t.hecha, hechaEl: t.hecha ? "" : new Date().toISOString() } : t)) }
        : { ...d, pagos: d.pagos.map((p) => (p.id === i.id ? { ...p, pagado: !p.pagado, pagadoEl: p.pagado ? "" : hoyISO() } : p)) },
    );

  const marcarVisto = () =>
    cambiar((d) => ({ ...d, ajustes: { ...d.ajustes, vistoHasta: novedades(d)[0]?.rsvp ?? d.ajustes.vistoHasta } }));

  const pesos = plata.ARS.hay || !plata.USD.hay;
  const falta = MONEDAS.filter((x) => plata[x].falta > 0).map((x) => formatearMonto(plata[x].falta, x));
  const principal = pesos ? plata.ARS : plata.USD;

  return (
    <div className="pnl-seccion">
      <section className="pnl-tarjeta pnl-inicio__cuando">
        <Fechas fecha={fecha} cierre={cierre} limite={doc.ajustes.limite} pendientes={m.pendientes} onLimite={onLimite} />
        <Camino items={items} evento={evento} ir={ir} />
      </section>

      <div className="pnl-inicio">
        <section className={`pnl-tarjeta pnl-resolver${urgentes.length ? "" : " es-limpio"}`} aria-labelledby="pnl-t-resolver">
          <div className="pnl-tarjeta__cabeza">
            <h2 className="pnl-h2" id="pnl-t-resolver">Para resolver</h2>
            {urgentes.length > 0 && <span className="pnl-cuenta">{urgentes.length}</span>}
          </div>
          {urgentes.length === 0 ? (
            <p className="pnl-resolver__limpio"><Icono n="hecho" /> Nada urgente. Está todo al día.</p>
          ) : (
            <>
              <ul className="pnl-resolver__lista">
                {visibles.map((u) => (
                  <li key={u.id}>
                    <button onClick={() => ir(u.vista)}>
                      <span className="pnl-resolver__texto">
                        {u.texto}
                        <span className="pnl-resolver__detalle">{u.detalle}</span>
                      </span>
                      <span className="pnl-resolver__accion">{u.accion}<Icono n="flecha" /></span>
                    </button>
                  </li>
                ))}
              </ul>
              {urgentes.length > 5 && (
                <button className="pnl-enlace" onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver ${urgentes.length - 5} más`}</button>
              )}
            </>
          )}
        </section>

        <section className="pnl-tarjeta" aria-labelledby="pnl-t-sigue">
          <div className="pnl-tarjeta__cabeza">
            <h2 className="pnl-h2" id="pnl-t-sigue">Lo que sigue</h2>
            {items.length > 1 && <button className="pnl-enlace" onClick={() => ir("fechas")}>Ver todo</button>}
          </div>
          {proximos.length === 0 ? (
            <div className="pnl-vacio pnl-vacio--chico">
              <p>{doc.tareas.length || doc.pagos.length ? "No hay nada con fecha por delante." : "Armá el checklist y acá vas a ver qué sigue, con su fecha y quién se encarga."}</p>
              {!doc.tareas.length && <button className="pnl-btn pnl-btn--lleno" onClick={() => ir("tareas")}>Armar el checklist</button>}
            </div>
          ) : (
            <ul className="pnl-sigue">
              {proximos.map((i) => (
                <li key={i.clave}>
                  <input type="checkbox" checked={i.hecho} onChange={() => tildar(i)} aria-label={`${i.tipo === "pago" ? "Pagado" : "Hecha"}: ${i.titulo}`} />
                  <span className="pnl-sigue__que">
                    {i.titulo}
                    <span className="pnl-tenue">{[i.tipo === "pago" ? "Pago" : "", i.quien, i.monto].filter(Boolean).join(" · ") || "Sin responsable"}</span>
                  </span>
                  <span className="pnl-sigue__fecha pnl-num">{corta(i.fecha)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="pnl-avance" aria-label="Cómo viene cada cosa">
        <Avance nombre="Invitados" fuerte={String(m.confirmados)} de={total ? `de ${total} confirmaron` : "Sin invitados todavía"} nota={m.pendientes ? `${m.pendientes} sin responder` : total ? "Respondieron todos" : "Cargá la lista"} pct={total ? m.confirmados / total : 0} onIr={() => ir("invitados")} />
        <Avance nombre="Mesas" fuerte={String(m.sentados)} de={`de ${m.esperados} con lugar`} nota={m.lugares ? `${m.lugares} sillas en ${m.mesas} mesas` : "Todavía no hay mesas"} pct={m.esperados ? m.sentados / m.esperados : 0} onIr={() => ir("mesas")} />
        <Avance nombre="Tareas" fuerte={String(prog.hechas)} de={prog.total ? `de ${prog.total} hechas` : "Sin tareas todavía"} nota={prog.total ? `Faltan ${prog.total - prog.hechas}` : "Armá el checklist"} pct={prog.total ? prog.hechas / prog.total : 0} onIr={() => ir("tareas")} />
        <Avance
          nombre="Presupuesto"
          fuerte={formatearMonto(principal.pagado, pesos ? "ARS" : "USD")}
          de="pagado"
          nota={falta.length ? `Faltan ${falta.join(" y ")}` : "Sin saldos pendientes"}
          pct={principal.comprometido ? Math.min(1, principal.pagado / principal.comprometido) : 0}
          onIr={() => ir("presupuesto")}
        />
      </section>

      <div className="pnl-inicio pnl-inicio--tres">
        <section className="pnl-tarjeta" aria-labelledby="pnl-t-resp">
          <div className="pnl-tarjeta__cabeza">
            <h2 className="pnl-h2" id="pnl-t-resp">Últimas respuestas</h2>
            {nuevas.length > 0 ? <button className="pnl-enlace" onClick={marcarVisto}>Marcar como vistas</button> : <button className="pnl-enlace" onClick={() => ir("invitados")}>Ver la lista</button>}
          </div>
          <Respuestas doc={doc} nuevas={new Set(nuevas.map((i) => i.id))} />
        </section>

        <section className="pnl-tarjeta" aria-labelledby="pnl-t-cat">
          <div className="pnl-tarjeta__cabeza"><h2 className="pnl-h2" id="pnl-t-cat">Para el catering</h2></div>
          <ul className="pnl-lista-simple">
            <li><span>Personas confirmadas</span><b className="pnl-num">{m.confirmados}</b></li>
            {m.comidas.map(([c, n]) => <li key={c}><span>{c}</span><span className="pnl-num">{n}</span></li>)}
          </ul>
          {m.comidas.length === 0 && <p className="pnl-nota">Nadie pidió menú especial todavía.</p>}
        </section>

        <section className="pnl-tarjeta" aria-labelledby="pnl-t-dj">
          <div className="pnl-tarjeta__cabeza"><h2 className="pnl-h2" id="pnl-t-dj">Para el DJ</h2></div>
          {canciones.length ? (
            <ul className="pnl-lista-simple">
              {canciones.slice(0, 6).map((i) => <li key={i.id}><span>{i.cancion}</span><span className="pnl-tenue">{i.nombre}</span></li>)}
              {canciones.length > 6 && <li className="pnl-tenue">y {canciones.length - 6} más en el Excel</li>}
            </ul>
          ) : (
            <p className="pnl-nota">Las canciones que pidan al confirmar aparecen acá.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Avance({ nombre, fuerte, de, nota, pct, onIr }: { nombre: string; fuerte: string; de: string; nota: string; pct: number; onIr: () => void }) {
  return (
    <button className="pnl-avance__item" onClick={onIr}>
      <span className="pnl-avance__nombre">{nombre}<Icono n="flecha" /></span>
      <span className="pnl-avance__cifra"><b>{fuerte}</b> {de}</span>
      <span className="pnl-barra" aria-hidden><span className="pnl-barra__si" style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct))})` }} /></span>
      <span className="pnl-avance__nota">{nota}</span>
    </button>
  );
}

function Respuestas({ doc, nuevas }: { doc: DocPanel; nuevas: Set<string> }) {
  const ultimas = doc.invitados.filter((i) => i.rsvp).sort((a, b) => (b.rsvp ?? "").localeCompare(a.rsvp ?? "")).slice(0, 5);
  if (!ultimas.length) return <p className="pnl-nota">Cuando alguien confirme desde la invitación, aparece acá.</p>;
  return (
    <ul className="pnl-lista-simple">
      {ultimas.map((i) => (
        <li key={i.id}>
          <span><span className={`pnl-punto pnl-punto--${i.estado}`} aria-hidden /> {i.nombre}{nuevas.has(i.id) && <span className="pnl-marca">nueva</span>}</span>
          <span className="pnl-tenue">{i.estado === "no-viene" ? "no viene" : `${i.personas} ${i.personas === 1 ? "persona" : "personas"}`}</span>
        </li>
      ))}
    </ul>
  );
}

/* ── El camino ───────────────────────────────────────────────────
   De hoy al evento, en una línea: cada marca es una tarea o un pago con
   fecha. Lo atrasado queda a la izquierda de "Hoy". */

function Camino({ items, evento, ir }: { items: ItemAgenda[]; evento: Date | null; ir: (v: Vista) => void }) {
  if (!evento || diasHasta(evento) <= 0) return null;

  const hoy = hoyISO();
  const fin = items.find((i) => i.tipo === "evento")?.fecha ?? hoy;
  const pendientes = items.filter((i) => !i.hecho && i.tipo !== "evento" && i.fecha <= fin);
  const hayAtrasos = pendientes.some((i) => i.atrasado);
  if (!pendientes.length) return null;

  // Lo atrasado no estira la línea: va todo junto en el primer tramo.
  const INICIO = hayAtrasos ? 7 : 0;
  const largo = Date.parse(fin) - Date.parse(hoy);
  const x = (iso: string) => INICIO + ((Date.parse(iso) - Date.parse(hoy)) / largo) * (100 - INICIO);

  const meses: { nombre: string; en: number }[] = [];
  const [a, mes] = hoy.split("-").map(Number);
  for (let k = 1; k < 24; k++) {
    const iso = `${a + Math.floor((mes - 1 + k) / 12)}-${String(((mes - 1 + k) % 12) + 1).padStart(2, "0")}-01`;
    if (iso >= fin) break;
    meses.push({ nombre: MESES[(mes - 1 + k) % 12], en: x(iso) });
  }
  // Con más de un año por delante, un nombre cada dos meses.
  const paso = meses.length > 9 ? 2 : 1;

  // Las marcas que se pisarían suben un escalón. El celular es más angosto:
  // ahí hace falta más distancia, así que lleva su propia cuenta.
  const escalon = (minimo: number) => {
    const ultima: number[] = [];
    return (pos: number) => {
      const libre = [0, 1, 2].find((n) => pos - (ultima[n] ?? -99) >= minimo) ?? 2;
      ultima[libre] = pos;
      return libre;
    };
  };
  const enGrande = escalon(1.1);
  const enChico = escalon(4.2);
  let atras = pendientes.filter((i) => i.atrasado).length;
  const marcas = pendientes.map((i) => {
    const pos = i.atrasado ? Math.max(0, INICIO - 0.8 - 1.7 * Math.min(3, atras--)) : x(i.fecha);
    return { i, pos, estilo: { left: `${pos}%`, "--grande": enGrande(pos), "--chico": enChico(pos) } as React.CSSProperties };
  });

  return (
    <div className="pnl-camino" role="img" aria-label={`De hoy al evento: ${pendientes.length} cosas con fecha${hayAtrasos ? `, ${pendientes.filter((i) => i.atrasado).length} atrasadas` : ""}`}>
      <div className="pnl-camino__linea" style={{ left: `${INICIO}%` }} />
      {meses.filter((_, k) => k % paso === 0).map((t) => (
        <span key={t.en} className="pnl-camino__mes" style={{ left: `${t.en}%` }}>{t.nombre}</span>
      ))}
      <span className="pnl-camino__hoy" style={{ left: `${INICIO}%` }}>Hoy</span>
      {marcas.map(({ i, estilo }) => (
        <button
          key={i.clave}
          tabIndex={-1}
          className={`pnl-camino__marca pnl-camino__marca--${i.tipo}${i.atrasado ? " es-tarde" : ""}`}
          style={estilo}
          title={`${corta(i.fecha)}: ${i.titulo}${i.quien ? ` (${i.quien})` : ""}${i.monto ? ` ${i.monto}` : ""}`}
          onClick={() => ir(i.tipo === "pago" ? "presupuesto" : "tareas")}
        />
      ))}
      <span className="pnl-camino__fin">El evento</span>
      <p className="pnl-camino__clave" aria-hidden>
        <span><i className="pnl-camino__muestra pnl-camino__muestra--tarea" /> Tarea</span>
        <span><i className="pnl-camino__muestra pnl-camino__muestra--pago" /> Pago</span>
        {hayAtrasos && <span><i className="pnl-camino__muestra es-tarde" /> Atrasado</span>}
      </p>
    </div>
  );
}
