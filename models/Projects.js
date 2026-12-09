import mongoose from "mongoose";

// Which of these fields a project uses depends on its category
// (see lib/workCategories.js).
const ProjectSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  order: { type: Number, default: 0, index: true }, // manual sort (admin ↑/↓)
  hidden: { type: Boolean, default: false },        // hide everywhere
  hideFromHome: { type: Boolean, default: false },  // keep on /works only
  category: String,      // category label, e.g. "Graphic Design"
  description: String,
  role: String,          // e.g. "Lead developer"
  link: String,          // live site / web app
  tools: [String],
  images: [String],      // Cloudinary URLs (screenshots)

  // Graphic design
  designTypes: [String], // Logo Design, Brochure, Sticker, …
  thumbnail: String,     // Cloudinary image URL
  pdf: String,           // Cloudinary URL of the PDF (page 1 is the fallback thumbnail)

  // Apps
  platforms: [String],   // Android, iOS, Web, Windows, macOS, Linux
  links: {
    source: String,
    playStore: String,
    appStore: String,
    download: String,
  },
}, { timestamps: true });

export default mongoose.models.Project || mongoose.model("Project", ProjectSchema);
