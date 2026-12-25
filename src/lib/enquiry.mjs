// Pure enquiry rules; hidden or unrelated answers never leak into another intent.
export function fieldState(service, stage) {
  const benefits = service === "benefits";
  return { benefits, production: benefits && ["producing", "expanding"].includes(stage), machinery: benefits && ["planning", "producing", "expanding"].includes(stage) };
}
export function benefitsLines(values) {
  const state = fieldState(values.service, values.stage);
  if (!state.benefits) return [];
  const stages = { planning: "Planning a manufacturing unit", producing: "Production has started", expanding: "Expanding an existing unit" };
  return [`Location: ${String(values.district ?? "").trim()}, ${values.state ?? ""}`, `Stage: ${stages[values.stage] ?? "Not supplied"}`, `Udyam: ${values.udyam || "Not supplied"}`, ...(state.production ? [`Production start: ${values.production || "Not supplied"}`] : []), ...(state.machinery ? [`Machinery: ${values.machinery || "Not supplied"}`] : [])];
}

export function websiteFieldState(service, stage) {
  const website = service === "website";
  return { website, url: website && ["We need to replace an existing website", "We need changes to an existing website"].includes(stage) };
}

// Optional website answers are included only when relevant, even after changing status or service.
export function websiteLines(values) {
  const state = websiteFieldState(values.service, values["website-stage"]);
  if (!state.website) return [];
  return [["Website status", values["website-stage"]], ["Business location", values["website-location"]],
    ["Current website", state.url ? values["website-url"] : ""]].filter(([, value]) => String(value ?? "").trim())
    .map(([label, value]) => `${label}: ${String(value).trim()}`);
}
