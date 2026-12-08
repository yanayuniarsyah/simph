# Product Knowledge — SIMPH (Sistem Informasi Manajemen Perbaikan Hardware)

**Versi Dokumen:** 1.0  
**Aplikasi:** SIMPH v1.0 (`simph-prototype`)  
**Ekosistem:** Bagian dari Ekosistem Digital Ditjen Kuathan Kemhan (terintegrasi SSO dengan SIMP & Pusat Admin Core)

---

## 1. Ringkasan Produk

**SIMPH (Sistem Informasi Manajemen Perbaikan Hardware)** adalah aplikasi tata kelola layanan perbaikan, pemeliharaan, dan pelacakan siklus hidup perangkat keras TI di lingkungan instansi pemerintah.

SIMPH dirancang untuk menggantikan pelaporan kerusakan manual menjadi alur kerja terstruktur dari hulu ke hilir:
- Pelaporan kerusakan oleh pegawai (termasuk perangkat yang belum terdaftar di master aset via *Quick Register*).
- Triase helpdesk, jalur cepat (*Fast-Track*), dan penugasan teknisi.
- Pemeriksaan teknis (*Diagnosis*), deteksi garansi aktif, serta persetujuan biaya berjenjang.
- Eksekusi *Work Order* (WO), pemakaian suku cadang terintegrasi stok, peminjaman unit pengganti (*Loaner Unit*), dan logistik vendor eksternal.
- Uji *Quality Control* (QC), penerbitan Berita Acara Serah Terima (BAST), hingga *Audit Trail* yang tidak dapat diubah (*immutable*).

---

## 2. Arsitektur & Teknologi

| Komponen | Teknologi / Spesifikasi |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Lucide React (`lucide-react`), SheetJS (`xlsx`) |
| **Backend API** | Node.js, Express 5 (`server/index.js`, default port `3001`) |
| **Database** | SQLite bawaan Node (`node:sqlite` / `DatabaseSync`) dengan mode WAL (`server/data/simph.db`) |
| **Autentikasi & Keamanan** | JWT (`jsonwebtoken`), hashing password `bcryptjs`, RBAC per role & endpoint |
| **Upload Lampiran** | `multer` (maksimal **10 MB**, tipe diizinkan: `JPG`, `PNG`, `WEBP`, `PDF`, `MP4`) |
| **Integrasi Ekosistem** | Dapat berjalan mandiri (`http://localhost:5173`) maupun ter-embed via *iframe* di Portal Kuathan (`http://localhost:5170`) dengan SSO token |

---

## 3. Peran Pengguna (7 Role) & Matriks Akses (RBAC)

SIMPH menerapkan *Role-Based Access Control* (RBAC) di sisi antarmuka (`src/utils/rbac.js`) maupun endpoint API (`requireRoles`):

| Role ID | Nama Peran | Tanggung Jawab Utama | Modul Halaman yang Dapat Diakses |
| :--- | :--- | :--- | :--- |
| `pegawai` | **Pegawai / Pengguna** | Melaporkan kerusakan, memantau tiket sendiri, menerima *loaner unit*, konfirmasi serah terima. | `dashboard`, `submit`, `tickets` |
| `admin_it` | **Admin IT (Helpdesk & Logistik)** | Verifikasi tiket, rute *fast-track*, penugasan teknisi, kelola master aset, stok suku cadang, & logistik vendor. | Semua 11 modul (`dashboard`, `submit`, `tickets`, `diagnosis`, `work_orders`, `assets`, `spare_parts`, `vendor`, `maintenance`, `reports`, `admin`) |
| `teknisi` | **Teknisi IT** | Pemeriksaan lapangan, input diagnosis, eksekusi *Work Order*, pemakaian suku cadang, uji QC, pemeliharaan rutin. | `dashboard`, `tickets`, `diagnosis`, `work_orders`, `spare_parts`, `maintenance` |
| `kepala_it` | **Kepala Unit IT** | Mengawasi beban teknisi & SLA, review diagnosis, serta menyetujui biaya **Batas I (s.d. Rp 2.500.000)**. | `dashboard`, `tickets`, `diagnosis`, `work_orders`, `vendor`, `maintenance`, `reports`, `admin` |
| `pejabat` | **Pejabat Berwenang (PPK / KPA)** | Memberikan persetujuan biaya perbaikan **Batas II (> Rp 2.500.000)** dan rujukan vendor eksternal. | `dashboard`, `diagnosis`, `reports`, `admin` |
| `bmn` | **Pengelola BMN / BMD** | Memantau kelayakan aset, sinkronisasi nomor BMN/NUP, dan rekomendasi aset rusak berat. | `dashboard`, `assets`, `reports`, `admin` |
| `auditor` | **Auditor / Inspektorat** | Pemeriksaan kepatuhan prosedur, transaksi suku cadang, BAST, dan *audit trail* penuh (*read-only*). | `dashboard`, `tickets`, `work_orders`, `assets`, `spare_parts`, `vendor`, `reports`, `admin` |

---

## 4. Alur Kerja End-to-End (Siklus Hidup Perbaikan)

### 4.1 Pengajuan Tiket (`SubmitTicketPage`)
- Pegawai atau Admin IT membuat tiket kerusakan dengan memilih aset terdaftar atau menggunakan **Quick Register** jika aset belum ada di database.
- Kategori kerusakan bawaan mencakup:
  - *Mati Total / Hardware Boot* (`High`)
  - *Masalah Layar & Baterai* (`Medium`)
  - *Printer Paper Jam / Mekanik* (`Medium`)
  - *Konfigurasi / Port Jaringan* (`Low`)
  - *Perangkat Tidak Terdeteksi* (`Medium`)
  - *Kerusakan Fisik / Aksesori* (`Low`)
- Status awal tiket: **`Menunggu Verifikasi`**.

### 4.2 Verifikasi & Triase (`TicketsPage`)
Admin IT atau Kepala Unit IT meninjau tiket masuk dengan 3 opsi tindakan:
1. **Tolak (`Rejected`)**: Wajib mengisi alasan penolakan (`reject_reason`).
2. **Jalur Reguler (`Diagnosis`)**: Menugaskan teknisi, memperbarui prioritas, atau mencocokkan aset hasil *Quick Register* ke master aset.
3. **Jalur Cepat / Fast-Track (`Work Order`)**: Untuk penanganan tanpa biaya & tanpa suku cadang (`Rp 0`), sistem langsung menerbitkan *Work Order* berstatus `In Progress`.

### 4.3 Diagnosis & Persetujuan Biaya Berjenjang (`DiagnosisPage`)
Teknisi mengisi checklist pemeriksaan, akar masalah (*root cause*), rekomendasi tindakan, dan estimasi biaya:
- **Deteksi Garansi Otomatis**: Sistem mengecek `warranty_expiry` pada master aset terhadap tanggal hari ini.
- **Aturan Persetujuan Biaya**:
  - **Estimasi = Rp 0** (dan bukan perbaikan vendor): **Disetujui Otomatis**, langsung menerbitkan *Work Order* (`Work Order`).
  - **Batas I (s.d. Rp 2.500.000)**: Menunggu persetujuan **Kepala Unit IT** (`kepala_it`). Status tiket menjadi `Pending Approval` dan **SLA dijeda (`sla_paused = 1`)**.
  - **Batas II (> Rp 2.500.000)**: Hanya dapat disetujui oleh **Pejabat Berwenang / PPK** (`pejabat`). Status tiket menjadi `Pending Approval` dan **SLA dijeda (`sla_paused = 1`)**.
- Jika estimasi **ditolak**, tiket kembali ke status `Diagnosis` (`sla_paused = 0`) untuk revisi.
- Jika **disetujui**, sistem menerbitkan *Work Order*, menambahkan estimasi biaya ke `accumulated_repair_cost` aset, dan mengubah status tiket menjadi `Work Order` (atau `At Vendor` dengan `sla_paused = 1` jika rekomendasinya *Perbaikan Vendor*).

### 4.4 Eksekusi Work Order, Suku Cadang, & Uji QC (`WorkOrdersPage` & `SparePartsPage`)
- Teknisi mencatat tindakan perbaikan dan pemakaian suku cadang pada *Work Order* (`POST /api/work-orders/:wo_id/consume-part`), yang secara atomik mengurangi stok pada tabel `spare_parts` serta mencatat histori `spare_part_transactions`.
- Sebelum serah terima, teknisi/Admin IT/Kepala IT wajib menyelesaikan **Uji Quality Control (QC)** dengan 3 indikator wajib lulus:
  1. `fungsi_utama` (Fungsi utama perangkat normal)
  2. `kelistrikan_stabil` (Kelistrikan & daya stabil)
  3. `fisik_bersih` (Kondisi fisik bersih & rapi)
- Setelah QC lulus, sistem menerbitkan nomor BAST otomatis (`BAST/TI/2026/...`) dan mengubah status WO serta tiket menjadi **`Handover`**.

### 4.5 Serah Terima (Handover), Loaner Blocking Rule, & Re-open
- **Blocking Rule Peminjaman Unit (*Loaner*)**: Tiket dan *Work Order* **tidak dapat ditutup (`Closed`)** apabila masih terdapat catatan pinjaman unit pengganti (`asset_loan_logs`) berstatus `Dipinjam` untuk tiket tersebut. Unit pengganti harus dikembalikan terlebih dahulu (`POST /api/loans/:loan_id/return`).
- Setelah serah terima dikonfirmasi (`POST /api/work-orders/:wo_id/handover`), status WO & tiket terkunci menjadi **`Closed`**, status operasional aset kembali menjadi `Active` dengan kondisi `Baik`, dan riwayat aset diperbarui.
- **Re-open Tiket**: Tiket yang sudah `Closed` dapat dibuka kembali sebagai tiket baru yang terhubung ke tiket asal (`parent_ticket_id`) apabila kerusakan berulang.

---

## 5. Daftar Modul Aplikasi

1. **Dashboard (`DashboardPage`)**: Ringkasan KPI operasional, status tiket, beban kerja, dan kepatuhan SLA sesuai peran.
2. **Pengajuan Perbaikan (`SubmitTicketPage`)**: Formulir pelaporan kerusakan perangkat + unggah bukti lampiran.
3. **Manajemen Tiket (`TicketsPage`)**: Daftar tiket, verifikasi/triase, *Fast-Track*, penugasan teknisi, serta *Re-open*.
4. **Diagnosis & Approval (`DiagnosisPage`)**: Form diagnosis teknis, deteksi garansi, dan persetujuan biaya Batas I / Batas II.
5. **Work Order & QC (`WorkOrdersPage`)**: Eksekusi perbaikan, pemakaian suku cadang, checklist QC, penerbitan BAST, dan konfirmasi serah terima.
6. **Master Aset & Loaner (`AssetsPage`)**: Inventaris aset TI (kode aset, NUP BMN, serial number, nilai perolehan, garansi, riwayat perbaikan) serta manajemen peminjaman unit pengganti (*checkout* & *return*).
7. **Suku Cadang & Stok (`SparePartsPage`)**: Master stok suku cadang, batas stok minimum, barang masuk (*stock-in*), dan riwayat transaksi keluar/masuk.
8. **Logistik Vendor (`VendorLogisticsPage`)**: Pencatatan pengiriman unit ke vendor eksternal (nomor surat jalan, kelengkapan aksesori, status sanitasi data, ETA kembali, progres, dan penerimaan kembali).
9. **Pemeliharaan Rutin (`MaintenancePage`)**: Jadwal pemeliharaan preventif berkala dan penyelesaian tugas pemeliharaan.
10. **Laporan & Ekspor (`ReportsPage`)**: Laporan operasional dan ekspor data ke format Excel (`.xlsx`) melalui `/api/reports/export.xlsx`.
11. **Admin & Audit Trail (`AdminAuditPage`)**: Manajemen user, kategori pengaduan, matriks RBAC, serta *Audit Trail* aktivitas sistem yang bersifat *immutable*.

---

## 6. Model Data Utama (`simph.db`)

Database SQLite (`SIMPH/server/data/simph.db`) terdiri dari tabel-tabel berikut:
- `users` — Data akun pegawai, NIP, unit, jabatan, peran (`role_id`), dan hash kata sandi.
- `complaint_categories` — Daftar kategori kerusakan beserta prioritas bawaan.
- `assets` & `asset_history` — Data master aset BMN/TI, garansi, akumulasi biaya perbaikan, dan riwayat kejadian aset.
- `asset_loan_logs` — Log peminjaman dan pengembalian unit pengganti (*loaner*).
- `repair_tickets` — Tiket pengaduan kerusakan, tenggat SLA, status jeda SLA (`sla_paused`), flag `fast_track`, dan referensi `parent_ticket_id`.
- `diagnosis_records` — Catatan diagnosis teknis, estimasi biaya, status garansi, dan status persetujuan.
- `work_orders` — Surat perintah kerja, log tindakan, daftar suku cadang terpakai, hasil checklist QC, dan nomor BAST.
- `spare_parts` & `spare_part_transactions` — Master stok suku cadang dan mutasi keluar/masuk.
- `vendors` & `vendor_handover_logs` — Data rekanan vendor dan log serah terima perangkat ke/dari vendor.
- `maintenance_schedules` — Jadwal pemeliharaan preventif.
- `audit_logs` — Rekaman log audit *immutable* setiap aksi penting di seluruh modul.

---

## 7. Akun Bawaan (Lingkungan Demo / Baseline)

Seluruh akun *seed* awal menggunakan kata sandi bawaan: **`simph2026`**

| User ID | NIP | Nama | Peran (`role_id`) | Unit Kerja |
| :--- | :--- | :--- | :--- | :--- |
| `USR-01` | `199104122015032004` | Rina Kusumawati, S.E. | `pegawai` | Bagian Keuangan & Anggaran |
| `USR-02` | `198807192012121002` | Budi Santoso, S.Kom. | `admin_it` | Bidang Pengelolaan TI |
| `USR-03` | `199402052019031005` | Dimas Prasetyo, A.Md. | `teknisi` | Bidang Pengelolaan TI |
| `USR-04` | `197911222005011003` | Ir. Hendra Wijaya, M.T.I. | `kepala_it` | Bidang Pengelolaan TI |
| `USR-05` | `197405101999031001` | Drs. Agus Setiawan, M.M. | `pejabat` | Sekretariat Instansi (PPK) |
| `USR-06` | `198609152010122003` | Siti Rahmawati, S.Ak. | `bmn` | Subbagian Perlengkapan & BMN |
| `USR-07` | `198103082006041002` | Haryanto, S.E., Ak., CFE | `auditor` | Inspektorat Jenderal |
| `USR-08` | `199208172018011002` | Fajar Nugroho | `pegawai` | Loket Pelayanan Terpadu |
| `USR-09` | `199003212014022001` | Dewi Lestari | `pegawai` | Subbagian Tata Usaha & Persuratan |
| `USR-10` | `199311092019031003` | Andi Pratama | `pegawai` | Bidang Pengelolaan TI |
