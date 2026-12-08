import React, { useState } from 'react';
import { QrCode, Search, AlertTriangle, Plus, Eye, ArrowLeftRight } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge, QrCodeSvg, formatRp } from '../utils/format';

export default function AssetsPage() {
  const { assets, createAsset, tickets, loanLogs, checkoutLoaner, returnLoaner, currentRole } = useSimph();
  const [search, setSearch] = useState('');
  const [qrAsset, setQrAsset] = useState(null);
  const [detailAsset, setDetailAsset] = useState(null);
  const [addModal, setAddModal] = useState(false);
  const [loanModal, setLoanModal] = useState(false);
  const [loanTicketId, setLoanTicketId] = useState('');
  const [loanAssetId, setLoanAssetId] = useState('');

  const canManageAssets = ['admin_it', 'bmn'].includes(currentRole.id);
  const canManageLoaner = ['admin_it', 'teknisi'].includes(currentRole.id);

  const [newAsset, setNewAsset] = useState({
    bmn_number: '',
    serial_number: '',
    category: 'Laptop',
    brand: '',
    model: '',
    acquisition_value: 15000000,
    warranty_expiry: '2028-12-31',
    unit: 'Bagian Umum',
    location: 'Gedung A, Lt. 1',
    responsible_user: '',
  });

  const filtered = assets.filter(
    (a) =>
      a.asset_code.toLowerCase().includes(search.toLowerCase()) ||
      a.bmn_number.toLowerCase().includes(search.toLowerCase()) ||
      a.serial_number.toLowerCase().includes(search.toLowerCase()) ||
      `${a.brand} ${a.model}`.toLowerCase().includes(search.toLowerCase())
  );

  const handleAddAsset = async (e) => {
    e.preventDefault();
    await createAsset({
      ...newAsset,
      acquisition_value: Number(newAsset.acquisition_value) || 0,
    });
    setAddModal(false);
  };

  const handleCheckoutLoaner = async (e) => {
    e.preventDefault();
    if (!loanTicketId || !loanAssetId) return;
    await checkoutLoaner(loanTicketId, loanAssetId);
    setLoanModal(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manajemen Aset Hardware (MOD-02)</h1>
          <p className="page-desc">
            Master inventaris TI terintegrasi NUP BMN/BMD, generator label QR Code, status garansi, dan peminjaman loaner unit.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canManageLoaner && (
            <button
              className="btn btn-secondary"
              onClick={() => {
                setLoanTicketId(tickets.find((t) => t.status !== 'Closed')?.ticket_id || '');
                setLoanAssetId(assets.find((a) => a.operational_status === 'Active')?.asset_id || '');
                setLoanModal(true);
              }}
            >
              <ArrowLeftRight size={16} /> Pinjamkan Loaner
            </button>
          )}
          {canManageAssets && (
            <button className="btn btn-primary" onClick={() => setAddModal(true)}>
              <Plus size={16} /> Registrasi Aset Baru
            </button>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: 34 }}
              placeholder="Cari Kode SIMPH, NUP BMN, Serial Number, atau Merek/Model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Menampilkan <strong>{filtered.length}</strong> dari {assets.length} aset
          </span>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode SIMPH & NUP BMN</th>
                <th>Perangkat & Serial</th>
                <th>Lokasi & Penanggung Jawab</th>
                <th>Garansi & Nilai</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const highRepairRatio = a.accumulated_repair_cost > a.acquisition_value * 0.5;
                const warrantyActive = a.warranty_expiry >= '2026-12-07';
                return (
                  <tr key={a.asset_id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{a.asset_code}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{a.bmn_number}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{a.brand} {a.model}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {a.category} • SN: {a.serial_number}
                      </div>
                    </td>
                    <td>
                      <div>{a.responsible_user}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.location}</div>
                      {a.loaned_to && (
                        <div style={{ fontSize: 11.5, color: '#1e40af', fontWeight: 600 }}>
                          Dipinjam: {a.loaned_to}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>
                        Garansi: <span className="mono">{a.warranty_expiry}</span>{' '}
                        {warrantyActive && <span className="badge badge-green">Aktif</span>}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        Perolehan: {formatRp(a.acquisition_value)}
                      </div>
                      {highRepairRatio && (
                        <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <AlertTriangle size={12} /> Biaya Perbaikan &gt; 50%
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={a.operational_status} />
                      <div style={{ marginTop: 4 }}><StatusBadge status={a.asset_condition} /></div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setQrAsset(a)} title="Cetak Label QR">
                          <QrCode size={14} /> QR
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => setDetailAsset(a)} title="Riwayat Aset">
                          <Eye size={14} /> Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Peminjaman Loaner Unit (FR-011) */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <h3 className="card-title"><ArrowLeftRight size={16} /> Log Peminjaman Unit Pengganti (Loaner Unit)</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID Pinjam & Tiket</th>
                <th>Unit Loaner</th>
                <th>Peminjam</th>
                <th>Tgl Keluar / Kembali</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loanLogs.map((l) => (
                <tr key={l.loan_id}>
                  <td>
                    <div className="mono" style={{ fontWeight: 700 }}>{l.loan_id}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Tiket: {l.ticket_id}</div>
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>{l.loaner_asset_code}</td>
                  <td>{l.borrower_name}</td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {l.date_out} {l.date_returned ? `→ ${l.date_returned}` : ''}
                  </td>
                  <td><StatusBadge status={l.status === 'Dipinjam' ? 'Loaned Out' : 'Selesai'} /></td>
                  <td>
                    {l.status === 'Dipinjam' && canManageLoaner ? (
                      <button className="btn btn-success btn-sm" onClick={() => returnLoaner(l.loan_id)}>
                        Terima Pengembalian
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{l.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pinjamkan Loaner */}
      {loanModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3 className="card-title">Pinjamkan Unit Pengganti (Loaner)</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setLoanModal(false)}>Tutup</button>
            </div>
            <form onSubmit={handleCheckoutLoaner}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">Tiket Terkait *</label>
                  <select className="form-control" value={loanTicketId} onChange={(e) => setLoanTicketId(e.target.value)} required>
                    {tickets.filter((t) => t.status !== 'Closed').map((t) => (
                      <option key={t.ticket_id} value={t.ticket_id}>{t.ticket_id} — {t.reporter}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Pilih Unit Pengganti (Status Active) *</label>
                  <select className="form-control" value={loanAssetId} onChange={(e) => setLoanAssetId(e.target.value)} required>
                    {assets.filter((a) => a.operational_status === 'Active').map((a) => (
                      <option key={a.asset_id} value={a.asset_id}>{a.asset_code} — {a.brand} {a.model}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setLoanModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Catat Peminjaman</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cetak Label QR (FR-007) */}
      {qrAsset && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h3 className="card-title">Label Identitas Aset QR Code</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setQrAsset(null)}>Tutup</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', justifyContent: 'center' }}>
              <div style={{ border: '2px solid #0f172a', borderRadius: 10, padding: 16, display: 'flex', gap: 14, alignItems: 'center', background: '#fff' }}>
                <QrCodeSvg value={qrAsset.asset_code} size={96} />
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                    MILIK NEGARA • SIMPH TI
                  </div>
                  <div className="mono" style={{ fontSize: 15, fontWeight: 700, margin: '2px 0' }}>{qrAsset.asset_code}</div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{qrAsset.brand} {qrAsset.model}</div>
                  <div className="mono" style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>{qrAsset.bmn_number}</div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => window.print()}>Cetak Label Stiker</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail & Riwayat Siklus Hidup */}
      {detailAsset && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">Riwayat Siklus Hidup — {detailAsset.asset_code}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setDetailAsset(null)}>Tutup</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="grid-2" style={{ fontSize: 13 }}>
                <div><strong>Perangkat:</strong> {detailAsset.brand} {detailAsset.model}</div>
                <div><strong>NUP BMN:</strong> <span className="mono">{detailAsset.bmn_number}</span></div>
                <div><strong>Nilai Perolehan:</strong> {formatRp(detailAsset.acquisition_value)}</div>
                <div><strong>Akumulasi Biaya Perbaikan:</strong> {formatRp(detailAsset.accumulated_repair_cost)}</div>
              </div>

              {detailAsset.accumulated_repair_cost > detailAsset.acquisition_value * 0.5 && (
                <div className="alert alert-danger">
                  <AlertTriangle size={18} />
                  <span>
                    <strong>Rekomendasi Penghapusan BMN (BR-008):</strong> Akumulasi biaya perbaikan telah melampaui
                    50% dari nilai perolehan awal aset.
                  </span>
                </div>
              )}

              <div>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Log Kronologis Aset</div>
                {detailAsset.history.map((h, i) => (
                  <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: 12.5 }}>
                    <span className="mono" style={{ color: 'var(--text-muted)', marginRight: 10 }}>{h.date}</span>
                    <strong>{h.event}</strong> — <span style={{ color: 'var(--text-secondary)' }}>{h.actor}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Aset */}
      {addModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">Registrasi Master Aset Baru</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setAddModal(false)}>Tutup</button>
            </div>
            <form onSubmit={handleAddAsset}>
              <div className="modal-body form-grid">
                <div className="form-group">
                  <label className="form-label">Nomor NUP BMN/BMD *</label>
                  <input className="form-control" required placeholder="3.10.01.02.001 / NUP ..." value={newAsset.bmn_number} onChange={(e) => setNewAsset({ ...newAsset, bmn_number: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Serial Number *</label>
                  <input className="form-control" required value={newAsset.serial_number} onChange={(e) => setNewAsset({ ...newAsset, serial_number: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Kategori</label>
                  <select className="form-control" value={newAsset.category} onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}>
                    <option>Laptop</option><option>PC Desktop</option><option>Printer</option><option>Server</option><option>Perangkat Jaringan</option><option>UPS</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Merek *</label>
                  <input className="form-control" required value={newAsset.brand} onChange={(e) => setNewAsset({ ...newAsset, brand: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Model / Spesifikasi *</label>
                  <input className="form-control" required value={newAsset.model} onChange={(e) => setNewAsset({ ...newAsset, model: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Penanggung Jawab (Custodian) *</label>
                  <input className="form-control" required value={newAsset.responsible_user} onChange={(e) => setNewAsset({ ...newAsset, responsible_user: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setAddModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Aset</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
