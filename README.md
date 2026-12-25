# MedCheck AI — Medical Symptom Checker

A full-stack **React.js + Express.js + Neon PostgreSQL + Custom ML + NVIDIA Nemotron AI** clinical symptom checker built from scratch with minimal dependencies and clean separation of concerns.

## Architecture Overview

```
React Client (client/)  ──[/api proxy]──▶  Express REST API (server/)
                                                ├── Neon PostgreSQL (pg Pool)
                                                ├── Trained ML Predictor (ml/trained_model.json)
                                                └── OpenRouter Streaming AI (nvidia/nemotron-3.5-super-vl:free)
```

### 1. Frontend (`client/`)
Built from scratch using React 19 + Vite and custom CSS tokens (no UI frameworks):
- **Symptom Records & Directory (`CatalogBrowser.jsx`)**: Searchable catalog of 36 symptoms and 18 diseases with loading states, severity badges, precautions, and guidance.
- **Symptom Check & Instant Predictions (`SymptomSelector.jsx`, `PredictionPanel.jsx`)**: Select symptoms by search/category, get instant ML predictions, inspect matched symptoms & disease details, and persist checks.
- **Symptom Update (`CheckHistoryList.jsx`)**: Edit any saved check's symptoms — predictions recalculate live and update in Neon PostgreSQL (`PUT /api/checks/:id`).
- **Record Removal (`ConfirmDialog.jsx`)**: Accessible confirmation dialog before deleting any saved check (`DELETE /api/checks/:id`).
- **AI Medical Chatbot (`AiChatbot.jsx`)**: Live SSE-streaming clinical assistant powered by NVIDIA Nemotron via OpenRouter, automatically grounded on selected symptoms and ML predictions.

### 2. Backend (`server/`)
Minimal Express.js API:
- `GET /api/health` — Database connectivity & trained ML evaluation metrics
- `GET /api/symptoms?q=` — Read & search symptoms
- `GET /api/diseases?q=` — Read & search diseases with linked symptom weights
- `POST /api/predict` — Real-time disease prediction from symptom IDs
- `GET /api/checks` — List saved symptom checks
- `POST /api/checks` — Create and persist a new symptom check
- `PUT /api/checks/:id` — Update selected symptoms & recalculate diagnosis
- `DELETE /api/checks/:id` — Remove a saved symptom check
- `POST /api/chat` — Stream NVIDIA Nemotron AI responses over SSE

### 3. Machine Learning Pipeline (`ml/`)
- `ml/generate_dataset.py` generates 900 multi-symptom patient records across 18 diseases (`ml/dataset/symptom_disease_dataset.csv`).
- `ml/train.py` validates data, performs a stratified 80/20 train/test split before fitting, trains & compares **Bernoulli Naive Bayes** and **Softmax Logistic Regression** from scratch, and exports the top-scoring model artifact (`ml/trained_model.json`).
- **Held-out Test Metrics** (`bernoulli_naive_bayes`): `97.78%` Accuracy, `100%` Top-3 Accuracy, `0.9774` Macro-F1.

### 4. PostgreSQL Schema (`server/db/schema.sql`)
- `symptoms` — 36 canonical symptom features
- `diseases` — 18 medical conditions with severity, precautions, and doctor guidance
- `disease_symptoms` — Many-to-many clinical association weights
- `symptom_checks` — Persistent user check history (`selected_symptom_ids`, `predicted_disease_name`, `confidence`, `top_predictions`, `notes`, timestamps)

## Local Setup

1. Configure `.env` in the repository root (see `.env.example`):
   ```env
   DATABASE_URL=postgresql://...
   OPENROUTER_API_KEY=sk-or-v1-...
   OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   ```
2. Seed Neon PostgreSQL:
   ```bash
   cd server && npm install && npm run db:seed
   ```
3. (Optional) Retrain the ML model:
   ```bash
   python ml/generate_dataset.py && python ml/train.py
   ```
4. Start backend and frontend in separate terminals:
   ```bash
   cd server && npm run dev
   cd client && npm install && npm run dev
   ```
