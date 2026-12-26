const express = require('express');
const pool = require('../db/pool');
const { predictFromSymptomSlugs, getModelMetadata } = require('../services/mlPredictor');
const { streamMedicalChat } = require('../services/aiAdvisor');

const router = express.Router();

const MAX_QUERY_LEN = 100;
const MAX_LABEL_LEN = 80;
const MAX_NOTES_LEN = 500;
const MAX_SYMPTOMS_PER_CHECK = 36;

function parsePositiveIntIds(rawList) {
  if (!Array.isArray(rawList)) return null;
  const valid = [];
  const seen = new Set();
  for (const item of rawList) {
    const num = Number(item);
    if (!Number.isInteger(num) || num <= 0) {
      return null;
    }
    if (!seen.has(num)) {
      seen.add(num);
      valid.push(num);
    }
  }
  return valid;
}

function sanitizeSearchQuery(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, MAX_QUERY_LEN).replace(/[%_\\]/g, '\\$&');
}

function sanitizeText(raw, fallback, maxLen) {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().slice(0, maxLen);
  return cleaned || fallback;
}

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
      environment: process.env.NODE_ENV || 'development',
      model: getModelMetadata()
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 1. READ & SEARCH symptoms
router.get('/symptoms', async (req, res, next) => {
  try {
    const q = sanitizeSearchQuery(req.query.q);
    const { rows } = await pool.query(
      `SELECT id, slug, name, category, description, severity_weight
       FROM symptoms
       WHERE ($1 = '' OR name ILIKE $2 ESCAPE '\\' OR category ILIKE $2 ESCAPE '\\' OR description ILIKE $2 ESCAPE '\\')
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
    const q = sanitizeSearchQuery(req.query.q);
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
       WHERE ($1 = '' OR d.name ILIKE $2 ESCAPE '\\' OR d.category ILIKE $2 ESCAPE '\\' OR d.description ILIKE $2 ESCAPE '\\')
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
    const body = req.body || {};
    if (!Array.isArray(body.symptomIds)) {
      return res.status(400).json({ message: 'symptomIds must be an array of positive integers.' });
    }

    const symptomIds = parsePositiveIntIds(body.symptomIds);
    if (symptomIds === null) {
      return res.status(400).json({ message: 'symptomIds must contain only positive integers.' });
    }

    if (symptomIds.length === 0) {
      return res.json({ selectedSymptoms: [], predictions: [] });
    }

    if (symptomIds.length > MAX_SYMPTOMS_PER_CHECK) {
      return res.status(400).json({ message: `At most ${MAX_SYMPTOMS_PER_CHECK} symptoms can be submitted.` });
    }

    const result = await enrichPredictions(symptomIds);
    if (result.selectedSymptoms.length === 0) {
      return res.status(404).json({ message: 'None of the provided symptom IDs were found.' });
    }
    return res.json(result);
  } catch (err) {
    return next(err);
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
    const body = req.body || {};
    const symptomIds = parsePositiveIntIds(body.symptomIds);
    if (symptomIds === null || symptomIds.length === 0) {
      return res.status(400).json({ message: 'Please select at least one valid symptom.' });
    }
    if (symptomIds.length > MAX_SYMPTOMS_PER_CHECK) {
      return res.status(400).json({ message: `At most ${MAX_SYMPTOMS_PER_CHECK} symptoms allowed.` });
    }

    const patientLabel = sanitizeText(body.patientLabel, 'Self Check', MAX_LABEL_LEN);
    const notes = sanitizeText(body.notes, '', MAX_NOTES_LEN);
    if (patientLabel === null || notes === null) {
      return res.status(400).json({ message: 'patientLabel and notes must be strings.' });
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

    return res.status(201).json({ check: rows[0], predictions });
  } catch (err) {
    return next(err);
  }
});

// 3. UPDATE selected symptoms on an existing symptom check
router.put('/checks/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid check ID.' });
    }

    const body = req.body || {};
    const symptomIds = parsePositiveIntIds(body.symptomIds);
    if (symptomIds === null || symptomIds.length === 0) {
      return res.status(400).json({ message: 'Please keep at least one valid symptom.' });
    }
    if (symptomIds.length > MAX_SYMPTOMS_PER_CHECK) {
      return res.status(400).json({ message: `At most ${MAX_SYMPTOMS_PER_CHECK} symptoms allowed.` });
    }

    const patientLabel = sanitizeText(body.patientLabel, 'Self Check', MAX_LABEL_LEN);
    const notes = sanitizeText(body.notes, '', MAX_NOTES_LEN);
    if (patientLabel === null || notes === null) {
      return res.status(400).json({ message: 'patientLabel and notes must be strings.' });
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

    return res.json({ check: rows[0], predictions });
  } catch (err) {
    return next(err);
  }
});

// 4. DELETE a symptom check record
router.delete('/checks/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid check ID.' });
    }

    const { rowCount } = await pool.query('DELETE FROM symptom_checks WHERE id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ message: 'Symptom check record not found.' });
    }

    return res.json({ deletedId: id });
  } catch (err) {
    return next(err);
  }
});

// 5. AI Medical Chatbot powered by NVIDIA Nemotron via OpenRouter (SSE Streaming)
router.post('/chat', async (req, res) => {
  const { messages = [], context = {} } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ message: 'messages array is required.' });
  }

  const validMessages = messages.filter(
    (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim().length > 0
  );
  if (validMessages.length === 0) {
    return res.status(400).json({ message: 'At least one non-empty message is required.' });
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  try {
    await streamMedicalChat({
      messages: validMessages,
      context,
      signal: controller.signal,
      onToken: (token) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ token })}\n\n`);
        }
      }
    });
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    }
  } catch (err) {
    if (err.name !== 'AbortError' && !res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

module.exports = router;
