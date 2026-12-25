export default function LoadingState({ message = 'Loading clinical records...' }) {
  return (
    <div className="loading-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
