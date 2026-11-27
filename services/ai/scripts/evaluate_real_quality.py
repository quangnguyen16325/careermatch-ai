"""Explicit, bounded synthetic Gemini extraction evaluation; no live calls in CI."""

import argparse
import asyncio
import hashlib
import json
import math
import os
import subprocess
import tempfile
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.config import Settings
from app.provider import (
    PROMPT_VERSION,
    SYSTEM_PROMPT,
    Extraction,
    GeminiProvider,
    ProviderFailure,
    normalized,
)
from app.schemas import CvAnalysisResponse

CORPUS = Path(__file__).resolve().parents[1] / "evaluation/extraction-v1.json"
TARGETS = {"precision": 0.85, "recall": 0.80, "f1": 0.82}


class Label(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=120)
    evidence: str = Field(min_length=1, max_length=1000)

    @field_validator("name", "evidence")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Blank label")
        return value


class Case(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    split: Literal["development", "held_out"]
    text: str = Field(min_length=1, max_length=100_000)
    expected_skills: list[Label] = Field(max_length=100)

    @model_validator(mode="after")
    def grounded_labels(self):
        if not self.text.strip():
            raise ValueError("Blank corpus text")
        names = [normalized(label.name) for label in self.expected_skills]
        if len(set(names)) != len(names):
            raise ValueError("Duplicate labels")
        for label in self.expected_skills:
            if normalized(label.evidence) not in normalized(self.text):
                raise ValueError("Ungrounded label")
        return self


class Corpus(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    annotation_status: Literal["draft", "reviewed"]
    reviewers: list[Annotated[str, Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")]] = Field(
        max_length=10
    )
    scope: str
    aliases: dict[str, str]
    cases: list[Case] = Field(min_length=12, max_length=12)

    @model_validator(mode="after")
    def unique_cases(self):
        if len({case.id for case in self.cases}) != len(self.cases):
            raise ValueError("Duplicate cases")
        if sum(case.split == "held_out" for case in self.cases) < 4:
            raise ValueError("At least four held-out cases required")
        if self.annotation_status == "reviewed" and len(set(self.reviewers)) < 2:
            raise ValueError("Two independent annotation reviewers required")
        return self


def load_corpus():
    raw = CORPUS.read_bytes()
    corpus = Corpus.model_validate_json(raw)
    # Alias canonicalization must not silently drop or merge distinct gold labels.
    for case in corpus.cases:
        names = [canonical(label.name, corpus.aliases) for label in case.expected_skills]
        if len(set(names)) != len(names):
            raise ValueError("Duplicate canonical labels")
    return corpus, hashlib.sha256(raw).hexdigest()


def canonical(name, aliases):
    name = normalized(name)
    return aliases.get(name, name)


def counts(expected, predicted):
    return {
        "tp": len(expected & predicted),
        "fp": len(predicted - expected),
        "fn": len(expected - predicted),
    }


def summarize(rows):
    totals = {key: sum(row[key] for row in rows) for key in ("tp", "fp", "fn")}
    tp, fp, fn = totals.values()
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    durations = sorted(row["duration_ms"] for row in rows if row["status"] != "not_run")
    return {
        **totals,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "cases": len(rows),
        "failures": sum(row["status"] != "ok" for row in rows),
        "attempted": len(durations),
        "failed_calls": sum(row["status"] == "failed" for row in rows),
        "not_run": sum(row["status"] == "not_run" for row in rows),
        "p95_ms": durations[math.ceil(0.95 * len(durations)) - 1] if durations else None,
    }


def code_identity():
    root = Path(__file__).resolve().parents[3]
    try:
        revision = (
            subprocess.check_output(
                ["git", "rev-parse", "HEAD"], cwd=root, stderr=subprocess.DEVNULL, timeout=5
            )
            .decode()
            .strip()
        )
        dirty = bool(
            subprocess.check_output(
                ["git", "status", "--porcelain", "--untracked-files=no"],
                cwd=root,
                stderr=subprocess.DEVNULL,
                timeout=5,
            )
        )
        return {"revision": revision, "tracked_changes": dirty}
    except (OSError, subprocess.SubprocessError):
        return {"revision": None, "tracked_changes": None}


def plan(corpus, digest):
    schema = json.dumps(CvAnalysisResponse.model_json_schema(), sort_keys=True).encode()
    return {
        "report_version": "extraction-quality-v1",
        "executed_at": datetime.now(UTC).isoformat(),
        "execution": "dry_run",
        "completed": False,
        "quality_passed": False,
        "final_ai_acceptance": False,
        "dataset_version": corpus.version,
        "dataset_sha256": digest,
        "response_schema_sha256": hashlib.sha256(schema).hexdigest(),
        "provider_schema_sha256": hashlib.sha256(
            json.dumps(Extraction.model_json_schema(), sort_keys=True).encode()
        ).hexdigest(),
        "prompt_sha256": hashlib.sha256(SYSTEM_PROMPT.encode()).hexdigest(),
        "runner_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "code": code_identity(),
        "annotation_status": corpus.annotation_status,
        "reviewer_count": len(corpus.reviewers),
        "prompt_version": PROMPT_VERSION,
        "runs": 3,
        "planned_calls": 3 * len(corpus.cases),
        "targets": TARGETS,
        "results": [],
        "summary": None,
        "scope": (
            "Extraction only; draft labels/held-out split need human review. "
            "No ranking or fairness acceptance."
        ),
    }


async def evaluate(provider, corpus, digest, *, execution="offline_test"):
    if execution not in ("live", "offline_test"):
        raise ValueError("Invalid execution mode")
    if execution == "live" and provider.transport is not None:
        raise ValueError("Live evidence cannot use an injected transport")
    report = plan(corpus, digest)
    report.update(
        execution=execution,
        provider="gemini",
        model=provider.config.llm_model,
        config={
            "timeout_seconds": provider.config.llm_timeout_seconds,
            "max_output_tokens": provider.config.llm_max_output_tokens,
            "max_retries": 0,
            "concurrency": 1,
        },
    )
    # One request per planned case; the production adapter must not retry here.
    if provider.config.llm_max_retries != 0:
        raise ValueError("Evaluation must disable automatic retries")
    aborted = False
    versions = set()
    for run in range(1, 4):
        for case in corpus.cases:
            expected = {canonical(label.name, corpus.aliases) for label in case.expected_skills}
            row = {
                "run": run,
                "case_id": case.id,
                "split": case.split,
                "status": "not_run",
                "duration_ms": 0.0,
                **counts(expected, set()),
            }
            if not aborted:
                started = time.perf_counter()
                try:
                    result = await provider.analyze(case.text)
                    if (
                        result.error_code is not None
                        or not result.model_version.strip()
                        or result.provider != "gemini"
                        or result.model != provider.config.llm_model
                        or result.prompt_version != PROMPT_VERSION
                    ):
                        raise ProviderFailure("AI_INVALID_RESPONSE", 502)
                    if any(
                        not skill.evidence
                        or normalized(skill.evidence) not in normalized(case.text)
                        for skill in result.skills
                    ):
                        raise ProviderFailure("AI_INVALID_RESPONSE", 502)
                    predicted = {canonical(skill.name, corpus.aliases) for skill in result.skills}
                    row.update(status="ok", **counts(expected, predicted))
                    versions.add(result.model_version)
                except ProviderFailure as error:
                    row.update(status="failed", error_code=error.code)
                    aborted = True
                finally:
                    row["duration_ms"] = round((time.perf_counter() - started) * 1000, 3)
            report["results"].append(row)
    rows = report["results"]
    report["attempted_calls"] = sum(row["status"] != "not_run" for row in rows)
    report["model_versions"] = sorted(versions)
    report["completed"] = not aborted
    report["summary"] = {
        "pooled": summarize(rows),
        "by_run": {str(r): summarize([x for x in rows if x["run"] == r]) for r in range(1, 4)},
        "by_split": {
            s: summarize([x for x in rows if x["split"] == s]) for s in ("development", "held_out")
        },
    }
    report["summary"]["by_run_split"] = {
        f"{run}:{split}": summarize([x for x in rows if x["run"] == run and x["split"] == split])
        for run in range(1, 4)
        for split in ("development", "held_out")
    }
    summaries = [
        *report["summary"]["by_run_split"].values(),
        *report["summary"]["by_run"].values(),
        *report["summary"]["by_split"].values(),
    ]
    report["quality_passed"] = (
        execution == "live"
        and report["completed"]
        and corpus.annotation_status == "reviewed"
        and all(all(s[key] >= value for key, value in TARGETS.items()) for s in summaries)
    )
    return report


def save(path, report):
    path.parent.mkdir(parents=True, exist_ok=True)
    # Replace stale success only with a complete report; temp file is owner-only.
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as stream:
        tmp = Path(stream.name)
        try:
            json.dump(report, stream, indent=2)
            stream.write("\n")
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--allow-live", action="store_true")
    parser.add_argument("--env-file", type=Path)
    parser.add_argument("--max-calls", type=int, default=0)
    parser.add_argument("--output", type=Path, default=Path("../../artifacts/real-ai-quality.json"))
    args = parser.parse_args(argv)
    report = {
        "quality_passed": False,
        "completed": False,
        "final_ai_acceptance": False,
        "execution": "not_executed",
        "error_code": "AI_CONFIGURATION_ERROR",
    }
    try:
        if args.output.resolve() == CORPUS.resolve() or (
            args.env_file and args.output.resolve() == args.env_file.resolve()
        ):
            print("FAIL: output must not overwrite configuration or corpus.")
            return 1
        corpus, digest = load_corpus()
        report = plan(corpus, digest)
        report["live_requested"] = args.allow_live
        if args.allow_live:
            report["execution"] = "not_executed"
            if (
                not args.env_file
                or not args.env_file.is_file()
                or args.max_calls < report["planned_calls"]
            ):
                raise ValueError("Explicit private configuration and call budget required")
            config = Settings(_env_file=args.env_file.resolve())
            if (
                config.llm_provider != "gemini"
                or not config.llm_allow_external
                or not config.llm_model
                or not config.llm_api_key
                or not config.llm_api_key.get_secret_value().strip()
            ):
                raise ValueError("Live configuration required")
            config = config.model_copy(update={"llm_max_retries": 0, "llm_max_inflight": 1})
            report["execution"] = "live_failed"
            report = asyncio.run(evaluate(GeminiProvider(config), corpus, digest, execution="live"))
        save(args.output, report)
        print("SAVED: redacted extraction evidence. Final AI acceptance remains separate.")
        return 0 if args.dry_run or report["quality_passed"] else 1
    except (Exception, KeyboardInterrupt):
        report.update(completed=False, quality_passed=False, error_code="EVALUATION_NOT_COMPLETED")
        try:
            save(args.output, report)
        except OSError:
            pass
        print("FAIL: evaluation not completed. No credentials or provider payloads printed.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
