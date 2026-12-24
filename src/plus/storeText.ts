// ==========================================
// Store names in the Plus and account texts: "Google Play" on Android, "App Store" on iPhone.
// Pure (the platform is passed in), so it can be unit tested.
// ==========================================
export type StorePlatform = "android" | "ios" | "web";

// Apple's standard licence (Terms of Use) and Kaydırak's privacy policy. Apple wants both
// linked next to the subscription prices (App Review Guideline 3.1.2).
export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
export const PRIVACY_URL = "https://mstfgkts5.github.io/SweepEat/gizlilik.html";

export interface StoreText {
  webOnly: string; // the web version cannot sell Plus
  nothing: string; // restore found nothing
  legal: string; // under the plans
  cancelNote: string; // account deletion does not cancel the subscription
  terms: string | null; // link texts, iPhone only
  privacy: string | null;
}

export const storeText = (platform: StorePlatform, language: "tr" | "en"): StoreText => {
  const ios = platform === "ios";
  if (language === "tr")
    return {
      webOnly: "Kaydırak Plus, Android (Google Play) ve iPhone (App Store) uygulamalarından satın alınabilir.",
      nothing: ios ? "Bu Apple kimliğinde Kaydırak Plus bulunamadı." : "Bu Google hesabında Kaydırak Plus bulunamadı.",
      legal: ios
        ? "Ödeme, satın almayı onayladığında Apple kimliğinden alınır. Abonelik, dönem bitmeden en az 24 saat önce kapatılmazsa aynı süre ve fiyatla kendiliğinden yenilenir. Aboneliği Ayarlar > Apple Kimliği > Abonelikler'den yönetebilir ya da iptal edebilirsin. Ömür Boyu tek seferlik bir ödemedir ve yenilenmez."
        : "Abonelikler Google Play hesabından ücretlendirilir ve iptal edilene kadar her dönem yenilenir. İstediğin zaman Google Play > Abonelikler'den iptal edebilirsin. Ömür Boyu tek seferlik bir ödemedir ve yenilenmez.",
      cancelNote: ios
        ? "Kaydırak Plus aboneliğin varsa onu ayrıca iPhone'da Ayarlar > Apple Kimliği > Abonelikler'den iptal etmelisin."
        : "Kaydırak Plus aboneliğin varsa onu ayrıca Google Play > Abonelikler'den iptal etmelisin.",
      terms: ios ? "Kullanım Koşulları" : null,
      privacy: ios ? "Gizlilik Politikası" : null
    };
  return {
    webOnly: "Kaydırak Plus can be bought in the Android app (Google Play) and the iPhone app (App Store).",
    nothing: ios ? "No Kaydırak Plus found on this Apple ID." : "No Kaydırak Plus found on this Google account.",
    legal: ios
      ? "Payment is charged to your Apple ID when you confirm the purchase. A subscription renews automatically for the same period and price unless it is turned off at least 24 hours before the period ends. Manage or cancel it in Settings > Apple ID > Subscriptions. Lifetime is a one-time payment and does not renew."
      : "Subscriptions are charged to your Google Play account and renew every period until cancelled. Cancel any time in Google Play > Subscriptions. Lifetime is a one-time payment and does not renew.",
    cancelNote: ios
      ? "If you have Kaydırak Plus, cancel it separately on your iPhone in Settings > Apple ID > Subscriptions."
      : "If you have Kaydırak Plus, cancel it separately in Google Play > Subscriptions.",
    terms: ios ? "Terms of Use" : null,
    privacy: ios ? "Privacy Policy" : null
  };
};
