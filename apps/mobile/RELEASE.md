# Releasing the Yagnika app

A step-by-step guide for Windows, written for someone who has not built a phone app before. The
builds run in Expo's cloud (EAS Build), so you do **not** need Android Studio, Xcode or a Mac.

Commands are for **PowerShell**, run from the `apps\mobile` folder of the repository. Because the C:
drive is nearly full, start every PowerShell session with:

```powershell
cd D:\yagnika\apps\mobile
$env:npm_config_cache='D:\npm-cache'; $env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
```

We always use `npx.cmd eas-cli@latest …` (nothing is installed globally on C:). Any EAS CLI 16 or
newer works with this project (Expo SDK 58); `@latest` always satisfies that.

---

## 1. One-time setup

1. **Create a free Expo account** at https://expo.dev/signup (an organisation is optional).
2. **Log in from the computer**
   ```powershell
   npx.cmd eas-cli@latest login
   ```
3. **Link the project to your account** (writes `extra.eas.projectId` and `owner` into `app.json` —
   commit that change):
   ```powershell
   npx.cmd eas-cli@latest init
   ```
4. **Store the app's configuration in EAS** (never in git). These three values are baked into the
   app at build time. The URL and anon key are public by design, but we still keep them out of the
   repository. Use your hosted Supabase project (Supabase dashboard → Project Settings → API) and
   the website's address:
   ```powershell
   foreach ($envName in 'preview','production') {
     npx.cmd eas-cli@latest env:create --environment $envName --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR-PROJECT-REF.supabase.co" --visibility plaintext --non-interactive
     npx.cmd eas-cli@latest env:create --environment $envName --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "YOUR-ANON-KEY" --visibility sensitive --non-interactive
     npx.cmd eas-cli@latest env:create --environment $envName --name EXPO_PUBLIC_SITE_URL --value "https://yagnika-nu.vercel.app" --visibility plaintext --non-interactive
   }
   npx.cmd eas-cli@latest env:list --environment production
   ```
   `eas.json` picks the matching environment for each build profile (`preview` → preview,
   `production` → production). To change a value later: `npx.cmd eas-cli@latest env:update`.
   If a build starts without these, the app opens on a "Configuration needed" screen instead of crashing.

5. **Supabase dashboard → Authentication → URL Configuration → Redirect URLs** — add:
   - `yagnika://auth/callback` — Google sign-in in the installed app (and email links, if you ever use them)
   - `exp://**` — only if you also test with Expo Go during development

   Google sign-in additionally needs the Google provider enabled in Supabase (Authentication →
   Providers → Google) with an OAuth client whose authorised redirect URI is
   `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`. Email sign-in uses 6-digit codes, so it
   works without any redirect.

6. **Website → Admin → Settings**: fill in the support email, helpline number and business details
   (legal name, address, GSTIN). The app shows them on sign-in, the profile, receipts and the
   account-deletion screen, and simply hides each line while it is empty.

7. **Payments** return to the app through the `payment-return` Edge Function to
   `yagnika://payment-complete`; `create-payment` and `payment-return` already accept the `yagnika://`
   scheme. In the hosted project, set the Edge Function secrets (Razorpay keys, webhook secret) as
   described in `supabase/functions/.env.example`, and register the Razorpay webhook.

> The app lives in a monorepo and uses `packages/shared` via a `file:` dependency. EAS uploads the
> whole git repository and builds in `apps/mobile`, so nothing extra is needed — just make sure your
> changes are committed (EAS builds what git sees; `.env` files are never uploaded).

---

## 2. A shareable APK (free) — share on WhatsApp

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

- The first time, answer **Yes** when asked to generate an Android keystore (EAS stores it safely;
  keep using the same Expo account so updates install over older versions).
- The build takes ~10–20 minutes (free accounts may wait in a queue). When it finishes, the terminal
  and https://expo.dev show an **install link / QR code** and a download for the `.apk` file.
- **Share**: send the link (or the `.apk` file) on WhatsApp.
- **Install on an Android phone**: open the link → download → tap the file → if Android says the
  source isn't allowed, tap **Settings → Allow from this source** → back → **Install**. Updates:
  build again and install the new APK over the old one.

---

## 3. Google Play Store

1. **Play Console account**: https://play.google.com/console — one-time US$25. A *personal*
   developer account must run a **closed test with at least 12 testers for 14 continuous days**
   before it can publish to production (organisation accounts are exempt; they need a D-U-N-S number).
2. **Create the app** (name "Yagnika", default language English (India), App, Free).
3. **Build the release bundle** (version code increments automatically, stored on EAS):
   ```powershell
   npx.cmd eas-cli@latest build -p android --profile production
   ```
4. **Upload**: the very first upload must be done by hand — Play Console → Testing → Internal
   testing → Create release → upload the `.aab` from the build page. After that, with a Google Cloud
   service account JSON key set up (https://docs.expo.dev/submit/android/):
   ```powershell
   npx.cmd eas-cli@latest submit -p android --profile production --latest
   ```
   (`eas.json` sends it to the **internal** track as a draft; promote it in the Play Console.)
5. Fill in **App content** (answers below), the **store listing**, then run the closed test
   (12+ testers, 14 days) and apply for production.

### Data safety form — answers for this app

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data encrypted in transit? | **Yes** (HTTPS to Supabase, Razorpay, OpenStreetMap) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — in the app (Profile → Delete my account) and at `https://yagnika-nu.vercel.app/account-deletion` (replace with your real site URL if it changes) |

**Data collected** (all: *collected*, *not processed ephemerally*, purposes **App functionality** and **Account management** unless noted):

| Category → type | Notes | Required? |
| --- | --- | --- |
| Personal info → **Name** | Profile, booking contact | Required |
| Personal info → **Email address** | Sign-in | Required (or phone) |
| Personal info → **Phone number** | Booking / delivery contact, Pandit profile. Never shown to the other party | Required for bookings |
| Personal info → **Address** | Pooja and delivery addresses | Required for bookings / orders |
| Personal info → **Other info** | Pandits: gotra, Vedic qualifications, ID proof, masked Aadhaar (last 4 digits only — full Aadhaar numbers are never stored) | Pandits only |
| Location → **Approximate location** and **Precise location** | Panchang timings, nearby Pandits, map pin for the pooja address, Pandit service area, and the Pandit's live position while "On the way" to a booking (shown only to that booking's devotee, deleted when the pooja starts). Foreground only — background location is blocked | Optional (address can be searched/typed; a map pin is still stored with bookings) |
| Photos and videos → **Photos** | Profile photo; Pandit ID proof images | Optional / Pandits |
| Files and docs → **Files and docs** | Pandit ID proof and masked-Aadhaar PDF | Pandits only |
| Messages → **Other in-app messages** | Booking chat between devotee and Pandit; Help & support chat with the Yagnika team | Optional |
| Financial info → **Purchase history** | Bookings, Samagri orders, payments, refunds | Required |
| Financial info → **Other financial info** | Pandits: bank account number + IFSC and/or UPI ID for payouts | Pandits only |
| App activity → **Other user-generated content** | Reviews and ratings | Optional |

Not collected: payment card / UPI details (entered on Razorpay's page, never in the app), contacts,
calendar, audio, health, device identifiers, advertising ID, crash analytics.

**Data shared**: **Yes** — Name, Email address and Phone number with **Razorpay** (payment processor)
to process payments (purpose: App functionality). The Pandit who accepts a booking sees the
devotee's name and pooja address (that is the service the user asked for). No data is sold or used
for advertising.

### Content rating (IARC questionnaire)

- Category: **All other app types** (Reference / Lifestyle).
- Violence, sexuality, language, controlled substances, gambling: **No**.
- **Users can interact / exchange information**: **Yes** — chat between a devotee and the Pandit
  of a booking (phone numbers are masked automatically; admins can review chats).
- **Shares user location with other users**: **Yes** — the pooja address is shared with the assigned Pandit, and the Pandit's live location is shown to that booking's devotee while the Pandit is on the way.
- **Digital purchases**: No — payments are for real-world services and physical goods (allowed
  outside Google Play Billing).
- Expected rating: Everyone / 3+ (may show "Users interact").

### Store listing text

**English**
- App name (≤30): `Yagnika – Book Pandit & Pooja`
- Short description (≤80): `Book verified Vedic Pandits for home poojas, with Panchang & Samagri.`
- Full description:

> Yagnika — sacred rites, rightly performed.
>
> Book a learned, verified Vedic Pandit for Gruhapravesam, Satyanarayana Vratham, Ganapathi Homam, Rudrabhishekam, Navagraha Shanti and many more poojas — performed at your home.
>
> • Verified Pandits: every Pandit's identity and Vedic training is checked before they can accept bookings. See their shakha, languages, experience, photo and reviews.
> • Muhurat-aware booking: today's Panchangam for your location, with Rahu Kaal avoided and Abhijit Muhurat highlighted.
> • Complete Samagri: an itemised checklist for every pooja. Arrange it yourself, have your Pandit bring a fresh kit, or get the items delivered home.
> • Live tracking: follow your Pandit from acceptance to arrival; a 4-digit OTP confirms it is really them at your door.
> • Private by design: phone numbers are never shared between you and your Pandit — talk through in-app chat.
> • Secure payments by Razorpay: pay an advance, the balance after the pooja, or offer Dakshina online.
> • Offers, receipts and a full history of your poojas and Samagri orders.
> • In English, తెలుగు and हिन्दी.
>
> For Pandits: receive nearby pooja requests in real time, set your own service radius, accept direct requests and track your earnings and payouts.

**తెలుగు**
- App name: `యాజ్ఞిక – పండితులు & పూజలు`
- Short description: `ఇంటి పూజలకు ధృవీకరించిన వైదిక పండితులు, పంచాంగం, సామగ్రి — అన్నీ ఒకేచోట.`
- Full description:

> యాజ్ఞిక — పవిత్ర కర్మలు, శాస్త్రోక్తంగా.
>
> గృహప్రవేశం, సత్యనారాయణ వ్రతం, గణపతి హోమం, రుద్రాభిషేకం, నవగ్రహ శాంతి మొదలైన పూజలను మీ ఇంట్లో జరిపించడానికి ధృవీకరించిన వైదిక పండితులను బుక్ చేయండి.
>
> • ధృవీకరించిన పండితులు: ప్రతి పండితుల గుర్తింపు, వైదిక శిక్షణను పరిశీలించిన తర్వాతే బుకింగ్‌లు అందుతాయి. శాఖ, భాషలు, అనుభవం, ఫోటో, సమీక్షలు చూడండి.
> • ముహూర్తానుసార బుకింగ్: మీ ప్రాంతానికి నేటి పంచాంగం; రాహుకాలం తప్పించి, అభిజిత్ ముహూర్తాన్ని సూచిస్తుంది.
> • సంపూర్ణ సామగ్రి: ప్రతి పూజకు వస్తువుల జాబితా. మీరే ఏర్పాటు చేసుకోండి, పండితులు కిట్ తెచ్చేలా చేయండి, లేదా ఇంటికే డెలివరీ పొందండి.
> • ప్రత్యక్ష ట్రాకింగ్: పండితులు అంగీకరించినప్పటి నుండి మీ ఇంటికి చేరే వరకు; 4 అంకెల OTPతో నిర్ధారణ.
> • గోప్యత: మీకూ పండితులకూ మధ్య ఫోన్ నంబర్లు పంచుకోబడవు — యాప్‌లోని చాట్ ద్వారా మాట్లాడండి.
> • Razorpay ద్వారా సురక్షిత చెల్లింపులు: అడ్వాన్స్, పూజ తర్వాత బాకీ, లేదా ఆన్‌లైన్ దక్షిణ.
> • ఆఫర్లు, రసీదులు, మీ పూజలు & సామగ్రి ఆర్డర్ల పూర్తి చరిత్ర.
> • English, తెలుగు, हिन्दी భాషల్లో.
>
> పండితులకు: దగ్గరలోని పూజా అభ్యర్థనలు ప్రత్యక్షంగా అందుకోండి, మీ సేవా పరిధిని నిర్ణయించుకోండి, మీ ఆదాయం & చెల్లింపులు చూసుకోండి.

**हिन्दी**
- App name: `याज्ञिक – पंडित व पूजा बुकिंग`
- Short description: `घर की पूजा के लिए सत्यापित वैदिक पंडित, पंचांग और सामग्री — सब एक ही जगह।`
- Full description:

> याज्ञिक — पवित्र अनुष्ठान, विधिपूर्वक।
>
> गृह प्रवेश, सत्यनारायण व्रत, गणपति होम, रुद्राभिषेक, नवग्रह शांति और कई अन्य पूजाओं के लिए अपने घर पर सत्यापित वैदिक पंडित जी को बुक करें।
>
> • सत्यापित पंडित: हर पंडित जी की पहचान और वैदिक प्रशिक्षण की जाँच के बाद ही वे बुकिंग ले सकते हैं। उनकी शाखा, भाषाएँ, अनुभव, फ़ोटो और समीक्षाएँ देखें।
> • मुहूर्त के अनुसार बुकिंग: आपके स्थान का आज का पंचांग; राहु काल से बचाव और अभिजित मुहूर्त की जानकारी।
> • पूरी सामग्री: हर पूजा की सामग्री सूची। स्वयं व्यवस्था करें, पंडित जी से किट मँगवाएँ, या घर पर डिलीवरी पाएँ।
> • लाइव ट्रैकिंग: स्वीकृति से आगमन तक; 4 अंकों का OTP पुष्टि करता है कि दरवाज़े पर वही पंडित जी हैं।
> • गोपनीयता: आपके और पंडित जी के बीच फ़ोन नंबर साझा नहीं होते — ऐप की चैट से बात करें।
> • Razorpay से सुरक्षित भुगतान: अग्रिम, पूजा के बाद शेष राशि, या ऑनलाइन दक्षिणा।
> • ऑफ़र, रसीदें और आपकी पूजाओं व सामग्री ऑर्डर का पूरा इतिहास।
> • English, తెలుగు और हिन्दी में।
>
> पंडित जी के लिए: आस-पास के पूजा अनुरोध तुरंत पाएँ, अपना सेवा क्षेत्र तय करें, सीधे अनुरोध स्वीकार करें और अपनी आय व भुगतान देखें।

Graphics you need: the app icon (`assets/icon.png`, 1024×1024 — Play wants 512×512, export a
copy), a 1024×500 feature graphic, and 2–8 phone screenshots (take them from the preview APK).

---

## 4. Apple App Store

1. **Apple Developer Program**: https://developer.apple.com/programs/ — US$99 per year.
2. **TODO before submitting to Apple — Sign in with Apple.** App Store Review Guideline 4.8 requires
   Sign in with Apple (or an equivalent privacy-focused option) because the app offers Google
   sign-in. This is not implemented yet: it needs `expo-apple-authentication`, the Apple provider
   enabled in Supabase and the capability on the App ID. (Android is not affected.)
3. Build and submit (EAS creates the certificates and provisioning profile for you; you sign in with
   your Apple ID when asked):
   ```powershell
   npx.cmd eas-cli@latest build -p ios --profile production
   npx.cmd eas-cli@latest submit -p ios --profile production --latest
   ```
   The app then appears in App Store Connect → TestFlight; fill in the listing (same texts as above),
   the App Privacy answers (same data as the Play form) and submit for review.
4. **Review notes / demo account**: reviewers must be able to sign in. Email sign-in sends a one-time
   code, so either give them a demo mailbox they can open, or configure a test phone number with a
   fixed code in Supabase (Authentication → Providers → Phone → test OTP) and put it in the review
   notes. Also explain that payments are for real-world pooja services and physical goods (Razorpay,
   allowed under guideline 3.1.3(e)), and that account deletion is in Profile → Delete my account.

---

## Version numbers

`app.json` → `version` (1.0.0) is the version users see; raise it for each store release. The
Android `versionCode` / iOS `buildNumber` are managed by EAS (`appVersionSource: "remote"`) and
increase automatically on every production build.
