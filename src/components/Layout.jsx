import React, { useState } from 'react';
import {
  LayoutDashboard,
  HardDrive,
  PlusCircle,
  Ticket,
  Stethoscope,
  Wrench,
  Package,
  Truck,
  CalendarClock,
  BarChart3,
  ShieldCheck,
  Menu,
  X,
  UserCheck,
  Bell,
  LogOut,
} from 'lucide-react';
import { useSimph, APPROVAL_LIMIT_1 } from '../context/SimphContext';
import { canAccessPage } from '../utils/rbac';

export default function Layout({ children }) {
  const { currentRole, logout, activePage, setActivePage, tickets, diagnoses, workOrders, spareParts, toasts } = useSimph();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pendingVerifyCount = tickets.filter((t) => t.status === 'Menunggu Verifikasi').length;
  const diagQueueCount = tickets.filter((t) => t.status === 'Diagnosis').length;
  const pendingApprovalBatas1 = diagnoses.filter(
    (d) => d.approval_status.startsWith('Menunggu') && d.estimated_cost <= APPROVAL_LIMIT_1
  ).length;
  const pendingApprovalBatas2 = diagnoses.filter(
    (d) => d.approval_status.startsWith('Menunggu') && d.estimated_cost > APPROVAL_LIMIT_1
  ).length;
  const activeWoCount = workOrders.filter((w) => w.status !== 'Closed').length;
  const lowStockCount = spareParts.filter((p) => p.stock <= p.min_stock).length;

  const diagnosisLabel =
    currentRole.id === 'teknisi'
      ? 'Pemeriksaan & Diagnosis'
      : currentRole.id === 'kepala_it'
      ? 'Persetujuan Biaya (Batas I)'
      : currentRole.id === 'pejabat'
      ? 'Persetujuan Biaya (Batas II)'
      : 'Diagnosis & Approval';

  const diagnosisBadge =
    currentRole.id === 'teknisi'
      ? diagQueueCount || null
      : currentRole.id === 'kepala_it'
      ? pendingApprovalBatas1 || null
      : currentRole.id === 'pejabat'
      ? pendingApprovalBatas2 || null
      : null;

  const ticketsLabel = currentRole.id === 'pegawai' ? 'Tiket Saya' : 'Manajemen Tiket';
  const ticketsBadge = currentRole.id === 'admin_it' ? pendingVerifyCount || null : null;

  const rawNavItems = [
    { section: 'Utama' },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'submit', label: 'Pengajuan Perbaikan', icon: PlusCircle },
    { id: 'tickets', label: ticketsLabel, icon: Ticket, badge: ticketsBadge },
    { section: 'Operasional Teknis' },
    { id: 'diagnosis', label: diagnosisLabel, icon: Stethoscope, badge: diagnosisBadge },
    { id: 'work_orders', label: 'Work Order & QC', icon: Wrench, badge: activeWoCount || null },
    { id: 'assets', label: 'Manajemen Aset', icon: HardDrive },
    { id: 'spare_parts', label: 'Manajemen Spare Part', icon: Package, badge: lowStockCount || null },
    { id: 'vendor', label: 'Logistik Vendor', icon: Truck },
    { section: 'Tata Kelola & Analitik' },
    { id: 'maintenance', label: 'Preventive Maintenance', icon: CalendarClock },
    { id: 'reports', label: 'Reporting & Analytics', icon: BarChart3 },
    { id: 'admin', label: 'Administrasi & Audit', icon: ShieldCheck },
  ];

  // Filter menu sesuai RBAC role aktif & sembunyikan header section jika kosong
  const navItems = rawNavItems.filter((item, idx) => {
    if (!item.section) return canAccessPage(currentRole.id, item.id);
    // Cek apakah ada item non-section setelah header ini sebelum header berikutnya
    for (let i = idx + 1; i < rawNavItems.length; i++) {
      if (rawNavItems[i].section) return false;
      if (canAccessPage(currentRole.id, rawNavItems[i].id)) return true;
    }
    return false;
  });

  const handleNav = (id) => {
    setActivePage(id);
    setSidebarOpen(false);
  };

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 35 }}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">S</div>
          <div style={{ flex: 1 }}>
            <div className="sidebar-title">SIMPH v1.0</div>
            <div className="sidebar-subtitle">Tata Kelola Perbaikan TI</div>
          </div>
          <button
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) => {
            if (item.section) {
              return (
                <div key={idx} className="nav-section-label">
                  {item.section}
                </div>
              );
            }
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: 11.5, color: '#94a3b8' }}>
          <div style={{ fontWeight: 600, color: '#e2e8f0', marginBottom: 2 }}>{currentRole.user.name}</div>
          <div>{currentRole.user.jabatan}</div>
          <div className="mono" style={{ fontSize: 10.5, marginTop: 2 }}>NIP. {currentRole.user.nip}</div>
        </div>
      </aside>

      <div className="main-area">
        {window.self === window.top ? (
          <header className="topbar">
            <div className="topbar-left">
              <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
                <Menu size={18} />
              </button>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--brand-primary)' }}>
                  Sistem Informasi Manajemen Perbaikan Hardware
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  Produksi v1.0 • Instansi Pemerintah
                </div>
              </div>
            </div>

            <div className="topbar-right">
              <div className="role-switcher" title={currentRole.desc}>
                <UserCheck size={15} color="#1e3a8a" />
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--brand-primary)' }}>
                  {currentRole.user.name}
                </span>
                <span className="badge badge-blue">{currentRole.name}</span>
              </div>

              {currentRole.id === 'admin_it' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActivePage('tickets')}
                  title="Antrean Tiket Masuk"
                >
                  <Bell size={15} />
                  <span>{pendingVerifyCount} Perlu Verifikasi</span>
                </button>
              )}
              {currentRole.id === 'teknisi' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActivePage('diagnosis')}
                  title="Antrean Diagnosis"
                >
                  <Bell size={15} />
                  <span>{diagQueueCount} Antrean Diagnosis</span>
                </button>
              )}
              {currentRole.id === 'kepala_it' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActivePage('diagnosis')}
                  title="Persetujuan Biaya Batas I"
                >
                  <Bell size={15} />
                  <span>{pendingApprovalBatas1} Perlu Approval Batas I</span>
                </button>
              )}
              {currentRole.id === 'pejabat' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActivePage('diagnosis')}
                  title="Persetujuan Biaya Batas II"
                >
                  <Bell size={15} />
                  <span>{pendingApprovalBatas2} Perlu Approval Batas II</span>
                </button>
              )}

              <button className="btn btn-danger btn-sm" onClick={logout} title="Keluar dari SIMPH">
                <LogOut size={14} /> Keluar
              </button>
            </div>
          </header>
        ) : (
          <div style={{ height: 61, flexShrink: 0 }} />
        )}

        <main className="page-content">{children}</main>
      </div>

      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
