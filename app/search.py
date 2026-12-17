"""Document search with citations.
Default: keyword TF-IDF. Set AGENTDESK_SEARCH=hybrid for keyword + semantic embeddings
(local ONNX model via fastembed, no API calls). Hybrid finds paraphrases like
"how fast is delivery" -> the express shipping passage."""
import os
import re
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

EMBED_MODEL = "BAAI/bge-small-en-v1.5"
DENSE_MIN = 0.6    # measured: real matches score >= 0.68, off-topic questions <= 0.49
LEXICAL_MIN = 0.1
_model = None

def embedder():
    global _model
    if _model is None:
        from fastembed import TextEmbedding
        _model = TextEmbedding(EMBED_MODEL)
    return _model

def tokens(text):
    words = [w for w in re.findall(r'[a-z0-9]+', text.lower()) if w not in ENGLISH_STOP_WORDS]
    return [w[:-1] if len(w) > 3 and w.endswith('s') else w for w in words]

class DocumentSearch:
    def __init__(self, folder, hybrid=None):
        self.hybrid = (os.getenv("AGENTDESK_SEARCH") == "hybrid") if hybrid is None else hybrid
        self.chunks = [(f.name, p.strip()) for f in sorted(p for p in Path(folder).iterdir() if p.suffix in (".md", ".txt"))
                       for p in f.read_text().split("\n\n") if p.strip()]
        self.vectorizer = TfidfVectorizer(tokenizer=tokens, lowercase=False, token_pattern=None, stop_words=None)
        self.matrix = self.vectorizer.fit_transform([t for _, t in self.chunks])
        self.dense = np.array(list(embedder().passage_embed([t for _, t in self.chunks]))) if self.hybrid and self.chunks else None

    def search(self, query, min_score=LEXICAL_MIN):
        lex = cosine_similarity(self.vectorizer.transform([query]), self.matrix)[0]
        if self.dense is None:
            best = lex.argmax()
            ok = lex[best] >= min_score
        else:
            dense = self.dense @ np.array(list(embedder().query_embed([query]))[0])
            fused = 0.8 * dense + 0.2 * lex          # meaning first; keywords break ties and catch exact terms
            best = fused.argmax()
            ok = dense[best] >= DENSE_MIN or lex[best] >= 0.2
        if not ok:
            return None
        source, text = self.chunks[best]
        return {"source": source, "text": text}
