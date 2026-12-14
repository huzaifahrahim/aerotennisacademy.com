# Cara setup website Aero Tennis Academy

Ikut turutan ni. Semua percuma untuk mula (Vercel Hobby, Supabase Free).

## 1. Supabase (login + database)
1. Masuk supabase.com, buka project kau.
2. Kiri: **SQL Editor** > New query. Copy semua isi fail `supabase/schema.sql`, paste, tekan **Run**.
3. Kiri: **Authentication** > **Emails** (Email Templates) > **Magic Link**. Pastikan template ada `{{ .Token }}` supaya pelanggan dapat kod 6 digit. Contoh isi:
   `Your Aero Tennis login code is {{ .Token }}. Or tap: {{ .ConfirmationURL }}`
4. **Authentication** > **URL Configuration**:
   - Site URL: `https://aerotennisacademy.com`
   - Redirect URLs: tambah `https://aerotennisacademy.com/**` dan `https://*.vercel.app/**`
5. **Project Settings** > **API Keys**. Salin 3 benda (untuk langkah 3):
   - Project URL
   - Publishable key (atau anon key)
   - Secret key (atau service_role key). RAHSIA, jangan share.
6. (Disyorkan) **Authentication** > **Emails** > SMTP: guna emel sendiri (contoh Resend/Brevo) supaya emel login tak masuk spam dan tiada had kecil Supabase.

## 2. ToyyibPay
1. Login toyyibpay.com > **Category** > buat kategori baru, contoh "Aero Tennis Booking". Salin **Category Code**.
2. Menu akaun / Settings: salin **User Secret Key**. RAHSIA.
3. Nak cuba dulu tanpa duit sebenar: daftar di dev.toyyibpay.com, guna key dan category dari situ, dan set `TOYYIBPAY_SANDBOX=true`.

## 3. Vercel (hosting)
1. Masuk vercel.com, login guna GitHub.
2. **Add New > Project** > pilih repo `aero-tennis-academy` > Import.
3. Sebelum Deploy, buka **Environment Variables** dan masukkan:

| Nama | Nilai |
|---|---|
| NEXT_PUBLIC_SITE_URL | https://aerotennisacademy.com |
| NEXT_PUBLIC_SUPABASE_URL | Project URL dari Supabase |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Publishable/anon key |
| SUPABASE_SERVICE_ROLE_KEY | Secret/service_role key |
| TOYYIBPAY_SECRET_KEY | User Secret Key ToyyibPay |
| TOYYIBPAY_CATEGORY_CODE | Category Code ToyyibPay |
| TOYYIBPAY_SANDBOX | false (atau true untuk cuba) |

4. Tekan **Deploy**.

## 4. Domain aerotennisacademy.com
1. Dalam Vercel project > **Settings > Domains** > tambah `aerotennisacademy.com` dan `www.aerotennisacademy.com`.
2. Vercel akan tunjuk rekod DNS. Pergi ke tempat kau beli domain, bahagian DNS, dan masukkan rekod tu (biasanya rekod **A** untuk `@` dan **CNAME** untuk `www`).
3. Tunggu beberapa minit sampai beberapa jam. Vercel pasang SSL (https) sendiri.

## 5. Jadikan diri kau admin
1. Buka website, tekan **Log in**, masuk guna emel kau.
2. Supabase > SQL Editor, run (tukar emel):
   `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'emel@kau.com');`
3. Buka `/admin` di website. Di situ kau buka slot coach dan kelas (boleh ulang setiap minggu), tengok tempahan, tanda hadir atau batal.

## Peraturan yang dah diset
- Pakej 12 sesi: tolak RM5 setiap sesi (setiap pemain untuk pairing/group private).
- Ansuran 2 kali: 6 sesi pertama boleh book terus, 6 lagi selepas bayaran kedua.
- Sewa raket RM10 seraket setiap sesi. Kod promo AERO = 10% (tukar di `lib/pricing.ts`).
- Slot yang belum dibayar dilepaskan selepas 30 minit.
- Pelanggan boleh batal sesi sendiri sekurang-kurangnya 24 jam sebelum; sesi pulang ke pakej.
- Harga coach dan kelas boleh tukar terus dalam Supabase > Table Editor > `coaches` / `group_classes`.
