'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Check, CircleHelp, ClipboardPaste, FileDown,
  FileText, LoaderCircle, LockKeyhole, Moon, Sparkles, Sun, Upload, X } from 'lucide-react';
import { DownloadSettings, FormatSelector } from '../../components/Downloads';
import { UploadArt } from '../../components/Artwork';
import ResultCard from '../../components/ResultCard';
import { review } from '../../lib/api';
import type { Screening } from '../../types';

export default function Analyzer() {
  const { getToken } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [jd, setJd] = useState('');
  const [result, setResult] = useState<Screening | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dark, setDark] = useState(true);
  const picker = useRef<HTMLInputElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  useEffect(() => { setDark(localStorage.getItem('hireflow-theme') !== 'light'); }, []);

  function chooseFile(next?: File) {
    if (!next || loading) return;
    setError('');
    setFile(null);
    if (!next.name.toLowerCase().endsWith('.pdf') || !next.size || next.size > 5 * 1024 * 1024) {
      setError('Choose a non-empty PDF up to 5 MB.');
      return;
    }
    setFile(next);
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw new Error();
      if (text.length > 30000) {
        setError('The job description is too long. Paste up to 30,000 characters.');
      } else {
        setJd(text);
        setError('');
      }
    } catch {
      setError('Couldn’t read the clipboard. Paste the description directly into the box.');
    }
    description.current?.focus();
  }

  async function handleScreen(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError('');
    if (!file || !jd.trim()) {
      setError(!file ? 'Upload a PDF resume to continue.' : 'Paste a job description to compare with your resume.');
      if (file) description.current?.focus();
      return;
    }
    setLoading(true);
    try {
      setResult(await review(getToken, file, jd));
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to contact the server');
    } finally {
      setLoading(false);
    }
  }

  return <DownloadSettings>
    <div className="app analyzer" data-theme={dark ? 'dark' : 'light'}>
      <main className="workspace">
        <div className="analyzer-tools">
          <button type="button" onClick={() => help.current?.showModal()}><CircleHelp size={17} aria-hidden/>Quick guide</button>
            <button type="button" className="icon-btn" aria-label={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => { setDark(!dark); localStorage.setItem('hireflow-theme', dark ? 'light' : 'dark'); }}>
              {dark ? <Sun size={20}/> : <Moon size={20}/>}
            </button>
        </div>
        {result && file ? <>
          <button className="back" onClick={() => { setResult(null); window.scrollTo(0, 0); }}><ArrowLeft size={18}/>Edit inputs</button>
          <ResultCard report={result} file={file} job={jd}/>
        </> : <>
          <div className="tool-intro">
            <h1>Analyze your resume</h1>
            <p>Choose a PDF and paste the role you want to apply for.</p>
          </div>
          <form onSubmit={handleScreen}>
            <fieldset disabled={loading} className="inputs-grid">
              <section className="panel input-panel">
                <div className="panel-title">
                  <span className="tile"><FileText size={21} aria-hidden/></span>
                  <h2>Your resume</h2>
                  {file && <button className="small-btn" type="button" onClick={() => {setFile(null); setError('');}}><X size={16}/>Remove</button>}
                </div>
                <input hidden type="file" ref={picker} aria-label="Upload resume PDF" accept="application/pdf,.pdf"
                  onChange={e => { chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
                <button type="button" className={'droparea' + (dragging ? ' over' : '')}
                  onDragOver={e => {e.preventDefault(); setDragging(true);}}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files[0]); }}
                  onClick={() => picker.current?.click()}>
                  {file ? <span className="selected"><Check size={30} aria-hidden/></span> : <UploadArt/>}
                  <strong>{file ? file.name : 'Drag and drop your resume'}</strong>
                  <span>{file ? Math.ceil(file.size / 1024) + ' KB' : 'PDF only, up to 5 MB'}</span>
                  <span className="browse"><Upload size={16} aria-hidden/>{file ? 'Change file' : 'Browse files'}</span>
                </button>
              </section>
              <section className="panel input-panel">
                <div className="panel-title">
                  <span className="tile orange"><BriefcaseBusiness size={21} aria-hidden/></span>
                  <h2><label htmlFor="job-description">Job description</label></h2>
                  <button type="button" className="small-btn" onClick={jd ? () => {setJd(''); setError('');} : paste}>
                    {jd ? <><X size={15}/>Clear</> : <><ClipboardPaste size={16}/>Paste</>}
                  </button>
                </div>
                <div className="editor">
                  <textarea ref={description} id="job-description" maxLength={30000} value={jd}
                    onChange={e => {setJd(e.target.value); setError('');}}
                    placeholder="Paste the job description here, including responsibilities, required skills, and qualifications…"/>
                  <span>{jd.length.toLocaleString('en-US')} / 30,000</span>
                </div>
              </section>
              <div className="panel action-bar">
                <div className="preference"><span><FileDown size={19} aria-hidden/>Download format</span><FormatSelector/></div>
                <button className="primary analyze" type="submit">
                  {loading ? <><LoaderCircle className="spin" size={20}/>Analyzing resume…</> :
                    <><Sparkles size={20} aria-hidden/>Analyze resume<ArrowRight className="arrow" size={20} aria-hidden/></>}
                </button>
              </div>
            </fieldset>
            {error && <p role="alert" className="mt-4 text-center">{error}</p>}
            <p role="status" className="privacy">{loading ? 'Comparing your experience and checking the rewrite against your PDF…' :
              <><LockKeyhole size={15} aria-hidden/>Gemini analyzes your text. HireFlow doesn’t store your resume.</>}</p>
          </form>
        </>}
      </main>
      <dialog ref={help} className="panel help" aria-label="How it works">
        <div className="panel-title"><h2>How it works</h2><button className="icon-btn" aria-label="Close" onClick={() => help.current?.close()}><X/></button></div>
        <ol>
          <li><b>Choose a resume.</b> Upload a PDF with selectable text, up to 5 MB.</li>
          <li><b>Add the role.</b> Paste the job description and select Analyze resume. Gemini compares both texts and checks the draft.</li>
          <li><b>Review your results.</b> Check the estimated match, missing keywords, and suggested edits. Confirm claims before using a draft.</li>
          <li><b>Download your files.</b> Choose PDF for sharing, DOCX for editing, or TXT for plain text. Save your files before editing inputs or leaving this page.</li>
        </ol>
      </dialog>
    </div>
  </DownloadSettings>;
}
