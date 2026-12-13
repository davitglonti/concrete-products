import { isAllowedOrigin, checkRateLimit } from "./_security.js";

const MODELS = ["gemini-flash-lite-latest", "gemini-3.5-flash", "gemini-3.1-flash-lite"];

let cachedProducts = null;
let cacheTime = 0;
const CACHE_TTL_MS = 60_000;

function getStr(field) {
  return field?.stringValue || "";
}

function getNum(field) {
  if (!field) return "";
  return field.integerValue || field.doubleValue || field.stringValue || "";
}

async function fetchCompactProducts(projectId) {
  const now = Date.now();
  if (cachedProducts && now - cacheTime < CACHE_TTL_MS) {
    return cachedProducts;
  }

  const mask = [
    "name",
    "category",
    "categoryLabel",
    "price",
    "priceUnit",
    "dimensions",
    "concreteGrade",
    "frostResistance",
    "surface",
  ]
    .map((f) => `mask.fieldPaths=${f}`)
    .join("&");

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/products?pageSize=100&${mask}`;

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return cachedProducts || [];
  const data = await res.json();
  if (!Array.isArray(data.documents)) return [];

  cachedProducts = data.documents.map((doc) => {
    const id = doc.name ? doc.name.split("/").pop() : "";
    const f = doc.fields || {};
    return {
      id,
      name: getStr(f.name),
      category: getStr(f.categoryLabel) || getStr(f.category),
      price: getNum(f.price),
      unit: getStr(f.priceUnit) || "₾",
      dims: getStr(f.dimensions),
      grade: getStr(f.concreteGrade),
      frost: getStr(f.frostResistance),
      surface: getStr(f.surface),
    };
  });
  cacheTime = now;
  return cachedProducts;
}

async function callGeminiSearch(apiKey, model, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 300,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    return JSON.parse(raw);
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method Not Allowed" });
  }

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ success: false, message: "Forbidden: invalid origin." });
  }

  const rl = checkRateLimit(req, { keyPrefix: "smart-search", maxRequests: 20, windowMs: 60_000 });
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    return res.status(429).json({
      success: false,
      message: "ძალიან ბევრი ძიებაა. გთხოვთ სცადოთ 1 წუთში.",
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ success: false, message: "GEMINI_API_KEY not configured" });
  }

  const { query } = req.body || {};
  const cleanQuery = String(query || "").trim();
  if (cleanQuery.length < 2) {
    return res.status(400).json({ success: false, message: "Query too short" });
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";
  const items = await fetchCompactProducts(projectId);

  const catalogLines = items
    .map(
      (p) =>
        `${p.id} | ${p.name} | ${p.category} | ${p.price ? `${p.price} ${p.unit}` : "შეთანხმებით"} | ${p.dims} | ${p.grade} ${p.frost} ${p.surface}`
    )
    .join("\n");

  const prompt = `მომხმარებლის საძიებო მოთხოვნა: "${cleanQuery}"

კატალოგი (ID | სახელი | კატეგორია | ფასი | ზომები | მახასიათებლები):
${catalogLines}

იპოვე ყველა პროდუქტი, რომელიც შეესაბამება მომხმარებლის მოთხოვნას (გაითვალისწინე ფასის ლიმიტი მაგ. "200 ლარამდე", კატეგორია, ყინვაგამძლეობა, დანიშნულება, სინონიმები ქართულად/ინგლისურად).
დააბრუნე მხოლოდ JSON:
{
  "matchedIds": ["შესაბამისი პროდუქტების ID-ები რელევანტურობის მიხედვით"],
  "explanation": "მოკლე 1-წინადადებიანი ქართული განმარტება (მაგ: ნაპოვნია 3 საფეხური 200 ₾-მდე)"
}`;

  for (const model of MODELS) {
    try {
      const result = await callGeminiSearch(apiKey, model, prompt);
      const validSet = new Set(items.map((i) => i.id));
      const matchedIds = Array.isArray(result.matchedIds)
        ? result.matchedIds.filter((id) => validSet.has(id))
        : [];
      return res.status(200).json({
        success: true,
        matchedIds,
        explanation: String(result.explanation || "").trim(),
      });
    } catch {
      // try next model
    }
  }

  return res.status(502).json({ success: false, message: "AI search failed" });
}
