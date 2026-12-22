(() => {
  const config = window.GOA_SITE_CONFIG || {};
  const email = (config.email || "").trim();
  const phone = (config.phone || "").trim();
  const whatsapp = (config.whatsapp || "").trim();
  const emailLink = document.getElementById("email-link");
  const phoneLink = document.getElementById("phone-link");

  if (email) {
    emailLink.href = "mailto:" + email;
    emailLink.textContent = email;
  } else {
    emailLink.href = "#contact";
    emailLink.textContent = "Business email to be configured";
  }
  if (phone) {
    phoneLink.href = "tel:" + phone.replace(/[^+\d]/g, "");
    phoneLink.textContent = phone;
  } else {
    phoneLink.href = "#contact";
    phoneLink.textContent = "Business phone to be configured";
  }

  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.getElementById("nav");
  menuButton.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }));

  document.querySelectorAll("[data-product]").forEach(button => button.addEventListener("click", () => {
    document.querySelector('[name="product"]').value = button.dataset.product;
    document.getElementById("contact").scrollIntoView({behavior: "smooth"});
  }));

  const form = document.getElementById("enquiry-form");
  const status = document.getElementById("form-status");
  const submitButton = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!email) {
      status.textContent = "The business email is not configured. Please contact the website owner.";
      return;
    }

    const data = new FormData(form);
    const payload = {
      name: data.get("name"),
      email: data.get("email"),
      product: data.get("product"),
      quantity: data.get("quantity"),
      destination: data.get("destination"),
      details: data.get("details"),
      _subject: "New GOA EXPORT ENTERPRISES enquiry — " + data.get("product")
    };

    submitButton.disabled = true;
    status.textContent = "Sending your enquiry…";
    try {
      const response = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(email), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok || result.success !== "true" && result.success !== true) {
        throw new Error(result.message || "The form service did not accept the enquiry.");
      }
      status.textContent = "Thank you. Your enquiry has been submitted successfully.";
      form.reset();
    } catch (error) {
      status.textContent = "The enquiry could not be sent right now. Please email " + email + " directly.";
    } finally {
      submitButton.disabled = false;
    }
  });

  if (whatsapp) {
    const link = document.createElement("a");
    link.href = "https://wa.me/" + whatsapp.replace(/\D/g, "");
    link.textContent = "WhatsApp";
    link.rel = "noopener noreferrer";
    document.querySelector(".contact-details").appendChild(link);
  }
  document.getElementById("year").textContent = new Date().getFullYear();
})();