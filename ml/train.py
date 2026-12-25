"""
Medical Symptom Classifier Training & Evaluation Pipeline

Implements from-scratch supervised ML classification:
1. Dataset schema validation & missing-value audit
2. Stratified train/test split (80/20) BEFORE fitting any model parameters
3. Trains and compares two models:
   - Bernoulli Naive Bayes (with Laplace smoothing)
   - Multinomial Logistic Regression (Softmax + L2 regularization)
4. Evaluates Accuracy, Top-3 Accuracy, and Macro F1-Score on the held-out test set
5. Exports the winning trained model artifact to ml/trained_model.json
"""

import csv
import json
import math
import os
import random
from collections import defaultdict
from datetime import datetime, timezone

SEED = 42
TEST_RATIO = 0.20


def load_and_validate_dataset(csv_path):
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        if "disease" not in fieldnames:
            raise ValueError("Dataset must contain a 'disease' target column.")
        feature_names = [col for col in fieldnames if col != "disease"]

        samples = []
        skipped_null = 0
        for row in reader:
            target = (row.get("disease") or "").strip()
            if not target:
                skipped_null += 1
                continue
            try:
                vec = [int(row[feat]) for feat in feature_names]
            except (KeyError, ValueError, TypeError):
                skipped_null += 1
                continue
            if any(v not in (0, 1) for v in vec):
                skipped_null += 1
                continue
            samples.append((vec, target))

    return feature_names, samples, skipped_null


def stratified_split(samples, test_ratio=0.20, seed=42):
    rng = random.Random(seed)
    by_class = defaultdict(list)
    for vec, label in samples:
        by_class[label].append((vec, label))

    train_set, test_set = [], []
    for label, group in sorted(by_class.items()):
        rng.shuffle(group)
        split_idx = max(1, int(round(len(group) * (1.0 - test_ratio))))
        train_set.extend(group[:split_idx])
        test_set.extend(group[split_idx:])

    rng.shuffle(train_set)
    rng.shuffle(test_set)
    return train_set, test_set


def softmax(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]


class BernoulliNaiveBayes:
    def __init__(self, alpha=1.0):
        self.alpha = alpha
        self.classes = []
        self.log_priors = []
        self.log_prob_pos = []
        self.log_prob_neg = []

    def fit(self, train_data, classes, num_features):
        self.classes = list(classes)
        class_idx = {c: i for i, c in enumerate(self.classes)}
        counts = [0] * len(self.classes)
        feat_counts = [[0] * num_features for _ in self.classes]

        for vec, label in train_data:
            c_i = class_idx[label]
            counts[c_i] += 1
            for j, val in enumerate(vec):
                if val == 1:
                    feat_counts[c_i][j] += 1

        n_total = len(train_data)
        self.log_priors = [math.log(c / n_total) for c in counts]
        self.log_prob_pos = []
        self.log_prob_neg = []
        for c_i, c_count in enumerate(counts):
            pos_row = []
            neg_row = []
            denom = c_count + 2.0 * self.alpha
            for j in range(num_features):
                p = (feat_counts[c_i][j] + self.alpha) / denom
                pos_row.append(math.log(p))
                neg_row.append(math.log(1.0 - p))
            self.log_prob_pos.append(pos_row)
            self.log_prob_neg.append(neg_row)

    def predict_proba(self, vec):
        logits = []
        for c_i in range(len(self.classes)):
            score = self.log_priors[c_i]
            pos = self.log_prob_pos[c_i]
            neg = self.log_prob_neg[c_i]
            for j, val in enumerate(vec):
                score += pos[j] if val == 1 else neg[j]
            logits.append(score)
        return softmax(logits)

    def export_params(self):
        return {
            "alpha": self.alpha,
            "log_priors": self.log_priors,
            "log_prob_pos": self.log_prob_pos,
            "log_prob_neg": self.log_prob_neg,
        }


class SoftmaxLogisticRegression:
    def __init__(self, lr=0.25, l2=0.005, epochs=350):
        self.lr = lr
        self.l2 = l2
        self.epochs = epochs
        self.classes = []
        self.weights = []
        self.biases = []

    def fit(self, train_data, classes, num_features):
        self.classes = list(classes)
        num_classes = len(self.classes)
        class_idx = {c: i for i, c in enumerate(self.classes)}
        self.weights = [[0.0] * num_features for _ in range(num_classes)]
        self.biases = [0.0] * num_classes
        n = len(train_data)

        for _ in range(self.epochs):
            grad_w = [[0.0] * num_features for _ in range(num_classes)]
            grad_b = [0.0] * num_classes

            for vec, label in train_data:
                probs = self.predict_proba(vec)
                target_i = class_idx[label]
                for c_i in range(num_classes):
                    err = probs[c_i] - (1.0 if c_i == target_i else 0.0)
                    grad_b[c_i] += err
                    for j, val in enumerate(vec):
                        if val:
                            grad_w[c_i][j] += err

            inv_n = 1.0 / n
            for c_i in range(num_classes):
                self.biases[c_i] -= self.lr * (grad_b[c_i] * inv_n)
                for j in range(num_features):
                    reg = self.l2 * self.weights[c_i][j]
                    self.weights[c_i][j] -= self.lr * (grad_w[c_i][j] * inv_n + reg)

    def predict_proba(self, vec):
        logits = []
        for c_i in range(len(self.classes)):
            w = self.weights[c_i]
            z = self.biases[c_i] + sum(w[j] for j, v in enumerate(vec) if v)
            logits.append(z)
        return softmax(logits)

    def export_params(self):
        return {
            "weights": self.weights,
            "biases": self.biases,
        }


def evaluate_model(model, test_data, classes):
    tp = defaultdict(int)
    fp = defaultdict(int)
    fn = defaultdict(int)
    correct = 0
    top3_correct = 0

    for vec, true_label in test_data:
        probs = model.predict_proba(vec)
        ranked = sorted(zip(classes, probs), key=lambda x: x[1], reverse=True)
        pred_label = ranked[0][0]
        top3_labels = {lbl for lbl, _ in ranked[:3]}

        if pred_label == true_label:
            correct += 1
            tp[true_label] += 1
        else:
            fp[pred_label] += 1
            fn[true_label] += 1

        if true_label in top3_labels:
            top3_correct += 1

    n = len(test_data)
    f1_scores = []
    for c in classes:
        denom = 2 * tp[c] + fp[c] + fn[c]
        f1_scores.append((2 * tp[c] / denom) if denom > 0 else 0.0)

    return {
        "accuracy": round(correct / n, 4),
        "top3_accuracy": round(top3_correct / n, 4),
        "macro_f1": round(sum(f1_scores) / len(classes), 4),
    }


def main():
    base_dir = os.path.dirname(__file__)
    csv_path = os.path.join(base_dir, "dataset", "symptom_disease_dataset.csv")
    out_path = os.path.join(base_dir, "trained_model.json")

    feature_names, samples, skipped_null = load_and_validate_dataset(csv_path)
    classes = sorted({label for _, label in samples})

    train_data, test_data = stratified_split(samples, test_ratio=TEST_RATIO, seed=SEED)

    nb_model = BernoulliNaiveBayes(alpha=1.0)
    nb_model.fit(train_data, classes, len(feature_names))
    nb_metrics = evaluate_model(nb_model, test_data, classes)

    lr_model = SoftmaxLogisticRegression(lr=0.35, l2=0.002, epochs=400)
    lr_model.fit(train_data, classes, len(feature_names))
    lr_metrics = evaluate_model(lr_model, test_data, classes)

    print("Evaluation on held-out test set:")
    print(f"  Bernoulli Naive Bayes       -> {nb_metrics}")
    print(f"  Softmax Logistic Regression -> {lr_metrics}")

    if lr_metrics["macro_f1"] >= nb_metrics["macro_f1"]:
        selected_name = "softmax_logistic_regression"
        selected_model = lr_model
        selected_metrics = lr_metrics
    else:
        selected_name = "bernoulli_naive_bayes"
        selected_model = nb_model
        selected_metrics = nb_metrics

    artifact = {
        "model_type": selected_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_stats": {
            "total_rows": len(samples),
            "skipped_invalid_rows": skipped_null,
            "train_rows": len(train_data),
            "test_rows": len(test_data),
            "num_features": len(feature_names),
            "num_classes": len(classes),
        },
        "evaluation": {
            "selected_model": selected_name,
            "selected_metrics": selected_metrics,
            "comparison": {
                "bernoulli_naive_bayes": nb_metrics,
                "softmax_logistic_regression": lr_metrics,
            },
        },
        "features": feature_names,
        "classes": classes,
        "params": selected_model.export_params(),
    }

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(artifact, f, indent=2)

    print(f"Saved trained model ({selected_name}) -> {out_path}")


if __name__ == "__main__":
    main()
