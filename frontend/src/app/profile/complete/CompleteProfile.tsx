'use client';

import { useClerk, useUser } from '@clerk/nextjs';
import { ArrowRight, FileText, LoaderCircle, LogOut, UploadCloud } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import ProfileFields from '../../../components/ProfileFields';
import { resumeLimit, type Profile } from '../../../lib/profile';

export default function CompleteProfile({userId}: {userId:string}) {
  const { signOut } = useClerk();
  const { user } = useUser();
  const input = useRef<HTMLInputElement>(null);
  const review = useRef<HTMLHeadingElement>(null);
  const [pending, setPending] = useState<'reading' | 'saving'>();
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState<Profile>();
  const [filename, setFilename] = useState('');
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState('');

  async function send(method: 'POST' | 'PATCH', body: FormData | string) {
    const response = await fetch('/api/profile/setup', {
      method, body, headers: {'X-Profile-User':userId,
        ...(method === 'PATCH' ? {'Content-Type':'application/json'} : {})},
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || 'Something went wrong. Please try again.');
    return data;
  }

  async function upload(file?: File) {
    if (!file || pending) return;
    if (!/\.(pdf|docx)$/i.test(file.name) || !file.size || file.size > resumeLimit) {
      setError('Choose a non-empty PDF or DOCX resume up to 5 MB.');
      return;
    }
    const form = new FormData();
    form.set('file',file);
    setError('');
    setPending('reading');
    try {
      const data = await send('POST', form);
      setFilename(file.name);
      setLimited(data.limited);
      setDraft({...data.profile, name:data.profile.name || user?.fullName || ''});
      requestAnimationFrame(() => review.current?.focus());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read your resume. Please try again.');
    } finally { setPending(undefined); }
  }

  async function finish(event: FormEvent) {
    event.preventDefault();
    if (pending || !draft?.name.trim()) return;
    setError('');
    setPending('saving');
    try {
      await send('PATCH', JSON.stringify(draft));
      // Load fresh Clerk metadata and drop the setup page from browser history.
      window.location.replace('/profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your profile. Please try again.');
      setPending(undefined);
    }
  }

  if (user?.id !== userId) return <main className="account-loading" role="status">Opening your profile…</main>;
  return <main className="profile-page profile-setup">
    <div className="profile-heading">
      <h1>Complete your profile</h1>
      <button type="button" disabled={!!pending} onClick={() => signOut({redirectUrl:'/'})}><LogOut size={16}/> Sign out</button>
    </div>
    <section className="profile-card">
      <div className="setup-banner">
        <ol aria-label="Profile setup progress">
          <li aria-current={!draft ? 'step' : undefined}><span>1</span> Resume</li>
          <li aria-current={draft ? 'step' : undefined}><span>2</span> Review details</li>
        </ol>
      </div>
      <div className="setup-body" aria-busy={!!pending}>
        <input hidden ref={input} type="file" accept=".pdf,.docx" aria-label="Resume file" disabled={!!pending}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void upload(file);
          }}/>
        {!draft ? <>
          <h2>Upload your resume</h2>
          <p>We’ll fill in your profile so you can review and edit the details before saving.</p>
          <button type="button" disabled={!!pending} className={'setup-drop' + (dragging ? ' dragging' : '')}
            onClick={() => input.current?.click()}
            onDragOver={e => {e.preventDefault(); setDragging(true);}}
            onDragLeave={() => setDragging(false)}
            onDrop={e => {e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files[0]);}}>
            {pending ? <LoaderCircle className="setup-spinner"/> : <UploadCloud/>}
            <strong>{pending ? 'Reading your resume…' : 'Choose a resume'}</strong>
            <span>{pending ? 'Looking for your name, role, location, skills and bio.' : 'or drop a PDF or DOCX here · Up to 5 MB'}</span>
          </button>
          <p className="setup-note">Use a resume with selectable text. HireFlow sends the text to Gemini for extraction. The file is discarded after processing.</p>
        </> : <>
          <div className="setup-file"><FileText size={17}/><span>{filename}</span>
            <button type="button" disabled={!!pending} onClick={() => input.current?.click()}>Change resume</button>
          </div>
          <h2 ref={review} tabIndex={-1}>Review your details</h2>
          <p>{limited ? 'We could only read some details. Fill in any missing fields before you save.'
            : 'Check the details from your resume. Edit any field or fill in the blanks.'}</p>
          <form className="profile-editor" onSubmit={finish}>
            <ProfileFields draft={draft} onChange={setDraft} disabled={!!pending}/>
            <div>
              <button className="cta" disabled={!!pending || !draft.name.trim()}>
                {pending === 'saving' ? 'Saving…' : 'Save profile'}<ArrowRight size={16}/>
              </button>
            </div>
          </form>
        </>}
        <p role="status">{pending === 'reading' && draft ? 'Reading your new resume…' : ''}</p>
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  </main>;
}
