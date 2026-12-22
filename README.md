# GOA EXPORT ENTERPRISES — Website & AI Export Platform

This repository is the starting point for the GOA EXPORT ENTERPRISES web presence and future export workflow tools.

## Website
The responsive static website is in `index.html`, styled by `styles.css`, and configured in `site-config.js`.

## Run locally
Open `index.html` in a browser. No build step is required.

## Publish with GitHub Pages
1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions**.
3. Push a commit to `main` or manually run the workflow.
4. GitHub displays the published URL under **Settings → Pages**.

## Before public launch
- Replace the placeholder email, phone and WhatsApp details in `site-config.js`.
- Replace `example.com` in canonical metadata, `robots.txt` and `sitemap.xml` after the final domain is known.
- Verify all product specifications, origin statements, certifications, supply capacity, pricing and payment terms before publishing them.
- The enquiry form currently opens the visitor's mail app; it does not store enquiries on a server.
- Do not commit credentials, API keys, payment secrets or personal customer data.

## Planned AI platform
The repository name reflects a future export AI platform. Autonomous buyer research, supplier verification, messaging, payment processing and database features are not implemented by this static website.

## PayPal Checkout (manual deployment required)
The customer checkout page is `payment.html`. The server-side Edge Function source is `supabase/functions/paypal-checkout/index.ts`; it creates PayPal orders from a pre-created pending row in `public.payments` and confirms captures server-side. It never accepts a customer-supplied amount.

### Finish setup in Supabase
1. In Edge Functions, open `paypal-checkout` → Code → `index.ts`. Replace the demo code with the complete contents of `supabase/functions/paypal-checkout/index.ts` from this repository, then Deploy.
2. Keep the existing Edge Function secrets `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, and `PAYPAL_BASE_URL`. `PAYPAL_BASE_URL` must be exactly `https://api-m.sandbox.paypal.com` for sandbox testing or `https://api-m.paypal.com` for live payments. Never put the PayPal secret in this repository.
3. Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` automatically in the function runtime. Do not publish or share the service-role key.
4. In Supabase Table Editor, create a row in `public.payments` for an invoice: set `order_id` if it belongs to an existing order, set `amount`, set `currency` (for example USD), set `payment_status` to `Pending`, and leave `reference` empty.
5. Share the checkout URL with the customer: `https://subhashber-ops.github.io/goa-export-ai-agent/payment.html?payment_id=PAYMENT_ROW_UUID`.

### Important
- First test with PayPal Sandbox credentials and sandbox base URL. Do not use real customer funds until the sandbox flow is verified.
- The payment page is a static GitHub Pages page; all payment credentials and amount validation stay server-side.
- This repository commit does not itself deploy the Edge Function to Supabase. Supabase deployment and a successful sandbox payment test are still required.
