// Signs a direct browser → Cloudinary upload (used for PDFs, which can be
// larger than Vercel's ~4.5 MB request limit). The API secret stays here;
// the browser only gets a one-off signature valid for this folder.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminMiddleware";
import cloudinary, { assertCloudinaryConfigured } from "@/lib/cloudinary";

const ALLOWED_FOLDERS = new Set(["portfolio_designs", "portfolio_projects"]);

export async function POST(req) {
  if (!(await requireAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    assertCloudinaryConfigured();
    const { folder = "portfolio_designs" } = await req.json().catch(() => ({}));
    if (!ALLOWED_FOLDERS.has(folder)) {
      return NextResponse.json({ error: "Folder not allowed" }, { status: 400 });
    }
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    const timestamp = Math.round(Date.now() / 1000);
    const params = { folder, timestamp };
    const signature = cloudinary.utils.api_sign_request(params, api_secret);
    return NextResponse.json({ cloudName: cloud_name, apiKey: api_key, ...params, signature });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
