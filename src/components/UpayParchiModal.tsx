import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { KundaliData, VedicPanchangData } from '../types';
import {
  generateTraditionalUpayParchi,
  TraditionalUpayParchiData,
  getRemedyDeepDetail,
  buildDetailedParchiGuideText,
  UpayParchiDetailedItem,
  GrahanShantiDeepDive,
} from '../services/umaMicroAstrology';
import { GOTRA_LIST, getLocalizedGotra } from '../services/triveniGemology';
import {
  getAstrologerBranding,
  saveAstrologerBranding,
  getStoredFontSize,
  setStoredFontSize,
  getSavedKundaliProfiles,
  AppFontSize,
} from '../services/storage';
import { openWhatsAppShare } from '../services/umaConsultationPdf';
import { useLanguage } from '../i18n';
import { trPlanet, trRashi, trVedic, trWeekday } from '../i18n/vedicTranslate';
import {
  X,
  ArrowLeft,
  Download,
  Share2,
  Edit3,
  Check,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  Sparkles,
  FileText,
  Award,
  Loader2,
  Eye,
  AlertCircle,
  ExternalLink,
  ZoomIn,
  BookOpen,
  Info,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Volume2,
  VolumeX,
  Flame,
  Maximize2,
  Minimize2,
  Type,
} from 'lucide-react';
import { saveImageNative } from '../lib/device';
import { shareImageFile } from '../lib/shareHelper';
import { umaVoice } from '../services/UmaVoiceService';
import { speakUma, stopUmaSpeech } from '../lib/umaSpeech';

interface UpayParchiModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeKundali?: KundaliData | null;
  panchang?: VedicPanchangData | null;
  onOpenVishnuSahasranama?: () => void;
}

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

const STORAGE_KEY_PARCHI_HEADER = 'shakti_upay_parchi_header_v1';

interface ParchiHeaderConfig {
  astrologerName: string;
  qualification: string;
  designation: string;
  mobile: string;
  address: string;
}

function getQuickRemedyPresets(lang: string = 'hi'): string[] {
  const currentLang = (lang || 'hi').slice(0, 2).toLowerCase();
  if (currentLang === 'en') {
    return [
      'Wear Pearl + Ruby gemstone.',
      'Wear Yellow Sapphire + Ruby gemstone.',
      'Wear Emerald + Opal gemstone.',
      'Wear Red Coral + Yellow Sapphire gemstone.',
      'Observe Sunday Sattvic Fasting.',
      'Observe Thursday Sattvic Fasting.',
      'Observe Tuesday Sattvic Fasting.',
      'Recite Sri Vishnu Sahasranama.',
      'Recite Sri Aditya Hridaya Stotram.',
      'Recite Sri Sundarkand.',
      'Yellow cloth, chana dal, jaggery, turmeric, Dakshina (Thursday - 1 time)',
      'Black cloth, black urad, sesame, mustard oil, iron, Dakshina (Saturday - 1 time)',
      'Red cloth, masoor dal, jaggery, copper, Dakshina (Tuesday - 1 time)',
      'Feed sacred cow and dog with roti.',
      'Perform Grahan Yoga Shanti.',
      'Perform Kaal Sarp Yoga Shanti.',
      'Perform Mangal Bhaat Puja / Manglik Shanti.',
      'Perform Guru-Chandal Yoga Shanti.',
      'Perform Pitru Dosha Shanti & Tarpan.',
      'Perform Rudrabhishek & Mahamrityunjaya Japa.',
    ];
  }
  if (currentLang === 'gu') {
    return [
      'મોતી + માણેક રત્ન ધારણ કરો.',
      'પોખરાજ + માણેક રત્ન ધારણ કરો.',
      'પન્ના + ઓપલ રત્ન ધારણ કરો.',
      'મૂંગા + પોખરાજ રત્ન ધારણ કરો.',
      'રવિવારનું સાત્વિક ઉપવાસ કરો.',
      'ગુરુવારનું સાત્વિક ઉપવાસ કરો.',
      'મંગળવારનું સાત્વિક ઉપવાસ કરો.',
      'શ્રીવિષ્ણુસહસ્રનામનો પાઠ કરો.',
      'શ્રી આદિત્યહૃદય સ્તોત્રનો પાઠ કરો.',
      'શ્રી સુંદરકાંડનો પાઠ કરો.',
      'પીળું વસ્ત્ર, ચણાની દાળ, ગોળ, હળદર, દક્ષિણા (ગુરુવાર - ૧ વાર)',
      'કાળું વસ્ત્ર, કાળા અડદ, તલ, તેલ, લોખંડ, દક્ષિણા (શનિવાર - ૧ વાર)',
      'લાલ વસ્ત્ર, મસૂર દાળ, ગોળ, તાંબુ, દક્ષિણા (મંગળવાર - ૧ વાર)',
      'ગાય અને કૂતરાને રોટલી ખવડાવો.',
      'ગ્રહણ યોગ શાંતિ કરાવો.',
      'કાલસર્પ યોગ શાંતિ કરાવો.',
      'મંગળ ભાત પૂજા / માંગલિક શાંતિ કરાવો.',
      'ગુરુ-ચાંડાલ યોગ શાંતિ કરાવો.',
      'પિતૃ દોષ શાંતિ અને તર્પણ કરાવો.',
      'રુદ્રાભિષેક અને મહામૃત્યુંજય જપ કરાવો.',
    ];
  }
  return [
    'मोती + माणिक रत्न धारण करें।',
    'पुखराज + माणिक रत्न धारण करें।',
    'पन्ना + ओपल रत्न धारण करें।',
    'मूंगा + पुखराज रत्न धारण करें।',
    'रविवार का उपवास करें।',
    'गुरुवार का उपवास करें।',
    'मंगलवार का उपवास करें।',
    'श्रीविष्णुसहस्रनाम का पाठ करें।',
    'श्री आदित्यहृदय स्तोत्र का पाठ करें।',
    'श्री सुन्दरकाण्ड का पाठ करें।',
    'पीला कपड़ा, चने की दाल, गुड़, हल्दी, दक्षिणा (गुरुवार - 1 बार)',
    'काला कपड़ा, काली उड़द, तिल, तेल, लोहा, दक्षिणा (शनिवार - 1 बार)',
    'लाल कपड़ा, मसूर दाल, गुड़, तांबा, दक्षिणा (मंगलवार - 1 बार)',
    'गाय और कुत्ते को रोटी खिलावें।',
    'ग्रहण योग शान्ति करावें।',
    'कालसर्प योग शान्ति करावें।',
    'मंगल भात पूजा / मांगलिक शान्ति करावें।',
    'गुरु-चाण्डाल योग शान्ति करावें।',
    'पितृ दोष शान्ति एवं तर्पण करावें।',
    'रुद्राभिषेक एवं महामृत्युंजय जप करावें।',
  ];
}

function getDefaultDesignation(lang: string = 'hi'): string {
  const l = (lang || 'hi').slice(0, 2).toLowerCase();
  if (l === 'en') return 'Vedic Astrologer & Vastu Consultant';
  if (l === 'gu') return 'જ્યોતિષાચાર્ય અને વાસ્તુવિદ';
  return 'ज्योतिषाचार्य एवं वास्तुविद';
}

function loadParchiHeader(lang: string = 'hi'): ParchiHeaderConfig {
  const branding = getAstrologerBranding();
  const defDesig = getDefaultDesignation(lang);
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PARCHI_HEADER);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Cleanse legacy dummy data from previous sessions if present in browser localStorage
      const rawName = (parsed.astrologerName || '').trim();
      const scrubbedName = rawName === 'डॉ. आशीष शुक्ल' ? '' : rawName;

      const rawAddress = (parsed.address || '').trim();
      const scrubbedAddress = rawAddress === 'राजपुरा, बुरहानपुर (म.प्र.)' ? '' : rawAddress;

      const rawQual = (parsed.qualification || '').trim();
      const scrubbedQual = rawQual.includes('M.A., Ph.D (संस्कृत') ? '' : rawQual;

      const rawDesig = (parsed.designation || '').trim();
      const isDefaultDesig = !rawDesig || rawDesig === 'ज्योतिषाचार्य एवं वास्तुविद' || rawDesig === 'Vedic Astrologer & Vastu Consultant' || rawDesig === 'જ્યોતિષાચાર્ય અને વાસ્તુવિદ';

      return {
        astrologerName: scrubbedName || branding.name || '',
        qualification: scrubbedQual || '',
        designation: isDefaultDesig ? (branding.title || defDesig) : rawDesig,
        mobile: parsed.mobile ?? branding.phone ?? '',
        address: scrubbedAddress || branding.city || '',
      };
    }
  } catch {}
  return {
    astrologerName: branding.name || '',
    qualification: '',
    designation: branding.title || defDesig,
    mobile: branding.phone || '',
    address: branding.city || '',
  };
}

export const UpayParchiModal: React.FC<UpayParchiModalProps> = ({
  isOpen,
  onClose,
  activeKundali,
  panchang,
  onOpenVishnuSahasranama,
}) => {
  const effectiveKundali =
    activeKundali || (typeof window !== 'undefined' ? getSavedKundaliProfiles()[0] || null : null);

  const { language } = useLanguage();
  const currentLang = (language || 'hi').slice(0, 2).toLowerCase();

  const [header, setHeader] = useState<ParchiHeaderConfig>(() => loadParchiHeader(currentLang));
  const [isEditAstrologerModalOpen, setIsEditAstrologerModalOpen] = useState(false);
  const [parchiData, setParchiData] = useState<TraditionalUpayParchiData>(() =>
    generateTraditionalUpayParchi(effectiveKundali, panchang, currentLang)
  );
  const [salutation, setSalutation] = useState(parchiData.salutation);
  const [serialNo, setSerialNo] = useState(parchiData.serialNo);
  const [dateStr, setDateStr] = useState(parchiData.dateStr);
  const [points, setPoints] = useState<string[]>(parchiData.points);

  // Tab switcher: 'parchi' (Letterhead pad) vs 'guide' (Why & Benefits detailed guide)
  const [activeTab, setActiveTab] = useState<'parchi' | 'guide'>('parchi');
  const [highlightedItemIndex, setHighlightedItemIndex] = useState<number | null>(null);
  const [expandedCardIndices, setExpandedCardIndices] = useState<number[]>([0, 1, 2, 3, 4, 5]);

  const [selectedGotra, setSelectedGotra] = useState<string>(() => effectiveKundali?.gotra || 'kashyapa');
  const [isParchiGotraModalOpen, setIsParchiGotraModalOpen] = useState(false);
  const [parchiGotraSearch, setParchiGotraSearch] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Elder accessibility & Reading view controls (वृद्धजन सुपाठ्यता एवं स्क्रीन विस्तार)
  const [fontSize, setFontSize] = useState<AppFontSize>(() => getStoredFontSize());
  const [isChromeVisible, setIsChromeVisible] = useState(true);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isAutoHideEnabled, setIsAutoHideEnabled] = useState(true);
  const lastScrollTopRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleUpdateFontSize = (newSize: AppFontSize) => {
    setFontSize(newSize);
    setStoredFontSize(newSize);
    try {
      document.documentElement.setAttribute('data-font-size', newSize);
      const rootEl = document.getElementById('root');
      if (rootEl) rootEl.setAttribute('data-font-size', newSize);
    } catch {}
  };

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
    // If auto-hide is disabled, or editing form inputs, or in Zen mode, do nothing
    if (!isAutoHideEnabled || isEditing || isZenMode) return;

    // Strict cooldown lock: prevents layout-shift recursion and continuous blinking
    const now = Date.now();
    if (now < cooldownUntilRef.current) return;

    const el = e.currentTarget;
    const currentScrollTop = el.scrollTop;
    const scrollHeight = el.scrollHeight;
    const clientHeight = el.clientHeight;

    // If content does not have substantial scrollable overflow, do not toggle to avoid bounce
    if (scrollHeight - clientHeight < 160) return;

    const delta = currentScrollTop - lastScrollTopRef.current;

    // Scrolling down: significant movement past 120px threshold
    if (delta > 45 && currentScrollTop > 120) {
      if (isChromeVisible) {
        setIsChromeVisible(false);
        cooldownUntilRef.current = now + 500;
        lastScrollTopRef.current = currentScrollTop;
      }
    } else if (delta < -35 || currentScrollTop < 20) {
      // Scrolling up or at very top: reveal chrome
      if (!isChromeVisible) {
        setIsChromeVisible(true);
        cooldownUntilRef.current = now + 500;
        lastScrollTopRef.current = currentScrollTop;
      }
    }

    if (Math.abs(delta) > 15) {
      lastScrollTopRef.current = Math.max(0, currentScrollTop);
    }
  };

  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [blobFile, setBlobFile] = useState<File | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const g = effectiveKundali?.gotra || 'kashyapa';
      setSelectedGotra(g);
      const fresh = generateTraditionalUpayParchi(
        effectiveKundali ? { ...effectiveKundali, gotra: g } : null,
        panchang,
        currentLang
      );
      setParchiData(fresh);
      setSalutation(fresh.salutation);
      setSerialNo(fresh.serialNo);
      setDateStr(fresh.dateStr);
      setPoints(fresh.points);
      setHeader(loadParchiHeader(currentLang));
      setActiveTab('parchi');
      setHighlightedItemIndex(null);
      setIsChromeVisible(true);
      setIsZenMode(false);
      setFontSize(getStoredFontSize());
    }
  }, [isOpen, activeKundali, currentLang]);

  useEffect(() => {
    return () => {
      if (isPlayingAudio) {
        stopUmaSpeech();
      }
    };
  }, [isPlayingAudio]);

  useEffect(() => {
    if (!isOpen) return;
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented) return;
      if (isZoomed) {
        e.preventDefault();
        setIsZoomed(false);
        return;
      }
      if (previewModalOpen) {
        e.preventDefault();
        setPreviewModalOpen(false);
        return;
      }
      if (isParchiGotraModalOpen) {
        e.preventDefault();
        setIsParchiGotraModalOpen(false);
        setParchiGotraSearch('');
        return;
      }
      if (isZenMode) {
        e.preventDefault();
        setIsZenMode(false);
        return;
      }
      e.preventDefault();
      if (isPlayingAudio) {
        stopUmaSpeech();
        setIsPlayingAudio(false);
      }
      onClose();
    };
    window.addEventListener('shakti-hardware-back', handleHardwareBack);
    return () => window.removeEventListener('shakti-hardware-back', handleHardwareBack);
  }, [isOpen, isZoomed, previewModalOpen, isParchiGotraModalOpen, isZenMode, isPlayingAudio, onClose]);

  if (!isOpen) return null;

  // Real-time recomputed detailed items based on active points
  const currentDetailedItems: UpayParchiDetailedItem[] = points.map((pt, idx) =>
    getRemedyDeepDetail(pt, idx, effectiveKundali, currentLang)
  );
  const currentShantiDeep: GrahanShantiDeepDive | undefined =
    currentDetailedItems.find((it) => it.shantiDeepDive)?.shantiDeepDive;

  const currentGuideText = buildDetailedParchiGuideText(
    salutation,
    serialNo,
    dateStr,
    effectiveKundali
      ? `${trRashi(effectiveKundali.lagnaRashi, currentLang)} ${currentLang === 'en' ? 'Ascendant' : currentLang === 'gu' ? 'લગ્ન' : 'लग्न'} • ${trRashi(effectiveKundali.moonRashi, currentLang)} ${currentLang === 'en' ? 'Sign' : currentLang === 'gu' ? 'રાશિ' : 'राशि'} • ${trPlanet(effectiveKundali.mahadasha, currentLang)} ${currentLang === 'en' ? 'Mahadasha' : currentLang === 'gu' ? 'મહાદશા' : 'महादशा'}`
      : currentLang === 'en' ? 'Prashna Ascendant' : currentLang === 'gu' ? 'તાત્કાલિક પ્રશ્ન લગ્ન' : 'तात्कालिक प्रश्न लग्न',
    currentDetailedItems,
    currentShantiDeep,
    currentLang
  );

  const handleCloseModal = () => {
    if (isPlayingAudio) {
      stopUmaSpeech();
      setIsPlayingAudio(false);
    }
    onClose();
  };

  const saveHeaderChanges = (nextHeader: ParchiHeaderConfig) => {
    setHeader(nextHeader);
    try {
      localStorage.setItem(STORAGE_KEY_PARCHI_HEADER, JSON.stringify(nextHeader));
      const existingBranding = getAstrologerBranding();
      saveAstrologerBranding({
        ...existingBranding,
        name: nextHeader.astrologerName,
        title: nextHeader.designation,
        phone: nextHeader.mobile,
        city: nextHeader.address,
      });
    } catch {}
  };

  const handleResetFromKundali = () => {
    const fresh = generateTraditionalUpayParchi(effectiveKundali, panchang, currentLang);
    setParchiData(fresh);
    setSalutation(fresh.salutation);
    setDateStr(fresh.dateStr);
    setPoints(fresh.points);
  };

  const buildPlainTextSlip = () => {
    const astroName = header.astrologerName?.trim();
    const subTitle = [header.qualification?.trim(), header.designation?.trim()].filter(Boolean).join(' • ');
    const locPrefix = currentLang === 'en' ? 'Place: ' : currentLang === 'gu' ? 'સ્થળ: ' : 'स्थान: ';
    const contactLine = [header.address ? `${locPrefix}${header.address}` : '', header.mobile ? `Mo. ${header.mobile}` : ''].filter(Boolean).join(' | ');

    const defaultTitle = currentLang === 'en'
      ? 'Vedic Astrology Consultation & Remedy Slip'
      : currentLang === 'gu'
      ? 'વૈદિક જ્યોતિષ પરામર્શ અને ઉપાય પર્ચી'
      : 'वैदिक ज्योतिष परामर्श एवं उपाय पर्ची';

    const srNoLabel = currentLang === 'en' ? 'No.: ' : currentLang === 'gu' ? 'ક્ર.: ' : 'क्र.: ';
    const dateLabel = currentLang === 'en' ? 'Date: ' : currentLang === 'gu' ? 'તારીખ: ' : 'दिनांक: ';

    const lines = [
      astroName ? `卐  *${astroName}*  卐` : `卐  *${defaultTitle}*  卐`,
      subTitle || undefined,
      contactLine || undefined,
      `────────────────────────`,
      `               *॥ श्री ॥*`,
      `${srNoLabel}${serialNo}                  ${dateLabel}${dateStr}`,
      ``,
      `*${salutation}*`,
      ``,
      ...points.map((pt, idx) => `${CIRCLED_NUMS[idx] || `(${idx + 1})`} ${pt}`),
      ``,
      `                                        *॥ शुभम् ॥*`,
    ].filter((l): l is string => typeof l === 'string' && l.length > 0);
    return lines.join('\n');
  };

  const handleCopySlip = () => {
    navigator.clipboard.writeText(buildPlainTextSlip());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyDetailedGuide = () => {
    navigator.clipboard.writeText(currentGuideText);
    setCopiedGuide(true);
    setTimeout(() => setCopiedGuide(false), 2500);
  };

  const handleShareWhatsAppGuide = () => {
    openWhatsAppShare(currentGuideText);
  };

  const handleToggleUmaAudio = async () => {
    if (isPlayingAudio) {
      stopUmaSpeech();
      setIsPlayingAudio(false);
      return;
    }
    try {
      setIsPlayingAudio(true);
      const pointsSpeech = points
        .map((pt, idx) =>
          currentLang === 'en'
            ? `Remedy number ${idx + 1}, ${pt.replace(/[\(\)\[\]\{\}]/g, '')}`
            : currentLang === 'gu'
            ? `ઉપાય ક્રમાંક ${idx + 1}, ${pt.replace(/[\(\)\[\]\{\}]/g, '')}`
            : `उपाय क्रमांक ${idx + 1}, ${pt.replace(/[\(\)\[\]\{\}]/g, '')}`
        )
        .join(currentLang === 'en' ? '. ' : '। ');

      const shantiAddon = currentShantiDeep
        ? currentLang === 'en'
          ? `For the pacification of ${currentShantiDeep.typeLabel || currentShantiDeep.grahanTypeLabel || currentShantiDeep.doshName} in your chart, perform the six-step Vedic Shanti including Sankalpa, Navagraha Pujan, Rudrabhishek and Mantra Japa. `
          : currentLang === 'gu'
          ? `તમારી કુંડળીમાં ${currentShantiDeep.typeLabel || currentShantiDeep.grahanTypeLabel || currentShantiDeep.doshName}ના નિવારણ માટે સંકલ્પ, નવગ્રહ પૂજન, રુદ્રાભિષેક અને વૈદિક જપની છ ચરણીય શાંતિ અવશ્ય કરાવો. `
          : `आपकी पत्रिका में ${currentShantiDeep.typeLabel || currentShantiDeep.grahanTypeLabel || currentShantiDeep.doshName} के निवारण हेतु संकल्प, नवग्रह पूजन, एकादशवार रुद्राभिषेक एवं वैदिक जप की छह चरणीय शांति अवश्य कराएं। `
        : '';

      const spokenSummary =
        currentLang === 'en'
          ? `॥ ॐ श्री गणेशाय नमः ॥ ॥ ॐ नमो भगवते वासुदेवाय ॥ May blessings be upon you, ${salutation}! Listen to this authentic Vedic remedy slip prepared for planetary peace and good fortune. ${pointsSpeech}. ${shantiAddon}Follow these remedies daily with faith and devotion. May Lord Sri Hari Vishnu and Mahadev fulfill all your wishes. ॥ ॐ शान्तिः शान्तिः शान्तिः ॥`
          : currentLang === 'gu'
          ? `॥ ॐ श्री गणेशाय नमः ॥ ॥ ॐ नमो भगवते वासुदेवाय ॥ સદા કલ્યાણ થાઓ ${salutation}! તમારી જન્મપત્રિકાના ગ્રહ દોષોની શાંતિ અને ભાગ્યોદય માટે આ પ્રામાણિક વૈદિક ઉપાય પર્ચી શ્રવણ કરો. ${pointsSpeech}. ${shantiAddon}શ્રદ્ધા અને વિશ્વાસ સાથે આ ઉપાયોનું નિત્ય પાલન કરો. ભગવાન શ્રી હરિ વિષ્ણુ અને દેવાધિદેવ મહાદેવ તમારા સર્વ મનોરથ પૂર્ણ કરે. ॥ ॐ शान्तिः शान्तिः शान्तिः ॥`
          : `॥ ॐ श्री गणेशाय नमः ॥ ॥ ॐ नमो भगवते वासुदेवाय ॥ सदा कल्याण हो ${salutation}! आपकी जन्मपत्रिका के ग्रह दोषों की शांति और भाग्योदय हेतु, यह प्रामाणिक वैदिक उपाय पर्ची श्रवण करें। ${pointsSpeech}। ${shantiAddon}श्रद्धा और विश्वास के साथ इन उपायों का नित्य पालन करें। भगवान श्री हरि विष्णु एवं देवाधिदेव महादेव आपके सर्व मनोरथ पूर्ण करें। ॥ ॐ शान्तिः शान्तिः शान्तिः ॥`;

      await speakUma(spokenSummary, {
        rate: 0.82,
        pitch: 1.26,
        voiceStyle: 'uma',
        onEnd: () => setIsPlayingAudio(false),
        onError: () => setIsPlayingAudio(false),
      });
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const toggleCardExpansion = (idx: number) => {
    if (expandedCardIndices.includes(idx)) {
      setExpandedCardIndices(expandedCardIndices.filter((i) => i !== idx));
    } else {
      setExpandedCardIndices([...expandedCardIndices, idx]);
    }
  };

  /**
   * Renders the exact high-resolution prescription slip onto an HTML5 Canvas
   * matching traditional Indian astrologer letterhead pads.
   */
  const renderParchiCanvas = async (): Promise<HTMLCanvasElement> => {
    if (document.fonts && document.fonts.ready) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 350)),
        ]);
      } catch {}
    }

    const width = 1080;
    const baseHeight = 1360;
    const extraRows = Math.max(0, points.length - 6);
    const height = baseHeight + extraRows * 90;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // 1. Warm Cream Prescription Paper Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#FFFDF9');
    bgGrad.addColorStop(0.5, '#FCF8F0');
    bgGrad.addColorStop(1, '#F7F1E3');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle horizontal notebook/pad texture lines in body
    ctx.strokeStyle = 'rgba(180, 160, 130, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 390; y < height - 110; y += 64) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(width - 64, y);
      ctx.stroke();
    }

    // Subtle outer border
    ctx.strokeStyle = '#8B1E1E';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    const padX = 64;

    // 2. Top Left: Astrologer Name, Qualification, Designation
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8B1E1E';
    ctx.font = 'bold 44px "Tiro Devanagari Hindi", "Noto Serif Devanagari", serif';
    const displayAstroName =
      header.astrologerName?.trim() ||
      (currentLang === 'en'
        ? 'Pt. ..................................'
        : currentLang === 'gu'
        ? 'પં. ..................................'
        : 'पं. ..................................');
    ctx.fillText(displayAstroName, padX, 100);

    let nextLeftY = 145;
    if (header.qualification?.trim()) {
      ctx.fillStyle = '#6E2020';
      ctx.font = 'bold 25px "Tiro Devanagari Hindi", serif';
      ctx.fillText(header.qualification.trim(), padX, nextLeftY);
      nextLeftY += 43;
    }

    if (header.designation?.trim()) {
      ctx.fillStyle = '#7A1C1C';
      ctx.font = 'bold 27px "Tiro Devanagari Hindi", serif';
      ctx.fillText(header.designation.trim(), padX, nextLeftY);
    }

    // 3. Top Center: Red Swastika (卐)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#B81D1D';
    ctx.font = 'bold 58px serif';
    ctx.fillText('卐', width / 2 + 15, 135);

    // 4. Top Right: Mobile & Address
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7A1C1C';
    ctx.font = 'bold 26px "Tiro Devanagari Hindi", serif';
    const moLine = header.mobile?.trim() ? `Mo. ${header.mobile.trim()}` : 'Mo. ..............................';
    ctx.fillText(moLine, width - padX, 138);

    if (header.address?.trim()) {
      ctx.fillStyle = '#6E2020';
      ctx.font = 'bold 28px "Tiro Devanagari Hindi", serif';
      ctx.fillText(header.address.trim(), width - padX, 188);
    }

    // 5. Horizontal Maroon Divider Line
    const dividerY = 222;
    ctx.strokeStyle = '#8B1E1E';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(padX - 10, dividerY);
    ctx.lineTo(width - padX + 10, dividerY);
    ctx.stroke();

    // 6. Below Divider: || श्री || (Center), क्र. (Left), दिनांक (Right)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8B1E1E';
    ctx.font = 'bold 34px "Tiro Devanagari Hindi", serif';
    ctx.fillText('|| श्री ||', width / 2, dividerY + 46);

    const srNoCanvasLabel = currentLang === 'en' ? 'No. ' : currentLang === 'gu' ? 'ક્ર. ' : 'क्र. ';
    const dateCanvasLabel = currentLang === 'en' ? 'Date ' : currentLang === 'gu' ? 'તારીખ ' : 'दिनांक ';

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7A1C1C';
    ctx.font = 'bold 27px "Tiro Devanagari Hindi", serif';
    ctx.fillText(`${srNoCanvasLabel} ${serialNo}`, padX, dividerY + 92);

    ctx.textAlign = 'right';
    ctx.fillText(`${dateCanvasLabel} ${dateStr}`, width - padX, dividerY + 92);

    // 7. Client Salutation in handwritten deep blue ink
    const salutationY = dividerY + 168;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#162C6A';
    ctx.font = 'bold 42px "Tiro Devanagari Hindi", serif';
    ctx.fillText(salutation, padX, salutationY);

    // 8. Numbered Remedies List in classic Indian Fountain-Pen Blue
    let cursorY = salutationY + 82;
    ctx.fillStyle = '#162C6A';
    ctx.font = 'bold 34px "Tiro Devanagari Hindi", serif';

    points.forEach((pointText, index) => {
      const circ = CIRCLED_NUMS[index] || `(${index + 1})`;
      ctx.textAlign = 'left';
      ctx.fillText(circ, padX, cursorY);

      const maxLineWidth = width - padX * 2 - 86;
      const words = pointText.split(' ');
      let currentLine = '';
      const lines: string[] = [];

      for (const w of words) {
        const testLine = currentLine ? `${currentLine} ${w}` : w;
        const testWidth = ctx.measureText(testLine).width;
        if (testWidth > maxLineWidth && currentLine) {
          lines.push(currentLine);
          currentLine = w;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      lines.forEach((lineStr, lineIdx) => {
        ctx.fillText(lineStr, padX + 86, cursorY + lineIdx * 54);
      });

      cursorY += Math.max(1, lines.length) * 56 + 44;
    });

    // 9. Bottom Right Sign-Off: || शुभम् ||
    const shubhamY = Math.max(cursorY + 50, height - 115);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#162C6A';
    ctx.font = 'bold 40px "Tiro Devanagari Hindi", serif';
    ctx.fillText('|| शुभम् ||', width - padX - 30, shubhamY);

    // Subtle Kundali metadata footer
    if (activeKundali) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(122, 28, 28, 0.65)';
      ctx.font = '20px "Tiro Devanagari Hindi", serif';
      const kBasis = currentLang === 'en'
        ? `Horoscope Basis: ${trRashi(activeKundali.lagnaRashi, 'en')} Ascendant • ${trRashi(activeKundali.moonRashi, 'en')} Sign • ${trVedic(activeKundali.nakshatra, 'en')} Nakshatra • ${trPlanet(activeKundali.mahadasha, 'en')} Mahadasha`
        : currentLang === 'gu'
        ? `જન્મકુંડળી આધાર: ${trRashi(activeKundali.lagnaRashi, 'gu')} લગ્ન • ${trRashi(activeKundali.moonRashi, 'gu')} રાશિ • ${trVedic(activeKundali.nakshatra, 'gu')} નક્ષત્ર • ${trPlanet(activeKundali.mahadasha, 'gu')} મહાદશા`
        : `जन्मपत्रिका आधार: ${activeKundali.lagnaRashi} लग्न • ${activeKundali.moonRashi} राशि • ${activeKundali.nakshatra} नक्षत्र • ${activeKundali.mahadasha} महादशा`;
      ctx.fillText(kBasis, padX, height - 46);
    }

    return canvas;
  };

  // 100% SPA-Safe, non-navigating, non-freezing download helper
  const triggerNativeDownload = async (dataUrl: string, name: string) => {
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);

    // 1. If running inside native Android / Capacitor app, save directly to device gallery/storage
    try {
      const saved = await saveImageNative(dataUrl, name);
      if (saved) return;
    } catch (e) {
      console.warn('Native save failed, falling back:', e);
    }

    // 2. Direct simple link download (Instant, zero memory spike)
    try {
      const link = document.createElement('a');
      link.download = name;
      link.href = dataUrl;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
      }, 1000);
      return;
    } catch (e) {
      console.warn('Direct link download failed:', e);
    }

    // 3. Fallback to server-side attachment stream
    try {
      const res = await fetch('/api/parchi/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, fileName: name }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          if (document.body.contains(a)) document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 1500);
      }
    } catch (err) {
      console.warn('Server download stream failed:', err);
    }
  };

  const handleShareOrSaveToGallery = async (dataUrl: string, name: string) => {
    try {
      const shareTitle =
        currentLang === 'en'
          ? `Vedic Remedy Slip — ${salutation}`
          : currentLang === 'gu'
          ? `જ્યોતિષીય ઉપાય પર્ચી — ${salutation}`
          : `ज्योतिषीय उपाय पर्ची — ${salutation}`;
      const shareText =
        currentLang === 'en'
          ? `॥ श्री ॥ Uma Vedic Remedy Slip (${salutation})\n\n${buildPlainTextSlip()}`
          : currentLang === 'gu'
          ? `॥ श्री ॥ ઉમા જ્યોતિષીય ઉપાય પર્ચી (${salutation})\n\n${buildPlainTextSlip()}`
          : `॥ श्री ॥ उमा ज्योतिषीय उपाय पर्ची (${salutation})\n\n${buildPlainTextSlip()}`;
      await shareImageFile({
        imageUri: dataUrl,
        fileName: name,
        title: shareTitle,
        text: shareText,
      });
    } catch (err) {
      console.warn('Share image error:', err);
      openWhatsAppShare(buildPlainTextSlip());
    }
  };

  const handleDownloadImage = async () => {
    try {
      setIsDownloading(true);
      setDownloadStatus(
        currentLang === 'en'
          ? 'Preparing HD Slip...'
          : currentLang === 'gu'
          ? 'HD પર્ચી તૈયાર થઈ રહી છે...'
          : 'HD पर्ची तैयार हो रही है...'
      );
      const canvas = await renderParchiCanvas();

      // Convert to Base64 DataURL and Blob File
      const dataUrl = canvas.toDataURL('image/png');
      const safeSalutation = (salutation || 'Yajaman')
        .replace(/[^a-zA-Z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '_')
        .substring(0, 25);
      const fileName = `Upay_Parchi_${safeSalutation}.png`;

      canvas.toBlob((blob) => {
        if (blob) {
          try {
            const file = new File([blob], fileName, { type: 'image/png' });
            setBlobFile(file);
          } catch {}
        }
      }, 'image/png');

      setGeneratedImageUrl(dataUrl);

      // Trigger safe download without navigation
      triggerNativeDownload(dataUrl, fileName);

      // Open HD Preview Modal so mobile users can view/save/share without fail
      setPreviewModalOpen(true);
      setDownloadStatus(null);
    } catch (err) {
      console.error('Failed to download Upay Parchi PNG:', err);
      setDownloadStatus(
        currentLang === 'en'
          ? 'Download failed. Please try again.'
          : currentLang === 'gu'
          ? 'ડાઉનલોડમાં સમસ્યા આવી. ફરી પ્રયાસ કરો.'
          : 'डाउनलोड में समस्या आई। पुनः प्रयास करें।'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShareWhatsApp = async () => {
    try {
      setIsDownloading(true);
      const canvas = await renderParchiCanvas();
      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );

      const safeSalutation = (salutation || 'Yajaman')
        .replace(/[^a-zA-Z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '_')
        .substring(0, 25);
      const fileName = `Upay_Parchi_${safeSalutation}.png`;

      if (
        blob &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [new File([blob], fileName, { type: 'image/png' })],
        })
      ) {
        const file = new File([blob], fileName, { type: 'image/png' });
        await navigator.share({
          title:
            currentLang === 'en'
              ? `Vedic Remedy Slip — ${salutation}`
              : currentLang === 'gu'
              ? `જ્યોતિષીય ઉપાય પર્ચી — ${salutation}`
              : `ज्योतिषीय उपाय पर्ची — ${salutation}`,
          text: buildPlainTextSlip(),
          files: [file],
        });
        return;
      }
    } catch {
      // Fallback to WhatsApp text share
    } finally {
      setIsDownloading(false);
    }
    openWhatsAppShare(buildPlainTextSlip());
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center transition-all duration-200 ${
        isZenMode ? 'p-0 bg-black/85' : 'p-2 sm:p-4 bg-black/75 backdrop-blur-xs'
      } animate-in fade-in duration-200`}
      onClick={() => {
        if (!isZenMode) handleCloseModal();
      }}
    >
      <div
        data-font-size={fontSize}
        className={`bg-[#FAF2E4] border-[#8C6239] flex flex-col shadow-2xl overflow-hidden transition-all duration-300 relative ${
          isZenMode
            ? 'w-full h-full max-h-[100dvh] max-w-none rounded-none border-0'
            : 'w-full max-w-3xl max-h-[92dvh] rounded-2xl border-2'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar (Mobile-safe 2-row on small phones so Back & Close never overflow) */}
        {!isZenMode && (
          <div className="bg-gradient-to-r from-[#5C1414] via-[#7A1D1D] to-[#5C1414] text-[#FAF2E4] px-3 sm:px-4 py-2 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b-2 border-[#B58738] shrink-0 z-20">
            <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-2 py-1 rounded-lg bg-black/25 hover:bg-black/40 border border-[#FFD88A]/35 text-[#FFD88A] hover:text-white flex items-center gap-1 text-xs font-bold shrink-0 cursor-pointer transition"
                  aria-label={currentLang === 'en' ? 'Go Back' : currentLang === 'gu' ? 'પાછા જાઓ' : 'वापस जाएँ'}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="sm:hidden">{currentLang === 'en' ? 'Back' : currentLang === 'gu' ? 'પાછા' : 'वापस'}</span>
                </button>
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#B58738] text-[#2C0A0A] flex items-center justify-center font-bold text-sm sm:text-lg shadow-inner shrink-0">
                  卐
                </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-lg font-granth text-[#FFD88A] truncate flex items-center gap-1.5">
                  <span>
                    {currentLang === 'en'
                      ? '📋 Uma Astrological Remedy Slip'
                      : currentLang === 'gu'
                      ? '📋 ઉમા જ્યોતિષીય ઉપાય પર્ચી'
                      : '📋 उमा ज्योतिषीय उपाय पर्ची'}
                  </span>
                </h3>
                <p className="text-[10px] sm:text-[11px] text-[#E6C687] truncate">
                  {activeKundali
                    ? `${activeKundali.name} • ${trRashi(activeKundali.lagnaRashi, currentLang)} ${currentLang === 'en' ? 'Ascendant' : currentLang === 'gu' ? 'લગ્ન' : 'लग्न'} • ${trRashi(activeKundali.moonRashi, currentLang)} ${currentLang === 'en' ? 'Sign' : currentLang === 'gu' ? 'રાશિ' : 'राशि'}`
                    : currentLang === 'en'
                    ? 'Traditional Letterhead Slip & Vedic Guidance'
                    : currentLang === 'gu'
                    ? 'પારંપરિક લેટરહેડ પર્ચી અને શાસ્ત્રીય માર્ગદર્શન'
                    : 'पारंपरिक लेटरहेड पर्ची एवं शास्त्रीय मार्गदर्शन'}
                </p>
              </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="sm:hidden p-1.5 rounded-lg bg-black/25 text-[#FFD88A] hover:text-white cursor-pointer shrink-0"
                aria-label={currentLang === 'en' ? 'Close' : currentLang === 'gu' ? 'બંધ કરો' : 'बंद करें'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
              {/* Senior & Elder Friendly Font Sizing (अ / अ+ / अ++) */}
              <div
                className="flex items-center bg-[#460E0E] rounded-lg p-0.5 border border-[#B58738]/50"
                title={
                  currentLang === 'en'
                    ? 'Text Size (Accessible for elders)'
                    : currentLang === 'gu'
                    ? 'અક્ષર કદ (વડીલો માટે સુગમ)'
                    : 'अक्षर आकार (बुजुर्गों एवं वृद्धजनों हेतु सुगम फॉन्ट)'
                }
              >
                {(['normal', 'large', 'xlarge'] as AppFontSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleUpdateFontSize(sz)}
                    className={`px-1.5 sm:px-2 py-0.5 rounded text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                      fontSize === sz
                        ? 'bg-[#FFD88A] text-[#5C1414] shadow-xs'
                        : 'text-[#E6C687] hover:text-white'
                    }`}
                    title={
                      sz === 'normal'
                        ? (currentLang === 'en' ? 'Normal' : currentLang === 'gu' ? 'સામાન્ય' : 'सामान्य आकार')
                        : sz === 'large'
                        ? (currentLang === 'en' ? 'Large' : currentLang === 'gu' ? 'મોટું' : 'बड़ा अक्षर (सुगम पाठ)')
                        : (currentLang === 'en' ? 'Extra Large' : currentLang === 'gu' ? 'અતિ મોટું' : 'अति बड़ा अक्षर (वृद्धजनों हेतु - बिना चश्मे के)')
                    }
                  >
                    {currentLang === 'en'
                      ? (sz === 'normal' ? 'A' : sz === 'large' ? 'A+' : 'A++')
                      : currentLang === 'gu'
                      ? (sz === 'normal' ? 'અ' : sz === 'large' ? 'અ+' : 'અ++')
                      : (sz === 'normal' ? 'अ' : sz === 'large' ? 'अ+' : 'अ++')}
                  </button>
                ))}
              </div>

              {/* Fullscreen / Zen Reading Mode Toggle */}
              <button
                type="button"
                onClick={() => {
                  setIsZenMode(!isZenMode);
                  cooldownUntilRef.current = Date.now() + 500;
                }}
                className={`p-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                  isZenMode
                    ? 'bg-[#FFD88A] text-[#5C1414] border-white'
                    : 'bg-[#5C1414] text-[#E6C687] border-[#B58738]/60 hover:text-white'
                }`}
                title={isZenMode ? (currentLang === 'en' ? 'Normal View' : currentLang === 'gu' ? 'સામાન્ય મોડ' : 'सामान्य दृश्य पर लौटें') : (currentLang === 'en' ? 'Full Screen' : currentLang === 'gu' ? 'પૂર્ણ સ્ક્રીન' : 'पूर्ण स्क्रीन स्वाध्याय (पढ़ने हेतु अधिक स्थान)')}
              >
                {isZenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">
                  {isZenMode
                    ? (currentLang === 'en' ? 'Exit' : currentLang === 'gu' ? 'નાનું' : 'छोटा')
                    : (currentLang === 'en' ? 'Full' : currentLang === 'gu' ? 'પૂર્ણ સ્ક્રીન' : 'पूर्ण स्क्रीन')}
                </span>
              </button>

              {activeTab === 'parchi' && (
                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer border ${
                    isEditing
                      ? 'bg-[#FFD88A] text-[#5C1414] border-white'
                      : 'bg-[#5C1414] text-[#FFD88A] border-[#B58738]/60 hover:bg-[#4A1010]'
                  }`}
                >
                  {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">
                    {isEditing
                      ? (currentLang === 'en' ? 'Preview' : currentLang === 'gu' ? 'પૂર્વાવલોકન' : 'पूर्वावलोकन')
                      : (currentLang === 'en' ? '✏️ Edit Slip' : currentLang === 'gu' ? '✏️ પર્ચી સંપાદન' : '✏️ पर्ची संपादन')}
                  </span>
                  <span className="sm:hidden">
                    {isEditing
                      ? (currentLang === 'en' ? 'View' : currentLang === 'gu' ? 'જુઓ' : 'देखें')
                      : (currentLang === 'en' ? 'Edit' : currentLang === 'gu' ? 'સંપાદિત' : 'संपादित')}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCloseModal}
                className="hidden sm:inline-flex p-1.5 rounded-lg text-[#E6C687] hover:text-white hover:bg-black/20 cursor-pointer shrink-0"
                title={currentLang === 'en' ? 'Close' : currentLang === 'gu' ? 'બંધ કરો' : 'पर्ची बंद करें'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Sub-Header Tabs & Quick Presets (Collapses smoothly on downward scroll) */}
        <div
          className={`shrink-0 transition-all duration-300 ease-in-out overflow-hidden z-10 ${
            !isChromeVisible || isZenMode
              ? 'max-h-0 opacity-0 pointer-events-none'
              : 'max-h-[160px] opacity-100'
          }`}
        >

          {/* View Switcher Tabs: 📜 पारंपरिक पर्ची vs 📖 यजमान विस्तृत मार्गदर्शन */}
          <div className="bg-[#FAF2E4] px-3 sm:px-6 pt-2 pb-1.5 border-b border-[#8C6239]/25 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 450, damping: 25 }}
                onClick={() => {
                  setActiveTab('parchi');
                  setIsChromeVisible(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'parchi'
                    ? 'bg-[#7A1D1D] text-[#FFD88A] shadow-sm'
                    : 'bg-[#F4E8D1] text-[#5C3A21] hover:bg-[#EBDCC0]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {currentLang === 'en'
                    ? '📜 Traditional Remedy Slip'
                    : currentLang === 'gu'
                    ? '📜 પારંપરિક ઉપાય પર્ચી'
                    : '📜 पारंपरिक उपाय पर्ची (Slip)'}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 450, damping: 25 }}
                onClick={() => {
                  setActiveTab('guide');
                  setHighlightedItemIndex(null);
                  setIsChromeVisible(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer relative ${
                  activeTab === 'guide'
                    ? 'bg-[#7A1D1D] text-[#FFD88A] shadow-sm'
                    : 'bg-[#FFFDF8] text-[#7A1D1D] border border-[#8C6239]/40 hover:bg-[#F4E8D1]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#B56A00]" />
                <span>
                  {currentLang === 'en'
                    ? '📖 Yajman Guide (Why & Benefits)'
                    : currentLang === 'gu'
                    ? '📖 યજમાન માર્ગદર્શન (શા માટે અને શું લાભ?)'
                    : '📖 यजमान विस्तृत मार्गदर्शन (क्यों व क्या लाभ?)'}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </motion.button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={handleToggleUmaAudio}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shadow-2xs border ${
                  isPlayingAudio
                    ? 'bg-rose-700 text-white border-rose-800 animate-pulse'
                    : 'bg-gradient-to-r from-amber-50 to-orange-50 text-[#7A1D1D] border-amber-400 hover:bg-amber-100'
                }`}
                title={currentLang === 'en' ? 'Listen to melodic recitation of remedies' : currentLang === 'gu' ? 'મધુર સ્વરમાં ઉપાય પાઠ સાંભળો' : 'विदुषी उमा जी के मधुर स्वर में लयबद्ध मंगलाचरण व उपाय पाठ सुनें'}
              >
                {isPlayingAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#7A1D1D]" />}
                <span>
                  {isPlayingAudio
                    ? (currentLang === 'en' ? 'Stop Recitation' : currentLang === 'gu' ? 'પાઠ રોકો' : 'स्वर पाठ रोकें')
                    : (currentLang === 'en' ? '🎙️ Audio Recitation' : currentLang === 'gu' ? '🎙️ સુરીલો સ્વર પાઠ' : '🎙️ सुरीला स्वर पाठ')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isPlayingAudio) {
                    stopUmaSpeech();
                    setIsPlayingAudio(false);
                  }
                  onClose();
                  if (onOpenVishnuSahasranama) {
                    onOpenVishnuSahasranama();
                  } else {
                    window.dispatchEvent(
                      new CustomEvent('navigate-to-tab', {
                        detail: { tab: 'vishnu_sahasranama' },
                      })
                    );
                  }
                }}
                className="px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-amber-100 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shadow-2xs"
                title={currentLang === 'en' ? 'Open Sri Vishnu Sahasranama Full Text' : currentLang === 'gu' ? 'શ્રી વિષ્ણુ સહસ્રનામ સંપૂર્ણ પાઠ ખોલો' : 'श्री विष्णु सहस्रनाम सम्पूर्ण पाठ खोलें'}
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>
                  {currentLang === 'en' ? 'Sahasranama Path' : currentLang === 'gu' ? 'સહસ્રનામ પાઠ' : 'सहस्रनाम पाठ'}
                </span>
              </button>

              {activeTab === 'guide' && (
                <>
                  <button
                    type="button"
                    onClick={handleShareWhatsAppGuide}
                    className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shadow-2xs"
                    title={currentLang === 'en' ? 'Send Guide on WhatsApp' : currentLang === 'gu' ? 'WhatsApp પર મોકલો' : 'WhatsApp पर विस्तृत विवरण भेजें'}
                  >
                    <Share2 className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyDetailedGuide}
                    className="px-2 py-1 bg-[#FFFDF8] hover:bg-[#EBDCC0] text-[#5C3A21] border border-[#8C6239]/40 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition"
                    title={currentLang === 'en' ? 'Copy Guide' : currentLang === 'gu' ? 'માર્ગદર્શન કૉપી કરો' : 'मार्गदर्शन कॉपी करें'}
                  >
                    {copiedGuide ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedGuide ? (currentLang === 'en' ? 'Copied!' : currentLang === 'gu' ? 'કૉપી થયું!' : 'कॉपी हुआ!') : (currentLang === 'en' ? 'Copy' : currentLang === 'gu' ? 'કૉપી' : 'कॉपी')}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick Mode Bar (For template presets & astrologer branding) */}
          {activeTab === 'parchi' && (
            <div className="bg-[#F4E8D1] px-4 py-2 border-b border-[#8C6239]/30 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsEditAstrologerModalOpen(true)}
                  className="px-2.5 py-1 bg-[#FFFDF8] text-[#7A1D1D] border border-[#8C6239]/40 rounded-md font-bold flex items-center gap-1 cursor-pointer hover:bg-[#EBDCC0] transition shadow-2xs"
                  title={currentLang === 'en' ? 'Write your name or details on letterhead' : currentLang === 'gu' ? 'લેટરહેડ પર તમારું નામ લખો' : 'लेटरहेड पर अपना नाम या विवरण लिखें'}
                >
                  <Edit3 className="w-3 h-3 text-[#B56A00]" />
                  <span>
                    {header.astrologerName?.trim()
                      ? `${currentLang === 'en' ? 'Name: ' : currentLang === 'gu' ? 'નામ: ' : 'नाम: '}${header.astrologerName}`
                      : (currentLang === 'en' ? '✏️ Write your / astrologer\'s name' : currentLang === 'gu' ? '✏️ તમારું / જ્યોતિષીનું નામ લખો' : '✏️ अपना / ज्योतिषी का नाम लिखें')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleResetFromKundali}
                  className="px-2.5 py-1 bg-[#7A1D1D] text-white rounded-md font-bold flex items-center gap-1 cursor-pointer hover:bg-[#5C1414] transition shadow-2xs"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>
                    {currentLang === 'en' ? 'Reset by Kundali' : currentLang === 'gu' ? 'કુંડળી મુજબ રીસેટ કરો' : 'कुण्डली अनुसार स्वतः उपाय रीसेट करें'}
                  </span>
                </button>
              </div>

              <span className="text-[11px] text-[#7A1D1D] font-semibold">
                {isEditing
                  ? (currentLang === 'en' ? 'You can edit any line or name' : currentLang === 'gu' ? 'તમે કોઈપણ પંક્તિ અથવા નામ બદલી શકો છો' : 'आप किसी भी पंक्ति या नाम को बदल सकते हैं')
                  : (currentLang === 'en' ? 'Traditional Jyotishacharya Letterhead Format' : currentLang === 'gu' ? 'પારંપરિક જ્યોતિષાચાર્ય લેટરહેડ ફોર્મેટ' : 'पारंपरिक ज्योतिषाचार्य लेटरहेड प्रारूप')}
              </span>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          ref={scrollContainerRef}
          onScroll={handleContentScroll}
          className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 bg-[#EBDCC0]/60 relative pb-24 overscroll-y-contain"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
        >
          {/* TAB 1: PARCHI VIEW */}
          {activeTab === 'parchi' && (
            <>
              {/* Edit Form Panel (when isEditing is true) */}
              {isEditing && (
                <div className="bg-[#FFFDF8] border-2 border-[#B58738] rounded-xl p-4 space-y-4 shadow-md">
                  <div className="flex items-center justify-between border-b border-[#8C6239]/25 pb-2">
                    <h4 className="text-xs sm:text-sm font-bold text-[#7A1D1D] flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#B56A00]" />
                      <span>
                        {currentLang === 'en'
                          ? '1. Edit Astrologer Letterhead (Header) Details:'
                          : currentLang === 'gu'
                          ? '૧. જ્યોતિષાચાર્ય લેટરહેડ (શીર્ષક) વિગતો સંપાદિત કરો:'
                          : '१. ज्योतिषाचार्य लेटरहेड (शीर्षक) विवरण संपादित करें:'}
                      </span>
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block font-bold text-[#5C3A21] mb-1">
                        {currentLang === 'en' ? 'Astrologer / Acharya Name:' : currentLang === 'gu' ? 'જ્યોતિષી / આચાર્યનું નામ:' : 'ज्योतिषी / आचार्य का नाम:'}
                      </label>
                      <input
                        type="text"
                        value={header.astrologerName}
                        onChange={(e) => saveHeaderChanges({ ...header, astrologerName: e.target.value })}
                        placeholder={currentLang === 'en' ? 'e.g. Pt. Shastri Ji / Your Name' : currentLang === 'gu' ? 'દા.ત. પં. શાસ્ત્રી જી / તમારું નામ' : 'उदा. पं. शास्त्री जी / आपका शुभ नाम'}
                        className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A] font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#5C3A21] mb-1">
                        {currentLang === 'en' ? 'Degree / Qualification:' : currentLang === 'gu' ? 'શૈક્ષણિક લાયકાત (Degree):' : 'शैक्षणिक योग्यता (Degree):'}
                      </label>
                      <input
                        type="text"
                        value={header.qualification}
                        onChange={(e) => saveHeaderChanges({ ...header, qualification: e.target.value })}
                        placeholder={currentLang === 'en' ? 'e.g. M.A. (Sanskrit), Jyotishacharya' : currentLang === 'gu' ? 'દા.ત. M.A. (સંસ્કૃત), જ્યોતિષાચાર્ય' : 'उदा. M.A. (संस्कृत), ज्योतिषाचार्य'}
                        className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#5C3A21] mb-1">
                        {currentLang === 'en' ? 'Title / Designation:' : currentLang === 'gu' ? 'પદવી (Designation):' : 'पदवी (Designation):'}
                      </label>
                      <input
                        type="text"
                        value={header.designation}
                        onChange={(e) => saveHeaderChanges({ ...header, designation: e.target.value })}
                        placeholder={currentLang === 'en' ? 'e.g. Astrologer, Vastu Expert & Yajnik' : currentLang === 'gu' ? 'દા.ત. જ્યોતિષી, વાસ્તુવિદ અને યાજ્ઞિક' : 'उदा. ज्योतिषी, याज्ञिक एवं वास्तुविद'}
                        className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#5C3A21] mb-1">
                        {currentLang === 'en' ? 'Mobile Number (Mo.):' : currentLang === 'gu' ? 'મોબાઇલ નંબર (Mo.):' : 'मोबाइल नंबर (Mo.):'}
                      </label>
                      <input
                        type="text"
                        value={header.mobile}
                        onChange={(e) => saveHeaderChanges({ ...header, mobile: e.target.value })}
                        placeholder={currentLang === 'en' ? 'e.g. 98XXXXXXXX' : currentLang === 'gu' ? 'દા.ત. 98XXXXXXXX' : 'उदा. 98XXXXXXXX'}
                        className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#5C3A21] mb-1">
                        {currentLang === 'en' ? 'Address / City:' : currentLang === 'gu' ? 'સરનામું / શહેર (Address):' : 'पता / नगर (Address):'}
                      </label>
                      <input
                        type="text"
                        value={header.address}
                        onChange={(e) => saveHeaderChanges({ ...header, address: e.target.value })}
                        placeholder={currentLang === 'en' ? 'e.g. Kashi / Ujjain / Your City' : currentLang === 'gu' ? 'દા.ત. કાશી / ઉજ્જૈન / તમારું શહેર' : 'उदा. काशी / उज्जैन / आपका नगर'}
                        className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-[#5C3A21] mb-1">
                          {currentLang === 'en' ? 'Sr. No.:' : currentLang === 'gu' ? 'ક્રમાંક (ક્ર.):' : 'क्रमांक (क्र.):'}
                        </label>
                        <input
                          type="text"
                          value={serialNo}
                          onChange={(e) => setSerialNo(e.target.value)}
                          className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#5C3A21] mb-1">
                          {currentLang === 'en' ? 'Date:' : currentLang === 'gu' ? 'તારીખ:' : 'दिनांक:'}
                        </label>
                        <input
                          type="text"
                          value={dateStr}
                          onChange={(e) => setDateStr(e.target.value)}
                          className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-[#2C0A0A]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#8C6239]/25 pt-3 space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[#7A1D1D] mb-1">
                          {currentLang === 'en'
                            ? '2. Yajman / Native Salutation:'
                            : currentLang === 'gu'
                            ? '૨. યજમાન સંબોધન (Salutation):'
                            : '२. यजमान / जातक का संबोधन (Salutation):'}
                        </label>
                        <input
                          type="text"
                          value={salutation}
                          onChange={(e) => setSalutation(e.target.value)}
                          placeholder={currentLang === 'en' ? 'e.g. Shri Yajman' : currentLang === 'gu' ? 'દા.ત. શ્રી યજમાન જી' : 'उदा. श्री यजमान जी'}
                          className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-3 py-1.5 text-sm font-bold text-[#162C6A]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#7A1D1D] mb-1 flex items-center justify-between">
                          <span>
                            {currentLang === 'en' ? 'Native Gotra (Triveni Gotra):' : currentLang === 'gu' ? 'જાતકનું ગોત્ર (ત્રિવેણી ગોત્ર):' : 'जातक का गोत्र (Triveni Gotra):'}
                          </span>
                          <span className="text-[10px] text-[#8C6239] font-normal">
                            {currentLang === 'en' ? 'Gem & metal calculation' : currentLang === 'gu' ? 'રત્ન અને ધાતુ નિર્ધારણ' : 'रत्न व धातु निर्धारण'}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setIsParchiGotraModalOpen(true)}
                          className="w-full bg-[#FAF2E4] hover:bg-[#EBDBC0] border border-[#8C6239]/40 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold text-[#162C6A] flex items-center justify-between transition text-left cursor-pointer"
                        >
                          <span className="truncate">
                            🪷 {getLocalizedGotra(GOTRA_LIST.find((g) => g.id === selectedGotra) || GOTRA_LIST[0], currentLang).name}
                          </span>
                          <span className="text-[10px] text-[#7A1D1D] underline ml-1 shrink-0">
                            {currentLang === 'en' ? 'Change ▾' : currentLang === 'gu' ? 'બદલો ▾' : 'बदलें ▾'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <label className="block font-bold text-[#7A1D1D]">
                      {currentLang === 'en'
                        ? '3. Edit Remedy Points (① to ⑥) or Add New:'
                        : currentLang === 'gu'
                        ? '૩. ઉપાય મુદ્દાઓ (① થી ⑥) સંપાદિત કરો અથવા નવો ઉમેરો:'
                        : '३. उपाय बिंदु (① से ⑥) संपादित करें या नया जोड़ें:'}
                    </label>
                    <div className="space-y-2">
                      {points.map((pt, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="text-base font-bold text-[#162C6A] w-6 shrink-0">
                            {CIRCLED_NUMS[i] || `${i + 1}.`}
                          </span>
                          <input
                            type="text"
                            value={pt}
                            onChange={(e) => {
                              const next = [...points];
                              next[i] = e.target.value;
                              setPoints(next);
                            }}
                            className="flex-1 bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#162C6A]"
                          />
                          {points.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setPoints(points.filter((_, idx) => idx !== i))}
                              className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                              title={currentLang === 'en' ? 'Remove' : currentLang === 'gu' ? 'દૂર કરો' : 'हटाएं'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPoints([...points, currentLang === 'en' ? 'Write new sattvic remedy here.' : currentLang === 'gu' ? 'નવો સાત્વિક ઉપાય અહીં લખો.' : 'नया सात्विक उपाय यहाँ लिखें।'])}
                        className="px-3 py-1.5 bg-[#F4E8D1] hover:bg-[#EBDCC0] text-[#7A1D1D] border border-[#8C6239]/40 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{currentLang === 'en' ? '+ Add New Point' : currentLang === 'gu' ? '+ નવો મુદ્દો ઉમેરો' : '+ नया बिंदु जोड़ें'}</span>
                      </button>
                    </div>

                    {/* Quick Add Presets */}
                    <div className="pt-2">
                      <p className="text-[11px] font-bold text-[#5C3A21] mb-1.5">
                        {currentLang === 'en'
                          ? 'Add Quick Classical Remedies (Click to add to slip):'
                          : currentLang === 'gu'
                          ? 'ઝડપી શાસ્ત્રીય ઉપાય ઉમેરો (ક્લિક કરતા જ પર્ચીમાં ઉમેરાશે):'
                          : 'त्वरित शास्त्रीय उपाय जोड़ें (क्लिक करते ही पर्ची में जुड़ेगा):'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {getQuickRemedyPresets(currentLang).map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              if (!points.includes(preset)) {
                                setPoints([...points, preset]);
                              }
                            }}
                            className="px-2 py-1 bg-[#FAF2E4] hover:bg-[#EBDCC0] border border-[#8C6239]/30 rounded text-[11px] text-[#3E2714] cursor-pointer transition"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Informative Guidance Banner */}
              <div
                onClick={() => setActiveTab('guide')}
                className="mx-auto max-w-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl p-3 flex items-center justify-between text-xs text-[#5C3A21] cursor-pointer hover:bg-amber-100/80 transition shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🌟</span>
                  <div>
                    <h5 className="font-bold text-[#7A1D1D] text-xs sm:text-sm">
                      {currentLang === 'en'
                        ? 'For Yajman: Why perform each remedy and what benefits will be gained?'
                        : currentLang === 'gu'
                        ? 'યજમાન માટે માર્ગદર્શન: દરેક ઉપાય શા માટે કરવો અને શું લાભ મળશે?'
                        : 'यजमान को समझाने हेतु: प्रत्येक उपाय क्यों करना है और क्या लाभ होगा?'}
                    </h5>
                    <p className="text-[11px] text-[#5C3A21]">
                      {currentLang === 'en'
                        ? 'Click here to view complete Vedic guidance, gemstone rules, charity effects & shanti procedures.'
                        : currentLang === 'gu'
                        ? 'સંપૂર્ણ શાસ્ત્રીય વિધિ, રત્ન ધારણ, દાન સામગ્રી અને શાંતિ વિધાન જોવા અહીં ક્લિક કરો.'
                        : `${points[0] || 'रत्न धारण'}, दान सामग्री का प्रभाव व ${parchiData.detectedDoshaYoga || 'ग्रह शान्ति'} की संपूर्ण शास्त्रीय विधि देखने के लिए यहाँ क्लिक करें।`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="px-2.5 py-1 bg-[#7A1D1D] text-[#FFD88A] rounded-lg text-xs font-bold shrink-0 flex items-center gap-1"
                >
                  <span>{currentLang === 'en' ? 'View Details' : currentLang === 'gu' ? 'વિસ્તૃત જુઓ' : 'विस्तृत देखें'}</span>
                  <BookOpen className="w-3 h-3" />
                </button>
              </div>

              {/* DYNAMIC ASTROLOGICAL CALCULATION RATIONALE BOX */}
              {parchiData.astrologicalCalculationSummary && (
                <div className="mx-auto max-w-2xl bg-[#FFFDF8] border border-[#B58738]/50 rounded-xl p-3.5 text-xs text-[#5C3A21] shadow-2xs space-y-2">
                  <div className="flex items-center justify-between border-b border-[#8C6239]/20 pb-2 flex-wrap gap-1">
                    <span className="font-bold text-[#7A1D1D] flex items-center gap-1.5 text-xs sm:text-sm">
                      <Sparkles className="w-4 h-4 text-[#B56A00]" />
                      <span>
                        {currentLang === 'en'
                          ? '🔬 Planetary Calculations & Astrological Rationale:'
                          : currentLang === 'gu'
                          ? '🔬 કુંડળી ગ્રહ ગણતરી અને જ્યોતિષીય નિર્ણય આધાર:'
                          : '🔬 कुण्डली ग्रह गणना एवं ज्योतिषीय निर्णय आधार:'}
                      </span>
                    </span>
                    <span className="text-[10.5px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {currentLang === 'en'
                        ? '✓ Calculated directly from planetary dignity, strength & house placements'
                        : currentLang === 'gu'
                        ? '✓ ગ્રહ સ્પષ્ટ, બળાબળ અને ભાવ સ્થિતિ પરથી પ્રત્યક્ષ ગણતરી'
                        : '✓ ग्रह स्पष्ट, बलाबल व भाव स्थिति से प्रत्यक्ष निष्पादित'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px] pt-1">
                    <div className="bg-[#FAF2E4]/80 p-2.5 rounded-lg border border-[#8C6239]/15">
                      <div className="text-[10px] font-bold text-[#8B1E1E] uppercase">
                        {currentLang === 'en'
                          ? '1. Ascendant Lord & Benefic Planets (For Gemstone)'
                          : currentLang === 'gu'
                          ? '૧. લગ્નેશ અને શુભ કારક ગ્રહો (રત્ન માટે)'
                          : '१. लग्नेश व शुभ कारक ग्रह (रत्न हेतु)'}
                      </div>
                      <div className="font-bold text-[#3A1F0A] mt-0.5">
                        {parchiData.astrologicalCalculationSummary.beneficPlanets.join(' • ') || (currentLang === 'en' ? 'Lagna Strong' : currentLang === 'gu' ? 'લગ્નેશ બળવાન' : 'लग्नेश बलवान')}
                      </div>
                      <p className="text-[10.5px] text-[#5C3A21] mt-1 leading-snug">
                        {parchiData.astrologicalCalculationSummary.reasons.gemstoneReason}
                      </p>
                    </div>

                    <div className="bg-[#FAF2E4]/80 p-2.5 rounded-lg border border-[#8C6239]/15">
                      <div className="text-[10px] font-bold text-[#8B1E1E] uppercase">
                        {currentLang === 'en'
                          ? '2. Afflicted & Obstructing Planets (For Fasting & Charity)'
                          : currentLang === 'gu'
                          ? '૨. બાધક અને પીડિત ગ્રહો (ઉપવાસ અને દાન માટે)'
                          : '२. बाधक व पीड़ित ग्रह (उपवास व दान हेतु)'}
                      </div>
                      <div className="font-bold text-[#3A1F0A] mt-0.5">
                        {parchiData.astrologicalCalculationSummary.afflictedPlanets.join(' • ') || (currentLang === 'en' ? 'Planetary status normal' : currentLang === 'gu' ? 'ગ્રહ સ્થિતિ સામાન્ય' : 'ग्रह स्थिति सामान्य')}
                      </div>
                      <p className="text-[10.5px] text-[#5C3A21] mt-1 leading-snug">
                        {parchiData.astrologicalCalculationSummary.reasons.upvasReason}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#7A1D1D] pt-1 border-t border-[#8C6239]/15 flex-wrap gap-2">
                    <span>
                      <strong>{currentLang === 'en' ? 'Dasha Influence: ' : currentLang === 'gu' ? 'દશા પ્રભાવ: ' : 'दशा प्रभाव: '}</strong> {parchiData.astrologicalCalculationSummary.dashaSummary}
                    </span>
                    <span>
                      <strong>{currentLang === 'en' ? 'Key Yoga/Dosha: ' : currentLang === 'gu' ? 'મુખ્ય યોગ/દોષ: ' : 'प्रमुख योग/दोष: '}</strong> {parchiData.astrologicalCalculationSummary.keyYogaOrDosha}
                    </span>
                    {parchiData.astrologicalCalculationSummary.combustPlanets.length > 0 && (
                      <span className="text-amber-800 font-bold">
                        {currentLang === 'en' ? 'Combust: ' : currentLang === 'gu' ? 'અસ્ત: ' : 'अस्त: '} {parchiData.astrologicalCalculationSummary.combustPlanets.join(', ')}
                      </span>
                    )}
                    {parchiData.astrologicalCalculationSummary.debilitatedPlanets.length > 0 && (
                      <span className="text-rose-800 font-bold">
                        {currentLang === 'en' ? 'Debilitated: ' : currentLang === 'gu' ? 'નીચ: ' : 'नीच: '} {parchiData.astrologicalCalculationSummary.debilitatedPlanets.join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* LIVE REALISTIC PRESCRIPTION PAD PREVIEW (Matches Classic Letterhead) */}
              <div className="mx-auto max-w-2xl bg-[#FFFDF9] border-2 border-[#8B1E1E] rounded-md shadow-xl p-4 sm:p-8 text-[#162C6A] relative overflow-hidden">
                {/* Top Letterhead Header */}
                <div className="grid grid-cols-3 items-start gap-2 pb-3 border-b-[3px] border-[#8B1E1E]">
                  {/* Top Left: Name, Degree, Title */}
                  <div className="text-left space-y-0.5">
                    {header.astrologerName?.trim() ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-lg sm:text-2xl font-bold text-[#8B1E1E] font-serif leading-tight">
                          {header.astrologerName}
                        </h2>
                        <button
                          type="button"
                          onClick={() => setIsEditAstrologerModalOpen(true)}
                          className="px-1.5 py-0.5 text-[10px] sm:text-xs font-sans font-semibold bg-[#8B1E1E]/10 hover:bg-[#8B1E1E]/20 text-[#8B1E1E] rounded cursor-pointer transition inline-flex items-center gap-1"
                          title={currentLang === 'en' ? 'Change name and title' : currentLang === 'gu' ? 'નામ અને પદવી બદલો' : 'नाम व पदवी बदलें'}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{currentLang === 'en' ? 'Change' : currentLang === 'gu' ? 'બદલો' : 'बदलें'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEditAstrologerModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#8B1E1E]/10 hover:bg-[#8B1E1E]/20 text-[#8B1E1E] border border-dashed border-[#8B1E1E]/50 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition group"
                        title={currentLang === 'en' ? 'Click here to write your or astrologer\'s name' : currentLang === 'gu' ? 'જ્યોતિષીનું નામ લખવા અહીં ક્લિક કરો' : 'यहाँ क्लिक कर अपना / ज्योतिषी का नाम लिखें'}
                      >
                        <Plus className="w-3.5 h-3.5 group-hover:scale-110 transition" />
                        <span>{currentLang === 'en' ? '+ Write Astrologer\'s Name' : currentLang === 'gu' ? '+ જ્યોતિષીનું નામ લખો' : '+ ज्योतिषी का नाम लिखें'}</span>
                      </button>
                    )}

                    {header.qualification?.trim() && (
                      <p className="text-xs sm:text-sm font-bold text-[#6E2020] font-serif">
                        {header.qualification}
                      </p>
                    )}
                    {header.designation?.trim() && (
                      <p className="text-xs sm:text-sm font-bold text-[#7A1C1C] font-serif">
                        {header.designation}
                      </p>
                    )}
                  </div>

                  {/* Top Center: Red Swastika */}
                  <div className="flex flex-col items-center justify-center pt-1">
                    <span className="text-3xl sm:text-4xl font-bold text-[#B81D1D] leading-none select-none">
                      卐
                    </span>
                  </div>

                  {/* Top Right: Mobile & Address */}
                  <div className="text-right space-y-1 pt-1">
                    <p className="text-xs sm:text-sm font-bold text-[#7A1C1C] font-serif">
                      Mo. {header.mobile?.trim() || '..............................'}
                    </p>
                    {header.address?.trim() ? (
                      <p className="text-xs sm:text-base font-bold text-[#6E2020] font-serif">
                        {header.address}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEditAstrologerModalOpen(true)}
                        className="text-[11px] text-[#8C6239] hover:underline cursor-pointer"
                      >
                        {currentLang === 'en' ? '+ Add Location/City' : currentLang === 'gu' ? '+ સ્થળ/શહેર ઉમેરો' : '+ स्थान/शहर जोड़ें'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-header: || श्री ||, क्र., दिनांक */}
                <div className="pt-2 pb-4">
                  <div className="text-center">
                    <span className="text-base sm:text-xl font-bold text-[#8B1E1E] font-serif">
                      || श्री ||
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-[#7A1C1C] font-serif mt-1">
                    <span>{currentLang === 'en' ? 'No. ' : currentLang === 'gu' ? 'ક્ર. ' : 'क्र. '}{serialNo}</span>
                    <span>
                      {currentLang === 'en' ? 'Date ' : currentLang === 'gu' ? 'તારીખ ' : 'दिनांक '}
                      <span className="border-b border-dotted border-[#8B1E1E] px-2 pb-0.5">
                        {dateStr}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Handwritten-style Blue Ink Body */}
                <div className="pt-3 pb-6 space-y-4 sm:space-y-5 font-serif">
                  {/* Client Salutation */}
                  <div className="text-lg sm:text-2xl font-bold text-[#162C6A] pl-1">
                    {salutation}
                  </div>

                  {/* Numbered Remedies List */}
                  <div className="space-y-3.5 sm:space-y-4 pl-2 sm:pl-4">
                    {points.map((pt, index) => {
                      const isVishnuRemedy = /विष्णु|सहस्रनाम|vishnu|sahasranama|વિષ્ણુ|સહસ્રનામ/i.test(pt);
                      return (
                        <div
                          key={index}
                          className="space-y-1.5 border-b border-amber-900/10 pb-2.5"
                        >
                          <div className="flex items-start gap-2.5 sm:gap-3.5 text-base sm:text-xl font-bold text-[#162C6A] leading-snug">
                            <span className="text-lg sm:text-2xl text-[#162C6A] shrink-0 select-none">
                              {CIRCLED_NUMS[index] || `(${index + 1})`}
                            </span>
                            <span className="flex-1">{pt}</span>
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                              {isVishnuRemedy && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isPlayingAudio) {
                                      stopUmaSpeech();
                                      setIsPlayingAudio(false);
                                    }
                                    onClose();
                                    if (onOpenVishnuSahasranama) {
                                      onOpenVishnuSahasranama();
                                    } else {
                                      window.dispatchEvent(
                                        new CustomEvent('navigate-to-tab', {
                                          detail: { tab: 'vishnu_sahasranama' },
                                        })
                                      );
                                    }
                                  }}
                                  className="text-[11px] font-sans font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-400 rounded-md px-2 py-0.5 flex items-center gap-1 cursor-pointer transition active:scale-95 shadow-2xs"
                                  title={currentLang === 'en' ? 'Open Sri Vishnu Sahasranama full text' : currentLang === 'gu' ? 'શ્રી વિષ્ણુ સહસ્રનામ સંપૂર્ણ પાઠ ખોલો' : 'श्रीविष्णुसहस्रनाम सम्पूर्ण पाठ खोलें'}
                                >
                                  <Sparkles className="w-3 h-3 text-amber-700" />
                                  <span>{currentLang === 'en' ? 'Open Text' : currentLang === 'gu' ? 'પાઠ ખોલો' : 'पाठ खोलें'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setHighlightedItemIndex(index);
                                  setActiveTab('guide');
                                }}
                                className="text-[11px] font-sans font-semibold text-[#8B1E1E] bg-[#FAF2E4] hover:bg-[#F4E8D1] border border-[#8B1E1E]/30 rounded px-2 py-0.5 flex items-center gap-1 cursor-pointer transition shrink-0"
                                title={currentLang === 'en' ? 'Learn the reason and benefits of this remedy' : currentLang === 'gu' ? 'આ ઉપાયનું કારણ અને લાભ જાણો' : 'इस उपाय का कारण और लाभ जानें'}
                              >
                                <Info className="w-3 h-3 text-[#B56A00]" />
                                <span className="text-[10px] font-semibold">
                                  {currentLang === 'en' ? 'Why & Benefits' : currentLang === 'gu' ? 'કારણ અને લાભ' : 'कारण व लाभ'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Right Sign-off: || शुभम् || */}
                  <div className="pt-6 pr-4 text-right">
                    <span className="text-lg sm:text-2xl font-bold text-[#162C6A] font-serif">
                      || शुभम् ||
                    </span>
                  </div>
                </div>

                {/* Subtle Footer Tag */}
                {activeKundali && (
                  <div className="pt-2 border-t border-[#8B1E1E]/20 flex items-center justify-between text-[11px] text-[#7A1C1C]/80 font-serif">
                    <span>
                      {currentLang === 'en' ? 'Horoscope Basis: ' : currentLang === 'gu' ? 'કુંડળી આધાર: ' : 'कुण्डली आधार: '}
                      {trRashi(activeKundali.lagnaRashi, currentLang)} {currentLang === 'en' ? 'Ascendant' : currentLang === 'gu' ? 'લગ્ન' : 'लग्न'} • {trRashi(activeKundali.moonRashi, currentLang)} {currentLang === 'en' ? 'Sign' : currentLang === 'gu' ? 'રાશિ' : 'राशि'} • {trVedic(activeKundali.nakshatra, currentLang)}
                    </span>
                    <span>{currentLang === 'en' ? 'Dasha: ' : currentLang === 'gu' ? 'દશા: ' : 'दशा: '}{trPlanet(activeKundali.mahadasha, currentLang)}–{trPlanet(activeKundali.antardasha, currentLang)}</span>
                  </div>
                )}
              </div>

              {/* Bottom Quick Switcher Card */}
              <div className="text-center pt-2 flex items-center justify-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab('guide')}
                  className="px-4 py-2 bg-[#FFFDF8] hover:bg-[#FAF2E4] text-[#7A1D1D] border-2 border-[#8C6239]/50 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition shadow-sm"
                >
                  <BookOpen className="w-4 h-4 text-[#B56A00]" />
                  <span>
                    {currentLang === 'en'
                      ? '📖 View Detailed Yajman Guide for all remedies'
                      : currentLang === 'gu'
                      ? '📖 સમગ્ર પર્ચીનું યજમાન માર્ગદર્શન જુઓ'
                      : '📖 सम्पूर्ण पर्ची का यजमान विस्तृत मार्गदर्शन देखें'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isPlayingAudio) {
                      stopUmaSpeech();
                      setIsPlayingAudio(false);
                    }
                    onClose();
                    if (onOpenVishnuSahasranama) {
                      onOpenVishnuSahasranama();
                    } else {
                      window.dispatchEvent(
                        new CustomEvent('navigate-to-tab', {
                          detail: { tab: 'vishnu_sahasranama' },
                        })
                      );
                    }
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 hover:from-amber-700 hover:to-amber-900 text-[#FFF9E6] border-2 border-amber-500/60 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition shadow-sm active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    {currentLang === 'en'
                      ? '🙏 Open Sri Vishnu Sahasranama Full Text'
                      : currentLang === 'gu'
                      ? '🙏 શ્રી વિષ્ણુ સહસ્રનામ સંપૂર્ણ પાઠ ખોલો'
                      : '🙏 श्रीविष्णुसहस्रनाम सम्पूर्ण पाठ खोलें'}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* TAB 2: DETAILED WHY & BENEFITS GUIDE FOR YAJMAN */}
          {activeTab === 'guide' && (
            <div className="space-y-4 max-w-3xl mx-auto">
              {/* Identity Banner */}
              <div className="bg-[#FFFDF8] border-2 border-[#B58738] rounded-xl p-4 shadow-sm space-y-2 text-[#3E2714]">
                <div className="flex items-center justify-between border-b border-[#8C6239]/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-[#7A1D1D] text-[#FFD88A] flex items-center justify-center font-bold text-sm">
                      卐
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm sm:text-base text-[#7A1D1D]">
                          {header.astrologerName?.trim() || (currentLang === 'en' ? 'Vedic Astrology Consultation' : currentLang === 'gu' ? 'વૈદિક જ્યોતિષ પરામર્શ' : 'वैदिक ज्योतिष परामर्श')} — {currentLang === 'en' ? 'Detailed Remedy Guide' : currentLang === 'gu' ? 'વિસ્તૃત ઉપાય માર્ગદર્શન' : 'उपाय पर्ची विस्तृत मार्गदर्शन'}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsEditAstrologerModalOpen(true)}
                          className="px-2 py-0.5 bg-[#FAF2E4] hover:bg-[#EBDCC0] border border-[#8C6239]/40 rounded text-[11px] text-[#7A1D1D] font-bold cursor-pointer inline-flex items-center gap-1"
                          title={currentLang === 'en' ? 'Change astrologer name and title' : currentLang === 'gu' ? 'જ્યોતિષીનું નામ અને પદવી બદલો' : 'ज्योतिषी का नाम व पदवी बदलें'}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{currentLang === 'en' ? 'Change Name' : currentLang === 'gu' ? 'નામ બદલો' : 'नाम बदलें'}</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-[#7A1C1C]">
                        {[header.qualification?.trim(), header.designation?.trim(), header.address?.trim()].filter(Boolean).join(' • ') || (currentLang === 'en' ? 'Classical Guidance & Remedy Details' : currentLang === 'gu' ? 'શાસ્ત્રીય માર્ગદર્શન અને ઉપાય વિગતો' : 'शास्त्रीय मार्गदर्शन एवं उपाय विवरण')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('parchi')}
                    className="px-2.5 py-1 text-xs bg-[#FAF2E4] hover:bg-[#EBDCC0] border border-[#8C6239]/40 rounded-lg text-[#7A1D1D] font-bold cursor-pointer"
                  >
                    {currentLang === 'en' ? '📜 View Slip' : currentLang === 'gu' ? '📜 પર્ચી જુઓ' : '📜 पर्ची देखें'}
                  </button>
                </div>

                <div className="text-xs space-y-1">
                  <p>
                    <strong>{currentLang === 'en' ? 'Yajman:' : currentLang === 'gu' ? 'યજમાન:' : 'यजमान:'}</strong> <span className="text-[#162C6A] font-bold">{salutation}</span> | <strong>{currentLang === 'en' ? 'Sr. No.:' : currentLang === 'gu' ? 'ક્ર.:' : 'क्र.:'}</strong> {serialNo} | <strong>{currentLang === 'en' ? 'Date:' : currentLang === 'gu' ? 'તારીખ:' : 'दिनांक:'}</strong> {dateStr}
                  </p>
                  <p className="text-[#5C3A21]">
                    <strong>{currentLang === 'en' ? 'Horoscope Basis: ' : currentLang === 'gu' ? 'કુંડળી આધાર: ' : 'कुण्डली आधार: '}</strong> {activeKundali ? `${trRashi(activeKundali.lagnaRashi, currentLang)} ${currentLang === 'en' ? 'Ascendant' : currentLang === 'gu' ? 'લગ્ન' : 'लग्न'} • ${trRashi(activeKundali.moonRashi, currentLang)} ${currentLang === 'en' ? 'Sign' : currentLang === 'gu' ? 'રાશિ' : 'राशि'} • ${trVedic(activeKundali.nakshatra, currentLang)} • ${trPlanet(activeKundali.mahadasha, currentLang)} ${currentLang === 'en' ? 'Mahadasha' : currentLang === 'gu' ? 'મહાદશા' : 'महादशा'}` : (currentLang === 'en' ? 'Prashna Ascendant Basis' : currentLang === 'gu' ? 'તાત્કાલિક પ્રશ્ન લગ્ન આધાર' : 'तात्कालिक प्रश्न लग्न आधार')}
                  </p>
                  <p className="text-[11px] text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200">
                    💡 <strong>{currentLang === 'en' ? 'Classical Instructions for Yajman:' : currentLang === 'gu' ? 'યજમાન માટે શાસ્ત્રીય નિર્દેશ:' : 'यजमान के लिए शास्त्रीय निर्देश:'}</strong> {currentLang === 'en' ? 'Below are the authentic astrological reasons (why perform this remedy), direct benefits, and procedure rules for each remedy prescribed on your slip.' : currentLang === 'gu' ? 'નીચે તમારી પર્ચીમાં લખેલ દરેક ઉપાયનું વાસ્તવિક જ્યોતિષીય કારણ (આ ઉપાય શા માટે કરવો), મળતા પ્રત્યક્ષ લાભ અને વિધિ નિયમો આપેલા છે.' : 'नीचे आपकी पर्ची में लिखे प्रत्येक उपाय का वास्तविक ज्योतिषीय कारण (यह उपाय क्यों करना है), मिलने वाले प्रत्यक्ष लाभ, एवं धारण/दान/पूजा की प्रामाणिक शास्त्रीय विधि दी गई है।'}
                  </p>
                </div>
              </div>

              {/* SPECIAL HIGHLIGHT CARD: AUTHENTIC SHANTI DEEP DIVE (Calculated for native's actual chart) */}
              {currentShantiDeep && (
                <div className="bg-gradient-to-br from-[#FFF9F0] via-[#FFF3E0] to-[#FFE8CC] border-2 border-amber-600 rounded-2xl p-4 sm:p-5 shadow-md space-y-3.5">
                  <div className="flex items-start justify-between gap-2 border-b border-amber-400/40 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">🔱</span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-base sm:text-lg text-[#7A1D1D]">
                            {currentShantiDeep.doshName}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              currentShantiDeep.severity === 'अत्यधिक तीव्र'
                                ? 'bg-rose-700 text-white animate-pulse'
                                : currentShantiDeep.severity === 'तीव्र'
                                ? 'bg-amber-700 text-white'
                                : currentShantiDeep.severity === 'सौम्य / अनुकूल'
                                ? 'bg-indigo-700 text-white'
                                : 'bg-emerald-700 text-white'
                            }`}
                          >
                            {currentLang === 'en' ? 'Status: ' : currentLang === 'gu' ? 'સ્થિતિ: ' : 'स्थिति: '}{currentShantiDeep.severity === 'अत्यधिक तीव्र' ? (currentLang === 'en' ? 'Highly Critical' : currentLang === 'gu' ? 'અત્યંત તીવ્ર' : 'अत्यधिक तीव्र') : currentShantiDeep.severity === 'तीव्र' ? (currentLang === 'en' ? 'Critical' : currentLang === 'gu' ? 'તીવ્ર' : 'तीव्र') : currentShantiDeep.severity === 'सौम्य / अनुकूल' ? (currentLang === 'en' ? 'Mild / Favorable' : currentLang === 'gu' ? 'સૌમ્ય / અનુકૂળ' : 'सौम्य / अनुकूल') : (currentLang === 'en' ? 'Normal' : currentLang === 'gu' ? 'સામાન્ય' : 'सामान्य')}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C3A21] font-semibold mt-0.5">
                          {currentShantiDeep.houseName ? `${currentShantiDeep.houseName}${currentShantiDeep.rashi ? ` (${currentShantiDeep.rashi} ${currentLang === 'en' ? 'Sign' : currentLang === 'gu' ? 'રાશિ' : 'राशि'})` : ''} • ` : ''}
                          {currentShantiDeep.severityDesc}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Why this Shanti is needed */}
                  <div className="bg-white/80 rounded-xl p-3 border border-amber-300 text-xs sm:text-sm text-[#3E2714] space-y-1.5 shadow-2xs">
                    <h5 className="font-bold text-[#7A1D1D] flex items-center gap-1.5 text-xs sm:text-sm">
                      <span>{currentLang === 'en' ? '❓ Why is this Shanti Ritual necessary? (Astrological Reason):' : currentLang === 'gu' ? '❓ આ શાંતિ અનુષ્ઠાન શા માટે જરૂરી છે? (જ્યોતિષીય કારણ):' : '❓ यह शान्ति अनुष्ठान क्यों आवश्यक है? (ज्योतिषीय कारण):'}</span>
                    </h5>
                    <p className="leading-relaxed whitespace-pre-line text-[#4A2610]">
                      {currentShantiDeep.whyReason}
                    </p>
                  </div>

                  {/* What Benefits will occur */}
                  <div className="bg-white/80 rounded-xl p-3 border border-amber-300 text-xs sm:text-sm text-[#3E2714] space-y-2 shadow-2xs">
                    <h5 className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs sm:text-sm">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>{currentLang === 'en' ? '🌟 What direct benefits will this Shanti Ritual provide?' : currentLang === 'gu' ? '🌟 આ શાંતિ અનુષ્ઠાનથી શું-શું પ્રત્યક્ષ લાભ થશે?' : '🌟 इस शान्ति अनुष्ठान से क्या-क्या प्रत्यक्ष लाभ होंगे?'}</span>
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {currentShantiDeep.whatBenefits.map((b, bIdx) => (
                        <div key={bIdx} className="flex items-start gap-1.5 bg-emerald-50/70 p-2 rounded-lg border border-emerald-200">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span className="text-[#2C0A0A] font-semibold">{b}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 6-Step Vedic Shanti Vidhi */}
                  <div className="bg-white/90 rounded-xl p-3 sm:p-4 border-2 border-amber-500/60 text-xs space-y-2.5 shadow-2xs">
                    <h5 className="font-bold text-[#7A1D1D] flex items-center gap-1.5 text-xs sm:text-sm border-b border-amber-200 pb-1">
                      <Flame className="w-4 h-4 text-orange-600" />
                      <span>{currentLang === 'en' ? '📿 Authentic 6-Step Vedic Shanti Procedure:' : currentLang === 'gu' ? '📿 પ્રામાણિક ૬-ચરણીય વૈદિક શાંતિ વિધાન:' : '📿 प्रामाणिक ६-चरणीय वैदिक शान्ति विधान:'}</span>
                    </h5>
                    <div className="space-y-2">
                      {currentShantiDeep.sixStepVidhi.map((step) => (
                        <div key={step.stepNo} className="bg-amber-50/70 p-2.5 rounded-lg border border-amber-200 flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-[#7A1D1D] text-[#FFD88A] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            {step.stepNo}
                          </span>
                          <div className="space-y-0.5">
                            <strong className="text-[#7A1D1D] text-xs sm:text-sm">{step.stepName}</strong>
                            <p className="text-[11px] sm:text-xs text-[#4A2610] leading-relaxed">
                              {step.stepVidhi}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Kaliyuga Mantra Counts Table */}
                  <div className="bg-white/90 rounded-xl p-3 border border-amber-300 text-xs space-y-2 shadow-2xs">
                    <h5 className="font-bold text-[#7A1D1D] text-xs flex items-center gap-1">
                      <span>{currentLang === 'en' ? '📜 Kaliyuga 4x Classical Japa Count Table (As per Nirnayasindhu):' : currentLang === 'gu' ? '📜 કલિયુગ ચતુર્ગુણ શાસ્ત્રીય જપ સંખ્યા કોષ્ટક (નિર્ણયસિંધુ મુજબ):' : '📜 कलियुग चतुर्गुण शास्त्रीय जप संख्या तालिका (निर्णयसिंधु अनुसार):'}</span>
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {currentShantiDeep.recommendedJapa.map((rj, rjIdx) => (
                        <div key={rjIdx} className="bg-[#FAF2E4] p-2 rounded-lg border border-[#8C6239]/30">
                          <div className="flex items-center justify-between font-bold text-[#7A1D1D]">
                            <span>{rj.planet}</span>
                            <span className="text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded text-[10px]">
                              {rj.count}
                            </span>
                          </div>
                          <p data-no-translate="true" className="text-[11px] font-mono text-[#162C6A] mt-1 break-all">
                            {rj.mantra}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Numbered Detailed Cards for Each Remedy Point on the Slip */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-xs sm:text-sm font-bold text-[#7A1D1D] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#B56A00]" />
                    <span>{currentLang === 'en' ? 'Individual Analysis & Benefits for Each Remedy:' : currentLang === 'gu' ? 'પર્ચીના દરેક ઉપાયનું વિશ્લેષણ અને લાભ:' : 'पर्ची के प्रत्येक उपाय का पृथक विश्लेषण एवं लाभ:'}</span>
                  </h4>
                  <span className="text-[11px] text-[#5C3A21]">{currentLang === 'en' ? `Total ${currentDetailedItems.length} remedies` : currentLang === 'gu' ? `કુલ ${currentDetailedItems.length} ઉપાય` : `कुल ${currentDetailedItems.length} उपाय`}</span>
                </div>

                {currentDetailedItems.map((item, idx) => {
                  const isExpanded = expandedCardIndices.includes(idx);
                  const isHighlighted = highlightedItemIndex === idx;

                  return (
                    <div
                      key={idx}
                      id={`guide-item-${idx}`}
                      className={`bg-[#FFFDF8] rounded-xl border-2 transition-all shadow-xs overflow-hidden ${
                        isHighlighted
                          ? 'border-[#7A1D1D] ring-2 ring-[#7A1D1D]/30 shadow-md'
                          : 'border-[#8C6239]/35 hover:border-[#8C6239]/60'
                      }`}
                    >
                      {/* Card Header Accordion */}
                      <div
                        onClick={() => toggleCardExpansion(idx)}
                        className="p-3 sm:p-3.5 bg-gradient-to-r from-[#FAF2E4] to-[#F4E8D1] flex items-center justify-between cursor-pointer select-none border-b border-[#8C6239]/20"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-base sm:text-lg font-bold text-[#7A1D1D] w-6 shrink-0">
                            {item.bullet}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="font-bold text-xs sm:text-sm text-[#162C6A]">
                                {item.title}
                              </h5>
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-[#FFFDF8] text-[#7A1D1D] border border-[#8C6239]/30 rounded-full">
                                {item.categoryLabel}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#7A1D1D] font-semibold">
                            {isExpanded ? (currentLang === 'en' ? 'Collapse' : currentLang === 'gu' ? 'સંક્ષિપ્ત કરો' : 'संक्षिप्त करें') : (currentLang === 'en' ? 'View Details' : currentLang === 'gu' ? 'વિગતો જુઓ' : 'विस्तार देखें')}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[#7A1D1D]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#7A1D1D]" />
                          )}
                        </div>
                      </div>

                      {/* Card Body */}
                      {isExpanded && (
                        <div className="p-3 sm:p-4 space-y-3 text-xs sm:text-sm text-[#3E2714] bg-[#FFFDF8]">
                          {/* 1. Why Reason */}
                          <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 space-y-1">
                            <h6 className="font-bold text-[#7A1D1D] flex items-center gap-1.5 text-xs">
                              <span>{currentLang === 'en' ? '❓ Why perform this remedy? (Astrological & Scriptural Reason):' : currentLang === 'gu' ? '❓ આ ઉપાય શા માટે કરવો? (શાસ્ત્રીય અને કુંડળી કારણ):' : '❓ यह उपाय क्यों करें? (शास्त्रीय व कुण्डली कारण):'}</span>
                            </h6>
                            <p className="text-xs sm:text-sm text-[#4A2610] leading-relaxed whitespace-pre-line">
                              {item.whyReason}
                            </p>
                          </div>

                          {/* 2. What Benefits */}
                          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-1.5">
                            <h6 className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs">
                              <ShieldCheck className="w-4 h-4 text-emerald-700" />
                              <span>{currentLang === 'en' ? '🌟 What direct benefits will this remedy provide?' : currentLang === 'gu' ? '🌟 આ ઉપાયથી શું-શું પ્રત્યક્ષ લાભ થશે?' : '🌟 इस उपाय से क्या-क्या प्रत्यक्ष लाभ होंगे?'}</span>
                            </h6>
                            <div className="space-y-1 pl-1">
                              {item.benefits.map((b, bIdx) => (
                                <div key={bIdx} className="flex items-start gap-1.5 text-xs">
                                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                                  <span className="text-[#2C0A0A] font-semibold">{b}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* 3. Authentic Vidhi */}
                          <div className="bg-[#FAF2E4]/80 border border-[#8C6239]/30 rounded-xl p-3 space-y-1 text-xs">
                            <h6 className="font-bold text-[#7A1D1D] flex items-center gap-1.5">
                              <span>{currentLang === 'en' ? '📿 Authentic Classical Procedure & Rules:' : currentLang === 'gu' ? '📿 પ્રામાણિક શાસ્ત્રીય વિધિ અને નિયમો:' : '📿 प्रामाणिक शास्त्रीय विधि एवं नियम:'}</span>
                            </h6>
                            <p className="text-xs text-[#3E2714] leading-relaxed whitespace-pre-line">
                              {item.vidhi}
                            </p>

                            {item.samagri && (
                              <p className="pt-1.5 text-[11px] text-[#5C3A21]">
                                <strong>{currentLang === 'en' ? 'Materials: ' : currentLang === 'gu' ? 'સામગ્રી: ' : 'सामग्री: '}</strong> {item.samagri}
                              </p>
                            )}
                            {item.precautions && (
                              <p className="text-[11px] text-amber-900 bg-amber-100/60 p-1.5 rounded mt-1 border border-amber-200">
                                <strong>{currentLang === 'en' ? '⚠️ Special Precaution: ' : currentLang === 'gu' ? '⚠️ વિશેષ સાવધાની: ' : '⚠️ विशेष सावधानी: '}</strong> {item.precautions}
                              </p>
                            )}

                            {/विष्णु|सहस्रनाम|vishnu|sahasranama|વિષ્ણુ|સહસ્રનામ/i.test(`${item.title} ${item.vidhi} ${item.whyReason}`) && (
                              <div className="mt-3 p-3 bg-gradient-to-r from-amber-100 via-orange-50 to-amber-100 rounded-xl border border-amber-300 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                                <div className="flex items-center gap-2 text-xs text-[#7A1D1D] font-bold">
                                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                                  <span>{currentLang === 'en' ? 'Sri Vishnu Sahasranama Stotram (Purvapithika, Dhyanam, 108 Shlokas, 1000 Divine Names & Phalasruti)' : currentLang === 'gu' ? 'શ્રીવિષ્ણુસહસ્રનામ સ્તોત્રમ્ (પૂર્વપીઠિકા, ધ્યાનમ્, ૧૦૮ મૂળ શ્લોક, ૧૦૦૦ દિવ્ય નામ અને ફળશ્રુતિ)' : 'श्रीविष्णुसहस्रनाम स्तोत्रम् (पूर्वपीठिका, ध्यानम्, १०८ मूल श्लोक, १००० दिव्य नाम व फलश्रुति)'}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isPlayingAudio) {
                                      stopUmaSpeech();
                                      setIsPlayingAudio(false);
                                    }
                                    onClose();
                                    if (onOpenVishnuSahasranama) {
                                      onOpenVishnuSahasranama();
                                    } else {
                                      window.dispatchEvent(
                                        new CustomEvent('navigate-to-tab', {
                                          detail: { tab: 'vishnu_sahasranama' },
                                        })
                                      );
                                    }
                                  }}
                                  className="px-3.5 py-1.5 bg-[#7A1D1D] hover:bg-[#5C1414] text-[#FFD88A] rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-xs active:scale-95"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>{currentLang === 'en' ? '📖 Open Full Recitation' : currentLang === 'gu' ? '📖 સંપૂર્ણ પાઠ અને શ્રવણ ખોલો' : '📖 संपूर्ण पाठ व श्रवण खोलें'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons in Guide */}
              <div className="bg-[#FAF2E4] p-3 rounded-xl border border-[#8C6239]/40 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleShareWhatsAppGuide}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-md cursor-pointer transition"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{currentLang === 'en' ? '📲 Send Detailed Guide to Yajman on WhatsApp' : currentLang === 'gu' ? '📲 યજમાનને WhatsApp પર મોકલો' : '📲 यजमान को WhatsApp पर विस्तृत विवरण भेजें'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDetailedGuide}
                    className="px-3 py-2 bg-[#FFFDF8] hover:bg-[#EBDCC0] text-[#5C3A21] border border-[#8C6239]/40 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    {copiedGuide ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedGuide ? (currentLang === 'en' ? 'Copied!' : currentLang === 'gu' ? 'કૉપી થયું!' : 'कॉपी हुआ!') : (currentLang === 'en' ? 'Copy Guide' : currentLang === 'gu' ? 'કૉપી કરો' : 'कॉपी करें')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('parchi')}
                    className="px-3.5 py-2 bg-[#7A1D1D] hover:bg-[#5C1414] text-[#FFD88A] rounded-xl text-xs font-bold cursor-pointer transition shadow-2xs"
                  >
                    {currentLang === 'en' ? '📜 Back to Slip' : currentLang === 'gu' ? '📜 પાછા પર્ચી પર' : '📜 वापस पर्ची देखें'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls - Cleanly docked at bottom so buttons are always accessible */}
        <div className={`shrink-0 z-20 ${isZenMode ? 'hidden' : 'block'}`}>
          <div className="bg-[#F4E8D1] px-4 py-3 border-t-2 border-[#8C6239]/40 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySlip}
                className="px-3 py-2 bg-[#FFFDF8] hover:bg-[#EBDCC0] text-[#5C3A21] border border-[#8C6239]/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span className="text-emerald-800">{currentLang === 'en' ? 'Copied!' : currentLang === 'gu' ? 'કૉપી થયું!' : 'कॉपी हो गया!'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#7A1D1D]" />
                    <span>{currentLang === 'en' ? 'Copy Slip Text' : currentLang === 'gu' ? 'પર્ચી ટેક્સ્ટ કૉપી' : 'पर्ची टेक्स्ट कॉपी'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'parchi') {
                    setActiveTab('guide');
                  } else {
                    setActiveTab('parchi');
                  }
                }}
                className="px-3 py-2 bg-[#FFFDF8] hover:bg-[#EBDCC0] text-[#7A1D1D] border border-[#8C6239]/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition active:scale-95"
              >
                <BookOpen className="w-4 h-4 text-[#B56A00]" />
                <span>
                  {activeTab === 'parchi'
                    ? (currentLang === 'en' ? '📖 Yajman Guide' : currentLang === 'gu' ? '📖 યજમાન માર્ગદર્શન' : '📖 यजमान विस्तृत मार्गदर्शन')
                    : (currentLang === 'en' ? '📜 Traditional Slip' : currentLang === 'gu' ? '📜 પારંપરિક પર્ચી' : '📜 पारंपरिक पर्ची')}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadImage}
                disabled={isDownloading}
                className="px-4 py-2 bg-gradient-to-r from-[#7A1D1D] to-[#5C1414] hover:from-[#5C1414] hover:to-[#3E0A0A] text-[#FFD88A] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition disabled:opacity-50 active:scale-95"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FFD88A]" />
                    <span>{currentLang === 'en' ? 'Generating Slip...' : currentLang === 'gu' ? 'પર્ચી બની રહી છે...' : 'पर्ची बन रही है...'}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{currentLang === 'en' ? '📥 Download HD Slip (PNG)' : currentLang === 'gu' ? '📥 HD પર્ચી ડાઉનલોડ (PNG)' : '📥 HD पर्ची डाउनलोड (PNG)'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShareWhatsApp}
                disabled={isDownloading}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition disabled:opacity-50 active:scale-95"
              >
                <Share2 className="w-4 h-4" />
                <span>{currentLang === 'en' ? '📲 WhatsApp Slip' : currentLang === 'gu' ? '📲 WhatsApp પર્ચી' : '📲 WhatsApp पर्ची'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* In Zen / Fullscreen mode, subtle exit button at top right */}
        {isZenMode && (
          <button
            type="button"
            onClick={() => setIsZenMode(false)}
            className="absolute top-3 right-3 z-50 p-2 rounded-full bg-black/75 text-white shadow-xl hover:bg-black cursor-pointer transition"
            title={currentLang === 'en' ? 'Return to Normal Mode' : currentLang === 'gu' ? 'સામાન્ય મોડમાં પાછા જાઓ' : 'सामान्य मोड में वापस लौटें'}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* HD PNG Download & Save Preview Modal (100% Reliable for Android, Mobile WebViews, iOS & PC) */}
      {previewModalOpen && generatedImageUrl && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-[#FAF2E4] border-2 border-[#8C6239] rounded-2xl w-full max-w-lg max-h-[95dvh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#6A1717] to-[#4A0E0E] text-[#FFF4DE] px-4 py-3 flex items-center justify-between border-b border-[#8C6239]">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎉</span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#FFD88A]">
                    {currentLang === 'en'
                      ? 'Your HD Remedy Slip is Ready!'
                      : currentLang === 'gu'
                      ? 'તમારી HD ઉપાય પર્ચી તૈયાર છે!'
                      : 'आपकी HD उपाय पर्ची तैयार है!'}
                  </h3>
                  <p className="text-[11px] text-[#F3E2C4]/80">
                    {currentLang === 'en'
                      ? 'Traditional Letterhead Format (1080×1360 HD PNG)'
                      : currentLang === 'gu'
                      ? 'પારંપરિક લેટરહેડ ફોર્મેટ (1080×1360 HD PNG)'
                      : 'पारंपरिक लेटरहेड प्रारूप (1080×1360 HD PNG)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-black/20 hover:bg-black/40 text-amber-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile Helpful Hint & Image View */}
            <div className="p-3 sm:p-4 overflow-y-auto flex-1 flex flex-col items-center select-auto">
              {/* Status or instruction banner */}
              {downloadSuccess ? (
                <div className="w-full bg-emerald-50 border border-emerald-400 rounded-xl p-2.5 mb-3 text-xs text-emerald-900 flex items-center gap-2 shadow-xs animate-in fade-in">
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <strong>{currentLang === 'en' ? 'Download started!' : currentLang === 'gu' ? 'ડાઉનલોડ શરૂ થયું છે!' : 'डाउनलोड प्रारंभ हो गया है!'}</strong>{' '}
                    {currentLang === 'en'
                      ? "Check your phone's 'Downloads' folder or notification bar."
                      : currentLang === 'gu'
                      ? "તમારા ફોનના 'Downloads' ફોલ્ડર અથવા નોટિફિકેશન બારમાં જુઓ."
                      : "अपने फोन के 'Downloads' फोल्डर या नोटिफिकेशन बार में देखें।"}
                  </div>
                </div>
              ) : (
                <div className="w-full bg-amber-50/95 border border-amber-300 rounded-xl p-2.5 mb-3 text-xs text-[#5C3A21] space-y-1 shadow-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#7A1D1D]">
                    <span>📱</span>
                    <span>
                      {currentLang === 'en'
                        ? 'Easy Options to Save on Mobile:'
                        : currentLang === 'gu'
                        ? 'મોબાઈલમાં સેવ કરવાના સરળ વિકલ્પો:'
                        : 'मोबाइल में सहेजने के आसान विकल्प:'}
                    </span>
                  </div>
                  <ul className="text-[11px] space-y-0.5 pl-5 list-disc text-[#4A2610]">
                    <li>
                      <strong>{currentLang === 'en' ? 'Option 1:' : currentLang === 'gu' ? 'વિકલ્પ ૧:' : 'विकल्प १:'}</strong>{' '}
                      {currentLang === 'en'
                        ? "Tap '📥 Save to Phone' below."
                        : currentLang === 'gu'
                        ? "નીચે '📥 ફોનમાં સેવ કરો' બટન દબાવો."
                        : "नीचे '📥 फोन में सेव करें' बटन दबाएं।"}
                    </li>
                    <li>
                      <strong>{currentLang === 'en' ? 'Option 2:' : currentLang === 'gu' ? 'વિકલ્પ ૨:' : 'विकल्प २:'}</strong>{' '}
                      {currentLang === 'en'
                        ? "Tap '📲 Gallery / Share' to send directly to WhatsApp or Photos."
                        : currentLang === 'gu'
                        ? "'📲 ગેલેરી / શેર' દબાવી સીધા WhatsApp અથવા Photosમાં સેવ કરો."
                        : "'📲 गैलरी / शेयर' दबाकर सीधे WhatsApp या Photos में सहेजें।"}
                    </li>
                    <li>
                      <strong>{currentLang === 'en' ? 'Option 3:' : currentLang === 'gu' ? 'વિકલ્પ ૩:' : 'विकल्प ३:'}</strong>{' '}
                      {currentLang === 'en' ? (
                        <>
                          <strong>Long-press for 2 seconds</strong> on the slip below and choose <strong>'Download image'</strong>.
                        </>
                      ) : currentLang === 'gu' ? (
                        <>
                          નીચે દેખાતી પર્ચી પર <strong>૨ સેકન્ડ દબાવી રાખો (Long-press)</strong> અને <strong>'Download image'</strong> પસંદ કરો.
                        </>
                      ) : (
                        <>
                          नीचे दिख रही पर्ची पर <strong>२ सेकंड उंगली दबाकर रखें (Long-press)</strong> और <strong>'Download image' (छवि डाउनलोड करें)</strong> चुनें।
                        </>
                      )}
                    </li>
                  </ul>
                </div>
              )}

              {/* HD Image Preview with Full Touch & Long-press Support */}
              <div
                className="relative border-2 border-[#8C6239]/50 rounded-xl overflow-hidden shadow-lg max-h-[50vh] flex items-center justify-center bg-[#FAF6EE] select-auto"
                style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
              >
                <img
                  src={generatedImageUrl}
                  alt={currentLang === 'en' ? 'Vedic Remedy Slip' : currentLang === 'gu' ? 'જ્યોતિષીય ઉપાય પર્ચી' : 'ज्योतिषीय उपाय पर्ची'}
                  draggable={true}
                  className="w-auto h-auto max-h-[50vh] max-w-full object-contain cursor-pointer select-auto"
                  style={{
                    WebkitTouchCallout: 'default',
                    WebkitUserSelect: 'auto',
                    userSelect: 'auto',
                    touchAction: 'auto',
                    pointerEvents: 'auto',
                  }}
                  title={currentLang === 'en' ? 'Long-press to save image' : currentLang === 'gu' ? 'લાંબુ દબાવી (Long-press) છબી સેવ કરો' : 'लंबा दबाकर (Long-press) छवि सहेजें'}
                />
              </div>

              <p className="text-[10px] text-[#7A1D1D]/75 mt-2 text-center">
                {currentLang === 'en'
                  ? '💡 Long-press on the slip to save it directly to your phone.'
                  : currentLang === 'gu'
                  ? '💡 પર્ચી પર લાંબુ દબાવી (Long-press) સીધા તમારા ફોનમાં સેવ કરી શકો છો.'
                  : '💡 पर्ची पर लंबा दबाकर (Long-press) सीधे अपने फोन में सेव कर सकते हैं।'}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="bg-[#F4E8D1] px-3 sm:px-4 py-3 border-t border-[#8C6239]/30 flex items-center justify-between gap-2 flex-wrap">
              {/* Button 1: Native Phone Download */}
              <button
                type="button"
                onClick={() => {
                  const safeSal = (salutation || 'Yajaman')
                    .replace(/[^a-zA-Z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '_')
                    .substring(0, 25);
                  triggerNativeDownload(generatedImageUrl, `Upay_Parchi_${safeSal}.png`);
                }}
                className="flex-1 min-w-[130px] py-2.5 px-3 bg-gradient-to-r from-[#7A1D1D] to-[#5C1414] hover:from-[#5C1414] hover:to-[#3E0A0A] text-[#FFD88A] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition text-center"
              >
                {downloadSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{currentLang === 'en' ? 'Saving...' : currentLang === 'gu' ? 'સેવ થઈ રહ્યું છે...' : 'सेव हो रहा है...'}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{currentLang === 'en' ? '📥 Save to Phone' : currentLang === 'gu' ? '📥 ફોનમાં સેવ કરો' : '📥 फोन में सेव करें'}</span>
                  </>
                )}
              </button>

              {/* Button 2: Native Share & Save to Gallery / WhatsApp */}
              <button
                type="button"
                onClick={() => {
                  const safeSal = (salutation || 'Yajaman')
                    .replace(/[^a-zA-Z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '_')
                    .substring(0, 25);
                  handleShareOrSaveToGallery(generatedImageUrl, `Upay_Parchi_${safeSal}.png`);
                }}
                className="py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-md cursor-pointer transition"
                title={currentLang === 'en' ? 'Send to Gallery or WhatsApp' : currentLang === 'gu' ? 'ફોનની ગેલેરી અથવા WhatsApp પર મોકલો' : 'फोन की गैलरी या WhatsApp पर भेजें'}
              >
                <Share2 className="w-4 h-4" />
                <span>{currentLang === 'en' ? '📲 Gallery / Share' : currentLang === 'gu' ? '📲 ગેલેરી / શેર' : '📲 गैलरी / शेयर'}</span>
              </button>

              {/* Button 3: In-app Fullscreen Lightbox Zoom */}
              <button
                type="button"
                onClick={() => setIsZoomed(true)}
                className="py-2.5 px-2.5 bg-[#FFFDF8] hover:bg-[#EBDCC0] text-[#7A1D1D] border border-[#8C6239]/40 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1 cursor-pointer transition"
                title={currentLang === 'en' ? 'View large image fullscreen' : currentLang === 'gu' ? 'સંપૂર્ણ સ્ક્રીન પર મોટું ચિત્ર જુઓ' : 'पूरी स्क्रीन पर बड़ी छवि देखें'}
              >
                <ZoomIn className="w-4 h-4" />
                <span className="text-xs font-semibold">{currentLang === 'en' ? 'Zoom' : currentLang === 'gu' ? 'મોટું રૂપ' : 'बड़ा रूप'}</span>
              </button>

              {/* Button 4: Close Modal */}
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="py-2.5 px-3 bg-[#E6D7BC] hover:bg-[#D9C6A5] text-[#5C3A21] rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition"
              >
                {currentLang === 'en' ? 'Done / Close' : currentLang === 'gu' ? 'પૂર્ણ / બંધ' : 'पूर्ण / बंद'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Astrologer / Shastri Details Edit Modal */}
      {isEditAstrologerModalOpen && (
        <div
          className="fixed inset-0 z-[190] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 select-none animate-in fade-in duration-150"
          onClick={() => setIsEditAstrologerModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FFFDF8] border-2 border-[#8C6239] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#7A1D1D] to-[#9C2828] text-[#FFD88A] px-4 py-3 flex items-center justify-between border-b border-[#B58738]/40">
              <div className="flex items-center gap-2">
                <span className="text-xl">卐</span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-white">
                    {currentLang === 'en'
                      ? 'Astrologer / Acharya Letterhead Details'
                      : currentLang === 'gu'
                      ? 'જ્યોતિષી / આચાર્ય લેટરહેડ વિગતો'
                      : 'ज्योतिषी / आचार्य लेटरहेड विवरण'}
                  </h3>
                  <p className="text-[11px] text-[#F3E2C4]/80">
                    {currentLang === 'en'
                      ? 'Enter your name & introduction here, it will be saved on the slip'
                      : currentLang === 'gu'
                      ? 'અહીં તમારું નામ અને પરિચય લખો, તે પર્ચીમાં સેવ થશે'
                      : 'यहाँ अपना नाम व परिचय लिखें, यह पर्ची में सहेजा जाएगा'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditAstrologerModalOpen(false)}
                className="w-7 h-7 flex items-center justify-center rounded-full bg-black/20 hover:bg-black/40 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Fields */}
            <div className="p-4 space-y-3.5 text-xs overflow-y-auto max-h-[70vh]">
              <div>
                <label className="block font-bold text-[#5C3A21] mb-1">
                  {currentLang === 'en' ? 'Astrologer / Acharya Name:' : currentLang === 'gu' ? 'જ્યોતિષી / આચાર્યનું નામ:' : 'ज्योतिषी / आचार्य का नाम:'}
                </label>
                <input
                  type="text"
                  value={header.astrologerName}
                  onChange={(e) => saveHeaderChanges({ ...header, astrologerName: e.target.value })}
                  placeholder={currentLang === 'en' ? 'e.g. Pt. Shastri Ji / Your Name' : currentLang === 'gu' ? 'દા.ત. પં. શાસ્ત્રી જી / તમારું નામ' : 'उदा. पं. शास्त्री जी / आपका शुभ नाम'}
                  className="w-full bg-[#FAF2E4] border border-[#8C6239]/50 rounded-lg px-3 py-2 text-[#2C0A0A] font-bold text-sm focus:outline-[#8B1E1E]"
                  autoFocus
                />
                <p className="text-[10px] text-[#8C6239] mt-1">
                  {currentLang === 'en'
                    ? 'If left blank, a dotted placeholder line (Pt. ............................) will appear on the slip.'
                    : currentLang === 'gu'
                    ? 'જો નામ ખાલી રાખશો તો પર્ચી પર ખાલી ટપકાંવાળી લાઇન (પં. ............................) રહેશે.'
                    : 'यदि नाम खाली रखेंगे तो पर्ची पर खाली डॉटेड लाइन (पं. ............................) रहेगी।'}
                </p>
              </div>

              <div>
                <label className="block font-bold text-[#5C3A21] mb-1">
                  {currentLang === 'en' ? 'Title / Designation:' : currentLang === 'gu' ? 'ઉપાધિ / પદવી (Designation):' : 'उपाधि / पदवी (Designation):'}
                </label>
                <input
                  type="text"
                  value={header.designation}
                  onChange={(e) => saveHeaderChanges({ ...header, designation: e.target.value })}
                  placeholder={currentLang === 'en' ? 'e.g. Jyotishacharya, Vastu Expert & Yajnik' : currentLang === 'gu' ? 'દા.ત. જ્યોતિષાચાર્ય, વાસ્તુવિદ અને યાજ્ઞિક' : 'उदा. ज्योतिषाचार्य, वास्तुविद एवं याज्ञिक'}
                  className="w-full bg-[#FAF2E4] border border-[#8C6239]/50 rounded-lg px-3 py-2 text-[#2C0A0A] focus:outline-[#8B1E1E]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#5C3A21] mb-1">
                  {currentLang === 'en' ? 'Degree / Qualification:' : currentLang === 'gu' ? 'શૈક્ષણિક લાયકાત (Degree / Qualification):' : 'शैक्षणिक योग्यता (Degree / Qualification):'}
                </label>
                <input
                  type="text"
                  value={header.qualification}
                  onChange={(e) => saveHeaderChanges({ ...header, qualification: e.target.value })}
                  placeholder={currentLang === 'en' ? 'e.g. M.A. (Sanskrit), Jyotish Alankar' : currentLang === 'gu' ? 'દા.ત. M.A. (સંસ્કૃત), જ્યોતિષ અલંકાર' : 'उदा. M.A. (संस्कृत), ज्योतिष अलंकार'}
                  className="w-full bg-[#FAF2E4] border border-[#8C6239]/50 rounded-lg px-3 py-2 text-[#2C0A0A] focus:outline-[#8B1E1E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-[#5C3A21] mb-1">
                    {currentLang === 'en' ? 'Mobile Number (Mo.):' : currentLang === 'gu' ? 'મોબાઇલ નંબર (Mo.):' : 'मोबाइल नंबर (Mo.):'}
                  </label>
                  <input
                    type="text"
                    value={header.mobile}
                    onChange={(e) => saveHeaderChanges({ ...header, mobile: e.target.value })}
                    placeholder={currentLang === 'en' ? 'e.g. 98XXXXXXXX' : currentLang === 'gu' ? 'દા.ત. 98XXXXXXXX' : 'उदा. 98XXXXXXXX'}
                    className="w-full bg-[#FAF2E4] border border-[#8C6239]/50 rounded-lg px-3 py-2 text-[#2C0A0A] focus:outline-[#8B1E1E]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#5C3A21] mb-1">
                    {currentLang === 'en' ? 'Location / City (Address):' : currentLang === 'gu' ? 'સ્થળ / શહેર (Address):' : 'स्थान / नगर (Address):'}
                  </label>
                  <input
                    type="text"
                    value={header.address}
                    onChange={(e) => saveHeaderChanges({ ...header, address: e.target.value })}
                    placeholder={currentLang === 'en' ? 'e.g. Kashi / Ujjain / Your City' : currentLang === 'gu' ? 'દા.ત. કાશી / ઉજ્જૈન / તમારું શહેર' : 'उदा. काशी / उज्जैन / आपका नगर'}
                    className="w-full bg-[#FAF2E4] border border-[#8C6239]/50 rounded-lg px-3 py-2 text-[#2C0A0A] focus:outline-[#8B1E1E]"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="bg-[#FAF2E4] px-4 py-3 border-t border-[#8C6239]/30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  saveHeaderChanges({
                    ...header,
                    astrologerName: '',
                    qualification: '',
                    address: '',
                  });
                }}
                className="text-[11px] text-[#7A1D1D] hover:underline font-semibold cursor-pointer"
              >
                {currentLang === 'en' ? 'Clear Name' : currentLang === 'gu' ? 'નામ ખાલી કરો' : 'नाम खाली करें'}
              </button>

              <button
                type="button"
                onClick={() => setIsEditAstrologerModalOpen(false)}
                className="px-4 py-2 bg-[#7A1D1D] hover:bg-[#5C1414] text-[#FFD88A] font-bold rounded-xl text-xs flex items-center gap-1.5 shadow cursor-pointer transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{currentLang === 'en' ? 'Save & Apply Details' : currentLang === 'gu' ? 'વિગતો સેવ કરો અને લાગુ કરો' : 'विवरण सहेजें व लागू करें'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox View (100% In-app, zero navigation) */}
      {isZoomed && generatedImageUrl && (
        <div
          className="fixed inset-0 z-[180] bg-black/95 flex flex-col items-center justify-between p-3 select-auto animate-in fade-in duration-150"
          onClick={() => setIsZoomed(false)}
        >
          <div className="w-full max-w-lg flex items-center justify-between text-white p-2">
            <span className="text-xs text-amber-200">
              {currentLang === 'en'
                ? "📱 Press and hold the image for 2 seconds (Long-press) and select 'Download image'"
                : currentLang === 'gu'
                ? "📱 છબી પર ૨ સેકન્ડ દબાવી રાખો (Long-press) અને 'Download image' પસંદ કરો"
                : "📱 छवि पर २ सेकंड दबाकर रखें (Long-press) और 'Download image' चुनें"}
            </span>
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className="p-1.5 bg-white/20 hover:bg-white/30 rounded-full text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center w-full max-h-[82vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={generatedImageUrl}
              alt={currentLang === 'en' ? 'Vedic Remedy Slip' : currentLang === 'gu' ? 'જ્યોતિષીય ઉપાય પર્ચી' : 'ज्योतिषीय उपाय पर्ची'}
              draggable={true}
              className="max-w-full max-h-[82vh] object-contain rounded-lg shadow-2xl select-auto"
              style={{
                WebkitTouchCallout: 'default',
                WebkitUserSelect: 'auto',
                userSelect: 'auto',
                touchAction: 'auto',
                pointerEvents: 'auto',
              }}
            />
          </div>

          <div className="p-2 flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const safeSal = (salutation || 'Yajaman')
                  .replace(/[^a-zA-Z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '_')
                  .substring(0, 25);
                triggerNativeDownload(generatedImageUrl, `Upay_Parchi_${safeSal}.png`);
              }}
              className="px-4 py-2 bg-[#8C6239] hover:bg-[#6A4825] text-amber-100 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{currentLang === 'en' ? 'Download' : currentLang === 'gu' ? 'ડાઉનલોડ કરો' : 'डाउनलोड करें'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              {currentLang === 'en' ? 'Go Back' : currentLang === 'gu' ? 'પાછા જાઓ' : 'वापस जाएं'}
            </button>
          </div>
        </div>
      )}

      {/* 🌟 Gotra Selector Modal for Upay Parchi 🌟 */}
      {isParchiGotraModalOpen && (
        <div
          className="fixed inset-0 z-[170] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => {
            setIsParchiGotraModalOpen(false);
            setParchiGotraSearch('');
          }}
        >
          <div
            className="bg-[#FAF2E4] border-2 border-[#8C6239] rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#5C1414] via-[#7A1D1D] to-[#5C1414] text-[#FFD88A] p-4 flex items-center justify-between gap-2 border-b border-[#B58738]/60 shrink-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-xl shrink-0">🪷</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-base font-granth text-white leading-tight truncate">
                    {currentLang === 'en'
                      ? 'Select Gotra for Remedy Slip'
                      : currentLang === 'gu'
                      ? 'ઉપાય પર્ચી માટે ગોત્ર પસંદગી'
                      : 'उपाय पर्ची हेतु गोत्र चयन'}
                  </h3>
                  <p className="text-[11px] text-[#E6C687] truncate">
                    {currentLang === 'en'
                      ? 'Triveni gemstone & metal calculation will update automatically'
                      : currentLang === 'gu'
                      ? 'રત્ન અને ધાતુ ત્રિવેણી ગણતરી આપમેળે અપડેટ થશે'
                      : 'रत्न व धातु त्रिवेणी गणना स्वतः अद्यतन होगी'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsParchiGotraModalOpen(false);
                  setParchiGotraSearch('');
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center font-bold text-sm cursor-pointer transition shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Search */}
            <div className="p-3 bg-[#F4E8D1] border-b border-[#8C6239]/20 shrink-0">
              <input
                type="text"
                value={parchiGotraSearch}
                onChange={(e) => setParchiGotraSearch(e.target.value)}
                placeholder={
                  currentLang === 'en'
                    ? 'Search Gotra (e.g. Kashyapa, Bharadwaja, Pulastya, Bhrigu...)'
                    : currentLang === 'gu'
                    ? 'ગોત્ર શોધો (દા.ત. કશ્યપ, ભારદ્વાજ, પુલસ્ત્ય, ભૃગુ...)'
                    : 'गोत्र खोजें (उदा. कश्यप, भारद्वाज, पुलस्त्य, भृगु...)'
                }
                className="w-full bg-white border border-[#8C6239]/40 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-[#5C3A21] placeholder-[#8C6239]/70 focus:ring-2 focus:ring-[#B56A00] outline-none"
                autoFocus
              />
            </div>

            {/* Gotra List */}
            <div className="overflow-y-auto p-3 space-y-2 flex-1 divide-y divide-[#8C6239]/15">
              {GOTRA_LIST.map((rawG) => ({ raw: rawG, loc: getLocalizedGotra(rawG, currentLang) }))
                .filter(({ raw: g, loc }) => {
                  const q = parchiGotraSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    g.name.toLowerCase().includes(q) ||
                    g.nameEn.toLowerCase().includes(q) ||
                    g.rishi.toLowerCase().includes(q) ||
                    loc.name.toLowerCase().includes(q) ||
                    loc.rishi.toLowerCase().includes(q)
                  );
                })
                .map(({ raw: g, loc }) => {
                const isSelected = selectedGotra === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGotra(g.id);
                      if (effectiveKundali) {
                        effectiveKundali.gotra = g.id;
                      }
                      const updated = generateTraditionalUpayParchi(
                        effectiveKundali ? { ...effectiveKundali, gotra: g.id } : null,
                        panchang,
                        currentLang
                      );
                      setParchiData(updated);
                      if (updated.points && updated.points[0]) {
                        setPoints((prev) => {
                          const next = [...prev];
                          next[0] = updated.points[0];
                          return next;
                        });
                      }
                      setIsParchiGotraModalOpen(false);
                      setParchiGotraSearch('');
                    }}
                    className={`w-full text-left p-3 rounded-xl transition cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#5C1414]/10 border-2 border-[#7A1D1D] shadow-xs'
                        : 'hover:bg-[#F4E8D1] border border-transparent'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-[#5C3A21]">
                          {loc.name}
                        </span>
                        {isSelected && (
                          <span className="text-[10px] bg-[#7A1D1D] text-[#FFD88A] px-2 py-0.5 rounded-full font-bold">
                            {currentLang === 'en' ? 'Selected ✓' : currentLang === 'gu' ? 'પસંદ કરેલ ✓' : 'चयनित ✓'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7A1D1D] font-bold">
                        {loc.rishi} •{' '}
                        <span className="text-[#8C6239] font-normal">
                          {currentLang === 'en' ? 'Element: ' : currentLang === 'gu' ? 'તત્વ: ' : 'तत्व: '}
                          {loc.element}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5C3A21]/80 leading-relaxed">
                        {currentLang === 'en' ? 'Favored Metals: ' : currentLang === 'gu' ? 'અનુકૂળ ધાતુ: ' : 'अनुकूल धातु: '}
                        <span className="font-bold text-[#5C3A21]">{loc.favoredMetals.join(', ')}</span>
                      </div>
                      <div className="text-[10px] text-[#8C6239] leading-snug">
                        {loc.description}
                      </div>
                    </div>

                    <div className="shrink-0 pt-1">
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          isSelected
                            ? 'border-[#7A1D1D] bg-[#7A1D1D] text-white'
                            : 'border-[#8C6239]/40 bg-white'
                        }`}
                      >
                        {isSelected && <span className="text-[11px] font-bold">✓</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="p-3 bg-[#F4E8D1] border-t border-[#8C6239]/20 flex items-center justify-between text-xs text-[#8C6239] shrink-0">
              <span>
                {currentLang === 'en'
                  ? 'Total 13 authentic Vedic Gotras available'
                  : currentLang === 'gu'
                  ? 'કુલ ૧૩ પ્રામાણિક વૈદિક ગોત્ર ઉપલબ્ધ'
                  : 'कुल १३ प्रामाणिक वैदिक गोत्र उपलब्ध'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsParchiGotraModalOpen(false);
                  setParchiGotraSearch('');
                }}
                className="px-4 py-1.5 bg-[#5C3A21] hover:bg-[#462B17] text-[#FAF2E4] font-bold rounded-lg cursor-pointer"
              >
                {currentLang === 'en' ? 'Close' : currentLang === 'gu' ? 'બંધ કરો' : 'बंद करें'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
