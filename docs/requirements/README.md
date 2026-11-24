# Requirements appendices

Use the team's existing Charter/WBS/SRS as the business source, referenced in [project-baseline](../project-baseline.md). These appendices add concrete acceptance detail; they do not invent team sign-off or supersede unresolved source decisions.

- [CM-035 measurable non-functional requirements](non-functional-requirements.md): local HTTP performance, privacy, retention, error handling, recovery and the owner's required real-AI evaluation protocol.
- [Machine-readable local measurement targets](local-nfr-targets.json).

Run `python3 scripts/demo/measure-nfr.py --connect-loopback --with-demo-student` only against the initialized synthetic local demo. Results go to the ignored `artifacts` directory. Inspect the exact report/CI revision and stated sampling conditions before quoting numbers. CI results vary with runner hardware; no cross-machine SLA is implied.

CM-033/034 still require the specific team review/approval evidence documented in their Issues. Source document reconciliation alone does not establish that approval. CM-035 defines measurable targets; individual feature/evaluation tasks own implementation and proof.
