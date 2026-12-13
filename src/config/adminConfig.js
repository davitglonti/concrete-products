const DEFAULT_ADMIN_EMAILS = ["datiglonti@gmail.com"];

/**
 * Returns the normalized allowlist of authorized admin email addresses.
 * Additional emails can be configured via VITE_ADMIN_EMAILS (comma-separated).
 */
export function getAllowedAdminEmails() {
  const envRaw =
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_ADMIN_EMAILS) || "";
  const fromEnv = envRaw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]));
}

/**
 * Verifies whether a Firebase user object belongs to an authorized admin.
 */
export function isAuthorizedAdmin(user) {
  if (!user || !user.email) return false;
  const email = user.email.trim().toLowerCase();
  if (!getAllowedAdminEmails().includes(email)) return false;

  const isGoogleProvider = Array.isArray(user.providerData)
    ? user.providerData.some((p) => p.providerId === "google.com")
    : false;
  if (isGoogleProvider && !user.emailVerified) return false;

  return true;
}
