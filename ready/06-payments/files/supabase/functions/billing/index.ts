// OMEGA Lifestyle payments. Deploy as an Edge Function named "billing" with "Enforce JWT verification" OFF
// (Stripe's webhook has no Supabase login; the app's requests are checked below with the user's token).
//  - POST { action: "checkout", plan: "month" | "6month" } from the app → { url } of a Stripe Checkout page.
//  - POST { action: "portal" } from the app → { url } of Stripe's page to change the card or cancel.
//  - POST from Stripe with a "stripe-signature" header → keeps profiles.plan in step with the subscription.
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_MONTHLY, STRIPE_PRICE_6MONTH,
// optional APP_URL (default the GitHub Pages address) and STRIPE_TAX ("on" to let Stripe Tax add sales tax).
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { httpClient: Stripe.createFetchHttpClient() });
const crypto = Stripe.createSubtleCryptoProvider();
const APP_URL = Deno.env.get("APP_URL") ?? "https://rmeza856.github.io/OMEGA-Lifestyle/";
const PRICES: Record<string, string | undefined> = { month: Deno.env.get("STRIPE_PRICE_MONTHLY"), "6month": Deno.env.get("STRIPE_PRICE_6MONTH") };
// Statuses that keep Pro on. past_due keeps it while Stripe retries the card (a few days); then it becomes unpaid or canceled.
const PRO_STATUSES = ["active", "trialing", "past_due"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = () => {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
  return createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

// The end of the paid period: on newer Stripe API versions it's on the subscription item.
function periodEnd(sub: Stripe.Subscription): string | null {
  // deno-lint-ignore no-explicit-any
  const s = sub as any, t = s.current_period_end ?? s.items?.data?.[0]?.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
}
function intervalOf(sub: Stripe.Subscription): string | null {
  const r = sub.items?.data?.[0]?.price?.recurring;
  if (!r) return null;
  return r.interval === "month" && r.interval_count === 6 ? "6month" : r.interval === "month" ? "month" : `${r.interval_count}${r.interval}`;
}

// Writes a subscription onto its owner's profile. Pro from a promo code is left alone when a subscription ends.
async function syncSubscription(db: ReturnType<typeof admin>, sub: Stripe.Subscription, userHint?: string | null) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = userHint ?? (sub.metadata?.user_id || null);
  if (!userId) {
    const { data } = await db.from("profiles").select("id").eq("stripe_customer_id", customer).maybeSingle();
    userId = data?.id ?? null;
  }
  if (!userId) { console.error(`No OMEGA user for Stripe customer ${customer}`); return; }
  const { data: prof } = await db.from("profiles").select("plan, pro_source").eq("id", userId).maybeSingle();
  const pro = PRO_STATUSES.includes(sub.status);
  const update: Record<string, unknown> = {
    stripe_customer_id: customer, stripe_subscription_id: sub.id, sub_status: sub.status, sub_interval: intervalOf(sub),
    pro_until: periodEnd(sub), cancel_at_period_end: !!sub.cancel_at_period_end,
  };
  if (pro) { update.plan = "pro"; update.pro_source = "stripe"; }
  else if (prof?.pro_source === "stripe" || prof?.pro_source == null) { update.plan = "free"; update.pro_source = null; }
  const { error } = await db.from("profiles").update(update).eq("id", userId);
  if (error) throw error;
}

async function webhook(req: Request) {
  const sig = req.headers.get("stripe-signature") ?? "", raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig, Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "", undefined, crypto);
  } catch (e) {
    console.error("Bad Stripe signature", e);
    return new Response("bad signature", { status: 400 });
  }
  const db = admin();
  const { error: dup } = await db.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dup) return json({ ok: true, repeat: true }); // already handled (primary key clash)
  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.mode === "subscription" && s.subscription) {
        const sub = await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
        await syncSubscription(db, sub, s.client_reference_id);
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      await syncSubscription(db, event.data.object as Stripe.Subscription);
    }
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    await db.from("stripe_events").delete().eq("id", event.id); // let Stripe's retry try again
    return new Response("error", { status: 500 });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "bad_request" }, 405);
  if (req.headers.get("stripe-signature")) return webhook(req);
  try {
    const db = admin();
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = await db.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json({ error: "signed_out" }, 401);
    const body = await req.json().catch(() => ({}));
    const { data: prof } = await db.from("profiles").select("stripe_customer_id, plan, pro_source, sub_status").eq("id", user.id).maybeSingle();

    if (body.action === "checkout") {
      const price = PRICES[body.plan];
      if (!price) return json({ error: "bad_request" }, 400);
      if (prof?.plan === "pro" && prof?.pro_source === "stripe" && PRO_STATUSES.includes(prof?.sub_status ?? "")) return json({ error: "already_pro" }, 409);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price, quantity: 1 }],
        client_reference_id: user.id,
        ...(prof?.stripe_customer_id ? { customer: prof.stripe_customer_id } : { customer_email: user.email }),
        subscription_data: { metadata: { user_id: user.id } },
        allow_promotion_codes: true,
        billing_address_collection: "auto",
        automatic_tax: { enabled: Deno.env.get("STRIPE_TAX") === "on" },
        ...(Deno.env.get("STRIPE_TAX") === "on" && prof?.stripe_customer_id ? { customer_update: { address: "auto" as const } } : {}),
        success_url: `${APP_URL}?checkout=success`,
        cancel_url: `${APP_URL}?checkout=cancel`,
      });
      return json({ url: session.url });
    }
    if (body.action === "portal") {
      if (!prof?.stripe_customer_id) return json({ error: "no_subscription" }, 404);
      const portal = await stripe.billingPortal.sessions.create({ customer: prof.stripe_customer_id, return_url: APP_URL });
      return json({ url: portal.url });
    }
    return json({ error: "bad_request" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
