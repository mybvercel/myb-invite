"use client";

import Image from "next/image";
import { useState } from "react";
import { parsearFecha } from "@/invitaciones/fecha";
import type { InvitacionEscena as Datos } from "@/invitaciones/tipos";
import Formulario from "../comun/Formulario";
import { BotonCalendario, Cuenta, DIAS, Escena, Llega, MESES, Mapa, Musica, conTeclado, usarMusica, usarTapa } from "../comun/piezas";
import type { Personal } from "../personal";
import { Abierta } from "../rasgado/abierta";
import { CintaMono, Corona, Mariposa } from "./Dibujos";
import Trivia from "./Trivia";
import { Ficha, deckle } from "./comun";

/**
 * XV "Moño": papelería rosa empolvado sobre algodón crudo, tinta borgoña,
 * cinta de seda mate. La portada es la foto entera con mariposas posadas y una
 * tarjeta de papel con el nombre; al tocar, vuelan y se abre la invitación.
 * Dos familias: Pinyon (nombre y títulos) y Cormorant (todo lo demás).
 */

const M = "/invitaciones/xv-mono";

const VUELOS = [
  { x: 10, y: 14, s: 1, dx: -60, dy: -120, r: -20 },
  { x: 76, y: 9, s: 0.8, dx: 50, dy: -130, r: 15 },
  { x: 82, y: 33, s: 1.1, dx: 70, dy: -90, r: 25 },
  { x: 6, y: 42, s: 0.75, dx: -70, dy: -100, r: -30 },
  { x: 70, y: 50, s: 0.85, dx: 40, dy: -150, r: 10 },
];

function Portada({ d, alAbrir }: { d: Datos; alAbrir: () => void }) {
  const t = usarTapa(1700, alAbrir);
  const f = parsearFecha(d.fecha);
  const foto = d.escena.fotos.portada;
  if (t.estado === "fuera") return null;
  return (
    <div className="cm-tapa xm-tapa" data-estado={t.estado} role="button" tabIndex={0} aria-label="Abrir la invitación" onClick={t.abrir} onKeyDown={conTeclado(t.abrir)}>
      <Image className="xm-tapa__foto" src={foto.src} alt="" fill priority sizes="(max-width: 480px) 100vw, 480px" style={{ objectPosition: foto.foco }} />
      <div className="xm-tapa__sombra">
      <div className="xm-tapa__tarjeta xm-papel" style={{ clipPath: deckle(3) }}>
        <p className="xm-versal">{d.volanta}</p>
        <p className="xm-tapa__nombre">{d.nombres}</p>
        {f && <p className="xm-tapa__fecha">{DIAS[f.getDay()]} {f.getDate()} de {MESES[f.getMonth()].toLowerCase()}</p>}
        <p className="cm-tapa__indica xm-tapa__indica">Tocá una mariposa para abrir</p>
      </div>
      </div>
      {VUELOS.map((v, i) => (
        <Mariposa key={i} className="xm-posada" estilo={{ left: `${v.x}%`, top: `${v.y}%`, "--s": v.s, "--dx": `${v.dx}vw`, "--dy": `${v.dy}vh`, "--r": `${v.r}deg`, "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}

function Polaroid({ src, alt, foco, className = "", children }: { src: string; alt: string; foco?: string; className?: string; children?: React.ReactNode }) {
  return (
    <figure className={`xm-polaroid ${className}`}>
      <div className="xm-polaroid__foto">
        <Image src={src} alt={alt} fill sizes="(max-width: 480px) 60vw, 280px" style={{ objectPosition: foco }} />
      </div>
      {children}
    </figure>
  );
}

const Rosa = ({ className }: { className: string }) => (
  <Image className={`xm-rosa ${className}`} src={`${M}/rosa.webp`} alt="" width={560} height={542} sizes="160px" />
);

export default function InvitacionMono({ invitacion: d, personal }: { invitacion: Datos; personal?: Personal }) {
  const m = usarMusica();
  const [abierta, setAbierta] = useState(false);
  const [responder, setResponder] = useState(false);
  const f = parsearFecha(d.fecha);
  const limite = d.cierreRsvp ? parsearFecha(d.cierreRsvp) : null;
  const lugar = d.lugares?.[0];
  const { uno, dos: otra } = d.escena.fotos;
  const corto = d.nombres.split(" ")[0];

  return (
    <Abierta.Provider value={abierta}>
      <main className="inv-columna cm xm">
        <Portada d={d} alAbrir={() => { m.tocar(); setAbierta(true); }} />
        <Musica src={d.musica} m={m} />

        {/* ── Quién ── */}
        <Escena className="xm-cabeza">
          <div className="xm-pila">
            <Polaroid className="xm-polaroid--atras" src={otra.src} alt="" foco={otra.foco} />
            <Polaroid className="xm-polaroid--frente" src={uno.src} alt={uno.alt} foco={uno.foco} />
            <Rosa className="xm-rosa--pila" />
            <Mariposa className="xm-revolotea" />
          </div>
          <p className="xm-versal">Mis quince años</p>
          <h1 className="xm-nombre">{d.nombres}</h1>
          <p className="xm-texto xm-texto--emotivo">{d.frase}</p>
        </Escena>

        {/* ── Cuándo y dónde ── */}
        {f && lugar && (
          <Escena className="xm-seccion">
            <Ficha fecha={f} lugares={[lugar]} />
            <Mapa lugar={lugar} />
            <BotonCalendario d={d} />
          </Escena>
        )}

        <CintaMono />

        {/* ── Juego ── */}
        {d.trivia && (
          <Escena className="xm-seccion xm-juego">
            <Mariposa className="xm-revolotea xm-revolotea--juego" />
            <h2 className="xm-titulo">¿Cuánto conocés a {corto}?</h2>
            <p className="xm-texto">Tres preguntas. Tocá la que creas.</p>
            <Trivia preguntas={d.trivia} nombre={corto} />
          </Escena>
        )}

        {/* ── Respuesta ── */}
        <Escena className="xm-seccion xm-seccion--rsvp" id="confirmar">
          <div className="xm-rsvp">
            <Rosa className="xm-rosa--rsvp" />
            <svg className="xm-rsvp__tallo" viewBox="0 0 20 200" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0 C8 60 13 120 9 200" /></svg>
            <p className="xm-rsvp__por" aria-hidden="true">por favor</p>
            <h2 className="xm-rsvp__letras" aria-label="Confirmá tu asistencia">RS<br />VP</h2>
          </div>
          {limite && <p className="xm-limite">Antes del {limite.getDate()} de {MESES[limite.getMonth()].toLowerCase()}</p>}
          {!responder ? (
            <button type="button" className="xm-responder" onClick={() => setResponder(true)}>Confirmar asistencia</button>
          ) : (
            <Llega className="xm-form">
              <Formulario
                datos={d}
                personal={personal}
                textoNota={`Un mensaje para ${corto}`}
                listo={(asiste) => (
                  <>
                    <Corona className="xm-listo__corona" />
                    <p className="xm-titulo">{asiste ? d.escena.gracias : "Gracias por avisar"}</p>
                  </>
                )}
              />
            </Llega>
          )}
        </Escena>

        <CintaMono />

        {/* ── Cierre ── */}
        <Escena className="xm-seccion xm-cierre">
          <div className="xm-pila xm-pila--sola">
            <Polaroid className="xm-polaroid--cierre" src={otra.src} alt={otra.alt} foco={otra.foco}>
              <Corona className="xm-corona--polaroid" />
            </Polaroid>
            <Rosa className="xm-rosa--pie" />
          </div>
          <p className="xm-texto xm-texto--emotivo">{d.escena.intro[1]}</p>
          {d.dressCode && (
            <p className="xm-texto">Vestimenta <strong className="xm-dato">{d.dressCode.titulo.toLowerCase()}</strong>. {d.dressCode.detalle}.</p>
          )}
          <Cuenta fecha={d.fecha} />
          <p className="xm-firma">{corto}</p>
        </Escena>
      </main>
    </Abierta.Provider>
  );
}
