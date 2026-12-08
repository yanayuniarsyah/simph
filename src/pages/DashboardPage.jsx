import React from 'react';
import {
  HardDrive,
  Ticket,
  AlertTriangle,
  Truck,
  ShieldAlert,
  Wrench,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { canAccessPage } from '../utils/rbac';
import { StatusBadge, PriorityBadge, formatRp } from '../utils/format';

export default function DashboardPage() {
  const { currentRole, assets, tickets, workOrders, vendorLogs, diagnoses, auditLogs, setActivePage } = useSimph();

  const totalAssets = assets.length;
  const activeAssets = assets.filter((a) => a.operational_status === 'Active').length;
  const breachedTickets = tickets.filter((t) => t.sla_breached && t.status !== 'Closed').length;
  const atVendorCount = vendorLogs.filter((v) => !v.date_returned).length;
  const bmnDisposalCandidates = assets.filter((a) => a.accumulated_repair_cost > a.acquisition_value * 0.5);

  const statusGroups = [
    { label: 'Menunggu Verifikasi', count: tickets.filter((t) => t.status === 'Menunggu Verifikasi').length, color: '#eab308' },
    { label: 'Diagnosis', count: tickets.filter((t) => t.status === 'Diagnosis').length, color: '#3b82f6' },
    { label: 'Pending Approval', count: tickets.filter((t) => t.status === 'Pending Approval').length, color: '#f97316' },
    { label: 'Work Order / Vendor', count: tickets.filter((t) => ['Work Order', 'At Vendor'].includes(t.status)).length, color: '#8b5cf6' },
    { label: 'Handover / Closed', count: tickets.filter((t) => ['Handover', 'Closed'].includes(t.status)).length, color: '#16a34a' },
  ];

  const myTickets = tickets.filter((t) => t.reporter === currentRole.user.name);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard Operasional — {currentRole.name}</h1>
          <p className="page-desc">{currentRole.desc}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canAccessPage(currentRole.id, 'submit') && (
            <button className="btn btn-primary" onClick={() => setActivePage('submit')}>
              + Ajukan Perbaikan
            </button>
          )}
          {canAccessPage(currentRole.id, 'tickets') && (
            <button className="btn btn-secondary" onClick={() => setActivePage('tickets')}>
              Lihat Semua Tiket
            </button>
          )}
        </div>
      </div>

      {/* 4 Kartu Metrik Utama (BAB IX 9.2) */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Aset Terdaftar</div>
            <div className="kpi-value">{totalAssets}</div>
            <div className="kpi-sub">{activeAssets} unit kondisi Aktif / Baik</div>
          </div>
          <div className="kpi-icon" style={{ background: '#dbeafe', color: '#1e40af' }}>
            <HardDrive size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Tiket Bulan Ini</div>
            <div className="kpi-value">{tickets.length}</div>
            <div className="kpi-sub">
              {tickets.filter((t) => t.status !== 'Closed' && t.status !== 'Rejected').length} tiket sedang aktif
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#fef9c3', color: '#854d0e' }}>
            <Ticket size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Tiket Melewati SLA</div>
            <div className="kpi-value" style={{ color: breachedTickets > 0 ? '#dc2626' : '#16a34a' }}>
              {breachedTickets}
            </div>
            <div className="kpi-sub">Perlu eskalasi & penanganan segera</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fee2e2', color: '#991b1b' }}>
            <AlertTriangle size={20} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Unit di Vendor Eksternal</div>
            <div className="kpi-value">{atVendorCount}</div>
            <div className="kpi-sub">Dipantau oleh Admin IT internal</div>
          </div>
          <div className="kpi-icon" style={{ background: '#f3e8ff', color: '#6b21a8' }}>
            <Truck size={20} />
          </div>
        </div>
      </div>

      {/* Role-Specific Action Banner */}
      {currentRole.id === 'pegawai' && (
        <div className="alert alert-info" style={{ marginBottom: 20 }}>
          <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>Tiket Saya ({myTickets.length}):</strong> Anda memiliki peminjaman unit pengganti (Loaner){' '}
            <span className="mono">SIMPH-2026-0005</span> untuk tiket <span className="mono">TIK-2026-0101</span>.
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setActivePage('tickets')}>
            Pantau Tiket Saya
          </button>
        </div>
      )}

      {bmnDisposalCandidates.length > 0 && ['admin_it', 'kepala_it', 'bmn', 'auditor'].includes(currentRole.id) && (
        <div className="alert alert-warning" style={{ marginBottom: 20 }}>
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>Peringatan Tata Kelola BMN (BR-008):</strong> {bmnDisposalCandidates.length} perangkat memiliki
            akumulasi biaya perbaikan &gt; 50% dari nilai perolehan (
            <span className="mono">{bmnDisposalCandidates[0].asset_code}</span> —{' '}
            {formatRp(bmnDisposalCandidates[0].accumulated_repair_cost)} /{' '}
            {formatRp(bmnDisposalCandidates[0].acquisition_value)}). Direkomendasikan untuk penghapusan/penggantian.
          </div>
          <button className="btn btn-warning btn-sm" onClick={() => setActivePage('reports')}>
            Tinjau Rasio Biaya
          </button>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Distribusi Status Tiket */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Distribusi Status Tiket (FR-002)</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {statusGroups.map((g) => {
              const pct = tickets.length ? Math.round((g.count / tickets.length) * 100) : 0;
              return (
                <div key={g.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{g.label}</span>
                    <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                      {g.count} tiket ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Beban Pekerjaan Teknisi & Approval (hanya untuk tim IT / Pejabat / Auditor) */}
        {currentRole.id !== 'pegawai' && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Beban Kerja Teknisi & Antrean Approval (FR-003)</h3>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 10, background: 'var(--bg-subtle)', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Wrench size={18} color="#2563eb" />
                  <div>
                    <div style={{ fontWeight: 600 }}>Dimas Prasetyo, A.Md.</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Teknisi Sarana & Prasarana TI</div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {workOrders.filter((w) => w.status !== 'Closed').length} WO Aktif
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {tickets.filter((t) => t.status === 'Diagnosis').length} Diagnosis berjalan
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 10, background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
                <div>
                  <div style={{ fontWeight: 600, color: '#92400e' }}>Persetujuan Biaya Menunggu (BR-005)</div>
                  <div style={{ fontSize: 12, color: '#b45309' }}>
                    {diagnoses.filter((d) => d.approval_status.startsWith('Menunggu')).length} pengajuan menunggu otorisasi pejabat
                  </div>
                </div>
                {['kepala_it', 'pejabat'].includes(currentRole.id) && (
                  <button className="btn btn-warning btn-sm" onClick={() => setActivePage('diagnosis')}>
                    Buka Approval <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid-2">
        {/* Tiket Terkini */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Tiket Perbaikan Terkini</h3>
            {canAccessPage(currentRole.id, 'tickets') && (
              <button className="btn btn-secondary btn-sm" onClick={() => setActivePage('tickets')}>
                Kelola
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>No. Tiket</th>
                  <th>Perangkat</th>
                  <th>Prioritas</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tickets.slice(0, 5).map((t) => (
                  <tr key={t.ticket_id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{t.ticket_id}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{t.asset_label}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t.unit}</div>
                    </td>
                    <td><PriorityBadge priority={t.priority} /></td>
                    <td><StatusBadge status={t.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Aktivitas Audit Terkini (Khusus Role Pengawasan/Admin) */}
        {canAccessPage(currentRole.id, 'admin') && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Log Aktivitas Sistem (Audit Trail)</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => setActivePage('admin')}>
              Lihat Penuh
            </button>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} style={{ display: 'flex', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--border-color)' }}>
                <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{log.detail}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {log.actor} • <span className="mono">{log.timestamp}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
