import React, { useState } from 'react';
import { ShieldCheck, Lock, Sliders, Users, Tag, Plus, Edit2, Trash2 } from 'lucide-react';
import { useSimph } from '../context/SimphContext';
import { RBAC_MATRIX, GOVERNANCE_PARAMS, ROLES } from '../data/mockData';
import { StatusBadge, PriorityBadge } from '../utils/format';

export default function AdminAuditPage() {
  const {
    auditLogs,
    users,
    saveUser,
    complaintCategories,
    saveComplaintCategory,
    deleteComplaintCategory,
    currentRole,
  } = useSimph();

  const isAdmin = ['admin_it', 'kepala_it'].includes(currentRole.id);
  const [tab, setTab] = useState(isAdmin ? 'users' : 'audit'); // users | categories | audit | rbac | params

  // Modal state for User Management
  const [userModal, setUserModal] = useState(null);
  const [userForm, setUserForm] = useState({
    user_id: '',
    nip: '',
    name: '',
    unit: '',
    jabatan: '',
    role_id: 'pegawai',
    status: 'Aktif',
  });

  // Modal state for Complaint Categories
  const [catModal, setCatModal] = useState(null);
  const [catForm, setCatForm] = useState({ id: null, name: '', default_priority: 'Medium', active: true });

  const openAddUser = () => {
    setUserForm({
      user_id: `USR-${String(users.length + 1).padStart(2, '0')}`,
      nip: '',
      name: '',
      unit: 'Bagian Umum',
      jabatan: 'Staf Pelaksana',
      role_id: 'pegawai',
      status: 'Aktif',
    });
    setUserModal('create');
  };

  const openEditUser = (u) => {
    setUserForm({ ...u });
    setUserModal('edit');
  };

  const handleSaveUser = (e) => {
    e.preventDefault();
    if (!userForm.name.trim() || !userForm.nip.trim()) return;
    saveUser(userForm);
    setUserModal(null);
  };

  const openAddCat = () => {
    setCatForm({ id: null, name: '', default_priority: 'Medium', active: true });
    setCatModal('create');
  };

  const openEditCat = (c) => {
    setCatForm({ ...c });
    setCatModal('edit');
  };

  const handleSaveCat = (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    saveComplaintCategory(catForm);
    setCatModal(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administrasi Sistem, User & Master Data (MOD-11)</h1>
          <p className="page-desc">
            Manajemen User, Master Kategori Keluhan, Matriks RBAC, Parameter Tata Kelola, dan Audit Trail Immutable.
          </p>
        </div>
      </div>

      <div className="tabs">
        {isAdmin && (
          <>
            <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
              Manajemen User ({users.length})
            </button>
            <button className={`tab-btn ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>
              Master Kategori Keluhan ({complaintCategories.length})
            </button>
          </>
        )}
        <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
          Audit Trail Immutable ({auditLogs.length})
        </button>
        <button className={`tab-btn ${tab === 'rbac' ? 'active' : ''}`} onClick={() => setTab('rbac')}>
          Matriks RBAC
        </button>
        <button className={`tab-btn ${tab === 'params' ? 'active' : ''}`} onClick={() => setTab('params')}>
          Parameter Bab XIV
        </button>
      </div>

      {/* TAB 1: MANAJEMEN USER */}
      {tab === 'users' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Users size={16} /> Daftar Pengguna & Pegawai Internal</h3>
            <button
              className="btn btn-primary btn-sm"
              disabled={!isAdmin}
              title={!isAdmin ? 'Hanya Admin IT / Kepala Unit IT yang dapat menambah user' : ''}
              onClick={openAddUser}
            >
              <Plus size={14} /> Tambah User
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID & NIP</th>
                  <th>Nama & Jabatan</th>
                  <th>Unit Kerja</th>
                  <th>Peran (Role)</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const roleObj = ROLES.find((r) => r.id === u.role_id);
                  return (
                    <tr key={u.user_id}>
                      <td>
                        <div className="mono" style={{ fontWeight: 700 }}>{u.user_id}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.nip}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{u.jabatan}</div>
                      </td>
                      <td>{u.unit}</td>
                      <td><span className="badge badge-blue">{roleObj?.name || u.role_id}</span></td>
                      <td><StatusBadge status={u.status === 'Aktif' ? 'Active' : 'Nonaktif'} /></td>
                      <td>
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={!isAdmin}
                          onClick={() => openEditUser(u)}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MASTER KATEGORI KELUHAN */}
      {tab === 'categories' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Tag size={16} /> Master Kategori Keluhan</h3>
            <button
              className="btn btn-primary btn-sm"
              disabled={!isAdmin}
              title={!isAdmin ? 'Hanya Admin IT / Kepala Unit IT yang dapat mengubah master kategori' : ''}
              onClick={openAddCat}
            >
              <Plus size={14} /> Tambah Kategori
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Kategori Keluhan</th>
                  <th>Prioritas Bawaan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {complaintCategories.map((c) => (
                  <tr key={c.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>{c.id}</td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td><PriorityBadge priority={c.default_priority} /></td>
                    <td><StatusBadge status={c.active ? 'Active' : 'Nonaktif'} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={!isAdmin}
                          onClick={() => openEditCat(c)}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={!isAdmin}
                          onClick={() => deleteComplaintCategory(c.id)}
                        >
                          <Trash2 size={13} /> Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT TRAIL */}
      {tab === 'audit' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Lock size={16} /> Log Aktivitas Sistem (Append-Only)</h3>
            <span className="badge badge-gray">Tidak dapat diubah/dihapus</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID & Waktu</th>
                  <th>Aktor & Peran</th>
                  <th>Modul</th>
                  <th>Aksi</th>
                  <th>Detail Transaksi</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{log.id}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{log.timestamp}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.actor}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{log.role}</div>
                    </td>
                    <td>{log.module}</td>
                    <td><span className="badge badge-blue mono">{log.action}</span></td>
                    <td style={{ fontSize: 12.5 }}>{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RBAC */}
      {tab === 'rbac' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><ShieldCheck size={16} /> Matriks Hak Akses Peran (Bab 3.1)</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Modul / Fitur</th>
                  <th>Pegawai</th>
                  <th>Admin IT</th>
                  <th>Teknisi</th>
                  <th>Kepala Unit IT</th>
                  <th>Pejabat Berwenang</th>
                  <th>Pengelola BMN</th>
                  <th>Auditor</th>
                </tr>
              </thead>
              <tbody>
                {RBAC_MATRIX.map((row) => (
                  <tr key={row.modul}>
                    <td style={{ fontWeight: 600 }}>{row.modul}</td>
                    <td>{row.pegawai}</td>
                    <td>{row.admin_it}</td>
                    <td>{row.teknisi}</td>
                    <td>{row.kepala_it}</td>
                    <td>{row.pejabat}</td>
                    <td>{row.bmn}</td>
                    <td>{row.auditor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PARAMETER */}
      {tab === 'params' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Sliders size={16} /> Parameter Keputusan & Tata Kelola Instansi (Bab XIV)</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Parameter Tata Kelola</th>
                  <th>Nilai Konfigurasi Aktif</th>
                </tr>
              </thead>
              <tbody>
                {GOVERNANCE_PARAMS.map((p) => (
                  <tr key={p.key}>
                    <td style={{ fontWeight: 600, width: 280 }}>{p.key}</td>
                    <td>{p.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit User */}
      {userModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="card-title">{userModal === 'create' ? 'Tambah User Baru' : `Edit User ${userForm.user_id}`}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setUserModal(null)}>Tutup</button>
            </div>
            <form onSubmit={handleSaveUser}>
              <div className="modal-body form-grid">
                <div className="form-group">
                  <label className="form-label">ID User *</label>
                  <input className="form-control mono" required disabled={userModal === 'edit'} value={userForm.user_id} onChange={(e) => setUserForm({ ...userForm, user_id: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">NIP *</label>
                  <input className="form-control mono" required value={userForm.nip} onChange={(e) => setUserForm({ ...userForm, nip: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label className="form-label">Nama Lengkap & Gelar *</label>
                  <input className="form-control" required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit Kerja *</label>
                  <input className="form-control" required value={userForm.unit} onChange={(e) => setUserForm({ ...userForm, unit: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Jabatan *</label>
                  <input className="form-control" required value={userForm.jabatan} onChange={(e) => setUserForm({ ...userForm, jabatan: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Peran (Role)</label>
                  <select className="form-control" value={userForm.role_id} onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })}>
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Status Akun</label>
                  <select className="form-control" value={userForm.status} onChange={(e) => setUserForm({ ...userForm, status: e.target.value })}>
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setUserModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan User</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kategori Keluhan */}
      {catModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3 className="card-title">{catModal === 'create' ? 'Tambah Kategori Keluhan' : `Edit Kategori ${catForm.id}`}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setCatModal(null)}>Tutup</button>
            </div>
            <form onSubmit={handleSaveCat}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">Nama Kategori Keluhan *</label>
                  <input className="form-control" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Prioritas Bawaan</label>
                  <select className="form-control" value={catForm.default_priority} onChange={(e) => setCatForm({ ...catForm, default_priority: e.target.value })}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={catForm.active} onChange={(e) => setCatForm({ ...catForm, active: e.target.checked })} />
                  <span>Kategori Aktif (tampil di formulir pengajuan pegawai)</span>
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setCatModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Kategori</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
