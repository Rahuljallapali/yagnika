import type { Locale } from './i18n';
import { FESTIVAL_NAMES, teluguCalendarDays, type CalendarDay, type FestivalId } from './telugu-calendar';

/** Every festival, in calendar order through the Telugu year (Ugadi first). */
export const FESTIVAL_IDS = Object.keys(FESTIVAL_NAMES) as FestivalId[];

/** URL slug for a festival: MAHA_SHIVARATRI → maha-shivaratri. */
export function festivalSlug(id: FestivalId): string {
  return id.toLowerCase().replace(/_/g, '-');
}

export function festivalFromSlug(slug: string): FestivalId | null {
  const id = slug.toUpperCase().replace(/-/g, '_');
  return (FESTIVAL_IDS as string[]).includes(id) ? (id as FestivalId) : null;
}

/** Years the festival pages cover (the engine is accurate well beyond this). */
export const FESTIVAL_YEAR_MIN = 2020;
export const FESTIVAL_YEAR_MAX = 2035;

export function festivalYear(value: string | number): number | null {
  const y = Number(value);
  return Number.isInteger(y) && y >= FESTIVAL_YEAR_MIN && y <= FESTIVAL_YEAR_MAX ? y : null;
}

/** Festival days of one Gregorian year, in date order. A festival can fall twice, or not at all. */
export function festivalDaysOfYear(year: number, lat?: number, lng?: number): CalendarDay[] {
  return teluguCalendarDays(`${year}-01-01`, `${year}-12-31`, lat, lng).filter((d) => d.festivals.length > 0);
}

/** A short, original note on each festival: when it falls and how it is observed. */
export const FESTIVAL_ABOUT: Record<FestivalId, Record<Locale, string>> = {
  UGADI: {
    en: 'The Telugu New Year, on Chaitra Shukla Padyami. Families take an oil bath, prepare Ugadi pachadi with six tastes and listen to Panchanga Sravanam for the year ahead.',
    te: 'తెలుగు నూతన సంవత్సరం — చైత్ర శుద్ధ పాడ్యమి. తలంటు స్నానం, షడ్రుచుల ఉగాది పచ్చడి, పంచాంగ శ్రవణంతో కొత్త సంవత్సరాన్ని ఆహ్వానిస్తారు.',
    hi: 'तेलुगु नववर्ष — चैत्र शुक्ल प्रतिपदा। तेल स्नान, छह स्वादों वाली उगादि पचड़ी और पंचांग श्रवण के साथ नए वर्ष का स्वागत किया जाता है।',
  },
  SRI_RAMA_NAVAMI: {
    en: 'The birth of Sri Rama on Chaitra Shukla Navami. Sita Rama Kalyanam is celebrated in temples and homes, and panakam and vadapappu are shared as prasadam.',
    te: 'చైత్ర శుద్ధ నవమి నాడు శ్రీరాముని జన్మదినం. ఆలయాల్లో, ఇళ్లలో సీతారామ కళ్యాణం జరిపి, పానకం, వడపప్పు ప్రసాదంగా పంచుతారు.',
    hi: 'चैत्र शुक्ल नवमी को श्रीराम का जन्मोत्सव। मंदिरों और घरों में सीता-राम कल्याणम् होता है और पानकम् व भीगी मूंग दाल प्रसाद के रूप में बाँटी जाती है।',
  },
  AKSHAYA_TRITIYA: {
    en: 'Vaishakha Shukla Tritiya. Charity and good deeds on this day are believed to bring lasting (akshaya) merit; Lakshmi pooja and buying gold are traditional.',
    te: 'వైశాఖ శుద్ధ తదియ. ఈ రోజు చేసే దానధర్మాలకు అక్షయ ఫలం లభిస్తుందని విశ్వాసం. లక్ష్మీ పూజ, బంగారం కొనడం ఆనవాయితీ.',
    hi: 'वैशाख शुक्ल तृतीया। इस दिन किए गए दान-पुण्य का फल अक्षय माना जाता है। लक्ष्मी पूजा और सोना खरीदना परंपरागत है।',
  },
  HANUMAN_JAYANTI: {
    en: 'In the Telugu tradition Hanuman Jayanti falls on Vaishakha Bahula Dashami. Devotees offer abhishekam and betel-leaf (tamalapaku) archana and recite the Hanuman Chalisa.',
    te: 'తెలుగు సంప్రదాయంలో వైశాఖ బహుళ దశమి నాడు హనుమాన్ జయంతి. ఆంజనేయ స్వామికి అభిషేకం, తమలపాకుల పూజ చేసి హనుమాన్ చాలీసా పఠిస్తారు.',
    hi: 'तेलुगु परंपरा में हनुमान जयंती वैशाख कृष्ण दशमी को मनाई जाती है। हनुमान जी का अभिषेक, पान के पत्तों से अर्चना और हनुमान चालीसा का पाठ होता है।',
  },
  THOLI_EKADASHI: {
    en: 'Ashadha Shukla Ekadashi, also called Shayana Ekadashi, when Lord Vishnu begins his yogic sleep and Chaturmasya starts. Devotees fast and take pelala pindi as prasadam.',
    te: 'ఆషాఢ శుద్ధ ఏకాదశి — శయన ఏకాదశి. శ్రీమహావిష్ణువు యోగనిద్రలోకి వెళ్ళే రోజు, చాతుర్మాస్యం మొదలవుతుంది. ఉపవాసం ఉండి పేలాల పిండి ప్రసాదంగా తీసుకుంటారు.',
    hi: 'आषाढ़ शुक्ल एकादशी, जिसे देवशयनी एकादशी कहते हैं। इस दिन भगवान विष्णु योगनिद्रा में जाते हैं और चातुर्मास आरंभ होता है। भक्त उपवास रखते हैं।',
  },
  GURU_PURNIMA: {
    en: 'Ashadha Purnima, also called Vyasa Purnima, honours Veda Vyasa and one’s own teachers. Disciples perform guru pooja and seek their blessings.',
    te: 'ఆషాఢ పౌర్ణమి — వ్యాస పౌర్ణమి. వేదవ్యాసులను, తమ గురువులను పూజించి ఆశీస్సులు పొందే రోజు.',
    hi: 'आषाढ़ पूर्णिमा, जिसे व्यास पूर्णिमा भी कहते हैं। इस दिन वेदव्यास और अपने गुरुओं का पूजन कर आशीर्वाद लिया जाता है।',
  },
  NAGULA_PANCHAMI: {
    en: 'Shravana Shukla Panchami. Serpent deities are worshipped and milk is offered at anthills (putta) for the family’s well-being.',
    te: 'శ్రావణ శుద్ధ పంచమి. నాగదేవతలను పూజించి, పుట్టలో పాలు పోసి కుటుంబ క్షేమాన్ని కోరుకుంటారు.',
    hi: 'श्रावण शुक्ल पंचमी। नाग देवताओं की पूजा होती है और परिवार की कुशलता के लिए बांबी में दूध अर्पित किया जाता है।',
  },
  VARALAKSHMI_VRATAM: {
    en: 'Kept by married women on the Friday before Shravana Purnima. Goddess Varalakshmi is invoked in a kalasham and worshipped, and the sacred thoram is tied for prosperity.',
    te: 'శ్రావణ పౌర్ణమికి ముందు వచ్చే శుక్రవారం ముత్తైదువులు చేసే వ్రతం. కలశంలో వరలక్ష్మీ దేవిని ఆవాహన చేసి పూజించి, తోరం కట్టుకుంటారు.',
    hi: 'श्रावण पूर्णिमा से पहले आने वाले शुक्रवार को सुहागिनें यह व्रत करती हैं। कलश में वरलक्ष्मी देवी का पूजन कर रक्षा सूत्र (तोरम्) बाँधा जाता है।',
  },
  RAKHI_PURNIMA: {
    en: 'Shravana Purnima. Sisters tie rakhi on their brothers’ wrists, and it is also Jandhyala Purnima (Upakarma), when the sacred thread is renewed.',
    te: 'శ్రావణ పౌర్ణమి. అక్కచెల్లెళ్ళు అన్నదమ్ములకు రాఖీ కడతారు. ఇదే రోజు జంధ్యాల పౌర్ణమి — యజ్ఞోపవీతం మార్చుకునే ఉపాకర్మ.',
    hi: 'श्रावण पूर्णिमा। बहनें भाइयों को राखी बाँधती हैं, और इसी दिन उपाकर्म में नया यज्ञोपवीत धारण किया जाता है।',
  },
  KRISHNASHTAMI: {
    en: 'The birth of Sri Krishna at midnight on Shravana Bahula Ashtami. Little footprints are drawn at home, butter and milk sweets are offered, and the uttiyadi pot is broken.',
    te: 'శ్రావణ బహుళ అష్టమి అర్ధరాత్రి శ్రీకృష్ణుని జననం. ఇంట్లో చిన్ని కృష్ణుని పాదాలు వేసి, వెన్న, పాలతో చేసిన నైవేద్యాలు సమర్పిస్తారు. ఉట్టి కొట్టడం సంబరం.',
    hi: 'कृष्ण पक्ष की अष्टमी (अमांत श्रावण, पूर्णिमांत भाद्रपद) की मध्यरात्रि को श्रीकृष्ण का जन्म। घरों में नन्हे पदचिह्न बनते हैं, माखन-मिश्री का भोग लगता है और दही-हांडी फोड़ी जाती है।',
  },
  VINAYAKA_CHAVITHI: {
    en: 'Bhadrapada Shukla Chaturthi, the birth of Lord Ganesha. A clay idol is worshipped with 21 kinds of leaves (patri), the Vrata Katha is read and kudumulu and undrallu are offered.',
    te: 'భాద్రపద శుద్ధ చవితి — వినాయకుని పుట్టినరోజు. మట్టి గణపతిని 21 రకాల పత్రితో పూజించి, వ్రత కథ చదివి, ఉండ్రాళ్ళు, కుడుములు నైవేద్యంగా పెడతారు.',
    hi: 'भाद्रपद शुक्ल चतुर्थी, भगवान गणेश का जन्मोत्सव। मिट्टी की प्रतिमा की 21 प्रकार के पत्तों से पूजा होती है, व्रत कथा पढ़ी जाती है और मोदक का भोग लगाया जाता है।',
  },
  MAHALAYA_AMAVASYA: {
    en: 'The new moon that ends Pitru Paksha. Tarpanam and pinda pradanam are offered for all ancestors, including those whose tithi is not known.',
    te: 'పితృపక్షం చివరి రోజు — భాద్రపద అమావాస్య. తిథి తెలియని వారితో సహా పితృదేవతలందరికీ తర్పణం, పిండప్రదానం చేస్తారు.',
    hi: 'पितृ पक्ष का अंतिम दिन — सर्वपितृ अमावस्या। जिनकी तिथि ज्ञात न हो, उन सहित सभी पितरों के लिए तर्पण और पिंडदान किया जाता है।',
  },
  DURGASHTAMI: {
    en: 'Ashvayuja Shukla Ashtami, the eighth day of Devi Navaratri. Goddess Durga is worshipped, and many families perform Chandi homam and kumari pooja.',
    te: 'ఆశ్వయుజ శుద్ధ అష్టమి — దేవీ నవరాత్రుల్లో ఎనిమిదవ రోజు. దుర్గాదేవి పూజ, చండీ హోమం, కుమారీ పూజ చేస్తారు.',
    hi: 'आश्विन शुक्ल अष्टमी, देवी नवरात्रि का आठवाँ दिन। माँ दुर्गा की पूजा, चंडी होम और कन्या पूजन किया जाता है।',
  },
  MAHANAVAMI: {
    en: 'Ashvayuja Shukla Navami, the ninth day of Navaratri. The Goddess is worshipped as Siddhidatri and Ayudha Pooja is done for tools, books and vehicles.',
    te: 'ఆశ్వయుజ శుద్ధ నవమి — నవరాత్రుల తొమ్మిదవ రోజు. అమ్మవారిని పూజించి, పనిముట్లు, పుస్తకాలు, వాహనాలకు ఆయుధ పూజ చేస్తారు.',
    hi: 'आश्विन शुक्ल नवमी, नवरात्रि का नौवाँ दिन। माँ सिद्धिदात्री की पूजा होती है और औज़ारों, पुस्तकों व वाहनों की आयुध पूजा की जाती है।',
  },
  VIJAYADASHAMI: {
    en: 'Ashvayuja Shukla Dashami celebrates the victory of good over evil. The shami (jammi) tree is worshipped, its leaves are shared as gold, and it is a favoured day for new beginnings.',
    te: 'ఆశ్వయుజ శుద్ధ దశమి — దసరా, చెడుపై మంచి సాధించిన విజయం. జమ్మి చెట్టుకు పూజ చేసి జమ్మి ఆకును బంగారంగా పంచుకుంటారు. కొత్త పనులు ప్రారంభించడానికి శుభదినం.',
    hi: 'आश्विन शुक्ल दशमी (दशहरा) बुराई पर अच्छाई की विजय का पर्व है। शमी वृक्ष की पूजा होती है और नए कार्य आरंभ करने के लिए यह शुभ दिन माना जाता है।',
  },
  NARAKA_CHATURDASHI: {
    en: 'Ashvayuja Bahula Chaturdashi, when Sri Krishna and Satyabhama defeated Narakasura. Families take an oil bath before sunrise and light lamps.',
    te: 'ఆశ్వయుజ బహుళ చతుర్దశి — సత్యభామా సమేతుడైన శ్రీకృష్ణుడు నరకాసురుని సంహరించిన రోజు. సూర్యోదయానికి ముందే తలంటు స్నానం చేసి దీపాలు వెలిగిస్తారు.',
    hi: 'कृष्ण चतुर्दशी, जब श्रीकृष्ण और सत्यभामा ने नरकासुर का वध किया। सूर्योदय से पहले तेल स्नान कर दीप जलाए जाते हैं।',
  },
  DEEPAVALI: {
    en: 'The festival of lights on Ashvayuja Amavasya. Lakshmi pooja is performed in the evening, homes glow with diyas, and many families observe Kedareswara Vratam.',
    te: 'ఆశ్వయుజ అమావాస్య నాడు దీపాల పండుగ. సాయంత్రం లక్ష్మీ పూజ చేసి ఇంటినిండా దీపాలు వెలిగిస్తారు. చాలా కుటుంబాలు కేదారేశ్వర వ్రతం ఆచరిస్తారు.',
    hi: 'अमावस्या को दीपों का पर्व। संध्या में लक्ष्मी पूजन होता है, घर दीयों से जगमगाते हैं और कई परिवार केदारेश्वर व्रत रखते हैं।',
  },
  NAGULA_CHAVITHI: {
    en: 'Karthika Shukla Chaturthi. Devotees fast, worship the Naga devata and pour milk into anthills, praying for the health of their children.',
    te: 'కార్తీక శుద్ధ చవితి. ఉపవాసం ఉండి నాగదేవతను పూజించి, పుట్టలో పాలు పోసి పిల్లల ఆరోగ్యం కోసం ప్రార్థిస్తారు.',
    hi: 'कार्तिक शुक्ल चतुर्थी। भक्त उपवास रखकर नाग देवता की पूजा करते हैं और संतान के स्वास्थ्य के लिए बांबी में दूध अर्पित करते हैं।',
  },
  KSHEERABDI_DWADASHI: {
    en: 'Karthika Shukla Dwadashi. An amla (usiri) branch is placed by the tulasi plant and Tulasi Kalyanam is performed with Lord Vishnu, with lamps all around.',
    te: 'కార్తీక శుద్ధ ద్వాదశి. తులసి కోట వద్ద ఉసిరి కొమ్మ ఉంచి శ్రీమహావిష్ణువుతో తులసి కళ్యాణం జరిపి దీపాలు వెలిగిస్తారు.',
    hi: 'कार्तिक शुक्ल द्वादशी। तुलसी के पास आंवले की डाली रखकर भगवान विष्णु और तुलसी का विवाह किया जाता है और दीप जलाए जाते हैं।',
  },
  KARTHIKA_PURNIMA: {
    en: 'The full moon of Karthika, dear to Lord Shiva. Devotees light a lamp of 365 wicks, float lamps on rivers and perform Rudrabhishekam and Satyanarayana Vratam.',
    te: 'శివునికి ప్రీతికరమైన కార్తీక పౌర్ణమి. 365 వత్తులతో దీపం వెలిగించి, నదుల్లో దీపాలు వదిలి, రుద్రాభిషేకం, సత్యనారాయణ వ్రతం చేస్తారు.',
    hi: 'भगवान शिव को प्रिय कार्तिक पूर्णिमा। भक्त 365 बत्तियों वाला दीपक जलाते हैं, नदियों में दीपदान करते हैं और रुद्राभिषेक व सत्यनारायण व्रत करते हैं।',
  },
  SUBRAHMANYA_SHASHTHI: {
    en: 'Margashira Shukla Shashthi, dear to Lord Subrahmanya (Kartikeya). Devotees fast and offer abhishekam to Subrahmanya Swamy.',
    te: 'మార్గశిర శుద్ధ షష్ఠి — సుబ్రహ్మణ్య స్వామికి ప్రీతికరమైన రోజు. ఉపవాసం ఉండి స్వామికి అభిషేకం చేస్తారు.',
    hi: 'मार्गशीर्ष शुक्ल षष्ठी, भगवान सुब्रह्मण्य (कार्तिकेय) को समर्पित। भक्त उपवास रखकर स्वामी का अभिषेक करते हैं।',
  },
  VAIKUNTHA_EKADASHI: {
    en: 'Also called Mukkoti Ekadashi. On this Ekadashi of Dhanurmasa the northern gate (Uttara Dwaram) of Vishnu temples opens, and devotees fast and take darshan through it.',
    te: 'ముక్కోటి ఏకాదశి. ధనుర్మాసంలో వచ్చే ఈ ఏకాదశి నాడు వైష్ణవ ఆలయాల్లో ఉత్తర ద్వార దర్శనం ఉంటుంది. భక్తులు ఉపవాసం ఉంటారు.',
    hi: 'इसे मुक्कोटि एकादशी भी कहते हैं। धनुर्मास की इस एकादशी पर विष्णु मंदिरों का उत्तर द्वार (वैकुंठ द्वार) खुलता है और भक्त उपवास रखकर दर्शन करते हैं।',
  },
  BHOGI: {
    en: 'The first day of Sankranti. Old things go into the early-morning Bhogi bonfire, and in the evening children are showered with bhogi pallu (regi fruits).',
    te: 'సంక్రాంతి మొదటి రోజు. తెల్లవారుజామున భోగి మంటలు వేసి, సాయంత్రం పిల్లలకు భోగి పళ్ళు పోస్తారు.',
    hi: 'संक्रांति का पहला दिन। भोर में भोगी की अग्नि में पुरानी वस्तुएँ जलाई जाती हैं और शाम को बच्चों पर भोगी पल्लु (बेर) बरसाए जाते हैं।',
  },
  MAKARA_SANKRANTI: {
    en: 'The Sun enters Makara rashi and Uttarayana begins. Homes are decorated with muggulu and gobbemmalu, new-rice pongali is cooked, kites fill the sky and ancestors receive tarpanam.',
    te: 'సూర్యుడు మకర రాశిలోకి ప్రవేశించి ఉత్తరాయణం మొదలయ్యే రోజు. ముగ్గులు, గొబ్బెమ్మలు, కొత్త బియ్యంతో పొంగలి, గాలిపటాలు; పితృదేవతలకు తర్పణం.',
    hi: 'सूर्य मकर राशि में प्रवेश करते हैं और उत्तरायण आरंभ होता है। घरों में रंगोली बनती है, नए चावल का पोंगल बनता है, पतंगें उड़ती हैं और पितरों को तर्पण दिया जाता है।',
  },
  KANUMA: {
    en: 'The day after Sankranti, dedicated to cattle. Cows and bullocks are bathed, decorated and worshipped in thanks for the harvest.',
    te: 'సంక్రాంతి మరుసటి రోజు పశువుల పండుగ. పంటకు సహాయపడిన ఆవులు, ఎద్దులకు స్నానం చేయించి, అలంకరించి పూజిస్తారు.',
    hi: 'संक्रांति के अगले दिन पशुओं का पर्व। फ़सल में साथ देने वाली गायों और बैलों को नहलाकर, सजाकर उनकी पूजा की जाती है।',
  },
  VASANTA_PANCHAMI: {
    en: 'Magha Shukla Panchami (Sri Panchami), the birthday of Goddess Saraswati. It is the most popular day for Aksharabhyasam, a child’s first lesson in letters.',
    te: 'మాఘ శుద్ధ పంచమి — శ్రీ పంచమి, సరస్వతీ దేవి జన్మదినం. పిల్లలకు అక్షరాభ్యాసం చేయించడానికి అత్యంత శుభదినం.',
    hi: 'माघ शुक्ल पंचमी, देवी सरस्वती का प्राकट्य दिवस। बच्चों के अक्षराभ्यास (विद्यारंभ) के लिए यह सबसे शुभ दिन माना जाता है।',
  },
  RATHA_SAPTAMI: {
    en: 'Magha Shukla Saptami, Surya Jayanti. Devotees bathe with seven arka (jilledu) leaves on the head and offer paramannam to the Sun on chikkudu leaves.',
    te: 'మాఘ శుద్ధ సప్తమి — సూర్య జయంతి. తలపై ఏడు జిల్లేడు ఆకులు పెట్టుకుని స్నానం చేసి, చిక్కుడు ఆకులపై పరమాన్నం సూర్యునికి నివేదిస్తారు.',
    hi: 'माघ शुक्ल सप्तमी, सूर्य जयंती। भक्त सिर पर सात आक (अर्क) के पत्ते रखकर स्नान करते हैं और सूर्य देव को खीर का भोग लगाते हैं।',
  },
  MAHA_SHIVARATRI: {
    en: 'Magha Bahula Chaturdashi, the great night of Lord Shiva. Devotees fast, keep vigil (jagarana) through the night and offer abhishekam in each of its four praharas.',
    te: 'మాఘ బహుళ చతుర్దశి — మహా శివరాత్రి. ఉపవాసం, జాగరణ చేసి రాత్రి నాలుగు జాముల్లో శివునికి అభిషేకం చేస్తారు.',
    hi: 'कृष्ण चतुर्दशी (अमांत माघ, पूर्णिमांत फाल्गुन), भगवान शिव की महारात्रि। भक्त उपवास और रात्रि जागरण करते हैं तथा चारों प्रहर में अभिषेक करते हैं।',
  },
  HOLI: {
    en: 'Phalguna Purnima, the festival of colours. The Kamuni (Holika) bonfire recalls Prahlada’s devotion, and people celebrate with colours.',
    te: 'ఫాల్గుణ పౌర్ణమి — రంగుల పండుగ. కాముని దహనం చేసి, ప్రహ్లాదుని భక్తిని స్మరించుకుంటూ రంగులు చల్లుకుంటారు.',
    hi: 'फाल्गुन पूर्णिमा, रंगों का पर्व। होलिका दहन से प्रह्लाद की भक्ति का स्मरण किया जाता है और रंगों के साथ उत्सव मनाया जाता है।',
  },
};
