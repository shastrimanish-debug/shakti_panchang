import React, { useEffect, useMemo, useState } from 'react';
import { KundaliData } from '../types';
import { useLanguage, SUPPORTED_LANGUAGES } from '../i18n';
import {
  AstrologerBranding,
  EditableReportChapter,
  SavedClientReportDraft,
  getAstrologerBranding,
  getSavedClientReportDrafts,
  saveClientReportDraft,
  deleteClientReportDraft,
  getSavedKundaliProfiles,
} from '../services/storage';
import {
  buildEditableReportChapters,
  downloadEditableClientReportPdf,
  formatEditableReportForWhatsApp,
  shareEditableReportWhatsApp,
} from '../services/editableReportPdf';
import {
  translateStringsBatch,
  isSacredSanskritOrProtected,
} from '../i18n/autoTranslateEngine';
import {
  FileText,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Award,
  Languages,
  ChevronUp,
  ChevronDown,
  Share2,
  FolderOpen,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { ParchmentSelect } from './ParchmentSelect';

interface ClientReportStudioViewProps {
  activeKundali?: KundaliData | null;
  onOpenBrandingModal?: () => void;
  onOpenLanguageModal?: () => void;
}

export const ClientReportStudioView: React.FC<ClientReportStudioViewProps> = ({
  activeKundali,
  onOpenBrandingModal,
  onOpenLanguageModal,
}) => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const savedProfiles = useMemo(() => getSavedKundaliProfiles(), []);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(() =>
    activeKundali ? '__active__' : savedProfiles[0]?.name || '__custom__'
  );

  const resolvedKundali: KundaliData | null = useMemo(() => {
    if (selectedProfileId === '__active__' && activeKundali) return activeKundali;
    if (selectedProfileId === '__custom__') return null;
    const found = savedProfiles.find((p) => p.name === selectedProfileId);
    return found || activeKundali || null;
  }, [selectedProfileId, activeKundali, savedProfiles]);

  const currentYear = new Date().getFullYear();
  const [varshaphalYear, setVarshaphalYear] = useState<number>(currentYear);
  const [reportTitle, setReportTitle] = useState<string>(() =>
    L(
      'संपूर्ण वैदिक ज्योतिष एवं वास्तु परामर्श महापत्रिका',
      'Complete Vedic Astrology & Multi-Modality Client Report',
      'સંપૂર્ણ વૈદિક જ્યોતિષ અને વાસ્તુ પરામર્શ મહાપત્રિકા'
    )
  );
  const [clientName, setClientName] = useState<string>(() => resolvedKundali?.name || '');
  const formatDateStr = (d: Date | string | undefined): string => {
    if (!d) return '';
    if (d instanceof Date) return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
    return String(d).slice(0, 10);
  };

  const [birthSummary, setBirthSummary] = useState<string>(() =>
    resolvedKundali
      ? `${formatDateStr(resolvedKundali.birthDate)} • ${resolvedKundali.birthTime} • ${resolvedKundali.birthPlace}`
      : ''
  );

  const [chapters, setChapters] = useState<EditableReportChapter[]>(() =>
    buildEditableReportChapters(resolvedKundali, currentYear, cLang)
  );
  const [activeChapterId, setActiveChapterId] = useState<string>(() => chapters[0]?.id || 'client_summary');
  const [branding, setBranding] = useState<AstrologerBranding>(() => getAstrologerBranding());
  const [drafts, setDrafts] = useState<SavedClientReportDraft[]>(() => getSavedClientReportDrafts());
  const [showDrafts, setShowDrafts] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Refresh branding when returning from modal
  useEffect(() => {
    const syncBranding = () => setBranding(getAstrologerBranding());
    window.addEventListener('focus', syncBranding);
    const interval = setInterval(syncBranding, 2000);
    return () => {
      window.removeEventListener('focus', syncBranding);
      clearInterval(interval);
    };
  }, []);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleRebuildFromKundali = (k: KundaliData | null, year: number) => {
    const rebuilt = buildEditableReportChapters(k, year, cLang);
    setChapters(rebuilt);
    setActiveChapterId(rebuilt[0]?.id || 'client_summary');
    if (k) {
      setClientName(k.name);
      setBirthSummary(`${formatDateStr(k.birthDate)} • ${k.birthTime} • ${k.birthPlace}`);
    }
    flashStatus(L('कुण्डली से सभी अध्याय ताज़ा गणना के साथ भर दिए गए।', 'All 9 chapters refreshed from calculated Kundali.', 'કુંડળીમાંથી બધા અધ્યાય અપડેટ થયા.'));
  };

  const handleProfileChange = (val: string) => {
    setSelectedProfileId(val);
    const nextK =
      val === '__active__'
        ? activeKundali || null
        : val === '__custom__'
        ? null
        : savedProfiles.find((p) => p.name === val) || null;
    handleRebuildFromKundali(nextK, varshaphalYear);
  };

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.id === activeChapterId) || chapters[0],
    [chapters, activeChapterId]
  );

  const stats = useMemo(() => {
    const enabled = chapters.filter((c) => c.enabled);
    const words = enabled.reduce(
      (sum, c) => sum + (c.content.trim() ? c.content.trim().split(/\s+/).length : 0),
      0
    );
    const estPages = Math.max(2, 1 + Math.ceil(words / 220));
    return { enabledCount: enabled.length, totalCount: chapters.length, words, estPages };
  }, [chapters]);

  const updateChapter = (id: string, patch: Partial<EditableReportChapter>) => {
    setChapters((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const moveChapter = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= chapters.length) return;
    setChapters((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const addCustomChapter = () => {
    const newId = `custom_${Date.now()}`;
    const num = chapters.length + 1;
    const nextChapter: EditableReportChapter = {
      id: newId,
      category: 'Custom',
      enabled: true,
      title: L(`${num}. विशेष परामर्श अध्याय`, `${num}. Custom Consultation Chapter`, `${num}. વિશેષ પરામર્શ અધ્યાય`),
      content: L(
        'यहाँ अपने क्लाइंट के लिए हस्तरेखा, ग्राफोलॉजी, DMIT, मुहूर्त या विवाह संबंधी विशेष टिप्पणी लिखें...',
        'Write custom notes here for Palmistry, Graphology, DMIT, Muhurat, or client Q&A...',
        'અહીં ક્લાયન્ટ માટે વિશેષ નોંધ લખો...'
      ),
    };
    setChapters((prev) => [...prev, nextChapter]);
    setActiveChapterId(newId);
  };

  const deleteChapter = (id: string) => {
    if (chapters.length <= 1) return;
    const remaining = chapters.filter((c) => c.id !== id);
    setChapters(remaining);
    if (activeChapterId === id) {
      setActiveChapterId(remaining[0].id);
    }
  };

  const handleSaveDraft = () => {
    const draft: SavedClientReportDraft = {
      id: `draft_${(clientName || 'client').toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`,
      clientName: clientName.trim() || L('अनाम जातक', 'Unnamed Client', 'અનામ જાતક'),
      reportTitle: reportTitle.trim(),
      birthSummary: birthSummary.trim(),
      language: cLang,
      updatedAt: new Date().toLocaleString(),
      chapters,
    };
    const next = saveClientReportDraft(draft);
    setDrafts(next);
    flashStatus(L('क्लाइंट रिपोर्ट ड्राफ्ट सुरक्षित हो गया।', 'Client report draft saved.', 'ક્લાયન્ટ રિપોર્ટ ડ્રાફ્ટ સેવ થયો.'));
  };

  const handleLoadDraft = (draft: SavedClientReportDraft) => {
    setClientName(draft.clientName);
    setReportTitle(draft.reportTitle);
    setBirthSummary(draft.birthSummary);
    setChapters(draft.chapters);
    setActiveChapterId(draft.chapters[0]?.id || 'client_summary');
    setShowDrafts(false);
    flashStatus(L(`"${draft.clientName}" का ड्राफ्ट खुल गया।`, `Loaded draft for "${draft.clientName}".`, `"${draft.clientName}" નો ડ્રાફ્ટ ખુલ્યો.`));
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(deleteClientReportDraft(id));
  };

  const handleTranslateDraftToCurrentLang = async () => {
    if (cLang === 'hi') {
      flashStatus(L('रिपोर्ट पहले से हिन्दी में है। दूसरी भाषा के लिए ऊपर भाषा बटन बदलें।', 'Switch app language first to translate into another language.', 'ભાષા બદલીને અનુવાદ કરો.'));
      return;
    }
    setIsTranslating(true);
    try {
      const uniqueLines = new Set<string>();
      if (reportTitle.trim() && !isSacredSanskritOrProtected(reportTitle)) {
        uniqueLines.add(reportTitle.trim());
      }
      for (const ch of chapters) {
        if (!ch.enabled) continue;
        if (ch.title.trim() && !isSacredSanskritOrProtected(ch.title)) uniqueLines.add(ch.title.trim());
        for (const line of ch.content.split('\n')) {
          const t = line.trim();
          if (t && !isSacredSanskritOrProtected(t)) uniqueLines.add(t);
        }
      }
      const list = Array.from(uniqueLines);
      const map = new Map<string, string>();
      // Translate in chunks of 25
      for (let i = 0; i < list.length; i += 25) {
        const chunk = list.slice(i, i + 25);
        const res = await translateStringsBatch(chunk, cLang);
        res.forEach((v, k) => map.set(k, v));
      }
      if (map.has(reportTitle.trim())) {
        setReportTitle(map.get(reportTitle.trim()) || reportTitle);
      }
      setChapters((prev) =>
        prev.map((ch) => {
          if (!ch.enabled) return ch;
          const nextTitle = map.get(ch.title.trim()) || ch.title;
          const nextContent = ch.content
            .split('\n')
            .map((line) => {
              const t = line.trim();
              if (!t || isSacredSanskritOrProtected(t)) return line;
              return map.get(t) || line;
            })
            .join('\n');
          return { ...ch, title: nextTitle, content: nextContent };
        })
      );
      const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === cLang);
      flashStatus(
        L(
          `रिपोर्ट ${langObj?.nativeName || cLang} में अनुवादित हो गई (संस्कृत मंत्र सुरक्षित)।`,
          `Report translated into ${langObj?.name || cLang} (sacred Sanskrit preserved).`,
          `રિપોર્ટ ${langObj?.nativeName || cLang} માં અનુવાદિત થઈ.`
        )
      );
    } finally {
      setIsTranslating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      const latestBranding = getAstrologerBranding();
      setBranding(latestBranding);
      const res = await downloadEditableClientReportPdf({
        reportTitle,
        clientName: clientName.trim() || 'Client',
        birthSummary,
        chapters,
        branding: latestBranding,
        lang: cLang,
      });
      flashStatus(
        L(
          `ब्रांडेड PDF तैयार (${res.pageCount} पृष्ठ): ${res.fileName}`,
          `Branded PDF ready (${res.pageCount} pages): ${res.fileName}`,
          `બ્રાન્ડેડ PDF તૈયાર (${res.pageCount} પાનાં): ${res.fileName}`
        )
      );
    } catch (err) {
      console.error('Editable report PDF failed:', err);
      flashStatus(L('PDF बनाने में त्रुटि आई, कृपया पुनः प्रयास करें।', 'Could not generate PDF. Please try again.', 'PDF બનાવવામાં ભૂલ આવી.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyFullText = async () => {
    const txt = formatEditableReportForWhatsApp({
      reportTitle,
      clientName: clientName.trim() || 'Client',
      birthSummary,
      chapters,
      branding: getAstrologerBranding(),
      lang: cLang,
    });
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleWhatsAppShare = () => {
    const txt = formatEditableReportForWhatsApp({
      reportTitle,
      clientName: clientName.trim() || 'Client',
      birthSummary,
      chapters,
      branding: getAstrologerBranding(),
      lang: cLang,
    });
    shareEditableReportWhatsApp(txt);
  };

  const insertSnippet = (snippet: string) => {
    if (!activeChapter) return;
    updateChapter(activeChapter.id, {
      content: `${activeChapter.content.trimEnd()}\n\n${snippet}`,
    });
  };

  const currentLangOption = SUPPORTED_LANGUAGES.find((l) => l.code === cLang) || SUPPORTED_LANGUAGES[0];

  return (
    <div className="space-y-4 pb-8 max-w-6xl mx-auto">
      {/* Studio Header & Brand Summary */}
      <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#8C6239]/20 pb-3.5">
          <div className="min-w-0">
            <h2 className="font-granth text-lg sm:text-xl font-black text-[#4A0E0E] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#B56A00] shrink-0" />
              <span className="truncate">
                {L('एडिटेबल क्लाइंट रिपोर्ट स्टूडियो', 'Editable Client Report Studio', 'એડિટેબલ ક્લાયન્ટ રિપોર્ટ સ્ટુડિયો')}
              </span>
            </h2>
            <p className="text-xs text-[#735133] mt-1 tabular-nums">
              <span>{stats.enabledCount}/{stats.totalCount} {L('अध्याय सक्रिय', 'chapters active', 'અધ્યાય સક્રિય')}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>~{stats.estPages} {L('पृष्ठ', 'pages', 'પાનાં')}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{stats.words.toLocaleString()} {L('शब्द', 'words', 'શબ્દો')}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span data-no-translate="true">{currentLangOption.nativeName}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenBrandingModal && (
              <button
                type="button"
                onClick={onOpenBrandingModal}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#B56A00]/50 bg-[#FAF2E4] text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6] transition whitespace-nowrap"
              >
                {branding.logoDataUrl ? (
                  <img
                    src={branding.logoDataUrl}
                    alt="Brand Logo"
                    className="w-5 h-5 rounded-full object-cover border border-[#B56A00]"
                  />
                ) : (
                  <Award className="w-4 h-4 text-[#B56A00]" />
                )}
                <span>{L('लोगो व संपर्क', 'Logo & Contact', 'લોગો અને સંપર્ક')}</span>
              </button>
            )}
            {onOpenLanguageModal && (
              <button
                type="button"
                onClick={onOpenLanguageModal}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6] transition whitespace-nowrap"
              >
                <Languages className="w-4 h-4 text-[#B56A00]" />
                <span>{L('16 भाषाएँ', '16 Languages', '16 ભાષાઓ')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDrafts((s) => !s)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6] transition whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4 text-[#B56A00]" />
              <span>{L(`सेव्ड ड्राफ्ट (${drafts.length})`, `Saved Drafts (${drafts.length})`, `સેવ્ડ ડ્રાફ્ટ (${drafts.length})`)}</span>
            </button>
          </div>
        </div>

        {/* Saved Drafts Drawer */}
        {showDrafts && (
          <div className="p-3.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/35 space-y-2">
            <div className="text-xs font-black text-[#5C3A21]">
              {L('सहेजी गई क्लाइंट रिपोर्ट्स (Saved Client Drafts)', 'Saved Client Report Drafts', 'સેવ કરેલા ક્લાયન્ટ ડ્રાફ્ટ્સ')}
            </div>
            {drafts.length === 0 ? (
              <p className="text-xs text-[#735133]">
                {L('अभी कोई ड्राफ्ट सेव नहीं है। नीचे "ड्राफ्ट सेव करें" बटन दबाकर अपनी एडिटेड रिपोर्ट सहेजें।', 'No saved drafts yet. Click Save Draft below to store edited client reports.', 'હજી સુધી કોઈ ડ્રાફ્ટ સેવ નથી.')}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#8C6239]/25 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadDraft(d)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-black text-[#4A0E0E] truncate">{d.clientName}</div>
                      <div className="text-[11px] text-[#735133] truncate">
                        {d.chapters.filter((c) => c.enabled).length} {L('अध्याय', 'chapters', 'અધ્યાય')} · {d.updatedAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      className="p-2 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                      aria-label="Delete draft"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Source Profile + Cover Metadata Editor */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-[#5C3A21] mb-1">
              {L('जातक कुण्डली चुनें (Auto-Fill Source)', 'Select Kundali Profile', 'કુંડળી પ્રોફાઇલ પસંદ કરો')}
            </label>
            <ParchmentSelect
              value={selectedProfileId}
              onChange={(val) => handleProfileChange(val)}
              title={L('जातक कुण्डली चुनें', 'Select Kundali Profile', 'કુંડળી પ્રોફાઇલ પસંદ કરો')}
              options={[
                ...(activeKundali
                  ? [
                      {
                        value: '__active__',
                        label: L(
                          `सक्रिय कुण्डली: ${activeKundali.name}`,
                          `Active Chart: ${activeKundali.name}`,
                          `સક્રિય કુંડળી: ${activeKundali.name}`
                        ),
                        sublabel: `${formatDateStr(activeKundali.birthDate)} · ${activeKundali.birthPlace || ''}`,
                      },
                    ]
                  : []),
                ...savedProfiles.map((p) => ({
                  value: p.name,
                  label: `${p.name} (${formatDateStr(p.birthDate)})`,
                  sublabel: p.birthPlace || undefined,
                })),
                {
                  value: '__custom__',
                  label: L('खाली कस्टम क्लाइंट रिपोर्ट', 'Blank Custom Client Report', 'ખાલી કસ્ટમ રિપોર્ટ'),
                  sublabel: L('मैन्युअल रूप से क्लाइंट विवरण लिखें', 'Enter client details manually', 'વિગત જાતે લખો'),
                },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-[#5C3A21] mb-1">
              {L('ताजिक वर्षफल वर्ष', 'Varshaphal Year', 'વર્ષફળ વર્ષ')}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={varshaphalYear}
                onChange={(e) => setVarshaphalYear(Number(e.target.value) || currentYear)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-xs font-bold text-[#2C180C] tabular-nums"
              />
              <button
                type="button"
                onClick={() => handleRebuildFromKundali(resolvedKundali, varshaphalYear)}
                className="min-h-[42px] px-3 rounded-xl bg-[#5C3A21] text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-[#462B17] shrink-0"
                title={L('ताज़ा गणना भरें', 'Recalculate chapters', 'ફરીથી ગણતરી કરો')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-bold text-[#5C3A21] mb-1">
              {L('रिपोर्ट शीर्षक (PDF Cover Title)', 'Editable Report Cover Title', 'રિપોર્ટ શીર્ષક')}
            </label>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-xs font-bold text-[#2C180C]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-[#5C3A21] mb-1">
              {L('क्लाइंट / जातक का नाम', 'Client Name', 'ક્લાયન્ટ / જાતકનું નામ')}
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder={L('उदा. श्री राजेश शर्मा', 'e.g. Rajesh Sharma', 'દા.ત. રાજેશ શર્મા')}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-xs font-bold text-[#2C180C]"
            />
          </div>

          <div className="md:col-span-8">
            <label className="block text-xs font-bold text-[#5C3A21] mb-1">
              {L('जन्म / परामर्श उप-विवरण (PDF Cover Subtitle)', 'Birth / Consultation Details Line', 'જન્મ / પરામર્શ વિગત')}
            </label>
            <input
              type="text"
              value={birthSummary}
              onChange={(e) => setBirthSummary(e.target.value)}
              placeholder="1992-08-14 • 09:30 • Ujjain, India"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-xs font-semibold text-[#2C180C]"
            />
          </div>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Main Split Workspace: Chapter Selector (Left) + Full Text Editor (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Chapter Checklist & Order */}
        <div className="lg:col-span-4 rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-3.5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8C6239]/20">
            <h3 className="text-xs font-black text-[#4A0E0E]">
              {L('रिपोर्ट अध्याय चुनें व क्रम बदलें', 'Chapters & Order', 'રિપોર્ટ અધ્યાય')}
            </h3>
            <button
              type="button"
              onClick={addCustomChapter}
              className="px-2.5 py-1.5 rounded-lg bg-[#6E1409] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-[#530E06]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{L('नया अध्याय', 'Add', 'ઉમેરો')}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {chapters.map((ch, idx) => {
              const isSelected = activeChapter?.id === ch.id;
              return (
                <div
                  key={ch.id}
                  className={`p-2 rounded-xl border transition flex items-center gap-2 ${
                    isSelected
                      ? 'bg-[#FAF2E4] border-[#B56A00]'
                      : 'bg-white border-[#8C6239]/20 hover:bg-[#FAF2E4]/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={ch.enabled}
                    onChange={(e) => updateChapter(ch.id, { enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#6E1409] cursor-pointer shrink-0"
                    aria-label={ch.title}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(ch.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer py-1"
                  >
                    <div
                      className={`text-xs font-bold truncate ${
                        ch.enabled ? 'text-[#2C180C]' : 'text-[#8C6239] line-through'
                      }`}
                    >
                      {ch.title}
                    </div>
                    <div className="text-[10px] text-[#735133] tabular-nums">
                      {ch.category} · {ch.content.trim() ? ch.content.trim().split(/\s+/).length : 0} {L('शब्द', 'words', 'શબ્દ')}
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveChapter(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded text-[#735133] hover:bg-[#EBD8BD] disabled:opacity-30 cursor-pointer"
                      aria-label="Move up"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveChapter(idx, 1)}
                      disabled={idx === chapters.length - 1}
                      className="p-1 rounded text-[#735133] hover:bg-[#EBD8BD] disabled:opacity-30 cursor-pointer"
                      aria-label="Move down"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Chapter Full Manuscript Editor */}
        {activeChapter && (
          <div className="lg:col-span-8 rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 sm:p-5 space-y-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#8C6239]/20">
              <div className="text-xs font-black text-[#6E1409]">
                {L('अध्याय संपादन (Live Editable Text)', 'Edit Chapter Text Before Export', 'અધ્યાય સંપાદન (Live Edit)')}
              </div>
              <div className="flex items-center gap-2">
                {cLang !== 'hi' && (
                  <button
                    type="button"
                    onClick={handleTranslateDraftToCurrentLang}
                    disabled={isTranslating}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF2E4] border border-[#B56A00]/50 text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6] disabled:opacity-60"
                  >
                    {isTranslating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#B56A00]" />
                    )}
                    <span>
                      {L(
                        `${currentLangOption.nativeName} में अनुवाद`,
                        `Translate to ${currentLangOption.name}`,
                        `${currentLangOption.nativeName} માં અનુવાદ`
                      )}
                    </span>
                  </button>
                )}
                {chapters.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteChapter(activeChapter.id)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{L('हटाएँ', 'Remove', 'દૂર કરો')}</span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C3A21] mb-1">
                {L('अध्याय शीर्षक', 'Chapter Heading', 'અધ્યાય શીર્ષક')}
              </label>
              <input
                type="text"
                value={activeChapter.title}
                onChange={(e) => updateChapter(activeChapter.id, { title: e.target.value })}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-sm font-black text-[#4A0E0E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C3A21] mb-1">
                {L('अध्याय विवरण (यहाँ कोई भी शब्द जोड़ें, बदलें या हटाएँ)', 'Chapter Body (Fully Editable — Customize Every Line)', 'અધ્યાય લખાણ (સંપૂર્ણ એડિટેબલ)')}
              </label>
              <textarea
                value={activeChapter.content}
                onChange={(e) => updateChapter(activeChapter.id, { content: e.target.value })}
                rows={13}
                className="w-full p-3.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-xs sm:text-sm text-[#2C180C] leading-relaxed font-medium focus:outline-none focus:border-[#B56A00]"
              />
            </div>

            {/* Quick Astrologer Insert Snippets */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-[#735133]">
                {L('त्वरित जोड़ें:', 'Quick insert:', 'ઝડપથી ઉમેરો:')}
              </span>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    L(
                      'रत्न परामर्श: शुक्ल पक्ष के शुभ वार को प्रातः अभिमंत्रित कर धारण करें।',
                      'Gemstone Advice: Energize and wear during Shukla Paksha morning on the ruling weekday.',
                      'રત્ન સલાહ: શુક્લ પક્ષના શુભ વારે સવારે અભિમંત્રિત કરીને ધારણ કરો.'
                    )
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/30 text-[11px] font-bold text-[#5C3A21] cursor-pointer hover:bg-[#F1E2C6]"
              >
                + {L('रत्न विधि', 'Gemstone Note', 'રત્ન વિધિ')}
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    L(
                      'संकल्प मंत्र: ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॥',
                      'Sacred Blessing: ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॥',
                      'સંકલ્પ મંત્ર: ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॥'
                    )
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/30 text-[11px] font-bold text-[#5C3A21] cursor-pointer hover:bg-[#F1E2C6]"
              >
                + {L('आशीर्वाद श्लोक', 'Blessing Shloka', 'આશીર્વાદ શ્લોક')}
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    L(
                      'अगला अनुवर्ती परामर्श (Follow-up): ३ माह पश्चात दशा व गोचर की समीक्षा करें।',
                      'Follow-Up Review: Re-evaluate transit & sub-period shifts after 90 days.',
                      'આગામી પરામર્શ: ૩ મહિના પછી દશા અને ગોચરની સમીક્ષા કરો.'
                    )
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/30 text-[11px] font-bold text-[#5C3A21] cursor-pointer hover:bg-[#F1E2C6]"
              >
                + {L('फ़ॉलो-अप नोट', 'Follow-Up Note', 'ફોલો-અપ નોંધ')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Export & Save Action Bar */}
      <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {branding.logoDataUrl ? (
            <img
              src={branding.logoDataUrl}
              alt="Logo"
              className="w-10 h-10 rounded-full object-cover border border-[#B56A00] shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#5C3A21] text-[#FFD88A] flex items-center justify-center font-granth font-bold text-sm shrink-0">
              ॐ
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-black text-[#4A0E0E] truncate">
              {branding.enabled && branding.name
                ? `${branding.name}${branding.phone ? ` · ${branding.phone}` : ''}`
                : L('अपना नाम, लोगो व मोबाइल नंबर जोड़ने हेतु "लोगो व संपर्क" खोलें', 'Click "Logo & Contact" above to add your own logo & contact details', 'તમારો લોગો અને નંબર ઉમેરવા "લોગો અને સંપર્ક" ખોલો')}
            </div>
            <div className="text-[11px] text-[#735133]">
              {L('ब्रांडेड कवर पृष्ठ + सभी चयनित संपादित अध्याय PDF में शामिल होंगे', 'Includes branded cover page, custom logo & every enabled chapter', 'બ્રાન્ડેડ કવર પેજ અને બધા અધ્યાય PDF માં સામેલ થશે')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6]"
          >
            <Save className="w-4 h-4 text-[#B56A00]" />
            <span>{L('ड्राफ्ट सेव', 'Save Draft', 'ડ્રાફ્ટ સેવ')}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyFullText}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-[#5C3A21] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-[#F1E2C6]"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? L('कॉपी हुआ', 'Copied', 'કોપી થયું') : L('कॉपी', 'Copy', 'કોપી')}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-emerald-800"
          >
            <Share2 className="w-4 h-4" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExporting}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6E1409] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer hover:bg-[#530E06] disabled:opacity-60 shadow-xs"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{L('ब्रांडेड PDF डाउनलोड', 'Download Branded PDF', 'બ્રાન્ડેડ PDF ડાઉનલોડ')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClientReportStudioView;
