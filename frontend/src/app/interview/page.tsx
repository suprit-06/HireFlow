'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth, useUser } from '@clerk/nextjs';
import { ArrowRight, AudioLines, Download, Mic, RefreshCw, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import { download } from '../../lib/api';
import { answerQuestion, resumeInterview, startInterview, type Access, type Interview } from '../../lib/interview';
import useVoice from './useVoice';
import './interview.css';

const bars = [9, 19, 36, 24, 48, 31, 16, 27, 10];
function Avatar({active = false}) {
  return <div aria-hidden="true" className={'voice-orb' + (active ? ' pulsing' : '')}>
    {bars.map((height, i) => <i key={i} style={{height: height + '%', animationDelay: -i * .14 + 's'}}/>)}
  </div>;
}

function Transcript({session}: {session: Interview}) {
  const panel = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = panel.current!;
    list.scrollTop = session.review ? 0 : list.scrollHeight;
  }, [session]);
  function save() {
    const text = session.transcript.map(turn =>
      (turn.speaker === 'candidate' ? 'You' : 'Sarah') + ': ' + turn.message).join('\n\n');
    download('interview-transcript.txt', text);
  }
  return <aside className="interview-panel transcript">
    <div className="interview-row"><h2>Transcript</h2>
      <button className="iv-icon" aria-label="Download transcript" title="Download transcript" onClick={save}><Download size={18}/></button>
    </div>
    <ol ref={panel} tabIndex={0} aria-label="Interview transcript">
      {session.transcript.map((turn, i) => <li key={i} className={turn.speaker}>
        <b>{turn.speaker === 'candidate' ? 'You' : 'Sarah'}</b><p>{turn.message}</p>
      </li>)}
    </ol>
  </aside>;
}

function Feedback({session}: {session: Interview}) {
  const review = session.review!;
  return <section className="interview-panel feedback">
    <span className="eyebrow">Practice complete</span>
    <h1>Your feedback</h1>
    <div className="iv-scores">
      <div className="score-disc" style={{background: `conic-gradient(var(--flame) ${session.average_score}%, #2b2b34 0)`}}>
        <strong>{session.average_score}<small>/100</small></strong>
      </div>
      <dl>{(['relevance','evidence','clarity'] as const).map(key =>
        <div key={key}><dt>{key}</dt><dd>{review[key]}/100</dd></div>)}</dl>
    </div>
    <p>{review.feedback}</p>
    {!!review.strengths.length && <><h2>Strengths</h2><ul>{review.strengths.map((s,i) => <li key={i}>{s}</li>)}</ul></>}
    <h2>What to improve</h2><ul>{review.improvements.map((s,i) => <li key={i}>{s}</li>)}</ul>
    <p className="iv-note">Your practice score averages the three ratings above. It is an AI estimate for this session.</p>
  </section>;
}

export default function InterviewPage() {
  const { isLoaded, user } = useUser();
  if (!isLoaded || !user) return <main className="interview"><p role="status">Opening interview room…</p></main>;
  // Never reopen another account's local conversation in the same tab.
  const storageKey = 'hireflow-interview:' + user.id;
  return <InterviewRoom key={storageKey} storageKey={storageKey}/>;
}

function InterviewRoom({storageKey}: {storageKey: string}) {
  const { getToken } = useAuth();
  const voice = useVoice();
  const [name, setName] = useState('');
  const [job, setJob] = useState('');
  const [draft, setDraft] = useState('');
  const [session, setSession] = useState<Interview>();
  const access = useRef<Access | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const alive = useRef(false);
  const current = session?.transcript.at(-1)?.message || '';

  useEffect(() => {
    let ignore = false;
    alive.current = true;
    async function restore() {
      try {
        const stored = sessionStorage.getItem(storageKey);
        if (!stored) return;
        const key: Access = JSON.parse(stored);
        const saved = await resumeInterview(getToken, key);
        if (!ignore) { access.current = key; setSession(saved); }
      } catch (e) {
        if (!ignore) setError(e instanceof Error ? e.message : 'Could not restore interview.');
      } finally { if (!ignore) setRestoring(false); }
    }
    restore();
    return () => { alive.current = false; ignore = true; };
  }, [storageKey, getToken]);

  function reset() {
    voice.silence();
    voice.clearNotice();
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
    access.current = undefined;
    setLeaving(false); setDraft(''); setSession(undefined); setError('');
    window.scrollTo({top: 0, behavior: 'instant'});
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || voice.listening) return;
    setPending(true); setError(''); voice.silence(); voice.clearNotice();
    try {
      let next: Interview;
      if (!session) {
        const started = await startInterview(getToken, name.trim(), job.trim());
        if (!alive.current) return;
        access.current = {id: started.id};
        try { sessionStorage.setItem(storageKey, JSON.stringify(access.current)); }
        catch { /* Continue even in browsers that disable storage. */ }
        next = started;
      } else {
        next = await answerQuestion(getToken, access.current!, session.question_number, draft.trim());
        if (!alive.current) return;
      }
      setSession(next); setDraft('');
      if (!muted) voice.play(next.transcript.at(-1)!.message);
      window.scrollTo({top: 0, behavior: 'instant'});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally { setPending(false); }
  }

  const alert = error && <p role="alert" className="iv-error">{error}</p>;
  const sound = voice.canSpeak && <button type="button" className="iv-icon"
    aria-label={muted ? 'Enable voice playback' : 'Mute voice playback'}
    title={muted ? 'Enable voice playback' : 'Mute voice playback'} disabled={pending || voice.listening}
    onClick={() => {
      if (!muted) voice.silence();
      else if (current) voice.play(current);
      setMuted(!muted);
    }}>{muted ? <VolumeX size={19}/> : <Volume2 size={19}/>}</button>;

  if (restoring) return <main className="interview"><p role="status">Opening interview room…</p></main>;
  return <main className="interview">
    {!session ? <div className="iv-setup">
      <section className="iv-intro">
        <div className="eyebrow"><AudioLines size={17}/> Interview practice</div>
        <h1>Practice for <span className="warm-text">your next role.</span></h1>
        <p>Answer one question at a time. Sarah follows up on your examples and gives you feedback tailored to the job.</p>
        <div className="iv-person"><Avatar/><div><strong>Sarah</strong><p>AI technical interviewer</p></div></div>
      </section>
      <form className="interview-panel iv-form" onSubmit={submit}>
        <div className="interview-row"><h2>Set up your interview</h2>{sound}</div>
        <label>Your name<input required maxLength={80} autoComplete="given-name" placeholder="First name" value={name}
          onChange={e => setName(e.target.value)} disabled={pending}/></label>
        <label>Job description<textarea required maxLength={30000} rows={6} placeholder="Paste the role, responsibilities and requirements…"
          value={job} onChange={e => setJob(e.target.value)} disabled={pending}/></label>
        <p className="iv-note">5–7 questions · {voice.canListen ? 'Voice or text answers' : 'Text answers · Try Chrome or Edge for voice'}</p>
        {alert}
        <button className="cta" disabled={pending || !job.trim() || !name.trim()}>{pending ? 'Starting…' : 'Start interview'}<ArrowRight size={18}/></button>
        <p className="iv-note">Gemini receives the job description and transcript. Your browser may use a speech service. HireFlow saves no audio.</p>
      </form>
    </div> : <>
      <header className="interview-row room-tools">
        <span className="eyebrow">{session.review ? 'Interview review' : 'Interview room'}</span>
        <div>{sound}
          {leaving ? <>
            <button onClick={() => setLeaving(false)}>Stay</button>
            <button className="iv-error" onClick={reset}>Discard interview</button>
          </> : <button disabled={pending || voice.listening} onClick={() => session.review ? reset() : setLeaving(true)}>
            {session.review ? <><RotateCcw size={15}/> New interview</> : 'Leave interview'}
          </button>}
        </div>
      </header>
      <div className="iv-room">
        {session.review ? <Feedback session={session}/> : <section className="interview-panel iv-call">
          <div className="interview-row">
            <span>Question {session.question_number}</span>
            <button className="iv-replay" disabled={!voice.canSpeak || muted || voice.listening || pending}
              onClick={() => voice.play(current)}><RefreshCw size={14}/> Replay</button>
          </div>
          <Avatar active={voice.speaking || voice.listening || pending}/>
          <b>Sarah <span>· Technical interviewer</span></b>
          <h1 aria-live="polite">{current}</h1>
          <p role="status" className="iv-status">{pending ? 'Sarah is thinking…' : voice.listening ? 'Listening…' :
            voice.speaking ? 'Sarah is speaking…' : 'Your turn'}</p>
          <form onSubmit={submit}>
            <textarea aria-label="Your answer" rows={4} value={draft} maxLength={5000}
              readOnly={voice.listening || pending} onChange={e => setDraft(e.target.value)}
              placeholder={voice.canListen ? 'Hold the mic or type your answer…' : 'Type your answer…'}/>
            {draft.length > 5000 && <p role="alert">Shorten your answer to 5,000 characters.</p>}
            {voice.notice && <p role="status" className="iv-note">{voice.notice}</p>}
            {alert}
            <div className="interview-row answer-actions">
              {voice.canListen ? <button type="button" className="iv-mic" aria-pressed={voice.listening}
                disabled={pending} onContextMenu={e => e.preventDefault()}
                onPointerDown={e => {
                  if (e.isPrimary && e.button === 0) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    voice.listen(draft, setDraft);
                  }
                }} onPointerUp={voice.stop} onPointerCancel={voice.stop} onLostPointerCapture={voice.stop}
                onKeyDown={e => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    if (!e.repeat) voice.listen(draft, setDraft);
                  }
                }} onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') voice.stop(); }}
                onBlur={voice.stop}><Mic size={18}/>{voice.listening ? 'Release to stop' : 'Hold to talk'}</button>
              : <span className="iv-note">For voice, try Chrome or Edge.</span>}
              <button className="cta" disabled={pending || voice.listening || !draft.trim() || draft.length > 5000}>
                {pending ? 'Sending…' : 'Send answer'}<Send size={16}/></button>
            </div>
          </form>
        </section>}
        <Transcript session={session}/>
      </div>
    </>}
  </main>;
}
