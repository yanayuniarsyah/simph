# Panduan Push GitHub & Publish SIMPH ke Hosting IDWebhost (cPanel)

**Target Repository:** `https://github.com/yanayuniarsyah/simph.git` (branch `main`)  
**Target Domain:** `simph.elyana.biz.id`  
**Stack Aplikasi:** React + Vite (`dist/`) dan Backend Express + `node:sqlite` (`server/index.js`)

---

## Bagian 1 — Push Perubahan Terbaru ke GitHub (dari Komputer Lokal)

Setiap kali ada perubahan kode di folder `SIMPH/`, jalankan perintah berikut di terminal (PowerShell) dari dalam folder `SIMPH`:

```powershell
cd "d:\ELYANA.BIZ.ID\12 KUATHAN KEMHAN\SIMPH"
git status
git add .
git commit -m "Update fitur dan perbaikan SIMPH"
git push origin main
```

> **Catatan `.gitignore`:** File `node_modules/`, `dist/`, `.env`, database lokal (`server/data/*.db*`), dan `server/uploads/*` otomatis tidak ikut ter-push ke GitHub agar repo tetap bersih dan aman.

---

## Bagian 2 — Siapkan Subdomain & Git Repo di cPanel IDWebhost

### 2.1 Buat Subdomain `simph.elyana.biz.id`
1. Login ke **cPanel IDWebhost**.
2. Buka menu **Domains** → klik **Create A New Domain**.
3. Isi:
   - **Domain:** `simph.elyana.biz.id`
   - **Document Root:** biarkan default atau arahkan ke `/home/kumonwah/simph.elyana.biz.id`
4. Klik **Submit**.

### 2.2 Hubungkan GitHub ke cPanel (**Git™ Version Control**)
1. Di cPanel, buka **Git™ Version Control** → klik **Create**.
2. Aktifkan toggle **Clone a Repository**:
   - **Clone URL:** `https://github.com/yanayuniarsyah/simph.git`
   - **Repository Path:** `/home/kumonwah/repositories/simph`  
     *(Gunakan folder baru yang belum ada isinya; jangan langsung diarahkan ke folder subdomain yang sudah berisi file lain agar cPanel tidak menolak).*
   - **Repository Name:** `simph`
3. Klik **Create**.

> **Jika repo tidak muncul di daftar Git cPanel:**
> - Pastikan repo GitHub berstatus **Public** saat clone via HTTPS (atau gunakan SSH URL + Deploy Key di GitHub jika repo **Private**).
> - Cek **File Manager** di `/home/kumonwah/repositories/simph`: jika sempat terbuat folder kosong akibat clone gagal sebelumnya, hapus folder tersebut lalu ulangi langkah **Create**.

---

## Bagian 3 — Jalankan Aplikasi di IDWebhost (**Setup Node.js App**)

Karena `SIMPH` memakai modul bawaan **`node:sqlite`**, pastikan versi Node.js di hosting adalah **Node.js 22 ke atas**.

1. Di cPanel, buka menu **Setup Node.js App** → klik **Create Application**.
2. Isi konfigurasi berikut:
   - **Node.js version:** `22.x` (minimal 22.5+)
   - **Application mode:** `Production`
   - **Application root:** `/home/kumonwah/repositories/simph`
   - **Application URL:** `simph.elyana.biz.id`
   - **Application startup file:** `server/index.js`
3. Tambahkan **Environment Variables** (klik *Add Variable*):
   - `JWT_SECRET` = *(isi string acak yang kuat dan rahasia)*
4. Klik **Create**, lalu klik tombol **Run NPM Install** untuk menginstal dependency dari `package.json`.
5. Buka **Terminal** di cPanel (atau SSH) untuk membangun bundle frontend produksi:
   ```bash
   cd /home/kumonwah/repositories/simph
   npm run build
   ```
6. Kembali ke **Setup Node.js App**, klik **Restart**.

> **Catatan Arsitektur Web + API:**
> - Jika `Setup Node.js App` melayani `simph.elyana.biz.id`, pastikan request `/api` dan `/uploads` diteruskan ke proses Node.js (`server/index.js`), sedangkan file statis hasil `npm run build` (`dist/`) dapat disalin ke Document Root subdomain (`simph.elyana.biz.id`) atau disajikan langsung oleh Express/reverse proxy cPanel.

---

## Bagian 4 — Alur Update Rutin (Lokal → GitHub → IDWebhost)

Setiap kali merilis pembaruan:

1. **Di Lokal:**
   ```powershell
   git add .
   git commit -m "Deskripsi perubahan"
   git push origin main
   ```
2. **Di cPanel → Git™ Version Control:**
   - Klik **Manage** pada repo `simph` → tab **Pull or Deploy** → klik **Update from Remote**.
3. **Di Terminal cPanel (jika ada perubahan frontend atau dependency):**
   ```bash
   cd /home/kumonwah/repositories/simph
   npm install
   npm run build
   ```
4. **Di Setup Node.js App:**
   - Klik **Restart** agar perubahan di `server/index.js` / `server/db.js` aktif.

---

## Bagian 5 — Checklist Keamanan & Troubleshooting

- **HTTPS / SSL:** Pastikan **SSL/TLS Status (AutoSSL)** untuk `simph.elyana.biz.id` aktif di cPanel.
- **Backup Database:** Database SQLite tersimpan di `/home/kumonwah/repositories/simph/server/data/simph.db`. Karena file `.db` dikecualikan di `.gitignore`, data produksi di hosting tidak akan tertimpa saat `git pull`, namun tetap disarankan backup berkala lewat **File Manager** atau **JetBackup** cPanel.
- **Error `Cannot find module 'node:sqlite'`:** Versi Node.js di **Setup Node.js App** masih di bawah v22.5 — naikkan ke **Node.js 22**.
- **Error `404` pada endpoint baru setelah update:** Lupa klik **Restart** di **Setup Node.js App** setelah `Update from Remote`.
