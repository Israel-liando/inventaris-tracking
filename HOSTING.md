# Panduan Hosting — Asset IoT Management System

Dokumen ini menjelaskan cara men-deploy aplikasi **dengan aman**. Baca bagian
[Checklist Keamanan](#checklist-keamanan-sebelum-publik) sebelum membuka ke internet.

---

## 1. Ringkasan Kebutuhan Hosting

| Kebutuhan | Keterangan |
|---|---|
| Node.js | **v18 atau lebih baru** (lihat `engines` di `package.json`) |
| Database | MySQL 5.7+ / MariaDB (InnoDB, ada foreign key) |
| Proses persisten | Wajib. Bukan static hosting, bukan serverless function |
| Port | Satu port HTTP (default 3000) |
| Akses keluar HTTPS | Ke `api.telegram.org` (bila pakai notifikasi Telegram) |
| Storage tulis | Untuk `.app.pid` dan lock Telegram di temp dir |

> **Penting:** aplikasi ini menjalankan **Telegram long-polling**. Hanya boleh ada
> **satu instance** per bot token. Jangan pakai auto-scaling multi-instance.

Cocok untuk: **VPS** (Ubuntu/Debian), **Railway**, **Render**, **Fly.io**, atau
shared hosting yang menyediakan aplikasi Node.js + MySQL.

Tidak cocok untuk: static hosting, cPanel PHP biasa, Vercel/Netlify Functions.

---

## 2. Environment Variables

Semua konfigurasi lewat environment variable (tidak ada nilai rahasia di kode).
Contoh lengkap ada di `.env.example`.

### Wajib di produksi

| Variable | Keterangan |
|---|---|
| `NODE_ENV` | Set `production` |
| `SESSION_SECRET` | Kunci tanda tangan cookie login. Generate: `npm run keygen:session` |
| `API_KEY` | Kunci endpoint ESP32. Generate: `npm run keygen:api` |
| `DB_HOST` `DB_USER` `DB_PASS` `DB_NAME` | Koneksi MySQL. **Wajib pakai password kuat.** |

### Opsional

| Variable | Default | Keterangan |
|---|---|---|
| `APP_PORT` / `PORT` | 3000 | Port HTTP |
| `DB_PORT` | 3306 | Port MySQL |
| `TRUST_PROXY` | ikut `NODE_ENV` | Set `true` bila di belakang Nginx/load balancer |
| `COOKIE_SECURE` | ikut `NODE_ENV` | Paksa flag `secure` cookie |
| `SESSION_TTL_HOURS` | 168 (7 hari) | Masa berlaku sesi |
| `BCRYPT_ROUNDS` | 10 | Kekuatan hash password (8–15) |
| `NODE_ONLINE_TIMEOUT_SEC` | 45 | Batas detik sebelum node dianggap offline |
| `TELEGRAM_BOT_TOKEN` | — | Token bot dari @BotFather |
| `TELEGRAM_CHAT_ID` | — | Chat default/legacy (opsional) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | — | Dipakai sekali saat `npm run seed:admin` |

### Perilaku fail-safe (sengaja dibuat begitu)

- `NODE_ENV=production` **tanpa** `SESSION_SECRET` → server **menolak start**.
- `NODE_ENV=production` **tanpa** `API_KEY` → endpoint ESP32 mengembalikan **503**.
- Di luar produksi, keduanya diloloskan dengan **peringatan** agar dev lokal lancar.

---

## 3. Deploy Cepat: VPS (Ubuntu + PM2 + Nginx)

### 3.1 Siapkan server

```bash
sudo apt update
sudo apt install -y nodejs npm mysql-server nginx
sudo npm install -g pm2
```

### 3.2 Ambil kode & install dependency

```bash
cd /var/www
git clone <repo-anda> asset-iot
cd asset-iot
npm ci --omit=dev
```

### 3.3 Siapkan database

```bash
sudo mysql -u root -p
```

```sql
CREATE DATABASE asset_iot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'iot_user'@'localhost' IDENTIFIED BY 'PASSWORD_KUAT_DI_SINI';
GRANT ALL PRIVILEGES ON asset_iot.* TO 'iot_user'@'localhost';
FLUSH PRIVILEGES;
```

Import skema:

```bash
mysql -u iot_user -p asset_iot < database/schema.sql
```

### 3.4 Buat file `.env`

```bash
cp .env.example .env
nano .env
```

Isi minimal:

```env
NODE_ENV=production
SESSION_SECRET=<hasil npm run keygen:session>
API_KEY=<hasil npm run keygen:api>
DB_HOST=127.0.0.1
DB_USER=iot_user
DB_PASS=PASSWORD_KUAT_DI_SINI
DB_NAME=asset_iot
APP_PORT=3000
TELEGRAM_BOT_TOKEN=<token bot>
```

Buat user admin pertama (**tidak ada password default**):

```bash
ADMIN_PASSWORD='PasswordKuat123' ADMIN_EMAIL='admin@sekolah.sch.id' npm run seed:admin
```

### 3.5 Jalankan dengan PM2

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup     # ikuti perintah yang tercetak
pm2 logs asset-iot
```

### 3.6 Nginx sebagai reverse proxy (+ HTTPS)

```nginx
server {
    listen 80;
    server_name aset.sekolah.sch.id;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Lalu aktifkan HTTPS (gratis):

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d aset.sekolah.sch.id
```

> **Wajib HTTPS di produksi.** Cookie sesi memakai flag `secure`, jadi login
> tidak akan berfungsi lewat HTTP biasa.

---

## 4. Deploy ke PaaS (Railway / Render / Fly.io)

1. **Buat service Web** dari repo ini.
2. **Build command**: `npm ci --omit=dev` (atau `npm install`).
3. **Start command**: `npm start`.
4. **Tambahkan database MySQL** (plugin/add-on) lalu salin kredensialnya ke
   `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_PORT`.
5. **Set environment variables**: `NODE_ENV=production`, `SESSION_SECRET`,
   `API_KEY`, `TELEGRAM_BOT_TOKEN`.
6. **Jangan** mengaktifkan auto-scaling/multi-replica: Telegram polling hanya
   boleh satu proses.
7. **Port**: aplikasi membaca `PORT` secara otomatis bila `APP_PORT` tidak di-set,
   jadi biasanya tidak perlu diisi manual.
8. Import `database/schema.sql` ke database PaaS via CLI/console-nya.

Import database di Railway contohnya:

```bash
mysql -h <host> -P <port> -u <user> -p <db> < database/schema.sql
```

---

## 5. Konfigurasi ESP32

Karena endpoint sekarang diproteksi, firmware ESP32 harus mengirim API key:

```cpp
http.addHeader("X-API-Key", "NILAI_API_KEY_ANDA");
```

Contoh request:

```
POST /api/scan
X-API-Key: <nilai API_KEY>
Content-Type: application/json

{"node_id":"NODE_KELAS_9A","uid":"04A36B1C"}
```

Alternatif bila firmware sulit menyetel header, API key boleh lewat query:

```
POST /api/scan?api_key=<nilai API_KEY>
```

Endpoint yang butuh API key:
`/api/heartbeat`, `/api/scan`, `/api/pir`, `/api/motion`, `/api/pir/status/:node_id`.

Endpoint `/api/health` tetap terbuka (untuk monitoring).

---

## 6. Checklist Keamanan Sebelum Publik

- [ ] `NODE_ENV=production` sudah di-set.
- [ ] `SESSION_SECRET` di-generate acak (`npm run keygen:session`) dan **tidak** dibagikan.
- [ ] `API_KEY` di-generate (`npm run keygen:api`) dan sudah dipasang di firmware ESP32.
- [ ] User admin dibuat dengan password kuat, **bukan** `admin123`.
- [ ] `DB_PASS` diisi password kuat (jangan kosong).
- [ ] HTTPS aktif di domain.
- [ ] `.env` **tidak** ikut ter-commit (sudah ada di `.gitignore`).
- [ ] Token Telegram tidak pernah muncul di log (sudah otomatis disensor).
- [ ] Backup database terjadwal (lihat bagian 7).

---

## 7. Maintenance

**Backup database:**

```bash
mysqldump -u iot_user -p asset_iot > backup_asset_iot_$(date +%F).sql
```

**Update aplikasi:**

```bash
git pull
npm ci --omit=dev
pm2 restart asset-iot
```

**Melihat log:**

```bash
pm2 logs asset-iot --lines 200
```

**Health check** (bisa dipakai uptime monitor):

```
GET https://domain-anda/api/health
GET https://domain-anda/api/health/detail   # sekaligus cek koneksi DB
```

---

## 8. Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Server langsung exit saat start | `SESSION_SECRET` kosong di produksi | Set `SESSION_SECRET` |
| Endpoint ESP32 balas 503 | `API_KEY` kosong di produksi | Set `API_KEY` |
| Endpoint ESP32 balas 401 | API key ESP32 salah/tidak dikirim | Samakan `X-API-Key` dengan `API_KEY` |
| Tidak bisa login (redirect terus) | Cookie `secure` + akses lewat HTTP | Pakai HTTPS, atau `COOKIE_SECURE=false` untuk uji lokal |
| Semua sesi hilang tiap restart | `SESSION_SECRET` berubah-ubah | Set nilai tetap di environment |
| Error `EADDRINUSE` | Port sudah dipakai | Hentikan proses lama (`npm run stop`) atau ganti port |
| 409 Conflict Telegram | Ada dua proses polling token sama | Pastikan hanya satu instance berjalan |
| Dashboard error setelah deploy | Tabel belum dibuat | Import `database/schema.sql` |
