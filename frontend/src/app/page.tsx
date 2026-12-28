import Link from 'next/link';
import { ArrowRight, FileSearch } from 'lucide-react';
import Eclipse from '../components/Eclipse';
import Showcase from '../components/Showcase';
import { Bento, Capabilities, Closing, Walkthrough } from '../components/Sections';

export default function Home() {
  return <main>
    <section className="hero">
      <Eclipse/>
      <div className="hero-copy">
        <h1>Make your resume<span className="warm-text">fit the role.</span></h1>
        <p>See how your resume matches a job description, find missing keywords, and get a tailored rewrite.</p>
        <div className="hero-actions">
          <Link className="cta" href="/analyze">Analyze resume <ArrowRight size={18}/></Link>
          <a className="cta alt" href="#sample"><FileSearch size={17}/>View sample report</a>
        </div>
      </div>
    </section>
    <Showcase/>
    <Capabilities/>
    <section className="section wrap">
      <div className="section-title reveal"><span className="eyebrow">Inside your review</span>
        <h2>What will a recruiter notice?</h2>
      </div>
      <Bento/>
    </section>
    <Walkthrough/>
    <Closing/>
  </main>;
}
