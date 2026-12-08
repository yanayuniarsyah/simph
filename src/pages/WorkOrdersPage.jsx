import React, { useState, useEffect } from 'react';
import {
  Wrench,
  PackagePlus,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Lock,
  LayoutGrid,
  List,
  DollarSign,
} from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge, QrCodeSvg, formatRp } from '../utils/format';
import { StatusbarChevron, RecordChatter } from '../components/OdooWidgets';

const WO_STAGES = ['In Progress', 'Handover', 'Closed'];

export default function WorkOrdersPage() {
  const {
    workOrders,
    spareParts,
    currentRole,
    consumeSparePart,
    submitQC,
    confirmHandover,
    updateWoActualCost,
  } = useSimph();
  const canExecuteWo = ['teknisi', 'admin_it'].includes(currentRole.id);
  const canEditCost = ['admin_it', 'kepala_it'].includes(currentRole.id);
  const canQcWo = ['teknisi', 'admin_it', 'kepala_it'].includes(currentRole.id);
  const canHandover = ['pegawai', 'admin_it', 'kepala_it'].includes(currentRole.id);

  const [viewMode, setViewMode] = useState('split');
  const [selectedWoId, setSelectedWoId] = useState(workOrders[0]?.wo_id || '');
  const [partId, setPartId] = useState(spareParts[0]?.part_id || '');
  const [partQty, setPartQty] = useState(1);
  const [qcCheck, setQcCheck] = useState({ fungsi_utama: false, kelistrikan_stabil: false, fisik_bersih: false });
  const [actionsLog, setActionsLog] = useState('');
  const [actualVendorCost, setActualVendorCost] = useState(0);
  const [actualNotes, setActualNotes] = useState('');
  const [bastModal, setBastModal] = useState(null);

  const selectedWo = workOrders.find((w) => w.wo_id === selectedWoId) || workOrders[0];

  useEffect(() => {
    if (selectedWo) {
      setActualVendorCost(selectedWo.actual_vendor_cost || 0);
      setActualNotes(selectedWo.actual_notes || '');
    }
  }, [selectedWo?.wo_id, selectedWo?.actual_vendor_cost, selectedWo?.actual_notes]);

  const partsCost = (selectedWo?.parts_used || []).reduce((s, p) => s + (Number(p.cost) || 0), 0);
  const estCost = Number(selectedWo?.estimated_cost) || 0;
  const vendorCost = Number(selectedWo?.actual_vendor_cost) || 0;
  const totalActualCost = partsCost + vendorCost;
  const costVariance = totalActualCost - estCost;

  const handleUsePart = (e) => {
    e.preventDefault();
    if (!selectedWo || selectedWo.status === 'Closed') return;
    consumeSparePart(selectedWo.wo_id, partId, Number(partQty) || 1);
  };

  const handleSubmitQC = async (e) => {
    e.preventDefault();
    if (!selectedWo) return;
    const ok = await submitQC(selectedWo.wo_id, qcCheck, actionsLog || selectedWo.actions_log);
    if (ok) {
      setQcCheck({ fungsi_utama: false, kelistrikan_stabil: false, fisik_bersih: false });
      setActionsLog('');
    }
  };

  const handleSaveActualCost = async (e) => {
    e.preventDefault();
    if (!selectedWo || selectedWo.status === 'Closed') return;
    await updateWoActualCost(selectedWo.wo_id, Number(actualVendorCost) || 0, actualNotes);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Work Order & Gerbang Quality Control (MOD-06)</h1>
          <p className="page-desc">
            Eksekusi perbaikan, pemakaian suku cadang terintegrasi stok (BR-006), perbandingan Estimasi vs Aktual, uji QC wajib, dan BAST digital.
          </p>
        </div>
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
            className={`btn btn-sm ${viewMode === 'split' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ border: 'none' }}
            onClick={() => setViewMode('split')}
          >
            <List size={14} /> Detail & List
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 14,
            alignItems: 'start',
          }}
        >
          {WO_STAGES.map((stage) => {
            const colWos = workOrders.filter((w) => w.status === stage);
            return (
              <div
                key={stage}
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  minHeight: 200,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 6, borderBottom: '1px solid var(--border-color)' }}>
                  <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--brand-primary)' }}>{stage}</span>
                  <span className="badge badge-gray">{colWos.length}</span>
                </div>
                {colWos.map((wo) => {
                  const woParts = (wo.parts_used || []).reduce((s, p) => s + (Number(p.cost) || 0), 0);
                  const woActual = woParts + (Number(wo.actual_vendor_cost) || 0);
                  return (
                    <div
                      key={wo.wo_id}
                      onClick={() => {
                        setSelectedWoId(wo.wo_id);
                        setViewMode('split');
                      }}
                      style={{
                        background: '#fff',
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        padding: 12,
                        cursor: 'pointer',
                        boxShadow: 'var(--shadow-sm)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="mono" style={{ fontWeight: 700, fontSize: 12.5 }}>{wo.wo_id}</span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{wo.ticket_id}</span>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{wo.asset_label}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        Teknisi: {wo.technician} • {wo.type}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 4, paddingTop: 6, borderTop: '1px dashed var(--border-color)' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Est: {formatRp(wo.estimated_cost || 0)}</span>
                        <span style={{ fontWeight: 700, color: woActual > (wo.estimated_cost || 0) ? '#dc2626' : '#166534' }}>
                          Aktual: {formatRp(woActual)}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {colWos.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 18 }}>
                    Tidak ada Work Order
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
      <div className="grid-2">
        {/* Daftar Work Order */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Wrench size={17} /> Daftar Work Order ({workOrders.length})</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {workOrders.map((wo) => (
              <div
                key={wo.wo_id}
                onClick={() => setSelectedWoId(wo.wo_id)}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: selectedWo?.wo_id === wo.wo_id ? '2px solid var(--brand-accent)' : '1px solid var(--border-color)',
                  background: selectedWo?.wo_id === wo.wo_id ? 'var(--brand-light)' : '#fff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono" style={{ fontWeight: 700 }}>{wo.wo_id}</span>
                  <StatusBadge status={wo.status} />
                </div>
                <div style={{ fontWeight: 600, marginTop: 4 }}>{wo.asset_label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Tiket: <span className="mono">{wo.ticket_id}</span> • Tipe: {wo.type} • Teknisi: {wo.technician}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Panel Detail, Spare Part & QC Gate */}
        {selectedWo && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Eksekusi {selectedWo.wo_id}</h3>
              <StatusBadge status={selectedWo.status} />
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <StatusbarChevron stages={WO_STAGES} currentStatus={selectedWo.status} />

              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Perangkat & Pelapor</div>
                <div style={{ fontWeight: 600 }}>{selectedWo.asset_label}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Pelapor: {selectedWo.reporter}</div>
              </div>

              {/* Estimasi vs Biaya Aktual */}
              <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--brand-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <DollarSign size={15} /> Estimasi vs Realisasi Biaya Aktual
                  </div>
                  <span className={`badge ${costVariance > 0 ? 'badge-red' : 'badge-green'}`}>
                    {costVariance > 0 ? `Over Budget +${formatRp(costVariance)}` : costVariance < 0 ? `Hemat ${formatRp(Math.abs(costVariance))}` : 'Sesuai Estimasi'}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, fontSize: 12 }}>
                  <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Estimasi (Diagnosis)</div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{formatRp(estCost)}</div>
                  </div>
                  <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Suku Cadang</div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{formatRp(partsCost)}</div>
                  </div>
                  <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Jasa / Vendor Aktual</div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{formatRp(vendorCost)}</div>
                  </div>
                  <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Total Aktual</div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: costVariance > 0 ? '#dc2626' : '#166534' }}>
                      {formatRp(totalActualCost)}
                    </div>
                  </div>
                </div>
                {selectedWo.status !== 'Closed' && canEditCost && (
                  <form onSubmit={handleSaveActualCost} style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min={0}
                      className="form-control"
                      style={{ width: 150 }}
                      placeholder="Biaya Jasa/Vendor (Rp)"
                      value={actualVendorCost}
                      onChange={(e) => setActualVendorCost(e.target.value)}
                    />
                    <input
                      type="text"
                      className="form-control"
                      style={{ flex: 1, minWidth: 160 }}
                      placeholder="Catatan realisasi biaya / nomor invoice..."
                      value={actualNotes}
                      onChange={(e) => setActualNotes(e.target.value)}
                    />
                    <button type="submit" className="btn btn-secondary btn-sm">
                      Simpan Biaya Aktual
                    </button>
                  </form>
                )}
              </div>

              <div style={{ padding: 10, background: 'var(--bg-subtle)', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Log Tindakan Perbaikan:</div>
                <div style={{ fontSize: 13 }}>{selectedWo.actions_log}</div>
              </div>

              {/* Pemakaian Spare Part */}
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                  Pemakaian Suku Cadang (Otomatis Potong Stok Gudang TI)
                </div>
                {selectedWo.parts_used.length > 0 && (
                  <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 12.5 }}>
                    {selectedWo.parts_used.map((p, idx) => (
                      <li key={idx}>
                        {p.qty}x {p.name} ({formatRp(p.cost)})
                      </li>
                    ))}
                  </ul>
                )}
                {selectedWo.status === 'In Progress' && canExecuteWo && (
                  <form onSubmit={handleUsePart} style={{ display: 'flex', gap: 8 }}>
                    <select className="form-control" value={partId} onChange={(e) => setPartId(e.target.value)} style={{ flex: 1 }}>
                      {spareParts.map((sp) => (
                        <option key={sp.part_id} value={sp.part_id}>
                          {sp.name} (Stok: {sp.stock})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="form-control"
                      style={{ width: 70 }}
                      value={partQty}
                      onChange={(e) => setPartQty(e.target.value)}
                    />
                    <button type="submit" className="btn btn-secondary btn-sm">
                      <PackagePlus size={14} /> Pakai
                    </button>
                  </form>
                )}
              </div>

              {/* Gerbang Quality Control */}
              {selectedWo.status === 'In Progress' && canQcWo && (
                <form
                  onSubmit={handleSubmitQC}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    border: '1px solid #bfdbfe',
                    background: '#eff6ff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={16} /> Gerbang Quality Control (QC) Wajib (FR-032)
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Catatan hasil akhir perbaikan (opsional)..."
                    value={actionsLog}
                    onChange={(e) => setActionsLog(e.target.value)}
                  />
                  {[
                    { k: 'fungsi_utama', l: 'Uji fungsi utama & performa perangkat berjalan normal' },
                    { k: 'kelistrikan_stabil', l: 'Tegangan/baterai/suhu stabil setelah uji beban 15 menit' },
                    { k: 'fisik_bersih', l: 'Kondisi fisik bersih, baut lengkap, & dokumentasi foto akhir siap' },
                  ].map((item) => (
                    <label key={item.k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={qcCheck[item.k]}
                        onChange={(e) => setQcCheck((prev) => ({ ...prev, [item.k]: e.target.checked }))}
                      />
                      <span>{item.l}</span>
                    </label>
                  ))}
                  <button type="submit" className="btn btn-primary">
                    Lulus Uji QC & Terbitkan BAST Digital
                  </button>
                </form>
              )}

              {/* Handover & BAST */}
              {selectedWo.status === 'Handover' && (
                <div className="alert alert-success" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div>
                    <strong>Lulus QC — Tahap Serah Terima (Handover)</strong>
                    <div style={{ fontSize: 12.5, marginTop: 4 }}>
                      Nomor BAST: <span className="mono">{selectedWo.bast_number}</span>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 2 }}>
                      Diserahkan oleh: <strong>{selectedWo.technician}</strong> (Tim IT) → Diterima oleh:{' '}
                      <strong>{selectedWo.reporter}</strong> (Pelapor)
                    </div>
                    <div style={{ fontSize: 11.5, marginTop: 2, opacity: 0.9 }}>
                      Konfirmasi penerimaan dilakukan oleh <strong>{selectedWo.reporter}</strong> (di menu Tiket Saya) atau{' '}
                      <strong>Admin IT / Kepala Unit IT</strong>.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setBastModal(selectedWo)}>
                      <FileText size={14} /> Lihat BAST & QR Verifier
                    </button>
                    {canHandover && (
                      <button className="btn btn-success btn-sm" onClick={() => confirmHandover(selectedWo.wo_id)}>
                        <CheckCircle2 size={14} /> Konfirmasi Terima (Tutup Tiket)
                      </button>
                    )}
                  </div>
                </div>
              )}

              {selectedWo.status === 'Closed' && (
                <div className="alert alert-info">
                  <Lock size={16} />
                  <div style={{ flex: 1 }}>
                    <strong>Work Order Ditutup (Read-Only — BR-009).</strong> BAST:{' '}
                    <span className="mono">{selectedWo.bast_number}</span>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => setBastModal(selectedWo)}>
                    Lihat BAST
                  </button>
                </div>
              )}

              <RecordChatter entityType="wo" entityId={selectedWo.wo_id} />
            </div>
          </div>
        )}
      </div>
      )}

      {/* Modal Preview BAST Digital */}
      {bastModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">Berita Acara Serah Terima (BAST) Digital</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setBastModal(null)}>Tutup</button>
            </div>
            <div className="modal-body">
              <div style={{ border: '1px solid var(--border-strong)', padding: 20, borderRadius: 8 }}>
                <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: 10, marginBottom: 14 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>BERITA ACARA SERAH TERIMA PERBAIKAN HARDWARE</div>
                  <div className="mono" style={{ fontSize: 12.5 }}>Nomor: {bastModal.bast_number}</div>
                </div>
                <p style={{ fontSize: 13 }}>
                  Pada tanggal <span className="mono">2026-12-07</span>, telah dilaksanakan penyelesaian pekerjaan perbaikan
                  dan pengujian Quality Control (QC) dengan rincian:
                </p>
                <table className="data-table" style={{ marginBottom: 14 }}>
                  <tbody>
                    <tr><td><strong>Nomor Work Order / Tiket</strong></td><td className="mono">{bastModal.wo_id} / {bastModal.ticket_id}</td></tr>
                    <tr><td><strong>Identitas Perangkat</strong></td><td>{bastModal.asset_label}</td></tr>
                    <tr><td><strong>Teknisi Pelaksana</strong></td><td>{bastModal.technician}</td></tr>
                    <tr><td><strong>Penerima / Pelapor</strong></td><td>{bastModal.reporter}</td></tr>
                    <tr><td><strong>Status Quality Control</strong></td><td><StatusBadge status="Lulus Uji QC" /></td></tr>
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    <div>Dokumen sah diverifikasi elektronik (FR-033)</div>
                    <div>Dukungan TTE BSrE BSSN / QR Verifier Internal SIMPH</div>
                  </div>
                  <QrCodeSvg value={bastModal.bast_number || 'BAST-SIMPH'} size={86} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => window.print()}>Cetak / Simpan PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
