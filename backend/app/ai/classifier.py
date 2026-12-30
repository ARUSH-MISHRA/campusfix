"""
Complaint category classifier.

Method (genuine ML, runs fully offline):
  * Text features: TF-IDF on words (1-2 grams) + TF-IDF on character n-grams (3-5).
    Character n-grams make the model robust to spelling mistakes and Hinglish
    ("paani", "pani", "leakage", "leak ho rahi").
  * Model: multinomial Logistic Regression -> gives a probability per category.
  * Explanation: for the predicted category we multiply each word's TF-IDF value by
    the model weight for that category and show the words that pushed the
    prediction the most ("sparks", "wire" -> Electrical).
  * Evaluation: 5-fold stratified cross-validation accuracy is computed at training
    time so we can honestly report how good the model is.
"""
from __future__ import annotations

from datetime import datetime, timezone

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import FeatureUnion, Pipeline

# Below this probability we tell the admin the prediction is uncertain.
LOW_CONFIDENCE_THRESHOLD = 0.40


def _build_pipeline() -> Pipeline:
    features = FeatureUnion([
        ("word", TfidfVectorizer(lowercase=True, ngram_range=(1, 2), sublinear_tf=True,
                                 stop_words="english", min_df=1)),
        ("char", TfidfVectorizer(lowercase=True, analyzer="char_wb", ngram_range=(3, 5),
                                 sublinear_tf=True, min_df=1)),
    ])
    model = LogisticRegression(C=8.0, max_iter=3000)
    return Pipeline([("features", features), ("clf", model)])


class CategoryClassifier:
    def __init__(self) -> None:
        self.pipeline: Pipeline | None = None
        self.metrics: dict = {}

    def train(self, texts: list[str], labels: list[str]) -> dict:
        """Train the model and compute cross-validated accuracy."""
        pipeline = _build_pipeline()

        # Cross-validation (only if every class has enough samples)
        counts = {label: labels.count(label) for label in set(labels)}
        n_splits = min(5, min(counts.values()))
        cv_accuracy = None
        if n_splits >= 2:
            cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
            scores = cross_val_score(_build_pipeline(), texts, labels, cv=cv, scoring="accuracy")
            cv_accuracy = float(np.mean(scores))

        pipeline.fit(texts, labels)
        self.pipeline = pipeline
        self.metrics = {
            "cv_accuracy": cv_accuracy,
            "cv_folds": n_splits,
            "n_samples": len(texts),
            "class_counts": dict(sorted(counts.items())),
            "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        return self.metrics

    def _keywords(self, text: str, class_index: int, top_k: int = 5) -> list[dict]:
        """Words that contributed most to the predicted class (explainable AI)."""
        features: FeatureUnion = self.pipeline.named_steps["features"]
        clf: LogisticRegression = self.pipeline.named_steps["clf"]
        word_vec: TfidfVectorizer = features.transformer_list[0][1]

        word_x = word_vec.transform([text])          # sparse 1 x n_words
        n_words = len(word_vec.vocabulary_)
        weights = clf.coef_[class_index][:n_words]   # word features come first in the union
        contrib = word_x.multiply(weights).toarray()[0]
        names = word_vec.get_feature_names_out()

        order = np.argsort(contrib)[::-1]
        result = []
        for idx in order[:top_k]:
            if contrib[idx] <= 0:
                break
            result.append({"term": str(names[idx]), "weight": round(float(contrib[idx]), 3)})
        return result

    def predict(self, text: str) -> dict:
        """Return the predicted category, confidence, top-3 alternatives and keywords."""
        if self.pipeline is None:
            raise RuntimeError("Classifier is not trained")
        probs = self.pipeline.predict_proba([text])[0]
        classes = self.pipeline.classes_
        order = np.argsort(probs)[::-1]
        best = int(order[0])
        return {
            "category": str(classes[best]),
            "confidence": round(float(probs[best]), 4),
            "low_confidence": bool(probs[best] < LOW_CONFIDENCE_THRESHOLD),
            "top": [{"category": str(classes[i]), "probability": round(float(probs[i]), 4)}
                    for i in order[:3]],
            "keywords": self._keywords(text, best),
        }
