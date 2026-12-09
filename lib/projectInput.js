// Server-side cleanup of project data from the admin form: keep only the
// fields the chosen category uses, trim strings, and validate links.
import { WORK_CATEGORIES, FIELDS, categorize, getCategory } from "@/lib/workCategories";

const ALL_FIELD_KEYS = Object.keys(FIELDS);

const isHttpUrl = (v) => {
  try { return ["http:", "https:"].includes(new URL(v).protocol); } catch { return false; }
};
// Older projects may still hold base64 images until the dashboard migration
// is run; accept them so those projects stay editable. New uploads are URLs.
const isImageRef = (v) => isHttpUrl(v) || /^data:image\//.test(v);

const cleanList = (v) =>
  (Array.isArray(v) ? v : String(v ?? "").split(","))
    .map((s) => String(s).trim())
    .filter(Boolean);

export function cleanProjectInput(body) {
  const title = String(body.title ?? "").trim();
  if (!title) throw new Error("Title is required");

  const cat = getCategory(categorize(body.category)) ?? WORK_CATEGORIES.at(-1);
  const out = { title, category: cat.label };
  const unset = {};
  const links = {};

  for (const key of ALL_FIELD_KEYS) {
    const def = FIELDS[key];
    const used = cat.fields.includes(key);
    const target = def.path ?? key;

    if (!used) {
      unset[target] = "";
      continue;
    }

    const raw = def.path ? body.links?.[key] ?? body[key] : body[key];
    let value;
    switch (def.type) {
      case "tags":
      case "multi":
      case "images":
        value = cleanList(raw);
        if (def.type === "images" && value.some((u) => !isImageRef(u))) {
          throw new Error("Screenshots must be uploaded images");
        }
        break;
      case "url":
      case "image":
      case "pdf":
        value = String(raw ?? "").trim();
        if (value && !(def.type === "image" ? isImageRef(value) : isHttpUrl(value))) {
          throw new Error(`${def.label} must be a full https:// link`);
        }
        break;
      default:
        value = String(raw ?? "").trim();
    }

    if (def.required && (!value || (Array.isArray(value) && !value.length))) {
      throw new Error(`${def.label} is required for ${cat.label}`);
    }
    if (def.path) links[key] = value;
    else out[key] = value;
  }

  // Graphic design needs something to show: a thumbnail or a PDF (page 1)
  if (cat.slug === "graphic-design" && !out.thumbnail && !out.pdf) {
    throw new Error("Add a thumbnail or a PDF (its first page becomes the thumbnail)");
  }

  out.hidden = Boolean(body.hidden);
  out.hideFromHome = Boolean(body.hideFromHome);

  if (Object.keys(links).length) {
    for (const [k, v] of Object.entries(links)) out[`links.${k}`] = v;
  }
  return { set: out, unset };
}
