import type { Invitacion } from "./tipos";
import { luisYJulieta } from "./clientes/luis-y-julieta";
import { cinta } from "./demo/cinta";
import { mesa } from "./demo/mesa";
import { ariel } from "./demo/ariel";
import { valentina } from "./demo/valentina";
import { benjamin } from "./demo/benjamin";
import { tomer } from "./demo/tomer";
import { sobremesa } from "./demo/sobremesa";
import { orbita } from "./demo/orbita";
import { jardin } from "./demo/jardin";
import { cincuenta } from "./demo/cincuenta";
import { privado, platos } from "./demo/ejecutivas";
import { garabato } from "./demo/garabato";
import { rosa } from "./demo/rosa";
import { noir } from "./demo/noir";
import { rasgado } from "./demo/rasgado";
import { cupido, hiloRojo, dijoQueSi, vinilo, xoxo } from "./demo/referencias";
import { quince } from "./demo/quince";
import { pasaporte } from "./demo/pasaporte";
import { valentina30 } from "./demo/valentina30";

/**
 * Registro único de invitaciones. Las demos y las de clientes conviven acá
 * porque comparten la misma ruta (/i/<slug>), pero cada una
 * declara su `origen` y las reglas de cada carpeta están en README.md.
 *
 * Al sumar una invitación: importarla arriba y agregarla a la lista.
 */
const INVITACIONES: Invitacion[] = [rosa, luisYJulieta, garabato, cinta, mesa, ariel, valentina, benjamin, tomer, sobremesa, orbita, jardin, cincuenta, privado, platos, noir, rasgado, cupido, hiloRojo, dijoQueSi, vinilo, xoxo, pasaporte, valentina30, ...quince];

export const buscarInvitacion = (slug: string) =>
  INVITACIONES.find((i) => i.slug === slug);

export const slugsDeInvitaciones = () => INVITACIONES.map((i) => i.slug);

export type { Invitacion };
