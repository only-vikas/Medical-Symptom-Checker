# Medical Symptom Checker

A full-stack React.js, Express/Node.js, and PostgreSQL (Neon) application for checking symptoms, predicting likely medical conditions using a custom-trained Machine Learning classifier, persisting diagnostic check history (full CRUD), and consulting an NVIDIA Nemotron AI medical assistant.

## Architecture Overview

- **`client/`**: React.js (Vite) single-page application built from scratch with modular components, custom hooks, and clean CSS design tokens.
- **`server/`**: Express.js REST API connecting to Neon PostgreSQL, serving trained ML predictions, and streaming/handling AI guidance via OpenRouter (`nvidia/nemotron-3.5-super-vl:free`).
- **`ml/`**: Supervised medical symptom dataset (`ml/dataset/symptom_disease_dataset.csv`), training/evaluation pipeline (`ml/train.py`), and exported model artifact (`ml/trained_model.json`).
