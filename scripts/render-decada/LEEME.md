Render 3D (three.js) de la botella y la copa de la invitación Década (public/invitaciones/decada/copa.webp y botella.webp).
Uso: en una carpeta aparte hacer `npm i three`, copiar index.html y render.py, correr `python render.py`.
Sale copa_full.png y botella_full.png (RGBA, 1600x2080; se bajan a 1000x1300 WebP) e info.json con las coordenadas del chorro para el brillo animado de Sirve.tsx.
La transparencia sale de renderizar sobre negro y sobre blanco y restar.
