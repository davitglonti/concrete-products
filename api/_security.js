import crypto from "crypto";

const DEFAULT_ADMIN_EMAILS = ["datiglonti@gmail.com"];
const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpiresAt = 0;

// In-memory sliding-window rate limiter per warm serverless instance
const rateLimitStore = new Map();

function getAllowedAdminEmails() {
  const raw = process.env.ADMIN_EMAILS || "";
  const extra = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...extra]));
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) {
    return xff.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

/**
 * Checks whether the request Origin or Referer belongs to an allowed host.
 */
export function isAllowedOrigin(req) {
  const origin = req.headers.origin || "";
  const referer = req.headers.referer || "";
  const candidate = origin || referer;

  if (!candidate) return false;

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();

    if (
      host === "naketobebi.ge" ||
      host === "www.naketobebi.ge" ||
      host === "localhost" ||
      host === "127.0.0.1"
    ) {
      return true;
    }

    if (host.endsWith(".vercel.app")) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Simple in-memory rate limiter for serverless endpoints.
 */
export function checkRateLimit(req, { keyPrefix = "api", maxRequests = 20, windowMs = 60_000 } = {}) {
  const ip = getClientIp(req);
  const key = `${keyPrefix}:${ip}`;
  const now = Date.now();

  // Periodic cleanup to keep memory bounded
  if (rateLimitStore.size > 500) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (now > v.resetAt) rateLimitStore.delete(k);
    }
  }

  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return Buffer.from(padded, "base64");
}

async function getGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error("Failed to fetch Firebase public certificates");
  }
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await res.json();
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

/**
 * Cryptographically verifies a Firebase ID token from Authorization: Bearer <token>
 * and checks that the user's email is in the admin allowlist.
 */
export async function verifyAdminFirebaseToken(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, message: "Unauthorized: missing Bearer token." };
  }

  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, message: "Unauthorized: malformed token." };
  }

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString("utf8"));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString("utf8"));

    if (header.alg !== "RS256" || !header.kid) {
      return { ok: false, status: 401, message: "Unauthorized: invalid token header." };
    }

    const projectId = process.env.VITE_FIREBASE_PROJECT_ID || "concreteproducts-46cf3";
    const nowSec = Math.floor(Date.now() / 1000);

    if (payload.aud !== projectId) {
      return { ok: false, status: 401, message: "Unauthorized: invalid audience." };
    }
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
      return { ok: false, status: 401, message: "Unauthorized: invalid issuer." };
    }
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
      return { ok: false, status: 401, message: "Unauthorized: token expired." };
    }
    if (!payload.sub) {
      return { ok: false, status: 401, message: "Unauthorized: missing subject." };
    }

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
      return { ok: false, status: 401, message: "Unauthorized: unknown signing key." };
    }

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${parts[0]}.${parts[1]}`);
    const signatureValid = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!signatureValid) {
      return { ok: false, status: 401, message: "Unauthorized: invalid signature." };
    }

    const email = String(payload.email || "").trim().toLowerCase();
    const isPasswordProvider = payload.firebase?.sign_in_provider === "password";
    if (!email || !getAllowedAdminEmails().includes(email)) {
      return { ok: false, status: 403, message: "Forbidden: admin privileges required." };
    }
    if (!payload.email_verified && !isPasswordProvider) {
      return { ok: false, status: 403, message: "Forbidden: email is not verified." };
    }

    return { ok: true, user: { uid: payload.sub, email } };
  } catch {
    return { ok: false, status: 401, message: "Unauthorized: token verification failed." };
  }
}
