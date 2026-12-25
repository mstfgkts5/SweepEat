// Anonymous product events (see supabase/migrations/20261225090000_app_events.sql).
//
// What is sent: a random install code made on this phone (not tied to the account, the
// device or the advertising id), the event name, the app version and a few small fields
// such as which screen a decision came from. Never a name, e-mail or location.
// Sending never blocks or breaks the app: failures (offline, table missing) are ignored.
import { supabase } from "../account/account";

export const APP_VERSION = "1.4.10";

export type AppEvent =
  | "open"
  | "first_like"
  | "decision"
  | "directions"
  | "table_create"
  | "table_join"
  | "home_cook_tap"
  | "home_cook_answer";

const INSTALL_KEY = "kaydirak.installId";
const FIRST_OPEN_KEY = "kaydirak.firstOpenAt";
const FIRST_LIKE_KEY = "kaydirak.firstLikeSent";

const store = (): Storage | null => {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
};

const uuid = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

export const installId = (): string => {
  const s = store();
  const saved = s?.getItem(INSTALL_KEY);
  if (saved && /^[0-9a-f-]{36}$/.test(saved)) return saved;
  const id = uuid();
  s?.setItem(INSTALL_KEY, id);
  return id;
};

// Whole days since this phone first opened the app (0 on the first day).
export const daysSinceFirstOpen = (now: number = Date.now()): number => {
  const s = store();
  let first = Number(s?.getItem(FIRST_OPEN_KEY));
  if (!first) {
    first = now;
    s?.setItem(FIRST_OPEN_KEY, String(now));
  }
  return Math.max(0, Math.floor((now - first) / 86_400_000));
};

type Props = Record<string, string | number | boolean>;

export const logEvent = (event: AppEvent, props: Props = {}): void => {
  try {
    void supabase
      .rpc("log_event", { p_install: installId(), p_event: event, p_props: props, p_version: APP_VERSION })
      .then(() => undefined, () => undefined);
  } catch {
    // measurement must never break the app
  }
};

// Once per install: the first dish ever liked.
export const logFirstLikeOnce = (): void => {
  const s = store();
  if (s?.getItem(FIRST_LIKE_KEY)) return;
  s?.setItem(FIRST_LIKE_KEY, "1");
  logEvent("first_like");
};
