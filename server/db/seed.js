const fs = require('fs');
const path = require('path');
const pool = require('./pool');
const { SYMPTOMS, DISEASES } = require('./clinicalCatalog');

async function seedDatabase() {
  const client = await pool.connect();

  try {
    console.log('Connecting to Neon PostgreSQL...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query('BEGIN');
    await client.query(schemaSql);

    // Upsert symptoms
    const symptomIdBySlug = new Map();
    for (const s of SYMPTOMS) {
      const res = await client.query(
        `INSERT INTO symptoms (slug, name, category, description, severity_weight)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           description = EXCLUDED.description,
           severity_weight = EXCLUDED.severity_weight
         RETURNING id`,
        [s.slug, s.name, s.category, s.description, s.severity_weight]
      );
      symptomIdBySlug.set(s.slug, res.rows[0].id);
    }

    // Upsert diseases and their symptom weights
    for (const d of DISEASES) {
      const res = await client.query(
        `INSERT INTO diseases (slug, name, category, description, severity, precautions, when_to_see_doctor)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           description = EXCLUDED.description,
           severity = EXCLUDED.severity,
           precautions = EXCLUDED.precautions,
           when_to_see_doctor = EXCLUDED.when_to_see_doctor
         RETURNING id`,
        [d.slug, d.name, d.category, d.description, d.severity, d.precautions, d.when_to_see_doctor]
      );
      const diseaseId = res.rows[0].id;

      await client.query('DELETE FROM disease_symptoms WHERE disease_id = $1', [diseaseId]);

      for (const [symptomSlug, weight] of Object.entries(d.symptoms)) {
        const symptomId = symptomIdBySlug.get(symptomSlug);
        if (!symptomId) {
          throw new Error(`Unknown symptom slug "${symptomSlug}" on disease "${d.slug}"`);
        }
        await client.query(
          `INSERT INTO disease_symptoms (disease_id, symptom_id, weight)
           VALUES ($1, $2, $3)`,
          [diseaseId, symptomId, weight]
        );
      }
    }

    await client.query('COMMIT');
    console.log(`Seeded ${SYMPTOMS.length} symptoms and ${DISEASES.length} diseases to Neon PostgreSQL.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seedDatabase();
