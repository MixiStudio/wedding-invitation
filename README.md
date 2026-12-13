# Wedding Invitation

Website undangan digital sesuai PRD v1.1.

Stack: Next.js 15 App Router, TypeScript, Tailwind CSS, Supabase Realtime, Vercel.

Salin `.env.example` menjadi `.env.local`, isi URL dan publishable key Supabase, lalu jalankan `npm install` dan `npm run dev`.

Tambahkan satu baris konfigurasi acara ke `public.wedding_events` dengan slug `main`. Nama tamu dapat dipersonalisasi melalui query `?to=Nama+Tamu`. Jangan commit secret.