const express = require('express');
const pool = require('../db/pool');
const { predictFromSymptomSlugs, getModelMetadata } = require('../services/mlPredictor');
const { streamMedicalChat } = require('../services/aiAdvisor');

const router = express.Router();

/**
 * Helper: enriches ML probability outputs with full disease metadata from Neon DB
 * and calculates symptom overlap ratio for clinical transparency.
 */
async function enrichPredictions(symptomIds) {
  const { rows: selectedSymptoms } = await pool.query(
    'SELECT id, slug, name, category, severity_weight FROM symptoms WHERE id = ANY($1::int[]) ORDER BY name',
    [symptomIds]
  );

  if (selectedSymptoms.length === 0) {
    return { selectedSymptoms: [], predictions: [] };
  }

  const slugs = selectedSymptoms.map((s) => s.slug);
  const mlRanked = predictFromSymptomSlugs(slugs, 5);
  const topSlugs = mlRanked.map((p) => p.slug);

  const { rows: diseaseRows } = await pool.query(
    `SELECT d.*,
            COALESCE(
              json_agg(
                json_build_object('id', s.id, 'slug', s.slug, 'name', s.name, 'weight', ds.weight)
                ORDER BY ds.weight DESC
              ) FILTER (WHERE s.id IS NOT NULL),
              '[]'::json
            ) AS disease_symptoms
     FROM diseases d
     LEFT JOIN disease_symptoms ds ON ds.disease_id = d.id
     LEFT JOIN symptoms s ON s.id = ds.symptom_id
     WHERE d.slug = ANY($1::text[])
     GROUP BY d.id`,
    [topSlugs]
  );

  const diseaseBySlug = new Map(diseaseRows.map((d) => [d.slug, d]));
  const selectedIdSet = new Set(selectedSymptoms.map((s) => s.id));

  const predictions = mlRanked
    .map((item) => {
      const disease = diseaseBySlug.get(item.slug);
      if (!disease) return null;
      const matchedSymptoms = disease.disease_symptoms.filter((ds) => selectedIdSet.has(ds.id));
      return {
        id: disease.id,
        slug: disease.slug,
        name: disease.name,
        category: disease.category,
        severity: disease.severity,
        description: disease.description,
        precautions: disease.precautions,
        when_to_see_doctor: disease.when_to_see_doctor,
        confidence: item.confidence,
        matchedCount: matchedSymptoms.length,
        totalDiseaseSymptoms: disease.disease_symptoms.length,
        matchedSymptoms,
        allSymptoms: disease.disease_symptoms
      };
    })
    .filter(Boolean);

  return { selectedSymptoms, predictions };
}

router.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected',
      model: getModelMetadata()
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 1. READ & SEARCH symptoms
router.get('/symptoms', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const { rows } = await pool.query(
      `SELECT id, slug, name, category, description, severity_weight
       FROM symptoms
       WHERE ($1 = '' OR name ILIKE $2 OR category ILIKE $2 OR description ILIKE $2)
       ORDER BY category, name`,
      [q, `%${q}%`]
    );
    res.json({ symptoms: rows });
  } catch (err) {
    next(err);
  }
});

// 1. READ & SEARCH diseases (with linked symptoms)
router.get('/diseases', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const { rows } = await pool.query(
      `SELECT d.id, d.slug, d.name, d.category, d.description, d.severity,
              d.precautions, d.when_to_see_doctor,
              COALESCE(
                json_agg(
                  json_build_object('id', s.id, 'slug', s.slug, 'name', s.name, 'weight', ds.weight)
                  ORDER BY ds.weight DESC
                ) FILTER (WHERE s.id IS NOT NULL),
                '[]'::json
              ) AS symptoms
       FROM diseases d
       LEFT JOIN disease_symptoms ds ON ds.disease_id = d.id
       LEFT JOIN symptoms s ON s.id = ds.symptom_id
       WHERE ($1 = '' OR d.name ILIKE $2 OR d.category ILIKE $2 OR d.description ILIKE $2)
       GROUP BY d.id
       ORDER BY d.name`,
      [q, `%${q}%`]
    );
    res.json({ diseases: rows });
  } catch (err) {
    next(err);
  }
});

// Instant ML prediction preview (used during Create & Update)
router.post('/predict', async (req, res, next) => {
  try {
    const symptomIds = Array.isArray(req.body.symptomIds)
      ? req.body.symptomIds.map(Number).filter(Number.isInteger)
      : [];

    if (symptomIds.length === 0) {
      return res.json({ selectedSymptoms: [], predictions: [] });
    }

    const result = await enrichPredictions(symptomIds);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// 1. READ previous symptom checks
router.get('/checks', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, patient_label, selected_symptom_ids, selected_symptom_names,
              predicted_disease_id, predicted_disease_name, confidence,
              top_predictions, notes, created_at, updated_at
       FROM symptom_checks
       ORDER BY updated_at DESC, created_at DESC`
    );
    res.json({ checks: rows });
  } catch (err) {
    next(err);
  }
});

// 2. CREATE a new symptom check record
router.post('/checks', async (req, res, next) => {
  try {
    const symptomIds = Array.isArray(req.body.symptomIds)
      ? [...new Set(req.body.symptomIds.map(Number).filter(Number.isInteger))]
      : [];
    const patientLabel = (req.body.patientLabel || 'Self Check').trim() || 'Self Check';
    const notes = (req.body.notes || '').trim();

    if (symptomIds.length === 0) {
      return res.status(400).json({ message: 'Please select at least one symptom.' });
    }

    const { selectedSymptoms, predictions } = await enrichPredictions(symptomIds);
    if (selectedSymptoms.length === 0 || predictions.length === 0) {
      return res.status(400).json({ message: 'No valid symptoms matched.' });
    }

    const primary = predictions[0];
    const compactTop = predictions.slice(0, 3).map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      confidence: p.confidence,
      severity: p.severity
    }));

    const { rows } = await pool.query(
      `INSERT INTO symptom_checks (
         patient_label, selected_symptom_ids, selected_symptom_names,
         predicted_disease_id, predicted_disease_name, confidence,
         top_predictions, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       RETURNING *`,
      [
        patientLabel,
        selectedSymptoms.map((s) => s.id),
        selectedSymptoms.map((s) => s.name),
        primary.id,
        primary.name,
        primary.confidence,
        JSON.stringify(compactTop),
        notes
      ]
    );

    res.status(201).json({ check: rows[0], predictions });
  } catch (err) {
    next(err);
  }
});

// 3. UPDATE selected symptoms on an existing symptom check
router.put('/checks/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid check ID.' });
    }

    const symptomIds = Array.isArray(req.body.symptomIds)
      ? [...new Set(req.body.symptomIds.map(Number).filter(Number.isInteger))]
      : [];
    const patientLabel = (req.body.patientLabel || 'Self Check').trim() || 'Self Check';
    const notes = (req.body.notes || '').trim();

    if (symptomIds.length === 0) {
      return res.status(400).json({ message: 'Please keep at least one symptom.' });
    }

    const { selectedSymptoms, predictions } = await enrichPredictions(symptomIds);
    if (selectedSymptoms.length === 0 || predictions.length === 0) {
      return res.status(400).json({ message: 'No valid symptoms matched.' });
    }

    const primary = predictions[0];
    const compactTop = predictions.slice(0, 3).map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      confidence: p.confidence,
      severity: p.severity
    }));

    const { rows } = await pool.query(
      `UPDATE symptom_checks
       SET patient_label = $1,
           selected_symptom_ids = $2,
           selected_symptom_names = $3,
           predicted_disease_id = $4,
           predicted_disease_name = $5,
           confidence = $6,
           top_predictions = $7::jsonb,
           notes = $8,
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        patientLabel,
        selectedSymptoms.map((s) => s.id),
        selectedSymptoms.map((s) => s.name),
        primary.id,
        primary.name,
        primary.confidence,
        JSON.stringify(compactTop),
        notes,
        id
      ]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Symptom check record not found.' });
    }

    res.json({ check: rows[0], predictions });
  } catch (err) {
    next(err);
  }
});

// 4. DELETE a symptom check record
router.delete('/checks/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid check ID.' });
    }

    const { rowCount } = await pool.query('DELETE FROM symptom_checks WHERE id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ message: 'Symptom check record not found.' });
    }

    res.json({ deletedId: id });
  } catch (err) {
    next(err);
  }
});

// 5. AI Medical Chatbot powered by NVIDIA Nemotron via OpenRouter (SSE Streaming)
router.post('/chat', async (req, res) => {
  const { messages = [], context = {} } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ message: 'messages array is required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    await streamMedicalChat({
      messages,
      context,
      onToken: (token) => {
        res.write(`data: ${JSON.stringify({ token })}\n\n`);
      }
    });
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

module.exports = router;
