# Yagnika — mobile app (Expo)

Devotee + Pandit app for Yagnika (याज्ञिक) — *Sacred rites, rightly performed.*
Expo SDK 58 · Expo Router (typed routes) · NativeWind 4 · Supabase. Runs entirely in **Expo Go**
(no native Razorpay / Google modules).

## Setup

```bash
# from the repo root: start Supabase (DB, auth, storage, realtime, edge functions)
npm run db:start            # supabase start
npm run functions:serve     # create-payment / payment-return / razorpay-webhook

cd apps/mobile
cp .env.example .env        # then fill in the two values
npm install
npm start                   # = expo start; scan the QR code with Expo Go
```

`.env`:

| Variable | Value |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Local: `http://<your-PC-LAN-IP>:54321` (a phone cannot reach `127.0.0.1`; the Android emulator can use `http://10.0.2.2:54321`). Hosted: `https://<ref>.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | The anon key printed by `supabase start` (or the hosted project's anon key) |
| `EXPO_PUBLIC_SITE_URL` | Optional. The website's origin (your real site URL, e.g. `https://yagnika-nu.vercel.app`, or `http://<LAN-IP>:3000` for the local Next.js server). Serves the bundled deity pictures (`/deities/*.webp`), opens the legal pages (`/terms`, `/privacy`, `/refund-policy`, `/shipping-policy`, `/contact`, `/account-deletion`) in the in-app browser, and identifies the app to OpenStreetMap. Unset → generated pooja artwork, legal links hidden. |

Env vars are inlined at bundle time — restart with `npx expo start -c` after changing them.
`@yagnika/shared` is consumed as TypeScript source via `file:../../packages/shared`; `metro.config.js`
watches that folder, so edits there hot-reload.

Scripts: `npm start`, `npm run android`, `npm run ios`, `npm run typecheck` (`tsc --noEmit`).
Typed routes are generated into `.expo/types` the first time `expo start` runs.

## Signing in

- **Email OTP** (works locally out of the box): codes arrive in Mailpit at http://127.0.0.1:54324.
  Seed accounts: `devotee@example.com`, `pandit.raghav@example.com`, `pandit.venkat@example.com`
  (active Pandits), `pandit.mukund@example.com` (awaiting payment + verification).
- **Phone OTP** (+91) needs an SMS provider (Twilio) enabled in `supabase/config.toml`; without one
  the app shows a clear "phone sign-in not enabled" message.
- **Google OAuth** uses `signInWithOAuth` + `WebBrowser.openAuthSessionAsync` with PKCE:
  1. Google Cloud Console → OAuth client (Web application). Authorized redirect URI:
     `http://<host>:54321/auth/v1/callback` (local) or `https://<ref>.supabase.co/auth/v1/callback`.
  2. Put the client id/secret in `supabase/.env` (see `supabase/.env.example`) and restart Supabase.
  3. The app's redirect is `Linking.createURL('auth/callback')` → `exp://<LAN-IP>:8081/--/auth/callback`
     in Expo Go, `yagnika://auth/callback` in a standalone build. Both are already allowed by
     `additional_redirect_urls` in `supabase/config.toml` (`exp://**`, `yagnika://auth/callback`).
     For a hosted project add the same URLs under Authentication → URL Configuration.

After first sign-in the user chooses **Devotee** or **Pandit** (permanent, via `set_my_role`).

## Payments (Razorpay Payment Links)

The app calls the `create-payment` edge function with `channel: 'mobile'`, opens the returned
`short_url` in an auth session, and returns via the `payment-return` function to
`Linking.createURL('payment-complete')`. It then shows **"Confirming payment…"** and waits for the
`payments` row to become `CAPTURED`/`FAILED` (realtime + 3 s polling, up to 3 min). The client never
marks anything paid — only the signature-verified `razorpay-webhook` does.

To test locally:

1. Fill `supabase/functions/.env` (Razorpay **test** keys, webhook secret) and set
   `PUBLIC_SUPABASE_URL=http://<your-LAN-IP>:54321` so the phone's browser can reach `payment-return`.
2. Expose the webhook publicly (e.g. `ngrok http 54321`) and register
   `https://<tunnel>/functions/v1/razorpay-webhook` in Razorpay Dashboard → Webhooks with events
   `payment_link.paid`, `payment.captured`, `payment.failed`.
3. Pay with Razorpay test UPI `success@razorpay` or a test card. Without a reachable webhook the
   payment stays "Confirming…" and then reports that confirmation is pending.

Flows that pay: booking advance (`BOOKING_ADVANCE`), balance after acceptance (`BOOKING_BALANCE`),
digital Dakshina tip after completion (`DAKSHINA_TIP`), Pandit onboarding fee (`PRIEST_ONBOARDING`),
Samagri home-delivery orders (`SAMAGRI_ORDER`). Bookings / orders fully covered by an offer (₹0)
skip payment.

## Languages

English, తెలుగు and हिन्दी. UI strings live in `src/i18n/`: `web/*.ts` is a verbatim snapshot of the
website's devotee / Pandit dictionary sections (regenerate with `npm run i18n:sync` when the site's
wording changes), `app/*.ts` holds mobile-only strings; both are type-checked so `te` / `hi` can't
miss a key. Catalog content uses `localized()`, statuses / errors the shared `*_I18N` tables. The
choice is stored on the device and in `profiles.preferred_language`. `components/ui/AppText.tsx`
renders Telugu / Devanagari runs in Noto Sans Telugu / Devanagari (loaded in `app/_layout.tsx`).

## Maps

`components/map/MapPicker.tsx` hosts Leaflet + OpenStreetMap tiles in `react-native-webview`
(no API key, works in Expo Go). Address search / reverse geocoding use Nominatim from the phone,
following its usage policy (search on submit only, ≤ 1 request/s, cached, `countrycodes=in`). If the
map can't load, GPS and the typed fields still work.

## Structure

```
src/app/                 Expo Router routes
  (auth)/                sign-in, verify (OTP)
  role.tsx               Devotee / Pandit selection
  language.tsx           first-run language choice
  (devotee)/(tabs)/      home (Panchang, offers), poojas, bookings, profile
  (devotee)/             pooja/[slug] (Samagri cart), book/[slug], priest/[id], booking/[id], booking/chat/[id],
                         addresses, samagri/checkout, orders/, orders/[id], history
  (priest)/(tabs)/       leads (radar), jobs, earnings (balance + payouts), account
  (priest)/              onboarding, activation (fee, review, suspended), job/[id], job/chat/[id], past-jobs, payouts
  auth/callback.tsx, payment-complete.tsx   deep-link landings
src/components/          map/ (Leaflet picker), samagri/ (cart, orders), offers/, media/ (pooja & Samagri pictures),
                         history/, priest/, plus Helpline, Legal, Notices, RefundStatus, LanguageSwitcher …
src/components/brand/    Logo, Mandala, Diya, TempleArch, AnimatedSplash, Divider
src/components/ui/       AppText (Indic fonts), buttons, cards, fields, sheets, states
src/i18n/                dictionaries (web snapshot + mobile-only), formatting, runtime locale
src/lib/                 supabase client, api (all RPCs/tables), geocode, receipt (PDF), auth, errors, polyfills
src/hooks/               useAsync, usePaged, useRealtime, usePayment, usePoojaCart, useOfferPreview, useReceipt, …
src/providers/           AuthProvider, I18nProvider, PriestProvider
```
