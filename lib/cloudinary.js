import { v2 as cloudinary } from "cloudinary";

// Cloudinary credentials can be given either as one variable
//   CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
// (what the Cloudinary dashboard shows) or as three separate ones
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
// The SDK reads CLOUDINARY_URL by itself; we only add the separate values
// when they are present, so empty ones never overwrite a valid URL.

const env = process.env;
const separate = {
  cloud_name: env.CLOUDINARY_CLOUD_NAME || env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
};
const provided = Object.fromEntries(Object.entries(separate).filter(([, v]) => v));
cloudinary.config({ ...provided, secure: true });

/** Throws a readable error if credentials are missing. */
export function assertCloudinaryConfigured() {
  const c = cloudinary.config();
  const missing = [
    !c.cloud_name && "CLOUDINARY_CLOUD_NAME",
    !c.api_key && "CLOUDINARY_API_KEY",
    !c.api_secret && "CLOUDINARY_API_SECRET",
  ].filter(Boolean);
  if (missing.length) {
    throw new Error(
      `Cloudinary is not configured on the server. Add ${missing.join(", ")} ` +
        `(or a single CLOUDINARY_URL) in your hosting environment variables, then redeploy.`
    );
  }
}

export default cloudinary;
