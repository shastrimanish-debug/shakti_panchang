import React, { useMemo, useState } from 'react';
import { useLanguage } from '../i18n';
import { Fingerprint, Brain, Sparkles, Copy, Check, Info } from 'lucide-react';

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

export const DmitView: React.FC = () => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [studentName, setStudentName] = useState<string>('');
  const [patterns, setPatterns] = useState<Record<string, RidgePattern>>({
    L1: 'whorl', L2: 'ulnar_loop', L3: 'ulnar_loop', L4: 'whorl', L5: 'ulnar_loop',
    R1: 'whorl', R2: 'whorl', R3: 'ulnar_loop', R4: 'radial_loop', R5: 'arch',
  });
  const [copied, setCopied] = useState(false);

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
    const txt = [
      L(`॥ DMIT मल्टीपल इंटेलिजेंस रिपोर्ट${studentName ? ` — ${studentName}` : ''} ॥`, `|| DMIT Multiple Intelligence Report${studentName ? ` — ${studentName}` : ''} ||`, `॥ DMIT મલ્ટિપલ ઇન્ટેલિજન્સ રિપોર્ટ${studentName ? ` — ${studentName}` : ''} ॥`),
      `${L('मस्तिष्क संतुलन:', 'Brain Balance:', 'મગજ સંતુલન:')} Left ${report.leftBrainPct}% | Right ${report.rightBrainPct}%`,
      `${L('सीखने की शैली (VAK):', 'Learning Style (VAK):', 'શીખવાની શૈલી:')} Visual ${report.visualPct}% • Auditory ${report.auditoryPct}% • Kinesthetic ${report.kinestheticPct}%`,
      `${L('शीर्ष ३ बुद्धिमत्ता:', 'Top 3 Intelligences:', 'ટોચની ૩ બુદ્ધિમત્તા:')} ${report.miList.slice(0, 3).map((m) => `${m.name} (${m.score}%)`).join(' | ')}`,
      `${L('करियर मार्गदर्शन:', 'Career Fit:', 'કરિયર માર્ગદર્શન:')} ${report.careerPaths.join(' • ')}`,
    ].join('\n');
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header & Input */}
      <div className="rounded-2xl border-2 border-[#8C6239]/50 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2.5">
          <div>
            <h2 className="font-granth text-lg font-black text-[#4A0E0E] flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-[#B56A00]" />
              <span>{L('DMIT फिंगरप्रिंट व मल्टीपल इंटेलिजेंस विश्लेषण', 'DMIT — 10-Finger Multiple Intelligence Profiler', 'DMIT ફિંગરપ્રિंट અને બુદ્ધિમત્તા વિશ્લેષણ')}</span>
            </h2>
            <p className="text-xs text-[#735133] mt-0.5">
              {L('दोनों हाथों की १० उंगलियों के पैटर्न (चक्र/शंख लूप/आर्च) पर टैप करके मस्तिष्क संतुलन, VAK लर्निंग व करियर रिपोर्ट पाएं', 'Tap each of the 10 fingers to match Whorl / Loop / Arch patterns for Brain Balance, VAK Learning & 8 Intelligences', 'બંને હાથની ૧૦ આંગળીઓના પેટર્ન પસંદ કરીને મગજ સંતુલન, VAK અને કરિયર રિપોર્ટ મેળવો')}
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

        {/* 10-Finger Interactive Mapper */}
        <div className="space-y-2">
          <div className="text-[11px] font-black text-[#5C3A21]">
            {L('किसी भी उंगली पर टैप करके पैटर्न बदलें (चक्र → शंख लूप → विपरीत लूप → सीप/आर्च):', 'Tap any finger to cycle pattern (Whorl → Ulnar Loop → Radial Loop → Arch):', 'કોઈપણ આંગળી પર ટેપ કરીને પેટર્ન બદલો:')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {FINGERS.map((f) => {
              const pat = patterns[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => cyclePattern(f.id)}
                  className="p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 bg-[#FAF2E4] hover:border-[#B56A00]"
                  style={{
                    borderColor: pat === 'whorl' ? '#6E1409' : 'rgba(140,98,57,0.35)',
                  }}
                >
                  <span className="text-[10px] font-black text-[#8C6239]">{L(f.labelHi, f.labelEn, f.labelGu)}</span>
                  <span className="text-[#6E1409]"><PatternIcon pattern={pat} /></span>
                  <span className="text-[11px] font-black text-[#4A0E0E]">{patternLabel(pat)}</span>
                </button>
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
