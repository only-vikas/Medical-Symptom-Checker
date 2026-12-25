/**
 * Canonical medical catalog shared between Neon PostgreSQL seeding
 * and dataset alignment. Kept clean and structured for extensibility.
 */

const SYMPTOMS = [
  { slug: 'fever', name: 'Fever', category: 'General', description: 'Elevated body temperature above 38°C (100.4°F).', severity_weight: 2 },
  { slug: 'chills', name: 'Chills', category: 'General', description: 'Feeling cold with shivering or trembling.', severity_weight: 2 },
  { slug: 'fatigue', name: 'Fatigue', category: 'General', description: 'Persistent tiredness or lack of energy.', severity_weight: 1 },
  { slug: 'body_aches', name: 'Body Aches', category: 'Musculoskeletal', description: 'Generalized muscle soreness or myalgia.', severity_weight: 1 },
  { slug: 'dry_cough', name: 'Dry Cough', category: 'Respiratory', description: 'Non-productive cough without mucus or phlegm.', severity_weight: 1 },
  { slug: 'productive_cough', name: 'Productive Cough', category: 'Respiratory', description: 'Cough producing mucus or sputum.', severity_weight: 2 },
  { slug: 'shortness_of_breath', name: 'Shortness of Breath', category: 'Respiratory', description: 'Difficulty breathing or feeling winded at rest or mild exertion.', severity_weight: 3 },
  { slug: 'wheezing', name: 'Wheezing', category: 'Respiratory', description: 'High-pitched whistling sound during breathing.', severity_weight: 2 },
  { slug: 'chest_tightness', name: 'Chest Tightness', category: 'Cardiovascular', description: 'Sensation of pressure or constriction in the chest.', severity_weight: 3 },
  { slug: 'sore_throat', name: 'Sore Throat', category: 'ENT', description: 'Pain, scratchiness, or irritation of the throat.', severity_weight: 1 },
  { slug: 'runny_nose', name: 'Runny Nose', category: 'ENT', description: 'Clear or thick nasal discharge (rhinorrhea).', severity_weight: 1 },
  { slug: 'nasal_congestion', name: 'Nasal Congestion', category: 'ENT', description: 'Stuffy or blocked nasal passages.', severity_weight: 1 },
  { slug: 'sneezing', name: 'Sneezing', category: 'ENT', description: 'Frequent involuntary expulsion of air through the nose.', severity_weight: 1 },
  { slug: 'loss_of_taste_smell', name: 'Loss of Taste or Smell', category: 'ENT', description: 'Sudden reduction or loss of taste or olfactory sense.', severity_weight: 2 },
  { slug: 'headache', name: 'Headache', category: 'Neurological', description: 'Pain or pressure anywhere in the head.', severity_weight: 1 },
  { slug: 'throbbing_unilateral_pain', name: 'One-Sided Throbbing Pain', category: 'Neurological', description: 'Pulsating headache localized primarily on one side.', severity_weight: 2 },
  { slug: 'light_sensitivity', name: 'Sensitivity to Light', category: 'Neurological', description: 'Discomfort or pain in bright light (photophobia).', severity_weight: 2 },
  { slug: 'dizziness', name: 'Dizziness', category: 'Neurological', description: 'Lightheadedness or spinning sensation (vertigo).', severity_weight: 2 },
  { slug: 'nausea', name: 'Nausea', category: 'Gastrointestinal', description: 'Queasy stomach or urge to vomit.', severity_weight: 1 },
  { slug: 'vomiting', name: 'Vomiting', category: 'Gastrointestinal', description: 'Forceful expulsion of stomach contents.', severity_weight: 2 },
  { slug: 'diarrhea', name: 'Diarrhea', category: 'Gastrointestinal', description: 'Frequent loose or watery bowel movements.', severity_weight: 2 },
  { slug: 'abdominal_cramps', name: 'Abdominal Cramps', category: 'Gastrointestinal', description: 'Spasmodic pain or cramping in the stomach area.', severity_weight: 2 },
  { slug: 'heartburn', name: 'Heartburn / Acid Reflux', category: 'Gastrointestinal', description: 'Burning sensation behind the breastbone rising toward the throat.', severity_weight: 1 },
  { slug: 'bloating', name: 'Bloating', category: 'Gastrointestinal', description: 'Feeling of fullness or swelling in the abdomen.', severity_weight: 1 },
  { slug: 'skin_rash', name: 'Skin Rash', category: 'Dermatological', description: 'Red, inflamed, or irritated patches on the skin.', severity_weight: 2 },
  { slug: 'itching', name: 'Itching', category: 'Dermatological', description: 'Pruritus or strong urge to scratch the skin.', severity_weight: 1 },
  { slug: 'hives', name: 'Hives / Welts', category: 'Dermatological', description: 'Raised, red, itchy welts appearing on the skin.', severity_weight: 2 },
  { slug: 'joint_pain', name: 'Joint Pain', category: 'Musculoskeletal', description: 'Aching or soreness in one or more joints.', severity_weight: 2 },
  { slug: 'joint_swelling', name: 'Joint Swelling', category: 'Musculoskeletal', description: 'Visible puffiness or stiffness around a joint.', severity_weight: 2 },
  { slug: 'burning_urination', name: 'Burning Urination', category: 'Urological', description: 'Pain or stinging sensation while urinating (dysuria).', severity_weight: 2 },
  { slug: 'frequent_urination', name: 'Frequent Urination', category: 'Urological', description: 'Needing to urinate much more often than usual.', severity_weight: 2 },
  { slug: 'excessive_thirst', name: 'Excessive Thirst', category: 'Metabolic', description: 'Persistent, unquenchable thirst (polydipsia).', severity_weight: 2 },
  { slug: 'facial_pressure', name: 'Facial / Sinus Pressure', category: 'ENT', description: 'Tenderness or fullness around cheeks, forehead, or eyes.', severity_weight: 1 },
  { slug: 'itchy_watery_eyes', name: 'Itchy Watery Eyes', category: 'ENT', description: 'Ocular irritation accompanied by tearing.', severity_weight: 1 },
  { slug: 'swollen_lymph_nodes', name: 'Swollen Lymph Nodes', category: 'General', description: 'Tender, enlarged glands in the neck or throat.', severity_weight: 2 },
  { slug: 'neck_stiffness', name: 'Neck Stiffness', category: 'Musculoskeletal', description: 'Tightness or reduced range of motion in neck muscles.', severity_weight: 2 }
];

const DISEASES = [
  {
    slug: 'common_cold',
    name: 'Common Cold',
    category: 'Respiratory / Viral',
    severity: 'Low',
    description: 'A mild viral infection of the upper respiratory tract primarily affecting the nose and throat.',
    precautions: 'Rest, stay hydrated, use saline nasal sprays, and wash hands frequently.',
    when_to_see_doctor: 'Consult a clinician if symptoms last beyond 10 days or high fever develops.',
    symptoms: { runny_nose: 0.95, sneezing: 0.90, nasal_congestion: 0.85, sore_throat: 0.75, dry_cough: 0.60, fatigue: 0.45 }
  },
  {
    slug: 'influenza',
    name: 'Influenza (Flu)',
    category: 'Respiratory / Viral',
    severity: 'Moderate',
    description: 'An acute viral infection causing systemic fever, muscle aches, fatigue, and respiratory symptoms.',
    precautions: 'Rest, fluids, fever management, and avoid close contact with others.',
    when_to_see_doctor: 'Seek prompt care for difficulty breathing, persistent chest pain, or high fever.',
    symptoms: { fever: 0.95, chills: 0.88, body_aches: 0.92, fatigue: 0.90, dry_cough: 0.78, headache: 0.72, sore_throat: 0.55 }
  },
  {
    slug: 'covid_19',
    name: 'COVID-19',
    category: 'Respiratory / Viral',
    severity: 'Moderate',
    description: 'Respiratory illness caused by SARS-CoV-2, notable for fever, dry cough, fatigue, and sensory loss.',
    precautions: 'Test, isolate per local guidance, monitor oxygen levels, and stay hydrated.',
    when_to_see_doctor: 'Seek emergency care immediately for shortness of breath or chest tightness.',
    symptoms: { fever: 0.85, dry_cough: 0.88, fatigue: 0.85, loss_of_taste_smell: 0.95, shortness_of_breath: 0.65, body_aches: 0.60, sore_throat: 0.50 }
  },
  {
    slug: 'seasonal_allergies',
    name: 'Allergic Rhinitis (Seasonal Allergies)',
    category: 'Allergy / Immunology',
    severity: 'Low',
    description: 'Immune hypersensitivity to airborne allergens such as pollen, dust mites, or pet dander.',
    precautions: 'Limit allergen exposure, keep windows closed during high pollen counts, consider antihistamines.',
    when_to_see_doctor: 'See a doctor if over-the-counter remedies fail or wheezing develops.',
    symptoms: { sneezing: 0.95, runny_nose: 0.90, itchy_watery_eyes: 0.95, nasal_congestion: 0.80, itching: 0.55 }
  },
  {
    slug: 'acute_sinusitis',
    name: 'Acute Sinusitis',
    category: 'ENT',
    severity: 'Low',
    description: 'Inflammation of the paranasal sinuses causing facial pressure, congestion, and headache.',
    precautions: 'Steam inhalation, warm compresses, saline irrigation, and adequate hydration.',
    when_to_see_doctor: 'Consult a physician if facial pain worsens after 7 days or high fever occurs.',
    symptoms: { facial_pressure: 0.95, nasal_congestion: 0.92, headache: 0.82, runny_nose: 0.70, fatigue: 0.50, fever: 0.45 }
  },
  {
    slug: 'strep_throat',
    name: 'Streptococcal Pharyngitis (Strep Throat)',
    category: 'Bacterial Infection',
    severity: 'Moderate',
    description: 'Bacterial throat infection caused by Group A Streptococcus requiring clinical testing and antibiotics.',
    precautions: 'Seek a rapid strep test, complete prescribed antibiotics, and soothe throat with warm liquids.',
    when_to_see_doctor: 'See a doctor promptly for sudden severe sore throat with fever and swollen glands.',
    symptoms: { sore_throat: 0.98, fever: 0.88, swollen_lymph_nodes: 0.90, headache: 0.55, chills: 0.50, nausea: 0.40 }
  },
  {
    slug: 'acute_bronchitis',
    name: 'Acute Bronchitis',
    category: 'Respiratory',
    severity: 'Moderate',
    description: 'Inflammation of the bronchial tubes leading to persistent productive cough and chest discomfort.',
    precautions: 'Avoid smoke and irritants, use a humidifier, rest, and drink warm fluids.',
    when_to_see_doctor: 'Seek medical evaluation if cough lasts over 3 weeks or produces blood-tinged sputum.',
    symptoms: { productive_cough: 0.95, chest_tightness: 0.75, fatigue: 0.72, wheezing: 0.65, shortness_of_breath: 0.55, fever: 0.45 }
  },
  {
    slug: 'pneumonia',
    name: 'Community-Acquired Pneumonia',
    category: 'Respiratory / Infection',
    severity: 'High',
    description: 'Lung parenchyma infection causing air sac inflammation, productive cough, fever, and breathing difficulty.',
    precautions: 'Requires timely medical assessment, chest imaging, and targeted antimicrobial therapy.',
    when_to_see_doctor: 'Seek urgent care for shortness of breath, chest tightness, high fever, or chills.',
    symptoms: { fever: 0.92, chills: 0.82, productive_cough: 0.90, shortness_of_breath: 0.88, chest_tightness: 0.80, fatigue: 0.78 }
  },
  {
    slug: 'asthma_flare',
    name: 'Asthma Exacerbation',
    category: 'Respiratory / Chronic',
    severity: 'High',
    description: 'Acute narrowing and inflammation of the airways triggered by allergens, cold air, or exertion.',
    precautions: 'Follow prescribed asthma action plan, avoid triggers, and keep rescue inhaler accessible.',
    when_to_see_doctor: 'Seek emergency care immediately if rescue inhaler does not relieve breathing difficulty.',
    symptoms: { wheezing: 0.96, shortness_of_breath: 0.95, chest_tightness: 0.88, dry_cough: 0.78 }
  },
  {
    slug: 'migraine',
    name: 'Migraine',
    category: 'Neurological',
    severity: 'Moderate',
    description: 'Recurring neurovascular headache often presenting with one-sided throbbing pain, light sensitivity, and nausea.',
    precautions: 'Rest in a dark, quiet room, hydrate, and track triggers like sleep or diet shifts.',
    when_to_see_doctor: 'Consult a doctor for sudden severe headaches or neurological changes like vision loss.',
    symptoms: { throbbing_unilateral_pain: 0.95, light_sensitivity: 0.92, nausea: 0.82, headache: 0.90, dizziness: 0.55 }
  },
  {
    slug: 'tension_headache',
    name: 'Tension Headache',
    category: 'Neurological',
    severity: 'Low',
    description: 'Common dull, band-like headache frequently linked to muscle tension, stress, or poor posture.',
    precautions: 'Practice stress reduction, gentle neck stretches, screen breaks, and stay hydrated.',
    when_to_see_doctor: 'See a healthcare provider if headaches become frequent or interfere with daily life.',
    symptoms: { headache: 0.96, neck_stiffness: 0.88, fatigue: 0.60 }
  },
  {
    slug: 'gastroenteritis',
    name: 'Viral Gastroenteritis',
    category: 'Gastrointestinal',
    severity: 'Moderate',
    description: 'Stomach and intestinal inflammation causing diarrhea, abdominal cramps, nausea, and vomiting.',
    precautions: 'Prioritize oral rehydration solutions, bland foods, and strict hand hygiene.',
    when_to_see_doctor: 'Seek medical care for signs of dehydration, persistent vomiting, or high fever.',
    symptoms: { diarrhea: 0.95, abdominal_cramps: 0.90, nausea: 0.88, vomiting: 0.85, fever: 0.55, fatigue: 0.60 }
  },
  {
    slug: 'gerd',
    name: 'Gastroesophageal Reflux Disease (GERD)',
    category: 'Gastrointestinal',
    severity: 'Low',
    description: 'Chronic acid reflux where stomach contents irritate the esophageal lining.',
    precautions: 'Eat smaller meals, avoid lying down within 3 hours of eating, and limit spicy/acidic foods.',
    when_to_see_doctor: 'Consult a physician for chest pain, trouble swallowing, or symptoms over twice weekly.',
    symptoms: { heartburn: 0.96, bloating: 0.78, nausea: 0.55, chest_tightness: 0.45, sore_throat: 0.40 }
  },
  {
    slug: 'urinary_tract_infection',
    name: 'Urinary Tract Infection (UTI)',
    category: 'Urological',
    severity: 'Moderate',
    description: 'Bacterial infection of the urinary bladder or urethra causing dysuria and urinary urgency.',
    precautions: 'Drink plenty of water and seek urinalysis for appropriate antibiotic treatment.',
    when_to_see_doctor: 'Seek prompt care if fever, chills, or lower back pain develop.',
    symptoms: { burning_urination: 0.98, frequent_urination: 0.95, abdominal_cramps: 0.65, fever: 0.45 }
  },
  {
    slug: 'contact_dermatitis',
    name: 'Allergic Contact Dermatitis / Urticaria',
    category: 'Dermatological',
    severity: 'Low',
    description: 'Localized skin reaction triggered by allergens or irritants resulting in rash, itching, and hives.',
    precautions: 'Wash exposed skin gently, avoid suspected triggers, and apply cool compresses.',
    when_to_see_doctor: 'Seek emergency care if hives accompany swelling of lips/tongue or shortness of breath.',
    symptoms: { skin_rash: 0.94, itching: 0.96, hives: 0.88 }
  },
  {
    slug: 'osteoarthritis',
    name: 'Osteoarthritis / Joint Flare',
    category: 'Musculoskeletal',
    severity: 'Low',
    description: 'Degenerative or inflammatory joint condition causing localized pain, swelling, and stiffness.',
    precautions: 'Balance low-impact activity with rest, apply heat/cold therapy, and maintain healthy joint load.',
    when_to_see_doctor: 'Consult a doctor if a joint becomes hot, severely swollen, or suddenly unusable.',
    symptoms: { joint_pain: 0.96, joint_swelling: 0.90, body_aches: 0.60, neck_stiffness: 0.50 }
  },
  {
    slug: 'type_2_diabetes_warning',
    name: 'Hyperglycemia / Diabetes Screening Alert',
    category: 'Metabolic / Endocrine',
    severity: 'Moderate',
    description: 'Elevated blood glucose presentation marked by excessive thirst, frequent urination, and fatigue.',
    precautions: 'Schedule fasting blood glucose / HbA1c testing and maintain balanced hydration.',
    when_to_see_doctor: 'Seek prompt medical evaluation, especially if accompanied by nausea or rapid breathing.',
    symptoms: { excessive_thirst: 0.96, frequent_urination: 0.92, fatigue: 0.82, dizziness: 0.55 }
  },
  {
    slug: 'vertigo_vestibular',
    name: 'Benign Vestibular Vertigo',
    category: 'Neurological / ENT',
    severity: 'Low',
    description: 'Inner-ear balance disturbance producing spinning dizziness, nausea, and unsteady posture.',
    precautions: 'Sit or lie down during episodes, move head slowly, and avoid sudden posture changes.',
    when_to_see_doctor: 'Seek urgent evaluation if dizziness occurs with slurred speech, weakness, or chest pain.',
    symptoms: { dizziness: 0.98, nausea: 0.82, vomiting: 0.55, headache: 0.45 }
  }
];

module.exports = { SYMPTOMS, DISEASES };
