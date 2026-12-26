import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import SearchInput from './SearchInput';
import LoadingState from './LoadingState';
import SeverityBadge from './SeverityBadge';

function formatTimestamp(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function CheckHistoryView({
  checks,
  loadingChecks,
  symptoms,
  onNewCheck,
  onUpdateCheck,
  onRequestDelete
}) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftIds, setDraftIds] = useState([]);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [livePredictions, setLivePredictions] = useState([]);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updateToast, setUpdateToast] = useState('');
  const [error, setError] = useState('');
  const editPanelRef = useRef(null);

  // Auto-select the latest check for inline editing when records load
  useEffect(() => {
    if (checks.length === 0) {
      setEditingId(null);
      setDraftIds([]);
      return;
    }
    const stillExists = checks.some((c) => c.id === editingId);
    if (!stillExists) {
      const first = checks[0];
      setEditingId(first.id);
      setDraftIds(first.selected_symptom_ids || []);
      setDraftLabel(first.patient_label || 'Self Check');
      setDraftNotes(first.notes || '');
    }
  }, [checks, editingId]);

  // Recalculate AI disease suggestions instantly when draft symptoms change
  useEffect(() => {
    if (!editingId || draftIds.length === 0) {
      setLivePredictions([]);
      return;
    }
    let cancelled = false;
    setPredicting(true);
    api
      .predictDiseases(draftIds)
      .then((res) => {
        if (!cancelled) setLivePredictions(res.predictions || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setPredicting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editingId, draftIds]);

  const filteredChecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return checks.filter((rec) => {
      if (!q) return true;
      const symText = (rec.selected_symptom_names || []).join(' ').toLowerCase();
      return (
        rec.predicted_disease_name.toLowerCase().includes(q) ||
        rec.patient_label.toLowerCase().includes(q) ||
        String(rec.id).includes(q) ||
        symText.includes(q)
      );
    });
  }, [checks, search]);

  function startEdit(record) {
    setEditingId(record.id);
    setDraftIds(record.selected_symptom_ids || []);
    setDraftLabel(record.patient_label || 'Self Check');
    setDraftNotes(record.notes || '');
    setError('');
    if (window.innerWidth <= 900) {
      setTimeout(() => {
        editPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  function toggleDraftSymptom(id) {
    setDraftIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSaveUpdate() {
    if (!editingId || draftIds.length === 0) return;
    setSaving(true);
    setError('');
    setUpdateToast('');
    try {
      await onUpdateCheck(editingId, {
        symptomIds: draftIds,
        patientLabel: draftLabel,
        notes: draftNotes
      });
      setUpdateToast(`Updated Check #${editingId} in Neon PostgreSQL.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const editingRecord = checks.find((c) => c.id === editingId);
  const draftSet = new Set(draftIds);

  return (
    <>
      {/* Stitch Editorial Hero Banner */}
      <section className="tp-hero">
        <div className="tp-hero-content">
          <h1 className="tp-display-lg">Symptom History &amp; Check Management</h1>
          <p className="tp-hero-subtitle">
            Review your past symptom checks stored in Neon PostgreSQL, update symptoms to see refreshed AI guidance, or remove older records you no longer need.
          </p>
          <div className="tp-hero-actions">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Filter saved checks by condition or symptom..."
              ariaLabel="Filter saved symptom checks"
            />
            <button type="button" className="tp-btn tp-btn-primary" onClick={onNewCheck}>
              <span className="material-symbols-outlined" aria-hidden="true">
                add
              </span>
              <span>New Check</span>
            </button>
          </div>
        </div>
        <div>
          <img
            src="/images/patient_history_log.jpg"
            alt="Organized health check journal cards and calendar"
            className="tp-hero-img"
          />
        </div>
      </section>

      {error && <div className="tp-alert-error">{error}</div>}
      {updateToast && (
        <div className="tp-toast-success" role="status">
          <strong>{updateToast}</strong>
          <button
            type="button"
            onClick={() => setUpdateToast('')}
            aria-label="Dismiss update notification"
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
          >
            ×
          </button>
        </div>
      )}

      {/* Split 7/5 Layout matching Stitch Check History */}
      <div className="tp-split-7-5">
        {/* Left 7 Cols: Saved Symptom Checks */}
        <section className="tp-section">
          <div className="tp-section-header">
            <h2 className="tp-headline-md">Saved Symptom Checks</h2>
            <span className="tp-mono-sm tabular-nums">{filteredChecks.length} records</span>
          </div>

          {loadingChecks ? (
            <LoadingState message="Loading saved checks from Neon PostgreSQL..." />
          ) : filteredChecks.length === 0 ? (
            <div className="tp-empty-box">
              {checks.length === 0
                ? 'No saved symptom checks yet. Click "New Check" to create your first symptom evaluation.'
                : 'No saved checks matched your search.'}
            </div>
          ) : (
            <div className="tp-section">
              {filteredChecks.map((rec) => {
                const isEditing = rec.id === editingId;
                const topSeverity = rec.top_predictions?.[0]?.severity || 'Moderate';
                return (
                  <article
                    key={rec.id}
                    className={`tp-card ${isEditing ? 'tp-card-editing' : ''}`}
                  >
                    <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div>
                        <h3 className="tp-title-lg">{rec.predicted_disease_name}</h3>
                        <p className="tp-mono-sm tabular-nums" style={{ margin: '4px 0 0' }}>
                          {rec.patient_label} · #{rec.id} · {formatTimestamp(rec.updated_at)} ·{' '}
                          {Math.round(Number(rec.confidence))}% match
                        </p>
                      </div>
                      <SeverityBadge severity={topSeverity} />
                    </header>

                    <div className="tp-chip-list-tight">
                      {(rec.selected_symptom_names || []).map((name) => (
                        <span
                          key={name}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '9999px',
                            background: 'var(--tp-surface-low)',
                            color: 'var(--tp-on-surface-variant)',
                            fontSize: 12,
                            fontWeight: 700
                          }}
                        >
                          {name}
                        </span>
                      ))}
                    </div>

                    {rec.notes && (
                      <p className="tp-mono-sm" style={{ margin: 0, fontFamily: 'var(--tp-font-body)' }}>
                        Note: {rec.notes}
                      </p>
                    )}

                    <footer className="tp-card-footer">
                      <button
                        type="button"
                        className={`tp-btn tp-btn-sm ${isEditing ? 'tp-btn-primary' : 'tp-btn-secondary'}`}
                        onClick={() => startEdit(rec)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="tp-btn tp-btn-danger-ghost tp-btn-sm"
                        onClick={() => onRequestDelete(rec)}
                      >
                        Delete Record
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 5 Cols: Inline Symptom Update Panel */}
        <section ref={editPanelRef}>
          <article className="tp-card">
            {!editingRecord ? (
              <p style={{ margin: 0, color: 'var(--tp-on-surface-variant)' }}>
                Select a check on the left to update its symptoms and recalculate AI suggestions.
              </p>
            ) : (
              <>
                <header className="tp-divider-bottom">
                  <h2 className="tp-title-lg">Update Check #{editingRecord.id}</h2>
                  <p className="tp-mono-sm" style={{ margin: '2px 0 0', fontFamily: 'var(--tp-font-body)' }}>
                    Edit symptoms to refresh AI guidance instantly
                  </p>
                </header>

                <div>
                  <label className="tp-field-label" htmlFor="edit-label-input">
                    Check Label
                  </label>
                  <input
                    id="edit-label-input"
                    type="text"
                    className="tp-text-input"
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                  />
                </div>

                <div>
                  <label className="tp-field-label" htmlFor="edit-notes-input">
                    Notes
                  </label>
                  <input
                    id="edit-notes-input"
                    type="text"
                    className="tp-text-input"
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Optional clinical notes..."
                  />
                </div>

                <div className="tp-chip-list-tight" style={{ maxHeight: 220, overflowY: 'auto' }}>
                  {symptoms.map((sym) => {
                    const active = draftSet.has(sym.id);
                    return (
                      <button
                        key={sym.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleDraftSymptom(sym.id)}
                        className={`tp-pool-chip ${active ? 'selected' : ''}`}
                        style={{ padding: '4px 10px' }}
                      >
                        {active && (
                          <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden="true">
                            check
                          </span>
                        )}
                        <span>{sym.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="tp-divider-top tp-section" style={{ gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Updated AI Suggestions</span>
                  {draftIds.length === 0 ? (
                    <span className="tp-mono-sm">Select at least one symptom.</span>
                  ) : predicting ? (
                    <span className="tp-mono-sm">Recalculating probabilities...</span>
                  ) : (
                    livePredictions.slice(0, 3).map((pred) => (
                      <div key={pred.slug} className="tp-suggestion-row">
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{pred.name}</span>
                        <span className="tp-mono-primary tabular-nums">
                          {Math.round(pred.confidence)}%
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  className="tp-btn tp-btn-primary"
                  style={{ width: '100%' }}
                  disabled={draftIds.length === 0 || saving || predicting}
                  onClick={handleSaveUpdate}
                >
                  {saving ? 'Saving Changes...' : 'Save Updated Check'}
                </button>
              </>
            )}
          </article>
        </section>
      </div>
    </>
  );
}
