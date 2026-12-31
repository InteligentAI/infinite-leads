// ===== Archivo completo: se puede pegar tal cual en Supabase → Edge Functions → editor =====
// Utilidades comunes para las funciones de Infinite Leads (Supabase Edge Functions, Deno).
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
const STRIPE_KEY = (Deno.env.get("STRIPE_SECRET_KEY") ?? "").trim();
const APP_URL = Deno.env.get("APP_URL") ?? "https://inteligentai.github.io/infinite-leads/app/";

const admin = () => createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

// Usuario que llama (a partir de su token de sesión)
async function usuario(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  return error ? null : data.user;
}

// Llamada sencilla a la API de Stripe (sin librerías)
async function stripe(path: string, params?: Record<string, string>, method = "POST") {
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : body,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message ?? `Stripe ${r.status}`);
  return j;
}

// Devuelve (y si hace falta crea) el cliente de Stripe del usuario
async function clienteStripe(userId: string, email: string) {
  const db = admin();
  const { data: p } = await db.from("perfiles").select("stripe_customer_id,nombre,empresa").eq("id", userId).single();
  if (p?.stripe_customer_id) return p.stripe_customer_id as string;
  const c = await stripe("customers", {
    email, name: p?.empresa || p?.nombre || email, "metadata[user_id]": userId,
  });
  await db.from("perfiles").update({ stripe_customer_id: c.id }).eq("id", userId);
  return c.id as string;
}

// ===== Función =====
// Abre el portal de cliente de Stripe: cambiar de plan, tarjeta, facturas o darse de baja.

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const u = await usuario(req);
    if (!u) return json({ error: "Inicia sesión primero" }, 401);
    const customer = await clienteStripe(u.id, u.email ?? "");
    const s = await stripe("billing_portal/sessions", { customer, return_url: APP_URL + "#cuenta" });
    return json({ url: s.url });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
