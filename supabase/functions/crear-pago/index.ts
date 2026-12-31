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
// Crea una página de pago de Stripe (suscripción mensual) para el plan elegido.
// La app llama: POST { plan: "starter" | "pro" | "team" } con la sesión del usuario.

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const u = await usuario(req);
    if (!u) return json({ error: "Inicia sesión primero" }, 401);
    const { plan } = await req.json();
    const db = admin();
    const { data: l } = await db.from("planes").select("*").eq("id", plan).single();
    if (!l || !l.a_la_venta || !l.stripe_price_id) return json({ error: "Ese plan no está disponible" }, 400);
    const { data: p } = await db.from("perfiles").select("estado,stripe_subscription_id").eq("id", u.id).single();
    if (p?.estado === "bloqueado") return json({ error: "Tu cuenta está bloqueada. Escríbenos." }, 403);

    const customer = await clienteStripe(u.id, u.email ?? "");

    // Si ya tiene suscripción activa, se cambia de plan desde el portal de cliente (prorrateo automático)
    if (p?.stripe_subscription_id) {
      const s = await stripe("billing_portal/sessions", { customer, return_url: APP_URL + "#cuenta" });
      return json({ url: s.url });
    }

    const s = await stripe("checkout/sessions", {
      mode: "subscription",
      customer,
      "line_items[0][price]": l.stripe_price_id,
      "line_items[0][quantity]": "1",
      success_url: APP_URL + "#cuenta?pago=ok",
      cancel_url: APP_URL + "#cuenta?pago=cancelado",
      "subscription_data[metadata][user_id]": u.id,
      "subscription_data[metadata][plan]": l.id,
      "metadata[user_id]": u.id,
      "metadata[plan]": l.id,
      allow_promotion_codes: "true",
      billing_address_collection: "required",
      "tax_id_collection[enabled]": "true",
      locale: "es",
      ...(Deno.env.get("STRIPE_TAX_RATE") ? { "line_items[0][tax_rates][0]": Deno.env.get("STRIPE_TAX_RATE")! } : {}),
      ...(Deno.env.get("STRIPE_AUTOMATIC_TAX") === "true" ? { "automatic_tax[enabled]": "true", "customer_update[address]": "auto", "customer_update[name]": "auto" } : {}),
    });
    return json({ url: s.url });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
