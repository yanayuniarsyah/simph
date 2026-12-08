import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ROLES } from '../data/mockData';
import { canAccessPage } from '../utils/rbac';

const SimphContext = createContext(null);

export const APPROVAL_LIMIT_1 = 2500000;
const TOKEN_KEY = 'simph_jwt_token';

export function SimphProvider({ children }) {
  const [token, setToken] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const ssoToken = params.get('sso_token');
    if (ssoToken) {
      localStorage.setItem(TOKEN_KEY, ssoToken);
      window.history.replaceState({}, '', window.location.pathname);
      return ssoToken;
    }
    return localStorage.getItem(TOKEN_KEY);
  });
  const [authUser, setAuthUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [activePage, setActivePage] = useState('dashboard');

  const [users, setUsers] = useState([]);
  const [complaintCategories, setComplaintCategories] = useState([]);
  const [assets, setAssets] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [diagnoses, setDiagnoses] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [sparePartTx, setSparePartTx] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [vendorLogs, setVendorLogs] = useState([]);
  const [loanLogs, setLoanLogs] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [chatter, setChatter] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [toasts, setToasts] = useState([]);

  const notify = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const apiFetch = useCallback(
    async (url, options = {}) => {
      const headers = { ...(options.headers || {}) };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setAuthUser(null);
        throw new Error('Sesi berakhir. Silakan login kembali.');
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request gagal (${res.status})`);
      }
      return res.json();
    },
    [token]
  );

  const loadBootstrap = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch('/api/bootstrap');
    setUsers(data.users || []);
    setComplaintCategories(data.complaintCategories || []);
    setAssets(data.assets || []);
    setTickets(data.tickets || []);
    setDiagnoses(data.diagnoses || []);
    setWorkOrders(data.workOrders || []);
    setSpareParts(data.spareParts || []);
    setSparePartTx(data.sparePartTx || []);
    setVendors(data.vendors || []);
    setVendorLogs(data.vendorLogs || []);
    setLoanLogs(data.loanLogs || []);
    setMaintenance(data.maintenance || []);
    setAuditLogs(data.auditLogs || []);
    setChatter(data.chatter || []);
    setTechnicians(data.technicians || []);
  }, [token, apiFetch]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!token) {
        setLoadingAuth(false);
        return;
      }
      try {
        const me = await apiFetch('/api/auth/me');
        if (active) {
          setAuthUser(me.user);
          if (!canAccessPage(me.user.role_id, activePage)) {
            setActivePage(me.user.role_id === 'pegawai' ? 'tickets' : 'dashboard');
          }
          await loadBootstrap();
        }
      } catch {
        // handled in apiFetch
      } finally {
        if (active) setLoadingAuth(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [token, apiFetch, loadBootstrap]);

  const login = async (identifier, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login gagal');
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setAuthUser(data.user);
    if (!canAccessPage(data.user.role_id, activePage)) {
      setActivePage(data.user.role_id === 'pegawai' ? 'tickets' : 'dashboard');
    }
    setActivePage('dashboard');
    notify(`Selamat datang, ${data.user.name}`, 'success');
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setAuthUser(null);
    notify('Anda telah keluar dari sistem.', 'info');
  };

  const roleMeta = ROLES.find((r) => r.id === authUser?.role_id) || ROLES[0];
  const currentRole = authUser
    ? {
        id: authUser.role_id,
        name: roleMeta.name,
        desc: roleMeta.desc,
        user: {
          id: authUser.user_id,
          name: authUser.name,
          nip: authUser.nip,
          unit: authUser.unit,
          jabatan: authUser.jabatan,
        },
      }
    : roleMeta;

  // Actions connected to REST API
  const uploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch('/api/upload', { method: 'POST', body: formData });
  };

  const createTicket = async (payload) => {
    try {
      const res = await apiFetch('/api/tickets', { method: 'POST', body: JSON.stringify(payload) });
      await loadBootstrap();
      notify(`Tiket ${res.ticket_id} berhasil diterbitkan!`, 'success');
      return res.ticket_id;
    } catch (err) {
      notify(err.message, 'danger');
      return null;
    }
  };

  const verifyTicket = async (ticket_id, payload) => {
    try {
      await apiFetch(`/api/tickets/${ticket_id}/verify`, { method: 'POST', body: JSON.stringify(payload) });
      await loadBootstrap();
      notify(`Tiket ${ticket_id} berhasil diproses.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const reopenTicket = async (ticket_id, reason) => {
    try {
      const res = await apiFetch(`/api/tickets/${ticket_id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      await loadBootstrap();
      notify(`Tiket referensi baru ${res.ticket_id} diterbitkan.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const submitDiagnosis = async (payload) => {
    try {
      await apiFetch('/api/diagnoses', { method: 'POST', body: JSON.stringify(payload) });
      await loadBootstrap();
      notify('Hasil diagnosis berhasil disimpan ke database.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const processApproval = async (diag_id, approved, note = '') => {
    try {
      await apiFetch(`/api/diagnoses/${diag_id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approved, note }),
      });
      await loadBootstrap();
      notify(approved ? 'Estimasi biaya disetujui!' : 'Estimasi biaya dikembalikan ke teknisi.', approved ? 'success' : 'warning');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const consumeSparePart = async (wo_id, part_id, qty) => {
    try {
      await apiFetch(`/api/work-orders/${wo_id}/consume-part`, {
        method: 'POST',
        body: JSON.stringify({ part_id, qty }),
      });
      await loadBootstrap();
      notify('Pemakaian suku cadang dicatat & stok gudang otomatis berkurang.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const submitQC = async (wo_id, qc_checklist, actions_log) => {
    try {
      const res = await apiFetch(`/api/work-orders/${wo_id}/qc`, {
        method: 'POST',
        body: JSON.stringify({ qc_checklist, actions_log }),
      });
      await loadBootstrap();
      notify(`Quality Control Lulus! ${res.bast_number} siap diserahkan.`, 'success');
      return true;
    } catch (err) {
      notify(err.message, 'danger');
      return false;
    }
  };

  const confirmHandover = async (wo_id) => {
    try {
      await apiFetch(`/api/work-orders/${wo_id}/handover`, { method: 'POST' });
      await loadBootstrap();
      notify('Serah terima dikonfirmasi. Tiket ditutup (Closed).', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const createAsset = async (assetData) => {
    try {
      const res = await apiFetch('/api/assets', { method: 'POST', body: JSON.stringify(assetData) });
      await loadBootstrap();
      notify(`Aset ${res.asset_code} berhasil didaftarkan!`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const checkoutLoaner = async (ticket_id, loaner_asset_id) => {
    try {
      await apiFetch('/api/loans/checkout', {
        method: 'POST',
        body: JSON.stringify({ ticket_id, loaner_asset_id }),
      });
      await loadBootstrap();
      notify('Unit pengganti (Loaner) berhasil dipinjamkan.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const returnLoaner = async (loan_id) => {
    try {
      await apiFetch(`/api/loans/${loan_id}/return`, { method: 'POST' });
      await loadBootstrap();
      notify('Unit loaner telah dikembalikan ke gudang TI.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const sendToVendor = async (payload) => {
    try {
      await apiFetch('/api/vendor-logs', { method: 'POST', body: JSON.stringify(payload) });
      await loadBootstrap();
      notify('Pengiriman perangkat ke vendor berhasil dicatat.', 'success');
      return true;
    } catch (err) {
      notify(err.message, 'danger');
      return false;
    }
  };

  const updateVendorProgress = async (log_id, progress_note) => {
    try {
      await apiFetch(`/api/vendor-logs/${log_id}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ progress_note }),
      });
      await loadBootstrap();
      notify('Progres perbaikan vendor diperbarui.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const receiveFromVendor = async (log_id) => {
    try {
      await apiFetch(`/api/vendor-logs/${log_id}/receive`, { method: 'POST' });
      await loadBootstrap();
      notify('Perangkat diterima dari vendor & diarahkan ke QC Internal.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const addSparePartStock = async (part_id, qty, ref) => {
    try {
      await apiFetch('/api/spare-parts/stock-in', {
        method: 'POST',
        body: JSON.stringify({ part_id, qty, ref }),
      });
      await loadBootstrap();
      notify('Stok suku cadang berhasil ditambahkan.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const completeMaintenance = async (id) => {
    try {
      await apiFetch(`/api/maintenance/${id}/complete`, { method: 'POST' });
      await loadBootstrap();
      notify(`Pemeliharaan preventif ${id} ditandai selesai.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const saveUser = async (userData) => {
    try {
      await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(userData) });
      await loadBootstrap();
      notify(`Data user ${userData.name} berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const saveComplaintCategory = async (cat) => {
    try {
      await apiFetch('/api/categories', { method: 'POST', body: JSON.stringify(cat) });
      await loadBootstrap();
      notify(`Kategori "${cat.name}" berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const deleteComplaintCategory = async (id) => {
    try {
      await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
      await loadBootstrap();
      notify('Kategori keluhan dihapus.', 'warning');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const downloadExcelReport = async () => {
    try {
      const res = await fetch('/api/reports/export.xlsx', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gagal mengunduh laporan Excel.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Laporan-SIMPH-2026.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      notify('Laporan Excel (.xlsx) berhasil diunduh.', 'success');
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const postChatter = async (entityType, entityId, body, messageType = 'comment') => {
    try {
      await apiFetch('/api/chatter', {
        method: 'POST',
        body: JSON.stringify({ entity_type: entityType, entity_id: entityId, body, message_type: messageType }),
      });
      await loadBootstrap();
      return true;
    } catch (err) {
      notify(err.message, 'danger');
      return false;
    }
  };

  const updateWoActualCost = async (woId, actualVendorCost, actualNotes) => {
    try {
      await apiFetch(`/api/work-orders/${woId}/actual-cost`, {
        method: 'PATCH',
        body: JSON.stringify({ actual_vendor_cost: actualVendorCost, actual_notes: actualNotes }),
      });
      await loadBootstrap();
      notify(`Biaya aktual ${woId} diperbarui.`, 'success');
      return true;
    } catch (err) {
      notify(err.message, 'danger');
      return false;
    }
  };

  return (
    <SimphContext.Provider
      value={{
        authUser,
        loadingAuth,
        login,
        logout,
        roleId: currentRole.id,
        currentRole,
        activePage,
        setActivePage,
        assets,
        createAsset,
        users,
        saveUser,
        complaintCategories,
        saveComplaintCategory,
        deleteComplaintCategory,
        tickets,
        diagnoses,
        workOrders,
        spareParts,
        sparePartTx,
        vendors,
        vendorLogs,
        loanLogs,
        maintenance,
        auditLogs,
        chatter,
        technicians,
        toasts,
        notify,
        postChatter,
        updateWoActualCost,
        uploadFile,
        createTicket,
        verifyTicket,
        reopenTicket,
        submitDiagnosis,
        processApproval,
        consumeSparePart,
        submitQC,
        confirmHandover,
        checkoutLoaner,
        returnLoaner,
        sendToVendor,
        updateVendorProgress,
        receiveFromVendor,
        addSparePartStock,
        completeMaintenance,
        downloadExcelReport,
      }}
    >
      {children}
    </SimphContext.Provider>
  );
}

export function useSimph() {
  return useContext(SimphContext);
}
