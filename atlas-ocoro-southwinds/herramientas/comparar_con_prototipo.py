"""
Compara, píxel a píxel, cada pantalla de cada perfil de la plataforma con el prototipo original.
Úselo después de modificar la interfaz para confirmar que no cambió nada que no debía cambiar.

Requisitos:  pip install playwright pillow numpy  &&  python -m playwright install chromium
Uso:
  # 1. Levante la plataforma (npm run dev) → http://localhost:3000
  # 2. Sirva el prototipo:  python -m http.server 8802 --directory docs/referencia
  python herramientas/comparar_con_prototipo.py http://localhost:3000/ http://localhost:8802/prototipo-original.html
Las capturas quedan en herramientas/capturas/. Diferencias esperadas en modo API: «Base compartida» en el POA
y los botones de carga en «Imágenes del sistema» (el prototipo abierto fuera de claude.ai no tiene base).
"""
import asyncio, sys, os
import numpy as np
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

NUEVO, PROTO = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), 'capturas')

async def recorrer(b, url, tag):
    out = {}
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    await pg.goto(url); await pg.wait_for_timeout(1500)
    vistas = await pg.evaluate("()=>Object.fromEntries(Object.entries(NAV).map(([r,g])=>[r,g.flatMap(x=>x[1].map(y=>y[0]))]))")
    for i in range(5):
        await pg.click(f'#demoUsers [data-u="{i}"]'); await pg.click('#lGo'); await pg.wait_for_timeout(1300)
        rol = await pg.evaluate("S.user.rol")
        for v in vistas[rol]:
            await pg.evaluate(f"go('{v}')"); await pg.wait_for_timeout(450)
            f = f'{OUT}/{tag}-{rol}-{v}.png'; await pg.screenshot(path=f); out[(rol, v)] = f
        await pg.evaluate("logout()"); await pg.wait_for_timeout(300)
    await pg.close(); return out

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        a = await recorrer(b, NUEVO, 'nuevo'); c = await recorrer(b, PROTO, 'proto')
        await b.close()
    iguales = 0
    for k in c:
        x = np.array(ImageChops.difference(Image.open(a[k]).convert('RGB'), Image.open(c[k]).convert('RGB'))).sum(2)
        n = int((x > 30).sum())   # ignora el suavizado de bordes
        if n == 0: iguales += 1
        else: print(f'  difiere {k[0]:9} {k[1]:13} {n} píxeles')
    print(f'Pantallas iguales: {iguales}/{len(c)}')

asyncio.run(main())
