// Local demonstration only: no sending, uploads or storage.

  const form = document.querySelector<HTMLFormElement>("#sample-form");
  const part = document.querySelector<HTMLSelectElement>("#sample-part");
  const details = document.querySelector<HTMLTextAreaElement>("#sample-details");
  const result = document.querySelector<HTMLElement>("#sample-result");
  const message = document.querySelector<HTMLElement>("#sample-message");
  if (form && part && details && result && message) {
    form.hidden = false;
    const reset = () => { result.hidden = true; message.textContent = ""; };
    form.addEventListener("input", reset);
    form.addEventListener("change", reset);
    document.querySelectorAll<HTMLAnchorElement>("[data-part]").forEach(link => link.addEventListener("click", () => { part.value = link.dataset.part ?? ""; reset(); }));
    form.addEventListener("submit", event => {
      event.preventDefault();
      message.textContent = `Hello, I would like to discuss ${part.value.toLowerCase()}. ${details.value.trim() || "I can share the drawing, material, quantity and delivery requirement."}`;
      result.hidden = false;
      document.querySelector<HTMLElement>("#sample-result-title")?.focus();
    });
  }
