const CARE_LABELS = {
  low: 'Home care first',
  moderate: 'Rest & monitor',
  high: 'See a doctor today',
  urgent: 'See a doctor today'
};

export default function SeverityBadge({ severity = 'Low' }) {
  const key = severity.toLowerCase();
  const cls =
    key === 'high' || key === 'urgent'
      ? 'tp-care-high'
      : key === 'moderate'
        ? 'tp-care-moderate'
        : 'tp-care-low';

  return <span className={`tp-care-badge ${cls}`}>{CARE_LABELS[key] || severity}</span>;
}
