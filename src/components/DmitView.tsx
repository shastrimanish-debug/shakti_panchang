import React, { useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import { getUmaApiEndpoints } from '../services/UmaVoiceService';
import { ParchmentSelect } from './ParchmentSelect';
import {
  Fingerprint,
  Brain,
  Sparkles,
  Copy,
  Check,
  Info,
  Camera,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Trash2,
} from 'lucide-react';

type RidgePattern = 'whorl' | 'ulnar_loop' | 'radial_loop' | 'arch';

interface FingerSlot {
  id: string;
  hand: 'L' | 'R';
  labelHi: string;
  labelEn: string;
  labelGu: string;
  lobe: 'Prefrontal' | 'Frontal' | 'Parietal' | 'Temporal' | 'Occipital';
  intelligenceKey: string;
}

interface FingerprintScanResult {
  targetId: string; // 'HAND' or 'L1'..'R5'
  targetLabel: string;
  photoPreview: string;
  isFingerprintClear: boolean;
  detectedPattern: RidgePattern;
  confidence: number;
  ridgeObservation: string;
  personalityAnswer: string;
  learningAdvice: string;
  careerAnswer: string;
  detectedFingers: { fingerId: string; pattern: RidgePattern }[];
}

const FINGERS: FingerSlot[] = [
  { id: 'L1', hand: 'L', labelHi: 'बायाँ अंगूठा (L1)', labelEn: 'Left Thumb (L1)', labelGu: 'ડાબો અંગૂઠો (L1)', lobe: 'Prefrontal', intelligenceKey: 'interpersonal' },
  { id: 'L2', hand: 'L', labelHi: 'बाईं तर्जनी (L2)', labelEn: 'Left Index (L2)', labelGu: 'ડાબી તર્જની (L2)', lobe: 'Frontal', intelligenceKey: 'spatial' },
  { id: 'L3', hand: 'L', labelHi: 'बाईं मध्यमा (L3)', labelEn: 'Left Middle (L3)', labelGu: 'ડાબી મધ્યમા (L3)', lobe: 'Parietal', intelligenceKey: 'kinesthetic' },
  { id: 'L4', hand: 'L', labelHi: 'बाईं अनामिका (L4)', labelEn: 'Left Ring (L4)', labelGu: 'ડાબી અનામિકા (L4)', lobe: 'Temporal', intelligenceKey: 'musical' },
  { id: 'L5', hand: 'L', labelHi: 'बाईं कनिष्ठा (L5)', labelEn: 'Left Pinky (L5)', labelGu: 'ડાબી કનિષ્ઠા (L5)', lobe: 'Occipital', intelligenceKey: 'naturalist' },
  { id: 'R1', hand: 'R', labelHi: 'दायाँ अंगूठा (R1)', labelEn: 'Right Thumb (R1)', labelGu: 'જમણો અંગૂઠો (R1)', lobe: 'Prefrontal', intelligenceKey: 'intrapersonal' },
  { id: 'R2', hand: 'R', labelHi: 'दाईं तर्जनी (R2)', labelEn: 'Right Index (R2)', labelGu: 'જમણી તર્જની (R2)', lobe: 'Frontal', intelligenceKey: 'logical' },
  { id: 'R3', hand: 'R', labelHi: 'दाईं मध्यमा (R3)', labelEn: 'Right Middle (R3)', labelGu: 'જમણી મધ્યમા (R3)', lobe: 'Parietal', intelligenceKey: 'kinesthetic' },
  { id: 'R4', hand: 'R', labelHi: 'दाईं अनामिका (R4)', labelEn: 'Right Ring (R4)', labelGu: 'જમણી અનામિકા (R4)', lobe: 'Temporal', intelligenceKey: 'linguistic' },
  { id: 'R5', hand: 'R', labelHi: 'दाईं कनिष्ठा (R5)', labelEn: 'Right Pinky (R5)', labelGu: 'જમણી કનિષ્ઠા (R5)', lobe: 'Occipital', intelligenceKey: 'spatial' },
];

const PATTERN_WEIGHT: Record<RidgePattern, number> = {
  whorl: 92,
  radial_loop: 86,
  ulnar_loop: 78,
  arch: 72,
};

function PatternIcon({ pattern }: { pattern: RidgePattern }) {
  if (pattern === 'whorl') {
    return (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="16" cy="16" r="12" />
        <circle cx="16" cy="16" r="8" />
        <circle cx="16" cy="16" r="4" />
      </svg>
    );
  }
  if (pattern === 'arch') {
    return (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 24 Q16 6 28 24" />
        <path d="M7 26 Q16 12 25 26" />
        <path d="M10 28 Q16 18 22 28" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 26 C6 10, 22 8, 22 20 C22 25, 16 26, 14 22" />
      <path d="M11 26 C11 15, 19 14, 19 21" />
    </svg>
  );
}

/**
 * Compress uploaded finger/hand photo to <= 900px JPEG for fast mobile upload.
 */
function compressImageFile(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return reject(new Error('EMPTY_IMAGE'));
      const img = new Image();
      img.onerror = () => resolve({ dataUrl: src, mimeType: file.type || 'image/jpeg' });
      img.onload = () => {
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(64, Math.round(img.width * scale));
        const h = Math.max(64, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve({ dataUrl: src, mimeType: file.type || 'image/jpeg' });
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const DmitView: React.FC = () => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [studentName, setStudentName] = useState<string>('');
  const [patterns, setPatterns] = useState<Record<string, RidgePattern>>({
    L1: 'whorl', L2: 'ulnar_loop', L3: 'ulnar_loop', L4: 'whorl', L5: 'ulnar_loop',
    R1: 'whorl', R2: 'whorl', R3: 'ulnar_loop', R4: 'radial_loop', R5: 'arch',
  });
  const [fingerPhotos, setFingerPhotos] = useState<Record<string, string>>({});
  const [scanTarget, setScanTarget] = useState<string>('R1');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<FingerprintScanResult | null>(null);
  const [copied, setCopied] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const perFingerInputRef = useRef<HTMLInputElement>(null);
  const pendingFingerIdRef = useRef<string>('R1');

  const cyclePattern = (fingerId: string) => {
    const order: RidgePattern[] = ['whorl', 'ulnar_loop', 'radial_loop', 'arch'];
    setPatterns((prev) => {
      const next = order[(order.indexOf(prev[fingerId]) + 1) % order.length];
      return { ...prev, [fingerId]: next };
    });
  };

  const patternLabel = (p: RidgePattern) => {
    if (p === 'whorl') return L('चक्र (Whorl)', 'Whorl', 'ચક્ર (Whorl)');
    if (p === 'ulnar_loop') return L('शंख लूप (Loop)', 'Ulnar Loop', 'શંખ લૂપ');
    if (p === 'radial_loop') return L('विपरीत लूप (Radial)', 'Radial Loop', 'વિપરીત લૂપ');
    return L('सीप / चाप (Arch)', 'Arch', 'આર્ચ (Arch)');
  };

  const getTargetLabel = (targetId: string) => {
    if (targetId === 'HAND') {
      return L('पूरे हाथ / एकाधिक उंगलियाँ (Auto Scan)', 'Full Hand / Multiple Fingers (Auto)', 'આખો હાથ / બધી આંગળીઓ');
    }
    const f = FINGERS.find((item) => item.id === targetId);
    return f ? L(f.labelHi, f.labelEn, f.labelGu) : targetId;
  };

  const analyzeUploadedPhoto = async (file: File, targetId: string) => {
    setIsScanning(true);
    setScanError(null);
    try {
      const { dataUrl, mimeType } = await compressImageFile(file);
      const targetLabel = getTargetLabel(targetId);
      const mode = targetId === 'HAND' ? 'hand' : 'single';

      if (targetId !== 'HAND') {
        setFingerPhotos((prev) => ({ ...prev, [targetId]: dataUrl }));
      }

      const endpoints = getUmaApiEndpoints('/api/dmit/analyze-fingerprint');
      let json: any = null;
      let lastErr = '';

      for (const url of endpoints) {
        try {
          const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: dataUrl,
              imageMimeType: mimeType,
              fingerId: targetId === 'HAND' ? 'HAND' : targetId,
              fingerLabel: targetLabel,
              mode,
              lang: cLang,
            }),
          });
          const body = await resp.json().catch(() => null);
          if (resp.ok && body?.ok && body?.data) {
            json = body;
            break;
          }
          lastErr = body?.message || body?.error || `HTTP ${resp.status}`;
        } catch (fetchErr: any) {
          lastErr = fetchErr?.message || 'Network error';
        }
      }

      if (!json?.ok || !json?.data) {
        setScanError(
          lastErr ||
            L(
              'फिंगरप्रिंट फोटो का ऑनलाइन विश्लेषण अभी पूरा नहीं हो सका। कृपया इंटरनेट जांचें या नीचे उंगली कार्ड पर टैप करके पैटर्न चुनें।',
              'Could not complete fingerprint photo analysis right now. Please check connection or tap finger cards manually.',
              'ફિંગરપ્રિન્ટ ફોટો વિશ્લેષણ અત્યારે થઈ શક્યું નથી. ઇન્ટરનેટ તપાસો અથવા નીચે આંગળી કાર્ડ પર ટેપ કરો.'
            )
        );
        return;
      }

      const data = json.data;
      const detectedPattern: RidgePattern = data.detectedPattern || 'ulnar_loop';
      const detectedFingers: { fingerId: string; pattern: RidgePattern }[] = Array.isArray(data.detectedFingers)
        ? data.detectedFingers
        : [];

      // Update finger pattern cards automatically when a finger/hand is detected
      if (data.isFingerprintClear) {
        setPatterns((prev) => {
          const next = { ...prev };
          if (mode === 'hand' && detectedFingers.length > 0) {
            for (const df of detectedFingers) {
              if (df.fingerId && next[df.fingerId]) {
                next[df.fingerId] = df.pattern;
              }
            }
          } else if (targetId !== 'HAND' && next[targetId]) {
            next[targetId] = detectedPattern;
          }
          return next;
        });
      }

      setScanResult({
        targetId,
        targetLabel,
        photoPreview: dataUrl,
        isFingerprintClear: Boolean(data.isFingerprintClear),
        detectedPattern,
        confidence: Number(data.confidence) || 78,
        ridgeObservation: data.ridgeObservation || '',
        personalityAnswer: data.personalityAnswer || '',
        learningAdvice: data.learningAdvice || '',
        careerAnswer: data.careerAnswer || '',
        detectedFingers,
      });
    } catch (err: any) {
      setScanError(
        err?.message ||
          L(
            'फोटो पढ़ने में त्रुटि आई। कृपया स्पष्ट रोशनी में उंगली के सिरे का फोटो लें।',
            'Could not read the photo. Please upload a clear, well-lit fingertip photo.',
            'ફોટો વાંચવામાં ભૂલ આવી. કૃપા કરીને સ્પષ્ટ પ્રકાશમાં ફોટો લો.'
          )
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleMainFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void analyzeUploadedPhoto(file, scanTarget);
  };

  const handlePerFingerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void analyzeUploadedPhoto(file, pendingFingerIdRef.current);
  };

  const triggerPerFingerUpload = (fingerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    pendingFingerIdRef.current = fingerId;
    setScanTarget(fingerId);
    perFingerInputRef.current?.click();
  };

  const report = useMemo(() => {
    // Right hand -> Left Brain (Analytical), Left hand -> Right Brain (Creative)
    const leftHandSum = ['L1', 'L2', 'L3', 'L4', 'L5'].reduce((s, id) => s + PATTERN_WEIGHT[patterns[id]], 0);
    const rightHandSum = ['R1', 'R2', 'R3', 'R4', 'R5'].reduce((s, id) => s + PATTERN_WEIGHT[patterns[id]], 0);
    const total = leftHandSum + rightHandSum || 1;
    const leftBrainPct = Math.round((rightHandSum / total) * 100);
    const rightBrainPct = 100 - leftBrainPct;

    // VAK Learning Style: Occipital (L5+R5)=Visual, Temporal (L4+R4)=Auditory, Parietal (L3+R3)=Kinesthetic
    const visRaw = PATTERN_WEIGHT[patterns.L5] + PATTERN_WEIGHT[patterns.R5];
    const audRaw = PATTERN_WEIGHT[patterns.L4] + PATTERN_WEIGHT[patterns.R4];
    const kinRaw = PATTERN_WEIGHT[patterns.L3] + PATTERN_WEIGHT[patterns.R3];
    const vakTotal = visRaw + audRaw + kinRaw;
    const visualPct = Math.round((visRaw / vakTotal) * 100);
    const auditoryPct = Math.round((audRaw / vakTotal) * 100);
    const kinestheticPct = 100 - visualPct - auditoryPct;

    // 8 Howard Gardner Multiple Intelligences
    const miList = [
      { id: 'logical', name: L('तार्किक व गणितीय (Logical)', 'Logical-Mathematical', 'તાર્કિક અને ગણિતીય'), score: PATTERN_WEIGHT[patterns.R2] },
      { id: 'linguistic', name: L('भाषायी व संवाद (Linguistic)', 'Linguistic & Verbal', 'ભાષાકીય અને સંવાદ'), score: PATTERN_WEIGHT[patterns.R4] },
      { id: 'spatial', name: L('दृश्य व कल्पना (Visual-Spatial)', 'Visual-Spatial', 'દ્રશ્ય અને કલ્પના'), score: Math.round((PATTERN_WEIGHT[patterns.L2] + PATTERN_WEIGHT[patterns.R5]) / 2) },
      { id: 'intrapersonal', name: L('आत्म-नेतृत्व (Intrapersonal)', 'Intrapersonal (Self-Leadership)', 'આત્મ-નેતૃત્વ'), score: PATTERN_WEIGHT[patterns.R1] },
      { id: 'interpersonal', name: L('सामाजिक व टीम (Interpersonal)', 'Interpersonal (People)', 'સામાજિક અને ટીમ'), score: PATTERN_WEIGHT[patterns.L1] },
      { id: 'musical', name: L('संगीत व लय (Musical)', 'Musical & Rhythmic', 'સંગીત અને લય'), score: PATTERN_WEIGHT[patterns.L4] },
      { id: 'kinesthetic', name: L('क्रियात्मक व खेल (Kinesthetic)', 'Bodily-Kinesthetic', 'ક્રિયાત્મક અને રમત'), score: Math.round((PATTERN_WEIGHT[patterns.L3] + PATTERN_WEIGHT[patterns.R3]) / 2) },
      { id: 'naturalist', name: L('प्रकृति व अवलोकन (Naturalist)', 'Naturalist & Observation', 'પ્રકૃતિ અને અવલોકન'), score: PATTERN_WEIGHT[patterns.L5] },
    ].sort((a, b) => b.score - a.score);

    const topIds = miList.slice(0, 3).map((m) => m.id);
    const careerPaths: string[] = [];
    if (topIds.includes('logical')) careerPaths.push(L('इंजीनियरिंग, डेटा साइंस, CA/वित्त, सॉफ्टवेयर', 'Engineering, Data Science, Finance & Software', 'એન્જિનિયરિંગ, ફાઇનાન્સ, સોફ્ટવેર'));
    if (topIds.includes('intrapersonal') || topIds.includes('interpersonal')) careerPaths.push(L('व्यवसाय नेतृत्व, MBA, सिविल सेवा, परामर्श', 'Business Leadership, MBA, Civil Services & Advisory', 'વ્યવસાય નેતૃત્વ, MBA અને સલાહકારી'));
    if (topIds.includes('spatial') || topIds.includes('musical')) careerPaths.push(L('वास्तु-आर्किटेक्चर, डिज़ाइन, मीडिया, कला व संगीत', 'Architecture, Design, Media, Fine Arts & Music', 'આર્કિટેક્ચર, ડિઝાઇન, મીડિયા અને કલા'));
    if (topIds.includes('linguistic')) careerPaths.push(L('कानून, लेखन, शिक्षण, पत्रकारिता व वक्ता', 'Law, Writing, Education, Public Speaking & Law', 'કાયદો, લેખન, શિક્ષણ અને પત્રકારત્વ'));
    if (topIds.includes('kinesthetic') || topIds.includes('naturalist')) careerPaths.push(L('चिकित्सा, खेल, आयुर्वेद, अनुसंधान व पर्यावरण', 'Medicine, Sports, Ayurveda, Life Sciences & Research', 'ચિકિત્સા, રમત, આયુર્વેદ અને સંશોધન'));

    const dominantVAK =
      visualPct >= auditoryPct && visualPct >= kinestheticPct
        ? L('दृश्य (Visual) — चार्ट, चित्र व माइंड-मैप से सबसे तेज़ सीखते हैं।', 'Visual Learner — learns fastest via diagrams, mind-maps, and visual summaries.', 'દ્રશ્ય (Visual) — ચાર્ટ અને ચિત્રોથી સૌથી ઝડપથી શીખે છે.')
        : auditoryPct >= kinestheticPct
        ? L('श्रवण (Auditory) — सुनकर, चर्चा करके व बोलकर दोहराने से श्रेष्ठ याद रहता है।', 'Auditory Learner — excels through lectures, discussions, and spoken recall.', 'શ્રવણ (Auditory) — સાંભળીને અને ચર્ચા કરીને શ્રેષ્ઠ યાદ રહે છે.')
        : L('क्रियात्मक (Kinesthetic) — प्रैक्टिकल प्रयोग व स्वयं करके सीखने में सर्वोत्तम।', 'Kinesthetic Learner — masters concepts fastest through hands-on practice.', 'ક્રિયાત્મક (Kinesthetic) — પ્રેક્ટિકલ કરીને સૌથી ઝડપથી શીખે છે.');

    return { leftBrainPct, rightBrainPct, visualPct, auditoryPct, kinestheticPct, miList, careerPaths, dominantVAK };
  }, [patterns, cLang]);

  const handleCopy = () => {
    const lines = [
      L(`॥ DMIT फिंगरप्रिंट व मल्टीपल इंटेलिजेंस रिपोर्ट${studentName ? ` — ${studentName}` : ''} ॥`, `|| DMIT Multiple Intelligence Report${studentName ? ` — ${studentName}` : ''} ||`, `॥ DMIT મલ્ટિપલ ઇન્ટેલિજન્સ રિપોર્ટ${studentName ? ` — ${studentName}` : ''} ॥`),
      `${L('मस्तिष्क संतुलन:', 'Brain Balance:', 'મગજ સંતુલન:')} Left ${report.leftBrainPct}% | Right ${report.rightBrainPct}%`,
      `${L('सीखने की शैली (VAK):', 'Learning Style (VAK):', 'શીખવાની શૈલી:')} Visual ${report.visualPct}% • Auditory ${report.auditoryPct}% • Kinesthetic ${report.kinestheticPct}%`,
      `${L('शीर्ष ३ बुद्धिमत्ता:', 'Top 3 Intelligences:', 'ટોચની ૩ બુદ્ધિમત્તા:')} ${report.miList.slice(0, 3).map((m) => `${m.name} (${m.score}%)`).join(' | ')}`,
      `${L('करियर मार्गदर्शन:', 'Career Fit:', 'કરિયર માર્ગદર્શન:')} ${report.careerPaths.join(' • ')}`,
    ];
    if (scanResult?.isFingerprintClear && scanResult.personalityAnswer) {
      lines.push('');
      lines.push(`${L('फोटो विश्लेषण उत्तर', 'Photo Scan Answer', 'ફોટો વિશ્લેષણ ઉત્તર')} (${scanResult.targetLabel} — ${patternLabel(scanResult.detectedPattern)}):`);
      lines.push(scanResult.personalityAnswer);
      if (scanResult.careerAnswer) lines.push(scanResult.careerAnswer);
    }
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const targetOptions = [
    {
      value: 'R1',
      label: L('दायाँ अंगूठा (R1 — आत्म-नेतृत्व)', 'Right Thumb (R1 — Self Leadership)', 'જમણો અંગૂઠો (R1)'),
    },
    {
      value: 'L1',
      label: L('बायाँ अंगूठा (L1 — सामाजिक नेतृत्व)', 'Left Thumb (L1 — Interpersonal)', 'ડાબો અંગૂઠો (L1)'),
    },
    {
      value: 'HAND',
      label: L('🖐️ पूरे हाथ / एकाधिक उंगलियाँ (Auto Multi-Scan)', '🖐️ Full Hand / Multiple Fingers (Auto Scan)', '🖐️ આખો હાથ / બધી આંગળીઓ'),
    },
    ...FINGERS.filter((f) => f.id !== 'R1' && f.id !== 'L1').map((f) => ({
      value: f.id,
      label: L(f.labelHi, f.labelEn, f.labelGu),
    })),
  ];

  return (
    <div className="space-y-4 pb-8">
      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleMainFileChange}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleMainFileChange}
        className="hidden"
      />
      <input
        ref={perFingerInputRef}
        type="file"
        accept="image/*"
        onChange={handlePerFingerFileChange}
        className="hidden"
      />

      {/* Header & Fingerprint Photo Scanner */}
      <div className="rounded-2xl border-2 border-[#8C6239]/50 bg-[#FFFDF8] p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2.5">
          <div>
            <h2 className="font-granth text-lg font-black text-[#4A0E0E] flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-[#B56A00]" />
              <span>{L('DMIT फिंगरप्रिंट फोटो व मल्टीपल इंटेलिजेंस विश्लेषण', 'DMIT — Fingerprint Photo & Multiple Intelligence Profiler', 'DMIT ફિંગરપ્રિન્ટ ફોટો અને બુદ્ધિમત્તા વિશ્લેષણ')}</span>
            </h2>
            <p className="text-xs text-[#735133] mt-0.5">
              {L(
                'उंगली/अंगूठे का स्पष्ट फोटो अपलोड करें — ऐप स्वतः पैटर्न (चक्र/शंख लूप/आर्च) पहचानकर तुरंत DMIT उत्तर देगा',
                'Upload a clear fingertip or hand photo — auto-detects Whorl/Loop/Arch ridges and gives instant DMIT guidance',
                'આંગળી કે અંગૂઠાનો સ્પષ્ટ ફોટો અપલોડ કરો — એપ આપમેળે પેટર્ન ઓળખીને તરત જ DMIT ઉત્તર આપશે'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-xl bg-[#6E1409] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? L('कॉपी हुआ', 'Copied', 'કોપી') : L('रिपोर्ट कॉपी', 'Copy Report', 'રિપોર્ટ કોપી')}</span>
          </button>
        </div>

        <input
          type="text"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          placeholder={L('विद्यार्थी / व्यक्ति का नाम (वैकल्पिक)...', 'Student / Person Name (optional)...', 'વિદ્યાર્થી / વ્યક્તિનું નામ (વૈકલ્પિક)...')}
          className="w-full px-3 py-2 rounded-xl border border-[#8C6239]/35 bg-[#FAF2E4] text-xs font-bold text-[#4A0E0E]"
        />

        {/* Fingerprint Photo Upload Scanner Card */}
        <div className="rounded-2xl border-2 border-[#B56A00]/55 bg-gradient-to-br from-[#FAF2E4] to-[#F3E4CA] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-[#4A0E0E] flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-[#B56A00] shrink-0" />
              <span>{L('📸 उंगली / अंगूठे का फोटो अपलोड करके तुरंत उत्तर पाएं', '📸 Upload Finger / Thumb Photo for Instant Analysis', '📸 આંગળીનો ફોટો અપલોડ કરીને તરત ઉત્તર મેળવો')}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-bold text-[#5C3A21] mb-1">
                {L('कौन-सी उंगली स्कैन करनी है:', 'Select Finger to Scan:', 'કઈ આંગળી સ્કેન કરવી છે:')}
              </label>
              <ParchmentSelect
                value={scanTarget}
                onChange={setScanTarget}
                title={L('उंगली चुनें', 'Select Finger', 'આંગળી પસંદ કરો')}
                options={targetOptions}
              />
            </div>

            <div className="sm:col-span-7 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#6E1409] hover:bg-[#520D05] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 transition"
              >
                {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{L('कैमरा से लें', 'Take Photo', 'કેમેરાથી લો')}</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#5C3A21] hover:bg-[#462B17] text-[#FAF2E4] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60 transition"
              >
                {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{L('गैलरी से चुनें', 'Upload Photo', 'ગેલેરીમાંથી લો')}</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#735133] leading-snug">
            {L(
              'टिप: उंगली के ऊपरी पोर (Fingertip) को अच्छी रोशनी में पास से फोकस करके फोटो लें — चक्र, शंख लूप व आर्च रेखाएँ स्पष्ट दिखेंगी।',
              'Tip: Capture a well-lit close-up of the fingertip pad so ridge lines (Whorl, Loop, or Arch) are clearly visible.',
              'ટિપ: સારા પ્રકાશમાં આંગળીના ટેરવાનો નજીકથી સ્પષ્ટ ફોટો લો જેથી રેખાઓ સ્પષ્ટ દેખાય.'
            )}
          </p>

          {/* Scanning Progress */}
          {isScanning && (
            <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#B56A00]/40 flex items-center gap-2.5 text-xs font-bold text-[#5C3A21]">
              <Loader2 className="w-4 h-4 animate-spin text-[#B56A00] shrink-0" />
              <span>
                {L(
                  'फिंगरप्रिंट रेखाओं (चक्र / शंख लूप / आर्च) का विश्लेषण व उत्तर तैयार हो रहा है...',
                  'Analyzing fingerprint ridges (Whorl / Loop / Arch) and preparing your DMIT answer...',
                  'ફિંગરપ્રિન્ટ રેખાઓનું વિશ્લેષણ અને ઉત્તર તૈયાર થઈ રહ્યું છે...'
                )}
              </span>
            </div>
          )}

          {/* Error Banner */}
          {scanError && !isScanning && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}

          {/* AI Photo Analysis Answer Card */}
          {scanResult && !isScanning && (
            <div
              className={`p-3.5 rounded-xl border-2 space-y-2.5 ${
                scanResult.isFingerprintClear
                  ? 'bg-[#FFFDF8] border-emerald-500/60'
                  : 'bg-amber-50 border-amber-400'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={scanResult.photoPreview}
                    alt="Scanned fingerprint"
                    className="w-14 h-14 rounded-xl object-cover border-2 border-[#B56A00] shrink-0 bg-white"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {scanResult.isFingerprintClear ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span className="text-xs font-black text-[#4A0E0E]">
                        {scanResult.targetLabel}
                      </span>
                    </div>
                    {scanResult.isFingerprintClear && (
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#6E1409] text-white text-[11px] font-black">
                          {patternLabel(scanResult.detectedPattern)}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-800">
                          {L('विश्वसनीयता:', 'Match:', 'ચોકસાઈ:')} {scanResult.confidence}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScanResult(null)}
                  className="p-1.5 rounded-lg text-[#8C6239] hover:bg-[#FAF2E4] cursor-pointer shrink-0"
                  aria-label="Clear scan result"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {scanResult.ridgeObservation && (
                <div className="p-2.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/25 text-xs text-[#3E2714]">
                  <strong className="text-[#5C3A21]">{L('रेखा अवलोकन:', 'Ridge Observation:', 'રેખા અવલોકન:')} </strong>
                  <span>{scanResult.ridgeObservation}</span>
                </div>
              )}

              {scanResult.personalityAnswer && (
                <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-[#2C180C] leading-relaxed">
                  <strong className="text-emerald-950 block mb-0.5">
                    ✨ {L('फिंगरप्रिंट विश्लेषण उत्तर (व्यक्तित्व व स्वभाव):', 'Fingerprint Analysis Answer (Personality & Strength):', 'ફિંગરપ્રિન્ટ વિશ્લેષણ ઉત્તર:')}
                  </strong>
                  <span>{scanResult.personalityAnswer}</span>
                </div>
              )}

              {scanResult.isFingerprintClear && (scanResult.learningAdvice || scanResult.careerAnswer) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {scanResult.learningAdvice && (
                    <div className="p-2.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/25 text-[#3E2714]">
                      <strong className="text-[#6E1409] block mb-0.5">
                        📘 {L('सीखने की विधि:', 'Learning Style Tip:', 'શીખવાની રીત:')}
                      </strong>
                      <span>{scanResult.learningAdvice}</span>
                    </div>
                  )}
                  {scanResult.careerAnswer && (
                    <div className="p-2.5 rounded-lg bg-[#FAF2E4] border border-[#8C6239]/25 text-[#3E2714]">
                      <strong className="text-[#6E1409] block mb-0.5">
                        🎯 {L('करियर व कार्यक्षेत्र संकेत:', 'Career Direction:', 'કરિયર સંકેત:')}
                      </strong>
                      <span>{scanResult.careerAnswer}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 10-Finger Interactive Mapper (Photo Upload + Manual Tap Fallback) */}
        <div className="space-y-2">
          <div className="text-[11px] font-black text-[#5C3A21]">
            {L(
              'सभी १० उंगलियाँ — हर कार्ड पर 📷 से उस उंगली का फोटो अपलोड करें या टैप करके पैटर्न बदलें:',
              'All 10 Fingers — tap 📷 on any finger to scan its photo, or tap the card to cycle pattern manually:',
              'બધી ૧૦ આંગળીઓ — 📷 થી ફોટો અપલોડ કરો અથવા કાર્ડ પર ટેપ કરીને પેટર્ન બદલો:'
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {FINGERS.map((f) => {
              const pat = patterns[f.id];
              const thumb = fingerPhotos[f.id];
              return (
                <div
                  key={f.id}
                  onClick={() => cyclePattern(f.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      cyclePattern(f.id);
                    }
                  }}
                  className="p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1.5 bg-[#FAF2E4] hover:border-[#B56A00] relative"
                  style={{
                    borderColor: thumb ? '#15803D' : pat === 'whorl' ? '#6E1409' : 'rgba(140,98,57,0.35)',
                  }}
                >
                  <span className="text-[10px] font-black text-[#8C6239]">{L(f.labelHi, f.labelEn, f.labelGu)}</span>
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={f.id}
                      className="w-9 h-9 rounded-lg object-cover border border-emerald-600 shadow-2xs"
                    />
                  ) : (
                    <span className="text-[#6E1409]"><PatternIcon pattern={pat} /></span>
                  )}
                  <span className="text-[11px] font-black text-[#4A0E0E]">{patternLabel(pat)}</span>
                  <button
                    type="button"
                    onClick={(e) => triggerPerFingerUpload(f.id, e)}
                    disabled={isScanning}
                    className="mt-0.5 px-2 py-1 rounded-lg bg-[#FFFDF8] border border-[#8C6239]/35 hover:border-[#B56A00] text-[10px] font-bold text-[#5C3A21] flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3 h-3 text-[#B56A00]" />
                    <span>{thumb ? L('पुनः फोटो', 'Rescan', 'ફરી ફોટો') : L('फोटो स्कैन', 'Scan', 'ફોટો')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Brain Balance & VAK Learning */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-2.5">
          <h3 className="font-granth text-sm font-black text-[#4A0E0E] flex items-center gap-1.5">
            <Brain className="w-4 h-4 text-[#B56A00]" />
            <span>{L('मस्तिष्क प्रभुत्व (Left vs Right Brain)', 'Brain Hemisphere Dominance', 'મગજ પ્રભુત્વ (Left vs Right)')}</span>
          </h3>
          <div className="flex justify-between text-xs font-black">
            <span className="text-[#6E1409]">{L('बायाँ (तार्किक)', 'Left (Analytical)', 'ડાબું (તાર્કિક)')}: {report.leftBrainPct}%</span>
            <span className="text-amber-700">{L('दायाँ (रचनात्मक)', 'Right (Creative)', 'જમણું (સર્જનાત્મક)')}: {report.rightBrainPct}%</span>
          </div>
          <div className="h-3 rounded-full overflow-hidden flex bg-[#E8D7BC]">
            <div className="bg-[#6E1409] h-full" style={{ width: `${report.leftBrainPct}%` }} />
            <div className="bg-[#D97706] h-full" style={{ width: `${report.rightBrainPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FFFDF8] p-4 space-y-2">
          <h3 className="font-granth text-sm font-black text-[#4A0E0E] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#B56A00]" />
            <span>{L('सीखने की शैली (VAK Learning Style)', 'VAK Learning Style', 'શીખવાની શૈલી (VAK)')}</span>
          </h3>
          <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
            <div className="p-2 rounded-xl bg-[#FAF2E4]">
              <div className="text-[10px] font-bold text-[#8C6239]">Visual</div>
              <div className="font-black text-[#6E1409]">{report.visualPct}%</div>
            </div>
            <div className="p-2 rounded-xl bg-[#FAF2E4]">
              <div className="text-[10px] font-bold text-[#8C6239]">Auditory</div>
              <div className="font-black text-[#6E1409]">{report.auditoryPct}%</div>
            </div>
            <div className="p-2 rounded-xl bg-[#FAF2E4]">
              <div className="text-[10px] font-bold text-[#8C6239]">Kinesthetic</div>
              <div className="font-black text-[#6E1409]">{report.kinestheticPct}%</div>
            </div>
          </div>
          <p className="text-xs text-[#3E2714] font-medium">{report.dominantVAK}</p>
        </div>
      </div>

      {/* 8 Multiple Intelligences Bars */}
      <div className="rounded-2xl border-2 border-[#B56A00]/50 bg-[#FFFDF8] p-4 space-y-2.5 shadow-xs">
        <h3 className="font-granth text-base font-black text-[#4A0E0E]">
          {L('८ बहु-बुद्धिमत्ता स्कोर (8 Multiple Intelligences)', '8 Howard Gardner Multiple Intelligences', '૮ બહુ-બુદ્ધિમત્તા સ્કોર')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {report.miList.map((m, idx) => (
            <div key={m.id} className="p-2.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25 space-y-1">
              <div className="flex justify-between text-xs font-black text-[#4A0E0E]">
                <span>{idx + 1}. {m.name}</span>
                <span className="text-[#6E1409]">{m.score}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8D7BC] overflow-hidden">
                <div className="h-full bg-[#6E1409]" style={{ width: `${m.score}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1 text-xs">
          <div className="font-black text-emerald-950">🎯 {L('उपयुक्त करियर व शिक्षा दिशा:', 'Recommended Study & Career Streams:', 'યોગ્ય કરિયર અને શિક્ષણ દિશા:')}</div>
          <ul className="list-disc list-inside text-[#2C180C] space-y-0.5 font-medium">
            {report.careerPaths.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>

        <p className="text-[11px] text-[#735133] flex items-start gap-1.5 pt-1">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#8C6239]" />
          <span>
            {L(
              'नोट: यह DMIT विश्लेषण शैक्षणिक रुचि, अध्ययन शैली व करियर परामर्श में सहायक आत्म-मूल्यांकन उपकरण है; इसे चिकित्सीय निदान न मानें।',
              'Note: This DMIT profile is an educational & career self-discovery aid and not a medical or clinical diagnostic assessment.',
              'નોંધ: આ DMIT વિશ્લેષણ શૈક્ષણિક અને કરિયર માર્ગદર્શન માટેનું સાધન છે.'
            )}
          </span>
        </p>
      </div>
    </div>
  );
};

export default DmitView;
