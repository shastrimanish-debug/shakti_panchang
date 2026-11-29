import { jsPDF } from 'jspdf';
import { KundaliData } from '../types';
import {
  AstrologerBranding,
  EditableReportChapter,
  getAstrologerBranding,
} from './storage';
import {
  computeBhriguNandiNadi,
  computeTajikaVarshaphal,
  computeWesternTropical,
  formatPlanetLabel,
  formatDegMin,
} from './advancedAstrology';
import { waitForPdfFonts, type PdfResult } from './pdfFonts';
import { PDF_MM_H, PDF_MM_W, PDF_PX_H, PDF_PX_W } from './pdfPage';
import { deliverPdf, openExternal } from '../lib/device';

function pickL<T>(lang: string, hi: T, en: T, gu: T): T {
  const c = (lang || 'hi').slice(0, 2).toLowerCase();
  if (c === 'en' || c === 'es') return en;
  if (c === 'gu') return gu;
  return hi;
}

function reduceDigit(n: number): number {
  let v = Math.abs(Math.floor(n));
  while (v > 9) {
    v = String(v)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return v || 9;
}

function computeKua(year: number, gender: 'male' | 'female' = 'male'): { kua: number; group: string; wealthDir: string; healthDir: string; avoidDir: string } {
  const s = reduceDigit(year);
  let kua = gender === 'male'
    ? reduceDigit((year >= 2000 ? 9 - s : 10 - s) <= 0 ? (year >= 2000 ? 9 - s : 10 - s) + 9 : (year >= 2000 ? 9 - s : 10 - s))
    : reduceDigit(year >= 2000 ? s + 6 : s + 5);
  if (kua === 5) kua = gender === 'male' ? 2 : 8;
  const map: Record<number, { group: string; wealthDir: string; healthDir: string; avoidDir: string }> = {
    1: { group: 'East', wealthDir: 'South-East (SE)', healthDir: 'East (E)', avoidDir: 'South-West (SW)' },
    2: { group: 'West', wealthDir: 'North-East (NE)', healthDir: 'West (W)', avoidDir: 'North (N)' },
    3: { group: 'East', wealthDir: 'South (S)', healthDir: 'North (N)', avoidDir: 'West (W)' },
    4: { group: 'East', wealthDir: 'North (N)', healthDir: 'South (S)', avoidDir: 'North-East (NE)' },
    6: { group: 'West', wealthDir: 'West (W)', healthDir: 'North-East (NE)', avoidDir: 'South (S)' },
    7: { group: 'West', wealthDir: 'North-West (NW)', healthDir: 'South-West (SW)', avoidDir: 'East (E)' },
    8: { group: 'West', wealthDir: 'South-West (SW)', healthDir: 'North-West (NW)', avoidDir: 'South-East (SE)' },
    9: { group: 'East', wealthDir: 'East (E)', healthDir: 'South-East (SE)', avoidDir: 'North-West (NW)' },
  };
  return { kua, ...(map[kua] || map[1]) };
}

const PLANET_VASTU_ZONE: Record<string, { zone: string; remedy: string; mantra: string }> = {
  'सूर्य': { zone: 'पूर्व (East)', remedy: 'पूर्व दिशा में सूर्य यंत्र या तांबे का सूर्य स्थापित करें।', mantra: 'ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः' },
  'चंद्र': { zone: 'वायव्य / उत्तर-पूर्व (NW / NNE)', remedy: 'उत्तर-पूर्व में स्वच्छ जल कलश व सफेद पुष्प रखें।', mantra: 'ॐ श्रां श्रीं श्रौं सः चंद्रमसे नमः' },
  'मंगल': { zone: 'दक्षिण (South)', remedy: 'दक्षिण दिशा में स्वच्छता रखें व मंगलवार को हनुमान चालीसा पाठ करें।', mantra: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः' },
  'बुध': { zone: 'उत्तर (North)', remedy: 'उत्तर दिशा में हरा मनी प्लांट व कुबेर यंत्र रखें।', mantra: 'ॐ ब्रां ब्रीं ब्रौं सः बुधाय नमः' },
  'गुरु': { zone: 'ईशान कोण (North-East)', remedy: 'ईशान कोण में मंदिर स्वच्छ रखें व हल्का पीला प्रकाश करें।', mantra: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः' },
  'शुक्र': { zone: 'आग्नेय कोण (South-East)', remedy: 'दक्षिण-पूर्व में घी का दीपक व संतुलित अग्नि तत्व रखें।', mantra: 'ॐ द्रां द्रीं द्रौं सः शुक्राय नमः' },
  'शनि': { zone: 'पश्चिम (West)', remedy: 'पश्चिम दिशा व्यवस्थित रखें व शनिवार को तिल के तेल का दीपक जलाएँ।', mantra: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः' },
  'राहु': { zone: 'नैऋत्य कोण (South-West)', remedy: 'दक्षिण-पश्चिम भारी व व्यवस्थित रखें, कबाड़ न जमा होने दें।', mantra: 'ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः' },
  'केतु': { zone: 'ईशान / दक्षिण-दक्षिण-पश्चिम (NE / SSW)', remedy: 'ध्यान, गणेश उपासना व कुत्तों को रोटी खिलाने से शुभता बढ़ती है।', mantra: 'ॐ स्रां स्रीं स्रौं सः केतवे नमः' },
};

/**
 * Generates 9 comprehensive, editable client report chapters populated from
 * real calculated Kundali, BNN, Tajika Varshaphal, Western Tropical, Numerology,
 * Astro-Vastu, Feng Shui, and Remedies data.
 */
export function buildEditableReportChapters(
  kundali: KundaliData | null,
  varshaphalYear: number,
  lang: string = 'hi'
): EditableReportChapter[] {
  const cLang = (lang || 'hi').slice(0, 2).toLowerCase();

  if (!kundali) {
    return [
      {
        id: 'client_summary',
        category: 'Vedic',
        enabled: true,
        title: pickL(cLang, '१. जातक परिचय एवं ज्योतिषीय सारांश', '1. Client Overview & Astrological Summary', '૧. જાતક પરિચય અને જ્યોતિષીય સારાંશ'),
        content: pickL(
          cLang,
          'इस रिपोर्ट में जातक के मुख्य जीवन क्षेत्रों — करियर, धन, स्वास्थ्य, विवाह एवं आध्यात्मिक प्रगति का समग्र विश्लेषण संकलित है। (जन्म कुण्डली बनाकर खोलने पर सभी ९ अध्याय स्वतः ग्रह गणना से भर जाएँगे।)',
          'This comprehensive consultation report covers Career, Wealth, Health, Relationships, Vastu, and Personalized Remedies. Open any saved Kundali profile to auto-populate all 9 calculated chapters.',
          'આ રિપોર્ટમાં જાતકના કરિયર, ધન, સ્વાસ્થ્ય, લગ્ન અને વાસ્તુ ઉપાયોનું સંપૂર્ણ વિશ્લેષણ સામેલ છે.'
        ),
      },
      {
        id: 'custom_note',
        category: 'Astrologer',
        enabled: true,
        title: pickL(cLang, '२. ज्योतिषाचार्य का विशेष परामर्श व आशीर्वचन', '2. Astrologer Personal Guidance & Blessings', '૨. જ્યોતિષાચાર્યનું વિશેષ માર્ગદર્શન અને આશીર્વચન'),
        content: pickL(
          cLang,
          '• दैनिक प्रातः स्नान उपरांत अपने इष्ट देव का स्मरण व सूर्य को अर्घ्य दें।\n• महत्वपूर्ण कार्य शुभ चौघड़िया व अभिजित मुहूर्त में आरंभ करें।\n\n॥ शुभम् भवतु • कल्याणमस्तु ॥',
          '• Offer morning water (Arghya) to the rising Sun and meditate on your Ishta Devata.\n• Begin key financial or family decisions during auspicious Choghadiya or Abhijit Muhurat.\n\n॥ शुभम् भवतु • कल्याणमस्तु ॥',
          '• દરરોજ સવારે સૂર્યદેવને જળ અર્પણ કરો અને ઇષ્ટદેવનું સ્મરણ કરો.\n\n॥ शुभम् भवतु • कल्याणमस्तु ॥'
        ),
      },
    ];
  }

  const bnn = computeBhriguNandiNadi(kundali, cLang);
  const varsha = computeTajikaVarshaphal(kundali, varshaphalYear, cLang);
  const western = computeWesternTropical(kundali, cLang);

  const birthDateObj = kundali.birthDate instanceof Date ? kundali.birthDate : new Date(kundali.birthDate);
  const validBirthDate = Number.isNaN(birthDateObj.getTime()) ? new Date(1995, 0, 1) : birthDateObj;
  const birthDateIso = validBirthDate.toISOString().slice(0, 10);

  // 1. Natal Summary + Planetary Positions
  const planetLines = kundali.planets
    .map((p) => {
      const pName = formatPlanetLabel(p.planet, cLang);
      const retro = p.isRetrograde ? (cLang === 'en' ? ' (Retrograde)' : ' (वक्री)') : '';
      return `• ${pName}${retro}: ${p.rashi} · ${pickL(cLang, 'भाव', 'House', 'ભાવ')} ${p.house} · ${formatDegMin(p.degreeInRashi)} · ${p.nakshatra}`;
    })
    .join('\n');

  const ch1Content = [
    `${pickL(cLang, 'जातक नाम:', 'Client Name:', 'જાતક નામ:')} ${kundali.name}`,
    `${pickL(cLang, 'जन्म विवरण:', 'Birth Details:', 'જન્મ વિગત:')} ${birthDateIso} | ${kundali.birthTime} | ${kundali.birthPlace}`,
    `${pickL(cLang, 'लग्न:', 'Ascendant (Lagna):', 'લગ્ન:')} ${kundali.lagnaRashi} (${formatDegMin(kundali.lagnaDegree % 30)})`,
    `${pickL(cLang, 'चंद्र राशि व नक्षत्र:', 'Moon Sign & Nakshatra:', 'ચંદ્ર રાશિ અને નક્ષત્ર:')} ${kundali.moonRashi} · ${kundali.nakshatra}`,
    `${pickL(cLang, 'वर्तमान विंशोत्तरी महादशा:', 'Current Vimshottari Mahadasha:', 'વર્તમાન મહાદશા:')} ${formatPlanetLabel(kundali.mahadasha, cLang)}`,
    '',
    pickL(cLang, '— नवग्रह स्पष्ट तालिका —', '— Planetary Longitude Table —', '— નવગ્રહ સ્પષ્ટ કોષ્ટક —'),
    planetLines,
  ].join('\n');

  // 2. Bhrigu Nandi Nadi
  const trineLines = bnn.trines
    .map((tr) => `• ${tr.directionLabel} (${tr.elementLabel}): ${tr.planets.map((p) => formatPlanetLabel(p.planet, cLang)).join(', ') || '—'}\n  ${tr.interpretation}`)
    .join('\n');
  const chainLines = bnn.karakaChains
    .map((ch) => `• ${ch.karakaRole} (${formatPlanetLabel(ch.karakaPlanet, cLang)}): ${ch.prediction}`)
    .join('\n');

  const ch2Content = [
    bnn.nadiSummary,
    '',
    pickL(cLang, '— ४ दिशा त्रिकोण (Directional Trines) —', '— Four Directional Trines —', '— ૪ દિશા ત્રિકોણ —'),
    trineLines,
    '',
    pickL(cLang, '— प्रमुख कारक शृंखलाएँ (Karaka Combinations) —', '— Key Karaka Chains —', '— મુખ્ય કારક શૃંખલાઓ —'),
    chainLines,
  ].join('\n');

  // 3. Tajika Varshaphal
  const sahamLines = varsha.sahams
    .map((s) => `• ${s.name} (${s.meaning}): ${s.rashi} ${s.degreeStr} — ${pickL(cLang, 'स्वामी', 'Lord', 'સ્વામી')}: ${s.lord}`)
    .join('\n');
  const yogaLines = varsha.yogas
    .map((y) => `• ${y.name} (${y.planets}): ${y.verdict}`)
    .join('\n');

  const ch3Content = [
    `${pickL(cLang, 'वर्षफल वर्ष:', 'Varshaphal Year:', 'વર્ષફળ વર્ષ:')} ${varshaphalYear} (${pickL(cLang, 'पूर्ण आयु:', 'Completed Age:', 'પૂર્ણ ઉંમર:')} ${varsha.completedAge})`,
    `${pickL(cLang, 'सौर वर्ष प्रवेश:', 'Solar Return Moment:', 'સૌર વર્ષ પ્રવેશ:')} ${varsha.varshaPraveshLocalStr}`,
    `${pickL(cLang, 'वर्ष लग्न:', 'Varsha Lagna:', 'વર્ષ લગ્ન:')} ${varsha.varshaKundali.lagnaRashi} · ${pickL(cLang, 'वर्षेश (Varsheshwara):', 'Varsheshwara:', 'વર્ષેશ:')} ${formatPlanetLabel(varsha.varsheshwara, cLang)}`,
    `${pickL(cLang, 'मुंथा स्थिति:', 'Muntha Placement:', 'મુંથા સ્થિતિ:')} ${varsha.munthaRashi} (${pickL(cLang, 'भाव', 'House', 'ભાવ')} ${varsha.munthaHouse})`,
    varsha.munthaVerdict,
    '',
    pickL(cLang, '— ६ प्रमुख ताजिक सहम —', '— Six Classical Tajika Sahams —', '— ૬ મુખ્ય તાજિક સહમ —'),
    sahamLines,
    yogaLines ? `\n${pickL(cLang, '— ताजिक योग (Ithasala / Easharapha) —', '— Active Tajika Yogas —', '— તાજિક યોગ —')}\n${yogaLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  // 4. Western Tropical
  const dominantEl =
    Object.entries(western.elements).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Fire';
  const aspectLines = western.aspects
    .slice(0, 8)
    .map((a) => `• ${a.p1} ${a.aspectName} ${a.p2} (Orb ${a.orbStr}): ${a.meaning}`)
    .join('\n');

  const ch4Content = [
    `${pickL(cLang, 'सयान सूर्य (Sun Sign):', 'Tropical Sun Sign:', 'સાયન સૂર્ય:')} ${western.sunSign}`,
    `${pickL(cLang, 'सयान चंद्र (Moon Sign):', 'Tropical Moon Sign:', 'સાયન ચંદ્ર:')} ${western.moonSign}`,
    `${pickL(cLang, 'सयान लग्न (Rising):', 'Tropical Rising:', 'સાયન લગ્ન:')} ${western.risingSign}`,
    `${pickL(cLang, 'प्रमुख तत्व:', 'Dominant Element:', 'મુખ્ય તત્વ:')} ${dominantEl}`,
    western.profileSummary,
    '',
    pickL(cLang, '— प्रमुख ग्रह कोणीय योग (Major Aspects) —', '— Major Planetary Aspects —', '— મુખ્ય Aspects —'),
    aspectLines,
  ].join('\n');

  // 5. Numerology
  const dobDigits = birthDateIso.replace(/\D/g, '');
  const birthDay = validBirthDate.getDate();
  const birthYear = validBirthDate.getFullYear();
  const mulank = reduceDigit(birthDay);
  const bhagyank = dobDigits ? reduceDigit(dobDigits.split('').reduce((a: number, b: string) => a + Number(b), 0)) : 9;
  const numRulers: Record<number, string> = {
    1: 'सूर्य (Sun)', 2: 'चंद्र (Moon)', 3: 'गुरु (Jupiter)', 4: 'राहु (Rahu)',
    5: 'बुध (Mercury)', 6: 'शुक्र (Venus)', 7: 'केतु (Ketu)', 8: 'शनि (Saturn)', 9: 'मंगल (Mars)',
  };

  const ch5Content = [
    `${pickL(cLang, 'मूलांक (Psychic / Birth Number):', 'Mulank (Birth Number):', 'મૂળાંક:')} ${mulank} — ${numRulers[mulank]}`,
    `${pickL(cLang, 'भाग्यांक (Life Path / Destiny Number):', 'Bhagyank (Destiny Number):', 'ભાગ્યાંક:')} ${bhagyank} — ${numRulers[bhagyank]}`,
    pickL(
      cLang,
      `मूलांक ${mulank} आपके आंतरिक स्वभाव, निर्णय-शैली व नेतृत्व क्षमता को दर्शाता है, जबकि भाग्यांक ${bhagyank} आपके दीर्घकालिक कर्मक्षेत्र, धन-वृद्धि और जीवन के उत्तरार्ध में मिलने वाली सफलता का मार्ग प्रशस्त करता है।`,
      `Mulank ${mulank} governs your core personality and daily instincts, while Bhagyank ${bhagyank} shapes your long-term career path, financial destiny, and life fulfillment.`,
      `મૂળાંક ${mulank} તમારા સ્વભાવને દર્શાવે છે અને ભાગ્યાંક ${bhagyank} તમારા કરિયર અને ભાગ્યનો માર્ગ ખોલે છે.`
    ),
  ].join('\n');

  // 6. Astro-Vastu 16-Zone Fusion
  const dashaPlanet = kundali.mahadasha || 'गुरु';
  const dashaVastu = PLANET_VASTU_ZONE[dashaPlanet] || PLANET_VASTU_ZONE['गुरु'];
  const lagnaPlanetObj = kundali.planets.find((p) => p.house === 1 || p.house === 10) || kundali.planets[0];
  const focusVastu = PLANET_VASTU_ZONE[lagnaPlanetObj?.planet || 'सूर्य'] || PLANET_VASTU_ZONE['सूर्य'];

  const ch6Content = [
    `${pickL(cLang, 'वर्तमान महादशा ग्रह:', 'Active Mahadasha Planet:', 'વર્તમાન મહાદશા ગ્રહ:')} ${formatPlanetLabel(dashaPlanet, cLang)}`,
    `${pickL(cLang, 'सक्रियण दिशा ज़ोन:', 'Primary Activation Zone:', 'સક્રિયણ દિશા ઝોન:')} ${dashaVastu.zone}`,
    `${pickL(cLang, 'बिना तोड़-फोड़ एस्ट्रो-वास्तु उपाय:', 'Zero-Demolition Astro-Vastu Remedy:', 'તોડફોડ વગરનો ઉપાય:')} ${dashaVastu.remedy}`,
    `${pickL(cLang, 'द्वितीय कर्म-भाव दिशा:', 'Secondary Career Zone:', 'દ્વિતીય કર્મ દિશા:')} ${focusVastu.zone} — ${focusVastu.remedy}`,
    `${pickL(cLang, 'मंत्र:', 'Sacred Mantra:', 'મંત્ર:')} ${dashaVastu.mantra}`,
  ].join('\n');

  // 7. Feng Shui Kua & Bagua
  const rawGender = (kundali as unknown as { gender?: string }).gender;
  const genderNorm: 'male' | 'female' = rawGender === 'female' ? 'female' : 'male';
  const kuaInfo = computeKua(birthYear, genderNorm);

  const ch7Content = [
    `${pickL(cLang, 'व्यक्तिगत कुआ संख्या (Personal Kua):', 'Personal Kua Number:', 'વ્યક્તિગત કુઆ અંક:')} ${kuaInfo.kua} (${kuaInfo.group} Group)`,
    `${pickL(cLang, 'धन व सफलता दिशा (Sheng Chi):', 'Wealth & Success Direction (Sheng Chi):', 'ધન અને સફળતા દિશા:')} ${kuaInfo.wealthDir}`,
    `${pickL(cLang, 'स्वास्थ्य दिशा (Tien Yi):', 'Health & Healing Direction (Tien Yi):', 'સ્વાસ્થ્ય દિશા:')} ${kuaInfo.healthDir}`,
    `${pickL(cLang, 'बचने योग्य दिशा (Jue Ming):', 'Direction to Avoid Facing (Jue Ming):', 'ટાળવા યોગ્ય દિશા:')} ${kuaInfo.avoidDir}`,
    pickL(
      cLang,
      'कार्य डेस्क पर बैठते समय मुख अपनी Sheng Chi दिशा में रखें तथा शयनकक्ष में सिरहाना Tien Yi दिशा की ओर रखने से स्वास्थ्य व समृद्धि में वृद्धि होती है।',
      'Face your Sheng Chi direction while working or signing business agreements, and align your sleeping headboard toward Tien Yi for vitality and calm.',
      'કામ કરતી વખતે તમારું મુખ Sheng Chi દિશામાં રાખવાથી વ્યવસાય અને સમૃદ્ધિમાં વૃદ્ધિ થાય છે.'
    ),
  ].join('\n');

  // 8. Remedies & Mantras
  const weakOrDusthana = kundali.planets.filter((p) => [6, 8, 12].includes(p.house)).slice(0, 3);
  const remedyLines = weakOrDusthana.length
    ? weakOrDusthana
        .map((p) => {
          const info = PLANET_VASTU_ZONE[p.planet] || PLANET_VASTU_ZONE['गुरु'];
          return `• ${formatPlanetLabel(p.planet, cLang)} (${pickL(cLang, 'भाव', 'House', 'ભાવ')} ${p.house}): ${info.remedy}\n  ${info.mantra}`;
        })
        .join('\n')
    : `• ${formatPlanetLabel(dashaPlanet, cLang)}: ${dashaVastu.remedy}\n  ${dashaVastu.mantra}`;

  const ch8Content = [
    pickL(cLang, 'जन्म कुण्डली के ग्रह-बल व वर्तमान दशा अनुसार विशेष शास्त्रोक्त उपाय:', 'Personalized Vedic Remedies based on Natal Houses & Active Dasha:', 'જન્મ કુંડળી અને દશા મુજબ શાસ્ત્રોક્ત ઉપાય:'),
    remedyLines,
    '',
    pickL(
      cLang,
      'सामान्य कल्याणकारी नियम: प्रतिदिन प्रातः गायत्री मंत्र अथवा इष्ट मंत्र का १०८ बार जप करें तथा प्रत्येक माह अमावस्या/पूर्णिमा को अन्नदान करें।',
      'Universal Guidance: Chant 108 beads of your Ishta or Gayatri Mantra each morning, and practice charity (Annadaan) on Purnima or Amavasya.',
      'સામાન્ય નિયમ: દરરોજ સવારે ઇષ્ટ મંત્રનો ૧૦૮ વખત જપ કરો અને પૂર્ણિમાએ અન્નદાન કરો.'
    ),
  ].join('\n');

  // 9. Astrologer Personal Note
  const ch9Content = pickL(
    cLang,
    `प्रिय ${kundali.name},\n\nआपकी संपूर्ण पत्रिका, भृगु नंदी नाड़ी, ताजिक वर्षफल (${varshaphalYear}) तथा एस्ट्रो-वास्तु का सूक्ष्म अध्ययन करने के पश्चात यह परामर्श तैयार किया गया है। किसी भी बड़े निर्णय या अनुष्ठान से पूर्व व्यक्तिगत संवाद हेतु हमारे संपर्क नंबर पर संदेश भेजें।\n\n॥ शुभम् भवतु • सर्वे भवन्तु सुखिनः ॥`,
    `Dear ${kundali.name},\n\nThis personalized multi-modality consultation report combines your Vedic Kundali, Bhrigu Nandi Nadi, Tajika Varshaphal (${varshaphalYear}), Western Tropical Aspects, Numerology, Astro-Vastu, and Feng Shui. Feel free to reach out for follow-up guidance on Muhurat or personalized remedies.\n\n॥ शुभम् भवतु • सर्वे भवन्तु सुखिनः ॥`,
    `પ્રિય ${kundali.name},\n\nતમારી જન્મ કુંડળી, ભૃગુ નંદી નાડી, તાજિક વર્ષફળ (${varshaphalYear}) અને એસ્ટ્રો-વાસ્તુના અભ્યાસ બાદ આ રિપોર્ટ તૈયાર કરવામાં આવ્યો છે.\n\n॥ शुभम् भवतु • सर्वे भवन्तु सुखिनः ॥`
  );

  return [
    {
      id: 'client_summary',
      category: 'Vedic',
      enabled: true,
      title: pickL(cLang, '१. जन्म विवरण एवं नवग्रह स्पष्ट सार', '1. Birth Profile & Planetary Longitudes', '૧. જન્મ વિગત અને નવગ્રહ સ્પષ્ટ'),
      content: ch1Content,
    },
    {
      id: 'bnn',
      category: 'BNN',
      enabled: true,
      title: pickL(cLang, '२. भृगु नंदी नाड़ी विश्लेषण (BNN)', '2. Bhrigu Nandi Nadi Analysis', '૨. ભૃગુ નંદી નાડી વિશ્લેષણ'),
      content: ch2Content,
    },
    {
      id: 'varshaphal',
      category: 'Tajika',
      enabled: true,
      title: pickL(cLang, `३. ताजिक वर्षफल (${varshaphalYear}) व सहम`, `3. Tajika Varshaphal (${varshaphalYear}) & Sahams`, `૩. તાજિક વર્ષફળ (${varshaphalYear})`),
      content: ch3Content,
    },
    {
      id: 'western',
      category: 'Western',
      enabled: true,
      title: pickL(cLang, '४. वेस्टर्न सयान (Tropical Big-3 & Aspects)', '4. Western Tropical Profile & Aspects', '૪. વેસ્ટર્ન સાયન (Tropical Profile)'),
      content: ch4Content,
    },
    {
      id: 'numerology',
      category: 'Numerology',
      enabled: true,
      title: pickL(cLang, '५. वैदिक अंक ज्योतिष (मूलांक व भाग्यांक)', '5. Vedic Numerology Profile', '૫. વૈદિક અંક જ્યોતિષ'),
      content: ch5Content,
    },
    {
      id: 'astro_vastu',
      category: 'Astro-Vastu',
      enabled: true,
      title: pickL(cLang, '६. एस्ट्रो-वास्तु १६-ज़ोन सक्रियण', '6. Astro-Vastu 16-Zone Remedies', '૬. એસ્ટ્રો-વાસ્તુ ૧૬-ઝોન ઉપાય'),
      content: ch6Content,
    },
    {
      id: 'feng_shui',
      category: 'Feng Shui',
      enabled: true,
      title: pickL(cLang, '७. फेंगशुई कुआ अंक एवं शुभ दिशाएँ', '7. Feng Shui Kua & Lucky Directions', '૭. ફેંગશુઈ કુઆ અંક અને દિશાઓ'),
      content: ch7Content,
    },
    {
      id: 'remedies',
      category: 'Remedies',
      enabled: true,
      title: pickL(cLang, '८. शास्त्रोक्त उपाय, दान एवं मंत्र', '8. Personalized Vedic Remedies & Mantras', '૮. શાસ્ત્રોક્ત ઉપાય અને મંત્ર'),
      content: ch8Content,
    },
    {
      id: 'custom_note',
      category: 'Astrologer',
      enabled: true,
      title: pickL(cLang, '९. ज्योतिषाचार्य की विशेष टिप्पणी व आशीर्वचन', '9. Astrologer Notes & Final Blessings', '૯. જ્યોતિષાચાર્યની વિશેષ નોંધ'),
      content: ch9Content,
    },
  ];
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const result: string[] = [];
  const rawLines = text.split('\n');
  for (const raw of rawLines) {
    if (!raw.trim()) {
      result.push('');
      continue;
    }
    const words = raw.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export interface EditableReportPdfInput {
  reportTitle: string;
  clientName: string;
  birthSummary: string;
  chapters: EditableReportChapter[];
  branding?: AstrologerBranding;
  lang?: string;
}

/**
 * Generates a high-resolution, Unicode-safe multi-page parchment PDF
 * featuring Cover Page (with custom Astrologer Logo & Contact), Table of Contents,
 * all enabled & edited chapters, and branded footer on every page.
 */
export async function downloadEditableClientReportPdf(
  input: EditableReportPdfInput
): Promise<PdfResult> {
  await waitForPdfFonts();
  const branding = input.branding || getAstrologerBranding();
  const cLang = (input.lang || 'hi').slice(0, 2).toLowerCase();
  const activeChapters = input.chapters.filter((ch) => ch.enabled && (ch.title.trim() || ch.content.trim()));
  const logoImg = branding.logoDataUrl ? await loadImageSafe(branding.logoDataUrl) : null;

  const width = PDF_PX_W;
  const height = PDF_PX_H;
  const marginX = 76;
  const contentW = width - marginX * 2;
  const footerTopY = height - 118;
  const bodyFont = '18px "Tiro Devanagari Hindi", "Noto Sans", sans-serif';
  const headingFont = 'bold 23px "Tiro Devanagari Hindi", "Noto Sans", sans-serif';
  const lineH = 30;

  const canvasPages: HTMLCanvasElement[] = [];

  const drawParchmentShell = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#FAF2E4');
    bgGrad.addColorStop(0.5, '#F4E5CA');
    bgGrad.addColorStop(1, '#EAD3A8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Traditional double border
    ctx.strokeStyle = '#6E1409';
    ctx.lineWidth = 5;
    ctx.strokeRect(30, 30, width - 60, height - 60);

    ctx.strokeStyle = '#B56A00';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, width - 84, height - 84);

    // Subtle corner marks
    ctx.fillStyle = '#6E1409';
    ctx.font = '20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❖', 58, 58);
    ctx.fillText('❖', width - 58, 58);
    ctx.fillText('❖', 58, height - 58);
    ctx.fillText('❖', width - 58, height - 58);
    return ctx;
  };

  const drawFooter = (ctx: CanvasRenderingContext2D, pageNum: number, totalPages: number) => {
    ctx.strokeStyle = 'rgba(140, 98, 57, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, footerTopY);
    ctx.lineTo(width - marginX, footerTopY);
    ctx.stroke();

    const astName =
      branding.enabled && branding.name
        ? branding.name
        : pickL(cLang, 'शक्ति पंचांग प्रोफेशनल सूट', 'Shakti Panchang Professional Suite', 'શક્તિ પંચાંગ પ્રોફેશનલ સૂટ');
    const astSubParts = [
      branding.enabled && branding.title ? branding.title : '',
      branding.enabled && branding.phone ? `📞 ${branding.phone}` : '',
      branding.enabled && branding.city ? branding.city : '',
      branding.enabled && branding.website ? branding.website : '',
    ].filter(Boolean);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5C3A21';
    ctx.font = 'bold 15px "Tiro Devanagari Hindi", sans-serif';
    ctx.fillText(astName, marginX, footerTopY + 26);

    ctx.fillStyle = '#735133';
    ctx.font = '13px "Tiro Devanagari Hindi", sans-serif';
    ctx.fillText(astSubParts.join('  •  ') || '॥ शुभम् भवतु • धर्मो रक्षति रक्षितः ॥', marginX, footerTopY + 46);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6E1409';
    ctx.font = 'bold 14px "Tiro Devanagari Hindi", sans-serif';
    ctx.fillText(`${pageNum} / ${totalPages}`, width - marginX, footerTopY + 34);
  };

  // =========================================================================
  // PAGE 1: COVER PAGE WITH LOGO, BRANDING, CLIENT INFO & TABLE OF CONTENTS
  // =========================================================================
  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = width;
  coverCanvas.height = height;
  const cctx = drawParchmentShell(coverCanvas);

  cctx.textAlign = 'center';
  cctx.textBaseline = 'alphabetic';
  cctx.fillStyle = '#6E1409';
  cctx.font = 'bold 20px "Tiro Devanagari Hindi", serif';
  cctx.fillText('॥ ॐ श्री गणेशाय नमः ॥', width / 2, 108);

  // Custom Astrologer Logo OR Golden Crest
  let cursorY = 140;
  if (logoImg) {
    const logoSize = 112;
    const lx = width / 2 - logoSize / 2;
    cctx.save();
    cctx.beginPath();
    cctx.arc(width / 2, cursorY + logoSize / 2, logoSize / 2 + 4, 0, Math.PI * 2);
    cctx.fillStyle = '#FFFDF8';
    cctx.fill();
    cctx.lineWidth = 3;
    cctx.strokeStyle = '#B56A00';
    cctx.stroke();
    cctx.beginPath();
    cctx.arc(width / 2, cursorY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    cctx.clip();
    cctx.drawImage(logoImg, lx, cursorY, logoSize, logoSize);
    cctx.restore();
    cursorY += logoSize + 36;
  } else {
    cctx.fillStyle = '#5C3A21';
    cctx.beginPath();
    cctx.arc(width / 2, cursorY + 44, 44, 0, Math.PI * 2);
    cctx.fill();
    cctx.strokeStyle = '#FFD88A';
    cctx.lineWidth = 3;
    cctx.stroke();
    cctx.fillStyle = '#FFD88A';
    cctx.font = 'bold 42px serif';
    cctx.textBaseline = 'middle';
    cctx.fillText('ॐ', width / 2, cursorY + 45);
    cctx.textBaseline = 'alphabetic';
    cursorY += 120;
  }

  // Sansthan / Astrologer Brand Header
  if (branding.enabled && (branding.sansthan || branding.name)) {
    cctx.fillStyle = '#8C4A00';
    cctx.font = 'bold 20px "Tiro Devanagari Hindi", serif';
    cctx.fillText(branding.sansthan || branding.name, width / 2, cursorY);
    cursorY += 32;
  }

  // Main Report Title
  cctx.fillStyle = '#4A0E0E';
  cctx.font = 'bold 34px "Tiro Devanagari Hindi", serif';
  const titleLines = wrapCanvasText(cctx, input.reportTitle || 'Vedic Astrology Client Report', contentW - 40);
  for (const tl of titleLines) {
    cctx.fillText(tl, width / 2, cursorY);
    cursorY += 44;
  }

  // Decorative rule
  cctx.strokeStyle = '#B56A00';
  cctx.lineWidth = 2;
  cctx.beginPath();
  cctx.moveTo(width / 2 - 140, cursorY);
  cctx.lineTo(width / 2 + 140, cursorY);
  cctx.stroke();
  cursorY += 36;

  // Client Details Box
  const boxH = 152;
  cctx.fillStyle = 'rgba(255, 253, 248, 0.85)';
  cctx.strokeStyle = '#B56A00';
  cctx.lineWidth = 2;
  cctx.fillRect(marginX + 20, cursorY, contentW - 40, boxH);
  cctx.strokeRect(marginX + 20, cursorY, contentW - 40, boxH);

  cctx.fillStyle = '#8C4A00';
  cctx.font = 'bold 16px "Tiro Devanagari Hindi", sans-serif';
  cctx.fillText(pickL(cLang, 'जातक / क्लाइंट विवरण', 'CLIENT CONSULTATION PROFILE', 'જાતક / ક્લાયન્ટ વિગત'), width / 2, cursorY + 34);

  cctx.fillStyle = '#2C180C';
  cctx.font = 'bold 26px "Tiro Devanagari Hindi", serif';
  cctx.fillText(input.clientName || 'Client', width / 2, cursorY + 76);

  cctx.fillStyle = '#5C3A21';
  cctx.font = '16px "Tiro Devanagari Hindi", sans-serif';
  const birthLines = wrapCanvasText(cctx, input.birthSummary || '', contentW - 90).slice(0, 2);
  birthLines.forEach((bl, idx) => {
    cctx.fillText(bl, width / 2, cursorY + 108 + idx * 24);
  });
  cursorY += boxH + 40;

  // Table of Contents
  cctx.textAlign = 'left';
  cctx.fillStyle = '#6E1409';
  cctx.font = 'bold 19px "Tiro Devanagari Hindi", sans-serif';
  cctx.fillText(pickL(cLang, 'विषय-सूची (Included Chapters)', 'Table of Contents', 'વિષય-સૂચિ'), marginX + 24, cursorY);
  cursorY += 12;

  cctx.strokeStyle = 'rgba(181, 106, 0, 0.4)';
  cctx.lineWidth = 1.5;
  cctx.beginPath();
  cctx.moveTo(marginX + 24, cursorY);
  cctx.lineTo(width - marginX - 24, cursorY);
  cctx.stroke();
  cursorY += 30;

  cctx.fillStyle = '#3E2714';
  cctx.font = '17px "Tiro Devanagari Hindi", sans-serif';
  for (const ch of activeChapters.slice(0, 12)) {
    if (cursorY > footerTopY - 120) break;
    cctx.fillText(`•  ${ch.title}`, marginX + 32, cursorY);
    cursorY += 30;
  }

  // Astrologer Contact Stamp at bottom of cover
  const stampY = footerTopY - 94;
  cctx.fillStyle = 'rgba(92, 58, 33, 0.08)';
  cctx.strokeStyle = 'rgba(140, 98, 57, 0.5)';
  cctx.lineWidth = 1.5;
  cctx.fillRect(marginX + 20, stampY, contentW - 40, 74);
  cctx.strokeRect(marginX + 20, stampY, contentW - 40, 74);

  cctx.textAlign = 'center';
  cctx.fillStyle = '#5C3A21';
  cctx.font = 'bold 17px "Tiro Devanagari Hindi", sans-serif';
  const preparedBy = branding.enabled && branding.name
    ? `${branding.name}${branding.title ? ` (${branding.title})` : ''}`
    : pickL(cLang, 'श्री शक्ति सनातन वैदिक पंचांग', 'Shri Shakti Sanatan Vedic Panchang', 'શ્રી શક્તિ સનાતન વૈદિક પંચાંગ');
  cctx.fillText(preparedBy, width / 2, stampY + 28);

  cctx.fillStyle = '#735133';
  cctx.font = '14px "Tiro Devanagari Hindi", sans-serif';
  const contactStr = [branding.phone, branding.city, branding.website, new Date().toLocaleDateString()]
    .filter(Boolean)
    .join('  •  ');
  cctx.fillText(contactStr, width / 2, stampY + 54);

  canvasPages.push(coverCanvas);

  // =========================================================================
  // CONTENT PAGES (AUTO-PAGINATED ACROSS ALL ENABLED CHAPTERS)
  // =========================================================================
  let currCanvas = document.createElement('canvas');
  currCanvas.width = width;
  currCanvas.height = height;
  let ctx = drawParchmentShell(currCanvas);
  let y = 92;

  const newContentPage = () => {
    canvasPages.push(currCanvas);
    currCanvas = document.createElement('canvas');
    currCanvas.width = width;
    currCanvas.height = height;
    ctx = drawParchmentShell(currCanvas);
    y = 92;
  };

  for (const ch of activeChapters) {
    // Ensure space for chapter heading + at least 2 lines
    if (y > footerTopY - 140) {
      newContentPage();
    }

    // Chapter Header Band
    ctx.fillStyle = '#6E1409';
    ctx.fillRect(marginX, y - 24, contentW, 42);
    ctx.fillStyle = '#FFFDF8';
    ctx.font = headingFont;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ch.title, marginX + 16, y + 4);
    y += 42;

    // Chapter Body Lines
    ctx.font = bodyFont;
    ctx.fillStyle = '#2C180C';
    const lines = wrapCanvasText(ctx, ch.content, contentW - 12);
    for (const line of lines) {
      if (y > footerTopY - 34) {
        newContentPage();
        ctx.font = bodyFont;
        ctx.fillStyle = '#2C180C';
        ctx.textAlign = 'left';
      }
      if (!line) {
        y += 14;
      } else {
        const isSubHeading = line.startsWith('—') && line.endsWith('—');
        if (isSubHeading) {
          ctx.font = 'bold 18px "Tiro Devanagari Hindi", sans-serif';
          ctx.fillStyle = '#8C4A00';
          ctx.fillText(line, marginX + 6, y);
          ctx.font = bodyFont;
          ctx.fillStyle = '#2C180C';
        } else {
          ctx.fillText(line, marginX + 6, y);
        }
        y += lineH;
      }
    }
    y += 26;
  }

  canvasPages.push(currCanvas);

  // Stamp page footers with final totalPages
  const totalPages = canvasPages.length;
  canvasPages.forEach((canvas, idx) => {
    const pctx = canvas.getContext('2d');
    if (pctx) drawFooter(pctx, idx + 1, totalPages);
  });

  // Assemble jsPDF
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [PDF_MM_W, PDF_MM_H],
  });

  canvasPages.forEach((c, idx) => {
    if (idx > 0) pdf.addPage([PDF_MM_W, PDF_MM_H], 'portrait');
    const imgData = c.toDataURL('image/jpeg', 0.9);
    pdf.addImage(imgData, 'JPEG', 0, 0, PDF_MM_W, PDF_MM_H, undefined, 'FAST');
  });

  const safeClient = (input.clientName || 'Client')
    .replace(/[^\w\u0900-\u097F\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'Client';
  const fileName = `Shakti_Client_Report_${safeClient}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  let saved = false;
  try {
    saved = await deliverPdf(pdf, fileName);
  } catch (err) {
    console.warn('deliverPdf failed, using browser fallback:', err);
  }

  if (!saved) {
    try {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) document.body.removeChild(link);
      }, 500);
    } catch {}
  }

  return { fileName, blob, blobUrl, pageCount: totalPages };
}

export function formatEditableReportForWhatsApp(input: EditableReportPdfInput): string {
  const branding = input.branding || getAstrologerBranding();
  const activeChapters = input.chapters.filter((ch) => ch.enabled && ch.content.trim());
  const lines: string[] = [
    '॥ ॐ श्री गणेशाय नमः ॥',
    `*${input.reportTitle}*`,
    `👤 *${input.clientName}*`,
    input.birthSummary ? `📅 ${input.birthSummary}` : '',
    '━━━━━━━━━━━━━━━━━━━━',
  ];

  for (const ch of activeChapters) {
    lines.push(`\n*${ch.title}*`);
    lines.push(ch.content.trim());
  }

  lines.push('\n━━━━━━━━━━━━━━━━━━━━');
  if (branding.enabled && branding.name) {
    lines.push(`⚜️ *${branding.name}*${branding.title ? ` (${branding.title})` : ''}`);
    if (branding.phone) lines.push(`📞 ${branding.phone}`);
    if (branding.city) lines.push(`📍 ${branding.city}`);
    if (branding.website) lines.push(`🌐 ${branding.website}`);
  } else {
    lines.push('⚜️ *Shakti Panchang Professional Suite*');
  }
  lines.push('॥ शुभम् भवतु ॥');
  return lines.filter((l) => l !== '').join('\n');
}

export function shareEditableReportWhatsApp(text: string): void {
  const trimmed = text.length > 3500 ? `${text.slice(0, 3480)}\n...` : text;
  const url = `https://wa.me/?text=${encodeURIComponent(trimmed)}`;
  void openExternal(url);
}
