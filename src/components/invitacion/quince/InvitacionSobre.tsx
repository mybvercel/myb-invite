"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { parsearFecha } from "@/invitaciones/fecha";
import type { InvitacionEscena as Datos } from "@/invitaciones/tipos";
import Formulario from "../comun/Formulario";
import { BotonCalendario, Copiable, Cuenta, DIAS, Escena, Escrito, Llega, MESES, Mapa, Musica, conTeclado, usarArrastre, usarMusica, usarTapa } from "../comun/piezas";
import type { Personal } from "../personal";
import { Abierta } from "../rasgado/abierta";
import { Borla, Icono, Lacre, Mono, iconoDe } from "./Dibujos";
import { Ficha, enlaceMapa, rasgado } from "./comun";

/**
 * XV "Sobre": salvia, lila y marfil. Un sobre cerrado con lacre y borla: se
 * tira de la borla (o se toca), el lacre se parte, la solapa se abre y sale
 * la tarjeta festoneada. Adentro, placas festoneadas y un itinerario de
 * stickers sobre salvia.
 */

const S = "/invitaciones/xv-sobre";

const Lilas = ({ className }: { className: string }) => (
  <Image className={`xs-lilas ${className}`} src={`${S}/lila.webp`} alt="" width={760} height={1036} sizes="(max-width: 480px) 45vw, 220px" />
);

function Portada({ d, alAbrir }: { d: Datos; alAbrir: () => void }) {
  const t = usarTapa(2200, alAbrir);
  const borla = useRef<HTMLDivElement>(null);
  const cerrada = t.estado === "cerrada";
  const f = parsearFecha(d.fecha);
  const arrastre = usarArrastre({
    alMover: (_, dy) => borla.current?.style.setProperty("--tira", `${Math.max(0, Math.min(90, dy))}px`),
    alSoltar: (_, dy, toque) => {
      borla.current?.style.removeProperty("--tira");
      if (toque || dy > 36) t.abrir();
    },
  });
  const letras = (d.escena.monograma ?? [d.nombres[0]]).join("");
  const lugar = d.lugares?.[0];

  return (
    <header className="xs-portada" data-estado={t.estado}>
      <div className="xs-sobre">
        <div className="xs-sobre__fondo" />
        <div className="xs-detras" aria-hidden="true" />
        <div className="xs-tarjeta xs-festo">
          <span className="xs-tarjeta__marco" aria-hidden="true" />
          <p className="xs-caps xs-caps--chica">{d.frase}</p>
          <p className="xs-xv">{d.volanta}</p>
          <h1 className="xs-nombre">{d.nombres}</h1>
          <span className="xs-filete" aria-hidden="true"><i /></span>
          {f && <p className="xs-tarjeta__dia">{DIAS[f.getDay()]} {f.getDate()} de {MESES[f.getMonth()].toLowerCase()}</p>}
          {lugar && <p className="xs-tarjeta__hora">{lugar.hora} h · {lugar.titulo}</p>}
          {lugar && <p className="xs-tarjeta__dir">{lugar.direccion}</p>}
        </div>
        <div className="xs-sobre__frente" aria-hidden="true">
          <div className="xs-pliegue xs-pliegue--i"><span /></div>
          <div className="xs-pliegue xs-pliegue--d"><span /></div>
          <div className="xs-pliegue xs-pliegue--abajo"><span /></div>
        </div>
        <div className="xs-solapa" aria-hidden="true"><span className="xs-solapa__cara" /><span className="xs-solapa__forro" /></div>
        <Lilas className="xs-lilas--sobre" />
        <div
          ref={borla}
          className="xs-cierre"
          role="button"
          tabIndex={0}
          aria-label="Tirar de la borla y abrir la invitación"
          onKeyDown={conTeclado(t.abrir)}
          {...(cerrada ? arrastre : {})}
        >
          <Lacre letras={letras} partido={!cerrada} />
          <Borla />
        </div>
      </div>
      <p className="xs-indica" aria-hidden={!cerrada}>Tirá de la borla para abrir</p>
    </header>
  );
}

export default function InvitacionSobre({ invitacion: d, personal }: { invitacion: Datos; personal?: Personal }) {
  const m = usarMusica();
  const [abierta, setAbierta] = useState(false);
  const [form, setForm] = useState(false);
  const limite = d.cierreRsvp ? parsearFecha(d.cierreRsvp) : null;
  const lugar = d.lugares?.[0];
  const f = parsearFecha(d.fecha);
  const fotos = d.escena.fotos;
  const letras = (d.escena.monograma ?? [d.nombres[0]]).join("");

  return (
    <Abierta.Provider value={abierta}>
      <main className="inv-columna cm xs">
        <Portada d={d} alAbrir={() => { m.tocar(); setAbierta(true); }} />
        <Musica src={d.musica} m={m} />

        {/* ── Cuándo y dónde ── */}
        {lugar && f && (
          <Escena className="xs-bloque">
            <Escrito className="xs-titulo">{d.escena.intro[0]}</Escrito>
            <Llega className="xs-foto" estilo={{ clipPath: rasgado("ambos", 4) }}>
              <Image src={fotos.casa.src} alt={fotos.casa.alt} fill sizes="(max-width: 480px) 80vw, 360px" style={{ objectPosition: fotos.casa.foco }} />
            </Llega>
            <Ficha fecha={f} lugares={[lugar]} />
            <a className="xs-pildora" href={enlaceMapa(lugar)} target="_blank" rel="noopener noreferrer">Ver ubicación</a>
            <Mapa lugar={lugar} />
          </Escena>
        )}

        {/* ── Itinerario ── */}
        {d.cronograma && (
          <Escena className="xs-salvia">
            <Escrito className="xs-titulo xs-titulo--claro">Itinerario</Escrito>
            <ol className="xs-itinerario">
              {d.cronograma.map((h, i) => (
                <li key={h.hora + h.titulo} className="cm-sube" style={{ "--i": i } as React.CSSProperties} data-lado={i % 2 ? "d" : "i"}>
                  <span className="xs-sticker"><Icono nombre={iconoDe(h.titulo)} /></span>
                  <p><span className="xs-hito">{h.titulo}</span><b>{h.hora} h</b></p>
                </li>
              ))}
            </ol>
          </Escena>
        )}

        {/* ── Vestimenta ── */}
        {d.dressCode && (
          <Escena className="xs-bloque">
            <div className="xs-placa xs-placa--lila xs-festo">
              <Mono tono="marfil" className="xs-placa__mono" />
              <Escrito className="xs-titulo xs-titulo--claro">Dress Code</Escrito>
              <p className="xs-dress">{d.dressCode.titulo}</p>
            </div>
            <p className="xs-texto">{d.dressCode.detalle}</p>
            <ul className="xs-paleta">
              {d.escena.paleta?.map((c, i) => <li key={c.nombre} title={c.nombre} style={{ background: c.color, "--i": i } as React.CSSProperties} />)}
            </ul>
            {d.escena.notas?.map((n) => <p key={n} className="xs-texto xs-reservado">{n}</p>)}
          </Escena>
        )}

        {/* ── Cuenta ── */}
        <Escena className="xs-bloque">
          <div className="xs-placa xs-placa--lila xs-festo">
            <Mono tono="marfil" className="xs-placa__mono" />
            <Escrito className="xs-titulo xs-titulo--claro">Faltan</Escrito>
            <Cuenta fecha={d.fecha} />
          </div>
          <BotonCalendario d={d} />
        </Escena>

        {/* ── Regalos ── */}
        {d.regalo && (
          <Escena className="xs-bloque">
            <div className="xs-placa xs-festo">
              <Lacre letras={letras} className="xs-placa__lacre" />
              <Lilas className="xs-lilas--placa" />
              <Escrito className="xs-titulo">Regalos</Escrito>
              <p className="xs-texto">{d.regalo.mensaje}</p>
              <Copiable etiqueta="Alias" valor={d.regalo.alias} />
            </div>
          </Escena>
        )}

        {/* ── Confirmación ── */}
        <Escena className="xs-bloque" id="confirmar">
          <div className="xs-sobrecito">
            <Lilas className="xs-lilas--sobrecito" />
            <div className="xs-sobrecito__carta">
              <Escrito className="xs-titulo">Confirmar asistencia</Escrito>
              <p className="xs-texto">Contame si podés acompañarme en este día tan especial.</p>
              {limite && <p className="xs-texto">Antes del <b className="xs-limite">{limite.getDate()} de {MESES[limite.getMonth()].toLowerCase()}</b></p>}
              {!form && <button type="button" className="xs-pildora" onClick={() => setForm(true)}>Llenar formulario</button>}
            </div>
            <div className="xs-sobrecito__frente" aria-hidden="true">
              <Lacre letras={letras} className="xs-sobrecito__lacre" />
              <Borla className="xs-sobrecito__borla" />
            </div>
          </div>
          {form && (
            <Llega className="xs-form">
              <Formulario
                datos={d}
                personal={personal}
                textoNota={`Un mensaje para ${d.nombres}`}
                textoEnviar="Enviar"
                listo={(asiste) => <Escrito as="p" className="xs-titulo">{asiste ? "¡Gracias!" : "Gracias por avisar"}</Escrito>}
              />
            </Llega>
          )}
        </Escena>

        <footer className="xs-pie">
          <Llega className="xs-pie__foto" estilo={{ clipPath: rasgado("arriba", 5) }}>
            <Image src={fotos.piso.src} alt={fotos.piso.alt} fill sizes="(max-width: 480px) 100vw, 480px" style={{ objectPosition: fotos.piso.foco }} />
          </Llega>
          <p className="xs-titulo xs-titulo--claro">{d.escena.gracias}</p>
          <p className="xs-caps xs-caps--claro">{d.nombres} · XV</p>
        </footer>
      </main>
    </Abierta.Provider>
  );
}
