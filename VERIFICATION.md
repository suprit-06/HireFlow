# HireFlow interface verification

## Clerk accounts

- The signed-in browser test opens the analyzer, starts an interview, verifies that the tab stores only its ID and reloads the transcript. Backend tests cover expired and malformed sessions, incorrect issuers, signing key outages, legacy route removal, Supabase verification and cross-account reads and replies.
- A separate FastAPI test used HTTPS example domains, a non-loopback client, a test signing key and mocked AI responses to check preflight, analysis and tailoring. A hosted deployment still needs a live check.

- The first sign-in test uses a fictional PDF. It checks the upload requirement, automatic field suggestions, edits before saving, profile persistence, later edits, sign-out and the returning sign-in redirect. Backend cases cover DOCX parsing, model unavailability, grounding, invalid files, file size limits and allowed origins and session checks.

- Chrome exercised the registration form with Clerk's Playwright testing helper, a reserved test address and a simulated verification code. The helper test checks guest redirects, profile editing and persistence, security settings, phone layout and sign-out. Run `npm run test:accounts` from `frontend` with the site on localhost and a Clerk development instance configured.
- A separate temporary test user completed sign-in and device verification on localhost. The profile page performs its own session check before rendering. Guest checks also cover sign-in redirects from the analyzer and interview room.
- Tests used the Clerk development instance. Delivery to real mailboxes, real Google OAuth sign-in and production keys were outside this check.

## Interview practice

- The production build, TypeScript, Oxlint and all 15 Python tests passed. The interview tests cover local access, blank inputs, question limits, retry safety, history, scoring and the completion boundary.
- Chrome completed a five-question interview on `/interview` using live Gemini and fictional answers. The test injected a single HTTP 503, retried the retained draft, reloaded the active and completed session, downloaded the transcript and started over.
- Browser speech recognition and speech synthesis were simulated. The test checked press and release, editable dictation, playback invocation and the text-only fallback. Physical microphone access, audio quality and permission prompts need a device check.
- Checked the layout at widths from 320 to 1366 pixels and captured the desktop and phone views in `SCREENSHOTS/iv-*.png`.
- A disposable PostgreSQL instance accepted `backend/interviews.sql` twice. Checks covered turn writes, final score, owner mismatch and anonymous read restrictions. The hosted Supabase migration and a signed-in end-to-end session remain unverified.

## Earlier website redesign

- Production build from `frontend` with `npm run build`. Run it locally with `npm run start` after the API is running.
- TypeScript with `npx tsc --noEmit` and lint with `npx oxlint src scripts --deny-warnings`.
- Nine Python unit tests for reporting and downloads and three Node tests for job imports passed.
- Chrome checked the homepage, features, about, contact and analyzer routes. The mobile menu, Escape handling, guide dialog, sample report tabs, section links, required inputs and local feedback draft download were exercised. The site was checked at phone, tablet, laptop and desktop widths from 320 to 1440 pixels.
- Chrome used a synthetic screening response with the real local export endpoint. A DOCX report, PDF resume and TXT tailored draft downloaded with the expected file names. The API health endpoint returned 200.
- The redesign did not change the backend. Live Supabase operations, real user data, message delivery, external job discovery and a fresh paid Gemini request were outside these UI checks.

## Homepage measurements

Lighthouse 13.9.1, mobile preset, local Next.js production build at `http://127.0.0.1:3000/`. These are lab measurements from individual runs, not field data.

| Metric | Initial | Optimized |
| --- | ---: | ---: |
| Performance | 86 | 97 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| First contentful paint | 0.8 s | 0.8 s |
| Largest contentful paint | 2.7 s | 1.8 s |
| Total blocking time | 410 ms | 190 ms |
| Cumulative layout shift | 0 | 0 |

The optimized build uses pre-rendered responsive WebP images from the original canvas source, native mobile scroll reveals and deferred desktop animation code. Chrome verified the small image and mobile reveal, the desktop preview and keyboard menu dismissal. Automated accessibility checks cover only the tested page and cannot establish full accessibility compliance.

[Desktop](SCREENSHOTS/home-prod.png) · [Mobile](SCREENSHOTS/phone-prod.png) · [Feature grid](SCREENSHOTS/bento.png)
