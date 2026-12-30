"""
Priority prediction: a HYBRID of machine learning and transparent rules.

1. ML part  - Logistic Regression trained on labelled complaints predicts the
              probability of Low / Medium / High / Critical. We convert this into
              an expected severity score between 0 and 1.
2. Rule part - a risk score built from:
                 * category base risk (electrical faults are riskier than a broken chair)
                 * safety / urgency keywords found in the text ("spark", "injured", "flood")
                 * the urgency level the student selected
3. Final score = 0.5 * ML score + 0.5 * rule score  ->  mapped to a priority level.

Every factor that influenced the result is returned so the admin can see WHY
the AI suggested a priority (the admin can always override it).
"""
from __future__ import annotations

import re

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, Pipeline

LEVELS = ["Low", "Medium", "High", "Critical"]
LEVEL_VALUE = {"Low": 0.1, "Medium": 0.4, "High": 0.7, "Critical": 1.0}

CATEGORY_RISK = {
    "Electrical": 0.55,
    "Water Leakage": 0.45,
    "Streetlights": 0.40,
    "Roads & Pathways": 0.38,
    "Washroom": 0.35,
    "Waste & Dustbins": 0.30,
    "Classroom Maintenance": 0.25,
    "Other": 0.25,
}

# (regex pattern, weight, human readable reason)
CRITICAL_TERMS = [
    (r"\bspark", 0.30, "sparking"), (r"\bshock", 0.30, "electric shock"),
    (r"electrocut", 0.35, "electrocution risk"), (r"short circuit", 0.25, "short circuit"),
    (r"(live|exposed|open) wir", 0.30, "exposed wire"), (r"\bfire\b", 0.35, "fire"),
    (r"\bsmoke\b", 0.25, "smoke"), (r"burning", 0.20, "burning"),
    (r"injur", 0.30, "injury"), (r"\bblood", 0.30, "injury"), (r"\bfell\b|\bfall", 0.15, "fall risk"),
    (r"collaps", 0.30, "collapse"), (r"\bflood", 0.25, "flooding"),
    (r"gas leak", 0.40, "gas leak"), (r"emergency", 0.25, "emergency"),
    (r"danger", 0.20, "danger"), (r"accident", 0.20, "accident risk"),
    (r"current lag", 0.30, "electric shock"), (r"manhole", 0.25, "open manhole"),
    (r"unsafe", 0.15, "unsafe"), (r"snake", 0.30, "snake"), (r"stuck", 0.20, "people stuck"),
]
HIGH_TERMS = [
    (r"leak", 0.08, "leakage"), (r"overflow", 0.10, "overflowing"), (r"broken|toot", 0.06, "broken"),
    (r"not working|kaam nahi", 0.06, "not working"), (r"\bdark|andhera", 0.10, "darkness"),
    (r"slipper", 0.12, "slippery floor"), (r"sewage|badbu|smell|stink", 0.08, "bad smell / sewage"),
    (r"block", 0.06, "blocked"), (r"urgent|asap|immediately", 0.12, "marked urgent"),
    (r"since (two|three|\d+) days|(\d+|teen|do) din", 0.10, "pending for days"),
    (r"no water|pani nahi", 0.15, "no water supply"), (r"hostel", 0.04, "affects hostel residents"),
    (r"many students|all students", 0.08, "affects many students"), (r"girls", 0.05, "safety of girls"),
]
LOW_TERMS = [
    (r"\bminor\b", -0.10, "minor issue"), (r"\bsmall\b", -0.08, "small issue"),
    (r"cosmetic|paint|faded", -0.08, "cosmetic"), (r"sometimes", -0.05, "occasional"),
    (r"slight", -0.06, "slight"), (r"need more|suggest", -0.08, "suggestion / request"),
]
URGENCY_ADJUST = {
    "low": (-0.10, "student said it can wait"),
    "normal": (0.0, None),
    "urgent": (0.15, "student marked it urgent / safety risk"),
}


def score_to_level(score: float) -> str:
    if score >= 0.72:
        return "Critical"
    if score >= 0.50:
        return "High"
    if score >= 0.30:
        return "Medium"
    return "Low"


class PriorityPredictor:
    def __init__(self) -> None:
        self.pipeline: Pipeline | None = None

    def train(self, texts: list[str], labels: list[str]) -> None:
        features = FeatureUnion([
            ("word", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
        ])
        self.pipeline = Pipeline([
            ("features", features),
            ("clf", LogisticRegression(C=4.0, max_iter=3000)),
        ])
        self.pipeline.fit(texts, labels)

    def _rule_score(self, text: str, category: str, urgency: str) -> tuple[float, list[dict]]:
        text_l = text.lower()
        factors: list[dict] = []
        base = CATEGORY_RISK.get(category, 0.25)
        factors.append({"factor": f"Category risk: {category}", "impact": round(base, 2)})

        score = base
        seen: set[str] = set()
        critical_total = 0.0
        for pattern, weight, reason in CRITICAL_TERMS:
            if re.search(pattern, text_l) and reason not in seen:
                seen.add(reason)
                critical_total += weight
                factors.append({"factor": f"Safety keyword: {reason}", "impact": weight})
        score += min(critical_total, 0.5)

        other_total = 0.0
        for pattern, weight, reason in HIGH_TERMS + LOW_TERMS:
            if re.search(pattern, text_l) and reason not in seen:
                seen.add(reason)
                other_total += weight
                factors.append({"factor": f"Keyword: {reason}", "impact": weight})
        score += max(min(other_total, 0.25), -0.2)

        adj, reason = URGENCY_ADJUST.get(urgency or "normal", (0.0, None))
        if reason:
            score += adj
            factors.append({"factor": f"Urgency: {reason}", "impact": adj})

        return float(np.clip(score, 0.0, 1.0)), factors

    def predict(self, text: str, category: str, urgency: str = "normal") -> dict:
        if self.pipeline is None:
            raise RuntimeError("Priority model is not trained")
        probs = self.pipeline.predict_proba([text])[0]
        classes = list(self.pipeline.classes_)
        ml_score = float(sum(p * LEVEL_VALUE[c] for p, c in zip(probs, classes)))
        ml_level = classes[int(np.argmax(probs))]

        rule_score, factors = self._rule_score(text, category, urgency)
        final = round(0.5 * ml_score + 0.5 * rule_score, 4)
        factors.insert(0, {"factor": f"ML model estimate: {ml_level} "
                                     f"({round(float(max(probs)) * 100)}% probability)",
                           "impact": round(ml_score, 2)})
        return {
            "priority": score_to_level(final),
            "score": final,
            "ml_score": round(ml_score, 4),
            "rule_score": round(rule_score, 4),
            "probabilities": {c: round(float(p), 4) for c, p in zip(classes, probs)},
            "factors": factors,
        }
