const fs = require('fs');
const path = require('path');

const MODEL_PATH = path.resolve(__dirname, '../../ml/trained_model.json');

let cachedModel = null;

function loadModel() {
  if (cachedModel) return cachedModel;
  if (!fs.existsSync(MODEL_PATH)) {
    throw new Error(`Trained ML model artifact not found at ${MODEL_PATH}. Run "python ml/train.py" first.`);
  }
  const raw = fs.readFileSync(MODEL_PATH, 'utf8');
  cachedModel = JSON.parse(raw);
  return cachedModel;
}

function softmax(logits) {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((z) => Math.exp(z - maxLogit));
  const sum = exps.reduce((acc, v) => acc + v, 0);
  return exps.map((e) => e / sum);
}

/**
 * Predicts likely diseases from an array of canonical symptom slugs
 * using the trained model exported by ml/train.py.
 */
function predictFromSymptomSlugs(selectedSlugs = [], topK = 5) {
  const model = loadModel();
  if (!Array.isArray(selectedSlugs) || selectedSlugs.length === 0) {
    return [];
  }

  const activeSet = new Set(selectedSlugs);
  const featureVector = model.features.map((slug) => (activeSet.has(slug) ? 1 : 0));

  let logits;
  if (model.model_type === 'bernoulli_naive_bayes') {
    const { log_priors, log_prob_pos, log_prob_neg } = model.params;
    logits = model.classes.map((_, cIdx) => {
      let score = log_priors[cIdx];
      const pos = log_prob_pos[cIdx];
      const neg = log_prob_neg[cIdx];
      for (let j = 0; j < featureVector.length; j += 1) {
        score += featureVector[j] === 1 ? pos[j] : neg[j];
      }
      return score;
    });
  } else if (model.model_type === 'softmax_logistic_regression') {
    const { weights, biases } = model.params;
    logits = model.classes.map((_, cIdx) => {
      let z = biases[cIdx];
      const w = weights[cIdx];
      for (let j = 0; j < featureVector.length; j += 1) {
        if (featureVector[j] === 1) z += w[j];
      }
      return z;
    });
  } else {
    throw new Error(`Unsupported model_type: ${model.model_type}`);
  }

  const probs = softmax(logits);
  return model.classes
    .map((slug, idx) => ({
      slug,
      probability: probs[idx],
      confidence: Number((probs[idx] * 100).toFixed(2))
    }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, topK);
}

function getModelMetadata() {
  const model = loadModel();
  return {
    modelType: model.model_type,
    trainedAt: model.trained_at,
    datasetStats: model.dataset_stats,
    evaluation: model.evaluation
  };
}

module.exports = {
  predictFromSymptomSlugs,
  getModelMetadata
};
