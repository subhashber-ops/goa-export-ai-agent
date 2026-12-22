import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  try {
    // Reject malformed test/client payloads with a clear 400 instead of an opaque 500.
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return reply(400, { error: "Request body must be a JSON object." });
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return reply(400, { error: "Invalid JSON request body. Send one valid JSON object." });
    }

    const action = body.action;
    const payment_id = body.payment_id;
    const paypal_order_id = body.paypal_order_id;

    if (action !== "create-order" && action !== "capture-order") {
      return reply(400, { error: "Invalid action. Use create-order or capture-order." });
    }
    if (typeof payment_id !== "string" || !payment_id.trim()) {
      return reply(400, { error: "A valid payment_id is required." });
    }
    if (action === "capture-order" &&
        (typeof paypal_order_id !== "string" || !paypal_order_id.trim())) {
      return reply(400, { error: "A valid paypal_order_id is required for capture-order." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const clientId = Deno.env.get("PAYPAL_CLIENT_ID");
    const clientSecret = Deno.env.get("PAYPAL_SECRET");
    const baseUrl = Deno.env.get("PAYPAL_BASE_URL");

    if (!supabaseUrl || !serviceKey || !clientId || !clientSecret || !baseUrl) {
      return reply(500, { error: "Payment service is not fully configured." });
    }
    const paypalHost = new URL(baseUrl).hostname;
    if (!["api-m.sandbox.paypal.com", "api-m.paypal.com"].includes(paypalHost)) {
      return reply(500, { error: "PAYPAL_BASE_URL must be the official PayPal API endpoint." });
    }

    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: payment, error: paymentError } = await db
      .from("payments")
      .select("id, order_id, amount, currency, payment_status, reference")
      .eq("id", payment_id)
      .single();

    if (paymentError || !payment) return reply(404, { error: "Payment request not found." });
    if (payment.payment_status !== "Pending") return reply(409, { error: "This payment is not pending." });

    const amount = Number(payment.amount);
    const currency = String(payment.currency || "USD").toUpperCase();
    if (!Number.isFinite(amount) || amount <= 0 || !/^[A-Z]{3}$/.test(currency)) {
      return reply(400, { error: "The payment amount or currency is invalid. Contact the exporter." });
    }

    const authResponse = await fetch(baseUrl + "/v1/oauth2/token", {
      method: "POST",
      headers: {
        "Authorization": "Basic " + btoa(clientId + ":" + clientSecret),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    const authData = await authResponse.json();
    if (!authResponse.ok || !authData.access_token) {
      console.error("PayPal OAuth failed", authData);
      return reply(502, { error: "Could not connect to PayPal. Please contact the exporter." });
    }

    if (action === "create-order") {
      const createResponse = await fetch(baseUrl + "/v2/checkout/orders", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + authData.access_token,
          "Content-Type": "application/json",
          "Prefer": "return=representation",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [{
            reference_id: payment.id,
            custom_id: payment.order_id || payment.id,
            amount: { currency_code: currency, value: amount.toFixed(2) },
            description: "GOA EXPORT ENTERPRISES trade payment",
          }],
          application_context: {
            brand_name: "GOA EXPORT ENTERPRISES",
            user_action: "PAY_NOW",
            return_url: "https://subhashber-ops.github.io/goa-export-ai-agent/payment.html?payment_id=" + encodeURIComponent(payment.id),
            cancel_url: "https://subhashber-ops.github.io/goa-export-ai-agent/payment.html?payment_id=" + encodeURIComponent(payment.id) + "&cancelled=1",
          },
        }),
      });
      const order = await createResponse.json();
      if (!createResponse.ok || !order.id) {
        console.error("PayPal create order failed", order);
        return reply(502, { error: "PayPal could not create the order." });
      }
      const approval = (order.links || []).find((link: { rel: string; href: string }) => link.rel === "approve");
      if (!approval?.href) return reply(502, { error: "PayPal approval link was not returned." });

      const { error: updateError } = await db.from("payments")
        .update({ reference: order.id })
        .eq("id", payment.id).eq("payment_status", "Pending");
      if (updateError) {
        console.error("Could not save PayPal order reference", updateError);
        return reply(500, { error: "Could not save the payment reference." });
      }
      return reply(200, { approval_url: approval.href, paypal_order_id: order.id });
    }

    if (typeof paypal_order_id !== "string" || !paypal_order_id || payment.reference !== paypal_order_id) {
      return reply(400, { error: "PayPal order reference does not match this payment." });
    }
    const captureResponse = await fetch(baseUrl + "/v2/checkout/orders/" + encodeURIComponent(paypal_order_id) + "/capture", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + authData.access_token,
        "Content-Type": "application/json",
        "Prefer": "return=representation",
      },
    });
    const capture = await captureResponse.json();
    if (!captureResponse.ok || capture.status !== "COMPLETED") {
      console.error("PayPal capture not completed", capture);
      return reply(402, { error: "PayPal has not confirmed the payment. Do not treat this order as paid." });
    }

    const captureUnit = capture.purchase_units?.[0];
    const capturePayment = captureUnit?.payments?.captures?.[0];
    const capturedAmount = Number(capturePayment?.amount?.value);
    const capturedCurrency = String(capturePayment?.amount?.currency_code || "").toUpperCase();
    if (capturedAmount !== amount || capturedCurrency !== currency || captureUnit?.reference_id !== payment.id) {
      console.error("PayPal capture amount/reference mismatch", capture);
      return reply(409, { error: "Captured payment details did not match the payment request. Contact support." });
    }

    const captureId = String(capturePayment.id || paypal_order_id);
    const { error: paidError } = await db.from("payments")
      .update({ payment_status: "Paid", reference: captureId })
      .eq("id", payment.id).eq("payment_status", "Pending").eq("reference", paypal_order_id);
    if (paidError) {
      console.error("Could not update payment row", paidError);
      return reply(500, { error: "Payment was received but the record needs admin verification. Contact support." });
    }
    if (payment.order_id) {
      const { error: orderError } = await db.from("orders")
        .update({ payment_status: "Paid" }).eq("id", payment.order_id);
      if (orderError) console.error("Could not update order payment status", orderError);
    }
    return reply(200, { status: "COMPLETED", message: "Payment received successfully.", capture_id: captureId });
  } catch (error) {
    console.error("paypal-checkout error", error);
    return reply(500, { error: "Unexpected payment service error." });
  }
});
