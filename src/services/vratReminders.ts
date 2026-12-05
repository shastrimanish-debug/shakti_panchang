import { getSunMoonSidereal, normalize360, TITHIS, RASHIS } from './astronomy';
import { scheduleNativeReminder, cancelNativeReminder } from '../lib/device';
import { AppReminder } from '../types';

export type VratPresetId =
  | 'sankashti_krishna'
  | 'vinayak_shukla'
  | 'chaturthi_both'
  | 'ekadashi_both'
  | 'ekadashi_shukla'
  | 'ekadashi_krishna'
  | 'pradosh_both'
  | 'purnima'
  | 'amavasya'
  | 'masik_shivratri'
  | 'durgashtami'
  | 'kalashtami'
  | 'sankranti'
  | 'custom_tithi';

export type PakshaFilter = 'shukla' | 'krishna' | 'both';

export interface VratPresetMeta {
  id: Exclude<VratPresetId, 'custom_tithi'>;
  icon: string;
  titleHi: string;
  titleEn: string;
  titleGu: string;
  subtitleHi: string;
  subtitleEn: string;
  subtitleGu: string;
  perYearApprox: string;
  /** Sample local hour used for Shastric vyapti check */
  vyaptiHour: number;
  /** Matching tithi numbers 1..30 (1..15 Shukla, 16..30 Krishna). Empty for Sankranti. */
  tithiNums: number[];
  isSankranti?: boolean;
}

export const VRAT_PRESETS: VratPresetMeta[] = [
  {
    id: 'sankashti_krishna',
    icon: '🐘',
    titleHi: 'संकष्टी चतुर्थी (कृष्ण पक्ष)',
    titleEn: 'Sankashti Chaturthi (Krishna)',
    titleGu: 'સંકષ્ટી ચતુર્થી (કૃષ્ણ પક્ષ)',
    subtitleHi: 'हर माह कृष्ण पक्ष चतुर्थी (चंद्रोदय व्यापिनी)',
    subtitleEn: 'Monthly Krishna Paksha Chaturthi',
    subtitleGu: 'દર મહિને કૃષ્ણ પક્ષ ચતુર્થી (ચંદ્રોદય વ્યાપિની)',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 20.5,
    tithiNums: [19],
  },
  {
    id: 'vinayak_shukla',
    icon: '🌺',
    titleHi: 'विनायक / शुक्ल संकष्टी चतुर्थी',
    titleEn: 'Vinayak Chaturthi (Shukla)',
    titleGu: 'વિનાયક / શુક્લ ચતુર્થી',
    subtitleHi: 'हर माह शुक्ल पक्ष चतुर्थी (मध्याह्न व्यापिनी)',
    subtitleEn: 'Monthly Shukla Paksha Chaturthi',
    subtitleGu: 'દર મહિને શુક્લ પક્ષ ચતુર્થી',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 12.5,
    tithiNums: [4],
  },
  {
    id: 'chaturthi_both',
    icon: '🪔',
    titleHi: 'दोनों चतुर्थी (शुक्ल + कृष्ण)',
    titleEn: 'Both Chaturthi (Shukla + Krishna)',
    titleGu: 'બંને ચતુર્થી (શુક્લ + કૃષ્ણ)',
    subtitleHi: 'संकष्टी व विनायक दोनों चतुर्थी पूरे वर्ष',
    subtitleEn: 'All Sankashti & Vinayak Chaturthis',
    subtitleGu: 'વર્ષની તમામ સંકષ્ટી અને વિનાયક ચતુર્થી',
    perYearApprox: '24 / वर्ष',
    vyaptiHour: 18.0,
    tithiNums: [4, 19],
  },
  {
    id: 'ekadashi_both',
    icon: '🙏',
    titleHi: 'ग्यारस / एकादशी (दोनों पक्ष)',
    titleEn: 'Ekadashi / Gyarash (All)',
    titleGu: 'અગિયારસ / એકાદશી (બંને પક્ષ)',
    subtitleHi: 'हर माह शुक्ल व कृष्ण दोनों एकादशी व्रत',
    subtitleEn: 'All Shukla & Krishna Ekadashi fasts',
    subtitleGu: 'દર મહિને શુક્લ અને કૃષ્ણ બંને અગિયારસ',
    perYearApprox: '24 / वर्ष',
    vyaptiHour: 6.25,
    tithiNums: [11, 26],
  },
  {
    id: 'ekadashi_shukla',
    icon: '✨',
    titleHi: 'शुक्ल पक्ष एकादशी (ग्यारस)',
    titleEn: 'Shukla Paksha Ekadashi',
    titleGu: 'શુક્લ પક્ષ અગિયારસ',
    subtitleHi: 'केवल शुक्ल पक्ष की मासिक एकादशी',
    subtitleEn: 'Monthly Shukla Paksha Ekadashi only',
    subtitleGu: 'માત્ર શુક્લ પક્ષની માસિક અગિયારસ',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 6.25,
    tithiNums: [11],
  },
  {
    id: 'ekadashi_krishna',
    icon: '🌙',
    titleHi: 'कृष्ण पक्ष एकादशी (ग्यारस)',
    titleEn: 'Krishna Paksha Ekadashi',
    titleGu: 'કૃષ્ણ પક્ષ અગિયારસ',
    subtitleHi: 'केवल कृष्ण पक्ष की मासिक एकादशी',
    subtitleEn: 'Monthly Krishna Paksha Ekadashi only',
    subtitleGu: 'માત્ર કૃષ્ણ પક્ષની માસિક અગિયારસ',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 6.25,
    tithiNums: [26],
  },
  {
    id: 'pradosh_both',
    icon: '🔱',
    titleHi: 'प्रदोष व्रत (दोनों पक्ष)',
    titleEn: 'Pradosh Vrat (All)',
    titleGu: 'પ્રદોષ વ્રત (બંને પક્ષ)',
    subtitleHi: 'हर माह शुक्ल व कृष्ण त्रयोदशी (प्रदोष काल)',
    subtitleEn: 'All Monthly Shukla & Krishna Trayodashi',
    subtitleGu: 'દર મહિને શુક્લ અને કૃષ્ણ ત્રયોદશી પ્રદોષ',
    perYearApprox: '24 / वर्ष',
    vyaptiHour: 18.5,
    tithiNums: [13, 28],
  },
  {
    id: 'purnima',
    icon: '🌕',
    titleHi: 'पूर्णिमा व्रत (सत्यनारायण)',
    titleEn: 'Purnima (Full Moon)',
    titleGu: 'પૂનમ વ્રત (પૂર્ણિમા)',
    subtitleHi: 'हर माह पूर्णिमा व सत्यनारायण कथा',
    subtitleEn: 'Monthly Full Moon & Satyanarayan Vrat',
    subtitleGu: 'દર મહિને પૂનમ અને સત્યનારાયણ વ્રત',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 18.5,
    tithiNums: [15],
  },
  {
    id: 'amavasya',
    icon: '🌑',
    titleHi: 'अमावस्या (पितृ व दान)',
    titleEn: 'Amavasya (New Moon)',
    titleGu: 'અમાસ (અમાવસ્યા)',
    subtitleHi: 'हर माह अमावस्या स्नान, दान व तर्पण',
    subtitleEn: 'Monthly New Moon observance',
    subtitleGu: 'દર મહિને અમાસ સ્નાન અને દાન',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 12.0,
    tithiNums: [30],
  },
  {
    id: 'masik_shivratri',
    icon: '🕉️',
    titleHi: 'मासिक शिवरात्रि',
    titleEn: 'Masik Shivratri',
    titleGu: 'માસિક શિવરાત્રી',
    subtitleHi: 'हर माह कृष्ण चतुर्दशी (निशीथ काल)',
    subtitleEn: 'Monthly Krishna Chaturdashi',
    subtitleGu: 'દર મહિને કૃષ્ણ ચતુર્દશી શિવરાત્રી',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 23.25,
    tithiNums: [29],
  },
  {
    id: 'durgashtami',
    icon: '🚩',
    titleHi: 'मासिक दुर्गाष्टमी',
    titleEn: 'Masik Durgashtami',
    titleGu: 'માસિક દુર્ગાષ્ટમી',
    subtitleHi: 'हर माह शुक्ल पक्ष अष्टमी (माँ दुर्गा पूजा)',
    subtitleEn: 'Monthly Shukla Paksha Ashtami',
    subtitleGu: 'દર મહિને શુક્લ પક્ષ આઠમ (મા દુર્ગા પૂજા)',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 6.25,
    tithiNums: [8],
  },
  {
    id: 'kalashtami',
    icon: '🔥',
    titleHi: 'कालाष्टमी (भैरव अष्टमी)',
    titleEn: 'Kalashtami',
    titleGu: 'કાલાષ્ટમી',
    subtitleHi: 'हर माह कृष्ण पक्ष अष्टमी',
    subtitleEn: 'Monthly Krishna Paksha Ashtami',
    subtitleGu: 'દર મહિને કૃષ્ણ પક્ષ આઠમ',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 20.0,
    tithiNums: [23],
  },
  {
    id: 'sankranti',
    icon: '☀️',
    titleHi: 'सूर्य संक्रांति (12 माह)',
    titleEn: 'Surya Sankranti (12 Months)',
    titleGu: 'સૂર્ય સંક્રાંતિ (૧૨ માસ)',
    subtitleHi: 'सूर्य का हर राशि परिवर्तन व पुण्यकाल',
    subtitleEn: 'All 12 monthly solar transits',
    subtitleGu: 'સૂર્યનું દર મહિને રાશિ પરિવર્તન',
    perYearApprox: '12 / वर्ष',
    vyaptiHour: 12.0,
    tithiNums: [],
    isSankranti: true,
  },
];

export interface RecurringVratRule {
  id: string;
  presetId: VratPresetId;
  customTitle?: string;
  /** For custom_tithi: 1..15 */
  customTithiIndex?: number;
  /** For custom_tithi: 'shukla' | 'krishna' | 'both' */
  customPaksha?: PakshaFilter;
  /** Days before event to start reminding (default 2: fires 2 days before, 1 day before, and on event day) */
  leadDays: number;
  /** HH:MM 24h local time (default '07:00') */
  timeStr: string;
  enabled: boolean;
  scheduledAlarmIds?: string[];
  createdAt: number;
}

export interface VratOccurrence {
  dateKey: string; // YYYY-MM-DD
  date: Date;
  tithiNum: number; // 1..30 (or 0 for Sankranti)
  pakshaHi: string;
  pakshaEn: string;
  labelHi: string;
  labelEn: string;
  labelGu: string;
}

const STORAGE_KEY_RECURRING_VRATS = 'shakti_recurring_vrat_rules_v1';

// In-memory cache of 370-day ephemeris scan per (dayKey, tzHours) for instant UI responsiveness
interface DayTithiSample {
  dateKey: string;
  year: number;
  month: number; // 0-based
  day: number;
  tithiMorning: number; // 06:15 local
  tithiNoon: number;    // 12:30 local
  tithiEvening: number; // 18:30 local
  tithiNight: number;   // 20:30 local
  tithiMidnight: number;// 23:15 local
  sunRashiNoon: number; // 0..11
}

let cachedScanKey = '';
let cachedScanDays: DayTithiSample[] = [];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function tithiAtLocalHour(y: number, m0: number, d: number, localHour: number, tzHours: number): { tithi: number; sunRashi: number } {
  const utcMs = Date.UTC(y, m0, d, 0, 0, 0) + (localHour - tzHours) * 3600000;
  const { sunSidereal, moonSidereal } = getSunMoonSidereal(new Date(utcMs));
  const diff = normalize360(moonSidereal - sunSidereal);
  const tithi = Math.floor(diff / 12) + 1;
  const sunRashi = Math.floor(normalize360(sunSidereal) / 30) % 12;
  return { tithi, sunRashi };
}

function getAnnualScan(tzHours = 5.5, baseDate?: Date): DayTithiSample[] {
  const now = baseDate || new Date();
  const y0 = now.getFullYear();
  const m0 = now.getMonth();
  const d0 = now.getDate();
  const key = `${y0}-${pad2(m0 + 1)}-${pad2(d0)}_${tzHours.toFixed(2)}`;
  if (cachedScanKey === key && cachedScanDays.length >= 365) {
    return cachedScanDays;
  }

  const days: DayTithiSample[] = [];
  // Scan from yesterday (-1) to +366 so Sankranti boundary & today's match are exact
  for (let offset = -1; offset <= 366; offset++) {
    const dt = new Date(y0, m0, d0 + offset);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const d = dt.getDate();
    const morning = tithiAtLocalHour(y, m, d, 6.25, tzHours);
    const noon = tithiAtLocalHour(y, m, d, 12.5, tzHours);
    const evening = tithiAtLocalHour(y, m, d, 18.5, tzHours);
    const night = tithiAtLocalHour(y, m, d, 20.5, tzHours);
    const midnight = tithiAtLocalHour(y, m, d, 23.25, tzHours);
    days.push({
      dateKey: `${y}-${pad2(m + 1)}-${pad2(d)}`,
      year: y,
      month: m,
      day: d,
      tithiMorning: morning.tithi,
      tithiNoon: noon.tithi,
      tithiEvening: evening.tithi,
      tithiNight: night.tithi,
      tithiMidnight: midnight.tithi,
      sunRashiNoon: noon.sunRashi,
    });
  }

  cachedScanKey = key;
  cachedScanDays = days;
  return days;
}

export function getPresetMeta(presetId: VratPresetId): VratPresetMeta | undefined {
  if (presetId === 'custom_tithi') return undefined;
  return VRAT_PRESETS.find((p) => p.id === presetId);
}

export function getRuleDisplayTitle(rule: RecurringVratRule, lang = 'hi'): string {
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  if (rule.customTitle && rule.customTitle.trim()) {
    return rule.customTitle.trim();
  }
  const preset = getPresetMeta(rule.presetId);
  if (preset) {
    if (l === 'en') return preset.titleEn;
    if (l === 'gu') return preset.titleGu;
    return preset.titleHi;
  }
  const idx = Math.max(1, Math.min(15, rule.customTithiIndex || 1));
  const tName = idx === 15 && rule.customPaksha === 'krishna' ? 'अमावस्या' : TITHIS[idx - 1];
  const pakshaLabel =
    rule.customPaksha === 'shukla'
      ? l === 'en' ? 'Shukla Paksha' : 'शुक्ल पक्ष'
      : rule.customPaksha === 'krishna'
      ? l === 'en' ? 'Krishna Paksha' : 'कृष्ण पक्ष'
      : l === 'en' ? 'Monthly (Both Paksha)' : 'मासिक (दोनों पक्ष)';
  return `${pakshaLabel} ${tName}`;
}

/**
 * Computes all exact Vrat / Tithi occurrences for the next 365 days
 * using real sidereal Sun-Moon ephemeris and Dharmasindhu vyapti rules.
 */
export function computeAnnualVratDates(
  rule: Pick<RecurringVratRule, 'presetId' | 'customTithiIndex' | 'customPaksha'>,
  tzHours = 5.5,
  baseDate?: Date
): VratOccurrence[] {
  const scan = getAnnualScan(tzHours, baseDate);
  const preset = getPresetMeta(rule.presetId);
  const results: VratOccurrence[] = [];

  if (preset?.isSankranti) {
    for (let i = 1; i < scan.length; i++) {
      const prev = scan[i - 1];
      const cur = scan[i];
      if (cur.sunRashiNoon !== prev.sunRashiNoon) {
        const rashiName = RASHIS[cur.sunRashiNoon] || '';
        results.push({
          dateKey: cur.dateKey,
          date: new Date(cur.year, cur.month, cur.day),
          tithiNum: 0,
          pakshaHi: 'सूर्य संक्रांति',
          pakshaEn: 'Solar Transit',
          labelHi: `${rashiName} संक्रांति`,
          labelEn: `${rashiName} Sankranti`,
          labelGu: `${rashiName} સંક્રાંતિ`,
        });
      }
    }
    return results;
  }

  let targetTithis: number[] = [];
  let vyaptiHour = 6.25;

  if (preset) {
    targetTithis = preset.tithiNums;
    vyaptiHour = preset.vyaptiHour;
  } else {
    const idx = Math.max(1, Math.min(15, rule.customTithiIndex || 4));
    const paksha = rule.customPaksha || 'shukla';
    if (paksha === 'shukla') targetTithis = [idx];
    else if (paksha === 'krishna') targetTithis = [idx + 15];
    else targetTithis = [idx, idx + 15];
    vyaptiHour = idx === 4 && paksha === 'krishna' ? 20.5 : idx === 13 ? 18.5 : 6.25;
  }

  const sampleTithi = (s: DayTithiSample, target: number): number => {
    // For chaturthi_both, apply Madhyahna for Shukla (4) and Chandrodaya for Krishna (19)
    if (rule.presetId === 'chaturthi_both') {
      return target === 4 ? s.tithiNoon : s.tithiNight;
    }
    if (vyaptiHour >= 22.5) return s.tithiMidnight;
    if (vyaptiHour >= 19.5) return s.tithiNight;
    if (vyaptiHour >= 17.0) return s.tithiEvening;
    if (vyaptiHour >= 11.0) return s.tithiNoon;
    return s.tithiMorning;
  };

  const lastMatchedByTarget = new Map<number, number>();

  // Start from index 1 (today) through 366 (+365 days)
  for (let i = 1; i < scan.length; i++) {
    const cur = scan[i];
    const prev = scan[i - 1];
    let matchedTarget = 0;

    for (const target of targetTithis) {
      const curT = sampleTithi(cur, target);
      const prevT = sampleTithi(prev, target);
      if (curT === target) {
        // Deduplicate two-day spanning tithi: pick first vyapti day cleanly
        if (prevT !== target) {
          matchedTarget = target;
          break;
        }
      } else {
        // Handle Kshay Tithi (tithi skipped between two consecutive samples!)
        const expectedPrev = target === 1 ? 30 : target - 1;
        const expectedNext = target === 30 ? 1 : target + 1;
        if (prevT === expectedPrev && curT === expectedNext) {
          matchedTarget = target;
          break;
        }
      }
    }

    if (matchedTarget > 0) {
      const prevIdx = lastMatchedByTarget.get(matchedTarget);
      if (prevIdx === undefined || i - prevIdx >= 10) {
        lastMatchedByTarget.set(matchedTarget, i);
        const isShukla = matchedTarget <= 15;
        const tIdx = isShukla ? matchedTarget : matchedTarget - 15;
        const tNameHi = matchedTarget === 30 ? 'अमावस्या' : TITHIS[tIdx - 1];
        const pakshaHi = isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
        const pakshaEn = isShukla ? 'Shukla Paksha' : 'Krishna Paksha';
        results.push({
          dateKey: cur.dateKey,
          date: new Date(cur.year, cur.month, cur.day),
          tithiNum: matchedTarget,
          pakshaHi,
          pakshaEn,
          labelHi: `${pakshaHi} ${tNameHi}`,
          labelEn: `${pakshaEn} ${tNameHi}`,
          labelGu: `${pakshaHi} ${tNameHi}`,
        });
      }
    }
  }

  return results;
}

export function getRecurringVratRules(): RecurringVratRule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECURRING_VRATS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function persistRecurringVratRules(rules: RecurringVratRule[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_RECURRING_VRATS, JSON.stringify(rules));
  } catch {}
}

function parseTimeHHMM(timeStr: string): { h: number; min: number } {
  const parts = (timeStr || '07:00').split(':').map((n) => parseInt(n, 10));
  const h = Number.isFinite(parts[0]) ? Math.max(0, Math.min(23, parts[0])) : 7;
  const min = Number.isFinite(parts[1]) ? Math.max(0, Math.min(59, parts[1])) : 0;
  return { h, min };
}

function buildAdvanceNotificationCopy(
  eventTitle: string,
  daysBefore: number,
  eventDate: Date,
  lang = 'hi'
): { title: string; body: string } {
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  const locale = l === 'en' ? 'en-IN' : l === 'gu' ? 'gu-IN' : 'hi-IN';
  const dateLabel = eventDate.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  });

  if (daysBefore === 0) {
    if (l === 'en') {
      return {
        title: `🔔 Today: ${eventTitle}`,
        body: `Today (${dateLabel}) is ${eventTitle}. Begin your sacred sankalpa and puja.`,
      };
    }
    if (l === 'gu') {
      return {
        title: `🔔 આજે: ${eventTitle}`,
        body: `આજે (${dateLabel}) ${eventTitle} છે. શુભ સંકલ્પ અને પૂજા-અર્ચના કરો.`,
      };
    }
    return {
      title: `🔔 आज: ${eventTitle}`,
      body: `आज (${dateLabel}) ${eventTitle} है। प्रातः स्नान कर शुभ संकल्प व पूजा करें।`,
    };
  }

  if (daysBefore === 1) {
    if (l === 'en') {
      return {
        title: `⏰ Tomorrow: ${eventTitle}`,
        body: `1 day left — ${eventTitle} is tomorrow (${dateLabel}). Prepare puja & vrat essentials.`,
      };
    }
    if (l === 'gu') {
      return {
        title: `⏰ આવતીકાલે: ${eventTitle}`,
        body: `૧ દિવસ બાકી — આવતીકાલે (${dateLabel}) ${eventTitle} છે. પૂજા-વ્રતની તૈયારી કરી લો.`,
      };
    }
    return {
      title: `⏰ कल है: ${eventTitle}`,
      body: `१ दिन शेष — कल (${dateLabel}) ${eventTitle} है। व्रत व पूजा की तैयारी कर लें।`,
    };
  }

  if (l === 'en') {
    return {
      title: `📅 In ${daysBefore} Days: ${eventTitle}`,
      body: `Reminder (${daysBefore} days ahead): ${eventTitle} is on ${dateLabel}.`,
    };
  }
  if (l === 'gu') {
    return {
      title: `📅 ${daysBefore} દિવસ પછી: ${eventTitle}`,
      body: `અગાઉથી સૂચના: ${dateLabel} ના રોજ ${eventTitle} છે. તૈયારી શરૂ કરો.`,
    };
  }
  return {
    title: `📅 ${daysBefore} दिन बाद: ${eventTitle}`,
    body: `पूर्व सूचना (${daysBefore} दिन पहले): ${dateLabel} को ${eventTitle} है। व्रत व सामग्री की तैयारी रखें।`,
  };
}

/**
 * Arms native alarms for a single recurring rule over a rolling 120-day window
 * (keeps OEM AlarmManager quota safe while refreshing automatically on app launch).
 */
export function armRuleNativeAlarms(
  rule: RecurringVratRule,
  tzHours = 5.5,
  lang = 'hi'
): string[] {
  // Cancel previous alarm IDs for this rule first
  if (Array.isArray(rule.scheduledAlarmIds)) {
    for (const oldId of rule.scheduledAlarmIds) {
      cancelNativeReminder(oldId);
    }
  }
  if (!rule.enabled) return [];

  const occurrences = computeAnnualVratDates(rule, tzHours);
  const { h, min } = parseTimeHHMM(rule.timeStr);
  const nowMs = Date.now();
  const windowEndMs = nowMs + 120 * 86400000;
  const lead = Math.max(0, Math.min(3, rule.leadDays ?? 2));
  const title = getRuleDisplayTitle(rule, lang);
  const newIds: string[] = [];

  for (const occ of occurrences) {
    if (occ.date.getTime() > windowEndMs) break;
    // Schedule from `lead` days before down to 0 (event day)
    for (let offset = lead; offset >= 0; offset--) {
      const fireDate = new Date(
        occ.date.getFullYear(),
        occ.date.getMonth(),
        occ.date.getDate() - offset,
        h,
        min,
        0
      );
      const fireMs = fireDate.getTime();
      if (fireMs <= nowMs + 30000) continue; // skip past timestamps
      const alarmId = `vrat_${rule.id}_${occ.dateKey}_d${offset}`;
      const copy = buildAdvanceNotificationCopy(title, offset, occ.date, lang);
      scheduleNativeReminder(alarmId, copy.title, copy.body, fireMs);
      newIds.push(alarmId);
    }
  }

  return newIds;
}

export function upsertRecurringVratRule(
  rule: RecurringVratRule,
  tzHours = 5.5,
  lang = 'hi'
): RecurringVratRule[] {
  const existing = getRecurringVratRules();
  const prev = existing.find((r) => r.id === rule.id);
  const merged: RecurringVratRule = {
    ...rule,
    scheduledAlarmIds: prev?.scheduledAlarmIds || rule.scheduledAlarmIds || [],
  };
  const armedIds = armRuleNativeAlarms(merged, tzHours, lang);
  merged.scheduledAlarmIds = armedIds;

  const next = prev
    ? existing.map((r) => (r.id === merged.id ? merged : r))
    : [merged, ...existing];
  persistRecurringVratRules(next);
  return next;
}

export function removeRecurringVratRule(ruleId: string): RecurringVratRule[] {
  const existing = getRecurringVratRules();
  const target = existing.find((r) => r.id === ruleId);
  if (target?.scheduledAlarmIds) {
    for (const id of target.scheduledAlarmIds) {
      cancelNativeReminder(id);
    }
  }
  const next = existing.filter((r) => r.id !== ruleId);
  persistRecurringVratRules(next);
  return next;
}

/**
 * Called on app startup to keep rolling 120-day native alarms topped up for all enabled full-year Vrat rules.
 */
export function syncAllRecurringVratAlarms(tzHours = 5.5, lang = 'hi'): void {
  const rules = getRecurringVratRules();
  if (rules.length === 0) return;
  let changed = false;
  const updated = rules.map((r) => {
    if (!r.enabled) return r;
    const ids = armRuleNativeAlarms(r, tzHours, lang);
    changed = true;
    return { ...r, scheduledAlarmIds: ids };
  });
  if (changed) persistRecurringVratRules(updated);
}

/**
 * Schedules a custom event reminder with advance lead days (e.g., 2 days before + 1 day before + event day).
 */
export function scheduleCustomReminderWithLead(
  rem: AppReminder,
  dateStr: string,
  timeStr: string,
  leadDays: number,
  lang = 'hi'
): string[] {
  const [y, m, d] = dateStr.split('-').map(Number);
  const { h, min } = parseTimeHHMM(timeStr);
  const eventDate = new Date(y, (m || 1) - 1, d || 1, h, min, 0);
  const nowMs = Date.now();
  const lead = Math.max(0, Math.min(7, leadDays));
  const ids: string[] = [];

  for (let offset = lead; offset >= 0; offset--) {
    const fireDate = new Date(y, (m || 1) - 1, (d || 1) - offset, h, min, 0);
    const fireMs = fireDate.getTime();
    if (fireMs <= nowMs + 15000) continue;
    const alarmId = offset === 0 ? rem.id : `${rem.id}_d${offset}`;
    const copy = buildAdvanceNotificationCopy(rem.title, offset, eventDate, lang);
    const bodyText = rem.body && offset === 0 ? `${rem.body} (${copy.body})` : copy.body;
    scheduleNativeReminder(alarmId, copy.title, bodyText, fireMs);
    ids.push(alarmId);
  }

  // Fallback: if all lead days were in the past but event is very soon or today, still schedule base id if future
  if (ids.length === 0 && eventDate.getTime() > nowMs + 5000) {
    scheduleNativeReminder(rem.id, rem.title, rem.body || 'शुभ समय स्मरण', eventDate.getTime());
    ids.push(rem.id);
  }

  return ids;
}
