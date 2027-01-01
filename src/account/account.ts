// ==========================================
// Kaydırak accounts (Supabase): e-mail + password, Google and (iPhone) Apple sign-in, optional.
// Signed-in users get their mode, language, city, and recent picks on
// any phone. Guests keep using the app exactly as before.
//
// The URL and publishable key below are public by design (they ship inside every app);
// the database only lets each user read and write their own row (row level security).
// Account deletion runs on the server (Edge Function "delete-account").
// ==========================================
import { createClient, type Session, type User } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";

export const SUPABASE_URL = "https://wsaeqfrdeifjzkyyvker.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_w26X1GU8LBzdO1CESHCToA_E6-v0ReI";

// Google Cloud > APIs & Services > Credentials > OAuth client "Web application"
// (ends with .apps.googleusercontent.com). Empty = the Google button is hidden.
export const GOOGLE_WEB_CLIENT_ID: string = "1087925217493-fro000gqhjd9m30t9cfor2jhmug1b2np.apps.googleusercontent.com";
// Same page, OAuth client "iOS" for bundle ID com.mustafagoktas.sweepeat. iPhone only; its
// reversed form (com.googleusercontent.apps.…) must also be a URL scheme in ios/App/App/Info.plist.
export const GOOGLE_IOS_CLIENT_ID: string = "1087925217493-njtr8prhknck2u1qhtci0lmsu3oh7n41.apps.googleusercontent.com";
// Web sign-in goes through Supabase's Google page, which needs the web client's secret in
// Supabase > Authentication > Providers > Google. Turn on once that secret is saved there.
export const GOOGLE_ON_WEB: boolean = false;

// Where e-mail links (confirm address, reset password) and web Google sign-in return to.
export const WEB_APP_URL = "https://mstfgkts5.github.io/SweepEat/";

// Opened from the "reset password" e-mail? Read before createClient: the client reads the
// link's tokens and clears them from the address while it starts, and it reports
// PASSWORD_RECOVERY before the app has started listening, so the app never saw it and the
// new-password screen never opened (December 2026).
const linkHash = typeof window === "undefined" ? "" : window.location.hash;
export const openedFromRecoveryLink = /(^|[#&])type=recovery(&|$)/.test(linkHash);
// The e-mail link was used already or is too old ("otp_expired").
export const recoveryLinkExpired = /(^|[#&])error_code=otp_expired(&|$)/.test(linkHash);

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: !Capacitor.isNativePlatform(),
    flowType: "implicit"
  }
});

export type { Session, User };

export const googleEnabled = (): boolean =>
  GOOGLE_WEB_CLIENT_ID !== "" &&
  (Capacitor.isNativePlatform() ? Capacitor.getPlatform() !== "ios" || GOOGLE_IOS_CLIENT_ID !== "" : GOOGLE_ON_WEB);

// Sign in with Apple, iPhone app only. Apple requires it next to Google sign-in (App Review
// Guideline 4.8). Supabase > Authentication > Providers > Apple must be on, with the app's
// bundle ID (com.mustafagoktas.sweepeat) under "Client IDs".
export const appleEnabled = (): boolean => Capacitor.getPlatform() === "ios";

// Apple's first and last name, which Apple sends only on the very first sign-in. Pure.
export const appleDisplayName = (profile: { givenName?: string | null; familyName?: string | null } | null | undefined): string =>
  [profile?.givenName, profile?.familyName].filter((x) => x && x.trim()).join(" ").trim();

const sha256Hex = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

export const displayNameOf = (user: User | null): string => {
  if (!user) return "";
  const m = user.user_metadata ?? {};
  return (m.full_name || m.name || m.display_name || user.email?.split("@")[0] || "").toString();
};

// ---------- messages ----------
// Supabase error codes → short Turkish/English text the user can act on.
export const authErrorText = (err: unknown, language: "tr" | "en"): string => {
  const e = (err ?? {}) as { code?: string; message?: string; status?: number };
  const code = e.code ?? "";
  const msg = (e.message ?? "").toLowerCase();
  const tr = language === "tr";
  if (code === "invalid_credentials" || msg.includes("invalid login"))
    return tr
      ? "E-posta ya da şifre hatalı. Hesabını Apple ile açtıysan şifren yoktur: \"Apple ile devam et\"e dokun ya da \"Şifremi unuttum\" ile şifre belirle."
      : "Wrong e-mail or password. If you created your account with Apple it has no password: tap \"Continue with Apple\", or use \"Forgot password\" to set one.";
  if (code === "email_not_confirmed" || msg.includes("not confirmed"))
    return tr ? "Önce e-postana gelen onay bağlantısına tıkla." : "Open the confirmation link we e-mailed you first.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered"))
    return tr
      ? "Bu e-postayla zaten bir hesap var. Giriş yap; şifreni hatırlamıyorsan ya da hesabı Apple ile açtıysan \"Şifremi unuttum\"a dokun."
      : "An account with this e-mail already exists. Sign in; if you forgot the password or created it with Apple, tap \"Forgot password\".";
  if (code === "weak_password" || msg.includes("password should"))
    return tr ? "Şifre en az 8 karakter olmalı." : "The password needs at least 8 characters.";
  if (code === "validation_failed" || msg.includes("invalid email") || code === "email_address_invalid")
    return tr ? "Geçerli bir e-posta adresi yaz." : "Enter a valid e-mail address.";
  if (code.startsWith("over_") || e.status === 429)
    return tr ? "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene." : "Too many attempts. Try again in a few minutes.";
  if (msg.includes("failed to fetch") || msg.includes("network"))
    return tr ? "Sunucuya ulaşılamadı. İnternetini kontrol et; internetin varsa biraz sonra tekrar dene." : "Could not reach the server. Check your internet; if it works, try again a little later.";
  return tr ? "Bir şeyler ters gitti. Tekrar dene." : "Something went wrong. Please try again.";
};

// ---------- KVKK consent ----------
// Version of kvkk.html the user agreed to. Change it when the notice changes materially.
export const KVKK_VERSION = "2026-12-28";
export const KVKK_URL = `${WEB_APP_URL}kvkk.html`;

// Kept with the account as proof that the notice was shown and explicit consent to the
// transfer abroad (KVKK md. 9) was given, and when.
export const consentRecord = (at: Date = new Date()) => ({
  kvkk_version: KVKK_VERSION,
  kvkk_notice_at: at.toISOString(),
  abroad_consent_at: at.toISOString()
});

// Apple and Google sign-ins create the account on Supabase's side, so the consent the user
// ticked before tapping the button is written right after. An existing record stays.
const recordConsent = async (metadata: Record<string, unknown> | undefined, extra: Record<string, unknown> = {}) => {
  const data = { ...(metadata?.abroad_consent_at ? {} : consentRecord()), ...extra };
  if (Object.keys(data).length) await supabase.auth.updateUser({ data }).catch(() => undefined);
};

// ---------- sign in / up ----------
export const signUpWithEmail = async (name: string, email: string, password: string) => {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: name.trim(), ...consentRecord() }, emailRedirectTo: WEB_APP_URL }
  });
  if (error) throw error;
  // Supabase answers a sign-up for an e-mail that already has an account with a look-alike
  // success and sends no mail (so nobody can probe which e-mails are registered); the only
  // sign is a user without identities. Say so instead of "we sent you a link" (December 2026).
  if (data.user && data.user.identities?.length === 0) throw Object.assign(new Error("already registered"), { code: "user_already_exists" });
  // No session = the project asks for e-mail confirmation first.
  return { needsConfirmation: !data.session };
};

export const signInWithEmail = async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
};

export const sendPasswordReset = async (email: string) => {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: WEB_APP_URL });
  if (error) throw error;
};

export const updatePassword = async (password: string) => {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
};

let googleReady: Promise<void> | null = null;

// App: Google's own account picker on the phone, then Supabase checks Google's ID token.
// Web: Supabase's Google page, which returns to the web app signed in.
export const signInWithGoogle = async () => {
  if (!Capacitor.isNativePlatform()) {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: WEB_APP_URL } });
    if (error) throw error;
    return;
  }
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  if (!googleReady) {
    // Only Google's ID token is needed (Supabase checks it), so skip the extra access-token step.
    googleReady = SocialLogin.initialize({
      google: {
        webClientId: GOOGLE_WEB_CLIENT_ID,
        iOSClientId: GOOGLE_IOS_CLIENT_ID,
        iOSServerClientId: GOOGLE_WEB_CLIENT_ID,
        mode: "online",
        skipAuthOnlyAuthorizationAfterSignIn: true
      }
    });
  }
  await googleReady;
  // iPhone: Google's iOS sign-in always puts a nonce in the ID token, and Supabase only accepts
  // it with the matching raw nonce, so send its hash to Google and the raw one to Supabase (as
  // for Apple). The Android sign-in adds no nonce, so none is sent there.
  const nonce = Capacitor.getPlatform() === "ios" ? crypto.randomUUID() : undefined;
  // No custom scopes: on the stock Capacitor activity Google rejects any scopes list (email and profile are included).
  const res = await SocialLogin.login({ provider: "google", options: nonce ? { nonce: await sha256Hex(nonce) } : {} });
  const idToken = (res.result as { idToken?: string | null }).idToken;
  if (!idToken) throw new Error("google_no_token");
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken, ...(nonce ? { nonce } : {}) });
  if (error) throw error;
  await recordConsent(data.user?.user_metadata);
};

let appleReady: Promise<void> | null = null;

// iPhone: Apple's own sheet (Face ID), then Supabase checks Apple's ID token. Apple gets the
// SHA-256 of a one-time nonce and Supabase the nonce itself, so a stolen token cannot be replayed.
export const signInWithApple = async () => {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  appleReady ??= SocialLogin.initialize({ apple: {} });
  await appleReady;
  const nonce = crypto.randomUUID();
  const res = await SocialLogin.login({ provider: "apple", options: { scopes: ["name", "email"], nonce: await sha256Hex(nonce) } });
  const result = res.result as { idToken?: string | null; profile?: { givenName?: string | null; familyName?: string | null } };
  if (!result.idToken) throw new Error("apple_no_token");
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: result.idToken, nonce });
  if (error) throw error;
  // Apple shares the name only once and the ID token never holds it: keep it with the account.
  const name = appleDisplayName(result.profile);
  const m = data.user?.user_metadata ?? {};
  await recordConsent(m, name && !(m.display_name || m.full_name || m.name) ? { display_name: name } : {});
};

export const signOut = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const { SocialLogin } = await import("@capgo/capacitor-social-login");
      for (const provider of appleEnabled() ? (["google", "apple"] as const) : (["google"] as const)) {
        await SocialLogin.logout({ provider }).catch(() => undefined); // not signed in with it
      }
    } catch {
      // the sign-in plugin is unavailable
    }
  }
  await supabase.auth.signOut();
};

// Deletes the account and everything stored with it on the server. Cannot be undone.
export const deleteAccount = async () => {
  const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
};

// ---------- synced settings ----------
export interface SyncedState {
  display_name?: string | null;
  persona?: string | null;
  language?: "tr" | "en" | null;
  city?: string | null;
  recent_selections?: string[];
}

export const loadRemoteState = async (userId: string): Promise<SyncedState | null> => {
  const { data, error } = await supabase.from("user_state").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as SyncedState | null;
};

export const saveRemoteState = async (userId: string, state: SyncedState) => {
  const { error } = await supabase
    .from("user_state")
    .upsert({ user_id: userId, ...state, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
};

// Recent picks from this phone and from the account, newest last, no duplicates.
// Pure, so it can be unit tested.
export const mergeRecent = (remote: string[], local: string[], limit = 20): string[] => {
  const out: string[] = [];
  for (const id of [...remote, ...local]) {
    const i = out.indexOf(id);
    if (i !== -1) out.splice(i, 1);
    out.push(id);
  }
  return out.slice(-limit);
};

// ---------- first-run question ----------
const AUTH_PROMPT_KEY = "kaydirak_auth_prompt_done_v1";

export const isAuthPromptDone = (): boolean => {
  try {
    return localStorage.getItem(AUTH_PROMPT_KEY) === "1";
  } catch {
    return true;
  }
};

export const markAuthPromptDone = () => {
  try {
    localStorage.setItem(AUTH_PROMPT_KEY, "1");
  } catch {
    // storage unavailable: the question may show again next time
  }
};
