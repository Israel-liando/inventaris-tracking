/**
 * Konfigurasi PM2 untuk menjalankan aplikasi di VPS.
 *
 * Cara pakai:
 *   npm install -g pm2
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup          # ikuti perintah yang dicetak agar auto-start saat reboot
 *
 * Perintah harian:
 *   pm2 logs asset-iot    # lihat log
 *   pm2 restart asset-iot # restart
 *   pm2 stop asset-iot    # stop
 *
 * Catatan: file .env tetap dibaca otomatis oleh aplikasi (dotenv). Untuk
 * produksi, pastikan NODE_ENV=production dan SESSION_SECRET/API_KEY terisi.
 */
module.exports = {
  apps: [
    {
      name: "asset-iot",
      script: "src/app.js",
      cwd: __dirname,

      // Satu instance saja: Telegram long-polling hanya boleh satu proses
      // per token, dan lock file mencegah duplikasi.
      instances: 1,
      exec_mode: "fork",

      // Restart otomatis bila crash.
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      max_memory_restart: "512M",

      env: {
        NODE_ENV: "production",
        // PORT/APP_PORT: sesuaikan kebutuhan (di belakang Nginx biasanya 3000).
        APP_PORT: 3000,
        TRUST_PROXY: "true",
      },

      // Biarkan log PM2 menangani output; jangan tambah file log sendiri
      // agar tidak dobel.
      merge_logs: true,
      time: true,
    },
  ],
};
