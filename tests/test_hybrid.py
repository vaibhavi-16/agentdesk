import pytest
from app.search import DocumentSearch

@pytest.fixture(scope="module")
def s():
    try:
        return DocumentSearch("docs/acme", hybrid=True)
    except Exception as e:  # model not downloadable (offline CI)
        pytest.skip(f"embedding model unavailable: {e}")

def test_paraphrase_found_only_with_hybrid(s):
    assert s.search("how fast is delivery?")["source"] == "shipping.md"
    assert s.search("can I get my money back?")["source"] == "refund_policy.md"
    lexical = DocumentSearch("docs/acme", hybrid=False).search("how fast is delivery?")
    assert lexical is None or lexical["source"] != "shipping.md"  # keyword search misses the paraphrase

def test_offtopic_still_hands_off(s):
    for q in ("Do you sell helicopters?", "what is the weather today?", "tell me a joke"):
        assert s.search(q) is None
