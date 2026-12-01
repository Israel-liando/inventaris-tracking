# Asset IoT Management System

Sistem manajemen aset berbasis IoT untuk lingkungan sekolah menggunakan Node.js, Express, MySQL, dan EJS. Sistem ini menerima data scan RFID dan deteksi gerak dari node ESP32, menyimpan data ke database, dan mengirim notifikasi ke Telegram Bot.

## Fitur

- **Manajemen Aset**: Daftar, tambah, dan kelola aset dengan tracking RFID
- **Manajemen Ruangan**: Kelola data ruangan (kelas, lab, gudang)
- **Manajemen Node ESP32**: Kelola konfigurasi node ESP32 yang terhubung
- **Log Scan RFID**: Riwayat semua scan RFID dengan status KNOWN/UNKNOWN
- **Log Deteksi PIR**: Riwayat deteksi gerak dari sensor PIR
- **Dashboard**: Ringkasan statistik dan log terbaru
- **REST API**: Endpoint untuk ESP32 mengirim data scan dan PIR
- **Notifikasi Telegram**: Otomatis mengirim notifikasi ke Telegram Bot

## Teknologi

- **Backend**: Node.js + Express
- **Database**: MySQL (mysql2/promise)
- **View Engine**: EJS
- **Frontend**: Bootstrap 5 (CDN)
- **API Client**: Axios (untuk Telegram Bot API)

## Persyaratan

- Node.js (v18 atau lebih baru; lihat `engines` di `package.json`)
- MySQL (v5.7 atau lebih baru)
- Akun Telegram Bot (untuk notifikasi)

> **Mau langsung hosting?** Ikuti panduan langkah demi langkah (VPS/PM2/Nginx
> dan PaaS) di **[HOSTING.md](HOSTING.md)**, termasuk checklist keamanan.

## Instalasi

### 1. Clone atau Download Project

```bash
cd "d:\inventaris tracking"
```

### 2. Install Dependencies

```bash
npm install
```

Dependencies yang akan diinstall:

- express
- mysql2
- dotenv
- ejs
- axios

### 3. Setup Database MySQL

#### 3.1. Buat Database

Buka MySQL client (MySQL Workbench, phpMyAdmin, atau command line) dan buat database:

```sql
CREATE DATABASE asset_iot;
```

#### 3.2. Import Schema

Jalankan script SQL untuk membuat tabel-tabel yang diperlukan:

```bash
mysql -u root -p asset_iot < database/schema.sql
```

Atau melalui MySQL client:

```sql
USE asset_iot;
SOURCE database/schema.sql;
```

Script ini akan membuat tabel:

- `rooms` - Data ruangan
- `nodes` - Data node ESP32
- `assets` - Data aset/inventaris
- `log_scans` - Log scan RFID
- `log_pir` - Log deteksi PIR

### 4. Konfigurasi Environment Variables

Copy file `.env.example` menjadi `.env`:

```bash
copy .env.example .env
```

Atau di Linux/Mac:

```bash
cp .env.example .env
```

Edit file `.env` dan isi dengan konfigurasi Anda:

```env
# Aplikasi
NODE_ENV=development
APP_PORT=3000

# Keamanan (WAJIB untuk produksi)
SESSION_SECRET=generate_dengan_npm_run_keygen:session
API_KEY=generate_dengan_npm_run_keygen:api

# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASS=your_mysql_password
DB_NAME=asset_iot

# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_CHAT_ID=your_telegram_chat_id
```

Generate nilai rahasia (jangan di-hardcode, jangan dibagikan):

```bash
npm run keygen:session   # -> SESSION_SECRET
npm run keygen:api       # -> API_KEY (dipakai ESP32)
```

> **Catatan keamanan**
> - `SESSION_SECRET` menandatangani cookie login. Bila kosong di
>   `NODE_ENV=production`, server **menolak start**.
> - `API_KEY` melindungi endpoint ESP32 (`/api/scan`, `/api/pir`, `/api/motion`,
>   `/api/heartbeat`). Bila kosong di produksi, endpoint tersebut mengembalikan 503.
> - Daftar lengkap variabel + nilai default ada di `.env.example`.

> Catatan format `TELEGRAM_CHAT_ID`:
> - **Personal chat**: angka positif, contoh `1856089386`
> - **Group**: angka negatif, contoh `-456789`
> - **Channel / supergroup**: angka negatif berawalan `-100`, contoh `-1001234567890`,
>   atau pakai username publik `@namachannel`
>
> Semua nilai di atas diambil dari environment variable (tidak hardcoded). Saat server
> start, konfigurasi divalidasi dan hasilnya di-log sebagai `[Telegram Config]`.
> Konektivitas ke `api.telegram.org` dicek via `getMe` dan di-log sebagai `[Telegram Health]`.

#### Cara Mendapatkan Telegram Bot Token:

1. Buka Telegram dan cari **@BotFather**
2. Kirim perintah `/newbot`
3. Ikuti instruksi untuk membuat bot baru
4. Copy token yang diberikan (format: `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`)

#### Cara Mendapatkan Telegram Chat ID:

1. Buka Telegram dan cari **@userinfobot**
2. Kirim pesan ke bot tersebut
3. Bot akan mengirim Chat ID Anda (format: `123456789`)

### 5. Jalankan Server

```bash
npm start
```

Server akan berjalan di `http://localhost:3000` (atau sesuai `APP_PORT` di `.env`).

Anda akan melihat pesan:

```
Server running on http://localhost:3000
```

## Penggunaan

### Halaman Web

Buka browser dan akses:

- **Dashboard**: http://localhost:3000/
- **Daftar Aset**: http://localhost:3000/assets
- **Tambah Aset**: http://localhost:3000/assets/new
- **Daftar Ruangan**: http://localhost:3000/rooms
- **Tambah Ruangan**: http://localhost:3000/rooms/new
- **Daftar Node**: http://localhost:3000/nodes
- **Tambah Node**: http://localhost:3000/nodes/new
- **Log Scan RFID**: http://localhost:3000/logs/scans
- **Log PIR**: http://localhost:3000/logs/pir

### REST API untuk ESP32

> **Endpoint ESP32 diproteksi API key.** Sertakan header berikut di setiap request,
> atau (alternatif untuk firmware sederhana) query `?api_key=<nilai>`:
>
> ```
> X-API-Key: <nilai API_KEY dari .env>
> ```
>
> Tanpa API key yang benar, endpoint mengembalikan **401**. Bila `API_KEY` belum
> di-set dan `NODE_ENV=production`, endpoint mengembalikan **503**.
> Endpoint `/api/health` tetap terbuka untuk monitoring.

#### Endpoint: POST /api/scan

Endpoint ini dipanggil oleh node ESP32 ketika ada scan RFID.

**Contoh Request:**

```bash
curl -X POST http://localhost:3000/api/scan \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <nilai API_KEY>" \
  -d '{"node_id":"NODE_KELAS_9A","uid":"04A36B1C"}'
```

**Response Sukses (HTTP 200):**

Jika aset terdaftar:

```json
{
  "status": "ok",
  "result": "known",
  "asset_name": "Laptop-01",
  "room_name": "Lab Komputer"
}
```

Jika aset tidak terdaftar:

```json
{
  "status": "ok",
  "result": "unknown",
  "asset_name": null,
  "room_name": "Lab Komputer"
}
```

**Logika:**

- Sistem mencari node berdasarkan `node_id`
- Sistem mencari aset berdasarkan `rfid_uid` (UID)
- Jika ditemukan: log disimpan dengan `status = 'KNOWN'`, aset diupdate, notifikasi Telegram dikirim
- Jika tidak ditemukan: log disimpan dengan `status = 'UNKNOWN'`, notifikasi Telegram dikirim

#### Endpoint: POST /api/pir

Endpoint ini dipanggil oleh node ESP32 (yang memiliki sensor PIR) ketika ada deteksi gerak.

**Contoh Request:**

```bash
curl -X POST http://localhost:3000/api/pir \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <nilai API_KEY>" \
  -d '{"node_id":"NODE_GUDANG_1","motion":true}'
```

**Response Sukses (HTTP 200):**

```json
{
  "status": "ok"
}
```

**Logika:**

- Sistem mencari node berdasarkan `node_id`
- Validasi node memiliki sensor PIR (`has_pir = true`)
- Log disimpan dengan `note = 'MOTION_DETECTED'`
- Alert Telegram dikirim **selama status toggle PIR admin AKTIF (ON)**. Tidak ada syarat jam.
  Status dibaca langsung dari database (`node_pir_settings`) setiap request, sehingga
  perubahan toggle dari dashboard web atau command bot (`/pir_on`, `/pir_off`) langsung
  berlaku tanpa restart server. Bila node belum pernah di-set, default-nya AKTIF.

## Testing

### 1. Setup Data Awal

Sebelum testing API, pastikan sudah ada data di database:

#### Tambah Ruangan:

- Buka http://localhost:3000/rooms/new
- Isi: Nama = "Kelas 9A", Kode = "R09A"
- Simpan

#### Tambah Node:

- Buka http://localhost:3000/nodes/new
- Isi: Node ID = "NODE_KELAS_9A", Pilih Ruangan = "Kelas 9A"
- Simpan

#### Tambah Aset (Opsional, untuk testing KNOWN):

- Buka http://localhost:3000/assets/new
- Isi: Nama = "Laptop-01", UID RFID = "04A36B1C"
- Simpan

### 2. Test API dengan cURL

#### Test POST /api/scan (KNOWN):

```bash
curl -X POST http://localhost:3000/api/scan \
  -H "Content-Type: application/json" \
  -d '{"node_id":"NODE_KELAS_9A","uid":"04A36B1C"}'
```

Jika aset dengan UID "04A36B1C" sudah terdaftar, response akan menunjukkan `"result": "known"` dan notifikasi Telegram akan terkirim.

#### Test POST /api/scan (UNKNOWN):

```bash
curl -X POST http://localhost:3000/api/scan \
  -H "Content-Type: application/json" \
  -d '{"node_id":"NODE_KELAS_9A","uid":"UNKNOWN_UID_123"}'
```

Response akan menunjukkan `"result": "unknown"` dan notifikasi Telegram akan terkirim dengan status UNKNOWN.

#### Test POST /api/pir:

```bash
curl -X POST http://localhost:3000/api/pir \
  -H "Content-Type: application/json" \
  -d '{"node_id":"NODE_GUDANG_1","motion":true}'
```

Pastikan node "NODE_GUDANG_1" sudah terdaftar dan memiliki `has_pir = true`.

### 3. Verifikasi Hasil

Setelah API dipanggil:

1. **Cek Database**: Log akan tersimpan di tabel `log_scans` atau `log_pir`
2. **Cek Telegram**: Notifikasi akan terkirim ke chat yang dikonfigurasi di `TELEGRAM_CHAT_ID`
3. **Cek Halaman Web**:
   - Dashboard akan menampilkan log terbaru
   - Halaman Log Scan: http://localhost:3000/logs/scans
   - Halaman Log PIR: http://localhost:3000/logs/pir

## Struktur Project

```
inventaris tracking/
├── src/
│   ├── app.js                 # Entry point Express
│   ├── controllers/
│   │   ├── apiController.js   # Handler API untuk ESP32
│   │   └── webController.js   # Handler halaman web
│   ├── models/
│   │   ├── db.js              # Koneksi MySQL
│   │   ├── roomModel.js       # Model ruangan
│   │   ├── nodeModel.js       # Model node ESP32
│   │   ├── assetModel.js      # Model aset
│   │   ├── logScanModel.js    # Model log scan
│   │   └── logPirModel.js     # Model log PIR
│   ├── middlewares/
│   │   ├── auth.js              # Login/sesi + cek admin
│   │   └── apiKey.js            # Proteksi API key endpoint ESP32
│   ├── routes/
│   │   ├── apiRoutes.js       # Routes API (/api/*)
│   │   └── webRoutes.js       # Routes web (/*)
│   ├── utils/
│   │   ├── authToken.js       # Token sesi bertanda tangan (HMAC)
│   │   ├── sessionCookie.js   # Opsi cookie sesi (httpOnly/secure)
│   │   └── password.js        # Hash & validasi password
│   └── services/
│       └── telegramService.js # Service Telegram Bot
├── views/
│   ├── partials/
│   │   ├── header.ejs         # Header template
│   │   └── footer.ejs         # Footer template
│   ├── dashboard.ejs          # Halaman dashboard
│   ├── assets/
│   │   ├── index.ejs           # Daftar aset
│   │   └── new.ejs             # Form tambah aset
│   ├── rooms/
│   │   ├── index.ejs           # Daftar ruangan
│   │   └── new.ejs             # Form tambah ruangan
│   ├── nodes/
│   │   ├── index.ejs           # Daftar node
│   │   └── new.ejs             # Form tambah node
│   └── logs/
│       ├── scans.ejs            # Log scan RFID
│       └── pir.ejs               # Log PIR
├── database/
│   ├── schema.sql              # Script CREATE TABLE
│   └── README.md               # Dokumentasi database
├── docs/
│   └── API.md                  # Dokumentasi API lengkap
├── public/                     # File statis (CSS/JS)
├── scripts/
│   ├── seedAdmin.js            # Buat user admin pertama
│   ├── generateSecret.js       # Generator SESSION_SECRET / API_KEY
│   └── stop.js                 # Hentikan aplikasi (npm run stop)
├── .env.example                # Template environment variables
├── .env                        # Environment variables (buat sendiri)
├── ecosystem.config.js         # Konfigurasi PM2 untuk VPS
├── HOSTING.md                  # Panduan hosting & checklist keamanan
├── package.json                # Dependencies Node.js
└── README.md                   # File ini
```

## Troubleshooting

### Error: "Cannot connect to MySQL"

- Pastikan MySQL server berjalan
- Cek konfigurasi di `.env` (DB_HOST, DB_USER, DB_PASS, DB_NAME)
- Pastikan database `asset_iot` sudah dibuat

### Error: "Table doesn't exist"

- Pastikan script `database/schema.sql` sudah dijalankan
- Cek apakah semua tabel sudah dibuat di database

### Telegram Notifikasi Tidak Terkirim

- Cek `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` di `.env`
- Pastikan token dan chat ID benar
- Cek log console untuk error message

### API Mengembalikan "Node not found"

- Pastikan node sudah terdaftar di database melalui halaman web
- Pastikan `node_id` di request sesuai dengan yang terdaftar
- Untuk PIR, pastikan node memiliki `has_pir = true`

### Server menolak start: "FATAL: SESSION_SECRET belum di-set"

Ini pengaman di `NODE_ENV=production`. Generate lalu set:

```bash
npm run keygen:session
```

### Endpoint ESP32 balas 401 atau 503

- **401** = API key salah/tidak dikirim. Samakan header `X-API-Key` di ESP32
  dengan nilai `API_KEY` di `.env`.
- **503** = `API_KEY` belum di-set. Generate dengan `npm run keygen:api`.

### Tidak bisa login / selalu kembali ke halaman login

- Di produksi cookie sesi memakai flag `secure`, sehingga **wajib HTTPS**.
  Pastikan domain diakses lewat `https://` (bukan http). Untuk uji lokal tanpa
  HTTPS, set `COOKIE_SECURE=false`.
- Bila sesi hilang setiap restart, `SESSION_SECRET` berubah-ubah — set nilai tetap.

### 409 Conflict dari Telegram

Hanya boleh ada SATU proses polling per bot token. Hentikan instance lama
(`npm run stop`) sebelum menjalankan yang baru.

## Rotasi Rahasia (bila pernah bocor)

Jika `TELEGRAM_BOT_TOKEN`, `SESSION_SECRET`, atau `API_KEY` pernah ter-commit ke
Git, terkirim ke orang lain, atau tampil di log publik:

1. **Token Telegram** — revoke lewat @BotFather lalu buat token baru.
2. **SESSION_SECRET** — `npm run keygen:session`; semua sesi login lama otomatis
   tidak berlaku (pengguna perlu login ulang).
3. **API_KEY** — `npm run keygen:api`, perbarui juga di semua firmware ESP32.

Setelah mengganti, restart aplikasi (`pm2 restart asset-iot`).

## Catatan Penting

1. **ESP32 tidak mengirim langsung ke Telegram**: Semua notifikasi Telegram dipicu dari backend Node.js
2. **Kontrol Alert PIR**: Alert Telegram untuk PIR dikirim selama status toggle PIR admin AKTIF (ON). Toggle diubah dari dashboard web atau command bot (`/pir_on` / `/pir_off`), tanpa syarat jam operasional.
3. **Node ID harus unik**: Pastikan `node_id` di ESP32 sesuai dengan yang terdaftar di database
4. **UID RFID harus unik**: Setiap aset harus memiliki `rfid_uid` yang unik

## Lisensi

ISC

## Kontak & Support

Untuk pertanyaan atau masalah, silakan buat issue di repository atau hubungi developer.

---

**Selamat menggunakan Asset IoT Management System!** 🚀
