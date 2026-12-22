(() => {
  const config = window.GOA_SITE_CONFIG || {};
  const email = (config.email || "").trim();
  const phone = (config.phone || "").trim();
  const whatsapp = (config.whatsapp || "").trim();
  const emailLink = document.getElementById("email-link");
  const phoneLink = document.getElementById("phone-link");
  if (email && email !== "business@example.com") {
    emailLink.href = "mailto:" + email;
    emailLink.textContent = email;
  } else {
    emailLink.href = "#contact";
    emailLink.textContent = "Business email to be configured";
  }
  if (phone) {
    emailLink.insertAdjacentText("afterend", "");
    phoneLink.href = "tel:" + phone.replace(/[^+\\d]/g, "");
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
    document.getElementById("contact").scrollIntoView({behavior:"smooth"});
  }));
  document.getElementById("enquiry-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const status = document.getElementById("form-status");
    if (!email || email === "business@example.com") {
      status.textContent = "Please add your verified business email in site-config.js before using this form.";
      return;
    }
    const data = new FormData(form);
    const subject = encodeURIComponent("Export enquiry — " + data.get("product"));
    const body = encodeURIComponent(
      "Name: " + data.get("name") + "\\nEmail: " + data.get("email") +
      "\\nProduct: " + data.get("product") + "\\nQuantity: " + data.get("quantity") +
      "\\nDestination: " + data.get("destination") + "\\nDetails: " + data.get("details")
    );
    status.textContent = "Opening your email app with the enquiry details.";
    window.location.href = "mailto:" + email + "?subject=" + subject + "&body=" + body;
  });
  if (whatsapp) {
    const link = document.createElement("a");
    link.href = "https://wa.me/" + whatsapp.replace(/\\D/g, "");
    link.textContent = "WhatsApp";
    link.rel = "noopener noreferrer";
    document.querySelector(".contact-details").appendChild(link);
  }
  document.getElementById("year").textContent = new Date().getFullYear();
})();