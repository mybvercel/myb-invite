// Fotos del salón 3D de la app (la demo real) con la placa de video, sin ventana.
//
//   node scripts/estudio3d/app.mjs <carpeta> <prefijo> [--titileo]
//
// Saca 4 vistas fijas: perspectiva de día, atardecer, noche y un primer plano
// de mesa + puerta. Con --titileo, además, 6 cuadros moviendo la cámara 1 mm
// y 2 cuadros iguales, para comparar (lo que no se mueve no debe cambiar).
// Necesita el servidor de desarrollo en http://localhost:3210.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [carpeta, prefijo = "foto"] = process.argv.slice(2);
const titileo = process.argv.includes("--titileo");
const url = process.env.URL_SALON ?? "http://localhost:3210/panel/garabato?plan=completa-plus#salon";
mkdirSync(carpeta, { recursive: true });

const chrome = process.env.NAV_EXE ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const perfil = join(carpeta, "..", "tmp-bancos", "perfil-app");
const proc = spawn(chrome, ["--headless=new", "--hide-scrollbars", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--remote-debugging-port=9411", `--user-data-dir=${perfil}`, "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let info;
for (let i = 0; i < 80 && !info?.find?.((t) => t.type === "page"); i++) {
  try { info = await (await fetch("http://127.0.0.1:9411/json")).json(); } catch {}
  await dormir(250);
}
const ws = new WebSocket(info.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) pend.get(d.id)(d); };
const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (e) => {
  const r = await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) console.error("JS:", r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
await cmd("Emulation.setDeviceMetricsOverride", { width: 1600, height: 1700, deviceScaleFactor: 1.5, mobile: false });
await cmd("Page.navigate", { url });
const esperar = async (expr, seg = 90) => { for (let i = 0; i < seg * 2; i++) { if (await js(expr)) return true; await dormir(500); } return false; };
await esperar(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === '3D')`);
// Si la demo está vacía, se arma siempre igual: la frase del asistente y unas piezas más.
const vacio = await js(`!document.body.innerText.match(/(\\d+)\\s*m² ocupados/) || document.body.innerText.match(/(\\d+)\\s*m² ocupados/)[1] === '0'`);
if (vacio) {
  const frase = "El salón mide 30 por 20. Hay 12 mesas redondas de 10, una pista de 6 por 8 en el centro y la mesa imperial para 20 centrada frente a la pista. Barra al fondo a la derecha, mesa dulce a la izquierda y la cabina del DJ al lado de la pista.";
  await js(`(() => { const t = document.querySelector('.pnl-asistente textarea, textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ${JSON.stringify(frase)}); t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await dormir(1500);
  await js(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Aplicar al plano')?.click(); true`);
  await dormir(1500);
  for (const p of ["+ Entrada", "+ Living", "+ Mesa alta", "+ Rectangular", "+ Alfombra"]) {
    await js(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(p)})?.click(); true`);
    await dormir(700);
  }
  await dormir(2500);
  console.log("demo armada:", await js(`document.body.innerText.match(/(\\d+)\\s*m² ocupados/)?.[1]`), "m² ocupados");
}
await js(`localStorage.setItem('pnl-3d', JSON.stringify({ momento: 'dia', paredes: 'recortadas', techo: false })); true`);
await js(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === '3D').click(); true`);
await esperar(`!!window.__pnl3d?.armado`);
await dormir(1500);
await esperar(`!document.querySelector('.pnl-3d__bajando')`, 120);
await dormir(2500);

const clic = (t) => js(`[...document.querySelectorAll('.pnl-3d button')].find(b => b.textContent.trim() === ${JSON.stringify(t)})?.click(); true`);
const foto = async (nombre) => {
  // Dos cuadros para que el amortiguado y los shaders asienten.
  await js(`new Promise(r => { const m = window.__pnl3d; m.dibujar(); requestAnimationFrame(() => requestAnimationFrame(() => { m.dibujar(); setTimeout(r, 600); })); })`);
  const r = await js(`(() => { const b = document.querySelector('.pnl-3d__lienzo').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
  const s = await cmd("Page.captureScreenshot", { format: "jpeg", quality: 90, clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: 1 } });
  writeFileSync(join(carpeta, `${prefijo}-${nombre}.jpg`), Buffer.from(s.result.data, "base64"));
  console.log("·", nombre);
};
// La cámara de "Perspectiva" que arma la vista, guardada para volver.
await js(`(() => { const m = window.__pnl3d; window.__cam0 = { p: m.camara.position.clone(), t: m.controles.target.clone() }; return true; })()`);
const camara = (p, t) => js(`(() => { const m = window.__pnl3d; m.camara.position.set(${p}); m.controles.target.set(${t}); m.controles.update(); m.dibujar(); return true; })()`);

await clic("Día"); await dormir(800); await foto("dia");
await clic("Atardecer"); await dormir(800); await foto("atardecer");
await clic("Noche"); await dormir(800); await foto("noche");
await clic("Día"); await dormir(500);

// Primer plano: la mesa más cercana a una puerta, con la puerta atrás.
const plano = await js(`(() => {
  const m = window.__pnl3d; const a = m.armado;
  const mesas = a.golpes.children.filter(o => o.userData.tipo === 'mesa');
  const puertas = [...a.puertas.values()].map(p => { const v = new (m.camara.position.constructor)(); p.grupo.getWorldPosition(v); return v; });
  if (!mesas.length || !puertas.length) return null;
  let mejor = null, d = 1e9;
  for (const me of mesas) for (const pu of puertas) { const k = me.position.distanceTo(pu); if (k < d) { d = k; mejor = [me.position, pu]; } }
  const [me, pu] = mejor;
  // La cámara del lado opuesto a la puerta, mirando la mesa con la puerta atrás.
  const dx = me.x - pu.x, dz = me.z - pu.z, l = Math.hypot(dx, dz) || 1;
  return { p: [me.x + dx / l * 3.2 + dz / l * 1.2, 2.1, me.z + dz / l * 3.2 - dx / l * 1.2], t: [ (me.x * 0.6 + pu.x * 0.4), 0.9, (me.z * 0.6 + pu.z * 0.4) ] };
})()`);
if (plano) {
  await camara(plano.p.join(","), plano.t.join(","));
  await dormir(600);
  await foto("cerca");
}
if (process.argv.includes("--arriba")) {
  await clic("Desde arriba"); await dormir(900); await foto("arriba");
  await clic("Perspectiva"); await dormir(600);
}
if (titileo) {
  // Lejos (la perspectiva de siempre) y cerca: cuadros iguales y con 1 mm de diferencia.
  // Además: una esquina de cerca (paredes, zócalo, techo de pared) y el piso visto rasante de lejos.
  const extra = await js(`(() => { const a = window.__pnl3d.armado.caja; return { esquina: { p: [a.x0 + 3.2, 2.2, a.z0 + 3.6], t: [a.x0 + 0.2, 1.2, a.z0 + 0.2] }, rasante: { p: [a.x1 - 1.5, 1.7, a.z1 - 1.5], t: [(a.x0 + a.x1) / 2 - 4, 0.2, (a.z0 + a.z1) / 2 - 3] } }; })()`);
  for (const [nombre, base] of [["lejos", null], ["cerca", plano], ["esquina", extra.esquina], ["rasante", extra.rasante]]) {
    if (base) await camara(base.p.join(","), base.t.join(","));
    else await js(`(() => { const m = window.__pnl3d; m.camara.position.copy(window.__cam0.p); m.controles.target.copy(window.__cam0.t); m.controles.update(); m.dibujar(); return true; })()`);
    await dormir(500);
    for (let i = 0; i < 4; i++) {
      if (i >= 2) await js(`(() => { const m = window.__pnl3d; m.camara.position.x += 0.001; m.controles.update(); m.dibujar(); return true; })()`);
      await foto(`titileo-${nombre}-${i}`);
    }
  }
}
ws.close();
proc.kill();
process.exit(0);
