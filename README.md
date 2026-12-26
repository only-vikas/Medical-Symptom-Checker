# Medical Symptom Checker

A full-stack **React.js + Express.js + Neon PostgreSQL + Custom Machine Learning + NVIDIA Nemotron AI** clinical symptom checker and triage application built from scratch with minimal dependencies and clean separation of concerns.

---

## Architecture & Tech Stack

The application follows a decoupled three-tier architecture: a React SPA built from scratch without external UI component libraries, a stateless Express REST/SSE API layer, a Neon Serverless PostgreSQL persistence store, and an offline-trained supervised ML classifier served in-memory for sub-millisecond inference.

```mermaid
flowchart LR
  UI["React 19 SPA (Vite + Custom CSS)\nclient/"] -->|"/api (Vite Dev Proxy)"| API["Express.js REST & SSE Server\nserver/index.js"]
  API -->|"SQL Queries (pg Pool)"| DB[("Neon PostgreSQL\n4 Normalized Tables")]
  API -->|"In-Memory Inference"| ML["Trained Bernoulli Naive Bayes\nml/trained_model.json"]
  API -->|"HTTPS SSE Stream"| AI["OpenRouter API\nnvidia/nemotron-3.5-super-vl:free"]
```

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 6, Custom CSS Design Tokens | Component-driven UI built from scratch with custom state management, accessible dialogs, and skeleton loaders |
| **Backend** | Node.js 22, Express 4, `pg`, `cors`, `dotenv` | RESTful CRUD endpoints, query filtering, ML enrichment, and Server-Sent Events (SSE) AI streaming |
| **Database** | PostgreSQL (Neon Tech Serverless) | Relational catalog of symptoms/diseases and persistent symptom check history |
| **Machine Learning** | Python 3 (Standard Library), `ml/train.py` | Dataset generation, stratified 80/20 split, model comparison, and JSON artifact export (`97.78%` test accuracy) |
| **Generative AI** | OpenRouter (`nvidia/nemotron-3.5-super-vl:free`) | Context-aware clinical guidance chatbot grounded on active symptoms and ML predictions |

---

## Key Features

1. **Symptom Records & Directory (Read & Search + Loading States)**
   - Browse and search **36 canonical symptoms** and **18 medical conditions** persisted in Neon PostgreSQL.
   - Displays structured skeleton loading states during API fetches and offers an interactive symptom glossary with category details.
2. **Interactive Symptom Check & Live ML Diagnosis (Create)**
   - Filter symptoms by category (`Respiratory`, `ENT`, `Neurological`, `Gastrointestinal`, etc.) or keyword search.
   - Real-time ML classification predicts top matching conditions with confidence scores, care urgency badges (`Home care first`, `Rest & monitor`, `See a doctor today`), clinical descriptions, precautions, and doctor-visit criteria.
   - Persist checks with custom labels and notes to Neon PostgreSQL.
3. **Inline Symptom Update & Instant Re-Ranking (Update)**
   - Select any saved record in **Check History** to edit its label, notes, or symptom pills in a split-pane editor.
   - Disease suggestions recalculate live via `/api/predict` as symptoms are toggled before saving updates via `PUT /api/checks/:id`.
4. **Safe Record Removal (Delete)**
   - Clicking **Delete Record** opens an accessible confirmation dialog (`role="alertdialog"`) preventing accidental data loss before issuing `DELETE /api/checks/:id`.
5. **Trained ML Classifier + NVIDIA Nemotron AI Chatbot**
   - Supervised ML model trained from scratch on 900 patient presentation samples (`ml/dataset/symptom_disease_dataset.csv`).
   - Dedicated **AI Chatbot** tab streams real-time explanations from NVIDIA Nemotron grounded on the user's currently selected symptoms and top ML matches.

---

## Screenshots & Feature Walkthrough

### 1. Symptom Checker (Create & Live ML Prediction)
Users search or filter symptoms across 10 clinical categories, toggle symptom pills, attach optional labels/notes, view ranked ML predictions with clinical guidance, and save checks to Neon PostgreSQL.

![Symptom Checker](docs/screenshots/symptom-checker.jpg)

### 2. Symptoms & Diseases Directory (Read, Search & Loading State)
A searchable patient guide presenting all 18 conditions, associated symptom pills, care urgency badges, precautions, and a clickable symptom glossary backed by PostgreSQL `ILIKE` search queries.

![Directory](docs/screenshots/directory.jpg)

### 3. Check History & Inline Symptom Management (Update & Delete)
A split 7/5 workspace displaying saved checks from Neon PostgreSQL alongside an inline symptom editor that updates AI suggestions instantaneously and guards deletion behind a confirmation modal.

![Check History](docs/screenshots/check-history.jpg)

### 4. AI Medical Assistant (NVIDIA Nemotron Live Stream)
Accessible directly from the top navigation bar (or via **"Ask AI about [Condition]"** on any prediction card), this view streams responses over SSE while keeping selected symptom context visible.

![AI Chatbot](docs/screenshots/ai-chatbot.png)

---

## Project User Workflow

```mermaid
flowchart TD
  Start["Open Symptom Checker Tab"] --> Select["Search / Filter & Toggle Symptom Pills"]
  Select -->|"POST /api/predict"| Predict["View Ranked ML Conditions & Clinical Guidance"]
  Predict -->|"Click Save Check (POST /api/checks)"| Persist[("Saved in Neon PostgreSQL")]
  Predict -->|"Click Ask AI about Condition"| Chat["Switch to AI Chatbot Tab & Stream Nemotron Guidance"]
  Persist --> History["Open Check History Tab"]
  History -->|"Click Edit"| Edit["Toggle Symptoms -> Live Re-Prediction -> Save Updated Check (PUT /api/checks/:id)"]
  History -->|"Click Delete Record"| Confirm{"Confirm Removal Dialog"}
  Confirm -->|"Keep Record"| History
  Confirm -->|"Confirm (DELETE /api/checks/:id)"| Removed["Record Removed from DB"]
```

---

## Database Schema & Interaction Design

The Neon PostgreSQL schema ([`server/db/schema.sql`](server/db/schema.sql)) separates the **3NF clinical reference catalog** (`symptoms`, `diseases`, `disease_symptoms`) from **user diagnostic logs** (`symptom_checks`).

### Entity-Relationship Diagram

```mermaid
erDiagram
  SYMPTOMS {
    serial id PK
    text slug UK
    text name
    text category
    text description
    integer severity_weight
  }
  DISEASES {
    serial id PK
    text slug UK
    text name
    text category
    text description
    text severity
    text precautions
    text when_to_see_doctor
  }
  DISEASE_SYMPTOMS {
    integer disease_id PK, FK
    integer symptom_id PK, FK
    numeric weight
  }
  SYMPTOM_CHECKS {
    serial id PK
    text patient_label
    integer_array selected_symptom_ids
    text_array selected_symptom_names
    integer predicted_disease_id FK
    text predicted_disease_name
    numeric confidence
    jsonb top_predictions
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  DISEASES ||--o{ DISEASE_SYMPTOMS : "has clinical weights"
  SYMPTOMS ||--o{ DISEASE_SYMPTOMS : "mapped to"
  DISEASES |o--o{ SYMPTOM_CHECKS : "primary prediction"
```

### Design Decisions & Interaction Flow
- **Catalog Integrity & Idempotent Seeding**: `symptoms.slug` and `diseases.slug` act as canonical keys shared with the ML dataset (`ml/train.py`). Running `npm run db:seed` executes `INSERT ... ON CONFLICT (slug) DO UPDATE`, keeping Neon data synchronized without duplicate rows.
- **Fast Search & History Reads**: Dedicated B-tree indexes (`idx_symptoms_name`, `idx_diseases_name`, `idx_symptom_checks_created`) optimize search lookups and reverse-chronological history queries.
- **Denormalized Snapshot on `symptom_checks`**: Storing `selected_symptom_ids`, `selected_symptom_names`, `predicted_disease_name`, `confidence`, and `top_predictions` (`JSONB`) ensures historical check cards render in a single query without complex multi-table joins, while `predicted_disease_id` maintains referential linkage (`ON DELETE SET NULL`).
- **CRUD Lifecycle**:
  - **Read**: `GET /api/symptoms?q=` and `GET /api/diseases?q=` aggregate linked symptoms via `json_agg(...)` for the Directory.
  - **Create**: `POST /api/checks` validates symptom IDs, runs ML inference, enriches metadata from `diseases`, and inserts a new row into `symptom_checks`.
  - **Update**: `PUT /api/checks/:id` recalculates predictions for the edited `symptomIds`, updates `updated_at = NOW()`, and returns the refreshed record.
  - **Delete**: `DELETE /api/checks/:id` removes the row after user confirmation in the UI dialog.

---

## Machine Learning Pipeline

The ML module (`ml/`) trains a supervised multi-class classifier from scratch using Python's standard library:

1. **Dataset Generation (`ml/generate_dataset.py`)**: Produces **900** balanced clinical samples (50 per condition across 18 diseases) over **36** binary symptom features in `ml/dataset/symptom_disease_dataset.csv`.
2. **Strict Featurization & Evaluation (`ml/train.py`)**:
   - Validates schema and audits for invalid/null rows.
   - Performs a **stratified 80/20 train/test split** (720 train / 180 test) before fitting any parameters.
   - Trains and benchmarks two models on the held-out test set:

| Model | Test Accuracy | Top-3 Accuracy | Macro-F1 | Selected |
| :--- | :---: | :---: | :---: | :---: |
| **Bernoulli Naive Bayes** ($\alpha = 1.0$) | **97.78%** | **100.0%** | **0.9774** | **Yes** |
| Softmax Logistic Regression (L2 reg.) | 97.22% | 100.0% | 0.9717 | — |

3. **Artifact Serving (`ml/trained_model.json` -> `server/services/mlPredictor.js`)**: Exports learned log-priors and feature log-likelihoods to JSON so the Node.js backend computes calibrated softmax probabilities in memory with zero external ML runtime overhead.

---

## Project Structure

```text
Medical Symptom Checker/
├── .env.example                          # Environment variable template (secrets kept in local .env)
├── .gitignore                            # Ignores .env, node_modules, dist, and Python cache
├── README.md
├── docs/
│   └── screenshots/                      # UI walkthrough screenshots
│       ├── ai-chatbot.png
│       ├── check-history.jpg
│       ├── directory.jpg
│       └── symptom-checker.jpg
├── ml/
│   ├── dataset/
│   │   └── symptom_disease_dataset.csv   # 900-row labeled diagnostic dataset
│   ├── generate_dataset.py               # Reproducible dataset generator
│   ├── train.py                          # Stratified split, training, evaluation & JSON export
│   └── trained_model.json                # Exported Bernoulli Naive Bayes artifact & metrics
├── server/
│   ├── package.json
│   ├── index.js                          # Express app entry point, CORS & error handler
│   ├── db/
│   │   ├── clinicalCatalog.js            # Canonical 36 symptoms & 18 diseases definitions
│   │   ├── pool.js                       # Neon PostgreSQL connection pool
│   │   ├── schema.sql                    # Relational DDL (tables & indexes)
│   │   └── seed.js                       # Idempotent schema creation & data seeding script
│   ├── routes/
│   │   └── api.js                        # REST & SSE routes (/api/*)
│   └── services/
│       ├── aiAdvisor.js                  # OpenRouter NVIDIA Nemotron streaming integration
│       └── mlPredictor.js                # In-memory ML inference & ranking
└── client/
    ├── index.html                        # Fonts, favicon & document metadata
    ├── package.json
    ├── vite.config.js                    # Vite dev server & /api proxy to Express
    ├── public/
    │   ├── logo.png                      # Application logo & favicon
    │   └── images/                       # Editorial hero illustrations
    └── src/
        ├── main.jsx
        ├── App.jsx                       # Root layout, navigation tabs & shared state
        ├── services/
        │   └── api.js                    # Fetch wrapper & SSE stream reader
        ├── styles/
        │   └── app.css                   # Custom design tokens & responsive layout styles
        └── components/
            ├── AiChatbot.jsx             # Dedicated NVIDIA Nemotron streaming chat view
            ├── CheckHistoryView.jsx      # Saved checks list + live inline symptom editor
            ├── ConfirmDialog.jsx         # Accessible delete confirmation modal
            ├── DirectoryView.jsx         # Searchable diseases & symptom glossary view
            ├── LoadingState.jsx          # Skeleton card & inline loading states
            ├── SearchInput.jsx           # Controlled search bar with single clear button
            ├── SeverityBadge.jsx         # Care urgency badge (Low / Moderate / High)
            └── SymptomCheckerView.jsx    # Symptom selector & live ML prediction cards
```

---

## API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Verifies Neon PostgreSQL connectivity and returns trained ML evaluation metrics |
| `GET` | `/api/symptoms?q=` | Lists or searches symptoms by name, category, or description |
| `GET` | `/api/diseases?q=` | Lists or searches diseases with aggregated symptom associations |
| `POST` | `/api/predict` | Runs live ML inference on `{ symptomIds }` and returns ranked disease details |
| `GET` | `/api/checks` | Retrieves all saved symptom check records ordered by most recently updated |
| `POST` | `/api/checks` | Creates and persists a new symptom check in Neon PostgreSQL |
| `PUT` | `/api/checks/:id` | Updates selected symptoms/label/notes and recalculates diagnosis in Neon |
| `DELETE` | `/api/checks/:id` | Deletes a symptom check record by ID |
| `POST` | `/api/chat` | Streams NVIDIA Nemotron AI responses (`text/event-stream`) grounded on active context |

---

## Local Setup

### 1. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root and populate your credentials:

```env
DATABASE_URL=postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies & Seed Neon PostgreSQL
```bash
cd server
npm install
npm run db:seed
```

### 3. (Optional) Regenerate Dataset & Retrain the ML Model
```bash
python ml/generate_dataset.py
python ml/train.py
```

### 4. Run Backend and Frontend
In terminal 1 (Express API on port `5000`):
```bash
cd server
npm run dev
```

In terminal 2 (React Vite dev server on port `5173`):
```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Deploying on Render (Backend + Frontend)

This repository includes a [`render.yaml`](render.yaml) Blueprint to deploy both services on Render, or you can configure them manually in the Render Dashboard:

### Option A: Deploy via `render.yaml` Blueprint
1. Push your repository to GitHub and open **Render Dashboard -> New -> Blueprint**.
2. Select `only-vikas/Medical-Symptom-Checker`.
3. Provide the prompted secret environment variables (`DATABASE_URL`, `OPENROUTER_API_KEY`, `CLIENT_ORIGIN`, `VITE_API_URL`).

### Option B: Manual Setup on Render

#### 1. Deploy Backend (Render Web Service)
- **Root Directory**: *(leave blank — repo root, so `server/` can read `ml/trained_model.json`)*
- **Runtime**: `Node`
- **Build Command**: `cd server && npm install`
- **Start Command**: `cd server && npm start`
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `DATABASE_URL=<your Neon PostgreSQL connection string>`
  - `OPENROUTER_API_KEY=<your OpenRouter API key>`
  - `OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free`
  - `CLIENT_ORIGIN=https://<your-frontend>.onrender.com`

#### 2. Deploy Frontend (Render Static Site)
- **Root Directory**: *(leave blank)*
- **Build Command**: `cd client && npm install && npm run build`
- **Publish Directory**: `client/dist`
- **Rewrite Rule**: `/*` -> `/index.html` (`Rewrite`)
- **Environment Variables**:
  - `VITE_API_URL=https://<your-backend>.onrender.com`

> After deploying the Static Site, copy its `https://...onrender.com` URL back into the Backend's `CLIENT_ORIGIN` variable (comma-separated if multiple origins) and redeploy/save so CORS allows browser requests.

### Automated Tests
Run the end-to-end API & edge-case suite (Node's built-in test runner):
```bash
cd server
npm test
```

---

> **Medical Disclaimer:** This application is built for educational and demonstration purposes only. ML predictions and AI assistant responses are informational and not a substitute for professional medical diagnosis or emergency care.
