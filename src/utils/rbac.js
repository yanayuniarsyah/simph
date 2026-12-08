// Matriks Hak Akses Menu & Halaman — Ketat per Tanggung Jawab Role

export const PAGE_ROLES = {
  dashboard: ['admin_it', 'teknisi', 'kepala_it', 'pejabat', 'bmn', 'auditor'],
  submit: ['pegawai', 'admin_it'],
  tickets: ['pegawai', 'admin_it'],
  diagnosis: ['teknisi', 'kepala_it', 'pejabat'],
  work_orders: ['admin_it', 'teknisi'],
  assets: ['admin_it', 'bmn'],
  spare_parts: ['admin_it', 'teknisi'],
  vendor: ['admin_it'],
  maintenance: ['admin_it', 'teknisi'],
  reports: ['admin_it', 'kepala_it', 'pejabat', 'bmn', 'auditor'],
  admin: ['admin_it', 'kepala_it', 'auditor'],
};

export function canAccessPage(roleId, pageId) {
  const allowed = PAGE_ROLES[pageId];
  if (!allowed) return false;
  return allowed.includes(roleId);
}
