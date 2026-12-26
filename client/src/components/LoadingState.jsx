export default function LoadingState({ message = 'Loading clinical records...', variant = 'inline' }) {
  if (variant === 'cards') {
    return (
      <div className="tp-grid-2" aria-live="polite" aria-label={message}>
        <div className="tp-skeleton-card" />
        <div className="tp-skeleton-card" />
      </div>
    );
  }

  return (
    <div className="tp-empty-box" role="status" aria-live="polite">
      <span className="tp-mono-sm">{message}</span>
    </div>
  );
}
