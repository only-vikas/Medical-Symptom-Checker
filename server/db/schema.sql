-- Medical Symptom Checker PostgreSQL Schema (Neon)

CREATE TABLE IF NOT EXISTS symptoms (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  severity_weight INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS diseases (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL,
  precautions TEXT NOT NULL,
  when_to_see_doctor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS disease_symptoms (
  disease_id INTEGER NOT NULL REFERENCES diseases(id) ON DELETE CASCADE,
  symptom_id INTEGER NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
  weight NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  PRIMARY KEY (disease_id, symptom_id)
);

CREATE TABLE IF NOT EXISTS symptom_checks (
  id SERIAL PRIMARY KEY,
  patient_label TEXT NOT NULL DEFAULT 'Self Check',
  selected_symptom_ids INTEGER[] NOT NULL,
  selected_symptom_names TEXT[] NOT NULL,
  predicted_disease_id INTEGER REFERENCES diseases(id) ON DELETE SET NULL,
  predicted_disease_name TEXT NOT NULL,
  confidence NUMERIC(5,2) NOT NULL,
  top_predictions JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_symptoms_name ON symptoms (name);
CREATE INDEX IF NOT EXISTS idx_diseases_name ON diseases (name);
CREATE INDEX IF NOT EXISTS idx_symptom_checks_created ON symptom_checks (created_at DESC);
