import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Zap,
  XCircle,
  UserPlus,
  AlertTriangle,
  RotateCcw,
  PauseCircle,
  LayoutGrid,
  List,
  MessageSquare,
} from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge, PriorityBadge } from '../utils/format';
import { StatusbarChevron, RecordChatter } from '../components/OdooWidgets';

const TICKET_STAGES = [
  'Menunggu Verifikasi',
  'Diagnosis',
  'Pending Approval',
  'Work Order',
  'At Vendor',
  'Handover',
  'Closed',
];

export default function TicketsPage() {
  const {
    tickets,
    assets,
    workOrders,
    technicians,
    currentRole,
    verifyTicket,
    reopenTicket,
    confirmHandover,
    setActivePage,
  } = useSimph();
  const [viewMode, setViewMode] = useState('kanban');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [detailTicketId, setDetailTicketId] = useState(null);
  const [verifyModal, setVerifyModal] = useState(null);
  const [technician, setTechnician] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [fastTrack, setFastTrack] = useState(false);
  const [matchedAssetId, setMatchedAssetId] = useState(assets[0]?.asset_id || '');
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const availableTechs = technicians.length > 0
    ? technicians
    : [{ user_id: 'USR-03', name: 'Dimas Prasetyo, A.Md.', available: true, statusLabel: 'Tersedia' }];

  useEffect(() => {
    const firstAvail = availableTechs.find((t) => t.available) || availableTechs[0];
    if (firstAvail && !technician) {
      setTechnician(firstAvail.name);
    }
  }, [technicians]);

  const detailTicket = tickets.find((t) => t.ticket_id === detailTicketId) || null;

  const filteredTickets = tickets.filter((t) => {
    if (currentRole.id === 'pegawai') {
      if (t.reporter_id !== currentRole.user.id && t.reporter !== currentRole.user.name) return false;
    }
    if (filterStatus === 'ALL') return true;
    return t.status === filterStatus;
  });

  const openVerify = (t) => {
    setVerifyModal(t);
    setPriority(t.priority);
    setFastTrack(false);
    setRejectMode(false);
    setRejectReason('');
    setMatchedAssetId(t.asset_id || assets[0]?.asset_id || '');
    const firstAvail = availableTechs.find((x) => x.available) || availableTechs[0];
    if (firstAvail) setTechnician(firstAvail.name);
  };

  const handleConfirmVerify = (e) => {
    e.preventDefault();
    if (!verifyModal) return;
    if (rejectMode) {
      if (!rejectReason.trim()) return;
      verifyTicket(verifyModal.ticket_id, { action: 'reject', rejectReason });
    } else {
      verifyTicket(verifyModal.ticket_id, {
        action: 'approve',
        technician,
        priority,
        fastTrack,
        matchedAssetId: verifyModal.is_quick_register ? matchedAssetId : verifyModal.asset_id,
      });
    }
    setVerifyModal(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manajemen Tiket Perbaikan (MOD-04)</h1>
          <p className="page-desc">
            Verifikasi laporan masuk, rute Fast-Track (tanpa biaya/part), penugasan teknisi, dan pelacakan SLA.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: 6,
              padding: 2,
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'kanban' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none' }}
              onClick={() => setViewMode('kanban')}
            >
              <LayoutGrid size={14} /> Kanban
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'list' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none' }}
              onClick={() => setViewMode('list')}
            >
              <List size={14} /> List
            </button>
          </div>
          <button className="btn btn-primary" onClick={() => setActivePage('submit')}>
            + Buat Tiket Baru
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="tabs">
        {['ALL', ...TICKET_STAGES].map((st) => (
          <button
            key={st}
            className={`tab-btn ${filterStatus === st ? 'active' : ''}`}
            onClick={() => setFilterStatus(st)}
          >
            {st === 'ALL' ? `Semua (${tickets.length})` : `${st} (${tickets.filter((t) => t.status === st).length})`}
          </button>
        ))}
      </div>

      {viewMode === 'kanban' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 12,
            alignItems: 'start',
          }}
        >
          {(filterStatus === 'ALL' ? TICKET_STAGES : [filterStatus]).map((stage) => {
            const colTickets = filteredTickets.filter((t) => t.status === stage);
            return (
              <div
                key={stage}
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  minHeight: 160,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '4px 6px',
                    borderBottom: '1px solid var(--border-color)',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--brand-primary)' }}>{stage}</span>
                  <span className="badge badge-gray">{colTickets.length}</span>
                </div>

                {colTickets.map((t) => {
                  const cardWo = workOrders.find((w) => w.ticket_id === t.ticket_id && w.status === 'Handover');
                  return (
                  <div
                    key={t.ticket_id}
                    onClick={() => setDetailTicketId(t.ticket_id)}
                    style={{
                      background: '#fff',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      padding: 10,
                      cursor: 'pointer',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>{t.ticket_id}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.3 }}>{t.asset_label}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {t.reporter} • {t.unit}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      <span>{t.assigned_tech ? t.assigned_tech.split(',')[0] : 'Belum ditugaskan'}</span>
                      {t.fast_track && <span className="badge badge-blue" style={{ fontSize: 10 }}>Fast-Track</span>}
                      {t.sla_paused && <span className="badge badge-yellow" style={{ fontSize: 10 }}>SLA Pause</span>}
                    </div>
                    {t.status === 'Menunggu Verifikasi' && ['admin_it', 'kepala_it'].includes(currentRole.id) && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: 4 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          openVerify(t);
                        }}
                      >
                        <UserPlus size={13} /> Verifikasi
                      </button>
                    )}
                    {t.status === 'Handover' && cardWo && ['pegawai', 'admin_it', 'kepala_it'].includes(currentRole.id) && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        style={{ marginTop: 4 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          confirmHandover(cardWo.wo_id);
                        }}
                      >
                        <CheckCircle2 size={13} /> Konfirmasi Terima
                      </button>
                    )}
                  </div>
                  );
                })}

                {colTickets.length === 0 && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 6px' }}>
                    Kosong
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>No. Tiket & Waktu</th>
                <th>Perangkat / Pelapor</th>
                <th>Keluhan</th>
                <th>Prioritas & SLA</th>
                <th>Teknisi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTickets.map((t) => {
                const relatedWo = workOrders.find((w) => w.ticket_id === t.ticket_id && w.status === 'Handover');
                return (
                  <tr key={t.ticket_id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{t.ticket_id}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t.created_at}</div>
                      {t.fast_track && (
                        <span className="badge badge-blue" style={{ marginTop: 4 }}>
                          <Zap size={11} /> Fast-Track
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.asset_label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        <span className="mono">{t.reporter_id || 'USR'}</span> • {t.reporter} • {t.unit}
                      </div>
                      {t.loaner_asset_code && (
                        <div style={{ fontSize: 11.5, color: '#1e40af', marginTop: 2 }}>
                          Loaner: <span className="mono">{t.loaner_asset_code}</span>
                        </div>
                      )}
                    </td>
                    <td style={{ maxWidth: 260 }}>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{t.category}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t.description}</div>
                    </td>
                    <td>
                      <PriorityBadge priority={t.priority} />
                      {t.sla_paused && (
                        <div style={{ fontSize: 11, color: '#1e40af', marginTop: 3, display: 'flex', alignItems: 'center', gap: 3 }}>
                          <PauseCircle size={11} /> SLA Pause
                        </div>
                      )}
                      <div style={{ fontSize: 11.5, marginTop: 4, color: t.sla_breached ? '#dc2626' : 'var(--text-muted)', fontWeight: t.sla_breached ? 600 : 400 }}>
                        {t.sla_breached ? '⚠ Melewati SLA' : `Batas: ${t.sla_deadline}`}
                      </div>
                    </td>
                    <td>{t.assigned_tech || <span style={{ color: 'var(--text-muted)' }}>Belum ditugaskan</span>}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setDetailTicketId(t.ticket_id)}>
                          <MessageSquare size={13} /> Detail
                        </button>
                        {t.status === 'Menunggu Verifikasi' && ['admin_it', 'kepala_it'].includes(currentRole.id) && (
                          <button className="btn btn-primary btn-sm" onClick={() => openVerify(t)}>
                            <UserPlus size={14} /> Verifikasi
                          </button>
                        )}
                        {t.status === 'Diagnosis' && ['teknisi', 'admin_it'].includes(currentRole.id) && (
                          <button className="btn btn-secondary btn-sm" onClick={() => setActivePage('diagnosis')}>
                            Isi Diagnosis
                          </button>
                        )}
                        {t.status === 'Handover' && relatedWo && ['pegawai', 'admin_it', 'kepala_it'].includes(currentRole.id) && (
                          <button
                            className="btn btn-success btn-sm"
                            title={`Serah terima dari ${t.assigned_tech || 'Tim IT'} kepada ${t.reporter} (${relatedWo.bast_number})`}
                            onClick={() => confirmHandover(relatedWo.wo_id)}
                          >
                            <CheckCircle2 size={14} /> Konfirmasi Terima
                          </button>
                        )}
                        {t.status === 'Closed' && ['pegawai', 'admin_it', 'kepala_it'].includes(currentRole.id) && (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => reopenTicket(t.ticket_id, 'Kerusakan muncul kembali dalam masa garansi servis')}
                          >
                            <RotateCcw size={13} /> Re-open
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredTickets.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    Tidak ada tiket pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Modal Detail Tiket + Statusbar Chevron + Chatter */}
      {detailTicket && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 760 }}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  Detail Tiket <span className="mono">{detailTicket.ticket_id}</span>
                </h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Dibuat: {detailTicket.created_at} • Batas SLA: {detailTicket.sla_deadline}
                </div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setDetailTicketId(null)}>Tutup</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <StatusbarChevron stages={TICKET_STAGES} currentStatus={detailTicket.status} />

              <div className="form-grid" style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Perangkat</div>
                  <div style={{ fontWeight: 600 }}>{detailTicket.asset_label}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Pelapor & Unit</div>
                  <div style={{ fontWeight: 600 }}>{detailTicket.reporter} ({detailTicket.unit})</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Kategori & Prioritas</div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                    <span>{detailTicket.category}</span>
                    <PriorityBadge priority={detailTicket.priority} />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Teknisi Ditugaskan</div>
                  <div style={{ fontWeight: 600 }}>{detailTicket.assigned_tech || 'Belum ditugaskan'}</div>
                </div>
                <div className="full">
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Keluhan</div>
                  <div style={{ fontSize: 13 }}>{detailTicket.description}</div>
                </div>
              </div>

              {detailTicket.status === 'Handover' && (() => {
                const detailWo = workOrders.find((w) => w.ticket_id === detailTicket.ticket_id && w.status === 'Handover');
                return (
                  <div className="alert alert-success" style={{ fontSize: 12.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                      <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                      <div>
                        <strong>Siap Serah Terima (Handover):</strong> Diserahkan oleh{' '}
                        <strong>{detailTicket.assigned_tech || 'Tim IT'}</strong> kepada{' '}
                        <strong>{detailTicket.reporter}</strong> (Pelapor)
                        {detailWo?.bast_number ? <> • BAST: <span className="mono">{detailWo.bast_number}</span></> : null}.
                      </div>
                    </div>
                    {detailWo && ['pegawai', 'admin_it', 'kepala_it'].includes(currentRole.id) && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => {
                          confirmHandover(detailWo.wo_id);
                          setDetailTicketId(null);
                        }}
                      >
                        <CheckCircle2 size={14} /> Konfirmasi Terima
                      </button>
                    )}
                  </div>
                );
              })()}

              <RecordChatter entityType="ticket" entityId={detailTicket.ticket_id} />
            </div>
          </div>
        </div>
      )}

      {/* Modal Verifikasi & Penugasan / Fast-Track / Tolak */}
      {verifyModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">Verifikasi Tiket {verifyModal.ticket_id}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setVerifyModal(null)}>Tutup</button>
            </div>
            <form onSubmit={handleConfirmVerify}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ padding: 12, background: 'var(--bg-subtle)', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 600 }}>{verifyModal.asset_label}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>{verifyModal.description}</div>
                </div>

                {verifyModal.is_quick_register && !rejectMode && (
                  <div className="alert alert-warning">
                    <AlertTriangle size={17} style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <strong>Padankan Aset Quick Register (BR-002):</strong> Pilih aset master BMN yang sesuai sebelum
                      masuk ke tahap Diagnosis:
                      <select
                        className="form-control"
                        style={{ marginTop: 8 }}
                        value={matchedAssetId}
                        onChange={(e) => setMatchedAssetId(e.target.value)}
                      >
                        {assets.map((a) => (
                          <option key={a.asset_id} value={a.asset_id}>
                            {a.asset_code} — {a.brand} {a.model}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {!rejectMode ? (
                  <>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Prioritas Final</label>
                        <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Tugaskan Teknisi (Sinkron Kehadiran & Cuti SIMP)</label>
                        <select className="form-control" value={technician} onChange={(e) => setTechnician(e.target.value)}>
                          {availableTechs.map((t) => (
                            <option key={t.user_id} value={t.name} disabled={!t.available}>
                              {t.name} — {t.statusLabel}
                            </option>
                          ))}
                        </select>
                        {availableTechs.some((t) => !t.available) && (
                          <div style={{ fontSize: 11, color: '#991b1b', marginTop: 4 }}>
                            * Teknisi berstatus Cuti/Izin di SIMP dinonaktifkan otomatis.
                          </div>
                        )}
                      </div>
                    </div>

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--status-blue-border)',
                        background: 'var(--brand-light)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={fastTrack}
                        onChange={(e) => setFastTrack(e.target.checked)}
                        style={{ marginTop: 3 }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>
                          Aktifkan Jalur Fast-Track / Direct Resolve (FR-020 / BR-004)
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          Untuk gangguan minor tanpa biaya (Rp 0) & tanpa suku cadang. Langsung terbit Work Order tanpa
                          alur approval berjenjang, namun tetap wajib QC.
                        </div>
                      </div>
                    </label>
                  </>
                ) : (
                  <div className="form-group">
                    <label className="form-label">Alasan Penolakan (Wajib diisi — FR-018) *</label>
                    <textarea
                      rows={3}
                      className="form-control"
                      placeholder="Contoh: Tiket duplikat dengan TIK-2026-0101 atau bukan perangkat inventaris kantor."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      required
                    />
                  </div>
                )}
              </div>

              <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setRejectMode(!rejectMode)}
                >
                  <XCircle size={14} /> {rejectMode ? 'Kembali ke Verifikasi' : 'Tolak Tiket'}
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setVerifyModal(null)}>
                    Batal
                  </button>
                  <button type="submit" className={`btn ${rejectMode ? 'btn-danger' : 'btn-primary'}`}>
                    {rejectMode ? 'Konfirmasi Tolak Tiket' : fastTrack ? 'Terbitkan Fast-Track WO' : 'Verifikasi & Tugaskan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
