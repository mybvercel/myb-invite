"use client";

import { useEffect, useId, useRef, useState } from "react";
import { calcularFaltante, parsearFecha, type Faltante } from "@/invitaciones/fecha";
import type { InvitacionEscena as Datos } from "@/invitaciones/tipos";
import { Llega, conTeclado, dos, usarArrastre, usarMusica, usarTapa } from "../comun/piezas";
import type { Personal } from "../personal";
import { Abierta } from "../rasgado/abierta";
import { usarYoutube } from "./youtube";
import Sirve from "./Sirve";
import { usarRsvp } from "../usarRsvp";

/**
 * Estilo "Década" (The Golden Decade): un cumpleaños redondo como un LP.
 * Entrada: la funda negra con el número en foil; se saca el disco dorado
 * deslizándolo y empieza a sonar. Adentro, cinco pantallas:
 *  1. apertura: título, disco girando sobre mármol negro, cuenta regresiva;
 *  2. contratapa: cuándo, hora, dónde, qué traer y los tres botones;
 *  3. notas de la funda interna: el mensaje y la lista de temas de la noche;
 *  4. aportes en vez de regalos;
 *  5. confirmación y firma.
 * Textos en inglés (la fiesta es en Australia). Letra: 16 px lectura,
 * 13 px etiquetas, 24 a 40 px datos clave.
 */

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const hora12 = (h: string) => {
  const [H, M] = h.split(":").map(Number);
  return `${H % 12 || 12}${M ? `:${dos(M)}` : ""} ${H < 12 ? "am" : "pm"}`;
};

/** La cuenta hasta la hora de inicio. Antes de montar no hay "ahora". */
function usarCuenta(fecha: string, hora: string) {
  const [f, setF] = useState<Faltante | "hoy" | undefined>(undefined);
  useEffect(() => {
    const [h, m] = hora.split(":").map(Number);
    const objetivo = parsearFecha(fecha, h);
    objetivo?.setMinutes(m || 0);
    const medir = () => setF(calcularFaltante(objetivo) ?? "hoy");
    const cuadro = requestAnimationFrame(medir);
    const t = setInterval(medir, 1000);
    return () => { cancelAnimationFrame(cuadro); clearInterval(t); };
  }, [fecha, hora]);
  return f;
}

/* ── El disco ──────────────────────────────────────────────
   Los surcos y la etiqueta giran; el reflejo no, porque es la luz del cuarto. */
function Disco({ numero, nombre, gira = false, className = "" }: { numero: string; nombre: string; gira?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <span className={`dc-disco ${className}`} data-gira={gira} aria-hidden="true">
      <span className="dc-disco__giro">
        <span className="dc-disco__surcos" />
        <span className="dc-disco__etiqueta">
          <svg viewBox="0 0 100 100">
            <path id={`${id}a`} d="M50 50m-37 0a37 37 0 1 1 74 0" fill="none" />
            <path id={`${id}b`} d="M50 50m37 0a37 37 0 1 1-74 0" fill="none" />
            <text className="dc-disco__curva"><textPath href={`#${id}a`} startOffset="50%" textAnchor="middle">{nombre.toUpperCase()} · THE GOLDEN DECADE</textPath></text>
            <text className="dc-disco__curva"><textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">SIDE A · 33⅓ RPM · STEREO</textPath></text>
            <text x="50" y="41" textAnchor="middle" className="dc-disco__numero">{numero}</text>
          </svg>
          <i />
        </span>
      </span>
      <span className="dc-disco__luz" />
    </span>
  );
}

/** El brazo del tocadiscos: base, caño con codo y cápsula. Gira desde la base. */
const Brazo = ({ apoyado }: { apoyado: boolean }) => (
  <svg className="dc-brazo" data-apoyado={apoyado} viewBox="0 0 120 300" aria-hidden="true">
    <defs>
      <linearGradient id="dc-oro" x1="0" x2="1">
        <stop offset="0" stopColor="#7a5a22" /><stop offset=".45" stopColor="#e6c987" /><stop offset=".6" stopColor="#b8924a" /><stop offset="1" stopColor="#6e5020" />
      </linearGradient>
    </defs>
    <circle cx="70" cy="40" r="30" fill="#141210" stroke="url(#dc-oro)" strokeWidth="2" />
    <circle cx="70" cy="40" r="13" fill="url(#dc-oro)" />
    <rect x="62" y="6" width="16" height="22" rx="3" fill="#1c1915" stroke="url(#dc-oro)" strokeWidth="1.2" />
    <g className="dc-brazo__caño">
      <path d="M70 40 L70 205 Q70 228 52 246 L40 258" fill="none" stroke="url(#dc-oro)" strokeWidth="6" strokeLinecap="round" />
      <path d="M28 252 l22-14 12 18-22 14z" fill="#1a1714" stroke="url(#dc-oro)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M36 270 l2 8" stroke="#e6c987" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  </svg>
);

/* ── La funda: se saca el disco para entrar ─────────────────── */

function Funda({ numero, nombre, fecha, saludo, alAbrir }: { numero: string; nombre: string; fecha: string; saludo?: string; alAbrir: () => void }) {
  const { estado, abrir } = usarTapa(2100, alAbrir);
  const caja = useRef<HTMLDivElement>(null);
  const [arrastra, setArrastra] = useState(false);
  const fijar = (v: number) => caja.current?.style.setProperty("--saca", v.toFixed(3));
  const abrirYa = () => { setArrastra(false); fijar(0); abrir(); };
  const arrastre = usarArrastre({
    alMover: (dx) => { if (estado !== "cerrada") return; setArrastra(true); fijar(Math.max(0, Math.min(0.6, dx / 280))); },
    alSoltar: (dx, _dy, toque) => {
      if (estado !== "cerrada") return;
      setArrastra(false);
      if (toque || dx > 50) abrirYa();
      else fijar(0);
    },
  });

  if (estado === "fuera") return null;
  return (
    <div role="button" tabIndex={0} aria-label={`Open ${nombre}'s invitation`} className="cm-tapa dc-tapa" data-estado={estado} onKeyDown={conTeclado(abrirYa)} {...arrastre}>
      <div ref={caja} className="dc-lp" data-arrastra={arrastra}>
        <Disco numero={numero} nombre={nombre} className="dc-lp__disco" gira={estado === "abriendo"} />
        <div className="dc-funda">
          <span className="dc-funda__uso" />
          <p className="dc-funda__arriba"><span>{nombre}</span><span>{fecha}</span></p>
          <p className="dc-foil dc-funda__numero">{numero}</p>
          <p className="dc-funda__titulo"><span className="dc-foil">The Golden</span><span className="dc-foil">Decade</span></p>
          <p className="dc-funda__pie"><span>Side A</span><span>Stereo</span></p>
        </div>
      </div>
      <div className="dc-tapa__pie">
        {saludo && <p className="dc-tapa__para">For {saludo}</p>}
        <p className="cm-tapa__indica">Slide the record out <span aria-hidden="true">→</span></p>
      </div>
    </div>
  );
}

/* ── Confirmación en inglés ─────────────────────────────────── */

function Confirmar({ datos, personal, duerme, setDuerme }: { datos: Datos; personal?: Personal; duerme: boolean | null; setDuerme: (v: boolean) => void }) {
  const r = usarRsvp({ slug: datos.slug, personal });
  const [nota, setNota] = useState("");
  const juntar = (n: string, d: boolean | null) => r.setMensaje([n.trim(), d === null ? "" : `Overnight: ${d ? "yes ($80)" : "no ($50)"}.`].filter(Boolean).join(" "));
  useEffect(() => { juntar(nota, duerme); }, [duerme]); // eslint-disable-line react-hooks/exhaustive-deps

  const Opcion = ({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" className="dc-opcion" aria-pressed={activa} onClick={onClick}><span aria-hidden="true" />{children}</button>
  );

  if (r.cerrado && !personal) return <p className="dc-texto">This invitation is personal. Please reply from the link you received.</p>;
  if (r.enviado) {
    return (
      <div className="dc-listo" role="status">
        <p className="dc-listo__titulo">{r.asiste ? "You're on the list" : "Thank you for letting me know"}</p>
        <p className="dc-texto">{r.asiste ? (duerme ? "Bed request noted. I'll be in touch with the details." : "I'll be in touch with the details. See you there!") : "You'll be missed. I'll raise a glass for you."}</p>
        {personal && <button type="button" className="dc-enlace" onClick={() => r.setEnviado(false)}>Change my answer</button>}
      </div>
    );
  }

  return (
    <div ref={r.formRef} className="dc-form">
      {personal ? (
        <p className="dc-form__quien">{personal.nombre}{r.cupo > 1 && <small>{r.cupo} spots saved for you</small>}</p>
      ) : (
        <label className="dc-campo">
          <span>Your name</span>
          <input value={r.nombre} onChange={(e) => r.setNombre(e.target.value)} autoComplete="name" maxLength={40} placeholder="First and last name" />
        </label>
      )}
      <fieldset className="dc-campo">
        <legend>Are you coming?</legend>
        <Opcion activa={r.asiste === true} onClick={() => r.setAsiste(true)}>Yes, I'll be there</Opcion>
        <Opcion activa={r.asiste === false} onClick={() => r.setAsiste(false)}>Sorry, I can't make it</Opcion>
      </fieldset>
      <div className="cm-pliegue dc-pliegue" data-abierto={r.asiste === true} inert={r.asiste !== true}>
        <div>
          {r.cupo > 1 && (
            <div className="dc-campo">
              <span>How many of you?</span>
              <div className="dc-cantidad">
                <button type="button" aria-label="One less" disabled={r.acompanantes <= 1} onClick={() => r.setAcompanantes(Math.max(1, r.acompanantes - 1))}>–</button>
                <b aria-live="polite">{r.acompanantes}</b>
                <button type="button" aria-label="One more" disabled={r.acompanantes >= r.cupo} onClick={() => r.setAcompanantes(Math.min(r.cupo, r.acompanantes + 1))}>+</button>
              </div>
            </div>
          )}
          <fieldset className="dc-campo">
            <legend>Staying overnight?</legend>
            <Opcion activa={duerme === true} onClick={() => setDuerme(true)}>Yes, save me a bed · $80</Opcion>
            <Opcion activa={duerme === false} onClick={() => setDuerme(false)}>Just the party · $50</Opcion>
          </fieldset>
        </div>
      </div>
      <label className="dc-campo">
        <span>A note for Valentina</span>
        <textarea rows={3} maxLength={300} value={nota} onChange={(e) => { setNota(e.target.value); juntar(e.target.value, duerme); }} placeholder="Optional" />
      </label>
      {r.falta && (!r.nombre.trim() || r.asiste === null) && <p className="dc-aviso">Please add your name and let me know if you're coming.</p>}
      {r.errorEnvio && <p role="alert" className="dc-aviso">Your reply didn&apos;t go through. Please try again.</p>}
      <button type="button" className="dc-boton dc-boton--lleno" onClick={r.enviar} disabled={r.enviando}>{r.enviando ? "Sending…" : "Send my RSVP"}</button>
    </div>
  );
}

const Icono = ({ d }: { d: string }) => <svg className="dc-icono" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PIN = "M12 21.5s6.5-6 6.5-11.4a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11.4 6.5 11.4ZM12 12.6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z";
const CALENDARIO = "M4.5 6.5h15v13h-15ZM4.5 10.5h15M8.5 4v4M15.5 4v4M8 14h2M11 14h2M14 14h2M8 17h2M11 17h2";
const TILDE = "M5 12.5 9.5 17 19 7.5";

/* ── La invitación ─────────────────────────────────────────── */

export default function InvitacionDecada({ invitacion, personal }: { invitacion: Datos; personal?: Personal }) {
  const e = invitacion.escena;
  const [abierta, setAbierta] = useState(false);
  const [duerme, setDuerme] = useState<boolean | null>(null);
  const audio = usarMusica();
  const yt = usarYoutube(e.youtube);
  // Con video de YouTube manda ese reproductor (oculto); si no, el mp3 de siempre.
  const m = e.youtube ? yt : audio;
  const hayMusica = Boolean(e.youtube) || Boolean(invitacion.musica);
  const lugar = invitacion.lugares![0];
  const fecha = parsearFecha(invitacion.fecha);
  const cuenta = usarCuenta(invitacion.fecha, lugar.hora);
  const numero = (invitacion.volanta.match(/\d+/)?.[0]) ?? "30";
  const nombre = invitacion.nombres;
  const dia = fecha ? DAYS[fecha.getDay()] : "";
  const fechaLarga = fecha ? `${dia} ${fecha.getDate()} ${MONTHS[fecha.getMonth()]}` : invitacion.fecha;
  const fechaFunda = fecha ? `${dos(fecha.getDate())}.${dos(fecha.getMonth() + 1)}.${String(fecha.getFullYear()).slice(2)}` : "";
  const q = (() => { try { return new URL(lugar.mapa).searchParams.get("q") ?? lugar.titulo; } catch { return lugar.titulo; } })();
  const comoLlegar = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;

  // Del inicio hasta el amanecer: 4 pm a 6 am del día siguiente.
  const calendario = (() => {
    if (!fecha) return null;
    const [h, mi] = lugar.hora.split(":").map(Number);
    const ini = new Date(fecha); ini.setHours(h, mi || 0, 0, 0);
    const fin = new Date(ini); fin.setDate(fin.getDate() + 1); fin.setHours(6, 0, 0, 0);
    const f = (x: Date) => `${x.getFullYear()}${dos(x.getMonth() + 1)}${dos(x.getDate())}T${dos(x.getHours())}${dos(x.getMinutes())}00`;
    return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.evento, dates: `${f(ini)}/${f(fin)}`, location: q }).toString()}`;
  })();

  // El disco "patina" con el scroll, como si alguien lo empujara con el dedo.
  const giro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let pedido = 0;
    const mover = () => { pedido = 0; giro.current?.style.setProperty("--giro", `${(scrollY * 0.35).toFixed(1)}deg`); };
    const pedir = () => { pedido ||= requestAnimationFrame(mover); };
    addEventListener("scroll", pedir, { passive: true });
    return () => { removeEventListener("scroll", pedir); cancelAnimationFrame(pedido); };
  }, []);

  const bienvenida = invitacion.volanta.replace(/golden decade/i, "").trim();

  return (
    <Abierta.Provider value={abierta}>
      <main className="inv-columna cm dc" data-abierta={abierta} lang="en">
        <Funda numero={numero} nombre={nombre} fecha={fechaFunda} saludo={personal?.saludo} alAbrir={() => { setAbierta(true); m.tocar(); }} />
        {!e.youtube && invitacion.musica && <audio ref={audio.audio} src={invitacion.musica} loop preload="auto" onPlay={() => audio.setSuena(true)} onPause={() => audio.setSuena(false)} />}

        {/* ── 1. Apertura ── */}
        <section className="dc-hero">
          <div className="dc-hero__texto">
            <p className="dc-hero__bienvenida">{bienvenida}</p>
            <h1 className="dc-hero__titulo"><span className="dc-foil">Golden</span><span className="dc-foil">Decade</span></h1>
            <p className="dc-hero__firma">{nombre} <span>turns {numero}</span></p>
          </div>

          <div className="dc-plato">
            <button type="button" className="dc-plato__disco" onClick={m.alternar} aria-label={m.suena ? "Pause the music" : "Play the music"}>
              <div ref={giro} className="dc-plato__giro"><Disco numero={numero} nombre={nombre} gira={m.suena} /></div>
            </button>
            <Brazo apoyado={m.suena} />
            <p className="dc-plato__ayuda" aria-hidden="true">{m.suena ? "Tap the record to pause" : "Tap the record to play"}</p>
          </div>

          {/* El reproductor va oculto: sólo suena de fondo, sin nombre del tema. */}
          {e.youtube && <div ref={yt.host} className="dc-spotify-oculto" aria-hidden="true" />}

          <div className="dc-hero__pie">
            <p className="dc-hero__fecha">{fechaLarga} · {hora12(lugar.hora)} · {lugar.titulo}</p>
            {cuenta === "hoy" ? (
              <p className="dc-cuenta dc-cuenta--hoy">It&apos;s today</p>
            ) : (
              <div className="dc-cuenta" role="timer" aria-label={cuenta ? `${cuenta.d} days to go` : undefined}>
                <p className="dc-cuenta__dias" aria-hidden="true"><b>{cuenta ? cuenta.d : "–"}</b><span>days<br />to go</span></p>
                <p className="dc-cuenta__resto" aria-hidden="true"><b>{cuenta ? dos(cuenta.h) : "–"}</b> h · <b>{cuenta ? dos(cuenta.m) : "–"}</b> min · <b key={cuenta?.s}>{cuenta ? dos(cuenta.s) : "–"}</b> s</p>
              </div>
            )}
          </div>
        </section>

        {/* ── 2. Contratapa: los datos ── */}
        <section className="dc-seccion dc-contra" id="details">
          <span className="dc-oro" aria-hidden="true"><i /><i /><i /></span>
          {/* Los datos viven dentro de la ilustración, en el hueco al lado de la copa. */}
          <Sirve>
            <Llega className="dc-datos-vino">
              <dl>
                <div><dt>When</dt><dd className="dc-datos-vino__clave">{fechaLarga}</dd></div>
                <div><dt>Time</dt><dd className="dc-datos-vino__clave">{hora12(lugar.hora)} until sunrise</dd></div>
                <div><dt>Where</dt><dd className="dc-datos-vino__clave">{lugar.titulo}</dd><dd className="dc-datos-vino__sub">Exact address coming soon</dd></div>
              </dl>
            </Llega>
          </Sirve>
          <div className="dc-acciones dc-acciones--oro">
            <a className="dc-boton dc-boton--lleno" href="#rsvp"><Icono d={TILDE} />RSVP</a>
            <div className="dc-acciones__par">
              <a className="dc-boton" href={comoLlegar} target="_blank" rel="noopener noreferrer"><Icono d={PIN} />Map</a>
              {calendario && <a className="dc-boton" href={calendario} target="_blank" rel="noopener noreferrer"><Icono d={CALENDARIO} />Calendar</a>}
            </div>
            {e.traer && <p className="dc-acciones__traer">Bring: {e.traer.charAt(0).toLowerCase() + e.traer.slice(1)}.</p>}
          </div>
        </section>

        {/* ── 3. Funda interna: el mensaje y la noche ── */}
        <section className="dc-seccion dc-interna">
          <span className="dc-interna__hueco" aria-hidden="true" />
          <Llega className="dc-notas">
            <h2 className="dc-titulo dc-titulo--tinta">Okay guys, we have a celebration!</h2>
            {e.intro.map((p) => <p key={p} className="dc-texto">{p.replace(/^Okay guys, we have a celebration!\s*/, "")}</p>)}
            <p className="dc-firma">{nombre}</p>
          </Llega>
          <div className="dc-temas">
            <h3 className="dc-temas__titulo"><span>Side A</span>The night</h3>
            <ol>
              {invitacion.cronograma?.map((h, i) => (
                <li key={h.titulo}><Llega className="dc-tema" estilo={{ "--i": i } as React.CSSProperties}>
                  <span className="dc-tema__n">{i < 3 ? `A${i + 1}` : `B${i - 2}`}</span>
                  <span className="dc-tema__titulo">{h.titulo}{h.detalle && <small>{h.detalle}</small>}</span>
                  <span className="dc-tema__hora">{h.hora}</span>
                </Llega></li>
              ))}
            </ol>
            <p className="dc-temas__pie">Expect good food, music, games, lots of laughs and beautiful memories together.</p>
          </div>
        </section>

        {/* ── 4. Aportes en vez de regalos ── */}
        {e.aportes && (
          <section className="dc-seccion dc-aportes">
            <h2 className="dc-titulo">Instead of gifts</h2>
            <p className="dc-texto">Rather than receiving presents, I&apos;d really appreciate it if you could contribute towards the celebration. The property owner charges per guest, so this helps me cover the costs and make this day happen.</p>
            <div className="dc-boletos">
              {e.aportes.map((a) => (
                <div key={a.titulo} className="dc-boleto">
                  <span className="dc-boleto__monto"><small>$</small>{a.monto}<small>AUD</small></span>
                  <span className="dc-boleto__titulo">{a.titulo}</span>
                  <span className="dc-boleto__detalle">{a.detalle}</span>
                </div>
              ))}
            </div>
            <p className="dc-texto dc-aportes__pago">{e.pago ?? "Tell me which one in your RSVP below. Payment details are sent after you reply."}</p>
          </section>
        )}

        {/* ── 5. Confirmación y firma ── */}
        <section className="dc-seccion dc-cierre" id="rsvp">
          <h2 className="dc-titulo">Will you be there?</h2>
          <p className="dc-texto">Please RSVP as soon as possible.</p>
          <Confirmar datos={invitacion} personal={personal} duerme={duerme} setDuerme={setDuerme} />
          <div className="dc-despedida">
            <p className="dc-despedida__frase">{e.gracias}!</p>
            <p className="dc-texto">With love, always,</p>
            <p className="dc-firma dc-firma--grande">{nombre}</p>
            <Disco numero={numero} nombre={nombre} className="dc-despedida__disco" gira={m.suena} />
          </div>
        </section>

        {hayMusica && (
          <button type="button" className="dc-musica" data-suena={m.suena} aria-label={m.suena ? "Pause the music" : "Play the music"} onClick={m.alternar}>
            <span aria-hidden="true"><i /><i /><i /></span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
          </button>
        )}
      </main>
    </Abierta.Provider>
  );
}
