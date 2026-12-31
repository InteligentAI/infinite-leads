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
// Recibe los avisos de Stripe y mantiene el plan de cada usuario al día.
// En Stripe → Desarrolladores → Webhooks, apunta a esta función con los eventos:
// checkout.session.completed, customer.subscription.created, customer.subscription.updated,
// customer.subscription.deleted, invoice.payment_failed, invoice.paid

const SECRET = (Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "").trim();

async function firmaValida(payload: string, cabecera: string) {
  const partes = Object.fromEntries(cabecera.split(",").map((x) => x.split("=") as [string, string]));
  const t = partes["t"], v1s = cabecera.split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  if (!t || !v1s.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false; // máx. 10 minutos de diferencia
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return v1s.includes(hex);
}

async function planDePrecio(priceId: string | undefined) {
  if (!priceId) return null;
  const { data } = await admin().from("planes").select("id").eq("stripe_price_id", priceId).maybeSingle();
  return data?.id ?? null;
}

// Las versiones recientes de Stripe guardan el fin de periodo en cada línea de la suscripción
function finPeriodo(sub: any) {
  const t = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? sub.cancel_at;
  return t ? new Date(t * 1000).toISOString() : null;
}

async function aplicarSuscripcion(sub: any) {
  const db = admin();
  let userId = sub.metadata?.user_id;
  if (!userId) {
    const { data } = await db.from("perfiles").select("id").eq("stripe_customer_id", sub.customer).maybeSingle();
    userId = data?.id;
  }
  if (!userId) return;
  const activa = ["active", "trialing", "past_due"].includes(sub.status);
  const plan = activa ? (await planDePrecio(sub.items?.data?.[0]?.price?.id)) ?? sub.metadata?.plan ?? "gratis" : "gratis";
  await db.from("perfiles").update({
    plan,
    stripe_customer_id: sub.customer,
    stripe_subscription_id: activa ? sub.id : null,
    suscripcion_estado: sub.status,
    plan_hasta: finPeriodo(sub),
  }).eq("id", userId);
  if (!activa) await db.from("eventos").insert({ user_id: userId, tipo: "baja", de: sub.metadata?.plan, a: "gratis", origen: "stripe", detalle: sub.status });
}

Deno.serve(async (req) => {
  const payload = await req.text();
  if (!SECRET || !(await firmaValida(payload, req.headers.get("stripe-signature") ?? ""))) return json({ error: "firma no válida" }, 400);
  const ev = JSON.parse(payload);
  const o = ev.data?.object ?? {};
  try {
    switch (ev.type) {
      case "checkout.session.completed":
        if (o.subscription) await aplicarSuscripcion(await stripe(`subscriptions/${o.subscription}`, undefined, "GET"));
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await aplicarSuscripcion(o);
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        const { data } = await admin().from("perfiles").select("id").eq("stripe_customer_id", o.customer).maybeSingle();
        if (data?.id) await admin().from("eventos").insert({
          user_id: data.id, tipo: ev.type === "invoice.paid" ? "pago" : "pago_fallido", origen: "stripe",
          detalle: `${(o.amount_paid ?? o.amount_due ?? 0) / 100} € · ${o.number ?? o.id}`,
        });
        break;
      }
    }
    return json({ ok: true });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
