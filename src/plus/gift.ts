// ==========================================
// Free Plus time of an account: the "first 100 people" month and the days earned with invites
// (plus/invite.ts). "First 100 people: 1 month of Kaydırak Plus": new accounts with a confirmed e-mail get it on
// their first sign-in; no card and no Google Play subscription, so it simply ends.
// The server counts and decides (supabase/migrations/*_plus_gifts.sql); the phone remembers the
// end date so the gift also works offline.
// ==========================================
import { supabase } from "../account/account";
import { deviceHash, syncClock } from "./trial";
import { inviteFromAnswer, type InviteInfo } from "./invite";
import { checkPlus, loadSavedPlus } from "./plus";

export const GIFT_PEOPLE = 100;

export interface PlusGift {
  userId: string;
  endsAt: string; // ISO date
}

const GIFT_KEY = "kaydirak_plus_gift_v1";

export const giftActive = (gift: PlusGift | null, now: number): boolean =>
  gift !== null && Date.parse(gift.endsAt) > now;

export const giftEndText = (gift: { endsAt: string }, language: "tr" | "en"): string =>
  new Date(gift.endsAt).toLocaleDateString(language === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

// The server's answer as a gift, or null when this account has none.
export const giftFromAnswer = (answer: unknown, userId: string): PlusGift | null => {
  const a = (answer ?? {}) as { status?: string; ends_at?: string };
  if ((a.status !== "active" && a.status !== "ended") || !a.ends_at || Number.isNaN(Date.parse(a.ends_at))) return null;
  return { userId, endsAt: a.ends_at };
};

export const loadSavedGift = (): PlusGift | null => {
  try {
    const g = JSON.parse(localStorage.getItem(GIFT_KEY) ?? "null") as PlusGift | null;
    return g && typeof g.userId === "string" && typeof g.endsAt === "string" ? g : null;
  } catch {
    return null;
  }
};

export const saveGift = (gift: PlusGift | null) => {
  try {
    if (gift) localStorage.setItem(GIFT_KEY, JSON.stringify(gift));
    else localStorage.removeItem(GIFT_KEY);
  } catch {
    // storage unavailable: the gift is asked for again next time
  }
};

export interface PlusAccount {
  gift: PlusGift | null;
  daysStarted: number; // earned days added just now
  daysWaiting: number; // earned days that start after the paid plan
  invite: InviteInfo | null;
}

// Takes the gift if a place is left, starts earned days and returns the account's free time. With
// the phone's hash the server puts free time after the phone's free first week. Earned days wait
// while a paid plan runs; the browser cannot see Play purchases, so there they always wait.
export const askPlusAccount = async (userId: string): Promise<PlusAccount> => {
  const device = await deviceHash();
  const paid = device === null || ((await checkPlus()) ?? loadSavedPlus());
  const { data, error } = await supabase.rpc("plus_account", { p_device: device, p_paid: paid });
  if (error) throw error;
  syncClock(data);
  return {
    gift: giftFromAnswer(data, userId),
    daysStarted: Number(data?.days_started) || 0,
    daysWaiting: Number(data?.days_waiting) || 0,
    invite: inviteFromAnswer(data)
  };
};

// Places left; 0 when full, switched off or unreachable, so the offer is never shown wrongly.
export const giftPlacesLeft = async (): Promise<number> => {
  const { data, error } = await supabase.rpc("plus_gift_left");
  return error || typeof data !== "number" ? 0 : data;
};
