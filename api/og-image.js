const FALLBACK_OG_IMAGE =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&fm=webp&w=1200&q=80";

// Strictly allow raster image MIME types only (never image/svg+xml to prevent Stored XSS)
const ALLOWED_RASTER_MIMES = new Set([
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
]);

function getStr(field) {
  return field?.stringValue || "";
}

function getArrStrings(field) {
  const values = field?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.map((v) => v?.stringValue).filter(Boolean);
}

function serveTargetImage(res, targetImage) {
  if (!targetImage) {
    return res.redirect(302, FALLBACK_OG_IMAGE);
  }

  if (targetImage.startsWith("data:image/")) {
    const match = targetImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match) {
      const mimeType = match[1].toLowerCase();
      if (!ALLOWED_RASTER_MIMES.has(mimeType)) {
        return res.redirect(302, FALLBACK_OG_IMAGE);
      }
      const buffer = Buffer.from(match[2], "base64");
      res.setHeader("Content-Type", mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
      return res.status(200).send(buffer);
    }
    return res.redirect(302, FALLBACK_OG_IMAGE);
  }

  if (targetImage.startsWith("https://")) {
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.redirect(302, targetImage);
  }

  return res.redirect(302, FALLBACK_OG_IMAGE);
}

export default async function handler(req, res) {
  const { id, type } = req.query;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";

  try {
    // 1. Site-wide OpenGraph image from Admin SEOManager
    if (type === "site") {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/site_settings/general?mask.fieldPaths=seo`;
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) return res.redirect(302, FALLBACK_OG_IMAGE);
      const doc = await response.json();
      const ogImage = getStr(doc.fields?.seo?.mapValue?.fields?.ogImage);
      return serveTargetImage(res, ogImage);
    }

    if (!id) {
      return res.redirect(302, FALLBACK_OG_IMAGE);
    }

    // 2. Portfolio Project image
    if (type === "project") {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/projects/${encodeURIComponent(id)}`;
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) return res.redirect(302, FALLBACK_OG_IMAGE);
      const doc = await response.json();
      const fields = doc.fields || {};
      const images = getArrStrings(fields.images);
      const targetImage = images[0] || getStr(fields.image);
      return serveTargetImage(res, targetImage);
    }

    // 3. Product image (default)
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/products/${encodeURIComponent(id)}`;
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      return res.redirect(302, FALLBACK_OG_IMAGE);
    }

    const doc = await response.json();
    const fields = doc.fields || {};
    const metaImage = getStr(fields.metaImage);
    const cardImage = getStr(fields.cardImage);
    const images = getArrStrings(fields.images);
    const mainImage = getStr(fields.image);

    const targetImage = metaImage || images[0] || mainImage || cardImage;
    return serveTargetImage(res, targetImage);
  } catch (err) {
    console.error("og-image error:", err);
    return res.redirect(302, FALLBACK_OG_IMAGE);
  }
}
