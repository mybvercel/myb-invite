"use client";

import { useEffect, useRef } from "react";
import { Icono, type NombreIcono } from "./iconos";

export type Seccion = {
  id: string;
  nombre: string;
  icono: NombreIcono;
  /** Cuántas cosas para resolver hay adentro. Sólo eso lleva número. */
  pendientes?: number;
};

type Props = {
  nombres: string;
  fecha?: string;
  falta?: string;
  secciones: Seccion[];
  /** Las del celular que entran en la barra de abajo; el resto va en "Más". */
  principales: string[];
  actual: string;
  angosto: boolean;
  masAbierto: boolean;
  enlaceInvitacion: string;
  onElegir: (id: string) => void;
  onAngosto: () => void;
  onMas: (abierto: boolean) => void;
  onExcel: () => void;
};

const Cuenta = ({ n }: { n?: number }) =>
  n ? (
    <span className="pnl-cuenta">
      {n > 99 ? "99+" : n}
      <span className="pnl-oculto"> para resolver</span>
    </span>
  ) : null;

/**
 * La navegación. En pantalla grande, una barra lateral fija que se puede
 * achicar; en el celular, una barra abajo al alcance del pulgar,
 * con el resto en "Más".
 */
export function Menu(p: Props) {
  const hoja = useRef<HTMLDivElement>(null);
  const { masAbierto, onMas } = p;

  useEffect(() => {
    if (!masAbierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onMas(false);
    window.addEventListener("keydown", tecla);
    hoja.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => window.removeEventListener("keydown", tecla);
  }, [masAbierto, onMas]);

  const abajo = p.secciones.filter((s) => p.principales.includes(s.id));
  const enMas = p.secciones.filter((s) => !p.principales.includes(s.id));
  const pendientesEnMas = enMas.reduce((t, s) => t + (s.pendientes ?? 0), 0);

  return (
    <>
      <aside className="pnl-lado" aria-label="Menú del panel">
        <div className="pnl-lado__evento">
          <p className="pnl-lado__nombres">{p.nombres}</p>
          {p.fecha && <p className="pnl-lado__fecha">{p.fecha}</p>}
          {p.falta && <p className="pnl-lado__fecha">{p.falta}</p>}
        </div>

        <nav className="pnl-lado__nav" aria-label="Secciones del panel">
          {p.secciones.map((s) => (
            <button key={s.id} className="pnl-lado__item" aria-current={p.actual === s.id ? "page" : undefined} onClick={() => p.onElegir(s.id)}>
              <Icono n={s.icono} />
              <span className="pnl-lado__texto">{s.nombre}</span>
              <Cuenta n={s.pendientes} />
            </button>
          ))}
        </nav>

        <div className="pnl-lado__pie">
          <a className="pnl-lado__item" href={p.enlaceInvitacion} target="_blank" rel="noreferrer">
            <Icono n="invitacion" />
            <span className="pnl-lado__texto">{p.angosto ? "Invitación" : "Ver invitación"}</span>
          </a>
          <button className="pnl-lado__item" onClick={p.onExcel}>
            <Icono n="bajar" />
            <span className="pnl-lado__texto">Bajar Excel</span>
          </button>
          <button className="pnl-lado__item" aria-current={p.actual === "estilo" ? "page" : undefined} onClick={() => p.onElegir("estilo")}>
            <Icono n="estilo" />
            <span className="pnl-lado__texto">Estilo</span>
          </button>
          <button className="pnl-lado__item pnl-lado__plegar" onClick={p.onAngosto} aria-pressed={p.angosto}>
            <Icono n="plegar" />
            <span className="pnl-lado__texto">{p.angosto ? "Agrandar" : "Achicar el menú"}</span>
          </button>
        </div>
      </aside>

      <nav className="pnl-pie" aria-label="Secciones del panel">
        {abajo.map((s) => (
          <button key={s.id} className="pnl-pie__item" aria-current={p.actual === s.id ? "page" : undefined} onClick={() => p.onElegir(s.id)}>
            <span className="pnl-pie__icono">
              <Icono n={s.icono} />
              <Cuenta n={s.pendientes} />
            </span>
            {s.nombre}
          </button>
        ))}
        <button className="pnl-pie__item" aria-expanded={masAbierto} aria-current={enMas.some((s) => s.id === p.actual) || p.actual === "estilo" ? "page" : undefined} onClick={() => onMas(!masAbierto)}>
          <span className="pnl-pie__icono">
            <Icono n="mas" />
            <Cuenta n={pendientesEnMas} />
          </span>
          Más
        </button>
      </nav>

      <button className="pnl-velo" data-abierto={masAbierto || undefined} onClick={() => onMas(false)} tabIndex={-1} aria-hidden />
      <div ref={hoja} className="pnl-hoja" data-abierto={masAbierto || undefined} role="dialog" aria-label="Más opciones" inert={!masAbierto}>
        {enMas.map((s) => (
          <button key={s.id} className="pnl-hoja__item" onClick={() => p.onElegir(s.id)}>
            <Icono n={s.icono} />
            {s.nombre}
            <Cuenta n={s.pendientes} />
          </button>
        ))}
        <button className="pnl-hoja__item" onClick={() => p.onElegir("estilo")}>
          <Icono n="estilo" />
          Estilo
        </button>
        <a className="pnl-hoja__item" href={p.enlaceInvitacion} target="_blank" rel="noreferrer">
          <Icono n="invitacion" />
          Ver invitación
        </a>
        <button className="pnl-hoja__item" onClick={() => { p.onExcel(); onMas(false); }}>
          <Icono n="bajar" />
          Bajar Excel
        </button>
      </div>
    </>
  );
}
