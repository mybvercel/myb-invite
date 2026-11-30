"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { parsearFecha } from "@/invitaciones/fecha";
import type { InvitacionEscena as Datos } from "@/invitaciones/tipos";
import Formulario from "../comun/Formulario";
import { BotonCalendario, Copiable, Cuenta, Escena, Escrito, Llega, MESES, Mapa, Musica, conTeclado, usarArrastre, usarMusica, usarTapa } from "../comun/piezas";
import type { Personal } from "../personal";
import { Abierta } from "../rasgado/abierta";
import { Icono, Tiara, iconoDe } from "./Dibujos";
import { Ficha, Petalos, Reproductor, enlaceMapa, rasgado } from "./comun";

/**
 * XV "Arco": papel marfil, arco de rosas en acuarela, oro y verde. Se entra
 * poniéndole la tiara a la quinceañera: se toca (o se arrastra hasta el
 * nombre) y la tiara baja a su lugar, llueven pétalos y arranca el vals.
 */

const A = "/invitaciones/xv-arco";

const Rosa = ({ className, src = "rosa-flor", w = 640, h = 531 }: { className: string; src?: string; w?: number; h?: number }) => (
  <Image className={`xa-rosa ${className}`} src={`${A}/${src}.webp`} alt="" width={w} height={h} sizes="(max-width: 480px) 55vw, 260px" />
);

function Calendario({ fecha }: { fecha: Date }) {
  const primero = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
  const dias = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
  const corrido = (primero.getDay() + 6) % 7;
  return (
    <Llega className="xa-calendario">
      {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <b key={d}>{d}</b>)}
      {Array.from({ length: corrido }, (_, i) => <span key={`v${i}`} />)}
      {Array.from({ length: dias }, (_, i) => (
        <span key={i} data-dia={i + 1 === fecha.getDate() || undefined}>
          {i + 1}
          {i + 1 === fecha.getDate() && (
            <svg className="cm-trazo" viewBox="0 0 40 40" aria-hidden="true"><path pathLength={1} d="M20 35C10 28 3 21 4 13 5 6 13 3 20 11 27 3 35 6 36 13 37 21 30 28 20 35Z" /></svg>
          )}
        </span>
      ))}
    </Llega>
  );
}

function Portada({ d, alAbrir }: { d: Datos; alAbrir: () => void }) {
  const t = usarTapa(1400, alAbrir);
  const tiara = useRef<HTMLDivElement>(null);
  const arrastre = usarArrastre({
    alMover: (_, dy) => tiara.current?.style.setProperty("--y", `${Math.max(0, dy)}px`),
    alSoltar: (_, dy, toque) => {
      tiara.current?.style.removeProperty("--y");
      if (toque || dy > 40) t.abrir();
    },
  });
  const cerrada = t.estado === "cerrada";
  const retrato = d.escena.fotos.retrato;

  return (
    <header className="xa-portada" data-estado={t.estado}>
      <div className="xa-arco" aria-hidden="true">
        <span className="xa-columna xa-columna--i" />
        <span className="xa-columna xa-columna--d" />
        <Rosa className="xa-rosa--arco-i" src="rosa-rama" w={820} h={1062} />
        <Rosa className="xa-rosa--arco-d" src="rosa-rama" w={820} h={1062} />
        <Rosa className="xa-rosa--arco-c" src="ramo" w={760} h={1036} />
        <Rosa className="xa-rosa--arco-c2" />
      </div>
      <h1 className="xa-volanta"><span>Mis</span> <span>XV Años</span></h1>

      <div
        ref={tiara}
        className="xa-tiara"
        role="button"
        tabIndex={0}
        aria-label="Ponerle la tiara y abrir la invitación"
        onKeyDown={conTeclado(t.abrir)}
        {...(cerrada ? arrastre : {})}
      >
        <Tiara />
      </div>
      <p className="xa-indica" aria-hidden={!cerrada}>Tocá la tiara para abrir</p>

      <p className="xa-nombre">{d.nombres}</p>
      <figure className="xa-retrato">
        <Image src={retrato.src} alt={retrato.alt} fill priority sizes="(max-width: 480px) 78vw, 340px" style={{ objectPosition: retrato.foco }} />
      </figure>
      <Petalos activo={t.estado !== "cerrada"} />
    </header>
  );
}

export default function InvitacionArco({ invitacion: d, personal }: { invitacion: Datos; personal?: Personal }) {
  const m = usarMusica();
  const [abierta, setAbierta] = useState(false);
  const f = parsearFecha(d.fecha);
  const limite = d.cierreRsvp ? parsearFecha(d.cierreRsvp) : null;
  const [misa, fiesta] = [d.lugares?.find((l) => l.tipo !== "Fiesta"), d.lugares?.find((l) => l.tipo === "Fiesta")];
  const fotos = d.escena.fotos;

  return (
    <Abierta.Provider value={abierta}>
      <main className="inv-columna cm xa">
        <Portada d={d} alAbrir={() => { m.tocar(); setAbierta(true); }} />
        <Musica src={d.musica} m={m} />

        {/* ── Lo que hay que saber ── */}
        {f && d.lugares && (
          <Escena className="xa-bloque xa-ficha-bloque">
            <p className="xa-caps">A festejar mis</p>
            <p className="xa-xv">XV Años</p>
            <Ficha fecha={f} lugares={d.lugares} nombres={d.lugares.map((l) => (l.tipo === "Fiesta" ? "Recepción" : "Misa"))} />
            <BotonCalendario d={d} />
          </Escena>
        )}

        {/* ── Frase y música ── */}
        <Escena className="xa-bloque">
          <Rosa className="xa-rosa--lado-i" />
          <p className="xa-frase">“{d.frase}”</p>
          <p className="xa-caps xa-caps--chica">Dale play</p>
          <Reproductor m={m} />
        </Escena>

        {/* ── Familia ── */}
        {d.escena.padres && (
          <Escena className="xa-bloque">
            <p className="xa-caps">{d.escena.intro[0]}</p>
            {d.escena.padres.map((p) => (
              <div key={p.titulo} className="xa-familia">
                <p className="xa-caps xa-caps--chica">{p.titulo}</p>
                <p className="xa-script">{p.nombres.join(" & ")}</p>
              </div>
            ))}
            <Rosa className="xa-rosa--lado-d" />
          </Escena>
        )}

        {/* ── Fecha ── */}
        {f && (
          <Escena className="xa-bloque xa-fecha">
            <Escrito className="xa-titulo xa-titulo--arriba">Faltan</Escrito>
            <Cuenta fecha={d.fecha} />
            <Escrito className="xa-titulo">El gran día</Escrito>
            <p className="xa-script xa-mes">{MESES[f.getMonth()]}</p>
            <Calendario fecha={f} />
          </Escena>
        )}

        {/* ── Lugares ── */}
        {[misa, fiesta].filter(Boolean).map((l, i) => l && (
          <Escena key={l.titulo} className="xa-bloque xa-lugar">
            {i === 0 && <Rosa className="xa-rosa--lado-i" />}
            <Icono nombre={l.tipo === "Fiesta" ? "copas" : "iglesia"} />
            <Escrito className="xa-titulo">{l.tipo === "Fiesta" ? "Recepción" : "Misa de Acción de Gracias"}</Escrito>
            <p className="cm-hora">{l.hora} h</p>
            <p className="cm-clave xa-lugar__nombre">{l.titulo}</p>
            <p className="xa-direccion">{l.direccion}</p>
            {l.tipo === "Fiesta" ? (
              <Mapa lugar={l} etiqueta="Ver ubicación" />
            ) : (
              <a className="cm-boton xa-pildora" href={enlaceMapa(l)} target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.400 7-12.200A7 7 0 0 0 5 9.800C5 15.600 12 22 12 22Z" /><circle cx="12" cy="9.800" r="2.600" /></svg>
                Ver ubicación
              </a>
            )}
          </Escena>
        ))}

        {/* ── Foto rasgada ── */}
        <Llega className="xa-foto" estilo={{ clipPath: rasgado("ambos") }}>
          <Image src={fotos.tiara.src} alt={fotos.tiara.alt} fill sizes="(max-width: 480px) 100vw, 480px" style={{ objectPosition: fotos.tiara.foco }} />
        </Llega>

        {/* ── Itinerario ── */}
        {d.cronograma && (
          <Escena className="xa-bloque">
            <Rosa className="xa-rosa--lado-d" />
            <Escrito className="xa-titulo">Itinerario</Escrito>
            <ol className="xa-itinerario">
              {d.cronograma.map((h, i) => (
                <li key={h.hora + h.titulo} className="cm-sube" style={{ "--i": i } as React.CSSProperties}>
                  <Icono nombre={iconoDe(h.titulo)} />
                  <i aria-hidden="true" />
                  <p><b>{h.hora}</b><span>{h.titulo}</span></p>
                </li>
              ))}
            </ol>
          </Escena>
        )}

        {/* ── Vestimenta ── */}
        {d.dressCode && (
          <Escena className="xa-bloque">
            <Escrito className="xa-titulo">Código de vestimenta</Escrito>
            <p className="cm-clave xa-vestimenta">{d.dressCode.titulo}</p>
            <div className="xa-siluetas" aria-hidden="true"><Icono nombre="traje" /><Icono nombre="vestido" /></div>
            {d.escena.notas?.map((n) => <p key={n} className="xa-texto">{n}</p>)}
          </Escena>
        )}

        <Llega className="xa-foto xa-foto--alta" estilo={{ clipPath: rasgado("arriba", 2.4) }}>
          <Image src={fotos.ramo.src} alt={fotos.ramo.alt} fill sizes="(max-width: 480px) 100vw, 480px" style={{ objectPosition: fotos.ramo.foco }} />
        </Llega>

        {/* ── Regalos ── */}
        {d.regalo && (
          <Escena className="xa-bloque">
            <Icono nombre="regalo" />
            <Escrito className="xa-titulo">Sugerencia de regalos</Escrito>
            <p className="xa-texto">{d.regalo.mensaje}</p>
            <Copiable etiqueta="Alias" valor={d.regalo.alias} />
            <Copiable etiqueta="CBU" valor={d.regalo.cbu} />
            <p className="xa-texto xa-texto--chico">A nombre de {d.regalo.titular}</p>
          </Escena>
        )}

        {/* ── Confirmación ── */}
        <Escena className="xa-bloque" id="confirmar">
          <Icono nombre="calendario" />
          <Escrito className="xa-titulo">Confirmar asistencia</Escrito>
          {limite && <p className="xa-texto">Por favor confirmá antes del <b className="xa-limite">{limite.getDate()} de {MESES[limite.getMonth()].toLowerCase()}</b></p>}
          <Formulario
            datos={d}
            personal={personal}
            textoNota={`Unas palabras para ${d.nombres}`}
            listo={(asiste) => (
              <>
                <Escrito as="p" className="xa-titulo">{asiste ? "¡Gracias!" : "Gracias por avisar"}</Escrito>
                <p className="xa-texto">{asiste ? "Tu lugar ya está guardado." : "Te vamos a extrañar."}</p>
              </>
            )}
          />
        </Escena>

        <Escena className="xa-bloque xa-cierre">
          <p className="xa-texto">Tu presencia y tu alegría van a hacer que esta noche sea inolvidable.</p>
          <Escrito className="xa-titulo xa-titulo--grande">{d.escena.gracias}</Escrito>
          <p className="xa-script">{d.nombres}</p>
          <Rosa className="xa-rosa--pie" src="ramo" w={760} h={1036} />
        </Escena>
      </main>
    </Abierta.Provider>
  );
}
