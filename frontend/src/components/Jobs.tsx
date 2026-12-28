import { useAuth } from '@clerk/nextjs';
import { useState } from 'react';
import { download, review } from '../lib/api';
import { coworkBrief, importJobs, listingUrl, type Listing } from '../lib/jobs';
import type { Draft } from '../types';
import { DownloadControl } from './Downloads';

type Source = { file: File; revision: string };

function Job({ item, file, revision, index }: Source & { item: Listing; index: number }) {
  const { getToken } = useAuth();
  const [description, setDescription] = useState(item.description);
  const [draft, setDraft] = useState<Draft | undefined>(item.draft);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function tailor() {
    setBusy(true);
    setError('');
    try {
      setDraft(await review(getToken, file, description, revision));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create a resume.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="border-t pt-5 space-y-3">
    <h4 className="text-lg font-semibold">{index + 1}. {item.role} · {item.company}</h4>
    <p>{item.location} · <a href={item.url} className="text-blue-800 underline" target="_blank" rel="noopener noreferrer">View on LinkedIn</a></p>
    <p className="text-sm text-slate-600">{item.checked
      ? 'Reported open by Cowork on ' + item.checked + '. Check the listing before applying.'
      : 'Open status unverified. Check the listing and paste the current job description.'}</p>
    {!item.description && <p className="font-medium text-amber-900">Job description needed</p>}
    <label className="block">Job description
      <textarea className="field" maxLength={30000} disabled={busy} rows={4} value={description}
        onChange={e => { setDescription(e.target.value); setDraft(undefined); setError(''); }} />
    </label>
    <button className="secondary disabled:cursor-not-allowed" disabled={!description.trim() || busy} onClick={tailor}>
      {busy ? 'Tailoring resume…' : draft ? 'Revise with Gemini' : 'Tailor resume with Gemini'}
    </button>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {draft && <>
      <h5 className="font-semibold">Why this role fits</h5>
      <ul className="list-disc pl-5">{draft.reasons.map((reason,i) => <li key={i}>{reason}</li>)}</ul>
      {!!draft.to_confirm.length && <><h5 className="font-semibold">Check before using</h5>
        <ul className="list-disc pl-5">{draft.to_confirm.map((q,i) => <li key={i}>{q}</li>)}</ul></>}
      <details><summary>Review tailored resume</summary><div className="draft">{draft.resume}</div></details>
      <DownloadControl label="Download tailored resume" text={draft.resume}
        name={'resume-' + (index+1) + '-' + item.company.replace(/[^a-z0-9_-]/gi, '-').slice(0,50)} />
    </>}
  </div>;
}

export default function Jobs({ file, revision, job }: Source & { job: string }) {
  const [preferences, setPreferences] = useState('');
  const [jobs, setJobs] = useState<Listing[]>([]);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  async function load(source: File) {
    setError('');
    try {
      if (source.size > 2000000) throw new Error('Choose a JSON file under 2 MB.');
      const listings = importJobs(await source.text());
      if (jobs.length && !window.confirm('Replace your current listings and drafts with the imported file?')) return;
      setJobs(listings);
      setVersion(v => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import these listings.');
    }
  }

  function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) || '').trim();
    try {
      const url = listingUrl(get('url'));
      if (jobs.some(item => item.url === url)) throw new Error('This job is already in the list.');
      if (!get('role') || !get('company') || !get('location')) throw new Error('Complete all job fields.');
      setJobs([...jobs, { url, role: get('role'), company: get('company'), location: get('location'), checked: '', description: '' }]);
      event.currentTarget.reset();
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check the listing details.');
    }
  }

  return <section className="panel space-y-5" id="part-4">
    <h3 className="label">04 / Find and tailor for jobs</h3>
    <p>Find up to 10 open LinkedIn roles with Claude Cowork. This step uses a file handoff. HireFlow never submits applications.</p>
    <label className="block font-medium">Location and work preferences (optional)
      <input className="field" value={preferences} maxLength={500} onChange={e => setPreferences(e.target.value)}
        placeholder="City, remote preference, seniority or work authorization" />
    </label>
    <ol className="list-decimal pl-5 space-y-2">
      <li>Download the search brief. It contains the revised resume, target job and preferences.</li>
      <li>Give Claude Cowork the brief and original PDF. Ask it to follow the brief and save hireflow-jobs.json.</li>
      <li>Import that file here to review each match and its resume.</li>
    </ol>
    <button className="primary" onClick={() => download('hireflow-cowork.md', coworkBrief(revision, job, preferences))}>Download Cowork brief</button>
    <label className="block font-medium">Import job matches
      <input type="file" className="field" accept=".json,application/json" onChange={e => {
        const source = e.target.files?.[0];
        e.target.value = '';
        if (source) load(source);
      }} />
    </label>
    {jobs.length < 10 && <details>
      <summary>Add a LinkedIn job manually</summary>
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
        {['Company','Role','Location','URL'].map(name => <label key={name}>{name}
          <input className="field" name={name.toLowerCase()} type={name === 'URL' ? 'url' : 'text'} required />
        </label>)}
        <button className="secondary">Add job</button>
      </form>
    </details>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
    <p role="status" className="text-sm text-slate-600">{jobs.length} of 10 listings added</p>
    {jobs.map((item,i) => <Job item={item} index={i} file={file} revision={revision} key={version + item.url} />)}
  </section>;
}
