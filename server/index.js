import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import XLSX from 'xlsx';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { db, initDb } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

initDb();

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'simph-gov-secret-2026-baseline';
const APPROVAL_LIMIT_1 = 2500000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// File Upload Storage (NFR-010: validasi MIME ketat & maks 10 MB)
const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'video/mp4',
]);

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) cb(null, true);
    else cb(new Error('Tipe file tidak diizinkan (hanya JPG, PNG, WEBP, PDF, MP4).'));
  },
});

// Helper: Immutable Audit Log
function logAudit(user, moduleName, action, detail) {
  const count = db.prepare('SELECT COUNT(*) as c FROM audit_logs').get().c;
  const id = `AUD-${9001 + count}`;
  const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
  db.prepare(
    `INSERT INTO audit_logs (id, timestamp, actor, role, module, action, detail) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, ts, user.name, user.role_id, moduleName, action, detail);
}

// Helper: Odoo-style Record Chatter
function logChatter(user, entityType, entityId, body, messageType = 'system') {
  const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
  db.prepare(
    `INSERT INTO record_chatter (entity_type, entity_id, author_id, author_name, author_role, message_type, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(entityType, entityId, user.user_id, user.name, user.role_id, messageType, body, ts);
}

// Helper: Cross-module SIMP Technician Availability (Cuti/Izin & Kehadiran Hari Ini)
function getTechnicianAvailability() {
  const techs = db
    .prepare(`SELECT user_id, name, unit, jabatan, role_id FROM users WHERE role_id IN ('teknisi', 'admin_it') AND status = 'Aktif' ORDER BY role_id DESC, name ASC`)
    .all();

  const simpDbPath = path.resolve('../SIMP/server/data/simp.db');
  if (!fs.existsSync(simpDbPath)) {
    return techs.map((t) => ({ ...t, available: true, statusLabel: 'Tersedia (SIMP Offline)', leaveReason: null }));
  }

  let simpDb = null;
  try {
    simpDb = new DatabaseSync(simpDbPath, { readOnly: true });
    const today = new Date().toISOString().slice(0, 10);
    const leaves = simpDb
      .prepare(`SELECT user_id, request_type, start_date, end_date, status, reason FROM leave_requests WHERE start_date <= ? AND end_date >= ? AND status IN ('Disetujui', 'Menunggu Persetujuan')`)
      .all(today, today);
    const logs = simpDb
      .prepare(`SELECT user_id, tap_type, status_kehadiran, tap_timestamp FROM attendance_logs WHERE date_key = ? ORDER BY tap_timestamp DESC`)
      .all(today);

    return techs.map((t) => {
      const approvedLeave = leaves.find((l) => l.user_id === t.user_id && l.status === 'Disetujui');
      const pendingLeave = leaves.find((l) => l.user_id === t.user_id && l.status === 'Menunggu Persetujuan');
      const todayLog = logs.find((l) => l.user_id === t.user_id);

      if (approvedLeave) {
        return {
          ...t,
          available: false,
          statusLabel: `Cuti/Izin: ${approvedLeave.request_type} (${approvedLeave.start_date} s.d. ${approvedLeave.end_date})`,
          leaveReason: approvedLeave.reason,
        };
      }
      if (pendingLeave) {
        return {
          ...t,
          available: true,
          statusLabel: `Pengajuan ${pendingLeave.request_type} (Menunggu)`,
          leaveReason: pendingLeave.reason,
        };
      }
      if (todayLog) {
        return {
          ...t,
          available: true,
          statusLabel: `Hadir (${todayLog.status_kehadiran})`,
          leaveReason: null,
        };
      }
      return {
        ...t,
        available: true,
        statusLabel: 'Belum Tap-In di SIMP',
        leaveReason: null,
      };
    });
  } catch {
    return techs.map((t) => ({ ...t, available: true, statusLabel: 'Tersedia', leaveReason: null }));
  } finally {
    if (simpDb) {
      try { simpDb.close(); } catch {}
    }
  }
}

// Helper: Atomic Transaction Wrapper
function runTx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const res = fn();
    db.exec('COMMIT');
    return res;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Middleware: Auth JWT
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token autentikasi diperlukan.' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT user_id, nip, name, unit, jabatan, role_id, status FROM users WHERE user_id = ?').get(decoded.user_id);
    if (!user || user.status !== 'Aktif') {
      return res.status(401).json({ error: 'Akun tidak ditemukan atau nonaktif.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Token tidak valid atau kedaluwarsa.' });
  }
}

// Middleware: RBAC
function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role_id)) {
      return res.status(403).json({ error: `Akses ditolak untuk peran ${req.user.role_id}.` });
    }
    next();
  };
}

// 1. AUTH ENDPOINTS
app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'ID Pegawai / NIP dan kata sandi wajib diisi.' });
  }
  const user = db
    .prepare('SELECT * FROM users WHERE lower(user_id) = lower(?) OR nip = ?')
    .get(identifier.trim(), identifier.trim());

  if (!user || user.status !== 'Aktif') {
    return res.status(401).json({ error: 'ID Pegawai/NIP tidak ditemukan atau akun nonaktif.' });
  }
  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Kata sandi salah.' });
  }

  const token = jwt.sign({ user_id: user.user_id, role_id: user.role_id }, JWT_SECRET, { expiresIn: '12h' });
  const { password_hash: _ph, ...safeUser } = user;
  logAudit(safeUser, 'Autentikasi', 'LOGIN', `Login berhasil (${safeUser.user_id})`);
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// 2. BOOTSTRAP STATE ENDPOINT (Row-Level Security untuk Pegawai)
app.get('/api/bootstrap', authMiddleware, (req, res) => {
  const users = db.prepare('SELECT user_id, nip, name, unit, jabatan, role_id, status FROM users ORDER BY user_id ASC').all();
  const complaintCategories = db
    .prepare('SELECT id, name, default_priority, active FROM complaint_categories ORDER BY id ASC')
    .all()
    .map((c) => ({ ...c, active: Boolean(c.active) }));

  const assetsRaw = db.prepare('SELECT * FROM assets ORDER BY asset_code ASC').all();
  const histRows = db.prepare('SELECT * FROM asset_history ORDER BY id DESC').all();
  const assets = assetsRaw.map((a) => ({
    ...a,
    is_verified: Boolean(a.is_verified),
    history: histRows.filter((h) => h.asset_id === a.asset_id),
  }));

  let ticketsQuery = 'SELECT * FROM repair_tickets ORDER BY created_at DESC';
  let tickets = db.prepare(ticketsQuery).all().map((t) => ({
    ...t,
    sla_breached: Boolean(t.sla_breached),
    sla_paused: Boolean(t.sla_paused),
    fast_track: Boolean(t.fast_track),
    is_quick_register: Boolean(t.is_quick_register),
  }));

  // Row-level isolation: Pegawai hanya melihat tiket & WO miliknya, tanpa akses modul internal IT/Audit
  if (req.user.role_id === 'pegawai') {
    tickets = tickets.filter((t) => t.reporter_id === req.user.user_id || t.reporter === req.user.name);
  }

  const diagnoses = db
    .prepare('SELECT * FROM diagnosis_records ORDER BY date DESC')
    .all()
    .map((d) => ({
      ...d,
      checklist: JSON.parse(d.checklist_json || '{}'),
      warranty_active: Boolean(d.warranty_active),
    }));

  const workOrders = db
    .prepare('SELECT * FROM work_orders ORDER BY wo_id DESC')
    .all()
    .map((w) => ({
      ...w,
      parts_used: JSON.parse(w.parts_used_json || '[]'),
      qc_passed: Boolean(w.qc_passed),
      qc_checklist: JSON.parse(w.qc_checklist_json || '{}'),
      photo_before: Boolean(w.photo_before),
      photo_after: Boolean(w.photo_after),
    }));

  const spareParts = db.prepare('SELECT * FROM spare_parts ORDER BY code ASC').all();
  const sparePartTx = db.prepare('SELECT * FROM spare_part_transactions ORDER BY tx_id DESC').all();
  const vendors = db.prepare('SELECT * FROM vendors ORDER BY vendor_id ASC').all();
  const vendorLogs = db
    .prepare('SELECT * FROM vendor_handover_logs ORDER BY log_id DESC')
    .all()
    .map((v) => ({ ...v, data_sanitized: Boolean(v.data_sanitized) }));
  const loanLogs = db.prepare('SELECT * FROM asset_loan_logs ORDER BY loan_id DESC').all();
  const maintenance = db.prepare('SELECT * FROM maintenance_schedules ORDER BY id ASC').all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200').all();
  const chatter = db.prepare('SELECT * FROM record_chatter ORDER BY id DESC LIMIT 300').all();
  const technicians = getTechnicianAvailability();

  if (req.user.role_id === 'pegawai') {
    const myTicketIds = new Set(tickets.map((t) => t.ticket_id));
    const myWos = workOrders.filter((w) => myTicketIds.has(w.ticket_id));
    const myWoIds = new Set(myWos.map((w) => w.wo_id));
    return res.json({
      users: users.filter((u) => u.user_id === req.user.user_id),
      complaintCategories,
      assets,
      tickets,
      diagnoses: [],
      workOrders: myWos,
      spareParts: [],
      sparePartTx: [],
      vendors: [],
      vendorLogs: [],
      loanLogs: loanLogs.filter((l) => l.borrower_id === req.user.user_id),
      maintenance: [],
      auditLogs: [],
      chatter: chatter.filter(
        (c) => c.message_type !== 'note' && ((c.entity_type === 'ticket' && myTicketIds.has(c.entity_id)) || (c.entity_type === 'wo' && myWoIds.has(c.entity_id)))
      ),
      technicians: [],
    });
  }

  res.json({
    users,
    complaintCategories,
    assets,
    tickets,
    diagnoses,
    workOrders,
    spareParts,
    sparePartTx,
    vendors,
    vendorLogs,
    loanLogs,
    maintenance,
    auditLogs: req.user.role_id === 'teknisi' ? [] : auditLogs,
    chatter,
    technicians,
  });
});

// 3. FILE UPLOAD (NFR-010)
app.post('/api/upload', authMiddleware, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Berkas tidak ditemukan.' });
  res.json({
    filename: req.file.filename,
    originalName: req.file.originalname,
    url: `/uploads/${req.file.filename}`,
  });
});

// 4. TIKET PERBAIKAN (MOD-03 & MOD-04)
app.post('/api/tickets', authMiddleware, (req, res) => {
  const { reporter_id, is_quick_register, asset_id, quick_asset_name, category, priority, description, attachment_url } = req.body || {};
  if (!description?.trim()) return res.status(400).json({ error: 'Kronologi kerusakan wajib diisi.' });

  const reporter = db.prepare('SELECT * FROM users WHERE user_id = ? AND status = ?').get(reporter_id || req.user.user_id, 'Aktif');
  if (!reporter) return res.status(400).json({ error: 'ID Pegawai pelapor tidak valid atau nonaktif.' });

  const result = runTx(() => {
    const count = db.prepare('SELECT COUNT(*) as c FROM repair_tickets').get().c;
    const ticket_id = `TIK-2026-0${106 + count}`;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const slaDeadline = priority === 'Critical' ? '2026-12-07 20:00' : '2026-12-10 16:00';

    let assetLabel = `[Quick Register] ${quick_asset_name}`;
    let resolvedAssetId = null;

    if (!is_quick_register && asset_id) {
      const asset = db.prepare('SELECT * FROM assets WHERE asset_id = ?').get(asset_id);
      if (!asset) throw new Error('Aset tidak ditemukan.');
      resolvedAssetId = asset.asset_id;
      assetLabel = `${asset.asset_code} — ${asset.brand} ${asset.model}`;
      db.prepare(`UPDATE assets SET operational_status = 'In Repair', asset_condition = 'Rusak Ringan' WHERE asset_id = ?`).run(asset.asset_id);
      db.prepare(`INSERT INTO asset_history (asset_id, date, event, actor) VALUES (?, ?, ?, ?)`).run(
        asset.asset_id,
        nowStr.slice(0, 10),
        `Dilaporkan rusak (${ticket_id})`,
        reporter.name
      );
    }

    db.prepare(`
      INSERT INTO repair_tickets (ticket_id, asset_id, asset_label, reporter_id, reporter, unit, category, priority, description, attachment_url, created_at, sla_deadline, status, is_quick_register)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Verifikasi', ?)
    `).run(
      ticket_id,
      resolvedAssetId,
      assetLabel,
      reporter.user_id,
      reporter.name,
      reporter.unit,
      category,
      priority || 'Medium',
      description,
      attachment_url || null,
      nowStr,
      slaDeadline,
      is_quick_register ? 1 : 0
    );

    logAudit(req.user, 'Pengajuan Tiket', 'CREATE_TICKET', `Membuat tiket ${ticket_id} atas nama ${reporter.name} (${assetLabel})`);
    return { ticket_id };
  });

  res.status(201).json(result);
});

app.post('/api/tickets/:ticket_id/verify', authMiddleware, requireRoles('admin_it', 'kepala_it'), (req, res) => {
  const { ticket_id } = req.params;
  const { action, technician, priority, fastTrack, rejectReason, matchedAssetId } = req.body || {};

  const ticket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(ticket_id);
  if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

  if (action !== 'reject' && technician) {
    const techStatus = getTechnicianAvailability().find((t) => t.name === technician);
    if (techStatus && !techStatus.available) {
      return res.status(400).json({ error: `${technician} sedang tidak tersedia (${techStatus.statusLabel}). Pilih teknisi lain.` });
    }
  }

  runTx(() => {
    if (action === 'reject') {
      if (!rejectReason?.trim()) throw new Error('Alasan penolakan wajib diisi.');
      db.prepare(`UPDATE repair_tickets SET status = 'Rejected', reject_reason = ? WHERE ticket_id = ?`).run(rejectReason, ticket_id);
      logAudit(req.user, 'Manajemen Tiket', 'REJECT_TICKET', `Menolak tiket ${ticket_id}: ${rejectReason}`);
      logChatter(req.user, 'ticket', ticket_id, `Tiket ditolak: ${rejectReason}`, 'system');
      return;
    }

    const resolvedAssetId = matchedAssetId || ticket.asset_id;
    const asset = resolvedAssetId ? db.prepare('SELECT * FROM assets WHERE asset_id = ?').get(resolvedAssetId) : null;
    const assetLabel = asset ? `${asset.asset_code} — ${asset.brand} ${asset.model}` : ticket.asset_label;

    if (fastTrack) {
      const woCount = db.prepare('SELECT COUNT(*) as c FROM work_orders').get().c;
      const wo_id = `WO-2026-00${90 + woCount}`;
      db.prepare(`
        UPDATE repair_tickets SET asset_id = ?, asset_label = ?, is_quick_register = 0, priority = ?, assigned_tech = ?, fast_track = 1, status = 'Work Order'
        WHERE ticket_id = ?
      `).run(resolvedAssetId, assetLabel, priority || ticket.priority, technician, ticket_id);

      db.prepare(`
        INSERT INTO work_orders (wo_id, ticket_id, asset_id, asset_label, reporter, technician, type, status, scheduled_date, actions_log, estimated_cost)
        VALUES (?, ?, ?, ?, ?, ?, 'Fast-Track (Rp 0)', 'In Progress', ?, 'Penanganan cepat (Fast-Track) tanpa biaya & tanpa suku cadang.', 0)
      `).run(wo_id, ticket_id, resolvedAssetId, assetLabel, ticket.reporter, technician, new Date().toISOString().slice(0, 10));

      logAudit(req.user, 'Manajemen Tiket', 'FAST_TRACK_WO', `Tiket ${ticket_id} diarahkan ke jalur Fast-Track -> ${wo_id}`);
      logChatter(req.user, 'ticket', ticket_id, `Diverifikasi via jalur Fast-Track (Rp 0) & ditugaskan ke ${technician} → Terbit ${wo_id}.`, 'system');
      logChatter(req.user, 'wo', wo_id, `Work Order Fast-Track dibuat dari tiket ${ticket_id}.`, 'system');
    } else {
      db.prepare(`
        UPDATE repair_tickets SET asset_id = ?, asset_label = ?, is_quick_register = 0, priority = ?, assigned_tech = ?, status = 'Diagnosis'
        WHERE ticket_id = ?
      `).run(resolvedAssetId, assetLabel, priority || ticket.priority, technician, ticket_id);
      logAudit(req.user, 'Manajemen Tiket', 'VERIFY_ASSIGN', `Memverifikasi ${ticket_id} & menugaskan ${technician}`);
      logChatter(req.user, 'ticket', ticket_id, `Tiket diverifikasi (Prioritas: ${priority || ticket.priority}) & ditugaskan ke ${technician}.`, 'system');
    }
  });

  res.json({ ok: true });
});

// BR-009: Re-open Ticket
app.post('/api/tickets/:ticket_id/reopen', authMiddleware, requireRoles('pegawai', 'admin_it', 'kepala_it'), (req, res) => {
  const { ticket_id } = req.params;
  const { reason } = req.body || {};
  const oldTicket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(ticket_id);
  if (!oldTicket || oldTicket.status !== 'Closed') {
    return res.status(400).json({ error: 'Hanya tiket berstatus Closed yang dapat di-reopen.' });
  }
  if (req.user.role_id === 'pegawai' && oldTicket.reporter_id !== req.user.user_id && oldTicket.reporter !== req.user.name) {
    return res.status(403).json({ error: 'Anda hanya dapat membuka ulang tiket milik sendiri.' });
  }
  const count = db.prepare('SELECT COUNT(*) as c FROM repair_tickets').get().c;
  const newTicketId = `TIK-2026-0${106 + count}`;
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

  db.prepare(`
    INSERT INTO repair_tickets (ticket_id, asset_id, asset_label, reporter_id, reporter, unit, category, priority, description, created_at, sla_deadline, status, parent_ticket_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-12-10 16:00', 'Menunggu Verifikasi', ?)
  `).run(
    newTicketId,
    oldTicket.asset_id,
    oldTicket.asset_label,
    oldTicket.reporter_id,
    oldTicket.reporter,
    oldTicket.unit,
    oldTicket.category,
    oldTicket.priority,
    `[Re-open dari ${ticket_id}] ${reason || 'Kerusakan berulang dalam masa garansi servis.'}`,
    nowStr,
    ticket_id
  );
  logAudit(req.user, 'Manajemen Tiket', 'REOPEN_TICKET', `Membuka tiket referensi baru ${newTicketId} dari ${ticket_id}`);
  res.status(201).json({ ticket_id: newTicketId });
});

// 5. DIAGNOSIS & APPROVAL (MOD-05)
app.post('/api/diagnoses', authMiddleware, requireRoles('teknisi', 'admin_it'), (req, res) => {
  const { ticket_id, checklist, root_cause, recommendation, estimated_cost } = req.body || {};
  const ticket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(ticket_id);
  if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

  const estCost = Number(estimated_cost) || 0;
  const asset = ticket.asset_id ? db.prepare('SELECT * FROM assets WHERE asset_id = ?').get(ticket.asset_id) : null;
  const today = new Date().toISOString().slice(0, 10);
  const warrantyActive = asset ? asset.warranty_expiry >= today : false;
  const needsApproval = estCost > 0 || recommendation === 'Perbaikan Vendor';
  const approvalLevel = estCost > APPROVAL_LIMIT_1 ? 'Batas II (> Rp 2.500.000)' : 'Batas I (s.d. Rp 2.500.000)';
  const approvalStatus = needsApproval
    ? estCost > APPROVAL_LIMIT_1
      ? 'Menunggu Pejabat Berwenang (Batas II)'
      : 'Menunggu Kepala Unit IT (Batas I)'
    : 'Disetujui Otomatis (Rp 0)';

  runTx(() => {
    const dCount = db.prepare('SELECT COUNT(*) as c FROM diagnosis_records').get().c;
    const diag_id = `DIAG-00${dCount + 1}`;
    db.prepare(`
      INSERT INTO diagnosis_records (diag_id, ticket_id, asset_id, technician, date, checklist_json, root_cause, recommendation, estimated_cost, warranty_active, approval_status, approval_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      diag_id,
      ticket.ticket_id,
      ticket.asset_id,
      req.user.name,
      new Date().toISOString().slice(0, 16).replace('T', ' '),
      JSON.stringify(checklist || {}),
      root_cause,
      recommendation,
      estCost,
      warrantyActive ? 1 : 0,
      approvalStatus,
      approvalLevel
    );

    if (needsApproval) {
      // SLA Pause saat menunggu approval pejabat!
      db.prepare(`UPDATE repair_tickets SET status = 'Pending Approval', sla_paused = 1 WHERE ticket_id = ?`).run(ticket.ticket_id);
      logAudit(req.user, 'Diagnosis', 'SUBMIT_DIAGNOSIS', `Diagnosis ${ticket.ticket_id} dikirim untuk ${approvalStatus} (Est: Rp ${estCost.toLocaleString('id-ID')})`);
      logChatter(req.user, 'ticket', ticket.ticket_id, `Diagnosis dikirim (${approvalStatus}) dengan estimasi biaya Rp ${estCost.toLocaleString('id-ID')}. SLA dijeda.`, 'system');
    } else {
      const woCount = db.prepare('SELECT COUNT(*) as c FROM work_orders').get().c;
      const wo_id = `WO-2026-00${90 + woCount}`;
      db.prepare(`UPDATE repair_tickets SET status = 'Work Order' WHERE ticket_id = ?`).run(ticket.ticket_id);
      db.prepare(`
        INSERT INTO work_orders (wo_id, ticket_id, asset_id, asset_label, reporter, technician, type, status, scheduled_date, actions_log, estimated_cost)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'In Progress', ?, ?, 0)
      `).run(
        wo_id,
        ticket.ticket_id,
        ticket.asset_id,
        ticket.asset_label,
        ticket.reporter,
        ticket.assigned_tech || req.user.name,
        recommendation,
        today,
        `Tindakan awal sesuai diagnosis: ${root_cause}`
      );
      logAudit(req.user, 'Diagnosis', 'DIAGNOSIS_TO_WO', `Diagnosis ${ticket.ticket_id} tanpa biaya langsung menerbitkan ${wo_id}`);
      logChatter(req.user, 'ticket', ticket.ticket_id, `Diagnosis selesai (Rp 0) → Terbit ${wo_id}.`, 'system');
      logChatter(req.user, 'wo', wo_id, `Work Order diterbitkan otomatis dari diagnosis ${ticket.ticket_id}.`, 'system');
    }
  });

  res.status(201).json({ ok: true });
});

app.post('/api/diagnoses/:diag_id/approve', authMiddleware, requireRoles('kepala_it', 'pejabat'), (req, res) => {
  const { diag_id } = req.params;
  const { approved, note } = req.body || {};
  const diag = db.prepare('SELECT * FROM diagnosis_records WHERE diag_id = ?').get(diag_id);
  if (!diag) return res.status(404).json({ error: 'Diagnosis tidak ditemukan.' });

  if (diag.estimated_cost > APPROVAL_LIMIT_1 && req.user.role_id !== 'pejabat') {
    return res.status(403).json({ error: 'Estimasi > Rp 2.500.000 hanya dapat disetujui oleh Pejabat Berwenang (PPK/KPA).' });
  }
  if (diag.estimated_cost <= APPROVAL_LIMIT_1 && req.user.role_id !== 'kepala_it') {
    return res.status(403).json({ error: 'Estimasi Batas I (s.d. Rp 2.500.000) hanya dapat disetujui oleh Kepala Unit IT.' });
  }

  const ticket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(diag.ticket_id);

  runTx(() => {
    if (!approved) {
      db.prepare(`UPDATE diagnosis_records SET approval_status = ? WHERE diag_id = ?`).run(`Ditolak: ${note || 'Revisi biaya'}`, diag_id);
      db.prepare(`UPDATE repair_tickets SET status = 'Diagnosis', sla_paused = 0 WHERE ticket_id = ?`).run(diag.ticket_id);
      logAudit(req.user, 'Approval', 'REJECT_COST', `Menolak estimasi ${diag.ticket_id}: ${note}`);
      return;
    }

    const woCount = db.prepare('SELECT COUNT(*) as c FROM work_orders').get().c;
    const wo_id = `WO-2026-00${90 + woCount}`;
    const nextTicketStatus = diag.recommendation === 'Perbaikan Vendor' ? 'At Vendor' : 'Work Order';

    db.prepare(`UPDATE diagnosis_records SET approval_status = ? WHERE diag_id = ?`).run(`Disetujui oleh ${req.user.name}`, diag_id);
    db.prepare(`UPDATE repair_tickets SET status = ?, sla_paused = ? WHERE ticket_id = ?`).run(
      nextTicketStatus,
      nextTicketStatus === 'At Vendor' ? 1 : 0,
      diag.ticket_id
    );
    db.prepare(`
      INSERT INTO work_orders (wo_id, ticket_id, asset_id, asset_label, reporter, technician, type, status, scheduled_date, actions_log, estimated_cost)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'In Progress', ?, ?, ?)
    `).run(
      wo_id,
      diag.ticket_id,
      diag.asset_id,
      ticket?.asset_label || diag.asset_id,
      ticket?.reporter || '-',
      ticket?.assigned_tech || 'Dimas Prasetyo, A.Md.',
      diag.recommendation,
      new Date().toISOString().slice(0, 10),
      `Disetujui (${diag.approval_level}). Rencana: ${diag.root_cause}`,
      diag.estimated_cost || 0
    );

    if (diag.estimated_cost > 0 && diag.asset_id) {
      db.prepare(`
        UPDATE assets SET accumulated_repair_cost = accumulated_repair_cost + ?, operational_status = ? WHERE asset_id = ?
      `).run(diag.estimated_cost, diag.recommendation === 'Perbaikan Vendor' ? 'At Vendor' : 'In Repair', diag.asset_id);
    }

    logAudit(req.user, 'Approval', 'APPROVE_COST', `Menyetujui biaya ${diag.ticket_id} (Rp ${diag.estimated_cost.toLocaleString('id-ID')}) -> Terbit ${wo_id}`);
    logChatter(req.user, 'ticket', diag.ticket_id, `Estimasi biaya Rp ${diag.estimated_cost.toLocaleString('id-ID')} disetujui → Terbit ${wo_id}.`, 'system');
    logChatter(req.user, 'wo', wo_id, `Work Order diterbitkan setelah persetujuan biaya (${diag.approval_level}).`, 'system');
  });

  res.json({ ok: true });
});

// 6. WORK ORDERS & QUALITY CONTROL GATE (MOD-06)
app.post('/api/work-orders/:wo_id/consume-part', authMiddleware, requireRoles('teknisi', 'admin_it'), (req, res) => {
  const { wo_id } = req.params;
  const { part_id, qty } = req.body || {};
  const q = Number(qty) || 1;

  try {
    runTx(() => {
      const wo = db.prepare('SELECT * FROM work_orders WHERE wo_id = ?').get(wo_id);
      if (!wo || wo.status === 'Closed') throw new Error('Work Order tidak valid atau sudah ditutup.');
      const part = db.prepare('SELECT * FROM spare_parts WHERE part_id = ?').get(part_id);
      if (!part || part.stock < q) throw new Error('Stok suku cadang tidak mencukupi.');

      db.prepare('UPDATE spare_parts SET stock = stock - ? WHERE part_id = ?').run(q, part_id);
      const txCount = db.prepare('SELECT COUNT(*) as c FROM spare_part_transactions').get().c;
      const tx_id = `TX-2026-0${43 + txCount}`;
      db.prepare(`
        INSERT INTO spare_part_transactions (tx_id, date, part_id, part_name, type, qty, ref, actor)
        VALUES (?, ?, ?, ?, 'Keluar', ?, ?, ?)
      `).run(tx_id, new Date().toISOString().slice(0, 16).replace('T', ' '), part_id, part.name, q, wo_id, req.user.name);

      const partsUsed = JSON.parse(wo.parts_used_json || '[]');
      partsUsed.push({ part_id, name: part.name, qty: q, cost: part.price * q });
      db.prepare('UPDATE work_orders SET parts_used_json = ? WHERE wo_id = ?').run(JSON.stringify(partsUsed), wo_id);

      logAudit(req.user, 'Spare Part', 'STOCK_OUT_WO', `Pemakaian ${q}x ${part.name} pada ${wo_id}`);
      logChatter(req.user, 'wo', wo_id, `Menggunakan suku cadang: ${q}x ${part.name} (Rp ${(part.price * q).toLocaleString('id-ID')}).`, 'system');
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/work-orders/:wo_id/actual-cost', authMiddleware, requireRoles('admin_it', 'kepala_it'), (req, res) => {
  const { wo_id } = req.params;
  const { actual_vendor_cost, actual_notes } = req.body || {};
  const wo = db.prepare('SELECT * FROM work_orders WHERE wo_id = ?').get(wo_id);
  if (!wo || wo.status === 'Closed') {
    return res.status(400).json({ error: 'Work Order tidak ditemukan atau sudah ditutup.' });
  }
  const vendorCost = Math.max(0, Number(actual_vendor_cost) || 0);
  const notes = String(actual_notes || '');
  db.prepare('UPDATE work_orders SET actual_vendor_cost = ?, actual_notes = ? WHERE wo_id = ?').run(vendorCost, notes, wo_id);
  logAudit(req.user, 'Work Order', 'UPDATE_ACTUAL_COST', `Memperbarui biaya jasa/vendor aktual ${wo_id}: Rp ${vendorCost.toLocaleString('id-ID')}`);
  logChatter(req.user, 'wo', wo_id, `Memperbarui biaya jasa/vendor aktual menjadi Rp ${vendorCost.toLocaleString('id-ID')}${notes ? ` (${notes})` : ''}.`, 'system');
  res.json({ ok: true });
});

app.post('/api/work-orders/:wo_id/qc', authMiddleware, requireRoles('teknisi', 'admin_it', 'kepala_it'), (req, res) => {
  const { wo_id } = req.params;
  const { qc_checklist, actions_log } = req.body || {};
  if (!qc_checklist?.fungsi_utama || !qc_checklist?.kelistrikan_stabil || !qc_checklist?.fisik_bersih) {
    return res.status(400).json({ error: 'Semua item checklist Quality Control wajib lulus sebelum menerbitkan BAST.' });
  }

  const wo = db.prepare('SELECT * FROM work_orders WHERE wo_id = ?').get(wo_id);
  if (!wo) return res.status(404).json({ error: 'Work Order tidak ditemukan.' });

  const woCount = db.prepare('SELECT COUNT(*) as c FROM work_orders').get().c;
  const bast_number = `BAST/TI/2026/${100 + woCount}`;

  runTx(() => {
    db.prepare(`
      UPDATE work_orders SET qc_checklist_json = ?, qc_passed = 1, photo_after = 1, actions_log = ?, status = 'Handover', bast_number = ?
      WHERE wo_id = ?
    `).run(JSON.stringify(qc_checklist), actions_log || wo.actions_log, bast_number, wo_id);
    db.prepare(`UPDATE repair_tickets SET status = 'Handover', sla_paused = 0 WHERE ticket_id = ?`).run(wo.ticket_id);
    logAudit(req.user, 'Quality Control', 'QC_PASSED', `${wo_id} lulus uji QC. Terbit ${bast_number}`);
    logChatter(req.user, 'wo', wo_id, `Lulus uji Quality Control (QC). Terbit ${bast_number}.`, 'system');
    logChatter(req.user, 'ticket', wo.ticket_id, `${wo_id} lulus uji QC (${bast_number}) dan siap serah terima.`, 'system');
  });

  res.json({ bast_number });
});

app.post('/api/work-orders/:wo_id/handover', authMiddleware, requireRoles('pegawai', 'admin_it', 'kepala_it'), (req, res) => {
  const { wo_id } = req.params;
  const wo = db.prepare('SELECT * FROM work_orders WHERE wo_id = ?').get(wo_id);
  if (!wo) return res.status(404).json({ error: 'Work Order tidak ditemukan.' });
  if (req.user.role_id === 'pegawai') {
    const ticket = db.prepare('SELECT reporter_id, reporter FROM repair_tickets WHERE ticket_id = ?').get(wo.ticket_id);
    if (!ticket || (ticket.reporter_id !== req.user.user_id && ticket.reporter !== req.user.name)) {
      return res.status(403).json({ error: 'Anda hanya dapat mengonfirmasi serah terima tiket milik sendiri.' });
    }
  }

  // Blocking Rule: Cek apakah ada Loaner Unit yang masih dipinjam untuk tiket ini
  const activeLoan = db
    .prepare(`SELECT * FROM asset_loan_logs WHERE ticket_id = ? AND status = 'Dipinjam'`)
    .get(wo.ticket_id);
  if (activeLoan) {
    return res.status(400).json({
      error: `Tiket tidak dapat ditutup! Unit pengganti (Loaner) ${activeLoan.loaner_asset_code} belum dikembalikan.`,
    });
  }

  runTx(() => {
    db.prepare(`UPDATE work_orders SET status = 'Closed' WHERE wo_id = ?`).run(wo_id);
    db.prepare(`UPDATE repair_tickets SET status = 'Closed' WHERE ticket_id = ?`).run(wo.ticket_id);
    if (wo.asset_id) {
      const partsUsed = JSON.parse(wo.parts_used_json || '[]');
      const partsCost = partsUsed.reduce((s, p) => s + (Number(p.cost) || 0), 0);
      const totalActual = partsCost + (Number(wo.actual_vendor_cost) || 0);
      const costDelta = totalActual - (Number(wo.estimated_cost) || 0);
      if (costDelta > 0) {
        db.prepare(`UPDATE assets SET accumulated_repair_cost = accumulated_repair_cost + ? WHERE asset_id = ?`).run(costDelta, wo.asset_id);
      }
      db.prepare(`UPDATE assets SET operational_status = 'Active', asset_condition = 'Baik' WHERE asset_id = ?`).run(wo.asset_id);
      db.prepare(`INSERT INTO asset_history (asset_id, date, event, actor) VALUES (?, ?, ?, ?)`).run(
        wo.asset_id,
        new Date().toISOString().slice(0, 10),
        `Perbaikan selesai & diterima (${wo.bast_number})`,
        req.user.name
      );
    }
    logAudit(req.user, 'Handover', 'CLOSE_TICKET_WO', `Konfirmasi penerimaan ${wo_id} (${wo.ticket_id}). Status terkunci (Closed).`);
    logChatter(req.user, 'wo', wo_id, `Serah terima dikonfirmasi. Work Order ditutup (Closed).`, 'system');
    logChatter(req.user, 'ticket', wo.ticket_id, `Perangkat diterima & tiket ditutup (Closed).`, 'system');
  });

  res.json({ ok: true });
});

// Chatter Endpoint (Kirim Pesan / Catatan Internal per Tiket atau WO)
app.post('/api/chatter', authMiddleware, (req, res) => {
  const { entity_type, entity_id, body, message_type } = req.body || {};
  if (!['ticket', 'wo'].includes(entity_type) || !entity_id || !String(body || '').trim()) {
    return res.status(400).json({ error: 'Target dokumen dan isi pesan wajib diisi.' });
  }
  const safeType = req.user.role_id === 'pegawai' ? 'comment' : message_type === 'note' ? 'note' : 'comment';
  logChatter(req.user, entity_type, entity_id, String(body).trim(), safeType);
  res.status(201).json({ ok: true });
});

// 7. ASSETS & LOANER UNIT (MOD-02)
app.post('/api/assets', authMiddleware, requireRoles('admin_it', 'bmn'), (req, res) => {
  const a = req.body || {};
  const count = db.prepare('SELECT COUNT(*) as c FROM assets').get().c;
  const asset_id = `AST-${String(count + 1).padStart(3, '0')}`;
  const asset_code = `SIMPH-2026-${String(count + 1).padStart(4, '0')}`;

  runTx(() => {
    db.prepare(`
      INSERT INTO assets (asset_id, asset_code, bmn_number, serial_number, category, brand, model, acquisition_date, acquisition_value, warranty_expiry, unit, location, responsible_user_id, responsible_user, operational_status, asset_condition, is_verified, accumulated_repair_cost)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'Baik', 1, 0)
    `).run(
      asset_id,
      asset_code,
      a.bmn_number,
      a.serial_number,
      a.category,
      a.brand,
      a.model,
      a.acquisition_date || new Date().toISOString().slice(0, 10),
      Number(a.acquisition_value) || 0,
      a.warranty_expiry || '2028-12-31',
      a.unit || 'Bagian Umum',
      a.location || 'Gedung A',
      a.responsible_user_id || null,
      a.responsible_user
    );
    db.prepare(`INSERT INTO asset_history (asset_id, date, event, actor) VALUES (?, ?, 'Registrasi Master Aset Baru', ?)`).run(
      asset_id,
      new Date().toISOString().slice(0, 10),
      req.user.name
    );
    logAudit(req.user, 'Manajemen Aset', 'CREATE_ASSET', `Mendaftarkan aset baru ${asset_code} (${a.brand} ${a.model})`);
  });

  res.status(201).json({ asset_id, asset_code });
});

app.post('/api/loans/checkout', authMiddleware, requireRoles('admin_it', 'teknisi'), (req, res) => {
  const { ticket_id, loaner_asset_id } = req.body || {};
  const ticket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(ticket_id);
  const loaner = db.prepare('SELECT * FROM assets WHERE asset_id = ?').get(loaner_asset_id);
  if (!ticket || !loaner) return res.status(404).json({ error: 'Tiket atau unit loaner tidak ditemukan.' });

  const count = db.prepare('SELECT COUNT(*) as c FROM asset_loan_logs').get().c;
  const loan_id = `LOAN-2026-${String(count + 1).padStart(3, '0')}`;

  runTx(() => {
    db.prepare(`
      INSERT INTO asset_loan_logs (loan_id, ticket_id, loaner_asset_id, loaner_asset_code, borrower_id, borrower_name, date_out, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Dipinjam')
    `).run(loan_id, ticket_id, loaner.asset_id, loaner.asset_code, ticket.reporter_id, ticket.reporter, new Date().toISOString().slice(0, 10));

    db.prepare(`UPDATE assets SET operational_status = 'Loaned Out', loaned_to = ? WHERE asset_id = ?`).run(
      `${ticket.reporter} (Tiket ${ticket_id})`,
      loaner.asset_id
    );
    db.prepare(`UPDATE repair_tickets SET loaner_asset_code = ? WHERE ticket_id = ?`).run(loaner.asset_code, ticket_id);
    logAudit(req.user, 'Manajemen Aset', 'LOANER_OUT', `Menyerahkan unit loaner ${loaner.asset_code} ke ${ticket.reporter} (${ticket_id})`);
  });

  res.status(201).json({ loan_id });
});

app.post('/api/loans/:loan_id/return', authMiddleware, requireRoles('admin_it', 'teknisi'), (req, res) => {
  const { loan_id } = req.params;
  const loan = db.prepare('SELECT * FROM asset_loan_logs WHERE loan_id = ?').get(loan_id);
  if (!loan || loan.status === 'Dikembalikan') return res.status(400).json({ error: 'Data peminjaman tidak valid.' });

  runTx(() => {
    db.prepare(`UPDATE asset_loan_logs SET status = 'Dikembalikan', date_returned = ? WHERE loan_id = ?`).run(
      new Date().toISOString().slice(0, 10),
      loan_id
    );
    db.prepare(`UPDATE assets SET operational_status = 'Active', loaned_to = NULL WHERE asset_id = ?`).run(loan.loaner_asset_id);
    logAudit(req.user, 'Manajemen Aset', 'LOANER_RETURN', `Menerima pengembalian unit loaner ${loan.loaner_asset_code} (${loan.ticket_id})`);
  });

  res.json({ ok: true });
});

// 8. SPARE PARTS (MOD-07)
app.post('/api/spare-parts/stock-in', authMiddleware, requireRoles('admin_it'), (req, res) => {
  const { part_id, qty, ref } = req.body || {};
  const q = Number(qty) || 1;
  const part = db.prepare('SELECT * FROM spare_parts WHERE part_id = ?').get(part_id);
  if (!part) return res.status(404).json({ error: 'Komponen tidak ditemukan.' });

  runTx(() => {
    db.prepare('UPDATE spare_parts SET stock = stock + ? WHERE part_id = ?').run(q, part_id);
    const txCount = db.prepare('SELECT COUNT(*) as c FROM spare_part_transactions').get().c;
    const tx_id = `TX-2026-0${43 + txCount}`;
    db.prepare(`
      INSERT INTO spare_part_transactions (tx_id, date, part_id, part_name, type, qty, ref, actor)
      VALUES (?, ?, ?, ?, 'Masuk', ?, ?, ?)
    `).run(tx_id, new Date().toISOString().slice(0, 16).replace('T', ' '), part_id, part.name, q, ref || 'Pengadaan Rutin', req.user.name);
    logAudit(req.user, 'Spare Part', 'STOCK_IN', `Menambah stok ${q}x ${part.name} (${ref})`);
  });

  res.json({ ok: true });
});

// 9. VENDOR LOGISTICS (MOD-08)
app.post('/api/vendor-logs', authMiddleware, requireRoles('admin_it'), (req, res) => {
  const { ticket_id, vendor_name, surat_jalan, eta_return, accessories, data_sanitized } = req.body || {};
  if (!data_sanitized) {
    return res.status(400).json({ error: 'Checklist pengamanan data (cabut/wipe media penyimpanan) wajib dicentang sebelum keluar ke vendor.' });
  }
  const ticket = db.prepare('SELECT * FROM repair_tickets WHERE ticket_id = ?').get(ticket_id);
  if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

  const count = db.prepare('SELECT COUNT(*) as c FROM vendor_handover_logs').get().c;
  const log_id = `VLOG-2026-${String(count + 13).padStart(3, '0')}`;

  runTx(() => {
    db.prepare(`
      INSERT INTO vendor_handover_logs (log_id, ticket_id, asset_id, asset_label, vendor_name, surat_jalan, date_out, eta_return, accessories, data_sanitized, status, progress_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'Sedang Dikerjakan Vendor', 'Perangkat diserahkan ke vendor sesuai Surat Jalan.')
    `).run(
      log_id,
      ticket_id,
      ticket.asset_id || 'AST-TMP',
      ticket.asset_label,
      vendor_name,
      surat_jalan,
      new Date().toISOString().slice(0, 10),
      eta_return,
      accessories || 'Unit Utama + Kabel Power'
    );
    db.prepare(`UPDATE repair_tickets SET status = 'At Vendor', sla_paused = 1 WHERE ticket_id = ?`).run(ticket_id);
    if (ticket.asset_id) db.prepare(`UPDATE assets SET operational_status = 'At Vendor' WHERE asset_id = ?`).run(ticket.asset_id);
    logAudit(req.user, 'Logistik Vendor', 'VENDOR_HANDOVER_OUT', `Mengirim ${ticket.asset_label} ke ${vendor_name} (${surat_jalan})`);
  });

  res.status(201).json({ log_id });
});

app.patch('/api/vendor-logs/:log_id/progress', authMiddleware, requireRoles('admin_it'), (req, res) => {
  const { log_id } = req.params;
  const { progress_note } = req.body || {};
  db.prepare('UPDATE vendor_handover_logs SET progress_note = ? WHERE log_id = ?').run(progress_note, log_id);
  logAudit(req.user, 'Logistik Vendor', 'VENDOR_PROGRESS', `Update progres ${log_id}: ${progress_note}`);
  res.json({ ok: true });
});

app.post('/api/vendor-logs/:log_id/receive', authMiddleware, requireRoles('admin_it'), (req, res) => {
  const { log_id } = req.params;
  const vlog = db.prepare('SELECT * FROM vendor_handover_logs WHERE log_id = ?').get(log_id);
  if (!vlog) return res.status(404).json({ error: 'Log vendor tidak ditemukan.' });

  runTx(() => {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(`UPDATE vendor_handover_logs SET status = 'Kembali — Menunggu QC Internal', date_returned = ? WHERE log_id = ?`).run(today, log_id);
    db.prepare(`UPDATE repair_tickets SET status = 'Work Order', sla_paused = 0 WHERE ticket_id = ?`).run(vlog.ticket_id);
    if (vlog.asset_id) db.prepare(`UPDATE assets SET operational_status = 'In Repair' WHERE asset_id = ?`).run(vlog.asset_id);

    const woCount = db.prepare('SELECT COUNT(*) as c FROM work_orders').get().c;
    const wo_id = `WO-2026-00${90 + woCount}`;
    db.prepare(`
      INSERT INTO work_orders (wo_id, ticket_id, asset_id, asset_label, reporter, technician, type, status, scheduled_date, actions_log)
      VALUES (?, ?, ?, ?, 'Pelapor', 'Dimas Prasetyo, A.Md.', 'QC Pasca-Vendor', 'In Progress', ?, ?)
    `).run(
      wo_id,
      vlog.ticket_id,
      vlog.asset_id,
      vlog.asset_label,
      today,
      `Perangkat kembali dari ${vlog.vendor_name} (${vlog.surat_jalan}). Wajib uji QC internal.`
    );
    logAudit(req.user, 'Logistik Vendor', 'VENDOR_RETURN_QC', `Menerima kembali ${vlog.asset_label} dari vendor -> Terbit ${wo_id} untuk QC wajib.`);
  });

  res.json({ ok: true });
});

// 10. PREVENTIVE MAINTENANCE (MOD-09)
app.post('/api/maintenance/:id/complete', authMiddleware, requireRoles('teknisi', 'admin_it'), (req, res) => {
  const { id } = req.params;
  db.prepare(`UPDATE maintenance_schedules SET status = 'Selesai' WHERE id = ?`).run(id);
  logAudit(req.user, 'Preventive Maintenance', 'COMPLETE_PM', `Menyelesaikan jadwal pemeliharaan ${id}`);
  res.json({ ok: true });
});

// 11. ADMIN: USERS & MASTER KATEGORI KELUHAN (MOD-11)
app.post('/api/users', authMiddleware, requireRoles('admin_it', 'kepala_it'), (req, res) => {
  const u = req.body || {};
  const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const user_id = u.user_id?.trim() || `USR-${String(count + 1).padStart(2, '0')}`;
  const existing = db.prepare('SELECT user_id FROM users WHERE user_id = ?').get(user_id);

  if (existing) {
    db.prepare(`UPDATE users SET nip = ?, name = ?, unit = ?, jabatan = ?, role_id = ?, status = ? WHERE user_id = ?`).run(
      u.nip, u.name, u.unit, u.jabatan, u.role_id, u.status || 'Aktif', user_id
    );
    logAudit(req.user, 'Manajemen User', 'UPDATE_USER', `Memperbarui data user ${user_id} (${u.name})`);
  } else {
    const hash = bcrypt.hashSync(u.password || 'simph2026', 10);
    db.prepare(`INSERT INTO users (user_id, nip, name, unit, jabatan, role_id, status, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
      user_id, u.nip, u.name, u.unit, u.jabatan, u.role_id || 'pegawai', u.status || 'Aktif', hash
    );
    logAudit(req.user, 'Manajemen User', 'CREATE_USER', `Menambahkan user baru ${user_id} (${u.name})`);
  }
  res.json({ user_id });
});

app.post('/api/categories', authMiddleware, requireRoles('admin_it', 'kepala_it'), (req, res) => {
  const c = req.body || {};
  if (c.id) {
    db.prepare('UPDATE complaint_categories SET name = ?, default_priority = ?, active = ? WHERE id = ?').run(
      c.name, c.default_priority || 'Medium', c.active ? 1 : 0, c.id
    );
    logAudit(req.user, 'Administrasi', 'UPDATE_CATEGORY', `Memperbarui kategori keluhan ${c.name}`);
  } else {
    const count = db.prepare('SELECT COUNT(*) as c FROM complaint_categories').get().c;
    const id = `CAT-${String(count + 1).padStart(2, '0')}`;
    db.prepare('INSERT INTO complaint_categories (id, name, default_priority, active) VALUES (?, ?, ?, 1)').run(
      id, c.name, c.default_priority || 'Medium'
    );
    logAudit(req.user, 'Administrasi', 'CREATE_CATEGORY', `Menambahkan kategori keluhan baru: ${c.name}`);
  }
  res.json({ ok: true });
});

app.delete('/api/categories/:id', authMiddleware, requireRoles('admin_it', 'kepala_it'), (req, res) => {
  const { id } = req.params;
  const target = db.prepare('SELECT name FROM complaint_categories WHERE id = ?').get(id);
  db.prepare('DELETE FROM complaint_categories WHERE id = ?').run(id);
  if (target) logAudit(req.user, 'Administrasi', 'DELETE_CATEGORY', `Menghapus kategori keluhan ${target.name}`);
  res.json({ ok: true });
});

// 12. REAL EXCEL EXPORT (.xlsx) (FR-012 & FR-050)
app.get('/api/reports/export.xlsx', authMiddleware, requireRoles('admin_it', 'kepala_it', 'pejabat', 'bmn', 'auditor'), (_req, res) => {
  const assets = db.prepare('SELECT asset_code, bmn_number, serial_number, category, brand, model, unit, location, responsible_user, operational_status, asset_condition, acquisition_value, accumulated_repair_cost FROM assets').all();
  const tickets = db.prepare('SELECT ticket_id, asset_label, reporter_id, reporter, unit, category, priority, status, created_at, sla_deadline FROM repair_tickets').all();

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(assets), 'Master Aset BMN');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tickets), 'Rekap Tiket Perbaikan');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="Laporan-SIMPH-2026.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan (pastikan server SIMPH sudah di-restart).' });
});

// Serve Frontend Production Build (dist/) untuk deployment cPanel / Node.js App
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`SIMPH Production API running on http://localhost:${PORT}`);
});
