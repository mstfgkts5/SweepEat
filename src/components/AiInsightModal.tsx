import React, { useState } from "react";
import { X, Dumbbell, Utensils, Sparkles, Leaf, Landmark } from "lucide-react";
import { PERSONAS, type MenuItem, type Persona } from "../data/mockFood";
import { translations } from "../data/translations";
import { getPersonaInsight } from "../data/insights";

interface AiInsightModalProps {
  item: MenuItem;
  onClose: () => void;
  // The app's mode: the tab the sheet opens on. Switching tabs here only changes what the
  // sheet shows; it never changes the app's mode (it used to).
  activePersona: Persona;
  language: "tr" | "en";
}

export const AiInsightModal: React.FC<AiInsightModalProps> = ({
  item,
  onClose,
  activePersona,
  language
}) => {
  const t = translations[language];
  const [shownPersona, setShownPersona] = useState<Persona>(activePersona);

  const getPersonaLabel = (key: string) => {
    if (language === "tr") {
      switch (key) {
        case "fit":
          return "Fit & Diyet";
        case "everyday":
          return "Gündelik";
        case "vegan":
          return "Vegan";
        case "tourist":
          return "Turist / Yerel";
        default:
          return "";
      }
    } else {
      switch (key) {
        case "fit":
          return "Fit & Diet";
        case "everyday":
          return "Everyday";
        case "vegan":
          return "Vegan";
        case "tourist":
          return "Tourist / Local";
        default:
          return "";
      }
    }
  };

  const getPersonaIcon = (key: string) => {
    switch (key) {
      case "fit":
        return <Dumbbell size={18} />;
      case "everyday":
        return <Utensils size={18} />;
      case "vegan":
        return <Leaf size={18} />;
      case "tourist":
        return <Landmark size={18} />;
      default:
        return null;
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div className="bottom-sheet-backdrop" onClick={onClose} />

      {/* Bottom Sheet */}
      <div className="bottom-sheet">
        <div className="bottom-sheet-handle" onClick={onClose} />

        <div className="bottom-sheet-header">
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <h3 className="bottom-sheet-title">{language === "tr" ? item.nameTr : item.nameEn}</h3>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Persona Selector Tabs */}
        <div className="persona-selector">
          {PERSONAS.map((persona) => (
            <button
              key={persona}
              className={`persona-tab ${shownPersona === persona ? "active" : ""}`}
              onClick={() => setShownPersona(persona)}
            >
              {getPersonaIcon(persona)}
              <span>{getPersonaLabel(persona)}</span>
            </button>
          ))}
        </div>

        {/* AI Insight Box */}
        <div className="ai-explanation-box">
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px", fontWeight: 800, fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            <Sparkles size={13} />
            <span>{t.insightReferee} - {getPersonaLabel(shownPersona)}</span>
          </div>
          <p className="ai-commentary">
            "{getPersonaInsight(item, shownPersona, language)}"
          </p>
        </div>

        {/* Nutrition Facts */}
        <div>
          <span className="section-label">{t.insightNutrients}</span>
          <div className="macros-grid">
            <div className="macro-card">
              <span className="macro-value">{item.calories}</span>
              <span className="macro-label">KCAL</span>
            </div>
            <div className="macro-card">
              <span className="macro-value">{item.protein}g</span>
              <span className="macro-label">{t.insightProtein}</span>
            </div>
            <div className="macro-card">
              <span className="macro-value">{item.carbs}g</span>
              <span className="macro-label">{t.insightCarbs}</span>
            </div>
            <div className="macro-card">
              <span className="macro-value">{item.fat}g</span>
              <span className="macro-label">{t.insightFat}</span>
            </div>
          </div>
          <div style={{ fontSize: "10px", color: "var(--text-light)", textAlign: "center", marginTop: "12px", fontStyle: "italic" }}>
            {language === "tr"
              ? "*Standart bir restoran porsiyonuna göre tahmindir; restorandan restorana değişir."
              : "*Estimated for a standard restaurant portion; varies from place to place."}
          </div>
        </div>
      </div>
    </>
  );
};
export default AiInsightModal;

