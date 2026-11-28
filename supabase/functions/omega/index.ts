// OMEGA Lifestyle server function: AI food estimates (photo, nutrition label, typed description), daily scan limits,
// and account deletion. Deploy as an Edge Function named "omega". Needs the ANTHROPIC_API_KEY secret.
// Optional secrets: AI_MODEL for Pro scans (default claude-opus-5-5), FREE_AI_MODEL for Free scans
// (default claude-haiku-5-5, about 40 times cheaper), AI_EFFORT (default medium),
// FREE_DAILY_SCANS (default 3), PRO_DAILY_SCANS (default 30).
// To give Free the same model as Pro, set FREE_AI_MODEL to claude-opus-5-5.
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const PRO_MODEL = Deno.env.get("AI_MODEL") ?? "claude-opus-5-5";
const FREE_MODEL = Deno.env.get("FREE_AI_MODEL") ?? "claude-haiku-5-5";
const EFFORT = (Deno.env.get("AI_EFFORT") ?? "medium") as "low" | "medium" | "high";
const FREE_DAILY = Number(Deno.env.get("FREE_DAILY_SCANS") ?? 3);
const PRO_DAILY = Number(Deno.env.get("PRO_DAILY_SCANS") ?? 30);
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
  required: ["kind", "name", "description", "serving_size", "servings_per_container", "calories", "protein_g", "carbs_g"],
  properties: {
    kind: { type: "string", enum: ["meal", "label", "not_food"] },
    name: { type: "string" },
    description: { type: "string" },
    serving_size: { type: "string" },
    servings_per_container: { type: "number" },
    calories: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
  },
};
const TEXT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "description", "calories", "protein_g", "carbs_g"],
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    calories: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
  },
};

const PHOTO_SYSTEM = `You estimate nutrition for a personal food log. The user sends one photo. Decide what it shows:

- "label": a Nutrition Facts panel or another printed nutrition label is readable. Copy the numbers for ONE serving exactly as printed: calories, protein in grams, total carbohydrate in grams. Put the printed serving size in serving_size (for example "2/3 cup (55g)") and the servings per container in servings_per_container (0 if it isn't shown). For name, use the product name if you can see it, otherwise a short plain description. description: "Read from the label".
- "meal": food or drink to be eaten. Estimate the total for everything shown that one person would eat as pictured. Judge portion sizes from plates, bowls, hands, utensils and packaging. name: a short name of at most five words. description: one sentence listing the items with estimated amounts, for example "About 8 oz salmon, 1½ cups white rice and 1 cup broccoli". serving_size: "". servings_per_container: 0.
- "not_food": the photo shows neither. Use zeros and empty strings.

Round calories to the nearest 10 and grams to whole numbers. If the user adds a note, trust it over what you see in the photo.`;

const TEXT_SYSTEM = `You estimate nutrition for a personal food log from a short description of what someone ate. Assume typical restaurant or home portions unless amounts are given, and trust any amounts the user gives. name: a cleaned-up short name of at most five words. description: one sentence with the amounts you assumed. Round calories to the nearest 10 and grams to whole numbers.`;

function validTz(tz: unknown): string {
  if (typeof tz !== "string" || tz.length > 64) return "UTC";
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

async function askClaude(model: string, system: string, content: Anthropic.Beta.BetaContentBlockParam[], schema: Record<string, unknown>) {
  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
  const params: Record<string, unknown> = {
    model,
    max_tokens: 8000,
    system,
    output_config: { effort: EFFORT, format: { type: "json_schema", schema } },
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

    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "delete_account") {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      return error ? json({ error: "server" }, 500) : json({ ok: true });
    }

    const { data: profile } = await admin.from("profiles").select("plan").eq("id", user.id).maybeSingle();
    const plan = profile?.plan === "pro" ? "pro" : "free";
    const limit = plan === "pro" ? PRO_DAILY : FREE_DAILY;
    const model = plan === "pro" ? PRO_MODEL : FREE_MODEL;
    const { data: usedRaw, error: usedError } = await admin.rpc("ai_used_today", { p_user: user.id, p_tz: validTz(body.tz) });
    if (usedError) { console.error(usedError); return json({ error: "server" }, 500); }
    const used = Number(usedRaw ?? 0);

    if (action === "usage") return json({ plan, used, limit });
    if (action !== "photo" && action !== "text") return json({ error: "bad_request" }, 400);
    if (used >= limit) return json({ error: "limit", plan, used, limit }, 429);

    let result;
    if (action === "photo") {
      const image = typeof body.image === "string" ? body.image : "";
      const mediaType = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(body.media_type) ? body.media_type : "image/jpeg";
      if (!image || image.length > 7_000_000) return json({ error: "bad_request" }, 400);
      const note = typeof body.note === "string" ? body.note.slice(0, 200).trim() : "";
      result = await askClaude(model, PHOTO_SYSTEM, [
        { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
        { type: "text", text: note ? `Note from me: ${note}` : "What does this photo show, and what are the numbers?" },
      ], PHOTO_SCHEMA);
    } else {
      const text = typeof body.text === "string" ? body.text.slice(0, 300).trim() : "";
      if (!text) return json({ error: "bad_request" }, 400);
      result = await askClaude(model, TEXT_SYSTEM, [{ type: "text", text: `I ate: ${text}` }], TEXT_SCHEMA);
    }
    if ("error" in result) return json({ error: result.error, plan, used, limit }, result.error === "declined" ? 422 : 502);

    await admin.from("ai_usage").insert({
      user_id: user.id, kind: action, model: result.model,
      input_tokens: result.usage?.input_tokens ?? null, output_tokens: result.usage?.output_tokens ?? null,
    });
    return json({ result: result.data, plan, used: used + 1, limit });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "server", detail: "Check the ANTHROPIC_API_KEY secret." }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 503);
    return json({ error: "server" }, 500);
  }
});
