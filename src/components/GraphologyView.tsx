import React, { useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import { PenTool, Camera, Sparkles, CheckCircle2, Copy, Check, RefreshCw } from 'lucide-react';

type SlantType = 'right' | 'vertical' | 'left' | 'variable';
type SizeType = 'large' | 'medium' | 'small';
type BaselineType = 'ascending' | 'straight' | 'descending';
type PressureType = 'heavy' | 'medium' | 'light';
type SpacingType = 'wide' | 'balanced' | 'narrow';
type SignatureType = 'underlined' | 'ascending_sig' | 'large_initial' | 'encircled' | 'simple';

export const GraphologyView: React.FC = () => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [personName, setPersonName] = useState<string>('');
  const [slant, setSlant] = useState<SlantType>('right');
  const [size, setSize] = useState<SizeType>('medium');
  const [baseline, setBaseline] = useState<BaselineType>('ascending');
  const [pressure, setPressure] = useState<PressureType>('medium');
  const [spacing, setSpacing] = useState<SpacingType>('balanced');
  const [signature, setSignature] = useState<SignatureType>('underlined');
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPreviewImg(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const report = useMemo(() => {
    const traits: Array<{ label: string; insight: string; score: number }> = [];

    // 1. Slant (Emotional Expression)
    const slantMap: Record<SlantType, { insight: string; score: number }> = {
      right: {
        insight: L('दाईं ओर झुकाव: आप भावुक, मिलनसार, भविष्य-उन्मुख और लोगों से शीघ्र जुड़ने वाले व्यक्तित्व के धनी हैं।', 'Right Slant: Warm, expressive, future-oriented, and naturally people-focused.', 'જમણી બાજુ ઝુકાવ: ભાવુક, મળતાવડા અને ભવિષ્ય-લક્ષી વ્યક્તિત્વ.'),
        score: 88,
      },
      vertical: {
        insight: L('सीधी लिखावट: तर्कशील, आत्म-नियंत्रित, निष्पक्ष निर्णय लेने वाले और संकट में शांत रहने वाले।', 'Vertical Slant: Logical, self-composed, objective decision-maker who stays calm under stress.', 'સીધું લખાણ: તર્કશીલ, સ્વ-નિયંત્રિત અને નિષ્પક્ષ નિર્ણય લેનાર.'),
        score: 90,
      },
      left: {
        insight: L('बाईं ओर झुकाव: अंतर्मुखी, गहन चिंतक, स्वतंत्र व गोपनीयता पसंद करने वाले रणनीतिकार।', 'Left Slant: Introspective, independent thinker who guards emotions and prefers deep focus.', 'ડાબી બાજુ ઝુકાવ: અંતર્મુખી, ઊંડા વિચારક અને સ્વતંત્ર વ્યક્તિત્વ.'),
        score: 78,
      },
      variable: {
        insight: L('बदलता झुकाव: बहुमुखी प्रतिभा व रचनात्मकता, किंतु भावनात्मक स्थिरता हेतु नियमित ध्यान लाभकारी।', 'Variable Slant: Highly adaptable and creative; grounding routines stabilize mood swings.', 'બદલાતો ઝુકાવ: બહુમુખી પ્રતિભા; ભાવનાત્મક સ્થિરતા માટે ધ્યાન લાભદાયી.'),
        score: 74,
      },
    };
    traits.push({ label: L('भावनात्मक स्वभाव (Slant)', 'Emotional Style (Slant)', 'ભાવનાત્મક સ્વભાવ'), ...slantMap[slant] });

    // 2. Letter Size (Social vs Focus)
    const sizeMap: Record<SizeType, { insight: string; score: number }> = {
      large: {
        insight: L('बड़े अक्षर: बहिर्मुखी, बड़े लक्ष्य, मंच-नेतृत्व, व्यापार विस्तार व जन-संपर्क में प्रबल।', 'Large Size: Outgoing, visionary, bold public presence, leadership & sales strength.', 'મોટા અક્ષર: મોટા લક્ષ્ય, નેતૃત્વ અને જનસંપર્કમાં પ્રબળ.'),
        score: 86,
      },
      medium: {
        insight: L('मध्यम अक्षर: व्यावहारिक, संतुलित सामाजिक जीवन, टीम-प्रबंधन व लचीलेपन का श्रेष्ठ गुण।', 'Medium Size: Balanced, adaptable, practical communicator suited to management & business.', 'મધ્યમ અક્ષર: વ્યવહારિક, સંતુલિત અને ટીમ-મેનેજમેન્ટમાં શ્રેષ્ઠ.'),
        score: 91,
      },
      small: {
        insight: L('छोटे अक्षर: तीव्र एकाग्रता, तकनीकी-वैज्ञानिक दक्षता, शोध व सूक्ष्म विश्लेषण की अद्भुत शक्ति।', 'Small Size: Laser focus, analytical brilliance, research, coding, finance & precision work.', 'નાના અક્ષર: તીવ્ર એકાગ્રતા, સંશોધન અને સૂક્ષ્મ વિશ્લેષણ શક્તિ.'),
        score: 89,
      },
    };
    traits.push({ label: L('एकाग्रता व कार्यशैली (Size)', 'Focus & Ambition (Size)', 'એકાગ્રતા અને કાર્યશૈલી'), ...sizeMap[size] });

    // 3. Baseline (Optimism & Resilience)
    const baseMap: Record<BaselineType, { insight: string; score: number }> = {
      ascending: {
        insight: L('ऊपर जाती पंक्ति: आशावादी, उच्च महत्वाकांक्षा, नई ऊर्जा व संकट से उबरने की तीव्र क्षमता।', 'Ascending Baseline: Optimistic, ambitious, resilient spirit with upward career drive.', 'ઊપર જતી લીટી: આશાવાદી, ઉચ્ચ મહત્વાકાંક્ષા અને સકારાત્મક ઊર્જા.'),
        score: 92,
      },
      straight: {
        insight: L('सीधी पंक्ति: अत्यंत अनुशासित, भरोसेमंद, वचन के पक्के व दीर्घकालिक लक्ष्य साधने वाले।', 'Straight Baseline: Highly disciplined, reliable, steady execution and long-term consistency.', 'સીધી લીટી: અત્યંત અનુશાસિત, વિશ્વસનીય અને સ્થિર.'),
        score: 90,
      },
      descending: {
        insight: L('नीचे झुकती पंक्ति: वर्तमान में थकान या अधिक कार्यभार का संकेत — विश्राम व सकारात्मक अभ्यास बढ़ाएँ।', 'Descending Baseline: Signals temporary fatigue or overload — prioritize rest and upward stroke therapy.', 'નીચે ઝૂકતી લીટી: અત્યારે થાક કે તણાવનો સંકેત — આરામ અને સકારાત્મક અભ્યાસ વધારો.'),
        score: 68,
      },
    };
    traits.push({ label: L('आशावाद व मनोबल (Baseline)', 'Mindset & Morale (Baseline)', 'આશાવાદ અને મનોબળ'), ...baseMap[baseline] });

    // 4. Pen Pressure (Vitality & Willpower)
    const pressMap: Record<PressureType, { insight: string; score: number }> = {
      heavy: {
        insight: L('गहरा दबाव: प्रबल संकल्प-शक्ति, तीव्र जीवनी ऊर्जा व गहरी स्मरण शक्ति — क्रोध पर हल्का संयम रखें।', 'Heavy Pressure: Intense willpower, high stamina, passionate commitment; manage stress gently.', 'ઊંડું દબાણ: પ્રબળ સંકલ્પ-શક્તિ અને તીવ્ર ઊર્જા.'),
        score: 84,
      },
      medium: {
        insight: L('मध्यम दबाव: संतुलित ऊर्जा, स्वस्थ तनाव-प्रबंधन और निरंतर कार्यक्षमता।', 'Medium Pressure: Balanced vitality, healthy emotional resilience, and sustainable output.', 'મધ્યમ દબાણ: સંતુલિત ઊર્જા અને સ્વસ્થ કાર્યક્ષમતા.'),
        score: 92,
      },
      light: {
        insight: L('हल्का दबाव: संवेदनशील, आध्यात्मिक, कलात्मक और शांत वातावरण में श्रेष्ठ प्रदर्शन करने वाले।', 'Light Pressure: Sensitive, empathetic, spiritual & creative; thrives in peaceful settings.', 'હળવું દબાણ: સંવેદનશીલ, આધ્યાत्मિક અને કલાત્મક સ્વભાવ.'),
        score: 82,
      },
    };
    traits.push({ label: L('इच्छाशक्ति व ऊर्जा (Pressure)', 'Willpower & Energy (Pressure)', 'ઇચ્છાશક્તિ અને ઊર્જા'), ...pressMap[pressure] });

    // 5. Word Spacing (Boundaries & Trust)
    const spaceMap: Record<SpacingType, { insight: string; score: number }> = {
      wide: {
        insight: L('अधिक अंतर: स्वतंत्रता प्रिय, स्पष्ट विचारक और निजी स्थान का सम्मान करने वाले।', 'Wide Spacing: Values independence, clear boundaries, and thoughtful reflection.', 'વધુ અંતર: સ્વતંત્રતા પ્રિય અને સ્પષ્ટ વિચારક.'),
        score: 85,
      },
      balanced: {
        insight: L('संतुलित अंतर: सहज सामाजिक संबंध, स्पष्ट संवाद और कुशल व्यवहार।', 'Balanced Spacing: Harmonious social intelligence, clarity, and healthy trust.', 'સંતુલિત અંતર: સહજ સામાજિક સંબંધો અને સ્પષ્ટ સંવાદ.'),
        score: 93,
      },
      narrow: {
        insight: L('कम अंतर: लोगों का साथ पसंद करने वाले, सक्रिय और त्वरित प्रतिक्रिया देने वाले।', 'Narrow Spacing: Warm, gregarious, energetic, and thrives around people.', 'ઓછું અંતર: લોકોનો સાથ પસંદ કરનાર અને સક્રિય.'),
        score: 80,
      },
    };
    traits.push({ label: L('सामाजिक संबंध (Spacing)', 'Social Boundaries (Spacing)', 'સામાજિક સંબંધ'), ...spaceMap[spacing] });

    // 6. Signature Analysis (Public Image & Wealth)
    const sigMap: Record<SignatureType, { insight: string; therapy: string }> = {
      underlined: {
        insight: L('नीचे रेखा (Underlined Signature): आत्म-निर्भर, स्वाभिमानी और मजबूत आधार पर सफलता बनाने वाले।', 'Underlined Signature: Self-reliant, confident achiever building on a solid reputation.', 'નીચે લીટીવાળી સહી: આત્મનિર્ભર અને મજબૂત આત્મવિશ્વાસ.'),
        therapy: L('रेखा सीधी व बाएँ से दाएँ हल्की ऊपर की ओर रखें; अक्षरों को न काटें।', 'Keep the underline crisp, upward-tilted, and never crossing through letters.', 'લીટી સીધી અને સહેજ ઉપર તરફ રાખો; અક્ષરોને કાપશો નહીં.'),
      },
      ascending_sig: {
        insight: L('ऊपर उठते हस्ताक्षर: तीव्र प्रगति, नेतृत्व, व्यवसाय वृद्धि व भाग्य-उन्नति का उत्कृष्ट चिह्न।', 'Ascending Signature: Hallmark of ambition, rapid growth, entrepreneurship, and optimism.', 'ઊપર જતી સહી: ઝડપી પ્રગતિ, નેતૃત્વ અને ભાગ્ય-ઉન્નતિનું શ્રેષ્ઠ ચિહ્ન.'),
        therapy: L('हस्ताक्षर का कोण १०°–२०° ऊपर रखें और अंत में स्पष्ट पूर्णता दें।', 'Maintain a gentle 10°–20° upward angle with legible clarity.', 'સહીનો ખૂણો ૧૦°–૨૦° ઉપર રાખો.'),
      },
      large_initial: {
        insight: L('बड़ा प्रथम अक्षर: उच्च आत्म-सम्मान, प्रभावशाली व्यक्तित्व व मंच/व्यापार में नेतृत्व क्षमता।', 'Large First Initial: Strong self-worth, commanding presence, and natural executive aura.', 'મોટો પ્રથમ અક્ષર: ઉચ્ચ આત્મસન્માન અને પ્રભાવશાળી વ્યક્તિત્વ.'),
        therapy: L('प्रथम अक्षर के बाद शेष नाम भी पठनीय रखें ताकि टीम व परिवार से जुड़ाव बढ़े।', 'Keep remaining letters readable to balance authority with approachability.', 'બાકીનું નામ પણ સ્પષ્ટ વાંચી શકાય તેવું રાખો.'),
      },
      encircled: {
        insight: L('गोले में बंद हस्ताक्षर: सुरक्षात्मक स्वभाव — कभी-कभी नए अवसरों के प्रति संकोच लाता है।', 'Encircled Signature: Protective instinct; may unintentionally limit open expansion.', 'ગોળામાં બંધ સહી: સુરક્ષાત્મક સ્વભાવ — નવા અવસર માટે ખુલ્લાપણું જરૂરી.'),
        therapy: L('ग्राफोथेरेपी: २१ दिन तक हस्ताक्षर के चारों ओर गोला बनाना बंद करें और नीचे सीधी रेखा खींचें।', 'Graphotherapy: Stop enclosing your signature for 21 days; switch to a clean open underline.', 'ગ્રાફોથેરાપી: ૨૧ દિવસ સુધી સહી પર ગોળું કરવાનું બંધ કરી નીચે સીધી લીટી કરો.'),
      },
      simple: {
        insight: L('सरल व स्पष्ट हस्ताक्षर: ईमानदार, पारदर्शी, विश्वसनीय और कथनी-करनी में एकरूप।', 'Clear Simple Signature: Transparent, trustworthy, authentic alignment between inner and public self.', 'સરળ અને સ્પષ્ટ સહી: ઈમાનદાર, પારદર્શક અને વિશ્વસનીય.'),
        therapy: L('हस्ताक्षर के नीचे एक स्वच्छ सपोर्ट लाइन जोड़ने से आर्थिक व सामाजिक प्रभाव और बढ़ता है।', 'Adding a clean base underline further strengthens career visibility and wealth flow.', 'સહી નીચે એક સ્વચ્છ લીટી ઉમેરવાથી આર્થિક પ્રભાવ વધુ વધે છે.'),
      },
    };

    const avgScore = Math.round(traits.reduce((a, b) => a + b.score, 0) / traits.length);
    const careerHint =
      size === 'small' && slant === 'vertical'
        ? L('सॉफ्टवेयर, वित्त, शोध, ज्योतिष-विश्लेषण, कानून व इंजीनियरिंग', 'Finance, Tech, Research, Analytics, Law & Engineering', 'સોફ્ટવેર, ફાઇનાન્સ, સંશોધન અને એન્જિનિયરिंग')
        : size === 'large' || slant === 'right'
        ? L('व्यवसाय नेतृत्व, शिक्षा, परामर्श, मार्केटिंग, मीडिया व जन-सेवा', 'Entrepreneurship, Consulting, Teaching, Media & Public Leadership', 'વ્યવસાય નેતૃત્વ, શિક્ષણ, સલાહકારી અને માર્કેટિંગ')
        : L('प्रबंधन, प्रशासन, रचनात्मक कला, हीलिंग व स्वतंत्र व्यवसाय', 'Management, Creative Arts, Wellness, Strategy & Independent Business', 'મેનેજમેન્ટ, કલા, વહીવટ અને સ્વતંત્ર વ્યવસાય');

    return {
      traits,
      avgScore,
      signatureInsight: sigMap[signature].insight,
      therapyPlan: [
        sigMap[signature].therapy,
        baseline === 'descending'
          ? L('२१ दिन तक सादे सफेद कागज पर प्रतिदिन १० पंक्तियाँ हल्की ऊपर की ओर लिखें (ऊर्जा व आत्मबल हेतु)।', 'For 21 days, write 10 lines daily on unruled paper sloping gently upward to boost morale.', '૨૧ દિવસ સુધી કોરા કાગળ પર ૧૦ લીટી સહેજ ઉપર તરફ લખો.')
          : L('अक्षर "t" की आड़ी रेखा ऊपर की ओर स्पष्ट व संतुलित खींचें — उच्च लक्ष्य सिद्धि बढ़ती है।', 'Cross letter "t" bars high, crisp, and straight to reinforce high goal achievement.', 'અક્ષર "t" ની આડી લીટી ઉપર અને સ્પષ્ટ ખેંચો — ઉચ્ચ લક્ષ્ય સિદ્ધિ વધે છે.'),
        L('अक्षर "i" का बिंदु ठीक ऊपर गोल लगाएँ — स्मरण शक्ति व सूक्ष्म ध्यान तीव्र होता है।', 'Place "i" dots cleanly and directly above the stem to sharpen memory and detail focus.', 'અક્ષર "i" નું ટપકું બરાબર ઉપર ગોળ મૂકો — એકાગ્રતા વધે છે.'),
      ],
      careerHint,
    };
  }, [slant, size, baseline, pressure, spacing, signature, cLang]);

  const handleCopy = () => {
    const lines = [
      L(`॥ हस्तलेखन विज्ञान (Graphology) रिपोर्ट${personName ? ` — ${personName}` : ''} ॥`, `|| Graphology Analysis Report${personName ? ` — ${personName}` : ''} ||`, `॥ હસ્તલેખન વિજ્ઞાન રિપોર્ટ${personName ? ` — ${personName}` : ''} ॥`),
      `${L('समग्र स्कोर:', 'Overall Harmony Score:', 'કુલ સ્કોર:')} ${report.avgScore}/100`,
      ...report.traits.map((t) => `• ${t.label}: ${t.insight}`),
      `• ${L('हस्ताक्षर विश्लेषण:', 'Signature:', 'સહી વિશ્લેષણ:')} ${report.signatureInsight}`,
      `• ${L('उपयुक्त करियर:', 'Best Career Paths:', 'યોગ્ય કરિયર:')} ${report.careerHint}`,
    ].join('\n');
    navigator.clipboard?.writeText(lines).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderChipGroup = <T extends string>(
    label: string,
    value: T,
    onChange: (v: T) => void,
    options: Array<{ id: T; text: string }>
  ) => (
    <div className="space-y-1">
      <div className="text-[11px] font-black text-[#5C3A21]">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer"
              style={{
                backgroundColor: active ? '#6E1409' : '#FAF2E4',
                color: active ? '#FFFFFF' : '#4A0E0E',
                borderColor: active ? '#6E1409' : 'rgba(140,98,57,0.35)',
              }}
            >
              {opt.text}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Header + Photo Upload */}
      <div className="rounded-2xl border-2 border-[#8C6239]/50 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2.5">
          <div>
            <h2 className="font-granth text-lg font-black text-[#4A0E0E] flex items-center gap-2">
              <PenTool className="w-5 h-5 text-[#B56A00]" />
              <span>{L('हस्तलेखन व हस्ताक्षर विज्ञान (Graphology)', 'Graphology — Handwriting & Signature Analysis', 'હસ્તલેખન અને સહી વિજ્ઞાન (Graphology)')}</span>
            </h2>
            <p className="text-xs text-[#735133] mt-0.5">
              {L('लिखावट की फोटो अपलोड करें व स्ट्रोक लक्षण चुनकर संपूर्ण व्यक्तित्व, करियर व २१-दिवसीय ग्राफोथेरेपी रिपोर्ट पाएं', 'Upload a handwriting photo and select stroke patterns for personality, career & 21-day Graphotherapy report', 'લખાણનો ફોટો અપલોડ કરો અને લક્ષણો પસંદ કરી વ્યક્તિત્વ અને કરિયર રિપોર્ટ મેળવો')}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-[#F4E8D1] border border-[#8C6239]/40 text-[#4A0E0E] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{L('लिखावट फोटो', 'Sample Photo', 'લખાણ ફોટો')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-xl bg-[#6E1409] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? L('कॉपी हुआ', 'Copied', 'કોપી') : L('कॉपी', 'Copy', 'કોપી')}</span>
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
        </div>

        <input
          type="text"
          value={personName}
          onChange={(e) => setPersonName(e.target.value)}
          placeholder={L('व्यक्ति का नाम (वैकल्पिक)...', 'Person Name (optional)...', 'વ્યક્તિનું નામ (વૈકલ્પિક)...')}
          className="w-full px-3 py-2 rounded-xl border border-[#8C6239]/35 bg-[#FAF2E4] text-xs font-bold text-[#4A0E0E]"
        />

        {previewImg && (
          <div className="relative rounded-xl overflow-hidden border border-[#8C6239]/40 bg-black/5 p-2 flex items-center justify-between gap-3">
            <img src={previewImg} alt="Handwriting sample" className="h-24 w-auto rounded-lg object-contain border border-white shadow-xs" />
            <div className="flex-1 text-xs text-[#5C3A21] font-medium">
              {L('सैंपल फ़ोटो लोड हो गई है — अब नीचे लिखावट के झुकाव, आकार व हस्ताक्षर का मिलान चुनें।', 'Sample photo loaded — match slant, size, baseline & signature below for instant analysis.', 'ફોટો લોડ થયો છે — નીચે લખાણના લક્ષણો પસંદ કરો.')}
            </div>
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="p-1.5 rounded-lg bg-white border border-[#8C6239]/30 text-[#6E1409] cursor-pointer"
              title="Clear"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Interactive 6-Stroke Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {renderChipGroup(L('१. लिखावट का झुकाव (Slant)', '1. Handwriting Slant', '૧. લખાણનો ઝુકાવ'), slant, setSlant, [
            { id: 'right', text: L('दायाँ ↗', 'Right ↗', 'જમણો ↗') },
            { id: 'vertical', text: L('सीधा ↑', 'Vertical ↑', 'સીધો ↑') },
            { id: 'left', text: L('बायाँ ↖', 'Left ↖', 'ડાબો ↖') },
            { id: 'variable', text: L('बदलता ⇄', 'Variable ⇄', 'બદલાતો ⇄') },
          ])}
          {renderChipGroup(L('२. अक्षरों का आकार (Size)', '2. Letter Size', '૨. અક્ષરોનું કદ'), size, setSize, [
            { id: 'large', text: L('बड़ा (Large)', 'Large', 'મોટું') },
            { id: 'medium', text: L('मध्यम (Medium)', 'Medium', 'મધ્યમ') },
            { id: 'small', text: L('छोटा (Small)', 'Small', 'નાનું') },
          ])}
          {renderChipGroup(L('३. पंक्ति की दिशा (Baseline)', '3. Baseline Direction', '૩. લીટીની દિશા'), baseline, setBaseline, [
            { id: 'ascending', text: L('ऊपर जाती ↗', 'Ascending ↗', 'ઊપર જતી ↗') },
            { id: 'straight', text: L('सीधी →', 'Straight →', 'સીધી →') },
            { id: 'descending', text: L('नीचे झुकती ↘', 'Descending ↘', 'નીચે જતી ↘') },
          ])}
          {renderChipGroup(L('४. कलम का दबाव (Pressure)', '4. Pen Pressure', '૪. પેનનું દબાણ'), pressure, setPressure, [
            { id: 'heavy', text: L('गहरा (Heavy)', 'Heavy', 'ઊંડું') },
            { id: 'medium', text: L('संतुलित (Medium)', 'Medium', 'મધ્યમ') },
            { id: 'light', text: L('हल्का (Light)', 'Light', 'હળવું') },
          ])}
          {renderChipGroup(L('५. शब्दों के बीच अंतर (Spacing)', '5. Word Spacing', '૫. શબ્દો વચ્ચે અંતર'), spacing, setSpacing, [
            { id: 'wide', text: L('अधिक (Wide)', 'Wide', 'વધુ') },
            { id: 'balanced', text: L('संतुलित', 'Balanced', 'સંતુલિત') },
            { id: 'narrow', text: L('कम (Narrow)', 'Narrow', 'ઓછું') },
          ])}
          {renderChipGroup(L('६. हस्ताक्षर शैली (Signature)', '6. Signature Style', '૬. સહીની શૈલી'), signature, setSignature, [
            { id: 'underlined', text: L('नीचे रेखा', 'Underlined', 'નીચે લીટી') },
            { id: 'ascending_sig', text: L('ऊपर उठता', 'Ascending', 'ઊપર જતી') },
            { id: 'large_initial', text: L('बड़ा प्रथम अक्षर', 'Large Initial', 'મોટો પ્રથમ અક્ષર') },
            { id: 'encircled', text: L('गोले में बंद', 'Encircled', 'ગોળામાં બંધ') },
            { id: 'simple', text: L('सरल व स्पष्ट', 'Simple Clear', 'સરળ સ્પષ્ટ') },
          ])}
        </div>
      </div>

      {/* Live Generated Report */}
      <div className="rounded-2xl border-2 border-[#B56A00]/55 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2">
          <h3 className="font-granth font-black text-base text-[#4A0E0E] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#B56A00]" />
            <span>{L('संपूर्ण व्यक्तित्व व ग्राफोथेरेपी रिपोर्ट', 'Complete Graphology & Graphotherapy Report', 'સંપૂર્ણ વ્યક્તિત્વ અને ગ્રાફોથેરાપી રિપોર્ટ')}</span>
          </h3>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-black tabular-nums">
            {report.avgScore}/100
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {report.traits.map((t) => (
            <div key={t.label} className="p-3 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25 space-y-1">
              <div className="flex items-center justify-between text-xs font-black text-[#6E1409]">
                <span>{t.label}</span>
                <span>{t.score}%</span>
              </div>
              <p className="text-xs text-[#2C180C] leading-relaxed">{t.insight}</p>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1 text-xs">
          <div className="font-black text-[#6E1409]">✍️ {L('हस्ताक्षर फलित (Signature Reading):', 'Signature Analysis:', 'સહી ફળિત:')}</div>
          <p className="text-[#2C180C] font-medium">{report.signatureInsight}</p>
          <div className="pt-1 font-bold text-[#5C3A21]">
            💼 {L('सर्वोत्तम करियर क्षेत्र:', 'Top Career Fit:', 'શ્રેષ્ઠ કરિયર ક્ષેત્ર:')} {report.careerHint}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1.5 text-xs">
          <div className="font-black text-emerald-950 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>{L('२१-दिवसीय ग्राफोथेरेपी सुधार अभ्यास (Graphotherapy):', '21-Day Graphotherapy Exercises:', '૨૧-દિવસીય ગ્રાફોથેરાપી અભ્યાસ:')}</span>
          </div>
          <ul className="space-y-1 text-[#2C180C] list-disc list-inside">
            {report.therapyPlan.map((step, i) => (
              <li key={i} className="leading-relaxed">{step}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default GraphologyView;
