// ==========================================
// Ads (Google AdMob), Android/iOS app only.
//
// An ad card shows up in the swipe deck every AD_EVERY dishes. The web version
// (GitHub Pages, the QR code at the stand) never shows ads: the native ad plugin
// does not work in a browser.
//
// Android uses Kaydırak's real AdMob IDs (the app ID is in
// android/app/src/main/res/values/strings.xml). iOS needs its own AdMob app and ad unit:
// the app ID goes in ios/App/App/Info.plist (GADApplicationIdentifier), the ad unit below.
// Until then iOS shows Google's test ads.
//
// iPhone: Apple's App Tracking Transparency question ("Allow Kaydırak to track your
// activity…?") is asked after Google's consent form and before AdMob starts. Without
// permission the ads are simply not personalised. Never tap your own real ads: register your phone as a test
// device in AdMob (Settings > Test devices) before trying the app.
// ==========================================
import { Capacitor } from "@capacitor/core";
import { plusFree } from "../plus/plus";

// One ad card after every this many swiped dishes.
export const AD_EVERY = 8;

// AdMob > Apps > Kaydırak > Ad units > Native advanced: "ca-app-pub-XXXXXXXX/YYYYYYYY".
// Empty = Google's test ad unit.
export const NATIVE_AD_UNIT_ID_ANDROID = "ca-app-pub-6638576001334957/8885497960";
export const NATIVE_AD_UNIT_ID_IOS = "";

export const AD_FEED_ID = "kaydirak-swipe";

export const nativeAdUnitId = (): string =>
  Capacitor.getPlatform() === "ios" ? NATIVE_AD_UNIT_ID_IOS : NATIVE_AD_UNIT_ID_ANDROID;

// Not on an iPhone that has Plus for free: that build has no ads and no tracking text in
// Info.plist, and asking Apple's tracking question without that text would close the app.
export const adsSupported = (): boolean => Capacitor.isNativePlatform() && !plusFree();

// Is an ad card due? `swipesSinceAd` = dishes swiped since the last ad card (or app start).
// Pure, so it can be unit tested.
export const adDue = (swipesSinceAd: number, every = AD_EVERY): boolean => every > 0 && swipesSinceAd >= every;

// Ask Apple's tracking question? Only on iPhone, and only while the user has not answered
// (Apple shows it once; after that only Settings can change it). Pure, so it can be unit tested.
export const shouldAskTracking = (platform: string, status: string | undefined): boolean =>
  platform === "ios" && status === "notDetermined";

let ready: Promise<boolean> | null = null;
// Google says users must be able to change their ad choices (EU and similar places).
let privacyOptionsRequired = false;

// Ask for privacy consent (Google's form, only where the law requires it, e.g. the EU),
// then start the AdMob SDK. Resolves false when ads cannot be shown; the app keeps working.
export const prepareAds = (): Promise<boolean> => {
  if (!adsSupported()) return Promise.resolve(false);
  if (ready) return ready;
  ready = (async () => {
    try {
      const { AdMob, AdmobConsentStatus } = await import("@capacitor-community/admob");
      let consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
        consent = await AdMob.showConsentForm();
      }
      privacyOptionsRequired = consent.privacyOptionsRequirementStatus === "REQUIRED";
      if (!consent.canRequestAds) return false;
      try {
        const { status } = await AdMob.trackingAuthorizationStatus();
        if (shouldAskTracking(Capacitor.getPlatform(), status)) await AdMob.requestTrackingAuthorization();
      } catch (err) {
        console.warn("İzleme izni sorulamadı", err); // ads still work, just not personalised
      }
      await AdMob.initialize();
      return true;
    } catch (err) {
      console.warn("Reklamlar başlatılamadı", err);
      ready = null; // try again next time
      return false;
    }
  })();
  return ready;
};

// Should Profile offer the ad choices screen? Only where Google says it is needed.
export const adPrivacyOptionsNeeded = async (): Promise<boolean> => {
  if (!adsSupported()) return false;
  await prepareAds();
  return privacyOptionsRequired;
};

// Privacy choices screen (Profile), for users who want to change their ad consent.
export const showAdPrivacyOptions = async (): Promise<void> => {
  if (!adsSupported()) return;
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.showPrivacyOptionsForm();
  } catch (err) {
    console.warn("Gizlilik seçenekleri açılamadı", err);
  }
};
