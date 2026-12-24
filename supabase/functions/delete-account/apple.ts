// Sign in with Apple: when an account is deleted, Apple asks apps to revoke the user's Apple
// tokens (App Review Guideline 5.1.1(v)). The app sends a fresh authorization code from Apple's
// sheet; here it is exchanged for a refresh token, which is then revoked.
// https://developer.apple.com/documentation/sign_in_with_apple/revoke_tokens
//
// Needs these Edge Function secrets (Supabase > Edge Functions > Secrets), from
// developer.apple.com > Certificates, IDs & Profiles > Keys (a key with "Sign in with Apple"):
//   APPLE_TEAM_ID      the 10-character Team ID
//   APPLE_KEY_ID       the key's 10-character Key ID
//   APPLE_PRIVATE_KEY  the whole .p8 file, "-----BEGIN PRIVATE KEY-----" included
// Optional: APPLE_CLIENT_ID (default: the app's bundle ID).
// No Deno APIs here, so the tests can run it in Node.

export const APPLE_BUNDLE_ID = "com.mustafagoktas.sweepeat";
const APPLE = "https://appleid.apple.com";

export interface AppleKeys {
  teamId: string;
  keyId: string;
  privateKey: string; // PEM (.p8)
  clientId: string;
}

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (text: string) => b64url(new TextEncoder().encode(text));

const pemToDer = (pem: string): Uint8Array => {
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
};

// The "client secret" Apple wants: a short-lived JWT signed with the .p8 key (ES256).
export const appleClientSecret = async (keys: AppleKeys, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string> => {
  const header = b64urlText(JSON.stringify({ alg: "ES256", kid: keys.keyId, typ: "JWT" }));
  const payload = b64urlText(
    JSON.stringify({ iss: keys.teamId, iat: nowSeconds, exp: nowSeconds + 300, aud: APPLE, sub: keys.clientId })
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(keys.privateKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  // WebCrypto gives the raw r||s signature, which is what a JWT needs.
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(new Uint8Array(sig))}`;
};

// The Apple user ID ("sub") inside an ID token, without checking the signature: the token comes
// straight from Apple's own endpoint over HTTPS. Null when it cannot be read.
export const appleSubject = (idToken: unknown): string | null => {
  if (typeof idToken !== "string") return null;
  try {
    const part = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const sub = JSON.parse(atob(part + "=".repeat((4 - (part.length % 4)) % 4))).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
};

// The user's Apple ID in Supabase (the "apple" identity), or null for e-mail/Google accounts.
export const appleIdentityOf = (user: unknown): string | null => {
  const ids = (user as { identities?: { provider?: string; id?: string; identity_data?: { sub?: string } }[] } | null)?.identities;
  const apple = Array.isArray(ids) ? ids.find((i) => i?.provider === "apple") : undefined;
  return apple ? (apple.identity_data?.sub ?? apple.id ?? null) : null;
};

export type RevokeResult = "revoked" | "no_code" | "not_configured" | "wrong_user" | "failed";

// Exchanges the code and revokes the token. Never throws: deleting the account must not depend
// on Apple answering, so the caller only logs the result.
export const revokeAppleTokens = async (
  code: string | null | undefined,
  appleUserId: string,
  keys: AppleKeys | null,
  fetchFn: typeof fetch = fetch
): Promise<RevokeResult> => {
  if (!code) return "no_code";
  if (!keys) return "not_configured";
  try {
    const secret = await appleClientSecret(keys);
    const form = (fields: Record<string, string>) => ({
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString()
    });
    const res = await fetchFn(
      `${APPLE}/auth/token`,
      form({ client_id: keys.clientId, client_secret: secret, code, grant_type: "authorization_code" })
    );
    if (!res.ok) {
      console.error("apple token exchange failed", res.status, await res.text());
      return "failed";
    }
    const tokens = (await res.json()) as { refresh_token?: string; access_token?: string; id_token?: string };
    // The code must belong to the account being deleted.
    if (appleSubject(tokens.id_token) !== appleUserId) return "wrong_user";
    const token = tokens.refresh_token ?? tokens.access_token;
    if (!token) return "failed";
    const revoke = await fetchFn(
      `${APPLE}/auth/revoke`,
      form({
        client_id: keys.clientId,
        client_secret: secret,
        token,
        token_type_hint: tokens.refresh_token ? "refresh_token" : "access_token"
      })
    );
    if (!revoke.ok) {
      console.error("apple revoke failed", revoke.status, await revoke.text());
      return "failed";
    }
    return "revoked";
  } catch (err) {
    console.error("apple revoke error", err);
    return "failed";
  }
};
