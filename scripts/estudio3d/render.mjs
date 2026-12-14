// Estudio 3D: renderiza objetos hechos a medida con la placa de video real
// (Chrome sin ventana) y guarda miniaturas WebP + una hoja de contacto PNG.
//
//   node scripts/estudio3d/render.mjs puertas [ids,separados,por,coma] [--atras]
//
// Guarda en public/salon3d/<familia>/<id>.webp y en scripts/estudio3d/salida/.
// Ver la skill objetos-3d-eventos. Nunca renderizar miniaturas en el navegador
// del usuario: se pre-renderizan acá una sola vez.
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, "..", "..");
const familia = process.argv[2] ?? "puertas";
const ids = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : "";
const atras = process.argv.includes("--atras");
// --t=0.5 y --modo=sube: ver puertas a medio abrir (sólo hoja de contacto, no pisa miniaturas).
const tArg = process.argv.find((a) => a.startsWith("--t="))?.slice(4);
const modoArg = process.argv.find((a) => a.startsWith("--modo="))?.slice(7);
const soloHoja = atras || tArg !== undefined;
const dist = join(aqui, "salida");
mkdirSync(dist, { recursive: true });

// 1. Armar la página con esbuild (three sale de node_modules del proyecto).
execSync(`npx -y esbuild@0.24.0 "${join(aqui, familia + ".ts")}" --bundle --format=esm --outfile="${join(dist, familia + ".js")}" --log-level=error`, { cwd: raiz, env: { ...process.env, NODE_PATH: join(raiz, "node_modules") }, stdio: "inherit" });
writeFileSync(join(dist, "index.html"), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div id="hoja"></div><script type="module" src="./${familia}.js"></script>`);

// 2. Servirla en un puerto local.
const tipos = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".glb": "model/gltf-binary" };
const srv = createServer((req, res) => {
  // /salon3d/... sale de public: las familias que arman piezas del salón usan los mismos recursos.
  const ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = ruta.startsWith("/salon3d/") ? join(raiz, "public", ruta) : join(dist, ruta);
  if (!existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": tipos[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
}).listen(8799);

// 3. Chrome sin ventana, con la placa de video (ANGLE D3D11 en Windows).
const chrome = process.env.NAV_EXE ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const proc = spawn(chrome, ["--headless=new", "--hide-scrollbars", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--remote-debugging-port=9399", `--user-data-dir=${join(dist, "perfil")}`, "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let info;
for (let i = 0; i < 80 && !info?.find?.((t) => t.type === "page"); i++) {
  try { info = await (await fetch("http://127.0.0.1:9399/json")).json(); } catch {}
  await dormir(250);
}
const ws = new WebSocket(info.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) pend.get(d.id)(d); };
const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (e) => (await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value;
await cmd("Emulation.setDeviceMetricsOverride", { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
await cmd("Page.navigate", { url: `http://localhost:8799/index.html?${ids ? "ids=" + ids : ""}${atras ? "&lado=atras" : ""}${tArg ? "&t=" + tArg : ""}${modoArg ? "&modo=" + modoArg : ""}` });
for (let i = 0; i < 180; i++) { if ((await js("document.title")) === "listo") break; await dormir(1000); }
const fotos = await js("window.__fotos");
const salida = join(raiz, "public", "salon3d", familia);
mkdirSync(salida, { recursive: true });
if (!soloHoja) for (const [id, url] of Object.entries(fotos)) writeFileSync(join(salida, `${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
const hoja = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
const sufijo = `${atras ? "-atras" : ""}${tArg ? "-t" + tArg : ""}${modoArg ? "-" + modoArg : ""}`;
writeFileSync(join(dist, `hoja-${familia}${sufijo}.png`), Buffer.from(hoja.result.data, "base64"));
console.log(`${Object.keys(fotos).length} renders → ${soloHoja ? "(sólo hoja de contacto)" : salida} · hoja: ${join(dist, `hoja-${familia}${sufijo}.png`)}`);
ws.close();
proc.kill();
srv.close();
process.exit(0);
