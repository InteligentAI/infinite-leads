// ===== Archivo completo: se puede pegar tal cual en Supabase → Edge Functions → editor =====
// Completa los datos que faltan de los clientes importados: dirección, teléfono, web y email.
// Solo para planes de pago (planes.completar_mes > 0). Cuenta cada cliente completado en uso.completados.
// La app llama: POST { items: [{ i, name, addr, city, tel, mail, web }] } (máx. 10 por llamada) con la sesión del usuario.
// Fuentes: Google Places (si existe el secreto GOOGLE_PLACES_KEY), OpenStreetMap y la propia web de la empresa
// (página principal, contacto y aviso legal) para el email y el teléfono.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GKEY = (Deno.env.get("GOOGLE_PLACES_KEY") ?? "").trim();
const UA = "InfiniteLeads/1.0 (+https://inteligentai.github.io/infinite-leads/)";
const POR_LLAMADA = 10;

const admin = () => createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const norm = (s = "") => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

async function usuario(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  return error ? null : data.user;
}

type Item = { i: number; name: string; addr?: string; city?: string; tel?: string; mail?: string; web?: string };
type Datos = { addr?: string; tel?: string; mail?: string; web?: string; lat?: number; lon?: number };

// ---------- Google Places (opcional, con la clave del servidor) ----------
async function google(it: Item): Promise<Datos | null> {
  if (!GKEY) return null;
  try {
    const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "X-Goog-Api-Key": GKEY,
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.location",
      },
      body: JSON.stringify({ textQuery: [it.name, it.addr || it.city].filter(Boolean).join(", "), languageCode: "es", regionCode: "ES", maxResultCount: 1 }),
    });
    if (!r.ok) return null;
    const p = (await r.json()).places?.[0];
    if (!p) return null;
    return {
      addr: p.formattedAddress?.replace(/, España$/, ""), tel: p.nationalPhoneNumber, web: p.websiteUri,
      lat: p.location?.latitude, lon: p.location?.longitude,
    };
  } catch { return null; }
}

// ---------- OpenStreetMap (gratis, 1 consulta por segundo) ----------
let ultimaOsm = 0;
async function osm(it: Item): Promise<Datos | null> {
  const lugar = it.addr || it.city || "";
  const espera = 1100 - (Date.now() - ultimaOsm);
  if (espera > 0) await sleep(espera);
  ultimaOsm = Date.now();
  try {
    const q = encodeURIComponent([it.name, lugar].filter(Boolean).join(", "));
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=es&accept-language=es&extratags=1&addressdetails=1&q=${q}`,
      { headers: { "User-Agent": UA } });
    if (!r.ok) return null;
    const lista = await r.json();
    const nombre = norm(it.name);
    // Solo damos por buena una ficha con el mismo nombre (no una calle o un pueblo)
    const p = lista.find((x: any) => x.name && (norm(x.name).includes(nombre) || nombre.includes(norm(x.name))) && !["highway", "place", "boundary"].includes(x.category ?? x.class));
    if (!p) return null;
    const a = p.address || {}, t = p.extratags || {};
    const calle = [a.road || a.pedestrian || a.square, a.house_number].filter(Boolean).join(" ");
    const pueblo = a.city || a.town || a.village || a.municipality || "";
    return {
      addr: [calle, [a.postcode, pueblo].filter(Boolean).join(" ")].filter(Boolean).join(", ") || undefined,
      tel: t.phone || t["contact:phone"] || t["contact:mobile"] || undefined,
      web: t.website || t["contact:website"] || undefined,
      mail: t.email || t["contact:email"] || undefined,
      lat: +p.lat, lon: +p.lon,
    };
  } catch { return null; }
}

// ---------- La web de la empresa: email y teléfono ----------
async function pagina(url: string, ms = 5000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html" } });
    if (!r.ok || !/html|text/i.test(r.headers.get("content-type") ?? "")) return "";
    return (await r.text()).slice(0, 500000);
  } catch { return ""; } finally { clearTimeout(t); }
}
const MAL = /(example|ejemplo|sentry|wixpress|domain\.|dominio\.|email\.com|correo\.com|tuempresa|yourcompany|\.(png|jpe?g|gif|webp|svg)$|@\dx|u00|godaddy|cloudflare|wordpress\.(com|org)|schema\.org)/i;
function emailsDe(html: string) {
  const s = html.replace(/&#0*64;|&#x0*40;|\s*\[(at|arroba)\]\s*|\s*\((at|arroba)\)\s*/gi, "@").replace(/&#0*46;|\s*\[(dot|punto)\]\s*/gi, ".");
  const set = new Set<string>();
  for (const m of s.matchAll(/mailto:([^"'?\s>]+)/gi)) { try { set.add(decodeURIComponent(m[1]).toLowerCase()); } catch { /* */ } }
  for (const m of s.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,10}/g)) set.add(m[0].toLowerCase());
  return [...set].filter((e) => !MAL.test(e) && e.length < 80);
}
function telDe(html: string) {
  const m = html.match(/href=["']tel:([+\d\s().-]{9,20})["']/i);
  if (m) return m[1].trim();
  const t = html.replace(/<[^>]+>/g, " ").match(/(?:\+34[\s.-]?)?\b[6789]\d{2}[\s.-]?\d{2,3}[\s.-]?\d{2,3}[\s.-]?\d{0,3}\b/);
  return t && t[0].replace(/\D/g, "").length >= 9 ? t[0].trim() : undefined;
}
function mejorEmail(lista: string[], web: string) {
  if (!lista.length) return undefined;
  let dom = ""; try { dom = new URL(web).hostname.replace(/^www\./, ""); } catch { /* */ }
  const delDominio = lista.filter((e) => dom && e.endsWith("@" + dom) || dom && e.split("@")[1]?.endsWith(dom));
  const base = delDominio.length ? delDominio : lista;
  return base.find((e) => /^(info|contacto|hola|comercial|administracion|ventas|oficina)@/.test(e)) ?? base[0];
}
async function deLaWeb(web: string, quiero: { mail: boolean; tel: boolean }): Promise<Datos> {
  let base: URL;
  try { base = new URL(/^https?:\/\//i.test(web) ? web : "https://" + web); } catch { return {}; }
  const rutas = ["", "/contacto", "/aviso-legal", "/contact"];
  const out: Datos = {}; const correos: string[] = [];
  for (const ruta of rutas) {
    const html = await pagina(new URL(ruta || "/", base).toString());
    if (!html) { if (!ruta) break; continue; }
    correos.push(...emailsDe(html));
    if (quiero.tel && !out.tel) out.tel = telDe(html);
    if ((!quiero.mail || correos.length) && (!quiero.tel || out.tel)) break;
  }
  if (quiero.mail) out.mail = mejorEmail([...new Set(correos)], base.toString());
  return out;
}

// ---------- Completar un cliente ----------
async function completar(it: Item): Promise<Datos> {
  const tiene = { addr: !!it.addr, tel: !!it.tel, mail: !!it.mail, web: !!it.web };
  const nuevo: Datos = {};
  const poner = (d: Datos | null) => {
    if (!d) return;
    (["addr", "tel", "mail", "web"] as const).forEach((k) => { if (!tiene[k] && !nuevo[k] && d[k]) nuevo[k] = String(d[k]).trim(); });
    if (d.lat != null && d.lon != null && isFinite(d.lat) && isFinite(d.lon) && nuevo.lat == null) { nuevo.lat = d.lat; nuevo.lon = d.lon; }
  };
  if (!tiene.addr || !tiene.tel || !tiene.web) poner(await google(it));
  if ((!tiene.addr && !nuevo.addr) || (!tiene.tel && !nuevo.tel) || (!tiene.web && !nuevo.web) || (!tiene.mail && !nuevo.mail)) poner(await osm(it));
  const web = it.web || nuevo.web;
  if (web && ((!tiene.mail && !nuevo.mail) || (!tiene.tel && !nuevo.tel))) poner(await deLaWeb(web, { mail: !tiene.mail && !nuevo.mail, tel: !tiene.tel && !nuevo.tel }));
  if (tiene.addr) { delete nuevo.lat; delete nuevo.lon; } // si ya tenía dirección, la situamos por esa dirección
  return nuevo;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const u = await usuario(req);
    if (!u) return json({ error: "Inicia sesión primero" }, 401);
    const db = admin();
    const { data: p } = await db.from("perfiles").select("id,plan,estado").eq("id", u.id).single();
    if (!p || p.estado !== "activo") return json({ error: "Tu cuenta no está activa", motivo: p?.estado ?? "sin_cuenta" }, 403);
    const { data: l } = await db.from("planes").select("nombre,completar_mes").eq("id", p.plan).single();
    const limite = l?.completar_mes ?? 0;
    if (!limite) return json({ error: "Completar datos automáticamente está en los planes de pago", motivo: "plan" }, 403);
    const mes = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
    await db.from("uso").upsert({ user_id: p.id, mes }, { onConflict: "user_id,mes", ignoreDuplicates: true });
    const { data: uso } = await db.from("uso").select("completados").eq("user_id", p.id).eq("mes", mes).single();
    const usados = uso?.completados ?? 0;
    const quedan = Math.max(0, limite - usados);
    const body = await req.json().catch(() => ({}));
    const items: Item[] = (Array.isArray(body.items) ? body.items : []).filter((x: Item) => x && x.name).slice(0, Math.min(POR_LLAMADA, quedan));
    if (!quedan) return json({ ok: false, motivo: "cupo", usados, limite, resultados: [] });

    const resultados: (Datos & { i: number })[] = [];
    for (const it of items) resultados.push({ i: it.i, ...(await completar(it)) });
    const conDatos = resultados.filter((r) => r.addr || r.tel || r.mail || r.web).length; // solo cuentan los que se han completado
    if (conDatos) await db.from("uso").update({ completados: usados + conDatos }).eq("user_id", p.id).eq("mes", mes);
    return json({ ok: true, resultados, usados: usados + conDatos, limite, procesados: items.length });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
