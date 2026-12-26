import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import SearchInput from './SearchInput';
import LoadingState from './LoadingState';
import SeverityBadge from './SeverityBadge';

export default function DirectoryView() {
  const [query, setQuery] = useState('');
  const [symptoms, setSymptoms] = useState([]);
  const [diseases, setDiseases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSymptom, setSelectedSymptom] = useState(null);

  const fetchGuide = useCallback(async (searchText) => {
    setLoading(true);
    setError('');
    try {
      const [disRes, symRes] = await Promise.all([
        api.getDiseases(searchText),
        api.getSymptoms(searchText)
      ]);
      setDiseases(disRes.diseases || []);
      setSymptoms(symRes.symptoms || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchGuide(query);
    }, 200);
    return () => clearTimeout(timer);
  }, [query, fetchGuide]);

  return (
    <>
      {/* Stitch Warm Editorial Hero Banner */}
      <section className="tp-hero">
        <div className="tp-hero-content">
          <h1 className="tp-display-lg">Understanding Your Symptoms</h1>
          <p className="tp-hero-subtitle">
            Plain-English explanations of common illnesses and everyday symptoms stored in Neon PostgreSQL to help you decide when to rest at home and when to call a doctor.
          </p>
          <div className="tp-hero-actions">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Look up a symptom or condition (e.g. fever, migraine)..."
              ariaLabel="Search symptoms and diseases"
            />
            <button
              type="button"
              className="tp-btn tp-btn-primary"
              onClick={() => fetchGuide(query)}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh Guide'}
            </button>
          </div>
        </div>
        <div>
          <img
            src="/images/patient_care_guide.jpg"
            alt="Clinician and patient reviewing health guide together"
            className="tp-hero-img"
          />
        </div>
      </section>

      {error && <div className="tp-alert-error">{error}</div>}

      {loading ? (
        <LoadingState variant="cards" message="Loading symptom and disease records..." />
      ) : (
        <>
          <section className="tp-section">
            <div className="tp-section-header">
              <h2 className="tp-headline-md">Common Conditions Explained</h2>
              <span className="tp-mono-sm tabular-nums">{diseases.length} conditions</span>
            </div>

            {diseases.length === 0 ? (
              <div className="tp-empty-box">
                No conditions matched "{query}".{' '}
                <button
                  type="button"
                  className="tp-btn tp-btn-secondary tp-btn-sm"
                  onClick={() => setQuery('')}
                  style={{ marginLeft: 8 }}
                >
                  Clear Search Filters
                </button>
              </div>
            ) : (
              <div className="tp-grid-2">
                {diseases.map((disease) => (
                  <article
                    key={disease.id}
                    className="tp-card"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <div className="tp-section" style={{ gap: 10 }}>
                      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <h3 className="tp-title-lg">{disease.name}</h3>
                          <span className="tp-mono-sm">{disease.category}</span>
                        </div>
                        <SeverityBadge severity={disease.severity} />
                      </header>
                      <p style={{ margin: 0, color: 'var(--tp-on-surface-variant)' }}>
                        <strong style={{ color: 'var(--tp-on-surface)' }}>What it feels like:</strong>{' '}
                        {disease.description}
                      </p>
                      <div className="tp-chip-list-tight">
                        {(disease.symptoms || []).map((s) => (
                          <span key={s.id} className="tp-glossary-pill" style={{ padding: '3px 10px' }}>
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="tp-advice-box">
                      <strong>Precautions:</strong> {disease.precautions}{' '}
                      <strong>See a doctor:</strong> {disease.when_to_see_doctor}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="tp-section">
            <div className="tp-section-header">
              <h2 className="tp-headline-md">Everyday Symptom Glossary</h2>
              <span className="tp-mono-sm tabular-nums">{symptoms.length} symptoms</span>
            </div>

            {symptoms.length === 0 ? (
              <div className="tp-empty-box">No symptoms matched "{query}".</div>
            ) : (
              <div className="tp-chip-list">
                {symptoms.map((sym) => {
                  const isActive = selectedSymptom?.id === sym.id;
                  return (
                    <button
                      key={sym.id}
                      type="button"
                      onClick={() => setSelectedSymptom(isActive ? null : sym)}
                      className={`tp-pool-chip ${isActive ? 'selected' : ''}`}
                      title={sym.description}
                    >
                      {sym.name}
                    </button>
                  );
                })}
              </div>
            )}

            {selectedSymptom && (
              <div className="tp-advice-box" style={{ padding: '12px 16px' }}>
                <strong>{selectedSymptom.name}</strong> ({selectedSymptom.category}):{' '}
                {selectedSymptom.description}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
