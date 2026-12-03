# Panduan Operasional Produksi Ponyo

Panduan ini menjelaskan pekerjaan rutin setelah Ponyo live: membuat akses admin, merilis perubahan kode, dan memeriksa layanan. Simpan hanya di repositori privat/Drive yang aksesnya dibatasi. **Jangan tulis password, token, private key, isi `.env.prod`, atau data pelanggan di dokumen, chat, maupun output yang dibagikan.**

**Terakhir diperbarui:** 29 November 2026
**Produksi:** Lightsail Tokyo, instance `ponyo-prod-tokyo`, static IP `13.112.48.83`; frontend/API berjalan dengan Docker Compose. DNS `byponyo.com`, `admin`, `suppliers`, dan `api` mengarah ke IP tersebut. `www.byponyo.com` mengalihkan ke `https://byponyo.com/`. Situs dan API menjawab HTTP 200 saat smoke test.

## Status dan batas penting

- Workflow deploy otomatis berjalan dari branch `main` setelah frontend dan backend CI lulus. Production memakai akun `ponyo-deploy` dengan SSH forced command; migration database sengaja tidak dijalankan otomatis.
- Database produksi adalah Supabase Tokyo. Jangan menjalankan migrasi atau mengubah data produksi tanpa backup tervalidasi dan persetujuan pemilik operasional.
- Stripe/pembayaran masih nonaktif. Jangan menerima pembayaran sungguhan atau mengaktifkan checkout sebelum konfigurasi dan alur pembayaran disetujui serta diuji.
- Supabase menampilkan backup database harian dan backup Storage disalin ke Lightsail oleh systemd timer. Uji pemulihan database maupun Storage ke lingkungan terisolasi belum dilakukan; jangan anggap restore sudah siap.
- Caddy di server sudah dikonfigurasi agar `www` redirect ke domain utama. Perubahan Caddyfile lokal di repositori perlu dipastikan sudah disinkronkan sebelum deploy berikutnya.
- Supplier Portal menerima draft produk baru dari supplier; Admin meninjau dan menyetujui draft sebelum produk dipublikasikan secara terpisah. Aplikasi maker sendiri tidak membuat listing produk.

## Menyiapkan deploy otomatis GitHub Actions

Workflow [deploy-production.yml](../.github/workflows/deploy-production.yml) menjalankan kedua workflow pemeriksaan, lalu mengirim commit `main` yang sama ke server. Workflow hanya berjalan untuk perubahan runtime, menolak deploy otomatis jika file di `backend/migrations/` berubah, dan menggunakan SSH key dengan forced command. Deploy memakai `docker compose up -d --build`; tidak menjalankan migrasi database. Helper rollback baru aktif setelah versi terbaru dipasang di Lightsail menggunakan langkah provisioning di bawah.

Workflow [storage-backup-monitor.yml](../.github/workflows/storage-backup-monitor.yml) disiapkan untuk berjalan setiap hari pukul 19:30 UTC setelah timer backup sekitar 18:30 UTC. Ia memastikan timer aktif, service backup sukses hari ini, dan objek di kedua bucket sumber dapat diverifikasi terhadap salinan Lightsail. Workflow baru berfungsi setelah helper status dipasang di Lightsail. Kegagalan membuat workflow merah; aktifkan notifikasi kegagalan Actions pada akun/repo yang bertanggung jawab. Monitoring ini tidak menggantikan uji restore.

### Mengganti katalog seed P0 di production

Deploy biasa hanya memperbarui aplikasi dan tidak mengubah katalog di Supabase. Seed production sengaja hanya tersedia lewat perintah manual dengan konfirmasi; seed tidak berjalan saat API startup. Jalankan hanya setelah pemilik operasional memverifikasi backup database Supabase terbaru dan menyetujui pergantian katalog. Operasi ini memperbarui/membuat produk demo saat ini, meng-unpublish produk lama di luar katalog seed, dan mempertahankan record, pesanan, serta stok variant yang sudah ada.

Setelah kode yang memuat jalur seed production sudah ter-deploy, jalankan di Lightsail dari direktori `~/ponyo`:

```bash
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml run --rm --no-deps api python -m app.seed --production-catalog
```

Ketik `REPLACE PRODUCTION DEMO CATALOG` pada prompt konfirmasi. Jika konfirmasi tidak sama persis, tidak ada perubahan yang dilakukan. Setelah selesai, verifikasi jumlah dan kategori di `/v1/products?limit=100` dan `/v1/categories`, lalu periksa beberapa halaman produk beserta gambar. Jangan menghapus volume atau menghapus record lama.

Jalankan provisioning satu kali dari sesi SSH Lightsail sebagai `ubuntu`:

1. Buat akun terpisah tanpa password login dan tanpa keanggotaan grup `docker`:

   ```bash
   sudo -n useradd --create-home --shell /bin/bash ponyo-deploy
   sudo -n passwd --lock ponyo-deploy
   sudo -n install -d -o ponyo-deploy -g ponyo-deploy -m 700 /home/ponyo-deploy/.ssh
   ```

2. Pasang helper deploy dan aturan sudo yang ketat dari checkout bersih:

   ```bash
   cd ~/ponyo
   sudo -n install -o root -g root -m 0755 scripts/deploy-production-ssh /usr/local/sbin/ponyo-deploy-ssh
   sudo -n install -o root -g root -m 0755 scripts/deploy-production-root /usr/local/sbin/ponyo-deploy-root
   sudo -n install -o root -g root -m 0440 scripts/ponyo-deploy.sudoers /etc/sudoers.d/ponyo-deploy
   sudo -n visudo -c -f /etc/sudoers.d/ponyo-deploy
   ```

3. Tambahkan public key yang dibuat di komputer tepercaya ke `/home/ponyo-deploy/.ssh/authorized_keys`. Bungkus public key satu baris tersebut dengan opsi berikut; jangan gunakan private key di server:

   ```text
   command="/usr/local/sbin/ponyo-deploy-ssh",restrict ssh-ed25519 PUBLIC_KEY_MATERIAL ponyo-github-actions-deploy
   ```

   Lalu pastikan permission:

   ```bash
   sudo -n chown ponyo-deploy:ponyo-deploy /home/ponyo-deploy/.ssh/authorized_keys
   sudo -n chmod 600 /home/ponyo-deploy/.ssh/authorized_keys
   ```

   Jangan masukkan akun ini ke grup `docker` atau beri akses shell/command lain. Helper root hanya menerima SHA commit `main` yang maju secara fast-forward, dan menolak perubahan migration.

4. Verifikasi fingerprint host SSH dari server, lalu pin host key yang sama ke GitHub; jangan mengandalkan `ssh-keyscan` yang dijalankan oleh workflow.
5. Buat GitHub Environment bernama `production`, batasi **Deployment branches and tags** ke branch `main`, lalu tambahkan:
   - Environment secret `LIGHTSAIL_DEPLOY_KEY`: isi private key. Jangan tempel ke chat atau commit.
   - Environment variable `LIGHTSAIL_HOST`: hostname/IP publik Lightsail.
   - Environment variable `LIGHTSAIL_DEPLOY_USER`: `ponyo-deploy`.
   - Environment variable `LIGHTSAIL_KNOWN_HOSTS`: baris known-host yang telah diverifikasi.
   - Environment variable `LIGHTSAIL_DEPLOY_ENABLED`: biarkan belum diset sampai provisioning selesai; set ke `true` hanya setelah tes `ping` berhasil.
6. Uji batas SSH tanpa melakukan deploy: dari komputer tepercaya jalankan `ssh -i ~/.ssh/ponyo-actions-deploy ponyo-deploy@LIGHTSAIL_HOST ping`. Saat `LIGHTSAIL_DEPLOY_ENABLED` belum `true`, workflow hanya menjalankan CI dan tidak deploy. Setelah diaktifkan, cek halaman dan API publik serta status container sesudah deploy pertama.

Jika provisioning gagal atau key/host key perlu diganti, hentikan sebelum mengaktifkan workflow. Jangan menaruh private key atau `.env.prod` di output Actions.

Setelah helper rollback dan monitor Storage di-merge ke `main`, perbarui helper di Lightsail dari checkout bersih:

```bash
cd ~/ponyo
git pull --ff-only origin main
sudo -n install -o root -g root -m 0755 scripts/deploy-production-ssh /usr/local/sbin/ponyo-deploy-ssh
sudo -n install -o root -g root -m 0755 scripts/deploy-production-root /usr/local/sbin/ponyo-deploy-root
sudo -n install -o root -g root -m 0755 scripts/backup-status-root /usr/local/sbin/ponyo-backup-status-root
sudo -n install -o root -g root -m 0440 scripts/ponyo-deploy.sudoers /etc/sudoers.d/ponyo-deploy
sudo -n visudo -c -f /etc/sudoers.d/ponyo-deploy
```

Uji status Storage lewat forced command SSH `backup-status`; jangan menunggu workflow harian pertama sebagai satu-satunya validasi.

## 1. Membuat akun admin

### Admin pertama

Public registration tidak dapat membuat akun admin. Jika belum ada admin yang bisa login, bootstrap akun pertama dari terminal SSH Lightsail. Perintah ini meminta password secara tersembunyi di terminal dan tidak menaruh password di argumen perintah atau `.env.prod`.

Ganti email dan nama sesuai orang yang diberi akses. Contoh berikut memakai akun operasional:

```bash
cd ~/ponyo
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml run --rm --no-deps \
  -e INITIAL_ADMIN_EMAIL="hello@byponyo.com" \
  -e INITIAL_ADMIN_FIRST_NAME="admin" \
  api python -c 'import asyncio, getpass, os; os.environ["INITIAL_ADMIN_PASSWORD"] = getpass.getpass("Buat password admin (input tersembunyi): "); from app.seed import seed_initial_admin; created = asyncio.run(seed_initial_admin()); print("Admin berhasil dibuat." if created else "Admin dengan email ini sudah ada; password tidak diubah.")'
```

Password harus 8–128 karakter dan menyertakan setidaknya satu angka dan satu simbol. Ketik hanya saat prompt `getpass` muncul. Jangan kirim atau catat password.

- Jika muncul **Admin berhasil dibuat**, login di <https://admin.byponyo.com/admin-portal>.
- Jika muncul **Admin dengan email ini sudah ada**, seed tidak mengganti password akun yang ada. Jangan mengulanginya dengan asumsi password akan ter-reset.
- Jika alamat email sudah dipakai akun non-admin, seed berhenti dengan error. Jangan mengubah role lewat SQL; minta pemilik operasional memeriksa identitas dan akun terlebih dahulu.
- Jika akun sudah ada tetapi password tidak diketahui dan tidak ada admin lain, hentikan percobaan dan lakukan pemulihan akses yang disetujui pemilik sistem. Jangan reset database atau mengubah hash secara manual.

### Admin tambahan

Setelah login sebagai admin:

1. Buka bagian **Admin accounts** di Admin Portal.
2. Isi nama, email, dan password sementara untuk admin baru.
3. Sampaikan password sementara lewat kanal privat yang disetujui, bukan chat grup. Minta penerima menggantinya setelah login jika fitur penggantian password tersedia.
4. Cabut akses admin yang tidak lagi diperlukan. Portal melindungi akun sendiri dan admin terakhir agar tidak terkunci tanpa akses.

Berikan akses hanya kepada orang yang berwenang. Akun customer dan supplier tidak dapat digunakan untuk login sebagai admin.

## 2. Merilis perubahan kode

### Sebelum rilis

1. Buat perubahan di repositori lokal, jalankan tes yang relevan, lalu minta review sesuai proses tim.
2. Commit dan push ke branch `main` setelah disetujui. Setelah CI lulus, perubahan aplikasi non-migrasi akan dideploy otomatis; perubahan `backend/migrations/` tidak.
3. Pastikan migrasi database, perubahan konfigurasi, dan perubahan DNS/provider sudah ditinjau terpisah.
4. Pantau workflow **Production deployment** di GitHub Actions. Pastikan frontend/backend checks dan job deploy berhasil. Jika deploy gagal, jangan ulangi secara membabi buta; periksa status rollback dan health check.

```bash
cd ~/ponyo
git status --short --branch
```

Jika ada perubahan lokal, jangan pull atau menimpanya sebelum memahami perbedaannya. Ini penting untuk `Caddyfile`: pengalihan `www` sudah diterapkan langsung di server, dan perubahan yang sama perlu disimpan di repositori agar tidak hilang pada rilis berikutnya.

### Pemulihan manual bila workflow deploy tidak tersedia

Gunakan hanya setelah pemilik operasional memutuskan jalur manual, memastikan tidak ada workflow deploy yang berjalan, dan checkout server bersih:

```bash
git pull --ff-only origin main
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml up -d --build
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml ps
```

Jangan gunakan `docker compose down -v`, menghapus volume, atau menjalankan `git reset --hard` sebagai langkah deploy.

### Jika rilis menyertakan migrasi Alembic

Jangan gunakan langkah rutin di atas sendirian. Sebelum migrasi:

1. Tinjau file migrasi dan dampaknya terhadap data produksi.
2. Pastikan backup database baru tervalidasi dan pemulihan disetujui.
3. Rencanakan jendela rilis serta konfirmasi versi `current` dan `heads`.
4. Bangun image API yang memuat migrasi, lalu jalankan migrasi hanya setelah ada persetujuan:

```bash
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml run --rm --no-deps --build api alembic upgrade head
```

Jika migrasi gagal, jangan mengulang, mengubah revision, atau memulihkan backup secara spontan. Simpan error yang sudah disensor dan hubungi pemilik operasional.

### Perubahan Caddyfile saja

File di server di-mount ke container Caddy. Validasi sebelum reload:

```bash
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Jangan reload jika validasi gagal. Jangan mengubah nameserver atau record email untuk perubahan kode.

## 3. Pemeriksaan setelah rilis

```bash
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml ps
curl -sS -o /dev/null -w 'Site HTTP %{http_code}\n' https://byponyo.com/
curl -sS -o /dev/null -w 'API HTTP %{http_code}\n' https://api.byponyo.com/v1/health
curl -sS -o /dev/null -w 'WWW HTTP %{http_code} -> %{redirect_url}\n' https://www.byponyo.com/
```

Semua container yang seharusnya sehat perlu berstatus healthy. Harapkan situs dan API membalas HTTP 200; `www` seharusnya membalas HTTP 301 ke `https://byponyo.com/`.

Lanjutkan smoke test browser untuk:

- homepage dan halaman detail produk;
- login Admin dan akses dashboard;
- login Supplier dengan akun uji yang disetujui;
- reservasi/minat tanpa menyelesaikan pembayaran;
- email verifikasi/reset hanya jika pengiriman SMTP produksi telah dikonfirmasi.

Periksa log bila ada kegagalan, dan bagikan hanya bagian yang sudah disensor:

```bash
sudo docker compose --env-file backend/.env.prod -f docker-compose.prod.yml logs --tail=80 api frontend caddy
```

Jangan mengirim `.env.prod`, password, token sesi, alamat pelanggan, atau log mentah ke chat/tiket publik. Catat commit yang dirilis, hasil pemeriksaan, dan error non-sensitif.

Jika deploy gagal, helper mencoba rollback aplikasi ke commit sebelumnya. Jika workflow melaporkan rollback gagal atau health check tetap merah, hentikan perubahan lanjutan dan periksa layanan melalui prosedur insiden. Jangan menjalankan migrasi ulang, menghapus volume, atau mencoba restore sebelum backup dan dampaknya dipastikan. `git reset --hard` hanya digunakan oleh helper root terbatas untuk rollback ke SHA yang sudah diverifikasi; jangan menjalankannya manual sebagai langkah deploy.

## 4. Catatan operasi yang perlu ditindaklanjuti

- **Backup:** Supabase menampilkan backup database harian; Storage memiliki salinan Lightsail dan pemeriksaan harian via GitHub Actions. Lakukan uji restore database dan Storage secara terisolasi serta catat tanggal, durasi, dan hasil. Sampai itu selesai, proses pemulihan belum terverifikasi.
- **Staging dan rilis:** belum ada staging permanen. Deploy aplikasi otomatis setelah CI; migrasi database tetap perlu approval dan prosedur rilis manual.
- **Pembayaran:** Stripe tetap nonaktif sampai kredensial, webhook, refund, rekonsiliasi, pajak/pengiriman, dan persetujuan bisnis selesai diuji.
- **Email dan alur pengguna:** verifikasi pengiriman email produksi serta alur customer/admin/supplier di domain live; jangan menyamakan status HTTP sehat dengan semua alur bisnis siap.
- **Blueprint:** perbarui biaya layanan, pemilik akses, tanggal renewal, kebijakan backup/restore, dan siapa yang menyetujui rilis di [site blueprint](./site-blueprint.md).

## Dokumen terkait

- [Backend README](../backend/README.md)
- [Post-build launch checklist](./post-build-launch-checklist.md)
- [Operations reliability](./operations-reliability.md)
- [Payment gateway](./payment-gateway.md)
