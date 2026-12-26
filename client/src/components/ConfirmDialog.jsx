export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Removal',
  cancelLabel = 'Keep Record',
  busy = false,
  onConfirm,
  onCancel
}) {
  if (!open) return null;

  return (
    <div className="tp-modal-backdrop">
      <div
        className="tp-modal-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
      >
        <header className="tp-modal-header">
          <span className="tp-modal-warn-icon">
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
              warning
            </span>
          </span>
          <h2 id="delete-title" className="tp-title-lg">
            {title}
          </h2>
        </header>
        <p id="delete-desc" style={{ margin: 0, color: 'var(--tp-on-surface-variant)' }}>
          {message}
        </p>
        <footer className="tp-modal-actions">
          <button
            type="button"
            className="tp-btn tp-btn-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="tp-btn tp-btn-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Removing...' : confirmLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}
