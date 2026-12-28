# HireFlow

HireFlow compares a PDF resume with a job description using Gemini. It has a Next.js frontend and FastAPI backend.

## Development setup

Use Node 22.18+ with npm, Python 3.13 and uv. Run these commands from the project root. Keep existing environment files. For a new checkout, copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`. Set `GEMINI_API_KEY` and `CLERK_ISSUER` in the backend and both Clerk development keys in the frontend before starting.

```powershell
npm ci --prefix frontend
uv venv --python 3.13 backend/.venv
uv pip sync --python backend/.venv --require-hashes backend/requirements.lock
npm test
```

Start `npm run api` in one terminal and `npm run dev` in a second terminal. Open [HireFlow](http://localhost:3000). The API uses port 8000. Use only one frontend server on port 3000 at a time. The original Python 3.10 `backend/venv` is retired. Use `backend/.venv` for the editor interpreter.

Review [SECURITY.md](SECURITY.md) before any release. The local server is for development. A successful build alone does not establish public deployment readiness.

## Website

The home page at `/` includes an interactive example with fictional data. `/features` explains the workflow, `/about` covers the project and data handling, and `/analyze` opens the working analyzer. The sample does not use Gemini or reflect a real applicant.

The `/contact` page prepares a downloadable draft by default. Set the optional public variable `NEXT_PUBLIC_CONTACT_EMAIL` in `frontend/.env.local` before building to display a real inbox and open a draft in the visitor's email app. The visitor sends the email. There is no server-side mail service.

The shared navigation and footer live in `frontend/src/components/SiteChrome.tsx`. The home page uses `Eclipse.tsx` for the horizon, `Showcase.tsx` for the example, and `Sections.tsx` for the feature cards and walkthrough. `frontend/src/app/site.css` defines the shared site tokens and responsive layout. The analyzer styles are in `globals.css`. Motion uses CSS, IntersectionObserver on small screens, and dynamically imported GSAP ScrollTrigger on desktop in `template.tsx`. The site honors reduced motion and uses native scrolling. Open `frontend/scripts/eclipse.html` locally to regenerate the two original WebP backgrounds in `frontend/public`. Manrope and the artwork are served locally.

The native page scrollbar uses the site's warm accents on desktop and adapts to the analyzer's light theme. Touch devices and forced-colors mode use system styling.

## Accounts

Clerk powers `/sign-in`, `/sign-up` and `/profile`. The analyzer, interview room and profile require sign-in. Public information pages remain accessible to guests. In `backend/.env`, set `CLERK_ISSUER` to the exact HTTPS Frontend API origin from the same Clerk instance, without a trailing slash. FastAPI fetches the instance's public signing keys over HTTPS. No Clerk secret key is needed on FastAPI.

For a fresh checkout, configure `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in the ignored `frontend/.env.local`. Use development keys locally. If this file already has a private development claim link, open that link in your own browser to claim the existing Clerk application. Keep the link and secret private. Set the Clerk application name to HireFlow and review enabled sign-in methods in the dashboard. Before publishing, use a claimed production instance, configure the deployed domain and replace both development keys. Restart the frontend and rebuild after changing keys.

After sign-in, accounts without a server-confirmed setup record go to `/profile/complete`. Choose a PDF with selectable text or a DOCX up to 5 MB. Review the suggested profile details. Only the display name is required in the review step. You can edit these fields later at `/profile`. Older accounts with only user-editable metadata must confirm setup once.

The signed-in Next.js endpoint at `/api/profile/setup` forwards the file with the Clerk session token to FastAPI at `/profile/resume`. Start the backend and configure Gemini as described below. HireFlow uses up to 30,000 text characters for extraction and removes email addresses and HTTP links before calling Gemini. Labeled fields can still be read when Gemini is unavailable. The importer checks proposed values against the document. Scanned PDFs require OCR before uploading.

HireFlow does not persist the resume or unconfirmed suggestions. Reloading before confirmation requires selecting the file again. Clerk private metadata tracks the upload and completion steps. The profile editor saves confirmed career fields in Clerk's user-editable metadata under `hireflow`. Use those fields for display only. Clerk handles the picture, verified account email and security settings separately. To regenerate the sunset cover, run `node scripts/profile-cover.cjs` in the frontend directory.

Run the frontend on `http://localhost:3000`. The start scripts bind to localhost to match Clerk redirects. With both servers running and Chrome installed, run `npm run test:accounts` in `frontend` for an opt-in registration and profile test. This creates a temporary development user with a reserved test address, sends a fictional resume to the importer and removes the test user afterward.

## Local screening

1. Set `GEMINI_API_KEY` in `backend/.env`. Optionally set `GEMINI_MODEL` (default `gemini-3.5-flash-lite`). Restart the backend after changing the file.
2. Follow the development setup above and start `npm run api` at the project root.
3. Run `npm run dev` in another terminal. The API defaults to `http://localhost:8000`.
4. Open `http://localhost:3000/analyze`, select or drop a PDF with selectable text (up to 5 MB), paste a job description and choose **Analyze resume**.

## Interview practice

Start the same API and frontend as above. Open `http://localhost:3000/interview` and enter a first name and job description. Sarah is a technical hiring manager. She starts with an introduction, asks one question per turn and normally finishes after five answers. She can ask two additional follow-ups. The practice score is the rounded mean of relevance, evidence and clarity, each scored out of 100.

Hold the microphone button (or focus it and hold Space) to dictate in English. Release, edit the text and select **Send answer**. Allow microphone access on localhost or HTTPS in a supported browser. Recognition availability varies by browser, device and network. Typing works without speech support. Use the speaker to mute or enable playback. The transcript can be downloaded as plain text.

The UI uses the existing Gemini configuration and no audio API keys. The browser may process speech remotely. HireFlow receives only text, and sends the job description and conversation to Gemini. The API keeps at most 100 account-bound interviews in memory. They expire after two hours of inactivity. Only the interview ID is stored in the tab for recovery. Use one API process and one replica until a shared store is configured. Restarts clear these interviews.

### Interview API

Send `Authorization: Bearer <Clerk session JWT>` on every request. POST JSON to `/interview/start` with `name` and `jd_text`. Use the returned `id` for subsequent calls. Another account receives HTTP 404 for that ID.

- POST `/interview/{id}/respond` with `answer` and the current `question_number`. An identical retry of the last answer returns the committed state.
- GET `/interview/{id}/transcript` for the ordered messages and current question.
- GET `/interview/{id}/summary` for the transcript, feedback and score. An unfinished interview returns HTTP 409.

For optional signed-in persistence, run `backend/interviews.sql` in the Supabase SQL editor. Configure `SUPABASE_URL` and the server-only service role `SUPABASE_KEY`. Use a Supabase user bearer token on every request in place of the Clerk session token. The API verifies the owner and saves each pair of turns atomically. The browser uses Clerk sessions and in-memory interviews. Never put the service role key in client code.

## Production build and hosting

For a local production build, keep the API on loopback. Stop the frontend development server, run `npm run build`, then `npm run start`. Run the API separately as described above. Rebuild after changing any public frontend settings. Keep Gemini and Supabase service credentials in the backend environment only.

### Hosted API configuration

Use exact origins without trailing slashes. Replace the examples with the domains for your deployment.

| Service | Variable | Example |
| --- | --- | --- |
| Next.js | `HIREFLOW_ORIGIN` | `https://app.example.com` |
| Next.js | `NEXT_PUBLIC_API_URL` | `https://api.example.com` |
| FastAPI | `CORS_ORIGINS` | `https://app.example.com` |
| FastAPI | `API_ALLOWED_HOSTS` | `api.example.com` |
| FastAPI | `CLERK_ISSUER` | `https://clerk.example.com` |

Use production Clerk keys in Next.js. Set both server allowlists explicitly for hosting. They accept comma-separated entries and default to local development addresses. Terminate TLS at the host and preserve the API Host header. Start FastAPI from `backend` with `python -m uvicorn main:app --host 0.0.0.0 --port "$PORT" --workers 1 --no-access-log` on a host that supplies PORT. Run `npm run check:release` with the combined deployment configuration. Verify that the host supports the upload sizes and request timeouts before release.

The browser requests a fresh Clerk session token as needed. FastAPI checks the RS256 signature, issuer, validity window, session identity and authorized party. A missing or invalid session returns 401, a disallowed origin returns 403, and unavailable signing keys can return 503. Only `GET /health` and CORS preflights are public on the API. The optional saved-data routes use Supabase Auth separately.

## Downloads

Choose PDF, Word (DOCX), or plain text (TXT) before analysis or next to a download button. The choice carries across the report, revised resume, and job-specific drafts. Use **Download report** for the analysis and **Download revised resume** for a standalone resume. The Cowork brief stays in Markdown and job imports use JSON.

The authenticated `/export` route builds each file in memory using ReportLab or python-docx without contacting Gemini or Supabase. PDF embeds a subset of Arial, DejaVu Sans, or the bundled Vera font. If the font cannot display the text, export as Word or TXT. The theme preference is stored in the browser. Reduced motion follows the device preference.

The form posts both fields to `/resume/analyze`. It sends extracted text and the job description to Gemini. The report includes an estimated score, up to five verified missing phrases, three recruiter checks, an XYZ experience rewrite and a simulated ATS and hiring manager review. It uses text extracted from the PDF, so it cannot assess the visual layout or predict an employer's real screening decision.

Screening and individual tailoring each use a generation pass and a separate Gemini fact review. Invalid output may trigger a retry. Check dates, claims and metrics against the original before using any draft. Download the revised resume before editing inputs or refreshing the page. The browser's analysis and tailoring requests do not save the PDF or report in Supabase.

The fact review matches section rewrites by ID. If a section is missing, HireFlow retries verification once. Any rewrite still missing is marked as withheld in the report. Use the original wording for that section. The complete revised resume is checked separately within the verification response.

## Job search and tailoring

In section 04, specify your location or work preferences and download the Cowork brief. Review the brief, which includes the revised resume and original job description. Give it and your original PDF to Claude Cowork and ask it to run the search and return `hireflow-jobs.json`. This requires separate Cowork access. The app does not connect to a LinkedIn account or submit applications.

Import the JSON array of up to ten LinkedIn jobs. The brief specifies the fields and asks for a separate resume per role. Open status comes from the imported file. Check the link yourself before using any draft. If Cowork could not access a description, or the verification date is older than today in UTC, paste the current description. You can also add a job manually. Individual tailoring posts the original PDF, revised resume and specific job description to `/resume/tailor` for Gemini review. Download each draft separately.

## Tests

Run `npm test` at the project root for all offline unit tests. The optional Clerk browser test uses external development services and fictional data.

## Optional saved screenings

The separate `/upload-resume`, `/screen`, and `/screenings` API routes require a Supabase Auth bearer token. To use them, enable Supabase Auth, run `backend/schema.sql` in the SQL editor, and set `SUPABASE_URL` and the server-only service role `SUPABASE_KEY` in `backend/.env`. The SQL creates private storage and the required tables. It does not migrate existing tables. Set `CORS_ORIGINS` to override the default comma-separated list of allowed frontend origins.

`GET /health` checks whether the API process is running. It does not validate external credentials or services. AI requests use the Google Gen AI SDK.
