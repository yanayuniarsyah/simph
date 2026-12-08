import React from 'react';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge } from '../utils/format';

export default function MaintenancePage() {
  const { maintenance, currentRole, completeMaintenance } = useSimph();
  const canComplete = ['teknisi', 'admin_it'].includes(currentRole.id);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pemeliharaan Preventif / Preventive Maintenance (MOD-09)</h1>
          <p className="page-desc">
            Penjadwalan pemeliharaan berkala (bulanan/triwulanan), checklist rutin, dan pencatatan riwayat ke profil aset.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><CalendarClock size={17} /> Jadwal Pemeliharaan Berkala</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Kegiatan Pemeliharaan</th>
                <th>Kategori & Lokasi</th>
                <th>Frekuensi & Jadwal</th>
                <th>Teknisi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {maintenance.map((m) => (
                <tr key={m.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{m.id}</td>
                  <td style={{ fontWeight: 600 }}>{m.title}</td>
                  <td>{m.category} • {m.location}</td>
                  <td>
                    <span>{m.frequency}</span> (<span className="mono">{m.schedule}</span>)
                  </td>
                  <td>{m.technician}</td>
                  <td><StatusBadge status={m.status} /></td>
                  <td>
                    {m.status !== 'Selesai' && canComplete ? (
                      <button className="btn btn-success btn-sm" onClick={() => completeMaintenance(m.id)}>
                        <CheckCircle2 size={14} /> Tandai Selesai
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {m.status === 'Selesai' ? 'Tercatat' : 'Read-Only'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
