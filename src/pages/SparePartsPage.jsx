import React, { useState } from 'react';
import { Package, AlertTriangle, PlusCircle } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge, formatRp } from '../utils/format';

export default function SparePartsPage() {
  const { spareParts, sparePartTx, currentRole, addSparePartStock } = useSimph();
  const isAdmin = currentRole.id === 'admin_it';
  const [selectedPart, setSelectedPart] = useState(spareParts[0]?.part_id || '');
  const [qty, setQty] = useState(5);
  const [ref, setRef] = useState('PO-2026-125 (Pengadaan Rutin)');

  const handleStockIn = (e) => {
    e.preventDefault();
    addSparePartStock(selectedPart, Number(qty) || 1, ref);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manajemen Spare Part & Stok Gudang TI (MOD-07)</h1>
          <p className="page-desc">
            Master suku cadang, peringatan stok minimum otomatis (FR-036), dan kartu mutasi masuk/keluar terhubung ke Work Order.
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Package size={17} /> Daftar Stok Suku Cadang</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode & Nama Komponen</th>
                  <th>Stok</th>
                  <th>Min</th>
                  <th>Harga Satuan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {spareParts.map((sp) => {
                  const isLow = sp.stock <= sp.min_stock;
                  return (
                    <tr key={sp.part_id}>
                      <td>
                        <div className="mono" style={{ fontWeight: 700 }}>{sp.code}</div>
                        <div style={{ fontWeight: 500 }}>{sp.name}</div>
                      </td>
                      <td className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
                        {sp.stock} {sp.unit}
                      </td>
                      <td className="mono">{sp.min_stock}</td>
                      <td className="mono">{formatRp(sp.price)}</td>
                      <td>
                        {isLow ? (
                          <span className="badge badge-red">
                            <AlertTriangle size={12} /> Stok Minimum
                          </span>
                        ) : (
                          <StatusBadge status="Baik" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Form Stok Masuk & Mutasi */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {isAdmin && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title"><PlusCircle size={17} /> Catat Stok Masuk (Pengadaan / Retur)</h3>
              </div>
              <form className="card-body" onSubmit={handleStockIn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Pilih Suku Cadang</label>
                  <select className="form-control" value={selectedPart} onChange={(e) => setSelectedPart(e.target.value)}>
                    {spareParts.map((sp) => (
                      <option key={sp.part_id} value={sp.part_id}>{sp.code} — {sp.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Jumlah Masuk</label>
                    <input type="number" min={1} className="form-control" value={qty} onChange={(e) => setQty(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Referensi PO / Dokumen</label>
                    <input className="form-control" value={ref} onChange={(e) => setRef(e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>
                  Tambah Stok Gudang
                </button>
              </form>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Jurnal Mutasi Stok Terkini</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Komponen</th>
                    <th>Tipe</th>
                    <th>Qty</th>
                    <th>Referensi</th>
                  </tr>
                </thead>
                <tbody>
                  {sparePartTx.map((tx) => (
                    <tr key={tx.tx_id}>
                      <td className="mono" style={{ fontSize: 11.5 }}>{tx.date}</td>
                      <td>{tx.part_name}</td>
                      <td>
                        <span className={`badge ${tx.type === 'Masuk' ? 'badge-green' : 'badge-yellow'}`}>{tx.type}</span>
                      </td>
                      <td className="mono" style={{ fontWeight: 700 }}>{tx.type === 'Masuk' ? `+${tx.qty}` : `-${tx.qty}`}</td>
                      <td className="mono" style={{ fontSize: 12 }}>{tx.ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
