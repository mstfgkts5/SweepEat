// ==========================================
// Invite a friend with a code: the inviter gets a month of Plus per friend, the friend gets
// extra days. All rules and numbers are on the server (supabase/migrations/*_plus_invites.sql):
// new accounts only, each phone and each e-mail once, at most `max` friends per person.
// ==========================================
import { supabase } from "../account/account";
import { deviceHash } from "./trial";

export interface InviteInfo {
  code: string;
  friends: number; // counted so far
  max: number;
  days: number; // for the inviter, per friend
  friendDays: number; // for the friend
  canUseCode: boolean; // this account is new and has not used a code yet
}
export type InviteResult = "ok" | "bad_code" | "own_code" | "not_new" | "phone_used" | "off";

export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.mustafagoktas.sweepeat";
const CODE_KEY = "kaydirak_invite_code_v1";

export const normalizeInviteCode = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export const inviteFromAnswer = (answer: unknown): InviteInfo | null => {
  const i = (answer as { invite?: Record<string, unknown> } | null)?.invite;
  if (!i || typeof i.code !== "string") return null;
  return {
    code: i.code,
    friends: Number(i.friends) || 0,
    max: Number(i.max) || 0,
    days: Number(i.days) || 0,
    friendDays: Number(i.friend_days) || 0,
    canUseCode: i.can_use_code === true
  };
};

export const inviteMessage = (invite: InviteInfo, language: "tr" | "en"): string =>
  language === "tr"
    ? `Ne yesek derdine son! Kaydırak'ı indir, hesap açarken ${invite.code} kodumu yaz, ikimiz de Kaydırak Plus kazanalım: ${PLAY_URL}`
    : `No more "what should we eat?" Get Kaydırak, enter my code ${invite.code} when you sign up and we both get Kaydırak Plus: ${PLAY_URL}`;

export const inviteResultText = (result: InviteResult | "error", language: "tr" | "en"): string => {
  const tr = language === "tr";
  switch (result) {
    case "ok":
      return tr ? "Davet kodun kabul edildi!" : "Your invite code was accepted!";
    case "bad_code":
      return tr ? "Bu davet kodu bulunamadı. Harfleri kontrol et." : "This invite code was not found. Check the letters.";
    case "own_code":
      return tr ? "Kendi kodunu kullanamazsın." : "You cannot use your own code.";
    case "not_new":
      return tr ? "Davet kodu yalnızca yeni hesaplarda, bir kez kullanılır." : "Invite codes work once, on new accounts only.";
    case "phone_used":
      return tr ? "Bu telefonda daha önce başka bir hesap kullanılmış, davet sayılmadı." : "Another account was used on this phone, so the invite does not count.";
    case "off":
      return tr ? "Davet kodu şu an kullanılamıyor." : "Invite codes cannot be used right now.";
    default:
      return tr ? "Sunucuya ulaşılamadı. Biraz sonra tekrar dene." : "Could not reach the server. Try again a little later.";
  }
};

// The code typed on the sign-up screen waits here until the first sign-in on this phone.
export const loadPendingInvite = (): string => {
  try {
    return localStorage.getItem(CODE_KEY) ?? "";
  } catch {
    return "";
  }
};
export const savePendingInvite = (code: string) => {
  try {
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
  } catch {
    // storage unavailable: the code can be typed again under "Arkadaşını davet et"
  }
};

export const redeemInvite = async (code: string): Promise<InviteResult | "error"> => {
  const { data, error } = await supabase.rpc("redeem_invite", { p_code: code, p_device: await deviceHash() });
  if (error) {
    console.warn("Davet kodu gönderilemedi", error);
    return "error";
  }
  return data as InviteResult;
};

// The phone's own share sheet; where there is none, the message is copied. Returns true when copied.
export const shareInvite = async (text: string): Promise<boolean> => {
  const { Share } = await import("@capacitor/share");
  if ((await Share.canShare()).value) {
    await Share.share({ text }).catch(() => undefined); // closed without choosing
    return false;
  }
  await navigator.clipboard.writeText(text);
  return true;
};
