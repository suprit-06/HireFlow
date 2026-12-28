# HireFlow security and release checklist

## Current status

Local development is supported. Public release is blocked. No hosted environment or production identity provider was changed in this review.

- The active frontend npm audit and root lockfile audit reported zero known vulnerabilities. The backend lockfile audit reported [CVE-2026-137940 in Pillow 13.0.0](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). The advisory feed listed no fixed release during this review. The affected ImageMath operations were not found in HireFlow's application source. PDF dependencies still install Pillow. Keep the finding visible and re-evaluate it before release.
- The local app uses Clerk development credentials. Provision a [Clerk production instance](https://clerk.com/docs/guides/development/deployment/production) with the intended domain, OAuth callbacks and sign-in methods. Store production secrets only in the host's secret store. Set the canonical HTTPS site origin in HIREFLOW_ORIGIN. Never publish a development claim URL.
- FastAPI verifies Clerk session tokens on resume, profile import, export and interview requests. Configure CLERK_ISSUER, CORS_ORIGINS and API_ALLOWED_HOSTS as documented in the README. Verify access from the deployed site and denial from a second account. The saved-data API uses separate Supabase Auth identities. Browser interviews require one API process until a shared store is available.
- The hosted Supabase schema, storage policies, network boundary, live authentication, HTTPS and production logging were not verified. This folder has no Git history to scan. Review the repository history in the source host separately.

## Reproduce checks

Use the setup instructions in README.md. Run checks from the project root.

| Command | Purpose |
| --- | --- |
| `npm test` | Offline Node and Python regression tests |
| `npm run build` | Optimized Next.js build and TypeScript checks |
| `npm run check:secrets` | Scan source and built static files for known private values and common key patterns. Matching values are never printed |
| `npm run audit:deps` | Check the frontend npm tree and hash-locked Python packages using the public advisory feeds |
| `npm run check` | Run tests, build, secret scan and dependency audits in order. An outstanding advisory produces a failing exit code |
| `npm run check:browser` | With Chrome and the site running, check CSP, headers, guest redirects and rejection of unsigned profile updates |
| `npm --prefix frontend run test:accounts` | With both services and development keys, register a disposable Clerk test user, process a synthetic resume and verify the account flow |
| `npm run check:release` | Check deployment configuration, Clerk issuer and API allowlists. This does not deploy or validate hosted services |

For the Python static scan run `uvx bandit -ll -r backend -x backend/venv,backend/.venv`. To refresh the backend lock, run `uv pip compile requirements.txt --python .venv --upgrade --generate-hashes --output-file requirements.lock` inside backend. Review the diff, sync the environment using the locked hashes and rerun checks. Keep the old Python 3.10 environment out of deployment artifacts.

## Controls and remaining deployment work

1. **Authentication.** Only the server records profile completion. Never grant permissions based on editable profile fields. Verify signed-out, unauthorized and cross-account access in staging. Configure per-account quotas, trusted origins, token audiences and server-side authorization for any hosted tools.
2. **User data.** Profile uploads are transient. Text goes to Gemini and approved fields go to Clerk. The optional saved-screening service uses private storage and a separate Supabase identity. Confirm data retention, deletion, backups, provider agreements and consent before collecting real user data.
3. **Uploads.** The local API caps request size before parsing, requires a known body length, checks document formats, and limits PDF pages, extracted text and DOCX expansion. A host still needs ingress limits, isolated document processing, timeouts, malware scanning where required and resource controls for concurrent requests.
4. **Rate limits.** The local single-worker API allows 30 POST requests per client address per minute. The counter is in memory. Use a shared rate limiter and provider spending limits before scaling. Configure forwarding headers only from known proxies.
5. **Secrets and database.** Keep local environment files, virtual environments, logs, screenshots with user data and private keys out of release bundles. Deploy from a clean checkout. For optional Supabase persistence, review the grants in backend/schema.sql and backend/interviews.sql before applying them. Confirm row-level security, private storage and owner separation on the target project.
6. **Browser and operations.** Recheck response headers on the deployed domain. Confirm TLS redirects, CSP compatibility, HTTPS-only cookies, microphone permission, authentication redirects and error monitoring without personal content. Exercise restore and rollback procedures. Run fresh dependency and secret scans against the exact release artifact.
