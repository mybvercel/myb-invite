import type { Invitacion as Datos } from "@/invitaciones/tipos";
import InvitacionRasgado from "./rasgado/InvitacionRasgado";
import InvitacionCupido from "./cupido/InvitacionCupido";
import InvitacionHilo from "./hilo/InvitacionHilo";
import InvitacionDijoSi from "./dijosi/InvitacionDijoSi";
import InvitacionVinilo from "./vinilo/InvitacionVinilo";
import InvitacionPasaporte from "./pasaporte/InvitacionPasaporte";
import InvitacionDecada from "./decada/InvitacionDecada";
import InvitacionXoxo from "./xoxo/InvitacionXoxo";
import InvitacionArco from "./quince/InvitacionArco";
import InvitacionMono from "./quince/InvitacionMono";
import InvitacionSobre from "./quince/InvitacionSobre";
import Carta from "./Carta";
import InvitacionFotomaton from "./fotomaton/InvitacionFotomaton";
import InvitacionCinta from "./cinta/InvitacionCinta";
import InvitacionMesa from "./mesa/InvitacionMesa";
import InvitacionCiudad from "./ciudad/InvitacionCiudad";
import InvitacionScrapbook from "./scrapbook/InvitacionScrapbook";
import InvitacionCeramica from "./ceramica/InvitacionCeramica";
import InvitacionHorizonte from "./horizonte/InvitacionHorizonte";
import InvitacionSobremesa from "./sobremesa/InvitacionSobremesa";
import InvitacionOrbita from "./orbita/InvitacionOrbita";
import InvitacionJardin from "./jardin/InvitacionJardin";
import InvitacionCincuenta from "./cincuenta/InvitacionCincuenta";
import InvitacionEjecutiva from "./ejecutiva/InvitacionEjecutiva";
import InvitacionGarabato from "./garabato/InvitacionGarabato";
import InvitacionNoir from "./noir/InvitacionNoir";
import Hero from "./Hero";
import type { Personal } from "./personal";
import SeccionCierre from "./SeccionCierre";
import SeccionCronograma from "./SeccionCronograma";
import SeccionFrase from "./SeccionFrase";
import SeccionLugares from "./SeccionLugares";
import SeccionRegalos from "./SeccionRegalos";
import SeccionRsvp from "./SeccionRsvp";
import SeccionSaludo from "./SeccionSaludo";
import SeccionVestimenta from "./SeccionVestimenta";

/**
 * La invitación entera. La usan la general (/i/<slug>) y las personales
 * (/i/<slug>/para/<token>): son la misma pieza, la personal suma el saludo
 * debajo de la portada y un formulario que ya sabe quién es.
 */
export default function Invitacion({ invitacion, personal }: { invitacion: Datos; personal?: Personal }) {
  if ("escena" in invitacion) {
    switch (invitacion.estilo) {
      case "cupido":
        return <InvitacionCupido invitacion={invitacion} personal={personal} />;
      case "hilo":
        return <InvitacionHilo invitacion={invitacion} personal={personal} />;
      case "dijosi":
        return <InvitacionDijoSi invitacion={invitacion} personal={personal} />;
      case "vinilo":
        return <InvitacionVinilo invitacion={invitacion} personal={personal} />;
      case "pasaporte":
        return <InvitacionPasaporte invitacion={invitacion} personal={personal} />;
      case "decada":
        return <InvitacionDecada invitacion={invitacion} personal={personal} />;
      case "xoxo":
        return <InvitacionXoxo invitacion={invitacion} personal={personal} />;
      case "arco":
        return <InvitacionArco invitacion={invitacion} personal={personal} />;
      case "mono":
        return <InvitacionMono invitacion={invitacion} personal={personal} />;
      case "sobre":
        return <InvitacionSobre invitacion={invitacion} personal={personal} />;
      default:
        return null;
    }
  }
  if (invitacion.estilo === "rasgado") {
    return <InvitacionRasgado invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "noir") {
    return <InvitacionNoir invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "fotomaton") {
    return <InvitacionFotomaton invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "ceramica") {
    return <InvitacionCeramica invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "horizonte") {
    return <InvitacionHorizonte invitacion={invitacion} personal={personal} />;
  }
  if ("ejecutiva" in invitacion) {
    return <InvitacionEjecutiva invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "jardin") {
    return <InvitacionJardin invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "cincuenta") {
    return <InvitacionCincuenta invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "orbita") {
    return <InvitacionOrbita invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "sobremesa") {
    return <InvitacionSobremesa invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "scrapbook") {
    return <InvitacionScrapbook invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "ciudad") {
    return <InvitacionCiudad invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "mesa") {
    return <InvitacionMesa invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "cinta") {
    return <InvitacionCinta invitacion={invitacion} personal={personal} />;
  }
  if (invitacion.estilo === "garabato") {
    return <InvitacionGarabato invitacion={invitacion} personal={personal} />;
  }

  return (
    <Carta datos={invitacion.carta}>
      <main className="inv-columna inv-grano">
        <Hero invitacion={invitacion} />

        {personal && <SeccionSaludo saludo={personal.saludo} nota={personal.nota} />}

        {invitacion.frase && (
          <SeccionFrase frase={invitacion.frase} fecha={invitacion.fecha} flores={invitacion.flores?.[0]} />
        )}

        {invitacion.cronograma && (
          <SeccionCronograma hitos={invitacion.cronograma} flores={invitacion.flores?.[1] ?? invitacion.flores?.[0]} />
        )}

        {invitacion.lugares && (
          <SeccionLugares
            lugares={invitacion.lugares}
            ilustracion={invitacion.ilustracionLugar}
            flores={invitacion.flores?.[2] ?? invitacion.flores?.[0]}
          />
        )}

        {invitacion.dressCode && (
          <SeccionVestimenta
            titulo={invitacion.dressCode.titulo}
            detalle={invitacion.dressCode.detalle}
            ilustracion={invitacion.ilustracionVestimenta}
            flores={invitacion.flores?.[0]}
          />
        )}

        {invitacion.regalo && <SeccionRegalos regalo={invitacion.regalo} flores={invitacion.flores?.[1]} />}

        <SeccionRsvp
          slug={invitacion.slug}
          sello={invitacion.sello}
          cierre={invitacion.cierreRsvp}
          flores={invitacion.flores?.[2]}
          personal={personal}
        />

        {/* La galería queda fuera de este modelo a propósito: Rosa se sostiene
            con el diseño y no con fotos de la pareja. */}
        <SeccionCierre nombres={invitacion.nombres} fecha={invitacion.fecha} flores={invitacion.flores?.[0]} />
      </main>
    </Carta>
  );
}
