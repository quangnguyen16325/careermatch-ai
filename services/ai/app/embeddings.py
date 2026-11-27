import hashlib
import math
import re

MOCK_EMBEDDING_MODEL = "mock-embedding-v1"


def generate_embedding(
    text: str,
    dimensions: int = 384,
    model: str = MOCK_EMBEDDING_MODEL,
) -> list[float]:
    """Generate deterministic, L2-normalized embedding vector for input text."""
    if model != MOCK_EMBEDDING_MODEL:
        raise ValueError("Unsupported embedding model")
    if type(dimensions) is not int or not 16 <= dimensions <= 3072:
        raise ValueError("Embedding dimensions must be an integer from 16 to 3072")
    if not text.strip():
        return [0.0] * dimensions

    tokens = re.findall(r"\w+", text.lower())
    if not tokens:
        tokens = [text.strip().lower()]

    raw_vector = [0.0] * dimensions

    # Compute deterministic distribution across vector dimensions using token hashes
    for weight_idx, token in enumerate(tokens):
        # Higher weight for earlier tokens / position decay
        position_weight = 1.0 / (1.0 + 0.05 * min(weight_idx, 20))
        token_hash = int(hashlib.sha256(token.encode("utf-8")).hexdigest(), 16)

        # Distribute energy across primary and secondary dimensions
        primary_dim = token_hash % dimensions
        secondary_dim = (token_hash // dimensions) % dimensions

        sign = 1.0 if (token_hash & 1) == 0 else -1.0
        raw_vector[primary_dim] += sign * position_weight
        raw_vector[secondary_dim] += (sign * 0.5) * position_weight

    # L2 Normalization
    magnitude = math.sqrt(sum(x * x for x in raw_vector))
    if magnitude == 0.0:
        return [0.0] * dimensions

    return [round(x / magnitude, 6) for x in raw_vector]


def compute_cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Calculate cosine similarity between two vectors, normalized to [0.0, 1.0]."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0

    mag_a = math.sqrt(sum(x * x for x in vec_a))
    mag_b = math.sqrt(sum(y * y for y in vec_b))

    if mag_a == 0.0 or mag_b == 0.0:
        return 0.0

    dot_product = sum(a * b for a, b in zip(vec_a, vec_b, strict=False))
    raw_cosine = dot_product / (mag_a * mag_b)

    # Bound to [-1.0, 1.0] to guard against floating point inaccuracies
    clamped = max(-1.0, min(1.0, raw_cosine))

    # Normalize from [-1, 1] to [0.0, 1.0] for composite scoring
    normalized = (clamped + 1.0) / 2.0
    return round(normalized, 4)


def calculate_semantic_similarity(
    text_a: str,
    text_b: str,
    dimensions: int = 384,
) -> float:
    """End-to-end semantic similarity calculation between two texts."""
    vec_a = generate_embedding(text_a, dimensions=dimensions)
    vec_b = generate_embedding(text_b, dimensions=dimensions)
    return compute_cosine_similarity(vec_a, vec_b)
