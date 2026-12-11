// Mirrors render_template and attribute_text in farm-solution-api's src/actions/shapefile.rs,
// so the import preview shows exactly the names and codes the API will save.

const DANGLING = new Set([..."-·/,;:|_"]);

export function attributeText(
  attributes: Record<string, unknown>,
  name: string,
) {
  const entry = Object.entries(attributes ?? {}).find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  );
  const value = entry?.[1];
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number") return String(value);
  return null;
}

export function renderTemplate(
  attributes: Record<string, unknown>,
  template: string,
) {
  const filled = template.replace(
    /\{([^}]*)\}/g,
    (_, name: string) => attributeText(attributes, name.trim()) ?? "",
  );
  let text = filled.split(/\s+/).filter(Boolean).join(" ");
  let start = 0;
  let end = text.length;
  while (start < end && (DANGLING.has(text[start]) || text[start] === " "))
    start++;
  while (end > start && (DANGLING.has(text[end - 1]) || text[end - 1] === " "))
    end--;
  text = [...text.slice(start, end)].slice(0, 255).join("");
  return text || null;
}

export function placeholder(attribute: string) {
  return `{${attribute}}`;
}
