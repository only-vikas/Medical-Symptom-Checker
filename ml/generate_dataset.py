"""
Generates a clinically structured multi-symptom diagnostic dataset
aligned with the canonical 36 symptoms and 18 diseases in the application.

Each row represents a realistic patient presentation with primary symptoms,
optional secondary symptoms, and controlled diagnostic noise.
"""

import csv
import os
import random

SEED = 42
SAMPLES_PER_DISEASE = 50

SYMPTOM_SLUGS = [
    "fever", "chills", "fatigue", "body_aches", "dry_cough",
    "productive_cough", "shortness_of_breath", "wheezing", "chest_tightness",
    "sore_throat", "runny_nose", "nasal_congestion", "sneezing",
    "loss_of_taste_smell", "headache", "throbbing_unilateral_pain",
    "light_sensitivity", "dizziness", "nausea", "vomiting", "diarrhea",
    "abdominal_cramps", "heartburn", "bloating", "skin_rash", "itching",
    "hives", "joint_pain", "joint_swelling", "burning_urination",
    "frequent_urination", "excessive_thirst", "facial_pressure",
    "itchy_watery_eyes", "swollen_lymph_nodes", "neck_stiffness"
]

# Probability of each symptom presenting for a given condition
DISEASE_PROFILES = {
    "common_cold": {
        "runny_nose": 0.90, "sneezing": 0.85, "nasal_congestion": 0.82,
        "sore_throat": 0.65, "dry_cough": 0.45, "fatigue": 0.35
    },
    "influenza": {
        "fever": 0.92, "chills": 0.85, "body_aches": 0.90, "fatigue": 0.88,
        "dry_cough": 0.72, "headache": 0.68, "sore_throat": 0.45
    },
    "covid_19": {
        "fever": 0.80, "dry_cough": 0.84, "fatigue": 0.82,
        "loss_of_taste_smell": 0.88, "shortness_of_breath": 0.55,
        "body_aches": 0.52, "sore_throat": 0.40
    },
    "seasonal_allergies": {
        "sneezing": 0.92, "runny_nose": 0.88, "itchy_watery_eyes": 0.90,
        "nasal_congestion": 0.75, "itching": 0.45
    },
    "acute_sinusitis": {
        "facial_pressure": 0.92, "nasal_congestion": 0.88, "headache": 0.78,
        "runny_nose": 0.62, "fatigue": 0.45, "fever": 0.35
    },
    "strep_throat": {
        "sore_throat": 0.96, "fever": 0.85, "swollen_lymph_nodes": 0.88,
        "headache": 0.48, "chills": 0.45, "nausea": 0.32
    },
    "acute_bronchitis": {
        "productive_cough": 0.94, "chest_tightness": 0.72, "fatigue": 0.68,
        "wheezing": 0.58, "shortness_of_breath": 0.48, "fever": 0.35
    },
    "pneumonia": {
        "fever": 0.90, "chills": 0.80, "productive_cough": 0.88,
        "shortness_of_breath": 0.86, "chest_tightness": 0.78, "fatigue": 0.74
    },
    "asthma_flare": {
        "wheezing": 0.94, "shortness_of_breath": 0.92, "chest_tightness": 0.85,
        "dry_cough": 0.70
    },
    "migraine": {
        "throbbing_unilateral_pain": 0.92, "light_sensitivity": 0.90,
        "nausea": 0.78, "headache": 0.88, "dizziness": 0.45
    },
    "tension_headache": {
        "headache": 0.95, "neck_stiffness": 0.85, "fatigue": 0.52
    },
    "gastroenteritis": {
        "diarrhea": 0.92, "abdominal_cramps": 0.88, "nausea": 0.85,
        "vomiting": 0.80, "fever": 0.48, "fatigue": 0.52
    },
    "gerd": {
        "heartburn": 0.95, "bloating": 0.75, "nausea": 0.48,
        "chest_tightness": 0.38, "sore_throat": 0.32
    },
    "urinary_tract_infection": {
        "burning_urination": 0.96, "frequent_urination": 0.92,
        "abdominal_cramps": 0.58, "fever": 0.35
    },
    "contact_dermatitis": {
        "skin_rash": 0.92, "itching": 0.94, "hives": 0.84
    },
    "osteoarthritis": {
        "joint_pain": 0.95, "joint_swelling": 0.88, "body_aches": 0.52,
        "neck_stiffness": 0.42
    },
    "type_2_diabetes_warning": {
        "excessive_thirst": 0.94, "frequent_urination": 0.90,
        "fatigue": 0.78, "dizziness": 0.48
    },
    "vertigo_vestibular": {
        "dizziness": 0.96, "nausea": 0.78, "vomiting": 0.48, "headache": 0.38
    }
}


def generate():
    rng = random.Random(SEED)
    out_dir = os.path.join(os.path.dirname(__file__), "dataset")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "symptom_disease_dataset.csv")

    rows = []
    for disease, profile in DISEASE_PROFILES.items():
        for _ in range(SAMPLES_PER_DISEASE):
            row = {}
            active_count = 0
            for slug in SYMPTOM_SLUGS:
                base_prob = profile.get(slug, 0.015)  # small background noise
                present = 1 if rng.random() < base_prob else 0
                row[slug] = present
                active_count += present

            # Guarantee at least two signature symptoms in every patient record
            if active_count < 2:
                top_symptoms = sorted(profile.items(), key=lambda kv: kv[1], reverse=True)
                for slug, _ in top_symptoms[:2]:
                    row[slug] = 1

            row["disease"] = disease
            rows.append(row)

    rng.shuffle(rows)

    fieldnames = SYMPTOM_SLUGS + ["disease"]
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Generated {len(rows)} samples across {len(DISEASE_PROFILES)} diseases -> {out_path}")


if __name__ == "__main__":
    generate()
