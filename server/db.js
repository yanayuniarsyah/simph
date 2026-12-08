import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'simph.db');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      nip TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      jabatan TEXT NOT NULL,
      role_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Aktif',
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaint_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      default_priority TEXT NOT NULL DEFAULT 'Medium',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS assets (
      asset_id TEXT PRIMARY KEY,
      asset_code TEXT UNIQUE NOT NULL,
      bmn_number TEXT NOT NULL,
      serial_number TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      acquisition_date TEXT NOT NULL,
      acquisition_value INTEGER NOT NULL DEFAULT 0,
      warranty_expiry TEXT NOT NULL,
      unit TEXT NOT NULL,
      location TEXT NOT NULL,
      responsible_user_id TEXT,
      responsible_user TEXT NOT NULL,
      operational_status TEXT NOT NULL DEFAULT 'Active',
      asset_condition TEXT NOT NULL DEFAULT 'Baik',
      is_verified INTEGER NOT NULL DEFAULT 1,
      accumulated_repair_cost INTEGER NOT NULL DEFAULT 0,
      loaned_to TEXT
    );

    CREATE TABLE IF NOT EXISTS asset_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id TEXT NOT NULL,
      date TEXT NOT NULL,
      event TEXT NOT NULL,
      actor TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS asset_loan_logs (
      loan_id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      loaner_asset_id TEXT NOT NULL,
      loaner_asset_code TEXT NOT NULL,
      borrower_id TEXT,
      borrower_name TEXT NOT NULL,
      date_out TEXT NOT NULL,
      date_returned TEXT,
      status TEXT NOT NULL DEFAULT 'Dipinjam'
    );

    CREATE TABLE IF NOT EXISTS repair_tickets (
      ticket_id TEXT PRIMARY KEY,
      asset_id TEXT,
      asset_label TEXT NOT NULL,
      reporter_id TEXT NOT NULL,
      reporter TEXT NOT NULL,
      unit TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      description TEXT NOT NULL,
      attachment_url TEXT,
      created_at TEXT NOT NULL,
      sla_deadline TEXT NOT NULL,
      sla_breached INTEGER NOT NULL DEFAULT 0,
      sla_paused INTEGER NOT NULL DEFAULT 0,
      fast_track INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      assigned_tech TEXT,
      loaner_asset_code TEXT,
      is_quick_register INTEGER NOT NULL DEFAULT 0,
      reject_reason TEXT,
      parent_ticket_id TEXT
    );

    CREATE TABLE IF NOT EXISTS diagnosis_records (
      diag_id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      asset_id TEXT,
      technician TEXT NOT NULL,
      date TEXT NOT NULL,
      checklist_json TEXT NOT NULL,
      root_cause TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      estimated_cost INTEGER NOT NULL DEFAULT 0,
      warranty_active INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL,
      approval_level TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      wo_id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      asset_id TEXT,
      asset_label TEXT NOT NULL,
      reporter TEXT NOT NULL,
      technician TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      actions_log TEXT NOT NULL,
      parts_used_json TEXT NOT NULL DEFAULT '[]',
      qc_passed INTEGER NOT NULL DEFAULT 0,
      qc_checklist_json TEXT NOT NULL DEFAULT '{"fungsi_utama":false,"kelistrikan_stabil":false,"fisik_bersih":false}',
      photo_before INTEGER NOT NULL DEFAULT 1,
      photo_after INTEGER NOT NULL DEFAULT 0,
      bast_number TEXT,
      estimated_cost INTEGER NOT NULL DEFAULT 0,
      actual_vendor_cost INTEGER NOT NULL DEFAULT 0,
      actual_notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      part_id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 1,
      price INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS spare_part_transactions (
      tx_id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      part_id TEXT NOT NULL,
      part_name TEXT NOT NULL,
      type TEXT NOT NULL,
      qty INTEGER NOT NULL,
      ref TEXT NOT NULL,
      actor TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vendors (
      vendor_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      pic TEXT NOT NULL,
      phone TEXT NOT NULL,
      contract_no TEXT NOT NULL,
      contract_end TEXT NOT NULL,
      specialty TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.5
    );

    CREATE TABLE IF NOT EXISTS vendor_handover_logs (
      log_id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      asset_label TEXT NOT NULL,
      vendor_name TEXT NOT NULL,
      surat_jalan TEXT NOT NULL,
      date_out TEXT NOT NULL,
      eta_return TEXT NOT NULL,
      accessories TEXT NOT NULL,
      data_sanitized INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL,
      progress_note TEXT NOT NULL,
      date_returned TEXT
    );

    CREATE TABLE IF NOT EXISTS maintenance_schedules (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      schedule TEXT NOT NULL,
      frequency TEXT NOT NULL,
      technician TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      actor TEXT NOT NULL,
      role TEXT NOT NULL,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS record_chatter (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'note',
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migration for existing simph.db work_orders columns
  const woCols = new Set(db.prepare('PRAGMA table_info(work_orders)').all().map((c) => c.name));
  if (!woCols.has('estimated_cost')) db.exec('ALTER TABLE work_orders ADD COLUMN estimated_cost INTEGER NOT NULL DEFAULT 0;');
  if (!woCols.has('actual_vendor_cost')) db.exec('ALTER TABLE work_orders ADD COLUMN actual_vendor_cost INTEGER NOT NULL DEFAULT 0;');
  if (!woCols.has('actual_notes')) db.exec("ALTER TABLE work_orders ADD COLUMN actual_notes TEXT NOT NULL DEFAULT '';");

  const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (count === 0) {
    seedDatabase();
  }
}

function seedDatabase() {
  const defaultHash = bcrypt.hashSync('simph2026', 10);

  const insertUser = db.prepare(
    `INSERT INTO users (user_id, nip, name, unit, jabatan, role_id, status, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const users = [
    ['USR-01', '199104122015032004', 'Rina Kusumawati, S.E.', 'Bagian Keuangan & Anggaran', 'Analis Anggaran Ahli Pertama', 'pegawai', 'Aktif'],
    ['USR-02', '198807192012121002', 'Budi Santoso, S.Kom.', 'Bidang Pengelolaan TI', 'Pranata Komputer Muda (Helpdesk)', 'admin_it', 'Aktif'],
    ['USR-03', '199402052019031005', 'Dimas Prasetyo, A.Md.', 'Bidang Pengelolaan TI', 'Teknisi Sarana & Prasarana TI', 'teknisi', 'Aktif'],
    ['USR-04', '197911222005011003', 'Ir. Hendra Wijaya, M.T.I.', 'Bidang Pengelolaan TI', 'Kepala Bidang Pengelolaan TI', 'kepala_it', 'Aktif'],
    ['USR-05', '197405101999031001', 'Drs. Agus Setiawan, M.M.', 'Sekretariat Instansi', 'Pejabat Pembuat Komitmen (PPK)', 'pejabat', 'Aktif'],
    ['USR-06', '198609152010122003', 'Siti Rahmawati, S.Ak.', 'Subbagian Perlengkapan & BMN', 'Pengelola Barang Milik Negara', 'bmn', 'Aktif'],
    ['USR-07', '198103082006041002', 'Haryanto, S.E., Ak., CFE', 'Inspektorat Jenderal', 'Auditor Ahli Madya', 'auditor', 'Aktif'],
    ['USR-08', '199208172018011002', 'Fajar Nugroho', 'Loket Pelayanan Terpadu', 'Petugas Pelayanan Publik', 'pegawai', 'Aktif'],
    ['USR-09', '199003212014022001', 'Dewi Lestari', 'Subbagian Tata Usaha & Persuratan', 'Pengelola Persuratan', 'pegawai', 'Aktif'],
    ['USR-10', '199311092019031003', 'Andi Pratama', 'Bidang Pengelolaan TI', 'Administrator Jaringan', 'pegawai', 'Aktif'],
  ];
  for (const u of users) insertUser.run(...u, defaultHash);

  const insertCat = db.prepare(`INSERT INTO complaint_categories (id, name, default_priority, active) VALUES (?, ?, ?, 1)`);
  [
    ['CAT-01', 'Mati Total / Hardware Boot', 'High'],
    ['CAT-02', 'Masalah Layar & Baterai', 'Medium'],
    ['CAT-03', 'Printer Paper Jam / Mekanik', 'Medium'],
    ['CAT-04', 'Konfigurasi / Port Jaringan', 'Low'],
    ['CAT-05', 'Perangkat Tidak Terdeteksi', 'Medium'],
    ['CAT-06', 'Kerusakan Fisik / Aksesori', 'Low'],
  ].forEach((c) => insertCat.run(...c));

  const insertAsset = db.prepare(`
    INSERT INTO assets (asset_id, asset_code, bmn_number, serial_number, category, brand, model, acquisition_date, acquisition_value, warranty_expiry, unit, location, responsible_user_id, responsible_user, operational_status, asset_condition, is_verified, accumulated_repair_cost, loaned_to)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  [
    ['AST-001', 'SIMPH-2026-0001', '3.10.01.02.001 / NUP 142', 'SN-DELL-994821A', 'Laptop', 'Dell', 'Latitude 5440 i7 / 16GB / 512GB SSD', '2025-06-15', 18500000, '2027-06-15', 'Bagian Keuangan & Anggaran', 'Gedung A, Lt. 2, Ruang Anggaran', 'USR-01', 'Rina Kusumawati, S.E.', 'In Repair', 'Rusak Ringan', 0, null],
    ['AST-002', 'SIMPH-2026-0002', '3.10.01.01.002 / NUP 088', 'SN-HP-PRO400-7712', 'PC Desktop', 'HP', 'ProDesk 400 G9 SFF', '2022-03-10', 11200000, '2024-03-10', 'Loket Pelayanan Terpadu', 'Gedung Pelayanan, Lt. 1, Loket 3', 'USR-08', 'Fajar Nugroho', 'In Repair', 'Rusak Ringan', 1450000, null],
    ['AST-003', 'SIMPH-2026-0003', '3.10.02.03.001 / NUP 019', 'SN-EPSON-L15150-332', 'Printer', 'Epson', 'EcoTank L15150 A3 Wi-Fi', '2021-11-04', 12800000, '2023-11-04', 'Subbagian Tata Usaha & Persuratan', 'Gedung A, Lt. 1, Ruang Persuratan', 'USR-09', 'Dewi Lestari', 'At Vendor', 'Rusak Berat', 7200000, null],
    ['AST-004', 'SIMPH-2026-0004', '3.10.01.03.005 / NUP 004', 'SN-CISCO-C9300-1102', 'Perangkat Jaringan', 'Cisco', 'Catalyst 9300 48-Port PoE+ Core Switch', '2024-01-20', 68000000, '2027-01-20', 'Bidang Pengelolaan TI', 'Gedung B, Lt. 3, Ruang Server Utama', 'USR-04', 'Ir. Hendra Wijaya, M.T.I.', 'Active', 'Baik', 0, null],
    ['AST-005', 'SIMPH-2026-0005', '3.10.01.02.001 / NUP 205', 'SN-LENOVO-T14-8820', 'Laptop', 'Lenovo', 'ThinkPad T14 Gen 3 (Unit Cadangan / Loaner)', '2024-08-12', 17500000, '2027-08-12', 'Bidang Pengelolaan TI', 'Gedung B, Lt. 2, Gudang TI', 'USR-02', 'Budi Santoso, S.Kom.', 'Loaned Out', 'Baik', 0, 'Rina Kusumawati, S.E. (Tiket TIK-2026-0101)'],
    ['AST-006', 'SIMPH-2026-0006', '3.10.02.04.002 / NUP 031', 'SN-APC-SMT2200-509', 'UPS', 'APC', 'Smart-UPS 2200VA LCD', '2023-05-18', 14500000, '2025-05-18', 'Bidang Pengelolaan TI', 'Gedung B, Lt. 3, Ruang Server Utama', 'USR-03', 'Dimas Prasetyo, A.Md.', 'Active', 'Baik', 1800000, null],
  ].forEach((a) => insertAsset.run(...a));

  const insertHist = db.prepare(`INSERT INTO asset_history (asset_id, date, event, actor) VALUES (?, ?, ?, ?)`);
  [
    ['AST-001', '2025-06-15', 'Registrasi Aset & Sinkronisasi NUP BMN', 'Siti Rahmawati (BMN)'],
    ['AST-001', '2026-12-05', 'Dilaporkan rusak (Layar berkedip & baterai drop)', 'Rina Kusumawati'],
    ['AST-002', '2022-03-10', 'Pengadaan & Penempatan Loket 3', 'Admin IT'],
    ['AST-002', '2025-08-19', 'Penggantian Power Supply (Rp 1.450.000)', 'Dimas Prasetyo'],
    ['AST-003', '2021-11-04', 'Registrasi Master BMN', 'Admin IT'],
    ['AST-003', '2026-12-01', 'Dikirim ke Vendor CV Mitra Solusi Teknologi', 'Budi Santoso'],
  ].forEach((h) => insertHist.run(...h));

  db.prepare(`INSERT INTO asset_loan_logs (loan_id, ticket_id, loaner_asset_id, loaner_asset_code, borrower_id, borrower_name, date_out, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
    'LOAN-2026-001', 'TIK-2026-0101', 'AST-005', 'SIMPH-2026-0005', 'USR-01', 'Rina Kusumawati, S.E.', '2026-12-05', 'Dipinjam'
  );

  const insertTicket = db.prepare(`
    INSERT INTO repair_tickets (ticket_id, asset_id, asset_label, reporter_id, reporter, unit, category, priority, description, created_at, sla_deadline, sla_breached, sla_paused, fast_track, status, assigned_tech, loaner_asset_code, is_quick_register)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  [
    ['TIK-2026-0101', 'AST-001', 'SIMPH-2026-0001 — Dell Latitude 5440', 'USR-01', 'Rina Kusumawati, S.E.', 'Bagian Keuangan & Anggaran', 'Masalah Layar & Baterai', 'Medium', 'Layar laptop berkedip saat sudut dibuka >90 derajat dan baterai hanya bertahan 20 menit.', '2026-12-05 09:15', '2026-12-08 09:15', 0, 0, 0, 'Diagnosis', 'Dimas Prasetyo, A.Md.', 'SIMPH-2026-0005', 0],
    ['TIK-2026-0102', 'AST-002', 'SIMPH-2026-0002 — HP ProDesk 400 G9', 'USR-08', 'Fajar Nugroho', 'Loket Pelayanan Terpadu', 'Mati Total / Hardware Boot', 'High', 'PC loket pelayanan 3 tidak mau menyala sejak pagi, lampu indikator berkedip oranye.', '2026-12-04 08:20', '2026-12-05 08:20', 1, 1, 0, 'Pending Approval', 'Dimas Prasetyo, A.Md.', null, 0],
    ['TIK-2026-0103', 'AST-003', 'SIMPH-2026-0003 — Epson EcoTank L15150', 'USR-09', 'Dewi Lestari', 'Subbagian Tata Usaha & Persuratan', 'Printer Paper Jam / Mekanik', 'High', 'Kertas selalu tersangkut di roller belakang dan muncul kode error 031006.', '2026-11-30 13:40', '2026-12-01 13:40', 1, 1, 0, 'At Vendor', 'Dimas Prasetyo, A.Md.', null, 0],
    ['TIK-2026-0104', 'AST-004', 'SIMPH-2026-0004 — Cisco Catalyst 9300', 'USR-10', 'Andi Pratama', 'Bidang Pengelolaan TI', 'Konfigurasi / Port Jaringan', 'Low', 'Port 24 VLAN tamu perlu di-reset dan dikonfigurasi ulang untuk ruang rapat.', '2026-12-07 08:45', '2026-12-12 08:45', 0, 0, 0, 'Menunggu Verifikasi', null, null, 0],
    ['TIK-2026-0105', null, '[Quick Register] Scanner Canon DR-C225 (Ruang Arsip)', 'USR-01', 'Rina Kusumawati, S.E.', 'Bagian Keuangan & Anggaran', 'Perangkat Tidak Terdeteksi', 'Medium', 'Scanner arsip tidak terbaca di komputer, belum memiliki stiker QR SIMPH.', '2026-12-07 10:10', '2026-12-10 10:10', 0, 0, 0, 'Menunggu Verifikasi', null, null, 1],
  ].forEach((t) => insertTicket.run(...t));

  db.prepare(`
    INSERT INTO diagnosis_records (diag_id, ticket_id, asset_id, technician, date, checklist_json, root_cause, recommendation, estimated_cost, warranty_active, approval_status, approval_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'DIAG-001', 'TIK-2026-0102', 'AST-002', 'Dimas Prasetyo, A.Md.', '2026-12-04 11:00',
    JSON.stringify({ fisik: true, daya: false, komponen_internal: false, koneksi: true }),
    'Kapasitor motherboard mengalami short circuit akibat lonjakan tegangan listrik.',
    'Perbaikan Vendor', 3250000, 0, 'Menunggu Pejabat Berwenang (Batas II)', 'Batas II (> Rp 2.500.000)'
  );

  db.prepare(`
    INSERT INTO work_orders (wo_id, ticket_id, asset_id, asset_label, reporter, technician, type, status, scheduled_date, actions_log, parts_used_json, qc_passed, qc_checklist_json, photo_before, photo_after, bast_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'WO-2026-0089', 'TIK-2026-0106', 'AST-006', 'SIMPH-2026-0006 — APC Smart-UPS 2200VA', 'Dimas Prasetyo, A.Md.', 'Dimas Prasetyo, A.Md.',
    'Internal', 'In Progress', '2026-12-07', 'Kalibrasi beban output dan pengecekan konektor baterai rak server.',
    '[]', 0, JSON.stringify({ fungsi_utama: false, kelistrikan_stabil: false, fisik_bersih: false }), 1, 0, null
  );

  const insertPart = db.prepare(`INSERT INTO spare_parts (part_id, code, name, category, unit, stock, min_stock, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['PRT-001', 'SP-RAM-16D4', 'RAM DDR4 16GB SODIMM', 'Memori', 'Keping', 8, 3, 650000],
    ['PRT-002', 'SP-SSD-512N', 'SSD NVMe M.2 512GB', 'Penyimpanan', 'Unit', 4, 5, 850000],
    ['PRT-003', 'SP-PSU-400W', 'Power Supply SFF 310W HP', 'Daya', 'Unit', 2, 2, 1150000],
    ['PRT-004', 'SP-BAT-UPS', 'Baterai VRLA 12V 9Ah UPS', 'Daya', 'Buah', 6, 4, 320000],
    ['PRT-005', 'SP-PASTE-TH', 'Thermal Paste High-Perf', 'Pendingin', 'Tube', 12, 3, 95000],
  ].forEach((p) => insertPart.run(...p));

  const insertTx = db.prepare(`INSERT INTO spare_part_transactions (tx_id, date, part_id, part_name, type, qty, ref, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['TX-2026-041', '2026-12-01 09:00', 'PRT-001', 'RAM DDR4 16GB SODIMM', 'Masuk', 5, 'PO-2026-118 (Pengadaan Q4)', 'Budi Santoso'],
    ['TX-2026-042', '2026-12-03 14:20', 'PRT-004', 'Baterai VRLA 12V 9Ah UPS', 'Keluar', 2, 'WO-2026-0084', 'Dimas Prasetyo'],
  ].forEach((tx) => insertTx.run(...tx));

  const insertVendor = db.prepare(`INSERT INTO vendors (vendor_id, name, pic, phone, contract_no, contract_end, specialty, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['VND-01', 'CV Mitra Solusi Teknologi', 'Bapak Eko Prasetyo', '0812-8890-1122', 'SPK/04/TI/2026', '2026-12-31', 'Printer, Scanner & PC Desktop', 4.5],
    ['VND-02', 'PT Nusantara Data Care', 'Ibu Ratna Sari', '0811-9902-4411', 'SPK/07/TI/2026', '2027-06-30', 'Server, Core Switch & Garansi Resmi Dell/Cisco', 4.8],
  ].forEach((v) => insertVendor.run(...v));

  db.prepare(`
    INSERT INTO vendor_handover_logs (log_id, ticket_id, asset_id, asset_label, vendor_name, surat_jalan, date_out, eta_return, accessories, data_sanitized, status, progress_note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'VLOG-2026-012', 'TIK-2026-0103', 'AST-003', 'SIMPH-2026-0003 — Epson EcoTank L15150', 'CV Mitra Solusi Teknologi',
    'SJ-OUT/TI/2026/088', '2026-12-01', '2026-12-08', 'Kabel Power, Tray Kertas A3, Tanpa Tinta Cadangan', 1,
    'Sedang Dikerjakan Vendor', 'Menunggu kedatangan komponen ASF Roller Assembly dari distributor resmi.'
  );

  const insertPm = db.prepare(`INSERT INTO maintenance_schedules (id, title, category, location, schedule, frequency, technician, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  [
    ['PM-01', 'Pembersihan & Cek Suhu Ruang Server Utama', 'Server & Jaringan', 'Gedung B, Lt. 3', '2026-12-10', 'Bulanan', 'Dimas Prasetyo, A.Md.', 'Terjadwal'],
    ['PM-02', 'Kalibrasi & Uji Beban Baterai UPS', 'UPS', 'Seluruh Gedung', '2026-12-15', 'Triwulanan', 'Dimas Prasetyo, A.Md.', 'Terjadwal'],
    ['PM-03', 'Pembersihan Head & Roller Printer Loket', 'Printer', 'Gedung Pelayanan, Lt. 1', '2026-12-03', 'Bulanan', 'Dimas Prasetyo, A.Md.', 'Selesai'],
  ].forEach((m) => insertPm.run(...m));

  const insertAud = db.prepare(`INSERT INTO audit_logs (id, timestamp, actor, role, module, action, detail) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  [
    ['AUD-9001', '2026-12-07 08:45:12', 'Andi Pratama', 'Pegawai / Pengguna', 'Pengajuan Tiket', 'CREATE_TICKET', 'Membuat tiket TIK-2026-0104 untuk aset SIMPH-2026-0004'],
    ['AUD-9002', '2026-12-05 09:25:00', 'Budi Santoso, S.Kom.', 'Admin IT (Helpdesk & Logistik)', 'Manajemen Aset', 'LOANER_OUT', 'Menyerahkan unit loaner SIMPH-2026-0005 ke Rina Kusumawati (TIK-2026-0101)'],
    ['AUD-9003', '2026-12-04 11:05:33', 'Dimas Prasetyo, A.Md.', 'Teknisi IT', 'Diagnosis', 'SUBMIT_DIAGNOSIS', 'Mengirim diagnosis TIK-2026-0102 dengan estimasi Rp 3.250.000 (Menunggu Approval Batas II)'],
    ['AUD-9004', '2026-12-01 14:10:05', 'Budi Santoso, S.Kom.', 'Admin IT (Helpdesk & Logistik)', 'Logistik Vendor', 'VENDOR_HANDOVER_OUT', 'Mencatat pengiriman AST-003 ke CV Mitra Solusi Teknologi (SJ-OUT/TI/2026/088)'],
  ].forEach((a) => insertAud.run(...a));
}
