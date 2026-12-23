# Agent specifications

## 1. Autonomous Buyer Research Agent
Inputs: buyer/company website, destination market, product of interest.
Outputs: company profile, evidence-linked business activity, likely import/product fit, publicly listed contact channels, unanswered questions and confidence.
Guardrails: public sources only; no invented buyer contacts, purchasing history or financial status; cite source URL and date for each finding.

## 2. Lead Qualification Agent
Inputs: research brief and seller-approved product catalogue.
Outputs: fit score with transparent sub-scores for product match, destination, quantity fit and evidence quality.
Guardrails: missing information is not treated as a positive signal; a score never guarantees buyer legitimacy.

## 3. Export Offer Drafting Agent
Inputs: seller-approved price, quantity, grade/specification, packing, Incoterm, loading port, destination, validity and payment conditions.
Outputs: editable email/quotation draft and a list of fields requiring confirmation.
Guardrails: never invent a price, stock availability, certificate, origin, shipping date or Incoterm.

## 4. Negotiation Assistant
Inputs: buyer's written offer, seller's minimum price and approved commercial boundaries.
Outputs: negotiation summary, risks, optional counter-offer drafts.
Guardrails: approval mode only; cannot accept offers, sign contracts, alter bank details or send communications.

## Rollout stages
1. Store agent requests and audit records (current scaffold).
2. Connect AI inference and permitted web research with source capture.
3. Add admin dashboard for review/approval and scoped communication integrations.
4. Run sandbox tests and security review before production.
