import React, { useState } from 'react';
import { ShieldCheck, Lock, User, AlertCircle } from 'lucide-react';
import { useSimph } from '../context/SimphContext';

const QUICK_ACCOUNTS = [
  { id: 'USR-02', label: 'Admin IT', name: 'Budi Santoso' },
  { id: 'USR-01', label: 'Pegawai', name: 'Rina Kusumawati' },
  { id: 'USR-03', label: 'Teknisi IT', name: 'Dimas Prasetyo' },
  { id: 'USR-04', label: 'Kepala Unit IT', name: 'Ir. Hendra Wijaya' },
  { id: 'USR-05', label: 'Pejabat (PPK)', name: 'Drs. Agus Setiawan' },
  { id: 'USR-06', label: 'Pengelola BMN', name: 'Siti Rahmawati' },
  { id: 'USR-07', label: 'Auditor', name: 'Haryanto' },
];

export default function LoginPage() {
  const { login } = useSimph();
  const [identifier, setIdentifier] = useState('USR-02');
  const [password, setPassword] = useState('simph2026');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div style={{ width: '100%', maxWidth: 460 }}>
        <div className="card" style={{ boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.25)' }}>
          <div style={{ padding: '24px 24px 16px', borderBottom: '1px solid var(--border-color)', textAlign: 'center' }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #2563eb, #1e3a8a)',
                color: '#fff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 10,
              }}
            >
              <ShieldCheck size={26} />
            </div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
              SIMPH — Login Sistem
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Sistem Informasi Manajemen Perbaikan Hardware Instansi Pemerintah
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {error && (
              <div className="alert alert-danger" style={{ padding: '8px 12px', fontSize: 12.5 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">ID Pegawai / NIP *</label>
              <div style={{ position: 'relative' }}>
                <User size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
                <input
                  className="form-control mono"
                  style={{ paddingLeft: 32 }}
                  placeholder="Contoh: USR-02 atau NIP"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Kata Sandi *</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }} />
                <input
                  type="password"
                  className="form-control"
                  style={{ paddingLeft: 32 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '10px 14px' }}>
              {submitting ? 'Memverifikasi...' : 'Masuk ke SIMPH'}
            </button>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 12, marginTop: 4 }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 8 }}>
                Akses Cepat Pengujian Peran (Kata sandi bawaan: <span className="mono">simph2026</span>):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className={`btn btn-sm ${identifier === acc.id ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: 11, padding: '3px 8px' }}
                    onClick={() => {
                      setIdentifier(acc.id);
                      setPassword('simph2026');
                    }}
                  >
                    {acc.label} ({acc.id})
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
