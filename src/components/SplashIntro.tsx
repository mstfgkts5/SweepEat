import React from "react";
import { KAYDIRAK_MARK_PATH } from "./kaydirakMarkPath";

// Opening screen: a still picture of the Kaydırak mark, name and slogan. After a moment it
// slides away (on first run straight into the sign-up screen). A tap skips it.
export const SPLASH_SHOW_MS = 1800;
export const SPLASH_LEAVE_MS = 400;

interface SplashIntroProps {
  subtitle: string;
  leaving: boolean;
  onSkip: () => void;
}

const SplashIntro: React.FC<SplashIntroProps> = ({ subtitle, leaving, onSkip }) => (
  <div className={`splash-screen splash-intro${leaving ? " fade-out" : ""}`} onClick={onSkip} role="presentation">
    <div className="splash-glow splash-glow-a" />
    <div className="splash-glow splash-glow-b" />

    <div className="splash-intro-center">
      <svg className="splash-mark" width="220" height="180" viewBox="-10 -10 1782 1464" aria-label="Kaydırak">
        <defs>
          <linearGradient id="splashLogoGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F07A2C" />
            <stop offset="1" stopColor="#FDB443" />
          </linearGradient>
        </defs>
        <path fill="url(#splashLogoGradient)" fillRule="evenodd" d={KAYDIRAK_MARK_PATH} />
      </svg>
      <h1 className="splash-logo-text splash-name">Kaydırak</h1>
      <span className="splash-subtitle splash-slogan">{subtitle}</span>
    </div>
  </div>
);

export default SplashIntro;
