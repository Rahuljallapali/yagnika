/**
 * Translations of shared domain labels (statuses, payment purposes, errors, muhurat reasons).
 * English originals live next to their definitions (booking.ts, cart.ts, muhurat.ts); these
 * tables add Telugu and Hindi. Use the `*_I18N[locale]` tables or the helper functions.
 */
import {
  BOOKING_STATUS_META,
  PAYMENT_PURPOSE_LABEL,
  PAYMENT_STATUS_LABEL,
  RPC_ERROR_MESSAGES,
  SAMAGRI_OPTION_LABEL,
  VERIFICATION_LABEL,
} from './booking';
import { SAMAGRI_ORDER_STATUS_META } from './cart';
import type { Locale } from './i18n';
import type { MuhuratQuality, MuhuratReason } from './muhurat';
import type { BookingPaymentStatus, BookingStatus, PaymentPurpose, SamagriOption, SamagriOrderStatus, VerificationStatus } from './types';

type StatusMeta = (typeof BOOKING_STATUS_META)[BookingStatus];

export const BOOKING_STATUS_META_I18N: Record<Locale, Record<BookingStatus, StatusMeta>> = {
  en: BOOKING_STATUS_META,
  te: {
    PENDING: { label: 'పండితుని కోసం వెతుకుతున్నాం', devoteeHint: 'మీ దగ్గరలోని ధృవీకరించిన పండితుని ఎంపిక చేస్తున్నాం.', priestHint: 'అంగీకారం కోసం వేచి ఉంది.', tone: 'waiting' },
    ACCEPTED: { label: 'పండితులు నిర్ధారించారు', devoteeHint: 'పండితులు అంగీకరించారు. రాక OTP సిద్ధంగా ఉంచుకోండి.', priestHint: 'ముహూర్త వివరాలు సమన్వయం చేసి, ఆ రోజు ప్రయాణం ప్రారంభించండి.', tone: 'active' },
    PRIEST_EN_ROUTE: { label: 'పండితులు బయలుదేరారు', devoteeHint: 'పండితులు వచ్చినప్పుడే 4-అంకెల OTP చెప్పండి.', priestHint: 'చేరుకున్నాక భక్తుని నుండి 4-అంకెల OTP అడగండి.', tone: 'active' },
    IN_PROGRESS: { label: 'పూజ జరుగుతోంది', devoteeHint: 'పవిత్ర కార్యక్రమం జరుగుతోంది.', priestHint: 'పూజ, హారతి పూర్తయ్యాక పూర్తి అని గుర్తించండి.', tone: 'live' },
    COMPLETED: { label: 'పూజ పూర్తయింది', devoteeHint: 'శుభాశీస్సులు. పండితునికి రేటింగ్ ఇచ్చి దక్షిణ సమర్పించండి.', priestHint: 'పూర్తయింది. దక్షిణ మీ ఆదాయంలో చేరుతుంది.', tone: 'done' },
    CANCELLED: { label: 'రద్దు చేయబడింది', devoteeHint: 'ఈ బుకింగ్ రద్దు చేయబడింది.', priestHint: 'ఈ బుకింగ్ రద్దు చేయబడింది.', tone: 'cancelled' },
  },
  hi: {
    PENDING: { label: 'पंडित जी की खोज जारी', devoteeHint: 'हम आपके पास के सत्यापित पंडित जी को चुन रहे हैं।', priestHint: 'स्वीकृति की प्रतीक्षा है।', tone: 'waiting' },
    ACCEPTED: { label: 'पंडित जी पुष्ट', devoteeHint: 'पंडित जी ने स्वीकार कर लिया है। आगमन OTP तैयार रखें।', priestHint: 'मुहूर्त का विवरण तय करें और उस दिन यात्रा शुरू करें।', tone: 'active' },
    PRIEST_EN_ROUTE: { label: 'पंडित जी रास्ते में हैं', devoteeHint: 'पंडित जी के पहुँचने पर ही 4 अंकों का OTP बताएँ।', priestHint: 'पहुँचने पर भक्त से 4 अंकों का OTP माँगें।', tone: 'active' },
    IN_PROGRESS: { label: 'पूजा चल रही है', devoteeHint: 'पवित्र अनुष्ठान चल रहा है।', priestHint: 'पूजा और आरती पूर्ण होने पर पूर्ण चिह्नित करें।', tone: 'live' },
    COMPLETED: { label: 'पूजा सम्पन्न', devoteeHint: 'आप पर आशीर्वाद बना रहे। पंडित जी को रेटिंग दें और दक्षिणा अर्पित करें।', priestHint: 'सम्पन्न। दक्षिणा आपकी आय में जुड़ जाएगी।', tone: 'done' },
    CANCELLED: { label: 'रद्द', devoteeHint: 'यह बुकिंग रद्द कर दी गई है।', priestHint: 'यह बुकिंग रद्द कर दी गई है।', tone: 'cancelled' },
  },
};

export const PAYMENT_STATUS_LABEL_I18N: Record<Locale, Record<BookingPaymentStatus, string>> = {
  en: PAYMENT_STATUS_LABEL,
  te: { UNPAID: 'చెల్లించలేదు', ADVANCE_PAID: 'అడ్వాన్స్ చెల్లించారు', PAID: 'పూర్తిగా చెల్లించారు' },
  hi: { UNPAID: 'भुगतान बाकी', ADVANCE_PAID: 'अग्रिम भुगतान हुआ', PAID: 'पूर्ण भुगतान' },
};

export const PAYMENT_PURPOSE_LABEL_I18N: Record<Locale, Record<PaymentPurpose, string>> = {
  en: PAYMENT_PURPOSE_LABEL,
  te: { PRIEST_ONBOARDING: 'పండితుల నమోదు రుసుము', BOOKING_ADVANCE: 'బుకింగ్ అడ్వాన్స్', BOOKING_BALANCE: 'బుకింగ్ బాకీ', DAKSHINA_TIP: 'దక్షిణ', SAMAGRI_ORDER: 'సామగ్రి ఆర్డర్' },
  hi: { PRIEST_ONBOARDING: 'पंडित पंजीकरण शुल्क', BOOKING_ADVANCE: 'बुकिंग अग्रिम', BOOKING_BALANCE: 'बुकिंग शेष राशि', DAKSHINA_TIP: 'दक्षिणा', SAMAGRI_ORDER: 'सामग्री ऑर्डर' },
};

export const SAMAGRI_OPTION_LABEL_I18N: Record<Locale, Record<SamagriOption, string>> = {
  en: SAMAGRI_OPTION_LABEL,
  te: { SELF: 'భక్తులే సామగ్రి ఏర్పాటు చేస్తారు', KIT: 'పండితులు సామగ్రి కిట్ తెస్తారు' },
  hi: { SELF: 'भक्त स्वयं सामग्री की व्यवस्था करेंगे', KIT: 'पंडित जी सामग्री किट लाएँगे' },
};

export const VERIFICATION_LABEL_I18N: Record<Locale, Record<VerificationStatus, string>> = {
  en: VERIFICATION_LABEL,
  te: { PENDING: 'పరిశీలనలో ఉంది', APPROVED: 'ధృవీకరించబడింది', REJECTED: 'తిరస్కరించబడింది', SUSPENDED: 'నిలిపివేయబడింది' },
  hi: { PENDING: 'समीक्षा में', APPROVED: 'सत्यापित', REJECTED: 'अस्वीकृत', SUSPENDED: 'निलंबित' },
};

export const SAMAGRI_ORDER_STATUS_META_I18N: Record<Locale, Record<SamagriOrderStatus, { label: string; hint: string }>> = {
  en: SAMAGRI_ORDER_STATUS_META,
  te: {
    PENDING_PAYMENT: { label: 'చెల్లింపు కోసం వేచి ఉంది', hint: 'ఆర్డర్ ఇవ్వడానికి చెల్లింపు పూర్తి చేయండి.' },
    PLACED: { label: 'ఆర్డర్ ఇవ్వబడింది', hint: 'మీ సామగ్రి సిద్ధం చేస్తున్నాం.' },
    PACKED: { label: 'ప్యాక్ చేయబడింది', hint: 'మీ సామగ్రి ప్యాక్ చేసి పంపడానికి సిద్ధంగా ఉంది.' },
    OUT_FOR_DELIVERY: { label: 'డెలివరీకి బయలుదేరింది', hint: 'మీ సామగ్రి దారిలో ఉంది.' },
    DELIVERED: { label: 'అందజేయబడింది', hint: 'అందజేయబడింది. మీ పూజ శుభప్రదం కావాలి.' },
    CANCELLED: { label: 'రద్దు చేయబడింది', hint: 'ఈ ఆర్డర్ రద్దు చేయబడింది.' },
  },
  hi: {
    PENDING_PAYMENT: { label: 'भुगतान की प्रतीक्षा', hint: 'ऑर्डर देने के लिए भुगतान पूरा करें।' },
    PLACED: { label: 'ऑर्डर हो गया', hint: 'हम आपकी सामग्री तैयार कर रहे हैं।' },
    PACKED: { label: 'पैक हो गया', hint: 'आपकी सामग्री पैक होकर भेजने के लिए तैयार है।' },
    OUT_FOR_DELIVERY: { label: 'डिलीवरी के लिए निकला', hint: 'आपकी सामग्री रास्ते में है।' },
    DELIVERED: { label: 'पहुँचा दिया गया', hint: 'पहुँचा दिया गया। आपकी पूजा मंगलमय हो।' },
    CANCELLED: { label: 'रद्द', hint: 'यह ऑर्डर रद्द कर दिया गया है।' },
  },
};

export const MUHURAT_REASON_LABELS: Record<Locale, Record<MuhuratReason, string>> = {
  en: { SHUBHA: 'Shubha samay', RAHU: 'Rahu Kaal', YAMAGANDA: 'Yamaganda kaal', GULIKA: 'Gulika kaal', ABHIJIT: 'Includes Abhijit Muhurat', BRAHMA: 'Near Brahma Muhurat', BEFORE_RAHU: 'Begins before Rahu Kaal' },
  te: { SHUBHA: 'శుభ సమయం', RAHU: 'రాహుకాలం', YAMAGANDA: 'యమగండం', GULIKA: 'గుళిక కాలం', ABHIJIT: 'అభిజిత్ ముహూర్తం కలిసి ఉంది', BRAHMA: 'బ్రహ్మ ముహూర్తానికి సమీపం', BEFORE_RAHU: 'రాహుకాలానికి ముందు ప్రారంభం' },
  hi: { SHUBHA: 'शुभ समय', RAHU: 'राहु काल', YAMAGANDA: 'यमगण्ड काल', GULIKA: 'गुलिक काल', ABHIJIT: 'अभिजित मुहूर्त सहित', BRAHMA: 'ब्रह्म मुहूर्त के निकट', BEFORE_RAHU: 'राहु काल से पहले आरम्भ' },
};

export const MUHURAT_QUALITY_LABELS: Record<Locale, Record<MuhuratQuality, string>> = {
  en: { AUSPICIOUS: 'Auspicious', GOOD: 'Good', AVOID: 'Avoid' },
  te: { AUSPICIOUS: 'శుభప్రదం', GOOD: 'మంచిది', AVOID: 'వద్దు' },
  hi: { AUSPICIOUS: 'शुभ', GOOD: 'अच्छा', AVOID: 'वर्जित' },
};

/** Panchang period names used next to times in widgets. */
export const PANCHANG_LABELS: Record<Locale, Record<'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'vara' | 'paksha' | 'sunrise' | 'sunset' | 'rahuKaal' | 'yamaganda' | 'gulika' | 'abhijit' | 'brahma' | 'moonRashi' | 'sunRashi' | 'until' | 'panchangam', string>> = {
  en: { tithi: 'Tithi', nakshatra: 'Nakshatra', yoga: 'Yoga', karana: 'Karana', vara: 'Vaaram', paksha: 'Paksha', sunrise: 'Sunrise', sunset: 'Sunset', rahuKaal: 'Rahu Kaal', yamaganda: 'Yamaganda', gulika: 'Gulika Kaal', abhijit: 'Abhijit Muhurat', brahma: 'Brahma Muhurat', moonRashi: 'Moon Rashi', sunRashi: 'Sun Rashi', until: 'until', panchangam: 'Panchangam' },
  te: { tithi: 'తిథి', nakshatra: 'నక్షత్రం', yoga: 'యోగం', karana: 'కరణం', vara: 'వారం', paksha: 'పక్షం', sunrise: 'సూర్యోదయం', sunset: 'సూర్యాస్తమయం', rahuKaal: 'రాహుకాలం', yamaganda: 'యమగండం', gulika: 'గుళిక కాలం', abhijit: 'అభిజిత్ ముహూర్తం', brahma: 'బ్రహ్మ ముహూర్తం', moonRashi: 'చంద్ర రాశి', sunRashi: 'సూర్య రాశి', until: 'వరకు', panchangam: 'పంచాంగం' },
  hi: { tithi: 'तिथि', nakshatra: 'नक्षत्र', yoga: 'योग', karana: 'करण', vara: 'वार', paksha: 'पक्ष', sunrise: 'सूर्योदय', sunset: 'सूर्यास्त', rahuKaal: 'राहु काल', yamaganda: 'यमगण्ड', gulika: 'गुलिक काल', abhijit: 'अभिजित मुहूर्त', brahma: 'ब्रह्म मुहूर्त', moonRashi: 'चंद्र राशि', sunRashi: 'सूर्य राशि', until: 'तक', panchangam: 'पंचांग' },
};

const RPC_ERROR_MESSAGES_TE: Record<string, string> = {
  NOT_AUTHENTICATED: 'కొనసాగడానికి దయచేసి సైన్ ఇన్ చేయండి.',
  ROLE_ALREADY_SET: 'మీ ఖాతా రకం ఇప్పటికే నిర్ణయించబడింది.',
  OPEN_BOOKINGS: 'మీ పూజ బుకింగ్ ఇంకా కొనసాగుతోంది. దాన్ని రద్దు చేయండి లేదా పూర్తయ్యే వరకు ఆగండి, తర్వాత పండితులుగా మారండి.',
  OPEN_ORDERS: 'మీ సామగ్రి ఆర్డర్ ఇంకా కొనసాగుతోంది. దాన్ని రద్దు చేయండి లేదా డెలివరీ అయ్యే వరకు ఆగండి, తర్వాత పండితులుగా మారండి.',
  INVALID_ROLE: 'దయచేసి భక్తులు లేదా పండితులు ఎంచుకోండి.',
  NOT_A_PRIEST: 'ఈ సౌకర్యం పండితులకు మాత్రమే.',
  NOT_A_DEVOTEE: 'భక్తుల ఖాతాలు మాత్రమే పూజలు బుక్ చేయగలవు.',
  PRIEST_NOT_ACTIVE: 'మీ పండిత ఖాతా ఇంకా యాక్టివ్ కాలేదు. చెల్లింపు, ధృవీకరణ పూర్తి చేయండి.',
  PRIEST_PROFILE_MISSING: 'దయచేసి ముందుగా మీ పండిత ప్రొఫైల్ పూర్తి చేయండి.',
  FAMILY_DATES_FULL: 'గరిష్ఠంగా 50 కుటుంబ తేదీలు దాచుకోవచ్చు. మరొకటి చేర్చడానికి ఒకదాన్ని తీసివేయండి.',
  GALLERY_FULL: 'గరిష్ఠంగా 6 ఫోటోలు చూపించవచ్చు. మరొకటి చేర్చడానికి ఒకదాన్ని తీసివేయండి.',
  INVALID_PHOTO: 'ఆ ఫోటో సేవ్ కాలేదు. దయచేసి మళ్ళీ అప్‌లోడ్ చేయండి.',
  PRIEST_NOT_FOUND: 'ఈ పండితులు కనబడలేదు.',
  POOJA_NOT_FOUND: 'ఈ పూజ ప్రస్తుతం అందుబాటులో లేదు.',
  INVALID_SCHEDULE: 'కనీసం 2 గంటల తర్వాతి ముహూర్తం ఎంచుకోండి.',
  INVALID_PHONE: 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.',
  INVALID_PINCODE: 'సరైన 6 అంకెల పిన్‌కోడ్ ఇవ్వండి.',
  INVALID_ADDRESS: 'పూర్తి చిరునామా ఇవ్వండి.',
  PRIEST_UNAVAILABLE: 'ఈ పండితులు మీ ప్రాంతానికి అందుబాటులో లేరు. ఆటో-అసైన్ ప్రయత్నించండి.',
  INVALID_SANKALPAM: 'సంకల్పం వివరాలు సరిచూడండి (గరిష్ఠంగా 15 మంది).',
  FULL_ADMIN_ONLY: 'దీన్ని పూర్తి అడ్మిన్ మాత్రమే చేయగలరు.',
  LAST_FULL_ADMIN: 'యజ్ఞికకు కనీసం ఒక పూర్తి అడ్మిన్ ఉండాలి. ముందు మరొకరికి పూర్తి యాక్సెస్ ఇవ్వండి.',
  PRIEST_ON_LEAVE: 'ఈ పండితుడు ఆ రోజు అందుబాటులో లేరు. మరో తేదీ లేదా మరో పండితుడిని ఎంచుకోండి.',
  ON_LEAVE: 'మీరు ఈ రోజును సెలవుగా గుర్తించారు. ఈ బుకింగ్ అంగీకరించాలంటే సెలవు తొలగించండి.',
  LEAVE_HAS_BOOKINGS: 'ఈ రోజుల్లో ఒకదానిలో మీరు అంగీకరించిన బుకింగ్ ఉంది. ముందు దాన్ని వదులుకోండి, లేదా సపోర్ట్‌ను సంప్రదించండి.',
  INVALID_DATES: 'తేదీలు సరిచూడండి: ఈరోజు నుండి, ఒకసారి గరిష్ఠంగా 90 రోజులు.',
  NOT_FOUND: 'కనబడలేదు. రిఫ్రెష్ చేసి మళ్లీ ప్రయత్నించండి.',
  RESCHEDULE_LIMIT: 'మీరు ఇప్పటికే ఒకసారి సమయం మార్చారు. మళ్లీ మార్చాలంటే సపోర్ట్‌ను సంప్రదించండి.',
  RESCHEDULE_TOO_LATE: 'పూజకు 24 గంటల కంటే తక్కువ సమయం ఉంది, కాబట్టి యాప్‌లో సమయం మార్చలేరు. సపోర్ట్‌ను సంప్రదించండి.',
  RELEASE_TOO_LATE: 'పూజకు 24 గంటల కంటే తక్కువ సమయం ఉంది. ఈ పనిని వదులుకోవడానికి యజ్ఞిక సపోర్ట్‌ను సంప్రదించండి.',
  NO_PANDIT_NEARBY: 'ఈ చిరునామాకు ఈ పూజ కోసం ఇంకా పండితులు అందుబాటులో లేరు, కాబట్టి బుక్ చేయలేదు, ఎలాంటి చెల్లింపు తీసుకోలేదు. “నాకు తెలపండి” నొక్కితే, అందుబాటులోకి వచ్చినప్పుడు తెలియజేస్తాం.',
  TOO_EARLY: 'పూజ ప్రారంభ సమయం నుండి 30 నిమిషాల తర్వాత దీని గురించి మాకు తెలపవచ్చు.',
  TOO_LATE: 'పూజ జరిగి చాలా రోజులైంది. దయచేసి సపోర్ట్‌ను సంప్రదించండి.',
  ALREADY_REPORTED: 'మీరు ఇప్పటికే దీని గురించి తెలిపారు. మా బృందం పరిశీలిస్తోంది.',
  BOOKING_NOT_FOUND: 'బుకింగ్ కనబడలేదు.',
  BOOKING_NOT_AVAILABLE: 'ఈ లీడ్ ఇప్పటికే తీసుకోబడింది లేదా అందుబాటులో లేదు.',
  SCHEDULE_CONFLICT: 'ఈ సమయంలో మీకు ఇప్పటికే మరో బుకింగ్ ఉంది.',
  INVALID_STATUS: 'ప్రస్తుత దశలో ఈ చర్య అనుమతించబడదు.',
  INVALID_OTP: 'OTP తప్పు. భక్తులను మళ్లీ అడగండి.',
  OTP_LOCKED: 'చాలా సార్లు తప్పు ప్రయత్నాలు. కొత్త OTP సృష్టించమని భక్తులను అడగండి.',
  OTP_MISSING: 'ఈ బుకింగ్‌కు రాక OTP లేదు. కొత్తది సృష్టించమని భక్తులను అడగండి.',
  CONTACT_LOCKED: 'పండితులు బుకింగ్ అంగీకరించిన తర్వాతే సంప్రదింపు వివరాలు కనిపిస్తాయి.',
  ALREADY_REVIEWED: 'ఈ పూజకు మీరు ఇప్పటికే సమీక్ష ఇచ్చారు.',
  INVALID_RATING: 'రేటింగ్ 1 నుండి 5 మధ్య ఉండాలి.',
  FORBIDDEN: 'ఈ చర్యకు మీకు అనుమతి లేదు.',
  INVALID_RADIUS: 'సేవా పరిధి 1 నుండి 200 కి.మీ. మధ్య ఉండాలి.',
  INVALID_LOCATION: 'సరైన స్థానాన్ని ఎంచుకోండి.',
  EMPTY_CART: 'కనీసం ఒక సామగ్రి వస్తువును ఎంచుకోండి.',
  INVALID_CART: 'మీ కార్ట్ చదవలేకపోయాం. వస్తువులను పరిశీలించి మళ్లీ ప్రయత్నించండి.',
  ITEM_UNAVAILABLE: 'మీ కార్ట్‌లోని కొన్ని వస్తువులు ఇప్పుడు అందుబాటులో లేవు. దయచేసి కార్ట్ పరిశీలించండి.',
  ORDER_NOT_FOUND: 'ఆర్డర్ కనబడలేదు.',
  OUT_OF_STOCK: 'మీరు ఎంచుకున్న పరిమాణంలో కొన్ని వస్తువులు స్టాక్‌లో లేవు. పరిమాణం తగ్గించండి లేదా వాటిని తీసివేయండి.',
  ACCOUNT_BLOCKED: 'ఈ ఖాతా నిలిపివేయబడింది. దయచేసి యజ్ఞిక సహాయ బృందాన్ని సంప్రదించండి.',
  CANNOT_MODIFY_SELF: 'మీ స్వంత ఖాతాను ఇక్కడ మార్చలేరు.',
  CANNOT_MODIFY_ADMIN: 'అడ్మిన్ ఖాతాలను నిలిపివేయలేరు.',
  USER_NOT_FOUND: 'వినియోగదారు కనబడలేదు.',
  ITEM_NOT_FOUND: 'వస్తువు కనబడలేదు.',
  REVIEW_NOT_FOUND: 'సమీక్ష కనబడలేదు.',
  INVALID_QUANTITY: 'సరైన పరిమాణం ఇవ్వండి.',
  INVALID_PAYOUT: 'సరైన చెల్లింపు మొత్తం ఇవ్వండి.',
  UPI_DISABLED: 'ప్రస్తుతం UPI చెల్లింపు అందుబాటులో లేదు. దయచేసి Razorpay ద్వారా ఆన్‌లైన్‌లో చెల్లించండి.',
  RAZORPAY_DISABLED: 'ప్రస్తుతం కార్డ్ / Razorpay చెల్లింపు అందుబాటులో లేదు. దయచేసి “UPI ద్వారా చెల్లించండి” ఉపయోగించండి.',
  NO_PAYMENT_METHOD: 'ప్రస్తుతం చెల్లింపులు అందుబాటులో లేవు. దయచేసి యజ్ఞిక సహాయాన్ని సంప్రదించండి.',
  INVALID_UTR: 'UPI లావాదేవీ ID (UTR) ఇవ్వండి — సాధారణంగా 12 అంకెలు, చెల్లించిన తర్వాత మీ UPI యాప్‌లో కనిపిస్తుంది.',
  UTR_ALREADY_USED: 'ఈ UPI లావాదేవీ ID ఇప్పటికే సమర్పించబడింది.',
  UPI_ALREADY_SUBMITTED: 'మీ UPI చెల్లింపు ధృవీకరణలో ఉంది. త్వరలో నిర్ధారిస్తాం.',
  SUPPORT_LIMIT: 'సహాయ బృందంతో మీకు ఇప్పటికే 5 సంభాషణలు తెరిచి ఉన్నాయి. వాటిలో ఒకదానిలో కొనసాగించండి.',
  KYC_REQUIRED: 'ఆమోదానికి ముందు పండితులు KYC (మాస్క్ చేసిన ఆధార్, చెల్లింపు ఖాతా) పూర్తి చేయాలి.',
  INVALID_AADHAAR: 'ఆధార్ నంబర్ చివరి 4 అంకెలు మాత్రమే ఇవ్వండి, మాస్క్ చేసిన ఆధార్ అప్‌లోడ్ చేయండి.',
  INVALID_ACCOUNT: 'ఖాతాదారు పేరుతో సరైన బ్యాంక్ ఖాతా నంబర్ (9–18 అంకెలు) ఇవ్వండి.',
  INVALID_IFSC: 'సరైన IFSC కోడ్ ఇవ్వండి (ఉదా. SBIN0001234).',
  INVALID_UPI: 'సరైన UPI ID ఇవ్వండి (ఉదా. name@okaxis).',
  PAYOUT_ACCOUNT_REQUIRED: 'యజ్ఞిక మీకు చెల్లించడానికి బ్యాంక్ ఖాతా లేదా UPI ID జోడించండి.',
  LOCATION_NOT_ALLOWED: 'బుకింగ్‌కు బయలుదేరిన తర్వాతే లైవ్ లొకేషన్ పంచుకోబడుతుంది.',
  PAY_PANDIT_DIRECTLY: 'మిగిలిన దక్షిణను పూజ తర్వాత నేరుగా పండితులకు చెల్లించండి.',  ACCOUNT_DELETE_BLOCKED: 'మీ ఖాతాను ఇంకా తొలగించలేము — ముందుగా పూర్తికాని బుకింగ్‌లు/ఆర్డర్‌లను పూర్తి చేయండి లేదా రద్దు చేయండి.',
  DELETE_FAILED: 'ప్రస్తుతం మీ ఖాతాను తొలగించలేకపోయాం. దయచేసి మళ్లీ ప్రయత్నించండి లేదా సహాయ బృందాన్ని సంప్రదించండి.',
  INVALID_REFUND: 'ఈ రీఫండ్ మొత్తం సరైనది కాదు — చెల్లించవలసిన దానికంటే ఎక్కువ ఉండకూడదు.',
  REFUND_NOT_ONLINE: 'ఈ మొత్తం ఆన్‌లైన్‌లో చెల్లించబడలేదు, కాబట్టి Razorpay ద్వారా రీఫండ్ చేయలేము.',
  REFUND_FAILED: 'రీఫండ్ ప్రాసెస్ కాలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
  POOJA_HAS_BOOKINGS: 'ఈ పూజకు బుకింగ్‌లు ఉన్నందున తొలగించలేము. భక్తులకు కనబడకుండా డీయాక్టివేట్ చేయండి.',
  INVALID_DAKSHINA: 'సరైన దక్షిణ ఇవ్వండి — కొత్త మొత్తం ఇప్పటికే చెల్లించిన దానికంటే తక్కువ ఉండకూడదు.',
  OFFER_NOT_FOUND: 'ఈ ఆఫర్ కోడ్ సరైనది కాదు. దయచేసి సరిచూసి మళ్లీ ప్రయత్నించండి.',
  OFFER_EXPIRED: 'ఈ ఆఫర్ ముగిసింది లేదా ఇంకా ప్రారంభం కాలేదు.',
  OFFER_NOT_APPLICABLE: 'ఈ ఆఫర్ ఈ పూజకు లేదా ఈ వస్తువులకు వర్తించదు.',
  OFFER_MIN_ORDER: 'ఈ ఆఫర్ ఉపయోగించడానికి మీ ఆర్డర్‌కు మరికొంత జోడించండి.',
  OFFER_LIMIT_REACHED: 'ఈ ఆఫర్ పూర్తిగా వినియోగించబడింది.',
  OFFER_ALREADY_USED: 'మీరు ఈ ఆఫర్‌ను ఇప్పటికే ఉపయోగించారు.',
  OFFER_FIRST_ORDER_ONLY: 'ఈ ఆఫర్ మీ మొదటి బుకింగ్ లేదా ఆర్డర్‌కు మాత్రమే.',
  ALREADY_PAID: 'దీనికి ఇప్పటికే చెల్లించారు.',
  INVALID_AMOUNT: '₹11 నుండి ₹50,000 మధ్య దక్షిణ మొత్తం ఇవ్వండి.',
  INVALID_REQUEST: 'అభ్యర్థనలో ఏదో లోపం ఉంది. మళ్లీ ప్రయత్నించండి.',
  PAYMENT_INIT_FAILED: 'చెల్లింపు ప్రారంభించలేకపోయాం. కొద్దిసేపటి తర్వాత ప్రయత్నించండి.',
};

const RPC_ERROR_MESSAGES_HI: Record<string, string> = {
  NOT_AUTHENTICATED: 'आगे बढ़ने के लिए कृपया साइन इन करें।',
  ROLE_ALREADY_SET: 'आपका खाता प्रकार पहले से तय है।',
  OPEN_BOOKINGS: 'आपकी एक पूजा बुकिंग अभी जारी है। उसे रद्द करें या पूरी होने तक प्रतीक्षा करें, फिर पंडित खाते में बदलें।',
  OPEN_ORDERS: 'आपका एक सामग्री ऑर्डर अभी जारी है। उसे रद्द करें या डिलीवर होने तक प्रतीक्षा करें, फिर पंडित खाते में बदलें।',
  INVALID_ROLE: 'कृपया भक्त या पंडित चुनें।',
  NOT_A_PRIEST: 'यह सुविधा केवल पंडितों के लिए है।',
  NOT_A_DEVOTEE: 'केवल भक्त खाते ही पूजा बुक कर सकते हैं।',
  PRIEST_NOT_ACTIVE: 'आपका पंडित खाता अभी सक्रिय नहीं है। भुगतान और सत्यापन पूरा करें।',
  PRIEST_PROFILE_MISSING: 'कृपया पहले अपनी पंडित प्रोफ़ाइल पूरी करें।',
  FAMILY_DATES_FULL: 'अधिकतम 50 पारिवारिक तिथियाँ सहेजी जा सकती हैं। नई जोड़ने के लिए एक हटाएँ।',
  GALLERY_FULL: 'अधिकतम 6 फ़ोटो दिखाई जा सकती हैं। नई जोड़ने के लिए एक हटाएँ।',
  INVALID_PHOTO: 'यह फ़ोटो सहेजी नहीं जा सकी। कृपया फिर से अपलोड करें।',
  PRIEST_NOT_FOUND: 'ये पंडित जी नहीं मिले।',
  POOJA_NOT_FOUND: 'यह पूजा अब उपलब्ध नहीं है।',
  INVALID_SCHEDULE: 'कृपया अभी से कम से कम 2 घंटे बाद का मुहूर्त चुनें।',
  INVALID_PHONE: 'कृपया सही 10 अंकों का मोबाइल नंबर दें।',
  INVALID_PINCODE: 'कृपया सही 6 अंकों का पिनकोड दें।',
  INVALID_ADDRESS: 'कृपया पूरा पता दें।',
  PRIEST_UNAVAILABLE: 'ये पंडित जी आपके क्षेत्र में उपलब्ध नहीं हैं। ऑटो-असाइन आज़माएँ।',
  INVALID_SANKALPAM: 'कृपया संकल्प की जानकारी जाँचें (अधिकतम 15 लोग)।',
  FULL_ADMIN_ONLY: 'यह केवल पूर्ण एडमिन कर सकते हैं।',
  LAST_FULL_ADMIN: 'यज्ञिका में कम से कम एक पूर्ण एडमिन होना चाहिए। पहले किसी और को पूर्ण एक्सेस दें।',
  PRIEST_ON_LEAVE: 'ये पंडित जी उस दिन उपलब्ध नहीं हैं। कोई और तारीख़ या दूसरे पंडित जी चुनें।',
  ON_LEAVE: 'आपने इस दिन छुट्टी चिह्नित की है। यह बुकिंग स्वीकार करने के लिए छुट्टी हटाएँ।',
  LEAVE_HAS_BOOKINGS: 'इनमें से किसी दिन आपकी स्वीकार की हुई बुकिंग है। पहले उसे छोड़ें, या सहायता से संपर्क करें।',
  INVALID_DATES: 'तारीख़ें जाँचें: आज से आगे, एक बार में अधिकतम 90 दिन।',
  NOT_FOUND: 'नहीं मिला। कृपया रीफ़्रेश करके फिर कोशिश करें।',
  RESCHEDULE_LIMIT: 'आप एक बार समय बदल चुके हैं। फिर से बदलने के लिए सहायता से संपर्क करें।',
  RESCHEDULE_TOO_LATE: 'पूजा में 24 घंटे से कम समय बचा है, इसलिए ऐप में समय नहीं बदला जा सकता। सहायता से संपर्क करें।',
  RELEASE_TOO_LATE: 'पूजा में 24 घंटे से कम समय बचा है। यह काम छोड़ने के लिए यज्ञिका सहायता से संपर्क करें।',
  NO_PANDIT_NEARBY: 'इस पते पर इस पूजा के लिए अभी कोई पंडित जी उपलब्ध नहीं हैं, इसलिए न बुकिंग हुई न कोई भुगतान लिया गया। “मुझे सूचित करें” दबाएँ, उपलब्ध होते ही हम बताएँगे।',
  TOO_EARLY: 'पूजा के आरंभ समय से 30 मिनट बाद आप इसके बारे में बता सकते हैं।',
  TOO_LATE: 'पूजा को काफ़ी समय हो गया है। कृपया सपोर्ट से संपर्क करें।',
  ALREADY_REPORTED: 'आप इसकी सूचना पहले ही दे चुके हैं। हमारी टीम जाँच कर रही है।',
  BOOKING_NOT_FOUND: 'बुकिंग नहीं मिली।',
  BOOKING_NOT_AVAILABLE: 'यह लीड पहले ही ले ली गई है या अब उपलब्ध नहीं है।',
  SCHEDULE_CONFLICT: 'इस समय पर आपकी पहले से एक बुकिंग है।',
  INVALID_STATUS: 'वर्तमान चरण में यह क्रिया संभव नहीं है।',
  INVALID_OTP: 'गलत OTP। भक्त से फिर पूछें।',
  OTP_LOCKED: 'बहुत अधिक गलत प्रयास। भक्त से नया OTP बनाने को कहें।',
  OTP_MISSING: 'इस बुकिंग का आगमन OTP नहीं है। भक्त से नया बनाने को कहें।',
  CONTACT_LOCKED: 'पंडित जी के बुकिंग स्वीकार करने के बाद ही संपर्क विवरण दिखेंगे।',
  ALREADY_REVIEWED: 'आप इस पूजा की समीक्षा पहले ही कर चुके हैं।',
  INVALID_RATING: 'रेटिंग 1 से 5 के बीच होनी चाहिए।',
  FORBIDDEN: 'आपको यह करने की अनुमति नहीं है।',
  INVALID_RADIUS: 'सेवा क्षेत्र 1 से 200 कि.मी. के बीच होना चाहिए।',
  INVALID_LOCATION: 'कृपया सही स्थान चुनें।',
  EMPTY_CART: 'कम से कम एक सामग्री चुनें।',
  INVALID_CART: 'आपकी कार्ट पढ़ी नहीं जा सकी। सामान जाँचकर फिर प्रयास करें।',
  ITEM_UNAVAILABLE: 'आपकी कार्ट की कुछ वस्तुएँ अब उपलब्ध नहीं हैं। कृपया कार्ट जाँचें।',
  ORDER_NOT_FOUND: 'ऑर्डर नहीं मिला।',
  OUT_OF_STOCK: 'आपकी चुनी हुई मात्रा में कुछ वस्तुएँ स्टॉक में नहीं हैं। मात्रा कम करें या उन्हें हटाएँ।',
  ACCOUNT_BLOCKED: 'यह खाता ब्लॉक कर दिया गया है। कृपया यज्ञिका सहायता से संपर्क करें।',
  CANNOT_MODIFY_SELF: 'आप यहाँ अपना खाता नहीं बदल सकते।',
  CANNOT_MODIFY_ADMIN: 'एडमिन खाते ब्लॉक नहीं किए जा सकते।',
  USER_NOT_FOUND: 'उपयोगकर्ता नहीं मिला।',
  ITEM_NOT_FOUND: 'वस्तु नहीं मिली।',
  REVIEW_NOT_FOUND: 'समीक्षा नहीं मिली।',
  INVALID_QUANTITY: 'कृपया सही मात्रा दें।',
  INVALID_PAYOUT: 'कृपया सही भुगतान राशि दें।',
  UPI_DISABLED: 'अभी UPI भुगतान उपलब्ध नहीं है। कृपया Razorpay से ऑनलाइन भुगतान करें।',
  RAZORPAY_DISABLED: 'अभी कार्ड / Razorpay भुगतान उपलब्ध नहीं है। कृपया “UPI से भुगतान करें” का उपयोग करें।',
  NO_PAYMENT_METHOD: 'अभी भुगतान उपलब्ध नहीं हैं। कृपया यज्ञिका सहायता से संपर्क करें।',
  INVALID_UTR: 'कृपया UPI ट्रांज़ैक्शन ID (UTR) दें — आमतौर पर 12 अंक, भुगतान के बाद आपके UPI ऐप में दिखता है।',
  UTR_ALREADY_USED: 'यह UPI ट्रांज़ैक्शन ID पहले ही जमा हो चुका है।',
  UPI_ALREADY_SUBMITTED: 'आपका UPI भुगतान सत्यापित हो रहा है। हम जल्द पुष्टि करेंगे।',
  SUPPORT_LIMIT: 'सहायता टीम के साथ आपकी पहले से 5 बातचीत खुली हैं। कृपया उन्हीं में से किसी में जारी रखें।',
  KYC_REQUIRED: 'स्वीकृति से पहले पंडित जी को KYC (मास्क्ड आधार और भुगतान खाता) पूरा करना होगा।',
  INVALID_AADHAAR: 'आधार संख्या के केवल अंतिम 4 अंक दें और मास्क्ड आधार अपलोड करें।',
  INVALID_ACCOUNT: 'कृपया खाताधारक के नाम के साथ सही बैंक खाता संख्या (9–18 अंक) दें।',
  INVALID_IFSC: 'कृपया सही IFSC कोड दें (जैसे SBIN0001234)।',
  INVALID_UPI: 'कृपया सही UPI ID दें (जैसे name@okaxis)।',
  PAYOUT_ACCOUNT_REQUIRED: 'यज्ञिका आपको भुगतान कर सके, इसके लिए बैंक खाता या UPI ID जोड़ें।',
  LOCATION_NOT_ALLOWED: 'लाइव लोकेशन केवल बुकिंग के लिए रास्ते में होने पर साझा होती है।',
  PAY_PANDIT_DIRECTLY: 'शेष दक्षिणा पूजा के बाद सीधे पंडित जी को दें।',  ACCOUNT_DELETE_BLOCKED: 'आपका खाता अभी हटाया नहीं जा सकता — पहले अधूरी बुकिंग/ऑर्डर पूरे करें या रद्द करें।',
  DELETE_FAILED: 'अभी आपका खाता हटाया नहीं जा सका। कृपया फिर प्रयास करें या सहायता से संपर्क करें।',
  INVALID_REFUND: 'यह रिफ़ंड राशि मान्य नहीं है — यह देय राशि से अधिक नहीं हो सकती।',
  REFUND_NOT_ONLINE: 'यह राशि ऑनलाइन नहीं चुकाई गई थी, इसलिए Razorpay से रिफ़ंड नहीं हो सकता।',
  REFUND_FAILED: 'रिफ़ंड प्रोसेस नहीं हो सका। कृपया फिर प्रयास करें।',
  POOJA_HAS_BOOKINGS: 'इस पूजा की बुकिंग हैं, इसलिए इसे हटाया नहीं जा सकता। भक्तों से छिपाने के लिए इसे निष्क्रिय करें।',
  INVALID_DAKSHINA: 'कृपया सही दक्षिणा दें — नई कुल राशि पहले से भुगतान की गई राशि से कम नहीं हो सकती।',
  OFFER_NOT_FOUND: 'यह ऑफ़र कोड मान्य नहीं है। कृपया जाँचकर फिर प्रयास करें।',
  OFFER_EXPIRED: 'यह ऑफ़र समाप्त हो गया है या अभी शुरू नहीं हुआ है।',
  OFFER_NOT_APPLICABLE: 'यह ऑफ़र इस पूजा या इन वस्तुओं पर लागू नहीं होता।',
  OFFER_MIN_ORDER: 'इस ऑफ़र के लिए अपने ऑर्डर में थोड़ा और जोड़ें।',
  OFFER_LIMIT_REACHED: 'यह ऑफ़र पूरी तरह इस्तेमाल हो चुका है।',
  OFFER_ALREADY_USED: 'आप यह ऑफ़र पहले ही इस्तेमाल कर चुके हैं।',
  OFFER_FIRST_ORDER_ONLY: 'यह ऑफ़र केवल आपकी पहली बुकिंग या ऑर्डर के लिए है।',
  ALREADY_PAID: 'इसका भुगतान पहले ही हो चुका है।',
  INVALID_AMOUNT: 'कृपया ₹11 से ₹50,000 के बीच दक्षिणा राशि दें।',
  INVALID_REQUEST: 'अनुरोध में कुछ कमी थी। कृपया फिर प्रयास करें।',
  PAYMENT_INIT_FAILED: 'भुगतान शुरू नहीं हो सका। कृपया थोड़ी देर बाद प्रयास करें।',
};

export const RPC_ERROR_MESSAGES_I18N: Record<Locale, Record<string, string>> = {
  en: RPC_ERROR_MESSAGES,
  te: RPC_ERROR_MESSAGES_TE,
  hi: RPC_ERROR_MESSAGES_HI,
};

/** Common Supabase Auth messages (matched on the English text / error code Supabase returns). */
const AUTH_ERRORS: Array<{ match: RegExp; text: Record<Locale, string> }> = [
  {
    match: /otp_expired|expired or is invalid|token has expired/i,
    text: { en: 'That code has expired or is incorrect. Please request a new one.', te: 'ఆ కోడ్ గడువు ముగిసింది లేదా తప్పు. దయచేసి కొత్త కోడ్ పొందండి.', hi: 'यह कोड समाप्त हो गया है या गलत है। कृपया नया कोड मँगाएँ।' },
  },
  {
    match: /over_email_send_rate_limit|email rate limit/i,
    text: { en: 'Too many emails were sent recently. Please wait a few minutes and try again.', te: 'ఇటీవల చాలా ఈమెయిల్స్ పంపబడ్డాయి. కొన్ని నిమిషాలు ఆగి మళ్లీ ప్రయత్నించండి.', hi: 'हाल में बहुत अधिक ईमेल भेजे गए हैं। कुछ मिनट रुककर फिर प्रयास करें।' },
  },
  {
    match: /only request this after|over_request_rate_limit|rate limit/i,
    text: { en: 'Please wait a minute before requesting another code.', te: 'మరో కోడ్ కోసం ఒక నిమిషం ఆగండి.', hi: 'दूसरा कोड मँगाने से पहले एक मिनट रुकें।' },
  },
  {
    match: /sms_send_failed|phone provider|unsupported phone provider/i,
    text: { en: 'Mobile number sign-in is not available right now. Please use Email or Google.', te: 'ప్రస్తుతం మొబైల్ నంబర్‌తో సైన్ ఇన్ అందుబాటులో లేదు. ఈమెయిల్ లేదా Google ఉపయోగించండి.', hi: 'अभी मोबाइल नंबर से साइन-इन उपलब्ध नहीं है। कृपया ईमेल या Google का उपयोग करें।' },
  },
];

/** Localised friendly error for an RPC / edge-function / auth error (falls back to the raw message). */
export function friendlyErrorI18n(err: unknown, locale: Locale): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : err && typeof err === 'object' && 'error' in err
          ? String((err as { error: unknown }).error)
          : '';
  const code0 = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  const table = RPC_ERROR_MESSAGES_I18N[locale];
  const code = Object.keys(table).find((k) => raw.includes(k));
  if (code) return table[code];
  const auth = AUTH_ERRORS.find((a) => a.match.test(raw) || (code0 && a.match.test(code0)));
  if (auth) return auth.text[locale];
  return raw || { en: 'Something went wrong', te: 'ఏదో పొరపాటు జరిగింది', hi: 'कुछ गलत हो गया' }[locale];
}
