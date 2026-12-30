"""
AIEngine: one object that owns all AI models used by the API.

    engine.analyze(title, description, location, urgency, candidates)
        -> category prediction, priority prediction, summary, similar complaints

Models are trained when the server starts (takes ~1-2 seconds) on the seed
dataset plus every admin-verified complaint in the database. An admin can
retrain at any time from the "AI Model" page, so corrections made by admins
make the AI smarter.
"""
from __future__ import annotations

import threading

from .classifier import CategoryClassifier
from .duplicates import find_similar
from .priority import PriorityPredictor
from .summarizer import summarize
from .training_data import SEED_SAMPLES


def build_text(title: str, description: str) -> str:
    """The model reads the title and description together."""
    return f"{title or ''}. {description or ''}".strip()


class AIEngine:
    def __init__(self) -> None:
        self.classifier = CategoryClassifier()
        self.priority = PriorityPredictor()
        self.info: dict = {}
        self._lock = threading.Lock()

    @property
    def ready(self) -> bool:
        return self.classifier.pipeline is not None and self.priority.pipeline is not None

    def train(self, extra_category: list[tuple[str, str]] | None = None,
              extra_priority: list[tuple[str, str]] | None = None) -> dict:
        """Train both models on seed data + verified examples from the database."""
        extra_category = extra_category or []
        extra_priority = extra_priority or []

        cat_texts = [s[0] for s in SEED_SAMPLES] + [t for t, _ in extra_category]
        cat_labels = [s[1] for s in SEED_SAMPLES] + [c for _, c in extra_category]
        pri_texts = [s[0] for s in SEED_SAMPLES] + [t for t, _ in extra_priority]
        pri_labels = [s[2] for s in SEED_SAMPLES] + [p for _, p in extra_priority]

        classifier = CategoryClassifier()
        metrics = classifier.train(cat_texts, cat_labels)
        priority = PriorityPredictor()
        priority.train(pri_texts, pri_labels)

        with self._lock:
            self.classifier = classifier
            self.priority = priority
            self.info = {
                **metrics,
                "seed_samples": len(SEED_SAMPLES),
                "verified_category_samples": len(extra_category),
                "verified_priority_samples": len(extra_priority),
                "priority_samples": len(pri_texts),
                "methods": {
                    "classification": "TF-IDF (word 1-2 grams + char 3-5 grams) + Logistic Regression",
                    "priority": "Hybrid: Logistic Regression severity estimate (50%) + "
                                "rule-based risk score (50%)",
                    "duplicates": "TF-IDF cosine similarity + location/category match",
                    "summary": "Extractive TF-IDF sentence ranking",
                },
            }
        return self.info

    def analyze(self, title: str, description: str, location: str | None = None,
                urgency: str = "normal", candidates: list[dict] | None = None,
                category_override: str | None = None) -> dict:
        """Run every AI feature on one complaint. All outputs are PREDICTIONS."""
        text = build_text(title, description)
        cat = self.classifier.predict(text)
        category = category_override or cat["category"]
        pri = self.priority.predict(text, category, urgency)
        summary = summarize(title, description, category, location)
        duplicates = find_similar(
            {"text": text, "location": location, "category": category},
            candidates or [],
        )
        return {
            "category": cat,
            "priority": pri,
            "summary": summary,
            "duplicates": duplicates,
            "disclaimer": "These are AI model predictions, not verified facts. "
                          "An administrator reviews and can correct them.",
        }


# Single shared instance used by the whole backend
engine = AIEngine()
