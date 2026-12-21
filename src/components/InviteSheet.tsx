import React, { useState } from "react";
import { X, Gift, Share2 } from "lucide-react";
import { inviteMessage, inviteResultText, normalizeInviteCode, shareInvite, type InviteInfo, type InviteResult } from "../plus/invite";

interface InviteSheetProps {
  language: "tr" | "en";
  signedIn: boolean;
  invite: InviteInfo | null; // null: guest, or the server could not be reached
  daysWaiting: number; // earned days that start after the paid plan
  onSignUp: () => void;
  onRedeem: (code: string) => Promise<InviteResult | "error">;
  onClose: () => void;
}

const TEXT = {
  tr: {
    title: "Arkadaşını davet et",
    lead: (d: number) => `Kodunla gelen her arkadaşın için ${d} gün Kaydırak Plus kazan.`,
    guestLead: "Kodunla gelen her arkadaşın için 1 ay Kaydırak Plus kazan.",
    guest: "Davet kodun hesabına bağlıdır. Önce ücretsiz hesap aç.",
    signUp: "Hesap aç",
    offline: "Davet kodun alınamadı. İnternetini kontrol edip tekrar aç.",
    yourCode: "Davet kodun",
    share: "Arkadaşına gönder",
    copied: "Mesaj kopyalandı",
    count: (n: number, max: number) => `${max} arkadaştan ${n} tanesi katıldı.`,
    full: (max: number) => `${max} arkadaş sınırına ulaştın. Kodun arkadaşlarına hâlâ ödül verir.`,
    waiting: (d: number) => `${d} gün birikti. Ücretli Plus'ın bitince başlar.`,
    rules: (d: number) => `Arkadaşın da ${d} gün fazladan Plus kazanır. Davet; arkadaşın ilk kez, kendi telefonunda hesap açıp e-postasını onaylayınca sayılır.`,
    haveCode: "Davet kodun var mı?",
    use: "Kullan",
    close: "Kapat"
  },
  en: {
    title: "Invite a friend",
    lead: (d: number) => `Get ${d} days of Kaydırak Plus for every friend who joins with your code.`,
    guestLead: "Get 1 month of Kaydırak Plus for every friend who joins with your code.",
    guest: "Your invite code belongs to your account. Create a free account first.",
    signUp: "Create account",
    offline: "Could not get your invite code. Check your internet and open this again.",
    yourCode: "Your invite code",
    share: "Send to a friend",
    copied: "Message copied",
    count: (n: number, max: number) => `${n} of ${max} friends joined.`,
    full: (max: number) => `You reached the limit of ${max} friends. Your code still gives your friends their days.`,
    waiting: (d: number) => `${d} days saved up. They start when your paid Plus ends.`,
    rules: (d: number) => `Your friend gets ${d} extra days of Plus too. An invite counts when your friend creates their first account on their own phone and confirms the e-mail.`,
    haveCode: "Have an invite code?",
    use: "Use",
    close: "Close"
  }
};

const InviteSheet: React.FC<InviteSheetProps> = ({ language, signedIn, invite, daysWaiting, onSignUp, onRedeem, onClose }) => {
  const t = TEXT[language];
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const share = async () => {
    if (!invite) return;
    const copied = await shareInvite(inviteMessage(invite, language)).catch(() => false);
    setNote(copied ? t.copied : null);
  };

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(inviteResultText(await onRedeem(code), language));
    setBusy(false);
  };

  return (
    <>
      <div className="bottom-sheet-backdrop plus-backdrop" onClick={onClose} />
      <div className="bottom-sheet plus-sheet" role="dialog" aria-modal="true" aria-label={t.title}>
        <div className="bottom-sheet-handle" onClick={onClose} />
        <div className="bottom-sheet-header">
          <h3 className="bottom-sheet-title plus-title">
            <Gift size={22} /> {t.title}
          </h3>
          <button className="close-btn" onClick={onClose} aria-label={t.close}>
            <X size={20} />
          </button>
        </div>

        <p className="plus-lead">{invite ? t.lead(invite.days) : t.guestLead}</p>

        {!signedIn && (
          <>
            <p className="plus-note">{t.guest}</p>
            <button className="plus-cta" onClick={onSignUp}>{t.signUp}</button>
          </>
        )}
        {signedIn && !invite && <p className="plus-note">{t.offline}</p>}

        {signedIn && invite && (
          <>
            <div className="invite-code">
              <span>{t.yourCode}</span>
              <strong>{invite.code}</strong>
            </div>
            <button className="plus-cta invite-share" onClick={share}>
              <Share2 size={20} /> {t.share}
            </button>
            <p className="plus-active">
              {invite.friends >= invite.max ? t.full(invite.max) : t.count(invite.friends, invite.max)}
              {daysWaiting > 0 && <span className="plus-active-note">{t.waiting(daysWaiting)}</span>}
            </p>
            {invite.canUseCode && (
              <form className="invite-form" onSubmit={redeem}>
                <label htmlFor="invite-code-input">{t.haveCode}</label>
                <div>
                  <input
                    id="invite-code-input"
                    value={code}
                    onChange={(e) => setCode(normalizeInviteCode(e.target.value))}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="submit" disabled={busy || code.length < 6}>{t.use}</button>
                </div>
              </form>
            )}
            {note && <p className="plus-note" role="status">{note}</p>}
            <p className="plus-legal">{t.rules(invite.friendDays)}</p>
          </>
        )}
      </div>
    </>
  );
};

export default InviteSheet;
