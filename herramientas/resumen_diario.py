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

    n_ll = len(llamadas) + len([x for x in con_hora if x["tipo"] == "Llamada"])
    n_ren = max(len(renov_it), len(ren))
    n_ta = len(tareas) + len(todo_dia) + len([x for x in con_hora if x["tipo"] != "Llamada"])
    n_atr = len([x for x in pend if x.get("od")])
    pl = lambda n, a, b: f"{n} {a if n == 1 else b}"
    subject = f"Resumen del día · {fdia(hoy)} · {pl(n_ll, 'llamada', 'llamadas')}, {pl(n_ta, 'tarea', 'tareas')}, {pl(n_ren, 'renovación', 'renovaciones')}"

    # ---------------- HTML ----------------
    e = H.escape
    C = {"nav": "#0f2747", "acc": "#0ea5e9", "mu": "#64748b", "bd": "#e2e8f0", "red": "#b42318"}

    def sec(titulo, color, cuerpo):
        return (f'<tr><td style="padding:18px 22px 4px"><div style="font:700 16px/1.3 Arial,sans-serif;color:{C["nav"]};'
                f'border-left:4px solid {color};padding-left:10px">{titulo}</div></td></tr>'
                f'<tr><td style="padding:6px 22px 6px">{cuerpo}</td></tr>')

    def fila(izq, tit, sub, tel="", atr=False):
        t = (f'<a href="tel:{e(re.sub(r"[^0-9+]", "", tel))}" style="color:{C["acc"]};text-decoration:none;white-space:nowrap">{e(tel)}</a>' if tel else "")
        return (f'<tr><td style="padding:8px 10px 8px 0;border-bottom:1px solid {C["bd"]};vertical-align:top;width:72px;'
                f'font:700 13px Arial,sans-serif;color:{C["nav"]}">{e(izq)}</td>'
                f'<td style="padding:8px 0;border-bottom:1px solid {C["bd"]};font:14px/1.4 Arial,sans-serif;color:#0f172a">'
                f'{"<span style=\"color:" + C["red"] + ";font-weight:700\">Atrasada · </span>" if atr else ""}<b>{e(tit)}</b>'
                f'{"<br><span style=\"color:" + C["mu"] + ";font-size:13px\">" + e(sub) + "</span>" if sub else ""}</td>'
                f'<td style="padding:8px 0 8px 8px;border-bottom:1px solid {C["bd"]};text-align:right;vertical-align:top;font:13px Arial,sans-serif">{t}</td></tr>')

    def tabla(filas, vacio, tope=15):
        if not filas:
            return f'<p style="margin:4px 0;font:14px Arial,sans-serif;color:{C["mu"]}">{vacio}</p>'
        mas = (f'<p style="margin:8px 0 0;font:13px Arial,sans-serif;color:{C["mu"]}">… y {len(filas) - tope} más en el PDF adjunto.</p>' if len(filas) > tope else "")
        return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' + "".join(filas[:tope]) + "</table>" + mas

    kpi = lambda n, l, c: (f'<td align="center" style="padding:10px 4px;background:#f8fafc;border-radius:10px;border-top:3px solid {c}">'
                           f'<div style="font:800 24px Arial,sans-serif;color:{C["nav"]}">{n}</div>'
                           f'<div style="font:12px Arial,sans-serif;color:{C["mu"]}">{l}</div></td>')
    partes = []
    partes.append(f'<tr><td style="background:{C["nav"]};padding:22px;border-radius:14px 14px 0 0">'
                  f'<div style="font:13px Arial,sans-serif;color:#cbd5e1">Resumen diario · {e(plan.get("sem") and "Semana " + plan["sem"] or "")}</div>'
                  f'<div style="font:800 24px/1.2 Arial,sans-serif;color:#fff;margin-top:4px">Buenos días, Edu</div>'
                  f'<div style="font:15px Arial,sans-serif;color:#e2e8f0;margin-top:4px;text-transform:capitalize">{e(fdia(hoy))}</div></td></tr>')
    partes.append('<tr><td style="padding:16px 22px 0"><table role="presentation" width="100%" cellspacing="6" cellpadding="0"><tr>'
                  + kpi(n_ll, "Llamadas", "#2563eb") + kpi(n_ta, "Tareas y citas", "#db2777") + kpi(n_ren, "Renovaciones", "#ea580c")
                  + kpi(n_atr, "Atrasadas", C["red"]) + "</tr></table></td></tr>")
    if viejo:
        partes.append(f'<tr><td style="padding:12px 22px 0"><div style="background:#fff7ed;border:1px solid #fdba74;border-radius:10px;padding:10px;font:13px Arial,sans-serif;color:#9a3412">'
                      f'Los datos son del {e(gen_txt)}. Abre el panel para que el resumen de mañana esté al día.</div></td></tr>')
    if plan.get("b"):
        partes.append(sec("Plan del día" + (" · " + e(plan.get("tit", "")) if plan.get("tit") else ""), "#6366f1",
                          tabla([fila(f'{b["a"]}–{b["b"]}', b["t"], b.get("n", "")) for b in plan["b"]], "", 40)))
    partes.append(sec("Agenda del día", "#0b8043", tabla(
        [fila(x["h"] + (("–" + x["he"]) if x.get("he") else ""), x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), x.get("tel", ""), x.get("od")) for x in con_hora]
        + [fila("Todo el día", x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), "", x.get("od")) for x in todo_dia],
        "No hay citas con hora para hoy.", 40)))
    partes.append(sec(f"Llamadas pendientes ({len(llamadas)})", "#2563eb", tabla(
        [fila("Llamar", x["t"].replace("Llamar a ", ""), x.get("s", ""), x.get("tel", ""), x.get("od")) for x in llamadas], "Ninguna llamada pendiente.")))
    if ren:
        rcuerpo = tabla([fila(r.get("st", ""), r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("w")]))) for r in ren], "")
    else:
        rcuerpo = tabla([fila("Renovar", x["t"].replace("Renovación: ", ""), x.get("s", ""), "", x.get("od")) for x in renov_it], "Ninguna renovación para hoy.")
    partes.append(sec(f"Renovaciones que tocan ({n_ren})", "#ea580c", rcuerpo))
    partes.append(sec(f"Tareas pendientes ({len(tareas)})", "#db2777", tabla(
        [fila(x["tipo"].split(" ")[0], x["t"], x.get("s", ""), x.get("tel", ""), x.get("od")) for x in tareas], "Ninguna tarea pendiente.")))
    if prox:
        filas = []
        for d in sorted(prox):
            dd = date.fromisoformat(d)
            l = prox[d]
            filas.append(fila(f"{DIAS[dd.weekday()][:3]} {dd.day}", f"{len(l)} pendiente" + ("s" if len(l) > 1 else ""),
                              ", ".join(x["t"] for x in l[:4]) + ("…" if len(l) > 4 else "")))
        partes.append(sec("Próximos 7 días", C["mu"], tabla(filas, "")))
    partes.append(f'<tr><td style="padding:18px 22px 22px;font:12px Arial,sans-serif;color:{C["mu"]}">Datos del panel «Comisiones — Edu Pons» actualizados el {e(gen_txt)}. '
                  f'El mismo resumen va en el PDF adjunto.</td></tr>')
    html = ('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
            f'<body style="margin:0;background:#eef2f7"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f7"><tr><td align="center" style="padding:16px 8px">'
            f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fff;border-radius:14px">'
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
        "h": ParagraphStyle("h", fontName="Helvetica-Bold", fontSize=13, leading=16, textColor=NAV, spaceBefore=12, spaceAfter=4),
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

    def bloque(titulo, filas, vacio, anchos=(22 * mm, None, 28 * mm)):
        cab = Paragraph(H.escape(clean(titulo)), st["h"])
        if not filas:
            story.append(KeepTogether([cab, P(vacio, "m")]))
            return
        aw = [anchos[0], W - anchos[0] - anchos[2], anchos[2]]
        rows = []
        for izq, tit, sub, tel, atr in filas:
            txt = ("<font color='#b42318'><b>Atrasada · </b></font>" if atr else "") + "<b>" + H.escape(clean(tit)) + "</b>" + (("<br/><font color='#64748b' size='8.5'>" + H.escape(clean(sub)) + "</font>") if clean(sub) else "")
            rows.append([P(izq, "cb"), Paragraph(txt, st["c"]), P(tel, "c")])
        t = Table(rows, colWidths=aw, repeatRows=0)
        t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.5, BD), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5), ("LEFTPADDING", (0, 0), (-1, -1), 3)]))
        story.append(KeepTogether([cab, t]) if len(rows) < 12 else cab)
        if len(rows) >= 12:
            story.append(t)

    if plan.get("b"):
        bloque("Plan del día" + ((" · " + plan["tit"]) if plan.get("tit") else ""), [(f'{b["a"]}-{b["b"]}', b["t"], b.get("n", ""), "", False) for b in plan["b"]], "")
    bloque("Agenda del día", [(x["h"] + (("-" + x["he"]) if x.get("he") else ""), x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), x.get("tel", ""), x.get("od")) for x in con_hora]
           + [("Todo el día", x["t"], " · ".join(filter(None, [x["tipo"], x.get("s")])), "", x.get("od")) for x in todo_dia], "No hay citas con hora para hoy.")
    bloque(f"Llamadas pendientes ({len(llamadas)})", [("Llamar", x["t"].replace("Llamar a ", ""), x.get("s", ""), x.get("tel", ""), x.get("od")) for x in llamadas], "Ninguna llamada pendiente.")
    if ren:
        bloque(f"Renovaciones que tocan ({n_ren})", [(r.get("st", ""), r.get("c", ""), " · ".join(filter(None, [r.get("e"), r.get("w")])), "", False) for r in ren], "", (32 * mm, None, 12 * mm))
    else:
        bloque(f"Renovaciones que tocan ({n_ren})", [("Renovar", x["t"].replace("Renovación: ", ""), x.get("s", ""), "", x.get("od")) for x in renov_it], "Ninguna renovación para hoy.")
    bloque(f"Tareas pendientes ({len(tareas)})", [(x["tipo"].split(" ")[0], x["t"], x.get("s", ""), x.get("tel", ""), x.get("od")) for x in tareas], "Ninguna tarea pendiente.")
    if prox:
        f2 = []
        for d in sorted(prox):
            dd = date.fromisoformat(d)
            l = prox[d]
            f2.append((f"{DIAS[dd.weekday()][:3]} {dd.day}", f"{len(l)} pendiente" + ("s" if len(l) > 1 else ""), ", ".join(x["t"] for x in l[:4]) + ("..." if len(l) > 4 else ""), "", False))
        bloque("Próximos 7 días", f2, "")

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
