"""Document search. TF-IDF for now; swap in embeddings + pgvector later."""
import re
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

def tokens(text):
    words = [w for w in re.findall(r'[a-z0-9]+', text.lower()) if w not in ENGLISH_STOP_WORDS]
    return [w[:-1] if len(w) > 3 and w.endswith('s') else w for w in words]

class DocumentSearch:
    def __init__(self, folder):
        self.chunks = [(f.name, p.strip()) for f in sorted(p for p in Path(folder).iterdir() if p.suffix in (".md", ".txt"))
                       for p in f.read_text().split("\n\n") if p.strip()]
        self.vectorizer = TfidfVectorizer(tokenizer=tokens, lowercase=False, token_pattern=None, stop_words=None)
        self.matrix = self.vectorizer.fit_transform([t for _, t in self.chunks])

    def search(self, query, min_score=0.1):
        scores = cosine_similarity(self.vectorizer.transform([query]), self.matrix)[0]
        best = scores.argmax()
        if scores[best] < min_score:
            return None
        source, text = self.chunks[best]
        return {"source": source, "text": text}
