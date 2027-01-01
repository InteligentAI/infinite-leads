"""Genera un boletín en HTML para correo.
Uso: python3 web-src/boletin.py 2027-01 SALIDA [--cid]   (--cid: imágenes dentro del correo; si no, enlazadas a la web)
El HTML lleva {{nombre}} y {{baja}} para personalizar cada envío. Solo se envía a quien ha aceptado el boletín."""
import json, sys, re, html
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parent.parent; WEB = "https://infiniteleads.es/"
num, out = sys.argv[1], Path(sys.argv[2]); cid = "--cid" in sys.argv; out.mkdir(parents=True, exist_ok=True)
b = json.loads((R / f"web-src/boletines/{num}.json").read_text()); cfg = json.loads((R / "web-src/config.json").read_text())
e = html.escape; NAVY, LIME, INK, MUTE = "#0b1a33", "#C8F53B", "#14233d", "#55637a"
F = "font-family:'Segoe UI',Helvetica,Arial,sans-serif;"
posts = {}
for p in (R / "web-src/posts").glob("*.md"):
    d = dict(l.split(": ", 1) for l in p.read_text().split("---")[1].strip().splitlines() if ": " in l); posts[d["slug"]] = d
imgs = []
def img(name, im, web):
    d = R / f"img/boletin"; d.mkdir(exist_ok=True)
    f = (out if cid else d) / name; im.convert("RGB").save(f, quality=86, optimize=True); imgs.append(name)
    return f"cid:att{len(imgs)-1}" if cid else WEB + "img/boletin/" + name
logo = img("logo.png", Image.open(R / "img/logo.png").resize((96, 96), Image.LANCZOS), 0)
D = b["destacado"]; dp = posts[D["slug"]]
cover = img(f"portada-{num}.jpg", Image.open(R / f"img/blog/{D['slug']}.jpg").resize((1120, 588), Image.LANCZOS), 0)
sh = Image.open(R / b["novedad"]["imagen"]); app = img(f"app-{num}.jpg", sh.crop((0, 0, 780, 900)).resize((480, 554), Image.LANCZOS), 0)
u = lambda path, c: f"{WEB}{path}?utm_source=boletin&amp;utm_medium=email&amp;utm_campaign={num}&amp;utm_content={c}"
def btn(t, href, bg=NAVY, fg="#ffffff"):
    return f'<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="{bg}" style="border-radius:10px;background:{bg}"><a href="{href}" style="display:inline-block;padding:14px 26px;{F}font-size:16px;font-weight:700;color:{fg};text-decoration:none;border-radius:10px">{t}</a></td></tr></table>'
eyebrow = lambda t: f'<p style="margin:0 0 8px;{F}font-size:13px;font-weight:700;color:#4d6b00">{e(t)}</p>'
h2 = lambda t: f'<h2 style="margin:0 0 12px;{F}font-size:23px;line-height:1.28;font-weight:700;color:{INK}">{e(t)}</h2>'
P = lambda t, m=20: f'<p style="margin:0 0 {m}px;{F}font-size:16px;line-height:1.6;color:{MUTE}">{e(t)}</p>'
row = lambda c, pad="36px 40px 0": f'<tr><td class="px" style="padding:{pad}">{c}</td></tr>'
line = f'<tr><td class="px" style="padding:36px 40px 0"><div style="border-top:1px solid #e3e8f0;font-size:0;line-height:0">&nbsp;</div></td></tr>'
plan = "".join(f'<tr><td width="44" valign="top" style="padding:0 0 18px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="32" height="32" align="center" bgcolor="{LIME}" style="border-radius:16px;{F}font-size:15px;font-weight:700;color:{NAVY}">{i}</td></tr></table></td><td valign="top" style="padding:0 0 18px;{F}font-size:16px;line-height:1.5;color:{MUTE}"><b style="color:{INK}">{e(a)}</b><br>{e(t)}</td></tr>' for i, (a, t) in enumerate(b["plan"], 1))
mas = "".join(f'<tr><td style="padding:0 0 18px"><a href="{u("blog/"+s+".html","mas")}" style="{F}font-size:17px;line-height:1.4;font-weight:700;color:{INK};text-decoration:underline;text-decoration-color:#9fbf2a">{e(posts[s]["title"])}</a><br><span style="{F}font-size:14px;color:{MUTE}">{e(posts[s].get("cat",""))}</span></td></tr>' for s in b["mas"])
H = f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>{e(b["asunto"])}</title>
<style>@media (max-width:620px){{.px{{padding-left:24px!important;padding-right:24px!important}}.h1{{font-size:30px!important}}.col{{display:block!important;width:100%!important;padding-left:0!important}}.shot{{padding-bottom:22px!important}}}}</style></head>
<body style="margin:0;padding:0;background:#eef1f6"><div style="display:none;max-height:0;overflow:hidden;color:#eef1f6;font-size:1px">{e(b["previo"])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef1f6" style="background:#eef1f6"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td class="px" bgcolor="{NAVY}" style="background:{NAVY};padding:26px 40px 38px;border-radius:16px 16px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="40"><img src="{logo}" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px"></td><td style="padding-left:8px;{F}font-size:17px;font-weight:700;color:#ffffff">Infinite Leads</td><td align="right" style="{F}font-size:13px;color:#b9c5d9">{e(b["fecha"])}</td></tr></table>
<h1 class="h1" style="margin:38px 0 14px;{F}font-size:38px;line-height:1.14;font-weight:800;color:#ffffff">{e(b["titulo"])}</h1>
<p style="margin:0 0 26px;{F}font-size:17px;line-height:1.6;color:#d5deec">Hola, {{{{nombre}}}}:<br>{e(b["intro"])}</p>
{btn("Preparar mis visitas", u("app/","cabecera"), LIME, NAVY)}</td></tr>
{row(h2(b["plan_titulo"]) + f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px">{plan}</table>')}
{row(f'<a href="{u("blog/"+D["slug"]+".html","portada")}"><img src="{cover}" width="520" alt="{e(dp["short"])}" style="display:block;width:100%;height:auto;border:0;border-radius:12px"></a>', "14px 40px 0")}
{row(eyebrow("Para leer con calma") + h2(dp["title"]) + P(D["texto"]) + btn("Leer el artículo", u("blog/"+D["slug"]+".html","articulo")), "22px 40px 0")}
{line}
{row(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="col shot" width="200" valign="top"><img src="{app}" width="200" alt="Lista de clientes en la app Infinite Leads" style="display:block;border:1px solid #e3e8f0;border-radius:12px"></td><td class="col" valign="middle" style="padding-left:28px">{eyebrow("Nuevo en la app")}{h2(b["novedad"]["titulo"])}{P(b["novedad"]["texto"])}{btn("Probarlo", u("app/","novedad"))}</td></tr></table>')}
{line}
{row(h2("También te puede servir") + f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:4px">{mas}</table>')}
{row(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f3fbd8" style="background:#f3fbd8;border-radius:14px;padding:28px">{h2(b["cierre_titulo"])}{P(b["cierre"])}{btn("Abrir Infinite Leads", u("app/","cierre"))}</td></tr></table>', "18px 40px 40px")}
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tr><td class="px" align="center" style="padding:24px 40px 12px;{F}font-size:13px;line-height:1.7;color:{MUTE}">Recibes este correo porque aceptaste el boletín de Infinite Leads.<br><a href="{{{{baja}}}}" style="color:{INK}">Darme de baja</a> · <a href="{WEB}legal/privacidad.html" style="color:{INK}">Privacidad</a> · <a href="{WEB}legal/aviso-legal.html" style="color:{INK}">Aviso legal</a><br>Infinite Leads · Titular: {e(cfg["titular"])} · {e(cfg["contact_email"])}</td></tr></table>
</td></tr></table></body></html>'''
(out / "boletin.html").write_text(H); (out / "imagenes.json").write_text(json.dumps(imgs)); print(len(H), imgs)
