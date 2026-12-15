import type { Locale } from '@yagnika/shared';

/**
 * Policy page texts (Terms, Privacy, Cancellation & refunds, Shipping) in English, Telugu and Hindi.
 * Numbers (hours, %, fees) come from platform_settings via `ctx` — never hard-coded.
 * NOTE: have these reviewed by the company's CA / lawyer before launch (see README).
 */
export const LEGAL_UPDATED = '2026-12-08';

export type LegalPage = 'terms' | 'privacy' | 'refund' | 'shipping' | 'deletion';
/** A paragraph, a bullet list, or a paragraph with one link. */
export type Block = string | string[] | { before: string; href: string; label: string; after?: string };
export interface LegalSection {
  id: string;
  h: string;
  body: Block[];
}
export interface LegalDoc {
  title: string;
  intro: string;
  sections: LegalSection[];
}

export interface LegalCtx {
  /** "Yagnika" (or the localized brand name) */
  brand: string;
  legalName: string;
  email: string;
  freeH: number;
  lastH: number;
  latePct: number;
  lastPct: number;
  /** formatted ₹ */
  deliveryFee: string;
  freeMin: string;
  joiningFee: string;
  /** Yagnika's commission (% of the Dakshina, paid online at booking) */
  commissionPct: number;
  /** Support email from Admin → Settings for deletion requests; null hides that option */
  requestEmail: string | null;
}

type Builder = (c: LegalCtx) => LegalDoc;

const en: Record<Exclude<LegalPage, 'deletion'>, Builder> = {
  terms: (c) => ({
    title: 'Terms of use',
    intro: `These terms govern your use of the ${c.brand} website and apps, operated by ${c.legalName}. By creating an account or making a booking you agree to them.`,
    sections: [
      { id: 'platform', h: '1. What we do', body: [`${c.brand} is a platform that connects devotees with independent, verified Vedic Pandits for poojas at home and sells pooja Samagri. The Pandits are not our employees; they offer their services through ${c.brand}. We verify their identity and training, handle bookings and payments, and support both sides.`] },
      { id: 'accounts', h: '2. Accounts', body: ['You must be 18 or older and give accurate details. Keep your sign-in secure — you are responsible for activity on your account. We may suspend or block accounts that break these terms, misuse the platform or harm others.'] },
      { id: 'bookings', h: '3. Bookings and muhurat', body: ['When you book, you choose a pooja, a muhurat (time slot), the address and whether you or the Pandit arranges the Samagri. Muhurats are suggested from the Panchangam for your location; please confirm any family-specific requirements with the Pandit through the in-app chat.', 'A booking is confirmed once a Pandit accepts it. If a Pandit cannot attend, we try to arrange another; if we cannot, you get a full refund.', 'Phone numbers are never shared between devotees and Pandits — please use the in-app chat.'] },
      { id: 'pandits', h: '4. Pandits', body: [`Pandits pay a one-time joining fee of ${c.joiningFee} for verification. They must keep their profile accurate, arrive on time, perform the rituals with care and respect the devotee's home and privacy. Pandits must not ask devotees for payment outside ${c.brand} beyond the amounts shown in the app. We may suspend Pandits after complaints or poor conduct.`] },
      { id: 'payments', h: '5. Payments', body: [`To confirm a booking you pay online, securely through Razorpay: Yagnika’s booking amount (a commission of ${c.commissionPct}% of the Dakshina), plus the full Samagri kit if you choose one, less any offer. We never see or store your card or UPI details.`, 'You can also pay by UPI directly to Yagnika’s UPI ID (QR code or UPI app) and enter the transaction ID (UTR). We verify these payments manually, usually within a few hours; the booking or order is confirmed once the payment is verified.', 'The rest of the Dakshina you pay the Pandit directly — in cash or by UPI — after the pooja. This direct payment is between you and the Pandit and Yagnika is not a party to it; the Pandit must acknowledge it in the app, which then shows the booking as fully paid and serves as your receipt.', 'Dakshina tips paid in the app go entirely to the Pandit.'] },
      { id: 'pricing', h: '6. Prices, “onwards” poojas and offers', body: ['Before you pay, the app shows the full Dakshina, any Samagri kit and (if any) a platform fee — and separately what you pay online now and what you pay the Pandit directly after the pooja. Some poojas show a starting price (“₹X onwards”): the Pandit confirms the final Dakshina after understanding your requirements; only the part paid to the Pandit directly changes.', 'Offers and coupon codes are subject to their stated conditions, can be withdrawn at any time and cannot be exchanged for cash. Offer discounts are borne by us, reduce only the online part and never reduce the Pandit’s Dakshina.'] },
      { id: 'cancel', h: '7. Cancellations and refunds', body: ['Cancellations, refunds and Samagri returns follow our Cancellation & refund policy, which forms part of these terms.'] },
      { id: 'conduct', h: '8. Your conduct', body: ['Do not misuse the platform, harass anyone, post unlawful or offensive content, try to take bookings off the platform or interfere with its security. Treat Pandits with respect and provide a safe place for the pooja.'] },
      { id: 'content', h: '9. Reviews and content', body: ['Reviews must be honest and about your own experience. We may hide reviews that are abusive, off-topic or share contact details. You give us permission to display the reviews and photos you post on the platform.'] },
      { id: 'liability', h: '10. Limitation of liability', body: [`Pandits perform rituals according to their tradition and training; outcomes of religious rituals are a matter of faith and are not guaranteed. To the extent permitted by law, ${c.brand}'s liability for any claim relating to a booking or order is limited to the amount you paid for it. We are not liable for indirect or consequential losses, or for delays caused by events beyond our reasonable control.`] },
      { id: 'law', h: '11. Governing law', body: ['These terms are governed by the laws of India. Courts at the city of our registered office (shown on the Contact page) have exclusive jurisdiction, subject to any consumer protection rights you have.'] },
      { id: 'changes', h: '12. Changes', body: ['We may update these terms; the date above shows the latest version. Continued use after a change means you accept it. Important changes will be announced on the site.'] },
      { id: 'contact', h: '13. Contact', body: [`Questions? Write to ${c.email} or see the Contact page.`] },
    ],
  }),
  privacy: (c) => ({
    title: 'Privacy policy',
    intro: `This policy explains what personal data ${c.legalName} (“${c.brand}”) collects, why, and the choices you have. It is written to follow India's Digital Personal Data Protection Act, 2023 and the IT Rules.`,
    sections: [
      { id: 'collect', h: '1. What we collect', body: [['Account details: name, email, mobile number, profile photo, preferred language.', 'Booking and delivery details: addresses with the map pin you set, contact name and mobile for the booking, notes for the Pandit.', 'Location: your device location only when you choose “Use my current location” (for addresses and Panchangam timings).', 'Pandits: qualifications, languages, service area, base location, photo and an ID proof for verification.', 'Chats between devotee and Pandit, reviews and ratings.', 'Payment records (amounts, status, Razorpay references). Card, UPI and bank details are handled by Razorpay — we never receive or store them.']] },
      { id: 'use', h: '2. Why we use it', body: [['To match you with Pandits near you and run bookings, deliveries and payments.', 'To verify Pandits and keep the platform safe.', 'To send booking updates and support you.', 'To meet legal, tax and accounting obligations, and to resolve disputes.', 'To improve the service using aggregated statistics.']] },
      { id: 'share', h: '3. Who sees what', body: [['A Pandit sees your name and area while deciding on a booking; your exact address only after accepting it, and only until 7 days after the pooja.', 'Phone numbers are never shared between devotees and Pandits — they talk through the in-app chat. Only the Yagnika team can see phone numbers.', 'Our delivery partner receives the delivery address and contact for Samagri orders.', 'Service providers who process data for us: Supabase (secure database and hosting), Razorpay (payments), WhatsApp by Meta (sign-in codes sent to your mobile number), Brevo (sign-in emails) and OpenStreetMap / Nominatim (map tiles and address search, called directly from your browser).', 'Authorities, when required by law.'], 'We do not sell your personal data.'] },
      { id: 'keep', h: '4. How long we keep it', body: ['We keep account data while your account is active. Booking, payment and invoice records are kept as long as tax and accounting law requires (usually 8 years). Pandit ID proofs are kept while the Pandit is registered and for a short period afterwards for safety and dispute resolution.'] },
      { id: 'security', h: '5. Security', body: ['Data is encrypted in transit, access is restricted by role, ID proofs are stored privately and every admin action is logged. No system is perfectly secure, but we work to protect your data and will notify you and the authorities of a breach as the law requires.'] },
      { id: 'rights', h: '6. Your rights', body: [`You can see and correct your profile and addresses in the app at any time. You can ask us for a copy of your data, to correct it, or to delete your account by writing to ${c.email}; some records may be kept where the law requires. You can withdraw consent for optional uses at any time.`] },
      { id: 'children', h: '7. Children', body: ['The service is for adults. Bookings for children’s ceremonies (e.g. Namakaranam, Aksharabhyasam) are made by a parent or guardian.'] },
      { id: 'cookies', h: '8. Cookies', body: ['We use only essential cookies: to keep you signed in and to remember your language. We do not use advertising cookies.'] },
      { id: 'grievance', h: '9. Grievance officer', body: [`For any privacy concern or complaint, contact our grievance officer at ${c.email} (details on the Contact page). We acknowledge complaints within 48 hours and aim to resolve them within 30 days.`] },
      { id: 'updates', h: '10. Updates', body: ['We may update this policy; the date above shows the latest version. Significant changes will be announced on the site.'] },
      { id: 'deletion', h: '11. Deleting your account', body: [{ before: 'You can delete your account yourself from your profile at any time. What is deleted, what is kept and how to ask us if you can’t sign in is explained on the ', href: '/account-deletion', label: 'Account deletion page', after: '.' }] },
    ],
  }),
  refund: (c) => ({
    title: 'Cancellation & refund policy',
    intro: `How cancellations and refunds work for pooja bookings, Samagri orders and the Pandit joining fee on ${c.brand}.`,
    sections: [
      { id: 'pooja', h: '1. Pooja bookings — cancelled by you', body: [[`Free cancellation before any Pandit has accepted your booking, or at least ${c.freeH} hours before the muhurat.`, `Between ${c.lastH} and ${c.freeH} hours before the muhurat: ${c.latePct}% of the booking value is kept as a cancellation fee.`, `Less than ${c.lastH} hours before the muhurat, or once the Pandit is on the way: ${c.lastPct}% of the booking value is kept.`, 'The fee is never more than what you have paid, and it is passed on to the Pandit for the time they set aside.', 'A booking cannot be cancelled once the pooja has started.', 'Dakshina tips are not refundable.', 'Refunds cover only what you paid online (the booking amount and the Samagri kit). The Dakshina balance is paid to the Pandit only after the pooja, so you never pay it for a cancelled booking.'], 'The app shows the exact fee and refund before you confirm a cancellation.'] },
      { id: 'ours', h: '2. Cancelled by us or by the Pandit', body: ['If we or the Pandit cancel, or the Pandit does not arrive and no replacement can be arranged, you get a full refund of everything you paid.'] },
      { id: 'samagri', h: '3. Samagri orders', body: [['Home-delivery orders can be cancelled free of charge until they are packed — you get a full refund.', 'Puja items are consumables, so they cannot be returned once delivered.', 'Damaged, wrong or missing items: tell us within 48 hours of delivery (24 hours for flowers, fruits, leaves and milk products) with a photo, through our helpline or support email. We will send a replacement or refund the affected items.', 'Kits brought by the Pandit follow the booking: if the booking is cancelled, the kit is cancelled and refunded with it.']] },
      { id: 'joining', h: '4. Pandit joining fee', body: [`The joining fee of ${c.joiningFee} is refunded in full if you withdraw your application while it is under review, or if your application is not approved. It is non-refundable once your profile has been approved.`] },
      { id: 'how', h: '5. How refunds are paid', body: [['Refunds go back to the original payment method — usually within 5–7 working days (UPI is often faster). Amounts paid in cash are refunded by bank transfer or UPI.', 'Payments made by UPI directly to Yagnika’s UPI ID are refunded by UPI (or bank transfer) to you, usually within 5–7 working days.', `${c.brand} bears the payment-gateway charges; you receive the full refund amount.`, 'If money was debited but the payment failed, or you were charged twice, the bank automatically reverses it within 5–7 working days. If not, contact us with the transaction reference.']] },
      { id: 'help', h: '6. Need help?', body: [`Write to ${c.email} or call our helpline (see the Contact page).`] },
    ],
  }),
  shipping: (c) => ({
    title: 'Shipping & delivery policy',
    intro: `How ${c.brand} delivers pooja Samagri.`,
    sections: [
      { id: 'where', h: '1. Where we deliver', body: ['We deliver in the cities and areas we currently serve. Checkout tells you if your address can be served; if not, you can still book a Pandit and ask them to bring the Samagri.'] },
      { id: 'when', h: '2. Delivery times', body: ['Orders are usually dispatched within one working day and delivered within 1–3 days in serviceable cities. The estimate for your address is shown at checkout. Flowers, fruits and leaves are sourced fresh close to delivery.'] },
      { id: 'fees', h: '3. Delivery charges', body: [`Delivery costs ${c.deliveryFee} per order; orders with items worth ${c.freeMin} or more ship free. The exact charge is shown before you pay.`] },
      { id: 'kits', h: '4. Kits brought by the Pandit', body: ['If you choose “Pandit brings the Samagri” when booking, the kit arrives with the Pandit on the day of the pooja — there is no separate delivery or delivery charge.'] },
      { id: 'tracking', h: '5. Tracking and receiving', body: ['You can follow your order (Placed → Packed → Out for delivery → Delivered) in “My orders”. Please check the items on delivery; report damaged, wrong or missing items as described in the Cancellation & refund policy.'] },
      { id: 'contact', h: '6. Contact', body: [`Delivery questions: ${c.email} or our helpline (see the Contact page).`] },
    ],
  }),
};

const te: Record<Exclude<LegalPage, 'deletion'>, Builder> = {
  terms: (c) => ({
    title: 'వినియోగ నిబంధనలు',
    intro: `${c.legalName} నిర్వహించే ${c.brand} వెబ్‌సైట్, యాప్‌ల వినియోగానికి ఈ నిబంధనలు వర్తిస్తాయి. ఖాతా సృష్టించడం లేదా బుకింగ్ చేయడం ద్వారా మీరు వీటికి అంగీకరిస్తున్నారు.`,
    sections: [
      { id: 'platform', h: '1. మేము ఏమి చేస్తాం', body: [`${c.brand} ఇంటి వద్ద పూజల కోసం భక్తులను స్వతంత్ర, ధృవీకరించిన వైదిక పండితులతో కలిపే వేదిక, అలాగే పూజా సామగ్రిని విక్రయిస్తుంది. పండితులు మా ఉద్యోగులు కాదు; వారు ${c.brand} ద్వారా తమ సేవలను అందిస్తారు. వారి గుర్తింపు, శిక్షణను మేము ధృవీకరిస్తాం, బుకింగ్‌లు, చెల్లింపులు నిర్వహిస్తాం, ఇరువురికీ సహాయం చేస్తాం.`] },
      { id: 'accounts', h: '2. ఖాతాలు', body: ['మీకు 18 ఏళ్లు నిండి ఉండాలి, సరైన వివరాలు ఇవ్వాలి. మీ సైన్-ఇన్‌ను సురక్షితంగా ఉంచుకోండి — మీ ఖాతాలో జరిగే కార్యకలాపాలకు మీరే బాధ్యులు. ఈ నిబంధనలను ఉల్లంఘించే, వేదికను దుర్వినియోగం చేసే లేదా ఇతరులకు హాని చేసే ఖాతాలను మేము నిలిపివేయవచ్చు.'] },
      { id: 'bookings', h: '3. బుకింగ్‌లు, ముహూర్తం', body: ['బుక్ చేసేటప్పుడు మీరు పూజ, ముహూర్తం, చిరునామా, సామగ్రిని మీరు ఏర్పాటు చేస్తారా లేదా పండితులు తెస్తారా అనేవి ఎంచుకుంటారు. మీ ప్రదేశపు పంచాంగం ఆధారంగా ముహూర్తాలు సూచించబడతాయి; కుటుంబ ప్రత్యేక అవసరాలను యాప్‌లోని చాట్ ద్వారా పండితులతో నిర్ధారించుకోండి.', 'పండితులు అంగీకరించిన తర్వాత బుకింగ్ నిర్ధారణ అవుతుంది. పండితులు రాలేకపోతే మరొకరిని ఏర్పాటు చేయడానికి ప్రయత్నిస్తాం; కుదరకపోతే పూర్తి రీఫండ్ ఇస్తాం.', 'భక్తులు, పండితుల మధ్య ఫోన్ నంబర్లు ఎప్పుడూ పంచుకోబడవు — యాప్‌లోని చాట్ ఉపయోగించండి.'] },
      { id: 'pandits', h: '4. పండితులు', body: [`పండితులు ధృవీకరణ కోసం ఒకసారి ${c.joiningFee} చేరిక రుసుము చెల్లిస్తారు. వారు ప్రొఫైల్‌ను సరిగా ఉంచాలి, సమయానికి రావాలి, శ్రద్ధగా పూజ నిర్వహించాలి, భక్తుల ఇంటిని, గోప్యతను గౌరవించాలి. యాప్‌లో చూపిన మొత్తాలకు మించి ${c.brand} బయట చెల్లింపులు అడగకూడదు. ఫిర్యాదులు లేదా సరికాని ప్రవర్తనపై పండితులను నిలిపివేయవచ్చు.`] },
      { id: 'payments', h: '5. చెల్లింపులు', body: [`బుకింగ్ నిర్ధారించడానికి Razorpay ద్వారా సురక్షితంగా ఆన్‌లైన్‌లో చెల్లిస్తారు: యజ్ఞిక బుకింగ్ మొత్తం (దక్షిణలో ${c.commissionPct}% కమిషన్), మీరు ఎంచుకుంటే పూర్తి సామగ్రి కిట్ — ఆఫర్ తగ్గింపు పోగా. మీ కార్డ్ లేదా UPI వివరాలను మేము చూడము, నిల్వ చేయము.`, 'యజ్ఞిక UPI IDకి నేరుగా (QR కోడ్ లేదా UPI యాప్ ద్వారా) చెల్లించి, లావాదేవీ ID (UTR) నమోదు చేయవచ్చు. ఈ చెల్లింపులను మేము చేతితో పరిశీలిస్తాం — సాధారణంగా కొన్ని గంటల్లో; చెల్లింపు నిర్ధారణ అయిన తర్వాతే బుకింగ్ లేదా ఆర్డర్ నిర్ధారణ అవుతుంది.', 'మిగతా దక్షిణను పూజ తర్వాత పండితులకు నేరుగా — నగదుగా లేదా UPI ద్వారా — చెల్లిస్తారు. ఈ నేరు చెల్లింపు మీకు, పండితులకు మధ్యదే, యజ్ఞిక అందులో భాగస్వామి కాదు; పండితులు దాన్ని యాప్‌లో నిర్ధారించాలి — అప్పుడు బుకింగ్ పూర్తిగా చెల్లించినట్లు చూపుతుంది, అదే మీ రసీదు.', 'యాప్‌లో ఇచ్చే దక్షిణ కానుకలు పూర్తిగా పండితులకే చెందుతాయి.'] },
      { id: 'pricing', h: '6. ధరలు, “నుండి” పూజలు, ఆఫర్లు', body: ['చెల్లించే ముందే యాప్ పూర్తి దక్షిణ, సామగ్రి కిట్ (ఉంటే), ప్లాట్‌ఫారమ్ రుసుము (ఉంటే) చూపుతుంది — అలాగే ఇప్పుడు ఆన్‌లైన్‌లో చెల్లించేది, పూజ తర్వాత పండితులకు నేరుగా ఇచ్చేది వేరుగా చూపుతుంది. కొన్ని పూజలకు ప్రారంభ ధర (“₹X నుండి”) ఉంటుంది: మీ అవసరాన్ని అర్థం చేసుకున్న తర్వాత పండితులు తుది దక్షిణను నిర్ధారిస్తారు; పండితులకు నేరుగా ఇచ్చే భాగం మాత్రమే మారుతుంది.', 'ఆఫర్లు, కూపన్ కోడ్‌లు వాటి షరతులకు లోబడి ఉంటాయి, ఎప్పుడైనా ఉపసంహరించవచ్చు, నగదుగా మార్చలేరు. ఆఫర్ తగ్గింపును మేమే భరిస్తాం — అది ఆన్‌లైన్ భాగాన్ని మాత్రమే తగ్గిస్తుంది, పండితుల దక్షిణ ఎప్పుడూ తగ్గదు.'] },
      { id: 'cancel', h: '7. రద్దు, రీఫండ్', body: ['రద్దులు, రీఫండ్‌లు, సామగ్రి వాపసు మా రద్దు & రీఫండ్ విధానం ప్రకారం జరుగుతాయి; అది ఈ నిబంధనలలో భాగం.'] },
      { id: 'conduct', h: '8. మీ ప్రవర్తన', body: ['వేదికను దుర్వినియోగం చేయకండి, ఎవరినీ వేధించకండి, చట్టవిరుద్ధమైన లేదా అభ్యంతరకరమైన విషయాలు పోస్ట్ చేయకండి, బుకింగ్‌లను వేదిక బయటకు తీసుకెళ్లడానికి లేదా భద్రతను భంగం చేయడానికి ప్రయత్నించకండి. పండితులను గౌరవించండి, పూజకు సురక్షితమైన చోటు కల్పించండి.'] },
      { id: 'content', h: '9. సమీక్షలు, విషయాలు', body: ['సమీక్షలు నిజాయితీగా, మీ స్వంత అనుభవం గురించి ఉండాలి. దూషణతో కూడిన, అసంబద్ధమైన లేదా సంప్రదింపు వివరాలు ఉన్న సమీక్షలను మేము దాచవచ్చు. మీరు పోస్ట్ చేసే సమీక్షలు, ఫోటోలను వేదికపై చూపించడానికి మీరు మాకు అనుమతి ఇస్తున్నారు.'] },
      { id: 'liability', h: '10. బాధ్యత పరిమితి', body: [`పండితులు తమ సంప్రదాయం, శిక్షణ ప్రకారం పూజలు నిర్వహిస్తారు; ధార్మిక కర్మల ఫలితాలు విశ్వాసానికి సంబంధించినవి, వాటికి హామీ ఇవ్వలేం. చట్టం అనుమతించిన మేరకు, ఏదైనా బుకింగ్ లేదా ఆర్డర్‌కు సంబంధించిన క్లెయిమ్‌పై ${c.brand} బాధ్యత మీరు దానికి చెల్లించిన మొత్తానికి పరిమితం. పరోక్ష నష్టాలకు లేదా మా నియంత్రణకు మించిన ఆలస్యాలకు మేము బాధ్యులం కాము.`] },
      { id: 'law', h: '11. వర్తించే చట్టం', body: ['ఈ నిబంధనలకు భారతదేశ చట్టాలు వర్తిస్తాయి. మా రిజిస్టర్డ్ కార్యాలయం ఉన్న నగరంలోని (సంప్రదింపు పేజీలో ఉన్నది) న్యాయస్థానాలకే ప్రత్యేక అధికార పరిధి ఉంటుంది — మీకున్న వినియోగదారుల రక్షణ హక్కులకు లోబడి.'] },
      { id: 'changes', h: '12. మార్పులు', body: ['ఈ నిబంధనలను మేము నవీకరించవచ్చు; పైన ఉన్న తేదీ తాజా వెర్షన్‌ను సూచిస్తుంది. మార్పు తర్వాత కూడా ఉపయోగిస్తే దానికి అంగీకరించినట్లే. ముఖ్యమైన మార్పులను సైట్‌లో ప్రకటిస్తాం.'] },
      { id: 'contact', h: '13. సంప్రదించండి', body: [`సందేహాలుంటే ${c.email} కు రాయండి లేదా సంప్రదింపు పేజీ చూడండి.`] },
    ],
  }),
  privacy: (c) => ({
    title: 'గోప్యతా విధానం',
    intro: `${c.legalName} (“${c.brand}”) ఏ వ్యక్తిగత సమాచారాన్ని, ఎందుకు సేకరిస్తుంది, మీకున్న ఎంపికలు ఏమిటి అనేది ఈ విధానం వివరిస్తుంది. ఇది భారత డిజిటల్ వ్యక్తిగత డేటా రక్షణ చట్టం, 2023 మరియు IT నియమాలకు అనుగుణంగా రాయబడింది.`,
    sections: [
      { id: 'collect', h: '1. మేము సేకరించేవి', body: [['ఖాతా వివరాలు: పేరు, ఈమెయిల్, మొబైల్ నంబర్, ప్రొఫైల్ ఫోటో, ఇష్టమైన భాష.', 'బుకింగ్, డెలివరీ వివరాలు: మీరు మ్యాప్‌లో పెట్టిన పిన్‌తో చిరునామాలు, బుకింగ్ కోసం సంప్రదింపు పేరు, మొబైల్, పండితులకు గమనికలు.', 'ప్రదేశం: మీరు “నా ప్రస్తుత ప్రదేశం” ఎంచుకున్నప్పుడు మాత్రమే (చిరునామా, పంచాంగ సమయాల కోసం).', 'పండితులు: అర్హతలు, భాషలు, సేవా ప్రాంతం, బేస్ ప్రదేశం, ఫోటో, ధృవీకరణ కోసం గుర్తింపు పత్రం.', 'భక్తులు-పండితుల చాట్‌లు, సమీక్షలు, రేటింగ్‌లు.', 'చెల్లింపు రికార్డులు (మొత్తాలు, స్థితి, Razorpay సూచనలు). కార్డ్, UPI, బ్యాంక్ వివరాలను Razorpay నిర్వహిస్తుంది — మేము వాటిని అందుకోము, నిల్వ చేయము.']] },
      { id: 'use', h: '2. ఎందుకు ఉపయోగిస్తాం', body: [['మీ దగ్గరలోని పండితులతో కలపడానికి, బుకింగ్‌లు, డెలివరీలు, చెల్లింపులు నిర్వహించడానికి.', 'పండితులను ధృవీకరించడానికి, వేదికను సురక్షితంగా ఉంచడానికి.', 'బుకింగ్ సమాచారం పంపడానికి, మీకు సహాయం చేయడానికి.', 'చట్టపరమైన, పన్ను, లెక్కల బాధ్యతల కోసం, వివాదాల పరిష్కారం కోసం.', 'సంకలిత గణాంకాలతో సేవను మెరుగుపరచడానికి.']] },
      { id: 'share', h: '3. ఎవరు ఏమి చూస్తారు', body: [['బుకింగ్‌ను పరిశీలించేటప్పుడు పండితులకు మీ పేరు, ప్రాంతం మాత్రమే కనిపిస్తాయి; పూర్తి చిరునామా అంగీకరించిన తర్వాతే, పూజ జరిగిన 7 రోజుల వరకు మాత్రమే.', 'భక్తులు, పండితుల మధ్య ఫోన్ నంబర్లు ఎప్పుడూ పంచుకోబడవు — వారు యాప్‌లోని చాట్‌లో మాట్లాడతారు. ఫోన్ నంబర్లు యజ్ఞిక బృందానికి మాత్రమే కనిపిస్తాయి.', 'సామగ్రి ఆర్డర్ల కోసం డెలివరీ చిరునామా, సంప్రదింపు వివరాలు మా డెలివరీ భాగస్వామికి అందుతాయి.', 'మా తరఫున డేటాను ప్రాసెస్ చేసే సేవా సంస్థలు: Supabase (సురక్షిత డేటాబేస్, హోస్టింగ్), Razorpay (చెల్లింపులు), Meta వారి WhatsApp (మీ మొబైల్ నంబర్‌కు సైన్ ఇన్ కోడ్‌లు), Brevo (సైన్ ఇన్ ఈమెయిల్‌లు), OpenStreetMap / Nominatim (మ్యాప్, చిరునామా శోధన — మీ బ్రౌజర్ నుండి నేరుగా).', 'చట్టం కోరినప్పుడు ప్రభుత్వ అధికారులు.'], 'మీ వ్యక్తిగత డేటాను మేము అమ్మము.'] },
      { id: 'keep', h: '4. ఎంతకాలం ఉంచుతాం', body: ['ఖాతా చురుకుగా ఉన్నంతకాలం ఖాతా డేటాను ఉంచుతాం. బుకింగ్, చెల్లింపు, ఇన్‌వాయిస్ రికార్డులను పన్ను, లెక్కల చట్టం కోరినంత కాలం (సాధారణంగా 8 సంవత్సరాలు) ఉంచుతాం. పండితుల గుర్తింపు పత్రాలను వారు నమోదై ఉన్నంత కాలం, ఆ తర్వాత భద్రత, వివాద పరిష్కారం కోసం కొద్ది కాలం ఉంచుతాం.'] },
      { id: 'security', h: '5. భద్రత', body: ['డేటా ప్రసారంలో ఎన్‌క్రిప్ట్ చేయబడుతుంది, పాత్ర ఆధారంగా యాక్సెస్ పరిమితం, గుర్తింపు పత్రాలు ప్రైవేట్‌గా నిల్వ, ప్రతి అడ్మిన్ చర్య నమోదు చేయబడుతుంది. ఏ వ్యవస్థా సంపూర్ణ సురక్షితం కాదు, కానీ మీ డేటాను రక్షించడానికి కృషి చేస్తాం; ఉల్లంఘన జరిగితే చట్టం ప్రకారం మీకు, అధికారులకు తెలియజేస్తాం.'] },
      { id: 'rights', h: '6. మీ హక్కులు', body: [`మీ ప్రొఫైల్, చిరునామాలను యాప్‌లో ఎప్పుడైనా చూడవచ్చు, సరిచేయవచ్చు. మీ డేటా కాపీ, సవరణ లేదా ఖాతా తొలగింపు కోసం ${c.email} కు రాయండి; చట్టం కోరిన కొన్ని రికార్డులు ఉంచబడవచ్చు. ఐచ్ఛిక ఉపయోగాలకు ఇచ్చిన సమ్మతిని ఎప్పుడైనా ఉపసంహరించుకోవచ్చు.`] },
      { id: 'children', h: '7. పిల్లలు', body: ['ఈ సేవ పెద్దల కోసం. పిల్లల సంస్కారాల (నామకరణం, అక్షరాభ్యాసం మొదలైనవి) బుకింగ్‌లు తల్లిదండ్రులు లేదా సంరక్షకులు చేస్తారు.'] },
      { id: 'cookies', h: '8. కుకీలు', body: ['అవసరమైన కుకీలు మాత్రమే ఉపయోగిస్తాం: మిమ్మల్ని సైన్-ఇన్‌లో ఉంచడానికి, మీ భాషను గుర్తుంచుకోవడానికి. ప్రకటనల కుకీలు ఉపయోగించం.'] },
      { id: 'grievance', h: '9. ఫిర్యాదుల అధికారి', body: [`గోప్యతకు సంబంధించిన ఏ సమస్య లేదా ఫిర్యాదుకైనా మా ఫిర్యాదుల అధికారిని ${c.email} లో సంప్రదించండి (వివరాలు సంప్రదింపు పేజీలో). 48 గంటల్లో స్పందిస్తాం, 30 రోజుల్లో పరిష్కరించడానికి ప్రయత్నిస్తాం.`] },
      { id: 'updates', h: '10. నవీకరణలు', body: ['ఈ విధానాన్ని మేము నవీకరించవచ్చు; పైన ఉన్న తేదీ తాజా వెర్షన్‌ను సూచిస్తుంది. ముఖ్యమైన మార్పులను సైట్‌లో ప్రకటిస్తాం.'] },
      { id: 'deletion', h: '11. మీ ఖాతాను తొలగించడం', body: [{ before: 'మీ ప్రొఫైల్ నుండి మీరే ఎప్పుడైనా మీ ఖాతాను తొలగించవచ్చు. ఏవి తొలగించబడతాయి, ఏవి ఉంచబడతాయి, సైన్ ఇన్ చేయలేకపోతే మమ్మల్ని ఎలా అడగాలి — ', href: '/account-deletion', label: 'ఖాతా తొలగింపు పేజీలో', after: ' వివరించాం.' }] },
    ],
  }),
  refund: (c) => ({
    title: 'రద్దు & రీఫండ్ విధానం',
    intro: `${c.brand} లో పూజ బుకింగ్‌లు, సామగ్రి ఆర్డర్లు, పండితుల చేరిక రుసుముకు రద్దు, రీఫండ్ ఎలా జరుగుతాయి.`,
    sections: [
      { id: 'pooja', h: '1. పూజ బుకింగ్‌లు — మీరు రద్దు చేస్తే', body: [[`ఏ పండితులూ అంగీకరించక ముందు, లేదా ముహూర్తానికి కనీసం ${c.freeH} గంటల ముందు రద్దు ఉచితం.`, `ముహూర్తానికి ${c.lastH} నుండి ${c.freeH} గంటల ముందు: బుకింగ్ విలువలో ${c.latePct}% రద్దు రుసుముగా ఉంచబడుతుంది.`, `ముహూర్తానికి ${c.lastH} గంటల కంటే తక్కువ సమయంలో, లేదా పండితులు బయలుదేరిన తర్వాత: బుకింగ్ విలువలో ${c.lastPct}% ఉంచబడుతుంది.`, 'రుసుము మీరు చెల్లించినదానికంటే ఎప్పుడూ ఎక్కువ కాదు; పండితులు కేటాయించిన సమయం కోసం అది వారికే అందుతుంది.', 'పూజ ప్రారంభమైన తర్వాత బుకింగ్ రద్దు చేయలేరు.', 'దక్షిణ కానుకలు తిరిగి ఇవ్వబడవు.', 'రీఫండ్‌లు మీరు ఆన్‌లైన్‌లో చెల్లించిన మొత్తానికే (బుకింగ్ మొత్తం, సామగ్రి కిట్) వర్తిస్తాయి. దక్షిణ బాకీని పూజ తర్వాతే పండితులకు చెల్లిస్తారు, కాబట్టి రద్దయిన బుకింగ్‌కు అది ఎప్పుడూ చెల్లించరు.'], 'రద్దు నిర్ధారించే ముందే యాప్ ఖచ్చితమైన రుసుము, రీఫండ్ మొత్తాన్ని చూపుతుంది.'] },
      { id: 'ours', h: '2. మేము లేదా పండితులు రద్దు చేస్తే', body: ['మేము లేదా పండితులు రద్దు చేసినా, లేదా పండితులు రాకపోయి మరొకరిని ఏర్పాటు చేయలేకపోయినా, మీరు చెల్లించిన మొత్తం పూర్తిగా తిరిగి ఇస్తాం.'] },
      { id: 'samagri', h: '3. సామగ్రి ఆర్డర్లు', body: [['హోమ్ డెలివరీ ఆర్డర్లను ప్యాక్ చేయక ముందు వరకు ఉచితంగా రద్దు చేయవచ్చు — పూర్తి రీఫండ్ లభిస్తుంది.', 'పూజా సామగ్రి వినియోగ వస్తువులు కాబట్టి డెలివరీ తర్వాత వాపసు తీసుకోలేము.', 'దెబ్బతిన్న, తప్పు లేదా లేని వస్తువులు: డెలివరీ అయిన 48 గంటల్లో (పూలు, పండ్లు, ఆకులు, పాల ఉత్పత్తులకు 24 గంటల్లో) ఫోటోతో మా హెల్ప్‌లైన్ లేదా ఈమెయిల్ ద్వారా తెలియజేయండి. మార్పిడి పంపుతాం లేదా ఆ వస్తువులకు రీఫండ్ ఇస్తాం.', 'పండితులు తెచ్చే కిట్లు బుకింగ్‌ను అనుసరిస్తాయి: బుకింగ్ రద్దయితే కిట్ కూడా రద్దై రీఫండ్ అవుతుంది.']] },
      { id: 'joining', h: '4. పండితుల చేరిక రుసుము', body: [`మీ దరఖాస్తు పరిశీలనలో ఉండగా ఉపసంహరించుకుంటే, లేదా దరఖాస్తు ఆమోదం పొందకపోతే ${c.joiningFee} చేరిక రుసుము పూర్తిగా తిరిగి ఇవ్వబడుతుంది. ప్రొఫైల్ ఆమోదం పొందిన తర్వాత తిరిగి ఇవ్వబడదు.`] },
      { id: 'how', h: '5. రీఫండ్ ఎలా అందుతుంది', body: [['రీఫండ్ మీరు చెల్లించిన విధానానికే — సాధారణంగా 5–7 పని దినాల్లో (UPI తరచూ మరింత త్వరగా). నగదుగా చెల్లించిన మొత్తాలు బ్యాంక్ బదిలీ లేదా UPI ద్వారా తిరిగి ఇవ్వబడతాయి.', 'యజ్ఞిక UPI IDకి నేరుగా చెల్లించిన మొత్తాలు UPI (లేదా బ్యాంక్ బదిలీ) ద్వారా మీకు తిరిగి ఇవ్వబడతాయి — సాధారణంగా 5–7 పని దినాల్లో.', `చెల్లింపు గేట్‌వే రుసుములను ${c.brand} భరిస్తుంది; మీకు పూర్తి రీఫండ్ మొత్తం అందుతుంది.`, 'డబ్బు కట్ అయి చెల్లింపు విఫలమైనా, రెండుసార్లు కట్ అయినా, బ్యాంక్ 5–7 పని దినాల్లో ఆటోమేటిక్‌గా తిరిగి జమ చేస్తుంది. కాకపోతే లావాదేవీ సూచనతో మమ్మల్ని సంప్రదించండి.']] },
      { id: 'help', h: '6. సహాయం కావాలా?', body: [`${c.email} కు రాయండి లేదా మా హెల్ప్‌లైన్‌కు కాల్ చేయండి (సంప్రదింపు పేజీ చూడండి).`] },
    ],
  }),
  shipping: (c) => ({
    title: 'షిప్పింగ్ & డెలివరీ విధానం',
    intro: `${c.brand} పూజా సామగ్రిని ఎలా డెలివరీ చేస్తుంది.`,
    sections: [
      { id: 'where', h: '1. ఎక్కడ డెలివరీ చేస్తాం', body: ['ప్రస్తుతం మేము సేవలందిస్తున్న నగరాలు, ప్రాంతాల్లో డెలివరీ చేస్తాం. మీ చిరునామాకు డెలివరీ సాధ్యమో చెక్‌అవుట్‌లో తెలుస్తుంది; కాకపోతే పండితులను బుక్ చేసి సామగ్రిని వారితో తెప్పించుకోవచ్చు.'] },
      { id: 'when', h: '2. డెలివరీ సమయం', body: ['ఆర్డర్లు సాధారణంగా ఒక పని దినంలో పంపబడతాయి, సేవలందించే నగరాల్లో 1–3 రోజుల్లో డెలివరీ అవుతాయి. మీ చిరునామాకు అంచనా చెక్‌అవుట్‌లో చూపబడుతుంది. పూలు, పండ్లు, ఆకులు డెలివరీకి దగ్గరగా తాజాగా సేకరిస్తాం.'] },
      { id: 'fees', h: '3. డెలివరీ ఛార్జీలు', body: [`ప్రతి ఆర్డర్‌కు డెలివరీ ఛార్జీ ${c.deliveryFee}; ${c.freeMin} లేదా అంతకంటే ఎక్కువ విలువైన వస్తువులున్న ఆర్డర్లకు డెలివరీ ఉచితం. ఖచ్చితమైన ఛార్జీ చెల్లించే ముందు చూపబడుతుంది.`] },
      { id: 'kits', h: '4. పండితులు తెచ్చే కిట్లు', body: ['బుకింగ్‌లో “పండితులు సామగ్రి తెస్తారు” ఎంచుకుంటే, కిట్ పూజ రోజున పండితులతో పాటు వస్తుంది — వేరుగా డెలివరీ, డెలివరీ ఛార్జీ ఉండవు.'] },
      { id: 'tracking', h: '5. ట్రాకింగ్, స్వీకరణ', body: ['“నా ఆర్డర్లు” లో మీ ఆర్డర్‌ను (ఆర్డర్ అయింది → ప్యాక్ అయింది → దారిలో ఉంది → డెలివరీ అయింది) అనుసరించవచ్చు. డెలివరీ సమయంలో వస్తువులను పరిశీలించండి; దెబ్బతిన్న, తప్పు లేదా లేని వస్తువులను రద్దు & రీఫండ్ విధానంలో చెప్పినట్లు తెలియజేయండి.'] },
      { id: 'contact', h: '6. సంప్రదించండి', body: [`డెలివరీ సందేహాలు: ${c.email} లేదా మా హెల్ప్‌లైన్ (సంప్రదింపు పేజీ చూడండి).`] },
    ],
  }),
};

const hi: Record<Exclude<LegalPage, 'deletion'>, Builder> = {
  terms: (c) => ({
    title: 'उपयोग की शर्तें',
    intro: `${c.legalName} द्वारा संचालित ${c.brand} वेबसाइट और ऐप के उपयोग पर ये शर्तें लागू होती हैं। खाता बनाकर या बुकिंग करके आप इनसे सहमत होते हैं।`,
    sections: [
      { id: 'platform', h: '1. हम क्या करते हैं', body: [`${c.brand} एक प्लेटफ़ॉर्म है जो घर पर पूजा के लिए भक्तों को स्वतंत्र, सत्यापित वैदिक पंडित जी से जोड़ता है और पूजा सामग्री बेचता है। पंडित जी हमारे कर्मचारी नहीं हैं; वे ${c.brand} के माध्यम से अपनी सेवाएँ देते हैं। हम उनकी पहचान और प्रशिक्षण सत्यापित करते हैं, बुकिंग और भुगतान संभालते हैं और दोनों पक्षों की सहायता करते हैं।`] },
      { id: 'accounts', h: '2. खाते', body: ['आपकी आयु 18 वर्ष या अधिक होनी चाहिए और विवरण सही होने चाहिए। अपना साइन-इन सुरक्षित रखें — आपके खाते की गतिविधि के लिए आप ज़िम्मेदार हैं। इन शर्तों का उल्लंघन करने, प्लेटफ़ॉर्म का दुरुपयोग करने या दूसरों को नुकसान पहुँचाने वाले खाते हम निलंबित या ब्लॉक कर सकते हैं।'] },
      { id: 'bookings', h: '3. बुकिंग और मुहूर्त', body: ['बुकिंग करते समय आप पूजा, मुहूर्त, पता और सामग्री आप स्वयं लाएँगे या पंडित जी लाएँगे — यह चुनते हैं। आपके स्थान के पंचांग से मुहूर्त सुझाए जाते हैं; परिवार की विशेष आवश्यकताएँ ऐप की चैट में पंडित जी से पक्की कर लें।', 'पंडित जी के स्वीकार करने पर बुकिंग पक्की होती है। यदि पंडित जी नहीं आ सकें तो हम दूसरे पंडित जी की व्यवस्था का प्रयास करते हैं; न हो सके तो पूरा रिफ़ंड मिलता है।', 'भक्तों और पंडित जी के बीच फ़ोन नंबर कभी साझा नहीं होते — कृपया ऐप की चैट का उपयोग करें।'] },
      { id: 'pandits', h: '4. पंडित जी', body: [`पंडित जी सत्यापन के लिए एक बार ${c.joiningFee} का जुड़ाव शुल्क देते हैं। उन्हें प्रोफ़ाइल सही रखनी है, समय पर आना है, श्रद्धा से पूजा करनी है और भक्त के घर व निजता का सम्मान करना है। ऐप में दिखाई राशि के अलावा ${c.brand} से बाहर भुगतान नहीं माँगना है। शिकायत या अनुचित आचरण पर पंडित जी को निलंबित किया जा सकता है।`] },
      { id: 'payments', h: '5. भुगतान', body: [`बुकिंग पक्की करने के लिए आप Razorpay से सुरक्षित रूप से ऑनलाइन भुगतान करते हैं: यज्ञिका की बुकिंग राशि (दक्षिणा का ${c.commissionPct}% कमीशन), और आप चुनें तो पूरी सामग्री किट — ऑफ़र छूट घटाकर। हम आपके कार्ड या UPI विवरण न देखते हैं, न रखते हैं।`, 'आप सीधे यज्ञिका की UPI ID पर (QR कोड या UPI ऐप से) भुगतान करके ट्रांज़ैक्शन ID (UTR) भी लिख सकते हैं। इन भुगतानों की जाँच हम स्वयं करते हैं — आमतौर पर कुछ घंटों में; भुगतान की पुष्टि के बाद ही बुकिंग या ऑर्डर पक्का होता है।', 'बाकी दक्षिणा आप पूजा के बाद पंडित जी को सीधे — नकद या UPI से — देते हैं। यह सीधा भुगतान आपके और पंडित जी के बीच है और यज्ञिका इसका पक्ष नहीं है; पंडित जी को ऐप में इसकी पुष्टि करनी होती है, जिसके बाद बुकिंग पूरी भुगतान वाली दिखती है और यही आपकी रसीद है।', 'ऐप में दी गई दक्षिणा भेंट पूरी तरह पंडित जी को जाती है।'] },
      { id: 'pricing', h: '6. मूल्य, “से” वाली पूजाएँ और ऑफ़र', body: ['भुगतान से पहले ऐप पूरी दक्षिणा, सामग्री किट (यदि हो) और प्लेटफ़ॉर्म शुल्क (यदि हो) दिखाता है — और अलग से यह भी कि अभी ऑनलाइन क्या देना है और पूजा के बाद पंडित जी को सीधे क्या देना है। कुछ पूजाओं का आरंभिक मूल्य (“₹X से”) दिखाया जाता है: आपकी आवश्यकता समझकर पंडित जी अंतिम दक्षिणा तय करते हैं; केवल पंडित जी को सीधे दिया जाने वाला भाग बदलता है।', 'ऑफ़र और कूपन कोड अपनी शर्तों के अधीन हैं, कभी भी वापस लिए जा सकते हैं और नकद में नहीं बदले जा सकते। ऑफ़र की छूट हम वहन करते हैं — यह केवल ऑनलाइन भाग घटाती है, पंडित जी की दक्षिणा कभी कम नहीं होती।'] },
      { id: 'cancel', h: '7. रद्दीकरण और रिफ़ंड', body: ['रद्दीकरण, रिफ़ंड और सामग्री वापसी हमारी रद्दीकरण और रिफ़ंड नीति के अनुसार होते हैं, जो इन शर्तों का हिस्सा है।'] },
      { id: 'conduct', h: '8. आपका आचरण', body: ['प्लेटफ़ॉर्म का दुरुपयोग न करें, किसी को परेशान न करें, गैरकानूनी या आपत्तिजनक सामग्री न डालें, बुकिंग को प्लेटफ़ॉर्म से बाहर ले जाने या सुरक्षा में बाधा डालने का प्रयास न करें। पंडित जी का सम्मान करें और पूजा के लिए सुरक्षित स्थान दें।'] },
      { id: 'content', h: '9. समीक्षाएँ और सामग्री', body: ['समीक्षाएँ ईमानदार और आपके अपने अनुभव पर होनी चाहिए। अपमानजनक, विषय से हटकर या संपर्क विवरण वाली समीक्षाएँ हम छिपा सकते हैं। आपके द्वारा डाली गई समीक्षाएँ और फ़ोटो प्लेटफ़ॉर्म पर दिखाने की अनुमति आप हमें देते हैं।'] },
      { id: 'liability', h: '10. दायित्व की सीमा', body: [`पंडित जी अपनी परंपरा और प्रशिक्षण के अनुसार पूजा करते हैं; धार्मिक अनुष्ठानों के परिणाम आस्था का विषय हैं और उनकी गारंटी नहीं दी जा सकती। कानून की अनुमति की सीमा तक, किसी बुकिंग या ऑर्डर से जुड़े दावे पर ${c.brand} का दायित्व उसके लिए आपके द्वारा दी गई राशि तक सीमित है। अप्रत्यक्ष हानि या हमारे नियंत्रण से बाहर की देरी के लिए हम उत्तरदायी नहीं हैं।`] },
      { id: 'law', h: '11. लागू कानून', body: ['इन शर्तों पर भारत के कानून लागू होते हैं। हमारे पंजीकृत कार्यालय के शहर (संपर्क पेज पर दिया गया) के न्यायालयों का अनन्य क्षेत्राधिकार होगा — आपके उपभोक्ता संरक्षण अधिकारों के अधीन।'] },
      { id: 'changes', h: '12. बदलाव', body: ['हम इन शर्तों को अपडेट कर सकते हैं; ऊपर दी गई तारीख नवीनतम संस्करण दर्शाती है। बदलाव के बाद उपयोग जारी रखने का अर्थ है कि आप उसे स्वीकार करते हैं। महत्वपूर्ण बदलाव साइट पर घोषित किए जाएँगे।'] },
      { id: 'contact', h: '13. संपर्क', body: [`प्रश्न हों तो ${c.email} पर लिखें या संपर्क पेज देखें।`] },
    ],
  }),
  privacy: (c) => ({
    title: 'गोपनीयता नीति',
    intro: `यह नीति बताती है कि ${c.legalName} (“${c.brand}”) कौन-सी व्यक्तिगत जानकारी, क्यों एकत्र करता है और आपके पास क्या विकल्प हैं। यह भारत के डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 और IT नियमों के अनुरूप लिखी गई है।`,
    sections: [
      { id: 'collect', h: '1. हम क्या एकत्र करते हैं', body: [['खाता विवरण: नाम, ईमेल, मोबाइल नंबर, प्रोफ़ाइल फ़ोटो, पसंदीदा भाषा।', 'बुकिंग और डिलीवरी विवरण: नक्शे पर आपके लगाए पिन सहित पते, बुकिंग के लिए संपर्क नाम और मोबाइल, पंडित जी के लिए नोट।', 'स्थान: केवल तब जब आप “मेरी वर्तमान लोकेशन” चुनते हैं (पते और पंचांग समय के लिए)।', 'पंडित जी: योग्यता, भाषाएँ, सेवा क्षेत्र, आधार स्थान, फ़ोटो और सत्यापन के लिए पहचान पत्र।', 'भक्त और पंडित जी की चैट, समीक्षाएँ और रेटिंग।', 'भुगतान रिकॉर्ड (राशि, स्थिति, Razorpay संदर्भ)। कार्ड, UPI और बैंक विवरण Razorpay संभालता है — हम इन्हें न प्राप्त करते हैं, न रखते हैं।']] },
      { id: 'use', h: '2. हम इसका उपयोग क्यों करते हैं', body: [['आपको पास के पंडित जी से जोड़ने और बुकिंग, डिलीवरी व भुगतान चलाने के लिए।', 'पंडित जी को सत्यापित करने और प्लेटफ़ॉर्म को सुरक्षित रखने के लिए।', 'बुकिंग अपडेट भेजने और आपकी सहायता के लिए।', 'कानूनी, कर और लेखा दायित्वों तथा विवाद समाधान के लिए।', 'समेकित आँकड़ों से सेवा सुधारने के लिए।']] },
      { id: 'share', h: '3. कौन क्या देखता है', body: [['बुकिंग पर विचार करते समय पंडित जी को केवल आपका नाम और क्षेत्र दिखता है; पूरा पता स्वीकार करने के बाद ही, और पूजा के 7 दिन बाद तक ही।', 'भक्तों और पंडित जी के बीच फ़ोन नंबर कभी साझा नहीं होते — वे ऐप की चैट में बात करते हैं। फ़ोन नंबर केवल यज्ञिका टीम देख सकती है।', 'सामग्री ऑर्डर के लिए डिलीवरी पता और संपर्क हमारे डिलीवरी साथी को मिलता है।', 'हमारी ओर से डेटा संसाधित करने वाले सेवा प्रदाता: Supabase (सुरक्षित डेटाबेस और होस्टिंग), Razorpay (भुगतान), Meta का WhatsApp (आपके मोबाइल नंबर पर साइन-इन कोड), Brevo (साइन-इन ईमेल) और OpenStreetMap / Nominatim (नक्शा और पता खोज — सीधे आपके ब्राउज़र से)।', 'कानून द्वारा आवश्यक होने पर सरकारी प्राधिकरण।'], 'हम आपका व्यक्तिगत डेटा नहीं बेचते।'] },
      { id: 'keep', h: '4. हम इसे कितने समय रखते हैं', body: ['खाता सक्रिय रहने तक खाता डेटा रखा जाता है। बुकिंग, भुगतान और इनवॉइस रिकॉर्ड कर और लेखा कानून के अनुसार (आमतौर पर 8 वर्ष) रखे जाते हैं। पंडित जी के पहचान पत्र उनके पंजीकृत रहने तक और उसके बाद सुरक्षा व विवाद समाधान के लिए कुछ समय तक रखे जाते हैं।'] },
      { id: 'security', h: '5. सुरक्षा', body: ['डेटा ट्रांज़िट में एन्क्रिप्ट होता है, भूमिका के अनुसार पहुँच सीमित है, पहचान पत्र निजी रूप से रखे जाते हैं और हर एडमिन कार्रवाई दर्ज होती है। कोई भी प्रणाली पूर्णतः सुरक्षित नहीं, पर हम आपके डेटा की रक्षा का प्रयास करते हैं और उल्लंघन होने पर कानून के अनुसार आपको व प्राधिकरणों को सूचित करेंगे।'] },
      { id: 'rights', h: '6. आपके अधिकार', body: [`आप ऐप में अपनी प्रोफ़ाइल और पते कभी भी देख व सुधार सकते हैं। अपने डेटा की प्रति, सुधार या खाता हटाने के लिए ${c.email} पर लिखें; कानूनन आवश्यक कुछ रिकॉर्ड रखे जा सकते हैं। वैकल्पिक उपयोगों के लिए दी गई सहमति आप कभी भी वापस ले सकते हैं।`] },
      { id: 'children', h: '7. बच्चे', body: ['यह सेवा वयस्कों के लिए है। बच्चों के संस्कारों (नामकरण, अक्षराभ्यास आदि) की बुकिंग माता-पिता या अभिभावक करते हैं।'] },
      { id: 'cookies', h: '8. कुकीज़', body: ['हम केवल आवश्यक कुकीज़ का उपयोग करते हैं: आपको साइन-इन रखने और आपकी भाषा याद रखने के लिए। विज्ञापन कुकीज़ का उपयोग नहीं करते।'] },
      { id: 'grievance', h: '9. शिकायत अधिकारी', body: [`गोपनीयता से जुड़ी किसी भी चिंता या शिकायत के लिए हमारे शिकायत अधिकारी से ${c.email} पर संपर्क करें (विवरण संपर्क पेज पर)। हम 48 घंटे में उत्तर देते हैं और 30 दिनों में समाधान का प्रयास करते हैं।`] },
      { id: 'updates', h: '10. अपडेट', body: ['हम इस नीति को अपडेट कर सकते हैं; ऊपर दी गई तारीख नवीनतम संस्करण दर्शाती है। महत्वपूर्ण बदलाव साइट पर घोषित किए जाएँगे।'] },
      { id: 'deletion', h: '11. अपना खाता हटाना', body: [{ before: 'आप अपनी प्रोफ़ाइल से कभी भी स्वयं अपना खाता हटा सकते हैं। क्या हटाया जाता है, क्या रखा जाता है और साइन इन न कर पाने पर हमसे कैसे कहें — यह ', href: '/account-deletion', label: 'खाता हटाने वाले पेज', after: ' पर बताया गया है।' }] },
    ],
  }),
  refund: (c) => ({
    title: 'रद्दीकरण और रिफ़ंड नीति',
    intro: `${c.brand} पर पूजा बुकिंग, सामग्री ऑर्डर और पंडित जी के जुड़ाव शुल्क के लिए रद्दीकरण और रिफ़ंड कैसे होते हैं।`,
    sections: [
      { id: 'pooja', h: '1. पूजा बुकिंग — आपके द्वारा रद्द करने पर', body: [[`किसी पंडित जी के स्वीकार करने से पहले, या मुहूर्त से कम से कम ${c.freeH} घंटे पहले रद्दीकरण निःशुल्क है।`, `मुहूर्त से ${c.lastH} से ${c.freeH} घंटे पहले: बुकिंग राशि का ${c.latePct}% रद्दीकरण शुल्क के रूप में रखा जाता है।`, `मुहूर्त से ${c.lastH} घंटे से कम पहले, या पंडित जी के निकल पड़ने के बाद: बुकिंग राशि का ${c.lastPct}% रखा जाता है।`, 'शुल्क कभी भी आपके भुगतान से अधिक नहीं होता, और पंडित जी द्वारा रखे गए समय के लिए उन्हें दिया जाता है।', 'पूजा शुरू होने के बाद बुकिंग रद्द नहीं की जा सकती।', 'दक्षिणा भेंट वापस नहीं होती।', 'रिफ़ंड केवल ऑनलाइन दी गई राशि (बुकिंग राशि और सामग्री किट) पर लागू होता है। दक्षिणा का बकाया पूजा के बाद ही पंडित जी को दिया जाता है, इसलिए रद्द बुकिंग के लिए आप उसे कभी नहीं देते।'], 'रद्दीकरण पक्का करने से पहले ऐप सटीक शुल्क और रिफ़ंड राशि दिखाता है।'] },
      { id: 'ours', h: '2. हमारे या पंडित जी द्वारा रद्द करने पर', body: ['यदि हम या पंडित जी रद्द करें, या पंडित जी न आएँ और दूसरे की व्यवस्था न हो सके, तो आपकी पूरी भुगतान राशि वापस की जाती है।'] },
      { id: 'samagri', h: '3. सामग्री ऑर्डर', body: [['होम डिलीवरी ऑर्डर पैक होने तक निःशुल्क रद्द किए जा सकते हैं — पूरा रिफ़ंड मिलता है।', 'पूजा सामग्री उपभोग की वस्तु है, इसलिए डिलीवरी के बाद वापसी नहीं होती।', 'क्षतिग्रस्त, गलत या कम वस्तुएँ: डिलीवरी के 48 घंटे में (फूल, फल, पत्ते और दूध उत्पादों के लिए 24 घंटे में) फ़ोटो के साथ हमारी हेल्पलाइन या ईमेल पर बताएँ। हम बदली हुई वस्तु भेजेंगे या उन वस्तुओं का रिफ़ंड देंगे।', 'पंडित जी द्वारा लाई जाने वाली किट बुकिंग के साथ चलती है: बुकिंग रद्द होने पर किट भी रद्द होकर रिफ़ंड होती है।']] },
      { id: 'joining', h: '4. पंडित जी का जुड़ाव शुल्क', body: [`समीक्षा के दौरान आवेदन वापस लेने पर, या आवेदन स्वीकृत न होने पर ${c.joiningFee} का जुड़ाव शुल्क पूरा वापस किया जाता है। प्रोफ़ाइल स्वीकृत होने के बाद यह वापस नहीं होता।`] },
      { id: 'how', h: '5. रिफ़ंड कैसे मिलता है', body: [['रिफ़ंड मूल भुगतान माध्यम में — आमतौर पर 5–7 कार्य दिवसों में (UPI अक्सर जल्दी)। नकद में दी गई राशि बैंक ट्रांसफ़र या UPI से लौटाई जाती है।', 'यज्ञिका की UPI ID पर सीधे किए गए भुगतान UPI (या बैंक ट्रांसफ़र) से आपको लौटाए जाते हैं — आमतौर पर 5–7 कार्य दिवसों में।', `भुगतान गेटवे शुल्क ${c.brand} वहन करता है; आपको पूरी रिफ़ंड राशि मिलती है।`, 'यदि पैसा कटा पर भुगतान विफल रहा, या दो बार कटा, तो बैंक 5–7 कार्य दिवसों में अपने-आप लौटा देता है। ऐसा न हो तो लेन-देन संदर्भ के साथ हमसे संपर्क करें।']] },
      { id: 'help', h: '6. सहायता चाहिए?', body: [`${c.email} पर लिखें या हमारी हेल्पलाइन पर कॉल करें (संपर्क पेज देखें)।`] },
    ],
  }),
  shipping: (c) => ({
    title: 'शिपिंग और डिलीवरी नीति',
    intro: `${c.brand} पूजा सामग्री कैसे पहुँचाता है।`,
    sections: [
      { id: 'where', h: '1. हम कहाँ डिलीवर करते हैं', body: ['हम उन शहरों और क्षेत्रों में डिलीवरी करते हैं जहाँ अभी सेवा देते हैं। आपके पते पर डिलीवरी संभव है या नहीं, यह चेकआउट पर पता चलता है; न हो तो पंडित जी बुक करके सामग्री उनके साथ मँगवा सकते हैं।'] },
      { id: 'when', h: '2. डिलीवरी का समय', body: ['ऑर्डर आमतौर पर एक कार्य दिवस में भेजे जाते हैं और सेवा वाले शहरों में 1–3 दिनों में पहुँचते हैं। आपके पते का अनुमान चेकआउट पर दिखाया जाता है। फूल, फल और पत्ते डिलीवरी के समय के पास ताज़े लिए जाते हैं।'] },
      { id: 'fees', h: '3. डिलीवरी शुल्क', body: [`प्रति ऑर्डर डिलीवरी शुल्क ${c.deliveryFee} है; ${c.freeMin} या अधिक की वस्तुओं वाले ऑर्डर पर डिलीवरी निःशुल्क है। सटीक शुल्क भुगतान से पहले दिखाया जाता है।`] },
      { id: 'kits', h: '4. पंडित जी द्वारा लाई गई किट', body: ['बुकिंग में “पंडित जी सामग्री लाएँगे” चुनने पर किट पूजा के दिन पंडित जी के साथ आती है — अलग डिलीवरी या डिलीवरी शुल्क नहीं।'] },
      { id: 'tracking', h: '5. ट्रैकिंग और प्राप्ति', body: ['“मेरे ऑर्डर” में आप अपना ऑर्डर (ऑर्डर हुआ → पैक हुआ → रास्ते में → डिलीवर) देख सकते हैं। डिलीवरी पर वस्तुएँ जाँच लें; क्षतिग्रस्त, गलत या कम वस्तुओं की सूचना रद्दीकरण और रिफ़ंड नीति के अनुसार दें।'] },
      { id: 'contact', h: '6. संपर्क', body: [`डिलीवरी से जुड़े प्रश्न: ${c.email} या हमारी हेल्पलाइन (संपर्क पेज देखें)।`] },
    ],
  }),
};

// ---- Account deletion (Google Play / App Store requirement) ----
function deletionEn(c: LegalCtx): LegalDoc {
  return {
    title: 'Account deletion',
    intro: `How to delete your ${c.brand} account, what is deleted, and what is kept.`,
    sections: [
      {
        id: 'how',
        h: '1. Delete your account yourself',
        body: [
          [
            `Sign in to the ${c.brand} app or website with your account.`,
            'Open your Profile. (Pandits whose profile isn’t active yet: open the verification page.)',
            'At the bottom, under “Delete my account”, choose Delete my account.',
            'Read what will be deleted, type the word DELETE and confirm. Your account is deleted straight away and you are signed out.',
          ],
          'If something is still open — a pooja that hasn’t happened yet, a Samagri order on its way, a refund still due to you, or (for Pandits) a payout we still owe you — we show what to finish first, so that nobody loses money.',
        ],
      },
      {
        id: 'deleted',
        h: '2. What is deleted',
        body: [
          [
            'Your name, email address, phone number and profile photo',
            'Your saved addresses and the exact addresses and contact details on your bookings and orders',
            'Your chat messages',
            'For Pandits: your Pandit profile, bio and ID proof',
            'Your sign-in — the account can no longer be used',
          ],
        ],
      },
      {
        id: 'kept',
        h: '3. What is kept, and for how long',
        body: [
          [
            'Records of bookings, payments, refunds and payouts (amounts, dates, pooja) — kept without your name or contact details for as long as required by law (Indian tax and accounting rules require such records to be kept for several years, up to 8).',
            'Reviews you wrote stay with the name “Devotee” and without their text, so Pandits’ ratings remain correct.',
          ],
          'These records can no longer be linked to you by name, email or phone number.',
        ],
      },
      {
        id: 'request',
        h: '4. Can’t sign in?',
        body: c.requestEmail
          ? [`Email ${c.requestEmail} from the email address of your account and ask us to delete it. We confirm the request and delete the account within 30 days. If you signed in with a phone number, mention that number.`]
          : [{ before: 'Contact us from the email address or phone number of your account and ask us to delete it — see the ', href: '/contact', label: 'Contact page', after: '. We confirm the request and delete the account within 30 days.' }],
      },
    ],
  };
}

function deletionTe(c: LegalCtx): LegalDoc {
  return {
    title: 'ఖాతా తొలగింపు',
    intro: `మీ ${c.brand} ఖాతాను ఎలా తొలగించాలి, ఏవి తొలగించబడతాయి, ఏవి ఉంచబడతాయి.`,
    sections: [
      {
        id: 'how',
        h: '1. మీ ఖాతాను మీరే తొలగించండి',
        body: [
          [
            `మీ ఖాతాతో ${c.brand} యాప్ లేదా వెబ్‌సైట్‌లో సైన్ ఇన్ చేయండి.`,
            'మీ ప్రొఫైల్ తెరవండి. (ప్రొఫైల్ ఇంకా యాక్టివ్ కాని పండితులు: ధృవీకరణ పేజీ తెరవండి.)',
            'కింద “నా ఖాతాను తొలగించు” విభాగంలో నా ఖాతాను తొలగించు ఎంచుకోండి.',
            'ఏవి తొలగించబడతాయో చదివి, DELETE అనే పదం టైప్ చేసి నిర్ధారించండి. మీ ఖాతా వెంటనే తొలగించబడుతుంది, మీరు సైన్ అవుట్ అవుతారు.',
          ],
          'ఏదైనా ఇంకా పూర్తి కాకపోతే — ఇంకా జరగని పూజ, దారిలో ఉన్న సామగ్రి ఆర్డర్, మీకు రావాల్సిన రీఫండ్, లేదా (పండితులకు) మేము చెల్లించాల్సిన మొత్తం — ఎవరూ డబ్బు నష్టపోకుండా ముందుగా ఏమి పూర్తి చేయాలో చూపిస్తాం.',
        ],
      },
      {
        id: 'deleted',
        h: '2. ఏవి తొలగించబడతాయి',
        body: [
          [
            'మీ పేరు, ఈమెయిల్, ఫోన్ నంబర్, ప్రొఫైల్ ఫోటో',
            'మీరు సేవ్ చేసిన చిరునామాలు, మీ బుకింగ్‌లు, ఆర్డర్లలోని పూర్తి చిరునామాలు, సంప్రదింపు వివరాలు',
            'మీ చాట్ సందేశాలు',
            'పండితులకు: మీ పండిత ప్రొఫైల్, పరిచయం, గుర్తింపు పత్రం',
            'మీ సైన్-ఇన్ — ఆ ఖాతాను ఇక ఉపయోగించలేరు',
          ],
        ],
      },
      {
        id: 'kept',
        h: '3. ఏవి ఉంచబడతాయి, ఎంతకాలం',
        body: [
          [
            'బుకింగ్‌లు, చెల్లింపులు, రీఫండ్‌లు, పేఔట్‌ల రికార్డులు (మొత్తాలు, తేదీలు, పూజ) — మీ పేరు, సంప్రదింపు వివరాలు లేకుండా, చట్టం కోరినంత కాలం ఉంచబడతాయి (భారత పన్ను, లెక్కల నిబంధనల ప్రకారం ఇవి కొన్నేళ్లు, 8 సంవత్సరాల వరకు ఉంచాలి).',
            'మీరు రాసిన సమీక్షలు “భక్తులు” అనే పేరుతో, వ్యాఖ్యలు లేకుండా ఉంటాయి — పండితుల రేటింగ్ సరిగా ఉండేందుకు.',
          ],
          'ఈ రికార్డులను ఇక మీ పేరు, ఈమెయిల్ లేదా ఫోన్ నంబర్‌తో అనుసంధానించలేరు.',
        ],
      },
      {
        id: 'request',
        h: '4. సైన్ ఇన్ చేయలేకపోతున్నారా?',
        body: c.requestEmail
          ? [`మీ ఖాతా ఈమెయిల్ చిరునామా నుండి ${c.requestEmail} కు రాసి, ఖాతాను తొలగించమని అడగండి. అభ్యర్థనను నిర్ధారించి 30 రోజుల్లో ఖాతాను తొలగిస్తాం. మీరు ఫోన్ నంబర్‌తో సైన్ ఇన్ చేసేవారైతే, ఆ నంబర్‌ను తెలియజేయండి.`]
          : [{ before: 'మీ ఖాతా ఈమెయిల్ లేదా ఫోన్ నంబర్ నుండి మమ్మల్ని సంప్రదించి ఖాతాను తొలగించమని అడగండి — ', href: '/contact', label: 'సంప్రదింపు పేజీ', after: ' చూడండి. అభ్యర్థనను నిర్ధారించి 30 రోజుల్లో ఖాతాను తొలగిస్తాం.' }],
      },
    ],
  };
}

function deletionHi(c: LegalCtx): LegalDoc {
  return {
    title: 'खाता हटाना',
    intro: `अपना ${c.brand} खाता कैसे हटाएँ, क्या हटाया जाता है और क्या रखा जाता है।`,
    sections: [
      {
        id: 'how',
        h: '1. अपना खाता स्वयं हटाएँ',
        body: [
          [
            `अपने खाते से ${c.brand} ऐप या वेबसाइट पर साइन इन करें।`,
            'अपनी प्रोफ़ाइल खोलें। (जिन पंडित जी की प्रोफ़ाइल अभी सक्रिय नहीं है: सत्यापन पेज खोलें।)',
            'नीचे “मेरा खाता हटाएँ” भाग में मेरा खाता हटाएँ चुनें।',
            'क्या हटाया जाएगा पढ़ें, DELETE शब्द लिखें और पुष्टि करें। आपका खाता तुरंत हट जाता है और आप साइन आउट हो जाते हैं।',
          ],
          'यदि कुछ अभी खुला है — कोई पूजा जो अभी होनी है, रास्ते में सामग्री ऑर्डर, आपको मिलने वाला रिफ़ंड, या (पंडित जी के लिए) हमारी ओर से बकाया भुगतान — तो हम दिखाते हैं कि पहले क्या पूरा करना है, ताकि किसी का पैसा न अटके।',
        ],
      },
      {
        id: 'deleted',
        h: '2. क्या हटाया जाता है',
        body: [
          [
            'आपका नाम, ईमेल, फ़ोन नंबर और प्रोफ़ाइल फ़ोटो',
            'आपके सहेजे पते और आपकी बुकिंग व ऑर्डर के पूरे पते और संपर्क विवरण',
            'आपके चैट संदेश',
            'पंडित जी के लिए: आपकी पंडित प्रोफ़ाइल, परिचय और पहचान पत्र',
            'आपका साइन-इन — यह खाता फिर इस्तेमाल नहीं हो सकता',
          ],
        ],
      },
      {
        id: 'kept',
        h: '3. क्या रखा जाता है, और कितने समय तक',
        body: [
          [
            'बुकिंग, भुगतान, रिफ़ंड और भुगतान-वितरण के रिकॉर्ड (राशि, तारीख, पूजा) — आपके नाम या संपर्क विवरण के बिना, कानून के अनुसार आवश्यक अवधि तक रखे जाते हैं (भारतीय कर व लेखा नियमों के अनुसार ऐसे रिकॉर्ड कुछ वर्षों तक, 8 वर्ष तक, रखने होते हैं)।',
            'आपकी लिखी समीक्षाएँ “भक्त” नाम से, बिना टिप्पणी के रहती हैं — ताकि पंडित जी की रेटिंग सही रहे।',
          ],
          'इन रिकॉर्ड को अब आपके नाम, ईमेल या फ़ोन नंबर से नहीं जोड़ा जा सकता।',
        ],
      },
      {
        id: 'request',
        h: '4. साइन इन नहीं कर पा रहे?',
        body: c.requestEmail
          ? [`अपने खाते के ईमेल पते से ${c.requestEmail} पर लिखें और खाता हटाने को कहें। हम अनुरोध की पुष्टि करके 30 दिनों में खाता हटा देंगे। यदि आप फ़ोन नंबर से साइन इन करते थे, तो वह नंबर बताएँ।`]
          : [{ before: 'अपने खाते के ईमेल या फ़ोन नंबर से हमसे संपर्क करें और खाता हटाने को कहें — ', href: '/contact', label: 'संपर्क पेज', after: ' देखें। हम अनुरोध की पुष्टि करके 30 दिनों में खाता हटा देंगे।' }],
      },
    ],
  };
}

const ALL: Record<Locale, Record<LegalPage, Builder>> = {
  en: { ...en, deletion: deletionEn },
  te: { ...te, deletion: deletionTe },
  hi: { ...hi, deletion: deletionHi },
};

/** Contact page labels. */
export interface ContactText {
  title: string;
  intro: string;
  helpline: string;
  helplineText: string;
  call: string;
  whatsapp: string;
  hours: string;
  email: string;
  emailText: string;
  office: string;
  legalName: string;
  address: string;
  gstin: string;
  grievance: string;
  grievanceText: string;
  response: string;
  responseItems: string[];
  pandits: string;
  panditsText: string;
}

export const CONTACT: Record<Locale, (c: { email: string }) => ContactText> = {
  en: (c) => ({
    title: 'Contact us',
    intro: 'We are happy to help with bookings, payments, Samagri orders and Pandit registration.',
    helpline: 'Helpline',
    helplineText: 'Call us for help with a booking or to ask about a pooja that is not listed.',
    call: 'Call',
    whatsapp: 'WhatsApp',
    hours: 'Hours: {hours}',
    email: 'Email',
    emailText: 'Write to us any time — please include your booking or order code if you have one.',
    office: 'Registered office',
    legalName: 'Legal name',
    address: 'Address',
    gstin: 'GSTIN',
    grievance: 'Grievance officer',
    grievanceText: `For complaints, privacy requests or concerns about a Pandit, write to the Grievance officer at ${c.email}. We acknowledge within 48 hours and aim to resolve within 30 days.`,
    response: 'How quickly we reply',
    responseItems: ['Helpline: during the hours shown above.', 'Email: within one working day.', 'Refund questions: please share the booking or order code and the payment reference.'],
    pandits: 'For Pandits',
    panditsText: 'Questions about registration, verification, jobs or payouts? Use the same email or helpline and mention that you are a Pandit.',
  }),
  te: (c) => ({
    title: 'మమ్మల్ని సంప్రదించండి',
    intro: 'బుకింగ్‌లు, చెల్లింపులు, సామగ్రి ఆర్డర్లు, పండితుల నమోదు — దేనికైనా సహాయం చేయడానికి మేము సిద్ధంగా ఉన్నాం.',
    helpline: 'హెల్ప్‌లైన్',
    helplineText: 'బుకింగ్‌కు సహాయం కోసం లేదా జాబితాలో లేని పూజ గురించి అడగడానికి మాకు కాల్ చేయండి.',
    call: 'కాల్ చేయండి',
    whatsapp: 'WhatsApp',
    hours: 'సమయం: {hours}',
    email: 'ఈమెయిల్',
    emailText: 'ఎప్పుడైనా మాకు రాయండి — మీ బుకింగ్ లేదా ఆర్డర్ కోడ్ ఉంటే జత చేయండి.',
    office: 'రిజిస్టర్డ్ కార్యాలయం',
    legalName: 'చట్టపరమైన పేరు',
    address: 'చిరునామా',
    gstin: 'GSTIN',
    grievance: 'ఫిర్యాదుల అధికారి',
    grievanceText: `ఫిర్యాదులు, గోప్యతా అభ్యర్థనలు లేదా పండితుల గురించిన సమస్యల కోసం ఫిర్యాదుల అధికారికి ${c.email} లో రాయండి. 48 గంటల్లో స్పందిస్తాం, 30 రోజుల్లో పరిష్కరించడానికి ప్రయత్నిస్తాం.`,
    response: 'మేము ఎంత త్వరగా స్పందిస్తాం',
    responseItems: ['హెల్ప్‌లైన్: పైన చూపిన సమయాల్లో.', 'ఈమెయిల్: ఒక పని దినంలో.', 'రీఫండ్ సందేహాలు: బుకింగ్ లేదా ఆర్డర్ కోడ్, చెల్లింపు సూచనను పంపండి.'],
    pandits: 'పండితుల కోసం',
    panditsText: 'నమోదు, ధృవీకరణ, పనులు లేదా చెల్లింపుల గురించి సందేహాలా? ఇదే ఈమెయిల్ లేదా హెల్ప్‌లైన్ ఉపయోగించి, మీరు పండితులని తెలియజేయండి.',
  }),
  hi: (c) => ({
    title: 'संपर्क करें',
    intro: 'बुकिंग, भुगतान, सामग्री ऑर्डर और पंडित जी के पंजीकरण — हर बात में हम मदद के लिए तैयार हैं।',
    helpline: 'हेल्पलाइन',
    helplineText: 'बुकिंग में मदद के लिए या सूची में न दिखने वाली पूजा के बारे में पूछने के लिए हमें कॉल करें।',
    call: 'कॉल करें',
    whatsapp: 'WhatsApp',
    hours: 'समय: {hours}',
    email: 'ईमेल',
    emailText: 'कभी भी लिखें — बुकिंग या ऑर्डर कोड हो तो साथ में भेजें।',
    office: 'पंजीकृत कार्यालय',
    legalName: 'कानूनी नाम',
    address: 'पता',
    gstin: 'GSTIN',
    grievance: 'शिकायत अधिकारी',
    grievanceText: `शिकायत, गोपनीयता अनुरोध या पंडित जी से जुड़ी चिंता के लिए शिकायत अधिकारी को ${c.email} पर लिखें। हम 48 घंटे में उत्तर देते हैं और 30 दिनों में समाधान का प्रयास करते हैं।`,
    response: 'हम कितनी जल्दी जवाब देते हैं',
    responseItems: ['हेल्पलाइन: ऊपर दिए गए समय में।', 'ईमेल: एक कार्य दिवस में।', 'रिफ़ंड से जुड़े प्रश्न: बुकिंग या ऑर्डर कोड और भुगतान संदर्भ भेजें।'],
    pandits: 'पंडित जी के लिए',
    panditsText: 'पंजीकरण, सत्यापन, काम या भुगतान के बारे में प्रश्न? यही ईमेल या हेल्पलाइन इस्तेमाल करें और बताएँ कि आप पंडित जी हैं।',
  }),
};

export function legalDoc(page: LegalPage, locale: Locale, ctx: LegalCtx): LegalDoc {
  return ALL[locale][page](ctx);
}
