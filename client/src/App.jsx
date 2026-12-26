import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './services/api';
import SymptomCheckerView from './components/SymptomCheckerView';
import DirectoryView from './components/DirectoryView';
import CheckHistoryView from './components/CheckHistoryView';
import AiChatbot from './components/AiChatbot';
import ConfirmDialog from './components/ConfirmDialog';

export default function App() {
  const [activeTab, setActiveTab] = useState('checker');
  const [health, setHealth] = useState(null);
  const [symptoms, setSymptoms] = useState([]);
  const [loadingSymptoms, setLoadingSymptoms] = useState(true);
  const [checks, setChecks] = useState([]);
  const [loadingChecks, setLoadingChecks] = useState(true);

  const [selectedIds, setSelectedIds] = useState([]);
  const [patientLabel, setPatientLabel] = useState('Self Check');
  const [notes, setNotes] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState('');

  const loadBootstrapData = useCallback(async () => {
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
    loadBootstrapData();
  }, [loadBootstrapData]);

  // Real-time ML disease prediction as symptoms are selected/toggled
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
        if (!cancelled) setPredictions(res.predictions || []);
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

  function handleToggleSymptom(id) {
    setSavedToast('');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleClearSelection() {
    setSelectedIds([]);
    setPredictions([]);
  }

  async function handleCreateCheck() {
    if (selectedIds.length === 0) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.createCheck({
        symptomIds: selectedIds,
        patientLabel,
        notes
      });
      setChecks((prev) => [res.check, ...prev]);
      setSavedToast(
        `Saved check #${res.check.id} (${res.check.predicted_disease_name}, ${Math.round(
          Number(res.check.confidence)
        )}%) to Check History.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateCheck(id, payload) {
    const res = await api.updateCheck(id, payload);
    setChecks((prev) => prev.map((item) => (item.id === id ? res.check : item)));
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteCheck(deleteTarget.id);
      setChecks((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const selectedSymptomNames = useMemo(() => {
    const idSet = new Set(selectedIds);
    return symptoms.filter((s) => idSet.has(s.id)).map((s) => s.name);
  }, [symptoms, selectedIds]);

  const acc = health?.model?.evaluation?.selected_metrics?.accuracy;
  const classCount = health?.model?.datasetStats?.num_classes || 18;

  return (
    <div className="tp-shell">
      {/* Shared Clinical Header Shell */}
      <header className="tp-header">
        <div className="tp-header-inner">
          <button
            type="button"
            className="tp-brand"
            onClick={() => setActiveTab('checker')}
          >
            <img
              src="/logo.png"
              alt="Medical Symptom Checker logo"
              className="tp-brand-logo"
            />
            <span className="tp-brand-title" style={{ fontSize: 16 }}>Medical Symptom Checker</span>
          </button>

          <nav className="tp-nav" aria-label="Primary clinical views">
            <button
              type="button"
              className={`tp-nav-btn ${activeTab === 'checker' ? 'active' : ''}`}
              onClick={() => setActiveTab('checker')}
            >
              Symptom Checker
            </button>
            <button
              type="button"
              className={`tp-nav-btn ${activeTab === 'directory' ? 'active' : ''}`}
              onClick={() => setActiveTab('directory')}
            >
              Directory
            </button>
            <button
              type="button"
              className={`tp-nav-btn ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              Check History ({checks.length})
            </button>
            <button
              type="button"
              className={`tp-nav-btn ${activeTab === 'chatbot' ? 'active' : ''}`}
              onClick={() => setActiveTab('chatbot')}
            >
              AI Chatbot
            </button>
          </nav>

          <span className="tp-model-badge tabular-nums">
            <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden="true">
              neurology
            </span>
            <span>Naive Bayes</span>
            <span className="tp-badge-desktop-only"> · {classCount} Conditions</span>
            {acc ? ` · ${(acc * 100).toFixed(1)}%` : ''}
          </span>
        </div>
      </header>

      <main className="tp-main">
        {error && <div className="tp-alert-error">{error}</div>}

        {activeTab === 'checker' && (
          <SymptomCheckerView
            symptoms={symptoms}
            loadingSymptoms={loadingSymptoms}
            selectedIds={selectedIds}
            onToggleSymptom={handleToggleSymptom}
            onClearAll={handleClearSelection}
            patientLabel={patientLabel}
            onPatientLabelChange={setPatientLabel}
            notes={notes}
            onNotesChange={setNotes}
            predictions={predictions}
            predicting={predicting}
            saving={saving}
            savedToast={savedToast}
            onDismissToast={() => setSavedToast('')}
            onOpenHistory={() => setActiveTab('history')}
            onSaveCheck={handleCreateCheck}
            onAskAi={(prompt) => {
              setQueuedPrompt(prompt);
              setActiveTab('chatbot');
            }}
          />
        )}

        {activeTab === 'directory' && <DirectoryView />}

        {activeTab === 'history' && (
          <CheckHistoryView
            checks={checks}
            loadingChecks={loadingChecks}
            symptoms={symptoms}
            onNewCheck={() => setActiveTab('checker')}
            onUpdateCheck={handleUpdateCheck}
            onRequestDelete={setDeleteTarget}
          />
        )}

        <div style={{ display: activeTab === 'chatbot' ? 'block' : 'none' }}>
          <AiChatbot
            selectedSymptomNames={selectedSymptomNames}
            predictions={predictions}
            queuedPrompt={queuedPrompt}
            onClearQueuedPrompt={() => setQueuedPrompt('')}
            onBackToChecker={() => setActiveTab('checker')}
          />
        </div>
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this symptom check?"
        message={
          deleteTarget
            ? `Check #${deleteTarget.id} (${deleteTarget.predicted_disease_name}) and its AI summary will be permanently removed from your history.`
            : ''
        }
        confirmLabel="Confirm Removal"
        cancelLabel="Keep Record"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
