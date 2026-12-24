// ==========================================
// The first 7 days of Kaydırak Plus are free on every phone: no account, no card.
// The server keeps the dates per phone (supabase/migrations/*_plus_trials.sql), so a reinstall
// does not restart them. The phone only remembers the last answer, to work offline.
// The length is set on the server (plus_campaign.trial_days).
// ==========================================
import { supabase } from "../account/account";
import { plusSupported } from "./plus";

const DAY = 86_400_000;

export interface PlusTrial {
  endsAt: string; // ISO date
  days: number; // full length
}
export type TrialNote = "start" | "last" | "ended";

const TRIAL_KEY = "kaydirak_plus_trial_v1";
const NOTES_KEY = "kaydirak_plus_trial_notes_v1";
const CLOCK_KEY = "kaydirak_clock_v1";

const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: asked from the server again next time
  }
};

// ---------- clock ----------
// The server's time at its last answer plus the time passed since. Turning the phone's clock
// back never turns this back, and a wrong clock does not end a free period early.
interface Clock {
  server: number;
  device: number;
  seen: number;
}
export const clockNow = (c: Clock | null, device: number): number =>
  c ? Math.max(c.seen, c.server + Math.max(0, device - c.device)) : device;

export const appNow = (): number => {
  const c = read<Clock>(CLOCK_KEY);
  const now = clockNow(c, Date.now());
  if (c && now > c.seen) write(CLOCK_KEY, { ...c, seen: now });
  return now;
};

export const syncClock = (answer: unknown) => {
  const server = Date.parse((answer as { now?: string } | null)?.now ?? "");
  if (!Number.isNaN(server)) write(CLOCK_KEY, { server, device: Date.now(), seen: server });
};

// ---------- this phone ----------
// The phone's ID for this app: Android's survives a reinstall; the iPhone's (identifierForVendor)
// is new only when every app of this developer was removed. Only its hash is sent.
let devicePromise: Promise<string | null> | null = null;
export const deviceHash = (): Promise<string | null> => {
  devicePromise ??= (async () => {
    if (!plusSupported()) return null;
    try {
      const { Device } = await import("@capacitor/device");
      const { identifier } = await Device.getId();
      if (!identifier) return null;
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kaydirak:${identifier}`));
      return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (err) {
      console.warn("Cihaz kimliği alınamadı", err);
      return null;
    }
  })();
  return devicePromise;
};

// ---------- trial ----------
export const loadSavedTrial = (): PlusTrial | null => {
  const t = read<PlusTrial>(TRIAL_KEY);
  return t && typeof t.endsAt === "string" && typeof t.days === "number" ? t : null;
};

export const trialFromAnswer = (answer: unknown): PlusTrial | null => {
  const a = (answer ?? {}) as { status?: string; starts_at?: string; ends_at?: string };
  const start = Date.parse(a.starts_at ?? "");
  const end = Date.parse(a.ends_at ?? "");
  if ((a.status !== "active" && a.status !== "ended") || Number.isNaN(start) || Number.isNaN(end)) return null;
  return { endsAt: a.ends_at!, days: Math.round((end - start) / DAY) };
};

export const trialActive = (trial: PlusTrial | null, now: number): boolean =>
  trial !== null && Date.parse(trial.endsAt) > now;

export const trialDaysLeft = (trial: PlusTrial, now: number): number =>
  Math.max(0, Math.ceil((Date.parse(trial.endsAt) - now) / DAY));

// Starts the trial on the first call from this phone; later calls return the same dates.
// Offline or on an error: the remembered answer.
export const askTrial = async (): Promise<PlusTrial | null> => {
  const device = await deviceHash();
  if (!device) return null;
  const { data, error } = await supabase.rpc("plus_trial", { p_device: device });
  if (error) {
    console.warn("Plus denemesi sorulamadı", error);
    return loadSavedTrial();
  }
  syncClock(data);
  const trial = trialFromAnswer(data);
  write(TRIAL_KEY, trial);
  return trial;
};

// Which short note is due: the trial started, its last day, or it ended. Each is shown once.
export const trialNote = (trial: PlusTrial | null, now: number, shown: TrialNote[]): TrialNote | null => {
  if (!trial) return null;
  const left = Date.parse(trial.endsAt) - now;
  const due: TrialNote = left <= 0 ? "ended" : left <= DAY && trial.days > 1 ? "last" : "start";
  return shown.includes(due) ? null : due;
};
export const loadShownNotes = (): TrialNote[] => {
  const v = read<TrialNote[]>(NOTES_KEY);
  return Array.isArray(v) ? v : [];
};
export const saveShownNotes = (shown: TrialNote[]) => write(NOTES_KEY, shown);
