"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

/**
 * Cada pantalla pone sus botones en la cabecera del panel, siempre en el mismo
 * lugar: arriba a la derecha. La cabecera ofrece el hueco y la pantalla lo llena.
 */
export const Ranura = createContext<HTMLElement | null>(null);

export function AccionesVista({ children }: { children: React.ReactNode }) {
  const hueco = useContext(Ranura);
  return hueco ? createPortal(children, hueco) : null;
}
