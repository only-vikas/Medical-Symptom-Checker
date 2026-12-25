import { useState } from 'react';
import LoadingState from './LoadingState';
import SeverityBadge from './SeverityBadge';

export default function PredictionPanel({
  selectedCount,
  predictions,
  predicting,
  saving,
  editingCheckId,
  onSaveCheck,
  onAskAiAboutPrediction
}) {
  const [expandedSlug, setExpandedSlug] = useState(null);

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">2. ML Disease Predictions</h2>
          <p className="card-subtitle">
            Real-time classification powered by our trained Bernoulli Naive Bayes model.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={selectedCount === 0 || predicting || saving || predictions.length === 0}
          onClick={onSaveCheck}
        >
          {saving
            ? 'Saving...'
            : editingCheckId
              ? 'Update Check'
              : 'Save Symptom Check'}
        </button>
      </div>

      {selectedCount === 0 ? (
        <div className="empty-state">
          Select at least one symptom on the left to view matching conditions and disease details.
        </div>
      ) : predicting ? (
        <LoadingState message="Analyzing selected symptoms..." />
      ) : predictions.length === 0 ? (
        <div className="empty-state">No matching conditions found for the selected symptoms.</div>
      ) : (
        <div className="prediction-list">
          {predictions.map((item, idx) => {
            const isPrimary = idx === 0;
            const isExpanded = isPrimary || expandedSlug === item.slug;

            return (
              <article key={item.slug} className={`prediction-card ${isPrimary ? 'primary' : ''}`}>
                <div className="prediction-top">
                  <div>
                    <h3 className="prediction-name">
                      {idx + 1}. {item.name}
                    </h3>
                    <span className="meta-text">
                      {item.category} · {item.matchedCount}/{item.totalDiseaseSymptoms} key symptoms matched
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SeverityBadge severity={item.severity} />
                    <strong>{item.confidence.toFixed(1)}%</strong>
                  </div>
                </div>

                <div className="confidence-bar-track" aria-hidden="true">
                  <div
                    className="confidence-bar-fill"
                    style={{ width: `${Math.min(100, Math.max(4, item.confidence))}%` }}
                  />
                </div>

                {!isPrimary && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setExpandedSlug(isExpanded ? null : item.slug)}
                  >
                    {isExpanded ? 'Hide Details' : 'View Disease Info'}
                  </button>
                )}

                {isExpanded && (
                  <div className="disease-detail-box">
                    <p><strong>Overview:</strong> {item.description}</p>
                    <p><strong>Precautions:</strong> {item.precautions}</p>
                    <p><strong>When to see a doctor:</strong> {item.when_to_see_doctor}</p>
                    {item.matchedSymptoms?.length > 0 && (
                      <p>
                        <strong>Matched symptoms:</strong>{' '}
                        {item.matchedSymptoms.map((s) => s.name).join(', ')}
                      </p>
                    )}
                    {isPrimary && (
                      <div style={{ marginTop: 10 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onAskAiAboutPrediction(item)}
                        >
                          Ask NVIDIA Nemotron AI about {item.name}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
