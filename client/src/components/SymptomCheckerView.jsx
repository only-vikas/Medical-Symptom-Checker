import { useMemo, useState } from 'react';
import SearchInput from './SearchInput';
import LoadingState from './LoadingState';
import SeverityBadge from './SeverityBadge';
import AiChatbot from './AiChatbot';

export default function SymptomCheckerView({
  symptoms,
  loadingSymptoms,
  selectedIds,
  onToggleSymptom,
  onClearAll,
  patientLabel,
  onPatientLabelChange,
  notes,
  onNotesChange,
  predictions,
  predicting,
  saving,
  savedToast,
  onDismissToast,
  onOpenHistory,
  onSaveCheck
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [queuedPrompt, setQueuedPrompt] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(symptoms.map((s) => s.category))).sort();
    return ['All', ...unique];
  }, [symptoms]);

  const filteredSymptoms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return symptoms.filter((s) => {
      const catOk = activeCategory === 'All' || s.category === activeCategory;
      const textOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [symptoms, search, activeCategory]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedObjects = useMemo(
    () => symptoms.filter((s) => selectedSet.has(s.id)),
    [symptoms, selectedSet]
  );
  const selectedNames = useMemo(() => selectedObjects.map((s) => s.name), [selectedObjects]);

  return (
    <>
      {/* Stitch Editorial Hero Banner */}
      <section className="tp-hero">
        <div className="tp-hero-content">
          <h1 className="tp-display-lg">Check How You Feel</h1>
          <p className="tp-hero-subtitle">
            Tap the symptoms you are experiencing below. Our trained AI model updates likely conditions and calm, plain-English next steps as you select or edit.
          </p>
          <div className="tp-hero-actions">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search a symptom (e.g. fever, cough, headache)..."
              ariaLabel="Search symptoms"
            />
            <button
              type="button"
              className="tp-btn tp-btn-primary"
              disabled={selectedIds.length === 0 || predicting || saving || predictions.length === 0}
              onClick={onSaveCheck}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                bookmark_add
              </span>
              <span>{saving ? 'Saving...' : 'Save Check'}</span>
            </button>
          </div>
        </div>
        <div>
          <img
            src="/images/patient_symptom_check.jpg"
            alt="Person checking health symptoms on a tablet at home"
            className="tp-hero-img"
          />
        </div>
      </section>

      {/* Save Confirmation Toast Banner */}
      {savedToast && (
        <div className="tp-toast-success" role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">
              check_circle
            </span>
            <strong>{savedToast}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={onOpenHistory}
              style={{
                background: 'none',
                border: 'none',
                color: 'inherit',
                fontWeight: 700,
                textDecoration: 'underline',
                cursor: 'pointer'
              }}
            >
              Open Check History
            </button>
            <button
              type="button"
              onClick={onDismissToast}
              aria-label="Dismiss notification"
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Active Symptoms Summary Card */}
      <section className="tp-card">
        <div className="tp-card-head">
          <div>
            <h2 className="tp-headline-md">Your Selected Symptoms</h2>
            <p className="tp-mono-sm" style={{ margin: '2px 0 0', fontFamily: 'var(--tp-font-body)' }}>
              Add or remove any symptom pill to see updated AI matches right away.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="tp-count-badge tabular-nums">{selectedIds.length} selected</span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="tp-btn tp-btn-secondary tp-btn-sm"
                onClick={onClearAll}
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        <div className="tp-field-grid">
          <div>
            <label className="tp-field-label" htmlFor="patient-check-label">
              Check Label
            </label>
            <input
              id="patient-check-label"
              type="text"
              className="tp-text-input"
              value={patientLabel}
              onChange={(e) => onPatientLabelChange(e.target.value)}
              placeholder="e.g., Self Check, Morning Intake"
            />
          </div>
          <div>
            <label className="tp-field-label" htmlFor="patient-check-notes">
              Notes (Optional)
            </label>
            <input
              id="patient-check-notes"
              type="text"
              className="tp-text-input"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Duration, temperature, or triggers..."
            />
          </div>
        </div>

        {selectedObjects.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--tp-on-surface-variant)' }}>
            No symptoms selected yet. Tap symptoms below to check.
          </p>
        ) : (
          <div className="tp-chip-list">
            {selectedObjects.map((s) => (
              <span key={s.id} className="tp-active-pill">
                <span>{s.name}</span>
                <button
                  type="button"
                  onClick={() => onToggleSymptom(s.id)}
                  aria-label={`Remove ${s.name}`}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                    close
                  </span>
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="tp-divider-top tp-section" style={{ gap: 10 }}>
          <div className="tp-chip-list-tight" role="tablist" aria-label="Symptom category filters">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`tp-cat-chip ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--tp-on-surface-variant)' }}>
            Tap to add or remove symptoms:
          </span>

          {loadingSymptoms ? (
            <LoadingState variant="cards" message="Loading symptoms from Neon PostgreSQL..." />
          ) : filteredSymptoms.length === 0 ? (
            <div className="tp-empty-box">No symptoms matched "{search}".</div>
          ) : (
            <div className="tp-chip-list-tight">
              {filteredSymptoms.map((s) => {
                const active = selectedSet.has(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    title={s.description}
                    onClick={() => onToggleSymptom(s.id)}
                    className={`tp-pool-chip ${active ? 'selected' : ''}`}
                  >
                    {active && (
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden="true">
                        check
                      </span>
                    )}
                    <span>{s.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* AI Matching Conditions (2-Column Stitch Patient Guide Cards) */}
      <section className="tp-section">
        <div className="tp-section-header">
          <h2 className="tp-headline-md">Most Likely Conditions</h2>
          <span className="tp-mono-sm">Ranked by AI Symptom Match</span>
        </div>

        {selectedIds.length === 0 ? (
          <div className="tp-empty-box">
            Select at least one symptom above to see likely conditions and clinical guidance.
          </div>
        ) : predicting ? (
          <LoadingState variant="cards" message="Running ML classifier on selected symptoms..." />
        ) : predictions.length === 0 ? (
          <div className="tp-empty-box">No matching conditions returned.</div>
        ) : (
          <div className="tp-grid-2">
            {predictions.map((item) => (
              <article
                key={item.slug}
                className="tp-card"
                style={{ justifyContent: 'space-between' }}
              >
                <div className="tp-section" style={{ gap: 10 }}>
                  <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <h3 className="tp-title-lg">{item.name}</h3>
                      <span className="tp-mono-primary tabular-nums">
                        {Math.round(item.confidence)}% AI match · {item.matchedCount} of {selectedIds.length} symptoms
                      </span>
                    </div>
                    <SeverityBadge severity={item.severity} />
                  </header>
                  <p style={{ margin: 0, color: 'var(--tp-on-surface-variant)' }}>
                    <strong style={{ color: 'var(--tp-on-surface)' }}>What it feels like:</strong>{' '}
                    {item.description}
                  </p>
                </div>

                <div className="tp-section" style={{ gap: 10 }}>
                  <div className="tp-advice-box">
                    <strong>Precautions:</strong> {item.precautions} <strong>When to see a doctor:</strong>{' '}
                    {item.when_to_see_doctor}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="tp-btn tp-btn-secondary tp-btn-sm"
                      onClick={() =>
                        setQueuedPrompt(
                          `My top predicted match is ${item.name} (${Math.round(item.confidence)}% confidence). Please explain what it is and what precautions I should take.`
                        )
                      }
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 15 }} aria-hidden="true">
                        smart_toy
                      </span>
                      Ask AI about {item.name}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* NVIDIA Nemotron AI Medical Assistant */}
      <AiChatbot
        selectedSymptomNames={selectedNames}
        predictions={predictions}
        queuedPrompt={queuedPrompt}
        onClearQueuedPrompt={() => setQueuedPrompt('')}
      />
    </>
  );
}
