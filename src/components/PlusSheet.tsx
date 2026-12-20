import React, { useEffect, useState } from "react";
import { X, Crown, Check, Gift } from "lucide-react";
import {
  buyPlus,
  loadPlusPlans,
  managePlus,
  perMonthPrice,
  plusSupported,
  restorePlus,
  savingsPercent,
  type PlusPlan,
  type PlusPlanId
} from "../plus/plus";
import { GIFT_PEOPLE, giftEndText, type PlusGift } from "../plus/gift";
import type { PlusTrial } from "../plus/trial";

interface PlusSheetProps {
  language: "tr" | "en";
  isPlus: boolean; // bought on Google Play
  gift: PlusGift | null; // a running free month
  trial: PlusTrial | null; // the running free first week
  giftLeft: number; // places left in the campaign for someone without an account
  onSignUp: () => void;
  onPlusChange: (on: boolean) => void;
  onClose: () => void;
}

const TEXT = {
  tr: {
    title: "Kaydırak Plus",
    lead: "Daha rahat seç, arkadaşlarınla birlikte karar ver.",
    perks: [
      "Reklam kartı yok: yemekleri reklamsız kaydır",
      "Geri al: yanlışlıkla kaydırdığın yemeği geri getir",
      "Grup Masası: masayı sen aç, arkadaşların kendi telefonlarından ücretsiz katılsın, ortak favoriyi birlikte bulun",
      "Kaydırak'ın geliştirilmesine destek olursun"
    ],
    names: { aylik: "Aylık", uc_aylik: "3 Aylık", yillik: "Yıllık", omur_boyu: "Ömür Boyu" } as Record<PlusPlanId, string>,
    periods: { aylik: "/ ay", uc_aylik: "/ 3 ay", yillik: "/ yıl", omur_boyu: "tek ödeme" } as Record<PlusPlanId, string>,
    perMonthNote: (p: string) => `ayda ${p}`,
    save: (n: number) => `%${n} tasarruf`,
    best: "En avantajlı",
    forever: "Bir kez öde, hep senin",
    cta: "Devam et",
    loading: "Fiyatlar yükleniyor…",
    noPlans: "Kaydırak Plus şu an satın alınamıyor. Biraz sonra tekrar dene.",
    webOnly: "Kaydırak Plus, Google Play'deki Android uygulamasından satın alınabilir.",
    restore: "Satın alımları geri yükle",
    restored: "Kaydırak Plus geri yüklendi.",
    nothing: "Bu Google hesabında Kaydırak Plus bulunamadı.",
    failed: "Satın alma tamamlanmadı.",
    active: "Kaydırak Plus üyesisin. Teşekkürler!",
    manage: "Aboneliği yönet",
    giftActive: (d: string) => `Hediye Kaydırak Plus'ın ${d} tarihine kadar açık.`,
    trialActive: (d: string) => `Ücretsiz Plus denemen ${d} tarihine kadar açık.`,
    giftActiveNote: "Süre bitince kendiliğinden kapanır, senden ücret alınmaz. Aşağıdan bir plan alırsan o plan hemen başlar.",
    giftAfterTrial: (n: number) => `${n} günlük denemen bitince başlar.`,
    giftTitle: "İlk 100 kişiye 1 ay hediye",
    giftText: (n: number) => `Ücretsiz hesap aç, 1 ay Plus'ı dene. Kart gerekmez, süre bitince kendiliğinden kapanır. Kişi başı bir kez; ${GIFT_PEOPLE} kişiden ${n} yer kaldı.`,
    giftCta: "Hesap aç, hediyeni al",
    legal: "Abonelikler Google Play hesabından ücretlendirilir ve iptal edilene kadar her dönem yenilenir. İstediğin zaman Google Play > Abonelikler'den iptal edebilirsin. Ömür Boyu tek seferlik bir ödemedir ve yenilenmez."
  },
  en: {
    title: "Kaydırak Plus",
    lead: "Choose more easily and decide together with friends.",
    perks: [
      "No ad cards: swipe dishes without ads",
      "Undo: bring back a dish you swiped by mistake",
      "Group Table: you open the table, friends join free from their own phones, and you find the shared favourite",
      "You support Kaydırak's development"
    ],
    names: { aylik: "Monthly", uc_aylik: "3 Months", yillik: "Yearly", omur_boyu: "Lifetime" } as Record<PlusPlanId, string>,
    periods: { aylik: "/ month", uc_aylik: "/ 3 months", yillik: "/ year", omur_boyu: "one payment" } as Record<PlusPlanId, string>,
    perMonthNote: (p: string) => `${p} a month`,
    save: (n: number) => `Save ${n}%`,
    best: "Best value",
    forever: "Pay once, keep it forever",
    cta: "Continue",
    loading: "Loading prices…",
    noPlans: "Kaydırak Plus cannot be bought right now. Try again a bit later.",
    webOnly: "Kaydırak Plus can be bought in the Android app on Google Play.",
    restore: "Restore purchases",
    restored: "Kaydırak Plus restored.",
    nothing: "No Kaydırak Plus found on this Google account.",
    failed: "The purchase was not completed.",
    active: "You are a Kaydırak Plus member. Thank you!",
    manage: "Manage subscription",
    giftActive: (d: string) => `Your free Kaydırak Plus is on until ${d}.`,
    trialActive: (d: string) => `Your free Plus trial is on until ${d}.`,
    giftActiveNote: "It ends by itself and you are not charged. If you buy a plan below, it starts right away.",
    giftAfterTrial: (n: number) => `It starts when your ${n}-day trial ends.`,
    giftTitle: "1 month free for the first 100 people",
    giftText: (n: number) => `Create a free account and try Plus for 1 month. No card needed; it ends by itself. Once per person; ${n} of ${GIFT_PEOPLE} places left.`,
    giftCta: "Create account, get the gift",
    legal: "Subscriptions are charged to your Google Play account and renew every period until cancelled. Cancel any time in Google Play > Subscriptions. Lifetime is a one-time payment and does not renew."
  }
};

const PlusSheet: React.FC<PlusSheetProps> = ({ language, isPlus, gift, trial, giftLeft, onSignUp, onPlusChange, onClose }) => {
  const t = TEXT[language];
  const supported = plusSupported();
  const [plans, setPlans] = useState<PlusPlan[] | null>(null);
  const [chosen, setChosen] = useState<PlusPlanId>("yillik");
  const locale = language === "tr" ? "tr-TR" : "en-US";
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!supported || isPlus) return;
    let cancelled = false;
    loadPlusPlans()
      .then((p) => {
        if (cancelled) return;
        setPlans(p);
        // Keep "Yearly" selected when Play has it, otherwise the first plan.
        if (p.length && !p.some((x) => x.planId === "yillik")) setChosen(p[0].planId);
      })
      .catch(() => !cancelled && setPlans([]));
    return () => {
      cancelled = true;
    };
  }, [supported, isPlus]);

  const buy = async (plan: PlusPlan) => {
    setBusy(true);
    setNote(null);
    try {
      const on = await buyPlus(plan);
      onPlusChange(on);
      if (!on) setNote(t.failed);
    } catch {
      // includes the user closing Google Play's sheet
      setNote(t.failed);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    setNote(null);
    const on = await restorePlus();
    onPlusChange(on);
    setNote(on ? t.restored : t.nothing);
    setBusy(false);
  };

  return (
    <>
      <div className="bottom-sheet-backdrop plus-backdrop" onClick={onClose} />
      <div className="bottom-sheet plus-sheet" role="dialog" aria-modal="true" aria-label={t.title}>
        <div className="bottom-sheet-handle" onClick={onClose} />
        <div className="bottom-sheet-header">
          <h3 className="bottom-sheet-title plus-title">
            <Crown size={22} /> {t.title}
          </h3>
          <button className="close-btn" onClick={onClose} aria-label={language === "tr" ? "Kapat" : "Close"}>
            <X size={20} />
          </button>
        </div>

        <p className="plus-lead">{t.lead}</p>
        <ul className="plus-perks">
          {t.perks.map((perk) => (
            <li key={perk}>
              <Check size={16} /> {perk}
            </li>
          ))}
        </ul>

        {(gift ?? trial) && !isPlus && (
          <p className="plus-active">
            {gift ? t.giftActive(giftEndText(gift, language)) : trial && t.trialActive(giftEndText(trial, language))} <span className="plus-active-note">{t.giftActiveNote}</span>
          </p>
        )}

        {!gift && !isPlus && giftLeft > 0 && (
          <div className="gift-card">
            <strong>
              <Gift size={20} /> {t.giftTitle}
            </strong>
            <p>
              {t.giftText(giftLeft)} {trial && t.giftAfterTrial(trial.days)}
            </p>
            <button onClick={onSignUp}>{t.giftCta}</button>
          </div>
        )}

        {!supported && <p className="plus-note">{t.webOnly}</p>}

        {supported && isPlus && (
          <>
            <p className="plus-active">{t.active}</p>
            <button className="plus-secondary" onClick={() => managePlus().catch(() => undefined)}>
              {t.manage}
            </button>
          </>
        )}

        {supported && !isPlus && (
          <>
            {plans === null && <p className="plus-note">{t.loading}</p>}
            {plans !== null && plans.length === 0 && <p className="plus-note">{t.noPlans}</p>}
            <div className="plus-plans" role="radiogroup" aria-label={t.title}>
              {plans?.map((plan) => {
                const monthly = plans.find((x) => x.planId === "aylik");
                const save = savingsPercent(plan, monthly);
                const perMonth = perMonthPrice(plan, locale);
                const selected = plan.planId === chosen;
                // "Best value" only when yearly really is cheaper than paying monthly.
                const best = plan.planId === "yillik" && save !== null;
                return (
                  <button
                    key={plan.planId}
                    role="radio"
                    aria-checked={selected}
                    className={`plus-plan${selected ? " selected" : ""}${plan.planId === "omur_boyu" ? " lifetime" : ""}`}
                    disabled={busy}
                    onClick={() => setChosen(plan.planId)}
                  >
                    {best && <span className="plus-plan-badge">{t.best}</span>}
                    {save !== null && !best && <span className="plus-plan-badge soft">{t.save(save)}</span>}
                    <span className="plus-plan-name">{t.names[plan.planId]}</span>
                    <span className="plus-plan-price">{plan.price}</span>
                    <span className="plus-plan-period">{t.periods[plan.planId]}</span>
                    <span className="plus-plan-sub">
                      {plan.planId === "omur_boyu"
                        ? t.forever
                        : perMonth
                          ? `${t.perMonthNote(perMonth)}${best ? ` · ${t.save(save)}` : ""}`
                          : "\u00a0"}
                    </span>
                  </button>
                );
              })}
            </div>
            {plans && plans.length > 0 && (
              <button
                className="plus-cta"
                disabled={busy}
                onClick={() => {
                  const plan = plans.find((x) => x.planId === chosen);
                  if (plan) buy(plan);
                }}
              >
                {t.cta}
              </button>
            )}
            <button className="plus-secondary" disabled={busy} onClick={restore}>
              {t.restore}
            </button>
          </>
        )}

        {note && <p className="plus-note" role="status">{note}</p>}
        {supported && <p className="plus-legal">{t.legal}</p>}
      </div>
    </>
  );
};

export default PlusSheet;
