import React, { useState } from 'react';
import { Truck, ShieldAlert, CheckCircle2, Plus, Edit2 } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge } from '../utils/format';

export default function VendorLogisticsPage() {
  const { vendors, vendorLogs, tickets, currentRole, sendToVendor, updateVendorProgress, receiveFromVendor } = useSimph();
  const isAdmin = currentRole.id === 'admin_it';

  const [sendModal, setSendModal] = useState(false);
  const [form, setForm] = useState({
    ticket_id: tickets.find((t) => t.status !== 'Closed')?.ticket_id || '',
    vendor_name: vendors[0]?.name || '',
    surat_jalan: `SJ-OUT/TI/2026/${String(vendorLogs.length + 89).padStart(3, '0')}`,
    eta_return: '2026-12-14',
    accessories: 'Unit Utama, Kabel Power',
    data_sanitized: false,
  });

  const [progressModal, setProgressModal] = useState(null);
  const [progressNote, setProgressNote] = useState('');

  const handleSend = async (e) => {
    e.preventDefault();
    const ok = await sendToVendor(form);
    if (ok) setSendModal(false);
  };

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    if (!progressModal) return;
    await updateVendorProgress(progressModal.log_id, progressNote);
    setProgressModal(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Logistik & Progres Vendor (MOD-08)</h1>
          <p className="page-desc">
            Pencatatan serah terima fisik perangkat keluar-masuk ke rekanan eksternal oleh Admin IT internal (tanpa akun login vendor).
          </p>
        </div>
        {isAdmin && (
          <button
            className="btn btn-primary"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                ticket_id: tickets.find((t) => t.status !== 'Closed')?.ticket_id || '',
                vendor_name: vendors[0]?.name || '',
              }));
              setSendModal(true);
            }}
          >
            <Plus size={16} /> Catat Pengiriman ke Vendor
          </button>
        )}
      </div>

      <div className="alert alert-info" style={{ marginBottom: 20 }}>
        <ShieldAlert size={18} />
        <span>
          <strong>Prinsip Keamanan (Bab III & BR-007):</strong> Vendor eksternal tidak diberikan akses login ke SIMPH.
          Media penyimpanan wajib diamankan sebelum keluar, dan perangkat kembali wajib melalui <strong>Quality Control (QC) internal</strong>.
        </span>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 className="card-title"><Truck size={17} /> Log Serah Terima Perangkat di Vendor</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Surat Jalan & Tiket</th>
                <th>Perangkat</th>
                <th>Vendor & Estimasi Kembali</th>
                <th>Progres Terkini (Input Admin IT)</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {vendorLogs.map((v) => (
                <tr key={v.log_id}>
                  <td>
                    <div className="mono" style={{ fontWeight: 700 }}>{v.surat_jalan}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Tiket: {v.ticket_id}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{v.asset_label}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Kelengkapan: {v.accessories}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{v.vendor_name}</div>
                    <div className="mono" style={{ fontSize: 11.5 }}>Keluar: {v.date_out} • ETA: {v.eta_return}</div>
                  </td>
                  <td style={{ maxWidth: 260, fontSize: 12.5 }}>{v.progress_note}</td>
                  <td><StatusBadge status={v.status} /></td>
                  <td>
                    {!v.date_returned && isAdmin ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setProgressModal(v);
                            setProgressNote(v.progress_note);
                          }}
                        >
                          <Edit2 size={13} /> Progres
                        </button>
                        <button className="btn btn-success btn-sm" onClick={() => receiveFromVendor(v.log_id)}>
                          <CheckCircle2 size={14} /> Terima Kembali
                        </button>
                      </div>
                    ) : (
                      <span className="mono" style={{ fontSize: 12 }}>
                        {v.date_returned ? `Diterima: ${v.date_returned}` : 'Dipantau Admin IT'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Master Rekanan / Vendor Servis (FR-038)</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Vendor</th>
                <th>PIC & Kontak</th>
                <th>No. Kontrak / SPK</th>
                <th>Berlaku Hingga</th>
                <th>Spesialisasi</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((vnd) => (
                <tr key={vnd.vendor_id}>
                  <td style={{ fontWeight: 600 }}>{vnd.name}</td>
                  <td>{vnd.pic} <span className="mono" style={{ color: 'var(--text-muted)' }}>({vnd.phone})</span></td>
                  <td className="mono">{vnd.contract_no}</td>
                  <td className="mono">{vnd.contract_end}</td>
                  <td>{vnd.specialty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Kirim ke Vendor */}
      {sendModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">Catat Pengiriman Perangkat ke Vendor</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSendModal(false)}>Tutup</button>
            </div>
            <form onSubmit={handleSend}>
              <div className="modal-body form-grid">
                <div className="form-group full">
                  <label className="form-label">Tiket Perbaikan *</label>
                  <select className="form-control" value={form.ticket_id} onChange={(e) => setForm({ ...form, ticket_id: e.target.value })} required>
                    {tickets.filter((t) => t.status !== 'Closed').map((t) => (
                      <option key={t.ticket_id} value={t.ticket_id}>{t.ticket_id} — {t.asset_label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Rekanan / Vendor *</label>
                  <select className="form-control" value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} required>
                    {vendors.map((v) => (
                      <option key={v.vendor_id} value={v.name}>{v.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Nomor Surat Jalan / SPK *</label>
                  <input className="form-control mono" required value={form.surat_jalan} onChange={(e) => setForm({ ...form, surat_jalan: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Estimasi Selesai (ETA) *</label>
                  <input type="date" className="form-control" required value={form.eta_return} onChange={(e) => setForm({ ...form, eta_return: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Kelengkapan Aksesori</label>
                  <input className="form-control" value={form.accessories} onChange={(e) => setForm({ ...form, accessories: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 10, background: '#fffbeb', borderRadius: 6, border: '1px solid #fde68a', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.data_sanitized} onChange={(e) => setForm({ ...form, data_sanitized: e.target.checked })} style={{ marginTop: 3 }} />
                    <span style={{ fontSize: 12.5 }}>
                      <strong>Checklist Keamanan Data Wajib:</strong> Media penyimpanan (SSD/HDD) telah dilepas atau diamankan (data wipe) sebelum perangkat keluar ke vendor.
                    </span>
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSendModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Surat Jalan Keluar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Update Progres Vendor */}
      {progressModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 className="card-title">Update Progres {progressModal.surat_jalan}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setProgressModal(null)}>Tutup</button>
            </div>
            <form onSubmit={handleUpdateProgress}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Catatan Progres Terkini</label>
                  <textarea rows={3} className="form-control" required value={progressNote} onChange={(e) => setProgressNote(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setProgressModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Progres</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
