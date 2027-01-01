import AccountSection from "./AccountSection";
import { initialsOf } from "../account/initials";
import React, { useState, useMemo, useEffect } from "react";
import { Gift, Trash2, Trophy, ArrowRight, User, Settings, Check, Sparkles, Navigation, RefreshCw, Award, Leaf, Dumbbell, Utensils, MapPin, Star, Landmark, BookOpen, ChevronRight, Crown, Hourglass, Bell, Shield, Users, ChefHat } from "lucide-react";
import { PERSONAS, type MenuItem, type Persona } from "../data/mockFood";
import { translations } from "../data/translations";
import confetti from "canvas-confetti";
import { RATING_CHECKED_AT } from "../data/verifiedRestaurants";
import { generateTopRestaurants, DISH_PLACES_CHECKED_AT } from "../data/restaurantMatch";
import { buildRound, roundKind, roundCount } from "../data/bracket";
import SlideCelebration from "./SlideCelebration";
import { prefersReducedMotion, PICK_SLIDE_MS } from "../data/motion";
import { restaurantCityFor, hasRestaurantData } from "../data/provinces";
import { hasRequestedCity, requestCity } from "../data/cityRequest";
import { restaurantLookupNames, dishKeyOf, filterByCourse } from "../data/allFood";
import type { Course } from "../data/allFood";
import CourseToggle from "./CourseToggle";
import { adPrivacyOptionsNeeded, showAdPrivacyOptions } from "../ads/ads";
import { WEB_APP_URL } from "../account/account";
import { logEvent } from "../analytics/events";

// Every Maps button (directions or search) counts as a "directions" event.
const openMaps = (url: string, target: string) => {
  logEvent("directions");
  window.open(url, target);
};
import Recommendations from "./Recommendations";

// ==========================================
// LIKED ITEMS SCREEN
// ==========================================
interface LikedScreenProps {
  likedPool: MenuItem[];
  course: Course;
  onChangeCourse: (course: Course) => void;
  recommendations: MenuItem[];
  recoSubtitle: string;
  onOpenItem: (item: MenuItem) => void;
  onRemove: (item: MenuItem) => void;
  onStartTournament: () => void;
  language: "tr" | "en";
}

export const LikedScreen: React.FC<LikedScreenProps> = ({
  likedPool,
  course,
  onChangeCourse,
  recommendations,
  recoSubtitle,
  onOpenItem,
  onRemove,
  onStartTournament,
  language
}) => {
  const t = translations[language];
  const shownLiked = filterByCourse(likedPool, course);
  const minRequired = 4;
  const progressPercent = Math.min((likedPool.length / minRequired) * 100, 100);

  return (
    <div className="liked-screen">
      <h2 className="liked-header">{t.likedHeader}</h2>
      <p className="liked-subtitle">{t.likedSubtitle}</p>

      {/* Personal recommendations (last 5 selections) */}
      <Recommendations items={recommendations} subtitle={recoSubtitle} language={language} onOpen={onOpenItem} />

      {/* Tournament Promo */}
      <div className="tournament-promo-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <span className="promo-title">{t.likedPromoTitle}</span>
          <Trophy size={22} />
        </div>
        <p className="promo-text">{t.likedPromoText}</p>

        {likedPool.length >= minRequired ? (
          <button className="promo-btn" onClick={onStartTournament} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {t.likedStartBtn} <ArrowRight size={16} />
          </button>
        ) : (
          <div style={{ width: "100%", marginTop: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px", fontWeight: "bold" }}>
              <span>{t.likedPoolStatus} ({likedPool.length}/{minRequired})</span>
              <span>{t.likedRequiredText}</span>
            </div>
            <div style={{ width: "100%", height: "6px", backgroundColor: "rgba(255,255,255,0.25)", borderRadius: "3px", overflow: "hidden" }}>
              <div style={{ width: `${progressPercent}%`, height: "100%", backgroundColor: "#ffffff", borderRadius: "3px", transition: "width 0.3s" }} />
            </div>
          </div>
        )}
      </div>

      {/* List */}
      <span className="section-label">
        {t.likedPoolLabel.replace("{count}", likedPool.length.toString())}
      </span>

      {likedPool.length > 0 && (
        <CourseToggle
          course={course}
          onChange={onChangeCourse}
          counts={{ main: filterByCourse(likedPool, "main").length, dessert: filterByCourse(likedPool, "dessert").length }}
          language={language}
        />
      )}

      {likedPool.length === 0 ? (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", color: "var(--text-light)", gap: "12px", minHeight: "200px" }}>
          <Trophy size={40} strokeWidth={1.5} style={{ color: "var(--border-color)" }} />
          <span style={{ fontSize: "13px" }}>{t.likedEmptyText}</span>
        </div>
      ) : shownLiked.length === 0 ? (
        <p className="course-empty">{course === "dessert" ? t.courseDessertEmpty : t.likedEmptyText}</p>
      ) : (
        <div className="liked-grid">
          {shownLiked.map((item) => (
            <div
              key={item.id}
              className="liked-card-item"
              role="button"
              tabIndex={0}
              onClick={() => onOpenItem(item)}
              onKeyDown={(e) => { if (e.key === "Enter") onOpenItem(item); }}
            >
              <img src={item.imageUrl} alt={language === "tr" ? item.nameTr : item.nameEn} className="liked-card-img" />
              <div className="liked-card-info">
                <span className="liked-card-name">{language === "tr" ? item.nameTr : item.nameEn}</span>
              </div>
              <button className="liked-card-remove" aria-label={language === "tr" ? "Listeden çıkar" : "Remove"} onClick={(e) => { e.stopPropagation(); onRemove(item); }}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==========================================
// PROFILE / SETTINGS SCREEN
// ==========================================
interface ProfileScreenProps {
  activePersona: Persona;
  onChangePersona: (persona: Persona) => void;
  language: "tr" | "en";
  setLanguage: (lang: "tr" | "en") => void;
  onShowGuide?: () => void;
  isPlus?: boolean;
  onOpenPlus?: () => void;
  onOpenInvite?: () => void;
  onOpenGroup?: () => void;
  giftOffer?: boolean;
  trialDaysLeft?: number | null; // the free first week is running
  account?: { name: string; email: string } | null;
  onSignIn?: () => void;
  onSignUp?: () => void;
  onSignOut?: () => Promise<void> | void;
  onDeleteAccount?: () => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  activePersona,
  onChangePersona,
  language,
  setLanguage,
  onShowGuide,
  isPlus = false,
  onOpenPlus,
  onOpenInvite,
  onOpenGroup,
  giftOffer = false,
  trialDaysLeft = null,
  account = null,
  onSignIn,
  onSignUp,
  onSignOut,
  onDeleteAccount
}) => {
  const t = translations[language];
  // Ad choices row only where Google requires one (e.g. the EU).
  const [adChoices, setAdChoices] = useState(false);
  useEffect(() => {
    let live = true;
    adPrivacyOptionsNeeded().then((need) => { if (live) setAdChoices(need); });
    return () => { live = false; };
  }, []);

  const getPersonaDesc = (persona: string) => {
    switch (persona) {
      case "fit":
        return t.profileFitDesc;
      case "everyday":
        return t.profileEverydayDesc;
      case "vegan":
        return t.profileVeganDesc;
      case "tourist":
        return t.profileTouristDesc;
      default:
        return "";
    }
  };

  const getPersonaTitle = (persona: string) => {
    switch (persona) {
      case "fit":
        return t.profileFitTitle;
      case "everyday":
        return t.profileEverydayTitle;
      case "vegan":
        return t.profileVeganTitle;
      case "tourist":
        return t.profileTouristTitle;
      default:
        return "";
    }
  };

  const getPersonaIcon = (persona: string) => {
    switch (persona) {
      case "fit":
        return <Dumbbell size={18} />;
      case "everyday":
        return <Utensils size={18} />;
      case "vegan":
        return <Leaf size={18} />;
      case "tourist":
        return <Landmark size={18} />;
      default:
        return <User size={18} />;
    }
  };

  return (
    <div className="profile-screen">
      <div className="profile-avatar-row">
        <div className="profile-avatar">{initialsOf(account?.name)}</div>
        <h3 className="profile-name">{account?.name || t.profileHeader}</h3>
      </div>

      {/* No "Aktif Yapay Zeka Modu" heading (removed 25 Dec 2026): the cards speak for themselves. */}
      <div className="setting-card">
        {PERSONAS.map((persona) => (
          <div
            key={persona}
            className={`setting-row`}
            style={{
              padding: "8px 0",
              cursor: "pointer",
              borderBottom: persona !== PERSONAS[PERSONAS.length - 1] || onOpenGroup ? "1px solid #f3f4f6" : "none"
            }}
            onClick={() => onChangePersona(persona)}
          >
            <div className="setting-info">
              <div
                className="setting-icon"
                style={{
                  color: activePersona === persona ? "var(--emerald-green)" : "var(--text-secondary)",
                  backgroundColor: activePersona === persona ? "var(--emerald-green-light)" : "#f3f4f6"
                }}
              >
                {getPersonaIcon(persona)}
              </div>
              <div>
                <span className="setting-title" style={{ color: activePersona === persona ? "var(--emerald-green)" : "var(--text-primary)", display: "block" }}>
                  {getPersonaTitle(persona)}
                </span>
                <span className="setting-desc" style={{ fontSize: "11px" }}>{getPersonaDesc(persona)}</span>
              </div>
            </div>
            {activePersona === persona && <Check size={18} style={{ color: "var(--emerald-green)" }} />}
          </div>
        ))}
        {/* Group Table sits with the modes: another way of choosing, not a setting. */}
        {onOpenGroup && (
          <div className="setting-row" style={{ padding: "8px 0", cursor: "pointer" }} onClick={onOpenGroup}>
            <div className="setting-info">
              <div className="setting-icon" style={{ color: "var(--navy)", backgroundColor: "#E3E8F0" }}>
                <Users size={18} />
              </div>
              <div>
                <span className="setting-title" style={{ color: "var(--text-primary)", display: "block" }}>
                  {language === "tr" ? "Grup Masası" : "Group Table"}
                </span>
                <span className="setting-desc" style={{ fontSize: "11px" }}>
                  {language === "tr"
                    ? "Arkadaşlarınla aynı yemekleri kendi telefonunuzdan kaydırın, ortak favoriyi birlikte seçin."
                    : "Swipe the same dishes with friends on your own phones and pick the shared favourite together."}
                </span>
              </div>
            </div>
            <ChevronRight size={18} color="var(--text-light)" />
          </div>
        )}
      </div>

      {/* SETTINGS SECTION */}
      <span className="section-label">{t.profileSettingsHeader}</span>
      <div className="setting-card">
        <div className="setting-row" style={{ padding: "8px 0", borderBottom: "none" }}>
          <div className="setting-info">
            <div className="setting-icon" style={{ color: "var(--accent-text)", backgroundColor: "var(--accent-orange-light)" }}>
              <Settings size={18} />
            </div>
            <div>
              <span className="setting-title" style={{ display: "block" }}>{t.profileLanguageLabel}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "6px", backgroundColor: "#f3f4f6", padding: "4px", borderRadius: "20px" }}>
            <button 
              onClick={() => setLanguage("tr")}
              style={{
                border: "none",
                padding: "4px 12px",
                borderRadius: "16px",
                fontSize: "12px",
                fontWeight: language === "tr" ? "bold" : "normal",
                color: language === "tr" ? "#ffffff" : "var(--text-secondary)",
                backgroundColor: language === "tr" ? "var(--navy)" : "transparent",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              TR
            </button>
            <button 
              onClick={() => setLanguage("en")}
              style={{
                border: "none",
                padding: "4px 12px",
                borderRadius: "16px",
                fontSize: "12px",
                fontWeight: language === "en" ? "bold" : "normal",
                color: language === "en" ? "#ffffff" : "var(--text-secondary)",
                backgroundColor: language === "en" ? "var(--navy)" : "transparent",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              EN
            </button>
          </div>
        </div>
      </div>
      {onSignIn && onSignUp && onSignOut && onDeleteAccount && (
        <AccountSection
          language={language}
          account={account}
          onSignIn={onSignIn}
          onSignUp={onSignUp}
          onSignOut={onSignOut}
          onDeleteAccount={onDeleteAccount}
        />
      )}
      {onOpenPlus && (
        <button className="setting-card guide-link" onClick={onOpenPlus}>
          <span className="setting-info">
            <span className="setting-icon" style={{ color: "#B7791F", backgroundColor: "#FDF3D7" }}>
              <Crown size={18} />
            </span>
            <span className="setting-title">
              {trialDaysLeft !== null
                ? (language === "tr" ? `Ücretsiz Plus denemesi: ${trialDaysLeft} gün kaldı` : `Free Plus trial: ${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"} left`)
                : isPlus
                ? (language === "tr" ? "Kaydırak Plus üyesisin" : "You are a Kaydırak Plus member")
                : giftOffer
                  ? (language === "tr" ? "Kaydırak Plus: ilk 100 kişiye 1 ay hediye" : "Kaydırak Plus: 1 month free for the first 100")
                  : (language === "tr" ? "Kaydırak Plus: reklamsız kaydır" : "Kaydırak Plus: swipe with no ads")}
            </span>
          </span>
          <ChevronRight size={18} color="var(--text-light)" />
        </button>
      )}
      {onOpenInvite && (
        <button className="setting-card guide-link" onClick={onOpenInvite}>
          <span className="setting-info">
            <span className="setting-icon" style={{ color: "#B7791F", backgroundColor: "#FDF3D7" }}>
              <Gift size={18} />
            </span>
            <span className="setting-title">{language === "tr" ? "Arkadaşını davet et, 1 ay Plus kazan" : "Invite a friend, get 1 month of Plus"}</span>
          </span>
          <ChevronRight size={18} color="var(--text-light)" />
        </button>
      )}
      {onShowGuide && (
        <button className="setting-card guide-link" onClick={onShowGuide}>
          <span className="setting-info">
            <span className="setting-icon" style={{ color: "var(--emerald-green)", backgroundColor: "var(--emerald-green-light)" }}>
              <BookOpen size={18} />
            </span>
            <span className="setting-title">{language === "tr" ? "Kullanım rehberini göster" : "Show the how-to guide"}</span>
          </span>
          <ChevronRight size={18} color="var(--text-light)" />
        </button>
      )}

      <a className="setting-card guide-link" href={`${WEB_APP_URL}gizlilik.html`} target="_blank" rel="noopener noreferrer">
        <span className="setting-info">
          <span className="setting-icon" style={{ color: "var(--text-secondary)", backgroundColor: "var(--bg-light, #EEF1F5)" }}>
            <Shield size={18} />
          </span>
          <span className="setting-title">{language === "tr" ? "Gizlilik politikası" : "Privacy policy"}</span>
        </span>
        <ChevronRight size={18} color="var(--text-light)" />
      </a>
      <a className="setting-card guide-link" href={`${WEB_APP_URL}kvkk.html`} target="_blank" rel="noopener noreferrer">
        <span className="setting-info">
          <span className="setting-icon" style={{ color: "var(--text-secondary)", backgroundColor: "var(--bg-light, #EEF1F5)" }}>
            <Shield size={18} />
          </span>
          <span className="setting-title">{language === "tr" ? "KVKK aydınlatma metni" : "Privacy notice (KVKK)"}</span>
        </span>
        <ChevronRight size={18} color="var(--text-light)" />
      </a>
      {adChoices && (
        <button className="setting-card guide-link" onClick={() => void showAdPrivacyOptions()}>
          <span className="setting-info">
            <span className="setting-icon" style={{ color: "var(--text-secondary)", backgroundColor: "var(--bg-light, #EEF1F5)" }}>
              <Shield size={18} />
            </span>
            <span className="setting-title">{language === "tr" ? "Reklam gizlilik seçenekleri" : "Ad privacy choices"}</span>
          </span>
          <ChevronRight size={18} color="var(--text-light)" />
        </button>
      )}

      <span className="section-label">{t.profileAppInfoLabel}</span>
      <div className="setting-card" style={{ gap: "16px" }}>
        <div className="setting-row" style={{ borderBottom: "none" }}>
          <span className="setting-title" style={{ fontWeight: 500 }}>{t.profileVersionLabel}</span>
          <span style={{ fontSize: "14px", color: "var(--text-secondary)" }}>v1.4.11</span>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOURNAMENT / DUELLO STAGE SCREEN
// ==========================================
interface TournamentScreenProps {
  likedPool: MenuItem[];
  onFinish: (champion: MenuItem) => void;
  onCancel: () => void;
  language: "tr" | "en";
}

export const TournamentScreen: React.FC<TournamentScreenProps> = ({
  likedPool,
  onFinish,
  onCancel,
  language
}) => {
  const t = translations[language];
  // Every liked dish plays (see data/bracket.ts): pairs, plus one three-way duel when the count is odd.
  const [roundItems, setRoundItems] = useState<MenuItem[]>(() => likedPool.slice());
  const [nextRoundWinners, setNextRoundWinners] = useState<MenuItem[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  // Kaydırak animation: the picked card slides away; the champion gets the full slide.
  const [picked, setPicked] = useState<MenuItem | null>(null);
  const [champion, setChampion] = useState<MenuItem | null>(null);

  const matches = buildRound(roundItems);
  const currentMatch = matches[currentMatchIndex] ?? [];

  const getRoundLabel = () => {
    const kind = roundKind(matches.length);
    if (kind === "final") return t.tourRoundFinal;
    if (kind === "semi") return t.tourRoundSemi;
    if (kind === "quarter") return t.tourRoundQuarter;
    return t.tourRoundN.replace("{n}", String(roundCount(likedPool.length) - roundCount(roundItems.length) + 1));
  };

  const finishWithChampion = (winner: MenuItem) => {
    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.45 },
      colors: ["#2A9D8F", "#E9C46A", "#E63946", "#1D2D44"]
    });
    onFinish(winner);
  };

  const advance = (winner: MenuItem) => {
    const updatedWinners = [...nextRoundWinners, winner];
    if (currentMatchIndex + 1 < matches.length) {
      setNextRoundWinners(updatedWinners);
      setCurrentMatchIndex((prev) => prev + 1);
    } else if (updatedWinners.length === 1) {
      // Champion decided: the full slide animation, then the winner screen.
      if (prefersReducedMotion()) finishWithChampion(winner);
      else setChampion(winner);
    } else {
      setRoundItems(updatedWinners);
      setNextRoundWinners([]);
      setCurrentMatchIndex(0);
    }
  };

  const handleSelectWinner = (winner: MenuItem) => {
    if (picked || champion) return; // no double picks while animating
    const isFinalPick = currentMatchIndex + 1 >= matches.length && nextRoundWinners.length === 0;
    if (prefersReducedMotion() || isFinalPick) {
      advance(winner);
      return;
    }
    setPicked(winner);
    setTimeout(() => {
      setPicked(null);
      advance(winner);
    }, PICK_SLIDE_MS);
  };

  if (champion) {
    return <SlideCelebration item={champion} language={language} onLanded={() => finishWithChampion(champion)} />;
  }

  if (currentMatch.length < 2) return null;

  const isTriple = currentMatch.length === 3;

  return (
    <div className="tournament-screen">
      <div className="tournament-title-row">
        <span className="tournament-round-badge">{getRoundLabel()}</span>
        <h2 className="tournament-heading">{t.tourHeader}</h2>
        <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
          {isTriple ? t.tourSubTriple : t.tourSub}
        </span>
      </div>

      <div className={`tournament-vs-container ${isTriple ? "triple" : ""}`} key={`${roundItems.length}-${currentMatchIndex}`}>
        {currentMatch.map((item, i) => (
          <React.Fragment key={item.id}>
            {i > 0 && <div className="tournament-vs-circle">VS</div>}
            <div
              className={`duel-card ${picked ? (picked.id === item.id ? "slide-picked" : "slide-dropped") : ""}`}
              onClick={() => handleSelectWinner(item)}
            >
              <img src={item.imageUrl} alt={language === "tr" ? item.nameTr : item.nameEn} className="duel-card-img" />
              <div className="duel-card-info">
                <span className="duel-card-name">{language === "tr" ? item.nameTr : item.nameEn}</span>
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>

      <button className="secondary-btn" onClick={onCancel} style={{ width: "100%", padding: "10px 0" }}>
        {t.tourCancel}
      </button>
    </div>
  );
};

// ==========================================
// TOURNAMENT CHAMPION WINNER SCREEN
// ==========================================
interface WinnerScreenProps {
  champion: MenuItem;
  commentary: string;
  onRestart: () => void;
  language: "tr" | "en";
  userCity: string;
  // Heading over the dish (default: arena champion).
  label?: string;
  // Gündelik: the phone's position, to list the closest restaurants first.
  near?: { lat: number; lon: number } | null;
}

export const WinnerScreen: React.FC<WinnerScreenProps> = ({
  champion,
  commentary,
  onRestart,
  language,
  userCity,
  label,
  near = null
}) => {
  const t = translations[language];
  const [activeTabSection, setActiveTabSection] = useState<"commentary" | "restaurants">("commentary");

  // Local data only: no network, no API key.
  const restaurants = useMemo(
    // Look up with the dish's original name: the curated restaurant lists are keyed by it.
    () =>
      generateTopRestaurants(
        { key: dishKeyOf(champion), names: restaurantLookupNames(champion), nameEn: champion.nameEn, dishType: champion.dishType, category: champion.category, isVegan: champion.isVegan },
        userCity,
        language,
        near
      ),
    [champion, userCity, language, near]
  );
  const showsNearby = restaurants.some((r) => r.distanceKm !== undefined);
  const isLoadingRestaurants = false;
  // Provinces without restaurant data use the nearest city that has it.
  const restaurantCity = restaurantCityFor(userCity);
  // No list of our own for this province: say so first ("yakında"); the nearest city's
  // list is one tap away. Nearby (GPS) results are always real distances, so they stay.
  const cityCovered = hasRestaurantData(userCity) || showsNearby;
  const [showNearestList, setShowNearestList] = useState(false);
  const [cityRequest, setCityRequest] = useState<"idle" | "sending" | "sent" | "failed">(
    () => (hasRequestedCity(userCity) ? "sent" : "idle")
  );
  const sendCityRequest = async () => {
    setCityRequest("sending");
    setCityRequest((await requestCity(userCity)) ? "sent" : "failed");
  };
  const searchDishOnMaps = () => {
    const q = encodeURIComponent(`${champion.nameTr} ${userCity}`);
    openMaps(`https://www.google.com/maps/search/?api=1&query=${q}`, "_blank");
  };

  // There is no ordering integration: the main button gives honest directions to the
  // best restaurant (or a Maps search in a city we do not cover yet).
  const bestRestaurant = cityCovered ? restaurants[0] : undefined;
  const handleDirections = () => {
    if (!bestRestaurant) return searchDishOnMaps();
    const place = [bestRestaurant.name, bestRestaurant.address || bestRestaurant.area, restaurantCity].filter(Boolean).join(" ");
    openMaps(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`, "_blank");
  };

  return (
    <div className="winner-screen">
      <div className="winner-crown">
        <Award size={36} />
      </div>
      <span className="winner-subtitle">{label ?? t.winnerLabel}</span>
      <h2 className="winner-title">{language === "tr" ? champion.nameTr : champion.nameEn}</h2>

      <img src={champion.imageUrl} alt={language === "tr" ? champion.nameTr : champion.nameEn} className="winner-image" />

      {/* TABS SELECTOR */}
      <div className="winner-tabs-container">
        <button
          className={`winner-tab-btn ${activeTabSection === "commentary" ? "active" : ""}`}
          onClick={() => setActiveTabSection("commentary")}
        >
          <Sparkles size={13} />
          <span>{t.winnerTabCommentary}</span>
        </button>
        <button
          className={`winner-tab-btn ${activeTabSection === "restaurants" ? "active" : ""}`}
          onClick={() => setActiveTabSection("restaurants")}
        >
          <Trophy size={13} />
          <span>
            {showsNearby
              ? (language === "tr" ? "Yakınındaki Restoranlar" : "Restaurants Near You")
              : cityCovered || showNearestList
                ? `${t.winnerTabRestaurants} (${restaurantCity})`
                : `${language === "tr" ? "Restoranlar" : "Restaurants"} (${userCity})`}
          </span>
        </button>
      </div>

      {/* TAB CONTENT */}
      {activeTabSection === "commentary" ? (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "12px", minHeight: "180px" }}>
          {/* AI Box */}
          <div className="winner-box" style={{ margin: 0 }}>
            <div className="winner-referee-title">
              <Sparkles size={14} />
              <span>{t.winnerAiRefLabel}</span>
            </div>
            <p className="winner-commentary">
              "{commentary}"
            </p>
          </div>

          {/* Sponsored discount section */}
          {champion.isSponsored && champion.sponsorDiscount && (
            <div className="coupon-dialog" style={{ width: "100%", margin: 0 }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--accent-text)", letterSpacing: "0.5px" }}>
                {t.winnerSponsorLabel}
              </div>
              <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                {t.winnerSponsorText.replace("{discount}", champion.sponsorDiscount.toString())}
              </p>
              <span className="coupon-code">{champion.sponsorCoupon}</span>
            </div>
          )}
        </div>
      ) : (
        <div className={`winner-restaurant-list ${!cityCovered && !showNearestList ? "is-soon" : ""}`}>
          {isLoadingRestaurants ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "150px", gap: "12px" }}>
              <RefreshCw size={24} className="spin-animation" style={{ color: "var(--emerald-green)" }} />
              <span style={{ fontSize: "13px", color: "var(--text-secondary)", fontWeight: 600 }}>
                {language === "tr" ? "Gerçek mekanlar sorgulanıyor..." : "Searching real places..."}
              </span>
            </div>
          ) : !cityCovered && !showNearestList ? (
            <div className="city-soon-card">
              <div className="city-soon-icon"><Hourglass size={22} /></div>
              <strong className="city-soon-title">
                {language === "tr" ? `${userCity} çok yakında` : `${userCity} is coming soon`}
              </strong>
              <p className="city-soon-text">
                {language === "tr"
                  ? `${userCity} için kendi restoran listemizi hazırlıyoruz. Şimdilik bu yemeği senin için Google Haritalar'da arayabiliriz.`
                  : `We are preparing our own restaurant list for ${userCity}. For now we can search this dish on Google Maps for you.`}
              </p>
              <button className="city-soon-primary" onClick={searchDishOnMaps}>
                <MapPin size={15} />
                <span>
                  {language === "tr"
                    ? `"${champion.nameTr} ${userCity}" ara`
                    : `Search "${champion.nameEn} ${userCity}"`}
                </span>
              </button>
              <button
                className="city-soon-secondary"
                onClick={sendCityRequest}
                disabled={cityRequest === "sending" || cityRequest === "sent"}
              >
                {cityRequest === "sent" ? <Check size={15} /> : <Bell size={15} />}
                <span>
                  {cityRequest === "sent"
                    ? language === "tr" ? `${userCity} isteğin alındı, teşekkürler!` : `Request for ${userCity} received, thanks!`
                    : cityRequest === "failed"
                      ? language === "tr" ? "Gönderilemedi, tekrar dene" : "Could not send, try again"
                      : language === "tr" ? `${userCity} gelsin diye oy ver` : `Vote for ${userCity}`}
                </span>
              </button>
              {restaurants.length > 0 && restaurantCity !== userCity && (
                <button className="city-soon-link" onClick={() => setShowNearestList(true)}>
                  {language === "tr"
                    ? `En yakın şehir ${restaurantCity} listesini göster`
                    : `Show the list for the nearest city, ${restaurantCity}`}
                </button>
              )}
            </div>
          ) : restaurants.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", padding: "16px 0" }}>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", textAlign: "center" }}>
                {language === "tr"
                  ? `${restaurantCity} listemizde "${champion.nameTr}" için uygun bir yer yok. Uymayan bir yer göstermek yerine haritada aramanı öneririz.`
                  : `No place in our ${restaurantCity} list fits "${champion.nameEn}". Rather than show one that doesn't fit, we suggest searching the map.`}
              </p>
              <button
                className="restaurant-maps-btn"
                onClick={() => {
                  const q = encodeURIComponent(`${champion.nameTr} ${userCity}`);
                  openMaps(`https://www.google.com/maps/search/?api=1&query=${q}`, "_blank");
                }}
              >
                <MapPin size={11} />
                <span>{language === "tr" ? "Google Haritalar'da ara" : "Search on Google Maps"}</span>
              </button>
            </div>
          ) : (
            <>
            {restaurantCity !== userCity && (
              <span className="restaurant-source-note restaurant-city-note">
                {language === "tr"
                  ? `${userCity} için henüz restoran verimiz yok; en yakın şehir ${restaurantCity} gösteriliyor.`
                  : `No restaurant data for ${userCity} yet; showing the nearest city, ${restaurantCity}.`}
              </span>
            )}
            <span className="restaurant-source-note">
              {language === "tr"
                ? `Menüsünde bu yemek olan gerçek mekanlar (${DISH_PLACES_CHECKED_AT} kontrolü: restoran menüleri ve yayımlanmış rehberler). Yıldızlar: Google puanı, ${RATING_CHECKED_AT} elle kontrol.`
                : `Real places with this dish on their menu (checked ${DISH_PLACES_CHECKED_AT}: restaurant menus and published guides). Stars: Google rating, checked by hand ${RATING_CHECKED_AT}.`}
            </span>
            {restaurants.map((rest, idx) => (
              <div key={rest.id} className="winner-restaurant-card">
                <div className="restaurant-rank-badge">#{idx + 1}</div>
                <div className="restaurant-info-box">
                  <span className="restaurant-name-text">{rest.name}</span>
                  <span className={`restaurant-match-chip ${rest.match}`}>
                    {rest.match === "dish"
                      ? language === "tr" ? "Menüsünde var" : "On its menu"
                      : language === "tr" ? "Bu tür yemekler yapar" : "Serves this kind of food"}
                  </span>
                  <div className="restaurant-meta-detail">
                    {rest.distanceKm !== undefined && (
                      <span className="restaurant-distance">
                        <MapPin size={11} />
                        {rest.distanceKm < 1
                          ? `${Math.max(50, Math.round(rest.distanceKm * 20) * 50)} m`
                          : `${rest.distanceKm.toLocaleString(language === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 })} km`}
                      </span>
                    )}
                    {rest.area && <span>{rest.area}</span>}
                    {rest.area && rest.rating !== null && <span>•</span>}
                    {rest.rating !== null ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "2px", color: "#E9C46A" }}>
                        <Star size={11} fill="#E9C46A" style={{ color: "#E9C46A" }} />
                        <span style={{ fontWeight: 700 }}>≈{rest.rating.toFixed(1)}</span>
                        <span style={{ fontSize: "10px", opacity: 0.7 }}>({(rest.reviewCount ?? 0).toLocaleString(language === "tr" ? "tr-TR" : "en-US")})</span>
                      </div>
                    ) : null}
                  </div>
                  {rest.address && <span className="restaurant-address">{rest.address}</span>}
                  {rest.comment && (
                    <p className="restaurant-review-comment" style={{
                      fontSize: "11px",
                      color: "var(--text-secondary)",
                      fontStyle: "italic",
                      marginTop: "4px",
                      lineHeight: "1.3",
                      borderLeft: "2px solid var(--accent-orange)",
                      paddingLeft: "6px",
                      marginLeft: "2px"
                    }}>
                      "{rest.comment}"
                    </p>
                  )}
                </div>
                <button
                  className="restaurant-maps-btn"
                  onClick={() => {
                    const query = encodeURIComponent(`${rest.name} ${rest.area} ${restaurantCity}`);
                    const url = rest.mapsUri || `https://www.google.com/maps/search/?api=1&query=${query}`;
                    openMaps(url, "_blank");
                  }}
                >
                  <MapPin size={11} />
                  <span>{t.winnerGoogleMapBtn}</span>
                </button>
              </div>
            ))}
            {/* We list only places that fit the dish, so a short list gets a way to find more. */}
            {restaurants.length < 5 && (
              <button className="restaurant-maps-btn" style={{ alignSelf: "center", marginTop: "8px" }} onClick={searchDishOnMaps}>
                <MapPin size={11} />
                <span>{language === "tr" ? "Haritada daha fazla yer ara" : "Find more places on the map"}</span>
              </button>
            )}
            </>
          )}
        </div>
      )}

      {/* Buttons */}
      <div className="order-btn-group" style={{ marginTop: "16px" }}>
        <button className="action-btn" onClick={handleDirections} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px" }}>
          <Navigation size={18} /> {bestRestaurant ? t.winnerOrderBtn : t.winnerSearchBtn}
        </button>
        {bestRestaurant && (
          <span className="order-btn-hint">
            {language === "tr" ? `${bestRestaurant.name} için yol tarifi açılır` : `Opens directions to ${bestRestaurant.name}`}
          </span>
        )}
        <HomeCookAsk dishKey={champion.id} language={language} />
        <button className="secondary-btn" onClick={onRestart} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px" }}>
          <RefreshCw size={16} /> {t.winnerReturnBtn}
        </button>
      </div>
    </div>
  );
};

// "Evde yap": recipes are not built yet. The button measures interest: a tap asks
// "Yakında, ister misin?" and the answer is logged (plan: build recipes only if
// more than 20% of deciders tap it).
const HomeCookAsk: React.FC<{ dishKey: string; language: "tr" | "en" }> = ({ dishKey, language }) => {
  const [step, setStep] = useState<"button" | "ask" | "thanks">("button");
  const tr = language === "tr";
  if (step === "button") {
    return (
      <button
        className="secondary-btn home-cook-btn"
        onClick={() => {
          logEvent("home_cook_tap", { dish: dishKey });
          setStep("ask");
        }}
      >
        <ChefHat size={16} /> {tr ? "Evde yap" : "Cook it at home"}
      </button>
    );
  }
  if (step === "ask") {
    return (
      <div className="home-cook-ask" role="group" aria-label={tr ? "Tarif özelliği" : "Recipe feature"}>
        <span>{tr ? "Tarifler yakında geliyor. İster misin?" : "Recipes are coming soon. Would you like them?"}</span>
        <div className="home-cook-answers">
          {[true, false].map((yes) => (
            <button
              key={String(yes)}
              className={yes ? "action-btn" : "secondary-btn"}
              onClick={() => {
                logEvent("home_cook_answer", { dish: dishKey, want: yes });
                setStep("thanks");
              }}
            >
              {yes ? (tr ? "Evet, isterim" : "Yes, please") : tr ? "Hayır" : "No"}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return <span className="order-btn-hint">{tr ? "Teşekkürler, not aldık." : "Thanks, noted."}</span>;
};

