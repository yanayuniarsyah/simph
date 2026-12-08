import React from 'react';

export function formatRp(num) {
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
}

export function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  let cls = 'badge-gray';

  if (
    ['active', 'baik', 'selesai', 'closed', 'disetujui', 'lulus', 'handover'].some((k) => s.includes(k))
  ) {
    cls = 'badge-green';
  } else if (
    ['proses', 'in progress', 'in repair', 'menunggu', 'pending', 'diagnosis', 'work order', 'loaned', 'at vendor', 'terjadwal'].some((k) =>
      s.includes(k)
    )
  ) {
    cls = 'badge-yellow';
  } else if (['critical', 'rusak berat', 'rejected', 'ditolak', 'breached', 'high'].some((k) => s.includes(k))) {
    cls = 'badge-red';
  } else if (['fast-track', 'medium'].some((k) => s.includes(k))) {
    cls = 'badge-blue';
  }

  return <span className={`badge ${cls}`}>{status}</span>;
}

export function PriorityBadge({ priority }) {
  const map = {
    Critical: 'badge-red',
    High: 'badge-red',
    Medium: 'badge-yellow',
    Low: 'badge-gray',
  };
  return <span className={`badge ${map[priority] || 'badge-gray'}`}>{priority}</span>;
}

// Deterministic decorative QR SVG for prototype preview
export function QrCodeSvg({ value = 'SIMPH-QR', size = 112 }) {
  const hash = Array.from(value).reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 7);
  const cells = [];
  const grid = 11;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= grid - 3;
      const inBottomLeft = r >= grid - 3 && c < 3;
      const isCorner = inTopLeft || inTopRight || inBottomLeft;
      const bit = isCorner || ((hash + r * 17 + c * 23) % 3 !== 0 && (r + c) % 2 === 0);
      if (bit) {
        cells.push(<rect key={`${r}-${c}`} x={c * 10} y={r * 10} width={9} height={9} fill="#0f172a" rx={1} />);
      }
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 110 110" style={{ background: '#fff', padding: 6, border: '1px solid #cbd5e1', borderRadius: 6 }}>
      {cells}
    </svg>
  );
}
