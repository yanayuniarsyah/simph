import React, { useState } from 'react';
import { MessageSquare, Lock, Send, ChevronRight } from 'lucide-react';
import { useSimph } from '../context/SimphContext';

/**
 * Odoo-style Pipeline Statusbar Chevron
 */
export function StatusbarChevron({ stages = [], currentStatus }) {
  const isRejected = currentStatus === 'Rejected';
  const currentIdx = stages.indexOf(currentStatus);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 4,
        padding: '8px 12px',
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border-color)',
        borderRadius: 8,
      }}
    >
      {stages.map((stage, idx) => {
        const isActive = stage === currentStatus;
        const isDone = !isRejected && currentIdx > idx;
        return (
          <React.Fragment key={stage}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: isActive ? 700 : 600,
                background: isActive
                  ? 'var(--brand-accent)'
                  : isDone
                  ? '#dcfce7'
                  : '#ffffff',
                color: isActive
                  ? '#ffffff'
                  : isDone
                  ? '#166534'
                  : 'var(--text-muted)',
                border: isActive
                  ? '1px solid var(--brand-primary)'
                  : isDone
                  ? '1px solid #bbf7d0'
                  : '1px solid var(--border-color)',
              }}
            >
              <span>{stage}</span>
            </div>
            {idx < stages.length - 1 && (
              <ChevronRight size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            )}
          </React.Fragment>
        );
      })}
      {isRejected && (
        <div
          style={{
            marginLeft: 'auto',
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 11.5,
            fontWeight: 700,
            background: '#fee2e2',
            color: '#991b1b',
            border: '1px solid #fecaca',
          }}
        >
          Rejected
        </div>
      )}
    </div>
  );
}

/**
 * Odoo-style Chatter (Kirim Pesan / Catatan Internal & Timeline Sistem)
 */
export function RecordChatter({ entityType, entityId }) {
  const { chatter, currentRole, postChatter } = useSimph();
  const [messageType, setMessageType] = useState('comment');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canInternalNote = currentRole.id !== 'pegawai';
  const items = chatter.filter((c) => c.entity_type === entityType && c.entity_id === entityId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    const ok = await postChatter(entityType, entityId, body.trim(), canInternalNote ? messageType : 'comment');
    if (ok) setBody('');
    setSubmitting(false);
  };

  return (
    <div
      style={{
        borderTop: '1px solid var(--border-color)',
        paddingTop: 14,
        marginTop: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--brand-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <MessageSquare size={15} /> Chatter & Timeline ({items.length})
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${messageType === 'comment' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMessageType('comment')}
          >
            Kirim Pesan
          </button>
          {canInternalNote && (
            <button
              type="button"
              className={`btn btn-sm ${messageType === 'note' ? 'btn-warning' : 'btn-secondary'}`}
              onClick={() => setMessageType('note')}
            >
              <Lock size={12} /> Catatan Internal
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          className="form-control"
          placeholder={
            messageType === 'note'
              ? 'Tulis catatan internal tim IT (tidak terlihat oleh pelapor)...'
              : 'Tulis pesan atau pembaruan untuk dokumen ini...'
          }
          value={body}
          onChange={(e) => setBody(e.target.value)}
          style={
            messageType === 'note'
              ? { background: '#fffbeb', borderColor: '#fde68a' }
              : undefined
          }
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={submitting || !body.trim()}>
          <Send size={13} /> Kirim
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 210, overflowY: 'auto' }}>
        {items.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 0' }}>
            Belum ada catatan aktivitas pada dokumen ini.
          </div>
        ) : (
          items.map((item) => {
            const isNote = item.message_type === 'note';
            const isSys = item.message_type === 'system';
            return (
              <div
                key={item.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: isNote
                    ? '1px solid #fde68a'
                    : isSys
                    ? '1px solid var(--border-color)'
                    : '1px solid var(--status-blue-border)',
                  background: isNote ? '#fffbeb' : isSys ? 'var(--bg-subtle)' : '#eff6ff',
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ color: 'var(--text-primary)' }}>{item.author_name}</strong>
                    <span className="badge badge-gray" style={{ fontSize: 10 }}>{item.author_role}</span>
                    {isNote && (
                      <span className="badge badge-yellow" style={{ fontSize: 10 }}>Catatan Internal</span>
                    )}
                    {isSys && (
                      <span className="badge badge-gray" style={{ fontSize: 10 }}>Sistem</span>
                    )}
                  </div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {item.created_at}
                  </span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>{item.body}</div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
