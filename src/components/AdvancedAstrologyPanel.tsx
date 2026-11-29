import React, { useMemo, useState } from 'react';
import { KundaliData } from '../types';
import { useLanguage } from '../i18n';
import {
  computeBhriguNandiNadi,
  computeTajikaVarshaphal,
  computeWesternTropical,
  formatPlanetLabel,
  formatDegMin,
} from '../services/advancedAstrology';
import { KundaliChart } from './KundaliChart';
import {
  Compass,
  Sun,
  Globe,
  Sparkles,
  Calendar,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Layers,
} from 'lucide-react';

interface AdvancedAstrologyPanelProps {
  kundali: KundaliData;
}

type ModalityTab = 'bnn' | 'varshaphal' | 'western';

export const AdvancedAstrologyPanel: React.FC<AdvancedAstrologyPanelProps> = ({ kundali }) => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [activeTab, setActiveTab] = useState<ModalityTab>('bnn');
  const currentYear = new Date().getFullYear();
  const birthYear = kundali.birthDate ? new Date(kundali.birthDate).getFullYear() : currentYear - 25;
  const [targetYear, setTargetYear] = useState<number>(Math.max(birthYear, currentYear));

  const bnnReport = useMemo(() => computeBhriguNandiNadi(kundali, cLang), [kundali, cLang]);
  const varshaReport = useMemo(
    () => computeTajikaVarshaphal(kundali, targetYear, cLang),
    [kundali, targetYear, cLang]
  );
  const westernReport = useMemo(() => computeWesternTropical(kundali, cLang), [kundali, cLang]);

  return (
    <div className="space-y-4">
      {/* 3-Modality Square Selector */}
      <div
        className="p-1.5 rounded-2xl border-2 border-[#8C6239]/50 grid grid-cols-1 sm:grid-cols-3 gap-1.5 shadow-xs"
        style={{ backgroundColor: '#FAF2E4' }}
      >
        {[
          {
            id: 'bnn' as ModalityTab,
            title: L('📜 भृगु नंदी नाड़ी (BNN)', '📜 Bhrigu Nandi Nadi', '📜 ભૃગુ નંદી નાડી (BNN)'),
            sub: L('दिशा त्रिकोण • कारक संयोग • गुरु चक्र', 'Directional Trines • Karaka Chains', 'દિશા ત્રિકોણ • કારક સંયોગ • ગુરુ ચક્ર'),
            icon: Compass,
          },
          {
            id: 'varshaphal' as ModalityTab,
            title: L('☀️ ताजिक वर्षफल (Varshaphal)', '☀️ Tajika Varshaphal', '☀️ તાજિક વર્ષફળ (Varshaphal)'),
            sub: L('सौर वर्ष प्रवेश • मुंथा • वर्षेश • सहम', 'Solar Return • Muntha • Sahams', 'સૌર વર્ષ પ્રવેશ • મુંથા • વર્ષેશ • સહમ'),
            icon: Sun,
          },
          {
            id: 'western' as ModalityTab,
            title: L('🌍 वेस्टर्न सयान (Western)', '🌍 Western Tropical', '🌍 વેસ્ટર્ન સાયન (Western)'),
            sub: L('सयान राशियाँ • तत्व • सटीक Aspects', 'Sayana Big 3 • Elements • Aspects', 'સાયન રાશિઓ • તત્વ • સચોટ Aspects'),
            icon: Globe,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="p-2.5 rounded-xl text-left transition cursor-pointer border"
              style={{
                backgroundColor: active ? '#6E1409' : '#FFFDF8',
                color: active ? '#FFFFFF' : '#4A0E0E',
                borderColor: active ? '#6E1409' : 'rgba(140,98,57,0.35)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.title}</span>
              </div>
              <div
                className="text-[10px] mt-0.5 font-semibold"
                style={{ color: active ? '#FFE5B4' : '#735133' }}
              >
                {tab.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: BHRIGU NANDI NADI (BNN)                                    */}
      {/* ================================================================= */}
      {activeTab === 'bnn' && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-2 shadow-xs">
            <h3 className="font-granth font-black text-base text-[#4A0E0E] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B56A00]" />
              <span>{L('भृगु नंदी नाड़ी सार (Bhrigu Nandi Nadi Summary)', 'Bhrigu Nandi Nadi Core Reading', 'ભૃગુ નંદી નાડી સાર')}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#3E2714] leading-relaxed font-medium">
              {bnnReport.nadiSummary}
            </p>
          </div>

          {/* 4 Directional Trines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bnnReport.trines.map((tr) => (
              <div
                key={tr.id}
                className="rounded-2xl border border-[#8C6239]/35 bg-[#FAF2E4] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-granth font-black text-sm text-[#5C3A21]">{tr.directionLabel}</h4>
                    <p className="text-[11px] font-bold text-[#B56A00]">{tr.elementLabel}</p>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#5C3A21] text-[#FFD88A]">
                    {tr.signsLabel}
                  </span>
                </div>

                {tr.planets.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {tr.planets.map((p) => (
                      <span
                        key={p.planet}
                        className="px-2 py-1 rounded-lg text-xs font-bold bg-[#FFFDF8] border border-[#8C6239]/30 text-[#4A0E0E]"
                      >
                        {formatPlanetLabel(p.planet, cLang)} • {formatDegMin(p.degreeInRashi)}
                        {p.isRetrograde ? ' (R)' : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs italic text-[#735133]">
                    {L('कोई जन्म ग्रह स्थित नहीं', 'No natal planets in this trine', 'કોઈ જન્મ ગ્રહ સ્થિત નથી')}
                  </div>
                )}

                <p className="text-xs text-[#3E2714] leading-relaxed">{tr.interpretation}</p>
              </div>
            ))}
          </div>

          {/* Karaka Chains */}
          <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-3">
            <h4 className="font-granth font-black text-sm sm:text-base text-[#4A0E0E] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#B56A00]" />
              <span>{L('नाड़ी कारक श्रृंखला व फलित (Karaka Combinations)', 'Nadi Karaka Chains & Predictions', 'નાડી કારક શ્રૃંખલા અને ફળિત')}</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {bnnReport.karakaChains.map((kc) => (
                <div
                  key={kc.karakaPlanet}
                  className="p-3 rounded-xl bg-[#FAF2E4]/80 border border-[#8C6239]/25 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-xs sm:text-sm text-[#5C3A21]">
                      {formatPlanetLabel(kc.karakaPlanet, cLang)} — {kc.karakaRole}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFFDF8] border border-[#8C6239]/30 text-[#7A1D1D] shrink-0">
                      {kc.baseRashi} {kc.degreeStr}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#735133] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      <strong>{L('त्रिकोण (1-5-9):', 'Trine (1-5-9):', 'ત્રિકોણ:')}</strong>{' '}
                      {kc.trineLinks.length > 0 ? kc.trineLinks.join(', ') : L('स्वतंत्र', 'Solo', 'સ્વતંત્ર')}
                    </span>
                    {kc.nextSignLinks.length > 0 && (
                      <span>
                        <strong>{L('द्वितीय भाव:', 'Next Sign:', 'દ્વિતીય:')}</strong> {kc.nextSignLinks.join(', ')}
                      </span>
                    )}
                    {kc.oppositeLinks.length > 0 && (
                      <span>
                        <strong>{L('सप्तम दृष्टि:', 'Opposite:', 'સપ્તમ:')}</strong> {kc.oppositeLinks.join(', ')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#2C180C] leading-relaxed font-medium">{kc.prediction}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 12-Year Jupiter Progression Cycles */}
          <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FAF2E4] p-4 space-y-2.5">
            <h4 className="font-granth font-black text-sm sm:text-base text-[#4A0E0E] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#B56A00]" />
              <span>{L('१२-वर्षीय गुरु नाड़ी प्रगति चक्र (Jupiter Progression)', '12-Year Jupiter Progression Timeline', '૧૨-વર્ષીય ગુરુ નાડી પ્રગતિ ચક્ર')}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {bnnReport.jupiterCycles.map((cyc) => (
                <div
                  key={cyc.cycleNumber}
                  className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#8C6239]/25 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#6E1409]">{cyc.ageRange}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                      {cyc.activatedSign}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#3E2714] leading-snug">{cyc.theme}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: TAJIKA VARSHAPHAL (SOLAR RETURN)                           */}
      {/* ================================================================= */}
      {activeTab === 'varshaphal' && (
        <div className="space-y-4">
          {/* Year Picker Bar */}
          <div className="rounded-2xl border-2 border-[#8C6239]/45 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-granth font-black text-base text-[#4A0E0E] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#B56A00]" />
                  <span>{L('ताजिक वर्षफल (Solar Return Kundali)', 'Tajika Varshaphal (Annual Solar Return)', 'તાજિક વર્ષફળ (Solar Return)')}</span>
                </h3>
                <p className="text-xs text-[#735133]">
                  {L('सूर्य के जन्म-अंश पर पुनः आगमन की सटीक वार्षिक कुंडली', 'Exact annual chart cast when Sun returns to your natal longitude', 'સૂર્યના જન્મ-અંશ પર પુનઃ આગમનની સચોટ વાર્ષિક કુંડળી')}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTargetYear((y) => Math.max(birthYear, y - 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#F4E8D1] border border-[#8C6239]/40 text-xs font-black text-[#5C3A21] cursor-pointer"
                >
                  − 1
                </button>
                <span className="px-3 py-1.5 rounded-lg bg-[#6E1409] text-white text-sm font-black tabular-nums">
                  {targetYear}
                </span>
                <button
                  type="button"
                  onClick={() => setTargetYear((y) => Math.min(2099, y + 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#F4E8D1] border border-[#8C6239]/40 text-xs font-black text-[#5C3A21] cursor-pointer"
                >
                  + 1
                </button>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#3E2714] leading-relaxed font-medium bg-[#FAF2E4] p-3 rounded-xl border border-[#8C6239]/25">
              {varshaReport.annualSummary}
            </p>

            {/* Key Varsha Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
                <div className="text-[10px] font-bold text-[#8C6239]">{L('वर्ष प्रवेश समय', 'Varsha Pravesh', 'વર્ષ પ્રવેશ')}</div>
                <div className="text-xs font-black text-[#4A0E0E] mt-0.5 tabular-nums">{varshaReport.varshaPraveshLocalStr}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
                <div className="text-[10px] font-bold text-[#8C6239]">{L('मुंथा व भाव', 'Muntha & House', 'મુંથા અને ભાવ')}</div>
                <div className="text-xs font-black text-[#4A0E0E] mt-0.5">
                  {varshaReport.munthaRashi} ({L('भाव', 'H', 'ભાવ')} {varshaReport.munthaHouse})
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
                <div className="text-[10px] font-bold text-[#8C6239]">{L('वर्षेश (Year Lord)', 'Varsheshwara', 'વર્ષેશ (Year Lord)')}</div>
                <div className="text-xs font-black text-[#6E1409] mt-0.5">{varshaReport.varsheshwara}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
                <div className="text-[10px] font-bold text-[#8C6239]">{L('वार्षिक शुभता स्कोर', 'Annual Strength', 'વાર્ષિક શુભતા')}</div>
                <div className="text-sm font-black text-emerald-700 mt-0.5 tabular-nums">{varshaReport.annualScore}%</div>
              </div>
            </div>
          </div>

          {/* Varsha Kundali Chart + Muntha & Varsheshwara */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-3">
              <div className="text-xs font-black text-center text-[#5C3A21] mb-2">
                {L(`वर्ष कुंडली ${targetYear} (मुंथा भाव ${varshaReport.munthaHouse})`, `Varsha Chart ${targetYear} (Muntha H${varshaReport.munthaHouse})`, `વર્ષ કુંડળી ${targetYear} (મુંથા ભાવ ${varshaReport.munthaHouse})`)}
              </div>
              <KundaliChart
                lagnaDegree={varshaReport.varshaKundali.lagnaDegree}
                planets={varshaReport.varshaKundali.planets}
                chartTitle={L(`वर्षफल ${targetYear}`, `Varshaphal ${targetYear}`, `વર્ષફળ ${targetYear}`)}
              />
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div
                className={`p-3.5 rounded-2xl border space-y-1.5 ${
                  varshaReport.munthaPositive
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-black text-[#4A0E0E]">
                  {varshaReport.munthaPositive ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    {L('मुंथा फलादेश', 'Muntha Forecast', 'મુંથા ફળાદેશ')} ({varshaReport.munthaRashi} • {L('स्वामी', 'Lord', 'સ્વામી')}: {varshaReport.munthesh})
                  </span>
                </div>
                <p className="text-xs text-[#2C180C] leading-relaxed">{varshaReport.munthaVerdict}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF2E4] border border-[#8C6239]/30 space-y-1">
                <div className="text-xs font-black text-[#5C3A21]">
                  {L('वर्षेश निर्णय (Varsheshwara):', 'Varsheshwara Selection:', 'વર્ષેશ નિર્ણય:')} {varshaReport.varsheshwara}
                </div>
                <p className="text-xs text-[#3E2714] leading-relaxed">{varshaReport.varsheshwaraReason}</p>
              </div>

              {/* Tajika Yogas */}
              <div className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#8C6239]/35 space-y-2">
                <div className="text-xs font-black text-[#4A0E0E]">
                  {L('ताजिक योग (इत्थसाल / ईसराफ)', 'Tajika Yogas (Ithasala / Easharapha)', 'તાજિક યોગ (ઇત્થસાલ / ઈસરાફ)')}
                </div>
                {varshaReport.yogas.length > 0 ? (
                  <div className="space-y-2">
                    {varshaReport.yogas.map((yg, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-black ${yg.positive ? 'text-emerald-800' : 'text-amber-800'}`}>
                            {yg.name}
                          </span>
                          <span className="text-[10px] font-bold text-[#735133]">Orb {yg.orbStr}</span>
                        </div>
                        <div className="text-[11px] font-bold text-[#5C3A21]">{yg.planets}</div>
                        <p className="text-xs text-[#3E2714]">{yg.verdict}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#735133]">
                    {L('इस वर्ष प्रमुख ग्रह दीप्तांश सीमा से बाहर हैं — फलित मुख्यतः मुंथा, वर्षेश एवं विंशोत्तरी दशा से संचालित होगा।', 'Primary planets are outside tight Deeptamsha orb — annual outcomes follow Muntha, Varsheshwara, and Dashas.', 'મુખ્ય ગ્રહો દીપ્તાંશ મર્યાદા બહાર છે — ફળ મુખ્યત્વે મુંથા અને વર્ષેશથી મળશે.')}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 6 Classical Tajika Sahams */}
          <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-2.5">
            <h4 className="font-granth font-black text-sm text-[#4A0E0E]">
              {L('६ प्रमुख ताजिक सहम (Sensitive Arabic/Tajika Points)', '6 Classical Tajika Sahams', '૬ પ્રમુખ તાજિક સહમ')}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {varshaReport.sahams.map((s) => (
                <div key={s.name} className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25 space-y-0.5">
                  <div className="text-xs font-black text-[#6E1409]">{s.name}</div>
                  <div className="text-xs font-bold text-[#3E2714]">
                    {s.rashi} {s.degreeStr} • {s.lord}
                  </div>
                  <div className="text-[10px] text-[#735133]">{s.meaning}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: WESTERN TROPICAL (SAYANA) & ASPECTS                        */}
      {/* ================================================================= */}
      {activeTab === 'western' && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
            <h3 className="font-granth font-black text-base text-[#4A0E0E] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#B56A00]" />
              <span>{L('वेस्टर्न सयान कुंडली व ग्रह दृष्टियाँ (Western Tropical)', 'Western Tropical Chart & Major Aspects', 'વેસ્ટર્ન સાયન કુંડળી અને Aspects')}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#3E2714] leading-relaxed font-medium">
              {westernReport.profileSummary}
            </p>

            {/* Big Three Cards */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/30 text-center">
                <div className="text-[10px] font-bold text-[#8C6239] uppercase">{L('सयान सूर्य', 'Sun Sign', 'સાયન સૂર્ય')}</div>
                <div className="text-sm font-black text-[#6E1409] mt-0.5">☀️ {westernReport.sunSign}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/30 text-center">
                <div className="text-[10px] font-bold text-[#8C6239] uppercase">{L('सयान चंद्र', 'Moon Sign', 'સાયન ચંદ્ર')}</div>
                <div className="text-sm font-black text-[#5C3A21] mt-0.5">🌙 {westernReport.moonSign}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/30 text-center">
                <div className="text-[10px] font-bold text-[#8C6239] uppercase">{L('सयान लग्न', 'Rising Sign', 'સાયન લગ્ન')}</div>
                <div className="text-sm font-black text-[#5C3A21] mt-0.5">⬆️ {westernReport.risingSign}</div>
              </div>
            </div>

            {/* Elements & Modalities */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-[#FAF2E4]/75 border border-[#8C6239]/25 space-y-1.5">
                <div className="text-xs font-black text-[#5C3A21]">{L('४ तत्व संतुलन (Elements)', '4 Elements Balance', '૪ તત્વ સંતુલન')}</div>
                {(Object.entries(westernReport.elements) as Array<[string, number]>).map(([el, count]) => (
                  <div key={el} className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-bold text-[#3E2714]">
                      <span>{el}</span>
                      <span>{count}/7</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E8D7BC] overflow-hidden">
                      <div className="h-full bg-[#B56A00]" style={{ width: `${Math.round((count / 7) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-[#FAF2E4]/75 border border-[#8C6239]/25 space-y-1.5">
                <div className="text-xs font-black text-[#5C3A21]">{L('३ गुण / गति (Modalities)', '3 Modalities (Modes)', '૩ ગુણ / ગતિ')}</div>
                {(Object.entries(westernReport.modalities) as Array<[string, number]>).map(([mod, count]) => (
                  <div key={mod} className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-bold text-[#3E2714]">
                      <span>{mod}</span>
                      <span>{count}/7</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E8D7BC] overflow-hidden">
                      <div className="h-full bg-[#6E1409]" style={{ width: `${Math.round((count / 7) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Tropical Planet Table */}
          <div className="rounded-2xl border border-[#8C6239]/35 bg-[#FFFDF8] p-4 space-y-2 overflow-x-auto">
            <h4 className="font-granth font-black text-sm text-[#4A0E0E]">
              {L('सयान ग्रह स्थिति (Tropical Positions)', 'Tropical Planetary Positions', 'સાયન ગ્રહ સ્થિતિ')}
            </h4>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#8C6239]/25 text-[#8C6239]">
                  <th className="py-1.5 pr-2">{L('ग्रह', 'Planet', 'ગ્રહ')}</th>
                  <th className="py-1.5 pr-2">{L('सयान राशि', 'Tropical Sign', 'સાયન રાશિ')}</th>
                  <th className="py-1.5 pr-2">{L('अंश', 'Degree', 'અંશ')}</th>
                  <th className="py-1.5">{L('तत्व / गति', 'Element / Mode', 'તત્વ / ગતિ')}</th>
                </tr>
              </thead>
              <tbody>
                {westernReport.planets.map((row) => (
                  <tr key={row.planet} className="border-b border-[#8C6239]/15 text-[#3E2714]">
                    <td className="py-1.5 pr-2 font-black">{row.planet}{row.isRetrograde ? ' (R)' : ''}</td>
                    <td className="py-1.5 pr-2 font-bold text-[#6E1409]">{row.tropicalSign}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{row.degreeStr}</td>
                    <td className="py-1.5 text-[11px] text-[#735133]">{row.element} • {row.modality}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Major Ptolemaic Aspects */}
          <div className="rounded-2xl border border-[#8C6239]/35 bg-[#FAF2E4] p-4 space-y-2.5">
            <h4 className="font-granth font-black text-sm text-[#4A0E0E]">
              {L('सटीक वेस्टर्न दृष्टियाँ (Major Ptolemaic Aspects)', 'Exact Major Aspects (0° / 60° / 90° / 120° / 180°)', 'સચોટ વેસ્ટર્ન Aspects')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {westernReport.aspects.map((asp, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#8C6239]/25 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#4A0E0E]">
                      {asp.p1} <span className="text-base text-[#B56A00]">{asp.symbol}</span> {asp.p2}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        asp.harmony === 'harmonious'
                          ? 'bg-emerald-100 text-emerald-800'
                          : asp.harmony === 'dynamic'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-purple-100 text-purple-900'
                      }`}
                    >
                      {asp.aspectName} • {asp.orbStr}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#3E2714] leading-snug">{asp.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedAstrologyPanel;
