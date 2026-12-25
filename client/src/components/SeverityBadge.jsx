export default function SeverityBadge({ severity = 'Low' }) {
  const normalized = severity.toLowerCase();
  const cls =
    normalized === 'high' || normalized === 'urgent'
      ? 'severity-high'
      : normalized === 'moderate'
        ? 'severity-moderate'
        : 'severity-low';

  return <span className={`severity-badge ${cls}`}>{severity}</span>;
}
