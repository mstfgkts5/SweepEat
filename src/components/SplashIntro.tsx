import React from "react";
import { KAYDIRAK_SLICE_PATH, KAYDIRAK_SLIDE_PATH } from "./kaydirakMarkPath";

// Animated opening screen: the Kaydırak mark appears, then the pizza slice at the top of
// the slide rides down it to the bottom-right and lands with a bounce, then the screen slides away
// (on first run straight into the sign-up screen). A tap skips it.
// With "reduce motion" on it is a still picture.
export const SPLASH_SHOW_MS = 2200;
export const SPLASH_LEAVE_MS = 400;

interface SplashIntroProps {
  subtitle: string;
  leaving: boolean;
  onSkip: () => void;
}

const NAME = "Kaydırak";

// Development only: "?animasyon" plays the animation even with "reduce motion" on,
// so it can be checked on a computer that has animations turned off.
const FORCE_MOTION =
  import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("animasyon");

const SplashIntro: React.FC<SplashIntroProps> = ({ subtitle, leaving, onSkip }) => (
  <div className={`splash-screen splash-intro${FORCE_MOTION ? " force-motion" : ""}${leaving ? " fade-out" : ""}`} onClick={onSkip} role="presentation">
    <div className="splash-glow splash-glow-a" />
    <div className="splash-glow splash-glow-b" />

    <div className="splash-intro-center">
      <div className="splash-slide">
        <svg className="splash-mark" width="220" height="180" viewBox="-10 -10 1782 1464" aria-label="Kaydırak">
          <defs>
            <linearGradient id="splashLogoGradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F07A2C" />
              <stop offset="1" stopColor="#FDB443" />
            </linearGradient>
          </defs>
          <path fill="url(#splashLogoGradient)" fillRule="evenodd" d={KAYDIRAK_SLIDE_PATH} />
          <g className="splash-pizza">
            <path fill="url(#splashLogoGradient)" fillRule="evenodd" d={KAYDIRAK_SLICE_PATH} />
          </g>
        </svg>
      </div>

      <h1 className="splash-logo-text splash-name">{NAME}</h1>
      <span className="splash-subtitle splash-slogan">{subtitle}</span>
    </div>
  </div>
);

export default SplashIntro;
