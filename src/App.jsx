import React from 'react';
import { SimphProvider, useSimph } from './context/SimphContext';
import { canAccessPage } from './utils/rbac';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SubmitTicketPage from './pages/SubmitTicketPage';
import TicketsPage from './pages/TicketsPage';
import DiagnosisPage from './pages/DiagnosisPage';
import WorkOrdersPage from './pages/WorkOrdersPage';
import AssetsPage from './pages/AssetsPage';
import SparePartsPage from './pages/SparePartsPage';
import VendorLogisticsPage from './pages/VendorLogisticsPage';
import MaintenancePage from './pages/MaintenancePage';
import ReportsPage from './pages/ReportsPage';
import AdminAuditPage from './pages/AdminAuditPage';

function PageRouter() {
  const { activePage, setActivePage, authUser, loadingAuth } = useSimph();

  if (loadingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>
        Memuat SIMPH...
      </div>
    );
  }

  if (!authUser) {
    return <LoginPage />;
  }

  if (!canAccessPage(authUser.role_id, activePage)) {
    return (
      <Layout>
        <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 28 }}>
          <h2 style={{ margin: '0 0 8px', color: '#991b1b' }}>403 — Akses Ditolak</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
            Peran Anda (<strong>{authUser.role_id}</strong>) tidak memiliki hak akses ke modul ini.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => setActivePage(authUser.role_id === 'pegawai' ? 'tickets' : 'dashboard')}
          >
            {authUser.role_id === 'pegawai' ? 'Kembali ke Tiket Saya' : 'Kembali ke Dashboard'}
          </button>
        </div>
      </Layout>
    );
  }

  let page = <DashboardPage />;
  switch (activePage) {
    case 'dashboard':
      page = <DashboardPage />;
      break;
    case 'submit':
      page = <SubmitTicketPage />;
      break;
    case 'tickets':
      page = <TicketsPage />;
      break;
    case 'diagnosis':
      page = <DiagnosisPage />;
      break;
    case 'work_orders':
      page = <WorkOrdersPage />;
      break;
    case 'assets':
      page = <AssetsPage />;
      break;
    case 'spare_parts':
      page = <SparePartsPage />;
      break;
    case 'vendor':
      page = <VendorLogisticsPage />;
      break;
    case 'maintenance':
      page = <MaintenancePage />;
      break;
    case 'reports':
      page = <ReportsPage />;
      break;
    case 'admin':
      page = <AdminAuditPage />;
      break;
    default:
      page = <DashboardPage />;
  }

  return <Layout>{page}</Layout>;
}

export default function App() {
  return (
    <SimphProvider>
      <PageRouter />
    </SimphProvider>
  );
}
