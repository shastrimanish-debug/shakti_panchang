import { useEffect, useState } from "react";
import {
  AYANAMSHA_LABELS,
  EKADASHI_TRADITION_LABELS,
  HOUSE_LABELS,
  MASA_SYSTEM_LABELS,
  NODE_LABELS,
  getCalcSettings,
  setCalcSettings,
  type AyanamshaId,
  type CalcSettings,
  type EkadashiTradition,
  type HouseSystem,
  type MasaSystem,
  type NodeType,
} from "../services/engine/calcSettings";
import { useTranslation } from "../i18n";
import { ParchmentSelect } from "./ParchmentSelect";

export function CalcSettingsPanel({
  compact = false,
  panchangOnly = false,
}: {
  compact?: boolean;
  panchangOnly?: boolean;
}) {
  const [s, setS] = useState<CalcSettings>(getCalcSettings);
  const { i18n } = useTranslation();
  const lang = i18n?.language?.slice(0, 2).toLowerCase() || "hi";

  useEffect(() => {
    const sync = () => setS(getCalcSettings());
    window.addEventListener("shakti-calc-settings", sync);
    return () => window.removeEventListener("shakti-calc-settings", sync);
  }, []);

  const apply = (patch: Partial<CalcSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    setCalcSettings(next);
  };

  const getAyanamshaLabel = (id: AyanamshaId) => {
    if (lang === "en") {
      if (id === "lahiri") return "Lahiri / Chitrapaksha";
      if (id === "raman") return "B.V. Raman";
      if (id === "kp") return "K.P. / Krishnamurti";
    }
    if (lang === "gu") {
      if (id === "lahiri") return "લાહિરી / ચિત્રપક્ષ";
      if (id === "raman") return "બી.વી. રમણ";
      if (id === "kp") return "કે.પી. / કૃષ્ણમૂર્તિ";
    }
    return AYANAMSHA_LABELS[id];
  };

  const getNodeLabel = (id: NodeType) => {
    if (lang === "en") {
      return id === "mean" ? "Mean Rahu & Ketu" : "True Rahu & Ketu";
    }
    if (lang === "gu") {
      return id === "mean" ? "મધ્ય રાહુ (Mean)" : "સ્પષ્ટ રાહુ (True)";
    }
    return NODE_LABELS[id];
  };

  const getHouseLabel = (id: HouseSystem) => {
    if (lang === "en") {
      return id === "whole" ? "Whole Sign (Rashi Bhava)" : "Sripati Houses";
    }
    if (lang === "gu") {
      return id === "whole" ? "રાશિ ભાવ (Whole Sign)" : "શ્રીપતિ ભાવ";
    }
    return HOUSE_LABELS[id];
  };

  const getMasaLabel = (id: MasaSystem) => {
    if (lang === "en") {
      return id === "purnimanta"
        ? "Purnimanta (North India)"
        : "Amanta (Guj / Mah / South)";
    }
    if (lang === "gu") {
      return id === "purnimanta"
        ? "પૂર્ણિમાંત (ઉત્તર ભારત)"
        : "અમાંત (ગુજરાત / મહારાષ્ટ્ર / દક્ષિણ)";
    }
    return MASA_SYSTEM_LABELS[id];
  };

  const getEkadashiLabel = (id: EkadashiTradition) => {
    if (lang === "en") {
      return id === "smarta"
        ? "Smarta (Householders)"
        : "Vaishnava (Viddha Check)";
    }
    if (lang === "gu") {
      return id === "smarta"
        ? "સ્માર્ત (ગૃહસ્થ મત)"
        : "વૈષ્ણવ (દશમી વિદ્ધા વર્જિત)";
    }
    return EKADASHI_TRADITION_LABELS[id];
  };

  return (
    <div className="bg-[#FAF2E4] dark:bg-[#2A170D] border border-[#8C6239]/30 rounded-xl p-3 space-y-2.5">
      <div className="text-xs font-black text-[#5C3A21] dark:text-[#FFD88A]">
        {lang === "en"
          ? panchangOnly
            ? "Regional Panchang & Vrat Tradition"
            : "Calculation & Regional Options"
          : lang === "gu"
          ? panchangOnly
            ? "ક્ષેત્રીય પંચાંગ અને વ્રત પરંપરા"
            : "ગણતરી અને ક્ષેત્રીય વિકલ્પો"
          : panchangOnly
          ? "क्षेत्रीय पञ्चाङ्ग व व्रत परंपरा"
          : "गणना व क्षेत्रीय परंपरा विकल्प"}
      </div>
      <div
        className={`grid gap-2 ${
          compact
            ? "grid-cols-1"
            : panchangOnly
            ? "grid-cols-1 sm:grid-cols-3"
            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5"
        }`}
      >
        <div className="text-[11px] font-bold text-[#8C6239] dark:text-amber-300 space-y-1">
          <span className="block">{lang === "en" ? "Ayanamsha" : lang === "gu" ? "અયનાંશ" : "अयनांश"}</span>
          <ParchmentSelect
            value={s.ayanamsha}
            onChange={(val) => apply({ ayanamsha: val as AyanamshaId })}
            title={lang === "en" ? "Select Ayanamsha" : lang === "gu" ? "અયનાંશ પસંદ કરો" : "अयनांश चुनें"}
            className="bg-white dark:bg-stone-900 text-[#3E2714] dark:text-amber-100 rounded-lg"
            options={(Object.keys(AYANAMSHA_LABELS) as AyanamshaId[]).map((id) => ({
              value: id,
              label: getAyanamshaLabel(id),
            }))}
          />
        </div>

        <div className="text-[11px] font-bold text-[#8C6239] dark:text-amber-300 space-y-1">
          <span className="block">
            {lang === "en" ? "Lunar Month" : lang === "gu" ? "માસ પરંપરા" : "मास परंपरा"}
          </span>
          <ParchmentSelect
            value={s.masaSystem}
            onChange={(val) => apply({ masaSystem: val as MasaSystem })}
            title={lang === "en" ? "Select Lunar Month System" : lang === "gu" ? "માસ પરંપરા પસંદ કરો" : "मास परंपरा चुनें"}
            className="bg-white dark:bg-stone-900 text-[#3E2714] dark:text-amber-100 rounded-lg"
            options={(Object.keys(MASA_SYSTEM_LABELS) as MasaSystem[]).map((id) => ({
              value: id,
              label: getMasaLabel(id),
            }))}
          />
        </div>

        <div className="text-[11px] font-bold text-[#8C6239] dark:text-amber-300 space-y-1">
          <span className="block">
            {lang === "en" ? "Ekadashi Rule" : lang === "gu" ? "એકાદશી મત" : "एकादशी मत"}
          </span>
          <ParchmentSelect
            value={s.ekadashiTradition}
            onChange={(val) => apply({ ekadashiTradition: val as EkadashiTradition })}
            title={lang === "en" ? "Select Ekadashi Tradition" : lang === "gu" ? "એકાદશી મત પસંદ કરો" : "एकादशी मत चुनें"}
            className="bg-white dark:bg-stone-900 text-[#3E2714] dark:text-amber-100 rounded-lg"
            options={(Object.keys(EKADASHI_TRADITION_LABELS) as EkadashiTradition[]).map((id) => ({
              value: id,
              label: getEkadashiLabel(id),
            }))}
          />
        </div>

        {!panchangOnly && (
          <>
            <div className="text-[11px] font-bold text-[#8C6239] dark:text-amber-300 space-y-1">
              <span className="block">{lang === "en" ? "Rahu–Ketu" : lang === "gu" ? "રાહુ–કેતુ" : "राहु–केतु"}</span>
              <ParchmentSelect
                value={s.nodeType}
                onChange={(val) => apply({ nodeType: val as NodeType })}
                title={lang === "en" ? "Select Rahu-Ketu Node" : lang === "gu" ? "રાહુ-કેતુ પસંદ કરો" : "राहु-केतु चुनें"}
                className="bg-white dark:bg-stone-900 text-[#3E2714] dark:text-amber-100 rounded-lg"
                options={(Object.keys(NODE_LABELS) as NodeType[]).map((id) => ({
                  value: id,
                  label: getNodeLabel(id),
                }))}
              />
            </div>
            <div className="text-[11px] font-bold text-[#8C6239] dark:text-amber-300 space-y-1">
              <span className="block">
                {lang === "en" ? "House System" : lang === "gu" ? "ભાવ પદ્ધતિ" : "भाव पद्धति"}
              </span>
              <ParchmentSelect
                value={s.houseSystem}
                onChange={(val) => apply({ houseSystem: val as HouseSystem })}
                title={lang === "en" ? "Select House System" : lang === "gu" ? "ભાવ પદ્ધતિ પસંદ કરો" : "भाव पद्धति चुनें"}
                className="bg-white dark:bg-stone-900 text-[#3E2714] dark:text-amber-100 rounded-lg"
                options={(Object.keys(HOUSE_LABELS) as HouseSystem[]).map((id) => ({
                  value: id,
                  label: getHouseLabel(id),
                }))}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
