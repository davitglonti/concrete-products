import fs from "fs";
import path from "path";

const CANONICAL_ORIGIN = "https://www.naketobebi.ge";
const FALLBACK_OG_IMAGE =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&fm=webp&w=1200&q=80";

let cachedShellHtml = null;
let cachedSettings = null;
let settingsExpiresAt = 0;

const BLOG_META = {
  "how-to-choose-exterior-concrete-steps": {
    title: "როგორ შევარჩიოთ ბეტონის საფეხურები გარე კიბისთვის?",
    description:
      "გაეცანით მთავარ კრიტერიუმებს გარე კიბის საფეხურების შერჩევისას: M500 სიმტკიცე, F300 ყინვაგამძლეობა და მოცურების საწინააღმდეგო ზედაპირი.",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&fm=webp&w=1200&q=80",
    date: "2026-04-12",
  },
  "concrete-maintenance-and-hydrophobization": {
    title: "არქიტექტურული ბეტონის მოვლა და ჰიდროფობიზაცია",
    description:
      "როგორ დავიცვათ ეზოს ფილები და საფეხურები ტენიანობისგან, ყინვისგან და ლაქებისგან წლების განმავლობაში.",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&fm=webp&w=1200&q=80",
    date: "2026-04-05",
  },
  "m500-concrete-fiber-reinforcement": {
    title: "რატომ არის M500 ფიბრობეტონი შეუცვლელი ლანდშაფტისთვის?",
    description:
      "ტექნიკური ანალიზი: რა განსხვავებაა ჩვეულებრივ ბეტონსა და პოლიპროპილენის ბოჭკოთი არმირებულ M500 არქიტექტურულ ბეტონს შორის.",
    image:
      "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&fm=webp&w=1200&q=80",
    date: "2026-03-28",
  },
  "large-format-pavers-landscape-design": {
    title: "დიდფორმატიანი ეზოს ფილები თანამედროვე ლანდშაფტში",
    description:
      "მინიმალისტური ეზოს დიზაინის ტრენდები და ბეტონის დიდფორმატიანი ფილების სწორი მონტაჟის ტექნოლოგია.",
    image:
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&fm=webp&w=1200&q=80",
    date: "2026-03-19",
  },
};

const DEFAULT_PAGE_META = {
  products: {
    title: "პროდუქციის კატალოგი & ფასები | ბეტონის საფეხურები და ფილები",
    description:
      "არქიტექტურული და დეკორატიული ბეტონის ნაკეთობების სრული კატალოგი: კიბის მონოლითური საფეხურები, დიდფორმატიანი ეზოს ფილები, ქოთნები და ურბანული ავეჯი.",
  },
  portfolio: {
    title: "შესრულებული პროექტები | არქიტექტურული ბეტონი ობიექტებზე",
    description:
      "იხილეთ ჩვენი დამზადებული მონოლითური საფეხურები, ტერასის ფილები და საყვავილეები რეალურ საცხოვრებელ და კომერციულ ობიექტებზე საქართველოში.",
  },
  about: {
    title: "ჩვენს შესახებ | არქიტექტურული ბეტონის საწარმო",
    description:
      "გაიგეთ მეტი ჩვენი საწარმოო შესაძლებლობების შესახებ: M500 / B40 მარკის არქიტექტურული ბეტონი, მონოლითური საფეხურები და 10 წლიანი გარანტია.",
  },
  contact: {
    title: "კონტაქტი & ლოკაცია | არქიტექტურული ბეტონი",
    description:
      "დაგვიკავშირდით უფასო საინჟინრო კონსულტაციისა და ხარჯთაღრიცხვის მისაღებად. საწარმო და შოურუმი თბილისში.",
  },
  calculator: {
    title: "ბეტონის საფეხურებისა და ფილების ონლაინ კალკულატორი",
    description:
      "დაითვალეთ კიბის საფეხურების, ეზოს ფილებისა და ბორდიურების საჭირო რაოდენობა, საერთო წონა და ხარჯთაღრიცხვა ონლაინ რეჟიმში.",
  },
  faq: {
    title: "ხშირად დასმული კითხვები (FAQ) | არქიტექტურული ბეტონი",
    description:
      "პასუხები ყველაზე გავრცელებულ კითხვებზე: ბეტონის საფეხურების მონტაჟი, მოვლა, ყინვაგამძლეობა, დამზადების ვადები და მიწოდება საქართველოში.",
  },
  blog: {
    title: "ბლოგი & გზამკვლევი | არქიტექტურული ბეტონი",
    description:
      "პროფესიონალური სტატიები ბეტონის საფეხურების შერჩევის, ექსპლუატაციის, ფილების მონტაჟისა და თანამედროვე ლანდშაფტის დიზაინის შესახებ.",
  },
};

const escapeHtml = (str) =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function decodeFirestoreValue(val) {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("booleanValue" in val) return val.booleanValue;
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ("mapValue" in val) {
    const out = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeDoc(doc) {
  const fields = doc?.fields || {};
  const obj = {};
  for (const [k, v] of Object.entries(fields)) {
    obj[k] = decodeFirestoreValue(v);
  }
  return obj;
}

async function getHtmlShell(req) {
  if (cachedShellHtml) return cachedShellHtml;

  // 1. Try local dist/_shell.html (useful during local/bundled execution)
  try {
    const localShell = path.resolve(process.cwd(), "dist", "_shell.html");
    if (fs.existsSync(localShell)) {
      cachedShellHtml = fs.readFileSync(localShell, "utf8");
      return cachedShellHtml;
    }
  } catch {
    // Fall through to HTTP fetch
  }

  // 2. Fetch compiled _shell.html from Vercel static CDN (cached per warm instance)
  const host = req?.headers?.host || "www.naketobebi.ge";
  const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
  const urls = [`${proto}://${host}/_shell.html`, `${CANONICAL_ORIGIN}/_shell.html`];

  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (r.ok) {
        const text = await r.text();
        if (text.includes("<div id=\"root\">")) {
          cachedShellHtml = text;
          return cachedShellHtml;
        }
      }
    } catch {
      // Try next URL
    }
  }

  return null;
}

async function fetchSiteSettings(projectId) {
  const now = Date.now();
  if (cachedSettings && now < settingsExpiresAt) {
    return cachedSettings;
  }

  const mask = [
    "brandName",
    "brandSuffix",
    "contactPhone",
    "contactEmail",
    "contactAddress",
    "contactWorkingHours",
    "socials",
    "seo",
  ]
    .map((f) => `mask.fieldPaths=${f}`)
    .join("&");

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/site_settings/general?${mask}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (res.ok) {
      cachedSettings = decodeDoc(await res.json());
      settingsExpiresAt = now + 30_000; // 30s warm cache for near-instant Admin SEO updates
      return cachedSettings;
    }
  } catch {
    // Use fallback or stale cache
  }
  return cachedSettings || {};
}

async function fetchFirestoreDoc(projectId, collection, id) {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/${collection}/${encodeURIComponent(id)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return decodeDoc(await res.json());
  } catch {
    return null;
  }
}

function buildTitleWithBrand(rawTitle, brandName, brandFull) {
  if (!rawTitle) return `${brandFull} — არქიტექტურული ბეტონის ნაკეთობები საქართველოში`;
  const lower = rawTitle.toLowerCase();
  if (lower.includes(brandName.toLowerCase()) || lower.includes("naketobebi")) {
    return rawTitle;
  }
  return `${rawTitle} | ${brandFull}`;
}

function injectSeoIntoHtml(shell, meta) {
  let html = shell;

  // Title
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);

  // Description
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );

  // Keywords
  if (meta.keywords) {
    html = html.replace(
      /<meta\s+name="keywords"[\s\S]*?\/>/i,
      `<meta name="keywords" content="${escapeHtml(meta.keywords)}" />`
    );
  }

  // Author
  html = html.replace(
    /<meta\s+name="author"[\s\S]*?\/>/i,
    `<meta name="author" content="${escapeHtml(meta.brandFull)}" />`
  );

  // Robots
  html = html.replace(
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`
  );

  // Canonical
  html = html.replace(
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`
  );

  // OpenGraph
  html = html.replace(
    /<meta\s+property="og:type"[\s\S]*?\/>/i,
    `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:site_name"[\s\S]*?\/>/i,
    `<meta property="og:site_name" content="${escapeHtml(meta.brandFull)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"[\s\S]*?\/>/i,
    `<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`
  );

  // Twitter
  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
    `<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`
  );

  // Google Search Console Verification tag (raw HTML so Googlebot verifies instantly!)
  if (meta.googleVerification) {
    const verificationTag = `<meta name="google-site-verification" content="${escapeHtml(
      meta.googleVerification
    )}" />`;
    if (/<meta\s+name="google-site-verification"/i.test(html)) {
      html = html.replace(/<meta\s+name="google-site-verification"[\s\S]*?\/>/i, verificationTag);
    } else {
      html = html.replace("</head>", `    ${verificationTag}\n  </head>`);
    }
  }

  // Dynamic Schema.org JSON-LD
  if (meta.jsonLd) {
    const safeJson = JSON.stringify(meta.jsonLd).replace(/</g, "\\u003c");
    html = html.replace(
      /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">${safeJson}</script>`
    );
  }

  return html;
}

export default async function handler(req, res) {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";
  const rawPath = typeof req.query?.path === "string" ? req.query.path : req.url || "/";
  const cleanPath = ("/" + rawPath.split("?")[0].replace(/^\/+/, "")).replace(/\/+$/, "") || "/";

  const [shell, settings] = await Promise.all([
    getHtmlShell(req),
    fetchSiteSettings(projectId),
  ]);

  if (!shell) {
    return res.status(503).send("Service temporarily unavailable");
  }

  const brandName = settings.brandName || "Naketobebi";
  const brandSuffix = settings.brandSuffix || ".GE";
  const brandFull = `${brandName}${brandSuffix}`;
  const seo = settings.seo || {};

  const siteOgImage =
    seo.ogImage && seo.ogImage.startsWith("data:image/")
      ? `${CANONICAL_ORIGIN}/api/og-image?type=site`
      : seo.ogImage && seo.ogImage.startsWith("https://")
      ? seo.ogImage
      : FALLBACK_OG_IMAGE;

  const socials = settings.socials || {};
  const sameAs = [socials.facebook, socials.instagram, socials.youtube, socials.tiktok].filter(
    (u) => typeof u === "string" && u.startsWith("https://")
  );

  // Base organization & website structured data synced directly with Admin settings
  const orgGraph = [
    {
      "@type": "HomeAndConstructionBusiness",
      "@id": `${CANONICAL_ORIGIN}/#organization`,
      name: `${brandFull} — არქიტექტურული ბეტონის საწარმო`,
      alternateName: [brandName, brandFull, "ბეტონის ნაკეთობები", "არქიტექტურული ბეტონი საქართველოში"],
      url: `${CANONICAL_ORIGIN}/`,
      logo: `${CANONICAL_ORIGIN}/api/favicon`,
      image: siteOgImage,
      description:
        seo.siteDescription ||
        "უმაღლესი სიმტკიცის (M500) და ყინვაგამძლეობის (F300) არქიტექტურული ბეტონის წარმოება საქართველოში.",
      telephone: settings.contactPhone || "+995 593 37 20 56",
      email: settings.contactEmail || "info@naketobebi.ge",
      priceRange: "₾₾",
      address: {
        "@type": "PostalAddress",
        streetAddress: settings.contactAddress || "თბილისი, საქართველო (საწარმო & შოურუმი)",
        addressLocality: "Tbilisi",
        addressCountry: "GE",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: 41.7151,
        longitude: 44.8271,
      },
      ...(sameAs.length > 0 ? { sameAs } : {}),
      areaServed: { "@type": "Country", name: "Georgia" },
    },
    {
      "@type": "WebSite",
      "@id": `${CANONICAL_ORIGIN}/#website`,
      url: `${CANONICAL_ORIGIN}/`,
      name: brandFull,
      inLanguage: "ka",
      publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${CANONICAL_ORIGIN}/products?search={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  // Defaults (Home page)
  let title =
    seo.siteTitle || "ბეტონის ნაკეთობები საქართველოში - naketobebi.ge";
  let description =
    seo.siteDescription ||
    "უმაღლესი ხარისხის (M500 / F300) არქიტექტურული და დეკორატიული ბეტონის საწარმო საქართველოში: მონოლითური საფეხურები, დიდფორმატიანი ეზოს ფილები, ქოთნები და ურბანული ავეჯი.";
  let keywords =
    seo.keywords ||
    "ბეტონის ნაკეთობები, ბეტონის საფეხურები, ეზოს ფილები, ბეტონის საყვავილეები, არქიტექტურული ბეტონი, თბილისი";
  let ogType = "website";
  let ogImage = siteOgImage;
  let robots = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  let canonical = cleanPath === "/" ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${cleanPath}`;
  let extraGraph = [];

  // Route-specific SEO
  const isPrivateRoute =
    cleanPath === "/admin" || cleanPath.startsWith("/admin/") || cleanPath === "/compare";

  if (isPrivateRoute) {
    robots = "noindex, nofollow";
    title = cleanPath.startsWith("/admin")
      ? `ადმინ პანელი | ${brandFull}`
      : `შედარება | ${brandFull}`;
  } else if (cleanPath.startsWith("/products/") || cleanPath.startsWith("/product/")) {
    const prodId = decodeURIComponent(cleanPath.split("/")[2] || "");
    canonical = `${CANONICAL_ORIGIN}/products/${encodeURIComponent(prodId)}`;
    const product = prodId ? await fetchFirestoreDoc(projectId, "products", prodId) : null;
    if (product && product.name) {
      const catLabel = product.categoryLabel || "ბეტონის ნაკეთობა";
      const priceLabel = product.price ? `${product.price} ${product.priceUnit || "₾"}` : "";
      title = buildTitleWithBrand(
        product.metaTitle || `${product.name} — ${catLabel}`,
        brandName,
        brandFull
      );
      description =
        product.metaDescription ||
        [
          product.shortDesc || product.description || `${product.name} — არქიტექტურული ბეტონი`,
          priceLabel ? `ფასი: ${priceLabel}` : "",
          product.dimensions ? `ზომები: ${product.dimensions}` : "",
        ]
          .filter(Boolean)
          .join(" • ");
      if (product.metaKeywords) keywords = product.metaKeywords;
      ogType = "product";
      ogImage = `${CANONICAL_ORIGIN}/api/og-image?id=${encodeURIComponent(prodId)}`;

      extraGraph.push(
        {
          "@type": "Product",
          "@id": `${canonical}#product`,
          name: product.name,
          image: [ogImage],
          description,
          sku: product.sku || prodId,
          category: catLabel,
          brand: { "@type": "Brand", name: brandName },
          offers: {
            "@type": "Offer",
            url: canonical,
            priceCurrency: "GEL",
            price: product.price || 0,
            availability: "https://schema.org/InStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: brandFull },
          },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "მთავარი", item: `${CANONICAL_ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "პროდუქცია", item: `${CANONICAL_ORIGIN}/products` },
            { "@type": "ListItem", position: 3, name: product.name, item: canonical },
          ],
        }
      );
    }
  } else if (cleanPath.startsWith("/portfolio/")) {
    const projId = decodeURIComponent(cleanPath.split("/")[2] || "");
    const project = projId ? await fetchFirestoreDoc(projectId, "projects", projId) : null;
    if (project && project.title) {
      title = buildTitleWithBrand(`${project.title} — შესრულებული პროექტი`, brandName, brandFull);
      description = project.description || `${project.title} (${project.location || "საქართველო"}) — ${brandFull}`;
      ogType = "article";
      ogImage = `${CANONICAL_ORIGIN}/api/og-image?type=project&id=${encodeURIComponent(projId)}`;
    }
  } else if (cleanPath.startsWith("/blog/")) {
    const slug = decodeURIComponent(cleanPath.split("/")[2] || "");
    const post = BLOG_META[slug];
    if (post) {
      title = buildTitleWithBrand(post.title, brandName, brandFull);
      description = post.description;
      ogType = "article";
      ogImage = post.image;
      extraGraph.push({
        "@type": "BlogPosting",
        headline: post.title,
        image: [post.image],
        datePublished: post.date,
        dateModified: post.date,
        author: { "@type": "Organization", name: brandFull, url: `${CANONICAL_ORIGIN}/` },
        publisher: {
          "@type": "Organization",
          name: brandFull,
          logo: { "@type": "ImageObject", url: `${CANONICAL_ORIGIN}/api/favicon` },
        },
        description: post.description,
      });
    }
  } else {
    const pageKey = cleanPath.slice(1);
    if (DEFAULT_PAGE_META[pageKey]) {
      const adminPage = seo.pageMeta?.[pageKey] || {};
      const defaults = DEFAULT_PAGE_META[pageKey];
      title = buildTitleWithBrand(adminPage.title || defaults.title, brandName, brandFull);
      description = adminPage.description || defaults.description;
      if (adminPage.keywords) keywords = adminPage.keywords;
    }
  }

  const finalHtml = injectSeoIntoHtml(shell, {
    title,
    description,
    keywords,
    brandFull,
    robots,
    canonical,
    ogType,
    ogImage,
    googleVerification: seo.googleVerification || "",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [...orgGraph, ...extraGraph],
    },
  });

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    isPrivateRoute
      ? "no-store, max-age=0"
      : "public, s-maxage=60, stale-while-revalidate=300"
  );
  return res.status(200).send(finalHtml);
}
