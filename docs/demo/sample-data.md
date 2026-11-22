# Synthetic demo data

Use the isolated local/demo Compose stack described in [docker.md](../docker.md). The seed creates synthetic companies, users, skills, categories, jobs, match evidence, applications and an interview. It refuses to run in a production application environment.

For an explicitly isolated Docker demo stack:

```bash
docker compose up -d --build --wait --wait-timeout 180
docker compose exec -T -e NODE_ENV=development -e APP_ENV=development api pnpm exec tsx prisma/seed.ts
```

The environment overrides above are for a disposable local/demo instance only. Normal seeding preserves existing records via upserts; do not set `SEED_RESET` or `SEED_DISPOSABLE` on shared data. The seed now hashes the demo password through PasswordService and uses canonical ONSITE/HYBRID/REMOTE values.

Demo-only password: `Password123!`.

- Admin: `admin@careermatch.local`.
- Verified Employer: `recruiter.techcorp@careermatch.local`, TechCorp Solutions.
- Pending Employer: `talent.innovate@careermatch.local`, InnovateAI Labs (its verification status may change during a demo/test).
- Student: `student.alex@careermatch.local`, Alex Nguyen.
- Student: `student.baole@careermatch.local`, Bao Le.

The Backend Developer Intern job includes a stored 91% advisory match for Alex. New applications without a computed match must show an unavailable score. The browser regression creates unique synthetic E2E jobs/application records so repeated runs do not require resetting the database.

All committed screenshots show these demo accounts or clearly identified frontend fixtures. They contain no access token, refresh cookie or private CV storage key. The AI service uses the mock provider; no live model quality or external email delivery is claimed.
