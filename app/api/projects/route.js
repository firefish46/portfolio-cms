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

export async function GET(req) {
  await connectDB();
  // Visitors never see hidden projects; the admin gets everything
  const isAdmin = Boolean(await requireAdmin(req));
  const filter = isAdmin ? {} : { hidden: { $ne: true } };
  const projects = await Project.find(filter).sort({ order: 1, createdAt: -1 }).lean();
  return NextResponse.json(projects);
}

export async function POST(req) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectDB();
    const { set } = cleanProjectInput(await req.json());
    // New projects go to the top of the manual order
    const first = await Project.findOne().sort({ order: 1 }).select("order").lean();
    set.order = (first?.order ?? 0) - 1;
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

// Quick admin actions without resending the whole project:
//   { order: [id, id, …] }            → save the manual sort order
//   { id, hidden?, hideFromHome? }     → toggle visibility
export async function PATCH(req) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectDB();
    const body = await req.json();

    if (Array.isArray(body.order)) {
      const ids = body.order.filter((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id));
      if (!ids.length) return NextResponse.json({ error: "No ids" }, { status: 400 });
      await Project.bulkWrite(
        ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } }))
      );
      refresh(TAGS.content);
      return NextResponse.json({ ok: true });
    }

    if (body.id) {
      const update = {};
      if ("hidden" in body) update.hidden = Boolean(body.hidden);
      if ("hideFromHome" in body) update.hideFromHome = Boolean(body.hideFromHome);
      if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
      const project = await Project.findByIdAndUpdate(body.id, { $set: update }, { new: true }).lean();
      if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
      refresh(TAGS.content);
      return NextResponse.json(project);
    }

    return NextResponse.json({ error: "Unknown request" }, { status: 400 });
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
