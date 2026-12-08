import React, { useState, useMemo, useRef, useEffect } from 'react';
import { QrCode, Upload, CheckCircle, AlertCircle, Send, UserCheck, Search, ChevronDown } from 'lucide-react';
import { useSimph } from '../context/SimphContext';

const QUICK_REGISTER_VALUE = '__QUICK_REGISTER__';

export default function SubmitTicketPage() {
  const { assets, complaintCategories, currentRole, createTicket, uploadFile, notify, setActivePage } = useSimph();

  const activeCategories = useMemo(
    () => complaintCategories.filter((c) => c.active),
    [complaintCategories]
  );

  const loggedInEmployee = currentRole.user;

  const myAssets = useMemo(() => {
    if (!loggedInEmployee) return [];
    return assets.filter((a) => a.responsible_user_id === loggedInEmployee.id);
  }, [assets, loggedInEmployee]);

  const [assetId, setAssetId] = useState(() => {
    const owned = assets.find((a) => a.responsible_user_id === currentRole.user?.id);
    return owned?.asset_id || assets[0]?.asset_id || QUICK_REGISTER_VALUE;
  });
  const [assetSearch, setAssetSearch] = useState('');
  const [assetDropdownOpen, setAssetDropdownOpen] = useState(false);
  const assetComboRef = useRef(null);

  const [quickAssetName, setQuickAssetName] = useState('');
  const [category, setCategory] = useState(activeCategories[0]?.name || '');
  const [priority, setPriority] = useState(activeCategories[0]?.default_priority || 'Medium');
  const [description, setDescription] = useState('');
  const [photoName, setPhotoName] = useState('Belum ada berkas diunggah');
  const [attachmentUrl, setAttachmentUrl] = useState(null);
  const [qrModal, setQrModal] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (assetComboRef.current && !assetComboRef.current.contains(e.target)) {
        setAssetDropdownOpen(false);
        setAssetSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isQuickRegister = assetId === QUICK_REGISTER_VALUE;
  const selectedAsset = !isQuickRegister ? assets.find((a) => a.asset_id === assetId) : null;
  const isWarrantyActive = selectedAsset && selectedAsset.warranty_expiry >= '2026-12-07';

  const selectedAssetDisplay = isQuickRegister
    ? '+ Quick Register (Belum Terdaftar)'
    : selectedAsset
    ? `${selectedAsset.asset_code} — ${selectedAsset.brand} ${selectedAsset.model} (${selectedAsset.location})`
    : '';

  const assetQuery = assetSearch.trim().toLowerCase();
  const matchesAssetQuery = (a) => {
    if (!assetQuery) return true;
    return [a.asset_code, a.brand, a.model, a.location, a.bmn_number]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(assetQuery));
  };

  const filteredMyAssets = useMemo(() => myAssets.filter(matchesAssetQuery), [myAssets, assetQuery]);
  const filteredOtherAssets = useMemo(
    () =>
      assets
        .filter((a) => !myAssets.some((m) => m.asset_id === a.asset_id))
        .filter(matchesAssetQuery),
    [assets, myAssets, assetQuery]
  );

  const handleSelectAsset = (id) => {
    setAssetId(id);
    setAssetSearch('');
    setAssetDropdownOpen(false);
  };

  const handleCategoryChange = (catName) => {
    setCategory(catName);
    const found = activeCategories.find((c) => c.name === catName);
    if (found?.default_priority) setPriority(found.default_priority);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file);
      setPhotoName(res.originalName);
      setAttachmentUrl(res.url);
      notify(`Berkas ${res.originalName} berhasil diunggah.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loggedInEmployee) return;
    if (isQuickRegister && !quickAssetName.trim()) return;
    if (!description.trim()) return;

    const id = await createTicket({
      reporter_id: loggedInEmployee.id,
      reporter: loggedInEmployee.name,
      unit: loggedInEmployee.unit,
      is_quick_register: isQuickRegister,
      asset_id: isQuickRegister ? null : assetId,
      quick_asset_name: quickAssetName,
      category,
      priority,
      description,
      attachment_url: attachmentUrl,
    });
    if (id) {
      setSubmittedInfo({ id, employee: loggedInEmployee });
      setDescription('');
      setQuickAssetName('');
      setAttachmentUrl(null);
      setPhotoName('Belum ada berkas diunggah');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pengajuan Perbaikan Hardware (MOD-03)</h1>
          <p className="page-desc">
            Pegawai dapat mengajukan tiket perbaikan menggunakan <strong>ID Pegawai</strong> atau <strong>NIP</strong> resmi instansi.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => setQrModal(true)}>
          <QrCode size={16} /> Simulasi Scan QR Aset
        </button>
      </div>

      {submittedInfo && (
        <div className="alert alert-success" style={{ marginBottom: 20 }}>
          <CheckCircle size={18} />
          <div style={{ flex: 1 }}>
            <strong>Tiket {submittedInfo.id} berhasil diterbitkan</strong> atas nama{' '}
            <strong>{submittedInfo.employee.name}</strong> (<span className="mono">{submittedInfo.employee.id}</span>).
          </div>
          <button className="btn btn-success btn-sm" onClick={() => setActivePage('tickets')}>
            Pantau Status Tiket
          </button>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Formulir Laporan Kerusakan (FR-013 s.d. FR-016)</h3>
          </div>
          <form className="card-body" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Identitas Pelapor Otomatis dari Akun Login */}
            <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <UserCheck size={15} color="#1e3a8a" /> Pelapor (Otomatis sesuai Akun Login)
              </label>
              <div className="alert alert-info" style={{ padding: '8px 10px', fontSize: 12, margin: 0 }}>
                <CheckCircle size={15} style={{ flexShrink: 0 }} />
                <div>
                  <strong>{loggedInEmployee.name}</strong> (<span className="mono">{loggedInEmployee.id}</span> • NIP.{' '}
                  <span className="mono">{loggedInEmployee.nip}</span>)
                  <div style={{ fontSize: 11.5 }}>
                    {loggedInEmployee.jabatan} — {loggedInEmployee.unit} •{' '}
                    <strong>{myAssets.length} perangkat terdaftar atas nama Anda</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Searchable Dropdown Perangkat + Quick Register */}
            <div className="form-group" ref={assetComboRef} style={{ position: 'relative' }}>
              <label className="form-label">Perangkat / Kode Aset SIMPH *</label>
              <div style={{ position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: 32, paddingRight: 32, cursor: 'text' }}
                  placeholder="Ketik kode aset, merek, model, atau lokasi untuk mencari..."
                  value={assetDropdownOpen ? assetSearch : selectedAssetDisplay}
                  onFocus={() => {
                    setAssetDropdownOpen(true);
                    setAssetSearch('');
                  }}
                  onChange={(e) => {
                    setAssetSearch(e.target.value);
                    if (!assetDropdownOpen) setAssetDropdownOpen(true);
                  }}
                />
                <button
                  type="button"
                  aria-label="Toggle daftar perangkat"
                  onClick={() => {
                    setAssetDropdownOpen((prev) => !prev);
                    setAssetSearch('');
                  }}
                  style={{
                    position: 'absolute',
                    right: 6,
                    top: 6,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 4,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <ChevronDown size={16} />
                </button>
              </div>

              {assetDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 40,
                    marginTop: 4,
                    background: '#fff',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 8,
                    boxShadow: 'var(--shadow-lg)',
                    maxHeight: 260,
                    overflowY: 'auto',
                  }}
                >
                  {filteredMyAssets.length > 0 && (
                    <div>
                      <div style={{ padding: '6px 12px', fontSize: 11, fontWeight: 700, color: 'var(--brand-primary)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                        Perangkat Milik {loggedInEmployee.name}
                      </div>
                      {filteredMyAssets.map((a) => (
                        <button
                          key={a.asset_id}
                          type="button"
                          onClick={() => handleSelectAsset(a.asset_id)}
                          style={{
                            display: 'block',
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 12px',
                            border: 'none',
                            borderBottom: '1px solid var(--border-color)',
                            background: assetId === a.asset_id ? 'var(--brand-light)' : '#fff',
                            fontSize: 13,
                            cursor: 'pointer',
                          }}
                        >
                          <strong>★ <span className="mono">{a.asset_code}</span></strong> — {a.brand} {a.model}{' '}
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({a.location})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredOtherAssets.length > 0 && (
                    <div>
                      <div style={{ padding: '6px 12px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                        Seluruh Perangkat Instansi
                      </div>
                      {filteredOtherAssets.map((a) => (
                        <button
                          key={a.asset_id}
                          type="button"
                          onClick={() => handleSelectAsset(a.asset_id)}
                          style={{
                            display: 'block',
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 12px',
                            border: 'none',
                            borderBottom: '1px solid var(--border-color)',
                            background: assetId === a.asset_id ? 'var(--brand-light)' : '#fff',
                            fontSize: 13,
                            cursor: 'pointer',
                          }}
                        >
                          <strong className="mono">{a.asset_code}</strong> — {a.brand} {a.model}{' '}
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({a.location})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredMyAssets.length === 0 && filteredOtherAssets.length === 0 && (
                    <div style={{ padding: '10px 12px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Perangkat tidak ditemukan. Gunakan Quick Register di bawah jika belum terdaftar.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelectAsset(QUICK_REGISTER_VALUE)}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 12px',
                      border: 'none',
                      background: assetId === QUICK_REGISTER_VALUE ? '#fef3c7' : '#fffbeb',
                      color: '#92400e',
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    + Quick Register (Belum Terdaftar)
                  </button>
                </div>
              )}

              {isWarrantyActive && (
                <div className="alert alert-info" style={{ marginTop: 8, padding: '8px 10px', fontSize: 12 }}>
                  <AlertCircle size={15} />
                  <span>
                    <strong>Info Garansi (FR-010):</strong> Perangkat ini masih dalam masa garansi resmi hingga{' '}
                    <span className="mono">{selectedAsset.warranty_expiry}</span>.
                  </span>
                </div>
              )}
            </div>

            {isQuickRegister && (
              <div className="form-group" style={{ padding: 12, background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
                <label className="form-label">Nama / Deskripsi Perangkat Sementara (Quick Register — FR-014) *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Misal: Printer HP LaserJet di Ruang Arsip Lt. 2"
                  value={quickAssetName}
                  onChange={(e) => setQuickAssetName(e.target.value)}
                  required
                />
                <span style={{ fontSize: 11.5, color: '#92400e' }}>
                  Akan masuk antrean verifikasi Admin IT untuk dipadankan dengan NUP BMN sebelum diagnosis.
                </span>
              </div>
            )}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Kategori Keluhan *</label>
                <select className="form-control" value={category} onChange={(e) => handleCategoryChange(e.target.value)}>
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Tingkat Dampak Operasional (Usulan)</label>
                <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Critical">Critical (Layanan Publik / Kantor Lumpuh)</option>
                  <option value="High">High (Mengganggu Loket / 1 Unit Kerja)</option>
                  <option value="Medium">Medium (Menghambat Individu, Ada Alternatif)</option>
                  <option value="Low">Low (Gangguan Minor / Aksesori)</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Kronologi & Gejala Kerusakan *</label>
              <textarea
                rows={4}
                className="form-control"
                placeholder="Jelaskan gejala kerusakan, kapan mulai terjadi, dan pesan error yang muncul..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Unggah Foto/Video Bukti (Maks. 10 MB)</label>
              <div
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 8,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                  <Upload size={16} color="#2563eb" />
                  <span className="mono">{photoName}</span>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4"
                  style={{ fontSize: 12, maxWidth: 200 }}
                  onChange={handleFileChange}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="submit" className="btn btn-primary" disabled={!loggedInEmployee}>
                <Send size={15} /> Ajukan Tiket dengan ID {loggedInEmployee?.id || ''}
              </button>
            </div>
          </form>
        </div>

        {/* Panduan & Informasi SLA */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Panduan Pelaporan & Target SLA</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <div>
                <strong>Ketentuan Layanan Resmi:</strong> Seluruh permintaan perbaikan wajib memiliki nomor tiket
                SIMPH atas ID Pegawai yang sah. Laporan informal melalui WhatsApp/telepon tidak tercatat dalam perhitungan SLA.
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Matriks Target SLA Instansi (Bab 5.3)</div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Prioritas</th>
                    <th>Target Selesai</th>
                    <th>Kriteria</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong style={{ color: '#991b1b' }}>Critical</strong></td>
                    <td className="mono">4 Jam</td>
                    <td>Server utama / Core Switch lumpuh</td>
                  </tr>
                  <tr>
                    <td><strong style={{ color: '#991b1b' }}>High</strong></td>
                    <td className="mono">1 x 24 Jam</td>
                    <td>Komputer loket / Printer massal</td>
                  </tr>
                  <tr>
                    <td><strong style={{ color: '#854d0e' }}>Medium</strong></td>
                    <td className="mono">3 x 24 Jam</td>
                    <td>Laptop/PC staf (ada alternatif)</td>
                  </tr>
                  <tr>
                    <td><strong>Low</strong></td>
                    <td className="mono">5 x 24 Jam</td>
                    <td>Mouse/Keyboard/Konfigurasi ringan</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Simulasi Scan QR */}
      {qrModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 className="card-title"><QrCode size={18} /> Simulasi Pemindaian QR Label Aset</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setQrModal(false)}>Tutup</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Pilih salah satu label QR perangkat di bawah ini untuk mensimulasikan hasil pemindaian kamera ponsel:
              </p>
              {assets.slice(0, 4).map((a) => (
                <button
                  key={a.asset_id}
                  type="button"
                  className="btn btn-secondary"
                  style={{ justifyContent: 'space-between', padding: '10px 12px' }}
                  onClick={() => {
                    setAssetId(a.asset_id);
                    setQrModal(false);
                  }}
                >
                  <span>
                    <strong className="mono">{a.asset_code}</strong> — {a.brand} {a.model}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--brand-accent)' }}>Pilih</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
