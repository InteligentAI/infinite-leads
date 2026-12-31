import json, html, sys
from playwright.sync_api import sync_playwright
import os
SRC=os.path.dirname(os.path.abspath(__file__))
W=os.path.dirname(SRC)  # raíz del repositorio
FD="file://"+SRC+"/assets/fonts/"
css="".join(f"@font-face{{font-family:H;font-weight:{w};src:url({FD}hk-{w}.woff2)}}" for w in (400,600,800))
I={
"door":'<rect x="70" y="40" width="120" height="200" rx="10"/><circle cx="165" cy="145" r="8" fill="#C8F53B"/><path d="M190 240h60M20 240h50"/>',
"route":'<circle cx="50" cy="210" r="18"/><circle cx="210" cy="50" r="18"/><path d="M68 210h90a40 40 0 0 0 0-80H100a40 40 0 0 1 0-80h92"/>',
"pin":'<path d="M130 240s-80-70-80-130a80 80 0 0 1 160 0c0 60-80 130-80 130z"/><circle cx="130" cy="110" r="28"/>',
"shield":'<path d="M130 25l95 35v70c0 55-40 95-95 110-55-15-95-55-95-110V60z"/><path d="M90 130l28 28 52-58"/>',
"phone":'<path d="M60 40h50l25 60-30 18a130 130 0 0 0 60 60l18-30 60 25v50a25 25 0 0 1-25 25A190 190 0 0 1 35 65a25 25 0 0 1 25-25z"/>',
"handshake":'<path d="M20 120l50-50 40 20 40-20 50 50"/><path d="M60 140l40 40a14 14 0 0 0 20-20M95 165l20 20a14 14 0 0 0 20-20M130 175l10 10a14 14 0 0 0 20-20l-50-50-25 15"/><path d="M200 120l-40 45"/>',
"loop":'<path d="M215 110a85 85 0 1 0-15 70"/><path d="M220 60v55h-55"/><path d="M130 85v50l30 18"/>',
"crm":'<rect x="25" y="40" width="60" height="180" rx="10"/><rect x="100" y="40" width="60" height="130" rx="10"/><rect x="175" y="40" width="60" height="80" rx="10"/>',
"clock":'<circle cx="130" cy="130" r="100"/><path d="M130 70v60l40 25"/>',
"ai":'<path d="M130 20v50M130 190v50M20 130h50M190 130h50M52 52l35 35M173 173l35 35M208 52l-35 35M87 173l-35 35"/><circle cx="130" cy="130" r="30" fill="#C8F53B"/>',
}
LOGO='<svg width="44" height="44" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#C8F53B"/><path d="M9.5 16c0-2.6 2-4.5 4.4-4.5 3.9 0 5.1 9 9 9 2.4 0 4.1-1.9 4.1-4.5s-1.7-4.5-4.1-4.5c-3.9 0-5.1 9-9 9-2.4 0-4.4-1.9-4.4-4.5z" fill="none" stroke="#0A1530" stroke-width="2.6" stroke-linecap="round"/></svg>'
def page(cat,title,motif,big=False):
    t=html.escape(title); fs=64 if len(title)<55 else (56 if len(title)<75 else 50)
    if big: fs=74
    return f'''<html><head><style>{css}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;font-family:H;background:radial-gradient(700px 500px at 88% 30%,rgba(200,245,59,.16),transparent 60%),radial-gradient(600px 400px at 0% 100%,rgba(124,245,208,.10),transparent 60%),#0A1530;color:#F4F7FF;position:relative}}
.g{{position:absolute;inset:0;background-image:linear-gradient(#ffffff0a 1px,transparent 1px),linear-gradient(90deg,#ffffff0a 1px,transparent 1px);background-size:48px 48px}}
.t{{position:absolute;left:72px;top:72px;width:720px;bottom:72px;display:flex;flex-direction:column}}
.c{{align-self:flex-start;font-size:22px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#0A1530;background:#C8F53B;padding:8px 18px;border-radius:999px}}
h1{{font-size:{fs}px;line-height:1.08;font-weight:800;letter-spacing:-1.5px;margin-top:34px}}
.b{{margin-top:auto;display:flex;align-items:center;gap:14px;font-size:30px;font-weight:800}}.b span{{color:#C8F53B}}
.i{{position:absolute;right:80px;top:155px;width:320px;height:320px;border-radius:48px;background:#12224A;border:2px solid #22386E;display:flex;align-items:center;justify-content:center;box-shadow:0 30px 80px rgba(0,0,0,.4)}}
</style></head><body><div class="g"></div><div class="t"><div class="c">{html.escape(cat)}</div><h1>{t}</h1><div class="b">{LOGO}Infinite <span>Leads</span></div></div>
<div class="i"><svg width="230" height="230" viewBox="0 0 260 260" fill="none" stroke="#C8F53B" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">{I[motif]}</svg></div></body></html>'''
posts=json.load(open(SRC+"/posts.json"))
jobs=[(f"img/blog/{p['slug']}.png",page(p["cat"],p["title"],p["motif"] if p["motif"] in I else "ai")) for p in posts if not os.path.exists(f"{W}/img/blog/{p['slug']}.jpg")]
for o,h in (("img/og-home.png",page("App para comerciales","Encuentra clientes cerca de ti. La IA te consigue las citas.","pin",True)),
            ("img/og-blog.png",page("Blog","Técnicas de venta para comerciales de calle","handshake",True))):
    if not os.path.exists(f"{W}/{o[:-4]}.jpg"): jobs.append((o,h))
if not jobs and os.path.exists(f"{W}/img/logo.png"):
    print("ok 0 (no falta ninguna portada)"); raise SystemExit
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":630})
    for out,h in jobs:
        open("/tmp/cv.html","w").write(h); pg.goto("file:///tmp/cv.html"); pg.wait_for_timeout(150)
        pg.screenshot(path=f"{W}/{out}")
    pg.set_viewport_size({"width":512,"height":512})
    for out,s in (("img/logo.png",512),("img/apple-touch-icon.png",180)):
        if os.path.exists(f"{W}/{out}"): continue
        pg.set_viewport_size({"width":s,"height":s})
        open("/tmp/cv.html","w").write(f'<html><body style="margin:0;background:#0A1530">{LOGO.replace("44",str(s))}</body></html>'); pg.goto("file:///tmp/cv.html")
        pg.screenshot(path=f"{W}/{out}")
    b.close()
print("ok",len(jobs))
from PIL import Image; import glob,os
for f in glob.glob(W+'/img/blog/*.png')+glob.glob(W+'/img/og-*.png'):
    Image.open(f).convert('RGB').save(f[:-4]+'.jpg',quality=84,progressive=True); os.remove(f)
