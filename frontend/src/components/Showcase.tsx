'use client';

import { useState } from 'react';
import { AlignLeft, ArrowUpRight, BriefcaseBusiness, Check, ChevronRight, CircleCheck, FileText, LayoutGrid, ScanLine, SquarePen } from 'lucide-react';
import Link from 'next/link';

const tabs = [
  {label:'Overview', icon:LayoutGrid},
  {label:'Resume rewrite', icon:SquarePen},
  {label:'Recruiter review', icon:ScanLine},
  {label:'Job tailoring', icon:BriefcaseBusiness},
];
const example = [
  ['Experience rewrite', 'Before', 'Worked on the onboarding experience for a mobile app.', 'After', 'Reduced onboarding drop-off by 18% by testing a shorter sign-up flow with new users.'],
  ['Recruiter review', 'First impression', 'The strongest result is buried beneath a list of design tools.', 'Suggested change', 'Lead with the 18% drop in onboarding abandonment. Move the tool list to Skills.'],
  ['Tailored resume', 'Target role', 'Senior Product Designer · Mobile onboarding', 'Suggested opening', 'Product designer focused on mobile onboarding. Tested and shipped a shorter sign-up flow that reduced drop-off by 18%.'],
];

export default function Showcase() {
  const [tab, setTab] = useState(0);
  const selected = example[tab - 1];
  return <section id="sample" aria-label="Interactive sample report" className="showcase">
    <div className="preview-shell">
      <div className="preview-head">
        <h2><FileText size={18} aria-hidden/>Resume analysis</h2>
        <span className="sample-tag">Sample report</span>
      </div>
      <div className="preview-body">
        <div className="rail" role="group" aria-label="Sample sections">
          {tabs.map(({icon:Icon,label},i) => <button key={label} aria-pressed={i===tab} onClick={()=>setTab(i)}>
            <Icon size={17} aria-hidden/>{label}
          </button>)}
        </div>
        <div className="sample-content" aria-live="polite">
          <div className="sample-role"><span>Senior Product Designer</span><span><FileText size={14}/>resume.pdf</span></div>
          <div className="sample-fade" key={tab}>
            {tab === 0 ? <>
              <div className="sample-grid">
                <div className="sample-card match">
                  <div className="dial"><strong>86</strong><small>/ 100</small></div>
                  <div><h3>Match score</h3><span className="positive"><CircleCheck size={15}/>Strong match</span></div>
                </div>
                <div className="sample-card">
                  <h3>Matching skills</h3>
                  <div className="tokens">{['Figma','User research','Prototyping','Design systems'].map(text=><span key={text}><Check size={13}/>{text}</span>)}</div>
                </div>
              </div>
              <div className="sample-card improve">
                <h3><AlignLeft size={17}/>Top recommendation</h3>
                <p>Move the onboarding result to the first bullet in your experience section.</p>
                <button onClick={()=>setTab(1)}>See the rewrite <ChevronRight size={15}/></button>
              </div>
            </> : <div className="sample-card compare">
              <h3>{selected[0]}</h3>
              <b>{selected[1]}</b><p>{selected[2]}</p>
              <b>{selected[3]}</b><p>{selected[4]}</p>
              <Link href="/analyze">Analyze my resume <ArrowUpRight size={16}/></Link>
            </div>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
