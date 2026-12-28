import Link from 'next/link';
import { ArrowRight, Check, FileDown, FileText, Focus, ListChecks, ScanText, TextCursorInput, WandSparkles } from 'lucide-react';

export function StartButton() {
  return <Link className="cta" href="/analyze">Analyze resume <ArrowRight size={18} aria-hidden/></Link>;
}

export function Closing() {
  return <div className="wrap close-cta reveal">
    <h2>Have a role in mind?</h2>
    <p>Bring your resume and the job description. See where they line up.</p>
    <StartButton/>
  </div>;
}

const features = [
  { title:'See how you match', icon:Focus, text:'Compare your skills with one job description. See the evidence behind your estimated score.',
    art:<div className="mini-match"><div className="dial"><strong>86</strong><small>/ 100</small></div><div><b>Strong match</b><p>Product design · Research</p></div></div> },
  { title:'Spot the gaps', icon:ScanText, text:'Find up to five missing terms and three things a recruiter may notice in a quick scan.',
    art:<div className="mini-tags"><span>Prototyping</span><span>User testing</span><span>+ Accessibility</span></div> },
  { title:'Check the first impression', icon:ListChecks, text:'Get separate feedback on how an ATS and a busy hiring manager might read your draft.',
    art:<div className="mini-scan"><span/><span/><span/><span/><i/></div> },
  { title:'Turn experience into evidence', icon:WandSparkles, text:'Rewrite bullets around the outcome, the measure and the action. Check any missing facts before you share.',
    art:<div className="mini-edit"><s>Worked on onboarding</s><span>Cut drop-off by 18% with a shorter sign-up flow.</span></div> },
];

export function Bento() {
  return <div className="bento">
    {features.map(({title, icon:Icon, text, art}) => <article className="feature-card reveal" key={title}>
      <Icon size={24} aria-hidden/><h3>{title}</h3><p>{text}</p>
      <div className="mini-art" aria-hidden="true">{art}</div>
    </article>)}
  </div>;
}

export function Capabilities() {
  return <div className="capabilities wrap reveal">
    <span><FileText/>PDF upload</span><span><ScanText/>Keyword analysis</span>
    <span><TextCursorInput/>Resume rewrite</span><span><FileDown/>PDF, DOCX &amp; TXT</span>
  </div>;
}

export function Walkthrough() {
  return <section className="section wrap walkthrough" id="how-it-works">
    <div className="detail reveal">
      <div className="detail-copy">
        <span className="eyebrow">01 / How it works</span>
        <h2>Start with the job description.</h2>
        <p>Compare your resume with the actual requirements of one role. HireFlow shows what a recruiter might notice in ten seconds.</p>
        <ul><li>Upload a text-based PDF up to 5 MB</li><li>Paste the role and its requirements</li><li>Review the estimated match and missing terms</li></ul>
        <StartButton/>
      </div>
      <div className="illustration">
        <div className="paper-stack">
          <div><FileText/>Resume.pdf</div>
          <span/><span/><b>Product design</b><span/><span/><span/>
          <div className="found"><Check size={16}/>Skill matched</div>
        </div>
      </div>
    </div>
    <div className="detail reveal">
      <div className="detail-copy">
        <span className="eyebrow">02 / Review and export</span>
        <h2>Keep the facts. Sharpen the wording.</h2>
        <p>Check the revised experience section and any open questions before downloading a version for the role.</p>
        <ul><li>Compare recruiter and ATS feedback</li><li>Tailor a separate draft for each job</li><li>Download a PDF, Word file or plain text</li></ul>
        <Link className="text-link" href="/#sample">Explore a sample <ArrowRight size={17}/></Link>
      </div>
      <div className="illustration">
        <div className="export-art"><FileDown size={32}/><strong>Revised resume</strong><span>Choose a format</span>
          <div><b>PDF</b><b>DOCX</b><b>TXT</b></div>
        </div>
      </div>
    </div>
  </section>;
}
