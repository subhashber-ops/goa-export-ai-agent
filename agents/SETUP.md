# Deploy the GOA AI Agent scaffold

The GitHub commits create the source files only. They do not run SQL or deploy Supabase Edge Functions.

## 1. Apply the database migration
1. Open the Supabase project currently used by the website.
2. Open SQL Editor and start a new query.
3. Copy and run `supabase/migrations/20261223_ai_agents.sql`.
4. Confirm these tables exist: `agent_runs`, `agent_approvals`, and `agent_sources`.
5. Confirm your administrator's Auth UUID exists in `public.admin_users`. Do not make agent tables public.

## 2. Deploy the Edge Function
Using the Supabase CLI in a trusted local development environment:
```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy ai-agent
```
The function uses the Supabase-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` server secrets. Never copy the service-role key into GitHub, HTML or JavaScript.

Configure the function's `SUPABASE_ANON_KEY` secret if it is not injected in your project runtime. Keep `ALLOWED_ORIGIN` restricted to the final published website origin.

## 3. Current implementation status
- Database migration: source committed, not yet applied.
- Edge Function: source committed, not yet deployed.
- AI provider integration: not yet configured. The endpoint returns a scaffold task brief and clearly reports that live inference is not enabled.
- Web research: not yet connected.
- Admin agent UI: not yet built.
- Automated messages, voice calls, offer acceptance and payments: disabled by design.

## 4. Safe validation
Call the deployed function with an administrator access token:
```sh
curl -i 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-agent' \
  -H 'Authorization: Bearer YOUR_ADMIN_ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"agent_type":"buyer_research","input_data":{"company_url":"https://example.org"}}'
```
Expected initial response: HTTP 202 with `status: pending_approval`, `mode: scaffold`, and `external_actions_enabled: false`.

Test authentication failures as well. Do not include real buyer personal data in test payloads.

## 5. Next development tasks
1. Add an authenticated admin screen to submit and review agent runs.
2. Connect an AI provider with a server-side secret and structured output validation.
3. Connect an approved public-web research provider and source capture.
4. Implement human approval before any outbound communication or commercial action.
