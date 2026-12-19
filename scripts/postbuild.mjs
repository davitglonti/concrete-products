import fs from "fs";
import path from "path";

const distDir = path.resolve(process.cwd(), "dist");
const indexPath = path.join(distDir, "index.html");
const shellPath = path.join(distDir, "_shell.html");

if (fs.existsSync(indexPath)) {
  fs.copyFileSync(indexPath, shellPath);

  // On Vercel, remove static dist/index.html so GET / routes through /api/ssr-seo
  // for dynamic Server-Side SEO meta tags from Firestore.
  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") {
    fs.unlinkSync(indexPath);
    console.log("[postbuild] Created dist/_shell.html and removed static dist/index.html for Vercel SSR SEO.");
  } else {
    console.log("[postbuild] Created dist/_shell.html (kept dist/index.html for local preview).");
  }
}
