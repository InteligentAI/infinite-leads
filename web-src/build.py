#!/usr/bin/env python3
"""Genera la web de Infinite Leads (portada + blog) en ../out.
Uso: python3 build.py [URL_BASE]
Variables: APP_URL (enlace a la app), CONTACT_EMAIL (correo público de contacto; si no hay, no se muestra)."""
import json, os, re, shutil, sys, html, datetime
import markdown
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import soluciones as sol

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT_DIR", os.path.dirname(SRC))  # por defecto, la raíz del repositorio (GitHub Pages)
PER_PAGE = 9
SITE = (sys.argv[1] if len(sys.argv) > 1 else "https://infiniteleads.es").rstrip("/")
APP = os.environ.get("APP_URL", "https://infiniteleads.es/app/")
try:
    CFG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json"), encoding="utf-8"))
except Exception:
    CFG = {}
MAIL = os.environ.get("CONTACT_EMAIL", CFG.get("contact_email", ""))
BRAND = "Infinite Leads"
TODAY = datetime.date.today().isoformat()
e = html.escape
CONTACT = ("mailto:" + MAIL) if MAIL else APP
WAIT = os.environ.get("WAITLIST_URL") or CFG.get("waitlist_url") or (("mailto:" + MAIL + "?subject=") if MAIL else "")
WAIT = WAIT if not WAIT.endswith("?subject=") else WAIT + "Lista%20de%20espera%20-%20Llamadas%20con%20IA" + "&body=" + "Hola%2C%20quiero%20apuntarme%20a%20la%20lista%20de%20espera%20de%20las%20llamadas%20con%20IA%20de%20Infinite%20Leads.%0A%0ANombre%3A%0AEmpresa%3A%0ATel%C3%A9fono%3A%0ASector%3A"
WAIT = WAIT or "#lista-espera"

PLANS = [
 ("Gratis", "0 €", "Para probarla en tu zona", ["<b>50 empresas nuevas</b> al mes", "<b>Sube tus clientes</b>: Excel, Gmail, móvil o plantilla", "Hasta 3 sectores por búsqueda", "Radio de hasta 2 km", "Ruta de un día", "Hasta 25 clientes guardados", "<b>Asistente personal</b>: 10 consultas y 3 visitas contadas al mes (próximamente)"], "Empezar gratis", "", ""),
 ("Starter", "19,90 €", "Para el comercial que sale cada día", ["<b>500 empresas nuevas</b> al mes", "<b>Búsqueda ampliada</b>: 2 millones de empresas de toda España", "<b>Sube tus clientes</b>: Excel, Gmail, móvil o plantilla", "<b>Rellenamos los datos que les falten</b> (teléfono, email, web y dirección) a <b>100 clientes al mes</b>", "Más de 130 sectores · radio de hasta 10 km", "Rutas de un día y Agenda", "Clientes ilimitados", "<b>Asistente personal</b>: 100 consultas y 30 visitas contadas al mes (próximamente)", "El asistente, también por <b>WhatsApp</b>: 50 respuestas al mes (próximamente)"], "Elegir Starter", "", ""),
 ("Pro", "39,90 €", "Para vender más en menos tiempo", ["<b>2.000 empresas nuevas</b> al mes", "<b>Búsqueda ampliada</b>: 2 millones de empresas de toda España", "<b>Sube tus clientes</b>: Excel, Gmail, móvil o plantilla", "<b>Rellenamos los datos que les falten</b> (teléfono, email, web y dirección) a <b>500 clientes al mes</b>", "Radio de hasta 20 km y rutas de varios días", "Horarios y filtro «Abiertos ahora»", "<b>Asistente personal</b>: 500 consultas y 150 visitas contadas al mes (próximamente)", "El asistente, también por <b>WhatsApp</b>: 300 respuestas al mes (próximamente)"], "Elegir Pro", "", "Recomendado"),
 ("Pro + Llamadas IA", "79,90 €", "La IA llama por ti y te llena la agenda", ["<b>Todo lo del plan Pro</b>, con su asistente personal y completar datos", "<b>Llamadas con IA</b> a tus clientes", "Hasta <b>300 minutos</b> de llamadas al mes", "Citas automáticas en tus huecos libres", "Voces naturales en español", "Resumen y resultado de cada llamada"], "Apúntate a la lista de espera", "dark", "Próximamente"),
 ("Team", "149 €", "Para equipos comerciales", ["<b>3 usuarios</b> incluidos · cada usuario más, 39 €/mes", "<b>Panel de equipo</b>: cartera, citas y resultados de cada comercial", "Reparte clientes y evita que dos comerciales visiten la misma empresa", "<b>6.000 empresas nuevas</b> al mes para el equipo", "<b>Búsqueda ampliada</b>: 2 millones de empresas de toda España", "<b>Sube vuestros clientes</b> y <b>rellenamos los datos que les falten</b> a <b>1.500 al mes</b>", "<b>Asistente para todo el equipo</b>: 1.500 consultas y 450 visitas contadas al mes (próximamente)", "El asistente, también por <b>WhatsApp</b>: 900 respuestas al mes (próximamente)", "Todo lo del plan Pro", "Conexión con vuestro ERP o CRM: <b>precio a consultar</b>", "Llamadas con IA opcionales (próximamente)", "Más de 10 usuarios: <b>precio a consultar</b>"], "Elegir Team", "", ""),
]
FAQ = [
 ("¿Puedo subir mis propios clientes?", "Sí, en todos los planes. Súbelos desde un Excel, desde Google Contactos (Gmail), desde los contactos del móvil o rellenando nuestra plantilla. En los planes de pago, la app completa sola los datos que falten de cada cliente: dirección, teléfono, web y email, buscándolos en mapas y en la propia web de la empresa."),
 ("¿De dónde salen las empresas que encuentra Infinite Leads?", "De bases de datos abiertas. El plan Gratis usa OpenStreetMap. Los planes de pago suman la búsqueda ampliada con Overture Maps: unos 2 millones de empresas en toda España, 1,8 millones con teléfono, actualizadas cada mes. No tienes que configurar nada. Como en cualquier base de datos, algún dato puede haber cambiado: la app te avisa de los que conviene confirmar."),
 ("¿Cómo funcionan las llamadas con IA?", "Eliges una plantilla (por ejemplo, «Concertar visita»), la voz y a quién llamar. El asistente se presenta en tu nombre, explica tu servicio, resuelve las dudas básicas y solo ofrece citas dentro de los horarios que tú marcas. Cada cita aceptada entra sola en tu Agenda con un resumen de la conversación. Llegan muy pronto: apúntate a la lista de espera y serás de los primeros en probarlas."),
 ("¿Qué hace el asistente personal?", "Responde sobre tu agenda y tus clientes, te prepara las visitas, te ayuda con las objeciones y convierte lo que le cuentas de una visita en la ficha del cliente ya rellena. Antes de guardar cualquier cambio, te lo enseña para que lo confirmes. Llegará muy pronto a todos los planes, también al Gratis, con más uso cuanto mayor sea el plan."),
 ("¿Podré usar el asistente por WhatsApp?", "Sí, estará en los planes de pago. Conectarás tu móvil a tu cuenta una sola vez y podrás escribirle o mandarle audios al salir de una visita. Cada plan incluye un número de respuestas por WhatsApp al mes; si se acaban, sigues usando el asistente dentro de la app. Llegará después del asistente de la app."),
 ("¿El asistente graba la conversación con mi cliente?", "No. Cuando sales de la visita, le cuentas tú cómo ha ido, hablando o por escrito. La app no está pensada para grabar a tus clientes."),
 ("¿En qué se diferencian el asistente y las llamadas con IA?", "El asistente trabaja contigo: le preguntas, le cuentas las visitas y mantiene tus fichas al día. Las llamadas con IA son otro servicio: llaman a los negocios en tu nombre para conseguirte citas, y están en el plan Pro + Llamadas IA."),
 ("¿Qué es una «empresa nueva»?", "Cada empresa que la app te enseña por primera vez al buscar por zona, con los datos que haya: nombre, dirección, teléfono, web o email. Cuenta una sola vez: si repites la búsqueda o vuelves a verla, no gasta. Cada búsqueda te trae primero las más cercanas, 100 en Starter y 200 en Pro y Team, y tú decides si traes más. El contador vuelve a cero el día 1 de cada mes."), ("¿Los clientes que subo yo cuentan en ese límite?", "No. Tus propios clientes no gastan empresas nuevas. En el plan Gratis puedes guardar hasta 25 clientes y en los planes de pago, los que quieras."),
 ("¿Cómo funciona el plan para equipos?", "El responsable contrata el plan Team, que incluye 3 usuarios, e invita a sus comerciales con un enlace. Ve la cartera, las citas y los resultados de cada uno, y les pasa clientes con su historial. Los comerciales solo ven su cartera, y la app les avisa si una empresa ya la lleva un compañero. Cada usuario adicional cuesta 39 € al mes más IVA y suma 2.000 empresas nuevas al mes al equipo."),
 ("¿Necesito instalar algo?", "No. Infinite Leads funciona en el navegador del móvil y del ordenador. Puedes añadirla a la pantalla de inicio para abrirla como una app más."),
 ("¿Sirve para cualquier sector?", "Sí. Está pensada para comerciales de telecomunicaciones, energía, seguros, distribución, servicios a empresas o inmobiliarias: cualquiera que visite negocios en persona."),
 ("¿Puedo cambiar de plan cuando quiera?", "Sí. Puedes subir o bajar de plan cuando lo necesites, sin permanencia."),
]

GSV = f'<meta name="google-site-verification" content="{CFG["google_site_verification"]}">' if CFG.get("google_site_verification") else ""

# Tarjetas «¿Qué vendes tú?»: icono, ventaja y empresas que hay en la búsqueda ampliada (rama «datos», resumen.json, ene 2027)
VENDES = {
 "app-comerciales-telecomunicaciones": ("wifi", "Encuentra oficinas y talleres, y vuelve justo cuando se les acabe la permanencia.", [("52.800", "talleres"), ("40.100", "abogados"), ("27.200", "dentistas")]),
 "app-comerciales-energia": ("bolt", "Empieza por los negocios que más consumen y no pierdas ninguna factura pendiente.", [("165.500", "restaurantes"), ("26.100", "panaderías"), ("24.800", "gimnasios")]),
 "app-comerciales-seguros": ("shield", "Apunta cuándo vence cada póliza y preséntate antes que nadie con tu propuesta.", [("85.000", "tiendas de moda"), ("52.300", "peluquerías"), ("32.400", "clínicas")]),
 "app-comerciales-distribucion-horeca": ("truck", "Abre puntos de venta nuevos y llega cuando el dueño puede atenderte.", [("107.600", "bares"), ("57.200", "hoteles"), ("44.800", "cafeterías")]),
 "app-comerciales-alarmas-seguridad": ("bell", "Ve directo a los locales con más que proteger y sigue cada presupuesto.", [("26.000", "farmacias"), ("21.600", "gasolineras"), ("12.900", "joyerías")]),
 "app-comerciales-servicios-empresas": ("case", "Sube tu Excel, deja que la app rellene lo que falta y trabaja zona a zona.", [("49.200", "inmobiliarias"), ("39.100", "fábricas"), ("12.000", "asesorías")]),
 "app-comerciales-renting": ("car", "Apunta cuándo acaba cada contrato y vuelve antes de que renueven con otro.", [("39.600", "constructoras"), ("20.100", "transportes"), ("12.800", "electricistas")]),
 "app-comerciales-material-oficina": ("print", "Abre cuentas nuevas y pásate justo cuando les toca reponer.", [("40.100", "abogados"), ("27.500", "colegios"), ("16.100", "academias")]),
}
def vende_mas():
    return f'<a class="vd vd-o" href="{APP}"><span class="ico">{ico("search")}</span><h3>¿Vendes otra cosa?</h3><p>Tienes más de 130 sectores para buscar. Si visitas negocios, te sirve.</p><span class="vd-m">Buscar en mi zona</span></a>'
def vende_card(x, href):
    i, t, n = VENDES[x["slug"]]
    return (f'<a class="vd" href="{href}"><span class="ico">{ico(i)}</span><h3>{e(x["menu"])}</h3><p>{t}</p><span class="vd-n">'
            + "".join(f"<span><b>{a}</b> {b}</span>" for a, b in n) + '</span><span class="vd-m">Ver cómo te ayuda</span></a>')

def ico(name, size=24):
    P = {
     "car": '<path d="M3 16.5v-4l2.2-5.2A2 2 0 0 1 7 6h10a2 2 0 0 1 1.8 1.3L21 12.5v4zM3.5 12h17"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>',
     "print": '<path d="M7 8.5V3.5h10v5M7 17.5H4.5A1.5 1.5 0 0 1 3 16v-6a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 10v6a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M7 14h10v6.500H7z"/>',
     "search": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.500 15.500 21 21"/>',
     "wifi": '<path d="M2.5 9.5a14 14 0 0 1 19 0M5.8 13a9 9 0 0 1 12.4 0M9 16.4a4.5 4.5 0 0 1 6 0"/><circle cx="12" cy="19.5" r=".6"/>',
     "bolt": '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
     "shield": '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12l2.3 2.3 4.2-4.4"/>',
     "truck": '<path d="M2.5 6h11.5v10.5H2.5zM14 9.5h4l3.5 3.5v3.5H14z"/><circle cx="7" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
     "bell": '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>',
     "case": '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3 12.5h18"/>',
     "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
     "phone": '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
     "data": '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
     "device": '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
     "spark": '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
    }
    return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{P[name]}</svg>'

LOGO = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#C8F53B"/><path d="M9.5 16c0-2.6 2-4.5 4.4-4.5 3.9 0 5.1 9 9 9 2.4 0 4.1-1.9 4.1-4.5s-1.7-4.5-4.1-4.5c-3.9 0-5.1 9-9 9-2.4 0-4.4-1.9-4.4-4.5z" fill="none" stroke="#0A1530" stroke-width="2.6" stroke-linecap="round"/></svg>'

def head(title, desc, path, img, typ="website", extra_ld=(), rel="", article=None, robots="index,follow,max-image-preview:large"):
    url = SITE + "/" + path if path else SITE + "/"
    ld = "".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace("<", "\\u003c") + "</script>\n" for x in extra_ld)
    art = ""
    if article:
        art = f'<meta property="article:published_time" content="{article["date"]}">\n<meta property="article:author" content="Edu Pons">\n<meta property="article:section" content="{e(article["cat"])}">\n'
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
{GSV}
<meta name="theme-color" content="#0A1530">
<link rel="alternate" hreflang="es-ES" href="{url}">
<link rel="icon" href="{rel}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{rel}img/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Blog de {BRAND}" href="{SITE}/blog/feed.xml">
<meta property="og:type" content="{typ}">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:locale" content="es_ES">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{SITE}/{img}">
{art}<link rel="preload" href="{rel}fonts/hk-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{rel}styles.css">
{ld}</head>
<body>
<a class="skip" href="#contenido">Saltar al contenido</a>
'''

def header(rel, cur):
    def a(href, txt, key, cls=""):
        c = ' aria-current="page"' if key == cur else ""
        k = f' class="{cls}"' if cls else ""
        return f'<a href="{href}"{c}{k}>{txt}</a>'
    return f'''<header class="top"><div class="wrap">
<a class="logo" href="{rel}index.html" aria-label="{BRAND}, inicio">{LOGO}Infinite <span>Leads</span></a>
<nav class="menu" aria-label="Principal">
{a(rel + "index.html#funciones", "Funciones", "f", "hide-s")}
{a(rel + "index.html#asistente", "Asistente", "as", "solo-pc")}
{a(rel + "index.html#llamadas-ia", "Llamadas IA", "ia")}
{a(rel + "index.html#precios", "Precios", "p")}
{a(rel + "blog/index.html", "Blog", "blog")}
<a class="btn btn-lime" href="{APP}">Probar gratis</a>
</nav></div></header>
'''

def footer(rel, posts):
    lp = "".join(f'<li><a href="{rel}blog/{p["slug"]}.html">{e(p["short"])}</a></li>' for p in posts[:5])
    contact = f'<li><a href="mailto:{MAIL}">{MAIL}</a></li>' if MAIL else ""
    return f'''<footer class="foot"><div class="wrap">
<div><a class="logo" href="{rel}index.html">{LOGO}Infinite <span>Leads</span></a><p style="margin:14px 0 0;max-width:340px">La app para comerciales de calle: encuentra empresas cerca de ti, planifica la ruta y deja que la IA te llene la agenda.</p></div>
<div><h2>Producto</h2><ul><li><a href="{rel}index.html#funciones">Funciones</a></li><li><a href="{rel}index.html#asistente">Asistente personal</a></li><li><a href="{rel}index.html#llamadas-ia">Llamadas con IA</a></li><li><a href="{rel}index.html#precios">Precios</a></li><li><a href="{rel}index.html#preguntas">Preguntas frecuentes</a></li><li><a href="{APP}">Abrir la app</a></li></ul></div>
<div><h2>Soluciones</h2><ul>{SOL_LINKS(rel)}<li><a href="{rel}soluciones/index.html">Ver todas</a></li></ul></div>
<div><h2>Blog</h2><ul>{lp}<li><a href="{rel}blog/index.html">Ver todos</a></li></ul></div>
<div><h2>Empresa</h2><ul><li><a href="{rel}sobre-nosotros.html">Sobre nosotros</a></li>{contact}<li><a href="{rel}blog/feed.xml">RSS del blog</a></li></ul></div>
</div><div class="wrap copy">© 2026 {BRAND} · Tu equipo comercial inteligente · <a href="{rel}legal/aviso-legal.html">Aviso legal</a> · <a href="{rel}legal/privacidad.html">Privacidad</a> · <a href="{rel}legal/condiciones.html">Condiciones</a> · <a href="{rel}legal/cookies.html">Cookies</a></div></footer>
</body>
</html>
'''

def phone(src, alt, w=300, eager=False):
    ld = 'fetchpriority="high"' if eager else 'loading="lazy"'
    webp = src.rsplit(".", 1)[0] + ".webp"
    return f'<div class="phone" style="width:{w}px"><picture><source srcset="{webp}" type="image/webp"><img src="{src}" alt="{e(alt)}" width="390" height="844" {ld} decoding="async"></picture></div>'

def landing(posts):
    T = "App para comerciales de calle con IA | Infinite Leads"
    D = "Encuentra empresas cerca de ti por sector, crea la ruta más rápida y deja que la IA llame y te consiga citas. Prueba gratis la app para comerciales."
    offers = [{"@type": "Offer", "name": n, "price": p.replace(" €", "").replace(".", "").replace(",", "."), "priceCurrency": "EUR",
               "description": re.sub("<[^>]+>", "", "; ".join(f)), "url": SITE + "/#precios", **({"availability": "https://schema.org/PreOrder"} if n == "Pro + Llamadas IA" else {})} for n, p, _, f, *_ in PLANS]
    org = {"@context": "https://schema.org", "@type": "Organization", "@id": SITE + "/#org", "name": BRAND, "url": SITE + "/", "logo": SITE + "/img/logo.png",
           "description": "App para comerciales de calle: buscador de empresas por zona, rutas, CRM y llamadas con IA.", "areaServed": "ES",
           "founder": {"@type": "Person", "name": "Edu Pons", "url": SITE + "/sobre-nosotros.html"}}
    if MAIL: org["email"] = MAIL
    ld = [org,
     {"@context": "https://schema.org", "@type": "WebSite", "@id": SITE + "/#web", "name": BRAND, "url": SITE + "/", "inLanguage": "es-ES", "publisher": {"@id": SITE + "/#org"}},
     {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": BRAND, "applicationCategory": "BusinessApplication", "applicationSubCategory": "Prospección comercial y CRM",
      "operatingSystem": "Web, Android, iOS", "url": APP, "inLanguage": "es-ES", "image": SITE + "/img/og-home.jpg",
      "description": D, "featureList": ["Buscador de empresas por ubicación y sector", "Rutas comerciales optimizadas", "Agenda con horarios disponibles", "CRM para comerciales", "Importar clientes desde Excel, Gmail y el móvil", "Completar automáticamente teléfono, email y web de los clientes", "Llamadas con inteligencia artificial que agendan citas"],
      "offers": offers, "publisher": {"@id": SITE + "/#org"}},
     {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]},
    ]
    plans = ""
    for n, p, f, feats, b, cls, badge in PLANS:
        href = WAIT if n == "Pro + Llamadas IA" else APP
        bcls = "btn-lime" if cls == "dark" else ("btn-ink" if badge else "btn-line")
        per = "" if p == "0 €" else '<small> /mes + IVA</small>'
        bd = f'<span class="badge">{badge}</span>' if badge else ""
        lis = "".join(f"<li>{x}</li>" for x in feats)
        extra = " ai" if n == "Pro + Llamadas IA" else ""
        plans += f'<article class="plan {cls}{extra}">{bd}<div><h3>{n}</h3><p class="for">{f}</p></div><div class="price">{p}{per}</div><ul>{lis}</ul><a class="btn {bcls}" href="{href}">{b}</a></article>'
    rows = [("Empresas nuevas al mes", "50", "500", "2.000", "2.000", "6.000"), ("Sectores", "3 por búsqueda", "+130", "+130", "+130", "+130"),
            ("Radio de búsqueda", "2 km", "10 km", "20 km", "20 km", "20 km"), ("Rutas", "1 día", "1 día", "Varios días", "Varios días", "Varios días"),
            ("Clientes (CRM)", "25", "Ilimitados", "Ilimitados", "Ilimitados", "Ilimitados"), ("Agenda y horarios", "—", "Sí", "Sí", "Sí", "Sí"),
            ("Búsqueda ampliada (2 millones de empresas de España)", "—", "Sí", "Sí", "Sí", "Sí"), ("Subir tus clientes (Excel, Gmail, móvil, plantilla)", "Sí", "Sí", "Sí", "Sí", "Sí"), ("Rellenar los datos que falten a tus clientes", "—", "100 clientes al mes", "500 clientes al mes", "500 clientes al mes", "1.500 clientes al mes"), ("Panel de equipo y reparto de clientes", "—", "—", "—", "—", "Sí"), ("Conexión con tu ERP o CRM", "—", "—", "Precio a consultar", "Precio a consultar", "Precio a consultar"), ("Asistente personal: consultas al mes (próximamente)", "10", "100", "500", "500", "1.500"), ("Asistente personal: visitas contadas al mes (próximamente)", "3", "30", "150", "150", "450"), ("Asistente por WhatsApp: respuestas al mes (próximamente)", "—", "50", "300", "300", "900"), ("Llamadas con IA", "—", "—", "—", "300 min/mes · próximamente", "Próximamente"), ("Usuarios", "1", "1", "1", "1", "3")]
    table = ('<div class="compare" role="region" aria-label="Comparativa de planes" tabindex="0"><table><thead><tr><th scope="col">Qué incluye</th>'
             + "".join(f'<th scope="col">{x[0]}</th>' for x in PLANS) + "</tr></thead><tbody>"
             + "".join('<tr><th scope="row">' + r[0] + "</th>" + "".join(f"<td>{c}</td>" for c in r[1:]) + "</tr>" for r in rows) + "</tbody></table></div>")
    faq = "".join(f'<details{" open" if i == 0 else ""}><summary>{e(q)}</summary><p>{e(a)}</p></details>' for i, (q, a) in enumerate(FAQ))
    cards = "".join(post_card(p, "") for p in posts[:3])
    wave = "".join(f'<i style="height:{h}px"></i>' for h in (8, 18, 26, 14, 22, 10, 20, 12))
    more = f'<p class="note">¿Necesitas más minutos de llamadas o más usuarios? <a href="{CONTACT}" style="color:#3B5A00;font-weight:700">Escríbenos</a> y te preparamos un plan a medida.</p>'
    wait_btn = (f'<a class="btn btn-lime" href="{WAIT}">Apúntate a la lista de espera</a>' if WAIT != "#lista-espera"
                else '<span class="btn btn-ghost" aria-disabled="true">Abrimos la lista muy pronto</span>')
    body = f'''{header("", "")}
<main id="contenido">
<section class="hero"><div class="wrap hero-g">
<div class="hero-t">
<a class="pill" id="yaUsas" href="{APP}" hidden style="align-self:flex-start;text-decoration:none">¿Ya usas la app? Entra aquí →</a>
<script>try{{if(localStorage.getItem('il-leads'))document.getElementById('yaUsas').hidden=false}}catch(e){{}}</script>
<span class="pill" style="align-self:flex-start">App para comerciales de calle</span>
<h1 class="h-xl">Encuentra clientes cerca de ti. <span class="hl">La IA te consigue las citas.</span></h1>
<p class="lead">Infinite Leads detecta dónde estás, te enseña todas las empresas de los sectores que vendes, crea la ruta más rápida y llama por ti para llenar tu agenda. Sube también tus propios clientes y la app rellena los datos que les falten. Sal a la calle sabiendo a quién vas a ver.</p>
<div class="ctas"><a class="btn btn-lime" href="{APP}">Empieza gratis</a><a class="btn btn-ghost" href="#llamadas-ia">Ver las llamadas con IA</a></div>
<ul class="stats"><li><b>2 millones</b><span>de empresas de España*</span></li><li><b>1,8 millones</b><span>con teléfono*</span></li><li><b>+130</b><span>sectores para buscar</span></li><li><b>0 €</b><span>para empezar hoy</span></li><!--x--><li hidden><b>24/7</b><span>tu asistente de llamadas</span></li></ul><p style="font-size:13px;color:#A9B6D6;margin:10px 0 0">* Base de los planes de pago.</p>
</div>
<div class="hero-v"><div class="glow" aria-hidden="true"></div>{phone("img/app-buscar.jpg", "Infinite Leads: buscar empresas por ubicación, radio y sector", 300, True)}
<div class="float f1"><b>9 visitas en ruta</b>En coche · de 9:00 a 19:00</div>
<div class="float f2"><b>✨ 37 clientes completados</b>Teléfono, email y web</div>
<div class="float f3"><b>Cita agendada por la IA</b>Jueves 10:30 · Clínica Dental</div></div>
</div></section>

<section class="sec vds" id="sectores"><div class="wrap">
<h2 class="h-l">¿Qué vendes tú?</h2>
<p class="lead">Elige lo tuyo y mira cuántos negocios te esperan en España y cómo te organiza la app.</p>
<div class="vd-g">{"".join(vende_card(x, f'soluciones/{x["slug"]}.html') for x in sol.SECTORES)}{vende_mas()}</div>
<p class="vd-f">Empresas de España en la búsqueda ampliada de los planes de pago, enero de 2027. Cifras aproximadas.</p>
</div></section>

<section class="sec" id="como"><div class="wrap">
<p class="eyebrow">Cómo funciona</p>
<h2 class="h-l" style="max-width:780px">De «¿a quién visito hoy?» a la agenda llena, en tres pasos.</h2>
<div class="grid3" style="margin-top:36px">
<div class="card"><div class="num">1</div><h3>Elige zona y sectores</h3><p>Detecta tu ubicación con el GPS o escribe un código postal, una dirección o un enlace de Google Maps. Marca uno o varios de los más de 130 sectores y el radio, de 250 metros a 20 km.</p></div>
<div class="card"><div class="num">2</div><h3>Planifica la ruta</h3><p>Marca las empresas que te interesan e Infinite Leads las ordena en la ruta más rápida, respetando sus horarios de apertura y tu hora de comer.</p></div>
<div class="card"><div class="num">3</div><h3>Deja que la IA llame</h3><p>El asistente llama a los negocios que elijas, presenta tu servicio y agenda las citas en tus huecos libres. Tú solo tienes que ir.</p></div>
</div></div></section>

<section id="funciones" aria-label="Funciones"><div class="wrap">
<div class="feat"><div class="feat-v"><div class="zonas"><table><caption>Empresas con teléfono a 3 km del centro</caption><thead><tr><th scope="col">Zona</th><th scope="col">Gratis</th><th scope="col">Planes de pago</th></tr></thead><tbody><tr><th scope="row">Granada</th><td>1.300</td><td>13.100</td></tr><tr><th scope="row">Palma</th><td>320</td><td>14.300</td></tr><tr><th scope="row">Ibiza</th><td>110</td><td>5.000</td></tr><tr><th scope="row">Motril</th><td>880</td><td>1.860</td></tr><tr><th scope="row">Inca</th><td>50</td><td>1.200</td></tr></tbody></table><p>Empresas que hay en cada base, en cifras aproximadas de enero de 2027. Cuántas ves al mes depende de tu plan.</p></div></div>
<div><p class="eyebrow">Búsqueda ampliada</p><h2>Más empresas a tu alrededor, y con teléfono.</h2><p>Los planes de pago suman a tu búsqueda una base de 2 millones de empresas de toda España. 1,8 millones tienen teléfono, para que llames antes de ir.</p>
<ul class="checks"><li>Más de 130 sectores, de 250 metros a 20 km de radio</li><li>Las dos fuentes juntas y sin repetidas: tú solo pulsas «Buscar»</li><li>Se actualiza cada mes</li><li>«Por confirmar»: te avisamos de los datos que pueden haber cambiado</li></ul></div></div>
<div class="feat"><div class="feat-v">{phone("img/app-visitas.jpg", "Planificador de rutas comerciales en coche, moto o andando", 280)}</div>
<div><p class="eyebrow">Rutas comerciales</p><h2>La ruta más rápida, sin dar vueltas.</h2><p>Un día o varios: reparte tus visitas según tus horarios, con turno de mañana y de tarde. Siempre cuenta el tiempo de desplazamiento entre clientes y te recomienda cómo moverte.</p>
<ul class="checks"><li>Te dice si te conviene ir andando, en coche o en moto, contando lo que cuesta aparcar en cada zona</li><li>«Aparca aquí y haz estas visitas a pie»: menos vueltas buscando sitio</li><li>Respeta el horario de apertura de cada negocio</li><li>Minutos por visita a tu medida, también por empresa</li></ul></div></div>
<div class="feat rev"><div><p class="eyebrow">Agenda</p><h2>Tu semana, con los huecos libres a la vista.</h2><p>Visitas, tareas y bloqueos en un solo calendario. Marca tus horarios disponibles y ni tú ni la IA pondréis nunca una cita encima de otra.</p>
<ul class="checks"><li>Ruta de cada día desde la propia agenda</li><li>Horarios semanales y días sueltos</li><li>Llamar, cómo llegar y registrar la visita en un toque</li></ul></div>
<div class="feat-v">{phone("img/app-agenda.jpg", "Agenda del comercial con visitas y huecos libres", 280)}</div></div>
<div class="feat"><div class="feat-v">{phone("img/app-clientes.jpg", "CRM para comerciales con etapas de venta", 280)}</div>
<div><p class="eyebrow">CRM para comerciales</p><h2>Cada visita suma. Nada se queda en el aire.</h2><p>Una ficha por cliente con su etapa, el interés, la persona de contacto, el historial y la próxima acción. De «Importados» a «Ganado», siempre sabes en qué punto está cada uno.</p>
<ul class="checks"><li>Etapas: Importados, Por visitar, Cita, Visitado, Interesado, Propuesta, Ganado</li><li>Notas e historial de cada visita y llamada</li><li>Tus clientes en la nube: en el móvil y en el ordenador</li></ul></div></div>
<div class="feat rev"><div><p class="eyebrow">Tus clientes</p><h2>Trae tu cartera en un minuto. Los datos que falten, los pone la app.</h2>
<p>Sube los clientes que ya tienes desde un Excel, desde Google Contactos (Gmail), desde los contactos del móvil o rellenando nuestra plantilla. Entran en «Importados», aparte de los nuevos, y tú decides cuáles pasan a tus rutas.</p>
<ul class="checks"><li><b>Todos los planes:</b> importa desde Excel (.xlsx o .csv), Gmail, vCard del móvil o con la plantilla</li><li><b>Planes de pago:</b> la app completa sola la dirección, el teléfono, la web y el email que falten (Starter 100, Pro 500 y Team 1.500 clientes al mes)</li><li>Nunca cambia un dato que ya tengas: solo rellena los huecos</li><li>¿Usas un ERP o un CRM en tu empresa? Te lo conectamos (servicio a medida, precio a consultar)</li></ul></div>
<div class="feat-v"><div class="call" role="img" aria-label="Ejemplo: importar 248 clientes desde Excel y completar sus datos">
<div class="call-h"><span class="ico">{ico("spark")}</span><div><b>Importar mis clientes</b><small>Ejemplo · clientes-2026.xlsx · 248 filas</small></div></div>
<p class="bub cl">📥 248 clientes en «Importados»</p>
<p class="bub ai">✨ Datos completados: 196 teléfonos, 171 webs, 133 emails y 58 direcciones.</p>
<p class="bub cl">📍 32 pasados a Visitas para la ruta del lunes</p>
</div></div></div>
</div></section>

<section class="sec" id="asistente"><div class="wrap">
<div class="feat" style="padding:0">
<div class="feat-v"><div class="call" role="img" aria-label="Ejemplo: el comercial cuenta la visita y el asistente prepara la ficha del cliente">
<div class="call-h"><span class="ico">{ico("spark")}</span><div><b>Cafetería El Recreo</b><small>Ejemplo · visita contada en 30 segundos</small></div></div>
<p class="bub cl">He hablado con Ana, la gerente. Le parece caro, pero nadie les coge el teléfono cuando hay un problema. Quiere una propuesta el lunes.</p>
<p class="bub ai"><b>Resultado:</b> pide propuesta<br><b>Contacto:</b> Ana, gerente<br><b>Objeción:</b> el precio<br><b>Siguiente paso:</b> enviar la propuesta el lunes</p>
<div class="booked">✓ Revisado y guardado en la ficha</div></div></div>
<div><span class="tag-ai">{ico("spark", 16)} Asistente personal · Próximamente</span><h2>Sal de la visita, cuéntasela al móvil y tu ficha queda hecha.</h2>
<p>Un asistente que conoce tu agenda y tus clientes. Habla o escribe, y él prepara el resumen, las objeciones, el próximo paso y la siguiente cita. Tú lo revisas y lo guardas.</p>
<ul class="checks"><li>«¿Qué tengo hoy?», «¿a quién tengo pendiente de contestar?»</li><li>«Prepárame la visita de las 10», con todo lo que sabes de ese cliente</li><li>«Me dice que es caro, ¿qué le contesto?»: consejos de venta al momento</li><li>Nunca cambia nada sin que tú lo confirmes</li><li>En los planes de pago, también por WhatsApp: escríbele o mándale un audio y te contesta ahí</li></ul>
<div class="ctas" style="margin-top:22px"><a class="btn btn-lime" href="{SITE}/demo/">Pruébalo en la demostración</a></div><p class="note" style="margin-top:10px;color:var(--mu)">Muy pronto en todos los planes, también en el Gratis.</p></div>
</div></div></section>

<section class="sec" id="llamadas-ia" style="background:radial-gradient(800px 400px at 80% 20%,rgba(124,245,208,.10),transparent),var(--bg2);border-top:1px solid #1C2D5A;border-bottom:1px solid #1C2D5A"><div class="wrap">
<div class="feat rev" style="padding:0">
<div><span class="tag-ai">{ico("spark", 16)} Llamadas con IA · Próximamente</span><h2>Tu asistente llama, convence y te agenda la visita.</h2>
<p>Elige una plantilla, la voz y a qué empresas llamar. El asistente se presenta en tu nombre, explica tu servicio con naturalidad, responde a las dudas habituales y solo ofrece citas dentro de tus horarios. Cada cita aceptada entra sola en tu Agenda.</p>
<ul class="checks"><li>Voces naturales en español, en nombre de tu empresa</li><li>Plantillas listas: concertar visita, seguimiento, renovación</li><li>Resumen, resultado y próxima acción de cada llamada en el CRM</li><li>Nunca agenda fuera de tus horarios ni encima de otra cita</li></ul>
<div class="ctas" style="margin-top:22px"><a class="btn btn-lime" href="{WAIT}">Apúntate a la lista de espera</a><a class="btn btn-ghost" href="#precios">Ver el plan Pro + Llamadas IA</a></div><p class="note" style="margin-top:10px;color:var(--mu)">Llegan muy pronto. Los primeros de la lista las probarán antes que nadie.</p></div>
<div class="feat-v"><div class="call" role="img" aria-label="Ejemplo de llamada del asistente de IA que termina con una cita agendada">
<div class="call-h"><span class="ico">{ico("phone")}</span><div><b>Clínica dental del centro</b><small>Llamada del asistente · 1:42</small></div><div class="wave" aria-hidden="true">{wave}</div></div>
<p class="bub ai">Hola, buenos días. Le llamo de parte de Edu Pons: estamos ayudando a clínicas de la zona a pagar menos en telefonía. ¿Le vendría bien una visita de 20 minutos esta semana?</p>
<p class="bub cl">Sí, pero solo por la mañana.</p>
<p class="bub ai">Perfecto. Tengo el jueves a las 10:30 o el viernes a las 9:30. ¿Cuál prefiere?</p>
<p class="bub cl">El jueves a las 10:30.</p>
<div class="booked">✓ Cita agendada · Jueves 10:30 · añadida a tu ruta</div></div></div>
</div></div></section>

<section class="sec" aria-label="Más funciones"><div class="wrap">
<h2 class="h-l">Y los detalles que te ahorran horas</h2>
<div class="grid4" style="margin-top:28px">
<div class="mini"><span class="ico">{ico("data")}</span><h3>Sube tus clientes</h3><p>Desde Excel, Gmail, el móvil o nuestra plantilla. Entran aparte, en «Importados».</p></div>
<div class="mini"><span class="ico">{ico("spark")}</span><h3>Completa sus datos sola</h3><p>Teléfono, email, web y dirección de tus clientes, sin buscarlos tú. En los planes de pago.</p></div>
<div class="mini"><span class="ico">{ico("clock")}</span><h3>Abiertos ahora</h3><p>Horarios de cada negocio y filtro para ver solo los que están abiertos.</p></div>
<div class="mini"><span class="ico">{ico("phone")}</span><h3>Solo con teléfono</h3><p>Descarta las empresas sin número y llama antes de ir.</p></div>
<div class="mini"><span class="ico">{ico("data")}</span><h3>Sin configurar nada</h3><p>Abres la app y buscas. En los planes de pago, con unos 2 millones de empresas de toda España.</p></div>
<div class="mini"><span class="ico">{ico("device")}</span><h3>Sin instalar nada</h3><p>Funciona en el navegador del móvil y del ordenador.</p></div>
</div></div></section>

<section class="sec pricing" id="precios"><div class="wrap">
<p class="eyebrow">Precios</p><h2 class="h-l">Empieza gratis. Añade la IA cuando quieras.</h2>
<p class="lead">Cada plan incluye un número de empresas nuevas al mes. Precios mensuales, más IVA.</p>
<div class="grid2c">
<div class="card"><h3>Empresas nuevas: las que te descubre la app</h3><ul class="checks"><li>Cuenta cada empresa que ves por primera vez al buscar por zona</li><li>Cuenta una sola vez: repetir la búsqueda no gasta</li><li>Salen primero las más cercanas y tú decides si traes más</li><li>El contador vuelve a cero el día 1 de cada mes</li></ul></div>
<div class="card"><h3>Tus clientes: los que subes tú</h3><ul class="checks"><li>Súbelos desde Excel, Gmail, el móvil o con nuestra plantilla</li><li>No gastan empresas nuevas</li><li>En los planes de pago, la app rellena el teléfono, el email, la web o la dirección que falten</li><li>Nunca cambia un dato que ya tengas</li></ul></div></div>
<div class="plans">{plans}</div>
{table}
{more}
</div></section>

<section class="sec" id="lista-espera" style="padding-top:0"><div class="wrap"><div class="cta" style="background:var(--bg2);border:1px solid #1C2D5A;color:var(--tx)"><div style="flex:1 1 460px"><span class="tag-ai">{ico("spark", 16)} Próximamente</span><h2 style="color:var(--tx)">Sé de los primeros en tener las llamadas con IA.</h2><p style="color:var(--mu)">Apúntate a la lista de espera: te avisamos el primer día y los primeros de la lista las probarán antes que nadie.</p></div>{wait_btn}</div></div></section>

<section class="sec" id="preguntas"><div class="wrap"><h2 class="h-l" style="text-align:center">Preguntas frecuentes</h2><div class="faq" style="margin-top:28px">{faq}</div></div></section>

<section class="sec" style="padding-top:0" aria-label="Del blog"><div class="wrap">
<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:28px"><div><p class="eyebrow">Blog</p><h2 class="h-l" style="margin:0">Trucos para vender más en la calle</h2></div><a class="btn btn-ghost" href="blog/index.html">Ver todos los artículos</a></div>
<div class="posts">{cards}</div></div></section>

<section style="padding:0 0 96px"><div class="wrap"><div class="cta"><div style="flex:1 1 460px"><h2>Sal a la calle sabiendo a quién vas a ver.</h2><p>Prueba Infinite Leads gratis en tu zona. Sin tarjeta.</p></div><a class="btn btn-ink" href="{APP}">Empieza gratis</a></div></div></section>
</main>
'''
    return head(T, D, "", "img/og-home.jpg", "website", ld) + body + footer("", posts)

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
def fdate(d):
    y, m, dd = map(int, d.split("-")); return f"{dd} de {MESES[m-1]} de {y}"

def post_card(p, rel):
    return (f'<a class="post-c" href="{rel}blog/{p["slug"]}.html"><img src="{rel}img/blog/{p["slug"]}.jpg" alt="{e(p["alt"])}" width="1200" height="630" loading="lazy" decoding="async">'
            f'<div><span class="cat">{e(p["cat"])}</span><h3>{e(p["title"])}</h3><p>{e(p["desc"])}</p><time datetime="{p["date"]}">{fdate(p["date"])} · {p["mins"]} min de lectura</time></div></a>')

CATS = {
 "Venta en la calle": "Visitas en frío, primeras palabras y trucos para vender a negocios puerta a puerta, contados de comercial a comercial.",
 "Técnicas de venta": "Objeciones, preguntas, negociación y cierre: técnicas de venta que puedes aplicar en tu próxima visita comercial.",
 "Prospección": "Cómo encontrar empresas nuevas en tu zona, llamar en frío y elegir bien a quién dedicar tu tiempo de venta.",
 "Motivación y hábitos": "Hábitos, objetivos y cabeza fría para seguir vendiendo en la calle cuando el día se llena de «noes».",
 "Historias reales": "Historias reales de grandes vendedores y lo que un comercial de calle puede aprender hoy de cada una de ellas.",
 "Organización y rutas": "Rutas, zonas y planificación de la semana para hacer más visitas comerciales con menos kilómetros y menos cansancio.",
 "Rentabilidad": "Cuánto te cuesta cada venta, qué números mirar cada semana y cómo ganar más con las mismas horas de calle.",
 "Clientes y renovaciones": "Seguimiento, renovaciones y venta cruzada para no perder clientes y vender más a los que ya confían en ti.",
 "IA y herramientas": "CRM, automatización e inteligencia artificial para comerciales: qué usar y qué tareas dejar de hacer a mano.",
 "Agenda": "Citas, bloques de tiempo y agenda comercial: cómo organizar el día para que siempre haya alguien esperándote.",
}

def cat_nav(posts, cur=""):
    use = [c for c in CATS if any(p["cat"] == c for p in posts)]
    def a(href, txt, on):
        return f'<a href="{href}"' + (' class="on" aria-current="page"' if on else "") + f">{e(txt)}</a>"
    return ('<nav class="cats" aria-label="Categorías del blog">' + a("index.html", "Todas", not cur)
            + "".join(a(f"categoria-{slugify(c)}.html", c, c == cur) for c in use) + "</nav>")

def cat_page(posts, c):
    ps = [p for p in posts if p["cat"] == c]
    path = f"blog/categoria-{slugify(c)}.html"
    T, D = f"{c}: artículos para comerciales | {BRAND}", CATS[c]
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": T, "description": D, "url": f"{SITE}/{path}", "inLanguage": "es-ES"},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Inicio", "item": SITE + "/"}, {"@type": "ListItem", "position": 2, "name": "Blog", "item": SITE + "/blog/"},
              {"@type": "ListItem", "position": 3, "name": c, "item": f"{SITE}/{path}"}]}]
    # con menos de 3 entradas la página aporta poco a Google: se puede visitar, pero no se indexa
    out = head(T, D, path, "img/og-blog.jpg", "website", ld, "../", robots="index,follow,max-image-preview:large" if len(ps) >= 3 else "noindex,follow") + header("../", "blog")
    out += ('<main id="contenido"><section class="sec" style="padding-top:48px"><div class="wrap">'
            f'<nav class="crumbs" aria-label="Migas de pan" style="margin:0 0 20px"><a href="../index.html">Inicio</a> › <a href="index.html">Blog</a> › {e(c)}</nav>'
            f'<h1 class="h-xl" style="font-size:clamp(32px,4.5vw,48px);max-width:900px">{e(c)}</h1><p class="lead" style="max-width:760px;margin:16px 0 24px">{e(D)}</p>'
            f'{cat_nav(posts, c)}<div class="posts">{"".join(post_card(p, "../") for p in ps)}</div></div></section></main>\n')
    return out + footer("../", posts)

def slugify(s):
    import unicodedata
    s = unicodedata.normalize("NFD", s.lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

def load_posts():
    posts = []
    for fn in sorted(os.listdir(os.path.join(SRC, "posts"))):
        if not fn.endswith(".md"): continue
        raw = open(os.path.join(SRC, "posts", fn), encoding="utf-8").read()
        fm, body = raw.split("\n---\n", 1)
        meta = {}
        for line in fm.strip().strip("-").strip().splitlines():
            k, v = line.split(":", 1); meta[k.strip()] = v.strip()
        meta["body"] = body
        meta["words"] = len(re.findall(r"\w+", body))
        meta["mins"] = max(3, round(meta["words"] / 200))
        meta["related"] = [x.strip() for x in meta.get("related", "").split(",") if x.strip()]
        posts.append(meta)
    posts.sort(key=lambda p: (p["date"], p["order"]), reverse=True)
    return posts

def render_post(p, posts):
    md = markdown.Markdown(extensions=["tables", "sane_lists"])
    by = {x["slug"]: x for x in posts}
    body = re.sub(r"\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]", lambda m: f'[{m.group(2) or by[m.group(1)]["short"]}]({m.group(1)}.html)', p["body"])
    body = body.replace("{{APP}}", APP).replace("{{WAIT}}", WAIT)
    h = md.convert(body)
    toc = []
    def addid(m):
        t = re.sub("<[^>]+>", "", m.group(1)); sid = slugify(t); toc.append((sid, t))
        return f'<h2 id="{sid}">{m.group(1)}</h2>'
    h = re.sub(r"<h2>(.*?)</h2>", addid, h)
    h = h.replace("<p>[CTA]</p>", f'<div class="boxcta"><p><b>¿Cuántas puertas tocaste ayer sin saber si había alguien que decidiera?</b> Con Infinite Leads ves todas las empresas de tu sector a tu alrededor, con teléfono y horario, y te ordena la ruta en segundos.</p><a class="btn btn-lime" href="{APP}">Probar gratis</a></div>')
    h = re.sub(r'<p><img alt="([^"]*)" src="([^"]+)" /></p>', lambda m: f'<figure><img src="../{m.group(2)}" alt="{m.group(1)}" width="390" height="844" loading="lazy" decoding="async"><figcaption>{m.group(1)}</figcaption></figure>', h)
    tocb = '<nav class="toc" aria-label="Índice"><b>En este artículo</b><ol>' + "".join(f'<li><a href="#{a}">{e(b)}</a></li>' for a, b in toc) + "</ol></nav>"
    rel_posts = [by[s] for s in p["related"] if s in by][:3]
    url = f'{SITE}/blog/{p["slug"]}.html'
    ld = [{"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["title"], "description": p["desc"], "image": f'{SITE}/img/blog/{p["slug"]}.jpg',
           "datePublished": p["date"], "dateModified": p["date"], "inLanguage": "es-ES", "mainEntityOfPage": url, "keywords": p["kw"], "wordCount": p["words"],
           "articleSection": p["cat"], "author": {"@type": "Person", "name": "Edu Pons", "url": SITE + "/sobre-nosotros.html", "jobTitle": "Comercial de telecomunicaciones y energía"},
           "publisher": {"@type": "Organization", "name": BRAND, "logo": {"@type": "ImageObject", "url": SITE + "/img/logo.png"}}},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Inicio", "item": SITE + "/"}, {"@type": "ListItem", "position": 2, "name": "Blog", "item": SITE + "/blog/"},
              {"@type": "ListItem", "position": 3, "name": p["short"], "item": url}]}]
    out = head(p["seo"], p["desc"], f'blog/{p["slug"]}.html', f'img/blog/{p["slug"]}.jpg', "article", ld, "../", p) + header("../", "blog")
    out += f'''<main id="contenido"><article>
<div class="art"><nav class="crumbs" aria-label="Migas de pan"><a href="../index.html">Inicio</a> › <a href="index.html">Blog</a> › {e(p["short"])}</nav>
<header><a class="pill" style="text-decoration:none" href="categoria-{slugify(p["cat"])}.html">{e(p["cat"])}</a><h1>{e(p["title"])}</h1><p class="lead">{e(p["desc"])}</p>
<div class="meta" style="margin-top:16px"><span>Por <b style="color:var(--tx)">Edu Pons</b></span><time datetime="{p["date"]}">{fdate(p["date"])}</time><span>{p["mins"]} min de lectura</span></div></header></div>
<img class="cover" src="../img/blog/{p["slug"]}.jpg" alt="{e(p["alt"])}" width="1200" height="630" fetchpriority="high">
<div class="art">{tocb}<div class="prose">{h}</div>
<div class="boxcta endcta"><p><b>Mañana sales a la calle. Que sea con un plan.</b> Abre Infinite Leads, elige zona y sector, y en dos minutos tienes la lista de empresas y la ruta del día. Es gratis para empezar.</p><div class="ctas"><a class="btn btn-lime" href="{APP}">Empieza gratis ahora</a><a class="btn btn-ghost" href="{WAIT}">Lista de espera: llamadas con IA</a></div></div>
<div class="author"><div class="av" aria-hidden="true">EP</div><div><b><a href="../sobre-nosotros.html" style="color:inherit">Edu Pons</a></b><p>Comercial de telecomunicaciones y energía para empresas y creador de Infinite Leads. Escribe sobre lo que funciona en la venta a pie de calle.</p></div></div>
</div></article>
<section class="sec" aria-label="Artículos relacionados"><div class="wrap"><h2 class="h-l" style="font-size:32px">Sigue leyendo</h2><div class="posts" style="margin-top:24px">{"".join(post_card(x, "../") for x in rel_posts)}</div></div></section>
</main>
'''
    return out + footer("../", posts)

def page_name(n):
    return "index.html" if n == 1 else f"pagina-{n}.html"

def blog_index(posts, n, pages):
    chunk = posts[(n - 1) * PER_PAGE: n * PER_PAGE]
    T = "Blog de ventas: técnicas para comerciales | Infinite Leads" if n == 1 else f"Blog de ventas para comerciales · Página {n} | Infinite Leads"
    D = "Técnicas de venta, prospección, rutas comerciales, objeciones y cierre: guías prácticas para comerciales de calle que quieren vender más."
    if n > 1:
        D = f"Página {n} del blog de Infinite Leads: más guías de prospección, rutas, llamadas, seguimiento y cierre para comerciales de calle que venden a empresas."
    path = "blog/" if n == 1 else f"blog/{page_name(n)}"
    ld = [{"@context": "https://schema.org", "@type": "Blog", "name": f"Blog de {BRAND}", "url": SITE + "/blog/", "inLanguage": "es-ES", "description": D,
           "blogPost": [{"@type": "BlogPosting", "headline": p["title"], "url": f'{SITE}/blog/{p["slug"]}.html', "datePublished": p["date"]} for p in chunk]}]
    out = head(T, D, path, "img/og-blog.jpg", "website", ld, "../")
    links = []
    if n > 1:
        links.append(f'<link rel="prev" href="{SITE}/blog/{"" if n == 2 else page_name(n - 1)}">')
    if n < pages:
        links.append(f'<link rel="next" href="{SITE}/blog/{page_name(n + 1)}">')
    out = out.replace('</head>', "\n".join(links) + '\n</head>') + header("../", "blog")
    nav = ""
    if pages > 1:
        nums = ""
        for i in range(1, pages + 1):
            cur = ' aria-current="page"' if i == n else ""
            nums += f'<a class="pg{" on" if i == n else ""}" href="{page_name(i)}"{cur}>{i}</a>'
        if n < pages:
            more = f'<a class="btn btn-lime" href="{page_name(n + 1)}">Ver más artículos</a>'
        else:
            more = '<a class="btn btn-ghost" href="index.html">Ver los más recientes</a>'
        nav = f'<nav class="pager" aria-label="Páginas del blog">{more}<div class="pgs">{nums}</div></nav>'
    if n == 1:
        head_txt = ('<p class="eyebrow">Blog</p><h1 class="h-xl" style="font-size:clamp(36px,5vw,56px);max-width:900px">Técnicas de venta para comerciales de calle</h1>'
                    f'<p class="lead" style="max-width:760px;margin:18px 0 12px">{D}</p>{cat_nav(posts)}<p class="eyebrow" style="margin:28px 0 20px">Lo más reciente</p>')
        crumb = "Blog"
    else:
        head_txt = (f'<p class="eyebrow">Blog · Página {n} de {pages}</p><h1 class="h-xl" style="font-size:clamp(32px,4.5vw,48px);max-width:900px">'
                    'Más técnicas de venta para comerciales</h1><div style="height:32px"></div>')
        crumb = f'<a href="index.html">Blog</a> › Página {n}'
    cards = "".join(post_card(p, "../") for p in chunk)
    out += ('<main id="contenido"><section class="sec" style="padding-top:48px"><div class="wrap">'
            f'<nav class="crumbs" aria-label="Migas de pan" style="margin:0 0 20px"><a href="../index.html">Inicio</a> › {crumb}</nav>'
            f'{head_txt}<div class="posts">{cards}</div>{nav}</div></section>'
            '<section style="padding:0 0 96px"><div class="wrap"><div class="cta"><div style="flex:1 1 460px"><h2>Pon en práctica lo que lees.</h2>'
            '<p>Encuentra las empresas de tu zona, crea la ruta y deja que la IA te consiga las citas.</p></div>'
            f'<a class="btn btn-ink" href="{APP}">Probar gratis</a></div></div></section></main>\n')
    return out + footer("../", posts)

def feeds(posts):
    last = posts[0]["date"] if posts else TODAY
    pages = max(1, -(-len(posts) // PER_PAGE))
    urls = [(SITE + "/", lastmod("index.html", open(os.path.join(OUT, "index.html"), encoding="utf-8").read()), "1.0"), (SITE + "/blog/", last, "0.8")] + EXTRA_SM + [(f"{SITE}/blog/{page_name(n)}", last, "0.5") for n in range(2, pages + 1)] + [(f'{SITE}/blog/{p["slug"]}.html', p["date"], "0.7") for p in posts]
    urls += [(f"{SITE}/blog/categoria-{slugify(c)}.html", max(p["date"] for p in posts if p["cat"] == c), "0.5") for c in CATS if sum(p["cat"] == c for p in posts) >= 3]
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    for u, d, pr in urls:
        m = re.search(r"/blog/([a-z0-9-]+)\.html$", u)
        img = f"<image:image><image:loc>{SITE}/img/blog/{m.group(1)}.jpg</image:loc></image:image>" if m and not m.group(1).startswith(("categoria-", "pagina-")) else ""
        sm += f"<url><loc>{u}</loc><lastmod>{d}</lastmod><priority>{pr}</priority>{img}</url>\n"
    sm += "</urlset>\n"
    rss = f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Blog de {BRAND}</title><link>{SITE}/blog/</link><description>Técnicas de venta para comerciales de calle</description><language>es-es</language>\n'
    for p in posts:
        y, m_, d = map(int, p["date"].split("-"))
        pd = datetime.datetime(y, m_, d, 9, 0).strftime("%a, %d %b %Y 09:00:00 +0100")
        rss += f'<item><title>{e(p["title"])}</title><link>{SITE}/blog/{p["slug"]}.html</link><guid>{SITE}/blog/{p["slug"]}.html</guid><pubDate>{pd}</pubDate><description>{e(p["desc"])}</description></item>\n'
    rss += "</channel></rss>\n"
    return sm, rss, f"User-agent: *\nAllow: /\nDisallow: /app/\nDisallow: /admin/\n\nSitemap: {SITE}/sitemap.xml\n"

def legal_pages():
    import legal
    os.makedirs(os.path.join(OUT, "legal"), exist_ok=True)
    for slug, (titulo, cuerpo) in legal.paginas(CFG, TODAY).items():
        out = head(f"{titulo} | {BRAND}", f"{titulo} de {BRAND}, la app para comerciales de calle.", f"legal/{slug}.html", "img/og-home.jpg", "website", (), "../", robots="noindex,follow") + header("../", "")
        out += f'''<main id="contenido"><article><div class="art"><nav class="crumbs" aria-label="Migas de pan"><a href="../index.html">Inicio</a> › {e(titulo)}</nav>
<h1>{e(titulo)}</h1><div class="prose">{cuerpo}<p style="color:var(--mu);font-size:14px">Última actualización: {fdate(TODAY)}</p></div></div></article></main>
'''
        open(os.path.join(OUT, "legal", slug + ".html"), "w", encoding="utf-8").write(out + footer("../", load_posts()))

# ---------- Fechas de última modificación reales (cambian solo si cambia el contenido) ----------
LASTMOD_F = os.path.join(SRC, "lastmod.json")
try:
    LASTMOD = json.load(open(LASTMOD_F))
except Exception:
    LASTMOD = {}
EXTRA_SM = []
def lastmod(path, content):
    import hashlib
    h = hashlib.sha1(re.sub(r"\d{1,2} de [a-z]+ de \d{4}", "", content).encode()).hexdigest()[:12]
    old = LASTMOD.get(path)
    if not old or old[0] != h:
        LASTMOD[path] = [h, TODAY]
    return LASTMOD[path][1]

def SOL_LINKS(rel):
    return "".join(f'<li><a href="{rel}soluciones/{x["slug"]}.html">{e(x["menu"])}</a></li>' for x in sol.SECTORES)

def sol_page(x, kind, posts):
    by = {p["slug"]: p for p in posts}
    url = f'{SITE}/soluciones/{x["slug"]}.html'
    ld = [{"@context": "https://schema.org", "@type": "WebPage", "name": x["title"], "description": x["desc"], "url": url, "inLanguage": "es-ES",
           "isPartOf": {"@id": SITE + "/#web"}, "about": {"@type": "SoftwareApplication", "name": BRAND, "applicationCategory": "BusinessApplication", "url": APP}},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Inicio", "item": SITE + "/"},
              {"@type": "ListItem", "position": 2, "name": "Soluciones", "item": SITE + "/soluciones/"},
              {"@type": "ListItem", "position": 3, "name": x["menu"], "item": url}]},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in x["faq"]]}]
    otros = [y for y in (sol.SECTORES if kind == "sector" else sol.FUNCIONES) if y["slug"] != x["slug"]]
    rel_posts = [by[s] for s in x["blog"] if s in by]
    out = head(x["title"], x["desc"], f'soluciones/{x["slug"]}.html', "img/og-home.jpg", "website", ld, "../") + header("../", "")
    out += f'''<main id="contenido"><article><div class="art">
<nav class="crumbs" aria-label="Migas de pan"><a href="../index.html">Inicio</a> › <a href="index.html">Soluciones</a> › {e(x["menu"])}</nav>
<header><span class="pill">{"Por sector" if kind == "sector" else "Función"}</span><h1>{e(x["h1"])}</h1><p class="lead">{e(x["intro"])}</p>
<div class="ctas" style="margin-top:18px"><a class="btn btn-lime" href="{APP}">Empieza gratis</a><a class="btn btn-ghost" href="../index.html#precios">Ver precios</a></div></header>
<div class="prose">
<h2>El problema de cada día</h2><ul>{"".join(f"<li>{d}</li>" for d in x["dolor"])}</ul>
<h2>Cómo te ayuda Infinite Leads</h2><ul class="checks">{"".join(f"<li>{a}</li>" for a in x["ayuda"])}</ul>
<h2>Así se usa en la calle</h2><ol>{"".join(f"<li>{p}</li>" for p in x["pasos"])}</ol>
<h2>Un consejo de calle</h2><p>{e(x.get("consejo", ""))}</p>
<div class="boxcta"><p><b>Pruébala hoy en tu zona.</b> El plan Gratis no pide tarjeta: elige sector y radio y en dos minutos tienes tu lista de empresas y tu ruta.</p><a class="btn btn-lime" href="{APP}">Probar gratis</a></div>
<h2>Preguntas frecuentes</h2>{"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in x["faq"])}
{"<h2>Para seguir leyendo</h2><ul>" + "".join(f'<li><a href="../blog/{p["slug"]}.html">{e(p["title"])}</a></li>' for p in rel_posts) + "</ul>" if rel_posts else ""}
<h2>{"Otros sectores" if kind == "sector" else "Otras funciones"}</h2><ul>{"".join(f'<li><a href="{y["slug"]}.html">{e(y["menu"])}</a></li>' for y in otros)}</ul>
</div></div></article></main>
'''
    return out + footer("../", posts)

def sol_index(posts):
    T = "Soluciones para comerciales por sector y función | Infinite Leads"
    D = "Infinite Leads para comerciales de telecomunicaciones, energía, seguros, distribución, alarmas y servicios a empresas: buscador, rutas y CRM."
    card = lambda x: f'<a href="{x["slug"]}.html"><b>{e(x["menu"])}</b><span>{e(x["desc"])}</span></a>'
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": T, "description": D, "url": SITE + "/soluciones/", "inLanguage": "es-ES",
           "hasPart": [{"@type": "WebPage", "name": x["menu"], "url": f'{SITE}/soluciones/{x["slug"]}.html'} for x in sol.SECTORES + sol.FUNCIONES]},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Inicio", "item": SITE + "/"}, {"@type": "ListItem", "position": 2, "name": "Soluciones", "item": SITE + "/soluciones/"}]}]
    out = head(T, D, "soluciones/", "img/og-home.jpg", "website", ld, "../") + header("../", "")
    out += f'''<main id="contenido"><section class="sec"><div class="wrap">
<nav class="crumbs" aria-label="Migas de pan"><a href="../index.html">Inicio</a> › Soluciones</nav>
<h1 class="h-l">Infinite Leads para tu sector</h1><p class="lead">La misma app, pensada para cómo vendes tú: encuentra empresas cerca de ti, ordena tu ruta y no pierdas ningún seguimiento.</p>
<h2 style="margin-top:36px">Por sector</h2><div class="vd-g" style="margin-top:20px">{"".join(vende_card(x, x["slug"] + ".html") for x in sol.SECTORES)}{vende_mas()}</div><p class="vd-f">Empresas de España en la búsqueda ampliada de los planes de pago, enero de 2027. Cifras aproximadas.</p>
<h2 style="margin-top:44px">Por función</h2><div class="solgrid">{"".join(card(x) for x in sol.FUNCIONES)}</div>
<div class="ctas" style="margin-top:36px"><a class="btn btn-lime" href="{APP}">Empieza gratis</a><a class="btn btn-line" href="../index.html#precios">Ver precios</a></div>
</div></section></main>
'''
    return out + footer("../", posts)

def sobre_page(posts):
    x = sol.SOBRE
    ld = [{"@context": "https://schema.org", "@type": "AboutPage", "name": x["title"], "description": x["desc"], "url": SITE + "/sobre-nosotros.html", "inLanguage": "es-ES",
           "mainEntity": {"@id": SITE + "/#org"}},
          {"@context": "https://schema.org", "@type": "Person", "@id": SITE + "/sobre-nosotros.html#edu", "name": "Edu Pons", "url": SITE + "/sobre-nosotros.html",
           "jobTitle": "Comercial de telecomunicaciones y energía", "knowsAbout": ["Venta a empresas", "Prospección comercial", "Telecomunicaciones", "Energía"],
           "worksFor": {"@id": SITE + "/#org"}}]
    out = head(x["title"], x["desc"], "sobre-nosotros.html", "img/og-home.jpg", "website", ld, "") + header("", "")
    out += f'''<main id="contenido"><article><div class="art">
<nav class="crumbs" aria-label="Migas de pan"><a href="index.html">Inicio</a> › Sobre nosotros</nav>
<header><h1>{e(x["h1"])}</h1><p class="lead">{e(x["desc"])}</p></header>
<div class="prose">{x["cuerpo"]}</div>
<div class="boxcta endcta"><p><b>Pruébala en tu próxima salida.</b> Es gratis para empezar y funciona en el móvil.</p><div class="ctas"><a class="btn btn-lime" href="{APP}">Empieza gratis</a><a class="btn btn-ghost" href="soluciones/index.html">Ver soluciones por sector</a></div></div>
</div></article></main>
'''
    return out + footer("", posts)

def page404(posts):
    out = head("Página no encontrada | Infinite Leads", "Esta página no existe. Vuelve al inicio de Infinite Leads.", "404.html", "img/og-home.jpg", "website", (), "/", robots="noindex,follow") + header("/", "")
    out += f'''<main id="contenido"><section class="sec"><div class="wrap" style="text-align:center">
<h1 class="h-l">Esta página no existe</h1><p class="lead">Puede que el enlace esté mal escrito o que la página haya cambiado de sitio.</p>
<div class="ctas" style="justify-content:center;margin-top:24px"><a class="btn btn-lime" href="/">Ir al inicio</a><a class="btn btn-line" href="/blog/">Ver el blog</a><a class="btn btn-line" href="{APP}">Abrir la app</a></div>
</div></section></main>
'''
    return out + footer("/", posts)

def llms_txt(posts):
    L = [f"# {BRAND}", "", "> App web para comerciales de calle en España: buscador de empresas por ubicación y sector, rutas optimizadas, CRM con embudo de ventas, importación de clientes que rellena sola los datos que faltan y, próximamente, llamadas con IA que agendan citas.", "",
         "## Producto", f"- [Inicio y funciones]({SITE}/): qué hace la app y para quién es", f"- [Precios]({SITE}/#precios): Gratis, Starter 19,90 €, Pro 39,90 €, Pro + Llamadas IA 79,90 € (próximamente) y Team 149 € al mes con 3 usuarios (39 € por usuario adicional), más IVA",
         f"- [Abrir la app]({APP})", f"- [Sobre nosotros]({SITE}/sobre-nosotros.html)", "", "## Soluciones"]
    L += [f'- [{x["menu"]}]({SITE}/soluciones/{x["slug"]}.html): {x["desc"]}' for x in sol.SECTORES + sol.FUNCIONES]
    L += ["", "## Blog"] + [f'- [{p["title"]}]({SITE}/blog/{p["slug"]}.html): {p["desc"]}' for p in posts]
    return "\n".join(L) + "\n"

def webp_imgs():
    try:
        from PIL import Image
    except Exception:
        return
    d = os.path.join(OUT, "img")
    for f in os.listdir(d):
        if f.startswith("app-") and f.endswith(".jpg"):
            src, dst = os.path.join(d, f), os.path.join(d, f[:-4] + ".webp")
            if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                Image.open(src).save(dst, "WEBP", quality=78, method=6)

def main():
    posts = load_posts()
    for d in ("blog", "img/blog", "fonts"):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    shutil.copy(os.path.join(SRC, "styles.css"), os.path.join(OUT, "styles.css"))
    for sub, dest in (("fonts", "fonts"), ("img", "img")):
        for f in os.listdir(os.path.join(SRC, "assets", sub)):
            shutil.copy(os.path.join(SRC, "assets", sub, f), os.path.join(OUT, dest, f))
    open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(landing(posts))
    pages = max(1, -(-len(posts) // PER_PAGE))
    for old in os.listdir(os.path.join(OUT, "blog")):
        if re.match(r"pagina-\d+\.html$", old):
            os.remove(os.path.join(OUT, "blog", old))
    for n in range(1, pages + 1):
        open(os.path.join(OUT, "blog", page_name(n)), "w", encoding="utf-8").write(blog_index(posts, n, pages))
    malas = [p["slug"] for p in posts if p["cat"] not in CATS]
    if malas:
        sys.exit(f"Categoría no válida en: {malas}. Usa una de: {', '.join(CATS)}")
    for old in os.listdir(os.path.join(OUT, "blog")):
        if old.startswith("categoria-"):
            os.remove(os.path.join(OUT, "blog", old))
    for c in CATS:
        if any(p["cat"] == c for p in posts):
            open(os.path.join(OUT, "blog", f"categoria-{slugify(c)}.html"), "w", encoding="utf-8").write(cat_page(posts, c))
    for p in posts:
        open(os.path.join(OUT, "blog", p["slug"] + ".html"), "w", encoding="utf-8").write(render_post(p, posts))
    legal_pages()
    os.makedirs(os.path.join(OUT, "soluciones"), exist_ok=True)
    extra = {}
    for x in sol.SECTORES:
        extra[f'soluciones/{x["slug"]}.html'] = sol_page(x, "sector", posts)
    for x in sol.FUNCIONES:
        extra[f'soluciones/{x["slug"]}.html'] = sol_page(x, "funcion", posts)
    extra["soluciones/index.html"] = sol_index(posts)
    extra["sobre-nosotros.html"] = sobre_page(posts)
    for path, html_ in extra.items():
        open(os.path.join(OUT, path), "w", encoding="utf-8").write(html_)
    open(os.path.join(OUT, "404.html"), "w", encoding="utf-8").write(page404(posts))
    open(os.path.join(OUT, "llms.txt"), "w", encoding="utf-8").write(llms_txt(posts))
    webp_imgs()
    global EXTRA_SM
    EXTRA_SM = [(SITE + "/" + (path[:-10] if path.endswith("index.html") else path), lastmod(path, html_), "0.8" if "soluciones" in path else "0.6") for path, html_ in extra.items()]
    sm, rss, robots = feeds(posts)
    open(os.path.join(OUT, "sitemap.xml"), "w").write(sm)
    open(os.path.join(OUT, "blog", "feed.xml"), "w").write(rss)
    open(os.path.join(OUT, "robots.txt"), "w").write(robots)
    json.dump(LASTMOD, open(LASTMOD_F, "w"), indent=0)
    open(os.path.join(OUT, "favicon.svg"), "w").write(LOGO.replace('aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"'))
    json.dump([{k: p[k] for k in ("slug", "title", "short", "cat", "kw", "motif", "alt", "date")} for p in posts],
              open(os.path.join(SRC, "posts.json"), "w"), ensure_ascii=False, indent=0)
    missing = [p["slug"] for p in posts if not os.path.exists(os.path.join(OUT, "img", "blog", p["slug"] + ".jpg"))]
    demo_app()
    print("OK", len(posts), "artículos,", pages, "páginas de blog ->", OUT, "| portadas que faltan:", missing or "ninguna")

def demo_app():
    """demo/app.html: la misma app de los clientes, con usuarios ficticios y sin tocar las cuentas reales."""
    a = open(os.path.join(OUT, "app/index.html"), encoding="utf-8").read(); q = "\n".join(open(os.path.join(OUT, "app", x), encoding="utf-8").read() for x in ("equipo.js", "asistente.js")); c = open(os.path.join(OUT, "app/cuenta.js"), encoding="utf-8").read()
    sql = open(os.path.join(OUT, "supabase/schema.sql"), encoding="utf-8").read()
    b = re.search(r"insert into public\.planes \(([^)]*)\) values\n(.*?)\non conflict", sql, re.S); cols = b.group(1).split(",")
    cupo = lambda col: {k: int(v) for k, v in re.findall(r"when '(\w+)' then (\d+)", re.search(r"set " + col + r" = case id(.*?)end", sql, re.S).group(1))}
    planes = []
    for fila in re.findall(r"\((.*?)\)", b.group(2)):
        v = [None if x == "null" else x == "true" if x in ("true", "false") else x[1:-1] if x[0] == "'" else float(x) if "." in x else int(x) for x in fila.split(",")]
        d = dict(zip(cols, v)); d.update({c: cupo(c).get(d["id"], 0) for c in ("completar_mes", "asistente_mes", "visitas_mes")}); d["stripe_price_id"] = "demo"; planes.append(d)
    planes.sort(key=lambda d: d["precio_mes"])
    def cambia(t, x, y):
        if t.count(x) != 1: raise SystemExit("demo: ha cambiado la app y no encuentro: " + x[:60])
        return t.replace(x, y)
    a = cambia(a, '<link rel="manifest" href="manifest.webmanifest">', '<script>window.IL_DEMO_PLANES=' + json.dumps(planes, ensure_ascii=False) + '</script>\n<script src="datos.js"></script>\n<script src="ia.js"></script>\n<script src="servidor.js"></script>')
    a = a.replace('href="icon-192.png"', 'href="../app/icon-192.png"').replace('href="apple-touch-icon.png"', 'href="../app/apple-touch-icon.png"')
    a = cambia(a, "navigator.serviceWorker.register('sw.js').catch(() => {});", "")
    a = cambia(a, "fetch('zonas.json')", "fetch('../app/zonas.json')")
    a = cambia(a, "window.addEventListener('hashchange', route);", "window.addEventListener('hashchange', route);\nwindow.ilDemoPos = p => setPos(...p);")
    a = cambia(a, '<script src="config.js"></script>\n<script src="equipo.js"></script>\n<script src="asistente.js"></script>\n<script src="cuenta.js"></script>',
               "<script>\n" + q + "\n</script>\n<script>\n" + c + "\n</script>\n<script>{const u = IL_DEMO_DATOS.U[JSON.parse(window.localStorage.getItem('ildemo:sesion'))]; if (u) ilDemoPos(u.pos);}</script>")
    ini = a.index("<script>\n{")
    cuerpo = re.sub(r"(?<!window\.)\blocalStorage\b", "demoLS", a[ini:]); cuerpo = re.sub(r"\bsessionStorage\b", "demoSS", cuerpo)
    open(os.path.join(OUT, "demo/app.html"), "w", encoding="utf-8").write(a[:ini] + cuerpo)

if __name__ == "__main__":
    main()
