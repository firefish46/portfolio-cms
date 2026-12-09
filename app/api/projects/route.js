//app/api/projects/route.js
import { connectDB } from "@/lib/mongodb";
import Project from "@/models/Projects";
import { requireAdmin } from "@/lib/adminMiddleware";
import { NextResponse } from "next/server";
import { refresh, TAGS } from "@/lib/cache";
import { cleanProjectInput } from "@/lib/projectInput";

// "links.source": "x" → { links: { source: "x" } } (for create)
function toNested(flat) {
  const out = {};
  for (const [k, v] of Object.entries(flat)) {
    const parts = k.split(".");
    let o = out;
    while (parts.length > 1) { const p = parts.shift(); o = o[p] ??= {}; }
    o[parts[0]] = v;
  }
  return out;
}

export async function GET() {
  await connectDB();
  const projects = await Project.find().sort({ createdAt: -1 }).lean();
  return NextResponse.json(projects);
}

export async function POST(req) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectDB();
    const { set } = cleanProjectInput(await req.json());
    const project = await Project.create(toNested(set));
    refresh(TAGS.content);
    return NextResponse.json(project);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function PUT(req) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectDB();
    const { id, ...body } = await req.json();
    if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });

    // Fields the new category doesn't use are removed ($unset), so switching
    // category never leaves stale links/roles behind.
    const { set, unset } = cleanProjectInput(body);
    const project = await Project.findByIdAndUpdate(
      id,
      { $set: set, ...(Object.keys(unset).length && { $unset: unset }) },
      { new: true, runValidators: true }
    ).lean();
    if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

    refresh(TAGS.content);
    return NextResponse.json(project);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function DELETE(req) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID parameter is missing" }, { status: 400 });

  await connectDB();
  await Project.findByIdAndDelete(id);
  refresh(TAGS.content);
  return NextResponse.json({ message: "Deleted" });
}
