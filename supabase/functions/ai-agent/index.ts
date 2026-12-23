// GOA EXPORT ENTERPRISE - approval-first AI agent endpoint.
// Tavily provides public-web search and URL extraction. Set TAVILY_API_KEY as a Supabase secret.
// This function does not send emails/WhatsApp, place calls, issue quotes, or make commercial commitments.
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
  if (JSON.stringify(data).length > 20000) throw new Error("input_data is too large (20 KB maximum).");

  if (type === "buyer_research") {
    if (typeof data.product !== "string" || !data.product.trim()) throw new Error("product is required.");
    if (typeof data.target_market !== "string" || !data.target_market.trim()) throw new Error("target_market is required.");
    if (data.company_url !== undefined && data.company_url !== "") {
      if (typeof data.company_url !== "string" || data.company_url.length > 2048) throw new Error("company_url must be a valid HTTPS URL.");
      const parsed = new URL(data.company_url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Only public HTTPS company URLs are accepted.");
    }
  }

  if (type === "offer_draft") {
    for (const field of ["buyer_name", "product", "quantity", "currency"]) {
      if (typeof data[field] !== "string" || !(data[field] as string).trim()) throw new Error(field + " is required.");
    }
    if (typeof data.unit_price !== "number" || !Number.isFinite(data.unit_price) || data.unit_price <= 0) {
      throw new Error("unit_price must be a positive number approved by the seller.");
    }
  }
}

async function tavilyRequest(endpoint: "search" | "extract", payload: Record<string, unknown>, key: string) {
  const response = await fetch(`https://api.tavily.com/${endpoint}`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Research provider error (${response.status}): ${detail}`);
  }
  return await response.json();
}

async function runBuyerResearch(data: Record<string, unknown>, tavilyKey: string) {
  const product = String(data.product).trim();
  const market = String(data.target_market).trim();
  const query = `companies importing, buying, distributing or wholesaling ${product} in ${market}; importers, distributors, food traders and procurement contacts`;

  const search = await tavilyRequest("search", {
    query,
    search_depth: "basic",
    topic: "general",
    max_results: 8,
    include_answer: false,
    include_raw_content: false,
  }, tavilyKey);

  const results = Array.isArray(search.results) ? search.results.slice(0, 8) : [];
  let websiteExtraction: unknown = null;
  const companyUrl = typeof data.company_url === "string" ? data.company_url.trim() : "";

  if (companyUrl) {
    const extracted = await tavilyRequest("extract", {
      urls: [companyUrl],
      query: `${product} products, import/export, company profile, contact and procurement information`,
      chunks_per_source: 4,
      extract_depth: "basic",
      format: "markdown",
    }, tavilyKey);
    websiteExtraction = extracted.results?.[0] ?? null;
  }

  return {
    provider: "Tavily Web Search and Extract",
    search_query: query,
    searched_at: new Date().toISOString(),
    result_count: results.length,
    results: results.map((item: Record<string, unknown>) => ({
      title: item.title ?? null,
      url: item.url ?? null,
      content: typeof item.content === "string" ? item.content.slice(0, 3000) : null,
      score: item.score ?? null,
      published_date: item.published_date ?? null,
    })),
    company_website: websiteExtraction,
    limitations: [
      "Search snippets and extracted website content are leads, not proof that a company is a verified buyer.",
      "Verify company identity, import history, contacts, product specifications and payment capability independently.",
      "No email, WhatsApp, call, quote, payment or commercial commitment is made by this function.",
    ],
    requires_human_review: true,
    external_actions_enabled: false,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey || !anonKey) return json({ error: "Server configuration is incomplete." }, 500);
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const userClient = createClient(supabaseUrl, anonKey, {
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
    status: "queued",
    input_data: inputData,
    created_by: userData.user.id,
  }).select("id,agent_type,status,created_at").single();
  if (insertError || !run) return json({ error: "Could not create agent run." }, 500);

  try {
    let output: Record<string, unknown>;

    if (agentType === "buyer_research") {
      const tavilyKey = Deno.env.get("TAVILY_API_KEY");
      if (!tavilyKey) {
        await admin.from("agent_runs").update({ status: "failed", output_data: { error: "TAVILY_API_KEY secret is not configured." }, completed_at: new Date().toISOString() }).eq("id", run.id);
        return json({ error: "Research is not configured yet. Add TAVILY_API_KEY in Supabase Function Secrets.", run_id: run.id }, 503);
      }

      const research = await runBuyerResearch(inputData, tavilyKey);
      const sources = research.results as Array<Record<string, unknown>>;
      for (const source of sources) {
        if (typeof source.url === "string" && source.url.startsWith("https://")) {
          await admin.from("agent_sources").insert({
            agent_run_id: run.id,
            source_url: source.url,
            source_title: typeof source.title === "string" ? source.title : null,
            notes: typeof source.content === "string" ? source.content.slice(0, 1500) : null,
          });
        }
      }
      if (typeof inputData.company_url === "string" && inputData.company_url.startsWith("https://")) {
        await admin.from("agent_sources").insert({
          agent_run_id: run.id,
          source_url: inputData.company_url,
          source_title: "User-supplied company website",
          notes: "Website extraction was requested; see output_data.company_website.",
        });
      }
      output = { mode: "live_web_research", agent_type: agentType, ...research };
    } else {
      output = {
        mode: "scaffold",
        agent_type: agentType,
        message: "Request recorded. This agent type is not connected to a live AI provider yet.",
        requires_human_review: true,
        external_actions_enabled: false,
        next_steps: agentType === "lead_qualification"
          ? ["Assess product fit, destination, volume and evidence quality.", "Mark unknown information as unknown.", "Request administrator review."]
          : agentType === "offer_draft"
          ? ["Prepare a draft only from seller-entered commercial terms.", "Verify Incoterm, port, packaging, validity and payment terms.", "Obtain seller approval before sending."]
          : ["Summarize buyer proposal and seller constraints.", "Prepare a counter-offer draft with assumptions clearly marked.", "Require administrator approval before any communication."],
      };
    }

    const { error: updateError } = await admin.from("agent_runs").update({
      status: "completed",
      output_data: output,
      completed_at: new Date().toISOString(),
    }).eq("id", run.id);
    if (updateError) throw new Error("Could not save agent output.");

    return json({ run_id: run.id, status: "completed", output }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research failed.";
    await admin.from("agent_runs").update({
      status: "failed",
      output_data: { error: message },
      completed_at: new Date().toISOString(),
    }).eq("id", run.id);
    return json({ error: message, run_id: run.id }, 502);
  }
});
