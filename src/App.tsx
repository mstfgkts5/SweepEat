import { useState, useEffect, useMemo, useRef } from "react";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { listenForEdgeSwipe } from "./nav/edgeSwipe";
import { initialsOf } from "./account/initials";
import { StatusBar, Style } from '@capacitor/status-bar';
import { Gift, Compass, Heart, User, MapPin, Zap } from "lucide-react";
import SwipeDeck from "./components/SwipeDeck";
import AiInsightModal from "./components/AiInsightModal";
import LocationModal from "./components/LocationModal";
import ModeIntro from "./components/ModeIntro";
import CourseToggle from "./components/CourseToggle";
import Onboarding from "./components/Onboarding";
import { isOnboardingDone, markOnboardingDone } from "./data/onboarding";
import { LikedScreen, ProfileScreen, TournamentScreen, WinnerScreen } from "./components/ExtraScreens";
import { allFoodItems as mockFoodItems, sortByModeRank, pickLocalDishes, filterByCourse, dishKeyOf } from "./data/allFood";
import { personalDeck, seededRandom } from "./data/personalDeck";
import { loadDeckMemory, rememberSwipe } from "./data/deckMemory";
import { hasVerifiedPlaces } from "./data/restaurantMatch";
import type { Course } from "./data/allFood";
import { veganStatusOf } from "./data/dishFacts";
import { logEvent, logFirstLikeOnce, daysSinceFirstOpen } from "./analytics/events";
import { recommend, rankTypes } from "./data/recommend";
import { DISH_TYPE_LABELS } from "./data/dishTypes";
import { loadRecentSelections, addRecentSelection, saveRecentSelections } from "./data/selectionHistory";
import { RECENT_LIMIT } from "./data/recommend";
import { loadSavedCity, saveCity, detectProvince, DEFAULT_CITY } from "./data/location";
import { normalizePersona, type MenuItem, type Persona } from "./data/mockFood";
import { translations } from "./data/translations";
import { hasRestaurantData } from "./data/provinces";
import { getPersonaInsight } from "./data/insights";
import { prepareAds } from "./ads/ads";
import { checkPlus, loadSavedPlus, plusFree } from "./plus/plus";
import { askPlusAccount, giftActive, giftPlacesLeft, loadSavedGift, saveGift, type PlusGift } from "./plus/gift";
import { inviteResultText, loadPendingInvite, redeemInvite, savePendingInvite, type InviteInfo } from "./plus/invite";
import { appNow, askTrial, loadSavedTrial, loadShownNotes, saveShownNotes, trialActive, trialDaysLeft, trialNote, type PlusTrial, type TrialNote } from "./plus/trial";
import PlusSheet from "./components/PlusSheet";
import InviteSheet from "./components/InviteSheet";
import SplashIntro, { SPLASH_LEAVE_MS, SPLASH_SHOW_MS } from "./components/SplashIntro";
import GroupScreen from "./components/GroupScreen";
import { readInviteCode } from "./group/group";
import QuickPick from "./components/QuickPick";
import MealPicker, { MEAL_ICONS } from "./components/MealPicker";
import { filterByMeal, mealForHour, MEALS, MEAL_LABELS, type Meal } from "./data/meals";
import AuthScreen, { type AuthMode } from "./components/AuthScreen";
import {
  supabase,
  type User as AuthUser,
  displayNameOf,
  markAuthPromptDone,
  loadRemoteState,
  saveRemoteState,
  mergeRecent,
  signOut,
  deleteAccount,
  openedFromRecoveryLink,
  recoveryLinkExpired
} from "./account/account";

type TabType = "explore" | "liked" | "profile";

export default function App() {
  // Navigation & Flows
  const [showSplash, setShowSplash] = useState(true);
  // Invite link ("?masa=ABC234"): open the Group Table with the code filled in. The friend
  // skips the first-run guide this time (it shows on the next visit).
  const [inviteCode] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readInviteCode(window.location.search)
  );
  // First-run guide (shown once after the splash; can be opened again from Profile).
  const [showOnboarding, setShowOnboarding] = useState(() => !isOnboardingDone() && !inviteCode && !openedFromRecoveryLink && !recoveryLinkExpired);
  // Grup Masası (each friend on their own phone).
  const [showGroup, setShowGroup] = useState(() => inviteCode !== null);
  // Drop "?masa=" from the address so a reload does not reopen the invite.
  useEffect(() => {
    if (!inviteCode) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("masa");
      window.history.replaceState(null, "", url.toString());
    } catch {
      // old browser: the parameter just stays
    }
  }, [inviteCode]);
  const finishOnboarding = () => {
    markOnboardingDone();
    setShowOnboarding(false);
  };
  const [activeTab, setActiveTab] = useState<TabType>("explore");
  const [isTournamentActive, setIsTournamentActive] = useState(false);
  const [tournamentChampion, setTournamentChampion] = useState<{ item: MenuItem; commentary: string; label?: string; keepDeck?: boolean } | null>(null);

  // Localization
  const [language, setLanguage] = useState<"tr" | "en">("tr");
  const t = translations[language];
  const modeTitle = (p: Persona): string =>
    ({ everyday: t.profileEverydayTitle, fit: t.profileFitTitle, vegan: t.profileVeganTitle, tourist: t.profileTouristTitle })[p];

  // Data pools
  const [foodPool, setFoodPool] = useState<MenuItem[]>(mockFoodItems);
  const [likedPool, setLikedPool] = useState<MenuItem[]>([]);
  const [swipedIds, setSwipedIds] = useState<string[]>([]);
  const [activePersona, setActivePersona] = useState<Persona>("everyday");
  // Mode intro: after picking a mode, show which mode was picked before the dishes
  const [modeIntro, setModeIntro] = useState<Persona | null>(null);
  // Öğün: asked when the app opens and after a mode change (see data/meals.ts).
  const [meal, setMeal] = useState<Meal | null>(null);
  const [mealPickerOpen, setMealPickerOpen] = useState(false);

  // Main dishes by default; the "Tatlılar" button shows only desserts.
  const [course, setCourse] = useState<Course>("main");
  // Last 5 dish selections (right swipe / arena champion), saved on the device.
  const [recentSelections, setRecentSelections] = useState<string[]>(() => loadRecentSelections());
  const rememberSelection = (item: MenuItem) => setRecentSelections((prev) => addRecentSelection(prev, item.id));

  const handleSelectMode = (p: Persona) => {
    setActivePersona(p);
    setModeIntro(p);
  };

  // Selected item for AI Modal
  const [selectedInsightItem, setSelectedInsightItem] = useState<MenuItem | null>(null);
  // Kaydırak Plus: bought on Google Play (remembered state first, then Play's answer), the free
  // first week of this phone, or the account's free time ("first 100 people" month, invites).
  const [boughtPlus, setBoughtPlus] = useState(loadSavedPlus);
  const [gift, setGift] = useState<PlusGift | null>(loadSavedGift);
  const [giftLeft, setGiftLeft] = useState(0);
  const [giftToast, setGiftToast] = useState<string | null>(null);
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [daysWaiting, setDaysWaiting] = useState(0);
  const [showInvite, setShowInvite] = useState(false);
  const [trial, setTrial] = useState<PlusTrial | null>(loadSavedTrial);
  const [shownNotes, setShownNotes] = useState<TrialNote[]>(loadShownNotes);
  // The app's own time (see plus/trial.ts), moved on every minute so free periods end on time.
  const [now, setNow] = useState(appNow);
  // Goes up each time the app comes back to the screen: Plus is then checked again.
  const [visit, setVisit] = useState(0);
  const hasGift = giftActive(gift, now);
  const hasTrial = trialActive(trial, now);
  // iPhone without App Store sales yet: everything Plus gives is free (see IOS_STORE_OPEN).
  const freePlus = plusFree();
  const isPlus = freePlus || boughtPlus || hasGift || hasTrial;
  useEffect(() => {
    const timer = setInterval(() => setNow(appNow()), 60_000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setNow(appNow());
      setVisit((v) => v + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const [showPlus, setShowPlus] = useState(false);
  useEffect(() => {
    if (freePlus) return;
    checkPlus().then((on) => {
      if (on !== null) setBoughtPlus(on);
    });
    askTrial().then((tr) => {
      setTrial(tr);
      setNow(appNow());
    });
    giftPlacesLeft().then(setGiftLeft, () => undefined);
  }, [visit, freePlus]);

  // Account (optional): Supabase session, the login screen, and settings synced to the account.
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  // From the reset-password e-mail: straight to "new password" (or to "send a new link"
  // when the link is too old), before the guide or anything else.
  const [authScreen, setAuthScreen] = useState<{ mode: AuthMode; firstRun: boolean } | null>(() =>
    openedFromRecoveryLink ? { mode: "newPassword", firstRun: false } : recoveryLinkExpired ? { mode: "reset", firstRun: false } : null
  );
  const authScreenRef = useRef(authScreen);
  authScreenRef.current = authScreen;
  const [profileTopAt, setProfileTopAt] = useState(0);
  useEffect(() => {
    if (!profileTopAt) return;
    setActiveTab("profile");
    // The profile list keeps its scroll while the tab stays open; go back to the top.
    requestAnimationFrame(() => document.querySelector(".profile-screen")?.scrollTo({ top: 0, behavior: "smooth" }));
  }, [profileTopAt]);
  // The account whose saved settings have been loaded; only then are changes written back.
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user ?? null);
      setAuthChecked(true);
    });
    // Note: no Supabase calls inside this callback (they would wait on each other).
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setAuthUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") {
        setAuthScreen({ mode: "newPassword", firstRun: false });
      } else if (event === "SIGNED_OUT") {
        // a real sign-out only: starting offline also gives no session, and must not drop the gift
        setGift(null);
        saveGift(null);
        setInvite(null);
        setDaysWaiting(0);
      } else if (event === "SIGNED_IN") {
        markAuthPromptDone();
        // Signed in from the account screen (password or Apple): open Profile at its top, the
        // modes, so the new account shows what it unlocked (December 2026). A sign-in the app
        // restores by itself has no account screen open and changes nothing.
        const open = authScreenRef.current;
        if (open && open.mode !== "newPassword") setProfileTopAt(Date.now());
        setAuthScreen((cur) => (cur && cur.mode !== "newPassword" ? null : cur));
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Likes in this session. The one-time account offer used to wait for the first few likes;
  // since December 2026 it opens first, right after the splash (the guest button skips it).
  const [sessionLikes, setSessionLikes] = useState(0);
  // Measurement: one "open" per app start, with days since the first open (return rate).
  useEffect(() => {
    logEvent("open", { d: daysSinceFirstOpen() });
  }, []);
  const SIGNUP_OFFER_AFTER_LIKES = 0;
  // Shown on every app start while signed out (December 2026; before, only once per phone).
  // "Continue as guest" closes it until the app is opened again.
  const signupOfferShown = useRef(false);
  useEffect(() => {
    if (sessionLikes < SIGNUP_OFFER_AFTER_LIKES) return;
    // Signed in at start: signing out later in this run does not bring it up.
    if (authUser) signupOfferShown.current = true;
    if (showSplash || showGroup || !authChecked || authUser || signupOfferShown.current) return;
    signupOfferShown.current = true;
    setAuthScreen((cur) => cur ?? { mode: "signup", firstRun: true });
  }, [sessionLikes, showSplash, showGroup, authChecked, authUser]);
  // The guide waits only while the account offer is on screen, so the two never overlap.
  const signupOfferPending = !authChecked || authScreen?.firstRun === true;

  const closeAuthScreen = () => {
    setAuthScreen((cur) => {
      if (cur?.firstRun) markAuthPromptDone();
      return null;
    });
  };

  // Free time and the invite code follow the account: asked for on every start while signed in,
  // dropped on sign-out. A friend's code typed at sign-up is used first.
  useEffect(() => {
    if (!authUser || freePlus) return;
    const userId = authUser.id;
    let cancelled = false;
    const load = async () => {
      // The trial first: free time is added after this phone's free week.
      await askTrial();
      const code = loadPendingInvite();
      if (code) {
        const result = await redeemInvite(code);
        if (result !== "error") savePendingInvite("");
        if (result !== "ok" && result !== "error") setGiftToast(inviteResultText(result, language));
      }
      const a = await askPlusAccount(userId);
      // The server reports started days only once, so they are announced even if a newer check runs.
      if (a.daysStarted > 0)
        setGiftToast(language === "tr" ? `Davet ödülün geldi: +${a.daysStarted} gün Plus!` : `Invite reward: +${a.daysStarted} days of Plus!`);
      if (cancelled) return;
      setNow(appNow());
      if (a.daysStarted === 0 && giftActive(a.gift, appNow()) && loadSavedGift()?.userId !== userId)
        setGiftToast(language === "tr" ? "Hediye Kaydırak Plus'ın açık!" : "Your free Kaydırak Plus is on!");
      setGift(a.gift);
      saveGift(a.gift);
      setInvite(a.invite);
      setDaysWaiting(a.daysWaiting);
    };
    load()
      .catch((err) => {
        // offline: keep the remembered gift, but only for the same account
        console.warn("Hediye Plus sorulamadı", err);
        if (!cancelled) setGift((cur) => (cur?.userId === userId ? cur : null));
      });
    return () => {
      cancelled = true;
    };
  }, [authUser?.id, visit, freePlus]);

  // On sign-in: take the account's mode, language and recent picks.
  useEffect(() => {
    if (!authUser) {
      setSyncedUserId(null);
      return;
    }
    let cancelled = false;
    loadRemoteState(authUser.id)
      .then((remote) => {
        if (cancelled || !remote) return;
        const mode = normalizePersona(remote.persona);
        if (mode) setActivePersona(mode);
        if (remote.language === "tr" || remote.language === "en") setLanguage(remote.language);
        setRecentSelections((local) => {
          const merged = mergeRecent(remote.recent_selections ?? [], local, RECENT_LIMIT);
          saveRecentSelections(merged);
          return merged;
        });
      })
      .catch((err) => console.warn("Hesap verileri alınamadı", err))
      .finally(() => {
        if (!cancelled) setSyncedUserId(authUser.id);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser?.id]);

  // While signed in: save changes to the account (a moment after the last change).
  useEffect(() => {
    if (!authUser || syncedUserId !== authUser.id) return;
    const timer = setTimeout(() => {
      saveRemoteState(authUser.id, {
        display_name: displayNameOf(authUser).slice(0, 60) || null,
        persona: activePersona,
        language,
        recent_selections: recentSelections
      }).catch((err) => console.warn("Hesap verileri kaydedilemedi", err));
    }, 1500);
    return () => clearTimeout(timer);
  }, [authUser, syncedUserId, activePersona, language, recentSelections]);

  const handleSignOut = async () => {
    await signOut().catch(() => undefined);
    setAuthUser(null);
  };

  // Account deletion: the server removes the account and its data; this phone forgets the
  // synced picks too.
  const handleDeleteAccount = async () => {
    await deleteAccount();
    setAuthUser(null);
    saveRecentSelections([]);
    setRecentSelections([]);
  };

  // Geolocation & Location Search
  // Starts from the last known province; replaced by the detected one when the app opens.
  const [userCity, setUserCityState] = useState<string>(() => loadSavedCity() ?? DEFAULT_CITY);
  const [cityToast, setCityToast] = useState<string | null>(null);
  // Phone position from the last location check: memory only, for Gündelik's closest restaurants.
  const [userPos, setUserPos] = useState<{ lat: number; lon: number } | null>(null);
  const setUserCity = (city: string) => {
    setUserCityState(city);
    saveCity(city);
  };

  // App only: once the splash and the first-run guide are gone, ask for ad consent (where the law
  // requires it) and start AdMob, so the first ad card does not stop the user mid-swipe.
  useEffect(() => {
    if (showSplash || showOnboarding || authScreen || isPlus) return;
    prepareAds();
  }, [showSplash, showOnboarding, authScreen, isPlus]);

  // Detect the province on start; on failure (no permission, no signal) keep the saved one.
  useEffect(() => {
    // On first run the guide explains the location question first (and the sign-in offer comes before it).
    if (showOnboarding || authScreen?.firstRun) return;
    let cancelled = false;
    detectProvince().then((result) => {
      if (cancelled || !result.ok) return;
      setUserPos({ lat: result.lat, lon: result.lon });
      setUserCityState((current) => {
        if (current !== result.city) setCityToast(result.city);
        return result.city;
      });
      saveCity(result.city);
    });
    return () => {
      cancelled = true;
    };
  }, [showOnboarding, authScreen?.firstRun]);

  // The toast stays 3 s once the splash screen is gone.
  useEffect(() => {
    if (!cityToast || showSplash) return;
    const timer = setTimeout(() => setCityToast(null), 3000);
    return () => clearTimeout(timer);
  }, [cityToast, showSplash]);
  // Plus notes (gift received; free week started, last day, ended) wait for the meal question,
  // then stay 6 s. Trial notes are left out for someone who has Plus another way.
  const plusNote: TrialNote | "gift" | null = freePlus
    ? null
    : giftToast
    ? "gift"
    : boughtPlus || hasGift ? null : trialNote(trial, now, shownNotes);
  const visibleNote = !showSplash && !showOnboarding && !authScreen && meal !== null ? plusNote : null;
  useEffect(() => {
    if (!visibleNote) return;
    const timer = setTimeout(() => {
      if (visibleNote === "gift") setGiftToast(null);
      else
        setShownNotes((cur) => {
          const next = [...cur, visibleNote];
          saveShownNotes(next);
          return next;
        });
    }, 6000);
    return () => clearTimeout(timer);
  }, [visibleNote]);
  const plusNoteText = {
    gift: giftToast,
    start: language === "tr" ? `İlk ${trial?.days ?? 7} gün Kaydırak Plus bizden!` : `Your first ${trial?.days ?? 7} days of Kaydırak Plus are on us!`,
    last: language === "tr" ? "Ücretsiz Plus denemenin son günü" : "Last day of your free Plus trial",
    ended: language === "tr" ? "Plus denemen bitti. Planlar Profil'de." : "Your Plus trial ended. Plans are in Profile."
  };
  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);

  // Animated splash: shows for SPLASH_SHOW_MS (a tap ends it early), then slides away.
  const [splashLeaving, setSplashLeaving] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSplashLeaving(true), SPLASH_SHOW_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!splashLeaving) return;
    const timer = setTimeout(() => setShowSplash(false), SPLASH_LEAVE_MS);
    return () => clearTimeout(timer);
  }, [splashLeaving]);

  // Status bar: dark icons on the light app background. The space under the status bar
  // is left to Capacitor's SystemBars (edge-to-edge, safe-area insets in CSS); the old
  // setOverlaysWebView call switched the layout again after start-up, so the top of the
  // app jumped on Android 15+.
  useEffect(() => {
    const setStatusBarStyle = async () => {
      try {
        await StatusBar.setStyle({ style: Style.Light });
      } catch (e) {
        console.log('StatusBar sadece mobilde çalışır.');
      }
    };

    setStatusBarStyle();
  }, []);

  // Last swipes, newest last, for "geri al" (Kaydırak Plus).
  const [swipeHistory, setSwipeHistory] = useState<{ item: MenuItem; direction: "left" | "right" }[]>([]);

  // Personal deck order: swipe memory and a random seed are read once per opening, so the
  // order stays the same while the user swipes and changes the next time the app opens.
  const [deckStart] = useState(() => ({ memory: loadDeckMemory(), seed: Math.floor(Math.random() * 2 ** 31), now: Date.now() }));

  const handleSwipe = (item: MenuItem, direction: "left" | "right") => {
    rememberSwipe(item, direction);
    setSwipedIds((prev) => [...prev, item.id]);
    setSwipeHistory((prev) => [...prev.slice(-19), { item, direction }]);

    if (direction === "right") {
      setSessionLikes((n) => n + 1);
      logFirstLikeOnce();
      rememberSelection(item);
      setLikedPool((prev) => {
        if (prev.find((x) => x.id === item.id)) return prev;
        return [...prev, item];
      });
    }
  };

  // Undo the last swipe: the dish comes back to the top of the deck and, if it was liked,
  // leaves the liked list and the recent picks again.
  const handleUndoSwipe = () => {
    const last = swipeHistory[swipeHistory.length - 1];
    if (!last) return;
    setSwipeHistory((prev) => prev.slice(0, -1));
    setSwipedIds((prev) => {
      const i = prev.lastIndexOf(last.item.id);
      return i === -1 ? prev : [...prev.slice(0, i), ...prev.slice(i + 1)];
    });
    if (last.direction === "right") {
      setLikedPool((prev) => prev.filter((x) => x.id !== last.item.id));
      setRecentSelections((prev) => {
        const i = prev.lastIndexOf(last.item.id);
        if (i === -1) return prev;
        const next = [...prev.slice(0, i), ...prev.slice(i + 1)];
        saveRecentSelections(next);
        return next;
      });
    }
  };

  // Hızlı karar: three suggestions without swiping; `quickPage` = which three.
  const [quickPage, setQuickPage] = useState<number | null>(null);

  const handleRemoveLiked = (item: MenuItem) => {
    setLikedPool((prev) => prev.filter((x) => x.id !== item.id));
  };

  const handleRestartExplore = () => {
    setLikedPool([]);
    setSwipedIds([]);
    setSwipeHistory([]);
    setFoodPool([...mockFoodItems].sort(() => Math.random() - 0.5));
    setActiveTab("explore");
  };

  // The personal order of the whole mode, computed once per opening and mode, so swiping a
  // card never reshuffles the cards after it.
  const personalRank = useMemo(() => {
    const popular = sortByModeRank(mockFoodItems.filter((x) => x.modes.includes(activePersona) && hasVerifiedPlaces(dishKeyOf(x), userCity)), activePersona);
    const order = personalDeck(popular, deckStart.memory, seededRandom(deckStart.seed + activePersona.length), deckStart.now);
    return new Map(order.map((x, i) => [x.id, i]));
  }, [activePersona, deckStart, userCity]);

  // Dishes of the active mode, most preferred first.
  // `rank` = false keeps the given order (after "reset" the deck is shuffled on purpose).
  // `personal` = true orders the swipe deck for this user (data/personalDeck.ts); the
  // "Sana Özel Öneriler" list keeps the plain popularity order as its base.
  const getModePool = (items: MenuItem[], rank: boolean, personal = false): MenuItem[] => {
    // A dish is shown only where a restaurant with it on the menu was found (restaurantMatch.ts).
    const inMode = items.filter((x) => x.modes.includes(activePersona) && hasVerifiedPlaces(dishKeyOf(x), userCity));
    const popular = rank ? sortByModeRank(inMode, activePersona) : inMode;
    const ordered = rank && personal
      ? [...inMode].sort((a, b) => (personalRank.get(a.id) ?? 0) - (personalRank.get(b.id) ?? 0))
      : popular;
    if (activePersona !== "tourist") return ordered;
    // Tourist mode: the selected city's own dishes come first (e.g. Diyarbakır starts with
    // kaburga dolması, not kumpir), then the rest of the Tourist list.
    const local = pickLocalDishes(items, userCity).filter((x) => hasVerifiedPlaces(dishKeyOf(x), userCity));
    const localIds = new Set(local.map((x) => x.id));
    return [...local, ...ordered.filter((x) => !localIds.has(x.id))];
  };

  // Main dishes are limited to the chosen meal; desserts are not.
  const forMeal = (items: MenuItem[]) => (meal ? filterByMeal(items, meal) : items);
  const unswipedModePool = getModePool(
    foodPool.filter((x) => !swipedIds.includes(x.id)),
    foodPool === mockFoodItems,
    true
  );
  const courseCounts = {
    main: forMeal(filterByCourse(unswipedModePool, "main")).length,
    dessert: filterByCourse(unswipedModePool, "dessert").length
  };
  const getFilteredPool = () => forMeal(filterByCourse(unswipedModePool, course));

  // "Sana Özel Öneriler": from the whole menu of the active mode and course,
  // weighted by the types of the last 5 selections (see data/recommend.ts).
  const recommendations = useMemo(() => {
    const candidates = forMeal(filterByCourse(getModePool(mockFoodItems, true), course));
    return recommend(candidates, recentSelections, 10);
    // getModePool only depends on activePersona and userCity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePersona, userCity, course, recentSelections, meal]);
  const topType = rankTypes(
    recentSelections.map((id) => mockFoodItems.find((x) => x.id === id)).filter((x): x is MenuItem => x !== undefined)
  )[0];
  const recentItems = recentSelections.map((id) => mockFoodItems.find((x) => x.id === id)).filter((x): x is MenuItem => x !== undefined);
  const topTypeCount = topType ? recentItems.filter((x) => x.dishType === topType).length : 0;
  // "en çok" only when that type was picked at least twice; one pick says "son seçimin".
  const recoSubtitle = topType
    ? (topTypeCount >= 2 ? t.recoSubtitlePersonal : t.recoSubtitleLast).replace(
        "{type}",
        DISH_TYPE_LABELS[language][topType].toLocaleLowerCase(language === "tr" ? "tr-TR" : "en-US")
      )
    : t.recoSubtitlePopular;

  // Ranked once per opening: mode, course, meal, recent picks; dishes already swiped left out.
  const quickRanked = quickPage === null ? [] : recommend(getFilteredPool(), recentSelections, 30);
  const quickPages = Math.max(1, Math.ceil(quickRanked.length / 3));
  const quickItems = quickPage === null ? [] : quickRanked.slice((quickPage % quickPages) * 3, (quickPage % quickPages) * 3 + 3);

  const renderActiveContent = () => {
    if (isTournamentActive) {
      return (
        <TournamentScreen
          likedPool={likedPool}
          language={language}
          onCancel={() => setIsTournamentActive(false)}
          onFinish={(champ) => {
            rememberSelection(champ);
            logEvent("decision", { via: "arena" });
            setTournamentChampion({ item: champ, commentary: "" });
            setIsTournamentActive(false);
          }}
        />
      );
    }

    if (tournamentChampion) {
      return (
        <WinnerScreen
          champion={tournamentChampion.item}
          commentary={getPersonaInsight(tournamentChampion.item, activePersona, language)}
          language={language}
          userCity={userCity}
          label={tournamentChampion.label}
          near={activePersona === "everyday" ? userPos : null}
          onRestart={() => {
            const keepDeck = tournamentChampion.keepDeck;
            setTournamentChampion(null);
            // Quick pick: back to the same deck and likes; after the arena: a fresh deck.
            if (!keepDeck) handleRestartExplore();
          }}
        />
      );
    }

    switch (activeTab) {
      case "explore":
        return (
          <div className="deck-container">
            {course === "main" && meal && (
              <div className="meal-switch" role="tablist" aria-label={language === "tr" ? "Öğün" : "Meal"}>
                {MEALS.map((m) => (
                  <button key={m} role="tab" aria-selected={meal === m} className={`meal-chip ${meal === m ? "active" : ""}`} onClick={() => setMeal(m)}>
                    {MEAL_ICONS[m]}
                    <span>{MEAL_LABELS[language][m]}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="deck-top-row">
              <CourseToggle course={course} onChange={setCourse} counts={courseCounts} language={language} />
            </div>
            <button className="quick-pick-entry" onClick={() => setQuickPage(0)}>
              <Zap size={14} />
              <span>{language === "tr" ? "Kararsız mısın? Bana 3 öneri ver" : "Can't decide? Give me 3 picks"}</span>
            </button>
            <SwipeDeck
              items={getFilteredPool()}
              onSwipe={handleSwipe}
              onOpenInsight={(item) => setSelectedInsightItem(item)}
              language={language}
              adsPaused={showSplash || showOnboarding || showPlus || showGroup || quickPage !== null || authScreen !== null || selectedInsightItem !== null}
              adsEnabled={!isPlus}
              onOpenPlus={() => setShowPlus(true)}
              isPlus={isPlus}
              onUndo={handleUndoSwipe}
              canUndo={swipeHistory.length > 0}
              askRestaurant={(item) => activePersona === "vegan" && veganStatusOf(dishKeyOf(item)) === "ask"}
            />
          </div>
        );
      case "liked":
        return (
          <LikedScreen
            likedPool={likedPool}
            course={course}
            onChangeCourse={setCourse}
            recommendations={recommendations}
            recoSubtitle={recoSubtitle}
            onOpenItem={(item) => setSelectedInsightItem(item)}
            onRemove={handleRemoveLiked}
            onStartTournament={() => setIsTournamentActive(true)}
            language={language}
          />
        );
      case "profile":
        return (
          <ProfileScreen
            activePersona={activePersona}
            onChangePersona={handleSelectMode}
            language={language}
            setLanguage={setLanguage}
            onShowGuide={() => setShowOnboarding(true)}
            isPlus={isPlus}
            onOpenPlus={freePlus ? undefined : () => setShowPlus(true)}
            onOpenInvite={freePlus ? undefined : () => setShowInvite(true)}
            onOpenGroup={() => setShowGroup(true)}
            giftOffer={!boughtPlus && !hasGift && !authUser && giftLeft > 0}
            trialDaysLeft={!boughtPlus && !hasGift && hasTrial && trial ? trialDaysLeft(trial, now) : null}
            account={authUser ? { name: displayNameOf(authUser), email: authUser.email ?? "" } : null}
            onSignIn={() => setAuthScreen({ mode: "signin", firstRun: false })}
            onSignUp={() => setAuthScreen({ mode: "signup", firstRun: false })}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
          />
        );
      default:
        return null;
    }
  };

  // Android back (the button, or swiping in from the screen edge): closes whatever is open on
  // top, then goes back to Explore, and only from Explore leaves the app. Without this the
  // gesture closed the app from any screen. The listener is added once and calls the latest
  // version of the handler, which is refreshed after every render.
  const goBackRef = useRef<() => void>(() => {});
  useEffect(() => {
    goBackRef.current = () => {
      if (showSplash) return;
      if (selectedInsightItem) return setSelectedInsightItem(null);
      if (showPlus) return setShowPlus(false);
      if (showInvite) return setShowInvite(false);
      if (showLocationModal) return setShowLocationModal(false);
      if (authScreen) return closeAuthScreen();
      if (modeIntro) return setModeIntro(null);
      if (showGroup) return setShowGroup(false);
      if (mealPickerOpen && meal !== null) return setMealPickerOpen(false);
      if (isTournamentActive) return setIsTournamentActive(false);
      if (tournamentChampion) {
        const keepDeck = tournamentChampion.keepDeck;
        setTournamentChampion(null);
        if (!keepDeck) handleRestartExplore();
        return;
      }
      if (activeTab !== "explore") return setActiveTab("explore");
      // iPhone has no "leave the app" back; only Android's button minimizes.
      if (Capacitor.getPlatform() === "android") void CapApp.minimizeApp();
    };
  });
  // iPhone: swiping in from the left edge does the same as Android's back (December 2026).
  useEffect(() => {
    if (Capacitor.getPlatform() !== "ios") return;
    return listenForEdgeSwipe(() => goBackRef.current());
  }, []);
  useEffect(() => {
    const handle = CapApp.addListener("backButton", () => goBackRef.current());
    return () => {
      void handle.then((h) => h.remove());
    };
  }, []);

  return (
    <>
      <div className="page-bg-decor" />

      <div className="app-root">
        
        {showSplash && (
          <SplashIntro
            subtitle={t.splashSubtitle}
            leaving={splashLeaving}
            onSkip={() => setSplashLeaving(true)}
          />
        )}

        {!showSplash && !isTournamentActive && !tournamentChampion && (
          <header className="app-header">
            <div className="location-badge" onClick={() => setShowLocationModal(true)}>
              <MapPin size={16} />
              <span>{userCity}</span>
            </div>
            <h1 className="brand-title">Kaydırak</h1>
            {/* Signed in: the same initials as the profile circle; guests keep the person icon. */}
            <button className="header-action-btn" onClick={() => setActiveTab("profile")} aria-label="Profil">
              {authUser ? <span className="header-initials">{initialsOf(displayNameOf(authUser))}</span> : <User size={16} />}
            </button>
          </header>
        )}

        {!showSplash && showOnboarding && !signupOfferPending && <Onboarding language={language} onDone={finishOnboarding} />}

        {visibleNote && (
          <div className="city-toast gift-toast" role="status">
            <Gift size={16} />
            <span>{plusNoteText[visibleNote]}</span>
          </div>
        )}

        {cityToast && !visibleNote && !showSplash && !showOnboarding && (
          <div className="city-toast" role="status">
            <MapPin size={14} />
            <span>{(hasRestaurantData(cityToast) ? t.cityDetected : t.cityDetectedSoon).split("{city}").join(cityToast)}</span>
          </div>
        )}

        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", width: '100%', height: '100%' }}>
          {renderActiveContent()}
        </div>

        {!showSplash && !isTournamentActive && !tournamentChampion && (
          <nav className="bottom-nav">
            <button
              className={`nav-item ${activeTab === "explore" ? "active" : ""}`}
              onClick={() => setActiveTab("explore")}
            >
              <div className="nav-icon-wrapper">
                <Compass size={22} />
              </div>
              <span>{t.tabExplore}</span>
            </button>

            <button
              className={`nav-item ${activeTab === "liked" ? "active" : ""}`}
              onClick={() => setActiveTab("liked")}
            >
              <div className="nav-icon-wrapper" style={{ position: "relative" }}>
                <Heart size={22} />
                {likedPool.length > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: "2px",
                      right: "8px",
                      backgroundColor: "var(--primary-red)",
                      color: "#ffffff",
                      borderRadius: "50%",
                      width: "16px",
                      height: "16px",
                      fontSize: "9px",
                      fontWeight: 800,
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center"
                    }}
                  >
                    {likedPool.length}
                  </span>
                )}
              </div>
              <span>{t.tabLiked}</span>
            </button>

            <button
              className={`nav-item ${activeTab === "profile" ? "active" : ""}`}
              onClick={() => setActiveTab("profile")}
            >
              <div className="nav-icon-wrapper">
                <User size={22} />
              </div>
              <span>{t.tabProfile}</span>
            </button>
          </nav>
        )}

        {!showSplash && authScreen && (authScreen.firstRun || !showOnboarding) && (
          <AuthScreen
            key={`${authScreen.mode}-${authScreen.firstRun}`}
            language={language}
            initialMode={authScreen.mode}
            firstRun={authScreen.firstRun}
            giftOffer={!freePlus && !boughtPlus && !hasGift && giftLeft > 0}
            onClose={closeAuthScreen}
          />
        )}

        {!showSplash && !showOnboarding && showGroup && (
          <GroupScreen
            language={language}
            isPlus={isPlus}
            defaultName={authUser ? displayNameOf(authUser) : ""}
            dishPool={forMeal(filterByCourse(getModePool(mockFoodItems, true), "main"))}
            allItems={mockFoodItems}
            city={userCity}
            onOpenPlus={() => setShowPlus(true)}
            onClose={() => setShowGroup(false)}
            onPickWinner={(item) => {
              setShowGroup(false);
              setActiveTab("explore");
              setIsTournamentActive(false);
              logEvent("decision", { via: "table" });
              setTournamentChampion({ item, commentary: "", label: language === "tr" ? "Grup Masasının seçimi" : "The table's pick", keepDeck: true });
            }}
            initialCode={inviteCode}
          />
        )}

        {!showSplash && showPlus && !freePlus && (
          <PlusSheet
            language={language}
            isPlus={boughtPlus}
            gift={hasGift ? gift : null}
            trial={hasTrial ? trial : null}
            giftLeft={authUser ? 0 : giftLeft}
            onSignUp={() => {
              setShowPlus(false);
              setShowGroup(false);
              setAuthScreen({ mode: "signup", firstRun: false });
            }}
            onPlusChange={setBoughtPlus}
            onClose={() => setShowPlus(false)}
          />
        )}

        {!showSplash && showInvite && !freePlus && (
          <InviteSheet
            language={language}
            signedIn={authUser !== null}
            invite={invite}
            daysWaiting={daysWaiting}
            onSignUp={() => {
              setShowInvite(false);
              setAuthScreen({ mode: "signup", firstRun: false });
            }}
            onRedeem={async (code) => {
              const result = await redeemInvite(code);
              if (result === "ok") setVisit((v) => v + 1);
              return result;
            }}
            onClose={() => setShowInvite(false)}
          />
        )}

        {!showSplash && selectedInsightItem && (
          <AiInsightModal
            item={selectedInsightItem}
            onClose={() => setSelectedInsightItem(null)}
            activePersona={activePersona}
            language={language}
          />
        )}

        {!showSplash && !showOnboarding && !authScreen && !showGroup && !modeIntro && (mealPickerOpen || meal === null) && (
          <MealPicker
            language={language}
            modeName={modeTitle(activePersona)}
            current={mealPickerOpen ? meal : null}
            onPick={(m) => {
              setMeal(m);
              setMealPickerOpen(false);
            }}
            onClose={() => {
              if (meal === null) setMeal(mealForHour(new Date().getHours()));
              setMealPickerOpen(false);
            }}
          />
        )}

        {!showSplash && modeIntro && (
          <ModeIntro
            persona={modeIntro}
            language={language}
            onDone={() => {
              setModeIntro(null);
              setActiveTab("explore");
              setMealPickerOpen(true);
            }}
          />
        )}

        {!showSplash && quickPage !== null && (
          <QuickPick
            items={quickItems}
            language={language}
            canShuffle={quickPages > 1}
            onShuffle={() => setQuickPage((p) => (p ?? 0) + 1)}
            onClose={() => setQuickPage(null)}
            onPick={(item) => {
              rememberSelection(item);
              setQuickPage(null);
              logEvent("decision", { via: "quick" });
              setTournamentChampion({ item, commentary: "", label: language === "tr" ? "Hızlı Kararın" : "Your Quick Pick", keepDeck: true });
            }}
          />
        )}

        {!showSplash && showLocationModal && (
          <LocationModal
            currentCity={userCity}
            onSelectCity={(city) => {
              // A city picked by hand: the phone's position no longer says where the user eats.
              setUserPos(null);
              setUserCity(city);
            }}
            onClose={() => setShowLocationModal(false)}
            language={language}
          />
        )}
      </div>
    </>
  );
}