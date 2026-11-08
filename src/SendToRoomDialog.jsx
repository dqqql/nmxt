import React, { useEffect, useRef, useState } from 'react';
import './sendToRoomDialog.css';

export default function SendToRoomDialog({ open, onClose, onSend }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(sending);
  const closeRef = useRef(onClose);
  sendingRef.current = sending;
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    inputRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!sendingRef.current) closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const focusable = [...(dialogRef.current?.querySelectorAll('input, button:not(:disabled)') || [])];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      (previousFocus?.isConnected ? previousFocus : document.querySelector('[aria-label="导出"]'))?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const trimmed = code.trim();
    if (!trimmed) {
      setError('请输入邀请码。');
      inputRef.current?.focus();
      return;
    }
    setError('');
    setSending(true);
    try {
      await onSend(trimmed);
      setCode('');
      onClose();
    } catch (sendError) {
      setError(sendError?.message || '网络错误，角色未发送。');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="libraryOverlay sendToRoomOverlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !sending) onClose();
    }}>
      <section ref={dialogRef} className="libraryModal sendToRoomDialog" role="dialog" aria-modal="true" aria-labelledby="send-room-title" aria-describedby="send-room-description">
        <header className="libraryHeader">
          <h2 id="send-room-title">发送到房间</h2>
          <button type="button" className="libraryClose" aria-label="关闭" disabled={sending} onClick={onClose}>×</button>
        </header>
        <form onSubmit={submit}>
          <p id="send-room-description">输入 GM 提供的房间邀请码，发送当前角色卡。</p>
          <label htmlFor="send-room-code">房间邀请码</label>
          <input ref={inputRef} id="send-room-code" value={code} onChange={(event) => { setCode(event.target.value); setError(''); }} autoComplete="off" aria-invalid={!!error} aria-describedby={error ? 'send-room-error' : undefined} disabled={sending} />
          {error && <p id="send-room-error" className="sendToRoomError" role="alert">{error}</p>}
          <div className="sendToRoomActions">
            <button type="button" onClick={onClose} disabled={sending}>取消</button>
            <button type="submit" disabled={sending} aria-busy={sending}>{sending ? '发送中…' : '发送角色'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
