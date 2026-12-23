# GOA EXPORT ENTERPRISES — AI Agent Platform

This folder contains the first implementation scaffold for an approval-first export operations agent platform.

## Scope in this version
- Buyer research workflow: accept a buyer/company URL or profile and create a structured research brief.
- Lead qualification: score only from supplied/verified evidence; unknown facts stay unknown.
- Offer drafting: prepare an editable quotation/offer from seller-approved product and commercial inputs.
- Negotiation assistant: create a counter-offer recommendation; never send or accept it automatically.
- Audit trail: log every request, generated draft, approval and action outcome.

## Safety and commercial controls
1. Agents do not execute email, WhatsApp, calls, payments, refunds, purchase orders or contract commitments.
2. External actions require a future authenticated admin approval flow and a separate integration with scoped credentials.
3. Never store API keys in source control or browser code. Use server-side environment secrets.
4. Buyer/company claims must include source URLs and retrieval timestamps. Unsupported fields are null/unknown.
5. Never invent stock, origin, certificates, prices, delivery dates, payment terms or export eligibility.
6. Store minimum personal data and restrict all records to authenticated administrators.

## Deployment plan
- Deploy this API as a Supabase Edge Function or another server runtime.
- Configure server-side AI provider credentials as environment secrets.
- Apply the SQL migration in `../supabase/migrations/20261223_ai_agents.sql`.
- Test with synthetic buyer data before using real commercial leads.

## API
See `../supabase/functions/ai-agent/index.ts` for the Edge Function entry point and the request contract.
