import LoadingState from './LoadingState';

function formatTimestamp(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function CheckHistoryList({
  checks,
  loading,
  editingCheckId,
  onEditCheck,
  onRequestDelete
}) {
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Previous Symptom Checks</h2>
          <p className="card-subtitle">
            Saved in Neon PostgreSQL. Edit symptoms to update suggestions or delete records.
          </p>
        </div>
        <span className="meta-text">{checks.length} saved</span>
      </div>

      {loading ? (
        <LoadingState message="Loading saved symptom checks..." />
      ) : checks.length === 0 ? (
        <div className="empty-state">
          No saved symptom checks yet. Select symptoms above and click "Save Symptom Check".
        </div>
      ) : (
        <div className="history-list">
          {checks.map((record) => {
            const isEditing = editingCheckId === record.id;
            return (
              <article
                key={record.id}
                className={`history-item ${isEditing ? 'editing' : ''}`}
              >
                <div className="history-header">
                  <div>
                    <strong>{record.patient_label}</strong>{' '}
                    <span className="meta-text">· #{record.id} · Updated {formatTimestamp(record.updated_at)}</span>
                    <div style={{ marginTop: 4 }}>
                      Primary match: <strong>{record.predicted_disease_name}</strong> ({Number(record.confidence).toFixed(1)}%)
                    </div>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onEditCheck(record)}
                    >
                      {isEditing ? 'Editing...' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onRequestDelete(record)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="selected-pills" style={{ marginTop: 2 }}>
                  {(record.selected_symptom_names || []).map((name) => (
                    <span key={name} className="selected-pill">
                      {name}
                    </span>
                  ))}
                </div>

                {record.notes && (
                  <div className="meta-text">Note: {record.notes}</div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
