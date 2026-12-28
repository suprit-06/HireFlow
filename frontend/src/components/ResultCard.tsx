import { useEffect, useRef } from 'react';
import type { Screening } from '../types';
import { DownloadControl } from './Downloads';
import Jobs from './Jobs';

function reportText(report: Screening) {
  const bullets = (values: string[]) => values.map(value => '- ' + value).join('\n');
  return [
    'HireFlow screening report',
    '01 / Resume analysis',
    'Estimated match ' + report.overall_score + '/100. This is a simulation, not an actual ATS result.',
    report.feedback,
    report.strengths.length && 'Evidence of a match\n' + bullets(report.strengths),
    'Missing keywords\n' + (report.missing_keywords.join(', ') || 'None verified'),
    'First ten seconds\n' + bullets(report.red_flags),
    '02 / Resume rewrite', report.experience,
    report.to_confirm.length && 'Details to confirm\n' + bullets(report.to_confirm),
    '03 / ATS and recruiter simulation',
    ...report.simulation.map(item => [item.section, 'ATS scan. ' + item.ats, 'Hiring manager. ' + item.hiring_manager,
      'Suggested replacement', item.rewrite].join('\n')),
    'Revised resume', report.revised_resume,
  ].filter(Boolean).join('\n\n');
}

function Points({ items }: { items: string[] }) {
  return <ul className="list-disc pl-5 space-y-2">{items.map((text, i) => <li key={i}>{text}</li>)}</ul>;
}

export default function ResultCard({ report, file, job }: { report: Screening; file: File; job: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <article className="report space-y-5">
      <h2 tabIndex={-1} ref={heading}>Your resume review</h2>
      <p className="text-slate-600 break-words">{file.name}</p>
      <DownloadControl name="screening-report" text={reportText(report)} label="Download report" />
      <nav aria-label="Report sections" className="flex flex-wrap gap-2">
        {['Analysis', 'Rewrite', 'Simulation', 'Find jobs'].map((title, index) =>
          <a className="secondary" key={title} href={'#part-' + (index + 1)}>0{index + 1} / {title}</a>)}
      </nav>
      <section id="part-1" className="panel space-y-4">
        <h3 className="label">01 / Resume analysis</h3>
        <div className="score">
          <div className="gauge">
            <svg viewBox="0 0 106 106" aria-hidden="true">
              <circle cx="53" cy="53" r="48"/>
              <circle cx="53" cy="53" r="48" pathLength="100" strokeDasharray="100" strokeDashoffset={100-report.overall_score}/>
            </svg>
            <strong>{report.overall_score}</strong><small>out of 100</small>
          </div>
          <p className="text-sm text-slate-600">Estimated match for this role<br/>No actual ATS was used to calculate this score.</p>
        </div>
        <p>{report.feedback}</p>
        {!!report.strengths.length && <><h4 className="font-semibold">Evidence of a match</h4><Points items={report.strengths} /></>}
        <h4 className="font-semibold">Top missing keywords</h4>
        <ol className="flex flex-wrap gap-2">
          {report.missing_keywords.map((word, i) => <li key={word} className="rounded-md bg-amber-50 text-amber-950 px-3 py-1">{i+1}. {word}</li>)}
        </ol>
        {report.missing_keywords.length < 5 && <p className="text-sm text-slate-600">Fewer than five distinct missing terms could be verified in the job description.</p>}
        <h4 className="font-semibold">Red flags in the first 10 seconds</h4>
        <Points items={report.red_flags} />
      </section>
      <section id="part-2" className="panel space-y-4">
        <h3 className="label">02 / Resume rewrite</h3>
        <h4 className="text-xl font-semibold">Experience</h4>
        <p className="text-sm text-slate-600">Google’s XYZ format pairs each accomplishment with a measure and the action behind it, where the evidence allows.</p>
        <div className="draft">{report.experience}</div>
        {!!report.to_confirm.length && <><h4 className="font-semibold">Details to confirm</h4><Points items={report.to_confirm}/></>}
      </section>
      <section id="part-3" className="panel space-y-5">
        <h3 className="label">03 / ATS and recruiter simulation</h3>
        <p>How the revised draft might fare in a stack of 200 resumes.</p>
        {report.simulation.map((item, i) => (
          <div key={i} className="space-y-3 border-t pt-4">
            <h4 className="font-bold text-lg">{item.section}</h4>
            <div className="review-pair">
              <p><strong>ATS scan</strong>{item.ats}</p>
              <p><strong>Hiring manager</strong>{item.hiring_manager}</p>
            </div>
            <h5 className="font-semibold">Suggested replacement</h5>
            <div className="draft">{item.rewrite}</div>
          </div>
        ))}
        <details><summary>Review the complete revised resume</summary>
          <div className="draft">{report.revised_resume}</div>
        </details>
        <DownloadControl name="revised-resume" text={report.revised_resume} label="Download revised resume" />
      </section>
      <Jobs file={file} revision={report.revised_resume} job={job} />
    </article>
  );
}
