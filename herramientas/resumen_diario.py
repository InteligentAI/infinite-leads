#!/usr/bin/env python3
"""Resumen diario de Edu Pons: lee la copia del panel y crea el correo HTML y el PDF.
Uso: python3 resumen_diario.py <archivo_db_get> <carpeta_salida>
Imprime un JSON con subject, html, pdf, sha256 y avisos."""
import sys, json, os, re, hashlib, html as H
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo

MAD = ZoneInfo("Europe/Madrid")
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]


def load(path):
    raw = open(path, encoding="utf-8").read()
    cands = []
    for line in raw.splitlines():
        i = line.find("{")
        if i < 0:
            continue
        try:
            cands.append(json.loads(line[i:]))
        except Exception:
            pass
    if not cands:
        try:
            cands.append(json.loads(raw[raw.find("{"):]))
        except Exception:
            pass

    def find(o):
        if isinstance(o, dict):
            if "json" in o and isinstance(o["json"], str):
                return o
            for v in o.values():
                r = find(v)
                if r:
                    return r
        return None

    for c in cands:
        d = find(c)
        if d:
            return d, json.loads(d["json"])
    raise SystemExit("No encuentro la copia del resumen en " + path)


def fdia(d):
    return f"{DIAS[d.weekday()]} {d.day} de {MESES[d.month - 1]}"


def clean(s):
    # PDF con fuentes estándar: quitamos emojis y símbolos fuera de Latin-1 (salvo €)
    return "".join(ch for ch in str(s or "") if ch == "€" or ord(ch) < 256).strip()


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    meta, data = load(src)
    hoy = datetime.now(MAD).date()
    T = hoy.isoformat()
    gen = meta.get("gen", "")
    try:
        gen_dt = datetime.fromisoformat(gen.replace("Z", "+00:00")).astimezone(MAD)
        gen_txt = gen_dt.strftime("%d/%m/%Y a las %H:%M")
    except Exception:
        gen_dt, gen_txt = None, "fecha desconocida"
    viejo = (gen_dt is None) or (gen_dt.date() < hoy - timedelta(days=1))

    items = [x for x in data.get("items", []) if not x.get("ok")]
    de_hoy = [x for x in items if x["d"] == T]
    atras = [x for x in items if x["d"] < T]
    for x in atras:
        x["od"] = True
    pend = atras + de_hoy

    con_hora = sorted([x for x in pend if x.get("h") and x["h"] != "Todo el día"], key=lambda x: x["h"])
    todo_dia = [x for x in pend if x.get("h") == "Todo el día"]
    sin_hora = [x for x in pend if not x.get("h")]
    llamadas = [x for x in sin_hora if x["tipo"] == "Llamada"]
    renov_it = [x for x in sin_hora if x["tipo"] == "Renovación"]
    tareas = [x for x in sin_hora if x["tipo"] not in ("Llamada", "Renovación")]
    ren = data.get("ren", [])
    plan = (data.get("plan") or {}).get(T) or {}
    prox = {}
    for x in items:
        if T < x["d"] <= (hoy + timedelta(days=7)).isoformat():
            prox.setdefault(x["d"], []).append(x)


    pl2 = lambda n, a, b: f"{n} {a if n == 1 else b}"
    pl = pl2
    # ---------- renovaciones: atrasadas, de hoy y aplazadas ----------
    ren_atr, ren_hoy, ren_apl = [], [], []
    for r in ren:
        if r.get("az"):
            ren_apl.append(r)
        elif r.get("k") == "vencido" or (r.get("de") and r["de"] < T):
            ren_atr.append(r)
        else:
            ren_hoy.append(r)

    def ren_dias(r):
        try:
            if r.get("k") == "vencido" and r.get("dias") is not None:
                return -int(r["dias"])
            return (hoy - date.fromisoformat(r["de"])).days
        except Exception:
            return 0
    ren_atr.sort(key=lambda r: -ren_dias(r))
    ren_apl.sort(key=lambda r: r.get("az", ""))
    if not ren and renov_it:  # copia antigua del panel
        ren_hoy = [{"c": x["t"].replace("Renovación: ", ""), "e": x.get("s", ""), "st": "", "w": ""} for x in renov_it]

    def rtag(r):
        if r in ren_apl:
            try:
                dd = date.fromisoformat(r["az"])
                return f"Aplazada al {DIAS[dd.weekday()][:3]} {dd.day}"
            except Exception:
                return "Aplazada"
        if r in ren_atr:
            n = ren_dias(r)
            return "Vencida hace " + pl(n, "día", "días") if r.get("k") == "vencido" else ("Pendiente desde hace " + pl(n, "día", "días") if n > 0 else "Pendiente")
        return "Empieza hoy"

    # ---------- tareas agrupadas por cliente ----------
    grupos = {}
    for x in tareas:
        t = x["t"]
        if x["tipo"] == "Gestión de clientes" and " · " in t:
            cli, que = t.split(" · ", 1)
        elif t.startswith("Retomar: "):
            cli, que = t[9:], "Retomar oferta" + ((" · " + x["s"].split(" · ", 2)[-1]) if x.get("s") else "")
        else:
            cli, que = t, x.get("s", "") if x.get("s") != x["tipo"] else ""
        g = grupos.setdefault(cli, {"cli": cli, "tipo": x["tipo"], "que": [], "atr": False, "tel": x.get("tel", "")})
        if que:
            g["que"].append(que)
        g["atr"] = g["atr"] or bool(x.get("od"))
    grupos = sorted(grupos.values(), key=lambda g: (not g["atr"], g["tipo"], g["cli"].lower()))
    llamadas.sort(key=lambda x: not x.get("od"))

    n_ll = len(llamadas) + len([x for x in con_hora if x["tipo"] == "Llamada"])
    n_ren = len(ren_atr) + len(ren_hoy)
    n_ta = len(tareas) + len(todo_dia) + len([x for x in con_hora if x["tipo"] != "Llamada"])
    n_atr = len([x for x in pend if x.get("od")]) + len(ren_atr)
    pl2 = lambda n, a, b: f"{n} {a if n == 1 else b}"
    subject = (f"Resumen del día · {fdia(hoy)} · {pl2(n_ll, 'llamada', 'llamadas')}, {pl2(n_ta, 'tarea', 'tareas')}, "
               f"{pl2(n_ren, 'renovación', 'renovaciones')}" + (f" · {n_atr} atrasadas" if n_atr else ""))

    # ---------------- HTML (todo con estilos en línea: Gmail borra <style> y clases) ----------------
    e = H.escape
    C = {"nav": "#0f2747", "acc": "#0ea5e9", "mu": "#64748b", "bd": "#e8edf3", "red": "#b42318", "ink": "#0f172a"}
    F = "font-family:Helvetica,Arial,sans-serif;"

    def pill(txt, fg, bg):
        return (f'<span style="{F}display:inline-block;font-size:11px;font-weight:700;color:{fg};background:{bg};'
                f'border-radius:10px;padding:2px 8px;margin:0 4px 3px 0;white-space:nowrap">{e(txt)}</span>')

    def item(izq, tit, sub="", tel="", tags="", izq_color=None):
        izq_html = (f'<td width="64" valign="top" style="{F}padding:10px 8px 10px 0;font-size:13px;font-weight:700;'
                    f'color:{izq_color or C["nav"]};white-space:nowrap">{e(izq)}</td>') if izq is not None else ""
        tel_html = (f'<div style="{F}font-size:14px;font-weight:700;color:{C["acc"]};margin-top:3px">&#128222; {e(tel)}</div>') if tel else ""
        sub_html = f'<div style="{F}font-size:13px;color:{C["mu"]};line-height:1.4;margin-top:2px">{e(sub)}</div>' if sub else ""
        return (f'<tr>{izq_html}<td valign="top" style="{F}padding:10px 0;border-bottom:1px solid {C["bd"]}">'
                f'{tags}<div style="{F}font-size:15px;font-weight:700;color:{C["ink"]};line-height:1.35">{e(tit)}</div>{sub_html}{tel_html}</td></tr>')

    def lista(filas, vacio, tope=12):
        if not filas:
            return f'<p style="{F}margin:6px 0 2px;font-size:14px;color:{C["mu"]}">{e(vacio)}</p>'
        mas = (f'<p style="{F}margin:10px 0 0;font-size:13px;color:{C["mu"]}">+ {len(filas) - tope} más en el PDF adjunto</p>'
               if len(filas) > tope else "")
        return ('<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">' + "".join(filas[:tope]) + "</table>" + mas)

    def sub_titulo(txt, color):
        return f'<div style="{F}font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:{color};margin:14px 0 0">{e(txt)}</div>'

    def seccion(icono, titulo, n, color, cuerpo):
        cnt = (f' <span style="{F}font-size:13px;font-weight:700;color:#fff;background:{color};border-radius:10px;'
               f'padding:1px 8px;vertical-align:2px">{n}</span>') if n is not None else ""
        return (f'<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" '
                f'style="background:#ffffff;border-radius:12px;border-top:4px solid {color}"><tr><td style="padding:14px 16px 12px">'
                f'<div style="{F}font-size:17px;font-weight:700;color:{C["nav"]}">{icono}&nbsp; {e(titulo)}{cnt}</div>'
                f'{cuerpo}</td></tr></table></td></tr>')

    def kpi(n, l, c):
        return (f'<td width="25%" align="center" valign="top" style="padding:0 3px"><div style="background:#ffffff;border-radius:10px;'
                f'border-bottom:3px solid {c};padding:10px 2px 8px"><div style="{F}font-size:26px;font-weight:700;color:{c};line-height:1">{n}</div>'
                f'<div style="{F}font-size:11px;color:{C["mu"]};margin-top:4px">{e(l)}</div></div></td>')

    ATR = pill("Atrasada", "#ffffff", C["red"])
    partes = []
    partes.append(
        f'<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" '
        f'style="background:{C["nav"]};border-radius:14px"><tr><td style="padding:22px 20px 20px">'
        f'<div style="{F}font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#93c5fd">Resumen diario'
        f'{e(" · Semana " + plan["sem"]) if plan.get("sem") else ""}</div>'
        f'<div style="{F}font-size:26px;font-weight:700;color:#ffffff;margin:6px 0 2px">Buenos días, Edu</div>'
        f'<div style="{F}font-size:15px;color:#cbd5e1">{e(fdia(hoy).capitalize())}</div>'
        f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:16px"><tr>'
        + kpi(n_ll, "Llamadas", "#2563eb") + kpi(n_ta, "Tareas y citas", "#db2777") + kpi(n_ren, "Renovaciones", "#ea580c")
        + kpi(n_atr, "Atrasadas", C["red"]) + '</tr></table></td></tr></table></td></tr>')
    avisos = []
    if viejo:
        avisos.append(f"Los datos son del {gen_txt}. Abre el panel para que el resumen de mañana esté al día.")
    if ren_atr:
        avisos.append(f"Tienes {pl2(len(ren_atr), 'renovación atrasada', 'renovaciones atrasadas')}: empieza por ahí.")
    if avisos:
        partes.append(f'<tr><td style="padding:0 0 14px"><div style="{F}background:#fff4ed;border:1px solid #fdba74;border-radius:12px;'
                      f'padding:12px 14px;font-size:14px;line-height:1.45;color:#9a3412">' + "<br>".join("&#9888;&#65039; " + e(a) for a in avisos) + "</div></td></tr>")

    # Renovaciones primero: es lo que no se puede perder
    rc = ""
    if ren_atr:
        rc += sub_titulo(f"Atrasadas ({len(ren_atr)})", C["red"]) + lista(
            [item(None, r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("st"), r.get("w")])), "",
                  pill(rtag(r), "#ffffff", C["red"])) for r in ren_atr], "", 15)
    if ren_hoy:
        rc += sub_titulo(f"Empiezan hoy ({len(ren_hoy)})", "#ea580c") + lista(
            [item(None, r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("st"), r.get("w")])), "",
                  pill(rtag(r), "#9a3412", "#ffedd5")) for r in ren_hoy], "", 15)
    if ren_apl:
        rc += sub_titulo(f"Aplazadas ({len(ren_apl)})", C["mu"]) + lista(
            [item(None, r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("st"), r.get("w")])), "",
                  pill(rtag(r), "#334155", "#e2e8f0")) for r in ren_apl], "", 8)
    partes.append(seccion("&#128260;", "Renovaciones", n_ren, "#ea580c", rc or lista([], "Ninguna renovación pendiente. Todo al día.")))

    if plan.get("b"):
        partes.append(seccion("&#128467;&#65039;", "Plan del día" + (" · " + plan["tit"] if plan.get("tit") else ""), None, "#6366f1",
                              lista([item(f'{b["a"]}', b["t"], (b["a"] + "–" + b["b"]) + (" · " + b["n"] if b.get("n") else "")) for b in plan["b"]], "", 40)))
    ag = ([item(x["h"], x["t"], " · ".join(filter(None, [("hasta " + x["he"]) if x.get("he") else "", x["tipo"], x.get("s") if x.get("s") != x["tipo"] else ""])),
                x.get("tel", ""), ATR if x.get("od") else "") for x in con_hora]
          + [item("Todo el día", x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), "", ATR if x.get("od") else "") for x in todo_dia])
    partes.append(seccion("&#128197;", "Agenda de hoy", len(ag), "#0b8043", lista(ag, "No hay citas con hora para hoy.", 40)))
    partes.append(seccion("&#128222;", "Llamadas pendientes", len(llamadas), "#2563eb", lista(
        [item(None, x["t"].replace("Llamar a ", ""), x.get("s", ""), x.get("tel", ""), ATR if x.get("od") else "") for x in llamadas],
        "Ninguna llamada pendiente.", 12)))
    partes.append(seccion("&#9989;", "Tareas pendientes", len(tareas), "#db2777", lista(
        [item(None, g["cli"], " · ".join(g["que"]) if g["que"] else g["tipo"], g["tel"],
              (ATR if g["atr"] else "") + pill(g["tipo"], "#831843", "#fce7f3")) for g in grupos],
        "Ninguna tarea pendiente.", 12)))
    if prox:
        filas = []
        for dd_s in sorted(prox):
            dd = date.fromisoformat(dd_s)
            l = prox[dd_s]
            filas.append(item(f"{DIAS[dd.weekday()][:3]} {dd.day}", pl2(len(l), "pendiente", "pendientes"),
                              ", ".join(x["t"] for x in l[:3]) + ("…" if len(l) > 3 else "")))
        partes.append(seccion("&#128198;", "Próximos 7 días", None, C["mu"], lista(filas, "", 10)))
    partes.append(f'<tr><td style="{F}padding:4px 8px 0;font-size:12px;line-height:1.5;color:{C["mu"]};text-align:center">'
                  f'Datos del panel «Comisiones — Edu Pons» del {e(gen_txt)}.<br>La lista completa va en el PDF adjunto.</td></tr>')
    html = ('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
            f'<body style="margin:0;padding:0;background:#eef2f7"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eef2f7">'
            '<tr><td align="center" style="padding:12px 8px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px">'
            + "".join(partes) + "</table></td></tr></table></body></html>")
    hpath = os.path.join(out, "correo.html")
    open(hpath, "w", encoding="utf-8").write(html)

    # ---------------- PDF ----------------
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether

    NAV, MU, BD = colors.HexColor(C["nav"]), colors.HexColor(C["mu"]), colors.HexColor(C["bd"])
    st = {
        "t": ParagraphStyle("t", fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=colors.white),
        "s": ParagraphStyle("s", fontName="Helvetica", fontSize=11, leading=14, textColor=colors.HexColor("#cbd5e1")),
        "h": ParagraphStyle("h", fontName="Helvetica-Bold", fontSize=13, leading=16, textColor=NAV),
        "c": ParagraphStyle("c", fontName="Helvetica", fontSize=9.5, leading=12, textColor=colors.HexColor("#0f172a")),
        "cb": ParagraphStyle("cb", fontName="Helvetica-Bold", fontSize=9.5, leading=12, textColor=NAV),
        "m": ParagraphStyle("m", fontName="Helvetica", fontSize=9, leading=11.5, textColor=MU),
        "k": ParagraphStyle("k", fontName="Helvetica-Bold", fontSize=18, leading=20, alignment=1, textColor=NAV),
        "kl": ParagraphStyle("kl", fontName="Helvetica", fontSize=8.5, leading=10, alignment=1, textColor=MU),
    }
    P = lambda t, s="c": Paragraph(H.escape(clean(t)).replace("\n", "<br/>"), st[s])
    W = A4[0] - 30 * mm
    story = []
    head = Table([[P("Resumen del día", "t")], [P(fdia(hoy).capitalize() + (("  ·  Semana " + plan["sem"]) if plan.get("sem") else ""), "s")]], colWidths=[W])
    head.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), NAV), ("LEFTPADDING", (0, 0), (-1, -1), 12), ("TOPPADDING", (0, 0), (0, 0), 12), ("BOTTOMPADDING", (0, -1), (-1, -1), 12)]))
    story += [head, Spacer(1, 8)]
    kp = Table([[P(str(n_ll), "k"), P(str(n_ta), "k"), P(str(n_ren), "k"), P(str(n_atr), "k")],
                [P("Llamadas", "kl"), P("Tareas y citas", "kl"), P("Renovaciones", "kl"), P("Atrasadas", "kl")]], colWidths=[W / 4] * 4)
    kp.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")), ("LINEABOVE", (0, 0), (0, 0), 3, colors.HexColor("#2563eb")),
                            ("LINEABOVE", (1, 0), (1, 0), 3, colors.HexColor("#db2777")), ("LINEABOVE", (2, 0), (2, 0), 3, colors.HexColor("#ea580c")),
                            ("LINEABOVE", (3, 0), (3, 0), 3, colors.HexColor(C["red"])), ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, -1), (-1, -1), 6)]))
    story.append(kp)
    if viejo:
        story += [Spacer(1, 6), P(f"Aviso: los datos son del {gen_txt}. Abre el panel para que el resumen esté al día.", "m")]

    def bloque(titulo, filas, vacio, anchos=(22 * mm, None, 28 * mm), color="#0f2747"):
        cab = Table([[Paragraph(H.escape(clean(titulo)), st["h"])]], colWidths=[W])
        cab.setStyle(TableStyle([("LINEBEFORE", (0, 0), (0, 0), 3, colors.HexColor(color)), ("LEFTPADDING", (0, 0), (-1, -1), 7),
                                 ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
        cab = [Spacer(1, 10), cab, Spacer(1, 3)]
        if not filas:
            story.append(KeepTogether(cab + [P(vacio, "m")]))
            return
        aw = [anchos[0], W - anchos[0] - anchos[2], anchos[2]]
        rows = []
        for izq, tit, sub, tel, atr in filas:
            txt = ("<font color='#b42318'><b>Atrasada · </b></font>" if atr else "") + "<b>" + H.escape(clean(tit)) + "</b>" + (("<br/><font color='#64748b' size='8.5'>" + H.escape(clean(sub)).replace("\n", "<br/>") + "</font>") if clean(sub) else "")
            rows.append([P(izq, "cb"), Paragraph(txt, st["c"]), P(tel, "cb")])
        def tb(rr):
            t = Table(rr, colWidths=aw)
            t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.5, BD), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5), ("LEFTPADDING", (0, 0), (-1, -1), 3)]))
            return t
        if len(rows) < 12:
            story.append(KeepTogether(cab + [tb(rows)]))
        else:
            story.append(KeepTogether(cab + [tb(rows[:3])]))
            story.append(tb(rows[3:]))

    def ren_rows(lista_r):
        return [(rtag(r).replace("Pendiente desde hace", "Hace").replace("Vencida hace", "Vencida\n").replace("Aplazada al", "Aplazada\n"),
                 r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("st"), r.get("w")])), "", False) for r in lista_r]
    RW = (26 * mm, None, 4 * mm)
    if not (ren_atr or ren_hoy or ren_apl):
        bloque("Renovaciones (0)", [], "Ninguna renovación pendiente. Todo al día.")
    if ren_atr:
        bloque(f"Renovaciones atrasadas ({len(ren_atr)})", ren_rows(ren_atr), "", RW, "#b42318")
    if ren_hoy:
        bloque(f"Renovaciones que empiezan hoy ({len(ren_hoy)})", ren_rows(ren_hoy), "", RW, "#ea580c")
    if ren_apl:
        bloque(f"Renovaciones aplazadas ({len(ren_apl)})", ren_rows(ren_apl), "", RW, "#64748b")
    if plan.get("b"):
        bloque("Plan del día" + ((" · " + plan["tit"]) if plan.get("tit") else ""), [(f'{b["a"]}-{b["b"]}', b["t"], b.get("n", ""), "", False) for b in plan["b"]], "", color="#6366f1")
    bloque("Agenda de hoy", [(x["h"] + (("-" + x["he"]) if x.get("he") else ""), x["t"], " · ".join(filter(None, [x["tipo"], x.get("s") if x.get("s") != x["tipo"] else ""])), x.get("tel", ""), x.get("od")) for x in con_hora]
           + [("Todo el día", x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), "", x.get("od")) for x in todo_dia], "No hay citas con hora para hoy.", color="#0b8043")
    bloque(f"Llamadas pendientes ({len(llamadas)})", [(str(i + 1), x["t"].replace("Llamar a ", ""), x.get("s", ""), x.get("tel", ""), x.get("od")) for i, x in enumerate(llamadas)], "Ninguna llamada pendiente.", (8 * mm, None, 28 * mm), "#2563eb")
    bloque(f"Tareas pendientes ({len(tareas)}) · por cliente", [(g["tipo"].replace("Gestión de clientes", "Gestión").replace("Retomar oferta", "Retomar").replace("Asuntos personales", "Personal"), g["cli"],
            "\n".join("- " + q for q in g["que"]), g["tel"], g["atr"]) for g in grupos], "Ninguna tarea pendiente.", color="#db2777")
    if prox:
        f2 = []
        for d in sorted(prox):
            dd = date.fromisoformat(d)
            l = prox[d]
            f2.append((f"{DIAS[dd.weekday()][:3]} {dd.day}", pl2(len(l), "pendiente", "pendientes"), ", ".join(x["t"] for x in l[:6]) + ("..." if len(l) > 6 else ""), "", False))
        bloque("Próximos 7 días", f2, "", color="#64748b")

    def pie(c, doc):
        c.saveState()
        c.setFont("Helvetica", 8)
        c.setFillColor(MU)
        c.drawString(15 * mm, 10 * mm, clean(f"Panel Comisiones - Edu Pons · datos del {gen_txt}"))
        c.drawRightString(A4[0] - 15 * mm, 10 * mm, f"Página {doc.page}")
        c.restoreState()

    pdf = os.path.join(out, f"Resumen del dia {hoy.strftime('%Y-%m-%d')}.pdf")
    SimpleDocTemplate(pdf, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm, topMargin=14 * mm, bottomMargin=16 * mm,
                      title=f"Resumen del día {hoy.isoformat()}", author="Edu Pons").build(story, onFirstPage=pie, onLaterPages=pie)
    sha = hashlib.sha256(open(pdf, "rb").read()).hexdigest()
    print(json.dumps({"subject": subject, "html": hpath, "pdf": pdf, "pdf_name": os.path.basename(pdf), "sha256": sha,
                      "datos_de": gen_txt, "datos_viejos": viejo, "llamadas": n_ll, "tareas": n_ta, "renovaciones": n_ren}, ensure_ascii=False))


if __name__ == "__main__":
    main()
