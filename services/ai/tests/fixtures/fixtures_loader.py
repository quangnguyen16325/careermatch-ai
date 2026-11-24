import json
from pathlib import Path

FIXTURES_DIR = Path(__file__).resolve().parent


def load_sample_cvs() -> dict:
    with open(FIXTURES_DIR / "sample_cvs.json", encoding="utf-8") as f:
        return json.load(f)


def load_sample_jds() -> dict:
    with open(FIXTURES_DIR / "sample_jds.json", encoding="utf-8") as f:
        return json.load(f)


def load_matching_benchmarks() -> list[dict]:
    with open(FIXTURES_DIR / "matching_benchmarks.json", encoding="utf-8") as f:
        return json.load(f)


def load_edge_case_fixtures() -> dict:
    with open(FIXTURES_DIR / "edge_case_fixtures.json", encoding="utf-8") as f:
        return json.load(f)


def load_demo_personas() -> list[dict]:
    with open(FIXTURES_DIR / "demo_personas.json", encoding="utf-8") as f:
        return json.load(f)["personas"]
