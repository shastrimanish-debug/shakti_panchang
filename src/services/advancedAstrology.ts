import { KundaliData, PlanetPosition, SavedLocation } from '../types';
import {
  RASHIS,
  NAKSHATRAS,
  NAKSHATRA_LORDS,
  normalize360,
  getJulianDay,
  getLahiriAyanamsha,
  getSunMoonSidereal,
} from './astronomy';
import {
  calculateKundali,
  DASHA_ORDER,
  DASHA_YEARS,
  extractCalendarYMD,
  generatePrashnaKundali,
  parseTimeString,
} from './kundali';
import { RASHI_LORDS } from './milan';

function pickL<T>(lang: string, hi: T, en: T, gu: T): T {
  const c = (lang || 'hi').slice(0, 2).toLowerCase();
  if (c === 'en') return en;
  if (c === 'gu') return gu;
  return hi;
}

const PLANET_EN: Record<string, string> = {
  'सूर्य': 'Sun',
  'चंद्र': 'Moon',
  'मंगल': 'Mars',
  'बुध': 'Mercury',
  'गुरु': 'Jupiter',
  'शुक्र': 'Venus',
  'शनि': 'Saturn',
  'राहु': 'Rahu',
  'केतु': 'Ketu',
};

const RASHI_EN = [
  'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const RASHI_GU = [
  'મેષ', 'વૃષભ', 'મિથુન', 'કર્ક',
  'સિંહ', 'કન્યા', 'તુલા', 'વૃશ્ચિક',
  'ધનુ', 'મકર', 'કુંભ', 'મીન',
];

export function formatRashiName(rashiIdx: number, lang: string): string {
  const idx = ((rashiIdx % 12) + 12) % 12;
  return pickL(lang, RASHIS[idx], RASHI_EN[idx], RASHI_GU[idx]);
}

export function formatPlanetLabel(planetHi: string, lang: string): string {
  const c = (lang || 'hi').slice(0, 2).toLowerCase();
  if (c === 'en') return PLANET_EN[planetHi] || planetHi;
  return planetHi;
}

export function formatDegMin(deg: number): string {
  const n = normalize360(deg);
  const d = Math.floor(n % 30);
  const m = Math.floor(((n % 30) - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}'`;
}

// ============================================================================
// 1. BHRIGU NANDI NADI (BNN) ENGINE
// ============================================================================
export interface BnnTrineGroup {
  id: 'east' | 'south' | 'west' | 'north';
  directionLabel: string;
  elementLabel: string;
  signsLabel: string;
  rashiIndices: number[]; // 0-based
  planets: PlanetPosition[];
  interpretation: string;
}

export interface BnnKarakaChain {
  karakaPlanet: string;
  karakaRole: string;
  baseRashi: string;
  degreeStr: string;
  trineLinks: string[];
  nextSignLinks: string[];
  oppositeLinks: string[];
  prediction: string;
}

export interface BnnJupiterCycle {
  ageRange: string;
  cycleNumber: number;
  activatedSign: string;
  planetsActivated: string[];
  theme: string;
}

export interface BnnReport {
  trines: BnnTrineGroup[];
  karakaChains: BnnKarakaChain[];
  jupiterCycles: BnnJupiterCycle[];
  nadiSummary: string;
}

function getBnnPairReading(base: string, linked: string, lang: string): string {
  const pair = [base, linked].sort().join('+');
  const map: Record<string, [string, string, string]> = {
    'गुरु+सूर्य': [
      'पिता व प्रशासन से सम्मान, आध्यात्मिक तेज एवं राजकीय प्रतिष्ठा योग।',
      'Respect from elders/government, dharmic radiance, and leadership yoga.',
      'પિતા અને સરકારથી સન્માન, આધ્યાત્મિક તેજ અને પ્રતિષ્ઠા યોગ.',
    ],
    'गुरु+शनि': [
      'ब्रह्म योग / धर्म-कर्माधिपति नाड़ी संयोग — धैर्यपूर्ण कर्म से स्थायी उच्च पद व मान-सम्मान।',
      'Dharma-Karma Nadi Yoga — disciplined work builds lasting status and authority.',
      'ધર્મ-કર્મ નાડી યોગ — ધીરજપૂર્વકના કર્મથી સ્થાયી ઉચ્ચ પદ અને સન્માન.',
    ],
    'गुरु+शुक्र': [
      'लक्ष्मी-नारायण नाड़ी योग — धन, कला, सद्गृहस्थी व भोग-ऐश्वर्य में वृद्धि।',
      'Lakshmi-Narayana Nadi link — prosperity, harmonious wealth, comfort, and refinement.',
      'લક્ષ્મી-નારાયણ નાડી યોગ — ધન, કલા, સુખી ગૃહસ્થ અને સમૃદ્ધિમાં વૃદ્ધિ.',
    ],
    'गुरु+बुध': [
      'विद्वत्ता, लेखन, शिक्षण, सलाहकारी व व्यापारिक बुद्धि का उत्कृष्ट योग।',
      'Scholarship, teaching, advisory, and sharp commercial intelligence.',
      'વિદ્વત્તા, શિક્ષણ, સલાહકારી અને વ્યાપારિક બુદ્ધિનો ઉત્તમ યોગ.',
    ],
    'गुरु+मंगल': [
      'भूमि-भवन लाभ, साहसी निर्णय, तकनीकी/चिकित्सा नेतृत्व एवं न्यायप्रिय स्वभाव।',
      'Property gains, bold leadership, technical/medical command, and righteous courage.',
      'જમીન-મકાન લાભ, સાહસી નિર્ણય અને નેતૃત્વ યોગ.',
    ],
    'गुरु+चंद्र': [
      'गजकेसरी नाड़ी प्रवाह — यात्रा, जनसंपर्क, करुणा व लोक-सम्मान।',
      'Gajakesari Nadi flow — travel, public goodwill, empathy, and emotional wisdom.',
      'ગજકેસરી નાડી પ્રવાહ — યાત્રા, જનસંપર્ક અને લોક-સન્માન.',
    ],
    'गुरु+राहु': [
      'विदेश संबंध, शोध, आधुनिक तकनीक या लीक से हटकर बड़े कार्य में उन्नति।',
      'Foreign connections, research, unconventional scale, or modern technology breakthrough.',
      'વિદેશ સંબંધ, સંશોધન અથવા આધુનિક ટેકનોલોજીમાં મોટી પ્રગતિ.',
    ],
    'गुरु+केतु': [
      'गहन आध्यात्मिक अंतर्दृष्टि, ज्योतिष-मंत्र साधना व गूढ़ ज्ञान की सिद्धि।',
      'Deep spiritual insight, Vedic sciences, intuition, and liberating wisdom.',
      'ઊંડી આધ્યાત્મિક દ્રષ્ટિ, જ્યોતિષ-મંત્ર સાધના અને ગૂઢ જ્ઞાનની સિદ્ધિ.',
    ],
    'शनि+शुक्र': [
      'प्रबल धन-कर्म योग — कर्म के माध्यम से स्थायी संपत्ति, वाहन व विलासिता का उदय।',
      'Strong Karma-Wealth yoga — steady career effort yields lasting assets and luxury.',
      'પ્રબળ ધન-કર્મ યોગ — કર્મ દ્વારા સ્થાયી સંપત્તિ અને સુખ-સાધનોનો ઉદય.',
    ],
    'शनि+बुध': [
      'व्यवसाय, लेखा, सॉफ्टवेयर, व्यापार व सूक्ष्म विश्लेषण में विशेष निपुणता।',
      'Business acumen, accounting, software, commerce, and analytical mastery.',
      'વ્યવસાય, હિસાબ, સોફ્ટવેર અને સૂક્ષ્મ વિશ્લેષણમાં નિપુણતા.',
    ],
    'शनि+मंगल': [
      'इंजीनियरिंग, निर्माण, रियल एस्टेट या संघर्ष के बाद बड़ा कर्म-परिवर्तन; क्रोध पर संयम रखें।',
      'Engineering, real estate, or intense career breakthroughs after grit; temper patience.',
      'એન્જિનિયરિંગ, બાંધકામ અથવા સંઘર્ષ બાદ મોટું કર્મ-પરિવર્તન; ક્રોધ પર સંયમ રાખો.',
    ],
    'शनि+राहु': [
      'विदेशी करियर, बड़े उद्योग, डिजिटल प्लेटफॉर्म व विशाल महत्वाकांक्षा का संकेत।',
      'Foreign career, large-scale industry, digital platforms, and massive ambition.',
      'વિદેશી કરિયર, મોટા ઉદ્યોગ અને ડિજિટલ પ્લેટફોર્મમાં પ્રગતિ.',
    ],
    'शनि+केतु': [
      'कर्म में बार-बार मोड़, परामर्श/आध्यात्मिक कार्य या स्वतंत्र विशेषज्ञता से सफलता।',
      'Career pivots favoring independent mastery, consulting, healing, or spiritual service.',
      'કર્મમાં વળાંક, સ્વતંત્ર નિષ્ણાતતા અથવા આધ્યાत्मિક સેવાથી સફળતા.',
    ],
    'बुध+शुक्र': [
      'लक्ष्मी-सरस्वती संयोग — व्यापार, मीडिया, कला, वित्त व मधुर वाणी से धन लाभ।',
      'Lakshmi-Saraswati Nadi link — business, arts, finance, and persuasive speech bring wealth.',
      'લક્ષ્મી-સરસ્વતી સંયોગ — વેપાર, કલા, ફાઇનાન્સ અને મધુર વાણીથી ધનલાભ.',
    ],
  };

  if (map[pair]) {
    return pickL(lang, map[pair][0], map[pair][1], map[pair][2]);
  }
  return pickL(
    lang,
    `${base} एवं ${linked} का त्रिकोणात्मक नाड़ी संबंध जीवन में इन दोनों कारकों का संयुक्त प्रभाव देता है।`,
    `Trinal Nadi link between ${formatPlanetLabel(base, 'en')} and ${formatPlanetLabel(linked, 'en')} merges their significations across life events.`,
    `${base} અને ${linked} નો ત્રિકોણાત્મક નાડી સંબંધ બંને કારકોનો સંયુક્ત પ્રભાવ આપે છે.`
  );
}

export function computeBhriguNandiNadi(kundali: KundaliData, lang: string = 'hi'): BnnReport {
  const trineSpecs: Array<{
    id: 'east' | 'south' | 'west' | 'north';
    directionLabel: string;
    elementLabel: string;
    signsLabel: string;
    rashiIndices: number[];
    emptyNote: string;
    activeNote: string;
  }> = [
    {
      id: 'east',
      directionLabel: pickL(lang, 'पूर्व दिशा त्रिकोण (१-५-९)', 'East Directional Trine (1-5-9)', 'પૂર્વ દિશા ત્રિકોણ (૧-૫-૯)'),
      elementLabel: pickL(lang, 'अग्नि तत्व • धर्म त्रिकोण', 'Fire Element • Dharma Trine', 'અગ્નિ તત્વ • ધર્મ ત્રિકોણ'),
      signsLabel: `${formatRashiName(0, lang)} • ${formatRashiName(4, lang)} • ${formatRashiName(8, lang)}`,
      rashiIndices: [0, 4, 8],
      emptyNote: pickL(lang, 'इस त्रिकोण में कोई जन्म ग्रह नहीं — गोचर गुरु के प्रवेश पर धर्म-यात्रा व नए संकल्प जागृत होते हैं।', 'No natal planets here — Guru transits ignite new initiatives and spiritual purpose.', 'આ ત્રિકોણમાં કોઈ જન્મ ગ્રહ નથી — ગુરુ ગોચર વખતે નવા સંકલ્પ જાગૃત થાય છે.'),
      activeNote: pickL(lang, 'नेतृत्व, धर्म, आत्मबल, संतान व भाग्य का प्रबल अग्नि-प्रवाह सक्रिय है।', 'Strong fire-flow activating leadership, dharma, vitality, and fortune.', 'નેતૃત્વ, ધર્મ, આત્મબળ અને ભાગ્યનો પ્રબળ અગ્નિ-પ્રવાહ સક્રિય છે.'),
    },
    {
      id: 'south',
      directionLabel: pickL(lang, 'दक्षिण दिशा त्रिकोण (२-६-१०)', 'South Directional Trine (2-6-10)', 'દક્ષિણ દિશા ત્રિકોણ (૨-૬-૧૦)'),
      elementLabel: pickL(lang, 'पृथ्वी तत्व • अर्थ त्रिकोण', 'Earth Element • Artha Trine', 'પૃથ્વી તત્વ • અર્થ ત્રિકોણ'),
      signsLabel: `${formatRashiName(1, lang)} • ${formatRashiName(5, lang)} • ${formatRashiName(9, lang)}`,
      rashiIndices: [1, 5, 9],
      emptyNote: pickL(lang, 'पृथ्वी त्रिकोण शांत है — धैर्य और व्यावहारिक योजना से आर्थिक स्थिरता बढ़ती है।', 'Calm Earth trine — structured planning steadily grows finances.', 'પૃથ્વી ત્રિકોણ શાંત છે — વ્યવહારિક આયોજનથી આર્થિક સ્થિરતા વધે છે.'),
      activeNote: pickL(lang, 'कर्म, स्थायी संपत्ति, धन संचय एवं व्यावहारिक उपलब्धि का मुख्य केंद्र।', 'Core engine of career execution, tangible wealth, and material stability.', 'કર્મ, સ્થાયી સંપત્તિ, ધન સંચય અને વ્યવહારિક સિદ્ધિનું મુખ્ય કેન્દ્ર.'),
    },
    {
      id: 'west',
      directionLabel: pickL(lang, 'पश्चिम दिशा त्रिकोण (३-७-११)', 'West Directional Trine (3-7-11)', 'પશ્ચિમ દિશા ત્રિકોણ (૩-૭-૧૧)'),
      elementLabel: pickL(lang, 'वायु तत्व • काम त्रिकोण', 'Air Element • Kama Trine', 'વાયુ તત્વ • કામ ત્રિકોણ'),
      signsLabel: `${formatRashiName(2, lang)} • ${formatRashiName(6, lang)} • ${formatRashiName(10, lang)}`,
      rashiIndices: [2, 6, 10],
      emptyNote: pickL(lang, 'वायु त्रिकोण मुक्त है — साझेदारी व नेटवर्किंग के समय गोचर का विशेष ध्यान रखें।', 'Open Air trine — monitor transits when signing partnerships or expanding networks.', 'વાયુ ત્રિકોણ મુક્ત છે — ભાગીદારી અને નેટવર્કિંગ સમયે ગોચર ધ્યાનમાં રાખો.'),
      activeNote: pickL(lang, 'व्यापार, संवाद, साझेदारी, समाज व बहुमुखी लाभ का सशक्त वायु प्रवाह।', 'Vibrant air-flow driving trade, communication, partnerships, and multi-channel gains.', 'વેપાર, સંવાદ, ભાગીદારી અને બહુમુખી લાભનો સશક્ત વાયુ પ્રવાહ.'),
    },
    {
      id: 'north',
      directionLabel: pickL(lang, 'उत्तर दिशा त्रिकोण (४-८-१२)', 'North Directional Trine (4-8-12)', 'ઉત્તર દિશા ત્રિકોણ (૪-૮-૧૨)'),
      elementLabel: pickL(lang, 'जल तत्व • मोक्ष त्रिकोण', 'Water Element • Moksha Trine', 'જળ તત્વ • મોક્ષ ત્રિકોણ'),
      signsLabel: `${formatRashiName(3, lang)} • ${formatRashiName(7, lang)} • ${formatRashiName(11, lang)}`,
      rashiIndices: [3, 7, 11],
      emptyNote: pickL(lang, 'जल त्रिकोण निर्मल है — ध्यान, तीर्थयात्रा व पारिवारिक शांति से आंतरिक बल बढ़ता है।', 'Clear Water trine — meditation and family harmony deepen inner clarity.', 'જળ ત્રિકોણ નિર્મળ છે — ધ્યાન અને પારિવારિક શાંતિથી આંતરિક બળ વધે છે.'),
      activeNote: pickL(lang, 'गृह सुख, अंतर्ज्ञान, शोध, आध्यात्मिक गहराई एवं विदेश संबंध का प्रबल योग।', 'Deep intuitive current supporting home comfort, research, healing, and foreign links.', 'ગૃહ સુખ, અંતર્જ્ઞાન, સંશોધન અને આધ્યાત્મિક ઊંડાણનો પ્રબળ યોગ.'),
    },
  ];

  const trines: BnnTrineGroup[] = trineSpecs.map((spec) => {
    const grp = kundali.planets
      .filter((p) => spec.rashiIndices.includes((p.rashiNumber - 1 + 12) % 12))
      .sort((a, b) => a.degreeInRashi - b.degreeInRashi);
    return {
      id: spec.id,
      directionLabel: spec.directionLabel,
      elementLabel: spec.elementLabel,
      signsLabel: spec.signsLabel,
      rashiIndices: spec.rashiIndices,
      planets: grp,
      interpretation: grp.length > 0 ? spec.activeNote : spec.emptyNote,
    };
  });

  const karakaDefs: Array<{ planet: string; role: string }> = [
    { planet: 'गुरु', role: pickL(lang, 'जीव कारक (स्वयं / जीवन पथ)', 'Jeeva Karaka (Self & Life Path)', 'જીવ કારક (સ્વયં / જીવન પથ)') },
    { planet: 'शनि', role: pickL(lang, 'कर्म कारक (व्यवसाय / आजीविका)', 'Karma Karaka (Career & Duty)', 'કર્મ કારક (વ્યવસાય / આજીવિકા)') },
    { planet: 'शुक्र', role: pickL(lang, 'धन, लक्ष्मी व दाम्पत्य कारक', 'Wealth, Luxury & Spouse Karaka', 'ધન, લક્ષ્મી અને દાંપત્ય કારક') },
    { planet: 'बुध', role: pickL(lang, 'बुद्धि, विद्या व व्यापार कारक', 'Intellect, Education & Trade', 'બુદ્ધિ, વિદ્યા અને વેપાર કારક') },
    { planet: 'मंगल', role: pickL(lang, 'भूमि, पराक्रम व ऊर्जा कारक', 'Property, Energy & Courage', 'ભૂમિ, પરાક્રમ અને ઊર્જા કારક') },
    { planet: 'चंद्र', role: pickL(lang, 'मन, माता व यात्रा कारक', 'Mind, Mother & Travel', 'મન, માતા અને યાત્રા કારક') },
  ];

  const karakaChains: BnnKarakaChain[] = karakaDefs.map((kd) => {
    const base = kundali.planets.find((p) => p.planet === kd.planet);
    if (!base) {
      return {
        karakaPlanet: kd.planet,
        karakaRole: kd.role,
        baseRashi: '-',
        degreeStr: '-',
        trineLinks: [],
        nextSignLinks: [],
        oppositeLinks: [],
        prediction: '',
      };
    }
    const baseIdx = (base.rashiNumber - 1 + 12) % 12;
    const trineSet = new Set([baseIdx, (baseIdx + 4) % 12, (baseIdx + 8) % 12]);
    const nextIdx = (baseIdx + 1) % 12;
    const oppIdx = (baseIdx + 6) % 12;

    const trinePlanets = kundali.planets
      .filter((p) => p.planet !== base.planet && trineSet.has((p.rashiNumber - 1 + 12) % 12))
      .sort((a, b) => a.degreeInRashi - b.degreeInRashi);

    const nextPlanets = kundali.planets.filter(
      (p) => p.planet !== base.planet && ((p.rashiNumber - 1 + 12) % 12) === nextIdx
    );

    const oppPlanets = kundali.planets.filter(
      (p) => p.planet !== base.planet && ((p.rashiNumber - 1 + 12) % 12) === oppIdx
    );

    const primaryPartner = trinePlanets[0] || nextPlanets[0] || oppPlanets[0];
    const prediction = primaryPartner
      ? getBnnPairReading(base.planet, primaryPartner.planet, lang)
      : pickL(
          lang,
          `${base.planet} (${formatRashiName(baseIdx, lang)}) स्वतंत्र रूप से स्थित है — यह अपने नैसर्गिक गुणों का शुद्ध व सीधा फल गोचर के अनुसार देता है।`,
          `${formatPlanetLabel(base.planet, 'en')} sits unencumbered in ${formatRashiName(baseIdx, 'en')} — expressing its pure natural qualities directly during transits.`,
          `${base.planet} (${formatRashiName(baseIdx, 'gu')}) સ્વતંત્ર સ્થિતિમાં છે — ગોચર અનુસાર પોતાના શુદ્ધ નૈસર્ગિક ફળ આપે છે.`
        );

    return {
      karakaPlanet: kd.planet,
      karakaRole: kd.role,
      baseRashi: formatRashiName(baseIdx, lang),
      degreeStr: formatDegMin(base.degreeInRashi),
      trineLinks: trinePlanets.map((p) => `${formatPlanetLabel(p.planet, lang)} (${formatDegMin(p.degreeInRashi)})`),
      nextSignLinks: nextPlanets.map((p) => formatPlanetLabel(p.planet, lang)),
      oppositeLinks: oppPlanets.map((p) => formatPlanetLabel(p.planet, lang)),
      prediction,
    };
  });

  // 12-Year Jupiter Progression (BNN Age Cycle)
  const jup = kundali.planets.find((p) => p.planet === 'गुरु');
  const jupStartIdx = jup ? (jup.rashiNumber - 1 + 12) % 12 : 0;
  const jupiterCycles: BnnJupiterCycle[] = [];
  for (let i = 0; i < 6; i++) {
    const signIdx = (jupStartIdx + i) % 12;
    const cycleStart = i * 12;
    const cycleEnd = cycleStart + 12;
    const trineSet = new Set([signIdx, (signIdx + 4) % 12, (signIdx + 8) % 12]);
    const activated = kundali.planets
      .filter((p) => trineSet.has((p.rashiNumber - 1 + 12) % 12))
      .map((p) => formatPlanetLabel(p.planet, lang));

    jupiterCycles.push({
      cycleNumber: i + 1,
      ageRange: pickL(lang, `${cycleStart}–${cycleEnd} वर्ष`, `Age ${cycleStart}–${cycleEnd}`, `${cycleStart}–${cycleEnd} વર્ષ`),
      activatedSign: formatRashiName(signIdx, lang),
      planetsActivated: activated,
      theme:
        activated.length > 0
          ? pickL(
              lang,
              `गुरु चक्र #${i + 1}: ${formatRashiName(signIdx, lang)} राशि से ${activated.join(', ')} सक्रिय — महत्वपूर्ण जीवन परिवर्तन व अवसर।`,
              `Jupiter Cycle #${i + 1}: Activates ${activated.join(', ')} via ${formatRashiName(signIdx, 'en')} trine — key milestones & growth.`,
              `ગુરુ ચક્ર #${i + 1}: ${formatRashiName(signIdx, 'gu')} રાશિથી ${activated.join(', ')} સક્રિય — મહત્વપૂર્ણ જીવન પરિવર્તન.`
            )
          : pickL(
              lang,
              `गुरु चक्र #${i + 1}: स्थिरता, आंतरिक विकास एवं नए आधार निर्माण का काल।`,
              `Jupiter Cycle #${i + 1}: Steady consolidation, inner growth, and fresh foundation building.`,
              `ગુરુ ચક્ર #${i + 1}: સ્થિરતા, આંતરિક વિકાસ અને નવા આધાર નિર્માણનો સમય.`
            ),
    });
  }

  const dominantTrine = [...trines].sort((a, b) => b.planets.length - a.planets.length)[0];
  const nadiSummary = pickL(
    lang,
    `भृगु नंदी नाड़ी के अनुसार आपकी कुंडली में "${dominantTrine.directionLabel}" सर्वाधिक बलवान है (${dominantTrine.planets.length} ग्रह सक्रिय)। जीव कारक गुरु व कर्म कारक शनि के त्रिकोण संबंध आपके प्रमुख जीवन पथ व करियर उत्कर्ष को निर्देशित करते हैं।`,
    `Per Bhrigu Nandi Nadi, your "${dominantTrine.directionLabel}" is the strongest directional hub (${dominantTrine.planets.length} planets active). Trinal degree-links from Jupiter (Jeeva) and Saturn (Karma) govern your core destiny and career milestones.`,
    `ભૃગુ નંદી નાડી અનુસાર તમારી કુંડળીમાં "${dominantTrine.directionLabel}" સૌથી બળવાન છે (${dominantTrine.planets.length} ગ્રહો સક્રિય). જીવ કારક ગુરુ અને કર્મ કારક શનિના ત્રિકોણ સંબંધો તમારા જીવન પથને દિશા આપે છે.`
  );

  return { trines, karakaChains, jupiterCycles, nadiSummary };
}

// ============================================================================
// 2. TAJIKA VARSHAPHAL (SOLAR RETURN) ENGINE
// ============================================================================
export interface TajikaSahamItem {
  name: string;
  meaning: string;
  rashi: string;
  degreeStr: string;
  lord: string;
}

export interface TajikaYogaItem {
  name: string;
  planets: string;
  orbStr: string;
  verdict: string;
  positive: boolean;
}

export interface VarshaphalReport {
  targetYear: number;
  completedAge: number;
  varshaPraveshUtc: Date;
  varshaPraveshLocalStr: string;
  isDayReturn: boolean;
  varshaKundali: KundaliData;
  munthaRashi: string;
  munthaHouse: number;
  munthesh: string;
  munthaVerdict: string;
  munthaPositive: boolean;
  varsheshwara: string;
  varsheshwaraReason: string;
  sahams: TajikaSahamItem[];
  yogas: TajikaYogaItem[];
  annualScore: number;
  annualSummary: string;
}

const TAJIKA_DEEPTAMSHA: Record<string, number> = {
  'सूर्य': 15,
  'चंद्र': 12,
  'मंगल': 8,
  'बुध': 7,
  'गुरु': 9,
  'शुक्र': 7,
  'शनि': 9,
};

function signedAngleDiff(a: number, b: number): number {
  let d = normalize360(a - b);
  if (d > 180) d -= 360;
  return d;
}

export function computeTajikaVarshaphal(
  kundali: KundaliData,
  targetYear: number,
  lang: string = 'hi'
): VarshaphalReport {
  const natalSun = kundali.planets.find((p) => p.planet === 'सूर्य');
  const natalSunLon = natalSun ? natalSun.degree : 0;
  const { y: birthYear, m: birthMonth, d: birthDay } = extractCalendarYMD(kundali.birthDate);
  const completedAge = Math.max(0, targetYear - birthYear);

  // Initial bracket: ±3 days around birthday in targetYear
  const approxCenter = Date.UTC(targetYear, birthMonth, birthDay, 12, 0, 0);
  let low = approxCenter - 3.5 * 86400000;
  let high = approxCenter + 3.5 * 86400000;

  // Binary search for exact Sidereal Solar Return instant (sub-second accuracy)
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    const sunMid = getSunMoonSidereal(new Date(mid)).sunSidereal;
    const diff = signedAngleDiff(sunMid, natalSunLon);
    if (diff < 0) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const returnUtcMs = (low + high) / 2;
  const varshaPraveshUtc = new Date(returnUtcMs);
  const tz = kundali.timezoneHours ?? 5.5;
  const localMs = returnUtcMs + tz * 3600000;
  const localDt = new Date(localMs);

  const ly = localDt.getUTCFullYear();
  const lm = localDt.getUTCMonth();
  const ld = localDt.getUTCDate();
  const lh = localDt.getUTCHours();
  const lmin = localDt.getUTCMinutes();
  const isDayReturn = lh >= 6 && lh < 18;

  const localTimeStr = `${String(lh).padStart(2, '0')}:${String(lmin).padStart(2, '0')}`;
  const varshaPraveshLocalStr = `${String(ld).padStart(2, '0')}/${String(lm + 1).padStart(2, '0')}/${ly} • ${localTimeStr}`;

  const varshaKundali = calculateKundali(
    `${kundali.name} (Varsha ${targetYear})`,
    new Date(ly, lm, ld, 12, 0, 0),
    localTimeStr,
    kundali.birthPlace,
    kundali.latitude,
    kundali.longitude,
    tz
  );

  // Muntha calculation
  const natalLagnaIdx = (kundali.lagnaRashiNumber - 1 + 12) % 12;
  const munthaIdx = (natalLagnaIdx + completedAge) % 12;
  const varshaLagnaIdx = (varshaKundali.lagnaRashiNumber - 1 + 12) % 12;
  const munthaHouse = ((munthaIdx - varshaLagnaIdx + 12) % 12) + 1;
  const munthaRashi = formatRashiName(munthaIdx, lang);
  const munthesh = RASHI_LORDS[munthaIdx] || 'गुरु';
  const munthaPositive = [1, 2, 3, 5, 9, 10, 11].includes(munthaHouse);

  const munthaVerdict = munthaPositive
    ? pickL(
        lang,
        `मुंथा भाव ${munthaHouse} (${munthaRashi}) में अत्यंत शुभ है — इस वर्ष पदोन्नति, धन वृद्धि, सम्मान व मनोरथ सिद्धि के प्रबल योग हैं।`,
        `Muntha in House ${munthaHouse} (${munthaRashi}) is highly auspicious — promising promotion, gains, honor, and success this year.`,
        `મુંથા ભાવ ${munthaHouse} (${munthaRashi}) માં અત્યંત શુભ છે — આ વર્ષે બઢતી, ધન વૃદ્ધિ અને સન્માનના પ્રબળ યોગ છે.`
      )
    : pickL(
        lang,
        `मुंथा भाव ${munthaHouse} (${munthaRashi}) में सावधानी का संकेत देती है — अनावश्यक जोखिम से बचें, स्वास्थ्य का ध्यान रखें और मुंथेश (${munthesh}) के उपाय करें।`,
        `Muntha in House ${munthaHouse} (${munthaRashi}) advises steady caution — avoid impulsive risks, guard health, and propitiate Muntha Lord (${formatPlanetLabel(munthesh, 'en')}).`,
        `મુંથા ભાવ ${munthaHouse} (${munthaRashi}) માં સાવધાની સૂચવે છે — જોખમ ટાળો, સ્વાસ્થ્ય જાળવો અને મુંથેશ (${munthesh}) ના ઉપાય કરો.`
      );

  // Varsheshwara (Panchadhikari selection)
  const varshaLagnesh = RASHI_LORDS[varshaLagnaIdx] || 'सूर्य';
  const natalLagnesh = RASHI_LORDS[natalLagnaIdx] || 'सूर्य';
  const candidates = [munthesh, varshaLagnesh, natalLagnesh];
  let varsheshwara = munthesh;
  let bestScore = -1;
  for (const cand of candidates) {
    const cp = varshaKundali.planets.find((p) => p.planet === cand);
    if (!cp) continue;
    let sc = 10;
    if ([1, 4, 5, 7, 9, 10, 11].includes(cp.house)) sc += 8;
    if ([6, 8, 12].includes(cp.house)) sc -= 5;
    if (!cp.isRetrograde) sc += 3;
    if (sc > bestScore) {
      bestScore = sc;
      varsheshwara = cand;
    }
  }
  const varsheshwaraReason = pickL(
    lang,
    `पंच-अधिकारी बल (मुंथेश ${munthesh}, वर्ष लग्नेश ${varshaLagnesh}, जन्म लग्नेश ${natalLagnesh}) में सर्वाधिक प्रभावी ग्रह।`,
    `Strongest among Panchadhikari office-bearers (Muntha Lord ${formatPlanetLabel(munthesh, 'en')}, Varsha Lagna Lord ${formatPlanetLabel(varshaLagnesh, 'en')}, Natal Lord ${formatPlanetLabel(natalLagnesh, 'en')}).`,
    `પંચ-અધિકારી બળ (મુંથેશ ${munthesh}, વર્ષ લગ્નેશ ${varshaLagnesh}, જન્મ લગ્નેશ ${natalLagnesh}) માં સૌથી પ્રબળ ગ્રહ.`
  );

  // 6 Classical Tajika Sahams
  const pLon = (name: string) => varshaKundali.planets.find((p) => p.planet === name)?.degree ?? 0;
  const lag = varshaKundali.lagnaDegree;
  const sunL = pLon('सूर्य');
  const moonL = pLon('चंद्र');
  const jupL = pLon('गुरु');
  const venL = pLon('शुक्र');
  const satL = pLon('शनि');
  const marL = pLon('मंगल');
  const merL = pLon('बुध');

  const calcSaham = (a: number, b: number, c: number) => normalize360(a - b + c);
  const punyaDeg = isDayReturn ? calcSaham(moonL, sunL, lag) : calcSaham(sunL, moonL, lag);
  const vidyaDeg = isDayReturn ? calcSaham(sunL, moonL, lag) : calcSaham(moonL, sunL, lag);
  const yashasDeg = isDayReturn ? calcSaham(jupL, punyaDeg, lag) : calcSaham(punyaDeg, jupL, lag);
  const vivahaDeg = isDayReturn ? calcSaham(venL, satL, lag) : calcSaham(satL, venL, lag);
  const karmaDeg = isDayReturn ? calcSaham(marL, merL, lag) : calcSaham(merL, marL, lag);
  const secondCusp = normalize360(lag + 30);
  const secondLord = RASHI_LORDS[(varshaLagnaIdx + 1) % 12] || 'शुक्र';
  const dhanDeg = calcSaham(secondCusp, pLon(secondLord), lag);

  const makeSaham = (name: string, meaning: string, deg: number): TajikaSahamItem => {
    const rIdx = Math.floor(normalize360(deg) / 30) % 12;
    return {
      name,
      meaning,
      rashi: formatRashiName(rIdx, lang),
      degreeStr: formatDegMin(deg),
      lord: formatPlanetLabel(RASHI_LORDS[rIdx] || 'गुरु', lang),
    };
  };

  const sahams: TajikaSahamItem[] = [
    makeSaham(pickL(lang, 'पुण्य सहम', 'Punya Saham', 'પુણ્ય સહમ'), pickL(lang, 'भाग्य, पुण्य व समग्र सफलता', 'Fortune & overall blessing', 'ભાગ્ય અને સમગ્ર સફળતા'), punyaDeg),
    makeSaham(pickL(lang, 'कर्म सहम', 'Karma Saham', 'કર્મ સહમ'), pickL(lang, 'करियर, पदोन्नति व व्यवसाय', 'Career, promotion & work', 'કરિયર, બઢતી અને વ્યવસાય'), karmaDeg),
    makeSaham(pickL(lang, 'धन सहम', 'Artha / Dhan Saham', 'ધન સહમ'), pickL(lang, 'धन आगमन व आर्थिक लाभ', 'Wealth inflow & savings', 'ધન આગમન અને આર્થિક લાભ'), dhanDeg),
    makeSaham(pickL(lang, 'यश सहम', 'Yashas Saham', 'યશ સહમ'), pickL(lang, 'मान-सम्मान व कीर्ति', 'Fame, recognition & honor', 'માન-સન્માન અને કીર્તિ'), yashasDeg),
    makeSaham(pickL(lang, 'विद्या सहम', 'Vidya Saham', 'વિદ્યા સહમ'), pickL(lang, 'शिक्षा, परीक्षा व शोध', 'Education, exams & skill', 'શિક્ષણ, પરીક્ષા અને શોધ'), vidyaDeg),
    makeSaham(pickL(lang, 'विवाह सहम', 'Vivaha Saham', 'વિવાહ સહમ'), pickL(lang, 'विवाह, प्रेम व साझेदारी', 'Marriage & partnerships', 'લગ્ન, પ્રેમ અને ભાગીદારી'), vivahaDeg),
  ];

  // Tajika Yogas (Ithasala / Easharapha between Varsha Lagnesh and key lords)
  const yogas: TajikaYogaItem[] = [];
  const checkPairs: Array<[string, string, string]> = [
    [varshaLagnesh, munthesh, pickL(lang, 'वर्ष लग्नेश – मुंथेश', 'Varsha Lagna Lord – Muntha Lord', 'વર્ષ લગ્નેશ – મુંથેશ')],
    [varshaLagnesh, RASHI_LORDS[(varshaLagnaIdx + 9) % 12] || 'शनि', pickL(lang, 'लग्नेश – कर्मेश (दशमेश)', 'Lagnesh – Career Lord (10th)', 'લગ્નેશ – કર્મેશ (દશમેશ)')],
    [varshaLagnesh, RASHI_LORDS[(varshaLagnaIdx + 10) % 12] || 'गुरु', pickL(lang, 'लग्नेश – लाभेश (एकादशेश)', 'Lagnesh – Gains Lord (11th)', 'લગ્નેશ – લાભેશ (એકાદશેશ)')],
  ];

  const seenYoga = new Set<string>();
  for (const [p1Name, p2Name, roleLabel] of checkPairs) {
    if (p1Name === p2Name || seenYoga.has(`${p1Name}-${p2Name}`)) continue;
    seenYoga.add(`${p1Name}-${p2Name}`);
    const p1 = varshaKundali.planets.find((p) => p.planet === p1Name);
    const p2 = varshaKundali.planets.find((p) => p.planet === p2Name);
    if (!p1 || !p2) continue;

    const orbLimit = ((TAJIKA_DEEPTAMSHA[p1Name] ?? 8) + (TAJIKA_DEEPTAMSHA[p2Name] ?? 8)) / 2;
    const degDiff = Math.abs(p1.degreeInRashi - p2.degreeInRashi);
    if (degDiff <= orbLimit) {
      const faster = p1.speed >= p2.speed ? p1 : p2;
      const slower = faster === p1 ? p2 : p1;
      const isIthasala = faster.degreeInRashi < slower.degreeInRashi;
      yogas.push({
        name: isIthasala
          ? pickL(lang, 'इत्थसाल योग (शुभ सिद्धि)', 'Ithasala Yoga (Applying Success)', 'ઇત્થસાલ યોગ (શુભ સિદ્ધિ)')
          : pickL(lang, 'ईसराफ योग (विचलन / प्रयास)', 'Easharapha Yoga (Separating)', 'ઈસરાફ યોગ (અતિરિક્ત પ્રયાસ)'),
        planets: `${roleLabel} (${formatPlanetLabel(p1Name, lang)} ↔ ${formatPlanetLabel(p2Name, lang)})`,
        orbStr: `${degDiff.toFixed(1)}°`,
        verdict: isIthasala
          ? pickL(lang, 'यह योग इस वर्ष निर्धारित कार्यों की प्रत्यक्ष सिद्धि, नए अवसर और सहयोग दिलाता है।', 'This applying aspect directly manifests goals, fresh openings, and timely support this year.', 'આ યોગ આ વર્ષે નિર્ધારિત કાર્યોની પ્રત્યક્ષ સિદ્ધિ અને નવા અવસર અપાવે છે.')
          : pickL(lang, 'अवसर हाथ से निकलने से पहले त्वरित निर्णय लें — निरंतर परिश्रम से लक्ष्य प्राप्त होगा।', 'Act promptly before windows pass — consistent follow-through secures results.', 'અવસર હાથમાંથી નીકળે તે પહેલા ઝડપી નિર્ણય લો — સતત પ્રયાસથી લક્ષ્ય મળશે.'),
        positive: isIthasala,
      });
    }
  }

  let annualScore = 64;
  if (munthaPositive) annualScore += 14;
  else annualScore -= 8;
  annualScore += yogas.filter((y) => y.positive).length * 8;
  annualScore = Math.max(42, Math.min(96, annualScore));

  const annualSummary = pickL(
    lang,
    `वर्ष ${targetYear} (आयु ${completedAge} पूर्ण) का वर्ष प्रवेश ${varshaPraveshLocalStr} को है। वर्ष लग्न ${formatRashiName(varshaLagnaIdx, lang)}, मुंथा भाव ${munthaHouse} (${munthaRashi}) और वर्षेश ${varsheshwara} इस वर्ष की प्रमुख दिशा तय करेंगे।`,
    `Solar Return for ${targetYear} (Age ${completedAge}) occurs on ${varshaPraveshLocalStr}. Varsha Lagna ${formatRashiName(varshaLagnaIdx, 'en')}, Muntha in House ${munthaHouse} (${munthaRashi}), and Year Lord ${formatPlanetLabel(varsheshwara, 'en')} set the year's momentum.`,
    `વર્ષ ${targetYear} (ઉંમર ${completedAge}) નો વર્ષ પ્રવેશ ${varshaPraveshLocalStr} એ છે. વર્ષ લગ્ન ${formatRashiName(varshaLagnaIdx, 'gu')}, મુંથા ભાવ ${munthaHouse} (${munthaRashi}) અને વર્ષેશ ${varsheshwara} આ વર્ષની મુખ્ય દિશા નક્કી કરશે.`
  );

  return {
    targetYear,
    completedAge,
    varshaPraveshUtc,
    varshaPraveshLocalStr,
    isDayReturn,
    varshaKundali,
    munthaRashi,
    munthaHouse,
    munthesh: formatPlanetLabel(munthesh, lang),
    munthaVerdict,
    munthaPositive,
    varsheshwara: formatPlanetLabel(varsheshwara, lang),
    varsheshwaraReason,
    sahams,
    yogas,
    annualScore,
    annualSummary,
  };
}

// ============================================================================
// 3. WESTERN TROPICAL (SAYANA) & ASPECTS ENGINE
// ============================================================================
export interface WesternPlanetRow {
  planet: string;
  tropicalSign: string;
  degreeStr: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  modality: 'Cardinal' | 'Fixed' | 'Mutable';
  isRetrograde: boolean;
}

export interface WesternAspectItem {
  p1: string;
  p2: string;
  aspectName: string;
  symbol: string;
  angle: number;
  orbStr: string;
  harmony: 'harmonious' | 'dynamic' | 'intense';
  meaning: string;
}

export interface WesternTropicalReport {
  ayanamsaUsed: number;
  sunSign: string;
  moonSign: string;
  risingSign: string;
  planets: WesternPlanetRow[];
  elements: Record<'Fire' | 'Earth' | 'Air' | 'Water', number>;
  modalities: Record<'Cardinal' | 'Fixed' | 'Mutable', number>;
  aspects: WesternAspectItem[];
  profileSummary: string;
}

const SIGN_ELEMENTS: Array<'Fire' | 'Earth' | 'Air' | 'Water'> = [
  'Fire', 'Earth', 'Air', 'Water',
  'Fire', 'Earth', 'Air', 'Water',
  'Fire', 'Earth', 'Air', 'Water',
];

const SIGN_MODALITIES: Array<'Cardinal' | 'Fixed' | 'Mutable'> = [
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
  'Cardinal', 'Fixed', 'Mutable',
];

export function computeWesternTropical(kundali: KundaliData, lang: string = 'hi'): WesternTropicalReport {
  const { y, m, d } = extractCalendarYMD(kundali.birthDate);
  const { hours, minutes, seconds } = parseTimeString(kundali.birthTime);
  const tz = kundali.timezoneHours ?? 5.5;
  const birthUtc = new Date(Date.UTC(y, m, d, hours, minutes, seconds) - tz * 3600000);
  const ayanamsaUsed = getLahiriAyanamsha(getJulianDay(birthUtc));

  const risingTrop = normalize360(kundali.lagnaDegree + ayanamsaUsed);
  const risingSignIdx = Math.floor(risingTrop / 30) % 12;
  const risingSign = formatRashiName(risingSignIdx, lang);

  const elements: Record<'Fire' | 'Earth' | 'Air' | 'Water', number> = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  const modalities: Record<'Cardinal' | 'Fixed' | 'Mutable', number> = { Cardinal: 0, Fixed: 0, Mutable: 0 };

  const tropPoints: Array<{ planet: string; lon: number; isRetrograde: boolean }> = kundali.planets.map((p) => ({
    planet: p.planet,
    lon: normalize360(p.degree + ayanamsaUsed),
    isRetrograde: p.isRetrograde,
  }));

  const planets: WesternPlanetRow[] = tropPoints.map((tp) => {
    const idx = Math.floor(tp.lon / 30) % 12;
    const el = SIGN_ELEMENTS[idx];
    const mod = SIGN_MODALITIES[idx];
    if (tp.planet !== 'राहु' && tp.planet !== 'केतु') {
      elements[el] += 1;
      modalities[mod] += 1;
    }
    return {
      planet: formatPlanetLabel(tp.planet, lang),
      tropicalSign: formatRashiName(idx, lang),
      degreeStr: formatDegMin(tp.lon),
      element: el,
      modality: mod,
      isRetrograde: tp.isRetrograde,
    };
  });

  const sunRow = tropPoints.find((p) => p.planet === 'सूर्य');
  const moonRow = tropPoints.find((p) => p.planet === 'चंद्र');
  const sunSign = formatRashiName(Math.floor((sunRow?.lon ?? 0) / 30) % 12, lang);
  const moonSign = formatRashiName(Math.floor((moonRow?.lon ?? 0) / 30) % 12, lang);

  // Compute exact Ptolemaic Major Aspects
  const aspectDefs: Array<{
    angle: number;
    orb: number;
    symbol: string;
    nameHi: string;
    nameEn: string;
    nameGu: string;
    harmony: 'harmonious' | 'dynamic' | 'intense';
    descHi: string;
    descEn: string;
    descGu: string;
  }> = [
    {
      angle: 0,
      orb: 8,
      symbol: '☌',
      nameHi: 'युति (Conjunction)',
      nameEn: 'Conjunction (0°)',
      nameGu: 'યુતિ (Conjunction)',
      harmony: 'intense',
      descHi: 'दोनों ग्रहों की ऊर्जा एक साथ केंद्रित होकर अत्यंत शक्तिशाली व्यक्तित्व गुण बनाती है।',
      descEn: 'Energies fuse tightly into a single potent focal point of talent and drive.',
      descGu: 'બંને ગ્રહોની ઊર્જા એકસાથે કેન્દ્રિત થઈને પ્રબળ વ્યક્તિત્વ ગુણ બનાવે છે.',
    },
    {
      angle: 60,
      orb: 5,
      symbol: '⚹',
      nameHi: 'षष्ठांश (Sextile)',
      nameEn: 'Sextile (60°)',
      nameGu: 'ષષ્ઠાંશ (Sextile)',
      harmony: 'harmonious',
      descHi: 'सृजनात्मक अवसर, सुगम संवाद और सहयोगपूर्ण प्रगति का संकेत।',
      descEn: 'Creative opportunity, smooth communication, and cooperative momentum.',
      descGu: 'સર્જનાત્મક અવસર, સરળ સંવાદ અને સહકારી પ્રગતિનો સંકેત.',
    },
    {
      angle: 90,
      orb: 7,
      symbol: '□',
      nameHi: 'चतुर्थांश (Square)',
      nameEn: 'Square (90°)',
      nameGu: 'ચતુર્થાંશ (Square)',
      harmony: 'dynamic',
      descHi: 'आंतरिक तनाव जो व्यक्ति को कड़ी मेहनत और बड़े बदलाव के लिए प्रेरित करता है।',
      descEn: 'Dynamic friction that catalyzes ambition, grit, and major breakthroughs.',
      descGu: 'આંતરિક તણાવ જે વ્યક્તિને મહેનત અને મોટા પરિવર્તન માટે પ્રેરિત કરે છે.',
    },
    {
      angle: 120,
      orb: 7,
      symbol: '△',
      nameHi: 'त्रिकोण (Trine)',
      nameEn: 'Trine (120°)',
      nameGu: 'ત્રિકોણ (Trine)',
      harmony: 'harmonious',
      descHi: 'स्वाभाविक प्रतिभा, भाग्य का सहज साथ और संतुलित सफलता।',
      descEn: 'Natural talent, effortless flow, harmonious luck, and grace.',
      descGu: 'સ્વાભાવિક પ્રતિભા, ભાગ્યનો સહજ સાથ અને સંતુલિત સફળતા.',
    },
    {
      angle: 180,
      orb: 8,
      symbol: '☍',
      nameHi: 'प्रतियुति (Opposition)',
      nameEn: 'Opposition (180°)',
      nameGu: 'પ્રતિયુતિ (Opposition)',
      harmony: 'dynamic',
      descHi: 'दो ध्रुवों के बीच संतुलन साधने से रिश्तों व करियर में परिपक्वता आती है।',
      descEn: 'Polarity between two drives; mastering balance unlocks relational & career maturity.',
      descGu: 'બે ધ્રુવો વચ્ચે સંતુલન સાધવાથી સંબંધો અને કરિયરમાં પરિપક્વતા આવે છે.',
    },
  ];

  const main7 = tropPoints.filter((p) => p.planet !== 'राहु' && p.planet !== 'केतु');
  const aspects: WesternAspectItem[] = [];
  for (let i = 0; i < main7.length; i++) {
    for (let j = i + 1; j < main7.length; j++) {
      let sep = Math.abs(main7[i].lon - main7[j].lon);
      if (sep > 180) sep = 360 - sep;
      for (const def of aspectDefs) {
        const orb = Math.abs(sep - def.angle);
        if (orb <= def.orb) {
          aspects.push({
            p1: formatPlanetLabel(main7[i].planet, lang),
            p2: formatPlanetLabel(main7[j].planet, lang),
            aspectName: pickL(lang, def.nameHi, def.nameEn, def.nameGu),
            symbol: def.symbol,
            angle: def.angle,
            orbStr: `${orb.toFixed(1)}°`,
            harmony: def.harmony,
            meaning: pickL(lang, def.descHi, def.descEn, def.descGu),
          });
          break;
        }
      }
    }
  }
  aspects.sort((a, b) => parseFloat(a.orbStr) - parseFloat(b.orbStr));

  const domEl = (Object.entries(elements) as Array<['Fire' | 'Earth' | 'Air' | 'Water', number]>).sort((a, b) => b[1] - a[1])[0][0];
  const profileSummary = pickL(
    lang,
    `वेस्टर्न (सयान) प्रणाली में आपका सूर्य ${sunSign}, चंद्र ${moonSign} और लग्न ${risingSign} में है (अयनांश +${ayanamsaUsed.toFixed(2)}°)। प्रमुख तत्व "${domEl}" और ${aspects.length} सटीक ग्रह-दृष्टियाँ (Aspects) आपके मनोविज्ञान व व्यवहार को परिभाषित करती हैं।`,
    `In Western Tropical astrology (+${ayanamsaUsed.toFixed(2)}° Sayana shift), your Big Three are Sun in ${sunSign}, Moon in ${moonSign}, and ${risingSign} Rising. Dominant ${domEl} energy and ${aspects.length} exact major aspects shape your psychology and choices.`,
    `વેસ્ટર્ન (સાયન) પદ્ધતિમાં તમારો સૂર્ય ${sunSign}, ચંદ્ર ${moonSign} અને લગ્ન ${risingSign} માં છે (+${ayanamsaUsed.toFixed(2)}°). મુખ્ય તત્વ "${domEl}" અને ${aspects.length} સચોટ Aspects તમારા વ્યક્તિત્વને દર્શાવે છે.`
  );

  return {
    ayanamsaUsed,
    sunSign,
    moonSign,
    risingSign,
    planets,
    elements,
    modalities,
    aspects: aspects.slice(0, 14),
    profileSummary,
  };
}

// ============================================================================
// 4. KP 249 HORARY, ASHTAMANGALA & TAMBULA-TAJIKA PRASHNA ENGINES
// ============================================================================
export interface Kp249Slot {
  number: number;
  startDeg: number;
  endDeg: number;
  rashiIdx: number;
  signLord: string;
  nakshatraIdx: number;
  starLord: string;
  subLord: string;
}

let cachedKp249Table: Kp249Slot[] | null = null;

export function getKp249Table(): Kp249Slot[] {
  if (cachedKp249Table) return cachedKp249Table;
  const slots: Kp249Slot[] = [];
  const nakSpan = 360 / 27; // 13.333333...
  let num = 1;

  for (let nak = 0; nak < 27; nak++) {
    const nakStart = nak * nakSpan;
    const starLord = NAKSHATRA_LORDS[nak % 9];
    const startIdx = DASHA_ORDER.indexOf(starLord);
    let cursor = nakStart;

    for (let s = 0; s < 9; s++) {
      const subLord = DASHA_ORDER[(startIdx + s) % 9];
      const subSpan = (DASHA_YEARS[subLord] / 120) * nakSpan;
      const segEnd = cursor + subSpan;
      const startSign = Math.floor(cursor / 30) % 12;
      const endSign = Math.floor((segEnd - 1e-7) / 30) % 12;

      if (startSign !== endSign) {
        const boundary = (startSign + 1) * 30;
        slots.push({
          number: num++,
          startDeg: cursor,
          endDeg: boundary,
          rashiIdx: startSign,
          signLord: RASHI_LORDS[startSign],
          nakshatraIdx: nak,
          starLord,
          subLord,
        });
        slots.push({
          number: num++,
          startDeg: boundary,
          endDeg: segEnd,
          rashiIdx: endSign,
          signLord: RASHI_LORDS[endSign],
          nakshatraIdx: nak,
          starLord,
          subLord,
        });
      } else {
        slots.push({
          number: num++,
          startDeg: cursor,
          endDeg: segEnd,
          rashiIdx: startSign,
          signLord: RASHI_LORDS[startSign],
          nakshatraIdx: nak,
          starLord,
          subLord,
        });
      }
      cursor = segEnd;
    }
  }
  cachedKp249Table = slots;
  return slots;
}

export interface Kp249HoraryResult {
  slot: Kp249Slot;
  signName: string;
  nakshatraName: string;
  rulingPlanets: Array<{ label: string; planet: string }>;
  subLordHouse: number;
  subLordSignifies: number[];
  verdictType: 'yes' | 'delay' | 'no';
  verdictTitle: string;
  verdictDetail: string;
  timingHint: string;
}

const WEEKDAY_LORDS = ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

export function computeKp249Horary(
  kpNumber: number,
  categoryHouse: number,
  location: SavedLocation,
  lang: string = 'hi'
): Kp249HoraryResult {
  const table = getKp249Table();
  const safeNum = Math.max(1, Math.min(249, Math.floor(kpNumber) || 1));
  const slot = table[safeNum - 1] || table[0];

  const now = new Date();
  const momentChart = generatePrashnaKundali('KP Horary', location.latitude, location.longitude, lang);
  const lagnaRashiIdx = (momentChart.lagnaRashiNumber - 1 + 12) % 12;
  const lagnaNakIdx = Math.floor(normalize360(momentChart.lagnaDegree) / (360 / 27)) % 27;
  const moonP = momentChart.planets.find((p) => p.planet === 'चंद्र');
  const moonRashiIdx = moonP ? (moonP.rashiNumber - 1 + 12) % 12 : 0;
  const moonNakIdx = moonP ? Math.floor(normalize360(moonP.degree) / (360 / 27)) % 27 : 0;

  const dayLord = WEEKDAY_LORDS[now.getDay()];
  const rulingPlanets = [
    { label: pickL(lang, 'वार स्वामी (Day Lord)', 'Day Lord', 'વાર સ્વામી'), planet: dayLord },
    { label: pickL(lang, 'चंद्र राशि स्वामी', 'Moon Sign Lord', 'ચંદ્ર રાશિ સ્વામી'), planet: RASHI_LORDS[moonRashiIdx] },
    { label: pickL(lang, 'चंद्र नक्षत्र स्वामी', 'Moon Star Lord', 'ચંદ્ર નક્ષત્ર સ્વામી'), planet: NAKSHATRA_LORDS[moonNakIdx % 9] },
    { label: pickL(lang, 'लग्न राशि स्वामी', 'Lagna Sign Lord', 'લગ્ન રાશિ સ્વામી'), planet: RASHI_LORDS[lagnaRashiIdx] },
    { label: pickL(lang, 'लग्न नक्षत्र स्वामी', 'Lagna Star Lord', 'લગ્ન નक्षત્ર સ્વામી'), planet: NAKSHATRA_LORDS[lagnaNakIdx % 9] },
  ];

  // Re-anchor houses from the chosen KP Horary Lagna (slot.rashiIdx)
  const subPlanet = momentChart.planets.find((p) => p.planet === slot.subLord);
  const subLordHouse = subPlanet ? ((subPlanet.rashiNumber - 1 - slot.rashiIdx + 12) % 12) + 1 : 1;

  // Houses owned by Sub-Lord from KP Horary Lagna
  const ownedHouses: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const rIdx = (slot.rashiIdx + h - 1) % 12;
    if (RASHI_LORDS[rIdx] === slot.subLord) ownedHouses.push(h);
  }
  const subLordSignifies = Array.from(new Set([subLordHouse, ...ownedHouses])).sort((a, b) => a - b);

  const positiveSet = new Set([1, 2, 3, 6, 9, 10, 11, categoryHouse]);
  const negativeSet = new Set([8, 12]);
  const posHits = subLordSignifies.filter((h) => positiveSet.has(h)).length;
  const negHits = subLordSignifies.filter((h) => negativeSet.has(h)).length;
  const inRuling = rulingPlanets.some((rp) => rp.planet === slot.subLord || rp.planet === slot.starLord);

  let verdictType: 'yes' | 'delay' | 'no' = 'delay';
  if (posHits > negHits && (inRuling || [1, 2, 3, 5, 9, 10, 11].includes(subLordHouse))) {
    verdictType = 'yes';
  } else if (negHits > posHits || ([8, 12].includes(subLordHouse) && !inRuling)) {
    verdictType = 'no';
  }

  const verdictTitle =
    verdictType === 'yes'
      ? pickL(lang, '✅ स्पष्ट हाँ — KP उप-स्वामी द्वारा कार्य सिद्धि योग', '✅ Strong YES — Confirmed by KP Sub-Lord', '✅ સ્પષ્ટ હા — KP ઉપ-સ્વામી દ્વારા કાર્ય સિદ્ધિ યોગ')
      : verdictType === 'delay'
      ? pickL(lang, '⏳ विलंब के साथ सिद्धि — धैर्य व सही समय की प्रतीक्षा', '⏳ Conditional / Delayed Success — Patience Needed', '⏳ વિલંબ સાથે સિદ્ધિ — ધીરજ અને યોગ્ય સમયની રાહ')
      : pickL(lang, '⚠️ अवरोध / नकारात्मक संकेत — अभी प्रतीक्षा श्रेष्ठ', '⚠️ Obstacles / Negative Sub-Lord — Reconsider or Wait', '⚠️ અવરોધ / નકારાत्मक સંકેત — અત્યારે રાહ જોવી શ્રેષ્ઠ');

  const verdictDetail = pickL(
    lang,
    `KP अंक #${safeNum} (${formatRashiName(slot.rashiIdx, lang)} लग्न) का उप-स्वामी ${slot.subLord} भाव ${subLordSignifies.join(', ')} का संकेतक है। नक्षत्र स्वामी ${slot.starLord} एवं तात्कालिक रूलिंग प्लैनेट्स (${rulingPlanets.map((r) => r.planet).slice(0, 3).join(', ')}) की पुष्टि के आधार पर यह फलित प्राप्त हुआ है।`,
    `For KP Number #${safeNum} (${formatRashiName(slot.rashiIdx, 'en')} Ascendant), Sub-Lord ${formatPlanetLabel(slot.subLord, 'en')} signifies houses ${subLordSignifies.join(', ')} with Star Lord ${formatPlanetLabel(slot.starLord, 'en')}, cross-verified against current Ruling Planets.`,
    `KP અંક #${safeNum} (${formatRashiName(slot.rashiIdx, 'gu')} લગ્ન) નો ઉપ-સ્વામી ${slot.subLord} ભાવ ${subLordSignifies.join(', ')} નો સંકેતક છે. નક્ષત્ર સ્વામી ${slot.starLord} અને રूलिंग ગ્રહોના આધારે આ ફળિત મળે છે.`
  );

  const timingHint = pickL(
    lang,
    `शुभ फलीभूत काल: जब गोचर चंद्रमा ${slot.starLord} या ${slot.subLord} के नक्षत्र से गुजरे (लगभग ${(safeNum % 9) + 3} से ${(safeNum % 14) + 12} दिनों के भीतर)।`,
    `Fructification Window: When transiting Moon enters ${formatPlanetLabel(slot.starLord, 'en')} or ${formatPlanetLabel(slot.subLord, 'en')}'s star (approx. ${(safeNum % 9) + 3}–${(safeNum % 14) + 12} days).`,
    `શુભ ફળ સમય: જ્યારે ગોચર ચંદ્ર ${slot.starLord} અથવા ${slot.subLord} ના નક્ષત્રમાં આવે (અંદાજે ${(safeNum % 9) + 3} થી ${(safeNum % 14) + 12} દિવસમાં).`
  );

  return {
    slot,
    signName: formatRashiName(slot.rashiIdx, lang),
    nakshatraName: NAKSHATRAS[slot.nakshatraIdx],
    rulingPlanets: rulingPlanets.map((r) => ({ label: r.label, planet: formatPlanetLabel(r.planet, lang) })),
    subLordHouse,
    subLordSignifies,
    verdictType,
    verdictTitle,
    verdictDetail,
    timingHint,
  };
}

export interface AshtamangalaResult {
  digits: [number, number, number];
  number3: number;
  pastVerdict: string;
  presentVerdict: string;
  futureVerdict: string;
  trishphutaRashi: string;
  devaBalance: string;
  doshaNote: string;
  remedy: string;
  score: number;
}

export function computeAshtamangalaPrashna(
  d1: number,
  d2: number,
  d3: number,
  lang: string = 'hi'
): AshtamangalaResult {
  const a = Math.max(1, Math.min(8, Math.floor(d1) || 1));
  const b = Math.max(1, Math.min(8, Math.floor(d2) || 1));
  const c = Math.max(1, Math.min(8, Math.floor(d3) || 1));
  const number3 = a * 100 + b * 10 + c;
  const total = a + b + c;
  const rashiIdx = (number3 % 12);

  const digitMeaning = (n: number, phase: string) => {
    const isEven = n % 2 === 0;
    const isPeak = n === 1 || n === 5 || n === 8;
    if (isPeak) {
      return pickL(
        lang,
        `${phase} (अंक ${n}): दैवीय अनुग्रह, उन्नति व शुभ परिणाम प्रबल हैं।`,
        `${phase} (Digit ${n}): Strong divine grace, auspicious momentum, and fulfillment.`,
        `${phase} (અંક ${n}): દૈવી કૃપા, પ્રગતિ અને શુભ પરિણામ પ્રબળ છે.`
      );
    }
    if (isEven) {
      return pickL(
        lang,
        `${phase} (अंक ${n}): संतुलित व स्थिर प्रगति; परिवार व सहयोग से कार्य सधेगा।`,
        `${phase} (Digit ${n}): Balanced steady progress supported by family and cooperation.`,
        `${phase} (અંક ${n}): સંતુલિત અને સ્થિર પ્રગતિ; પરિવારના સહયોગથી કાર્ય સિદ્ધ થશે.`
      );
    }
    return pickL(
      lang,
      `${phase} (अंक ${n}): परिश्रम, परीक्षा व छोटी बाधाओं के बाद सफलता मिलेगी।`,
      `${phase} (Digit ${n}): Effort and minor tests precede eventual resolution.`,
      `${phase} (અંક ${n}): મહેનત અને નાના અવરોધો બાદ સફળતા મળશે.`
    );
  };

  const devaRem = total % 3;
  const devaBalance =
    devaRem === 1
      ? pickL(lang, 'देव-प्रधान (सत्व गुण — अत्यंत शुभ)', 'Deva Dominant (Sattvic — Highly Auspicious)', 'દેવ-પ્રધાન (સત્વ ગુણ — અત્યંત શુભ)')
      : devaRem === 2
      ? pickL(lang, 'मनुष्य-प्रधान (रजो गुण — पुरुषार्थ से सिद्धि)', 'Manushya Dominant (Rajasic — Effort Brings Success)', 'મનુષ્ય-પ્રધાન (રજો ગુણ — પુરુષાર્થથી સિદ્ધિ)')
      : pickL(lang, 'बाधा-संकेत (तमो गुण — शांति व संकल्प आवश्यक)', 'Obstacle Sign (Tamasic — Propitiation Advised)', 'બાધા-સંકેત (તમો ગુણ — શાંતિ અને સંકલ્પ જરૂરી)');

  const doshaIndex = number3 % 5;
  const doshas: Array<[string, string, string, string, string, string]> = [
    [
      'कोई गंभीर दोष नहीं — कुलदेवता की कृपा सक्रिय है।',
      'No major Dosha — Kuladevata grace is active.',
      'કોઈ ગંભીર દોષ નથી — કુળદેવતાની કૃપા સક્રિય છે.',
      'प्रातः घी का दीपक जलाकर कुलदेवता व श्री गणेश को स्मरण करें।',
      'Light a morning ghee lamp and offer prayers to Kuladevata and Lord Ganesha.',
      'સવારે ઘીનો દીવો કરીને કુળદેવતા અને શ્રી ગણેશનું સ્મરણ કરો.',
    ],
    [
      'पितृ-स्मरण / पूर्वज आशीर्वाद की अपेक्षा।',
      'Ancestral blessings (Pitru remembrance) seek attention.',
      'પિતૃ-સ્મરણ / પૂર્વજ આશીર્વાદની અપેક્ષા.',
      'अमावस्या या शनिवार को जल-तिल अर्पण व गौ-ग्रास सेवा करें।',
      'Offer water with sesame on Amavasya/Saturday and feed cows or the needy.',
      'અમાસ કે શનિવારે જળ-તલ અર્પણ અને ગૌ-ગ્રાસ સેવા કરો.',
    ],
    [
      'सर्प / वास्तु ऊर्जा असंतुलन का सूक्ष्म संकेत।',
      'Subtle Sarpa / Vastu energy imbalance detected.',
      'સર્પ / વાસ્તુ ઊર્જા અસંતુલનનો સૂક્ષ્મ સંકેત.',
      'सोमवार को शिवलिंग पर जल व बिल्वपत्र अर्पित करें तथा ईशान कोण स्वच्छ रखें।',
      'Offer water & Bilva leaves on Shivling on Mondays and keep North-East clutter-free.',
      'સોમવારે શિવલિંગ પર જળ અને બિલ્વપત્ર અર્પણ કરો તથા ઈશાન ખૂણો સ્વચ્છ રાખો.',
    ],
    [
      'दृष्टि बाधा / मानसिक अस्थिरता का प्रभाव।',
      'Drishti (evil-eye) or mental restlessness indicated.',
      'દ્રષ્ટિ બાધા / માનસિક અસ્થિરતાનો પ્રભાવ.',
      'मंगलवार/शनिवार को श्री हनुमान चालीसा का पाठ एवं कर्पूर आरती करें।',
      'Recite Shri Hanuman Chalisa and perform camphor Aarti on Tuesday/Saturday.',
      'મંગળવાર/શનિવારે શ્રી હનુમાન ચાલીસાનો પાઠ અને કપૂર આરતી કરો.',
    ],
    [
      'संकल्प अधूरा रहने या अधूरी मन्नत का संकेत।',
      'Indicates a pending vow, commitment, or temple offering.',
      'અધૂરી માનતા કે સંકલ્પ પૂર્ણ કરવાનો સંકેત.',
      'इष्टदेव के मंदिर में मिष्ठान्न/नारियल अर्पण कर नया शुभ संकल्प लें।',
      'Offer coconut/sweets at your Ishta Devata temple and renew your sankalpa.',
      'ઇષ્ટદેવના મંદિરમાં નાળિયેર/મીઠાઈ અર્પણ કરી નવો શુભ સંકલ્પ લો.',
    ],
  ];

  const chosen = doshas[doshaIndex];
  const score = Math.min(95, Math.max(48, 55 + (c % 2 === 0 ? 12 : 6) + (devaRem === 1 ? 18 : devaRem === 2 ? 10 : 0)));

  return {
    digits: [a, b, c],
    number3,
    pastVerdict: digitMeaning(a, pickL(lang, 'भूतकाल (सृष्टि)', 'Past (Srishti)', 'ભૂતકાળ (સૃષ્ટિ)')),
    presentVerdict: digitMeaning(b, pickL(lang, 'वर्तमान (स्थिति)', 'Present (Sthiti)', 'વર્તમાન (સ્થિતિ)')),
    futureVerdict: digitMeaning(c, pickL(lang, 'भविष्य (परिणाम)', 'Future (Outcome)', 'ભવિષ્ય (પરિણામ)')),
    trishphutaRashi: formatRashiName(rashiIdx, lang),
    devaBalance,
    doshaNote: pickL(lang, chosen[0], chosen[1], chosen[2]),
    remedy: pickL(lang, chosen[3], chosen[4], chosen[5]),
    score,
  };
}

export interface TambulaTajikaResult {
  leavesCount: number;
  tambulaPlanet: string;
  tambulaRashi: string;
  tambulaOmen: string;
  tajikaYogaName: string;
  tajikaDetail: string;
  lagnesh: string;
  karyesh: string;
  isAuspicious: boolean;
}

export function computeTambulaTajikaPrashna(
  betelLeaves: number,
  categoryHouse: number,
  location: SavedLocation,
  lang: string = 'hi'
): TambulaTajikaResult {
  const leaves = Math.max(1, Math.min(108, Math.floor(betelLeaves) || 5));
  const planetList = ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
  const pIdx = ((leaves * 10 + 1) % 7);
  const tambulaPlanetHi = planetList[pIdx];
  const tambulaRashiIdx = (leaves * 3 - 1) % 12;

  const isBenefic = ['चंद्र', 'बुध', 'गुरु', 'शुक्र'].includes(tambulaPlanetHi);
  const tambulaOmen = isBenefic
    ? pickL(
        lang,
        `तांबूल संख्या ${leaves} का अधिपति शुभ ग्रह "${tambulaPlanetHi}" है — यह प्रश्न की सफलता, धन-वृद्धि, मधुर संबंध एवं शीघ्र शुभ समाचार का संकेत है।`,
        `Betel-leaf count ${leaves} is ruled by benefic ${formatPlanetLabel(tambulaPlanetHi, 'en')} — signaling swift good news, harmony, and fulfillment.`,
        `તાંબૂલ સંખ્યા ${leaves} નો અધિપતિ શુભ ગ્રહ "${tambulaPlanetHi}" છે — આ સફળતા અને શુભ સમાચારનો સંકેત છે.`
      )
    : pickL(
        lang,
        `तांबूल संख्या ${leaves} का अधिपति ग्रह "${tambulaPlanetHi}" है — कार्य में धैर्य, अनुशासन व अतिरिक्त प्रयास से ही वांछित सफलता प्राप्त होगी।`,
        `Betel-leaf count ${leaves} is ruled by ${formatPlanetLabel(tambulaPlanetHi, 'en')} — steady patience, discipline, and persistent effort are required for success.`,
        `તાંબૂલ સંખ્યા ${leaves} નો અધિપતિ ગ્રહ "${tambulaPlanetHi}" છે — ધીરજ અને સતત પ્રયાસથી જ સફળતા પ્રાપ્ત થશે.`
      );

  // Live Tajika Prashna aspect between Lagnesh & Karyesh
  const momentChart = generatePrashnaKundali('Tambula Tajika Prashna', location.latitude, location.longitude, lang);
  const lagIdx = (momentChart.lagnaRashiNumber - 1 + 12) % 12;
  const karyeshIdx = (lagIdx + categoryHouse - 1) % 12;
  const lagneshHi = RASHI_LORDS[lagIdx] || 'सूर्य';
  const karyeshHi = RASHI_LORDS[karyeshIdx] || 'गुरु';

  const pLag = momentChart.planets.find((p) => p.planet === lagneshHi);
  const pKar = momentChart.planets.find((p) => p.planet === karyeshHi);

  let tajikaYogaName = pickL(lang, 'कम्बूल / नक्त योग (मध्यम सहयोग)', 'Kamboola / Nakta Support', 'કંબૂલ / નક્ત યોગ');
  let tajikaDetail = pickL(
    lang,
    `लग्नेश (${lagneshHi}) व कार्येश (${karyeshHi}) के बीच तीसरे शुभ ग्रह या चंद्रमा के माध्यम से कार्य पूर्ण होने के योग हैं।`,
    `Lagna Lord (${formatPlanetLabel(lagneshHi, 'en')}) and Karyesh (${formatPlanetLabel(karyeshHi, 'en')}) connect via a third mediator or Moon to complete the work.`,
    `લગ્નેશ (${lagneshHi}) અને કાર્યેશ (${karyeshHi}) વચ્ચે ચંદ્ર કે મધ્યસ્થી દ્વારા કાર્ય પૂર્ણ થવાના યોગ છે.`
  );
  let tajikaPos = isBenefic;

  if (pLag && pKar) {
    const diff = Math.abs(pLag.degreeInRashi - pKar.degreeInRashi);
    if (lagneshHi === karyeshHi) {
      tajikaYogaName = pickL(lang, 'ताजिक स्व-सिद्धि योग (अति शुभ)', 'Tajika Self-Fulfillment Yoga', 'તાજિક સ્વ-સિદ્ધિ યોગ (અતિ શુભ)');
      tajikaDetail = pickL(
        lang,
        `लग्नेश व कार्येश दोनों एक ही ग्रह (${lagneshHi}) हैं — आपका कार्य स्वयं के प्रयास से निर्विघ्न पूर्ण होगा।`,
        `Lagnesh and Karyesh are the same planet (${formatPlanetLabel(lagneshHi, 'en')}) — success comes directly through your own action.`,
        `લગ્નેશ અને કાર્યેશ બંને એક જ ગ્રહ (${lagneshHi}) છે — તમારું કાર્ય નિર્વિઘ્ન પૂર્ણ થશે.`
      );
      tajikaPos = true;
    } else if (diff <= 10) {
      const faster = pLag.speed >= pKar.speed ? pLag : pKar;
      const slower = faster === pLag ? pKar : pLag;
      if (faster.degreeInRashi <= slower.degreeInRashi) {
        tajikaYogaName = pickL(lang, 'ताजिक इत्थसाल योग (१००% कार्य सिद्धि)', 'Tajika Ithasala Yoga (Applying Success)', 'તાજિક ઇત્થસાલ યોગ (કાર્ય સિદ્ધિ)');
        tajikaDetail = pickL(
          lang,
          `तीव्र ग्रह ${faster.planet} (${formatDegMin(faster.degreeInRashi)}) मंद ग्रह ${slower.planet} (${formatDegMin(slower.degreeInRashi)}) की ओर बढ़ रहा है — यह श्रेष्ठ इत्थसाल योग कार्य को निश्चित सफल बनाता है।`,
          `Faster ${formatPlanetLabel(faster.planet, 'en')} (${formatDegMin(faster.degreeInRashi)}) applies to slower ${formatPlanetLabel(slower.planet, 'en')} (${formatDegMin(slower.degreeInRashi)}) — classic Ithasala ensuring fulfillment.`,
          `તીવ્ર ગ્રહ ${faster.planet} મંદ ગ્રહ ${slower.planet} તરફ આગળ વધી રહ્યો છે — શ્રેષ્ઠ ઇત્થસાલ યોગ કાર્યને સફળ બનાવે છે.`
        );
        tajikaPos = true;
      } else {
        tajikaYogaName = pickL(lang, 'ताजिक ईसराफ योग (विलंब / पुनरावलोकन)', 'Tajika Easharapha Yoga (Separating)', 'તાજિક ઈસરાફ યોગ (વિલંબ)');
        tajikaDetail = pickL(
          lang,
          `तीव्र ग्रह ${faster.planet} मंद ग्रह ${slower.planet} से आगे निकल चुका है — परिणाम के लिए रणनीति बदलनी या प्रतीक्षा करनी होगी।`,
          `Faster ${formatPlanetLabel(faster.planet, 'en')} has separated past ${formatPlanetLabel(slower.planet, 'en')} — adjust strategy or wait for a better window.`,
          `તીવ્ર ગ્રહ ${faster.planet} આગળ નીકળી ગયો છે — પરિણામ માટે વ્યૂહરચના બદલવી કે રાહ જોવી પડશે.`
        );
        tajikaPos = false;
      }
    }
  }

  return {
    leavesCount: leaves,
    tambulaPlanet: formatPlanetLabel(tambulaPlanetHi, lang),
    tambulaRashi: formatRashiName(tambulaRashiIdx, lang),
    tambulaOmen,
    tajikaYogaName,
    tajikaDetail,
    lagnesh: formatPlanetLabel(lagneshHi, lang),
    karyesh: formatPlanetLabel(karyeshHi, lang),
    isAuspicious: isBenefic || tajikaPos,
  };
}
