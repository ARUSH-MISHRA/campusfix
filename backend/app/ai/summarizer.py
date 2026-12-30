"""
Extractive complaint summariser (works offline, no API key needed).

Steps:
  1. Split the description into sentences.
  2. Score every sentence with the sum of its TF-IDF word weights
     (important / rare words score higher), plus small bonuses for the first
     sentence and for sentences that mention urgency or safety.
  3. Keep the best 1-2 sentences in their original order and trim to ~35 words.
  4. Prefix with the category and location so the admin understands it at a glance.

This is "extractive" summarisation: the summary only uses the student's own
sentences, so it cannot invent facts that were not in the complaint.
"""
from __future__ import annotations

import re

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

URGENT_HINT = re.compile(r"spark|shock|fire|smoke|injur|danger|flood|urgent|leak|broken|"
                         r"not working|overflow|dark|unsafe|days", re.I)
MAX_WORDS = 35


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?।])\s+|\n+", text.strip())
    return [p.strip() for p in parts if len(p.strip().split()) >= 3]


def _trim(text: str, max_words: int = MAX_WORDS) -> str:
    words = text.split()
    if len(words) <= max_words:
        return text
    return " ".join(words[:max_words]).rstrip(",;:") + "..."


def summarize(title: str, description: str, category: str | None = None,
              location: str | None = None) -> str:
    description = re.sub(r"\s+", " ", (description or "")).strip()
    sentences = _sentences(description)

    if len(description.split()) <= 25 or len(sentences) <= 1:
        core = description or title
    else:
        try:
            vec = TfidfVectorizer(stop_words="english")
            matrix = vec.fit_transform(sentences + [title])
            scores = np.asarray(matrix[:-1].sum(axis=1)).ravel()
        except ValueError:
            scores = np.ones(len(sentences))
        # Bonuses: first sentence usually states the problem; urgency words matter.
        scores[0] += 0.3 * scores.max()
        for i, s in enumerate(sentences):
            if URGENT_HINT.search(s):
                scores[i] += 0.2 * scores.max()
        best = sorted(np.argsort(scores)[::-1][:2])
        core = " ".join(sentences[i] for i in best)

    core = _trim(core)
    prefix_parts = [p for p in [category, location] if p]
    prefix = (" issue at ".join(prefix_parts) + ": ") if len(prefix_parts) == 2 else \
             (prefix_parts[0] + ": " if prefix_parts else "")
    return prefix + core[0].upper() + core[1:] if core else prefix + title
