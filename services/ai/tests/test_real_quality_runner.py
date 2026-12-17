import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest
from pydantic import SecretStr, ValidationError

from app.config import Settings
from app.provider import PROMPT_VERSION, GeminiProvider, ProviderFailure
from app.schemas import CvAnalysisResponse, SkillEvidence
from scripts import evaluate_real_quality as quality


@pytest.fixture
def corpus():
    return quality.load_corpus()


def config():
    return Settings(
        _env_file=None,
        llm_provider="gemini",
        llm_model="test-model",
        llm_api_key=SecretStr("SYNTHETIC_SECRET_NEVER_LOG"),
        llm_allow_external=True,
        llm_max_retries=0,
    )


class SyntheticProvider:
    transport = None

    def __init__(self, corpus, fail_at=None):
        self.config = config()
        self.cases = {case.text: case for case in corpus.cases}
        self.calls = 0
        self.fail_at = fail_at

    async def analyze(self, text):
        self.calls += 1
        if self.calls == self.fail_at:
            raise ProviderFailure("AI_RATE_LIMITED", 429)
        case = self.cases[text]
        return CvAnalysisResponse(
            provider="gemini",
            model="test-model",
            model_version="test-model-001",
            prompt_version=PROMPT_VERSION,
            skills=[
                SkillEvidence(name=label.name, evidence=label.evidence, confidence=0.9)
                for label in case.expected_skills
            ],
        )


def test_corpus_has_versioned_grounded_draft_labels_and_proposed_split(corpus):
    data, digest = corpus
    assert len(data.cases) == 12
    assert sum(case.split == "held_out" for case in data.cases) == 4
    assert len(digest) == 64
    assert data.annotation_status == "draft" and data.reviewers == []


def test_metrics_penalize_both_missing_and_invented_skills_and_use_micro_counts():
    first = quality.counts({"python", "docker"}, {"python", "react"})
    second = quality.counts({"python", "git", "redis"}, {"python", "git", "redis"})
    rows = [{**row, "duration_ms": n, "status": "ok"} for n, row in enumerate([first, second], 1)]
    summary = quality.summarize(rows)
    assert summary["tp"] == 4 and summary["fp"] == 1 and summary["fn"] == 1
    assert [summary[k] for k in ("precision", "recall", "f1")] == pytest.approx([0.8] * 3)
    assert summary["p95_ms"] == 2


def test_aliases_do_not_discard_unknown_false_positives(corpus):
    data, _ = corpus
    assert quality.canonical(" NodeJS ", data.aliases) == "node.js"
    assert quality.counts({"node.js"}, {"node.js", "unsupported"})["fp"] == 1


def test_empty_predictions_do_not_invent_perfect_precision():
    row = {**quality.counts(set(), set()), "duration_ms": 0, "status": "ok"}
    assert quality.summarize([row])["f1"] == 0


def test_three_runs_are_complete_redacted_and_never_claim_live_quality(corpus):
    data, digest = corpus
    provider = SyntheticProvider(data)
    result = asyncio.run(quality.evaluate(provider, data, digest))
    assert provider.calls == result["attempted_calls"] == result["planned_calls"] == 36
    assert result["completed"]
    assert not result["quality_passed"] and not result["final_ai_acceptance"]
    assert result["execution"] == "offline_test"
    assert result["summary"]["pooled"]["f1"] == 1.0
    assert len(result["summary"]["by_run_split"]) == 6
    serialized = json.dumps(result)
    for private in [
        "SYNTHETIC_SECRET_NEVER_LOG",
        data.cases[0].text,
        '"confidence":',
        '"evidence":',
    ]:
        assert private not in serialized


def test_first_failure_stops_paid_attempts_and_keeps_missing_cases_in_denominator(corpus):
    data, digest = corpus
    provider = SyntheticProvider(data, fail_at=2)
    report = asyncio.run(quality.evaluate(provider, data, digest))
    assert provider.calls == report["attempted_calls"] == 2
    assert not report["completed"] and not report["quality_passed"]
    assert report["results"][1]["error_code"] == "AI_RATE_LIMITED"
    pooled = report["summary"]["pooled"]
    assert pooled["failures"] == 35
    assert (pooled["attempted"], pooled["failed_calls"], pooled["not_run"]) == (2, 1, 34)
    skipped_run = report["summary"]["by_run"]["2"]
    assert skipped_run["attempted"] == skipped_run["failed_calls"] == 0
    assert skipped_run["not_run"] == 12 and skipped_run["p95_ms"] is None
    assert report["summary"]["pooled"]["fn"] > 0
    assert len(report["results"]) == 36


def test_live_report_cannot_use_an_injected_transport(corpus):
    data, digest = corpus
    provider = GeminiProvider(config(), httpx.MockTransport(lambda _: httpx.Response(500)))
    with pytest.raises(ValueError, match="injected transport"):
        asyncio.run(quality.evaluate(provider, data, digest, execution="live"))


def test_no_automatic_retries_in_evaluation(corpus):
    data, digest = corpus
    provider = SyntheticProvider(data)
    provider.config = config().model_copy(update={"llm_max_retries": 1})
    with pytest.raises(ValueError, match="disable automatic retries"):
        asyncio.run(quality.evaluate(provider, data, digest))
    assert provider.calls == 0


def test_unsupported_output_evidence_is_a_failure(corpus):
    data, digest = corpus

    class Ungrounded(SyntheticProvider):
        async def analyze(self, text):
            result = await super().analyze(text)
            return result.model_copy(
                update={
                    "skills": [
                        SkillEvidence(name="python", confidence=0.9, evidence="NOT_IN_SOURCE")
                    ]
                }
            )

    result = asyncio.run(quality.evaluate(Ungrounded(data), data, digest))
    assert result["results"][0]["error_code"] == "AI_INVALID_RESPONSE"
    assert not result["completed"]


@pytest.mark.parametrize(
    "change",
    [
        {"annotation_status": "reviewed", "reviewers": ["one"]},
        {"annotation_status": "reviewed", "reviewers": ["", " "]},
    ],
)
def test_annotation_review_cannot_be_claimed_with_missing_reviewers(corpus, change):
    data, _ = corpus
    with pytest.raises(ValidationError):
        quality.Corpus.model_validate(data.model_dump() | change)


def test_invalid_gold_span_is_rejected(corpus):
    data, _ = corpus
    case = data.cases[0].model_dump()
    case["expected_skills"][0]["evidence"] = "NOT_IN_SOURCE"
    with pytest.raises(ValidationError):
        quality.Case.model_validate(case)


def test_dry_run_never_loads_credentials_or_constructs_provider(tmp_path, monkeypatch):
    def no_network(*_, **__):
        pytest.fail("Dry run must not construct provider or read private configuration")

    monkeypatch.setattr(quality, "Settings", no_network)
    monkeypatch.setattr(quality, "GeminiProvider", no_network)
    output = tmp_path / "dry.json"
    assert quality.main(["--dry-run", "--output", str(output)]) == 0
    result = json.loads(output.read_text())
    assert result["execution"] == "dry_run" and result["summary"] is None
    assert not result["completed"] and not result["quality_passed"]


def test_missing_live_budget_overwrites_stale_success_without_call(tmp_path, monkeypatch):
    output = tmp_path / "report.json"
    output.write_text('{"quality_passed":true}')
    monkeypatch.setattr(quality, "GeminiProvider", lambda *_: pytest.fail("No live call"))
    assert quality.main(["--allow-live", "--output", str(output)]) == 1
    assert not json.loads(output.read_text())["quality_passed"]


def test_configuration_failure_does_not_print_secrets(tmp_path, monkeypatch, capsys):
    env = tmp_path / "private.env"
    env.write_text("LLM_PROVIDER=mock\nLLM_API_KEY=SYNTHETIC_SECRET_NEVER_LOG\n")
    monkeypatch.setattr(
        quality,
        "Settings",
        lambda **_: SimpleNamespace(
            llm_provider="mock", llm_api_key=SecretStr("SYNTHETIC_SECRET_NEVER_LOG")
        ),
    )
    output = tmp_path / "out.json"
    assert (
        quality.main(
            ["--allow-live", "--max-calls", "36", "--env-file", str(env), "--output", str(output)]
        )
        == 1
    )
    assert "SYNTHETIC_SECRET_NEVER_LOG" not in output.read_text() + capsys.readouterr().out


def test_report_cannot_overwrite_private_env(tmp_path):
    env = tmp_path / "private.env"
    env.write_text("PRIVATE_CONFIGURATION")
    assert quality.main(["--allow-live", "--env-file", str(env), "--output", str(env)]) == 1
    assert env.read_text() == "PRIVATE_CONFIGURATION"


def test_atomic_report_replaces_stale_success_with_safe_failure(tmp_path):
    output = tmp_path / "report.json"
    quality.save(output, {"quality_passed": True})
    quality.save(output, {"quality_passed": False})
    assert json.loads(output.read_text()) == {"quality_passed": False}
    assert list(tmp_path.iterdir()) == [output]
    assert output.stat().st_mode & 0o077 == 0


@pytest.mark.parametrize("field,value", [("name", "   "), ("evidence", "\t")])
def test_blank_gold_label_is_not_evaluation_evidence(field, value):
    with pytest.raises(ValidationError):
        quality.Label.model_validate({"name": "python", "evidence": "Python"} | {field: value})


def test_unexpected_preflight_failure_is_redacted_and_invalidates_old_report(
    tmp_path, monkeypatch, capsys
):
    output = tmp_path / "result.json"
    output.write_text('{"quality_passed":true}')

    def broken():
        raise RuntimeError("SYNTHETIC_SECRET_NEVER_LOG")

    monkeypatch.setattr(quality, "load_corpus", broken)
    assert quality.main(["--dry-run", "--output", str(output)]) == 1
    assert not json.loads(output.read_text())["quality_passed"]
    assert "SYNTHETIC_SECRET_NEVER_LOG" not in output.read_text() + capsys.readouterr().out
