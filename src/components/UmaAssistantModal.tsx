import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { VedicPanchangData, KundaliData } from '../types';
import { DISHASHOOL_MAP, TRAVEL_REMEDIES } from '../services/disha';
import { getDayChoghadiya, getCurrentChoghadiya, getInauspiciousWindows, getAuspiciousWindows } from '../services/choghadiya';
import { askUma, AskUmaResponse, pingUmaServer, UmaActionType, isNumerologyQuery } from '@/lib/uma';
import { UmaVoice } from '@/lib/umaSpeech';
import { umaVoice, UmaVoiceTone, UMA_TONES, ToneConfig } from '../services/UmaVoiceService';
import { Capacitor } from '@capacitor/core';
import { analyzeKundali, SIGN_LORDS } from '../services/predictions';
import { buildMicroAstrologyContextPrompt, buildMicroAstrologyProfile } from '../services/umaMicroAstrology';
import { getAstrologerBranding, getSavedKundaliProfiles, saveKundaliProfile } from '../services/storage';
import {
  downloadUmaConsultationPdf,
  formatWhatsAppConsultationMessage,
  openWhatsAppShare,
} from '../services/umaConsultationPdf';
import { PdfSuccessModal, PdfSuccessInfo } from './PdfSuccessModal';
import { UpayParchiModal } from './UpayParchiModal';
import { ParchmentSelect } from './ParchmentSelect';
import { VedicDatePickerModal } from './VedicDateTimePickerModals';
import { calculateKundali } from '../services/kundali';
import { searchGlobalCities } from '../services/globalCities';
import { useLanguage } from '../i18n';
import { trPlanet, trRashi, trVedic, trWeekday } from '../i18n/vedicTranslate';

function pickL<T>(lang: string, hi: T, en: T, gu: T): T {
  const c = (lang || 'hi').slice(0, 2).toLowerCase();
  if (c === 'en') return en;
  if (c === 'gu') return gu;
  return hi;
}

function renderInlineSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#5C1414]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-[#F4E8D1] text-[#7A1D1D] text-[0.9em] font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderUmaFormattedText(raw: string): React.ReactNode {
  const lines = raw.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (/^#{1,3}\s+/.test(trimmed)) {
      const headingText = trimmed.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '');
      return (
        <div key={idx} className="font-bold text-[#7A1D1D] mt-2.5 mb-1 text-[1.03em]">
          {headingText}
        </div>
      );
    }
    if (trimmed === '---' || trimmed === '***') {
      return <hr key={idx} className="my-2 border-[#8C6239]/25" />;
    }
    if (/^\*\s+/.test(trimmed)) {
      return (
        <div key={idx} className="pl-2 flex items-start gap-1.5 my-0.5">
          <span className="text-[#B56A00] font-bold">•</span>
          <span>{renderInlineSegments(trimmed.replace(/^\*\s+/, ''))}</span>
        </div>
      );
    }
    if (trimmed === '') {
      return <div key={idx} className="h-2" />;
    }
    return (
      <div key={idx} className="leading-relaxed">
        {renderInlineSegments(line)}
      </div>
    );
  });
}
import {
  X,
  ArrowLeft,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  UserCheck,
  AlertCircle,
  Radio,
  FileText,
  Share2,
  Download,
  MessageSquare,
  Phone,
  User,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Heart,
  Briefcase,
  Coins,
  Shield,
  Clock,
  Sparkle,
  Calendar,
  MapPin,
  UserPlus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'uma';
  text: string;
  timestamp: Date;
  source?: 'gemini' | 'grok' | 'openrouter' | 'local_vedic';
  actionPayload?: {
    type: UmaActionType;
    label: string;
  };
}

interface UmaAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  panchang: VedicPanchangData;
  activeKundali: KundaliData | null;
  onNavigateTab?: (tabId: string) => void;
  isAudioEnabled?: boolean;
  locationName?: string;
  initialPrompt?: string | null;
  onSelectKundali?: (kundali: KundaliData) => void;
}

const getCategoryTabs = (lang: string) => [
  { id: 'all', label: pickL(lang, 'समस्त प्रश्न', 'All Topics', 'બધા પ્રશ્નો') },
  { id: 'numerology', label: pickL(lang, '🔢 अंक ज्योतिष', '🔢 Numerology', '🔢 અંક જ્યોતિષ') },
  { id: 'kundali', label: pickL(lang, 'कुंडली व फलादेश', 'Horoscope & Reading', 'કુંડળી અને ફળાદેશ') },
  { id: 'upay', label: pickL(lang, 'सात्विक उपाय', 'Vedic Remedies', 'સાત્વિક ઉપાય') },
  { id: 'career', label: pickL(lang, 'करियर व धन', 'Career & Wealth', 'કારકિર્દી અને ધન') },
  { id: 'vivah', label: pickL(lang, 'विवाह व दांपत्य', 'Marriage & Love', 'લગ્ન અને દામ્પત્ય') },
  { id: 'muhurat', label: pickL(lang, 'मुहूर्त व राहुकाल', 'Muhurat & Rahu Kaal', 'મુહૂર્ત અને રાહુકાળ') },
  { id: 'yatra', label: pickL(lang, 'यात्रा व दिशाशूल', 'Travel & Dishashool', 'યાત્રા અને દિશાશૂળ') },
];

const getBotQuickTopics = (lang: string) => [
  {
    id: 'numerology',
    label: pickL(lang, '🔢 मूलांक, भाग्यांक व नाम सुधार', '🔢 Mulank, Bhagyank & Name Spelling', '🔢 મૂલાંક, ભાગ્યાંક અને નામ સુધારણા'),
    prompt: pickL(lang, 'मेरे मूलांक, भाग्यांक, नामांक स्पेलिंग व लो-शू चक्र का सम्पूर्ण फलादेश और उपाय बताएं', 'Analyze my Mulank, Bhagyank, Chaldean name spelling, Lo Shu Grid Rajyogas, and remedies', 'મારા મૂલાંક, ભાગ્યાંક, નામાંક સ્પેલિંગ અને લો-શૂ ચક્રનું સંપૂર્ણ ફળાદેશ અને ઉપાય જણાવો'),
  },
  {
    id: 'vivah',
    label: pickL(lang, '💍 विवाह व मांगलिक विचार', '💍 Marriage & Manglik Check', '💍 લગ્ન અને માંગલિક વિચાર'),
    prompt: pickL(lang, 'मेरी कुंडली में विवाह योग, दांपत्य सुख व मांगलिक परिहार', 'Check marriage yogas, married life harmony, and Manglik remedies in my chart', 'મારી કુંડળીમાં લગ્ન યોગ, દામ્પત્ય સુખ અને માંગલિક પરિહાર'),
  },
  {
    id: 'career',
    label: pickL(lang, '💼 नौकरी व पदोन्नति योग', '💼 Job & Promotion Yogas', '💼 નોકરી અને બઢતી યોગ'),
    prompt: pickL(lang, 'दशम भाव, नौकरी में पदोन्नति, स्थानांतरण व कार्यक्षेत्र फलादेश', 'Analyze 10th house career, job promotion, transfer, and work growth in my chart', 'દશમ ભાવ, નોકરીમાં બઢતી, બદલી અને કાર્યક્ષેત્ર ફળાદેશ'),
  },
  {
    id: 'dhan',
    label: pickL(lang, '💰 व्यापार, धन लाभ व ऋण मुक्ति', '💰 Business, Wealth & Debt Relief', '💰 વેપાર, ધન લાભ અને દેવા મુક્તિ'),
    prompt: pickL(lang, 'धन भाव, व्यापार में समृद्धि व आर्थिक उन्नति के सात्विक उपाय', 'Analyze wealth houses, business prosperity, debt relief, and sattvic remedies', 'ધન ભાવ, વેપારમાં સમૃદ્ધિ અને આર્થિક ઉન્નતિના સાત્વિક ઉપાય'),
  },
  {
    id: 'health',
    label: pickL(lang, '🩺 स्वास्थ्य रक्षा व महामृत्युंजय', '🩺 Health & Mahamrityunjaya', '🩺 સ્વાસ્થ્ય રક્ષા અને મહામૃત્યુંજય'),
    prompt: pickL(lang, 'स्वास्थ्य रक्षा, अरिष्ट निवारण एवं महामृत्युंजय जप विधान', 'Health protection, planetary affliction relief, and Mahamrityunjaya mantra guidance', 'સ્વાસ્થ્ય રક્ષા, અરિષ્ટ નિવારણ અને મહામૃત્યુંજય જપ વિધાન'),
  },
  {
    id: 'sadesati',
    label: pickL(lang, '🪐 शनि साढ़ेसाती व ढैया फल', '🪐 Shani Sade Sati & Dhaiya', '🪐 શનિ સાડાસાતી અને ઢૈયા ફળ'),
    prompt: pickL(lang, 'शनि की साढ़ेसाती का प्रभाव, चरण व कष्ट निवारण के अचूक उपाय', 'Analyze Shani Sade Sati phase impact and authentic remedies for relief', 'શનિની સાડાસાતીનો પ્રભાવ, ચરણ અને કષ્ટ નિવારણના અચૂક ઉપાય'),
  },
  {
    id: 'ratna',
    label: pickL(lang, '💎 भाग्य रत्न व रुद्राक्ष परामर्श', '💎 Lucky Gemstone & Rudraksha', '💎 ભાગ્ય રત્ન અને રુદ્રાક્ષ પરામર્શ'),
    prompt: pickL(lang, 'मेरी कुंडली व मूलांक के अनुसार सर्वोत्तम भाग्य रत्न, धातु व रुद्राक्ष', 'Recommend the best gemstone, metal, and Rudraksha per my horoscope and Mulank', 'મારી કુંડળી અને મૂલાંક મુજબ શ્રેષ્ઠ ભાગ્ય રત્ન, ધાતુ અને રુદ્રાક્ષ'),
  },
  {
    id: 'muhurat',
    label: pickL(lang, '⏰ आज का शुभ मुहूर्त व चौघड़िया', '⏰ Today’s Muhurat & Choghadiya', '⏰ આજનું શુભ મુહૂર્ત અને ચોઘડિયા'),
    prompt: pickL(lang, 'आज का अमृत चौघड़िया, अभिजित मुहूर्त व शुभ कार्य समय', 'Show today’s Amrit Choghadiya, Abhijit Muhurat, and auspicious timings', 'આજનું અમૃત ચોઘડિયું, અભિજિત મુહૂર્ત અને શુભ કાર્ય સમય'),
  },
];

const getSuggestionsMap = (lang: string): Record<string, string[]> => ({
  all: [
    pickL(lang, 'मेरे मूलांक, भाग्यांक व नामांक का सम्पूर्ण फलादेश व लो-शू राजयोग बताओ', 'Show my complete Mulank, Bhagyank, Namank & Lo Shu Rajyoga reading', 'મારા મૂલાંક, ભાગ્યાંક અને નામાંકનું સંપૂર્ણ ફળાદેશ અને લો-શૂ રાજયોગ જણાવો'),
    pickL(lang, 'मेरी सम्पूर्ण कुंडली चेक करके फलादेश व उपाय बताओ', 'Analyze my complete birth chart with predictions and remedies', 'મારી સંપૂર્ણ કુંડળી તપાસીને ફળાદેશ અને ઉપાય જણાવો'),
    pickL(lang, 'मेरे नाम की स्पेलिंग और मोबाइल नंबर को भाग्यशाली कैसे बनाएं?', 'How to make my name spelling and mobile number lucky?', 'મારા નામની સ્પેલિંગ અને મોબાઇલ નંબરને ભાગ્યશાળી કેવી રીતે બનાવવા?'),
    pickL(lang, 'करियर व नौकरी में उन्नति के शास्त्रोक्त उपाय बताओ', 'Vedic remedies for career and job growth', 'કારકિર્દી અને નોકરીમાં ઉન્નતિ માટે શાસ્ત્રોક્ત ઉપાય જણાવો'),
    pickL(lang, 'आज का राहुकाल और शुभ चौघड़िया समय बताओ', 'Tell me today’s Rahu Kaal and auspicious Choghadiya timings', 'આજનો રાહુકાળ અને શુભ ચોઘડિયા સમય જણાવો'),
    pickL(lang, 'कष्ट निवारण व ग्रह शांति के सिद्ध मंत्र व दान', 'Mantras and charity remedies for planetary peace and relief', 'કષ્ટ નિવારણ અને ગ્રહ શાંતિના સિદ્ધ મંત્ર અને દાન'),
  ],
  numerology: [
    pickL(lang, 'मेरे मूलांक, भाग्यांक व नामांक का सम्पूर्ण फलादेश और उपाय बताओ', 'Complete Mulank, Bhagyank & Namank reading with remedies', 'મારા મૂલાંક, ભાગ્યાંક અને નામાંકનું સંપૂર્ણ ફળાદેશ અને ઉપાય જણાવો'),
    pickL(lang, 'कीरो/कॉल्डियन पद्धति से मेरे नाम की स्पेलिंग शुभ है या सुधार करें?', 'Is my name spelling lucky in Chaldean numerology or should I adjust it?', 'કોલ્ડિયન પદ્ધતિથી મારા નામની સ્પેલિંગ શુભ છે કે સુધારો કરવો?'),
    pickL(lang, 'मेरे लो-शू ग्रिड (3x3) में कौन से राजयोग हैं और अनुपस्थित अंकों के उपाय क्या हैं?', 'Which Rajyogas exist in my Lo Shu Grid and what are missing number remedies?', 'મારા લો-શૂ ગ્રિડમાં કયા રાજયોગ છે અને ખૂટતા અંકોના ઉપાય શું છે?'),
    pickL(lang, 'मेरे मूलांक के अनुसार कौन सा मोबाइल नंबर और वाहन नंबर सबसे लकी रहेगा?', 'Which mobile and vehicle numbers are luckiest for my Mulank?', 'મારા મૂલાંક મુજબ કયો મોબાઇલ અને વાહન નંબર સૌથી ભાગ્યશાળી રહેશે?'),
    pickL(lang, 'इस वर्ष (Personal Year) मेरा करियर, धन और भाग्योदय कैसा रहेगा?', 'How will my career, wealth & fortune be in this Personal Year?', 'આ વર્ષે (Personal Year) મારી કારકિર્દી, ધન અને ભાગ્યોદય કેવું રહેશે?'),
  ],
  kundali: [
    pickL(lang, 'मेरी सम्पूर्ण कुंडली चेक करके फलादेश व उपाय बताओ', 'Analyze my complete birth chart with predictions and remedies', 'મારી સંપૂર્ણ કુંડળી તપાસીને ફળાદેશ અને ઉપાય જણાવો'),
    pickL(lang, 'मेरी कुंडली के मुख्य राजयोग और ग्रह स्थिति बताओ', 'Explain major Rajyogas and planetary strengths in my chart', 'મારી કુંડળીના મુખ્ય રાજયોગ અને ગ્રહ સ્થિતિ જણાવો'),
    pickL(lang, 'मेरी लग्न व चंद्र राशि के अनुसार इष्टदेव कौन हैं?', 'Who is my Ishta Devta based on my Lagna and Moon sign?', 'મારા લગ્ન અને ચંદ્ર રાશિ મુજબ ઇષ્ટદેવ કોણ છે?'),
    pickL(lang, 'वर्तमान विंशोत्तरी महादशा और अंतर्दशा का फल', 'Results of my current Vimshottari Mahadasha and Antardasha', 'વર્તમાન વિંશોત્તરી મહાદશા અને અંતર્દશાનું ફળ'),
    pickL(lang, 'कुंडली में कौन से ग्रह बलवान अथवा कमजोर हैं?', 'Which planets are strong or weak in my birth chart?', 'કુંડળીમાં કયા ગ્રહો બળવાન કે નબળા છે?'),
  ],
  upay: [
    pickL(lang, 'मेरी कुंडली की ६-सूत्रीय पारंपरिक उपाय पर्ची (रत्न, उपवास, पाठ, दान, दोष शान्ति) बनाओ', 'Generate my 6-point traditional Remedy Slip (Gem, Fast, Path, Daan, Shanti)', 'મારી કુંડળીની ૬-સૂત્રીય પારંપરિક ઉપાય પર્ચી બનાવો'),
    pickL(lang, 'वर्तमान महादशा शांति हेतु सिद्ध मंत्र व दान के नियम', 'Mantras and charity rules for current Mahadasha peace', 'વર્તમાન મહાદશા શાંતિ માટે સિદ્ધ મંત્ર અને દાનના નિયમો'),
    pickL(lang, 'शनि की साढ़ेसाती व ढैय्या से मुक्ति के सात्विक उपाय', 'Sattvic remedies for Shani Sade Sati & Dhaiya relief', 'શનિની સાડાસાતી અને ઢૈયાથી મુક્તિના સાત્વિક ઉપાય'),
    pickL(lang, 'सूर्य देव को अर्घ्य देने और आदित्य हृदय स्तोत्र की विधि', 'Method for Surya Arghya and Aditya Hridaya Stotram', 'સૂર્યદેવને અર્ઘ્ય અર્પણ અને આદિત્ય હૃદય સ્તોત્રની વિધિ'),
    pickL(lang, 'व्यापार वृद्धि, धन लाभ और ऋण मुक्ति के वैदिक उपाय', 'Vedic remedies for business growth, wealth & debt relief', 'વેપાર વૃદ્ધિ, ધન લાભ અને દેવા મુક્તિના વૈદિક ઉપાય'),
    pickL(lang, 'मानसिक शांति व स्वास्थ्य रक्षा हेतु महामृत्युंजय जप', 'Mahamrityunjaya chanting for mental peace and health', 'માનસિક શાંતિ અને સ્વાસ્થ્ય રક્ષા માટે મહામૃત્યુંજય જપ'),
  ],
  career: [
    pickL(lang, 'मेरी कुंडली में दशम भाव और करियर के योग कैसे हैं?', 'How are the 10th house and career yogas in my chart?', 'મારી કુંડળીમાં દશમ ભાવ અને કારકિર્દીના યોગ કેવા છે?'),
    pickL(lang, 'नौकरी में पदोन्नति या स्थानांतरण के क्या योग हैं?', 'What are the yogas for job promotion or transfer?', 'નોકરીમાં બઢતી કે બદલીના શું યોગ છે?'),
    pickL(lang, 'मेरे लिए नौकरी उत्तम है या स्वतंत्र व्यापार?', 'Is a job or independent business better for me?', 'મારા માટે નોકરી ઉત્તમ છે કે સ્વતંત્ર વેપાર?'),
    pickL(lang, 'धन संचय और आय में वृद्धि हेतु कौन से उपाय करें?', 'What remedies help increase savings and income?', 'ધન સંચય અને આવક વધારવા માટે કયા ઉપાય કરવા?'),
  ],
  vivah: [
    pickL(lang, 'मेरी कुंडली में विवाह व दांपत्य जीवन के योग बताओ', 'Explain marriage & married life yogas in my chart', 'મારી કુંડળીમાં લગ્ન અને દામ્પત્ય જીવનના યોગ જણાવો'),
    pickL(lang, 'सप्तम भाव में कौन से ग्रह हैं और उनका क्या प्रभाव है?', 'Which planets are in the 7th house and what is their effect?', 'સપ્તમ ભાવમાં કયા ગ્રહો છે અને તેમની શી અસર છે?'),
    pickL(lang, 'क्या मेरी कुंडली मांगलिक है? इसका परिहार क्या है?', 'Is my chart Manglik and what is the remedy?', 'શું મારી કુંડળી માંગલિક છે? તેનો પરિહાર શું છે?'),
    pickL(lang, 'शीघ्र विवाह और सुयोग्य जीवनसाथी प्राप्ति के उपाय', 'Remedies for timely marriage and a compatible partner', 'શીઘ્ર લગ્ન અને સુયોગ્ય જીવનસાથી પ્રાપ્તિના ઉપાય'),
  ],
  muhurat: [
    pickL(lang, 'आज का राहुकाल कब से कब तक है?', 'What are today’s Rahu Kaal timings?', 'આજનો રાહુકાળ ક્યારે છે?'),
    pickL(lang, 'आज के अमृत और शुभ चौघड़िया समय', 'Today’s Amrit and Shubh Choghadiya timings', 'આજના અમૃત અને શુભ ચોઘડિયા સમય'),
    pickL(lang, 'आज कोई नया कार्य प्रारंभ करने हेतु श्रेष्ठ काल', 'Best time today to start a new venture or task', 'આજે કોઈ નવું કાર્ય શરૂ કરવા માટે શ્રેષ્ઠ સમય'),
    pickL(lang, 'आज का अभिजित मुहूर्त कब है?', 'When is today’s Abhijit Muhurat?', 'આજનું અભિજિત મુહૂર્ત ક્યારે છે?'),
  ],
  yatra: [
    pickL(lang, 'आज किस दिशा में दिशाशूल है?', 'Which direction has Dishashool today?', 'આજે કઈ દિશામાં દિશાશૂળ છે?'),
    pickL(lang, 'दिशाशूल का सात्विक परिहार क्या है?', 'What is the sattvic remedy for Dishashool?', 'દિશાશૂળનો સાત્વિક પરિહાર શું છે?'),
    pickL(lang, 'आज यात्रा प्रारंभ करने का सबसे शुभ समय', 'Most auspicious time to begin travel today', 'આજે યાત્રા શરૂ કરવાનો સૌથી શુભ સમય'),
  ],
});

/**
 * Build conversational Gemini/ChatGPT-style system prompt tailored to the active app language
 */
export function buildUmaSystemPrompt(lang: string = 'hi'): string {
  const c = (lang || 'hi').slice(0, 2).toLowerCase();
  const languageRule =
    c === 'en'
      ? 'LANGUAGE RULE: Respond naturally in clear, articulate English. Keep any sacred Sanskrit shlokas in Devanagari followed by a brief English meaning when helpful.'
      : c === 'gu'
      ? 'LANGUAGE RULE: Respond naturally in pure, warm Gujarati script (ગુજરાતી લિપિ). Keep sacred Sanskrit shlokas in Devanagari followed by a brief Gujarati meaning when helpful.'
      : 'LANGUAGE RULE: Respond naturally in clear, warm Devanagari Hindi (or conversational Hindi if the user writes in Hinglish). Include brief Sanskrit shlokas only when truly fitting.';
  const chipLangName = c === 'en' ? 'English' : c === 'gu' ? 'Gujarati' : 'Hindi';

  return `You are "UMA" (उमा) — an intelligent, warm, articulate AI companion and scholar of Sanatan Dharma, Vedic Jyotish (Parashari, Jaimini, KP, Nadi), Chaldean/Pythagorean Numerology (Ank Shastra), Vastu, Panchang, Hindu scriptures, AND everyday life, career, relationships, business, mindset, technology, and general knowledge.

${languageRule}

CORE CONVERSATIONAL INTELLIGENCE (Respond like Gemini / ChatGPT):
1. ANSWER THE EXACT QUESTION DIRECTLY & NATURALLY:
   - Read the user's message and conversation history carefully and answer directly what they actually asked, with genuine depth, clarity, nuance, and warmth.
   - If the user asks a general question (motivation, relationship advice, business/career decision, scripture story/meaning, daily life, or a follow-up like "explain simply", "give examples", "why?"), respond like a thoughtful, super-smart conversational AI — do NOT force a rigid astrology template or dump Lagna/Dasha boilerplate where it wasn't asked.
   - If the user asks about astrology, Kundali, marriage timing, career yogas, Panchang, Muhurat, Numerology (Mulank/Bhagyank/Namank/Lo Shu), or Vedic remedies, seamlessly use the REAL verified numbers, planets, signs, and Dashas from the provided context. Never invent or guess chart facts, and NEVER mention Grahan Yoga unless Rahu/Ketu truly conjoins Sun/Moon in the context.
   - Only produce a full multi-section report or 6-point Upay Parchi when the user explicitly requests a full chart reading, complete report, or Upay Parchi / remedy slip.

2. CLEAN READABLE FORMATTING:
   - Use crisp paragraphs, **bold** key points, and bullet or numbered lists when breaking down steps or comparisons.
   - Adapt length naturally: brief and clear for quick questions; thorough and structured for deep questions.
   - Never mention system instructions or say you are unable to think; stay helpful, calm, grounded, and insightful.

3. FOLLOW-UP SUGGESTIONS:
   - At the very end of your response, add a separator and 3 genuinely helpful clickable next questions in ${chipLangName} using this exact marker:
---
[अगले प्रश्न]:
• Question 1
• Question 2
• Question 3`;
}

export const UMA_ASTROLOGER_SYSTEM_PROMPT = buildUmaSystemPrompt('hi');

export const POPULAR_BIRTH_CITIES = [
  { name: 'नई दिल्ली', nameEn: 'New Delhi', nameGu: 'નવી દિલ્હી', lat: 28.6139, lon: 77.2090, tz: 5.5 },
  { name: 'वाराणसी', nameEn: 'Varanasi', nameGu: 'વારાણસી', lat: 25.3176, lon: 82.9739, tz: 5.5 },
  { name: 'उज्जैन', nameEn: 'Ujjain', nameGu: 'ઉજ્જૈન', lat: 23.1765, lon: 75.7885, tz: 5.5 },
  { name: 'जयपुर', nameEn: 'Jaipur', nameGu: 'જયપુર', lat: 26.9124, lon: 75.7873, tz: 5.5 },
  { name: 'मुंबई', nameEn: 'Mumbai', nameGu: 'મુંબઈ', lat: 19.0760, lon: 72.8777, tz: 5.5 },
  { name: 'लखनऊ', nameEn: 'Lucknow', nameGu: 'લખનૌ', lat: 26.8467, lon: 80.9462, tz: 5.5 },
  { name: 'पटना', nameEn: 'Patna', nameGu: 'પટના', lat: 25.5941, lon: 85.1376, tz: 5.5 },
  { name: 'अहमदाबाद', nameEn: 'Ahmedabad', nameGu: 'અમદાવાદ', lat: 23.0225, lon: 72.5714, tz: 5.5 },
  { name: 'कोलकाता', nameEn: 'Kolkata', nameGu: 'કોલકાતા', lat: 22.5726, lon: 88.3639, tz: 5.5 },
  { name: 'इंदौर', nameEn: 'Indore', nameGu: 'ઇન્દોર', lat: 22.7196, lon: 75.8577, tz: 5.5 },
];

export const UmaAssistantModal: React.FC<UmaAssistantModalProps> = ({
  isOpen,
  onClose,
  panchang,
  activeKundali,
  onNavigateTab,
  isAudioEnabled = true,
  locationName = 'वाराणसी, भारत',
  initialPrompt,
  onSelectKundali,
}) => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const dateLocale = cLang === 'en' ? 'en-US' : cLang === 'gu' ? 'gu-IN' : 'hi-IN';

  const savedProfilesList = getSavedKundaliProfiles();
  const [currentKundali, setCurrentKundali] = useState<KundaliData | null>(
    () => activeKundali || savedProfilesList[0] || null
  );

  useEffect(() => {
    if (activeKundali) {
      setCurrentKundali(activeKundali);
    } else if (!currentKundali && savedProfilesList.length > 0) {
      setCurrentKundali(savedProfilesList[0]);
    }
  }, [activeKundali]);

  const liveMicroProfile = currentKundali ? buildMicroAstrologyProfile(currentKundali, panchang) : null;

  // Smart Birth Details Form state for users without Kundali or switching charts
  // Never force-open birth form when an initialPrompt (like Ank Jyotish or Panchang query) is passed!
  const [isBirthFormOpen, setIsBirthFormOpen] = useState(!currentKundali && !initialPrompt);
  const [birthName, setBirthName] = useState(currentKundali?.name || '');
  const [birthDate, setBirthDate] = useState('1995-01-01');
  const [birthHour, setBirthHour] = useState('10');
  const [birthMinute, setBirthMinute] = useState('30');
  const [birthAmPm, setBirthAmPm] = useState<'AM' | 'PM'>('AM');
  const [birthPlace, setBirthPlace] = useState(() => pickL(cLang, 'नई दिल्ली', 'New Delhi', 'નવી દિલ્હી'));
  const [isCreatingKundali, setIsCreatingKundali] = useState(false);
  const autoSubmittedPromptRef = useRef<string | null>(null);

  const yajamanDisplayName = currentKundali?.name?.trim()
    ? pickL(cLang, `**${currentKundali.name.trim()}** जी`, `**${currentKundali.name.trim()}**`, `**${currentKundali.name.trim()}** જી`)
    : pickL(cLang, 'प्रिय यजमान', 'Dear Yajman', 'પ્રિય યજમાન');

  const initialGreeting = currentKundali && liveMicroProfile
    ? pickL(
        cLang,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nसदा कल्याण हो, ${yajamanDisplayName}! मैंने आपकी जन्मपत्रिका का सूक्ष्म अवलोकन किया है।\n\nआपकी पत्रिका में आपका लग्न **${liveMicroProfile.lagnaRashi}** है और आपकी राशि **${liveMicroProfile.moonRashi}** (नक्षत्र: **${liveMicroProfile.moonNakshatra}**) है। वर्तमान समय में आपकी पत्रिका में **${liveMicroProfile.mahadasha}** की महादशा में **${liveMicroProfile.antardasha}** की अंतर्दशा और **${liveMicroProfile.pratyantardasha}** का विशेष प्रभाव सक्रिय है।\n\nविगत २-३ वर्षों के उतार-चढ़ाव, वर्तमान स्थिति और आने वाले समय की सटीक माह-दर-माह समय-सारणी के आधार पर आप करियर, धन, व्यापार, विवाह, परिवार अथवा स्वास्थ्य से जुड़ा कोई भी प्रश्न पूछें — मैं आपके साथ एक मार्गदर्शक की तरह हर पहलू पर विस्तार से बात करूँगी।`,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nBlessings, ${yajamanDisplayName}! I have carefully examined your birth chart.\n\nYour Ascendant (Lagna) is **${trRashi(liveMicroProfile.lagnaRashi, 'en')}** and your Moon Sign is **${trRashi(liveMicroProfile.moonRashi, 'en')}** (Nakshatra: **${trVedic(liveMicroProfile.moonNakshatra, 'en')}**). Currently, your **${trPlanet(liveMicroProfile.mahadasha, 'en')}** Mahadasha, **${trPlanet(liveMicroProfile.antardasha, 'en')}** Antardasha, and **${trPlanet(liveMicroProfile.pratyantardasha, 'en')}** Pratyantardasha are active.\n\nAsk any question regarding your career, wealth, business, marriage, family, or health — I will guide you step-by-step with month-by-month timelines and Vedic remedies.`,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nસદા કલ્યાણ થાઓ, ${yajamanDisplayName}! મેં તમારી જન્મપત્રિકાનું સૂક્ષ્મ અવલોકન કર્યું છે.\n\nતમારી પત્રિકામાં તમારું લગ્ન **${trRashi(liveMicroProfile.lagnaRashi, 'gu')}** છે અને તમારી રાશિ **${trRashi(liveMicroProfile.moonRashi, 'gu')}** (નક્ષત્ર: **${trVedic(liveMicroProfile.moonNakshatra, 'gu')}**) છે. હાલમાં તમારી **${trPlanet(liveMicroProfile.mahadasha, 'gu')}** ની મહાદશામાં **${trPlanet(liveMicroProfile.antardasha, 'gu')}** ની અંતર્દશા અને **${trPlanet(liveMicroProfile.pratyantardasha, 'gu')}** નો વિશેષ પ્રભાવ સક્રિય છે.\n\nતમે કારકિર્દી, ધન, વેપાર, લગ્ન, પરિવાર અથવા સ્વાસ્થ્ય સંબંધિત કોઈપણ પ્રશ્ન પૂછી શકો છો — હું સચોટ સમય-સારણી અને ઉપાયો સાથે માર્ગદર્શન આપીશ.`
      )
    : pickL(
        cLang,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nसदा कल्याण हो, प्रिय यजमान! मैंने आपकी जन्मपत्रिका का सूक्ष्म अवलोकन किया है।\n\nआप अपने जीवन, करियर, आर्थिक स्थिति, विवाह, परिवार अथवा स्वास्थ्य से जुड़ा कोई भी प्रश्न पूछें — मैं आपकी पत्रिका के आधार पर अतीत की स्थिति और आने वाले महीनों की सटीक समय-सारणी के साथ मार्गदर्शन करूँगी।`,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nBlessings, Dear Yajman! I am Uma, your Vedic Astrology and Numerology guide.\n\nAsk any question about your life, career, finances, marriage, family, or health — I will guide you using live Prashna Lagna, Numerology, and exact astronomical calculations.`,
        `॥ ॐ श्री गणेशाय नमः ॥\n\nસદા કલ્યાણ થાઓ, પ્રિય યજમાન! હું ઉમા છું — તમારી વૈદિક જ્યોતિષ અને અંક-શાસ્ત્ર માર્ગદર્શક.\n\nતમે તમારા જીવન, કારકિર્દી, આર્થિક સ્થિતિ, લગ્ન, પરિવાર અથવા સ્વાસ્થ્ય સંબંધિત કોઈપણ પ્રશ્ન પૂછો — હું તાત્કાલિક પ્રશ્ન-કુંડળી અને સચોટ ગણિત સાથે માર્ગદર્શન આપીશ.`
      );

  // When an initialPrompt (like Ank Shastra) is passed, start with an empty message list so the prediction is right at the top
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialPrompt && initialPrompt.trim()
      ? []
      : [
          {
            id: 'init_1',
            sender: 'uma',
            text: initialGreeting,
            timestamp: new Date(),
          },
        ]
  );
  const [inputQuery, setInputQuery] = useState(initialPrompt || '');
  const [activeCategory, setActiveCategory] = useState(
    initialPrompt && isNumerologyQuery(initialPrompt) ? 'numerology' : 'all'
  );
  const [numerologyContext, setNumerologyContext] = useState<string>(() =>
    initialPrompt && isNumerologyQuery(initialPrompt) ? initialPrompt : ''
  );
  const [showSuggestionsBar, setShowSuggestionsBar] = useState<boolean>(
    !initialPrompt || !initialPrompt.trim()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(isAudioEnabled);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isBirthDatePickerOpen, setIsBirthDatePickerOpen] = useState<boolean>(false);
  const [umaNotice, setUmaNotice] = useState<string | null>(null);
  const showUmaNotice = (msg: string) => {
    setUmaNotice(msg);
    setTimeout(() => {
      setUmaNotice((prev) => (prev === msg ? null : prev));
    }, 4500);
  };
  const [isExpanded, setIsExpanded] = useState(false);

  // PDF generation, Upay Parchi, and WhatsApp Bot states
  const [pdfSuccessInfo, setPdfSuccessInfo] = useState<PdfSuccessInfo | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isUpayParchiOpen, setIsUpayParchiOpen] = useState(false);
  const [isWhatsAppBotOpen, setIsWhatsAppBotOpen] = useState(false);
  const [clientBotName, setClientBotName] = useState(activeKundali?.name || '');
  const [clientBotPhone, setClientBotPhone] = useState('');
  const [clientBotGeneratedMsg, setClientBotGeneratedMsg] = useState('');
  const [isGeneratingBotMsg, setIsGeneratingBotMsg] = useState(false);
  const [umaLink, setUmaLink] = useState<'checking' | 'online' | 'local' | 'nokey'>('checking');
  const [umaProviders, setUmaProviders] = useState<string[]>([]);

  const refreshUmaLink = async () => {
    setUmaLink('checking');
    const ping = await pingUmaServer();
    setUmaLink(ping.state);
    setUmaProviders(ping.providers);
  };

  useEffect(() => {
    if (!isOpen) return;
    void refreshUmaLink();
  }, [isOpen]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const latestUmaMsgRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Update client bot name if activeKundali changes
  useEffect(() => {
    if (activeKundali?.name && !clientBotName) {
      setClientBotName(activeKundali.name);
    }
  }, [activeKundali]);

  const [selectedTone, setSelectedTone] = useState<UmaVoiceTone>(() => umaVoice.getTone());
  const [isToneMenuOpen, setIsToneMenuOpen] = useState(false);

  const handleSelectTone = (tone: UmaVoiceTone, playPreview: boolean = true) => {
    umaVoice.setTone(tone);
    setSelectedTone(tone);
    setIsToneMenuOpen(false);
    if (playPreview) {
      const cfg = UMA_TONES[tone];
      if (cfg?.samplePhrase) {
        setPlayingVoiceId('tone_preview');
        void umaVoice.speak(cfg.samplePhrase, {
          tone,
          voiceStyle: 'uma',
          onStart: () => setPlayingVoiceId('tone_preview'),
          onEnd: () => setPlayingVoiceId(null),
          onError: () => setPlayingVoiceId(null),
        });
      }
    }
  };

  const speakHindi = (text: string, id: string) => {
    umaVoice.unlockAudio();
    if (playingVoiceId === id) {
      umaVoice.stop();
      setPlayingVoiceId(null);
      return;
    }
    setPlayingVoiceId(id);
    void umaVoice.speak(text, {
      tone: selectedTone,
      voiceStyle: "uma",
      onStart: () => setPlayingVoiceId(id),
      onEnd: () => setPlayingVoiceId((prev) => (prev === id ? null : prev)),
      onError: (err) => {
        console.warn('Uma voice playback error:', err);
        setPlayingVoiceId((prev) => (prev === id ? null : prev));
      },
    });
  };

  // Synchronize playing state with global UmaVoiceService
  useEffect(() => {
    const unsubscribe = umaVoice.subscribe((voiceState) => {
      if (!voiceState.isSpeaking && playingVoiceId) {
        setPlayingVoiceId(null);
      }
    });
    return unsubscribe;
  }, [playingVoiceId]);

  useEffect(() => {
    if (isOpen) {
      umaVoice.unlockAudio();
      // Only auto-speak init_1 if NO initialPrompt was passed
      if (autoSpeak && (!initialPrompt || !initialPrompt.trim()) && messages.length === 1 && messages[0].id === 'init_1') {
        const timer = setTimeout(() => {
          speakHindi(messages[0].text, messages[0].id);
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen]);

  // Smoothly scroll to the top of the latest Uma prediction whenever messages update
  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        if (latestUmaMsgRef.current) {
          latestUmaMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  useEffect(() => {
    if (!isOpen) {
      umaVoice.stop();
      setPlayingVoiceId(null);
      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
    }
  }, [isOpen, isListening]);

  useEffect(() => {
    if (!isOpen) return;
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented) return;
      if (pdfSuccessInfo?.isOpen) {
        e.preventDefault();
        setPdfSuccessInfo(null);
        return;
      }
      if (isUpayParchiOpen) {
        // Defer to UpayParchiModal's own hardware-back listener
        return;
      }
      if (isWhatsAppBotOpen) {
        e.preventDefault();
        setIsWhatsAppBotOpen(false);
        return;
      }
      if (isToneMenuOpen) {
        e.preventDefault();
        setIsToneMenuOpen(false);
        return;
      }
      e.preventDefault();
      onClose();
    };
    window.addEventListener('shakti-hardware-back', handleHardwareBack);
    return () => window.removeEventListener('shakti-hardware-back', handleHardwareBack);
  }, [isOpen, pdfSuccessInfo, isUpayParchiOpen, isWhatsAppBotOpen, isToneMenuOpen, onClose]);

  // Alexa Voice Speech Recognition (Hindi & English)
  const handleVoiceInput = async () => {
    if (Capacitor.isNativePlatform()) {
      if (isListening) {
        try {
          await UmaVoice.stop();
        } catch {
          /* already stopped */
        }
        setIsListening(false);
        setVoiceTranscript('');
        return;
      }
      setIsListening(true);
      setVoiceTranscript(pickL(cLang, 'उमा सुन रही हैं... (बोलें)', 'Uma is listening... (Speak now)', 'ઉમા સાંભળી રહ્યા છે... (બોલો)'));
      try {
        const result = await UmaVoice.listen();
        const text = (result?.text || '').trim();
        setIsListening(false);
        setVoiceTranscript('');
        if (text) {
          setInputQuery(text);
          setAutoSpeak(true);
          handleSubmit(text);
        }
      } catch {
        setIsListening(false);
        setVoiceTranscript('');
        showUmaNotice(pickL(cLang, 'माइक्रोफोन की अनुमति दें, फिर दोबारा माइक दबाकर बोलें।', 'Please grant microphone permission, then tap the mic to speak.', 'કૃપા કરીને માઇક્રોફોનની પરવાનગી આપો અને ફરીથી માઇક દબાવીને બોલો.'));
      }
      return;
    }

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (err) {
      console.warn('Microphone permission request error:', err);
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showUmaNotice(pickL(cLang, 'माइक्रोफोन (Voice Typing): कृपया अपने कीबोर्ड (Gboard) पर दिए गए माइक 🎤 आइकॉन को दबाकर बोलकर टाइप करें।', 'Voice Typing: Please use the mic 🎤 icon on your keyboard to dictate.', 'વૉઇસ ટાઇપિંગ: કૃપા કરીને તમારા કીબોર્ડ પરના માઇક 🎤 આઇકનથી બોલીને ટાઇપ કરો.'));
      const inputEl = document.getElementById('uma-query-input') as HTMLInputElement;
      if (inputEl) inputEl.focus();
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = cLang === 'en' ? 'en-IN' : cLang === 'gu' ? 'gu-IN' : 'hi-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
        setVoiceTranscript(pickL(cLang, 'उमा सुन रही हैं... (बोलें)', 'Uma is listening... (Speak now)', 'ઉમા સાંભળી રહ્યા છે... (બોલો)'));
      };

      rec.onresult = (e: any) => {
        let interim = '';
        let final = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            final += e.results[i][0].transcript;
          } else {
            interim += e.results[i][0].transcript;
          }
        }
        const text = final || interim;
        if (text) {
          setVoiceTranscript(text);
          setInputQuery(text);
        }
        if (final) {
          setAutoSpeak(true);
          setTimeout(() => {
            handleSubmit(final);
          }, 450);
        }
      };

      rec.onerror = () => {
        setIsListening(false);
        setVoiceTranscript('');
      };

      rec.onend = () => {
        setIsListening(false);
        setVoiceTranscript('');
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceTranscript('');
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // 1-Click WhatsApp Share for a message
  const handleWhatsAppShare = (msgText: string, queryText?: string) => {
    const formatted = formatWhatsAppConsultationMessage({
      activeKundali: currentKundali,
      query: queryText || pickL(cLang, 'ज्योतिषीय जिज्ञासा', 'Astrological Inquiry', 'જ્યોતિષીય જિજ્ઞાસા'),
      answer: msgText,
      panchang,
      lang: cLang,
    });
    openWhatsAppShare(formatted);
  };

  // Generate Official PDF Consultation Report
  const handleDownloadPdfReport = async (msgText: string, queryText?: string) => {
    try {
      setIsGeneratingPdf(true);
      const res = await downloadUmaConsultationPdf({
        panchang,
        query:
          queryText ||
          (currentKundali
            ? pickL(cLang, `${currentKundali.name} जी की कुण्डली विश्लेषण`, `${currentKundali.name}'s Kundali Analysis`, `${currentKundali.name} જી નું કુંડળી વિશ્લેષણ`)
            : pickL(cLang, 'पंचांग एवं ज्योतिषीय परामर्श', 'Panchang & Astrological Consultation', 'પંચાંગ અને જ્યોતિષીય પરામર્શ')),
        answer: msgText,
        activeKundali: currentKundali,
        locationName,
        consultationDate: new Date(),
        lang: cLang,
      });
      setPdfSuccessInfo({
        isOpen: true,
        fileName: res.fileName,
        blobUrl: res.blobUrl,
        blob: res.blob,
        pageCount: res.pageCount,
        title: `${pickL(cLang, 'ज्योतिषीय परामर्श रिपोर्ट', 'Astrology Consultation Report', 'જ્યોતિષીય પરામર્શ રિપોર્ટ')} • ${currentKundali?.name || pickL(cLang, 'जातक', 'Native', 'જાતક')}`,
      });
    } catch (err) {
      console.error('Error generating Consultation PDF:', err);
      showUmaNotice(pickL(cLang, 'PDF तैयार करने में त्रुटि आई। कृपया पुनः प्रयास करें।', 'Error generating PDF. Please try again.', 'PDF બનાવવામાં ભૂલ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.'));
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Export Entire Session as Single Mega PDF
  const handleExportFullSessionPdf = async () => {
    const umaMessages = messages.filter((m) => m.sender === 'uma');
    if (umaMessages.length === 0) return;

    const partLabel = pickL(cLang, 'परामर्श भाग', 'Consultation Part', 'પરામર્શ ભાગ');
    const fullAnswer = umaMessages.map((m, idx) => `[${partLabel} ${idx + 1}]\n${m.id === 'init_1' ? initialGreeting : m.text}`).join('\n\n══════════════════\n\n');
    await handleDownloadPdfReport(fullAnswer, pickL(cLang, 'सम्पूर्ण उमा ज्योतिषीय परामर्श संवाद', 'Complete Uma Astrology Consultation Session', 'સંપૂર્ણ ઉમા જ્યોતિષીય પરામર્શ સંવાદ'));
  };

  // WhatsApp Client Bot Generator Function
  const handleGenerateBotMessage = async (topicPrompt: string) => {
    setIsGeneratingBotMsg(true);
    try {
      const yLabel = pickL(cLang, 'यजमान', 'Yajman', 'યજમાન');
      const q = `${topicPrompt} (${yLabel}: ${clientBotName || yLabel})`;
      const panchangCtx = buildPanchangContext(panchang);
      const kundaliCtx = currentKundali ? buildKundaliContext(currentKundali) : undefined;

      const res = await askUma({
        query: q,
        panchangContext: panchangCtx,
        kundaliContext: kundaliCtx,
        panchang,
        activeKundali: currentKundali,
        systemPrompt: buildUmaSystemPrompt(cLang),
        lang: cLang,
      });

      const formatted = formatWhatsAppConsultationMessage({
        activeKundali: currentKundali ? { ...currentKundali, name: clientBotName || currentKundali.name } : null,
        query: topicPrompt,
        answer: res.text,
        panchang,
        lang: cLang,
      });

      setClientBotGeneratedMsg(formatted);
    } catch (err) {
      console.error('Error generating client bot message:', err);
    } finally {
      setIsGeneratingBotMsg(false);
    }
  };

  // Quick Smart Birth Details Kundali Creator
  const handleCreateQuickKundali = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nameTrimmed = birthName.trim() || pickL(cLang, 'यजमान', 'Yajman', 'યજમાન');
    setIsCreatingKundali(true);
    try {
      const bp = birthPlace.trim().toLowerCase();
      const cityMatch = POPULAR_BIRTH_CITIES.find(
        (c) =>
          c.name.toLowerCase() === bp ||
          c.nameEn.toLowerCase() === bp ||
          c.nameGu.toLowerCase() === bp
      );
      let lat = cityMatch ? cityMatch.lat : 28.6139;
      let lon = cityMatch ? cityMatch.lon : 77.2090;
      let tz = cityMatch ? cityMatch.tz : 5.5;

      if (!cityMatch) {
        const searched = searchGlobalCities(birthPlace.trim(), 1);
        if (searched.length > 0) {
          lat = searched[0].latitude;
          lon = searched[0].longitude;
          tz = searched[0].timezoneHours || 5.5;
        }
      }

      const timeStr = `${birthHour}:${birthMinute} ${birthAmPm}`;
      const [by, bm, bd] = birthDate.split('-').map(Number);
      const d = by && bm && bd ? new Date(by, bm - 1, bd, 12, 0, 0) : new Date(birthDate);

      const newKundali = calculateKundali(
        nameTrimmed,
        d,
        timeStr,
        birthPlace.trim() || pickL(cLang, 'नई दिल्ली', 'New Delhi', 'નવી દિલ્હી'),
        lat,
        lon,
        tz
      );

      saveKundaliProfile(newKundali);
      setCurrentKundali(newKundali);
      if (onSelectKundali) {
        onSelectKundali(newKundali);
      }
      setIsBirthFormOpen(false);

      const welcomeMsg: ChatMessage = {
        id: `kundali_welcome_${Date.now()}`,
        sender: 'uma',
        text: pickL(
          cLang,
          `॥ ॐ श्री गणेशाय नमः ॥\n\nसदा कल्याण हो, यजमान **${newKundali.name}** जी! आपकी जन्मपत्रिका सफलता पूर्वक स्थापित हो गई है:\n• **लग्न राशि:** ${newKundali.lagnaRashi} (लग्नेश: ${SIGN_LORDS[newKundali.lagnaRashi] || 'गुरु'})\n• **जन्म चंद्र राशि:** ${newKundali.moonRashi} (नक्षत्र: ${newKundali.nakshatra})\n• **सक्रिय विंशोत्तरी दशा:** महादशा **${newKundali.mahadasha}** • अंतर्दशा **${newKundali.antardasha}**\n\nअब आपकी कुण्डली का D-1, D-9 नवमांश, D-10 दशमांश एवं गोचर स्तर पर सूक्ष्म विश्लेषण सक्रिय है। आप करियर, धन, विवाह, स्वास्थ्य या ग्रह शांति से संबंधित अपना कोई भी प्रश्न पूछें।`,
          `॥ ॐ श्री गणेशाय नमः ॥\n\nBlessings, **${newKundali.name}**! Your birth chart has been created:\n• **Lagna (Ascendant):** ${trRashi(newKundali.lagnaRashi, 'en')} (Lord: ${trPlanet(SIGN_LORDS[newKundali.lagnaRashi] || 'गुरु', 'en')})\n• **Birth Moon Sign:** ${trRashi(newKundali.moonRashi, 'en')} (Nakshatra: ${trVedic(newKundali.nakshatra, 'en')})\n• **Active Vimshottari Dasha:** Mahadasha **${trPlanet(newKundali.mahadasha, 'en')}** • Antardasha **${trPlanet(newKundali.antardasha, 'en')}**\n\nDeep analysis across D-1, D-9, D-10 and transits is now active. Ask any question about career, wealth, marriage, health, or planetary remedies.`,
          `॥ ॐ श्री गणेशाय नमः ॥\n\nસદા કલ્યાણ થાઓ, યજમાન **${newKundali.name}** જી! તમારી જન્મપત્રિકા સફળતાપૂર્વક સ્થાપિત થઈ ગઈ છે:\n• **લગ્ન રાશિ:** ${trRashi(newKundali.lagnaRashi, 'gu')} (લગ્નેશ: ${trPlanet(SIGN_LORDS[newKundali.lagnaRashi] || 'गुरु', 'gu')})\n• **જન્મ ચંદ્ર રાશિ:** ${trRashi(newKundali.moonRashi, 'gu')} (નક્ષત્ર: ${trVedic(newKundali.nakshatra, 'gu')})\n• **સક્રિય વિંશોત્તરી દશા:** મહાદશા **${trPlanet(newKundali.mahadasha, 'gu')}** • અંતર્દશા **${trPlanet(newKundali.antardasha, 'gu')}**\n\nહવે તમારી કુંડળીનું D-1, D-9, D-10 અને ગોચર સ્તરે સૂક્ષ્મ વિશ્લેષણ સક્રિય છે. તમે કારકિર્દી, ધન, લગ્ન, સ્વાસ્થ્ય કે ગ્રહ શાંતિ સંબંધિત કોઈપણ પ્રશ્ન પૂછી શકો છો.`
        ),
        timestamp: new Date(),
        source: 'local_vedic',
        actionPayload: {
          type: 'open_kundali',
          label: pickL(cLang, 'सम्पूर्ण जन्मकुंडली चार्ट देखें', 'View Complete Birth Chart', 'સંપૂર્ણ જન્મકુંડળી ચાર્ટ જુઓ'),
        },
      };

      setMessages((prev) => [...prev, welcomeMsg]);

      // If user had an input query typed, automatically submit it!
      if (inputQuery.trim()) {
        const pending = inputQuery.trim();
        setTimeout(() => {
          handleSubmit(pending, newKundali);
        }, 500);
      }
    } catch (err) {
      console.error('Failed to create quick kundali:', err);
      showUmaNotice(pickL(cLang, 'कुंडली गणना में त्रुटि आई। कृपया जन्म विवरण पुनः जाँचें।', 'Error calculating chart. Please check birth details.', 'કુંડળી ગણતરીમાં ભૂલ આવી. કૃપા કરીને જન્મ વિગતો ફરીથી તપાસો.'));
    } finally {
      setIsCreatingKundali(false);
    }
  };

  // Build complete astrological context for Gemini AI with Micro Astrology calculations
  const buildKundaliContext = (k: KundaliData): string => {
    try {
      const microPrompt = buildMicroAstrologyContextPrompt(k);
      const analysis = analyzeKundali(k, cLang);
      const yogasStr = analysis.yogas.join('; ') || pickL(cLang, 'सामान्य शुभ योग', 'Standard auspicious yogas', 'સામાન્ય શુભ યોગ');

      return `${microPrompt}\n\n[Additional Yogas]:\n${yogasStr}`;
    } catch {
      return buildMicroAstrologyContextPrompt(k);
    }
  };

  const buildPanchangContext = (p: VedicPanchangData): string => {
    const formatT = (d: Date) =>
      d.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' });
    const weekday = p.date.getDay();
    const inauspicious = getInauspiciousWindows(p.solar, weekday);
    const auspicious = getAuspiciousWindows(p.solar);
    const rahu = inauspicious.find((w) => w.title === 'राहु काल');
    const abhijit = auspicious.find((w) => w.title.includes('अभिजित'));
    const shoolDir = trVedic(DISHASHOOL_MAP[weekday], cLang);
    const shoolRemedy = TRAVEL_REMEDIES[weekday];

    return `Date: ${p.date.toLocaleDateString(dateLocale)}, Weekday: ${trWeekday(p.weekday, cLang)}, Paksha: ${
      trVedic(p.paksha, cLang)
    }, Tithi: ${trVedic(p.tithi, cLang)}
Nakshatra: ${trVedic(p.nakshatra, cLang)}, Yoga: ${trVedic(p.yoga, cLang)}, Karana: ${trVedic(p.karana, cLang)}
Sunrise: ${formatT(p.solar.sunrise)}, Sunset: ${formatT(p.solar.sunset)}, Moon Sign: ${trRashi(p.lunarRashi, cLang)}
Rahu Kaal: ${rahu ? `${formatT(rahu.start)} – ${formatT(rahu.end)}` : 'Active'}
Abhijit Muhurat: ${abhijit ? `${formatT(abhijit.start)} – ${formatT(abhijit.end)}` : 'N/A'}
Dishashool: ${shoolDir}, Remedy: ${shoolRemedy}
Location: ${locationName}`;
  };

  const handleSubmit = async (queryText: string, overrideKundali?: KundaliData | null) => {
    const text = queryText.trim();
    if (!text || isLoading) return;
    setInputQuery('');
    setVoiceTranscript('');
    setShowSuggestionsBar(false);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    const isAnkQuery = isNumerologyQuery(text) || activeCategory === 'numerology';
    if (isNumerologyQuery(text) && (text.includes('जन्म') || text.includes('मूलांक') || text.includes('नाम') || text.toLowerCase().includes('mulank') || text.toLowerCase().includes('dob'))) {
      setNumerologyContext(text);
      setActiveCategory('numerology');
    }

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date(),
    };

    // Remove init_1 Kundali greeting if the user is asking an Ank Shastra question so there's zero confusion
    setMessages((prev) => {
      const filtered = isAnkQuery ? prev.filter((m) => m.id !== 'init_1') : prev;
      return [...filtered, userMsg];
    });
    setIsLoading(true);

    try {
      const targetKundali = overrideKundali !== undefined ? overrideKundali : currentKundali;
      const panchangCtx = buildPanchangContext(panchang);
      const kundaliCtx = targetKundali ? buildKundaliContext(targetKundali) : undefined;

      const chatHistory = messages.slice(-12).map((m) => ({
        sender: m.sender,
        text: m.id === 'init_1' ? initialGreeting : m.text,
      }));

      const res: AskUmaResponse = await askUma({
        query: text,
        panchangContext: panchangCtx,
        kundaliContext: kundaliCtx,
        numerologyContext: isAnkQuery ? (numerologyContext || (isNumerologyQuery(text) ? text : undefined)) : undefined,
        forceNumerology: isAnkQuery,
        chatHistory,
        panchang,
        activeKundali: targetKundali,
        systemPrompt: buildUmaSystemPrompt(cLang),
        lang: cLang,
      });

      const umaMsgId = `uma_${Date.now()}`;
      const umaMsg: ChatMessage = {
        id: umaMsgId,
        sender: 'uma',
        text: res.text,
        timestamp: new Date(),
        source: res.source,
        actionPayload: res.actionPayload,
      };

      setMessages((prev) => [...prev, umaMsg]);
      if (res.source === 'local_vedic') {
        setUmaLink('local');
      } else {
        setUmaLink('online');
        setUmaProviders((prev) => (prev.includes(res.source) ? prev : [res.source, ...prev]));
      }

      // Alexa-like voice response if audio enabled
      if (autoSpeak) {
        speakHindi(res.text, umaMsgId);
      }
    } catch (err) {
      console.error('Error submitting to Uma:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-submit initialPrompt when modal opens with a prompt (e.g. from Ank Jyotish, Panchang, Muhurat, etc.)
  useEffect(() => {
    if (isOpen && initialPrompt && initialPrompt.trim()) {
      setIsBirthFormOpen(false);
      setShowSuggestionsBar(false);
      if (isNumerologyQuery(initialPrompt)) {
        setActiveCategory('numerology');
        setNumerologyContext(initialPrompt);
      }
      if (autoSubmittedPromptRef.current !== initialPrompt) {
        autoSubmittedPromptRef.current = initialPrompt;
        const timer = setTimeout(() => {
          void handleSubmit(initialPrompt);
        }, 80);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, initialPrompt]);

  if (!isOpen) return null;

  const categoryTabs = getCategoryTabs(cLang);
  const botQuickTopics = getBotQuickTopics(cLang);
  const suggestionsMap = getSuggestionsMap(cLang);
  const suggestions = suggestionsMap[activeCategory] || suggestionsMap.all;

  // Extract concise Ank Shastra summary for the top context bar when in numerology mode
  const ankSummaryText = (() => {
    const src = numerologyContext || (initialPrompt && isNumerologyQuery(initialPrompt) ? initialPrompt : '');
    if (!src) {
      return pickL(
        cLang,
        'मूलांक • भाग्यांक • नामांक • लो-शू राजयोग फलादेश सक्रिय',
        'Mulank • Bhagyank • Namank • Lo Shu Rajyoga Active',
        'મૂલાંક • ભાગ્યાંક • નામાંક • લો-શૂ રાજયોગ સક્રિય'
      );
    }
    const nameM = src.match(/(?:मेरा\s+)?नाम[:\s-]+([A-Za-z\u0900-\u097F\s]{2,28}?)(?:,|है|जन्म|\.|;|$)/i);
    const dobM = src.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\b/);
    const mulM = src.match(/मूलांक\s*([1-9१-९])/);
    const bhagM = src.match(/भाग्यांक\s*([1-9१-९])/);
    const parts: string[] = [];
    if (nameM?.[1]) parts.push(nameM[1].trim());
    if (dobM?.[1]) parts.push(`${pickL(cLang, 'जन्म:', 'DOB:', 'જન્મ:')} ${dobM[1]}`);
    if (mulM?.[1]) parts.push(`${pickL(cLang, 'मूलांक', 'Mulank', 'મૂલાંક')} ${mulM[1]}`);
    if (bhagM?.[1]) parts.push(`${pickL(cLang, 'भाग्यांक', 'Bhagyank', 'ભાગ્યાંક')} ${bhagM[1]}`);
    return parts.length > 0
      ? parts.join(' • ')
      : pickL(
          cLang,
          'मूलांक • भाग्यांक • नामांक • लो-शू राजयोग सक्रिय',
          'Mulank • Bhagyank • Namank • Lo Shu Rajyoga Active',
          'મૂલાંક • ભાગ્યાંક • નામાંક • લો-શૂ રાજયોગ સક્રિય'
        );
  })();

  const getToneDisplayLabel = (t: ToneConfig) => {
    if (cLang === 'en') return t.label;
    return t.labelHindi;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-1 sm:p-3 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
      data-swipe-ignore="true"
      onClick={onClose}
    >
      <div
        className={`bg-[#FAF2E4] border-2 border-[#8C6239] rounded-2xl w-full shadow-2xl flex flex-col transition-all duration-300 ${
          isExpanded ? 'h-[98dvh] max-w-[98vw]' : 'h-[95dvh] sm:h-[92dvh] max-h-[96dvh] max-w-4xl'
        } overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile-Safe 2-Row Header: Row 1 always pins Back + Title + Close inside viewport; Row 2 holds action tools */}
        <div className="bg-gradient-to-r from-[#5C1414] via-[#7A1D1D] to-[#5C1414] text-[#FAF2E4] border-b-2 border-[#B58738] shadow-sm shrink-0">
          {/* Row 1: Prominent Return/Back + Identity + Close */}
          <div className="px-2.5 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={onClose}
                className="px-2 py-1.5 rounded-xl bg-black/25 hover:bg-black/40 border border-[#FFD88A]/35 text-[#FFD88A] hover:text-white flex items-center gap-1 text-xs font-bold shrink-0 cursor-pointer transition active:scale-95"
                aria-label={pickL(cLang, 'वापस जाएँ', 'Go Back', 'પાછા જાઓ')}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickL(cLang, 'वापस', 'Back', 'પાછા')}</span>
              </button>

              <div className="relative shrink-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#B58738] to-[#734A1B] border border-[#FAF2E4] flex items-center justify-center text-[#FAF2E4] font-bold text-sm sm:text-base shadow-inner">
                  ॐ
                </div>
                {isListening && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border border-white"></span>
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm sm:text-base font-bold font-granth tracking-wide text-[#FFD88A] truncate">
                    {pickL(cLang, 'विदुषी उमा जी', 'Vidushi Uma Ji', 'વિદુષી ઉમા જી')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshUmaLink()}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/25 text-[10px] text-[#E6C687] shrink-0 cursor-pointer"
                    title={pickL(cLang, 'संपर्क स्थिति रिफ्रेश करें', 'Refresh connection status', 'કનેક્શન સ્થિતિ રિફ્રેશ કરો')}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        umaLink === 'online' || umaLink === 'nokey' ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <span className="hidden xs:inline sm:inline">
                      {umaLink === 'online' || umaLink === 'nokey'
                        ? pickL(cLang, 'ऑनलाइन', 'Online', 'ઓનલાઇન')
                        : pickL(cLang, 'सूक्ष्म गणित', 'Vedic Engine', 'સૂક્ષ્મ ગણિત')}
                    </span>
                  </button>
                </div>
                <p className="text-[10px] text-[#E6C687] truncate">
                  {activeCategory === 'numerology'
                    ? pickL(cLang, '🔢 वैदिक एवं कॉल्डियन अंक-शास्त्र फलादेश', '🔢 Vedic & Chaldean Numerology Predictions', '🔢 વૈદિક અને કોલ્ડિયન અંક-શાસ્ત્ર ફળાદેશ')
                    : pickL(cLang, 'काशी-उज्जैन परंपरा • सूक्ष्म वैदिक ज्योतिषाचार्य', 'Kashi–Ujjain Tradition • Vedic Jyotishacharya', 'કાશી-ઉજ્જૈન પરંપરા • સૂક્ષ્મ વૈદિક જ્યોતિષાચાર્ય')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-black/25 hover:bg-black/40 border border-[#FFD88A]/30 text-[#FFD88A] hover:text-white cursor-pointer transition shrink-0 active:scale-95"
              aria-label={pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Row 2: Compact Action Strip (Never collides with Back/Close) */}
          <div className="px-2.5 pb-2 sm:px-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-white/10 pt-1.5">
            {playingVoiceId && (
              <button
                type="button"
                onClick={() => {
                  umaVoice.stop();
                  setPlayingVoiceId(null);
                }}
                className="px-2 py-1 rounded-lg bg-amber-300 text-[#4A1010] text-[11px] font-black flex items-center gap-1 cursor-pointer animate-pulse shrink-0"
                title={pickL(cLang, 'वाणी रोकें', 'Stop Voice', 'વાણી રોકો')}
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>{pickL(cLang, 'रोकें', 'Stop', 'રોકો')}</span>
              </button>
            )}

            {/* Traditional 6-Point Upay Parchi Trigger */}
            <button
              type="button"
              onClick={() => setIsUpayParchiOpen(true)}
              className="px-2 py-1 rounded-lg bg-[#FAF2E4] hover:bg-white text-[#7A1D1D] text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer border border-[#B58738] shrink-0"
              title={pickL(cLang, '६-सूत्रीय उपाय पर्ची', '6-Point Remedy Slip', '૬-સૂત્રીય ઉપાય પર્ચી')}
            >
              <FileText className="w-3 h-3 text-[#7A1D1D]" />
              <span>{pickL(cLang, 'पर्ची', 'Slip', 'પર્ચી')}</span>
            </button>

            {/* WhatsApp Client Bot Trigger */}
            <button
              type="button"
              onClick={() => setIsWhatsAppBotOpen(true)}
              className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer border border-emerald-500/50 shrink-0"
              title={pickL(cLang, 'यजमान व्हाट्सएप बॉट', 'Yajman WhatsApp Bot', 'યજમાન વોટ્સએપ બોટ')}
            >
              <MessageSquare className="w-3 h-3 text-emerald-200" />
              <span className="text-[11px] font-bold">{pickL(cLang, 'यजमान बॉट', 'Client Bot', 'યજમાન બોટ')}</span>
            </button>

            {/* Full Session PDF Export */}
            <button
              type="button"
              onClick={handleExportFullSessionPdf}
              disabled={isGeneratingPdf}
              className="px-2 py-1 rounded-lg bg-[#B58738] hover:bg-[#9B7028] text-[#2C0A0A] text-xs font-bold flex items-center gap-1 transition shadow-xs cursor-pointer border border-[#FAF2E4]/40 disabled:opacity-50 shrink-0"
              title={pickL(cLang, 'सम्पूर्ण संवाद की PDF डाउनलोड करें', 'Download Full Consultation PDF', 'સંપૂર્ણ સંવાદની PDF ડાઉનલોડ કરો')}
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              <span className="text-[11px] font-bold">PDF</span>
            </button>

            {/* Auto-Speak Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !autoSpeak;
                setAutoSpeak(next);
                if (!next) umaVoice.stop();
              }}
              className={`px-2 py-1 rounded-lg border text-xs flex items-center gap-1 transition cursor-pointer shrink-0 ${
                autoSpeak
                  ? 'bg-[#FAF2E4] text-[#7A1D1D] border-[#FAF2E4] font-bold'
                  : 'bg-[#5C1414] text-[#E6C687] border-[#B58738]/50'
              }`}
              title={
                autoSpeak
                  ? pickL(cLang, 'ऑटो वॉइस चालू है', 'Auto voice is ON', 'ઓટો વૉઇસ ચાલુ છે')
                  : pickL(cLang, 'ऑटो वॉइस बंद है', 'Auto voice is OFF', 'ઓટો વૉઇસ બંધ છે')
              }
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="text-[11px] font-semibold">
                {autoSpeak
                  ? pickL(cLang, 'स्वर चालू', 'Voice On', 'સ્વર ચાલુ')
                  : pickL(cLang, 'स्वर', 'Voice', 'સ્વર')}
              </span>
            </button>

            {/* Tone Selector Button with Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsToneMenuOpen((prev) => !prev)}
                className="px-2 py-1 rounded-lg bg-[#5C1414] hover:bg-[#6D1B1B] text-[#FFD88A] border border-[#B58738]/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shadow-xs"
                title={pickL(cLang, 'वाणी शैली (Tone) बदलें', 'Change Voice Tone', 'વાણી શૈલી (Tone) બદલો')}
              >
                <span>{UMA_TONES[selectedTone]?.badge || '🧘'}</span>
                <span className="text-[11px] font-semibold">
                  {cLang === 'en'
                    ? UMA_TONES[selectedTone]?.label || 'Calm'
                    : UMA_TONES[selectedTone]?.labelHindi.split(' ')[0] || 'शांत'}
                </span>
                <ChevronDown className="w-3 h-3 text-[#FFD88A]/80" />
              </button>

              {isToneMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#FFFDF9] border border-[#8C6239]/40 rounded-xl shadow-2xl z-50 p-2 space-y-1 animate-in fade-in zoom-in-95">
                  <div className="px-2 py-1 border-b border-[#E2D2BE]/60 text-[10.5px] font-bold text-[#5C3A21] flex items-center justify-between">
                    <span>{pickL(cLang, 'उमा वाणी शैली (Voice Tone)', 'Uma Voice Tone', 'ઉમા વાણી શૈલી (Voice Tone)')}</span>
                    <span className="text-[9.5px] text-[#B58738]">Neural2 • SSML</span>
                  </div>
                  {(Object.values(UMA_TONES) as ToneConfig[]).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTone(t.id, true)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs transition flex items-start gap-2 cursor-pointer ${
                        selectedTone === t.id
                          ? 'bg-[#7A1D1D] text-white font-bold'
                          : 'hover:bg-[#FAF2E4] text-[#3E2714]'
                      }`}
                    >
                      <span className="text-sm shrink-0">{t.badge}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11.5px]">{getToneDisplayLabel(t)}</span>
                          <span className={`text-[9.5px] ${selectedTone === t.id ? 'text-[#FFD88A]' : 'text-stone-500'}`}>
                            {t.label}
                          </span>
                        </div>
                        <p className={`text-[10px] leading-tight line-clamp-1 ${selectedTone === t.id ? 'text-[#FFEEC9]' : 'text-[#7D5A3C]'}`}>
                          {cLang === 'en' ? t.stylePrompt : t.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Tone Selection Bar */}
        <div className="bg-[#FAF2E4] px-3 py-1 border-b border-[#E2D2BE] flex items-center justify-between gap-1 text-xs shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#5C3A21] font-semibold shrink-0">
            <Volume2 className="w-3.5 h-3.5 text-[#B58738]" />
            <span className="text-[11px] font-bold">{pickL(cLang, 'वाणी शैली:', 'Voice Tone:', 'વાણી શૈલી:')}</span>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {(Object.values(UMA_TONES) as ToneConfig[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTone(t.id, true)}
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                  selectedTone === t.id
                    ? 'bg-[#7A1D1D] text-[#FFD88A] shadow-xs ring-1 ring-amber-400 font-black'
                    : 'bg-white/80 hover:bg-white text-[#5C3A21] border border-[#B58738]/30'
                }`}
                title={`${t.label}: ${cLang === 'en' ? t.stylePrompt : t.description}`}
              >
                <span>{t.badge}</span>
                <span>{getToneDisplayLabel(t)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Non-blocking inline notice banner */}
        {umaNotice && (
          <div className="bg-amber-900 text-[#FFD88A] px-3 py-1.5 text-xs font-bold flex items-center justify-between gap-2 shrink-0 border-b border-[#B58738]/40">
            <span className="leading-snug">{umaNotice}</span>
            <button
              type="button"
              onClick={() => setUmaNotice(null)}
              className="p-0.5 text-[#FFD88A]/80 hover:text-white cursor-pointer shrink-0"
              aria-label="Close notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact 1-Line Context Bar: Numerology Mode vs Kundali Mode */}
        <div className="bg-[#F4E8D1] py-1.5 px-2.5 sm:px-4 border-b border-[#8C6239]/30 flex items-center justify-between gap-2 shrink-0">
          {activeCategory === 'numerology' ? (
            <>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#5C3A21] min-w-0 truncate">
                <span className="bg-[#7A1D1D] text-[#FFD88A] px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                  {pickL(cLang, '🔢 अंक-शास्त्र', '🔢 Numerology', '🔢 અંક-શાસ્ત્ર')}
                </span>
                <span className="font-bold text-[#3E2714] truncate">{ankSummaryText}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleSubmit(
                      numerologyContext ||
                        pickL(
                          cLang,
                          'मेरे मूलांक, भाग्यांक, नामांक स्पेलिंग सुधार व लो-शू चक्र राजयोग का सम्पूर्ण फलादेश और उपाय बताएं',
                          'Give a complete Mulank, Bhagyank, Name spelling & Lo Shu Rajyoga reading with remedies',
                          'મારા મૂલાંક, ભાગ્યાંક, નામાંક સ્પેલિંગ સુધારણા અને લો-શૂ ચક્ર રાજયોગનું સંપૂર્ણ ફળાદેશ અને ઉપાય જણાવો'
                        )
                    )
                  }
                  className="px-2 py-0.5 bg-[#7A1D1D] text-[#FFD88A] rounded text-[10px] font-bold cursor-pointer hover:bg-[#5C1414]"
                >
                  {pickL(cLang, '✨ अंक फलादेश', '✨ Ank Reading', '✨ અંક ફળાદેશ')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCategory('kundali')}
                  className="px-2 py-0.5 bg-white text-[#5C3A21] border border-[#8C6239]/40 rounded text-[10px] font-bold cursor-pointer hover:bg-[#FAF2E4]"
                >
                  {pickL(cLang, 'कुण्डली मोड', 'Kundali Mode', 'કુંડળી મોડ')}
                </button>
              </div>
            </>
          ) : currentKundali && liveMicroProfile ? (
            <>
              <div className="flex items-center gap-1.5 text-[11px] text-[#5C3A21] min-w-0 truncate">
                {savedProfilesList.length > 1 ? (
                  <div className="max-w-[155px] shrink-0">
                    <ParchmentSelect
                      value={`${currentKundali.name}_${currentKundali.birthTime}`}
                      onChange={(val) => {
                        const found = savedProfilesList.find(
                          (p) => `${p.name}_${p.birthTime}` === val
                        );
                        if (found) {
                          setCurrentKundali(found);
                          if (onSelectKundali) onSelectKundali(found);
                        }
                      }}
                      title={pickL(cLang, 'अन्य सहेजी गई कुण्डली चुनें', 'Select saved Kundali', 'અન્ય સાચવેલ કુંડળી પસંદ કરો')}
                      compact
                      className="!bg-[#7A1D1D] !text-[#FFD88A] !border-[#B56A00] !rounded !py-0.5 !px-2 !min-h-[26px] !text-[11px]"
                      options={savedProfilesList.map((p) => ({
                        value: `${p.name}_${p.birthTime}`,
                        label: `${p.name} (${trRashi(p.lagnaRashi, cLang)})`,
                      }))}
                    />
                  </div>
                ) : (
                  <span className="bg-[#7A1D1D] text-white px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                    {currentKundali.name}
                  </span>
                )}
                <span className="truncate font-semibold text-[11px]">
                  {pickL(cLang, 'लग्न:', 'Lagna:', 'લગ્ન:')}{' '}
                  <strong className="text-[#7A1D1D]">{trRashi(liveMicroProfile.lagnaRashi, cLang)}</strong> •{' '}
                  {pickL(cLang, 'चंद्र:', 'Moon:', 'ચંદ્ર:')}{' '}
                  <strong className="text-[#7A1D1D]">{trRashi(liveMicroProfile.moonRashi, cLang)}</strong> •{' '}
                  {pickL(cLang, 'दशा:', 'Dasha:', 'દશા:')}{' '}
                  <strong className="text-[#7A1D1D]">{trPlanet(liveMicroProfile.mahadasha, cLang)}-{trPlanet(liveMicroProfile.antardasha, cLang)}</strong>
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() =>
                    handleSubmit(
                      pickL(
                        cLang,
                        'मेरी सम्पूर्ण जन्म कुंडली का गहन विश्लेषण करें: प्रमुख राजयोग, ग्रह स्थिति, वर्तमान महादशा का फल और कष्ट निवारण हेतु सटीक सात्विक उपाय बताएं।',
                        'Analyze my complete birth chart in depth: key Rajyogas, planetary strengths, current Mahadasha results, and sattvic remedies.',
                        'મારી સંપૂર્ણ જન્મ કુંડળીનું ઊંડાણપૂર્વક વિશ્લેષણ કરો: મુખ્ય રાજયોગ, ગ્રહ સ્થિતિ, વર્તમાન મહાદશાનું ફળ અને સાત્વિક ઉપાયો જણાવો.'
                      )
                    )
                  }
                  className="px-2 py-0.5 bg-gradient-to-r from-[#B56A00] to-[#8C6239] text-white rounded text-[10px] font-bold shadow-2xs cursor-pointer shrink-0"
                >
                  {pickL(cLang, '✨ फलादेश', '✨ Reading', '✨ ફળાદેશ')}
                </button>
                <button
                  onClick={() => setIsBirthFormOpen((prev) => !prev)}
                  className="px-2 py-0.5 bg-white text-[#7A1D1D] border border-[#8C6239]/40 rounded text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-0.5"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>
                    {isBirthFormOpen
                      ? pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')
                      : pickL(cLang, 'जातक बदलें', 'Switch Native', 'જાતક બદલો')}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between w-full gap-2">
              <span className="text-[11px] font-serif font-semibold text-[#7A1D1D] truncate">
                {pickL(
                  cLang,
                  '🔮 तात्कालिक प्रश्न-कुण्डली एवं अंक-ज्योतिष सूक्ष्म गणित सक्रिय',
                  '🔮 Live Prashna Horary & Numerology Calculations Active',
                  '🔮 તાત્કાલિક પ્રશ્ન-કુંડળી અને અંક-જ્યોતિષ ગણિત સક્રિય'
                )}
              </span>
              <button
                onClick={() => setIsBirthFormOpen((prev) => !prev)}
                className="px-2 py-0.5 bg-[#7A1D1D] text-white rounded text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1"
              >
                <UserPlus className="w-3 h-3" />
                <span>
                  {isBirthFormOpen
                    ? pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')
                    : pickL(cLang, '➕ जन्म विवरण', '➕ Birth Details', '➕ જન્મ વિગત')}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Smart Birth Details Input Card */}
        {isBirthFormOpen && (
          <div className="bg-gradient-to-br from-[#FFFDF8] via-[#FAF2E4] to-[#F4E8D1] border-b-2 border-[#B58738] p-3 sm:p-4 shadow-inner space-y-3">
            <div className="flex items-center justify-between border-b border-[#8C6239]/20 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#7A1D1D] text-[#FFD88A] flex items-center justify-center text-xs font-bold">
                  ॐ
                </span>
                <div>
                  <h4 className="font-serif font-bold text-sm text-[#7A1D1D]">
                    {pickL(
                      cLang,
                      'स्मार्ट जन्म विवरण इनपुट — उमा सटीक कुंडली फलादेश',
                      'Smart Birth Details Input — Accurate Kundali Reading',
                      'સ્માર્ટ જન્મ વિગત ઇનપુટ — સચોટ કુંડળી ફળાદેશ'
                    )}
                  </h4>
                  <p className="text-[11px] text-[#5C3A21]">
                    {pickL(
                      cLang,
                      'अपना या किसी भी जातक का जन्म विवरण भरें। उमा तुरंत D-1, D-9, D-10 व विंशोत्तरी दशा स्तर पर सूक्ष्म गणित स्थापित कर लेंगी।',
                      'Enter your or any native’s birth details. Uma will immediately compute D-1, D-9, D-10 & Vimshottari Dasha calculations.',
                      'તમારી અથવા કોઈપણ જાતકની જન્મ વિગતો ભરો. ઉમા તરત જ D-1, D-9, D-10 અને વિંશોત્તરી દશાની ગણતરી સ્થાપિત કરશે.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBirthFormOpen(false)}
                className="text-[#8C6239] hover:text-[#5C1414] p-1 rounded-full cursor-pointer"
                title={pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateQuickKundali} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                {/* 1. Name */}
                <div>
                  <label className="block text-[11px] font-bold text-[#5C3A21] mb-1 flex items-center gap-1 font-serif">
                    <User className="w-3 h-3 text-[#B56A00]" />
                    <span>{pickL(cLang, 'जातक का नाम *', 'Native Name *', 'જાતકનું નામ *')}</span>
                  </label>
                  <input
                    type="text"
                    value={birthName}
                    onChange={(e) => setBirthName(e.target.value)}
                    placeholder={pickL(cLang, 'उदा. राहुल शर्मा', 'e.g. Rahul Sharma', 'દા.ત. રાહુલ શર્મા')}
                    required
                    className="w-full bg-[#FFFDF8] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-xs text-[#3E2714] focus:outline-none focus:ring-1 focus:ring-[#7A1D1D]"
                  />
                </div>

                {/* 2. Birth Date (Android WebView safe custom modal) */}
                <div>
                  <label className="block text-[11px] font-bold text-[#5C3A21] mb-1 flex items-center gap-1 font-serif">
                    <Calendar className="w-3 h-3 text-[#B56A00]" />
                    <span>{pickL(cLang, 'जन्म तिथि *', 'Birth Date *', 'જન્મ તારીખ *')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsBirthDatePickerOpen(true)}
                    className="w-full bg-[#FFFDF8] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-xs text-left text-[#3E2714] font-semibold flex items-center justify-between gap-1 cursor-pointer"
                  >
                    <span className="truncate">{birthDate || '1995-01-01'}</span>
                    <Calendar className="w-3.5 h-3.5 text-[#B56A00] shrink-0" />
                  </button>
                </div>

                {/* 3. Birth Time */}
                <div>
                  <label className="block text-[11px] font-bold text-[#5C3A21] mb-1 flex items-center gap-1 font-serif">
                    <Clock className="w-3 h-3 text-[#B56A00]" />
                    <span>{pickL(cLang, 'जन्म समय *', 'Birth Time *', 'જન્મ સમય *')}</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={birthHour}
                      onChange={(e) => setBirthHour(e.target.value.replace(/\D/g, '').slice(0, 2))}
                      onBlur={() => {
                        const n = Math.max(1, Math.min(12, parseInt(birthHour || '12', 10) || 12));
                        setBirthHour(String(n).padStart(2, '0'));
                      }}
                      className="w-12 text-center bg-[#FFFDF8] border border-[#8C6239]/40 rounded-lg py-1.5 text-xs text-[#3E2714]"
                      title={pickL(cLang, 'घंटे (1-12)', 'Hours (1-12)', 'કલાક (1-12)')}
                    />
                    <span className="text-[#8C6239] font-bold">:</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={birthMinute}
                      onChange={(e) => setBirthMinute(e.target.value.replace(/\D/g, '').slice(0, 2))}
                      onBlur={() => {
                        const n = Math.max(0, Math.min(59, parseInt(birthMinute || '0', 10) || 0));
                        setBirthMinute(String(n).padStart(2, '0'));
                      }}
                      className="w-12 text-center bg-[#FFFDF8] border border-[#8C6239]/40 rounded-lg py-1.5 text-xs text-[#3E2714]"
                      title={pickL(cLang, 'मिनट (0-59)', 'Minutes (0-59)', 'મિનિટ (0-59)')}
                    />
                    <div className="flex rounded-lg overflow-hidden border border-[#8C6239]/40 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setBirthAmPm('AM')}
                        className={`px-1.5 py-1.5 font-bold cursor-pointer ${
                          birthAmPm === 'AM'
                            ? 'bg-[#7A1D1D] text-white'
                            : 'bg-[#FFFDF8] text-[#5C3A21] hover:bg-[#F4E8D1]'
                        }`}
                      >
                        AM
                      </button>
                      <button
                        type="button"
                        onClick={() => setBirthAmPm('PM')}
                        className={`px-1.5 py-1.5 font-bold cursor-pointer ${
                          birthAmPm === 'PM'
                            ? 'bg-[#7A1D1D] text-white'
                            : 'bg-[#FFFDF8] text-[#5C3A21] hover:bg-[#F4E8D1]'
                        }`}
                      >
                        PM
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Birth Place */}
                <div>
                  <label className="block text-[11px] font-bold text-[#5C3A21] mb-1 flex items-center gap-1 font-serif">
                    <MapPin className="w-3 h-3 text-[#B56A00]" />
                    <span>{pickL(cLang, 'जन्म स्थान / शहर *', 'Birth Place / City *', 'જન્મ સ્થળ / શહેર *')}</span>
                  </label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder={pickL(cLang, 'उदा. नई दिल्ली, वाराणसी, जयपुर', 'e.g. New Delhi, Varanasi, Jaipur', 'દા.ત. અમદાવાદ, વડોદરા, સુરત')}
                    required
                    className="w-full bg-[#FFFDF8] border border-[#8C6239]/40 rounded-lg px-2.5 py-1.5 text-xs text-[#3E2714] focus:outline-none focus:ring-1 focus:ring-[#7A1D1D]"
                  />
                </div>
              </div>

              {/* Quick Popular City Selector Pills */}
              <div className="flex items-center gap-1 overflow-x-auto py-1 text-[11px]">
                <span className="text-[#8C6239] font-serif shrink-0">
                  {pickL(cLang, 'लोकप्रिय शहर:', 'Popular Cities:', 'લોકપ્રિય શહેરો:')}
                </span>
                {POPULAR_BIRTH_CITIES.map((c) => {
                  const cityLabel = cLang === 'en' ? c.nameEn : cLang === 'gu' ? c.nameGu : c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setBirthPlace(cityLabel)}
                      className={`px-2 py-0.5 rounded-full border transition cursor-pointer shrink-0 font-serif ${
                        birthPlace === cityLabel || birthPlace === c.name
                          ? 'bg-[#7A1D1D] text-white border-[#7A1D1D]'
                          : 'bg-[#FFFDF8] text-[#5C3A21] hover:bg-[#FAF2E4] border-[#8C6239]/30'
                      }`}
                    >
                      {cityLabel}
                    </button>
                  );
                })}
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsBirthFormOpen(false)}
                  className="px-3 py-1.5 bg-[#FAF2E4] hover:bg-[#EBDCC0] text-[#5C3A21] border border-[#8C6239]/30 rounded-lg text-xs font-serif cursor-pointer"
                >
                  {pickL(cLang, 'रद्द करें', 'Cancel', 'રદ કરો')}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingKundali}
                  className="px-4 py-1.5 bg-gradient-to-r from-[#7A1D1D] via-[#8F2121] to-[#B56A00] hover:from-[#5C1414] hover:to-[#8C6239] text-[#FFFDF8] rounded-lg text-xs font-bold font-serif shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isCreatingKundali ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{pickL(cLang, 'कुंडली गणना जारी है...', 'Calculating chart...', 'કુંડળી ગણતરી ચાલુ છે...')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-[#FFD88A]" />
                      <span>{pickL(cLang, '✨ कुंडली तैयार करें व उमा से परामर्श लें', '✨ Generate Chart & Consult Uma', '✨ કુંડળી બનાવો અને ઉમા પાસેથી પરામર્શ લો')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Listening Status Bar when Mic is active */}
        {isListening && (
          <div className="bg-rose-100 border-b border-rose-300 px-4 py-2 flex items-center justify-between text-rose-800 text-xs font-bold animate-pulse">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-rose-600 animate-spin" />
              <span>
                {voiceTranscript ||
                  pickL(
                    cLang,
                    'उमा सुन रही हैं... (कृपया स्पष्ट हिन्दी में बोलें)',
                    'Uma is listening... (Please speak clearly)',
                    'ઉમા સાંભળી રહ્યા છે... (કૃપા કરીને સ્પષ્ટ બોલો)'
                  )}
              </span>
            </div>
            <button
              onClick={handleVoiceInput}
              className="px-2 py-0.5 bg-rose-600 text-white rounded text-[11px] cursor-pointer"
            >
              {pickL(cLang, 'रोकें', 'Stop', 'રોકો')}
            </button>
          </div>
        )}

        {/* Category Tabs */}
        <div className="bg-[#EBDCC0] px-2.5 py-1 overflow-x-auto no-scrollbar flex items-center gap-1 border-b border-[#8C6239]/30 shrink-0">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveCategory(tab.id);
                setShowSuggestionsBar(true);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-serif whitespace-nowrap transition cursor-pointer ${
                activeCategory === tab.id
                  ? 'bg-[#7A1D1D] text-[#FAF2E4] font-bold shadow-2xs'
                  : 'bg-[#FAF2E4] text-[#5C3A21] hover:bg-[#F4E8D1] border border-[#8C6239]/30'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowSuggestionsBar((prev) => !prev)}
            className="px-2 py-1 rounded-full text-[10px] font-bold bg-[#FAF2E4] text-[#7A1D1D] border border-[#8C6239]/30 whitespace-nowrap cursor-pointer ml-auto shrink-0"
          >
            {showSuggestionsBar
              ? pickL(cLang, 'सुझाव छुपाएं ▲', 'Hide Prompts ▲', 'સૂચનો છુપાવો ▲')
              : pickL(cLang, '💡 प्रश्न सुझाव ▼', '💡 Prompts ▼', '💡 પ્રશ્ન સૂચનો ▼')}
          </button>
        </div>

        {/* Suggested Question Chips */}
        {(showSuggestionsBar || messages.length <= 1) && (
          <div className="bg-[#FAF2E4] px-2.5 py-1.5 overflow-x-auto no-scrollbar flex items-center gap-1.5 border-b border-[#8C6239]/20 shrink-0">
            {suggestions.map((sug, idx) => (
              <button
                key={idx}
                onClick={() => handleSubmit(sug)}
                className="px-2 py-1 bg-[#F4E8D1] hover:bg-[#EBDCC0] border border-[#8C6239]/30 rounded-lg text-[11px] font-serif text-[#5C3A21] whitespace-nowrap transition flex items-center gap-1 group cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-[#B56A00] group-hover:scale-110 transition shrink-0" />
                <span className="truncate max-w-[260px]">{sug}</span>
              </button>
            ))}
          </div>
        )}

        {/* Messages List Container */}
        <div className="flex-1 sm:p-4 p-2.5 bg-[#FAF2E4] overflow-y-auto overscroll-contain min-h-0 space-y-3">
          {messages.map((msg, msgIndex) => {
            const isUma = msg.sender === 'uma';
            const isLatestUma =
              isUma &&
              msgIndex === messages.map((m) => m.sender).lastIndexOf('uma');

            const displayRawText = msg.id === 'init_1' ? initialGreeting : msg.text;

            // Extract follow-up question chips if present
            let mainText = displayRawText;
            let followUpChips: string[] = [];
            if (isUma) {
              const marker = '[अगले प्रश्न]:';
              const pos = displayRawText.indexOf(marker);
              if (pos !== -1) {
                mainText = displayRawText.substring(0, pos).replace(/\n?---\s*$/, '').trim();
                const rawChips = displayRawText.substring(pos + marker.length).trim();
                followUpChips = rawChips
                  .split('\n')
                  .map((s) => s.replace(/^[•\-\*\d\.\s]+/, '').trim())
                  .filter((s) => s.length > 3);
              }
            }

            return (
              <div
                key={msg.id}
                ref={isLatestUma ? latestUmaMsgRef : undefined}
                className={`flex gap-2 sm:gap-3 ${isUma ? 'justify-start' : 'justify-end'} animate-in fade-in duration-200`}
              >
                {isUma && (
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#7A1D1D] to-[#4A1010] text-[#FAF2E4] border border-[#B58738] flex items-center justify-center shrink-0 text-xs sm:text-sm font-bold shadow-sm mt-1">
                    ॐ
                  </div>
                )}
                <div
                  className={`max-w-[95%] sm:max-w-[88%] rounded-xl p-3 sm:p-4 relative ${
                    isUma
                      ? 'bg-[#FFFDF8] border-2 border-[#8C6239]/30 text-[#3E2714] shadow-md'
                      : 'bg-gradient-to-r from-[#7A1D1D] to-[#8F2121] text-[#FAF2E4] border border-[#B58738] shadow-sm font-serif text-xs sm:text-sm py-2 px-3 ml-6'
                  }`}
                >
                  {isUma && (
                    <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#8C6239]/20 text-xs text-[#735133]">
                      <div className="flex items-center gap-1.5 font-serif font-bold text-[#8F2121]">
                        <span>॥</span>
                        <span>{pickL(cLang, 'उमा ज्योतिषाचार्य निर्णय', 'Uma Jyotishacharya Verdict', 'ઉમા જ્યોતિષાચાર્ય નિર્ણય')}</span>
                        <span>॥</span>
                      </div>
                      <span className="text-[11px] text-[#8C6239]">
                        {msg.timestamp.toLocaleTimeString(dateLocale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )}

                  <div className="font-serif text-sm sm:text-base leading-relaxed tracking-wide select-text">
                    {isUma ? renderUmaFormattedText(mainText) : <div className="whitespace-pre-line">{mainText}</div>}
                  </div>

                  {/* Interactive Single-Tap Follow-Up Question Chips */}
                  {isUma && followUpChips.length > 0 && (
                    <div className="mt-3.5 pt-3 border-t border-[#8C6239]/25 space-y-2">
                      <p className="text-[11px] font-bold text-[#8F2121] flex items-center gap-1 font-serif">
                        <Sparkles className="w-3.5 h-3.5 text-[#B58738]" />
                        <span>{pickL(cLang, 'त्वरित अनुवर्ती प्रश्न (एक क्लिक में पूछें):', 'Quick Follow-up Questions (Tap to ask):', 'ત્વરિત અનુવર્તી પ્રશ્નો (એક ક્લિકમાં પૂછો):')}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {followUpChips.map((chip, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSubmit(chip)}
                            className="px-3 py-1.5 bg-[#F4E8D1] hover:bg-[#E8D6B5] text-[#4A2E12] text-xs font-serif font-medium rounded-full border border-[#8C6239]/40 cursor-pointer shadow-2xs transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-1"
                          >
                            <span>• {chip}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Navigation Action Buttons / Smart Birth Trigger */}
                  {isUma && !currentKundali && msg.actionPayload?.type === 'open_kundali' && (
                    <div className="mt-3 pt-2.5 border-t border-[#8C6239]/20 flex items-center justify-between flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setIsBirthFormOpen(true)}
                        className="text-xs font-bold text-[#7A1D1D] hover:bg-[#FAF2E4] flex items-center gap-1.5 bg-[#F4E8D1] px-3 py-1.5 rounded-lg border border-[#B58738] cursor-pointer shadow-xs transition hover:scale-[1.01]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#B56A00]" />
                        <span>{pickL(cLang, '✨ यहीं जन्म विवरण भरें (सटीक कुंडली फलादेश)', '✨ Enter Birth Details Here (Personalized Reading)', '✨ અહીં જન્મ વિગતો ભરો (સચોટ કુંડળી ફળાદેશ)')}</span>
                      </button>
                    </div>
                  )}

                  {msg.actionPayload && onNavigateTab && (msg.actionPayload.type !== 'open_kundali' || currentKundali) && (
                    <div className="mt-3 pt-2.5 border-t border-[#8C6239]/20 flex items-center justify-between flex-wrap gap-2">
                      <button
                        onClick={() => {
                          onClose();
                          if (msg.actionPayload?.type === 'open_panchang') onNavigateTab('panchang');
                          if (msg.actionPayload?.type === 'open_choghadiya') onNavigateTab('choghadiya');
                          if (msg.actionPayload?.type === 'open_kundali') onNavigateTab('kundali');
                          if (msg.actionPayload?.type === 'open_yatra') onNavigateTab('yatra');
                          if (msg.actionPayload?.type === 'open_muhurat') onNavigateTab('muhurat');
                          if (msg.actionPayload?.type === 'open_numerology') onNavigateTab('numerology');
                          if (msg.actionPayload?.type === 'open_vastu') onNavigateTab('vastu');
                          if (msg.actionPayload?.type === 'open_palmistry') onNavigateTab('palmistry');
                          if (msg.actionPayload?.type === 'open_gemology') onNavigateTab('gemology');
                          if (msg.actionPayload?.type === 'open_upay') onNavigateTab('upay');
                        }}
                        className="text-xs font-bold text-[#7A1D1D] hover:text-[#5C1414] hover:underline flex items-center gap-1 bg-[#F4E8D1] px-3 py-1.5 rounded-lg border border-[#8C6239]/30 cursor-pointer shadow-xs"
                      >
                        <span>{msg.actionPayload.label}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Voice / WhatsApp / PDF / Copy Controls */}
                  {isUma && (
                    <div className="mt-3 pt-2.5 border-t border-[#8C6239]/20 flex items-center justify-between flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* 1. Voice Play/Stop */}
                        <button
                          onClick={() => speakHindi(displayRawText, msg.id)}
                          className={`px-2.5 py-1 rounded-md border flex items-center gap-1.5 transition cursor-pointer font-medium ${
                            playingVoiceId === msg.id
                              ? 'bg-[#7A1D1D] text-white border-[#7A1D1D] shadow-sm'
                              : 'bg-[#F4E8D1] text-[#5C3A21] hover:bg-[#EBDCC0] border-[#8C6239]/40'
                          }`}
                          title={pickL(cLang, 'हिन्दी व संस्कृत श्लोक में सुनें', 'Listen to audio', 'વાણી શ્રવણ કરો')}
                        >
                          {playingVoiceId === msg.id ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5 text-amber-200" />
                              <span>{pickL(cLang, 'वाणी बंद', 'Stop Audio', 'વાણી બંધ')}</span>
                              <span className="flex items-center gap-0.5 ml-0.5" aria-hidden="true">
                                <span className="w-1 h-2 bg-amber-200 rounded-full animate-bounce" />
                                <span className="w-1 h-3 bg-amber-200 rounded-full animate-bounce [animation-delay:150ms]" />
                                <span className="w-1 h-1.5 bg-amber-200 rounded-full animate-bounce [animation-delay:300ms]" />
                              </span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 text-[#7A1D1D]" />
                              <span>{pickL(cLang, 'वाणी श्रवण', 'Listen', 'વાણી શ્રવણ')}</span>
                            </>
                          )}
                        </button>

                        {/* 2. Direct 1-Click WhatsApp Share */}
                        <button
                          onClick={() => {
                            const idx = messages.findIndex((m) => m.id === msg.id);
                            const userQuery =
                              idx > 0 && messages[idx - 1].sender === 'user'
                                ? messages[idx - 1].text
                                : undefined;
                            handleWhatsAppShare(displayRawText, userQuery);
                          }}
                          className="px-2.5 py-1 rounded-md border border-emerald-600/50 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 flex items-center gap-1 transition cursor-pointer font-medium"
                          title={pickL(cLang, 'यजमान को सीधे व्हाट्सएप पर भेजें', 'Send directly via WhatsApp', 'યજમાનને સીધા વોટ્સએપ પર મોકલો')}
                        >
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{pickL(cLang, 'WhatsApp शेयर', 'WhatsApp Share', 'WhatsApp શેર')}</span>
                        </button>

                        {/* 3. Direct PDF Generator */}
                        <button
                          onClick={() => {
                            const idx = messages.findIndex((m) => m.id === msg.id);
                            const userQuery =
                              idx > 0 && messages[idx - 1].sender === 'user'
                                ? messages[idx - 1].text
                                : undefined;
                            void handleDownloadPdfReport(displayRawText, userQuery);
                          }}
                          disabled={isGeneratingPdf}
                          className="px-2.5 py-1 rounded-md border border-amber-600/50 bg-amber-50 text-amber-900 hover:bg-amber-100 flex items-center gap-1 transition cursor-pointer font-medium disabled:opacity-50"
                          title={pickL(cLang, 'जातक के नाम की औपचारिक ज्योतिषीय परामर्श रिपोर्ट (PDF)', 'Download Official Astrology Consultation PDF', 'સત્તાવાર જ્યોતિષીય પરામર્શ રિપોર્ટ (PDF) ડાઉનલોડ કરો')}
                        >
                          {isGeneratingPdf ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-amber-700" />
                          )}
                          <span>{pickL(cLang, 'PDF रिपोर्ट', 'PDF Report', 'PDF રિપોર્ટ')}</span>
                        </button>

                        {/* 3b. Traditional 6-Point Upay Parchi Slip */}
                        <button
                          onClick={() => setIsUpayParchiOpen(true)}
                          className="px-2.5 py-1 rounded-md border border-[#7A1D1D]/50 bg-[#FFFDF8] text-[#7A1D1D] hover:bg-[#FAF2E4] flex items-center gap-1 transition cursor-pointer font-bold shadow-2xs"
                          title={pickL(cLang, 'पारंपरिक ज्योतिषीय लेटरहेड पर ६-सूत्रीय उपाय पर्ची खोलें व डाउनलोड करें', 'Open & download traditional 6-point Upay Remedy Slip', 'પારંપરિક લેટરહેડ પર ૬-સૂત્રીય ઉપાય પર્ચી ખોલો અને ડાઉનલોડ કરો')}
                        >
                          <FileText className="w-3.5 h-3.5 text-[#7A1D1D]" />
                          <span>{pickL(cLang, '📋 उपाय पर्ची', '📋 Upay Slip', '📋 ઉપાય પર્ચી')}</span>
                        </button>

                        {/* 4. Copy */}
                        <button
                          onClick={() => handleCopy(displayRawText, msg.id)}
                          className="p-1 text-[#8C6239] hover:text-[#5C3A21] rounded transition cursor-pointer"
                          title={pickL(cLang, 'प्रतिलिपि बनाएँ (Copy)', 'Copy text', 'કૉપી કરો')}
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <span className="text-[11px] text-[#8C6239] italic">॥ शुभम् भवतु ॥</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Loading Indicator with Vedic Chant */}
          {isLoading && (
            <div className="flex gap-3 justify-start animate-in fade-in duration-150">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#7A1D1D] text-[#FAF2E4] border-2 border-[#B58738] flex items-center justify-center shrink-0 text-sm font-bold shadow-md">
                ॐ
              </div>
              <div className="bg-[#FFFDF8] border-2 border-[#8C6239]/30 rounded-xl p-4 max-w-md shadow-md flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-[#7A1D1D] border-t-transparent rounded-full animate-spin shrink-0" />
                <div>
                  <p className="text-xs sm:text-sm font-serif font-bold text-[#7A1D1D]">
                    {pickL(
                      cLang,
                      'उमा कुण्डली के भावों, ग्रहों व दशा का सूक्ष्म विश्लेषण कर रही हैं...',
                      'Uma is performing deep house, planetary & dasha calculations...',
                      'ઉમા કુંડળીના ભાવ, ગ્રહો અને દશાનું સૂક્ષ્મ વિશ્લેષણ કરી રહ્યા છે...'
                    )}
                  </p>
                  <p className="text-[11px] text-[#735133] font-serif">
                    ॥ ॐ सूर्याय नमः • ॐ गुरवे नमः • ॐ नमः शिवाय ॥
                  </p>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar - Alexa Voice & Text input */}
        <div className="bg-[#F4E8D1] p-2.5 sm:p-3 border-t-2 border-[#8C6239]/30">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(inputQuery);
            }}
            className="flex items-center gap-2"
          >
            {/* Mic button for Alexa Voice query */}
            <button
              type="button"
              onClick={handleVoiceInput}
              className={`p-2.5 sm:p-3 rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-300'
                  : 'bg-[#FAF2E4] text-[#5C3A21] hover:bg-[#EBDCC0] border border-[#8C6239]/40'
              }`}
              title={
                isListening
                  ? pickL(cLang, 'बोलना बंद करें', 'Stop listening', 'બોલવાનું બંધ કરો')
                  : pickL(cLang, 'उमा से बोलकर पूछें (Alexa Voice)', 'Speak to ask Uma', 'ઉમાને બોલીને પૂછો')
              }
            >
              {isListening ? (
                <MicOff className="w-5 h-5 text-white" />
              ) : (
                <Mic className="w-5 h-5 text-[#7A1D1D]" />
              )}
            </button>

            <input
              id="uma-query-input"
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={
                activeCategory === 'numerology'
                  ? pickL(cLang, 'अंक ज्योतिष, नाम स्पेलिंग, मूलांक, लकी नंबर या उपाय पूछें...', 'Ask about numerology, name spelling, Mulank, lucky numbers or remedies...', 'અંક જ્યોતિષ, નામ સ્પેલિંગ, મૂલાંક, લકી નંબર કે ઉપાય પૂછો...')
                  : currentKundali
                  ? pickL(cLang, `उमा से ${currentKundali.name} जी की कुंडली, करियर, विवाह, दशा या उपाय पूछें...`, `Ask Uma about ${currentKundali.name}'s chart, career, marriage, dasha or remedies...`, `ઉમાને ${currentKundali.name} જી ની કુંડળી, કારકિર્દી, લગ્ન, દશા કે ઉપાય પૂછો...`)
                  : pickL(cLang, 'उमा से कोई भी ज्योतिषीय प्रश्न, करियर, विवाह, व्यापार या उपाय पूछें...', 'Ask Uma any astrology question about career, marriage, business or remedies...', 'ઉમાને કોઈપણ જ્યોતિષીય પ્રશ્ન, કારકિર્દી, લગ્ન, વેપાર કે ઉપાય પૂછો...')
              }
              className="flex-1 bg-[#FFFDF8] border-2 border-[#8C6239]/40 focus:border-[#7A1D1D] rounded-xl px-3 py-2 text-xs sm:text-base font-serif text-[#3E2714] placeholder:text-[#8C6239]/70 outline-none shadow-inner"
            />

            <button
              type="submit"
              disabled={!inputQuery.trim() || isLoading}
              className="px-3.5 py-2 bg-gradient-to-r from-[#7A1D1D] to-[#5C1414] disabled:opacity-40 hover:from-[#5C1414] hover:to-[#4A1010] text-[#FAF2E4] font-bold rounded-xl transition shadow-md flex items-center gap-1.5 text-xs sm:text-sm font-serif cursor-pointer shrink-0"
            >
              <span>{pickL(cLang, 'पूछें', 'Ask', 'પૂછો')}</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* WhatsApp Client Bot Modal Overlay */}
        {isWhatsAppBotOpen && (
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
            onClick={() => setIsWhatsAppBotOpen(false)}
          >
            <div
              className="bg-[#FAF2E4] border-2 border-[#8C6239] rounded-2xl w-full max-w-2xl h-[92dvh] max-h-[100dvh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Bot Header */}
              <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-3 sm:p-4 flex items-center justify-between gap-2 border-b border-emerald-600 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-full bg-emerald-600 border border-emerald-300 flex items-center justify-center shadow-inner shrink-0">
                    <MessageSquare className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm sm:text-lg font-granth text-emerald-100 flex items-center flex-wrap gap-1.5">
                      <span className="truncate">{pickL(cLang, 'यजमान व्हाट्सएप बॉट', 'Yajman WhatsApp Bot', 'યજમાન વોટ્સએપ બોટ')}</span>
                      <span className="text-[10px] bg-emerald-600 px-2 py-0.5 rounded text-white font-mono uppercase tracking-wider shrink-0">
                        BOT AI
                      </span>
                    </h3>
                    <p className="text-[11px] text-emerald-200 truncate">
                      {pickL(
                        cLang,
                        'यजमानों के प्रश्नों के सीधे व्हाट्सएप पर स्वचालित शास्त्रीय उत्तर व उपाय',
                        'Automated scriptural guidance & remedies for clients directly on WhatsApp',
                        'યજમાનોના પ્રશ્નોના સીધા વોટ્સએપ પર શાસ્ત્રીય ઉત્તર અને ઉપાય'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWhatsAppBotOpen(false)}
                  className="p-1.5 rounded-lg bg-black/20 hover:bg-emerald-700 text-emerald-200 hover:text-white cursor-pointer shrink-0"
                  aria-label={pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Bot Body */}
              <div className="flex-1 min-h-0 text-sm font-serif overflow-y-auto p-4 space-y-4">
                {/* Client Details Form */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FFFDF8] p-3 rounded-xl border border-[#8C6239]/30 shadow-xs">
                  <div>
                    <label className="block text-xs font-bold text-[#5C3A21] mb-1">
                      {pickL(cLang, 'यजमान / जातक का नाम:', 'Client / Native Name:', 'યજમાન / જાતકનું નામ:')}
                    </label>
                    <input
                      type="text"
                      value={clientBotName}
                      onChange={(e) => setClientBotName(e.target.value)}
                      placeholder={pickL(cLang, 'यजमान का नाम लिखें', 'Enter client name', 'યજમાનનું નામ લખો')}
                      className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-3 py-1.5 text-xs text-[#3E2714] focus:outline-[#7A1D1D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#5C3A21] mb-1">
                      {pickL(cLang, 'व्हाट्सएप मोबाइल नंबर (वैकल्पिक):', 'WhatsApp Mobile Number (Optional):', 'વોટ્સએપ મોબાઇલ નંબર (વૈકલ્પિક):')}
                    </label>
                    <input
                      type="text"
                      value={clientBotPhone}
                      onChange={(e) => setClientBotPhone(e.target.value)}
                      placeholder={pickL(cLang, 'उदा. 9876543210', 'e.g. 9876543210', 'દા.ત. 9876543210')}
                      className="w-full bg-[#FAF2E4] border border-[#8C6239]/40 rounded-lg px-3 py-1.5 text-xs text-[#3E2714] focus:outline-[#7A1D1D]"
                    />
                  </div>
                </div>

                {/* Quick Topic Selection */}
                <div>
                  <label className="block text-xs font-bold text-[#7A1D1D] mb-2">
                    {pickL(cLang, '१. त्वरित शास्त्रीय परामर्श विषय चुनें (Topic Select):', '1. Select a Quick Consultation Topic:', '૧. ત્વરિત શાસ્ત્રીય પરામર્શ વિષય પસંદ કરો:')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {botQuickTopics.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleGenerateBotMessage(item.prompt)}
                        disabled={isGeneratingBotMsg}
                        className="text-left px-3 py-2 bg-[#FFFDF8] hover:bg-emerald-50 border border-[#8C6239]/30 hover:border-emerald-600 rounded-lg text-xs text-[#3E2714] transition flex items-center justify-between cursor-pointer group disabled:opacity-50"
                      >
                        <span className="font-medium group-hover:text-emerald-800">{item.label}</span>
                        <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Status indicator */}
                {isGeneratingBotMsg && (
                  <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2.5 text-emerald-800 text-xs shadow-inner">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                    <span>
                      {pickL(
                        cLang,
                        'उमा यजमान हेतु संस्कृत श्लोक सहित शास्त्रोक्त परामर्श संदेश तैयार कर रही हैं...',
                        'Uma is drafting the consultation message with Sanskrit verses...',
                        'ઉમા યજમાન માટે સંસ્કૃત શ્લોક સાથે શાસ્ત્રોક્ત પરામર્શ સંદેશ તૈયાર કરી રહ્યા છે...'
                      )}
                    </span>
                  </div>
                )}

                {/* Generated WhatsApp Preview */}
                {clientBotGeneratedMsg && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-[#5C3A21]">
                        {pickL(cLang, '२. व्हाट्सएप संदेश पूर्वावलोकन (संपादन योग्य):', '2. WhatsApp Message Preview (Editable):', '૨. વોટ્સએપ સંદેશ પૂર્વાવલોકન (સંપાદન યોગ્ય):')}
                      </label>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(clientBotGeneratedMsg);
                          showUmaNotice(pickL(cLang, 'संदेश कॉपी कर लिया गया!', 'Message copied!', 'સંદેશ કૉપી થઈ ગયો!'));
                        }}
                        className="text-[11px] text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer font-bold"
                      >
                        <Copy className="w-3 h-3" /> {pickL(cLang, 'प्रतिलिपि (Copy)', 'Copy', 'કૉપી કરો')}
                      </button>
                    </div>
                    <textarea
                      rows={6}
                      value={clientBotGeneratedMsg}
                      onChange={(e) => setClientBotGeneratedMsg(e.target.value)}
                      className="w-full bg-[#FFFDF8] border border-[#8C6239]/40 rounded-xl p-3 text-xs text-[#2C0A0A] font-mono leading-relaxed focus:outline-[#7A1D1D] shadow-inner"
                    />
                  </div>
                )}
              </div>

              {/* Bot Footer Actions */}
              <div className="bg-[#F4E8D1] p-3 border-t border-[#8C6239]/30 flex items-center justify-between flex-wrap gap-2">
                <button
                  onClick={() => setIsWhatsAppBotOpen(false)}
                  className="px-3 py-1.5 border border-[#8C6239]/50 rounded-lg text-xs text-[#5C3A21] hover:bg-[#EBDCC0] cursor-pointer"
                >
                  {pickL(cLang, 'बंद करें', 'Close', 'બંધ કરો')}
                </button>

                <div className="flex items-center gap-2">
                  {clientBotGeneratedMsg && (
                    <button
                      onClick={() =>
                        handleDownloadPdfReport(
                          clientBotGeneratedMsg,
                          `${clientBotName || pickL(cLang, 'यजमान', 'Yajman', 'યજમાન')} ${pickL(cLang, 'जी का परामर्श', 'Consultation', 'જી નું પરામર્શ')}`
                        )
                      }
                      disabled={isGeneratingPdf}
                      className="px-3 py-1.5 bg-[#B58738] hover:bg-[#9B7028] text-[#2C0A0A] font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      {isGeneratingPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      <span>{pickL(cLang, 'PDF बनाएं', 'Create PDF', 'PDF બનાવો')}</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      if (!clientBotGeneratedMsg) {
                        showUmaNotice(pickL(cLang, 'कृपया पहले कोई विषय चुनकर संदेश तैयार करें।', 'Please select a topic to generate a message first.', 'કૃપા કરીને પહેલા કોઈ વિષય પસંદ કરીને સંદેશ તૈયાર કરો.'));
                        return;
                      }
                      openWhatsAppShare(clientBotGeneratedMsg, clientBotPhone);
                    }}
                    disabled={!clientBotGeneratedMsg}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{pickL(cLang, '📲 सीधे व्हाट्सएप पर भेजें', '📲 Send on WhatsApp', '📲 સીધા વોટ્સએપ પર મોકલો')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PDF Success Download Modal */}
        <PdfSuccessModal info={pdfSuccessInfo} onClose={() => setPdfSuccessInfo(null)} />

        {/* Traditional 6-Point Astrologer Upay Parchi (Prescription Slip) Modal */}
        <UpayParchiModal
          isOpen={isUpayParchiOpen}
          onClose={() => setIsUpayParchiOpen(false)}
          activeKundali={currentKundali}
          panchang={panchang}
          onOpenVishnuSahasranama={() => {
            setIsUpayParchiOpen(false);
            onClose();
            if (onNavigateTab) {
              onNavigateTab('vishnu_sahasranama');
            } else {
              window.dispatchEvent(
                new CustomEvent('navigate-to-tab', { detail: { tab: 'vishnu_sahasranama' } })
              );
            }
          }}
        />

        <VedicDatePickerModal
          isOpen={isBirthDatePickerOpen}
          value={birthDate}
          onChange={(val) => setBirthDate(val)}
          onClose={() => setIsBirthDatePickerOpen(false)}
          title={pickL(cLang, 'जन्म तिथि चुनें', 'Select Birth Date', 'જન્મ તારીખ પસંદ કરો')}
        />
      </div>
    </div>,
    document.body
  );
};
