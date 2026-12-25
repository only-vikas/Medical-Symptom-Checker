import { useEffect, useState } from 'react';
import { api } from '../services/api';
import SearchInput from './SearchInput';
import LoadingState from './LoadingState';
import SeverityBadge from './SeverityBadge';

export default function CatalogBrowser() {
  const [symptomQuery, setSymptomQuery] = useState('');
  const [diseaseQuery, setDiseaseQuery] = useState('');
  const [symptoms, setSymptoms] = useState([]);
  const [diseases, setDiseases] = useState([]);
  const [loadingSymptoms, setLoadingSymptoms] = useState(true);
  const [loadingDiseases, setLoadingDiseases] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoadingSymptoms(true);
      try {
        const data = await api.getSymptoms(symptomQuery);
        if (active) {
          setSymptoms(data.symptoms || []);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingSymptoms(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [symptomQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoadingDiseases(true);
      try {
        const data = await api.getDiseases(diseaseQuery);
        if (active) {
          setDiseases(data.diseases || []);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingDiseases(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [diseaseQuery]);

  return (
    <div className="stack">
      {error && <div className="alert-error">{error}</div>}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Diseases & Medical Conditions ({diseases.length})</h2>
            <p className="card-subtitle">
              Browse and search conditions stored in Neon PostgreSQL with linked symptoms and clinical precautions.
            </p>
          </div>
          <div style={{ minWidth: 280 }}>
            <SearchInput
              value={diseaseQuery}
              onChange={setDiseaseQuery}
              placeholder="Search diseases or categories..."
              ariaLabel="Search diseases"
            />
          </div>
        </div>

        {loadingDiseases ? (
          <LoadingState message="Searching diseases..." />
        ) : diseases.length === 0 ? (
          <div className="empty-state">No diseases matched "{diseaseQuery}".</div>
        ) : (
          <div className="catalog-grid">
            {diseases.map((disease) => (
              <article key={disease.id} className="catalog-card">
                <div className="prediction-top">
                  <h3 className="prediction-name">{disease.name}</h3>
                  <SeverityBadge severity={disease.severity} />
                </div>
                <div className="meta-text" style={{ marginBottom: 8 }}>{disease.category}</div>
                <p style={{ fontSize: '0.85rem', margin: '0 0 8px' }}>{disease.description}</p>
                <p className="meta-text" style={{ margin: '0 0 6px' }}>
                  <strong>Precautions:</strong> {disease.precautions}
                </p>
                <p className="meta-text" style={{ margin: '0 0 8px' }}>
                  <strong>See a doctor:</strong> {disease.when_to_see_doctor}
                </p>
                <div className="selected-pills" style={{ marginTop: 6 }}>
                  {(disease.symptoms || []).map((s) => (
                    <span key={s.id} className="selected-pill">
                      {s.name}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Symptom Records ({symptoms.length})</h2>
            <p className="card-subtitle">
              Canonical symptom features used across both PostgreSQL records and the ML classifier.
            </p>
          </div>
          <div style={{ minWidth: 280 }}>
            <SearchInput
              value={symptomQuery}
              onChange={setSymptomQuery}
              placeholder="Search symptoms..."
              ariaLabel="Search symptoms directory"
            />
          </div>
        </div>

        {loadingSymptoms ? (
          <LoadingState message="Searching symptoms..." />
        ) : symptoms.length === 0 ? (
          <div className="empty-state">No symptoms matched "{symptomQuery}".</div>
        ) : (
          <div className="catalog-grid">
            {symptoms.map((sym) => (
              <article key={sym.id} className="catalog-card">
                <div className="prediction-top">
                  <h3 className="prediction-name">{sym.name}</h3>
                  <span className="brand-badge">{sym.category}</span>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '6px 0 0' }}>
                  {sym.description}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
