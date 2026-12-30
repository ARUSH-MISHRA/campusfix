"""
Duplicate complaint detection.

We turn the new complaint and every open complaint into TF-IDF vectors
(word + character n-grams) and compute cosine similarity between them.
The final similarity also rewards complaints at the same location and in the
same category, because "water leak in Library" and "leak in Library" reported
twice is very likely the same issue.

    similarity = 0.75 * text_cosine + 0.15 * same_location + 0.10 * same_category

>= 0.70 -> "Likely duplicate",  >= 0.45 -> "Possible duplicate".
"""
from __future__ import annotations

from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

POSSIBLE_THRESHOLD = 0.45
LIKELY_THRESHOLD = 0.70


def find_similar(query: dict, candidates: list[dict], top_k: int = 5) -> list[dict]:
    """
    query:      {"text", "location", "category"}
    candidates: [{"id", "tracking_id", "title", "text", "location", "category", "status"}]
    Returns candidates above POSSIBLE_THRESHOLD sorted by similarity.
    """
    if not candidates or not query.get("text"):
        return []

    corpus = [query["text"]] + [c["text"] for c in candidates]
    word = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words="english")
    char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
    try:
        matrix = hstack([word.fit_transform(corpus), char.fit_transform(corpus)]).tocsr()
    except ValueError:  # empty vocabulary (e.g. text of only stop words)
        return []

    sims = cosine_similarity(matrix[0], matrix[1:])[0]
    results = []
    for cand, text_sim in zip(candidates, sims):
        same_loc = bool(query.get("location")) and \
            (cand.get("location") or "").lower() == query["location"].lower()
        same_cat = bool(query.get("category")) and cand.get("category") == query["category"]
        score = 0.75 * float(text_sim) + (0.15 if same_loc else 0) + (0.10 if same_cat else 0)
        if score >= POSSIBLE_THRESHOLD:
            results.append({
                "id": cand["id"],
                "tracking_id": cand["tracking_id"],
                "title": cand["title"],
                "location": cand.get("location"),
                "category": cand.get("category"),
                "status": cand.get("status"),
                "similarity": round(score, 3),
                "text_similarity": round(float(text_sim), 3),
                "same_location": same_loc,
                "label": "Likely duplicate" if score >= LIKELY_THRESHOLD else "Possible duplicate",
            })
    results.sort(key=lambda r: r["similarity"], reverse=True)
    return results[:top_k]
