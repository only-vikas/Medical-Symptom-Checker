import { useMemo, useState } from 'react';
import SearchInput from './SearchInput';
import LoadingState from './LoadingState';

export default function SymptomSelector({
  symptoms,
  selectedIds,
  onToggleSymptom,
  onClearAll,
  loading,
  patientLabel,
  onPatientLabelChange,
  notes,
  onNotesChange,
  editingCheckId,
  onCancelEdit
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(symptoms.map((s) => s.category))).sort();
    return ['All', ...unique];
  }, [symptoms]);

  const filteredSymptoms = useMemo(() => {
    const term = search.trim().toLowerCase();
    return symptoms.filter((s) => {
      const matchesCat = activeCategory === 'All' || s.category === activeCategory;
      const matchesText =
        !term ||
        s.name.toLowerCase().includes(term) ||
        s.category.toLowerCase().includes(term) ||
        s.description.toLowerCase().includes(term);
      return matchesCat && matchesText;
    });
  }, [symptoms, search, activeCategory]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedObjects = useMemo(
    () => symptoms.filter((s) => selectedSet.has(s.id)),
    [symptoms, selectedSet]
  );

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            {editingCheckId ? `Edit Symptom Check #${editingCheckId}` : '1. Select Symptoms'}
          </h2>
          <p className="card-subtitle">
            Choose one or more symptoms to generate live ML predictions and clinical guidance.
          </p>
        </div>
        {selectedIds.length > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClearAll}>
            Clear ({selectedIds.length})
          </button>
        )}
      </div>

      {editingCheckId && (
        <div className="edit-banner">
          <span>
            Editing record <strong>#{editingCheckId}</strong> — disease suggestions update instantly as you toggle symptoms.
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancelEdit}>
            Cancel Edit
          </button>
        </div>
      )}

      <div className="field-row">
        <div>
          <label className="field-label" htmlFor="patient-label">Check Label</label>
          <input
            id="patient-label"
            type="text"
            className="text-input"
            value={patientLabel}
            onChange={(e) => onPatientLabelChange(e.target.value)}
            placeholder="e.g., Morning Check, Self Check"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="check-notes">Notes (Optional)</label>
          <input
            id="check-notes"
            type="text"
            className="text-input"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Duration, temperature, triggers..."
          />
        </div>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search symptoms (e.g., fever, cough, headache)..."
        ariaLabel="Search symptoms"
      />

      <div className="chip-row" role="tablist" aria-label="Filter symptoms by category">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-chip ${activeCategory === cat ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading symptom catalog from Neon PostgreSQL..." />
      ) : filteredSymptoms.length === 0 ? (
        <div className="empty-state">No symptoms match "{search}".</div>
      ) : (
        <div className="symptom-grid">
          {filteredSymptoms.map((symptom) => {
            const isSelected = selectedSet.has(symptom.id);
            return (
              <button
                key={symptom.id}
                type="button"
                className={`symptom-item ${isSelected ? 'selected' : ''}`}
                onClick={() => onToggleSymptom(symptom.id)}
                title={symptom.description}
              >
                <span className="symptom-name">{symptom.name}</span>
                <span className="symptom-cat">{symptom.category}</span>
              </button>
            );
          })}
        </div>
      )}

      {selectedObjects.length > 0 && (
        <div className="selected-pills" aria-label="Selected symptoms">
          {selectedObjects.map((s) => (
            <span key={s.id} className="selected-pill">
              {s.name}
              <button
                type="button"
                onClick={() => onToggleSymptom(s.id)}
                aria-label={`Remove ${s.name}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
