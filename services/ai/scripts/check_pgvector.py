"""Emit a transaction-scoped pgvector parity check for the synthetic CV/JD fixtures."""

import json
from pathlib import Path

from app.embeddings import calculate_semantic_similarity, generate_embedding

FIXTURES = Path(__file__).resolve().parents[1] / "tests" / "fixtures"
CASES = [
    ("alex_nguyen_backend_intern", "backend_intern_techcorp"),
    ("bao_le_frontend_dev", "frontend_dev_innovate"),
]


def main():
    cvs = json.loads((FIXTURES / "sample_cvs.json").read_text())
    jobs = json.loads((FIXTURES / "sample_jds.json").read_text())
    print(r"\set ON_ERROR_STOP on")
    print("BEGIN;")
    print("CREATE EXTENSION IF NOT EXISTS vector;")
    print("CREATE TEMP TABLE fixture_job (id integer PRIMARY KEY, embedding vector(384));")
    for job_id, (_, job) in enumerate(CASES):
        vector = generate_embedding(jobs[job]["description"])
        print(f"INSERT INTO fixture_job VALUES ({job_id}, '{json.dumps(vector)}');")
    for expected_first, (candidate, _) in enumerate(CASES):
        text = cvs[candidate]["text"]
        vector = json.dumps(generate_embedding(text))
        print("DO $$ DECLARE nearest integer; score double precision; BEGIN")
        print(f"SELECT id INTO STRICT nearest FROM fixture_job ORDER BY embedding <=> "
              f"'{vector}'::vector, id LIMIT 1;")
        print(f"IF nearest <> {expected_first} THEN RAISE EXCEPTION 'Wrong nearest JD'; END IF;")
        for job_id, (_, job) in enumerate(CASES):
            expected = calculate_semantic_similarity(text, jobs[job]["description"])
            print(f"SELECT 1 - (embedding <=> '{vector}'::vector) / 2 INTO STRICT score "
                  f"FROM fixture_job WHERE id = {job_id};")
            print(f"IF NOT (abs(score - {expected}) <= 0.000051) THEN "
                  "RAISE EXCEPTION 'Cosine score differs from AI service'; END IF;")
        print("END $$;")
    print("ROLLBACK;")


if __name__ == "__main__":
    main()
