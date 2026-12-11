import asyncio, base64, io, json, subprocess, sys, time
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)

def png(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGB")

def matte(b, w):
    B = np.asarray(b, np.float32); Wh = np.asarray(w, np.float32)
    a = 1 - (Wh - B).mean(axis=2) / 255.0
    a = np.clip(a, 0, 1)
    c = np.where(a[..., None] > 0.004, B / np.maximum(a[..., None], 0.004), 0)
    c = np.clip(c, 0, 255)
    return Image.fromarray(np.dstack([c, a * 255]).astype(np.uint8), "RGBA")

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await br.new_page(viewport={"width": 800, "height": 600})
        pg.on("console", lambda m: print("console:", m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: print("pageerror:", e))
        await pg.goto("http://localhost:8765/index.html")
        await pg.wait_for_function("window.listo === true", timeout=120000)
        info = await pg.evaluate("window.info()")
        json.dump(info, open("info.json", "w"))
        for capa in sys.argv[1:] or ["copa", "botella"]:
            t = time.time()
            b = png(await pg.evaluate(f"window.dibujar('{capa}', '#000000')"))
            w = png(await pg.evaluate(f"window.dibujar('{capa}', '#ffffff')"))
            m = matte(b, w)
            m.save(f"{capa}_full.png")
            # vista previa sobre dorado para juzgar
            fondo = Image.new("RGBA", m.size, (214, 158, 58, 255)); fondo.alpha_composite(m)
            fondo.convert("RGB").resize((m.size[0] // 2, m.size[1] // 2), Image.LANCZOS).save(f"{capa}_prev.png")
            print(capa, "ok", round(time.time() - t, 1), "s")
        await br.close()
try:
    asyncio.run(main())
finally:
    srv.terminate()
