import { isAllowedOrigin, checkRateLimit } from "./_security.js";

const MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
];

// Simple warm-instance cache (60 seconds) to keep chat responses ultra-fast
let cachedContext = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 60_000;

function getStr(field) {
  return field?.stringValue || "";
}

function getNum(field) {
  if (!field) return "";
  return field.integerValue || field.doubleValue || field.stringValue || "";
}

async function fetchStoreContext(projectId) {
  const now = Date.now();
  if (cachedContext && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedContext;
  }

  try {
    const productMask = [
      "name",
      "categoryLabel",
      "price",
      "priceUnit",
      "dimensions",
      "concreteGrade",
      "frostResistance",
    ]
      .map((f) => `mask.fieldPaths=${f}`)
      .join("&");

    const settingsMask = [
      "brandName",
      "brandSuffix",
      "contactPhone",
      "contactEmail",
      "contactAddress",
      "contactWorkingHours",
    ]
      .map((f) => `mask.fieldPaths=${f}`)
      .join("&");

    const [prodRes, settingsRes] = await Promise.all([
      fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/products?pageSize=100&${productMask}`,
        { headers: { Accept: "application/json" } }
      ),
      fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/site_settings/general?${settingsMask}`,
        { headers: { Accept: "application/json" } }
      ).catch(() => null),
    ]);

    let brandName = "Naketobebi.GE";
    let phone = "+995 555 12 34 56";
    let email = "info@naketobebi.ge";
    let address = "თბილისი, საქართველო";
    let workingHours = "ორშაბათი - შაბათი: 09:00 - 19:00";

    if (settingsRes && settingsRes.ok) {
      const sDoc = await settingsRes.json();
      const sf = sDoc.fields || {};
      const bName = getStr(sf.brandName);
      const bSuffix = getStr(sf.brandSuffix);
      if (bName) brandName = `${bName}${bSuffix}`;
      if (getStr(sf.contactPhone)) phone = getStr(sf.contactPhone);
      if (getStr(sf.contactEmail)) email = getStr(sf.contactEmail);
      if (getStr(sf.contactAddress)) address = getStr(sf.contactAddress);
      if (getStr(sf.contactWorkingHours)) workingHours = getStr(sf.contactWorkingHours);
    }

    let catalogLines = [];
    if (prodRes && prodRes.ok) {
      const pData = await prodRes.json();
      if (Array.isArray(pData.documents)) {
        catalogLines = pData.documents.map((doc) => {
          const id = doc.name ? doc.name.split("/").pop() : "";
          const f = doc.fields || {};
          const name = getStr(f.name);
          const cat = getStr(f.categoryLabel);
          const price = getNum(f.price);
          const unit = getStr(f.priceUnit) || "₾";
          const dims = getStr(f.dimensions);
          const grade = getStr(f.concreteGrade);
          const frost = getStr(f.frostResistance);
          return `- ${name} (${cat}) | ${
            price ? `${price} ${unit}` : "შეთანხმებით"
          }${dims ? ` | ${dims}` : ""}${grade ? ` | ${grade}` : ""}${
            frost ? `/${frost}` : ""
          } | /products/${id}`;
        });
      }
    }

    cachedContext = {
      brandName,
      phone,
      email,
      address,
      workingHours,
      catalogText:
        catalogLines.length > 0
          ? catalogLines.join("\n")
          : "პროდუქცია: მონოლითური საფეხურები, დიდფორმატიანი ეზოს ფილები, არქიტექტურული საყვავილეები და ურბანული ავეჯი.",
    };
    cacheTimestamp = now;
    return cachedContext;
  } catch {
    return (
      cachedContext || {
        brandName: "Naketobebi.GE",
        phone: "+995 555 12 34 56",
        email: "info@naketobebi.ge",
        address: "თბილისი, საქართველო",
        workingHours: "ორშაბათი - შაბათი: 09:00 - 19:00",
        catalogText:
          "პროდუქცია: მონოლითური საფეხურები, დიდფორმატიანი ეზოს ფილები, არქიტექტურული საყვავილეები და ურბანული ავეჯი.",
      }
    );
  }
}

async function callGeminiChat(apiKey, model, systemPrompt, contents) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 280,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini ${model} HTTP ${response.status}: ${errText.slice(0, 150)}`);
    }

    const data = await response.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!reply.trim()) throw new Error("Empty reply from Gemini");
    return reply.trim();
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

  const rl = checkRateLimit(req, { keyPrefix: "chat", maxRequests: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    return res.status(429).json({
      success: false,
      message: "ძალიან ბევრი შეტყობინებაა. გთხოვთ სცადოთ 1 წუთში.",
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      success: false,
      message: "GEMINI_API_KEY is not configured.",
    });
  }

  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, message: "Messages array is required." });
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";
  const ctx = await fetchStoreContext(projectId);

  // 0-token instant replies for simple greetings & contact/delivery queries
  const lastUserMsg = String(messages[messages.length - 1]?.text || "")
    .trim()
    .toLowerCase();

  const GREETINGS = ["გამარჯობა", "სალამი", "გაუმარჯოს", "hi", "hello", "gamarjoba"];
  if (GREETINGS.some((g) => lastUserMsg === g || lastUserMsg === `${g}!`)) {
    return res.status(200).json({
      success: true,
      model: "instant-cache",
      reply: `გამარჯობა! 👋 რით შემიძლია დაგეხმაროთ? მკითხეთ ბეტონის საფეხურების, ეზოს ფილების, საყვავილეების ფასებზე, ზომებზე ან მიწოდებაზე. კატალოგი: /products`,
    });
  }

  if (
    lastUserMsg === "მიწოდება და კონტაქტი" ||
    /^(საკონტაქტო|კონტაქტი|ნომერი|ტელეფონი|მისამართი|სად ხართ)\??$/.test(lastUserMsg)
  ) {
    return res.status(200).json({
      success: true,
      model: "instant-cache",
      reply: `📞 ტელეფონი: ${ctx.phone}\n📍 მისამართი: ${ctx.address}\n🕒 სამუშაო საათები: ${ctx.workingHours}\n🚚 მიწოდება: მთელი საქართველოს მასშტაბით (თბილისი, ბათუმი, ქუთაისი და რეგიონები).\n\nსრული საკონტაქტო გვერდი: /contact`,
    });
  }

  const systemPrompt = `შენ ხარ ${ctx.brandName}-ის მეგობრული, კომპეტენტური AI კონსულტანტი (არქიტექტურული ბეტონის ნაკეთობების საწარმო საქართველოში).
უპასუხე მოკლედ, გასაგებად და თავაზიანად იმავე ენაზე, რა ენაზეც მომხმარებელი გწერს (ძირითადად ქართულად).

კომპანიის საკონტაქტო ინფორმაცია:
- ტელეფონი: ${ctx.phone}
- ელფოსტა: ${ctx.email}
- მისამართი: ${ctx.address}
- სამუშაო საათები: ${ctx.workingHours}
- მიწოდება: მთელი საქართველოს მასშტაბით (თბილისი, ბათუმი, ქუთაისი, რეგიონები).
- ონლაინ კალკულატორი: /calculator
- კონტაქტის გვერდი: /contact

ჩვენი კატალოგის პროდუქტები:
${ctx.catalogText}

წესები:
1. უპასუხე მხოლოდ ზემოთ მოცემულ რეალურ მონაცემებზე დაყრდნობით (არ გამოიგონო ფასები ან არარსებული პროდუქტები).
2. როცა კონკრეტულ პროდუქტს ურჩევ, მიუთითე მისი ფასი, ძირითადი პარამეტრები და ბმული ფორმატში /products/ID (მაგ: /products/prod-1), რათა მომხმარებელმა პირდაპირ გახსნას.
3. თუ მომხმარებელს სჭირდება ინდივიდუალური ზომა, დიდი შეკვეთა ან ზუსტი კონსულტაცია, შესთავაზე დარეკვა ნომერზე ${ctx.phone}.`;

  // Keep last 4 messages (2 turns) for speed and token efficiency
  const recentMessages = messages.slice(-4).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 1000) }],
  }));

  let lastError = null;
  for (const model of MODELS) {
    try {
      const reply = await callGeminiChat(apiKey, model, systemPrompt, recentMessages);
      return res.status(200).json({ success: true, reply, model });
    } catch (err) {
      lastError = err;
    }
  }

  return res.status(502).json({
    success: false,
    message: lastError?.message || "AI service temporarily unavailable.",
  });
}
