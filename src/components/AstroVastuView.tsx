import React, { useMemo, useState } from 'react';
import { KundaliData } from '../types';
import { useLanguage } from '../i18n';
import { RASHIS } from '../services/astronomy';
import { formatPlanetLabel, formatRashiName } from '../services/advancedAstrology';
import { Compass, Home, Sparkles, CheckCircle2, AlertTriangle, Copy, Check } from 'lucide-react';

interface AstroVastuViewProps {
  activeKundali?: KundaliData | null;
}

interface VastuZoneSpec {
  code: string;
  angle: string;
  nameHi: string;
  nameEn: string;
  nameGu: string;
  planet: string;
  element: string;
  color: string;
  metal: string;
  houseLink: number;
  attributeHi: string;
  attributeEn: string;
  attributeGu: string;
  activateHi: string;
  activateEn: string;
  activateGu: string;
  avoidHi: string;
  avoidEn: string;
  avoidGu: string;
  mantra: string;
}

const SIXTEEN_ZONES: VastuZoneSpec[] = [
  {
    code: 'N', angle: '348°–11°', nameHi: 'उत्तर (कुबेर क्षेत्र)', nameEn: 'North (Kuber Zone)', nameGu: 'ઉત્તર (કુબેર ક્ષેત્ર)',
    planet: 'बुध', element: 'जल (Water)', color: 'नीला / हल्का हरा', metal: 'तांबा / चांदी', houseLink: 10,
    attributeHi: 'धन अवसर, नए ग्राहक व करियर उन्नति', attributeEn: 'Money opportunities, new clients & career flow', attributeGu: 'ધન અવસર, નવા ગ્રાહકો અને કરિયર પ્રગતિ',
    activateHi: 'हरा मनी प्लांट, कुबेर यंत्र या बहते जल का चित्र रखें।', activateEn: 'Place a green money plant, Kuber Yantra, or flowing water visual.', activateGu: 'લીલો મની પ્લાન્ટ, કુબેર યંત્ર અથવા વહેતા જળનું ચિત્ર રાખો.',
    avoidHi: 'लाल रंग, गैस चूल्हा या भारी कबाड़ न रखें।', avoidEn: 'Avoid red color, stove/fire, or heavy clutter.', avoidGu: 'લાલ રંગ, ગેસ ચૂલો કે ભારે ભંગાર ન રાખો.',
    mantra: 'ॐ ब्रां ब्रीं ब्रौं सः बुधाय नमः',
  },
  {
    code: 'NNE', angle: '11°–34°', nameHi: 'उत्तर-उत्तर-पूर्व (आरोग्य)', nameEn: 'North-North-East (Health)', nameGu: 'ઉત્તર-ઉત્તર-પૂર્વ (આરોગ્ય)',
    planet: 'चंद्र', element: 'जल (Water)', color: 'सफेद / हल्का नीला', metal: 'चांदी', houseLink: 6,
    attributeHi: 'स्वास्थ्य, रोग प्रतिरोधक क्षमता व उपचार', attributeEn: 'Immunity, healing & medical recovery', attributeGu: 'સ્વાસ્થ્ય, રોગપ્રતિકારક શક્તિ અને ઉપચાર',
    activateHi: 'दवाइयाँ व धन्वंतरि चित्र यहाँ रखना अत्यंत लाभकारी है।', activateEn: 'Keep daily medicines and Lord Dhanvantari image here for faster healing.', activateGu: 'દવાઓ અને ધન્વંતરિ ચિત્ર અહીં રાખવું અત્યંત લાભદાયી છે.',
    avoidHi: 'शौचालय या कूड़ेदान इस क्षेत्र में न रखें।', avoidEn: 'Avoid toilet, dustbin, or stagnant dampness here.', avoidGu: 'શૌચાલય કે કચરાપેટી અહીં ન રાખો.',
    mantra: 'ॐ श्रां श्रीं श्रौं सः चंद्रमसे नमः',
  },
  {
    code: 'NE', angle: '34°–56°', nameHi: 'ईशान कोण (गुरु-शिव क्षेत्र)', nameEn: 'North-East (Ishan / Clarity)', nameGu: 'ઈશાન ખૂણો (ગુરુ-શિવ ક્ષેત્ર)',
    planet: 'गुरु', element: 'जल + आकाश', color: 'हल्का पीला / सफेद', metal: 'सोना / पीतल', houseLink: 9,
    attributeHi: 'विवेक, आध्यात्मिक उन्नति, भाग्य व सही निर्णय', attributeEn: 'Wisdom, clarity, spirituality & divine intuition', attributeGu: 'વિવેક, આધ્યાત્મિક પ્રગતિ અને સાચા નિર્ણય',
    activateHi: 'मंदिर, स्वच्छ जल कलश व हल्का पीला प्रकाश रखें।', activateEn: 'Keep sacred altar, clean water kalash, and open clutter-free space.', activateGu: 'મંદિર, સ્વચ્છ જળ કળશ અને ખુલ્લી જગ્યા રાખો.',
    avoidHi: 'शौचालय, रसोई, भारी अलमारी या जूते-चप्पल बिल्कुल न रखें।', avoidEn: 'Strictly avoid toilets, kitchen stove, heavy cabinets, or shoes.', avoidGu: 'શૌચાલય, રસોડું કે ભારે કબાટ બિલકુલ ન રાખો.',
    mantra: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः',
  },
  {
    code: 'ENE', angle: '56°–79°', nameHi: 'पूर्व-उत्तर-पूर्व (हर्ष क्षेत्र)', nameEn: 'East-North-East (Joy & Fun)', nameGu: 'પૂર્વ-ઉત્તર-પૂર્વ (હર્ષ ક્ષેત્ર)',
    planet: 'बुध', element: 'वायु (Air)', color: 'हरा', metal: 'कांसा', houseLink: 5,
    attributeHi: 'प्रसन्नता, रचनात्मकता व पारिवारिक उत्साह', attributeEn: 'Recreation, joy, creativity & fresh ideas', attributeGu: 'પ્રસન્નતા, સર્જનાત્મકતા અને ઉત્સાહ',
    activateHi: 'ताजे पौधे, खुशहाल पारिवारिक चित्र व मधुर प्रकाश रखें।', activateEn: 'Place fresh green plants and joyful family photographs here.', activateGu: 'તાજા છોડ અને ખુશહાલ પારિવારિક ફોટો રાખો.',
    avoidHi: 'बंद कबाड़ या उदास चित्र न लगाएं।', avoidEn: 'Avoid broken gadgets or gloomy imagery.', avoidGu: 'તૂટેલી વસ્તુઓ કે ઉદાસ ચિત્રો ન રાખો.',
    mantra: 'ॐ ऐं सरस्वत्यै नमः',
  },
  {
    code: 'E', angle: '79°–101°', nameHi: 'पूर्व (सूर्य — सामाजिक संपर्क)', nameEn: 'East (Sun / Social Influence)', nameGu: 'પૂર્વ (સૂર્ય — સામાજિક સંપર્ક)',
    planet: 'सूर्य', element: 'वायु (Air)', color: 'हरा / नारंगी', metal: 'तांबा', houseLink: 1,
    attributeHi: 'शासन, मान-सम्मान, सरकारी कार्य व नेटवर्किंग', attributeEn: 'Authority, government favor, fame & social connections', attributeGu: 'માન-સન્માન, સરકારી કાર્ય અને સામાજિક સંપર્ક',
    activateHi: 'तांबे का उगता सूर्य (Copper Sun) लगाएं व प्रातः खिड़की खोलें।', activateEn: 'Mount a copper rising sun and welcome morning sunlight.', activateGu: 'તાંબાનો ઊગતો સૂર્ય લગાવો અને સવારે બારી ખોલો.',
    avoidHi: 'काला रंग, भारी लोहा या शौचालय न रखें।', avoidEn: 'Avoid black tones, heavy iron junk, or blocked windows.', avoidGu: 'કાળો રંગ કે ભારે લોખંડ ન રાખો.',
    mantra: 'ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः',
  },
  {
    code: 'ESE', angle: '101°–124°', nameHi: 'पूर्व-दक्षिण-पूर्व (मंथन क्षेत्र)', nameEn: 'East-South-East (Churning)', nameGu: 'પૂર્વ-દક્ષિણ-પૂર્વ (મંથન ક્ષેત્ર)',
    planet: 'राहु', element: 'वायु + अग्नि', color: 'हल्का हरा / क्रीम', metal: 'पीतल', houseLink: 8,
    attributeHi: 'गहन शोध व विश्लेषण (असंतुलित होने पर चिंता)', attributeEn: 'Deep research & churning (causes anxiety if imbalanced)', attributeGu: 'ઊંડું સંશોધન (અસંતુલિત હોય તો ચિંતા)',
    activateHi: 'वाशिंग मशीन या मिक्सर यहाँ रख सकते हैं; बेडरूम न बनाएं।', activateEn: 'Good for mixer/washing machine; avoid sleeping here for long periods.', activateGu: 'વોશિંગ મશીન માટે યોગ્ય; અહીં બેડરૂમ ન બનાવો.',
    avoidHi: 'नीला जल स्रोत या पूजा कक्ष यहाँ न रखें।', avoidEn: 'Avoid blue water bodies or temple altar here.', avoidGu: 'વાદળી જળ સ્ત્રોત કે પૂજા ઘર અહીં ન રાખો.',
    mantra: 'ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः',
  },
  {
    code: 'SE', angle: '124°–146°', nameHi: 'आग्नेय कोण (शुक्र — नकद प्रवाह)', nameEn: 'South-East (Agni / Cash Flow)', nameGu: 'આગ્નેય ખૂણો (શુક્ર — રોકડ પ્રવાહ)',
    planet: 'शुक्र', element: 'अग्नि (Fire)', color: 'लाल / नारंगी / गुलाबी', metal: 'तांबा', houseLink: 2,
    attributeHi: 'नकद धन (Cash Liquidity), रसोई व शुभ मांगलिक कार्य', attributeEn: 'Cash flow, liquidity, kitchen energy & auspicious events', attributeGu: 'રોકડ ધન પ્રવાહ, રસોઈ અને માંગલિક કાર્યો',
    activateHi: 'रसोई गैस या प्रतिदिन शाम को लाल/नारंगी दीप प्रज्वलित करें।', activateEn: 'Ideal for kitchen stove or a warm red/amber bulb/lamp daily.', activateGu: 'રસોઈ ગેસ અથવા દરરોજ સાંજે દીવો પ્રગટાવો.',
    avoidHi: 'नीला/काला रंग, पानी की टंकी या शीशा न रखें।', avoidEn: 'Strictly avoid blue/black paint, water tank, or mirrors.', avoidGu: 'વાદળી/કાળો રંગ કે પાણીની ટાંકી ન રાખો.',
    mantra: 'ॐ द्रां द्रीं द्रौं सः शुक्राय नमः',
  },
  {
    code: 'SSE', angle: '146°–169°', nameHi: 'दक्षिण-दक्षिण-पूर्व (शक्ति व साहस)', nameEn: 'South-South-East (Power & Grit)', nameGu: 'દक्षिણ-દક્ષિણ-પૂર્વ (શક્તિ અને સાહસ)',
    planet: 'मंगल', element: 'अग्नि (Fire)', color: 'लाल / ताम्र', metal: 'तांबा', houseLink: 3,
    attributeHi: 'आत्मविश्वास, शारीरिक बल व कार्य पूर्ण करने की क्षमता', attributeEn: 'Confidence, stamina & power to finish tasks', attributeGu: 'આત્મવિશ્વાસ, શારીરિક બળ અને કાર્યક્ષમતા',
    activateHi: 'लाल हनुमान चित्र या तांबे का पिरामिड ऊर्जा बढ़ाता है।', activateEn: 'Copper pyramid or Hanuman imagery boosts willpower.', activateGu: 'તાંબાનો પિરામિડ કે હનુમાન ચિત્ર આત્મબળ વધારે છે.',
    avoidHi: 'नीला जल स्रोत या भारी कचरा न रखें।', avoidEn: 'Avoid blue color or water elements here.', avoidGu: 'વાદળી રંગ કે જળ તત્વ અહીં ન રાખો.',
    mantra: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः',
  },
  {
    code: 'S', angle: '169°–191°', nameHi: 'दक्षिण (विश्राम व यश)', nameEn: 'South (Fame & Relaxation)', nameGu: 'દક્ષિણ (વિશ્રામ અને યશ)',
    planet: 'मंगल', element: 'अग्नि (Fire)', color: 'लाल / पीला / भूरा', metal: 'तांबा / पीतल', houseLink: 10,
    attributeHi: 'ब्रांड प्रतिष्ठा, यश, आरामदायक नींद व स्थिरता', attributeEn: 'Public recognition, brand fame & restful sleep', attributeGu: 'બ્રાન્ડ પ્રતિષ્ઠા, યશ અને ગાઢ ઊંઘ',
    activateHi: 'अपनी डिग्री, सम्मान-पत्र या लाल फ्रेम में ब्रांड लोगो लगाएं।', activateEn: 'Display awards, degrees, or red-framed brand emblems here.', activateGu: 'તમારી ડિગ્રી, સન્માન-પત્ર કે બ્રાન્ડ લોગો અહીં લગાવો.',
    avoidHi: 'नीला/काला रंग या बोरवेल न बनवाएं।', avoidEn: 'Avoid blue/black hues or underground water tanks.', avoidGu: 'વાદળી/કાળો રંગ કે બોરવેલ ન બનાવો.',
    mantra: 'ॐ अं अंगारकाय नमः',
  },
  {
    code: 'SSW', angle: '191°–214°', nameHi: 'दक्षिण-दक्षिण-पश्चिम (विसर्जन क्षेत्र)', nameEn: 'South-South-West (Disposal)', nameGu: 'દક્ષિણ-દક્ષિણ-પશ્ચિમ (વિસર્જન)',
    planet: 'केतु', element: 'पृथ्वी (Earth)', color: 'पीला / क्रीम', metal: 'पीतल', houseLink: 12,
    attributeHi: 'व्यर्थ व्यय व नकारात्मकता का विसर्जन', attributeEn: 'Expenditure & disposal of waste/negativity', attributeGu: 'વ્યર્થ ખર્ચ અને નકારાત્મકતાનું વિસર્જન',
    activateHi: 'शौचालय या कूड़ेदान के लिए सबसे उत्तम क्षेत्र।', activateEn: 'Ideal natural zone for toilet or dustbin.', activateGu: 'શૌચાલય કે કચરાપેટી માટે ઉત્તમ ક્ષેત્ર.',
    avoidHi: 'तिजोरी, धन, मुख्य मंदिर या शयनकक्ष यहाँ न रखें।', avoidEn: 'Never keep cash safe, jewelry, temple, or bed here.', avoidGu: 'તિજોરી, ધન, મંદિર કે બેડરૂમ અહીં ન રાખો.',
    mantra: 'ॐ स्रां स्रीं स्रौं सः केतवे नमः',
  },
  {
    code: 'SW', angle: '214°–236°', nameHi: 'नैऋत्य कोण (पितृ — स्थिरता व कौशल)', nameEn: 'South-West (Relationships & Skills)', nameGu: 'નૈઋત્ય ખૂણો (સ્થિરતા અને કૌશલ્ય)',
    planet: 'राहु', element: 'पृथ्वी (Earth)', color: 'पीला / सुनहरा / भूरा', metal: 'पीतल', houseLink: 7,
    attributeHi: 'रिश्तों में मधुरता, पारिवारिक स्थिरता व पेशेवर दक्षता', attributeEn: 'Marriage harmony, family stability & mastery of skills', attributeGu: 'સંબંધોમાં મધુરતા, સ્થિરતા અને કૌશલ્ય',
    activateHi: 'दंपत्ति का सुनहरे फ्रेम में चित्र व गृहस्वामी का शयनकक्ष रखें।', activateEn: 'Ideal for master bedroom, golden-framed couple photo, and skill tools.', activateGu: 'દંપતીનો સોનેરી ફ્રેમમાં ફોટો અને માસ્ટર બેડરૂમ રાખો.',
    avoidHi: 'हरा रंग, पौधे या शौचालय यहाँ गंभीर बाधा देते हैं।', avoidEn: 'Avoid green paint, plants, or toilet in this stability zone.', avoidGu: 'લીલો રંગ, છોડ કે શૌચાલય અહીં ન રાખો.',
    mantra: 'ॐ पितृदेवाय नमः',
  },
  {
    code: 'WSW', angle: '236°–259°', nameHi: 'पश्चिम-दक्षिण-पश्चिम (विद्या व संचय)', nameEn: 'West-South-West (Education & Savings)', nameGu: 'પશ્ચિમ-દક્ષિણ-પશ્ચિમ (વિદ્યા અને બચત)',
    planet: 'गुरु', element: 'आकाश (Space)', color: 'सफेद / पीला', metal: 'पीतल / लोहा', houseLink: 4,
    attributeHi: 'उच्च शिक्षा, एकाग्रता व धन-बचत', attributeEn: 'Academic mastery, study focus & financial savings', attributeGu: 'ઉચ્ચ શિક્ષણ, એકાગ્રતા અને ધન બચત',
    activateHi: 'बच्चों की स्टडी टेबल, पुस्तकें व बचत फाइलें यहाँ रखें।', activateEn: 'Place study desk, books, and savings documents here.', activateGu: 'બાળકોનું સ્ટડી ટેબલ, પુસ્તકો અને બચત ફાઈલો અહીં રાખો.',
    avoidHi: 'गैस चूल्हा या लाल/हरा भारी सामान न रखें।', avoidEn: 'Avoid fire elements or green clutter here.', avoidGu: 'અગ્નિ તત્વ કે લીલો ભારે સામાન ન રાખો.',
    mantra: 'ॐ बृं बृहस्पतये नमः',
  },
  {
    code: 'W', angle: '259°–281°', nameHi: 'पश्चिम (शनि — लाभ व प्राप्ति)', nameEn: 'West (Saturn / Gains & Profits)', nameGu: 'પશ્ચિમ (શનિ — લાભ અને પ્રાપ્તિ)',
    planet: 'शनि', element: 'आकाश (Space)', color: 'सफेद / नीला / सुनहरा', metal: 'लोहा / चांदी', houseLink: 11,
    attributeHi: 'मेहनत का पूरा लाभ, मुनाफ़ा व इच्छा-पूर्ति', attributeEn: 'Financial profits, rewards of effort & wish fulfillment', attributeGu: 'મહેનતનો પૂરો લાભ, નફો અને ઇચ્છાપૂર્તિ',
    activateHi: 'तिजोरी (उत्तर-मुखी खोलकर) या लक्ष्य-सूची सफेद कागज पर रखें।', activateEn: 'Place safe/locker (opening North) or written goals in white/metallic frame.', activateGu: 'તિજોરી અથવા લક્ષ્ય-સૂચિ સફેદ ફ્રેમમાં અહીં રાખો.',
    avoidHi: 'हरा रंग, पौधे या शौचालय लाभ रोक सकते हैं।', avoidEn: 'Avoid green plants or toilet which block gains.', avoidGu: 'લીલા છોડ કે શૌચાલય લાભ અટકાવી શકે છે.',
    mantra: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः',
  },
  {
    code: 'WNW', angle: '281°–304°', nameHi: 'पश्चिम-उत्तर-पश्चिम (अवसाद विसर्जन)', nameEn: 'West-North-West (Detox)', nameGu: 'પશ્ચિમ-ઉત્તર-પશ્ચિમ (ડિટોક્સ)',
    planet: 'चंद्र', element: 'आकाश (Space)', color: 'सफेद / हल्का ग्रे', metal: 'लोहा', houseLink: 12,
    attributeHi: 'मानसिक तनाव मुक्ति व भावनात्मक शुद्धि', attributeEn: 'Emotional release & detox (avoid bedroom here)', attributeGu: 'માનસિક તણાવ મુક્તિ અને શુદ્ધિ',
    activateHi: 'स्नानघर/टॉयलेट के लिए उपयुक्त; दीवारें सफेद रखें।', activateEn: 'Suitable for bathroom/toilet; keep walls bright white.', activateGu: 'બાથરૂમ માટે યોગ્ય; દીવાલો સફેદ રાખો.',
    avoidHi: 'लंबे समय तक यहाँ सोने या दफ्तर बनाने से बचें।', avoidEn: 'Avoid sleeping or placing work desk here long-term.', avoidGu: 'અહીં લાંબા સમય સુધી સૂવાનું કે ઓફિસ બનાવવાનું ટાળો.',
    mantra: 'ॐ नमः शिवाय',
  },
  {
    code: 'NW', angle: '304°–326°', nameHi: 'वायव्य कोण (बैंकिंग व सहयोग)', nameEn: 'North-West (Banking & Support)', nameGu: 'વાયવ્ય ખૂણો (બેંકિંગ અને સહયોગ)',
    planet: 'चंद्र', element: 'आकाश + जल', color: 'सफेद / सिल्वर', metal: 'चांदी / पीतल', houseLink: 3,
    attributeHi: 'बैंक लोन, ग्राहक सहयोग, सरकारी मदद व यात्रा', attributeEn: 'Banking support, helpful people, travel & sales velocity', attributeGu: 'બેંક સહયોગ, ગ્રાહક મદદ અને યાત્રા',
    activateHi: 'बैंक दस्तावेज व सफेद घोड़े (जोड़ा) यहाँ रखें।', activateEn: 'Store bank papers here; white metallic accents improve support.', activateGu: 'બેંક દસ્તાવેજો અને સફેદ ધાતુના પ્રતીક અહીં રાખો.',
    avoidHi: 'लाल रंग, रसोई अग्नि या भारी कबाड़ न रखें।', avoidEn: 'Avoid red/orange fire or heavy clutter.', avoidGu: 'લાલ રંગ કે ભારે ભંગાર ન રાખો.',
    mantra: 'ॐ सों सोमाय नमः',
  },
  {
    code: 'NNW', angle: '326°–348°', nameHi: 'उत्तर-उत्तर-पश्चिम (आकर्षण व आनंद)', nameEn: 'North-North-West (Attraction)', nameGu: 'ઉત્તર-ઉત્તર-પશ્ચિમ (આકર્ષણ)',
    planet: 'शुक्र', element: 'जल (Water)', color: 'सफेद / हल्का नीला', metal: 'चांदी', houseLink: 7,
    attributeHi: 'दाम्पत्य प्रेम, उत्पाद आकर्षण व ग्राहकों का जुड़ाव', attributeEn: 'Marital attraction, brand magnetism & buyer appeal', attributeGu: 'દાંપત્ય પ્રેમ અને ગ્રાહક આકર્ષણ',
    activateHi: 'सुगंधित पुष्प, नवदंपत्ति कक्ष या उत्पाद डिस्प्ले यहाँ रखें।', activateEn: 'Great for product display, pleasant fragrance, and warmth.', activateGu: 'સુગંધિત ફૂલો કે ઉત્પાદન ડિસ્પ્લે અહીં રાખો.',
    avoidHi: 'लाल/पीला भारी अवरोध न रखें।', avoidEn: 'Avoid yellow earth clutter or dustbins.', avoidGu: 'પીળો ભારે અવરોધ કે કચરાપેટી ન રાખો.',
    mantra: 'ॐ शुं शुक्राय नमः',
  },
];

const PLANETS_LIST = ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'राहु', 'केतु'];

export const AstroVastuView: React.FC<AstroVastuViewProps> = ({ activeKundali }) => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [selectedLagnaIdx, setSelectedLagnaIdx] = useState<number>(() =>
    activeKundali ? (activeKundali.lagnaRashiNumber - 1 + 12) % 12 : 0
  );
  const [activeMaha, setActiveMaha] = useState<string>(() => activeKundali?.mahadasha || 'गुरु');
  const [selectedGoal, setSelectedGoal] = useState<'wealth' | 'career' | 'marriage' | 'health' | 'peace'>('wealth');
  const [activeZoneCode, setActiveZoneCode] = useState<string>('NE');
  const [copied, setCopied] = useState(false);

  const goalZones: Record<string, string[]> = {
    wealth: ['N', 'SE', 'W'],
    career: ['N', 'E', 'S'],
    marriage: ['SW', 'NNW', 'SE'],
    health: ['NNE', 'NE', 'E'],
    peace: ['NE', 'WSW', 'NW'],
  };

  // Determine activated & afflicted zones from active Kundali or selected Dasha
  const analysis = useMemo(() => {
    const dashaZones = SIXTEEN_ZONES.filter((z) => z.planet === activeMaha).map((z) => z.code);
    const goalPriority = goalZones[selectedGoal] || ['N', 'NE'];

    const afflictedPlanets: string[] = [];
    if (activeKundali) {
      for (const p of activeKundali.planets) {
        if ([6, 8, 12].includes(p.house)) {
          afflictedPlanets.push(p.planet);
        }
      }
    }
    const afflictedZones = SIXTEEN_ZONES.filter((z) => afflictedPlanets.includes(z.planet)).map((z) => z.code);

    return {
      dashaZones,
      goalPriority,
      afflictedPlanets: Array.from(new Set(afflictedPlanets)),
      afflictedZones: Array.from(new Set(afflictedZones)),
    };
  }, [activeKundali, activeMaha, selectedGoal]);

  const activeZone = SIXTEEN_ZONES.find((z) => z.code === activeZoneCode) || SIXTEEN_ZONES[2];

  const handleCopyReport = () => {
    const txt = [
      L('॥ एस्ट्रो-वास्तु समन्वय रिपोर्ट (शक्ति पंचांग) ॥', '|| Astro-Vastu Alignment Report (Shakti Panchang) ||', '॥ એસ્ટ્રો-વાસ્તુ રિપોર્ટ (શક્તિ પંચાંગ) ॥'),
      `${L('लग्न:', 'Ascendant:', 'લગ્ન:')} ${formatRashiName(selectedLagnaIdx, cLang)} | ${L('सक्रिय महादशा:', 'Active Mahadasha:', 'સક્રિય મહાદશા:')} ${formatPlanetLabel(activeMaha, cLang)}`,
      `${L('दशा सक्रिय दिशाएँ:', 'Dasha Activated Zones:', 'દશા સક્રિય દિશાઓ:')} ${analysis.dashaZones.join(', ')}`,
      `${L('लक्ष्य हेतु प्रमुख ज़ोन:', 'Priority Goal Zones:', 'લક્ષ્ય માટે મુખ્ય ઝોન:')} ${analysis.goalPriority.join(', ')}`,
      `${L('चयनित ज़ोन:', 'Selected Zone:', 'પસંદ કરેલ ઝોન:')} ${activeZone.code} (${L(activeZone.nameHi, activeZone.nameEn, activeZone.nameGu)})`,
      `${L('सक्रियण उपाय:', 'Activation Remedy:', 'સક્રિયણ ઉપાય:')} ${L(activeZone.activateHi, activeZone.activateEn, activeZone.activateGu)}`,
      `${L('सावधानी:', 'Avoid:', 'સાવધાની:')} ${L(activeZone.avoidHi, activeZone.avoidEn, activeZone.avoidGu)}`,
      `${L('मंत्र:', 'Mantra:', 'મંત્ર:')} ${activeZone.mantra}`,
    ].join('\n');
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header Banner */}
      <div className="rounded-2xl border-2 border-[#8C6239]/50 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2.5">
          <div>
            <h2 className="font-granth text-lg font-black text-[#4A0E0E] flex items-center gap-2">
              <Home className="w-5 h-5 text-[#B56A00]" />
              <span>{L('एस्ट्रो-वास्तु (कुंडली + १६ महावास्तु ज़ोन)', 'Astro-Vastu (Kundali + 16 Maha-Vastu Zones)', 'એસ્ટ્રો-વાસ્તુ (કુંડળી + ૧૬ મહાવાસ્તુ ઝોન)')}</span>
            </h2>
            <p className="text-xs text-[#735133] mt-0.5">
              {activeKundali
                ? L(`आपकी सहेजी कुंडली (${activeKundali.name}) से स्वतः जुड़ा हुआ`, `Auto-synced with your active Kundali (${activeKundali.name})`, `તમારી કુંડળી (${activeKundali.name}) સાથે જોડાયેલ`)
                : L('अपना लग्न, सक्रिय महादशा व लक्ष्य चुनकर बिना तोड़-फोड़ के सटीक एस्ट्रो-वास्तु उपाय पाएं', 'Align your Kundali Lagna & Mahadasha with the 16 Vastu zones — zero demolition remedies', 'તમારું લગ્ન અને મહાદશા પસંદ કરીને તોડફોડ વગરના સચોટ એસ્ટ્રો-વાસ્તુ ઉપાય મેળવો')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyReport}
            className="px-3 py-1.5 rounded-xl bg-[#6E1409] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? L('कॉपी हुआ', 'Copied', 'કોપી થયું') : L('रिपोर्ट कॉपी', 'Copy Report', 'રિપોર્ટ કોપી')}</span>
          </button>
        </div>

        {/* Inputs Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="text-[11px] font-black text-[#5C3A21] block mb-1">
              {L('जन्म लग्न (Ascendant):', 'Birth Ascendant (Lagna):', 'જન્મ લગ્ન:')}
            </label>
            <select
              value={selectedLagnaIdx}
              onChange={(e) => setSelectedLagnaIdx(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-xs font-bold text-[#4A0E0E]"
            >
              {RASHIS.map((_, idx) => (
                <option key={idx} value={idx}>
                  {idx + 1}. {formatRashiName(idx, cLang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-black text-[#5C3A21] block mb-1">
              {L('सक्रिय महादशा ग्रह:', 'Active Mahadasha Planet:', 'સક્રિય મહાદશા ગ્રહ:')}
            </label>
            <select
              value={activeMaha}
              onChange={(e) => setActiveMaha(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-xs font-bold text-[#4A0E0E]"
            >
              {PLANETS_LIST.map((p) => (
                <option key={p} value={p}>{formatPlanetLabel(p, cLang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-black text-[#5C3A21] block mb-1">
              {L('मुख्य जीवन लक्ष्य:', 'Primary Life Focus:', 'મુખ્ય જીવન લક્ષ્ય:')}
            </label>
            <select
              value={selectedGoal}
              onChange={(e) => setSelectedGoal(e.target.value as 'wealth' | 'career' | 'marriage' | 'health' | 'peace')}
              className="w-full px-3 py-2 rounded-xl border border-[#8C6239]/40 bg-[#FAF2E4] text-xs font-bold text-[#4A0E0E]"
            >
              <option value="wealth">{L('💰 धन, नकद प्रवाह व लाभ', '💰 Wealth & Cash Flow', '💰 ધન અને લાભ')}</option>
              <option value="career">{L('💼 नौकरी, पदोन्नति व यश', '💼 Career & Fame', '💼 નોકરી અને યશ')}</option>
              <option value="marriage">{L('💍 विवाह व दाम्पत्य मधुरता', '💍 Marriage & Harmony', '💍 લગ્ન અને દાંપત્ય')}</option>
              <option value="health">{L('🌿 स्वास्थ्य व रोग मुक्ति', '🌿 Health & Immunity', '🌿 સ્વાસ્થ્ય અને આરોગ્ય')}</option>
              <option value="peace">{L('🧘 मानसिक शांति व शिक्षा', '🧘 Peace & Education', '🧘 શાંતિ અને શિક્ષણ')}</option>
            </select>
          </div>
        </div>

        {/* Dynamic Personalized Summary Chips */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1">
            <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{L(`महादशा (${activeMaha}) द्वारा सक्रिय ज़ोन:`, `Zones Activated by ${formatPlanetLabel(activeMaha, 'en')} Dasha:`, `મહાદશા (${activeMaha}) સક્રિય ઝોન:`)}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {analysis.dashaZones.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActiveZoneCode(code)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-black cursor-pointer"
                >
                  {code}
                </button>
              ))}
              {analysis.goalPriority.map((code) => (
                <button
                  key={`goal-${code}`}
                  type="button"
                  onClick={() => setActiveZoneCode(code)}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-black cursor-pointer"
                >
                  ★ {code}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
            <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{L('संतुलन आवश्यक क्षेत्र (दोष निवारण):', 'Zones Needing Balance / Remedy:', 'સંતુલન જરૂરી ક્ષેત્ર:')}</span>
            </div>
            <p className="text-[11px] text-[#3E2714] leading-snug">
              {analysis.afflictedZones.length > 0
                ? L(
                    `कुंडली के ६/८/१२ भाव ग्रहों से जुड़े ज़ोन (${analysis.afflictedZones.slice(0, 4).join(', ')}) में कबाड़, गलत रंग या लीकेज बिल्कुल न रखें।`,
                    `Keep 6/8/12-house linked zones (${analysis.afflictedZones.slice(0, 4).join(', ')}) clutter-free with elemental color balance.`,
                    `કુંડળીના ૬/૮/૧૨ ભાવ સાથે જોડાયેલ ઝોન (${analysis.afflictedZones.slice(0, 4).join(', ')}) માં ભંગાર કે ખોટા રંગ ન રાખો.`
                  )
                : L(
                    `अपनी सक्रिय महादशा (${activeMaha}) के ज़ोन (${analysis.dashaZones.join(', ')}) को स्वच्छ व तत्व-अनुरूप रखने से त्वरित शुभ फल मिलता है।`,
                    `Keeping your active Mahadasha zones (${analysis.dashaZones.join(', ')}) clean and color-aligned amplifies rapid results.`,
                    `તમારી સક્રિય મહાદશા (${activeMaha}) ના ઝોન (${analysis.dashaZones.join(', ')}) સ્વચ્છ રાખવાથી શુભ ફળ મળે છે.`
                  )}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive 16 Maha-Vastu Zone Grid */}
      <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FAF2E4] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-granth text-sm font-black text-[#4A0E0E] flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#B56A00]" />
            <span>{L('१६ महावास्तु ज़ोन चक्र — किसी भी दिशा पर टैप करें', '16 Maha-Vastu Zones — Tap Any Direction', '૧૬ મહાવાસ્તુ ઝોન ચક્ર — કોઈપણ દિશા પર ટેપ કરો')}</span>
          </h3>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SIXTEEN_ZONES.map((z) => {
            const isSel = z.code === activeZoneCode;
            const isDasha = analysis.dashaZones.includes(z.code);
            const isGoal = analysis.goalPriority.includes(z.code);
            return (
              <button
                key={z.code}
                type="button"
                onClick={() => setActiveZoneCode(z.code)}
                className="p-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-0.5"
                style={{
                  backgroundColor: isSel ? '#6E1409' : isDasha ? '#FEF3C7' : '#FFFDF8',
                  color: isSel ? '#FFFFFF' : '#4A0E0E',
                  borderColor: isSel ? '#6E1409' : isGoal ? '#B56A00' : 'rgba(140,98,57,0.35)',
                }}
              >
                <span className="text-xs font-black">{z.code}</span>
                <span className="text-[9px] font-bold opacity-85 truncate max-w-full">
                  {formatPlanetLabel(z.planet, cLang)}
                </span>
                {(isDasha || isGoal) && (
                  <span className="text-[8px] font-black" style={{ color: isSel ? '#FDE68A' : '#B56A00' }}>
                    {isDasha ? '● Dasha' : '★ Goal'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Zone Detailed Card */}
      <div className="rounded-2xl border-2 border-[#B56A00]/60 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8C6239]/25 pb-2.5">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#B56A00]">
              {activeZone.code} • {activeZone.angle} • {L('कुंडली भाव', 'Kundali House', 'કુંડળી ભાવ')} #{activeZone.houseLink}
            </span>
            <h3 className="font-granth text-base sm:text-lg font-black text-[#4A0E0E]">
              {L(activeZone.nameHi, activeZone.nameEn, activeZone.nameGu)}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#5C3A21] text-[#FFD88A] text-xs font-black">
            {L('अधिपति ग्रह:', 'Ruler:', 'અધિપતિ:')} {formatPlanetLabel(activeZone.planet, cLang)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
            <div className="text-[10px] font-bold text-[#8C6239]">{L('तत्व', 'Element', 'તત્વ')}</div>
            <div className="text-xs font-black text-[#4A0E0E]">{activeZone.element}</div>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
            <div className="text-[10px] font-bold text-[#8C6239]">{L('शुभ रंग', 'Zone Color', 'શુભ રંગ')}</div>
            <div className="text-xs font-black text-[#4A0E0E]">{activeZone.color}</div>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
            <div className="text-[10px] font-bold text-[#8C6239]">{L('धातु पट्टी', 'Metal Strip', 'ધાતુ પટ્ટી')}</div>
            <div className="text-xs font-black text-[#4A0E0E]">{activeZone.metal}</div>
          </div>
        </div>

        <div className="space-y-2 text-xs sm:text-sm">
          <div className="p-3 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/25">
            <strong className="text-[#5C3A21]">{L('क्षेत्र प्रभाव:', 'Zone Power:', 'ક્ષેત્ર પ્રભાવ:')} </strong>
            <span className="text-[#2C180C]">{L(activeZone.attributeHi, activeZone.attributeEn, activeZone.attributeGu)}</span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300">
            <strong className="text-emerald-900">✅ {L('बिना तोड़-फोड़ सक्रियण उपाय:', 'Zero-Demolition Activation:', 'તોડફોડ વગરનો ઉપાય:')} </strong>
            <span className="text-[#2C180C]">{L(activeZone.activateHi, activeZone.activateEn, activeZone.activateGu)}</span>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300">
            <strong className="text-rose-900">⚠️ {L('क्या न रखें (निषेध):', 'Strictly Avoid:', 'શું ન રાખવું:')} </strong>
            <span className="text-[#2C180C]">{L(activeZone.avoidHi, activeZone.avoidEn, activeZone.avoidGu)}</span>
          </div>
          <div className="p-3 rounded-xl bg-[#5C3A21] text-amber-100 text-center space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center justify-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>{L('ग्रह-दिशा सिद्धि मंत्र', 'Planet-Zone Sacred Mantra', 'ગ્રહ-દિશા સિદ્ધિ મંત્ર')}</span>
            </div>
            <p data-no-translate="true" className="font-granth font-black text-sm text-white">
              {activeZone.mantra}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AstroVastuView;
