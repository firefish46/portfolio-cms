// Work categories: shown on /works, and they decide which fields the admin
// project form asks for. A project's `category` stores the label; older
// free-text categories ("Web App", "Branding", …) are mapped by keywords.

// ── Field catalogue ───────────────────────────────────────────────────────
// key → how the admin form renders it and where it is stored on a Project.
export const FIELDS = {
  description: { label: "Description", type: "textarea" },
  role:        { label: "My role", type: "text", placeholder: "e.g. Lead developer" },
  tools:       { label: "Tech used", type: "tags", placeholder: "React, Node.js, MongoDB" },
  images:      { label: "Screenshots", type: "images" },
  link:        { label: "Live link", type: "url", placeholder: "https://…" },
  source:      { label: "Source code", type: "url", placeholder: "https://github.com/…", path: "links.source" },
  playStore:   { label: "Google Play link", type: "url", placeholder: "https://play.google.com/…", path: "links.playStore" },
  appStore:    { label: "App Store link", type: "url", placeholder: "https://apps.apple.com/…", path: "links.appStore" },
  download:    { label: "Download link", type: "url", placeholder: "https://… (installer or releases page)", path: "links.download" },
  platforms:   { label: "Platforms", type: "multi" },
  designTypes: { label: "Design type", type: "multi", allowCustom: true },
  thumbnail:   { label: "Thumbnail", type: "image" },
  pdf:         { label: "PDF file", type: "pdf" },
};

export const DESIGN_TYPES = [
  "Logo Design", "Brochure", "Sticker", "Calendar", "Poster", "Flyer",
  "Business Card", "Banner", "Packaging", "Social Media Post", "Book Cover", "Letterhead",
];

export const WORK_CATEGORIES = [
  {
    slug: "graphic-design",
    label: "Graphic Design",
    blurb: "Logos, brochures, stickers, calendars and print.",
    keywords: ["graphic", "brand", "logo", "identity", "poster", "illustrat", "print", "brochure", "sticker", "calendar", "flyer", "visual", "ui/ux", "ux", "ui design", "figma", "design"],
    fields: ["designTypes", "thumbnail", "pdf"],
    options: { designTypes: DESIGN_TYPES },
  },
  {
    slug: "websites",
    label: "Websites",
    blurb: "Marketing sites, web apps and dashboards.",
    keywords: ["website", "web", "landing", "saas", "dashboard", "frontend", "front-end", "full stack", "fullstack", "cms", "e-commerce", "ecommerce", "next", "react"],
    fields: ["description", "role", "tools", "images", "link", "source"],
  },
  {
    slug: "mobile-app",
    label: "Mobile App",
    blurb: "iOS and Android apps, built to feel native.",
    keywords: ["mobile", "android", "ios", "iphone", "kotlin", "swift"],
    fields: ["description", "role", "tools", "images", "playStore", "appStore", "source"],
  },
  {
    slug: "cross-platform",
    label: "Cross-platform App",
    blurb: "One codebase running on phones, desktop and the web.",
    keywords: ["cross-platform", "cross platform", "multi-platform", "multiplatform", "flutter", "react native", "kmp", "maui"],
    fields: ["description", "role", "tools", "images", "platforms", "link", "playStore", "appStore", "download", "source"],
    options: { platforms: ["Android", "iOS", "Web", "Windows", "macOS", "Linux"] },
  },
  {
    slug: "desktop-app",
    label: "Desktop App",
    blurb: "Windows, macOS and Linux applications.",
    keywords: ["desktop", "electron", "tauri", "windows app", "wpf", "winforms", "macos app", "linux app", "qt"],
    fields: ["description", "role", "tools", "images", "platforms", "download", "source"],
    options: { platforms: ["Windows", "macOS", "Linux"] },
  },
  {
    slug: "others",
    label: "Others",
    blurb: "Experiments, tools and everything in between.",
    keywords: [],
    fields: ["description", "role", "tools", "images", "link", "source"],
  },
];

const BY_SLUG = Object.fromEntries(WORK_CATEGORIES.map((c) => [c.slug, c]));

export function getCategory(slug) {
  return BY_SLUG[slug] ?? null;
}

/** Map a project's category text to a category slug. */
export function categorize(text = "") {
  const t = String(text).toLowerCase().trim();
  if (!t) return "others";

  // Exact label or slug first (what the admin form saves)
  for (const c of WORK_CATEGORIES) {
    if (t === c.label.toLowerCase() || t === c.slug) return c.slug;
  }
  if (t === "app" || t === "apps") return "mobile-app";
  // Most specific first: cross-platform and desktop before mobile/web
  for (const slug of ["cross-platform", "desktop-app", "mobile-app", "graphic-design", "websites"]) {
    if (BY_SLUG[slug].keywords.some((k) => t.includes(k))) return slug;
  }
  return "others";
}

/** The category config for a project (by its stored category text). */
export function categoryOf(project) {
  return BY_SLUG[categorize(project?.category)];
}

/**
 * Page 1 of a Cloudinary-hosted PDF as a JPG, e.g.
 * …/image/upload/v1/folder/file.pdf → …/image/upload/pg_1,w_1600,c_limit/v1/folder/file.jpg
 */
export function pdfPreview(url) {
  if (!url || !/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url) || !/\.pdf($|\?)/i.test(url)) return "";
  return url
    .replace("/image/upload/", "/image/upload/pg_1,w_1600,c_limit/")
    .replace(/\.pdf($|\?)/i, ".jpg$1");
}

/** Cover for a design: its thumbnail, else page 1 of its PDF. */
export function designCover(project) {
  return project?.thumbnail || pdfPreview(project?.pdf);
}

/** Images to show for a project: screenshots, else the design cover. */
export function projectImages(project) {
  if (project?.images?.length) return project.images;
  const cover = designCover(project);
  return cover ? [cover] : [];
}
