import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, Clock, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../i18n';

interface VedicDatePickerModalProps {
  isOpen: boolean;
  value: string; // YYYY-MM-DD
  onChange: (val: string) => void;
  onClose: () => void;
  title?: string;
}

const MONTH_NAMES: Record<string, string[]> = {
  hi: ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  gu: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઑગસ્ટ', 'સપ્ટેમ્બર', 'ઑક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'],
  bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডिसेंबर'],
  ta: ['ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
  te: ['జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెப்டెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్'],
  kn: ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'],
  ml: ['ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മെയ്', 'ജൂൺ', 'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ'],
  pa: ['ਜਨਵਰੀ', 'ਫ਼ਰਵਰੀ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ'],
  or: ['ଜାନୁଆରୀ', 'ଫେବୃଆରୀ', 'ମାର୍ଚ୍ଚ', 'ଏପ୍ରିଲ', 'ମେ', 'ଜୁନ', 'ଜୁଲାଇ', 'ଅଗଷ୍ଟ', 'ସେପ୍ଟେମ୍ବର', 'ଅକ୍ଟୋବର', 'ନଭେମ୍ବର', 'ଡିସେମ୍ବର'],
};

const WEEKDAY_NAMES: Record<string, string[]> = {
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  gu: ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'],
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  mr: ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'],
  ta: ['ஞாயி', 'திங்', 'செவ்', 'புத', 'வியா', 'வெள்', 'சனி'],
  te: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'],
  kn: ['ಭಾನು', 'ಸೋಮ', 'ಮಂಗಳ', 'ಬುಧ', 'ಗುರು', 'ಶುಕ್ರ', 'ಶನಿ'],
  ml: ['ഞായർ', 'തിങ്കൾ', 'ചൊവ്വ', 'ബുധൻ', 'വ്യാഴം', 'വെള്ളി', 'ശനി'],
  pa: ['ਐਤ', 'ਸੋਮ', 'ਮੰਗਲ', 'ਬੁੱਧ', 'ਵੀਰ', 'ਸ਼ੁੱਕਰ', 'ਸ਼ਨੀ'],
  or: ['ରବି', 'ସୋମ', 'ମଙ୍ଗଳ', 'ବୁଧ', 'ଗୁରୁ', 'ଶୁକ୍ର', 'ଶନି'],
};

export const VedicDatePickerModal: React.FC<VedicDatePickerModalProps> = ({
  isOpen,
  value,
  onChange,
  onClose,
  title,
}) => {
  const { language } = useLanguage();
  const months = MONTH_NAMES[language] || MONTH_NAMES.hi;
  const weekdays = WEEKDAY_NAMES[language] || WEEKDAY_NAMES.hi;

  const getInitialYMD = () => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return { y, m: m - 1, d };
    }
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  };

  const [selectedY, setSelectedY] = useState<number>(() => getInitialYMD().y);
  const [selectedM, setSelectedM] = useState<number>(() => getInitialYMD().m);
  const [selectedD, setSelectedD] = useState<number>(() => getInitialYMD().d);
  const [viewMode, setViewMode] = useState<'calendar' | 'months' | 'years'>('calendar');

  useEffect(() => {
    if (isOpen) {
      const init = getInitialYMD();
      setSelectedY(init.y);
      setSelectedM(init.m);
      setSelectedD(init.d);
      setViewMode('calendar');
    }
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('shakti-hardware-back', onBack, true);
    return () => window.removeEventListener('shakti-hardware-back', onBack, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const daysInMonth = new Date(selectedY, selectedM + 1, 0).getDate();
  const firstDayOfWeek = new Date(selectedY, selectedM, 1).getDay();
  const safeDay = Math.min(selectedD, daysInMonth);

  const handleApply = () => {
    const mm = String(selectedM + 1).padStart(2, '0');
    const dd = String(safeDay).padStart(2, '0');
    onChange(`${selectedY}-${mm}-${dd}`);
    onClose();
  };

  const handleSetToday = () => {
    const now = new Date();
    setSelectedY(now.getFullYear());
    setSelectedM(now.getMonth());
    setSelectedD(now.getDate());
    setViewMode('calendar');
  };

  const yearsList: number[] = [];
  for (let y = 2035; y >= 1920; y--) {
    yearsList.push(y);
  }

  const activeGradient = 'linear-gradient(135deg, var(--bx-header) 0%, var(--bx-header-2) 100%)';

  const modalNode = (
    <div
      data-swipe-ignore="true"
      onClick={onClose}
      className="fixed inset-0 z-[210] flex items-center justify-center p-3 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--bx-bg)',
          borderColor: 'var(--bx-gold)',
          color: 'var(--bx-ink)',
        }}
        className="w-full max-w-sm rounded-2xl border-2 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div
          style={{
            background: activeGradient,
            color: '#FFFFFF',
            borderColor: 'var(--bx-gold)',
          }}
          className="p-3 flex items-center justify-between border-b"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-5 h-5 shrink-0" style={{ color: 'var(--bx-head-sub)' }} />
            <h3 className="font-bold text-sm font-granth truncate" style={{ color: '#FFFFFF' }}>
              {title || (language === 'gu' ? 'તારીખ પસંદ કરો' : language === 'en' ? 'Select Date' : 'तिथि चुनें')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-white/85 hover:text-white hover:bg-white/15 rounded-lg cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Date Summary Display */}
        <div
          style={{
            backgroundColor: 'var(--bx-cream)',
            borderColor: 'var(--bx-line)',
          }}
          className="border-b p-2.5 flex items-center justify-between"
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--bx-mute)' }}>
              {language === 'gu' ? 'પસંદ કરેલ તારીખ' : language === 'en' ? 'Selected Date' : 'चयनित तिथि'}
            </div>
            <div className="font-granth font-black text-base" style={{ color: 'var(--bx-ink)' }}>
              {safeDay} {months[selectedM]} {selectedY}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSetToday}
            style={{
              backgroundColor: 'var(--bx-panel)',
              borderColor: 'var(--bx-gold)',
              color: 'var(--bx-ink)',
            }}
            className="px-2.5 py-1 text-xs font-bold rounded-lg border cursor-pointer transition active:scale-95"
          >
            {language === 'gu' ? '📅 આજ' : language === 'en' ? '📅 Today' : '📅 आज'}
          </button>
        </div>

        {/* Month Selector Grid View */}
        {viewMode === 'months' && (
          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: 'var(--bx-mute)' }}>
                {language === 'gu' ? 'માસ પસંદ કરો' : language === 'en' ? 'Select Month' : 'माह चुनें'}
              </span>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className="text-xs font-bold hover:underline cursor-pointer"
                style={{ color: 'var(--bx-header)' }}
              >
                ✕ {language === 'gu' ? 'કેલેન્ડર' : language === 'en' ? 'Calendar' : 'कैलेंडर'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {months.map((m, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedM(idx);
                    setViewMode('calendar');
                  }}
                  style={
                    selectedM === idx
                      ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                      : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                  }
                  className="py-2 px-1 rounded-xl text-xs font-bold border transition cursor-pointer active:scale-95"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Year Selector View */}
        {viewMode === 'years' && (
          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: 'var(--bx-mute)' }}>
                {language === 'gu' ? 'વર્ષ પસંદ કરો' : language === 'en' ? 'Select Year' : 'वर्ष चुनें'}
              </span>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className="text-xs font-bold hover:underline cursor-pointer"
                style={{ color: 'var(--bx-header)' }}
              >
                ✕ {language === 'gu' ? 'કેલેન્ડર' : language === 'en' ? 'Calendar' : 'कैलेंडर'}
              </button>
            </div>

            {/* Quick +/- Stepper */}
            <div
              style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
              className="flex items-center justify-center gap-1.5 p-1.5 rounded-xl border"
            >
              {[-10, -1].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => setSelectedY((y) => Math.max(1920, y + delta))}
                  style={{ backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }}
                  className="px-2 py-1 rounded border text-[11px] font-bold cursor-pointer"
                >
                  {delta}
                </button>
              ))}
              <span className="font-granth font-black text-lg px-3" style={{ color: 'var(--bx-ink)' }}>
                {selectedY}
              </span>
              {[1, 10].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => setSelectedY((y) => Math.min(2035, y + delta))}
                  style={{ backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }}
                  className="px-2 py-1 rounded border text-[11px] font-bold cursor-pointer"
                >
                  +{delta}
                </button>
              ))}
            </div>

            {/* Decade Chips */}
            <div className="flex flex-wrap gap-1 justify-center py-0.5">
              {[1960, 1970, 1980, 1990, 1995, 2000, 2005, 2010, 2020, 2025, 2026, 2027].map((quickYear) => (
                <button
                  key={quickYear}
                  type="button"
                  onClick={() => setSelectedY(quickYear)}
                  style={
                    selectedY === quickYear
                      ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                      : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                  }
                  className="px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer"
                >
                  {quickYear}
                </button>
              ))}
            </div>

            {/* Scrollable Years Grid */}
            <div
              style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
              className="max-h-48 overflow-y-auto grid grid-cols-4 gap-1.5 p-1.5 rounded-xl border"
            >
              {yearsList.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    setSelectedY(y);
                    setViewMode('calendar');
                  }}
                  style={
                    selectedY === y
                      ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                      : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                  }
                  className="py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer"
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Default Calendar View */}
        {viewMode === 'calendar' && (
          <div className="p-3 space-y-2.5">
            {/* Year & Month Control Bar */}
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => {
                  if (selectedM === 0) {
                    setSelectedM(11);
                    setSelectedY((y) => Math.max(1920, y - 1));
                  } else {
                    setSelectedM((m) => m - 1);
                  }
                }}
                style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                className="p-1.5 rounded-lg border cursor-pointer active:scale-95"
                title="पिछला माह"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Month Toggle Button */}
              <button
                type="button"
                onClick={() => setViewMode('months')}
                style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                className="flex-1 py-1.5 px-2 rounded-lg border font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition"
              >
                <span>{months[selectedM]}</span>
                <span className="text-[10px]" style={{ color: 'var(--bx-mark)' }}>▾</span>
              </button>

              {/* Year Toggle Button */}
              <button
                type="button"
                onClick={() => setViewMode('years')}
                style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                className="w-24 py-1.5 px-2 rounded-lg border font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition"
              >
                <span>{selectedY}</span>
                <span className="text-[10px]" style={{ color: 'var(--bx-mark)' }}>▾</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (selectedM === 11) {
                    setSelectedM(0);
                    setSelectedY((y) => Math.min(2035, y + 1));
                  } else {
                    setSelectedM((m) => m + 1);
                  }
                }}
                style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
                className="p-1.5 rounded-lg border cursor-pointer active:scale-95"
                title="अगला माह"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday Names Row */}
            <div
              style={{ borderColor: 'var(--bx-line)', color: 'var(--bx-mute)' }}
              className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] pb-1 border-b"
            >
              {weekdays.map((w, idx) => (
                <div key={idx} className={idx === 0 ? 'text-rose-600' : ''}>
                  {w}
                </div>
              ))}
            </div>

            {/* Days Grid (1 to 31 with first day offset) */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="py-2" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                const isSelected = d === safeDay;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedD(d)}
                    style={
                      isSelected
                        ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                        : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                    }
                    className={`py-1.5 rounded-lg font-bold text-xs border flex items-center justify-center transition cursor-pointer active:scale-95 ${
                      isSelected ? 'shadow-sm font-black' : ''
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
          className="p-3 border-t flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
            className="flex-1 py-2 px-3 rounded-xl border font-bold text-xs transition cursor-pointer"
          >
            {language === 'gu' ? 'રદ કરો' : language === 'en' ? 'Cancel' : 'रद्द करें'}
          </button>
          <button
            type="button"
            onClick={handleApply}
            style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
            className="flex-1 py-2 px-3 rounded-xl border font-bold text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{language === 'gu' ? 'તારીખ સેટ કરો' : language === 'en' ? 'Set Date' : 'तिथि सेट करें'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

interface VedicTimePickerModalProps {
  isOpen: boolean;
  value: string; // HH:MM 24h format
  onChange: (val: string) => void;
  onClose: () => void;
  title?: string;
}

export const VedicTimePickerModal: React.FC<VedicTimePickerModalProps> = ({
  isOpen,
  value,
  onChange,
  onClose,
  title,
}) => {
  const { language } = useLanguage();

  const getInitialTime = () => {
    if (value && /^\d{1,2}:\d{2}/.test(value)) {
      const [hStr, mStr] = value.split(':');
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (!isNaN(h) && !isNaN(m)) {
        const isPm = h >= 12;
        let h12 = h % 12;
        if (h12 === 0) h12 = 12;
        return { h12, m, isPm };
      }
    }
    const now = new Date();
    const h = now.getHours();
    const isPm = h >= 12;
    let h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return { h12, m: now.getMinutes(), isPm };
  };

  const [hour12, setHour12] = useState<number>(() => getInitialTime().h12);
  const [minute, setMinute] = useState<number>(() => getInitialTime().m);
  const [isPm, setIsPm] = useState<boolean>(() => getInitialTime().isPm);

  useEffect(() => {
    if (isOpen) {
      const init = getInitialTime();
      setHour12(init.h12);
      setMinute(init.m);
      setIsPm(init.isPm);
    }
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('shakti-hardware-back', onBack, true);
    return () => window.removeEventListener('shakti-hardware-back', onBack, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApply = () => {
    let h24 = hour12;
    if (isPm) {
      if (h24 < 12) h24 += 12;
    } else {
      if (h24 === 12) h24 = 0;
    }
    const hh = String(h24).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    onChange(`${hh}:${mm}`);
    onClose();
  };

  const handleSetNow = () => {
    const now = new Date();
    const h = now.getHours();
    setIsPm(h >= 12);
    let h12 = h % 12;
    if (h12 === 0) h12 = 12;
    setHour12(h12);
    setMinute(now.getMinutes());
  };

  const displayTime = `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${
    isPm
      ? language === 'gu'
        ? 'બપોર/સાંજ (PM)'
        : language === 'en'
        ? 'PM'
        : 'सायं/दोपहर (PM)'
      : language === 'gu'
      ? 'સવાર (AM)'
      : language === 'en'
      ? 'AM'
      : 'प्रातः (AM)'
  }`;

  const activeGradient = 'linear-gradient(135deg, var(--bx-header) 0%, var(--bx-header-2) 100%)';

  const modalNode = (
    <div
      data-swipe-ignore="true"
      onClick={onClose}
      className="fixed inset-0 z-[210] flex items-center justify-center p-3 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--bx-bg)',
          borderColor: 'var(--bx-gold)',
          color: 'var(--bx-ink)',
        }}
        className="w-full max-w-sm rounded-2xl border-2 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div
          style={{
            background: activeGradient,
            color: '#FFFFFF',
            borderColor: 'var(--bx-gold)',
          }}
          className="p-3 flex items-center justify-between border-b"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-5 h-5 shrink-0" style={{ color: 'var(--bx-head-sub)' }} />
            <h3 className="font-bold text-sm font-granth truncate" style={{ color: '#FFFFFF' }}>
              {title || (language === 'gu' ? 'સમય પસંદ કરો' : language === 'en' ? 'Select Time' : 'समय चुनें')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-white/85 hover:text-white hover:bg-white/15 rounded-lg cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Time Big Display */}
        <div
          style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
          className="border-b p-3 flex items-center justify-between"
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--bx-mute)' }}>
              {language === 'gu' ? 'પસંદ કરેલ સમય' : language === 'en' ? 'Selected Time' : 'चयनित समय'}
            </div>
            <div className="font-granth font-black text-xl" style={{ color: 'var(--bx-ink)' }}>
              {displayTime}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSetNow}
            style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-gold)', color: 'var(--bx-ink)' }}
            className="px-2.5 py-1 text-xs font-bold rounded-lg border cursor-pointer transition active:scale-95"
          >
            {language === 'gu' ? '⏰ હમણાં' : language === 'en' ? '⏰ Now' : '⏰ अभी'}
          </button>
        </div>

        <div className="p-3.5 space-y-3.5">
          {/* AM / PM Toggle */}
          <div
            style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
            className="grid grid-cols-2 gap-2 p-1 rounded-xl border"
          >
            <button
              type="button"
              onClick={() => setIsPm(false)}
              style={
                !isPm
                  ? { background: activeGradient, color: '#FFFFFF' }
                  : { color: 'var(--bx-ink)' }
              }
              className="py-1.5 rounded-lg font-bold text-xs transition cursor-pointer"
            >
              {language === 'gu' ? 'સવાર (AM)' : language === 'en' ? 'AM (Morning)' : 'प्रातः (AM)'}
            </button>
            <button
              type="button"
              onClick={() => setIsPm(true)}
              style={
                isPm
                  ? { background: activeGradient, color: '#FFFFFF' }
                  : { color: 'var(--bx-ink)' }
              }
              className="py-1.5 rounded-lg font-bold text-xs transition cursor-pointer"
            >
              {language === 'gu' ? 'બપોર/સાંજ (PM)' : language === 'en' ? 'PM (Evening)' : 'दोपहर/सायं (PM)'}
            </button>
          </div>

          {/* Hour Selector (1 to 12) */}
          <div>
            <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--bx-mute)' }}>
              {language === 'gu' ? 'કલાક (Hour):' : language === 'en' ? 'Hour:' : 'घंटा (Hour):'}
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => {
                const isSelected = h === hour12;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHour12(h)}
                    style={
                      isSelected
                        ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                        : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                    }
                    className={`py-1.5 rounded-lg font-bold text-xs border flex items-center justify-center transition cursor-pointer ${
                      isSelected ? 'shadow-sm font-black' : ''
                    }`}
                  >
                    {String(h).padStart(2, '0')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Minute Chips */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold" style={{ color: 'var(--bx-mute)' }}>
                {language === 'gu' ? 'મિનિટ (Minute):' : language === 'en' ? 'Minute:' : 'मिनट (Minute):'}
              </label>
              <span className="font-mono text-xs font-black" style={{ color: 'var(--bx-header)' }}>
                :{String(minute).padStart(2, '0')}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1 mb-2">
              {[0, 10, 15, 30, 45, 55].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinute(m)}
                  style={
                    minute === m
                      ? { background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }
                      : { backgroundColor: 'var(--bx-panel)', color: 'var(--bx-ink)', borderColor: 'var(--bx-line)' }
                  }
                  className="py-1 rounded text-[11px] font-bold border transition cursor-pointer"
                >
                  :{String(m).padStart(2, '0')}
                </button>
              ))}
            </div>

            {/* Minute Slider for 0-59 precision */}
            <input
              type="range"
              min={0}
              max={59}
              value={minute}
              onChange={(e) => setMinute(Number(e.target.value))}
              style={{ accentColor: 'var(--bx-header)' }}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[9px] font-mono mt-0.5" style={{ color: 'var(--bx-mute)' }}>
              <span>:00</span>
              <span>:15</span>
              <span>:30</span>
              <span>:45</span>
              <span>:59</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{ backgroundColor: 'var(--bx-cream)', borderColor: 'var(--bx-line)' }}
          className="p-3 border-t flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: 'var(--bx-panel)', borderColor: 'var(--bx-line)', color: 'var(--bx-ink)' }}
            className="flex-1 py-2 px-3 rounded-xl border font-bold text-xs transition cursor-pointer"
          >
            {language === 'gu' ? 'રદ કરો' : language === 'en' ? 'Cancel' : 'रद्द करें'}
          </button>
          <button
            type="button"
            onClick={handleApply}
            style={{ background: activeGradient, color: '#FFFFFF', borderColor: 'var(--bx-gold)' }}
            className="flex-1 py-2 px-3 rounded-xl border font-bold text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{language === 'gu' ? 'સમય સેટ કરો' : language === 'en' ? 'Set Time' : 'समय सेट करें'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
