# Setup Admin Dashboard

Dashboard tersedia di `/admin`. Halaman undangan publik tidak diubah.

## 1. Buat akun admin
Di Supabase Dashboard buka **Authentication → Users → Add user → Create new user**. Buat akun email/password untuk pemilik acara. Jangan gunakan password sementara yang mudah ditebak.

## 2. Hubungkan akun ke acara
Salin UUID user dari Authentication → Users, lalu jalankan SQL berikut di SQL Editor. Ganti UUID dan slug sesuai akun/acara:

```sql
insert into public.event_admins (event_id, user_id)
select id, 'GANTI-DENGAN-UUID-USER'::uuid
from public.wedding_events
where slug = 'raka-nadia'
on conflict (event_id, user_id) do nothing;
```

Untuk memberi akses ke client lain, buat user Auth baru dan masukkan mapping event_id/user_id untuk acara miliknya. Satu akun dapat mengelola beberapa acara. RLS memastikan akun hanya dapat membaca data acara yang ditugaskan.

## 3. Login
Buka `https://DOMAIN-WEBSITE/admin` lalu login menggunakan email/password yang dibuat di langkah pertama.

## Fitur
- Ringkasan RSVP, hadir, tidak hadir, jumlah tamu hadir, dan ucapan.
- Daftar RSVP dengan pencarian dan filter.
- Realtime update saat RSVP baru masuk.
- Tambah/hapus data tamu, pencarian, dan ekspor CSV.
- Ekspor RSVP ke CSV yang dapat dibuka di Excel.

## Catatan
- Gunakan publishable/anon key di browser; jangan pernah menaruh service-role key di frontend.
- Akses dashboard dan data dibatasi oleh tabel `event_admins` dan RLS.
- Tautan undangan personal saat ini mengikuti pola halaman undangan yang sudah ada; slug event khusus per client memerlukan halaman template dinamis terpisah jika setiap client ingin path yang berbeda.
