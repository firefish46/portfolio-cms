// Client-side helper: upload an image (File, Blob or data: URL) to
// /api/upload (Cloudinary) and return its URL. Images must never be stored
// in MongoDB as base64 — it bloats every page that shows them.

export async function uploadImage(source, { folder = "portfolio_assets", name = "image.jpg" } = {}) {
  const blob =
    typeof source === "string" && source.startsWith("data:")
      ? await (await fetch(source)).blob()
      : source;

  const form = new FormData();
  form.append("file", blob, blob.name || name);
  form.append("folder", folder);

  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
  return data.url;
}

/** Downscale an image file in the browser (longest side ≤ max) to a JPEG Blob. */
export function resizeImage(file, max = 1200, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Could not process image"))),
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read ${file.name}`));
    };
    img.src = url;
  });
}

const MAX_PDF_MB = 10; // Cloudinary free-plan file limit

/**
 * Upload a PDF straight to Cloudinary (signed by /api/upload/sign).
 * Bypasses the server so large files aren't limited by Vercel.
 * Reports progress 0–1 through onProgress.
 */
export async function uploadPdf(file, { folder = "portfolio_designs", onProgress } = {}) {
  if (file.type !== "application/pdf" && !file.name?.toLowerCase().endsWith(".pdf")) {
    throw new Error("Please choose a PDF file");
  }
  if (file.size > MAX_PDF_MB * 1024 * 1024) {
    throw new Error(`PDF is larger than ${MAX_PDF_MB} MB — export a lighter version`);
  }

  const signRes = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });
  const sig = await signRes.json().catch(() => ({}));
  if (!signRes.ok) throw new Error(sig.error || "Could not start upload");

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", sig.timestamp);
  form.append("folder", sig.folder);
  form.append("signature", sig.signature);

  // XHR (not fetch) so we can show upload progress
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) resolve(data.secure_url);
      else reject(new Error(data.error?.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading the PDF"));
    xhr.send(form);
  });
}
