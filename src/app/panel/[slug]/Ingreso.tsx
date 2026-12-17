"use client";

import { useActionState, useState } from "react";
import { ingresar, type EstadoIngreso } from "./acciones";

export function Ingreso({ slug, nombres }: { slug: string; nombres: string }) {
  const [ver, setVer] = useState(false);
  const [estado, enviar, enviando] = useActionState<EstadoIngreso, FormData>(ingresar.bind(null, slug), null);

  return (
    <main className="pnl pnl--base-papel pnl-ingreso">
      <form action={enviar} className="pnl-ingreso__caja">
        <p className="pnl-rotulo">Panel del evento</p>
        <h1 className="pnl-ingreso__titulo">{nombres}</h1>
        <label className="pnl-campo">
          <span>Clave</span>
          <span className="pnl-clave">
            <input name="clave" type={ver ? "text" : "password"} autoComplete="current-password" required autoFocus />
            <button type="button" className="pnl-clave__ojo" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar clave" : "Mostrar clave"} aria-pressed={ver}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {ver && <path d="M3 3l18 18" />}
              </svg>
            </button>
          </span>
        </label>
        {estado?.error && <p className="pnl-error" role="alert">{estado.error}</p>}
        <button className="pnl-btn pnl-btn--lleno" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="pnl-nota">La clave te la pasamos con la invitación. Si la perdiste, escribinos.</p>
      </form>
    </main>
  );
}
