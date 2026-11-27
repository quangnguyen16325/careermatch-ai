"""Explicit single synthetic live call. Not a quality evaluation or a free-quota guarantee."""

import argparse
import asyncio
from datetime import UTC, datetime
from pathlib import Path

from app.config import Settings
from app.provider import GeminiProvider, ProviderFailure
from scripts.evidence_report import save


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path, required=True)
    parser.add_argument(
        "--allow-live",
        action="store_true",
        help="Explicitly allow one external call using account quota",
    )
    parser.add_argument(
        "--output", type=Path, default=Path("../../artifacts/live-provider-check.json")
    )
    args = parser.parse_args()
    if not args.allow_live:
        parser.error("Pass --allow-live only after reviewing the provider/model and quota")
    if args.output.resolve() == args.env_file.resolve():
        parser.error("Choose an output file distinct from the provider configuration")

    try:
        if not args.env_file.is_file():
            raise ValueError("Missing provider configuration")
        settings = Settings(_env_file=args.env_file.resolve())
        if settings.llm_provider != "gemini":
            raise ValueError("Select the explicit gemini provider")
        settings = settings.model_copy(update={"llm_max_retries": 0})
        # Fixed synthetic input: no arbitrary user CV/account/session fields can be exported here.
        result = asyncio.run(
            GeminiProvider(settings).analyze(
                "Synthetic CV. Skills: Python, Docker and Git. Built REST APIs using Python.",
                "synthetic-live-check",
            )
        )
        report = {
            "passed": True,
            "executedAt": datetime.now(UTC).isoformat(),
            "provider": result.provider,
            "model": result.model,
            "modelVersion": result.model_version,
            "promptVersion": result.prompt_version,
            "validatedSkills": len(result.skills),
            "scope": "one synthetic live call; no quality or pipeline persistence claim",
        }
        save(args.output, report)
        print("PASS: one validated real-provider response. Report contains metadata only.")
        return 0
    except ProviderFailure as error:
        save(
            args.output,
            {
                "passed": False,
                "executedAt": datetime.now(UTC).isoformat(),
                "errorCode": error.code,
                "scope": "live probe failed; not quality evidence",
            }
        )
        print(f"FAIL: {error.code}. Check private configuration/quota; no mock fallback used.")
        return 1
    except (OSError, ValueError):
        try:
            save(
                args.output,
                {
                    "passed": False,
                    "executedAt": datetime.now(UTC).isoformat(),
                    "errorCode": "AI_CONFIGURATION_ERROR",
                    "scope": "live probe not completed",
                }
            )
        except OSError:
            pass
        print("FAIL: invalid private configuration. No key or response body is printed.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
