// Dashboard numbers in one request. Uses counts only — no documents (and
// no images) are sent over the wire.
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/adminMiddleware";
import { assertCloudinaryConfigured } from "@/lib/cloudinary";
import Project from "@/models/Projects";
import Skill from "@/models/Skill";
import Contact from "@/models/contact";
import Profile from "@/models/Profile";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!(await requireAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await connectDB();

  const [projects, skills, messages, inlineAgg, inlineAvatar] = await Promise.all([
    Project.estimatedDocumentCount(),
    Skill.estimatedDocumentCount(),
    Contact.estimatedDocumentCount(),
    // Count base64 images server-side without returning them
    Project.aggregate([
      { $project: { n: { $size: { $filter: {
        input: { $ifNull: ["$images", []] },
        cond: { $eq: [{ $substrCP: ["$$this", 0, 11] }, "data:image/"] },
      } } } } },
      { $group: { _id: null, n: { $sum: "$n" } } },
    ]),
    Profile.countDocuments({ avatar: { $regex: "^data:image/" } }),
  ]);

  let configError = null;
  try { assertCloudinaryConfigured(); } catch (e) { configError = e.message; }

  return NextResponse.json(
    {
      projects,
      skills,
      messages,
      inlineImages: (inlineAgg[0]?.n ?? 0) + inlineAvatar,
      cloudinaryError: configError,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
