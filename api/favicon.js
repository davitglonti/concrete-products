const ALLOWED_FAVICON_MIMES = new Set([
  "image/png",
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/gif",
]);

let cachedIcon = null;
let cacheExpiresAt = 0;

function getStr(field) {
  return field?.stringValue || "";
}

function getBool(field) {
  return field?.booleanValue === true;
}

export default async function handler(req, res) {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";
  const now = Date.now();

  try {
    let iconSource = cachedIcon;

    if (!iconSource || now > cacheExpiresAt) {
      const mask = [
        "favicon",
        "logoImage",
        "syncFaviconWithLogo",
      ]
        .map((f) => `mask.fieldPaths=${f}`)
        .join("&");

      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/site_settings/general?${mask}`;

      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (response.ok) {
        const doc = await response.json();
        const f = doc.fields || {};
        const syncWithLogo = getBool(f.syncFaviconWithLogo);
        const logoImage = getStr(f.logoImage);
        const favicon = getStr(f.favicon);

        iconSource = (syncWithLogo && logoImage ? logoImage : favicon) || "/favicon.svg";
        cachedIcon = iconSource;
        cacheExpiresAt = now + 300_000; // 5 min warm cache
      } else {
        iconSource = "/favicon.svg";
      }
    }

    if (iconSource.startsWith("data:image/")) {
      const match = iconSource.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1].toLowerCase();
        if (ALLOWED_FAVICON_MIMES.has(mimeType)) {
          const buffer = Buffer.from(match[2], "base64");
          res.setHeader("Content-Type", mimeType);
          res.setHeader("X-Content-Type-Options", "nosniff");
          res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
          res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400");
          return res.status(200).send(buffer);
        }
      }
    }

    if (iconSource.startsWith("https://")) {
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(302, iconSource);
    }

    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.redirect(302, "/favicon.svg");
  } catch {
    return res.redirect(302, "/favicon.svg");
  }
}
