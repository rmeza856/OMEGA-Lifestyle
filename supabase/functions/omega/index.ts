// OMEGA Lifestyle server function. Deploy as an Edge Function named "omega". Needs the ANTHROPIC_API_KEY secret.
//  - label: a nutrition-label photo read by the cheap model (LABEL_AI_MODEL, default claude-haiku-5-5). If the
//    photo shows a barcode instead, the model reads its digits and the product is looked up in Open Food Facts.
//  - barcode: a barcode the phone already read, looked up in Open Food Facts (free; counts only when found).
//  - text: "fill in the numbers from the name".
//  - photo: an AI meal photo (Pro only, AI_MODEL, default claude-opus-5-5).
//  - recipe (Pro), menu ("What should I order?": Pro, plus one free try a week on Free), usage, delete_account.
// Two daily limits: label scans (label, barcode, text) FREE_LABEL_SCANS (default 3) and PRO_LABEL_SCANS (50);
// meal photos (photo, recipe, menu) PRO_MEAL_PHOTOS (20), Pro only. FREE_AI_MODEL (default claude-haiku-5-5) is
// used for Free's typed fill-ins and its weekly menu try. AI_EFFORT defaults to medium; PHOTO_AI_EFFORT (meal
// photos, default high) gives portion-judging more thought.
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const PRO_MODEL = Deno.env.get("AI_MODEL") ?? "claude-opus-5-5";
const FREE_MODEL = Deno.env.get("FREE_AI_MODEL") ?? "claude-haiku-5-5";
type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORT = (Deno.env.get("AI_EFFORT") ?? "medium") as Effort;
const PHOTO_EFFORT = (Deno.env.get("PHOTO_AI_EFFORT") ?? "high") as Effort;
const LABEL_MODEL = Deno.env.get("LABEL_AI_MODEL") ?? "claude-haiku-5-5";
const LABELS = { free: Number(Deno.env.get("FREE_LABEL_SCANS") ?? 3), pro: Number(Deno.env.get("PRO_LABEL_SCANS") ?? 50) };
const PHOTOS = { free: 0, pro: Number(Deno.env.get("PRO_MEAL_PHOTOS") ?? 20) };
const LABEL_KINDS = ["label", "barcode", "text"], PHOTO_KINDS = ["photo", "recipe", "menu"];
// Safety limits on top of the daily ones: scans per person per minute (stops runaway loops and scripted abuse),
// and a cap on AI calls per day across everyone (a circuit breaker for the bill; 0 turns it off).
const PER_MINUTE = Number(Deno.env.get("AI_PER_MINUTE") ?? 6);
const DAILY_CAP_ALL = Number(Deno.env.get("AI_DAILY_CAP_ALL_USERS") ?? 2000);
// The largest request body accepted (photos are shrunk on the phone first; 3 menu pages fit easily).
const MAX_BODY = 12_000_000;
// Server-side refusal fallback is available on the Opus/Sonnet/Fable models, not on Haiku.
const usesFallback = (model: string) => !model.includes("haiku");

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PHOTO_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "name", "description", "items", "check", "serving_size", "servings_per_container", "calories", "protein_g", "carbs_g", "fat_g"],
  properties: {
    kind: { type: "string", enum: ["meal", "label", "not_food"] },
    name: { type: "string" },
    description: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["name", "amount", "calories", "protein_g", "carbs_g", "fat_g"],
        properties: { name: { type: "string" }, amount: { type: "string" }, calories: { type: "number" }, protein_g: { type: "number" }, carbs_g: { type: "number" }, fat_g: { type: "number" } },
      },
    },
    check: { type: "string" },
    serving_size: { type: "string" },
    servings_per_container: { type: "number" },
    calories: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
    fat_g: { type: "number" },
  },
};
const LABEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "name", "serving_size", "servings_per_container", "calories", "protein_g", "carbs_g", "fat_g", "barcode_digits"],
  properties: {
    kind: { type: "string", enum: ["label", "barcode", "meal", "other"] },
    name: { type: "string" },
    serving_size: { type: "string" },
    servings_per_container: { type: "number" },
    calories: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
    fat_g: { type: "number" },
    barcode_digits: { type: "string" },
  },
};
const LABEL_SYSTEM = `You read packaged-food photos for a personal food log. Decide what the photo shows:

- "label": a Nutrition Facts panel or another printed nutrition label is readable. Copy the numbers for ONE serving exactly as printed: calories, protein in grams, total carbohydrate in grams, total fat in grams. serving_size: the printed serving size, for example "2/3 cup (55g)". servings_per_container: as printed, or 0. name: the product name if you can see it, otherwise a short plain description. barcode_digits: "".
- "barcode": no readable nutrition label, but a product barcode is visible. barcode_digits: the digits printed under the barcode, with no spaces. Use zeros and empty strings for the rest.
- "meal": food on a plate or in a bowl, not a package. Use zeros and empty strings.
- "other": anything else. Use zeros and empty strings.

Round calories to whole numbers and grams to whole numbers.`;

// Open Food Facts (openfoodfacts.org): free public food database, Open Database License. Same logic as
// src/services/foodfacts.js in the app; keep the two in step.
function fromOFF(p: Record<string, unknown> | null) {
  if (!p) return null;
  const n = (p.nutriments ?? {}) as Record<string, unknown>, sq = Number(p.serving_quantity) || 0;
  const num = (v: unknown) => (v == null || v === "" ? null : Number(v));
  let kcal = num(n["energy-kcal_serving"]), prot = num(n.proteins_serving), carb = num(n.carbohydrates_serving), fat = num(n.fat_serving), serving = String(p.serving_size ?? "");
  if (kcal == null && num(n["energy_serving"]) != null) kcal = (num(n["energy_serving"]) as number) / 4.184;
  if (kcal == null) {
    let k100 = num(n["energy-kcal_100g"]);
    if (k100 == null && num(n["energy_100g"]) != null) k100 = (num(n["energy_100g"]) as number) / 4.184;
    if (k100 == null) return null;
    const f = sq > 0 ? sq / 100 : 1;
    kcal = k100 * f; prot = (num(n.proteins_100g) || 0) * f; carb = (num(n.carbohydrates_100g) || 0) * f; fat = (num(n.fat_100g) || 0) * f;
    if (!(sq > 0)) serving = "100 g";
  }
  const brand = String(p.brands ?? "").split(",")[0].trim(), name = String(p.product_name ?? "").trim() || "Packaged food";
  const pq = Number(p.product_quantity) || 0;
  return {
    kind: "label", source: "barcode", name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name).slice(0, 60),
    description: "From the barcode", serving_size: serving, servings_per_container: pq > 0 && sq > 0 ? Math.round(pq / sq) : 0,
    calories: Math.round(kcal), protein_g: Math.round(prot || 0), carbs_g: Math.round(carb || 0), fat_g: Math.round(fat || 0),
  };
}
async function lookupBarcode(code: string) {
  const fields = "product_name,brands,serving_size,serving_quantity,product_quantity,nutriments";
  for (const c of code.length === 12 ? [code, `0${code}`] : [code]) {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${fields}`, { headers: { "User-Agent": "OMEGALifestyle/1.0" } });
    if (!res.ok && res.status !== 404) throw new Error(`openfoodfacts ${res.status}`);
    const data = res.ok ? await res.json() : null;
    if (data && data.status === 1) return fromOFF(data.product);
  }
  return null;
}

const NUTRI = { name: { type: "string" }, calories: { type: "number" }, protein_g: { type: "number" }, carbs_g: { type: "number" }, fat_g: { type: "number" } };
const RECIPE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "name", "servings", "ingredients"],
  properties: {
    kind: { type: "string", enum: ["recipe", "not_recipe"] },
    name: { type: "string" },
    servings: { type: "number" },
    ingredients: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "calories", "protein_g", "carbs_g", "fat_g"], properties: NUTRI } },
  },
};
const DISH = { type: "object", additionalProperties: false, required: ["name", "why", "calories", "protein_g", "carbs_g", "fat_g"], properties: { ...NUTRI, why: { type: "string" } } };
const MENU_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "picks", "avoid"],
  properties: { kind: { type: "string", enum: ["menu", "not_menu"] }, picks: { type: "array", items: DISH }, avoid: DISH },
};
const TEXT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "description", "calories", "protein_g", "carbs_g", "fat_g"],
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    calories: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
    fat_g: { type: "number" },
  },
};

const PHOTO_SYSTEM = `You estimate nutrition for a personal food log. The user sends one photo. Decide what it shows:

- "label": a Nutrition Facts panel or another printed nutrition label is readable. Copy the numbers for ONE serving exactly as printed: calories, protein in grams, total carbohydrate in grams, total fat in grams. Put the printed serving size in serving_size (for example "2/3 cup (55g)") and the servings per container in servings_per_container (0 if it isn't shown). For name, use the product name if you can see it, otherwise a short plain description. description: "Read from the label". items: []. check: "".
- "meal": food or drink to be eaten. Estimate everything shown, item by item:
  1. Name the dish for what it really is (for example "Mushroom and pepper pizza", not a generic guess). List every separate food and drink in items, including the sauces, dressings, cheese, butter and cooking oil you can see or that the dish almost always has.
  2. Count pieces wherever you can (slices, wings, tacos, nuggets, cookies, rolls) and put the count and size in amount, for example "4 slices of a 14-inch pizza" or "about 6 oz".
  3. Judge size from what's around the food: a dinner plate is about 10 to 11 inches across, a fork about 7 inches, a can 12 oz; a pizza box shows the pizza's size. Look at how high the food is piled, not only how wide.
  4. For a dish from a well-known chain, or a standard restaurant item, use the typical published numbers for that item and size. Restaurant food usually has more oil, butter and cheese than home cooking.
  5. Count only what's still there: leave out pieces that are already eaten or cut away.
  Give each item's calories, protein, carbohydrate and fat for the amount shown. The totals (calories, protein_g, carbs_g, fat_g) are the sums of the items. name: at most five words. description: one sentence listing the items with their amounts. check: if one thing you can't see would change the total by more than about 20% (the pizza's size, the dressing, whether a soda is diet), ask about it in one short question; otherwise "". serving_size: "". servings_per_container: 0.
- "not_food": the photo shows neither. Use zeros, empty strings and an empty items list.

Round calories to the nearest 10 and grams to whole numbers. If the user adds a note, trust it over what you see in the photo.`;

const TEXT_SYSTEM = `You estimate nutrition (calories, protein, carbohydrate and fat) for a personal food log from a short description of what someone ate. Assume typical restaurant or home portions unless amounts are given, and trust any amounts the user gives. If the user already knows some of the numbers, return those exactly and estimate only the rest, so the total stays consistent (about 4 kcal per gram of protein or carbohydrate and 9 per gram of fat). name: a cleaned-up short name of at most five words. description: one sentence with the amounts you assumed. Round calories to the nearest 10 and grams to whole numbers.`;

const RECIPE_SYSTEM = `You turn a recipe into nutrition for a personal food log. The user sends a photo of a recipe (a card, a cookbook page or a screenshot) or pastes its text.

List each ingredient with its amount in the name, for example "Lean ground turkey, 2 lb", and the calories, protein in grams, carbohydrate in grams and fat in grams for that whole amount. Leave out water, salt and other ingredients with no calories. servings: how many servings the recipe says it makes; if it doesn't say, estimate from the amounts (at least 1). name: the recipe's title, or a short plain name of at most five words. Round calories to the nearest 10 and grams to whole numbers.

If it isn't a recipe, use kind "not_recipe", an empty name and an empty ingredients list.`;

const MENU_SYSTEM = `You help someone choose what to order at a restaurant while sticking to their nutrition goal. They send one or more photos of a menu and what they have left to eat today.

Pick the 3 dishes from the menu that fit best, best first, and 1 dish to go easy on. How to judge fit:
- Cutting: stay at or under the calories left; favor high protein and fewer calories.
- Bulking: reach the calories left, with plenty of protein.
- Maintaining: land close to the calories left.
- If protein is still needed today, favor protein.
You may suggest one simple change that makes a dish fit better (dressing on the side, half the rice, no bun); put it in the dish name. For each dish, estimate calories, protein in grams, carbohydrate in grams and fat in grams for a typical restaurant portion, and write why: one short sentence on how it fits what's left, for example "High protein, fits with about 140 kcal to spare". Use only dishes shown on the menu. Round calories to the nearest 10.

If the photos don't show a menu, use kind "not_menu", an empty picks list, and an avoid dish with empty strings and zeros.`;

const MODE_NAME: Record<string, string> = { cut: "Cutting", bulk: "Bulking", maint: "Maintaining" };
const n = (v: unknown, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : null; };
const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function validTz(tz: unknown): string {
  if (typeof tz !== "string" || tz.length > 64) return "UTC";
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

async function askClaude(model: string, system: string, content: Anthropic.Beta.BetaContentBlockParam[], schema: Record<string, unknown>, effort: Effort = EFFORT) {
  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
  const params: Record<string, unknown> = {
    model,
    max_tokens: 8000,
    system,
    output_config: { effort, format: { type: "json_schema", schema } },
    messages: [{ role: "user", content }],
  };
  if (usesFallback(model)) { params.betas = ["server-side-fallback-2026-07-01"]; params.fallbacks = "default"; }
  // deno-lint-ignore no-explicit-any
  const response: any = await client.beta.messages.create(params as any);
  if (response.stop_reason === "refusal") return { error: "declined" as const };
  if (response.stop_reason === "max_tokens") return { error: "server" as const };
  const text = response.content.filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  try {
    return { data: JSON.parse(text), model: response.model as string, usage: response.usage };
  } catch {
    return { error: "server" as const };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "bad_request" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
    if (!serviceKey) return json({ error: "server" }, 500);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (authError || !user) return json({ error: "signed_out" }, 401);

    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json({ error: "bad_request" }, 413);
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "delete_account") {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      return error ? json({ error: "server" }, 500) : json({ ok: true });
    }

    const { data: profile } = await admin.from("profiles").select("plan").eq("id", user.id).maybeSingle();
    const plan = profile?.plan === "pro" ? "pro" : "free";
    const model = plan === "pro" ? PRO_MODEL : FREE_MODEL;
    const countToday = async (kinds: string[]) => {
      const { data, error } = await admin.rpc("ai_used_today_kinds", { p_user: user.id, p_tz: validTz(body.tz), p_kinds: kinds });
      if (error) throw error;
      return Number(data ?? 0);
    };
    const labels = { used: await countToday(LABEL_KINDS), limit: LABELS[plan] };
    const photos = { used: await countToday(PHOTO_KINDS), limit: PHOTOS[plan] };
    const counts = () => ({ plan, labels, photos });

    // Free gets one "What should I order?" try a week (rolling 7 days); it doesn't use a daily scan.
    const lastFreeMenu = async () => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data } = await admin.from("ai_usage").select("created_at").eq("user_id", user.id).eq("kind", "menu_free").gte("created_at", since).order("created_at", { ascending: false }).limit(1);
      return (data && data[0] && data[0].created_at) || null;
    };
    if (action === "usage") return json({ ...counts(), menu_last: plan === "free" ? await lastFreeMenu() : null });
    if (!["label", "barcode", "photo", "text", "recipe", "menu"].includes(action)) return json({ error: "bad_request" }, 400);
    if ((action === "photo" || action === "recipe") && plan !== "pro") return json({ error: "pro_only" }, 403);
    // Safety limits (barcode lookups don't call the AI, so they only count toward the per-minute limit).
    {
      const minuteAgo = new Date(Date.now() - 60_000).toISOString();
      const { count: recent } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", minuteAgo);
      if ((recent ?? 0) >= PER_MINUTE) return json({ error: "slow_down", ...counts() }, 429);
      if (DAILY_CAP_ALL > 0 && action !== "barcode") {
        const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
        const { count: all } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).gte("created_at", dayStart.toISOString());
        if ((all ?? 0) >= DAILY_CAP_ALL) { console.error(`AI_DAILY_CAP_ALL_USERS reached: ${all}`); return json({ error: "paused", ...counts() }, 503); }
      }
    }
    const freeMenu = action === "menu" && plan === "free";
    const pool = LABEL_KINDS.includes(action) ? labels : photos;
    if (freeMenu) {
      const last = await lastFreeMenu();
      if (last) return json({ error: "menu_week", menu_last: last }, 429);
    } else if (pool.used >= pool.limit) return json({ error: "limit", pool: pool === labels ? "labels" : "photos", ...counts() }, 429);
    const logUse = async (kind: string, r?: { model?: string; usage?: { input_tokens?: number; output_tokens?: number } }) => {
      await admin.from("ai_usage").insert({ user_id: user.id, kind, model: r?.model ?? null, input_tokens: r?.usage?.input_tokens ?? null, output_tokens: r?.usage?.output_tokens ?? null });
      if (kind !== "menu_free") pool.used += 1;
    };

    // Barcodes: a free database lookup, no AI. Only found products count.
    if (action === "barcode") {
      const code = String(body.code ?? "");
      if (!/^\d{8,14}$/.test(code)) return json({ error: "bad_request" }, 400);
      const product = await lookupBarcode(code);
      if (!product) return json({ error: "not_found", code, ...counts() }, 404);
      await logUse("barcode");
      return json({ result: product, ...counts() });
    }
    // Label photos: the cheap model reads the label, or the digits under a barcode for a database lookup.
    if (action === "label") {
      const image = typeof body.image === "string" ? body.image : "";
      const mediaType = MEDIA.includes(body.media_type) ? body.media_type : "image/jpeg";
      if (!image || image.length > 7_000_000) return json({ error: "bad_request" }, 400);
      const read = await askClaude(LABEL_MODEL, LABEL_SYSTEM, [
        { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
        { type: "text", text: "What does this photo show, and what are the numbers?" },
      ], LABEL_SCHEMA);
      if ("error" in read) return json({ error: read.error, ...counts() }, read.error === "declined" ? 422 : 502);
      await logUse("label", read);
      const d = read.data;
      if (d.kind === "barcode") {
        const code = String(d.barcode_digits ?? "").replace(/\D/g, "");
        const product = /^\d{8,14}$/.test(code) ? await lookupBarcode(code) : null;
        if (!product) return json({ error: "not_found", code, ...counts() }, 404);
        return json({ result: product, ...counts() });
      }
      return json({ result: { ...d, description: "Read from the label" }, ...counts() });
    }

    let result;
    if (action === "photo") {
      const image = typeof body.image === "string" ? body.image : "";
      const mediaType = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(body.media_type) ? body.media_type : "image/jpeg";
      if (!image || image.length > 7_000_000) return json({ error: "bad_request" }, 400);
      const note = typeof body.note === "string" ? body.note.slice(0, 200).trim() : "";
      result = await askClaude(model, PHOTO_SYSTEM, [
        { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
        { type: "text", text: note ? `Note from me: ${note}` : "What does this photo show, and what are the numbers?" },
      ], PHOTO_SCHEMA, model.includes("haiku") ? EFFORT : PHOTO_EFFORT);
      // A meal's totals are the sums of its items, so the list and the numbers always agree.
      const d = "data" in result ? result.data : null;
      if (d && d.kind === "meal" && Array.isArray(d.items) && d.items.length) {
        const add = (k: string) => d.items.reduce((a: number, x: Record<string, unknown>) => a + (Number(x[k]) || 0), 0);
        d.calories = Math.round(add("calories") / 10) * 10;
        d.protein_g = Math.round(add("protein_g")); d.carbs_g = Math.round(add("carbs_g")); d.fat_g = Math.round(add("fat_g"));
      }
    } else if (action === "recipe") {
      const image = typeof body.image === "string" ? body.image : "";
      const text = typeof body.text === "string" ? body.text.slice(0, 6000).trim() : "";
      if (!image && !text) return json({ error: "bad_request" }, 400);
      if (image.length > 7_000_000) return json({ error: "bad_request" }, 400);
      const mediaType = MEDIA.includes(body.media_type) ? body.media_type : "image/jpeg";
      result = await askClaude(model, RECIPE_SYSTEM, image
        ? [{ type: "image", source: { type: "base64", media_type: mediaType, data: image } }, { type: "text", text: "Here is the recipe." }]
        : [{ type: "text", text: `Here is the recipe:\n\n${text}` }], RECIPE_SCHEMA);
    } else if (action === "menu") {
      const images = Array.isArray(body.images) ? body.images.slice(0, 3) : [];
      if (!images.length || images.some((i: { data?: unknown }) => typeof i?.data !== "string" || !i.data || (i.data as string).length > 7_000_000)) return json({ error: "bad_request" }, 400);
      const left = body.left ?? {};
      const kcal = n(left.kcal, -9000, 9000), protein = n(left.p, -500, 500), carbs = n(left.c, -1500, 1500), target = n(left.target, 0, 9000);
      const mode = MODE_NAME[left.mode] ?? "Maintaining";
      const facts = [
        `Goal: ${mode}${target ? `, ${target} kcal a day` : ""}.`,
        kcal == null ? "" : kcal >= 0 ? `Calories left today: ${kcal}.` : `Already ${-kcal} kcal over today's target.`,
        protein != null && protein > 0 ? `Protein still needed today: ${protein} g.` : "",
        carbs != null ? `Carbs left today: ${carbs} g.` : "",
      ].filter(Boolean).join(" ");
      result = await askClaude(model, MENU_SYSTEM, [
        ...images.map((i: { data: string; media_type?: string }) => ({ type: "image" as const, source: { type: "base64" as const, media_type: (MEDIA.includes(i.media_type ?? "") ? i.media_type : "image/jpeg") as "image/jpeg", data: i.data } })),
        { type: "text", text: facts },
      ], MENU_SCHEMA);
    } else {
      const text = typeof body.text === "string" ? body.text.slice(0, 300).trim() : "";
      if (!text) return json({ error: "bad_request" }, 400);
      const k = body.known ?? {}, known = [["calories", n(k.kcal, 0, 9000), ""], ["protein", n(k.p, 0, 500), " g"], ["carbohydrate", n(k.c, 0, 1500), " g"], ["fat", n(k.f, 0, 500), " g"]]
        .filter(([, v]) => v != null).map(([label, v, unit]) => `${label} ${v}${unit}`).join(", ");
      result = await askClaude(model, TEXT_SYSTEM, [{ type: "text", text: `I ate: ${text}${known ? `\nNumbers I already know: ${known}.` : ""}` }], TEXT_SCHEMA);
    }
    if ("error" in result) return json({ error: result.error, ...counts() }, result.error === "declined" ? 422 : 502);
    await logUse(freeMenu ? "menu_free" : action, result);
    if (freeMenu) return json({ result: result.data, ...counts(), menu_last: new Date().toISOString() });
    return json({ result: result.data, ...counts() });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "server", detail: "Check the ANTHROPIC_API_KEY secret." }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 503);
    return json({ error: "server" }, 500);
  }
});
