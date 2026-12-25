import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './services/api';
import SymptomSelector from './components/SymptomSelector';
import PredictionPanel from './components/PredictionPanel';
import CheckHistoryList from './components/CheckHistoryList';
import CatalogBrowser from './components/CatalogBrowser';
import AiChatbot from './components/AiChatbot';
import ConfirmDialog from './components/ConfirmDialog';

export default function App() {
  const [activeTab, setActiveTab] = useState('checker');

  // Health & ML model metrics
  const [health, setHealth] = useState(null);

  // Symptom catalog & saved checks
  const [symptoms, setSymptoms] = useState([]);
  const [loadingSymptoms, setLoadingSymptoms] = useState(true);
  const [checks, setChecks] = useState([]);
  const [loadingChecks, setLoadingChecks] = useState(true);

  // Active symptom check form state (Create / Update)
  const [selectedIds, setSelectedIds] = useState([]);
  const [patientLabel, setPatientLabel] = useState('Self Check');
  const [notes, setNotes] = useState('');
  const [editingCheckId, setEditingCheckId] = useState(null);

  // Live ML predictions
  const [predictions, setPredictions] = useState([]);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // AI chat quick trigger
  const [queuedPrompt, setQueuedPrompt] = useState('');

  const loadInitialData = useCallback(async () => {
    setLoadingSymptoms(true);
    setLoadingChecks(true);
    try {
      const [healthRes, symRes, checkRes] = await Promise.all([
        api.getHealth(),
        api.getSymptoms(),
        api.getChecks()
      ]);
      setHealth(healthRes);
      setSymptoms(symRes.symptoms || []);
      setChecks(checkRes.checks || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSymptoms(false);
      setLoadingChecks(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Instant disease prediction updates whenever selected symptoms change
  useEffect(() => {
    if (selectedIds.length === 0) {
      setPredictions([]);
      return;
    }

    let cancelled = false;
    setPredicting(true);
    api
      .predictDiseases(selectedIds)
      .then((res) => {
        if (!cancelled) {
          setPredictions(res.predictions || []);
        }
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
  }, [selectedIds]);

  const selectedSymptomNames = useMemo(() => {
    const idSet = new Set(selectedIds);
    return symptoms.filter((s) => idSet.has(s.id)).map((s) => s.name);
  }, [symptoms, selectedIds]);

  function handleToggleSymptom(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleClearSelection() {
    setSelectedIds([]);
    setPredictions([]);
  }

  function resetForm() {
    setEditingCheckId(null);
    setSelectedIds([]);
    setPatientLabel('Self Check');
    setNotes('');
    setPredictions([]);
  }

  async function handleSaveCheck() {
    if (selectedIds.length === 0) return;
    setSaving(true);
    setError('');

    try {
      const payload = {
        symptomIds: selectedIds,
        patientLabel,
        notes
      };

      if (editingCheckId) {
        const res = await api.updateCheck(editingCheckId, payload);
        setChecks((prev) =>
          prev.map((item) => (item.id === editingCheckId ? res.check : item))
        );
      } else {
        const res = await api.createCheck(payload);
        setChecks((prev) => [res.check, ...prev]);
      }
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleStartEdit(record) {
    setEditingCheckId(record.id);
    setSelectedIds(record.selected_symptom_ids || []);
    setPatientLabel(record.patient_label || 'Self Check');
    setNotes(record.notes || '');
    setActiveTab('checker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteCheck(deleteTarget.id);
      setChecks((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (editingCheckId === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const evalMetrics = health?.model?.evaluation?.selected_metrics;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="brand-title">
            MedCheck AI
            <span className="brand-badge">Clinical Triage Assistant</span>
          </h1>
          <p className="brand-subtitle">
            Symptom-to-disease ML prediction, Neon PostgreSQL check history, and NVIDIA Nemotron AI guidance.
          </p>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'checker' ? 'active' : ''}`}
            onClick={() => setActiveTab('checker')}
          >
            Symptom Checker
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'directory' ? 'active' : ''}`}
            onClick={() => setActiveTab('directory')}
          >
            Symptoms &amp; Diseases Directory
          </button>
        </nav>
      </header>

      {health && (
        <div className="status-strip">
          <div className="status-pills">
            <span className="status-pill">
              Database: <strong>Neon PostgreSQL ({health.database})</strong>
            </span>
            <span className="status-pill">
              ML Model: <strong>{health.model?.modelType?.replace(/_/g, ' ')}</strong>
            </span>
            {evalMetrics && (
              <span className="status-pill">
                Test Accuracy: <strong>{(evalMetrics.accuracy * 100).toFixed(1)}%</strong> · Top-3:{' '}
                <strong>{(evalMetrics.top3_accuracy * 100).toFixed(0)}%</strong> · Macro-F1:{' '}
                <strong>{evalMetrics.macro_f1}</strong>
              </span>
            )}
          </div>
          <span className="meta-text">Educational guidance only — not a substitute for clinical care.</span>
        </div>
      )}

      {error && <div className="alert-error">{error}</div>}

      {activeTab === 'checker' ? (
        <main className="workspace-grid">
          <div className="stack">
            <SymptomSelector
              symptoms={symptoms}
              selectedIds={selectedIds}
              onToggleSymptom={handleToggleSymptom}
              onClearAll={handleClearSelection}
              loading={loadingSymptoms}
              patientLabel={patientLabel}
              onPatientLabelChange={setPatientLabel}
              notes={notes}
              onNotesChange={setNotes}
              editingCheckId={editingCheckId}
              onCancelEdit={resetForm}
            />

            <CheckHistoryList
              checks={checks}
              loading={loadingChecks}
              editingCheckId={editingCheckId}
              onEditCheck={handleStartEdit}
              onRequestDelete={setDeleteTarget}
            />
          </div>

          <div className="stack">
            <PredictionPanel
              selectedCount={selectedIds.length}
              predictions={predictions}
              predicting={predicting}
              saving={saving}
              editingCheckId={editingCheckId}
              onSaveCheck={handleSaveCheck}
              onAskAiAboutPrediction={(disease) =>
                setQueuedPrompt(
                  `My top predicted condition is ${disease.name} (${disease.confidence}% confidence). What should I know about it and what precautions should I take?`
                )
              }
            />

            <AiChatbot
              selectedSymptomNames={selectedSymptomNames}
              predictions={predictions}
              queuedPrompt={queuedPrompt}
              onClearQueuedPrompt={() => setQueuedPrompt('')}
            />
          </div>
        </main>
      ) : (
        <main>
          <CatalogBrowser />
        </main>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Symptom Check?"
        message={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.patient_label}" (#${deleteTarget.id} — ${deleteTarget.predicted_disease_name})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Delete Record"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
