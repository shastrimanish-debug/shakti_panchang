import React, { useState, useEffect, useMemo } from 'react';
import { AppReminder, SavedLocation } from '../types';
import { getStoredReminders, saveReminder, deleteReminder, getStoredLocation } from '../services/storage';
import { cancelNativeReminder } from '../lib/device';
import {
  VRAT_PRESETS,
  RecurringVratRule,
  VratPresetMeta,
  PakshaFilter,
  VratOccurrence,
  computeAnnualVratDates,
  getRecurringVratRules,
  upsertRecurringVratRule,
  removeRecurringVratRule,
  getRuleDisplayTitle,
  scheduleCustomReminderWithLead,
} from '../services/vratReminders';
import { TITHIS } from '../services/astronomy';
import { VedicDatePickerModal, VedicTimePickerModal } from './VedicDateTimePickerModals';
import { ParchmentSelect } from './ParchmentSelect';
import {
  Bell,
  BellRing,
  Calendar,
  Clock,
  Trash2,
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  CalendarClock,
} from 'lucide-react';
import { useLanguage } from '../i18n';

function pickL<T>(lang: string, hi: T, en: T, gu: T): T {
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  if (l === 'en') return en;
  if (l === 'gu') return gu;
  return hi;
}

function getTodayYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function format12hTime(timeStr: string, lang: string): string {
  const [hStr, mStr] = (timeStr || '07:00').split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return '07:00 AM';
  const isPm = h >= 12;
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  const suffix = isPm
    ? pickL(lang, 'PM', 'PM', 'PM')
    : pickL(lang, 'AM', 'AM', 'AM');
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatDateShort(date: Date, lang: string): string {
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  const locale = l === 'en' ? 'en-IN' : l === 'gu' ? 'gu-IN' : 'hi-IN';
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  });
}

function formatDateYMDDisplay(ymd: string, lang: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  const locale = l === 'en' ? 'en-IN' : l === 'gu' ? 'gu-IN' : 'hi-IN';
  return dt.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short',
  });
}

function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

interface RemindersViewProps {
  location?: SavedLocation;
  onOpenUmaModal?: (query?: string) => void;
  onPrevChapter?: () => void;
  onNextChapter?: () => void;
}

type ActiveTabId = 'vrats' | 'custom' | 'active';

export const RemindersView: React.FC<RemindersViewProps> = ({
  location,
  onOpenUmaModal,
}) => {
  const { t, language } = useLanguage();
  const resolvedLocation = location || getStoredLocation();
  const tzHours = typeof resolvedLocation.timezoneHours === 'number' ? resolvedLocation.timezoneHours : 5.5;

  // Navigation tab
  const [activeTab, setActiveTab] = useState<ActiveTabId>('vrats');

  // Persisted data
  const [vratRules, setVratRules] = useState<RecurringVratRule[]>(() => getRecurringVratRules());
  const [customReminders, setCustomReminders] = useState<AppReminder[]>(() => getStoredReminders());

  // Global defaults for newly enabled Vrat rules (Default: 2 days before at 07:00 AM)
  const [defaultLeadDays, setDefaultLeadDays] = useState<number>(2);
  const [defaultAlertTime, setDefaultAlertTime] = useState<string>('07:00');
  const [expandedPresetId, setExpandedPresetId] = useState<string | null>(null);

  // Custom Annual Monthly Tithi form
  const [customTithiPaksha, setCustomTithiPaksha] = useState<PakshaFilter>('shukla');
  const [customTithiIndex, setCustomTithiIndex] = useState<string>('4'); // Default Chaturthi
  const [customTithiLabel, setCustomTithiLabel] = useState<string>('');

  // Custom Single Event form
  const [eventTitle, setEventTitle] = useState<string>('');
  const [eventNote, setEventNote] = useState<string>('');
  const [eventDateStr, setEventDateStr] = useState<string>(() => getTodayYMD());
  const [eventTimeStr, setEventTimeStr] = useState<string>('07:00');
  const [eventLeadDays, setEventLeadDays] = useState<number>(2);

  // Custom Themed Picker Modals state
  const [isDatePickerOpen, setIsDatePickerOpen] = useState<boolean>(false);
  const [timePickerTarget, setTimePickerTarget] = useState<
    null | { kind: 'default' } | { kind: 'event' } | { kind: 'rule'; ruleId: string }
  >(null);

  // Toast message
  const [toastMsg, setToastMsg] = useState<string>('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  // Precompute annual dates for all 13 presets (fast cached ephemeris scan)
  const presetOccurrencesMap = useMemo(() => {
    const map: Record<string, VratOccurrence[]> = {};
    for (const preset of VRAT_PRESETS) {
      map[preset.id] = computeAnnualVratDates({ presetId: preset.id }, tzHours);
    }
    return map;
  }, [tzHours]);

  // Preview occurrences for custom annual tithi form
  const customTithiPreview = useMemo(() => {
    return computeAnnualVratDates(
      {
        presetId: 'custom_tithi',
        customPaksha: customTithiPaksha,
        customTithiIndex: Number(customTithiIndex) || 4,
      },
      tzHours
    );
  }, [customTithiPaksha, customTithiIndex, tzHours]);

  const requestNotificationPermissionSafe = () => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {}
  };

  const leadDayOptions = useMemo(
    () => [
      { value: 2, label: pickL(language, '2 दिन पहले से', '2 Days Before', '૨ દિવસ પહેલાથી') },
      { value: 1, label: pickL(language, '1 दिन पहले से', '1 Day Before', '૧ દિવસ પહેલાથી') },
      { value: 3, label: pickL(language, '3 दिन पहले से', '3 Days Before', '૩ દિવસ પહેલાથી') },
      { value: 0, label: pickL(language, 'केवल उसी दिन', 'Same Day Only', 'માત્ર તે દિવસે') },
    ],
    [language]
  );

  const pakshaOptions = useMemo(
    () => [
      { value: 'shukla', label: pickL(language, 'शुक्ल पक्ष (Shukla)', 'Shukla Paksha', 'શુક્લ પક્ષ') },
      { value: 'krishna', label: pickL(language, 'कृष्ण पक्ष (Krishna)', 'Krishna Paksha', 'કૃષ્ણ પક્ષ') },
      { value: 'both', label: pickL(language, 'दोनों पक्ष (शुक्ल + कृष्ण)', 'Both Paksha (Monthly 2x)', 'બંને પક્ષ (શુક્લ + કૃષ્ણ)') },
    ],
    [language]
  );

  const tithiOptions = useMemo(
    () =>
      TITHIS.map((name, idx) => {
        const num = idx + 1;
        const label =
          num === 15
            ? customTithiPaksha === 'krishna'
              ? '15. अमावस्या (Amavasya)'
              : customTithiPaksha === 'both'
              ? '15. पूर्णिमा / अमावस्या'
              : '15. पूर्णिमा (Purnima)'
            : `${num}. ${name}`;
        return { value: String(num), label };
      }),
    [customTithiPaksha]
  );

  // Toggle a preset full-year rule ON / OFF
  const handleTogglePreset = (preset: VratPresetMeta) => {
    const ruleId = `preset_${preset.id}`;
    const existing = vratRules.find((r) => r.id === ruleId);
    if (existing && existing.enabled) {
      const updated = removeRecurringVratRule(ruleId);
      setVratRules(updated);
      showToast(
        pickL(
          language,
          `${preset.titleHi} का वार्षिक रिमाइंडर बंद कर दिया गया।`,
          `Turned off annual reminder for ${preset.titleEn}.`,
          `${preset.titleGu} નું વાર્ષિક રિમાઇન્ડર બંધ કર્યું.`
        )
      );
      return;
    }

    requestNotificationPermissionSafe();
    const newRule: RecurringVratRule = {
      id: ruleId,
      presetId: preset.id,
      leadDays: defaultLeadDays,
      timeStr: defaultAlertTime,
      enabled: true,
      createdAt: Date.now(),
    };
    const updated = upsertRecurringVratRule(newRule, tzHours, language);
    setVratRules(updated);
    const count = (presetOccurrencesMap[preset.id] || []).length;
    showToast(
      pickL(
        language,
        `${preset.titleHi} पूरे वर्ष (${count} तिथियाँ) सेट! ${defaultLeadDays > 0 ? `${defaultLeadDays} दिन पहले से` : 'उसी दिन'} अलर्ट मिलेगा।`,
        `${preset.titleEn} enabled for full year (${count} dates)!`,
        `${preset.titleGu} આખા વર્ષ (${count} તિથિઓ) માટે સેટ!`
      )
    );
  };

  // Update leadDays or timeStr of an active recurring rule
  const handleUpdateRuleSettings = (ruleId: string, patch: Partial<Pick<RecurringVratRule, 'leadDays' | 'timeStr'>>) => {
    const target = vratRules.find((r) => r.id === ruleId);
    if (!target) return;
    const updatedRule: RecurringVratRule = { ...target, ...patch };
    const updated = upsertRecurringVratRule(updatedRule, tzHours, language);
    setVratRules(updated);
    showToast(
      pickL(
        language,
        'रिमाइंडर समय/अवधि अपडेट हो गई!',
        'Reminder schedule updated!',
        'રિમાઇન્ડર સમય અપડેટ થયો!'
      )
    );
  };

  // Add a Custom Full-Year Monthly Tithi rule
  const handleAddCustomAnnualTithi = () => {
    requestNotificationPermissionSafe();
    const idx = Math.max(1, Math.min(15, Number(customTithiIndex) || 4));
    const ruleId = `custom_${customTithiPaksha}_${idx}_${Date.now()}`;
    const newRule: RecurringVratRule = {
      id: ruleId,
      presetId: 'custom_tithi',
      customPaksha: customTithiPaksha,
      customTithiIndex: idx,
      customTitle: customTithiLabel.trim() || undefined,
      leadDays: defaultLeadDays,
      timeStr: defaultAlertTime,
      enabled: true,
      createdAt: Date.now(),
    };
    const updated = upsertRecurringVratRule(newRule, tzHours, language);
    setVratRules(updated);
    setCustomTithiLabel('');
    showToast(
      pickL(
        language,
        `कस्टम वार्षिक तिथि (${customTithiPreview.length} तिथियाँ) पूरे वर्ष के लिए सक्रिय हो गई!`,
        `Custom annual Tithi (${customTithiPreview.length} dates) activated!`,
        `કસ્ટમ વાર્ષિક તિથિ (${customTithiPreview.length} તિથિઓ) સક્રિય થઈ!`
      )
    );
  };

  const handleRemoveRule = (ruleId: string) => {
    const updated = removeRecurringVratRule(ruleId);
    setVratRules(updated);
    showToast(pickL(language, 'वार्षिक रिमाइंडर हटा दिया गया।', 'Annual reminder removed.', 'વાર્ષિક રિમાઇન્ડર દૂર કર્યું.'));
  };

  // Save a Custom Single Event Reminder with Advance Lead Days
  const handleAddCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle =
      eventTitle.trim() ||
      pickL(language, 'शुभ पूजा व संकल्प स्मरण', 'Auspicious Puja & Vow Reminder', 'શુભ પૂજા અને સંકલ્પ સ્મરણ');
    const cleanBody =
      eventNote.trim() ||
      pickL(language, 'शुभ समय पर पूजा व संकल्प करें।', 'Perform your puja & sankalpa on time.', 'શુભ સમયે પૂજા અને સંકલ્પ કરો.');

    const [y, m, d] = eventDateStr.split('-').map(Number);
    const [h, min] = eventTimeStr.split(':').map(Number);
    const targetDate = new Date(y, (m || 1) - 1, d || 1, h || 7, min || 0, 0);

    requestNotificationPermissionSafe();

    const baseReminder: AppReminder = {
      id: `rem_${Date.now()}`,
      title: cleanTitle,
      body: cleanBody,
      timestamp: targetDate.getTime(),
      timeStr: eventTimeStr,
      leadDays: eventLeadDays,
      type: 'custom',
      createdAt: Date.now(),
    };

    const alarmIds = scheduleCustomReminderWithLead(baseReminder, eventDateStr, eventTimeStr, eventLeadDays, language);
    const finalReminder: AppReminder = { ...baseReminder, alarmIds };

    saveReminder(finalReminder);
    setCustomReminders(getStoredReminders());
    setEventTitle('');
    setEventNote('');

    showToast(
      pickL(
        language,
        eventLeadDays > 0
          ? `रिमाइंडर सहेजा गया! ${eventLeadDays} दिन पहले से अलर्ट मिलेगा।`
          : 'रिमाइंडर सफलतापूर्वक सहेजा गया!',
        eventLeadDays > 0
          ? `Reminder saved! Alerts start ${eventLeadDays} day(s) before.`
          : 'Reminder saved successfully!',
        eventLeadDays > 0
          ? `રિમાઇન્ડર સેવ થયું! ${eventLeadDays} દિવસ પહેલાથી એલર્ટ મળશે.`
          : 'રિમાઇન્ડર સફળતાપૂર્વક સેવ થયું!'
      )
    );
  };

  const handleDeleteCustomReminder = (rem: AppReminder) => {
    if (Array.isArray(rem.alarmIds)) {
      for (const aid of rem.alarmIds) {
        cancelNativeReminder(aid);
      }
    }
    cancelNativeReminder(rem.id);
    deleteReminder(rem.id);
    setCustomReminders(getStoredReminders());
    showToast(pickL(language, 'रिमाइंडर हटा दिया गया।', 'Reminder deleted.', 'રિમાઇન્ડર દૂર કર્યું.'));
  };

  // Compute current value for active TimePickerModal
  const activeTimePickerValue = useMemo(() => {
    if (!timePickerTarget) return '07:00';
    if (timePickerTarget.kind === 'default') return defaultAlertTime;
    if (timePickerTarget.kind === 'event') return eventTimeStr;
    const found = vratRules.find((r) => r.id === timePickerTarget.ruleId);
    return found?.timeStr || '07:00';
  }, [timePickerTarget, defaultAlertTime, eventTimeStr, vratRules]);

  const handleTimePickerChange = (newTime: string) => {
    if (!timePickerTarget) return;
    if (timePickerTarget.kind === 'default') {
      setDefaultAlertTime(newTime);
    } else if (timePickerTarget.kind === 'event') {
      setEventTimeStr(newTime);
    } else if (timePickerTarget.kind === 'rule') {
      handleUpdateRuleSettings(timePickerTarget.ruleId, { timeStr: newTime });
    }
  };

  // Preview text for custom event advance dates
  const eventLeadPreviewDates = useMemo(() => {
    if (!eventDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(eventDateStr)) return [];
    const [y, m, d] = eventDateStr.split('-').map(Number);
    const base = new Date(y, m - 1, d);
    const list: { offset: number; label: string }[] = [];
    for (let off = eventLeadDays; off >= 0; off--) {
      const dt = addDays(base, -off);
      const tag =
        off === 0
          ? pickL(language, 'मुख्य दिन', 'Event Day', 'મુખ્ય દિવસ')
          : pickL(language, `${off} दिन पहले`, `${off}d before`, `${off} દિવસ પહેલા`);
      list.push({ offset: off, label: `${formatDateShort(dt, language)} (${tag})` });
    }
    return list;
  }, [eventDateStr, eventLeadDays, language]);

  const activeTotalCount = vratRules.filter((r) => r.enabled).length + customReminders.length;
  const activeGradient = 'linear-gradient(135deg, var(--bx-header) 0%, var(--bx-header-2) 100%)';

  return (
    <div
      data-swipe-ignore="true"
      className="h-full w-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bx-bg)', color: 'var(--bx-ink)' }}
    >
      {/* Top Module Header Bar */}
      <div
        style={{
          background: activeGradient,
          color: '#FFFFFF',
          borderColor: 'var(--bx-gold)',
        }}
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <BellRing className="w-4.5 h-4.5" style={{ color: 'var(--bx-head-sub)' }} />
          </div>
          <div className="min-w-0">
            <h2 className="font-granth font-bold text-sm sm:text-base leading-tight truncate" style={{ color: '#FFFFFF' }}>
              {t('nav.reminders', pickL(language, 'स्मृति व संकल्प (रिमाइंडर)', 'Reminders & Vrat Alerts', 'સ્મૃતિ અને સંકલ્પ (રિમાઇન્ડર)'))}
            </h2>
            <p className="text-[10.5px] leading-tight truncate" style={{ color: 'var(--bx-head-sub)' }}>
              {pickL(
                language,
                'पूरे वर्ष के मासिक व्रत अलर्ट व पूर्व-सूचना (2 दिन पहले से)',
                'Full-year auto monthly Vrat & advance alerts',
                'આખા વર્ષના માસિક વ્રત અને અગાઉથી એલર્ટ'
              )}
            </p>
          </div>
        </div>
        {onOpenUmaModal && (
          <button
            type="button"
            onClick={() =>
              onOpenUmaModal(
                pickL(
                  language,
                  'संकष्टी चतुर्थी, एकादशी और प्रदोष व्रत के नियम व पूजा विधि बताएं',
                  'Explain Sankashti Chaturthi, Ekadashi and Pradosh Vrat rules',
                  'સંકષ્ટી ચતુર્થી, અગિયારસ અને પ્રદોષ વ્રતના નિયમ જણાવો'
                )
              )
            }
            className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--bx-head-sub)' }} />
            <span>{pickL(language, 'उमा', 'Uma', 'ઉમા')}</span>
          </button>
        )}
      </div>

      {/* Segmented 3-Tab Switcher */}
      <div
        style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
        className="px-3 py-2 border-b shrink-0"
      >
        <div
          style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)' }}
          className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
        >
          {[
            {
              id: 'vrats' as ActiveTabId,
              label: pickL(language, 'वर्षभर व्रत', 'Yearly Vrats', 'વર્ષભર વ્રત'),
            },
            {
              id: 'custom' as ActiveTabId,
              label: pickL(language, '+ नया इवेंट', '+ New Event', '+ નવો ઇવેન્ટ'),
            },
            {
              id: 'active' as ActiveTabId,
              label: pickL(language, `सक्रिय (${activeTotalCount})`, `Active (${activeTotalCount})`, `સક્રિય (${activeTotalCount})`),
            },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={
                  isSelected
                    ? { background: activeGradient, color: '#FFFFFF' }
                    : { color: 'var(--bx-ink)' }
                }
                className={`py-2 px-1.5 rounded-lg text-xs font-bold transition cursor-pointer truncate ${
                  isSelected ? 'shadow-xs' : 'opacity-80 hover:opacity-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Toast Feedback */}
      {toastMsg && (
        <div className="px-3 pt-2 shrink-0">
          <div
            style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
            className="px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shadow-sm animate-in fade-in duration-150"
          >
            <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--bx-head-sub)' }} />
            <span className="leading-snug">{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Main Scrollable Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 pb-24 space-y-3">
        {/* ================= TAB 1: FULL-YEAR AUTOMATIC VRAT REMINDERS ================= */}
        {activeTab === 'vrats' && (
          <>
            {/* Default Lead-Time & Alert-Time Settings Card */}
            <div
              style={{
                backgroundColor: 'var(--bx-panel)',
                borderColor: 'var(--bx-gold)',
              }}
              className="rounded-2xl border p-3 space-y-2.5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-granth font-bold text-sm" style={{ color: 'var(--bx-ink)' }}>
                    {pickL(
                      language,
                      'एक बार चुनें — हर महीने अपने आप अलर्ट पाएं',
                      'Select Once — Auto Alert Every Month All Year',
                      'એક વાર પસંદ કરો — દર મહિને આપમેળે એલર્ટ મેળવો'
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--bx-mute)' }}>
                    {pickL(
                      language,
                      'जैसे ही आप संकष्टी चतुर्थी, ग्यारस या प्रदोष चालू करेंगे, पूरे 12 महीनों की सभी तिथियों पर चुने हुए दिन पहले से अलर्ट आएगा।',
                      'Enable Sankashti Chaturthi, Ekadashi or Pradosh once to get automatic advance reminders every month for the entire year.',
                      'સંકષ્ટી ચતુર્થી, અગિયારસ કે પ્રદોષ ચાલુ કરતા જ આખા ૧૨ મહિનાની બધી તિથિઓ પર અગાઉથી એલર્ટ આવશે.'
                    )}
                  </p>
                </div>
              </div>

              {/* Default Advance Days Picker */}
              <div>
                <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--bx-mute)' }}>
                  {pickL(language, 'कितने दिन पहले से रिमाइंडर आए:', 'Start Reminding Before Event:', 'કેટલા દિવસ પહેલાથી રિમાઇન્ડર આવે:')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {leadDayOptions.map((opt) => {
                    const selected = defaultLeadDays === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDefaultLeadDays(opt.value)}
                        style={
                          selected
                            ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                            : { backgroundColor: 'var(--bx-cream)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                        }
                        className="py-1.5 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Notification Time Picker */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold" style={{ color: 'var(--bx-mute)' }}>
                  {pickL(language, 'अलर्ट का समय:', 'Alert Time:', 'એલર્ટનો સમય:')}
                </span>
                <button
                  type="button"
                  onClick={() => setTimePickerTarget({ kind: 'default' })}
                  style={{
                    backgroundColor: 'var(--bx-cream)',
                    borderColor: 'var(--bx-gold)',
                    color: 'var(--bx-ink)',
                  }}
                  className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--bx-header)' }} />
                  <span>{format12hTime(defaultAlertTime, language)}</span>
                </button>
              </div>
            </div>

            {/* All 13 Presets List */}
            <div className="space-y-2.5">
              {VRAT_PRESETS.map((preset) => {
                const ruleId = `preset_${preset.id}`;
                const activeRule = vratRules.find((r) => r.id === ruleId && r.enabled);
                const isEnabled = Boolean(activeRule);
                const occs = presetOccurrencesMap[preset.id] || [];
                const nextOcc = occs[0];
                const effectiveLead = activeRule ? activeRule.leadDays : defaultLeadDays;
                const effectiveTime = activeRule ? activeRule.timeStr : defaultAlertTime;
                const isExpanded = expandedPresetId === preset.id;
                const titleText = pickL(language, preset.titleHi, preset.titleEn, preset.titleGu);
                const subText = pickL(language, preset.subtitleHi, preset.subtitleEn, preset.subtitleGu);

                return (
                  <div
                    key={preset.id}
                    style={{
                      backgroundColor: 'var(--bx-panel)',
                      borderColor: isEnabled ? 'var(--bx-gold)' : 'var(--bx-line)',
                    }}
                    className={`rounded-2xl border p-3 space-y-2 transition ${isEnabled ? 'shadow-sm' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div
                          style={{
                            backgroundColor: 'var(--bx-cream)',
                            borderColor: 'var(--bx-line)',
                          }}
                          className="w-10 h-10 rounded-xl border flex items-center justify-center text-lg shrink-0"
                        >
                          {preset.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-granth font-bold text-sm leading-snug" style={{ color: 'var(--bx-ink)' }}>
                            {titleText}
                          </div>
                          <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--bx-mute)' }}>
                            {subText}
                          </div>
                          {nextOcc && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10.5px] font-bold">
                              <span
                                style={{
                                  backgroundColor: 'var(--bx-cream)',
                                  borderColor: 'var(--bx-line)',
                                  color: 'var(--bx-ink)',
                                }}
                                className="px-2 py-0.5 rounded-lg border"
                              >
                                {pickL(language, 'अगली:', 'Next:', 'આગામી:')} {formatDateShort(nextOcc.date, language)}
                              </span>
                              {effectiveLead > 0 && (
                                <span
                                  style={{ color: 'var(--bx-header)' }}
                                  className="text-[10.5px] font-bold"
                                >
                                  🔔 {pickL(language, `${effectiveLead} दिन पहले से`, `${effectiveLead}d ahead`, `${effectiveLead} દિવસ પહેલા`)} (
                                  {formatDateShort(addDays(nextOcc.date, -effectiveLead), language)})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 1-Tap ON / OFF Button */}
                      <button
                        type="button"
                        onClick={() => handleTogglePreset(preset)}
                        style={
                          isEnabled
                            ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                            : { backgroundColor: 'var(--bx-cream)', color: 'var(--bx-ink)', borderColor: 'var(--bx-gold)' }
                        }
                        className="px-3 py-2 rounded-xl border text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer active:scale-95 transition"
                      >
                        {isEnabled ? (
                          <>
                            <Check className="w-3.5 h-3.5" style={{ color: 'var(--bx-head-sub)' }} />
                            <span>{pickL(language, 'सक्रिय', 'ON', 'ચાલુ')}</span>
                          </>
                        ) : (
                          <>
                            <Bell className="w-3.5 h-3.5" style={{ color: 'var(--bx-header)' }} />
                            <span>{pickL(language, 'चालू करें', 'Enable', 'ચાલુ કરો')}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Per-rule inline quick settings when enabled */}
                    {isEnabled && activeRule && (
                      <div
                        style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
                        className="rounded-xl border p-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex flex-wrap items-center gap-1">
                          {[2, 1, 3, 0].map((ld) => {
                            const activeLd = activeRule.leadDays === ld;
                            return (
                              <button
                                key={ld}
                                type="button"
                                onClick={() => handleUpdateRuleSettings(activeRule.id, { leadDays: ld })}
                                style={
                                  activeLd
                                    ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                                    : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                                }
                                className="px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer"
                              >
                                {ld === 0
                                  ? pickL(language, 'उसी दिन', 'Same day', 'તે દિવસે')
                                  : pickL(language, `${ld} दिन पहले`, `${ld}d before`, `${ld} દિ. પહેલા`)}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => setTimePickerTarget({ kind: 'rule', ruleId: activeRule.id })}
                          style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Clock className="w-3 h-3" style={{ color: 'var(--bx-header)' }} />
                          <span>{format12hTime(effectiveTime, language)}</span>
                        </button>
                      </div>
                    )}

                    {/* Expandable Full-Year Exact Dates Preview */}
                    <button
                      type="button"
                      onClick={() => setExpandedPresetId(isExpanded ? null : preset.id)}
                      style={{ color: 'var(--bx-header)', borderColor: 'var(--bx-line)' }}
                      className="w-full pt-1.5 border-t flex items-center justify-between text-[11px] font-bold cursor-pointer"
                    >
                      <span>
                        {pickL(
                          language,
                          `पूरे वर्ष की सभी तिथियाँ देखें (${occs.length} तिथियाँ)`,
                          `View All Full-Year Dates (${occs.length} dates)`,
                          `આખા વર્ષની બધી તિથિઓ જુઓ (${occs.length} તિથિઓ)`
                        )}
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {isExpanded && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        {occs.map((occ) => {
                          const alertStart = addDays(occ.date, -effectiveLead);
                          return (
                            <div
                              key={`${preset.id}_${occ.dateKey}`}
                              style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
                              className="px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-bold truncate" style={{ color: 'var(--bx-ink)' }}>
                                  {formatDateShort(occ.date, language)}, {occ.date.getFullYear()}
                                </div>
                                <div className="text-[10px] truncate" style={{ color: 'var(--bx-mute)' }}>
                                  {pickL(language, occ.labelHi, occ.labelEn, occ.labelGu)}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-[10px] font-bold" style={{ color: 'var(--bx-header)' }}>
                                  {effectiveLead > 0
                                    ? `${pickL(language, 'अलर्ट:', 'Alert:', 'એલર્ટ:')} ${formatDateShort(alertStart, language)}`
                                    : pickL(language, 'उसी दिन', 'Same day', 'તે દિવસે')}
                                </div>
                                <div className="text-[9.5px]" style={{ color: 'var(--bx-mute)' }}>
                                  {format12hTime(effectiveTime, language)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Custom Annual Monthly Tithi Builder */}
            <div
              style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-gold)' }}
              className="rounded-2xl border p-3.5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 shrink-0" style={{ color: 'var(--bx-header)' }} />
                <div>
                  <h3 className="font-granth font-bold text-sm" style={{ color: 'var(--bx-ink)' }}>
                    {pickL(
                      language,
                      'अन्य किसी भी मासिक तिथि का पूरे वर्ष रिमाइंडर जोड़ें',
                      'Add Any Custom Monthly Tithi for Full Year',
                      'અન્ય કોઈપણ માસિક તિથિનું વાર્ષિક રિમાઇન્ડર ઉમેરો'
                    )}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--bx-mute)' }}>
                    {pickL(
                      language,
                      'जैसे: शुक्ल पक्ष पंचमी, कृष्ण पक्ष द्वितीया या कोई विशेष कुलदेवता तिथि',
                      'e.g., Shukla Panchami, Krishna Dwitiya, or monthly family puja Tithi',
                      'જેમ કે: શુક્લ પક્ષ પંચમી, કૃષ્ણ પક્ષ બીજ કે કુળદેવતા તિથિ'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--bx-mute)' }}>
                    {pickL(language, 'पक्ष चुनें (Paksha)', 'Select Paksha', 'પક્ષ પસંદ કરો')}
                  </label>
                  <ParchmentSelect
                    value={customTithiPaksha}
                    onChange={(v) => setCustomTithiPaksha(v as PakshaFilter)}
                    options={pakshaOptions}
                    title={pickL(language, 'पक्ष चुनें', 'Select Paksha', 'પક્ષ પસંદ કરો')}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--bx-mute)' }}>
                    {pickL(language, 'तिथि चुनें (Tithi)', 'Select Tithi', 'તિથિ પસંદ કરો')}
                  </label>
                  <ParchmentSelect
                    value={customTithiIndex}
                    onChange={(v) => setCustomTithiIndex(v)}
                    options={tithiOptions}
                    title={pickL(language, 'तिथि चुनें', 'Select Tithi', 'તિથિ પસંદ કરો')}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--bx-mute)' }}>
                  {pickL(language, 'कस्टम नाम (वैकल्पिक)', 'Custom Title (Optional)', 'કસ્ટમ નામ (વૈકલ્પિક)')}
                </label>
                <input
                  type="text"
                  data-swipe-ignore="true"
                  autoComplete="off"
                  value={customTithiLabel}
                  onChange={(e) => setCustomTithiLabel(e.target.value)}
                  placeholder={pickL(
                    language,
                    'जैसे: कुलदेवी पूजा, गुरु पूर्णिमा व्रत...',
                    'e.g. Monthly Family Puja...',
                    'જેમ કે: કુળદેવી પૂજા...'
                  )}
                  style={{
                    backgroundColor: 'var(--bx-cream)',
                    borderColor: 'var(--bx-line)',
                    color: 'var(--bx-ink)',
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                />
              </div>

              {customTithiPreview.length > 0 && (
                <div
                  style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)', color: 'var(--bx-mute)' }}
                  className="rounded-xl border px-3 py-2 text-[11px]"
                >
                  <span className="font-bold" style={{ color: 'var(--bx-ink)' }}>
                    {pickL(language, `अगले 1 वर्ष में ${customTithiPreview.length} तिथियाँ:`, `${customTithiPreview.length} dates in next 12 months:`, `આગામી ૧ વર્ષમાં ${customTithiPreview.length} તિથિઓ:`)}
                  </span>{' '}
                  {customTithiPreview
                    .slice(0, 4)
                    .map((o) => formatDateShort(o.date, language))
                    .join(' • ')}
                  {customTithiPreview.length > 4 ? ' ...' : ''}
                </div>
              )}

              <button
                type="button"
                onClick={handleAddCustomAnnualTithi}
                style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
                className="w-full py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-[0.99]"
              >
                <Plus className="w-4 h-4" style={{ color: 'var(--bx-head-sub)' }} />
                <span>
                  {pickL(
                    language,
                    `पूरे वर्ष के लिए जोड़ें (${defaultLeadDays > 0 ? `${defaultLeadDays} दिन पहले से अलर्ट` : 'उसी दिन अलर्ट'})`,
                    `Add Full-Year Reminder (${defaultLeadDays > 0 ? `${defaultLeadDays}d ahead` : 'Same day'})`,
                    `આખા વર્ષ માટે ઉમેરો (${defaultLeadDays > 0 ? `${defaultLeadDays} દિવસ પહેલાથી` : 'તે દિવસે'})`
                  )}
                </span>
              </button>
            </div>
          </>
        )}

        {/* ================= TAB 2: CUSTOM SINGLE EVENT REMINDER ================= */}
        {activeTab === 'custom' && (
          <form
            onSubmit={handleAddCustomEvent}
            style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-gold)' }}
            className="rounded-2xl border p-4 space-y-3.5 shadow-xs"
          >
            <div>
              <h3 className="font-granth font-bold text-base" style={{ color: 'var(--bx-ink)' }}>
                {pickL(language, 'नया शुभ स्मरण / इवेंट जोड़ें', 'Add New Event Reminder', 'નવું શુભ સ્મરણ / ઇવેન્ટ ઉમેરો')}
              </h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--bx-mute)' }}>
                {pickL(
                  language,
                  'किसी भी पूजा, व्रत, मुहूर्त या विशेष दिन के लिए 2 दिन पहले से ऑटोमैटिक रिमाइंडर सेट करें।',
                  'Set automatic advance reminders (starting 2 days prior) for any Puja, Vrat, or Muhurat.',
                  'કોઈપણ પૂજા, વ્રત કે મુહૂર્ત માટે ૨ દિવસ પહેલાથી ઓટોમેટિક રિમાઇન્ડર સેટ કરો.'
                )}
              </p>
            </div>

            {/* Title Input (100% Mobile Keyboard Friendly) */}
            <div>
              <label className="text-xs font-bold block mb-1" style={{ color: 'var(--bx-ink)' }}>
                {pickL(language, 'इवेंट / व्रत का नाम (Title)', 'Event / Vrat Title', 'ઇવેન્ટ / વ્રતનું નામ')}
              </label>
              <input
                type="text"
                data-swipe-ignore="true"
                autoComplete="off"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder={pickL(
                  language,
                  'जैसे: संकष्टी चतुर्थी पूजा, गृह प्रवेश, जन्मदिन...',
                  'e.g. Sankashti Puja, Griha Pravesh, Birthday...',
                  'જેમ કે: સંકષ્ટી પૂજા, ગૃહ પ્રવેશ, જન્મદિવસ...'
                )}
                style={{
                  backgroundColor: 'var(--bx-cream)',
                  borderColor: 'var(--bx-line)',
                  color: 'var(--bx-ink)',
                }}
                className="w-full rounded-xl border px-3.5 py-3 text-sm font-semibold outline-none"
              />
            </div>

            {/* Optional Note Input */}
            <div>
              <label className="text-xs font-bold block mb-1" style={{ color: 'var(--bx-ink)' }}>
                {pickL(language, 'नोट / पूजा सामग्री (वैकल्पिक)', 'Note / Details (Optional)', 'નોંધ / વિગત (વૈકલ્પિક)')}
              </label>
              <input
                type="text"
                data-swipe-ignore="true"
                autoComplete="off"
                value={eventNote}
                onChange={(e) => setEventNote(e.target.value)}
                placeholder={pickL(
                  language,
                  'जैसे: फल, दूर्वा, मोदक व दीपक की तैयारी रखें',
                  'e.g. Prepare fruits, flowers, diya...',
                  'જેમ કે: ફળ, ફૂલ અને દીવાની તૈયારી રાખવી'
                )}
                style={{
                  backgroundColor: 'var(--bx-cream)',
                  borderColor: 'var(--bx-line)',
                  color: 'var(--bx-ink)',
                }}
                className="w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium outline-none"
              />
            </div>

            {/* Custom Themed Date & Time Picker Buttons (ZERO native <input type="date|time">) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold block mb-1" style={{ color: 'var(--bx-ink)' }}>
                  {pickL(language, 'दिनांक चुनें (Date)', 'Select Date', 'તારીખ પસંદ કરો')}
                </label>
                <button
                  type="button"
                  onClick={() => setIsDatePickerOpen(true)}
                  style={{
                    backgroundColor: 'var(--bx-cream)',
                    borderColor: 'var(--bx-gold)',
                    color: 'var(--bx-ink)',
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <span className="text-xs sm:text-sm font-bold truncate">
                    {formatDateYMDDisplay(eventDateStr, language)}
                  </span>
                  <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--bx-header)' }} />
                </button>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1" style={{ color: 'var(--bx-ink)' }}>
                  {pickL(language, 'अलर्ट समय (Time)', 'Alert Time', 'એલર્ટ સમય')}
                </label>
                <button
                  type="button"
                  onClick={() => setTimePickerTarget({ kind: 'event' })}
                  style={{
                    backgroundColor: 'var(--bx-cream)',
                    borderColor: 'var(--bx-gold)',
                    color: 'var(--bx-ink)',
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <span className="text-xs sm:text-sm font-bold truncate">
                    {format12hTime(eventTimeStr, language)}
                  </span>
                  <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--bx-header)' }} />
                </button>
              </div>
            </div>

            {/* Advance Lead Days Selector (Default 2 Days Before) */}
            <div>
              <label className="text-xs font-bold block mb-1.5" style={{ color: 'var(--bx-ink)' }}>
                {pickL(language, 'कितने दिन पहले से रिमाइंडर शुरू हो:', 'Advance Reminder Schedule:', 'કેટલા દિવસ પહેલાથી રિમાઇન્ડર શરૂ થાય:')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {leadDayOptions.map((opt) => {
                  const selected = eventLeadDays === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setEventLeadDays(opt.value)}
                      style={
                        selected
                          ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                          : { backgroundColor: 'var(--bx-cream)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                      }
                      className="py-2 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Exact Scheduled Dates Preview Box */}
            {eventLeadPreviewDates.length > 0 && (
              <div
                style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
                className="rounded-xl border p-2.5 space-y-1"
              >
                <div className="text-[11px] font-bold" style={{ color: 'var(--bx-header)' }}>
                  🔔 {pickL(language, 'इन तारीखों पर नोटिफिकेशन मिलेगा:', 'Notifications will fire on:', 'આ તારીખોએ નોટિફિકેશન મળશે:')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {eventLeadPreviewDates.map((item) => (
                    <span
                      key={item.offset}
                      style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                      className="px-2 py-0.5 rounded-lg border text-[10.5px] font-bold"
                    >
                      {item.label} • {format12hTime(eventTimeStr, language)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
              className="w-full py-3 px-4 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99]"
            >
              <Plus className="w-4 h-4" style={{ color: 'var(--bx-head-sub)' }} />
              <span>{pickL(language, 'रिमाइंडर सहेजें', 'Save Reminder', 'રિમાઇન્ડર સેવ કરો')}</span>
            </button>
          </form>
        )}

        {/* ================= TAB 3: ACTIVE REMINDERS SUMMARY ================= */}
        {activeTab === 'active' && (
          <div className="space-y-3">
            {activeTotalCount === 0 ? (
              <div
                style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)' }}
                className="rounded-2xl border p-6 text-center space-y-3"
              >
                <Bell className="w-10 h-10 mx-auto opacity-60" style={{ color: 'var(--bx-header)' }} />
                <div className="font-granth font-bold text-base" style={{ color: 'var(--bx-ink)' }}>
                  {pickL(language, 'अभी कोई रिमाइंडर सक्रिय नहीं है', 'No Active Reminders Yet', 'હાલમાં કોઈ રિમાઇન્ડર સક્રિય નથી')}
                </div>
                <p className="text-xs max-w-xs mx-auto" style={{ color: 'var(--bx-mute)' }}>
                  {pickL(
                    language,
                    'पूरे वर्ष की संकष्टी चतुर्थी, ग्यारस या प्रदोष के लिए एक क्लिक में ऑटो रिमाइंडर चालू करें।',
                    'Enable full-year automatic reminders for Sankashti Chaturthi, Ekadashi or Pradosh in one tap.',
                    'આખા વર્ષની સંકષ્ટી ચતુર્થી, અગિયારસ કે પ્રદોષ માટે એક ક્લિકમાં ઓટો રિમાઇન્ડર ચાલુ કરો.'
                  )}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('vrats')}
                    style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
                    className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                  >
                    {pickL(language, 'वर्षभर व्रत चुनें', 'Choose Yearly Vrats', 'વર્ષભર વ્રત પસંદ કરો')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('custom')}
                    style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-gold)', color: 'var(--bx-ink)' }}
                    className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                  >
                    {pickL(language, '+ नया इवेंट', '+ New Event', '+ નવો ઇવેન્ટ')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Active Full-Year Vrat Series */}
                {vratRules.filter((r) => r.enabled).length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold px-1" style={{ color: 'var(--bx-mute)' }}>
                      {pickL(
                        language,
                        `पूरे वर्ष के ऑटोमैटिक व्रत रिमाइंडर (${vratRules.filter((r) => r.enabled).length})`,
                        `Full-Year Automatic Vrat Series (${vratRules.filter((r) => r.enabled).length})`,
                        `આખા વર્ષના ઓટોમેટિક વ્રત રિમાઇન્ડર (${vratRules.filter((r) => r.enabled).length})`
                      )}
                    </div>
                    {vratRules
                      .filter((r) => r.enabled)
                      .map((rule) => {
                        const occs =
                          rule.presetId !== 'custom_tithi' && presetOccurrencesMap[rule.presetId]
                            ? presetOccurrencesMap[rule.presetId]
                            : computeAnnualVratDates(rule, tzHours);
                        const nextOcc = occs[0];
                        return (
                          <div
                            key={rule.id}
                            style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-gold)' }}
                            className="rounded-2xl border p-3 flex items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="font-granth font-bold text-sm truncate" style={{ color: 'var(--bx-ink)' }}>
                                {getRuleDisplayTitle(rule, language)}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold" style={{ color: 'var(--bx-mute)' }}>
                                {nextOcc && (
                                  <span>
                                    📅 {pickL(language, 'अगली:', 'Next:', 'આગામી:')} {formatDateShort(nextOcc.date, language)}
                                  </span>
                                )}
                                <span>•</span>
                                <span style={{ color: 'var(--bx-header)' }}>
                                  {rule.leadDays > 0
                                    ? pickL(language, `${rule.leadDays} दिन पहले से`, `${rule.leadDays}d before`, `${rule.leadDays} દિ. પહેલા`)
                                    : pickL(language, 'उसी दिन', 'Same day', 'તે દિવસે')}
                                </span>
                                <span>•</span>
                                <span>⏰ {format12hTime(rule.timeStr, language)}</span>
                              </div>
                              <div className="text-[10px]" style={{ color: 'var(--bx-mute)' }}>
                                {pickL(
                                  language,
                                  `पूरे वर्ष की ${occs.length} तिथियों पर ऑटोमैटिक अलर्ट सक्रिय`,
                                  `Auto alerts active across ${occs.length} annual dates`,
                                  `આખા વર્ષની ${occs.length} તિથિઓ પર ઓટોમેટિક એલર્ટ સક્રિય`
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveRule(rule.id)}
                              className="p-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 transition cursor-pointer shrink-0"
                              title={pickL(language, 'हटाएं', 'Remove', 'દૂર કરો')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}

                {/* Active Custom Event Reminders */}
                {customReminders.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold px-1" style={{ color: 'var(--bx-mute)' }}>
                      {pickL(
                        language,
                        `कस्टम इवेंट रिमाइंडर (${customReminders.length})`,
                        `Custom Event Reminders (${customReminders.length})`,
                        `કસ્ટમ ઇવેન્ટ રિમાઇન્ડર (${customReminders.length})`
                      )}
                    </div>
                    {customReminders.map((rem) => {
                      const dt = rem.timestamp ? new Date(rem.timestamp) : null;
                      return (
                        <div
                          key={rem.id}
                          style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)' }}
                          className="rounded-2xl border p-3 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-granth font-bold text-sm truncate" style={{ color: 'var(--bx-ink)' }}>
                              {rem.title}
                            </div>
                            {rem.body && (
                              <div className="text-[11px] truncate" style={{ color: 'var(--bx-mute)' }}>
                                {rem.body}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold" style={{ color: 'var(--bx-mute)' }}>
                              {dt && <span>📅 {formatDateShort(dt, language)}, {dt.getFullYear()}</span>}
                              {rem.timeStr && <span>• ⏰ {format12hTime(rem.timeStr, language)}</span>}
                              {typeof rem.leadDays === 'number' && rem.leadDays > 0 && (
                                <span style={{ color: 'var(--bx-header)' }}>
                                  • 🔔 {pickL(language, `${rem.leadDays} दिन पहले से`, `${rem.leadDays}d ahead`, `${rem.leadDays} દિ. પહેલા`)}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomReminder(rem)}
                            className="p-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 transition cursor-pointer shrink-0"
                            title={pickL(language, 'हटाएं', 'Delete', 'દૂર કરો')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Custom Themed Vedic Date Picker Modal */}
      <VedicDatePickerModal
        isOpen={isDatePickerOpen}
        value={eventDateStr}
        onChange={(val) => setEventDateStr(val)}
        onClose={() => setIsDatePickerOpen(false)}
        title={pickL(language, 'इवेंट की तिथि चुनें', 'Select Event Date', 'ઇવેન્ટની તારીખ પસંદ કરો')}
      />

      {/* Custom Themed Vedic Time Picker Modal */}
      <VedicTimePickerModal
        isOpen={Boolean(timePickerTarget)}
        value={activeTimePickerValue}
        onChange={handleTimePickerChange}
        onClose={() => setTimePickerTarget(null)}
        title={pickL(language, 'रिमाइंडर समय चुनें', 'Select Reminder Time', 'રિમાઇન્ડર સમય પસંદ કરો')}
      />
    </div>
  );
};

export default RemindersView;
