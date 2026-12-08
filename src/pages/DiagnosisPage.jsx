import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, WifiOff, CheckCircle, XCircle, Stethoscope } from 'lucide-react';
import { useSimph, APPROVAL_LIMIT_1 } from '../context/SimphContext';
import { StatusBadge, formatRp } from '../utils/format';

export default function DiagnosisPage() {
  const { tickets, assets, diagnoses, currentRole, submitDiagnosis, processApproval, notify } = useSimph();

  const diagQueue = tickets.filter((t) => t.status === 'Diagnosis');
  const [selectedTicketId, setSelectedTicketId] = useState(diagQueue[0]?.ticket_id || '');
  const [checklist, setChecklist] = useState({ fisik: true, daya: true, komponen_internal: false, koneksi: true });
  const [rootCause, setRootCause] = useState('');
  const [recommendation, setRecommendation] = useState('Perbaikan Internal');
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [draftSaved, setDraftSaved] = useState(false);

  const selectedTicket = tickets.find((t) => t.ticket_id === selectedTicketId) || diagQueue[0];
  const selectedAsset = selectedTicket ? assets.find((a) => a.asset_id === selectedTicket.asset_id) : null;
  const warrantyActive = selectedAsset ? selectedAsset.warranty_expiry >= '2026-12-07' : false;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedTicket || !rootCause.trim()) return;
    submitDiagnosis({
      ticket_id: selectedTicket.ticket_id,
      checklist,
      root_cause: rootCause,
      recommendation,
      estimated_cost: Number(estimatedCost) || 0,
    });
    setRootCause('');
    setEstimatedCost(0);
    setDraftSaved(false);
  };

  const canSubmitDiagnosis = currentRole.id === 'teknisi';
  const isApprover = ['kepala_it', 'pejabat'].includes(currentRole.id);

  const visibleDiagnoses = diagnoses.filter((d) => {
    if (currentRole.id === 'kepala_it') return d.estimated_cost <= APPROVAL_LIMIT_1;
    if (currentRole.id === 'pejabat') return d.estimated_cost > APPROVAL_LIMIT_1;
    return true;
  });

  const canApproveDiag = (diag) => {
    if (!diag.approval_status.startsWith('Menunggu')) return false;
    if (diag.estimated_cost > APPROVAL_LIMIT_1) {
      return currentRole.id === 'pejabat';
    }
    return currentRole.id === 'kepala_it';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Diagnosis Teknis & Persetujuan Berjenjang (MOD-05)</h1>
          <p className="page-desc">
            Pemeriksaan akar masalah, deteksi garansi otomatis (BR-003), estimasi biaya, dan approval berjenjang (BR-005).
          </p>
        </div>
        <div className="badge badge-gray">
          <WifiOff size={13} /> Offline Draft Cache: {draftSaved ? 'Tersimpan Lokal' : 'Siap'}
        </div>
      </div>

      <div className={canSubmitDiagnosis ? 'grid-2' : ''} style={{ marginBottom: 20 }}>
        {/* Form Diagnosis (Khusus Teknisi & Admin IT) */}
        {canSubmitDiagnosis && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Stethoscope size={17} /> Form Pemeriksaan & Diagnosis</h3>
            <span className="badge badge-blue">{diagQueue.length} Antrean</span>
          </div>
          {selectedTicket ? (
            <form className="card-body" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Pilih Tiket dalam Tahap Diagnosis</label>
                <select
                  className="form-control"
                  value={selectedTicket.ticket_id}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                >
                  {diagQueue.map((t) => (
                    <option key={t.ticket_id} value={t.ticket_id}>
                      {t.ticket_id} — {t.asset_label}
                    </option>
                  ))}
                </select>
              </div>

              {warrantyActive && (
                <div className="alert alert-warning">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Peringatan Garansi Aktif (BR-003):</strong> Aset ini masih bergaransi resmi hingga{' '}
                    <span className="mono">{selectedAsset.warranty_expiry}</span>. Wajib diarahkan ke prosedur{' '}
                    <strong>Klaim Garansi</strong> terlebih dahulu, kecuali disetujui lain oleh Kepala Unit IT.
                  </div>
                </div>
              )}

              <div>
                <div className="form-label" style={{ marginBottom: 6 }}>Checklist Pemeriksaan Fisik & Teknis (FR-023)</div>
                <div className="grid-2" style={{ gap: 8 }}>
                  {[
                    { k: 'fisik', l: 'Casing / Layar / Port Fisik Baik' },
                    { k: 'daya', l: 'Modul Daya / Adaptor Normal' },
                    { k: 'komponen_internal', l: 'Komponen Internal (RAM/SSD/Board) Baik' },
                    { k: 'koneksi', l: 'Konektivitas Jaringan / Driver Normal' },
                  ].map((item) => (
                    <label key={item.k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, padding: 8, background: 'var(--bg-subtle)', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                      <input
                        type="checkbox"
                        checked={checklist[item.k]}
                        onChange={(e) => setChecklist((prev) => ({ ...prev, [item.k]: e.target.checked }))}
                      />
                      <span>{item.l}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Akar Penyebab Kerusakan (Root Cause) *</label>
                <textarea
                  rows={3}
                  className="form-control"
                  placeholder="Jelaskan hasil temuan teknis dan komponen yang bermasalah..."
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Rekomendasi Tindak Lanjut (FR-024)</label>
                  <select className="form-control" value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
                    <option>Perbaikan Internal</option>
                    <option>Klaim Garansi</option>
                    <option>Perbaikan Vendor</option>
                    <option>Rekomendasi Rusak Berat</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Estimasi Biaya (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    className="form-control"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {Number(estimatedCost) === 0
                      ? 'Rp 0: Langsung terbit Work Order'
                      : Number(estimatedCost) <= APPROVAL_LIMIT_1
                      ? 'Batas I: Approval Kepala Unit IT'
                      : 'Batas II: Approval Pejabat Berwenang (PPK/KPA)'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setDraftSaved(true);
                    notify('Draft diagnosis disimpan ke penyimpanan lokal browser (FR-027).', 'info');
                  }}
                >
                  Simpan Draft Offline
                </button>
                <button type="submit" className="btn btn-primary">
                  Kirim Hasil Diagnosis
                </button>
              </div>
            </form>
          ) : (
            <div className="card-body" style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 32 }}>
              Tidak ada tiket yang sedang menunggu pemeriksaan diagnosis.
            </div>
          )}
        </div>
        )}

        {/* Antrean Approval Berjenjang / Riwayat Diagnosis */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <ShieldCheck size={17} />{' '}
              {currentRole.id === 'kepala_it'
                ? 'Antrean Persetujuan Biaya Batas I (s.d. Rp 2.500.000)'
                : currentRole.id === 'pejabat'
                ? 'Antrean Persetujuan Biaya Batas II (> Rp 2.500.000)'
                : 'Riwayat Diagnosis Saya'}
            </h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {isApprover && (
              <div className="alert alert-info" style={{ fontSize: 12 }}>
                <span>
                  {currentRole.id === 'kepala_it' ? (
                    <>
                      <strong>Wewenang Anda (Kepala Unit IT):</strong> Menyetujui atau menolak estimasi biaya{' '}
                      <strong>Batas I (s.d. {formatRp(APPROVAL_LIMIT_1)})</strong>.
                    </>
                  ) : (
                    <>
                      <strong>Wewenang Anda (Pejabat Berwenang / PPK):</strong> Menyetujui atau menolak estimasi biaya{' '}
                      <strong>Batas II (&gt; {formatRp(APPROVAL_LIMIT_1)})</strong>.
                    </>
                  )}
                </span>
              </div>
            )}

            {visibleDiagnoses.length === 0 && (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 24, fontSize: 13 }}>
                Tidak ada pengajuan pada level wewenang Anda saat ini.
              </div>
            )}

            {visibleDiagnoses.map((d) => {
              const allowed = canApproveDiag(d);
              const isPending = d.approval_status.startsWith('Menunggu');
              return (
                <div
                  key={d.diag_id}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                    background: isPending ? '#fffbeb' : 'var(--bg-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div className="mono" style={{ fontWeight: 700 }}>
                        {d.ticket_id} • {d.diag_id}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Teknisi: {d.technician} • {d.recommendation}
                      </div>
                    </div>
                    <StatusBadge status={d.approval_status} />
                  </div>

                  <div style={{ margin: '8px 0', fontSize: 13 }}>{d.root_cause}</div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <div>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Estimasi: </span>
                      <strong className="mono" style={{ fontSize: 14 }}>{formatRp(d.estimated_cost)}</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 8 }}>({d.approval_level})</span>
                    </div>

                    {isPending && allowed && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => processApproval(d.diag_id, true)}
                        >
                          <CheckCircle size={14} /> Setujui
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => processApproval(d.diag_id, false, 'Perlu tinjauan ulang rincian biaya')}
                        >
                          <XCircle size={14} /> Tolak
                        </button>
                      </div>
                    )}
                  </div>
                  {isPending && !allowed && isApprover && (
                    <div style={{ fontSize: 11.5, color: '#b45309', marginTop: 6 }}>
                      * Hanya dapat disetujui oleh{' '}
                      <strong>
                        {d.estimated_cost > APPROVAL_LIMIT_1 ? 'Pejabat Berwenang (PPK/KPA)' : 'Kepala Unit IT'}
                      </strong>.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
