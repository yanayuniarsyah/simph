import React from 'react';
import { BarChart3, Download, AlertTriangle } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { StatusBadge, formatRp } from '../utils/format';

export default function ReportsPage() {
  const { assets, tickets, downloadExcelReport } = useSimph();

  const closedCount = tickets.filter((t) => t.status === 'Closed').length;
  const breachedCount = tickets.filter((t) => t.sla_breached).length;
  const slaCompliance = tickets.length ? Math.round(((tickets.length - breachedCount) / tickets.length) * 100) : 100;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reporting & Analitik Layanan (MOD-10)</h1>
          <p className="page-desc">
            Indikator KPI layanan (Bab XII), kepatuhan SLA, dan evaluasi rasio biaya perbaikan vs. nilai perolehan BMN.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" onClick={downloadExcelReport}>
            <Download size={15} /> Export Excel (.xlsx)
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Download size={15} /> Cetak / PDF
          </button>
        </div>
      </div>

      {/* KPI Cards (Bab XII) */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">MTTRsp (Rata-rata Respons)</div>
            <div className="kpi-value">1.4 Jam</div>
            <div className="kpi-sub">Target instansi: &le; 2 Jam</div>
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">MTTR (Rata-rata Perbaikan)</div>
            <div className="kpi-value">18.5 Jam</div>
            <div className="kpi-sub">Dari verifikasi hingga lulus QC</div>
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">First Time Fix Rate (FTFR)</div>
            <div className="kpi-value">88%</div>
            <div className="kpi-sub">Selesai pada penanganan pertama</div>
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">SLA Compliance Rate</div>
            <div className="kpi-value">{slaCompliance}%</div>
            <div className="kpi-sub">{closedCount} tiket selesai penuh</div>
          </div>
        </div>
      </div>

      {/* Analisis Kelayakan Ekonomis Aset BMN (FR-047 & BR-008) */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><BarChart3 size={17} /> Analisis Repair-to-Value Ratio & Rekomendasi Penghapusan BMN</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode SIMPH & NUP BMN</th>
                <th>Perangkat</th>
                <th>Nilai Perolehan</th>
                <th>Akumulasi Biaya Perbaikan</th>
                <th>Rasio Biaya</th>
                <th>Rekomendasi Sistem</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => {
                const ratio = a.acquisition_value ? Math.round((a.accumulated_repair_cost / a.acquisition_value) * 100) : 0;
                const recommendDisposal = ratio > 50;
                return (
                  <tr key={a.asset_id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{a.asset_code}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{a.bmn_number}</div>
                    </td>
                    <td>{a.brand} {a.model}</td>
                    <td className="mono">{formatRp(a.acquisition_value)}</td>
                    <td className="mono">{formatRp(a.accumulated_repair_cost)}</td>
                    <td>
                      <strong className="mono" style={{ color: recommendDisposal ? '#dc2626' : 'inherit' }}>
                        {ratio}%
                      </strong>
                    </td>
                    <td>
                      {recommendDisposal ? (
                        <span className="badge badge-red">
                          <AlertTriangle size={12} /> Rekomendasi Penghapusan BMN (&gt;50%)
                        </span>
                      ) : (
                        <StatusBadge status="Layak Operasional" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
