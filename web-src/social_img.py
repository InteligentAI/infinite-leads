"""Crea las imágenes para Instagram (1080x1350) y LinkedIn (1200x1200) de cada entrada del blog que aún no las tenga.
Se guardan en img/social/<slug>-ig.jpg y img/social/<slug>-li.jpg (públicas en GitHub Pages, para usarlas al programar publicaciones)."""
import html, json, os
from playwright.sync_api import sync_playwright
from PIL import Image

SRC = os.path.dirname(os.path.abspath(__file__))
W = os.path.dirname(SRC)
FD = "file://" + SRC + "/assets/fonts/"
OUT = os.path.join(W, "img", "social")
os.makedirs(OUT, exist_ok=True)
css = "".join(f"@font-face{{font-family:H;font-weight:{w};src:url({FD}hk-{w}.woff2)}}" for w in (400, 600, 800))
LOGO = '<svg width="64" height="64" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#C8F53B"/><path d="M9.5 16c0-2.6 2-4.5 4.4-4.5 3.9 0 5.1 9 9 9 2.4 0 4.1-1.9 4.1-4.5s-1.7-4.5-4.1-4.5c-3.9 0-5.1 9-9 9-2.4 0-4.4-1.9-4.4-4.5z" fill="none" stroke="#0A1530" stroke-width="2.6" stroke-linecap="round"/></svg>'


def page(p, w, h, foot):
    t = html.escape(p["title"])
    fs = 118 if len(p["title"]) < 55 else (104 if len(p["title"]) < 75 else 92)
    if h < 1300:
        fs -= 14
    return f'''<html><head><style>{css}*{{margin:0;box-sizing:border-box}}
body{{width:{w}px;height:{h}px;overflow:hidden;font-family:H;color:#F4F7FF;background:radial-gradient(900px 700px at 90% 10%,rgba(200,245,59,.18),transparent 60%),radial-gradient(700px 500px at 0% 100%,rgba(124,245,208,.12),transparent 60%),#0A1530;position:relative}}
.g{{position:absolute;inset:0;background-image:linear-gradient(#ffffff0a 1px,transparent 1px),linear-gradient(90deg,#ffffff0a 1px,transparent 1px);background-size:60px 60px}}
.w{{position:absolute;inset:90px;display:flex;flex-direction:column}}
.k{{align-self:flex-start;font-size:30px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#0A1530;background:#C8F53B;padding:12px 26px;border-radius:999px}}
.n{{margin-top:36px;font-size:34px;font-weight:600;color:#9db0d1}}
h1{{font-size:{fs}px;line-height:1.04;font-weight:800;letter-spacing:-2.5px;margin:24px 0 auto}}
.mid{{margin-top:auto}}
.f{{margin-top:70px;display:flex;align-items:center;justify-content:space-between;gap:20px}}
.b{{display:flex;align-items:center;gap:18px;font-size:40px;font-weight:800}}.b span{{color:#C8F53B}}
.c{{font-size:30px;font-weight:800;color:#0A1530;background:#C8F53B;padding:18px 28px;border-radius:20px}}
</style></head><body><div class="g"></div><div class="w"><div class="k">{html.escape(p["cat"])}</div>
<div class="mid"><div class="n">Nuevo en el blog</div><h1>{t}</h1></div>
<div class="f"><div class="b">{LOGO}Infinite <span>Leads</span></div><div class="c">{foot}</div></div></div></body></html>'''


posts = json.load(open(os.path.join(SRC, "posts.json"), encoding="utf-8"))
jobs = []
for p in posts:
    for suf, w, h, foot in (("ig", 1080, 1350, "Enlace en la bio"), ("li", 1200, 1200, "Léelo gratis →")):
        dst = os.path.join(OUT, f'{p["slug"]}-{suf}.jpg')
        if not os.path.exists(dst):
            jobs.append((dst, w, h, page(p, w, h, foot)))
if jobs:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for dst, w, h, doc in jobs:
            pg = b.new_page(viewport={"width": w, "height": h})
            open("/tmp/soc.html", "w", encoding="utf-8").write(doc)
            pg.goto("file:///tmp/soc.html"); pg.wait_for_timeout(150)
            pg.screenshot(path=dst[:-4] + ".png"); pg.close()
            Image.open(dst[:-4] + ".png").convert("RGB").save(dst, quality=86, progressive=True); os.remove(dst[:-4] + ".png")
        b.close()
print("imágenes sociales creadas:", len(jobs))
