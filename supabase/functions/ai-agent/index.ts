// Supabase Edge Function: approval-first GOA export AI agent API.
// Configure AI_PROVIDER_API_KEY as an Edge Function secret before enabling real inference.
// This endpoint deliberately never sends messages, executes payments or makes commercial commitments.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "https://subhashber-ops.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const allowedTypes = new Set(["buyer_research", "lead_qualification", "offer_draft", "negotiation_assist"]);

function validateInput(type: string, data: Record<string, unknown>) {
  if (!allowedTypes.has(type)) throw new Error("Unsupported agent_type.");
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("input_data must be an object.");
  const serialized = JSON.stringify(data);
  if (serialized.length > 20000) throw new Error("input_data is too large (20 KB maximum).");
  if (type === "buyer_research") {
    const url = data.company_url;
    if (typeof url !== "string" || url.length > 2048) throw new Error("company_url is required.");
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") throw new Error("Only HTTPS company URLs are accepted.");
  }
  if (type === "offer_draft") {
    for (const field of ["buyer_name", "product", "quantity", "currency"]) {
      if (typeof data[field] !== "string" || !(data[field] as string).trim()) throw new Error(field + " is required.");
    }
    if (typeof data.unit_price !== "number" || !Number.isFinite(data.unit_price) || data.unit_price <= 0) {
      throw new Error("unit_price must be a positive number approved by the seller.");
    }
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  const apiKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey || !apiKey) return json({ error: "Server configuration is incomplete." }, 500);
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const userClient = createClient(url, apiKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session." }, 401);
  const { data: adminRow, error: adminError } = await admin
    .from("admin_users").select("user_id").eq("user_id", userData.user.id).maybeSingle();
  if (adminError || !adminRow) return json({ error: "Admin access required." }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
  const agentType = String(body.agent_type ?? "");
  const inputData = (body.input_data ?? {}) as Record<string, unknown>;
  try { validateInput(agentType, inputData); } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Invalid input." }, 400);
  }

  const { data: run, error: insertError } = await admin.from("agent_runs").insert({
    agent_type: agentType,
    status: "pending_approval",
    input_data: inputData,
    created_by: userData.user.id,
  }).select("id,agent_type,status,created_at").single();
  if (insertError || !run) return json({ error: "Could not create agent run." }, 500);

  // No live web research or AI inference is claimed until providers are configured.
  // Return a safe, structured task brief so the UI can display/complete it in later phases.
  const output = {
    message: "Agent request recorded. Connect an approved AI/research provider to enable automated analysis.",
    mode: "scaffold",
    agent_type: agentType,
    requires_human_review: true,
    external_actions_enabled: false,
    next_steps: agentType === "buyer_research"
      ? ["Research the supplied company using permitted public sources.", "Capture source URLs and retrieval dates.", "Verify buyer identity and import requirements before qualification."]
      : agentType === "lead_qualification"
      ? ["Assess product fit, destination, volume and evidence quality.", "Mark unknown information as unknown.", "Request administrator review."]
      : agentType === "offer_draft"
      ? ["Prepare a draft only from seller-entered commercial terms.", "Verify Incoterm, port, packaging, validity and payment terms.", "Obtain seller approval before sending."]
      : ["Summarize buyer proposal and seller constraints.", "Prepare a counter-offer draft with assumptions clearly marked.", "Require administrator approval before any communication."],
  };
  const { error: updateError } = await admin.from("agent_runs")
    .update({ output_data: output, completed_at: new Date().toISOString() }).eq("id", run.id);
  if (updateError) return json({ error: "Run was created but its output could not be saved.", run_id: run.id }, 500);

  return json({ run_id: run.id, status: "pending_approval", output }, 202);
});
