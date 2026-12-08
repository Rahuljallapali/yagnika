<p align="center"><img src="brand/logo.svg" width="360" alt="Yagnika — Sacred rites, rightly performed"></p>

# Yagnika · याज्ञिक

**"One who performs the sacred yajña."** Book verified Vedic Pandits for home poojas: browse rituals, prepare the Samagri, pick an auspicious muhurat, and track the ceremony from acceptance to aarti.

> *यज्ञो वै श्रेष्ठतमं कर्म* — "Yajña is indeed the noblest of deeds." (Śatapatha Brāhmaṇa 1.7.1.5)

| | |
|---|---|
| `brand/` | Logo mark + lockup (SVG). Geometry and colour tokens are also exported from `@yagnika/shared` |
| `supabase/` | Postgres schema, PostGIS RPCs, RLS, storage, seed data, Razorpay Edge Functions |
| `packages/shared` | `@yagnika/shared`: brand tokens, Panchang engine, muhurat slots, pricing, types, helpers |
| `apps/mobile` | **Phase 1**: Expo SDK 58 / React Native app (iOS + Android, runs in Expo Go), Expo Router + NativeWind 4 |
| `apps/web` | **Phase 2**: Next.js 16 web app + `/admin` console, Tailwind 4, `@supabase/ssr` (route guards live in `proxy.ts`, Next 16's renamed middleware) |

Each app is a standalone npm project that links `packages/shared` with `file:`; there are no npm workspaces. This keeps Metro and Next resolution simple and avoids React version hoisting conflicts.

## Brand tokens

| Token | Hex | Use |
|---|---|---|
| Saffron | `#EA580C` | Primary actions, flame |
| Marigold | `#D97706` | Secondary warm accent |
| Vermilion (Kumkum) | `#991B1B` | Secondary, headings, lotus core |
| Parchment | `#FFFBEB` | App background |
| Sand | `#FEF3C7` | Cards / surfaces |
| Temple Gold | `#F59E0B` | Ornament, dividers, diya bowl |
| Sandalwood | `#451A03` | Body text |

Headings and mantras use **Cinzel** (or Playfair Display). The UI uses **Plus Jakarta Sans**.

## Architecture

```
 Expo app ─┐                        ┌─ Postgres + PostGIS (RLS on every table)
           ├── supabase-js ──► Supabase ── Auth (Google OAuth, Email OTP, Phone OTP)
 Next.js ──┘        │                ├─ Realtime (bookings, messages, payments, lead_pings, otps)
                    │                ├─ Storage (private priest-documents bucket)
                    └─ functions ───►└─ Edge Functions: create-payment · razorpay-webhook · payment-return
                                                         │
                                                  Razorpay (Orders on web, Payment Links on mobile)
```

### Key rules enforced in the database
- **Roles.** `profiles.role` can't be written by clients. `set_my_role` allows a one-time choice of USER or PRIEST. ADMIN is granted only through SQL.
- **Priest activation.** `priests.is_verified_paid` is flipped only by `finalize_payment()`, which only the service role can execute. Only the signature-verified Razorpay webhook calls it. Accepting leads also requires admin approval of the ID proof (`verification_status = 'APPROVED'`).
- **Contact masking.** A booking's exact address, GPS point and phone number live in `booking_private`. Priests can't read that table. They get the address only through `booking_contact()`, and only once they're the active, paid, verified, assigned priest on an accepted booking. Phone numbers are never shared between devotees and Pandits — `booking_contact()` returns no phone, they talk through the in-app chat, and phone numbers typed into chat, reviews or a Pandit's bio are masked. Only Admin sees phone numbers.
- **Leads.** `nearby_leads()` returns pooja, muhurat, samagri option, dakshina, locality/pincode, and distance rounded to 0.5 km. A booking with an advance payment due becomes a lead only after the advance is captured.
- **Matching.** `nearby_priests()` and `assign_best_priest()` use `ST_DWithin` against each priest's own service radius. They rank by rating, then distance, and skip priests already booked at that time. A direct request opens to all nearby priests if it's unanswered for 30 minutes, or immediately if the priest declines.
- **Lifecycle.** `PENDING → ACCEPTED → PRIEST_EN_ROUTE → IN_PROGRESS → COMPLETED`, plus `CANCELLED`. Moving to IN_PROGRESS needs the devotee's 4-digit OTP, with 5 attempts before lockout. The devotee can regenerate the OTP.
- **Pricing.** `create_booking()` recalculates dakshina, kit price, platform fee and advance on the server. The client never supplies totals.

### Panchang
`packages/shared/src/panchang.ts` computes Tithi, Paksha, Nakshatra, Yoga, Karana, Moon/Sun rashi, sunrise/sunset, Rahu Kaal, Yamaganda, Gulika, Abhijit and Brahma Muhurat for any date and location, offline. It uses Meeus algorithms with the Lahiri ayanamsa and is accurate to about ±2 min against published panchangs. `muhuratSlots()` uses it to disable slots that start in Rahu Kaal, Yamaganda or Gulika, and to mark Abhijit slots as auspicious.

---

## Run locally

### 0. Prerequisites
- Node 20+ and npm
- Docker Desktop, running (for the local Supabase stack). The Supabase images need roughly 5–8 GB, so put Docker's disk image on a drive with room (Docker Desktop → Settings → Resources → Advanced → Disk image location).
- Expo Go on your phone (or an Android emulator / iOS simulator)
- A Razorpay account in **Test Mode** and a Google Cloud OAuth client (Web application)

### 1. Install
```bash
cd yagnika
npm run setup          # installs root (Supabase CLI), packages/shared, apps/web, apps/mobile
```

### 2. Environment files

**`supabase/.env`** (read by the CLI for `config.toml`):
```env
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=GOCSPX-xxxxxxxx
# optional phone OTP (also set [auth.sms.twilio] enabled = true in config.toml)
SUPABASE_AUTH_SMS_TWILIO_ACCOUNT_SID=
SUPABASE_AUTH_SMS_TWILIO_MESSAGE_SERVICE_SID=
SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN=
```
In Google Cloud, add the authorised redirect URI `http://127.0.0.1:54321/auth/v1/callback`.

**`supabase/functions/.env`** (Edge Functions):
```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=<long random string>
PUBLIC_SUPABASE_URL=http://<your-LAN-IP>:54321
SITE_URL=http://localhost:3000
ALLOWED_RETURN_PREFIXES=
```

**`apps/web/.env.local`**:
```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key printed by `supabase start`>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

**`apps/mobile/.env`**:
```env
EXPO_PUBLIC_SUPABASE_URL=http://<your-LAN-IP>:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key printed by `supabase start`>
```
A phone can't reach `127.0.0.1` on your PC, so use the PC's LAN IP (`ipconfig` → IPv4 Address).

### 3. Database + backend
```bash
npx supabase start                 # Postgres, Auth, Realtime, Storage, Studio, Mailpit
npx supabase db reset              # applies migrations + seed (6 poojas, samagri, demo accounts)
npx supabase functions serve --env-file ./supabase/functions/.env
```
- Studio: http://127.0.0.1:54323
- Mailpit (Email OTP codes): http://127.0.0.1:54324

**Razorpay webhooks locally.** Razorpay must be able to reach your machine. Expose port 54321 with a tunnel, for example `cloudflared tunnel --url http://localhost:54321` or `ngrok http 54321`. Then go to Razorpay Dashboard (Test Mode) → Settings → Webhooks and add:
- URL: `https://<tunnel-host>/functions/v1/razorpay-webhook`
- Secret: `RAZORPAY_WEBHOOK_SECRET`
- Events: `payment.captured`, `order.paid`, `payment_link.paid`, `payment.failed`

Until the webhook arrives, payments stay "Confirming…". That's deliberate: nothing is marked paid on the client.

### 4. Web app
```bash
npm run web                        # http://localhost:3000
```

### 5. Mobile app
```bash
npm run mobile                     # scan the QR code with Expo Go
```
Allowed OAuth redirects (`yagnika://auth/callback`, `exp://**`) are already set in `supabase/config.toml`.

### Demo accounts (local seed)
Sign in with **Email OTP**. The code appears in Mailpit.

| Email | Role |
|---|---|
| `admin@example.com` | Admin (`/admin`) |
| `devotee@example.com` | Devotee in Jayanagar, Bengaluru (saved address) |
| `pandit.raghav@example.com` | Active Pandit, 25 km radius, performs all poojas |
| `pandit.venkat@example.com` | Active Pandit, 20 km radius, 4 specialisations |
| `pandit.mukund@example.com` | Pandit awaiting payment + verification |

To make any real account an admin: `update profiles set role = 'ADMIN' where email = 'you@domain.com';`

### End-to-end test script
1. As **devotee**, book Rudrabhishekam with Auto-Assign and Pay-after. Pt. Raghavendra receives it as a direct request.
2. As **pandit.raghav**, open Leads → Accept. The devotee's address and the in-app chat unlock (phone numbers stay private). Tap Start journey.
3. The devotee's tracker shows "Pandit on the way" and the 4-digit OTP. The Pandit enters it → In progress → Mark complete → Record cash.
4. The devotee rates the Pandit and sends a Dakshina tip (Razorpay test card `4111 1111 1111 1111`, any future expiry, any CVV; or UPI `success@razorpay`).
5. As **pandit.mukund**, upload an ID (and optionally a profile photo) → pay the joining fee (₹2,100 by default; set in **Admin → Platform settings**) → as **admin**, approve in `/admin/priests` → Mukund now sees leads.
6. Cancel a booking that has a paid advance (the cancel dialog shows the fee and refund from the cancellation policy in **Admin → Platform settings**). It appears under **Admin → Transactions → Refunds due**; open it and click **Refund ₹X via Razorpay** (the `admin-refund` edge function), or refund elsewhere and click **Mark refunded manually**. Every attempt is listed under **Transactions → Refunds**.
7. As **admin**, open **Bookings** to assign, reassign, release, auto-match, move forward or cancel any booking; **Stock**, **Pandit payouts**, **Users**, **Reviews** and the **Activity log** cover the rest of the console.

## Deploy
```bash
npx supabase link --project-ref <ref>
npx supabase db push                                   # migrations (seed is local-only)
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy create-payment
npx supabase functions deploy razorpay-webhook --no-verify-jwt
npx supabase functions deploy payment-return --no-verify-jwt
npx supabase functions deploy admin-refund
npx supabase functions deploy delete-account
```
Then, in the hosted dashboard:
- Enable Google and email OTP under **Auth → Providers**.
- Paste the OTP email template from `supabase/templates/magic_link.html`.
- Under **URL Configuration**, add your web domain + `/auth/callback`, `yagnika://auth/callback` and `exp://**`.

Deploy `apps/web` to Vercel with the three `NEXT_PUBLIC_*` variables. Build the mobile app with `eas build`.

### Policy pages
The web app publishes `/terms`, `/privacy`, `/refund-policy`, `/shipping-policy` and `/contact` (English, Telugu, Hindi; linked from the footer, checkout, booking, sign-in and Pandit registration — Razorpay asks for these during account activation). The cancellation hours and percentages, delivery fees, joining fee, legal name, support email, registered address, GSTIN and helpline are read from **Admin → Platform settings**, so fill those in before going live. The wording lives in `apps/web/lib/legal/content.ts` (bump `LEGAL_UPDATED` when it changes).

> **Have the policy texts reviewed by your CA / lawyer before launch.** They are a sensible starting point written for an Indian marketplace (DPDP Act 2023, Consumer Protection (E-Commerce) Rules 2020, IT Rules), not legal advice.
