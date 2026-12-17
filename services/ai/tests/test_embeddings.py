import math

import pytest
from fastapi.testclient import TestClient

from app.embeddings import (
    calculate_semantic_similarity,
    compute_cosine_similarity,
    generate_embedding,
)
from app.main import app

client = TestClient(app)


def test_generate_embedding_l2_normalized():
    text = "Senior Python developer experienced in FastAPI and PostgreSQL"
    vector = generate_embedding(text, dimensions=128)

    assert len(vector) == 128
    # L2 magnitude should be approximately 1.0
    magnitude = math.sqrt(sum(x * x for x in vector))
    assert abs(magnitude - 1.0) < 1e-3


def test_generate_embedding_deterministic():
    text = "Building scalable microservices with Docker and Redis"
    v1 = generate_embedding(text, dimensions=64)
    v2 = generate_embedding(text, dimensions=64)
    assert v1 == v2


def test_generate_embedding_empty_text():
    vector = generate_embedding("", dimensions=32)
    assert len(vector) == 32
    assert all(x == 0.0 for x in vector)


def test_compute_cosine_similarity_bounds():
    v1 = [1.0, 0.0, 0.0]
    v2 = [1.0, 0.0, 0.0]
    assert compute_cosine_similarity(v1, v2) == 1.0

    v_zero = [0.0, 0.0, 0.0]
    assert compute_cosine_similarity(v1, v_zero) == 0.0


def test_semantic_similarity_relative_ordering():
    backend_cv = "Experienced backend engineer building Python REST APIs with PostgreSQL."
    backend_jd = "Seeking a Backend Developer proficient in Python, SQL databases and APIs."
    culinary_jd = "Pastry chef needed for French bakery specializing in croissants and cakes."

    sim_relevant = calculate_semantic_similarity(backend_cv, backend_jd)
    sim_irrelevant = calculate_semantic_similarity(backend_cv, culinary_jd)

    assert 0.0 <= sim_relevant <= 1.0
    assert 0.0 <= sim_irrelevant <= 1.0
    assert sim_relevant > sim_irrelevant


def test_embeddings_api_endpoint():
    response = client.post(
        "/v1/embeddings",
        json={
            "text": "NestJS backend with PostgreSQL",
            "dimensions": 64,
            "model": "mock-embedding-v1",
            "correlation_id": "embed-test-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["dimensions"] == 64
    assert len(data["vector"]) == 64
    assert data["model"] == "mock-embedding-v1"
    assert data["correlation_id"] == "embed-test-1"


def test_semantic_similarity_api_endpoint():
    response = client.post(
        "/v1/matches/semantic",
        json={
            "text_a": "React and TypeScript web frontend",
            "text_b": "Frontend Developer with React expertise",
            "correlation_id": "sem-test-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert 0.0 <= data["similarity"] <= 1.0
    assert data["engine_version"] == "cosine-v1"
    assert data["correlation_id"] == "sem-test-1"


def test_hybrid_matching_calculation():
    response = client.post(
        "/v1/matches/calculate",
        json={
            "student_skills": ["Python", "FastAPI"],
            "required_skills": ["Python", "FastAPI", "Docker"],
            "preferred_skills": [],
            "student_experience": (
                "Built FastAPI microservices and backend data pipelines in Python."
            ),
            "job_description": "Junior Backend Engineer to develop Python FastAPI REST services.",
            "include_semantic": True,
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert data["engine_version"] == "hybrid-v1"
    assert data["semantic_score"] is not None
    assert 0.0 <= data["semantic_score"] <= 100.0
    assert data["skill_score"] == 60.0  # 2 of 3 required skills * 0.9 = 60.0%
    # Composite score: 60% skills + 40% semantic
    expected_composite = round(0.60 * data["skill_score"] + 0.40 * data["semantic_score"], 2)
    assert abs(data["score"] - expected_composite) < 0.05
    assert "Semantic similarity:" in data["explanation"]
    assert data["advisory_only"] is True


@pytest.mark.parametrize("model", ["text-embedding-004", "test-mock-v1", "gemini"])
def test_embeddings_reject_unsupported_model_identity(model):
    response = client.post("/v1/embeddings", json={"text": "python", "model": model})
    assert response.status_code == 422


def test_direct_embedding_generator_rejects_unsupported_model():
    with pytest.raises(ValueError, match="Unsupported embedding model"):
        generate_embedding("python", model="text-embedding-004")


@pytest.mark.parametrize("text", ["", "   ", "\t\n"])
def test_blank_text_has_no_semantic_evidence(text):
    assert all(value == 0 for value in generate_embedding(text))
    assert calculate_semantic_similarity(text, text) == 0.0


@pytest.mark.parametrize("required,experience,description", [
    ([], "python", "python"),
    (["python"], "   ", "python"),
    (["python"], "python", "\t\n"),
])
def test_hybrid_requires_structured_requirements_and_nonblank_text(
    required, experience, description
):
    response = client.post("/v1/matches/calculate", json={
        "student_skills": [], "required_skills": required,
        "include_semantic": True, "student_experience": experience,
        "job_description": description,
    })
    assert response.status_code == 200
    data = response.json()
    assert data["score"] == data["skill_score"] == 0.0
    assert data["semantic_score"] is None
    if not required:
        assert data["requirements_source"] == "DESCRIPTION_INFERRED"
        assert data["engine_version"] == "rule-based-v2-description"
    else:
        assert data["requirements_source"] == "STRUCTURED"
        assert data["engine_version"] == "rule-based-v1"


@pytest.mark.parametrize("field", ["student_experience", "job_description"])
def test_hybrid_rejects_oversized_text(field):
    response = client.post("/v1/matches/calculate", json={
        "student_skills": [], "required_skills": ["python"],
        "include_semantic": True, field: "x" * 100001,
    })
    assert response.status_code == 422


@pytest.mark.parametrize("percent", [0, 25, 40, 100])
def test_configured_weights_reproduce_the_http_score(monkeypatch, percent):
    from app.config import settings

    monkeypatch.setattr(settings, "match_semantic_percent", percent)
    payload = {"student_skills": [], "required_skills": ["python"], "include_semantic": True,
               "student_experience": "Python API", "job_description": "Python API"}
    response = client.post("/v1/matches/calculate", json=payload)
    assert response.status_code == 200
    data = response.json()
    expected_version = "hybrid-v1" if percent == 40 else f"hybrid-v1-s{percent}"
    assert data["engine_version"] == expected_version
    assert data["score"] == percent
    assert f"skills {100 - percent}%, semantic {percent}%" in data["explanation"]
    payload["required_skills"] = []
    assert client.post("/v1/matches/calculate", json=payload).json()["score"] == 0


@pytest.mark.parametrize(
    ("candidate", "aligned", "alternative"),
    [
        ("alex_nguyen_backend_intern", "backend_intern_techcorp", "frontend_dev_innovate"),
        ("bao_le_frontend_dev", "frontend_dev_innovate", "backend_intern_techcorp"),
    ],
)
def test_semantic_endpoint_orders_fixed_cv_and_job_pairs(candidate, aligned, alternative):
    from tests.fixtures.fixtures_loader import load_sample_cvs, load_sample_jds

    source = load_sample_cvs()[candidate]["text"]
    jobs = load_sample_jds()
    scores = []
    for key in (aligned, alternative):
        response = client.post("/v1/matches/semantic", json={
            "text_a": source, "text_b": jobs[key]["description"],
        })
        assert response.status_code == 200
        scores.append(response.json()["similarity"])
    assert scores[0] > scores[1]


@pytest.mark.parametrize("dimensions", [16, 384, 3072])
def test_similarity_reproduces_public_embedding_vectors(dimensions):
    params = {"dimensions": dimensions, "model": "mock-embedding-v1"}
    texts = ["Backend systems in Python", "Junior backend engineer"]
    vectors = [
        client.post("/v1/embeddings", json={**params, "text": text}).json()["vector"]
        for text in texts
    ]
    response = client.post("/v1/matches/semantic", json={
        **params, "text_a": texts[0], "text_b": texts[1],
    })
    assert response.status_code == 200
    data = response.json()
    assert data["dimensions"] == dimensions and data["model"] == params["model"]
    assert data["similarity"] == compute_cosine_similarity(*vectors)


@pytest.mark.parametrize("invalid", [{"dimensions": 15}, {"dimensions": 3073}, {"model": "other"}])
def test_semantic_api_rejects_unknown_vector_spaces(invalid):
    response = client.post("/v1/matches/semantic", json={"text_a": "a", "text_b": "b", **invalid})
    assert response.status_code == 422


@pytest.mark.parametrize("dimensions", [0, -1, 15, 3073, True, 24.5])
@pytest.mark.parametrize("text", ["", "Python"])
def test_direct_embedding_consumers_apply_the_http_dimension_bounds(text, dimensions):
    with pytest.raises(ValueError, match="dimensions"):
        generate_embedding(text, dimensions=dimensions)
