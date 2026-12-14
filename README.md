# Aero Tennis Academy website

Next.js site for aerotennisacademy.com: landing page, online booking, customer accounts,
12-session packages with 2 instalments, ToyyibPay payments (FPX and card), and an admin page.

- Hosting: Vercel
- Login and database: Supabase (email code login)
- Payments: ToyyibPay

Setup steps (in Malay) are in [SETUP.md](SETUP.md).

## Where things live
- `app/page.tsx` landing page
- `components/BookingWizard.tsx` booking flow
- `app/api/checkout` creates the order and the ToyyibPay bill
- `app/api/toyyibpay/callback` receives ToyyibPay payment results
- `app/account` customer area (sessions left, book next session, pay 2nd instalment)
- `app/admin` open slots, see bookings and orders
- `lib/pricing.ts` package discount, racket price, promo codes
- `supabase/schema.sql` database tables, rules and starting data

## Local development
```
npm install
cp .env.example .env.local   # fill in values
npm run dev
```
ToyyibPay cannot send callbacks to localhost; the return page also checks payment status directly.
