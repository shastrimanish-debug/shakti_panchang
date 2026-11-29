import React, { useMemo, useState } from 'react';
import { useLanguage } from '../i18n';
import { Compass, Sparkles, CheckCircle2, AlertTriangle, Wind, Star } from 'lucide-react';

interface KuaProfile {
  kua: number;
  group: 'East' | 'West';
  element: string;
  trigram: string;
  shengChi: string; // Wealth & Success
  tienYi: string; // Health & Longevity
  nienYen: string; // Love & Relationships
  fuWei: string; // Personal Growth & Wisdom
  huoHai: string; // Mishaps
  wuGui: string; // Five Ghosts
  liuSha: string; // Six Killings
  jueMing: string; // Total Loss
  luckyColors: string;
}

const KUA_TABLE: Record<number, KuaProfile> = {
  1: { kua: 1, group: 'East', element: 'Water (जल)', trigram: 'Kan ☵', shengChi: 'South-East (SE)', tienYi: 'East (E)', nienYen: 'South (S)', fuWei: 'North (N)', huoHai: 'West (W)', wuGui: 'North-East (NE)', liuSha: 'North-West (NW)', jueMing: 'South-West (SW)', luckyColors: 'Blue, Black, White, Silver' },
  2: { kua: 2, group: 'West', element: 'Earth (पृथ्वी)', trigram: 'Kun ☷', shengChi: 'North-East (NE)', tienYi: 'West (W)', nienYen: 'North-West (NW)', fuWei: 'South-West (SW)', huoHai: 'East (E)', wuGui: 'South-East (SE)', liuSha: 'South (S)', jueMing: 'North (N)', luckyColors: 'Yellow, Beige, Red, Orange' },
  3: { kua: 3, group: 'East', element: 'Wood (काष्ठ)', trigram: 'Zhen ☳', shengChi: 'South (S)', tienYi: 'North (N)', nienYen: 'South-East (SE)', fuWei: 'East (E)', huoHai: 'South-West (SW)', wuGui: 'North-West (NW)', liuSha: 'North-East (NE)', jueMing: 'West (W)', luckyColors: 'Green, Blue, Black' },
  4: { kua: 4, group: 'East', element: 'Wood (काष्ठ)', trigram: 'Xun ☴', shengChi: 'North (N)', tienYi: 'South (S)', nienYen: 'East (E)', fuWei: 'South-East (SE)', huoHai: 'North-West (NW)', wuGui: 'South-West (SW)', liuSha: 'West (W)', jueMing: 'North-East (NE)', luckyColors: 'Green, Teal, Blue' },
  6: { kua: 6, group: 'West', element: 'Metal (धातु)', trigram: 'Qian ☰', shengChi: 'West (W)', tienYi: 'North-East (NE)', nienYen: 'South-West (SW)', fuWei: 'North-West (NW)', huoHai: 'South-East (SE)', wuGui: 'East (E)', liuSha: 'North (N)', jueMing: 'South (S)', luckyColors: 'White, Gold, Silver, Yellow' },
  7: { kua: 7, group: 'West', element: 'Metal (धातु)', trigram: 'Dui ☱', shengChi: 'North-West (NW)', tienYi: 'South-West (SW)', nienYen: 'North-East (NE)', fuWei: 'West (W)', huoHai: 'North (N)', wuGui: 'South (S)', liuSha: 'South-East (SE)', jueMing: 'East (E)', luckyColors: 'White, Gold, Earth Tones' },
  8: { kua: 8, group: 'West', element: 'Earth (पृथ्वी)', trigram: 'Gen ☶', shengChi: 'South-West (SW)', tienYi: 'North-West (NW)', nienYen: 'West (W)', fuWei: 'North-East (NE)', huoHai: 'South (S)', wuGui: 'North (N)', liuSha: 'East (E)', jueMing: 'South-East (SE)', luckyColors: 'Yellow, Ochre, Red, Coral' },
  9: { kua: 9, group: 'East', element: 'Fire (अग्नि)', trigram: 'Li ☲', shengChi: 'East (E)', tienYi: 'South-East (SE)', nienYen: 'North (N)', fuWei: 'South (S)', huoHai: 'North-East (NE)', wuGui: 'West (W)', liuSha: 'South-West (SW)', jueMing: 'North-West (NW)', luckyColors: 'Red, Purple, Green, Maroon' },
};

function reduceSingleDigit(n: number): number {
  let v = Math.abs(Math.floor(n));
  while (v > 9) {
    v = String(v)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return v || 9;
}

function calculateKuaNumber(birthYear: number, gender: 'male' | 'female'): number {
  const sum = reduceSingleDigit(birthYear);
  let kua = 1;
  if (gender === 'male') {
    kua = birthYear >= 2000 ? 9 - sum : 10 - sum;
    if (kua <= 0) kua += 9;
    kua = reduceSingleDigit(kua);
    if (kua === 5) kua = 2;
  } else {
    kua = birthYear >= 2000 ? sum + 6 : sum + 5;
    kua = reduceSingleDigit(kua);
    if (kua === 5) kua = 8;
  }
  return KUA_TABLE[kua] ? kua : 1;
}

interface BaguaSector {
  id: string;
  dir: string;
  titleHi: string;
  titleEn: string;
  titleGu: string;
  element: string;
  color: string;
  cureHi: string;
  cureEn: string;
  cureGu: string;
  star2026: string;
}

const BAGUA_SECTORS: BaguaSector[] = [
  { id: 'SE', dir: 'SE', titleHi: 'धन व समृद्धि', titleEn: 'Wealth & Prosperity', titleGu: 'ધન અને સમૃદ્ધિ', element: 'Wood (काष्ठ)', color: 'Green / Purple', cureHi: 'बांस का पौधा (Lucky Bamboo), क्रिस्टल या जल फव्वारा रखें।', cureEn: 'Place Lucky Bamboo, jade plant, or gentle water feature.', cureGu: 'લકી બામ્બુ, જેડ પ્લાન્ટ કે ક્રિસ્ટલ રાખો.', star2026: '★ 9 Purple (Peak Wealth)' },
  { id: 'S', dir: 'S', titleHi: 'यश व प्रतिष्ठा', titleEn: 'Fame & Reputation', titleGu: 'યશ અને પ્રતિષ્ઠા', element: 'Fire (अग्नि)', color: 'Red / Orange', cureHi: 'गर्म प्रकाश लैंप, प्रमाण-पत्र या लाल मोमबत्ती रखें।', cureEn: 'Bright warm lamp, awards, or red accents boost visibility.', cureGu: 'તેજસ્વી લેમ્પ, સન્માન-પત્ર કે લાલ પ્રતીક રાખો.', star2026: '★ 5 Yellow (Add Metal Cure)' },
  { id: 'SW', dir: 'SW', titleHi: 'प्रेम व विवाह', titleEn: 'Love & Marriage', titleGu: 'પ્રેમ અને લગ્ન', element: 'Earth (पृथ्वी)', color: 'Pink / Yellow', cureHi: 'रोज़ क्वार्ट्ज (Rose Quartz) या जोड़े में मैंडारिन डक्स रखें।', cureEn: 'Pair of rose quartz crystals or Mandarin ducks.', cureGu: 'રોઝ ક્વાર્ટ્ઝ અથવા જોડીમાં પ્રતીક રાખો.', star2026: '★ 7 Red (Clear Water Cure)' },
  { id: 'E', dir: 'E', titleHi: 'परिवार व स्वास्थ्य', titleEn: 'Family & Health', titleGu: 'પરિવાર અને સ્વાસ્થ્ય', element: 'Wood (काष्ठ)', color: 'Green / Brown', cureHi: 'स्वस्थ हरे पौधे व मुस्कुराते परिवार का चित्र लगाएं।', cureEn: 'Lush green plants and happy family frames in wood.', cureGu: 'લીલા છોડ અને ખુશહાલ પરિવારનો ફોટો લગાવો.', star2026: '★ 8 White (Prosperity)' },
  { id: 'C', dir: 'CENTER', titleHi: 'ब्रह्मस्थान (संतुलन)', titleEn: 'Center (Tai Qi Health)', titleGu: 'કેન્દ્ર (સંતુલન)', element: 'Earth (पृथ्वी)', color: 'Yellow / Cream', cureHi: 'बीच का स्थान खुला, स्वच्छ और रोशन रखें।', cureEn: 'Keep the center open, clean, bright, and clutter-free.', cureGu: 'મધ્ય ભાગ ખુલ્લો, સ્વચ્છ અને પ્રકાશિત રાખો.', star2026: '★ 1 White (Noble Victory)' },
  { id: 'W', dir: 'W', titleHi: 'संतान व सृजनशीलता', titleEn: 'Children & Creativity', titleGu: 'સંતાન અને સર્જનાત્મકતા', element: 'Metal (धातु)', color: 'White / Gold', cureHi: 'सफेद/धातु की सजावट या रचनात्मक कलाकृति रखें।', cureEn: 'Round metallic frames, white decor, and artwork.', cureGu: 'સફેદ ધાતુની સજાવટ કે કલાકૃતિ રાખો.', star2026: '★ 3 Jade (Red Accent)' },
  { id: 'NE', dir: 'NE', titleHi: 'ज्ञान व विवेक', titleEn: 'Wisdom & Knowledge', titleGu: 'જ્ઞાન અને વિવેક', element: 'Earth (पृथ्वी)', color: 'Beige / Blue', cureHi: 'अध्ययन पुस्तकें, स्फटिक ग्लोब व शांत ध्यान कोना बनाएं।', cureEn: 'Crystal globe, study books, and quiet meditation nook.', cureGu: 'અભ્યાસ પુસ્તકો, ક્રિસ્ટલ ગ્લોબ અને ધ્યાન ખૂણો.', star2026: '★ 4 Green (Academic Luck)' },
  { id: 'N', dir: 'N', titleHi: 'करियर व जीवन पथ', titleEn: 'Career & Life Path', titleGu: 'કરિયર અને જીવન પથ', element: 'Water (जल)', color: 'Blue / Black', cureHi: 'नीले/काले रंग का स्पर्श, कछुआ (Metal Tortoise) या दर्पण रखें।', cureEn: 'Metal tortoise, blue accents, or wavy water artwork.', cureGu: 'ધાતુનો કાચબો, વાદળી રંગ કે જળ ચિત્ર રાખો.', star2026: '★ 6 White (Heavenly Mentor)' },
  { id: 'NW', dir: 'NW', titleHi: 'सहायक लोग व यात्रा', titleEn: 'Helpful People & Travel', titleGu: 'સહાયક લોકો અને યાત્રા', element: 'Metal (धातु)', color: 'Silver / Grey', cureHi: '६-रॉड मेटल विंड चाइम व यात्रा मानचित्र/ग्लोब रखें।', cureEn: '6-rod hollow metal wind chime or silver travel box.', cureGu: '૬-રોડ મેટલ વિન્ડ ચાઇમ કે સફેદ ધાતુ રાખો.', star2026: '★ 2 Black (Metal Wu Lou)' },
];

export const FengShuiView: React.FC = () => {
  const { language } = useLanguage();
  const cLang = (language || 'hi').slice(0, 2).toLowerCase();
  const L = <T,>(hi: T, en: T, gu: T): T => (cLang === 'en' ? en : cLang === 'gu' ? gu : hi);

  const [birthYear, setBirthYear] = useState<number>(1992);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [selectedSector, setSelectedSector] = useState<string>('SE');

  const kuaNum = useMemo(() => calculateKuaNumber(birthYear, gender), [birthYear, gender]);
  const profile = KUA_TABLE[kuaNum];
  const activeSector = BAGUA_SECTORS.find((s) => s.id === selectedSector) || BAGUA_SECTORS[0];

  return (
    <div className="space-y-4 pb-8">
      {/* Top Kua Number Calculator */}
      <div className="rounded-2xl border-2 border-[#8C6239]/50 bg-[#FFFDF8] p-4 space-y-3 shadow-xs">
        <div className="border-b border-[#8C6239]/25 pb-2.5">
          <h2 className="font-granth text-lg font-black text-[#4A0E0E] flex items-center gap-2">
            <Wind className="w-5 h-5 text-[#B56A00]" />
            <span>{L('फेंगशुई विशेषज्ञ (Kua Number, Bagua Map & Flying Stars)', 'Feng Shui Studio (Kua Number, Bagua & Flying Stars)', 'ફેંગશુઈ નિષ્ણાત (Kua Number અને Bagua Map)')}</span>
          </h2>
          <p className="text-xs text-[#735133] mt-0.5">
            {L('जन्म वर्ष से अपना व्यक्तिगत कुआ अंक (Kua Number), ४ अति-शुभ दिशाएँ व ९-क्षेत्र बागुआ ऊर्जा चक्र जानें', 'Compute your personal Kua Number, 4 lucky compass directions, and interactive 9-zone Bagua Map', 'જન્મ વર્ષથી તમારો વ્યક્તિગત Kua અંક, ૪ શુભ દિશાઓ અને ૯-ક્ષેત્ર Bagua ચક્ર જાણો')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="text-[11px] font-black text-[#5C3A21] block mb-1">
              {L('जन्म वर्ष (Birth Year):', 'Birth Year:', 'જન્મ વર્ષ:')}
            </label>
            <input
              type="number"
              min={1920}
              max={2035}
              value={birthYear}
              onChange={(e) => setBirthYear(Math.max(1920, Math.min(2035, Number(e.target.value) || 1990)))}
              className="w-full px-3 py-2 rounded-xl border-2 border-[#8C6239]/40 bg-[#FAF2E4] font-black text-sm text-[#4A0E0E]"
            />
          </div>
          <div>
            <label className="text-[11px] font-black text-[#5C3A21] block mb-1">
              {L('लिंग (Gender):', 'Gender:', 'જાતિ:')}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['male', 'female'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className="py-2 rounded-xl text-xs font-black border cursor-pointer"
                  style={{
                    backgroundColor: gender === g ? '#6E1409' : '#FAF2E4',
                    color: gender === g ? '#FFFFFF' : '#4A0E0E',
                    borderColor: gender === g ? '#6E1409' : 'rgba(140,98,57,0.35)',
                  }}
                >
                  {g === 'male' ? L('पुरुष', 'Male', 'પુરુષ') : L('महिला', 'Female', 'મહિલા')}
                </button>
              ))}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#5C3A21] text-amber-100 text-center">
            <div className="text-[10px] font-bold uppercase text-amber-300">{L('आपका कुआ अंक', 'Your Kua Number', 'તમારો Kua અંક')}</div>
            <div className="text-lg font-black text-white">
              #{profile.kua} • {profile.trigram} ({profile.group} Group)
            </div>
          </div>
        </div>

        {/* 4 Lucky & 4 Caution Directions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2">
            <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{L('४ सर्वोत्तम शुभ दिशाएँ (Work, Sleep & Face)', '4 Most Auspicious Directions', '૪ સર્વોત્તમ શુભ દિશાઓ')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <div className="p-2 rounded-lg bg-white border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700">{L('शेंग ची (धन व सफलता)', 'Sheng Chi (Wealth)', 'શેંગ ચી (ધન)')}</div>
                <div className="font-black text-[#2C180C]">{profile.shengChi}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700">{L('तियान यी (स्वास्थ्य)', 'Tien Yi (Health)', 'તિયાન યી (સ્વાસ્થ્ય)')}</div>
                <div className="font-black text-[#2C180C]">{profile.tienYi}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700">{L('नियन येन (प्रेम-परिवार)', 'Nien Yen (Love)', 'નિયન યેન (પ્રેમ)')}</div>
                <div className="font-black text-[#2C180C]">{profile.nienYen}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700">{L('फू वेई (ज्ञान-विकास)', 'Fu Wei (Growth)', 'ફૂ વેઈ (જ્ઞાન)')}</div>
                <div className="font-black text-[#2C180C]">{profile.fuWei}</div>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
            <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              <span>{L('४ सावधानी दिशाएँ (इनकी ओर मुख न रखें)', '4 Caution Directions (Avoid Facing)', '૪ સાવધાની દિશાઓ')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <div className="p-2 rounded-lg bg-white border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800">Huo Hai ({L('बाधा', 'Mishaps', 'બાધા')})</div>
                <div className="font-black text-[#2C180C]">{profile.huoHai}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800">Wu Gui ({L('विवाद', 'Five Ghosts', 'વિવાદ')})</div>
                <div className="font-black text-[#2C180C]">{profile.wuGui}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800">Liu Sha ({L('तनाव', 'Six Killings', 'તણાવ')})</div>
                <div className="font-black text-[#2C180C]">{profile.liuSha}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-amber-200">
                <div className="text-[10px] font-bold text-rose-800">Jue Ming ({L('हानि', 'Avoid Peak', 'હાનિ')})</div>
                <div className="font-black text-[#2C180C]">{profile.jueMing}</div>
              </div>
            </div>
            <div className="text-[11px] font-bold text-[#5C3A21]">
              🎨 {L('शुभ तत्व व रंग:', 'Personal Element & Lucky Colors:', 'શુભ તત્વ અને રંગ:')} {profile.element} • {profile.luckyColors}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 3x3 Bagua Map + Flying Stars */}
      <div className="rounded-2xl border border-[#8C6239]/40 bg-[#FAF2E4] p-4 space-y-3">
        <h3 className="font-granth text-sm sm:text-base font-black text-[#4A0E0E] flex items-center gap-1.5">
          <Compass className="w-4 h-4 text-[#B56A00]" />
          <span>{L('९-क्षेत्र बागुआ ऊर्जा मानचित्र व २०२६ फ्लाइंग स्टार्स', '9-Zone Bagua Life Grid & 2026 Flying Stars', '૯-ક્ષેત્ર Bagua ચક્ર અને ૨૦૨૬ ફ્લાઇંગ સ્ટાર્સ')}</span>
        </h3>

        <div className="grid grid-cols-3 gap-2">
          {BAGUA_SECTORS.map((sec) => {
            const isSel = sec.id === selectedSector;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSelectedSector(sec.id)}
                className="p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-0.5"
                style={{
                  backgroundColor: isSel ? '#6E1409' : '#FFFDF8',
                  color: isSel ? '#FFFFFF' : '#4A0E0E',
                  borderColor: isSel ? '#6E1409' : 'rgba(140,98,57,0.35)',
                }}
              >
                <span className="text-[10px] font-black opacity-80">{sec.dir}</span>
                <span className="text-xs font-black leading-tight">{L(sec.titleHi, sec.titleEn, sec.titleGu)}</span>
                <span className="text-[9px] font-bold" style={{ color: isSel ? '#FDE68A' : '#B56A00' }}>
                  {sec.star2026.split('(')[0].trim()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Bagua Detail */}
        <div className="p-4 rounded-2xl bg-[#FFFDF8] border-2 border-[#B56A00]/50 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-granth font-black text-base text-[#4A0E0E]">
              {activeSector.dir} — {L(activeSector.titleHi, activeSector.titleEn, activeSector.titleGu)}
            </h4>
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-black flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-600" />
              {activeSector.star2026}
            </span>
          </div>
          <div className="text-xs font-bold text-[#735133]">
            {L('तत्व:', 'Element:', 'તત્વ:')} {activeSector.element} • {L('शुभ रंग:', 'Colors:', 'રંગ:')} {activeSector.color}
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs sm:text-sm text-[#2C180C] font-medium flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <strong>{L('फेंगशुई उपाय (Cure):', 'Feng Shui Remedy:', 'ફેંગશુઈ ઉપાય:')} </strong>
              {L(activeSector.cureHi, activeSector.cureEn, activeSector.cureGu)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FengShuiView;
