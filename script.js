(() => {
  const config = window.GOA_SITE_CONFIG || {};
  const email = (config.email || "").trim();
  const phone = (config.phone || "").trim();
  const whatsapp = (config.whatsapp || "").trim();
  const emailLink = document.getElementById("email-link");
  const phoneLink = document.getElementById("phone-link");
  if (email) { emailLink.href = "mailto:" + email; emailLink.textContent = email; }
  else { emailLink.href = "#contact"; emailLink.textContent = "Business email to be configured"; }
  if (phone) { phoneLink.href = "tel:" + phone.replace(/[^+\\d]/g, ""); phoneLink.textContent = phone; }
  else { phoneLink.href = "#contact"; phoneLink.textContent = "Business phone to be configured"; }
  const menuButton = document.querySelector(".menu-toggle"), nav = document.getElementById("nav");
  menuButton.addEventListener("click", () => { const open = nav.classList.toggle("open"); menuButton.setAttribute("aria-expanded", String(open)); });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => { nav.classList.remove("open"); menuButton.setAttribute("aria-expanded", "false"); }));
  document.querySelectorAll("[data-product]").forEach(button => button.addEventListener("click", () => { document.querySelector('[name="product"]').value = button.dataset.product; document.getElementById("contact").scrollIntoView({behavior:"smooth"}); }));
  const form = document.getElementById("enquiry-form"), status = document.getElementById("form-status"), submitButton = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const data = new FormData(form);
    const payload = {name:data.get("name"),email:data.get("email"),phone:data.get("phone"),product:data.get("product"),quantity:data.get("quantity"),destination:data.get("destination"),details:data.get("details") || "",_subject:"New GOA EXPORT ENTERPRISES enquiry — "+data.get("product")};
    submitButton.disabled = true; status.textContent = "Submitting your enquiry…";
    try {
      if (config.supabaseUrl && config.supabaseAnonKey && window.supabase) {
        const db = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
        const {error} = await db.from("enquiries").insert([{name:payload.name,email:payload.email,phone:payload.phone,product:payload.product,quantity:payload.quantity,destination:payload.destination,details:payload.details,status:"New"}]);
        if (error) throw error;
        status.textContent = "Thank you. Your enquiry has been saved successfully.";
      } else if (email) {
        const response = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(email), {method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(payload)});
        const result = await response.json();
        if (!response.ok || result.success !== "true" && result.success !== true) throw new Error(result.message || "Form service error");
        status.textContent = "Thank you. Your enquiry has been submitted by email. Database storage is not configured yet.";
      } else throw new Error("No enquiry service is configured.");
      form.reset();
    } catch (error) { status.textContent = "Could not submit: " + (error.message || "Please try again later."); }
    finally { submitButton.disabled = false; }
  });
  if (whatsapp) { const link=document.createElement("a"); link.href="https://wa.me/"+whatsapp.replace(/\\D/g,""); link.textContent="WhatsApp"; link.rel="noopener noreferrer"; document.querySelector(".contact-details").appendChild(link); }
  document.getElementById("year").textContent = new Date().getFullYear();
})();
