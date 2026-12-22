(() => {
  const endpoint = "https://vzmnbgnfzocsgekpmmxj.supabase.co/functions/v1/paypal-checkout";
  const params = new URLSearchParams(location.search);
  const paymentId = params.get("payment_id");
  const token = params.get("token");
  const status = document.getElementById("payment-status");
  const button = document.getElementById("pay-button");
  async function callFunction(payload) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Payment service request failed.");
    return data;
  }
  if (!paymentId) {
    status.textContent = "Payment link is incomplete. Please contact GOA EXPORT ENTERPRISES.";
    return;
  }
  if (params.get("cancelled") === "1") {
    status.textContent = "Payment was cancelled. No payment has been confirmed. You may retry using this link or contact the exporter.";
    return;
  }
  if (token) {
    status.textContent = "Verifying payment with PayPal…";
    callFunction({ action: "capture-order", payment_id: paymentId, paypal_order_id: token })
      .then(data => { status.textContent = data.message || "Payment confirmed."; })
      .catch(error => { status.textContent = "Payment confirmation failed: " + error.message + " Please contact the exporter before trying again."; });
    return;
  }
  button.hidden = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "Connecting securely to PayPal…";
    try {
      const data = await callFunction({ action: "create-order", payment_id: paymentId });
      if (!data.approval_url || !data.approval_url.startsWith("https://www.paypal.com/") && !data.approval_url.startsWith("https://www.sandbox.paypal.com/")) {
        throw new Error("PayPal returned an invalid approval link.");
      }
      location.href = data.approval_url;
    } catch (error) {
      status.textContent = "Could not start payment: " + error.message;
      button.disabled = false;
    }
  });
  status.textContent = "Your secure payment link is ready. Continue to PayPal when you are ready.";
})();
