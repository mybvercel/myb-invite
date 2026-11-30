"use client";

import { useState } from "react";
import type { Pregunta } from "@/invitaciones/tipos";
import { Corona } from "./Dibujos";

/**
 * Trivia de tres preguntas sobre la quinceañera. Sin escribir nada, sin
 * registrarse: se toca una respuesta, se cuenta el dato y se sigue. Se puede
 * saltear entera.
 */
export default function Trivia({ preguntas, nombre }: { preguntas: Pregunta[]; nombre: string }) {
  const [i, setI] = useState(0);
  const [elegida, setElegida] = useState<number | null>(null);
  const [aciertos, setAciertos] = useState(0);
  const fin = i >= preguntas.length;
  const p = preguntas[i];

  const elegir = (k: number) => {
    if (elegida !== null) return;
    setElegida(k);
    const bien = k === p.correcta;
    if (bien) setAciertos((a) => a + 1);
    navigator.vibrate?.(bien ? 14 : [10, 40, 10]);
  };
  const seguir = () => { setI((n) => n + 1); setElegida(null); };
  const otraVez = () => { setI(0); setElegida(null); setAciertos(0); };

  if (fin) {
    const total = preguntas.length;
    const frase = aciertos === total ? `¡Sabés todo de ${nombre}!` : aciertos >= total - 1 ? "¡Casi, casi!" : "Te ponés al día en la fiesta";
    return (
      <div className="xm-trivia xm-trivia--fin" role="status">
        <Corona className="xm-trivia__corona" />
        <p className="xm-trivia__puntos"><b>{aciertos}</b>/{total}</p>
        <p className="xm-trivia__frase">{frase}</p>
        {aciertos === total && <span className="xm-confeti" aria-hidden="true">{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ "--k": k } as React.CSSProperties} />)}</span>}
        <a className="cm-boton" href="#confirmar">Confirmar asistencia</a>
        <button type="button" className="cm-enlace" onClick={otraVez}>Jugar de nuevo</button>
      </div>
    );
  }

  return (
    <div className="xm-trivia">
      <ol className="xm-trivia__pasos" aria-label={`Pregunta ${i + 1} de ${preguntas.length}`}>
        {preguntas.map((_, k) => <li key={k} data-estado={k < i ? "hecha" : k === i ? "ahora" : "falta"} />)}
      </ol>
      <p key={i} className="xm-trivia__pregunta">{p.q}</p>
      <div className="xm-trivia__opciones" key={`o${i}`}>
        {p.opciones.map((o, k) => {
          const estado = elegida === null ? "libre" : k === p.correcta ? "bien" : k === elegida ? "mal" : "apagada";
          return (
            <button key={o} type="button" className="xm-opcion" data-estado={estado} style={{ "--k": k } as React.CSSProperties} onClick={() => elegir(k)} aria-pressed={elegida === k}>
              <span>{o}</span>
              {estado === "bien" && <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M5 13l4 4 10-10" /></svg>}
            </button>
          );
        })}
      </div>
      <div className="xm-trivia__dato" data-visible={elegida !== null} aria-live="polite">
        {elegida !== null && (
          <>
            <p><b>{elegida === p.correcta ? "¡Bien!" : "¡Casi!"}</b> {p.dato}</p>
            <button type="button" className="cm-boton" onClick={seguir}>{i + 1 < preguntas.length ? "Siguiente" : "Ver mi resultado"}</button>
          </>
        )}
      </div>
    </div>
  );
}
