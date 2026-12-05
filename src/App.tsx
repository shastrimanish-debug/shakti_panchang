import React, { useState, useMemo, useEffect, useCallback, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronLeft, Crown, MapPin, Sparkles } from 'lucide-react';
import { OfflineIndicator } from './components/OfflineIndicator';
import { getStoredLocation, getSavedKundaliProfiles, syncKundaliProfilesWithNativeStorage, getStoredTheme, setStoredTheme, AppTheme, DEVOTIONAL_THEMES, getStoredFontSize, setStoredFontSize, AppFontSize } from './services/storage';
import { calculateVedicPanchang } from './services/astronomy';
import { fetchDynamicPanchang, getLocalizedPanchang } from './services/panchangApi';
import { scheduleMorningBriefs } from './services/morningBrief';
import { syncAllRecurringVratAlarms } from './services/vratReminders';
import { SavedLocation, KundaliData, VedicPanchangData } from './types';
import { BOOK_PAGES, getLocalizedBookPage } from './constants/bookPages';
import { BhaktiHubBoard, BoardDock, BoardDrawer, BoardMenuButton, DrawerHostContext, ModuleBoard, TabMenuContext, TodayBoard } from './components/BoardShell';
import { SubscriptionModal } from './components/SubscriptionModal';
import { FrontPage } from './components/FrontPage';
import { useLicense } from './lib/license-client';
import { useTranslation, useLanguage } from './i18n';
import { triggerHapticSelection } from './utils/haptics';
import { useUserDateTime } from './hooks/useUserDateTime';
import { resolveBirthCoordinates } from './services/kundali';
import { setNativeSystemBarColor } from './lib/device';

const KalnirnayMonthView = React.lazy(() => import('./components/KalnirnayMonthView').then((m) => ({ default: m.KalnirnayMonthView })));
const DevotionalAudioPlayerView = React.lazy(() => import('./components/DevotionalAudioPlayerView').then((m) => ({ default: m.DevotionalAudioPlayerView })));
const ChoghadiyaView = React.lazy(() => import('./components/ChoghadiyaView').then((m) => ({ default: m.ChoghadiyaView })));
const MuhuratView = React.lazy(() => import('./components/MuhuratView').then((m) => ({ default: m.MuhuratView })));
const YatraView = React.lazy(() => import('./components/YatraView').then((m) => ({ default: m.YatraView })));
const KundaliView = React.lazy(() => import('./components/KundaliView').then((m) => ({ default: m.KundaliView })));
const FestivalsView = React.lazy(() => import('./components/FestivalsView').then((m) => ({ default: m.FestivalsView })));
const RemindersView = React.lazy(() => import('./components/RemindersView').then((m) => ({ default: m.RemindersView })));
const VratKathaView = React.lazy(() => import('./components/VratKathaView').then((m) => ({ default: m.VratKathaView })));
const DurgaSaptashatiView = React.lazy(() => import('./components/DurgaSaptashatiView').then((m) => ({ default: m.DurgaSaptashatiView })));
const VastuView = React.lazy(() => import('./components/VastuView').then((m) => ({ default: m.VastuView })));
const UpayView = React.lazy(() => import('./components/UpayView').then((m) => ({ default: m.UpayView })));
const SaralUpayPanel = React.lazy(() => import('./components/SaralUpayPanel').then((m) => ({ default: m.SaralUpayPanel })));
const SabarMantraView = React.lazy(() => import('./components/SabarMantraView').then((m) => ({ default: m.SabarMantraView })));
const ShastroktUpayView = React.lazy(() => import('./components/ShastroktUpayView').then((m) => ({ default: m.ShastroktUpayView })));
const RavanSanhitaUpayView = React.lazy(() => import('./components/RavanSanhitaUpayView').then((m) => ({ default: m.RavanSanhitaUpayView })));
const JainMantraView = React.lazy(() => import('./components/JainMantraView').then((m) => ({ default: m.JainMantraView })));
const NumerologyView = React.lazy(() => import('./components/NumerologyView').then((m) => ({ default: m.NumerologyView })));
const PalmistryView = React.lazy(() => import('./components/PalmistryView').then((m) => ({ default: m.PalmistryView })));
const TarotView = React.lazy(() => import('./components/TarotView').then((m) => ({ default: m.TarotView })));
const GemologyView = React.lazy(() => import('./components/GemologyView').then((m) => ({ default: m.GemologyView })));
const FaceReadingView = React.lazy(() => import('./components/FaceReadingView').then((m) => ({ default: m.FaceReadingView })));
const IChingView = React.lazy(() => import('./components/IChingView').then((m) => ({ default: m.IChingView })));
const AstroVastuView = React.lazy(() => import('./components/AstroVastuView').then((m) => ({ default: m.AstroVastuView })));
const FengShuiView = React.lazy(() => import('./components/FengShuiView').then((m) => ({ default: m.FengShuiView })));
const GraphologyView = React.lazy(() => import('./components/GraphologyView').then((m) => ({ default: m.GraphologyView })));
const DmitView = React.lazy(() => import('./components/DmitView').then((m) => ({ default: m.DmitView })));
const ClientReportStudioView = React.lazy(() => import('./components/ClientReportStudioView').then((m) => ({ default: m.ClientReportStudioView })));
const DevtaArpanView = React.lazy(() => import('./components/DevtaArpanView').then((m) => ({ default: m.DevtaArpanView })));
const ShivTantraView = React.lazy(() => import('./components/ShivTantraView').then((m) => ({ default: m.ShivTantraView })));
const DailyRashifalView = React.lazy(() => import('./components/DailyRashifalView').then((m) => ({ default: m.DailyRashifalView })));
const DailyGitaShlokaView = React.lazy(() => import('./components/DailyGitaShlokaView').then((m) => ({ default: m.DailyGitaShlokaView })));
const GranthPuranView = React.lazy(() => import('./components/GranthPuranView').then((m) => ({ default: m.GranthPuranView })));
const WhatsAppPanchangModal = React.lazy(() => import('./components/WhatsAppPanchangModal').then((m) => ({ default: m.WhatsAppPanchangModal })));
const AstrologerBrandingModal = React.lazy(() => import('./components/AstrologerBrandingModal').then((m) => ({ default: m.AstrologerBrandingModal })));
const UmaAssistantModal = React.lazy(() => import('./components/UmaAssistantModal').then((m) => ({ default: m.UmaAssistantModal })));
const LocationModal = React.lazy(() => import('./components/LocationModal').then((m) => ({ default: m.LocationModal })));
const SavedProfilesModal = React.lazy(() => import('./components/SavedProfilesModal').then((m) => ({ default: m.SavedProfilesModal })));
const MoreMenuModal = React.lazy(() => import('./components/MoreMenuModal').then((m) => ({ default: m.MoreMenuModal })));
const ThemeSelectorModal = React.lazy(() => import('./components/ThemeSelectorModal').then((m) => ({ default: m.ThemeSelectorModal })));
const LanguageSelectorModal = React.lazy(() => import('./components/LanguageSelectorModal').then((m) => ({ default: m.LanguageSelectorModal })));
const ReleaseNotesModal = React.lazy(() => import('./components/ReleaseNotesModal').then((m) => ({ default: m.ReleaseNotesModal })));
const SadeSatiView = React.lazy(() => import('./components/SadeSatiView').then((m) => ({ default: m.SadeSatiView })));
const DailyGocharView = React.lazy(() => import('./components/DailyGocharView').then((m) => ({ default: m.DailyGocharView })));
const JapaMalaModal = React.lazy(() => import('./components/JapaMalaModal').then((m) => ({ default: m.JapaMalaModal })));
const NityaHavanView = React.lazy(() => import('./components/NityaHavanView').then((m) => ({ default: m.NityaHavanView })));

const HanumanChalisaPathView = React.lazy(async () => {
  const [{ ScripturePathView }, { HANUMAN_CHALISA }, { default: i18nInstance }] = await Promise.all([
    import('./components/ScripturePathView'),
    import('./data/hanumanChalisa'),
    import('./i18n'),
  ]);
  const L = (i18nInstance.language || 'hi').slice(0, 2);
  const title = L === 'en' ? 'Sri Hanuman Chalisa' : L === 'gu' ? 'શ્રી હનુમાન ચાલીસા' : 'श्री हनुमान चालीसा';
  return {
    default: () => <ScripturePathView title={title} verses={HANUMAN_CHALISA} />,
  };
});

const SundarkandPathView = React.lazy(async () => {
  const [{ ScripturePathView }, { default: sundarkandRaw }, { default: i18nInstance }] = await Promise.all([
    import('./components/ScripturePathView'),
    import('./data/sundarkand.json'),
    import('./i18n'),
  ]);
  const L = (i18nInstance.language || 'hi').slice(0, 2);
  const title = L === 'en' ? 'Sri Ramcharitmanas · Complete Sundarkand' : L === 'gu' ? 'શ્રી રામચરિતમાનસ · સંપૂર્ણ સુંદરકાંડ' : 'श्री रामचरितमानस · संपूर्ण सुंदरकांड';
  return {
    default: () => (
      <ScripturePathView
        title={title}
        verses={sundarkandRaw as { n: number; kind?: string; text: string }[]}
      />
    ),
  };
});

const VishnuSahasranamaPathView = React.lazy(async () => {
  const [{ ScripturePathView }, { VISHNU_SAHASRANAMA_VERSES }, { default: i18nInstance }] = await Promise.all([
    import('./components/ScripturePathView'),
    import('./data/vishnuSahasranama'),
    import('./i18n'),
  ]);
  const L = (i18nInstance.language || 'hi').slice(0, 2);
  const title = L === 'en' ? 'Sri Vishnu Sahasranama Stotram' : L === 'gu' ? 'શ્રી વિષ્ણુ સહસ્રનામ સ્તોત્રમ્ સંપૂર્ણ પાઠ' : 'श्री विष्णु सहस्रनाम स्तोत्रम् सम्पूर्ण पाठ';
  return {
    default: () => (
      <ScripturePathView
        title={title}
        verses={VISHNU_SAHASRANAMA_VERSES}
      />
    ),
  };
});

/**
 * Play a gentle tactile paper flip sound when turning the Granth book page
 */
function playTactilePageTurnSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const duration = 0.09;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    whiteNoise.start();
  } catch {
    // Ignore audio policy restrictions
  }
}

export function App() {
  const [currentLocation, setCurrentLocation] = useState<SavedLocation>(() => getStoredLocation());
  const { selectedDate: currentDate, setSelectedDate: setCurrentDate } = useUserDateTime({
    location: currentLocation,
  });
  const [activeTab, setActiveTab] = useState<string>('panchang');
  const [lastRootTab, setLastRootTab] = useState<string>('panchang');
  const [recentTabs, setRecentTabs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('sp_recent_tabs_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string').slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [turnDirection, setTurnDirection] = useState<'forward' | 'backward'>('forward');
  const [pageTurnNotice, setPageTurnNotice] = useState<string | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState<boolean>(true);
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());
  // Book open/closed state (true: showing Panchang content directly on startup)
  const [isBookOpen, setIsBookOpen] = useState<boolean>(true);
  const [entered, setEntered] = useState(false);
  const [isMoreModalOpen, setIsMoreModalOpen] = useState<boolean>(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [appFontSize, setAppFontSize] = useState<AppFontSize>(() => getStoredFontSize());
  const handleCycleFontSize = useCallback(() => {
    triggerHapticSelection();
    setAppFontSize((prev) => {
      const next: AppFontSize = prev === 'normal' ? 'large' : prev === 'large' ? 'xlarge' : 'normal';
      setStoredFontSize(next);
      return next;
    });
  }, []);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerHost, setDrawerHost] = useState<HTMLElement | null>(null);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const bindDrawerHost = useCallback((el: HTMLDivElement | null) => setDrawerHost(el), []);
  const drawerApi = useMemo(() => ({ host: drawerHost, close: closeDrawer }), [drawerHost, closeDrawer]);

  // Apply Devotional Light Theme or Ratri Dark Theme across document
  useEffect(() => {
    setStoredTheme(theme);
    if (typeof document !== 'undefined') {
      const allThemeClasses = [
        'kesariya-theme',
        'chandan-theme',
        'peetambari-theme',
        'gangajal-theme',
        'tulsi-theme',
        'sindoor-theme',
        'swarna-theme',
        'shvet-theme',
        'bhojpatra-theme',
        'tamra-theme',
        'dark',
      ];
      document.body.classList.remove(...allThemeClasses);
      document.documentElement.classList.remove('dark');

      const themeClass = `${theme}-theme`;
      document.body.classList.add(themeClass);

      if (theme === 'tamra') {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
      }
      const swatch = DEVOTIONAL_THEMES.find((item) => item.id === theme);
      if (swatch) {
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', swatch.headerHex);
        document.documentElement.style.backgroundColor = swatch.bgHex;
        setNativeSystemBarColor(swatch.headerHex);
      }
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setIsThemeModalOpen(true);
  };

  // Modals state
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [isUmaModalOpen, setIsUmaModalOpen] = useState<boolean>(false);
  const [umaInitialPrompt, setUmaInitialPrompt] = useState<string | null>(null);
  const [isSavedProfilesModalOpen, setIsSavedProfilesModalOpen] = useState<boolean>(false);
  const [isWhatsAppPanchangOpen, setIsWhatsAppPanchangOpen] = useState<boolean>(false);
  const [isBrandingModalOpen, setIsBrandingModalOpen] = useState<boolean>(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState<boolean>(false);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState<boolean>(false);
  const [isReleaseNotesOpen, setIsReleaseNotesOpen] = useState<boolean>(false);
  const [isJapaMalaModalOpen, setIsJapaMalaModalOpen] = useState<boolean>(false);
  const [subscriptionReason, setSubscriptionReason] = useState<string>('');
  const { t } = useTranslation();
  const { language: currentLang, setLanguage } = useLanguage();

  // Strict Subscription & Anti-Mod State
  const { status: licenseStatus } = useLicense();
  const isEntitled = licenseStatus.entitled;

  // Global Android hardware Back button handler (invoked by MainActivity.java)
  const backStateRef = useRef<() => boolean>(() => false);
  backStateRef.current = () => {
    const backEvt = new CustomEvent('shakti-hardware-back', { cancelable: true });
    window.dispatchEvent(backEvt);
    if (backEvt.defaultPrevented) return true;

    if (isUmaModalOpen) {
      setIsUmaModalOpen(false);
      setUmaInitialPrompt(null);
      return true;
    }
    if (isJapaMalaModalOpen) {
      setIsJapaMalaModalOpen(false);
      return true;
    }
    if (isReleaseNotesOpen) {
      setIsReleaseNotesOpen(false);
      return true;
    }
    if (isSavedProfilesModalOpen) {
      setIsSavedProfilesModalOpen(false);
      return true;
    }
    if (isLocationModalOpen) {
      setIsLocationModalOpen(false);
      return true;
    }
    if (isBrandingModalOpen) {
      setIsBrandingModalOpen(false);
      return true;
    }
    if (isWhatsAppPanchangOpen) {
      setIsWhatsAppPanchangOpen(false);
      return true;
    }
    if (isSubscriptionModalOpen && isEntitled) {
      setIsSubscriptionModalOpen(false);
      return true;
    }
    if (isLanguageModalOpen) {
      setIsLanguageModalOpen(false);
      return true;
    }
    if (isThemeModalOpen) {
      setIsThemeModalOpen(false);
      return true;
    }
    if (isMoreModalOpen) {
      setIsMoreModalOpen(false);
      return true;
    }
    if (drawerOpen) {
      setDrawerOpen(false);
      return true;
    }
    const rootTabs = ['panchang', 'kalnirnay', 'kundali', 'bhakti_hub', 'services'];
    if (!rootTabs.includes(activeTab)) {
      setTurnDirection('backward');
      setActiveTab(lastRootTab || 'panchang');
      return true;
    }
    if (activeTab !== 'panchang') {
      setTurnDirection('backward');
      setActiveTab('panchang');
      return true;
    }
    return false;
  };

  useEffect(() => {
    const w = window as unknown as { __shaktiHandleBack?: () => boolean };
    w.__shaktiHandleBack = () => backStateRef.current();
    return () => {
      delete w.__shaktiHandleBack;
    };
  }, []);

  const triggerSubscriptionModal = useCallback((reason?: string) => {
    const defaultReason =
      licenseStatus.kind === 'trial'
        ? currentLang === 'en'
          ? `Free trial active (${licenseStatus.daysRemaining} days left). You can purchase Lifetime VIP (₹99 / $1) early anytime.`
          : currentLang === 'gu'
          ? `મફત ટ્રાયલ સક્રિય છે (${licenseStatus.daysRemaining} દિવસ બાકી). તમે ઈચ્છો તો અત્યારે જ ₹99 / $1 માં આજીવન VIP ખરીદી શકો છો.`
          : `आपका ७-दिवसीय निःशुल्क परीक्षण सक्रिय है (${licenseStatus.daysRemaining} दिन शेष)। आप चाहें तो अभी ₹99 / $1 में आजीवन VIP खरीद सकते हैं।`
        : currentLang === 'en'
        ? 'Your 7-day free trial has ended. Activate Lifetime VIP (₹99 / $1) to unlock the app.'
        : currentLang === 'gu'
        ? '૭ દિવસનું મફત પરીક્ષણ પૂર્ણ થયું છે. એપ અનલોક કરવા માટે ₹99 / $1 આજીવન VIP સભ્યપદ સક્રિય કરો.'
        : '७-दिवसीय निःशुल्क परीक्षण पूर्ण हो चुका है। ऐप को अनलॉक करने के लिए कृपया ₹99 / $1 आजीवन VIP सदस्यता सक्रिय करें।';
    setSubscriptionReason(reason || defaultReason);
    setIsSubscriptionModalOpen(true);
  }, [currentLang, licenseStatus.kind, licenseStatus.daysRemaining]);

  useEffect(() => {
    const open = () => triggerSubscriptionModal();
    window.addEventListener('shakti-open-subscription', open);
    return () => window.removeEventListener('shakti-open-subscription', open);
  }, [triggerSubscriptionModal]);

  // Guard Effect: If trial is expired or revoked while on another tab, immediately snap back to 'panchang'
  useEffect(() => {
    if (!isEntitled && activeTab !== 'panchang' && activeTab !== 'services') {
      setActiveTab('panchang');
    }
  }, [isEntitled, activeTab]);

  // Active Kundali Profile - clean profile state without hardcoded defaults
  const [activeKundali, setActiveKundali] = useState<KundaliData | null>(() => {
    const saved = getSavedKundaliProfiles();
    return saved.length > 0 ? saved[0] : null;
  });

  // Automatically sync Kundali profiles with Android Native SharedPreferences
  useEffect(() => {
    void syncKundaliProfilesWithNativeStorage().then((profiles) => {
      if (profiles && profiles.length > 0) {
        setActiveKundali((prev) => prev || profiles[0]);
      } else {
        setActiveKundali(null);
      }
    });

    const handleProfileDeleted = (e: any) => {
      const deletedName = e?.detail?.name?.trim().toLowerCase();
      const remaining = getSavedKundaliProfiles();
      setActiveKundali((prev) => {
        if (!prev) return remaining[0] || null;
        if (prev.name.trim().toLowerCase() === deletedName) {
          return remaining[0] || null;
        }
        return prev;
      });
    };

    const handleProfilesCleared = () => {
      setActiveKundali(null);
    };

    window.addEventListener('shakti-profile-deleted', handleProfileDeleted);
    window.addEventListener('shakti-profiles-cleared', handleProfilesCleared);
    return () => {
      window.removeEventListener('shakti-profile-deleted', handleProfileDeleted);
      window.removeEventListener('shakti-profiles-cleared', handleProfilesCleared);
    };
  }, []);

  // Calculate high-precision Vedic Panchang based on server-synced Date, Geo-coordinates, CalcSettings & selected Language
  const [dynamicPanchangData, setDynamicPanchangData] = useState<VedicPanchangData | null>(null);
  const [calcSettingsRev, setCalcSettingsRev] = useState(0);

  useEffect(() => {
    const onSettingsChange = () => setCalcSettingsRev((v) => v + 1);
    window.addEventListener('shakti-calc-settings', onSettingsChange);
    return () => window.removeEventListener('shakti-calc-settings', onSettingsChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const resolvedLoc = resolveBirthCoordinates(
      currentLocation.name,
      currentLocation.latitude,
      currentLocation.longitude,
      currentLocation.timezoneHours,
      currentDate
    );
    // Dynamic request with selected language code to 'api.php?lang={currentLang}'
    fetchDynamicPanchang(
      currentDate,
      resolvedLoc.latitude,
      resolvedLoc.longitude,
      resolvedLoc.timezoneHours,
      currentLang
    ).then((res) => {
      if (!cancelled && res) {
        setDynamicPanchangData(res);
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentDate, currentLocation, currentLang]);

  const panchang = useMemo(() => {
    const resolvedLoc = resolveBirthCoordinates(
      currentLocation.name,
      currentLocation.latitude,
      currentLocation.longitude,
      currentLocation.timezoneHours,
      currentDate
    );
    const base = calculateVedicPanchang(
      currentDate,
      resolvedLoc.latitude,
      resolvedLoc.longitude,
      resolvedLoc.timezoneHours
    );
    const localizedBase = getLocalizedPanchang(base, currentLang);
    if (dynamicPanchangData) {
      return {
        ...dynamicPanchangData,
        masa: localizedBase.masa,
        ayanamshaName: localizedBase.ayanamshaName,
        calculationNote: localizedBase.calculationNote,
      };
    }
    return localizedBase;
  }, [currentDate, currentLocation, currentLang, dynamicPanchangData, calcSettingsRev]);

  useEffect(() => {
    scheduleMorningBriefs(
      currentLocation.latitude,
      currentLocation.longitude,
      currentLocation.timezoneHours,
      currentLocation.name,
      activeKundali?.name,
      activeKundali?.lagnaRashi,
      currentDate,
    );
    syncAllRecurringVratAlarms(
      typeof currentLocation.timezoneHours === 'number' ? currentLocation.timezoneHours : 5.5,
      currentLang,
    );
  }, [currentLocation, activeKundali?.name, activeKundali?.lagnaRashi, currentDate, currentLang]);

  // Current page book meta
  const currentIndex = BOOK_PAGES.findIndex((p) => p.id === activeTab);
  const currentTabMeta = getLocalizedBookPage(BOOK_PAGES[currentIndex] || BOOK_PAGES[0], currentLang);
  const prevIndex = (currentIndex - 1 + BOOK_PAGES.length) % BOOK_PAGES.length;
  const nextIndex = (currentIndex + 1) % BOOK_PAGES.length;
  const prevTabMeta = getLocalizedBookPage(BOOK_PAGES[prevIndex], currentLang);
  const nextTabMeta = getLocalizedBookPage(BOOK_PAGES[nextIndex], currentLang);

  // Show temporary toast notice when turning pages
  const notifyPageTurn = useCallback((pageTitle: string, pageNum: number) => {
    setPageTurnNotice(`📖 ${t('book.page', 'पृष्ठ')} ${pageNum} : ${pageTitle}`);
    const timer = setTimeout(() => setPageTurnNotice(null), 2000);
    return () => clearTimeout(timer);
  }, [t]);

  // Navigate to previous page
  const handlePrevPage = useCallback(() => {
    if (!isEntitled) {
      triggerSubscriptionModal();
      return;
    }
    triggerHapticSelection();
    setTurnDirection('backward');
    const prev = getLocalizedBookPage(BOOK_PAGES[prevIndex], currentLang);
    setActiveTab(prev.id);
    if (isAudioEnabled) playTactilePageTurnSound();
    notifyPageTurn(prev.label, prev.pageNumber);
  }, [prevIndex, isAudioEnabled, notifyPageTurn, isEntitled, triggerSubscriptionModal, currentLang]);

  // Navigate to next page
  const handleNextPage = useCallback(() => {
    if (!isEntitled) {
      triggerSubscriptionModal();
      return;
    }
    triggerHapticSelection();
    setTurnDirection('forward');
    const next = getLocalizedBookPage(BOOK_PAGES[nextIndex], currentLang);
    setActiveTab(next.id);
    if (isAudioEnabled) playTactilePageTurnSound();
    notifyPageTurn(next.label, next.pageNumber);
  }, [nextIndex, isAudioEnabled, notifyPageTurn, isEntitled, triggerSubscriptionModal, currentLang]);

  // Navigate directly to a tab
  const handleSelectTab = useCallback(
    (tabId: string) => {
      triggerHapticSelection();
      setIsBookOpen(true);
      // STRICT ANTI-MOD & SUBSCRIPTION ENFORCEMENT:
      // If trial has expired and user is not subscribed, ONLY 'panchang' and 'services' tabs are accessible!
      if (!isEntitled && tabId !== 'panchang' && tabId !== 'services') {
        const matchedPage = BOOK_PAGES.find((p) => p.id === tabId);
        const localizedLabel = matchedPage
          ? getLocalizedBookPage(matchedPage, currentLang).label
          : (currentLang === 'en' ? 'this chapter' : currentLang === 'gu' ? 'આ પ્રકરણ' : 'यह अध्याय');
        const msg = currentLang === 'en'
          ? `7-day free trial ended. Activate Lifetime VIP (₹99 / $1) to unlock ${localizedLabel}.`
          : currentLang === 'gu'
          ? `૭-દિવસનું મફત પરીક્ષણ પૂર્ણ થયું છે. ${localizedLabel} જોવા માટે આજીવન VIP સભ્યપદ (₹99 / $1) સક્રિય કરો.`
          : `७-दिवसीय निःशुल्क परीक्षण पूर्ण हो चुका है। ${localizedLabel} देखने के लिए आजीवन VIP सदस्यता (₹99 / $1) सक्रिय करें।`;
        triggerSubscriptionModal(msg);
        return;
      }

      if (tabId === 'japamala') {
        setIsJapaMalaModalOpen(true);
        return;
      }

      const rootTabs = new Set(['panchang', 'dashboard', 'kalnirnay', 'kundali', 'bhakti_hub', 'services', 'index']);
      if (rootTabs.has(tabId)) {
        setLastRootTab(tabId === 'index' ? 'services' : tabId === 'dashboard' ? 'panchang' : tabId);
      } else {
        setRecentTabs((prev) => {
          const next = [tabId, ...prev.filter((id) => id !== tabId)].slice(0, 6);
          try {
            localStorage.setItem('sp_recent_tabs_v1', JSON.stringify(next));
          } catch {
            // ignore storage quota
          }
          return next;
        });
      }

      const targetIdx = BOOK_PAGES.findIndex((p) => p.id === tabId);
      if (tabId === 'services' || tabId === 'index' || tabId === 'bhakti_hub') {
        setTurnDirection('backward');
        setActiveTab(tabId);
      } else if (targetIdx !== -1) {
        setTurnDirection(targetIdx >= (currentIndex === -1 ? 0 : currentIndex) ? 'forward' : 'backward');
        const target = getLocalizedBookPage(BOOK_PAGES[targetIdx], currentLang);
        setActiveTab(target.id);
        if (isAudioEnabled) playTactilePageTurnSound();
        notifyPageTurn(target.label, target.pageNumber);
      } else {
        setTurnDirection('forward');
        setActiveTab(tabId);
      }
    },
    [currentIndex, isAudioEnabled, notifyPageTurn, isEntitled, triggerSubscriptionModal, currentLang]
  );

  // Global tab navigation event listener for deep links & modals
  useEffect(() => {
    const handleTabNav = (e: Event) => {
      const custom = e as CustomEvent<{ tab: string }>;
      if (custom.detail?.tab) {
        handleSelectTab(custom.detail.tab);
      }
    };
    window.addEventListener('navigate-to-tab', handleTabNav);
    return () => window.removeEventListener('navigate-to-tab', handleTabNav);
  }, [handleSelectTab]);

  // Keyboard navigation (Arrow keys)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePrevPage, handleNextPage]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const tabMenu = useMemo(() => {
    let current: (() => boolean) | null = null;
    return {
      register(fn: () => boolean) {
        current = fn;
        return () => {
          if (current === fn) current = null;
        };
      },
      go() {
        if (current?.()) return;
        handleSelectTab("services");
      },
    };
  }, [handleSelectTab]);

  const pageMeta = BOOK_PAGES.find((p) => p.id === activeTab);
  const pageTitle =
    activeTab === "bhakti_hub"
      ? currentLang === "en"
        ? "Bhakti & Remedies"
        : currentLang === "gu"
        ? "ભક્તિ અને ઉપાય"
        : "भक्ति व उपाय"
      : activeTab === "services" || activeTab === "index" || !pageMeta
      ? t("nav.allServices", "सभी सेवाएँ")
      : getLocalizedBookPage(pageMeta, currentLang).label;
  const isRootTab =
    activeTab === "panchang" ||
    activeTab === "dashboard" ||
    activeTab === "kalnirnay" ||
    activeTab === "kundali" ||
    activeTab === "bhakti_hub" ||
    activeTab === "services" ||
    activeTab === "index";
  const isVipActive = licenseStatus.kind === 'lifetime' || licenseStatus.kind === 'annual';
  const openFromDrawer = (fn: () => void) => {
    setDrawerOpen(false);
    fn();
  };

  if (!entered || !isEntitled) {
    return (
      <>
        <FrontPage
          language={currentLang}
          daysRemaining={licenseStatus.daysRemaining}
          locked={!isEntitled}
          vipActive={licenseStatus.kind === 'lifetime' || licenseStatus.kind === 'annual'}
          onLanguage={(code) => {
            void setLanguage(code);
          }}
          onEnter={() => {
            if (!isEntitled) {
              triggerSubscriptionModal(
                currentLang === 'en'
                  ? '7-day free trial expired. Activate ₹99 / $1 lifetime subscription to unlock the app.'
                  : currentLang === 'gu'
                  ? '૭ દિવસનું મફત પરીક્ષણ પૂર્ણ થયું છે. ₹99 / $1 આજીવન સભ્યપદ સક્રિય કરો.'
                  : "सात दिन का निःशुल्क परीक्षण समाप्त। ₹99 आजीवन या $1 सदस्यता के बिना ऐप बंद है।"
              );
              return;
            }
            setEntered(true);
          }}
        />
        <SubscriptionModal
          isOpen={isSubscriptionModalOpen}
          onClose={() => setIsSubscriptionModalOpen(false)}
          reason={subscriptionReason}
          locked={!isEntitled}
        />
      </>
    );
  }

  return (
    <DrawerHostContext.Provider value={drawerApi}>
    <TabMenuContext.Provider value={tabMenu}>
    <div key={`app-root-${currentLang}`} data-font-size={appFontSize} className={`board bx-bento ${theme}-theme h-full w-full overflow-hidden relative flex flex-col font-sans`}>
      {/* PWA Network Offline Status Bar */}
      <OfflineIndicator />
      {/* Clean 3-Zone Top App Bar (Zero Overlap on Any Mobile Screen) */}
      <header className="bx-rail shrink-0">
        {/* Left Zone: Back + Module Title on sub-screens OR Location selector on root tabs */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {!isRootTab ? (
            <>
              <button
                type="button"
                className="bx-menu-btn cursor-pointer shrink-0"
                onClick={() => {
                  triggerHapticSelection();
                  setTurnDirection('backward');
                  setActiveTab(lastRootTab || 'panchang');
                }}
                aria-label={currentLang === 'en' ? 'Back' : currentLang === 'gu' ? 'પાછા' : 'वापस'}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span
                className="font-granth font-bold text-[15px] sm:text-base truncate min-w-0"
                style={{ color: 'var(--bx-header)' }}
              >
                {pageTitle}
              </span>
            </>
          ) : (
            <button
              type="button"
              className="bx-tabmenu max-w-[195px] sm:max-w-[260px] px-2.5 cursor-pointer min-w-0 overflow-hidden"
              style={{
                flexShrink: 1,
                backgroundColor: 'var(--bx-cream)',
                color: 'var(--bx-ink)',
                borderColor: 'var(--bx-line)',
              }}
              onClick={() => {
                triggerHapticSelection();
                setIsLocationModalOpen(true);
              }}
              title={currentLang === 'en' ? "Select City / Location" : "शहर / स्थान बदलें"}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bx-gold)' }} />
              <span className="truncate min-w-0 text-xs font-bold">
                {(() => {
                  const raw = currentLocation.name || '';
                  const eng = raw.match(/\(([^)]+)\)/)?.[1]?.trim() || raw;
                  const hiPart = raw.replace(/\s*\([^)]*\)\s*/, '').trim() || raw;
                  if (currentLang === 'hi' || currentLang === 'mr') return hiPart;
                  if (currentLang === 'gu') {
                    const guCities: Record<string, string> = {
                      'New Delhi': 'નવી દિલ્હી',
                      'Delhi': 'દિલ્હી',
                      'Mumbai': 'મુંબઈ',
                      'Ahmedabad': 'અમદાવાદ',
                      'Surat': 'સુરત',
                      'Vadodara': 'વડોદરા',
                      'Rajkot': 'રાજકોટ',
                      'Gandhinagar': 'ગાંધીનગર',
                      'Bhavnagar': 'ભાવનગર',
                      'Jamnagar': 'જામનગર',
                      'Junagadh': 'જૂનાગઢ',
                      'Dwarka': 'દ્વારકા',
                      'Somnath': 'સોમનાથ',
                      'Varanasi': 'વારાણસી',
                      'Ujjain': 'ઉજ્જૈન',
                      'Jaipur': 'જયપુર',
                      'Haridwar': 'હરિદ્વાર',
                      'Ayodhya': 'અયોધ્યા',
                      'Mathura': 'મથુરા',
                      'Prayagraj': 'પ્રયાગરાજ',
                      'Pune': 'પુણે',
                      'Indore': 'ઇન્દોર',
                      'Bhopal': 'ભોપાલ',
                      'Lucknow': 'લખનઉ',
                      'Patna': 'પટના',
                      'Kolkata': 'કોલકાતા',
                      'Bengaluru': 'બેંગલુરુ',
                      'Bangalore': 'બેંગલુરુ',
                      'Chennai': 'ચેન્નાઈ',
                      'Hyderabad': 'હૈદરાબાદ',
                    };
                    return guCities[eng] || eng;
                  }
                  return eng;
                })()}
              </span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
            </button>
          )}
        </div>

        {/* Right Zone: Only 3 Clean Controls — VIP, Uma AI, and Menu/Settings Drawer */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className={`bx-tabmenu px-2.5 cursor-pointer shrink-0 ${!isVipActive ? 'bx-navbtn-solid' : ''}`}
            onClick={() => {
              triggerHapticSelection();
              triggerSubscriptionModal();
            }}
            title={
              isVipActive
                ? currentLang === 'en'
                  ? 'Lifetime VIP Active'
                  : currentLang === 'gu'
                  ? 'આજીવન VIP સક્રિય'
                  : 'आजीवन VIP सदस्यता सक्रिय'
                : currentLang === 'en'
                ? 'Buy Lifetime VIP Pass (₹99 / $1)'
                : currentLang === 'gu'
                ? 'આજીવન VIP ખરીદો (₹99 / $1)'
                : 'आजीवन VIP खरीदें (₹99 / $1)'
            }
          >
            <Crown
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: !isVipActive ? '#FFD88A' : 'var(--bx-gold)' }}
            />
            <span className="text-xs font-extrabold">
              {isVipActive
                ? 'VIP ✓'
                : currentLang === 'en' || currentLang === 'gu'
                ? 'VIP ₹99'
                : '₹99 VIP'}
            </span>
          </button>

          <button
            type="button"
            className="bx-tabmenu px-2.5 cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bx-panel)',
              color: 'var(--bx-header)',
              borderColor: 'var(--bx-gold)',
            }}
            onClick={() => {
              triggerHapticSelection();
              setIsUmaModalOpen(true);
            }}
            title={currentLang === 'en' ? "Uma Vedic Assistant" : "उमा वैदिक दैवज्ञ"}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bx-gold)' }} />
            <span className="text-xs font-bold">{currentLang === 'en' ? 'Uma' : currentLang === 'gu' ? 'ઉમા' : 'उमा'}</span>
          </button>

          <BoardMenuButton
            open={drawerOpen}
            onClick={() => {
              triggerHapticSelection();
              setDrawerOpen((open) => !open);
            }}
          />
        </div>
      </header>

      {/* Floating Page Turn Toast Notice */}
      {false && pageTurnNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-200">
          <div className="px-3 py-1 bg-[#2C180C]/95 text-[#FAF2E4] border border-amber-500/50 rounded-full shadow-2xl text-xs font-bold font-granth flex items-center gap-1.5 backdrop-blur-md">
            <span className="text-amber-300">✦</span>
            <span>{pageTurnNotice}</span>
            <span className="text-amber-300">✦</span>
          </div>
        </div>
      )}

      {/* Main Responsive View Container with Silky Fast 60-120 FPS Transitions */}
      <main className="flex-1 min-h-0 w-full relative flex flex-col overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${activeTab}-${currentLang}`}
            initial={{
              opacity: 0,
              x: turnDirection === 'forward' ? 14 : -14,
            }}
            animate={{
              opacity: 1,
              x: 0,
            }}
            exit={{
              opacity: 0,
              x: turnDirection === 'forward' ? -14 : 14,
            }}
            transition={{
              duration: 0.16,
              ease: [0.25, 0.1, 0.25, 1],
            }}
            className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden relative"
          >
          <Suspense
            fallback={
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                <div className="text-2xl">🕉️</div>
                <div className="text-sm font-bold text-[#5C3A21]">
                  {currentLang === 'en' ? 'Opening chapter...' : currentLang === 'gu' ? 'પ્રકરણ ખૂલી રહ્યું છે...' : 'अध्याय खुल रहा है...'}
                </div>
              </div>
            }
          >
            {(activeTab === 'services' || activeTab === 'index') && (
              <ModuleBoard language={currentLang} recentIds={recentTabs} onOpen={handleSelectTab} />
            )}

            {activeTab === 'bhakti_hub' && (
              <BhaktiHubBoard language={currentLang} onOpen={handleSelectTab} />
            )}

            {(activeTab === 'dashboard' || activeTab === 'panchang') && (
              <TodayBoard
                panchang={panchang}
                place={currentLocation}
                currentDate={currentDate}
                onDateChange={setCurrentDate}
                onPlace={() => setIsLocationModalOpen(true)}
                onWhatsApp={() => setIsWhatsAppPanchangOpen(true)}
                onOpen={handleSelectTab}
              />
            )}

            {activeTab === 'kalnirnay' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain">
                <KalnirnayMonthView
                  currentDate={currentDate}
                  currentLocation={currentLocation}
                  onOpenLocationModal={() => setIsLocationModalOpen(true)}
                  onDateSelect={(d) => {
                    setCurrentDate(d);
                    handleSelectTab('panchang');
                  }}
                  onNavigateToReminders={() => handleSelectTab('reminders')}
                />
              </div>
            )}

            {activeTab === 'audio_player' && (
              <DevotionalAudioPlayerView
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onBackToPanchang={() => handleSelectTab('panchang')}
              />
            )}

            {activeTab === 'choghadiya' && (
              <ChoghadiyaView
                panchang={panchang}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'muhurat' && (
              <MuhuratView
                panchang={panchang}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'yatra' && (
              <div className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden">
                <YatraView
                  panchang={panchang}
                  currentLocation={currentLocation}
                  onOpenUmaModal={(query?: string) => {
                    if (query) setUmaInitialPrompt(query);
                    setIsUmaModalOpen(true);
                  }}
                  onPrevChapter={handlePrevPage}
                  onNextChapter={handleNextPage}
                />
              </div>
            )}

            {(activeTab === 'kundali' || activeTab === 'milan' || activeTab === 'prashna') && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain">
                <div className="kundali-view w-full px-2 pb-16">
                <KundaliView
                  activeKundali={activeKundali}
                  setActiveKundali={setActiveKundali}
                  currentLocation={currentLocation}
                  initialSubTab={activeTab === 'milan' ? 'milan' : activeTab === 'prashna' ? 'prashna' : undefined}
                  onOpenSavedModal={() => setIsSavedProfilesModalOpen(true)}
                  onOpenUmaModal={() => setIsUmaModalOpen(true)}
                  onOpenBrandingModal={() => setIsBrandingModalOpen(true)}
                  onNavigateTab={handleSelectTab}
                />
                </div>
              </div>
            )}

            {activeTab === 'festivals' && (
              <FestivalsView
                currentDate={currentDate}
                onNavigateToReminders={() => handleSelectTab('reminders')}
                onDateSelect={(d) => {
                  setCurrentDate(d);
                  handleSelectTab('panchang');
                }}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'reminders' && (
              <RemindersView
                location={currentLocation}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'vratkatha' && (
              <VratKathaView
                onBackToPanchang={() => handleSelectTab('panchang')}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'rashifal' && (
              <DailyRashifalView
                personName={activeKundali?.name}
                lagnaRashi={activeKundali?.lagnaRashi}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'gita' && (
              <DailyGitaShlokaView
                onBackToPanchang={() => handleSelectTab('panchang')}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'granth_puran' && (
              <GranthPuranView
                onBackToPanchang={() => handleSelectTab('panchang')}
                onSelectTab={handleSelectTab}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'vastu' && (
              <VastuView
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'durga' && (
              <DurgaSaptashatiView
                onBackToPanchang={() => handleSelectTab('panchang')}
                onOpenUmaModal={(query?: string) => {
                  if (query) setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'hanuman' && <HanumanChalisaPathView />}

            {activeTab === 'sundarkand' && <SundarkandPathView />}

            {activeTab === 'vishnu_sahasranama' && <VishnuSahasranamaPathView />}

            {activeTab === 'sabar' && (
              <div className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden">
                <SabarMantraView />
              </div>
            )}

            {activeTab === 'jain_mantras' && <JainMantraView />}

            {activeTab === 'saral' && (
              <div className="flex-1 min-h-0 h-full flex flex-col w-full overflow-y-auto overscroll-y-contain p-2 pb-24" style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}>
                <div className="shrink-0 px-1 pb-2 text-[13px] font-semibold text-[#5C3A21]">
                  {currentLang === 'en' ? 'Simple Remedies · 501 Verses' : currentLang === 'gu' ? 'સરળ ઉપાય · 501 પાઠ' : 'सरल उपाय · 501 पाठ'}
                </div>
                <SaralUpayPanel />
              </div>
            )}

            {activeTab === 'shastrokt' && (
              <div className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden">
                <ShastroktUpayView />
              </div>
            )}

            {activeTab === 'ravan_sanhita' && (
              <div className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden">
                <RavanSanhitaUpayView
                  onAskUma={(query) => {
                    setUmaInitialPrompt(query);
                    setIsUmaModalOpen(true);
                  }}
                />
              </div>
            )}

            {(activeTab === 'upay' || activeTab === 'lal_kitab') && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <UpayView
                  activeKundali={activeKundali}
                  onOpenKundaliTab={() => handleSelectTab('kundali')}
                  onOpenUmaWithQuery={(query) => {
                    setUmaInitialPrompt(query);
                    setIsUmaModalOpen(true);
                  }}
                  onPrevChapter={handlePrevPage}
                  onNextChapter={handleNextPage}
                />
              </div>
            )}

            {activeTab === 'numerology' && (
              <NumerologyView
                activeKundali={activeKundali}
                onOpenKundaliTab={() => handleSelectTab('kundali')}
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'palmistry' && (
              <PalmistryView
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'tarot' && (
              <TarotView
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'gemology' && (
              <GemologyView
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'face_reading' && (
              <FaceReadingView
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'iching' && (
              <IChingView
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'astro_vastu' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <AstroVastuView activeKundali={activeKundali} />
              </div>
            )}

            {activeTab === 'feng_shui' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <FengShuiView />
              </div>
            )}

            {activeTab === 'graphology' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <GraphologyView />
              </div>
            )}

            {activeTab === 'dmit' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <DmitView />
              </div>
            )}

            {activeTab === 'report_studio' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <ClientReportStudioView
                  activeKundali={activeKundali}
                  onOpenBrandingModal={() => setIsBrandingModalOpen(true)}
                  onOpenLanguageModal={() => setIsLanguageModalOpen(true)}
                />
              </div>
            )}

            {activeTab === 'devta_arpan' && (
              <DevtaArpanView
                onSelectTab={handleSelectTab}
                onOpenUmaWithPrompt={(prompt) => {
                  setUmaInitialPrompt(prompt);
                  setIsUmaModalOpen(true);
                }}
              />
            )}

            {activeTab === 'shiv_tantra' && (
              <div className="flex-1 min-h-0 h-full w-full flex flex-col overflow-hidden">
                <ShivTantraView
                  onOpenUmaWithQuery={(query) => {
                    setUmaInitialPrompt(query);
                    setIsUmaModalOpen(true);
                  }}
                  onPrevChapter={handlePrevPage}
                  onNextChapter={handleNextPage}
                />
              </div>
            )}

            {activeTab === 'sadesati' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-2.5 sm:p-4 pb-20">
                <SadeSatiView
                  activeKundali={activeKundali}
                  currentLocation={currentLocation}
                  onNavigateToKundali={() => handleSelectTab('kundali')}
                />
              </div>
            )}

            {activeTab === 'gochar' && (
              <DailyGocharView
                activeKundali={activeKundali}
                currentLocation={currentLocation}
                onNavigateToKundali={() => handleSelectTab('kundali')}
                onPrevChapter={handlePrevPage}
                onNextChapter={handleNextPage}
              />
            )}

            {activeTab === 'havan' && (
              <NityaHavanView
                panchang={panchang}
                currentLocation={currentLocation}
                onOpenUmaWithQuery={(query) => {
                  setUmaInitialPrompt(query);
                  setIsUmaModalOpen(true);
                }}
                onBackToPanchang={() => handleSelectTab('panchang')}
              />
            )}
          </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Persistent 5-Tab Thumb-Friendly Bottom Navigation Bar */}
      <BoardDock
        active={activeTab}
        onPanchang={() => handleSelectTab('panchang')}
        onKalnirnay={() => handleSelectTab('kalnirnay')}
        onKundali={() => handleSelectTab('kundali')}
        onBhakti={() => handleSelectTab('bhakti_hub')}
        onServices={() => handleSelectTab('services')}
      />

      {drawerOpen && (
        <BoardDrawer
          title={pageTitle}
          place={currentLocation.name}
          showBack={activeTab !== "services"}
          trialText={
            licenseStatus.kind === "trial"
              ? t("trial.banner", {
                  days: licenseStatus.daysRemaining,
                  defaultValue: `परीक्षण: ${licenseStatus.daysRemaining} दिन शेष`,
                })
              : null
          }
          active={activeTab}
          appFontSize={appFontSize}
          vipActive={isVipActive}
          onClose={() => setDrawerOpen(false)}
          onBack={() => openFromDrawer(() => {
            setTurnDirection('backward');
            setActiveTab("services");
          })}
          onPlace={() => openFromDrawer(() => setIsLocationModalOpen(true))}
          onLanguage={() => openFromDrawer(() => setIsLanguageModalOpen(true))}
          onTheme={() => openFromDrawer(() => setIsThemeModalOpen(true))}
          onCycleFontSize={handleCycleFontSize}
          onVip={() => openFromDrawer(() => triggerSubscriptionModal())}
          onWhatsApp={() => openFromDrawer(() => setIsWhatsAppPanchangOpen(true))}
          onServices={() => openFromDrawer(() => handleSelectTab("services"))}
          onPanchang={() => openFromDrawer(() => handleSelectTab("panchang"))}
          onKalnirnay={() => openFromDrawer(() => handleSelectTab("kalnirnay"))}
          onKundali={() => openFromDrawer(() => handleSelectTab("kundali"))}
          onBhakti={() => openFromDrawer(() => handleSelectTab("bhakti_hub"))}
          onUma={() => openFromDrawer(() => setIsUmaModalOpen(true))}
          onMore={() => openFromDrawer(() => setIsMoreModalOpen(true))}
          onHost={bindDrawerHost}
        />
      )}

      <Suspense fallback={null}>
        {isMoreModalOpen && (
          <MoreMenuModal
            isOpen={isMoreModalOpen}
            onClose={() => setIsMoreModalOpen(false)}
            onSelectTab={handleSelectTab}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
            onOpenUmaModal={() => {
              setIsUmaModalOpen(true);
            }}
            onOpenLanguageModal={() => setIsLanguageModalOpen(true)}
            onToggleBookCover={() => setIsBookOpen(false)}
            onOpenWhatsAppPanchang={() => {
              if (!isEntitled) {
                triggerSubscriptionModal(
                  currentLang === 'en'
                    ? 'Activate Lifetime VIP (₹99 / $1) to share WhatsApp Morning Panchang Cards.'
                    : currentLang === 'gu'
                    ? 'WhatsApp સુપ્રભાત પંચાંગ કાર્ડ માટે આજીવન VIP સભ્યપદ (₹99 / $1) સક્રિય કરો.'
                    : "व्हाट्सएप सुप्रभात पंचांग कार्ड हेतु आजीवन VIP सदस्यता (₹99 / $1) सक्रिय करें।"
                );
                return;
              }
              setIsWhatsAppPanchangOpen(true);
            }}
            onOpenBrandingModal={() => setIsBrandingModalOpen(true)}
            onOpenSubscriptionModal={triggerSubscriptionModal}
            currentLocation={currentLocation}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSetTheme={setTheme}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            appFontSize={appFontSize}
            onCycleFontSize={handleCycleFontSize}
            isAudioEnabled={isAudioEnabled}
            onToggleAudio={() => setIsAudioEnabled(!isAudioEnabled)}
            onOpenReleaseNotes={() => setIsReleaseNotesOpen(true)}
          />
        )}

        {isThemeModalOpen && (
          <ThemeSelectorModal
            isOpen={isThemeModalOpen}
            onClose={() => setIsThemeModalOpen(false)}
            activeTheme={theme}
            onSelectTheme={(newTheme) => {
              setTheme(newTheme);
              setIsThemeModalOpen(false);
            }}
          />
        )}

        {isLanguageModalOpen && (
          <LanguageSelectorModal
            isOpen={isLanguageModalOpen}
            onClose={() => setIsLanguageModalOpen(false)}
            onLanguageSelected={async (lang) => {
              await setLanguage(lang.code);
            }}
          />
        )}

        {isSubscriptionModalOpen && (
          <SubscriptionModal
            isOpen={isSubscriptionModalOpen}
            onClose={() => setIsSubscriptionModalOpen(false)}
            reason={subscriptionReason}
          />
        )}

        {isWhatsAppPanchangOpen && (
          <WhatsAppPanchangModal
            isOpen={isWhatsAppPanchangOpen}
            onClose={() => setIsWhatsAppPanchangOpen(false)}
            panchang={panchang}
            location={currentLocation}
            currentDate={currentDate}
            personName={activeKundali?.name}
            onOpenBrandingModal={() => setIsBrandingModalOpen(true)}
          />
        )}

        {isBrandingModalOpen && (
          <AstrologerBrandingModal
            isOpen={isBrandingModalOpen}
            onClose={() => setIsBrandingModalOpen(false)}
          />
        )}

        {isUmaModalOpen && (
          <UmaAssistantModal
            isOpen={isUmaModalOpen}
            onClose={() => {
              setIsUmaModalOpen(false);
              setUmaInitialPrompt(null);
            }}
            panchang={panchang}
            activeKundali={activeKundali}
            onSelectKundali={(k) => setActiveKundali(k)}
            onNavigateTab={handleSelectTab}
            isAudioEnabled={isAudioEnabled}
            locationName={currentLocation.name}
            initialPrompt={umaInitialPrompt}
          />
        )}

        {isLocationModalOpen && (
          <LocationModal
            isOpen={isLocationModalOpen}
            onClose={() => setIsLocationModalOpen(false)}
            currentLocation={currentLocation}
            onSelectLocation={setCurrentLocation}
          />
        )}

        {isSavedProfilesModalOpen && (
          <SavedProfilesModal
            isOpen={isSavedProfilesModalOpen}
            onClose={() => setIsSavedProfilesModalOpen(false)}
            onSelectProfile={setActiveKundali}
          />
        )}

        {isReleaseNotesOpen && (
          <ReleaseNotesModal
            isOpen={isReleaseNotesOpen}
            onClose={() => setIsReleaseNotesOpen(false)}
            onNavigateTab={handleSelectTab}
            onOpenUma={() => setIsUmaModalOpen(true)}
          />
        )}

        {isJapaMalaModalOpen && (
          <JapaMalaModal
            isOpen={isJapaMalaModalOpen}
            onClose={() => setIsJapaMalaModalOpen(false)}
          />
        )}
      </Suspense>
    </div>
    </TabMenuContext.Provider>
    </DrawerHostContext.Provider>
  );
}
export default App;

